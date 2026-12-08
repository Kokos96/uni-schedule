import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellSlash,
  DeviceMobile,
  Info,
} from '@phosphor-icons/react';
import { getApiBaseUrl } from '../../services/apiClient';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  getCurrentPushSubscription,
  isIosDevice,
  isPushSupported,
  isStandalonePwa,
  subscribeDeviceToPush,
  syncNotificationPreferences,
  unsubscribeDeviceFromPush,
  type NotificationPreferences,
} from '../../services/pushClient';
import { PUSH_PREFS_UPDATED_EVENT } from '../../constants/events';
import { readStorage, writeStorage } from '../../utils/storage';
import { MetaChip } from '../ui/Badge';
import { GlassCard } from '../ui/GlassCard';
import { useToast } from '../ui/Toast';

export { PUSH_PREFS_UPDATED_EVENT };
const PUSH_PREFS_KEY = 'uni_schedule_push_prefs_v1';

export const NotificationsSettingsSection: React.FC = () => {
  const { toast } = useToast();
  const [prefs, setPrefs] = useState<NotificationPreferences>(() =>
    readStorage<NotificationPreferences>(
      PUSH_PREFS_KEY,
      DEFAULT_NOTIFICATION_PREFERENCES
    )
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isCheckingSubscription, setIsCheckingSubscription] = useState(true);
  const [isBackupPushRestored, setIsBackupPushRestored] = useState(() => {
    try {
      return window.localStorage.getItem('uni_schedule_backup_push_restored_v1') === '1';
    } catch {
      return false;
    }
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onPrefsUpdated = () => {
      setPrefs(
        readStorage<NotificationPreferences>(
          PUSH_PREFS_KEY,
          DEFAULT_NOTIFICATION_PREFERENCES
        )
      );
      try {
        setIsBackupPushRestored(
          window.localStorage.getItem('uni_schedule_backup_push_restored_v1') === '1'
        );
      } catch {
        // ignore
      }
    };
    window.addEventListener(PUSH_PREFS_UPDATED_EVENT, onPrefsUpdated);
    return () => window.removeEventListener(PUSH_PREFS_UPDATED_EVENT, onPrefsUpdated);
  }, []);

  const pushSupported = isPushSupported();
  const isIos = isIosDevice();
  const standalone = isStandalonePwa();
  const apiConfigured = Boolean(getApiBaseUrl());

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const sub = await getCurrentPushSubscription();
        if (!cancelled) {
          const active = Boolean(sub);
          setIsSubscribed(active);
          if (active) {
            try {
              window.localStorage.removeItem('uni_schedule_backup_push_restored_v1');
            } catch {
              // ignore
            }
            setIsBackupPushRestored(false);
          }
        }
      } catch {
        // Ignore if SW is not active yet
      } finally {
        if (!cancelled) {
          setIsCheckingSubscription(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const updatePrefs = (patch: Partial<NotificationPreferences>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    writeStorage(PUSH_PREFS_KEY, next);
    if (apiConfigured && isSubscribed) {
      void syncNotificationPreferences(next).catch(() => {});
    }
  };

  const handleEnablePush = async () => {
    setBusy(true);
    try {
      await subscribeDeviceToPush();
      setIsSubscribed(true);
      // v4.3.2: On new Push opt-in, enable release updates by default unless the user previously opted out explicitly.
      const explicitDecision = readStorage<string | null>('uni_schedule_release_push_decision_v1', null);
      const nextReleaseEnabled =
        explicitDecision === 'opt_out' ? false : true;
      if (!explicitDecision) {
        writeStorage('uni_schedule_release_push_decision_v1', 'opt_in');
      }
      const next = { ...prefs, enabled: true, releaseUpdatesEnabled: nextReleaseEnabled };
      setPrefs(next);
      writeStorage(PUSH_PREFS_KEY, next);
      await syncNotificationPreferences(next);
      toast.success('Push-сповіщення увімкнено');
    } catch (err) {
      toast.warning(
        err instanceof Error ? err.message : 'Не вдалося увімкнути сповіщення'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setBusy(true);
    try {
      await unsubscribeDeviceFromPush();
      setIsSubscribed(false);
      updatePrefs({ enabled: false });
      toast.info('Push-сповіщення вимкнено для цього пристрою');
    } catch {
      toast.warning('Не вдалося відписатися від сповіщень');
    } finally {
      setBusy(false);
    }
  };

  return (
    <GlassCard variant="glass" padding="lg" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary">
          <Bell weight="duotone" className="h-4 w-4 text-amber-fg" aria-hidden="true" />
          <span>Сповіщення (Push)</span>
        </div>

        <MetaChip
          variant={
            isSubscribed
              ? 'sage'
              : isIos && !standalone
                ? 'amber'
                : 'neutral'
          }
          mono
        >
          {isSubscribed
            ? 'Підписано'
            : isIos && !standalone
              ? 'Потрібен Home Screen'
              : 'Вимкнено'}
        </MetaChip>
      </div>

      {isIos && !standalone && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber/35 bg-amber-soft/70 p-3 text-xs text-ink">
          <DeviceMobile weight="duotone" className="mt-0.5 h-4 w-4 shrink-0 text-amber-fg" aria-hidden="true" />
          <div className="space-y-1 leading-relaxed">
            <p className="font-semibold">Для iPhone / iPad (iOS Safari):</p>
            <p className="text-ink-secondary">
              1. Натисніть «Поділитися» ➔ «На початковий екран».
              <br />
              2. Відкрийте застосунок з іконки на робочому столі та натисніть «Увімкнути сповіщення».
            </p>
          </div>
        </div>
      )}

      {!isCheckingSubscription && prefs.enabled && !isSubscribed && isBackupPushRestored && (
        <div
          data-testid="push-reenroll-notice"
          className="flex items-start gap-2 rounded-xl border border-amber/35 bg-amber-soft/60 p-3 text-xs leading-relaxed text-ink-secondary"
        >
          <Info weight="duotone" className="mt-0.5 h-4 w-4 shrink-0 text-amber-fg" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold text-ink">
              Параметри сповіщень відновлено з резервної копії
            </p>
            <p>
              Дозволи iOS і push-підписка не переносяться між іконками. Натисніть «Увімкнути
              сповіщення» нижче, щоб активувати їх на цій іконці. Якщо стара іконка ще має активну
              підписку, сповіщення можуть дублюватися, доки ви добровільно не вимкнете їх на старій
              іконці.
            </p>
          </div>
        </div>
      )}

      {!apiConfigured && (
        <div className="flex items-start gap-2 rounded-xl border border-line bg-surface-elevated/60 p-3 text-[11px] leading-relaxed text-ink-secondary">
          <Info weight="duotone" className="mt-0.5 h-4 w-4 shrink-0 text-amber-fg" aria-hidden="true" />
          <span>
            Серверний Cron/VAPID API (<code className="font-mono">VITE_API_BASE_URL</code>) ще не підключений у цьому середовищі. Налаштування збережуться локально.
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {!isSubscribed ? (
          <div className="w-full space-y-2">
            <button
              type="button"
              disabled={busy || !pushSupported || (isIos && !standalone)}
              onClick={() => void handleEnablePush()}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-amber/40 bg-amber px-3.5 text-xs font-semibold text-[#242522] transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-50"
            >
              <Bell weight="bold" className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Увімкнути сповіщення</span>
            </button>
            <p className="text-[11px] leading-snug text-ink-secondary">
              Включає нагадування про пари, підсумки дня/тижня та «Новини та оновлення» — кожну категорію можна вимкнути окремо нижче.
            </p>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDisablePush()}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-elevated px-3.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-terracotta/45 hover:text-terracotta-fg disabled:opacity-50"
          >
            <BellSlash weight="regular" className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Вимкнути на цьому пристрої</span>
          </button>
        )}
      </div>

      {/* One-time transparent confirmation for existing Push subscribers from <= v4.3.1 */}
      {isSubscribed &&
        !prefs.releaseUpdatesEnabled &&
        readStorage<string | null>('uni_schedule_release_push_decision_v1', null) === null && (
          <div
            data-testid="release-updates-existing-prompt"
            className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber/35 bg-amber-soft/60 p-3 text-xs"
          >
            <p className="min-w-0 flex-1 leading-snug text-ink">
              Отримувати короткі сповіщення про нові версії Uni Schedule?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  writeStorage('uni_schedule_release_push_decision_v1', 'opt_in');
                  updatePrefs({ releaseUpdatesEnabled: true });
                }}
                className="rounded-lg bg-amber px-2.5 py-1 text-[11px] font-semibold text-[#242522]"
              >
                Увімкнути
              </button>
              <button
                type="button"
                onClick={() => {
                  writeStorage('uni_schedule_release_push_decision_v1', 'opt_out');
                  updatePrefs({ releaseUpdatesEnabled: false });
                }}
                className="rounded-lg border border-line bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-ink-secondary"
              >
                Ні, дякую
              </button>
            </div>
          </div>
        )}

      {/* Granular Notification Preferences */}
      <div className="space-y-2.5 border-t border-line/70 pt-3">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="push-morning-time" className="text-xs font-medium text-ink">
            Ранковий дайджест
          </label>
          <div className="flex items-center gap-2">
            <input
              id="push-morning-time"
              type="time"
              value={prefs.morningTime}
              onChange={(e) => updatePrefs({ morningTime: e.target.value })}
              className="rounded-lg border border-line bg-surface-elevated/70 px-2 py-1 font-mono text-xs text-ink"
            />
            <input
              type="checkbox"
              aria-label="Увімкнути ранковий дайджест"
              checked={prefs.morningEnabled}
              onChange={(e) => updatePrefs({ morningEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#D88B45]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <label htmlFor="push-before-min" className="text-xs font-medium text-ink">
            Перед початком пари
          </label>
          <div className="flex items-center gap-2">
            <select
              id="push-before-min"
              value={prefs.beforeLessonMinutes}
              onChange={(e) =>
                updatePrefs({
                  beforeLessonMinutes: Number(e.target.value) as 5 | 10 | 15 | 30,
                })
              }
              className="rounded-lg border border-line bg-surface-elevated/70 px-2 py-1 font-mono text-xs text-ink"
            >
              <option value={5}>5 хв</option>
              <option value={10}>10 хв</option>
              <option value={15}>15 хв</option>
              <option value={30}>30 хв</option>
            </select>
            <input
              type="checkbox"
              aria-label="Увімкнути нагадування перед парою"
              checked={prefs.beforeLessonEnabled}
              onChange={(e) => updatePrefs({ beforeLessonEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#D88B45]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <label htmlFor="push-end-min" className="text-xs font-medium text-ink">
            До завершення пари
          </label>
          <div className="flex items-center gap-2">
            <select
              id="push-end-min"
              value={prefs.beforeEndMinutes}
              onChange={(e) =>
                updatePrefs({
                  beforeEndMinutes: Number(e.target.value) as 5 | 10 | 15,
                })
              }
              className="rounded-lg border border-line bg-surface-elevated/70 px-2 py-1 font-mono text-xs text-ink"
            >
              <option value={5}>5 хв</option>
              <option value={10}>10 хв</option>
              <option value={15}>15 хв</option>
            </select>
            <input
              type="checkbox"
              aria-label="Увімкнути нагадування до завершення пари"
              checked={prefs.beforeEndEnabled}
              onChange={(e) => updatePrefs({ beforeEndEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#D88B45]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <label htmlFor="push-evening-time" className="text-xs font-medium text-ink">
            Вечірній підсумок дня
          </label>
          <div className="flex items-center gap-2">
            <input
              id="push-evening-time"
              type="time"
              value={prefs.eveningTime}
              onChange={(e) => updatePrefs({ eveningTime: e.target.value })}
              className="rounded-lg border border-line bg-surface-elevated/70 px-2 py-1 font-mono text-xs text-ink"
            />
            <input
              type="checkbox"
              aria-label="Увімкнути вечірній підсумок"
              checked={prefs.eveningEnabled}
              onChange={(e) => updatePrefs({ eveningEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#D88B45]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <label htmlFor="push-friday-time" className="text-xs font-medium text-ink">
            П'ятничний підсумок тижня
          </label>
          <div className="flex items-center gap-2">
            <input
              id="push-friday-time"
              type="time"
              value={prefs.fridayTime}
              onChange={(e) => updatePrefs({ fridayTime: e.target.value })}
              className="rounded-lg border border-line bg-surface-elevated/70 px-2 py-1 font-mono text-xs text-ink"
            />
            <input
              type="checkbox"
              aria-label="Увімкнути п'ятничний підсумок"
              checked={prefs.fridayEnabled}
              onChange={(e) => updatePrefs({ fridayEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#D88B45]"
            />
          </div>
        </div>

        {/* Academic Calendar & Winter Session Reminders (v4.3.3) */}
        <div className="border-t border-line/70 pt-3 space-y-2.5" data-testid="academic-reminders-settings">
          <div>
            <p className="text-xs font-semibold text-ink">
              Сесія та академічні нагадування
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-ink-secondary">
              Нагадування про іспити, заліки та консультації за київським часом. Якщо точний час ще уточнюється, нагадування за 1 годину не надсилається.
            </p>
          </div>
          <label className="flex items-center justify-between gap-2 text-xs text-ink">
            <span>Іспит за 24 години</span>
            <input
              type="checkbox"
              data-testid="academic-exam-24h-toggle"
              checked={prefs.exam24hEnabled !== false}
              onChange={(e) => updatePrefs({ exam24hEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#D88B45]"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-xs text-ink">
            <span>Іспит за 1 годину (коли відомий час)</span>
            <input
              type="checkbox"
              data-testid="academic-exam-1h-toggle"
              checked={prefs.exam1hEnabled !== false}
              onChange={(e) => updatePrefs({ exam1hEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#D88B45]"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-xs text-ink">
            <span>Нагадування про залік напередодні (18:00)</span>
            <input
              type="checkbox"
              data-testid="academic-credit-eve-toggle"
              checked={prefs.creditEveEnabled !== false}
              onChange={(e) => updatePrefs({ creditEveEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#D88B45]"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-xs text-ink">
            <span>Консультації та зміни в офіційному розкладі</span>
            <input
              type="checkbox"
              data-testid="academic-consultation-toggle"
              checked={prefs.consultationEnabled !== false}
              onChange={(e) =>
                updatePrefs({
                  consultationEnabled: e.target.checked,
                  academicChangeEnabled: e.target.checked,
                })
              }
              className="h-4 w-4 accent-[#D88B45]"
            />
          </label>
        </div>

        {/* Independent Release Updates / News category (default OFF) */}
        <div className="border-t border-line/70 pt-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <label
                htmlFor="push-release-updates"
                className="block text-xs font-semibold text-ink"
              >
                Новини та оновлення
              </label>
              <p className="mt-0.5 text-[11px] leading-snug text-ink-secondary">
                Отримуй сповіщення про нові версії Uni Schedule та їхні можливості.
              </p>
              {!pushSupported && (
                <p className="mt-1 text-[11px] text-amber-fg">
                  Цей браузер не підтримує Web Push-сповіщення.
                </p>
              )}
              {pushSupported &&
                typeof Notification !== 'undefined' &&
                Notification.permission === 'denied' && (
                  <p className="mt-1 text-[11px] text-terracotta-fg">
                    Дозвіл на сповіщення заблоковано в налаштуваннях браузера.
                  </p>
                )}
            </div>
            <input
              id="push-release-updates"
              data-testid="release-updates-toggle"
              type="checkbox"
              aria-label="Новини та оновлення"
              checked={Boolean(prefs.releaseUpdatesEnabled)}
              onChange={(e) => {
                writeStorage(
                  'uni_schedule_release_push_decision_v1',
                  e.target.checked ? 'opt_in' : 'opt_out'
                );
                updatePrefs({ releaseUpdatesEnabled: e.target.checked });
              }}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#D88B45]"
            />
          </div>
        </div>
      </div>
    </GlassCard>
  );
};
