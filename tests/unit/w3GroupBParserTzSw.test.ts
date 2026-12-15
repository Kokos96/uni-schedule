import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { parseLnuScheduleHtml } from '../../src/integrations/universities/lnu/lnuParser';
import {
  computeAcademicSessionSummary,
  isDateInConfirmedSessionInterval,
  type AcademicEvent,
} from '../../src/utils/academicCalendar';
import { isTimeInCronWindow } from '../../workers/api/src/push/scheduler';

const ROOT = process.cwd();

describe('Wave 3 Group B (V5-022, V5-023, V5-024, V5-042, V5-043): Parser, Timezone, Multi-Day Session, SW & WebKit', () => {
  it('V5-022: parses literal "<" in subject, single-digit time 8:30, "Підгрупа 1" / "підг. 2", and mixed p_name + wish_gr_2 blocks', () => {
    const html = `<!doctype html><html><body>
      <h4>08.12.2026 <small>Вівторок</small></h4>
      <table class="table">
        <tr>
          <td>1</td>
          <td>8:30<br>9:50</td>
          <td>
            <span class="p_name">Алгоритми (n < 10)</span>
            <span class="p_type_name">Лекція</span>
            <span class="t_name">Доц. Тестовий</span>
            <span class="gr2_name">Підгрупа 1</span>
            <span class="room_name">101</span>
            <span class="wish_gr_2">Вибірковий курс</span>
            <span class="gr2_name">підг. 2</span>
          </td>
        </tr>
      </table>
    </body></html>`;

    const parsed = parseLnuScheduleHtml(
      html,
      {
        facultyId: '1004',
        groupId: 'lnu:TEST-11',
        groupName: 'TEST-11',
      },
      { sourceUrl: 'https://dekanat.lnu.edu.ua/cgi-bin/timetable.cgi?n=700', coveredFrom: '2026-12-05', coveredTo: '2026-12-22' }
    );

    assert.equal(parsed.lessons.length, 2, 'Should separate p_name and wish_gr_2 into 2 lessons');
    assert.equal(parsed.lessons[0]!.startTime, '08:30');
    assert.equal(parsed.lessons[0]!.endTime, '09:50');
    assert.equal(parsed.lessons[0]!.subject, 'Алгоритми (n < 10)');
    assert.equal(parsed.lessons[0]!.teacher, 'Доц. Тестовий');
    assert.equal(parsed.lessons[0]!.subgroup, 1);
    assert.equal(parsed.lessons[1]!.subject, 'Вибірковий курс');
    assert.equal(parsed.lessons[1]!.subgroup, 2);
  });

  it('V5-023: handles 23:56..23:59 midnight wrap-around in Cron window matching', () => {
    // Target 23:57 (1437), Cron tick at 00:00 (0) -> diff = 3 < 5 -> MATCH!
    assert.equal(isTimeInCronWindow(0, 23 * 60 + 57, 5), true);
    // Target 23:57 (1437), Cron tick at 00:05 (5) -> diff = 8 >= 5 -> NO MATCH
    assert.equal(isTimeInCronWindow(5, 23 * 60 + 57, 5), false);
    // Normal daytime check
    assert.equal(isTimeInCronWindow(8 * 60 + 2, 8 * 60, 5), true);
  });

  it('V5-024: preserves multi-day event endDate in session interval and upcoming/overdue summary', () => {
    const multiDayCredit: AcademicEvent = {
      id: 'ev_multi', academicYear: '2026-2027', semesterId: '2026-autumn', lastVerifiedAt: '2026-12-07T10:00:00Z',
      universityId: 'lnu',
      scopeType: 'group',
      groupId: 'lnu:TEST-11',
      eventType: 'credit',
      subject: 'Залікова сесія',
      date: '2026-12-14',
      endDate: '2026-12-18',
      confirmationStatus: 'confirmed',
    };

    // Middle day 2026-12-16 MUST be inside confirmed session interval and counted as upcoming (NOT overdue!)
    assert.equal(isDateInConfirmedSessionInterval([multiDayCredit], '2026-12-16'), true);
    assert.equal(isDateInConfirmedSessionInterval([multiDayCredit], '2026-12-18'), true);
    assert.equal(isDateInConfirmedSessionInterval([multiDayCredit], '2026-12-19'), false);

    const summary = computeAcademicSessionSummary([multiDayCredit], '2026-12-16', {});
    assert.equal(summary.upcomingCreditsCount, 1);
    assert.equal(summary.overdueUnfinishedEvent, null);
  });

  it('V5-042 & V5-043: verifies SW SHELL_CACHE alignment for /manifest.json & /icons/* and deferred revokeObjectURL', () => {
    const swSrc = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
    assert.match(swSrc, /staleWhileRevalidate\(request,\s*SHELL_CACHE,\s*event\)/);

    const backupUiSrc = fs.readFileSync(path.join(ROOT, 'src/components/settings/BackupSection.tsx'), 'utf8');
    assert.match(backupUiSrc, /setTimeout\(\(\) => URL\.revokeObjectURL\(url\),\s*10_000\)/);
  });
});
