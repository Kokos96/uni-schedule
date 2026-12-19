import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'workers/api/migrations');

describe('OMEGA-010: Redundant token_hash index removal preserves UNIQUE & indexed lookup', () => {
  it('drops idx_user_devices_token_hash while keeping sqlite_autoindex_user_devices_1 active', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON;');
    for (const file of fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort()) {
      db.exec(fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'));
    }

    const explicitIdx = db
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_user_devices_token_hash'`)
      .all();
    assert.equal(explicitIdx.length, 0, 'Redundant explicit index idx_user_devices_token_hash must be dropped');

    const planRows = db
      .prepare(`EXPLAIN QUERY PLAN SELECT id, user_id FROM user_devices WHERE token_hash = ?`)
      .all('abc123') as Array<{ detail?: string }>;
    const planText = planRows.map((r) => String(r.detail ?? '')).join(' | ');
    assert.match(
      planText,
      /SEARCH user_devices USING INDEX sqlite_autoindex_user_devices_\d+ \(token_hash=\?\)/,
      `Expected sqlite_autoindex_user_devices_* SEARCH plan, got: ${planText}`
    );

    const now = '2026-12-19T12:00:00.000Z';
    db.prepare(`INSERT INTO users (id, created_at, updated_at) VALUES ('u1', ?, ?)`).run(now, now);
    db.prepare(
      `INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at)
       VALUES ('d1', 'u1', 'Phone', 'hash_unique_1', ?, ?)`
    ).run(now, now);

    assert.throws(() => {
      db.prepare(
        `INSERT INTO user_devices (id, user_id, device_name, token_hash, created_at, last_seen_at)
         VALUES ('d2', 'u1', 'Tablet', 'hash_unique_1', ?, ?)`
      ).run(now, now);
    }, /UNIQUE constraint failed/i);
  });
});
