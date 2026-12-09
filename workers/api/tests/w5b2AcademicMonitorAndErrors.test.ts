import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  checkAcademicSourcesFreshness,
  handleGetAcademicCalendar,
  handleGetAcademicCompletions,
  handleGetAcademicSources,
  isTrustedAcademicSourceUrl,
} from '../src/routes/academic';
import { runNotificationCron } from '../src/push/scheduler';
import type { AuthContext, Env } from '../src/types';
import { RealSqliteD1 } from './helpers/realSqliteD1';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');

function makeFailingD1(errorMessage: string): D1Database {
  return {
    prepare() {
      return {
        bind() {
          return this;
        },
        async all() {
          throw new Error(errorMessage);
        },
        async first() {
          throw new Error(errorMessage);
        },
        async run() {
          throw new Error(errorMessage);
        },
      };
    },
  } as unknown as D1Database;
}

describe('Wave 5B.2 — V5-058 Academic API Errors, V5-062 URL Security & V5-032 Cron Monitor', () => {
  it('returns 503 DATABASE_UNAVAILABLE (not 200 []) on real D1 outages without leaking diagnostics (V5-058)', async () => {
    const failingEnv: Env = {
      DB: makeFailingD1('D1_ERROR: SQLITE_BUSY: database is locked on internal shard 42'),
    };
    const auth = { userId: 'u-1', deviceId: 'd-1' } as AuthContext;

    const rCal = await handleGetAcademicCalendar(
      new URL('https://api.example/api/academic/calendar?universityId=lnu&facultyId=1005&group=ФЕП-33с'),
      failingEnv,
      {}
    );
    assert.equal(rCal.status, 503);
    const calText = await rCal.text();
    assert.ok(calText.includes('DATABASE_UNAVAILABLE'));
    assert.ok(!calText.includes('SQLITE_BUSY') && !calText.includes('shard 42'), 'Must not leak internal D1 errors');

    const rSrc = await handleGetAcademicSources(
      new URL('https://api.example/api/academic/sources?universityId=lnu'),
      failingEnv,
      {}
    );
    assert.equal(rSrc.status, 503);

    const rComp = await handleGetAcademicCompletions(auth, failingEnv, {});
    assert.equal(rComp.status, 503);

    // Genuine missing pre-0011 table degrades gracefully with 200 + no-store
    const pre0011Env: Env = { DB: makeFailingD1('no such table: academic_events') };
    const rPre = await handleGetAcademicCalendar(
      new URL('https://api.example/api/academic/calendar?universityId=lnu'),
      pre0011Env,
      {}
    );
    assert.equal(rPre.status, 200);
    assert.equal(rPre.headers.get('Cache-Control'), 'no-store');
  });

  it('enforces HTTPS + *.lnu.edu.ua allowlist and redirect:error on academic source probes (V5-062)', async () => {
    // Allowlist checks
    assert.equal(isTrustedAcademicSourceUrl('https://electronics.lnu.edu.ua/academics/session.pdf'), true);
    assert.equal(isTrustedAcademicSourceUrl('https://lnu.edu.ua/wp-content/uploads/exams.pdf'), true);
    assert.equal(isTrustedAcademicSourceUrl('http://electronics.lnu.edu.ua/session.pdf'), false);
    assert.equal(isTrustedAcademicSourceUrl('https://169.254.169.254/latest/meta-data/'), false);
    assert.equal(isTrustedAcademicSourceUrl('https://127.0.0.1/admin'), false);
    assert.equal(isTrustedAcademicSourceUrl('https://evil.example/lnu.edu.ua'), false);
    assert.equal(isTrustedAcademicSourceUrl('https://user:pass@lnu.edu.ua/file.pdf'), false);
    assert.equal(isTrustedAcademicSourceUrl('https://lnu.edu.ua:8443/file.pdf'), false);

    const db = new RealSqliteD1(':memory:');
    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const staleTs = '2026-12-01T00:00:00.000Z';
      db.sqlite.exec(`
        INSERT INTO academic_sources (
          id, university_id, faculty_id, faculty_name, source_url, coverage_status,
          etag, discovered_files_count, covered_groups_count, events_count, change_detected, last_checked_at
        ) VALUES
          ('src-evil', 'lnu', '9999', 'Untrusted', 'https://169.254.169.254/latest/meta-data/', 'PARTIAL', '"e0"', 1, 1, 5, 0, '${staleTs}'),
          ('src-ok', 'lnu', '1005', 'ФЕКТ', 'https://electronics.lnu.edu.ua/session.pdf', 'VERIFIED', '"etag-v1"', 1, 10, 20, 0, '${staleTs}');
      `);

      const probedUrls: Array<{ url: string; redirect?: RequestRedirect; method?: string }> = [];
      const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        probedUrls.push({ url: String(input), redirect: init?.redirect, method: init?.method });
        return new Response(null, { status: 200, headers: { etag: '"etag-v2"' } });
      }) as typeof fetch;

      const res = await checkAcademicSourcesFreshness(
        { DB: db.asD1() },
        new Date('2026-12-09T01:05:00.000Z'),
        mockFetch
      );
      assert.equal(res.rejectedUrls, 1, 'Untrusted metadata IP URL must be rejected before fetch');
      assert.equal(res.checked, 1);
      assert.equal(res.changesDetected, 1);
      assert.equal(probedUrls.length, 1);
      assert.equal(probedUrls[0].url, 'https://electronics.lnu.edu.ua/session.pdf');
      assert.equal(probedUrls[0].redirect, 'error');
      assert.equal(probedUrls[0].method, 'HEAD');

      const okRow = db.sqlite
        .prepare(`SELECT change_detected, etag, events_count FROM academic_sources WHERE id = 'src-ok'`)
        .get() as { change_detected: number; etag: string; events_count: number };
      assert.equal(okRow.change_detected, 1);
      assert.equal(okRow.etag, '"etag-v2"');
      assert.equal(okRow.events_count, 20, 'Existing academic events count must remain intact');
    } finally {
      db.close();
    }
  });

  it('wires bounded academic source freshness check into Cron 03:05-03:09 Kyiv window only (V5-032)', async () => {
    const db = new RealSqliteD1(':memory:');
    const origFetch = globalThis.fetch;
    let headCalls = 0;

    try {
      db.applyMigrations(MIGRATIONS_DIR);
      const staleTs = '2026-12-01T00:00:00.000Z';
      db.sqlite.exec(`
        INSERT INTO academic_sources (
          id, university_id, faculty_id, faculty_name, source_url, coverage_status,
          etag, discovered_files_count, covered_groups_count, events_count, change_detected, last_checked_at
        ) VALUES
          ('src-cron', 'lnu', '1005', 'ФЕКТ', 'https://electronics.lnu.edu.ua/session.pdf', 'VERIFIED', '"v1"', 1, 10, 20, 0, '${staleTs}');
      `);

      globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === 'HEAD') headCalls += 1;
        return new Response(null, { status: 304 });
      }) as typeof fetch;

      const env: Env = { DB: db.asD1() };

      // 08:00 Europe/Kyiv (06:00 UTC) -> must NOT run freshness probe
      await runNotificationCron(env, new Date('2026-12-09T06:00:00.000Z'));
      assert.equal(headCalls, 0);

      // 03:05 Europe/Kyiv (01:05 UTC in winter) -> runs bounded freshness probe once
      await runNotificationCron(env, new Date('2026-12-09T01:05:00.000Z'));
      assert.equal(headCalls, 1);
    } finally {
      globalThis.fetch = origFetch;
      db.close();
    }
  });
});
