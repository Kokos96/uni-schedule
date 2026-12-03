import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computePairSnapshot,
  getCurrentPairClockInterval,
  subscribeCurrentPairClock,
} from '../../src/hooks/useCurrentPair';
import type { Lesson } from '../../src/types';

const NativeDate = Date;
const at = (hour: number, minute: number, second = 0, ms = 0) =>
  new NativeDate(2026, 11, 3, hour, minute, second, ms).getTime();
const lessons: Lesson[] = [
  { id: 'a', order: 1, name: 'First', startTime: '10:00', endTime: '10:01', type: 'Лекція', teacherId: '', classroomId: '', weekType: 'both' },
  { id: 'b', order: 2, name: 'Second', startTime: '10:02', endTime: '10:03', type: 'Лекція', teacherId: '', classroomId: '', weekType: 'both' },
];

function withClock(start: number, run: (clock: {
  advance: (ms: number) => void;
  deliverLate: (ms: number) => void;
  hide: () => void;
  show: () => void;
  focus: () => void;
  pending: () => number;
  listeners: () => number;
}) => void) {
  const descriptors = Object.fromEntries(
    ['Date', 'window', 'document'].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)])
  );
  let now = start;
  let nextId = 0;
  let visibility = 'visible';
  const timers = new Map<number, { callback: () => void; due: number }>();
  const documentListeners = new Map<string, Set<() => void>>();
  const windowListeners = new Map<string, Set<() => void>>();
  const target = (listeners: Map<string, Set<() => void>>) => ({
    addEventListener: (type: string, callback: () => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(callback);
    },
    removeEventListener: (type: string, callback: () => void) => listeners.get(type)?.delete(callback),
  });
  const emit = (listeners: Map<string, Set<() => void>>, type: string) =>
    [...(listeners.get(type) ?? [])].forEach((callback) => callback());
  class FakeDate extends NativeDate {
    constructor(value?: number) { super(value ?? now); }
    static now() { return now; }
  }
  Object.defineProperty(globalThis, 'Date', { configurable: true, value: FakeDate });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { ...target(documentListeners), get visibilityState() { return visibility; } },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      ...target(windowListeners),
      setTimeout: (callback: () => void, delay: number) => {
        const id = ++nextId;
        timers.set(id, { callback, due: now + delay });
        return id;
      },
      clearTimeout: (id: number) => timers.delete(id),
    },
  });
  const advance = (ms: number) => {
    const end = now + ms;
    while (true) {
      const next = [...timers.entries()].sort((a, b) => a[1].due - b[1].due)[0];
      if (!next || next[1].due > end) break;
      now = next[1].due;
      timers.delete(next[0]);
      next[1].callback();
    }
    now = end;
  };
  try {
    run({
      advance,
      deliverLate: (ms) => {
        now += ms;
        const next = [...timers.entries()].sort((a, b) => a[1].due - b[1].due)[0];
        assert.ok(next && next[1].due <= now);
        timers.delete(next[0]);
        next[1].callback();
      },
      hide: () => { visibility = 'hidden'; emit(documentListeners, 'visibilitychange'); },
      show: () => { visibility = 'visible'; emit(documentListeners, 'visibilitychange'); },
      focus: () => emit(windowListeners, 'focus'),
      pending: () => timers.size,
      listeners: () => [...documentListeners.values(), ...windowListeners.values()]
        .reduce((count, set) => count + set.size, 0),
    });
  } finally {
    for (const [name, descriptor] of Object.entries(descriptors)) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
}

describe('v4.4.0.1 current-pair clock', () => {
  it('updates the before-first countdown every second for 60 seconds', () => {
    withClock(at(9, 0), (clock) => {
      const remaining: number[] = [];
      const stop = subscribeCurrentPairClock((now) => {
        remaining.push(computePairSnapshot(lessons, now, true).secondsUntilNext);
      }, getCurrentPairClockInterval('before_first', true));
      for (let second = 1; second <= 60; second++) {
        clock.advance(1000);
        assert.equal(remaining.at(-1), 3600 - second);
        assert.equal(clock.pending(), 1);
      }
      assert.equal(remaining.length, 61);
      stop();
      assert.equal(clock.pending(), 0);
      assert.equal(clock.listeners(), 0);
    });
  });

  it('keeps sidebar/list observers slow and the three visible countdown states fast', () => {
    for (const state of ['before_first', 'in_lesson', 'break'] as const) {
      assert.equal(getCurrentPairClockInterval(state, true), 1000);
      assert.equal(getCurrentPairClockInterval(state, false), 30000);
    }
    assert.equal(getCurrentPairClockInterval('after_last', true), 30000);
    assert.equal(getCurrentPairClockInterval('no_classes', true), 30000);
  });

  it('derives remaining time from the clock after delayed callbacks without decrement drift', () => {
    withClock(at(9, 59, 0, 200), (clock) => {
      let remaining = 0;
      const stop = subscribeCurrentPairClock((now) => {
        remaining = computePairSnapshot(lessons, now, true).secondsUntilNext;
      }, 1000);
      assert.equal(remaining, 60);
      clock.deliverLate(7600);
      assert.equal(remaining, 53);
      clock.advance(200);
      assert.equal(remaining, 52);
      stop();
    });
  });

  it('suspends hidden timers, catches up on resume and cleans up wake listeners', () => {
    withClock(at(9, 59, 0), (clock) => {
      let ticks = 0;
      let remaining = 0;
      const stop = subscribeCurrentPairClock((now) => {
        ticks++;
        remaining = computePairSnapshot(lessons, now, true).secondsUntilNext;
      }, 1000);
      clock.hide();
      assert.equal(clock.pending(), 0);
      clock.advance(20000);
      assert.equal(ticks, 1);
      clock.show();
      assert.equal(ticks, 2);
      assert.equal(remaining, 40);
      assert.equal(clock.pending(), 1);
      clock.focus();
      assert.equal(clock.pending(), 1);
      stop();
      clock.advance(10000);
      clock.focus();
      clock.hide();
      clock.show();
      assert.equal(ticks, 3);
      assert.equal(clock.pending(), 0);
      assert.equal(clock.listeners(), 0);
    });
  });

  it('crosses start, lesson end, break end and final completion from current timestamps', () => {
    const snapshots: Array<ReturnType<typeof computePairSnapshot>> = [];
    withClock(at(9, 59, 59), (clock) => {
      const stop = subscribeCurrentPairClock((now) => snapshots.push(computePairSnapshot(lessons, now, true)), 1000);
      assert.equal(snapshots.at(-1)?.secondsUntilNext, 1);
      clock.advance(1000);
      assert.equal(snapshots.at(-1)?.status, 'in_lesson');
      assert.equal(snapshots.at(-1)?.remainingSeconds, 60);
      assert.equal(snapshots.at(-1)?.progressPercent, 0);
      clock.advance(59000);
      assert.equal(snapshots.at(-1)?.remainingSeconds, 1);
      clock.advance(1000);
      assert.equal(snapshots.at(-1)?.status, 'break');
      assert.equal(snapshots.at(-1)?.secondsUntilNext, 60);
      clock.advance(60000);
      assert.equal(snapshots.at(-1)?.currentLesson?.id, 'b');
      assert.equal(snapshots.at(-1)?.remainingSeconds, 60);
      clock.advance(60000);
      assert.equal(snapshots.at(-1)?.status, 'after_last');
      assert.equal(snapshots.at(-1)?.remainingSeconds, 0);
      stop();
    });
  });

  it('resolves updated schedules and selected non-today dates without changing lesson semantics', () => {
    const now = new NativeDate(at(10, 0, 30));
    assert.equal(computePairSnapshot(lessons, now, true).remainingSeconds, 30);
    assert.equal(computePairSnapshot([{ ...lessons[0], endTime: '10:05' }], now, true).remainingSeconds, 270);
    assert.equal(computePairSnapshot(lessons, now, false).status, 'no_classes');
    assert.equal(computePairSnapshot([], now, true).status, 'no_classes');
    assert.equal(computePairSnapshot(lessons, new NativeDate(2026, 11, 4, 0, 0), true).status, 'before_first');
  });
});
