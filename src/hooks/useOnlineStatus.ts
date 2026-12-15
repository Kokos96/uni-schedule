import { useCallback, useEffect, useRef, useState } from 'react';

export interface SwUpdateEventDetail {
  registration?: ServiceWorkerRegistration;
  worker?: ServiceWorker;
  applyUpdate?: () => void;
}

export interface UpdateLifecycleDiagnostics {
  bannerShowCount: number;
  controllerChangeCount: number;
  reloadReasons: string[];
  lastEventAtMs: number | null;
}

declare global {
  interface Window {
    __pendingSwUpdate?: SwUpdateEventDetail | null;
    __uniUpdateDiag?: UpdateLifecycleDiagnostics;
  }
}

function getUpdateDiag(): UpdateLifecycleDiagnostics {
  if (typeof window === 'undefined') {
    return { bannerShowCount: 0, controllerChangeCount: 0, reloadReasons: [], lastEventAtMs: null };
  }
  if (!window.__uniUpdateDiag) {
    window.__uniUpdateDiag = {
      bannerShowCount: 0,
      controllerChangeCount: 0,
      reloadReasons: [],
      lastEventAtMs: null,
    };
  }
  return window.__uniUpdateDiag;
}

export interface UseOnlineStatusResult {
  isOnline: boolean;
  updateAvailable: boolean;
  applyUpdate: () => void;
  dismissUpdate: () => void;
}

export interface ControllerChangeDecisionInput {
  hadControllerAtMount: boolean;
  userRequestedUpdate: boolean;
  alreadyReloading: boolean;
}

export interface ControllerChangeDecision {
  shouldReload: boolean;
  reason: string;
}

/**
 * Pure decision function for Service Worker `controllerchange` handling (W1A-07 / V5-039).
 * Explicit user-confirmed update ALWAYS takes precedence over `!hadControllerAtMount`
 * so first-visit sessions never deadlock when a subsequent SW update is applied.
 */
export function resolveControllerChangeAction(
  input: ControllerChangeDecisionInput
): ControllerChangeDecision {
  if (input.alreadyReloading) {
    return { shouldReload: false, reason: 'ignored:already-reloading' };
  }
  if (input.userRequestedUpdate) {
    return { shouldReload: true, reason: 'user-confirmed-update' };
  }
  if (!input.hadControllerAtMount) {
    return { shouldReload: false, reason: 'ignored:no-initial-controller' };
  }
  return { shouldReload: false, reason: 'ignored:unsolicited-controllerchange' };
}

/** Track network connectivity and Service Worker update availability safely without reload loops. */
export const useOnlineStatus = (): UseOnlineStatusResult => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [updateAvailable, setUpdateAvailable] = useState<boolean>(false);

  const applyUpdateRef = useRef<(() => void) | null>(null);
  const activeWaitingWorkerRef = useRef<ServiceWorker | null>(null);
  const dismissedWorkerRef = useRef<ServiceWorker | null>(null);
  const userRequestedUpdateRef = useRef<boolean>(false);
  const reloadingRef = useRef<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const processUpdateDetail = (detail?: SwUpdateEventDetail | null) => {
      if (!detail) return;
      const incomingWorker = detail.worker ?? detail.registration?.waiting ?? null;

      // Never re-show the banner for the exact same waiting worker the user already dismissed
      if (incomingWorker && dismissedWorkerRef.current === incomingWorker) {
        return;
      }

      if (incomingWorker) {
        activeWaitingWorkerRef.current = incomingWorker;
      }
      if (detail.applyUpdate) {
        applyUpdateRef.current = detail.applyUpdate;
      } else if (incomingWorker) {
        applyUpdateRef.current = () => incomingWorker.postMessage({ type: 'SKIP_WAITING' });
      }

      const diag = getUpdateDiag();
      diag.bannerShowCount += 1;
      diag.lastEventAtMs = Math.round(performance.now());
      setUpdateAvailable(true);
    };

    const handleSwUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<SwUpdateEventDetail>;
      processUpdateDetail(customEvent.detail);
    };

    window.addEventListener('sw-update-available', handleSwUpdate);

    // Pick up any waiting SW discovered before React mounted
    if (window.__pendingSwUpdate) {
      processUpdateDetail(window.__pendingSwUpdate);
    }

    // Only reload on controllerchange when upgrading an already-controlled page
    // AND the user explicitly requested the update (prevents unsolicited reload / repeated splash).
    const hadControllerAtMount =
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      Boolean(navigator.serviceWorker.controller);

    const handleControllerChange = () => {
      const diag = getUpdateDiag();
      diag.controllerChangeCount += 1;
      diag.lastEventAtMs = Math.round(performance.now());

      const decision = resolveControllerChangeAction({
        hadControllerAtMount,
        userRequestedUpdate: userRequestedUpdateRef.current,
        alreadyReloading: reloadingRef.current,
      });
      if (!decision.shouldReload) {
        diag.reloadReasons.push(decision.reason);
        return;
      }
      reloadingRef.current = true;
      diag.reloadReasons.push(decision.reason);
      window.location.reload();
    };

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('sw-update-available', handleSwUpdate);
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener(
          'controllerchange',
          handleControllerChange
        );
      }
    };
  }, []);

  const applyUpdate = useCallback(() => {
    if (reloadingRef.current) return;
    userRequestedUpdateRef.current = true;
    setUpdateAvailable(false);
    if (typeof window !== 'undefined') {
      window.__pendingSwUpdate = null;
    }
    const waiting = activeWaitingWorkerRef.current;
    if (waiting && waiting.state === 'redundant' && typeof window !== 'undefined') {
      reloadingRef.current = true;
      const diag = getUpdateDiag();
      diag.reloadReasons.push('redundant-worker-fallback');
      window.location.reload();
      return;
    }
    if (applyUpdateRef.current) {
      applyUpdateRef.current();
      // Safety fallback if controllerchange stalls after explicit user confirmation
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          if (!reloadingRef.current && userRequestedUpdateRef.current) {
            reloadingRef.current = true;
            const diag = getUpdateDiag();
            diag.reloadReasons.push('user-confirmed-timeout-fallback');
            window.location.reload();
          }
        }, 2500);
      }
    } else if (typeof window !== 'undefined') {
      reloadingRef.current = true;
      const diag = getUpdateDiag();
      diag.reloadReasons.push('direct-apply-fallback');
      window.location.reload();
    }
  }, []);

  const dismissUpdate = useCallback(() => {
    if (activeWaitingWorkerRef.current) {
      dismissedWorkerRef.current = activeWaitingWorkerRef.current;
    }
    if (typeof window !== 'undefined') {
      window.__pendingSwUpdate = null;
    }
    setUpdateAvailable(false);
  }, []);

  return {
    isOnline,
    updateAvailable,
    applyUpdate,
    dismissUpdate,
  };
};
