import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveControllerChangeAction } from '../../src/hooks/useOnlineStatus';

describe('W1A-07 (V5-039): PWA Update Lifecycle & ControllerChange Deadlock Prevention', () => {
  it('ignores initial SW claim when hadControllerAtMount=false and user did NOT request update', () => {
    const decision = resolveControllerChangeAction({
      hadControllerAtMount: false,
      userRequestedUpdate: false,
      alreadyReloading: false,
    });
    assert.equal(decision.shouldReload, false);
    assert.equal(decision.reason, 'ignored:no-initial-controller');
  });

  it('ALWAYS reloads on user-confirmed update EVEN when hadControllerAtMount=false (first-visit session)', () => {
    const decision = resolveControllerChangeAction({
      hadControllerAtMount: false,
      userRequestedUpdate: true,
      alreadyReloading: false,
    });
    assert.equal(decision.shouldReload, true);
    assert.equal(decision.reason, 'user-confirmed-update');
  });

  it('ignores unsolicited controllerchange on existing controller (prevents unwanted splash reload)', () => {
    const decision = resolveControllerChangeAction({
      hadControllerAtMount: true,
      userRequestedUpdate: false,
      alreadyReloading: false,
    });
    assert.equal(decision.shouldReload, false);
    assert.equal(decision.reason, 'ignored:unsolicited-controllerchange');
  });

  it('prevents infinite reload loops when alreadyReloading=true', () => {
    const decision = resolveControllerChangeAction({
      hadControllerAtMount: true,
      userRequestedUpdate: true,
      alreadyReloading: true,
    });
    assert.equal(decision.shouldReload, false);
    assert.equal(decision.reason, 'ignored:already-reloading');
  });
});
