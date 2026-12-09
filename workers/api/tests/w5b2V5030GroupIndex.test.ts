import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { handleGetGroups } from '../src/routes/universities';
import { resolveCanonicalGroupKey } from '../src/utils/groupCanonicalization';
import type { Env } from '../src/types';
import { RealSqliteD1 } from './helpers/realSqliteD1';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');

describe('Wave 5B.2 — V5-030 Group Normalization Writers, Backfill & B-Tree Index Integrity', () => {
  it('upgrades populated DB from 0011 -> 0013, backfills NULL/empty group_name_norm, and uses B-tree index', async () => {
    const db = new RealSqliteD1(':memory:');
    try {
      // Apply 0001..0011 first (simulating live DB before 0012/0013)
      const pre = db.applyMigrations(MIGRATIONS_DIR, '0011_z');
      assert.equal(pre.length, 11);

      const now = '2026-12-09T10:00:00.000Z';
      db.sqlite.exec(`
        INSERT INTO university_groups (id, university_id, faculty_id, course, group_code, group_name, created_at)
        VALUES
          ('lnu:ФЕП-33с', 'lnu', '1005', 3, 'ФЕП-33с', 'ФЕП-33с', '${now}'),
          ('lnu:ПМІ-21', 'lnu', '1004', 2, 'ПМІ-21', 'ПМІ-21', '${now}'),
          ('other:ФЕП-33с', 'other', NULL, 3, 'ФЕП-33с', 'ФЕП-33с', '${now}');
      `);

      const fs = await import('node:fs');
      const sql0012 = fs.readFileSync(path.join(MIGRATIONS_DIR, '0012_wave2_indexes_and_hygiene.sql'), 'utf8');
      const sql0013 = fs.readFileSync(path.join(MIGRATIONS_DIR, '0013_wave5b2_group_norm_and_cron_queue.sql'), 'utf8');
      db.sqlite.exec(sql0012);

      // Simulate a legacy writer that inserted NULL or '' after 0012
      db.sqlite.exec(`
        INSERT INTO university_groups (id, university_id, faculty_id, course, group_code, group_name, group_name_norm, created_at)
        VALUES ('lnu:ФЕІ-11', 'lnu', '1005', 1, 'ФЕІ-11', 'ФЕІ-11', '', '${now}');
      `);

      db.sqlite.exec(sql0013);

      const missing = db.sqlite
        .prepare(`SELECT COUNT(*) AS c FROM university_groups WHERE group_name_norm IS NULL OR TRIM(group_name_norm) = ''`)
        .get() as { c: number };
      assert.equal(missing.c, 0, 'Migration 0013 must backfill all NULL and empty group_name_norm rows');

      const plan = db.explainQueryPlan(
        `SELECT id, group_name, faculty_id FROM university_groups WHERE university_id = ? AND group_name_norm = ? LIMIT 2`,
        ['lnu', 'феп-33с']
      );
      assert.ok(
        plan.some((line) => line.includes('idx_university_groups_univ_norm')),
        `Expected B-tree index seek via idx_university_groups_univ_norm, got: ${plan.join(' | ')}`
      );

      // Homoglyph lookup with Latin 'c' resolves to Cyrillic 'ФЕП-33с' in 'lnu' only
      const resolved = await resolveCanonicalGroupKey(db.asD1(), 'lnu', 'ФЕП-33c');
      assert.equal(resolved.matchedInCatalog, true);
      assert.equal(resolved.groupKey, 'lnu:ФЕП-33с');
      assert.equal(resolved.groupName, 'ФЕП-33с');

      // Different university stays isolated
      const resolvedOther = await resolveCanonicalGroupKey(db.asD1(), 'other', 'ФЕП-33c');
      assert.equal(resolvedOther.groupKey, 'other:ФЕП-33с');
    } finally {
      db.close();
    }
  });

  it('populates group_name_norm on handleGetGroups directory import and refuses ambiguous homoglyph merges', async () => {
    const db = new RealSqliteD1(':memory:');
    const origFetch = globalThis.fetch;
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const env: Env = {
        DB: db.asD1(),
        GROUPS_CACHE_TTL_SECONDS: '86400',
      };

      // Mock LNU groups directory JSON (`suggestions`)
      globalThis.fetch = (async () => {
        return new Response(JSON.stringify({ suggestions: ['ФЕП-33с', 'ПМІ-11'] }), {
          status: 200,
          headers: { 'content-type': 'application/json; charset=utf-8' },
        });
      }) as typeof fetch;

      const res = await handleGetGroups('lnu', new URL('https://api.example/api/universities/lnu/groups?includeAll=1'), env, {});
      assert.equal(res.status, 200);

      const rows = db.sqlite
        .prepare(`SELECT group_name, group_name_norm FROM university_groups WHERE university_id = 'lnu' ORDER BY group_name ASC`)
        .all() as Array<{ group_name: string; group_name_norm: string | null }>;
      assert.ok(rows.length >= 2);
      assert.ok(
        rows.every((r) => typeof r.group_name_norm === 'string' && r.group_name_norm.length > 0),
        'handleGetGroups writer must populate group_name_norm on every inserted group'
      );

      // Ambiguous duplicate normalized labels must NOT be merged
      const now = '2026-12-09T10:00:00.000Z';
      db.sqlite.exec(`
        INSERT INTO university_groups (id, university_id, group_code, group_name, group_name_norm, created_at)
        VALUES
          ('lnu:A-10', 'lnu', 'A-10', 'A-10', 'а-10', '${now}'),
          ('lnu:А-10', 'lnu', 'А-10', 'А-10', 'а-10', '${now}');
      `);
      const ambig = await resolveCanonicalGroupKey(db.asD1(), 'lnu', 'a-10');
      assert.equal(ambig.matchedInCatalog, false, 'Ambiguous normalized labels across distinct groups must never merge');
    } finally {
      globalThis.fetch = origFetch;
      db.close();
    }
  });
});
