import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getAcademicCoverageNotice,
  type AcademicEvent,
  type FacultyAcademicSource,
} from '../../src/utils/academicCalendar';

const source: FacultyAcademicSource = {
  id: 'src_lnu_1005', universityId: 'lnu', facultyId: '1005',
  facultyName: 'Факультет електроніки та комп’ютерних технологій',
  coverageStatus: 'PARTIAL', discoveredFilesCount: 6, coveredGroupsCount: 59,
  eventsCount: 361, lastCheckedAt: '2026-11-29T16:00:00Z',
  note: '2 записів/файлів потребують перевірки',
};

const event = (id: string, eventType: 'credit' | 'exam', scopeType: 'group' | 'university' = 'group'): AcademicEvent => ({
  id, universityId: 'lnu', scopeType, academicYear: '2026-2027',
  semesterId: '2026-autumn', eventType, subject: id,
  date: '2026-12-19', lastVerifiedAt: '2026-11-29T16:00:00Z',
  confirmationStatus: 'confirmed',
});

describe('v4.3.4.1 academic source coverage', () => {
  it('keeps faculty-level partial coverage separate from confirmed group events', () => {
    const events = [
      ...Array.from({ length: 6 }, (_, i) => event(`credit-${i}`, 'credit')),
      ...Array.from({ length: 3 }, (_, i) => event(`exam-${i}`, 'exam')),
      event('university-exam', 'exam', 'university'),
    ];
    const notice = getAcademicCoverageNotice(source, events, 'ФЕП-33с');
    assert.match(notice?.detail ?? '', /6 заліків і 3 іспитів/);
    assert.match(notice?.detail ?? '', /джерелах факультету/);
    assert.match(notice?.detail ?? '', /повноту особистого переліку поки не встановлено/);
    assert.doesNotMatch(notice?.short ?? '', /Дані сесії часткові/);
  });

  it('does not imply zero events proves complete or incomplete personal coverage', () => {
    const notice = getAcademicCoverageNotice(source, [], 'ФЕП-33с');
    assert.match(notice?.detail ?? '', /поки немає/);
    assert.match(notice?.detail ?? '', /повноту особистого переліку поки не встановлено/);
  });

  it('does not warn when the faculty source is verified', () => {
    assert.equal(getAcademicCoverageNotice({ ...source, coverageStatus: 'VERIFIED' }, [], 'ФЕП-33с'), null);
  });
});
