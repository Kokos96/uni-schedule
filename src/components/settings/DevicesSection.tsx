import React, { useCallback, useEffect, useState } from 'react';
import { ArrowsClockwise, Devices, Trash, Warning } from '@phosphor-icons/react';
import {
  getStoredDeviceAuth,
  listDevicesFromBackend,
  revokeDeviceOnBackend,
  type RemoteDeviceInfo,
} from '../../services/apiClient';
import { MetaChip } from '../ui/Badge';
import { GlassCard } from '../ui/GlassCard';
import { ModalDrawer } from '../ui/ModalDrawer';
import { useToast } from '../ui/Toast';

const MAX_ACTIVE_DEVICES = 10;

export const DevicesSection: React.FC = () => {
  const { toast } = useToast();
  const [devices, setDevices] = useState<RemoteDeviceInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<RemoteDeviceInfo | null>(null);
  const [revoking, setRevoking] = useState(false);

  const hasAuth = Boolean(getStoredDeviceAuth()?.syncToken);

  const loadDevices = useCallback(async () => {
    if (!getStoredDeviceAuth()?.syncToken) {
      setDevices([]);
      setStatusError(null);
      return;
    }
    setLoading(true);
    setStatusError(null);
    const res = await listDevicesFromBackend();
    if (res.status === 'ok') {
      setDevices(res.devices);
    } else if (res.status === 'unauthorized') {
      setStatusError('Токен пристрою недійсний або відкликаний.');
    } else {
      setStatusError('Не вдалося завантажити список пристроїв (офлайн або сервер недоступний).');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadDevices();
  }, [loadDevices]);

  const activeDevices = devices.filter((d) => d.revokedAt === null);

  const handleConfirmRevoke = async () => {
    if (!pendingRevoke) return;
    setRevoking(true);
    const res = await revokeDeviceOnBackend(pendingRevoke.id);
    setRevoking(false);
    if (res.ok) {
      toast.success(`Доступ пристрою «${pendingRevoke.deviceName}» відкликано`);
      setPendingRevoke(null);
      void loadDevices();
    } else {
      toast.error(res.message);
    }
  };

  if (!hasAuth) return null;

  return (
    <GlassCard variant="matte" padding="lg" className="space-y-3.5" data-testid="devices-management-section">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Devices weight="duotone" className="h-4 w-4 shrink-0 text-amber-fg" aria-hidden="true" />
            <h3 className="font-serif text-sm font-semibold text-ink">Пов’язані пристрої</h3>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
            Максимум {MAX_ACTIVE_DEVICES} активних пристроїв на акаунт. Ви можете відкликати старі
            пристрої, щоб звільнити місце без втрати даних.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <MetaChip variant={activeDevices.length >= MAX_ACTIVE_DEVICES ? 'terracotta' : 'amber'} mono>
            {activeDevices.length}/{MAX_ACTIVE_DEVICES}
          </MetaChip>
          <button
            type="button"
            onClick={() => void loadDevices()}
            disabled={loading}
            aria-label="Оновити список пристроїв"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-elevated text-ink-secondary hover:border-amber/45 hover:text-ink disabled:opacity-50"
          >
            <ArrowsClockwise
              weight="regular"
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {activeDevices.length >= MAX_ACTIVE_DEVICES && (
        <div className="flex items-start gap-2 rounded-xl border border-amber/40 bg-amber-soft/70 p-3 text-xs text-ink">
          <Warning weight="duotone" className="mt-0.5 h-4 w-4 shrink-0 text-amber-fg" aria-hidden="true" />
          <span>
            Досягнуто ліміту ({MAX_ACTIVE_DEVICES} пристроїв). Відкличте невикористовуваний пристрій
            нижче, перш ніж підключати новий.
          </span>
        </div>
      )}

      {statusError && (
        <p className="rounded-xl border border-line bg-surface/60 px-3 py-2 text-xs text-ink-secondary">
          {statusError}
        </p>
      )}

      {activeDevices.length > 0 && (
        <ul className="space-y-2">
          {activeDevices.map((dev) => (
            <li
              key={dev.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-line/80 bg-surface/60 px-3 py-2.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-semibold text-ink">{dev.deviceName}</span>
                  {dev.isCurrent && <MetaChip variant="sage">Поточний</MetaChip>}
                </div>
                <p className="mt-0.5 font-mono text-[10.5px] text-ink-secondary">
                  Активність: {dev.lastSeenAt.slice(0, 10)}
                </p>
              </div>
              {!dev.isCurrent && (
                <button
                  type="button"
                  onClick={() => setPendingRevoke(dev)}
                  className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg border border-terracotta/40 bg-terracotta-soft/70 px-2.5 py-1 text-[11px] font-semibold text-terracotta-fg hover:bg-terracotta/25"
                >
                  <Trash weight="regular" className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Відкликати</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <ModalDrawer
        open={Boolean(pendingRevoke)}
        onClose={() => setPendingRevoke(null)}
        title="Відкликати доступ пристрою?"
        description="Синхронізація та push-сповіщення на цьому пристрої будуть зупинені"
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-ink-secondary">
            Пристрій <strong className="text-ink">«{pendingRevoke?.deviceName}»</strong> втратить
            доступ до синхронізації з сервером. Локальні дані на ньому залишаться, а у вашому
            акаунті звільниться місце для нового пристрою.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setPendingRevoke(null)}
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-line bg-surface-elevated px-4 py-2 text-xs font-semibold text-ink"
            >
              Скасувати
            </button>
            <button
              type="button"
              disabled={revoking}
              onClick={() => void handleConfirmRevoke()}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-terracotta/50 bg-terracotta-soft px-4 py-2 text-xs font-semibold text-terracotta-fg disabled:opacity-50"
            >
              <Trash weight="regular" className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{revoking ? 'Відкликання…' : 'Так, відкликати'}</span>
            </button>
          </div>
        </div>
      </ModalDrawer>
    </GlassCard>
  );
};
