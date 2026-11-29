export interface OfflineReadinessStatus {
  /** True ONLY when active SW confirms shell + built assets are cached AND schedule data is saved locally. */
  ready: boolean;
  swCached: boolean;
  hasScheduleData: boolean;
  swVersion?: string;
  cachedAssets?: number;
}

export async function checkOfflineReadiness(hasScheduleData: boolean): Promise<OfflineReadinessStatus> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return { ready: false, swCached: false, hasScheduleData };
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const worker = reg?.active ?? navigator.serviceWorker.controller;
    if (!worker) {
      return { ready: false, swCached: false, hasScheduleData };
    }
    const swResult = await new Promise<{ ready: boolean; version?: string; cachedAssets?: number }>((resolve) => {
      const channel = new MessageChannel();
      const timer = window.setTimeout(() => resolve({ ready: false }), 1500);
      channel.port1.onmessage = (ev) => {
        window.clearTimeout(timer);
        const data = ev.data && typeof ev.data === 'object' ? ev.data : {};
        resolve({
          ready: Boolean(data.ready),
          version: typeof data.version === 'string' ? data.version : undefined,
          cachedAssets: typeof data.cachedAssets === 'number' ? data.cachedAssets : undefined,
        });
      };
      worker.postMessage({ type: 'CHECK_OFFLINE_READY' }, [channel.port2]);
    });
    return {
      ready: swResult.ready && hasScheduleData,
      swCached: swResult.ready,
      hasScheduleData,
      swVersion: swResult.version,
      cachedAssets: swResult.cachedAssets,
    };
  } catch {
    return { ready: false, swCached: false, hasScheduleData };
  }
}
