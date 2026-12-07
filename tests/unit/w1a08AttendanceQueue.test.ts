import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  chunkAttendanceMutations,
  MAX_SYNC_BATCH_MUTATIONS,
  MAX_SYNC_LESSON_ID_LENGTH,
  partitionAttendanceMutationsForSync,
  type AttendanceMutation,
} from '../../src/services/attendanceSync';

function makeMutation(i: number, overrides?: Partial<AttendanceMutation>): AttendanceMutation {
  return {
    lessonId: `les-${i}`,
    lessonDate: '2026-12-07',
    status: 'attended',
    updatedAt: '2026-12-07T10:00:00.000Z',
    ...overrides,
  };
}

describe('W1A-08 (V5-040): Attendance Sync Queue Chunking & Invalid Record Quarantine', () => {
  it('handles 0, 1, exact boundary (250), and 501+ (1200) mutations cleanly into bounded chunks', () => {
    assert.deepEqual(chunkAttendanceMutations([]), []);

    const one = chunkAttendanceMutations([makeMutation(1)]);
    assert.equal(one.length, 1);
    assert.equal(one[0]?.length, 1);

    const exact = chunkAttendanceMutations(
      Array.from({ length: MAX_SYNC_BATCH_MUTATIONS }, (_, i) => makeMutation(i))
    );
    assert.equal(exact.length, 1);
    assert.equal(exact[0]?.length, MAX_SYNC_BATCH_MUTATIONS);

    const large = chunkAttendanceMutations(Array.from({ length: 1200 }, (_, i) => makeMutation(i)));
    assert.equal(large.length, 5);
    assert.equal(large.reduce((sum, c) => sum + c.length, 0), 1200);
    assert.ok(large.every((c) => c.length <= MAX_SYNC_BATCH_MUTATIONS));
  });

  it('respects byte size cap even when mutation count is below 250', () => {
    const bigItems = Array.from({ length: 20 }, (_, i) =>
      makeMutation(i, { lessonId: `l-${i}-${'x'.repeat(100)}` })
    );
    const chunks = chunkAttendanceMutations(bigItems, 250, 1024);
    assert.ok(chunks.length > 1, 'Small byte cap must split into multiple batches');
    assert.equal(chunks.reduce((sum, c) => sum + c.length, 0), 20);
  });

  it('quarantines invalid legacy lessonId (>128 chars) and malformed dates without silently losing diagnostics', () => {
    const oversizedId = 'a'.repeat(MAX_SYNC_LESSON_ID_LENGTH + 10);
    const input: AttendanceMutation[] = [
      makeMutation(1),
      makeMutation(2, { lessonId: oversizedId }),
      makeMutation(3, { lessonDate: 'not-a-date' }),
      makeMutation(4, { updatedAt: 'bad-iso' }),
    ];

    const { valid, quarantined } = partitionAttendanceMutationsForSync(input, '2026-12-07T12:00:00.000Z');
    assert.equal(valid.length, 1);
    assert.equal(valid[0]?.lessonId, 'les-1');
    assert.equal(quarantined.length, 3);
    assert.equal(quarantined[0]?.reason, 'invalid_lesson_id_length');
    assert.equal(quarantined[1]?.reason, 'invalid_lesson_date');
    assert.equal(quarantined[2]?.reason, 'invalid_updated_at');
  });
});
