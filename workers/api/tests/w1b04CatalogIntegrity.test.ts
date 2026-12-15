import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { handleGetScheduleHistory } from '../src/routes/universities';
import type { Env } from '../src/types';

describe('W1B-04 (V5-021): Shared catalog integrity on /api/schedule/history', () => {
  it('never persists an untrusted facultyId query parameter into university_groups for an unverified group', async () => {
    const insertedGroupRows: Array<{ id: string; facultyId: unknown }> = [];
    const updatedGroupFacultyIds: unknown[] = [];
    const originalFetch = globalThis.fetch;

    const fakeDb = {
      prepare(sql: string) {
        let bound: unknown[] = [];
        return {
          bind(...args: unknown[]) {
            bound = args;
            return this;
          },
          async first() {
            return null;
          },
          async all() {
            return { results: [] };
          },
          async run() {
            if (sql.includes('INSERT OR IGNORE INTO university_groups')) {
              insertedGroupRows.push({
                id: String(bound[0]),
                facultyId: bound[2],
              });
            }
            if (sql.includes('UPDATE university_groups')) {
              updatedGroupFacultyIds.push(bound[0]);
            }
            return { success: true };
          },
        };
      },
      async batch(stmts: Array<{ run: () => Promise<unknown> }>) {
        const results = [];
        for (const stmt of stmts) {
          results.push(await stmt.run());
        }
        return results;
      },
    };

    try {
      // Valid minimal LNU HTML page with one dated table block (ASCII-safe so CP-1251 decode is exact)
      const html = `<!doctype html><html><body>
        <div class="col-md-6">
          <h4>01.10.2026 <small>Thu</small></h4>
          <table class="table table-bordered table-striped">
            <tr><td>1</td><td>08:30<br>09:50</td><td></td></tr>
          </table>
        </div>
      </body></html>`;

      globalThis.fetch = (async () =>
        new Response(html, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=windows-1251' },
        })) as typeof fetch;

      const url = new URL(
        'https://api.test/api/schedule/history?universityId=lnu&group=UNVERIFIED-99&facultyId=1019&from=2026-10-01&to=2026-10-07'
      );

      const res = await handleGetScheduleHistory(
        url,
        { DB: fakeDb as unknown as D1Database } as unknown as Env,
        {}
      );

      assert.equal(res.status, 200);
      assert.equal(insertedGroupRows.length, 1, 'Expected parent group row insert attempt');
      assert.equal(
        insertedGroupRows[0]?.facultyId,
        null,
        'Untrusted facultyId=1019 must NOT be written on INSERT into university_groups'
      );
      assert.equal(updatedGroupFacultyIds.length, 1, 'Expected university_groups coverage UPDATE');
      assert.equal(
        updatedGroupFacultyIds[0],
        null,
        'Untrusted facultyId=1019 must NOT be written on UPDATE university_groups'
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
