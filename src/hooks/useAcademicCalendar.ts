import { useCallback, useEffect, useMemo, useState } from 'react';
import { getApiBaseUrl, getStoredDeviceAuth } from '../services/apiClient';
import {
  computeAcademicSessionSummary,
  getAcademicEventsForDate,
  type AcademicEvent,
  type AcademicEventCompletion,
  type AcademicSessionSummary,
  type FacultyAcademicSource,
} from '../utils/academicCalendar';
import { readStorage, writeStorage } from '../utils/storage';

const ACADEMIC_CACHE_KEY = 'uni_schedule_academic_v1';
const ACADEMIC_COMPLETIONS_KEY = 'uni_schedule_academic_completions_v1';
const ACADEMIC_PENDING_SYNC_KEY = 'uni_schedule_academic_pending_sync_v1';

interface CachedAcademicBundle {
  profileKey: string;
  events: AcademicEvent[];
  facultySource: FacultyAcademicSource | null;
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
  refresh: () => Promise<void>;
}

function buildProfileKey(universityId: string, facultyId?: string, groupName?: string): string {
  return `${universityId}|${facultyId ?? ''}|${groupName ?? ''}`;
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
    const cached = readStorage<CachedAcademicBundle | null>(ACADEMIC_CACHE_KEY, null);
    return cached && cached.profileKey === profileKey ? cached.events : [];
  });

  const [facultySource, setFacultySource] = useState<FacultyAcademicSource | null>(() => {
    const cached = readStorage<CachedAcademicBundle | null>(ACADEMIC_CACHE_KEY, null);
    return cached && cached.profileKey === profileKey ? cached.facultySource : null;
  });

  const [completions, setCompletions] = useState<Record<string, AcademicEventCompletion>>(() =>
    readStorage<Record<string, AcademicEventCompletion>>(ACADEMIC_COMPLETIONS_KEY, {})
  );

  const [isLoading, setIsLoading] = useState(false);
  const [isOfflineCached, setIsOfflineCached] = useState(false);

  // Sync profile-scoped cache immediately on profile change
  useEffect(() => {
    const cached = readStorage<CachedAcademicBundle | null>(ACADEMIC_CACHE_KEY, null);
    if (cached && cached.profileKey === profileKey) {
      setEvents(cached.events);
      setFacultySource(cached.facultySource);
    } else {
      setEvents([]);
      setFacultySource(null);
    }
  }, [profileKey]);

  const flushPendingCompletions = useCallback(async () => {
    const apiBase = getApiBaseUrl();
    const auth = getStoredDeviceAuth();
    if (!apiBase || !auth?.syncToken) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const pending = readStorage<AcademicEventCompletion[]>(ACADEMIC_PENDING_SYNC_KEY, []);
    if (pending.length === 0) return;

    try {
      const res = await fetch(`${apiBase}/api/academic/completions`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.syncToken}`,
        },
        body: JSON.stringify({ completions: pending }),
      });
      if (res.ok) {
        writeStorage(ACADEMIC_PENDING_SYNC_KEY, []);
      }
    } catch {
      // Keep pending queue for next online retry
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    const apiBase = getApiBaseUrl();
    if (!apiBase) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOfflineCached(true);
      return;
    }

    setIsLoading(true);
    try {
      const params = new URLSearchParams({ universityId });
      if (facultyId) params.set('facultyId', facultyId);
      if (groupName) params.set('group', groupName);

      const res = await fetch(`${apiBase}/api/academic/calendar?${params.toString()}`, {
        method: 'GET',
      });
      if (!res.ok) {
        setIsOfflineCached(true);
        return;
      }

      const data = (await res.json()) as {
        events?: AcademicEvent[];
        facultySource?: FacultyAcademicSource | null;
      };
      const nextEvents = Array.isArray(data.events) ? data.events : [];
      const nextSource = data.facultySource ?? null;

      setEvents(nextEvents);
      setFacultySource(nextSource);
      setIsOfflineCached(false);

      writeStorage<CachedAcademicBundle>(ACADEMIC_CACHE_KEY, {
        profileKey,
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
        });
        if (compRes.ok) {
          const compData = (await compRes.json()) as {
            completions?: AcademicEventCompletion[];
          };
          if (Array.isArray(compData.completions)) {
            setCompletions((prev) => {
              const merged: Record<string, AcademicEventCompletion> = { ...prev };
              for (const remote of compData.completions!) {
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
      setIsOfflineCached(true);
    } finally {
      setIsLoading(false);
    }
  }, [enabled, universityId, facultyId, groupName, profileKey, flushPendingCompletions]);

  useEffect(() => {
    void refresh();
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
      setCompletions((prev) => {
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
      void flushPendingCompletions();
    },
    [flushPendingCompletions]
  );

  const getEventsForDate = useCallback(
    (dateIso: string) => getAcademicEventsForDate(events, dateIso),
    [events]
  );

  const isEventCompleted = useCallback(
    (eventId: string) => Boolean(completions[eventId]?.completed),
    [completions]
  );

  const sessionSummary = useMemo(
    () => computeAcademicSessionSummary(events, todayIso, completions),
    [events, completions, todayIso]
  );

  return {
    events,
    facultySource,
    completions,
    sessionSummary,
    isLoading,
    isOfflineCached,
    getEventsForDate,
    isEventCompleted,
    toggleEventCompleted,
    refresh,
  };
}
