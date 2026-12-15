import { matchesAcademicScope, type AcademicPayload } from '../utils/academicScope';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ensureRegisteredDevice, getApiBaseUrl, getStoredDeviceAuth } from '../services/apiClient';
import {
  computeAcademicSessionSummary,
  getAcademicEventsForDate,
  type AcademicEvent,
  type AcademicEventCompletion,
  type AcademicSessionSummary,
  type FacultyAcademicSource,
} from '../utils/academicCalendar';
import { mergeAcademicCompletionsMap } from '../utils/backupMerge';
import { readStorage, writeStorage } from '../utils/storage';

const ACADEMIC_CACHE_KEY = 'uni_schedule_academic_v2';
const ACADEMIC_COMPLETIONS_KEY = 'uni_schedule_academic_completions_v1';
const ACADEMIC_PENDING_SYNC_KEY = 'uni_schedule_academic_pending_sync_v1';

interface CachedAcademicBundle extends AcademicPayload {
  profileKey: string;
  fetchedAt: string;
}

export interface UseAcademicCalendarOptions {
  universityId?: string;
  facultyId?: string;
  groupName?: string;
  todayIso: string;
  enabled?: boolean;
}

export interface UseAcademicCalendarResult {
  events: AcademicEvent[];
  facultySource: FacultyAcademicSource | null;
  completions: Record<string, AcademicEventCompletion>;
  sessionSummary: AcademicSessionSummary;
  isLoading: boolean;
  isOfflineCached: boolean;
  getEventsForDate: (dateIso: string) => AcademicEvent[];
  isEventCompleted: (eventId: string) => boolean;
  toggleEventCompleted: (eventId: string, note?: string) => void;
  replaceCompletions: (nextCompletions: Readonly<Record<string, AcademicEventCompletion>>) => void;
  mergeCompletions: (incomingCompletions: Readonly<Record<string, AcademicEventCompletion>>) => void;
  clearCompletionsLocalOnly: () => void;
  refresh: () => Promise<void>;
}

function buildProfileKey(universityId: string, facultyId?: string, groupName?: string): string {
  return `${universityId}|${facultyId ?? ''}|${groupName ?? ''}`;
}

function readCachedBundle(profileKey: string): CachedAcademicBundle | null {
  const scoped = readStorage<CachedAcademicBundle | null>(
    `${ACADEMIC_CACHE_KEY}:${encodeURIComponent(profileKey)}`, null
  );
  // Pre-scope v1 bundles have no ownership attestation. Leave them untouched.
  return scoped?.profileKey === profileKey && matchesAcademicScope(scoped, profileKey) ? scoped : null;
}

export function useAcademicCalendar({
  universityId = 'lnu',
  facultyId,
  groupName,
  todayIso,
  enabled = true,
}: UseAcademicCalendarOptions): UseAcademicCalendarResult {
  const profileKey = buildProfileKey(universityId, facultyId, groupName);

  const [events, setEvents] = useState<AcademicEvent[]>(() => {
    return readCachedBundle(profileKey)?.events ?? [];
  });

  const [facultySource, setFacultySource] = useState<FacultyAcademicSource | null>(() => {
    return readCachedBundle(profileKey)?.facultySource ?? null;
  });

  const [completions, setCompletions] = useState<Record<string, AcademicEventCompletion>>(() =>
    readStorage<Record<string, AcademicEventCompletion>>(ACADEMIC_COMPLETIONS_KEY, {})
  );

  const completionsRef = useRef(completions);
  // Execute domain/storage work once, outside React's replayable state updater.
  const applyCompletionTransaction = useCallback((transaction: (previous: Record<string, AcademicEventCompletion>) => Record<string, AcademicEventCompletion>) => {
    const next = transaction(completionsRef.current);
    completionsRef.current = next;
    setCompletions(next);
  }, []);

  const [isLoading, setIsLoading] = useState(false);
  const [isOfflineCached, setIsOfflineCached] = useState(false);
  const [loadedProfileKey, setLoadedProfileKey] = useState(profileKey);
  const requestVersion = useRef(0);
  const requestAbort = useRef<AbortController | null>(null);

  // Sync profile-scoped cache immediately on profile change
  useEffect(() => {
    requestVersion.current += 1;
    requestAbort.current?.abort();
    const cached = readCachedBundle(profileKey);
    if (cached) {
      setEvents(cached.events);
      setFacultySource(cached.facultySource);
    } else {
      setEvents([]);
      setFacultySource(null);
    }
    setLoadedProfileKey(profileKey);
    setIsLoading(false);
    setIsOfflineCached(false);
  }, [profileKey]);

  const flushPendingCompletions = useCallback(async () => {
    const apiBase = getApiBaseUrl();
    if (!apiBase) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const pending = readStorage<AcademicEventCompletion[]>(ACADEMIC_PENDING_SYNC_KEY, []);
    if (pending.length === 0) return;

    try {
      const auth = getStoredDeviceAuth() ?? (await ensureRegisteredDevice(apiBase));
      if (!auth?.syncToken) return;
      const res = await fetch(`${apiBase}/api/academic/completions`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.syncToken}`,
        },
        body: JSON.stringify({ completions: pending }),
      });
      if (res.ok) {
        const current = readStorage<AcademicEventCompletion[]>(ACADEMIC_PENDING_SYNC_KEY, []);
        const sent = new Map(pending.map((item) => [item.eventId, item.updatedAt]));
        writeStorage(ACADEMIC_PENDING_SYNC_KEY, current.filter((item) => sent.get(item.eventId) !== item.updatedAt));
      }
    } catch {
      // Keep pending queue for next online retry
    }
  }, []);

  const refresh = useCallback(async () => {
    requestAbort.current?.abort();
    const version = ++requestVersion.current;
    if (!enabled) {
      setIsLoading(false);
      return;
    }
    const apiBase = getApiBaseUrl();
    if (!apiBase) {
      setIsLoading(false);
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOfflineCached(true);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    requestAbort.current = controller;
    const ownsRequest = () => version === requestVersion.current && !controller.signal.aborted;
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ universityId, scopeVersion: '2' });
      if (facultyId) params.set('facultyId', facultyId);
      if (groupName) params.set('group', groupName);

      const res = await fetch(`${apiBase}/api/academic/calendar?${params.toString()}`, {
        method: 'GET',
        signal: controller.signal,
      });
      if (!ownsRequest()) return;
      if (!res.ok) {
        setIsOfflineCached(true);
        return;
      }

      const data: unknown = await res.json();
      if (!ownsRequest()) return;
      if (!matchesAcademicScope(data, profileKey)) {
        if (data && typeof data === 'object' && 'scopeStatus' in data && data.scopeStatus === 'invalid_scope') {
          setEvents([]);
          setFacultySource(null);
          writeStorage(`${ACADEMIC_CACHE_KEY}:${encodeURIComponent(profileKey)}`, null);
        }
        setIsOfflineCached(true);
        return;
      }
      const nextEvents = data.events;
      const nextSource = data.facultySource;

      setEvents(nextEvents);
      setFacultySource(nextSource);
      setLoadedProfileKey(profileKey);
      setIsOfflineCached(false);

      writeStorage<CachedAcademicBundle>(`${ACADEMIC_CACHE_KEY}:${encodeURIComponent(profileKey)}`, {
        profileKey,
        scopeStatus: data.scopeStatus,
        groupId: data.groupId,
        facultyId: data.facultyId,
        universityId: data.universityId,
        events: nextEvents,
        facultySource: nextSource,
        fetchedAt: new Date().toISOString(),
      });

      // Pull & merge remote personal completions when authenticated
      const auth = getStoredDeviceAuth();
      if (auth?.syncToken) {
        await flushPendingCompletions();
        const compRes = await fetch(`${apiBase}/api/academic/completions`, {
          headers: { Authorization: `Bearer ${auth.syncToken}` },
          signal: controller.signal,
        });
        if (!ownsRequest()) return;
        if (compRes.ok) {
          const compData = (await compRes.json()) as {
            completions?: AcademicEventCompletion[];
          };
          if (!ownsRequest()) return;
          if (Array.isArray(compData.completions)) {
            applyCompletionTransaction((prev) => {
              const merged: Record<string, AcademicEventCompletion> = { ...prev };
              const pendingIds = new Set(
                readStorage<AcademicEventCompletion[]>(ACADEMIC_PENDING_SYNC_KEY, []).map((item) => item.eventId)
              );
              for (const remote of compData.completions!) {
                if (pendingIds.has(remote.eventId)) continue;
                const local = merged[remote.eventId];
                if (!local || remote.updatedAt >= local.updatedAt) {
                  merged[remote.eventId] = remote;
                }
              }
              writeStorage(ACADEMIC_COMPLETIONS_KEY, merged);
              return merged;
            });
          }
        }
      }
    } catch {
      if (ownsRequest()) setIsOfflineCached(true);
    } finally {
      if (ownsRequest()) setIsLoading(false);
    }
  }, [enabled, universityId, facultyId, groupName, profileKey, flushPendingCompletions, applyCompletionTransaction]);

  useEffect(() => {
    void refresh();
    return () => {
      requestVersion.current += 1;
      requestAbort.current?.abort();
    };
  }, [refresh]);

  useEffect(() => {
    const onOnline = () => {
      void flushPendingCompletions();
      void refresh();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushPendingCompletions, refresh]);

  const toggleEventCompleted = useCallback(
    (eventId: string, note?: string) => {
      const nowIso = new Date().toISOString();
      applyCompletionTransaction((prev) => {
        const existing = prev[eventId];
        const nextItem: AcademicEventCompletion = {
          eventId,
          completed: !(existing?.completed ?? false),
          note: note !== undefined ? note : existing?.note,
          updatedAt: nowIso,
        };
        const updated = { ...prev, [eventId]: nextItem };
        writeStorage(ACADEMIC_COMPLETIONS_KEY, updated);

        const pending = readStorage<AcademicEventCompletion[]>(ACADEMIC_PENDING_SYNC_KEY, []);
        const filtered = pending.filter((p) => p.eventId !== eventId);
        filtered.push(nextItem);
        writeStorage(ACADEMIC_PENDING_SYNC_KEY, filtered);
        return updated;
      });
    },
    [applyCompletionTransaction]
  );

  const replaceCompletions = useCallback(
    (nextCompletions: Readonly<Record<string, AcademicEventCompletion>>) => {
      const nowIso = new Date().toISOString();
      applyCompletionTransaction((prev) => {
        const normalized: Record<string, AcademicEventCompletion> = {};
        const mutations: AcademicEventCompletion[] = [];

        for (const [key, item] of Object.entries(nextCompletions)) {
          const eventId = item.eventId || key;
          const stamped: AcademicEventCompletion = {
            eventId,
            completed: Boolean(item.completed),
            ...(typeof item.note === 'string' ? { note: item.note } : {}),
            updatedAt: item.updatedAt && item.updatedAt > nowIso ? item.updatedAt : nowIso,
          };
          normalized[eventId] = stamped;
          mutations.push(stamped);
        }

        // Enqueue tombstones for previously completed events removed by replace
        for (const [prevId, prevItem] of Object.entries(prev)) {
          if (!normalized[prevId] && prevItem.completed) {
            mutations.push({
              eventId: prevId,
              completed: false,
              updatedAt: nowIso,
            });
          }
        }

        writeStorage(ACADEMIC_COMPLETIONS_KEY, normalized);
        if (mutations.length > 0) {
          const pending = readStorage<AcademicEventCompletion[]>(ACADEMIC_PENDING_SYNC_KEY, []);
          const byId = new Map(pending.map((p) => [p.eventId, p]));
          for (const m of mutations) byId.set(m.eventId, m);
          writeStorage(ACADEMIC_PENDING_SYNC_KEY, Array.from(byId.values()));
        }
        return normalized;
      });
    },
    [applyCompletionTransaction]
  );

  const mergeCompletions = useCallback(
    (incomingCompletions: Readonly<Record<string, AcademicEventCompletion>>) => {
      applyCompletionTransaction((prev) => {
        const merged = mergeAcademicCompletionsMap(prev, incomingCompletions);
        const mutations: AcademicEventCompletion[] = [];
        for (const [eventId, item] of Object.entries(merged)) {
          const old = prev[eventId];
          if (
            !old ||
            old.completed !== item.completed ||
            old.note !== item.note ||
            item.updatedAt > old.updatedAt
          ) {
            mutations.push(item);
          }
        }
        writeStorage(ACADEMIC_COMPLETIONS_KEY, merged);
        if (mutations.length > 0) {
          const pending = readStorage<AcademicEventCompletion[]>(ACADEMIC_PENDING_SYNC_KEY, []);
          const byId = new Map(pending.map((p) => [p.eventId, p]));
          for (const m of mutations) byId.set(m.eventId, m);
          writeStorage(ACADEMIC_PENDING_SYNC_KEY, Array.from(byId.values()));
        }
        return merged;
      });
    },
    [applyCompletionTransaction]
  );

  // V5-037 (Option C): Device-local clear removes ONLY local completion state & pending queue
  // without emitting server-side delete tombstones.
  const clearCompletionsLocalOnly = useCallback(() => {
    completionsRef.current = {};
    setCompletions({});
    writeStorage(ACADEMIC_COMPLETIONS_KEY, {});
    writeStorage(ACADEMIC_PENDING_SYNC_KEY, []);
  }, []);

  useEffect(() => {
    void flushPendingCompletions();
  }, [completions, flushPendingCompletions]);

  const visibleEvents = useMemo(() => loadedProfileKey === profileKey ? events : [], [loadedProfileKey, profileKey, events]);
  const visibleFacultySource = loadedProfileKey === profileKey ? facultySource : null;

  const getEventsForDate = useCallback(
    (dateIso: string) => getAcademicEventsForDate(visibleEvents, dateIso),
    [visibleEvents]
  );

  const isEventCompleted = useCallback(
    (eventId: string) => Boolean(completions[eventId]?.completed),
    [completions]
  );

  const sessionSummary = useMemo(
    () => computeAcademicSessionSummary(visibleEvents, todayIso, completions),
    [visibleEvents, completions, todayIso]
  );

  return useMemo(() => ({
    events: visibleEvents,
    facultySource: visibleFacultySource,
    completions,
    sessionSummary,
    isLoading,
    isOfflineCached,
    getEventsForDate,
    isEventCompleted,
    toggleEventCompleted,
    replaceCompletions,
    mergeCompletions,
    clearCompletionsLocalOnly,
    refresh,
  }), [
    visibleEvents,
    visibleFacultySource,
    completions,
    sessionSummary,
    isLoading,
    isOfflineCached,
    getEventsForDate,
    isEventCompleted,
    toggleEventCompleted,
    replaceCompletions,
    mergeCompletions,
    clearCompletionsLocalOnly,
    refresh
  ]);
}
