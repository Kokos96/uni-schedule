import React, { useState } from 'react';
import { CaretDown, CaretUp, Database, DeviceMobile, X } from '@phosphor-icons/react';
import { readStorage, writeStorage } from '../../utils/storage';
import { useViewportCapability, type ViewportCapabilityStatus } from '../../utils/viewportCapability';
import { GlassCard } from '../ui/GlassCard';

export const VIEWPORT_MIGRATION_HINT_DISMISSED_KEY = 'uni_schedule_viewport_hint_dismissed_v1';

export interface ViewportMigrationCardProps {
  /** Optional override for deterministic testing. When omitted, uses live capability detection. */
  capabilityOverride?: ViewportCapabilityStatus;
  onJumpToBackup?: () => void;
}

export const ViewportMigrationCard: React.FC<ViewportMigrationCardProps> = ({
  capabilityOverride,
  onJumpToBackup,
}) => {
  const liveCapability = useViewportCapability();
  const status = capabilityOverride ?? liveCapability.status;

  const [dismissed, setDismissed] = useState<boolean>(() =>
    readStorage<boolean>(VIEWPORT_MIGRATION_HINT_DISMISSED_KEY, false)
  );
  const [stepsOpen, setStepsOpen] = useState(false);

  if (dismissed || status !== 'RESTRICTED_VIEWPORT') {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    writeStorage(VIEWPORT_MIGRATION_HINT_DISMISSED_KEY, true);
  };

  const handleGoToBackup = () => {
    if (onJumpToBackup) {
      onJumpToBackup();
      return;
    }
    const el = document.getElementById('backup-section');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <GlassCard
      variant="glass"
      padding="md"
      data-testid="viewport-migration-card"
      className="space-y-3 border-amber/30"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber/30 bg-amber-soft text-amber-fg">
            <DeviceMobile weight="duotone" className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="font-serif text-sm font-semibold tracking-[-0.01em] text-ink">
              Особливості оформлення на iPhone
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              На деяких встановленнях iOS верхня системна область може обмежувати відображення
              декоративних елементів. Це не впливає на роботу розкладу та основних функцій.
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
              За бажанням ви можете додати оновлену іконку застосунку та перенести свої дані за
              допомогою резервної копії.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          data-testid="viewport-migration-dismiss-btn"
          aria-label="Приховати підказку"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-elevated/70 text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
        >
          <X weight="regular" className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleGoToBackup}
          data-testid="viewport-migration-backup-btn"
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-amber/40 bg-amber-soft px-3 py-1.5 text-xs font-semibold text-amber-fg transition-colors hover:bg-amber/20 active:scale-[0.98]"
        >
          <Database weight="regular" className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Перейти до резервної копії</span>
        </button>

        <button
          type="button"
          onClick={() => setStepsOpen((prev) => !prev)}
          aria-expanded={stepsOpen}
          data-testid="viewport-migration-steps-toggle"
          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-line bg-surface-elevated/80 px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
        >
          <span>Інструкція перенесення</span>
          {stepsOpen ? (
            <CaretUp weight="regular" className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <CaretDown weight="regular" className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {stepsOpen && (
        <ol
          data-testid="viewport-migration-steps"
          className="list-decimal space-y-1.5 rounded-xl border border-line/80 bg-surface-elevated/55 py-2.5 pl-7 pr-3 text-xs leading-relaxed text-ink-secondary"
        >
          <li>
            У розділі «Резервна копія та перенесення» збережіть файл JSON у «Файли» (через
            «Поділитися» або «Завантажити JSON»).
          </li>
          <li>
            Відкрийте Uni Schedule у Safari та натисніть «Поділитися» ➔ «На початковий екран», щоб
            додати нову іконку.
          </li>
          <li>
            Відкрийте нову іконку та імпортуйте збережений файл JSON у розділі «Резервна копія».
          </li>
          <li>
            Перевірте свій розклад, відвідуваність, нотатки, дедлайни та за потреби увімкніть
            push-сповіщення на новій іконці. Стару іконку видаляйте лише після перевірки.
          </li>
        </ol>
      )}
    </GlassCard>
  );
};
