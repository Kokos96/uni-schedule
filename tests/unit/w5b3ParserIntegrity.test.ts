import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLnuScheduleHtml } from '../../src/integrations/universities/lnu/lnuParser';

const SELECTION = {
  universityId: 'lnu',
  facultyId: '1004',
  groupId: 'lnu:ФЕП-33с',
  groupName: 'ФЕП-33с',
};

test('W5B3-B (V5-022): preserves leading metadata spans before p_name while keeping mixed p_name + wish_gr_2 distinct', () => {
  const html = `<!doctype html><html><body>
    <h4>09.12.2026 <small>Середа</small></h4>
    <table class="table">
      <tr>
        <td>1</td>
        <td>8:30<br>9:50</td>
        <td>
          <span class="gr2_name">Підгрупа 2</span>
          <span class="p_type_name">П</span>
          <span class="t_name">Іваненко І.І.</span>
          <span class="room_name">215 (Фіз)</span>
          <span class="p_name">Алгоритми &lt;C++&gt;</span>
        </td>
      </tr>
      <tr>
        <td>2</td>
        <td>10:10<br>11:30</td>
        <td>
          <span class="p_name">Іноземна мова</span>
          <span class="t_name">Петренко О.В.</span>
          <span class="wish_gr_2">Вибіркова дисципліна</span>
        </td>
      </tr>
    </table>
  </body></html>`;

  const parsed = parseLnuScheduleHtml(html, SELECTION, {
    sourceUrl: 'https://dekanat.lnu.edu.ua/cgi-bin/timetable.cgi?n=700',
    coveredFrom: '2026-12-09',
    coveredTo: '2026-12-09',
  });

  // Pair 1: leading gr2_name, p_type_name, t_name, room_name preserved on the lesson!
  const pair1 = parsed.lessons.filter((l) => l.number === 1);
  assert.equal(pair1.length, 1);
  assert.equal(pair1[0]?.subject, 'Алгоритми <C++>');
  assert.equal(pair1[0]?.subgroup, 2);
  assert.equal(pair1[0]?.lessonType, 'П');
  assert.equal(pair1[0]?.teacher, 'Іваненко І.І.');
  assert.equal(pair1[0]?.room, '215 (Фіз)');

  // Pair 2: p_name + wish_gr_2 remain 2 distinct lessons in the same slot
  const pair2 = parsed.lessons.filter((l) => l.number === 2);
  assert.equal(pair2.length, 2);
  assert.equal(pair2[0]?.subject, 'Іноземна мова');
  assert.equal(pair2[1]?.subject, 'Вибіркова дисципліна');
});
