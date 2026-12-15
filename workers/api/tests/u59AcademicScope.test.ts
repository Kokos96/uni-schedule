import assert from 'node:assert/strict';
import { it } from 'node:test';
import { RealSqliteD1 } from './helpers/realSqliteD1';
import type { Env } from '../src/types';
import { handleGetAcademicCalendar } from '../src/routes/academic';

it('U59 rejects inconsistent, ambiguous and unknown calendar scopes and retains unambiguous event owners', async () => {
  const db = new RealSqliteD1(':memory:');
  try {
    db.applyMigrations('workers/api/migrations');
    db.sqlite.exec(`
      INSERT INTO university_groups(id,university_id,faculty_id,group_code,group_name,group_name_norm,created_at)
      VALUES ('lnu:МВП-33с','lnu','1021','МВП-33с','МВП-33с','мвп-33с','2026-11-29'),
             ('lnu:ІНАМ-21с','lnu',NULL,'ІНАМ-21с','ІНАМ-21с','інам-21с','2026-11-29'),
             ('lnu:ІНА-35с','lnu','1007','ІНА-35с','ІНА-35с','іна-35с','2026-11-29');
      INSERT INTO academic_events(id,scope_type,faculty_id,group_id,academic_year,semester_id,event_type,subject,event_date,last_verified_at,updated_at)
      VALUES ('a','group','1010','lnu:МВП-33с','2026-2027','2026-autumn','exam','A','2026-12-19','2026-11-29','2026-11-29'),
             ('b','group','1007','lnu:ІНАМ-21с','2026-2027','2026-autumn','credit','B','2026-11-12','2026-11-29','2026-11-29');
    `);
    const query = async (q: string, status = 200) => {
      const r = await handleGetAcademicCalendar(new URL('https://local.invalid/?'+q),{DB:db.asD1()} as Env,{});
      assert.equal(r.status,status);
      return await r.json() as {scopeStatus:string; events:{id:string}[]};
    };
    await query('facultyId=1999',400);
    await query('group=A&group=B',400);
    for (const q of ['facultyId=1021&group=МВП-33с','facultyId=1010&group=МВП-33с','group=unknown','group=ІНАМ-21с&facultyId=1005']) {
      const body = await query(q);
      assert.deepEqual(body.events,[]);
      assert.equal(body.scopeStatus,'invalid_scope');
    }
    assert.equal((await query('group=ІНА-35с&facultyId=1007')).scopeStatus,'ok');
    assert.deepEqual((await query('groupId=lnu:IHAМ-21c&facultyId=1007')).events.map(e=>e.id),['b']);
    db.sqlite.exec(`INSERT INTO university_groups(id,university_id,faculty_id,group_code,group_name,group_name_norm,created_at)
      VALUES ('lnu:other','lnu','1005','ІНАМ-21с','ІНАМ-21с','інам-21с','2026-11-29')`);
    assert.equal((await query('group=ІНАМ-21с&facultyId=1007')).scopeStatus,'invalid_scope');
  } finally {
    db.close();
  }
});
