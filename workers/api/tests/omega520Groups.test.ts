import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { handleGetGroups } from '../src/routes/universities';
import type { Env } from '../src/types';
import { RealSqliteD1 } from './helpers/realSqliteD1';

test('directory course narrowing keeps inferred courses, raw homoglyph matches and strict faculty scope', async () => {
  const db = new RealSqliteD1();
  try {
    db.applyMigrations(path.resolve('workers/api/migrations'));
    const now = new Date().toISOString();
    db.sqlite.exec(`
      INSERT OR IGNORE INTO universities(id, name, short_name, city, support_status)
        VALUES ('lnu','LNU','LNU','Lviv','live');
      INSERT INTO schedule_sync_logs(id, group_id, status, entries_count, synced_at)
        VALUES ('fresh', 'lnu:__directory__', 'success', 4, '${now}');
      INSERT INTO university_groups(id, university_id, faculty_id, group_code, group_name, course, created_at)
        VALUES ('lnu:a','lnu',NULL,'a','ФЕП-33с',NULL,'${now}'),
               ('lnu:b','lnu',NULL,'b','ФЕП-34с',2,'${now}'),
               ('lnu:c','lnu',NULL,'c','ФЕП-35с',3,'${now}'),
               ('lnu:d','lnu','1005','d','НЕВ-31с',3,'${now}');
    `);
    const env = { DB: db.asD1() } as Env;
    const search = async (query: string) => {
      const url = new URL('https://example.invalid/api/universities/lnu/groups?' + query);
      const response = await handleGetGroups('lnu', url, env, {});
      assert.equal(response.status, 200);
      const result = await response.json() as { groups: { id: string }[] };
      return result.groups.map(g => g.id);
    };
    assert.deepEqual(await search('course=3&q=фeп'), ['a', 'c']); // Latin e
    assert.equal(db.metrics.totalRowsReturned, 5); // existence, sync log, three candidate rows
    assert.deepEqual(await search('course=3&facultyId=1005'), ['a', 'c']);
    assert.deepEqual(await search('q=феп-33&course=1'), []);
    assert.deepEqual(await search('course=3&facultyId=1005&includeAll=1'), ['d', 'a', 'c']);
    assert.equal(db.metrics.writeStatements, 0);
  } finally {
    db.close();
  }
});
