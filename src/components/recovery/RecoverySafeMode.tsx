import React, { useState } from 'react';
import {
  retryStartupRecovery,
  type StartupRecoveryResult,
} from '../../utils/backupRecovery';

export interface RecoverySafeModeProps {
  initialResult: StartupRecoveryResult;
  onRecovered: () => void;
}

/**
 * Minimal fail-safe Recovery Safe Mode (V5-052 / V5-045).
 * Mounted instead of <App /> whenever interrupted-import rollback fails, ensuring
 * zero background sync, zero profile/attendance writes, and full retention of the
 * recovery journal until restoration succeeds.
 */
export const RecoverySafeMode: React.FC<RecoverySafeModeProps> = ({
  initialResult,
  onRecovered,
}) => {
  const [result, setResult] = useState<StartupRecoveryResult>(initialResult);
  const [attemptCount, setAttemptCount] = useState(1);

  const handleRetry = () => {
    const next = retryStartupRecovery();
    setAttemptCount((c) => c + 1);
    setResult(next);
    if (next.status === 'RECOVERY_SUCCESS' || next.status === 'NO_RECOVERY_REQUIRED') {
      onRecovered();
    }
  };

  return (
    <div
      data-testid="recovery-safe-mode"
      role="alertdialog"
      aria-labelledby="recovery-safe-title"
      aria-describedby="recovery-safe-desc"
      className="min-h-screen min-h-[100dvh] bg-canvas text-ink flex items-center justify-center p-4 sm:p-6"
    >
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-glass space-y-5">
        <div className="space-y-2">
          <span className="inline-flex items-center rounded-full border border-amber/35 bg-amber/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-fg">
            Безпечний режим відновлення
          </span>
          <h1 id="recovery-safe-title" className="font-serif text-xl font-semibold text-ink">
            Не вдалося завершити відновлення даних
          </h1>
          <p id="recovery-safe-desc" className="text-sm leading-relaxed text-ink-secondary">
            Попередній імпорт резервної копії було перервано, а відкат локального сховища
            завершився з помилкою (можливо, бракує вільної пам’яті браузера). Щоб уникнути
            втрати даних або помилкової синхронізації, звичайний запуск тимчасово призупинено.
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface-elevated p-3.5 text-xs text-ink-secondary space-y-1.5">
          <p className="font-semibold text-ink">
            Журнал відновлення збережено без змін (спроба №{attemptCount})
          </p>
          <p>
            Фонова синхронізація та запис даних вимкнені. Звільніть трохи пам’яті на пристрої
            або повторіть спробу відновлення нижче.
          </p>
          {result.errors.length > 0 && (
            <ul
              data-testid="recovery-safe-errors"
              className="mt-2 list-disc pl-4 space-y-1 font-mono text-[11px] text-rose"
            >
              {result.errors.slice(0, 4).map((err, idx) => (
                <li key={idx} className="break-words">
                  {err}
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          type="button"
          data-testid="recovery-safe-retry-btn"
          onClick={handleRetry}
          className="w-full min-h-[44px] rounded-2xl bg-amber px-4 py-3 text-sm font-semibold text-canvas shadow-elevated transition-opacity hover:opacity-95 active:scale-[0.99]"
        >
          Повторити відновлення
        </button>
      </div>
    </div>
  );
};
