import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LaunchPhase } from '../components/layout/AppSplash';
import {
  INSTALLED_APP_VERSION,
  getReleaseByVersionFromCatalog,
  type ReleaseEntry,
} from '../data/releaseMeta';
import {
  computeReleaseViewState,
  markReleaseSeen,
  mergeReleaseCatalogsCore,
  parseReleaseDeepLink,
  readCachedReleases,
  readLastInstalledVersion,
  readSeenReleaseIds,
  shouldDeferReleaseDeepLink,
  writeCachedReleases,
  writeLastInstalledVersion,
} from '../utils/releaseStateCore';
import { getApiBaseUrl } from '../services/apiClient';

interface ReleaseCommunicationOptions {
  launchPhase: LaunchPhase;
  isUnconfigured: boolean;
  notesDrawerOpen: boolean;
  closeNotesDrawer: () => void;
}

/** Owns release catalog, deep-link arbitration and release modal lifecycle only. */
export function useReleaseCommunication({launchPhase,isUnconfigured,notesDrawerOpen,closeNotesDrawer}: ReleaseCommunicationOptions) {
  // Release communication state (Stage C & D) — full catalog loaded lazily off the critical startup path
  const [builtinReleasesCatalog, setBuiltinReleasesCatalog] = useState<readonly ReleaseEntry[]>([]);
  const [releasesCatalogHydrated, setReleasesCatalogHydrated] = useState(false);
  const [publishedReleases, setPublishedReleases] = useState<ReleaseEntry[]>(() =>
    mergeReleaseCatalogsCore(readCachedReleases(), [])
  );
  const [seenReleaseIds, setSeenReleaseIds] = useState<string[]>(() => readSeenReleaseIds());
  const [lastInstalledVersion] = useState<string | null>(() => readLastInstalledVersion());
  const [whatsNewRelease, setWhatsNewRelease] = useState<ReleaseEntry | null>(null);
  const [updateHistoryOpen, setUpdateHistoryOpen] = useState(false);
  const [pendingDeepLink, setPendingDeepLink] = useState<{ version?: string; openHistory?: boolean } | null>(() =>
    typeof window !== 'undefined' ? parseReleaseDeepLink(window.location.search) : null
  );
  const autoWhatsNewHandledRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // Hydrate built-in release catalog lazily + background fetch from API (graceful offline fallback)
  useEffect(() => {
    let cancelled = false;
    void import('../data/releases')
      .then(({ RELEASES_CATALOG, getPublishedReleases }) => {
        if (cancelled) return;
        const builtinPublished = getPublishedReleases();
        setBuiltinReleasesCatalog(RELEASES_CATALOG);
        setPublishedReleases((prev) => mergeReleaseCatalogsCore(prev, builtinPublished));
        setReleasesCatalogHydrated(true);

        const apiBaseUrl = getApiBaseUrl();
        if (!apiBaseUrl || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
        return fetch(`${apiBaseUrl}/api/releases`, { cache: 'default' })
          .then((res) => (res.ok ? res.json() : null))
          .then((data: { releases?: ReleaseEntry[] } | null) => {
            if (cancelled || !data?.releases?.length) return;
            const merged = mergeReleaseCatalogsCore(data.releases, builtinPublished);
            writeCachedReleases(merged);
            setPublishedReleases(merged);
          })
          .catch(() => {
            // Offline / API unavailable — keep cached or built-in catalog
          });
      })
      .catch(() => {
        if (!cancelled) setReleasesCatalogHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Listen for Service Worker notificationclick deep-link messages in already-open windows
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; url?: string } | null;
      if (data?.type !== 'OPEN_DEEP_LINK' || typeof data.url !== 'string') return;
      try {
        const parsed = new URL(data.url, window.location.origin);
        if (parsed.origin !== window.location.origin) return;
        const link = parseReleaseDeepLink(parsed.search);
        if (link) setPendingDeepLink(link);
      } catch {
        // Ignore malformed URL
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  }, []);

  const releaseState = useMemo(
    () =>
      computeReleaseViewState({
        catalog: [...builtinReleasesCatalog.filter((r) => r.version === INSTALLED_APP_VERSION), ...publishedReleases],
        installedVersion: INSTALLED_APP_VERSION,
        lastInstalledVersion,
        seenReleaseIds,
        isUnconfigured: isUnconfigured,
      }),
    [builtinReleasesCatalog, publishedReleases, lastInstalledVersion, seenReleaseIds, isUnconfigured]
  );

  // Record installed version once launch completes
  useEffect(() => {
    if (launchPhase !== 'done') return;
    writeLastInstalledVersion(INSTALLED_APP_VERSION);
  }, [launchPhase]);

  // Handle pending deep link OR automatic post-upgrade "What's New" only AFTER launch animation settles
  // and never colliding with onboarding or other open modals
  useEffect(() => {
    if (launchPhase !== 'done') return;
    const isOnboarding = isUnconfigured;
    if (pendingDeepLink) {
      // Preserve deep link across onboarding instead of losing it or colliding with FirstLaunchOnboarding
      if (isOnboarding) return;
      // V5-054: Wait for lazy ./data/releases chunk hydration before consuming/clearing deep link
      if (
        shouldDeferReleaseDeepLink({
          pendingDeepLink,
          publishedReleases,
          catalogHydrated: releasesCatalogHydrated,
        })
      ) {
        return;
      }
      if (notesDrawerOpen) closeNotesDrawer();
      if (pendingDeepLink.openHistory) {
        setWhatsNewRelease(null);
        setUpdateHistoryOpen(true);
      } else {
        const target =
          (pendingDeepLink.version
            ? getReleaseByVersionFromCatalog(pendingDeepLink.version, publishedReleases, false)
            : null) ??
          releaseState.latestPublishedRelease;
        if (target) {
          setUpdateHistoryOpen(false);
          setWhatsNewRelease(target);
        }
      }
      setPendingDeepLink(null);
      if (typeof window !== 'undefined' && window.location.search.includes('view=release')) {
        const cleanUrl = window.location.pathname + window.location.hash;
        window.history.replaceState(null, '', cleanUrl);
      }
      return;
    }

    if (
      !autoWhatsNewHandledRef.current &&
      releaseState.autoShowRelease &&
      !notesDrawerOpen &&
      !updateHistoryOpen &&
      !whatsNewRelease
    ) {
      autoWhatsNewHandledRef.current = true;
      setWhatsNewRelease(releaseState.autoShowRelease);
    }
  }, [
    launchPhase,
    isUnconfigured,
    pendingDeepLink,
    publishedReleases,
    releasesCatalogHydrated,
    releaseState,
    notesDrawerOpen,
    closeNotesDrawer,
    updateHistoryOpen,
    whatsNewRelease,
  ]);

  const handleCloseWhatsNew = useCallback(() => {
    if (whatsNewRelease) {
      setSeenReleaseIds(markReleaseSeen(whatsNewRelease.id));
    }
    setWhatsNewRelease(null);
  }, [whatsNewRelease]);

  const handleOpenWhatsNewManual = useCallback(() => {
    const target =
      releaseState.installedRelease ??
      releaseState.latestPublishedRelease ??
      builtinReleasesCatalog[0] ??
      null;
    if (target) {
      setUpdateHistoryOpen(false);
      setWhatsNewRelease(target);
      return;
    }
    // V5-054: If clicked before background hydration completes, load catalog on demand
    void import('../data/releases')
      .then(({ RELEASES_CATALOG, getPublishedReleases }) => {
        if (!mountedRef.current) return;
        const builtinPublished = getPublishedReleases();
        setBuiltinReleasesCatalog(RELEASES_CATALOG);
        setPublishedReleases((prev) => mergeReleaseCatalogsCore(prev, builtinPublished));
        setReleasesCatalogHydrated(true);
        const fallback =
          getReleaseByVersionFromCatalog(INSTALLED_APP_VERSION, builtinPublished, false) ??
          builtinPublished[0] ??
          RELEASES_CATALOG[0] ??
          null;
        if (fallback) {
          setUpdateHistoryOpen(false);
          setWhatsNewRelease(fallback);
        }
      })
      .catch(() => {
        // Ignore chunk load failure while offline
      });
  }, [releaseState, builtinReleasesCatalog]);

  const handleOpenUpdateHistory = useCallback(() => {
    if (whatsNewRelease) {
      setSeenReleaseIds(markReleaseSeen(whatsNewRelease.id));
    }
    setWhatsNewRelease(null);
    setUpdateHistoryOpen(true);
  }, [whatsNewRelease]);

  return { releaseState, publishedReleases, whatsNewRelease, updateHistoryOpen, setUpdateHistoryOpen, setSeenReleaseIds, handleCloseWhatsNew, handleOpenWhatsNewManual, handleOpenUpdateHistory };
}
