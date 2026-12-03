import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { advanceDockScrollIntent, type DockScrollIntent } from '../../src/hooks/useScrollCompact';

describe('v4.4.0.1 dock direction hysteresis', () => {
  it('does not accept short alternating scroll movements as a direction', () => {
    let intent: DockScrollIntent = { direction: 0, pendingDistance: 0 };
    let applied = 0;
    for (const delta of Array.from({ length: 40 }, (_, i) => i % 2 ? -3 : 3)) {
      const movement = advanceDockScrollIntent(intent, delta);
      intent = movement.intent;
      applied += movement.delta;
    }
    assert.equal(applied, 0);
    assert.equal(intent.direction, 0);
  });

  it('accepts deliberate cumulative travel and then tracks continuous movement', () => {
    let intent: DockScrollIntent = { direction: 0, pendingDistance: 0 };
    for (const delta of [4, 4]) {
      const movement = advanceDockScrollIntent(intent, delta);
      assert.equal(movement.delta, 0);
      intent = movement.intent;
    }
    const accepted = advanceDockScrollIntent(intent, 4);
    assert.equal(accepted.intent.direction, 1);
    assert.equal(accepted.delta, 12);
    assert.equal(advanceDockScrollIntent(accepted.intent, 25).delta, 25);
  });

  it('requires a deliberate reversal before the dock can expand', () => {
    let intent: DockScrollIntent = { direction: 1, pendingDistance: 0 };
    for (const delta of [-4, -4]) {
      const movement = advanceDockScrollIntent(intent, delta);
      assert.equal(movement.delta, 0);
      assert.equal(movement.intent.direction, 1);
      intent = movement.intent;
    }
    const reversed = advanceDockScrollIntent(intent, -4);
    assert.equal(reversed.delta, -12);
    assert.equal(reversed.intent.direction, -1);
    assert.equal(advanceDockScrollIntent(reversed.intent, -20).delta, -20);
  });

  it('discards an abandoned reversal instead of accumulating separate gestures', () => {
    const initial: DockScrollIntent = { direction: 1, pendingDistance: 0 };
    const partial = advanceDockScrollIntent(initial, -8);
    const resumed = advanceDockScrollIntent(partial.intent, 3);
    assert.equal(resumed.intent.pendingDistance, 0);
    const later = advanceDockScrollIntent(resumed.intent, -5);
    assert.equal(later.delta, 0);
    assert.equal(later.intent.direction, 1);
    assert.deepEqual(initial, { direction: 1, pendingDistance: 0 });
  });

  it('ignores non-finite and subpixel noise without corrupting the current intent', () => {
    const intent: DockScrollIntent = { direction: -1, pendingDistance: 0 };
    for (const delta of [Number.NaN, Infinity, -Infinity, 0, 0.1, -0.4]) {
      const movement = advanceDockScrollIntent(intent, delta);
      assert.equal(movement.delta, 0);
      assert.equal(movement.intent, intent);
    }
  });
});
