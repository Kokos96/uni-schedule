import React, { useId, useRef, useState } from 'react';
import {
  ArrowsClockwise,
  CheckCircle,
  ClipboardText,
  CloudSlash,
  Copy,
  Database,
  DownloadSimple,
  Export,
  FileJs,
  GitMerge,
  HardDrive,
  Trash,
  UploadSimple,
  Warning,
} from '@phosphor-icons/react';
import { AttendanceRecord, UserSettings } from '../../types';
import {
  BackupFormat,
  BackupPresentSections,
  BackupValidationSuccess,
  PortableNotificationPreferences,
  ReleasePushDecision,
  UniScheduleBackupData,
} from '../../types/backup';
import { DeadlineItem, LessonNote } from '../../types/notes';
import type { AcademicEventCompletion } from '../../utils/academicCalendar';
import {
  buildBackupPayload,
  formatBackupFilename,
  MAX_BACKUP_BYTES,
  parseAndValidateBackup,
} from '../../utils/backup';
import type { RecoverableWriteResult } from '../../utils/backupRecovery';
import type { NotificationPreferences } from '../../services/pushClient';
import { readStorage } from '../../utils/storage';
import { MetaChip } from '../ui/Badge';
import { GlassCard } from '../ui/GlassCard';
import { ModalDrawer } from '../ui/ModalDrawer';
import { useToast } from '../ui/Toast';

export interface BackupImportMeta {
  format: BackupFormat;
  isPartialAttendanceOnly: boolean;
  presentSections: BackupPresentSections;
}

export interface BackupSectionProps {
  attendanceRecords: readonly AttendanceRecord[];
  settings: UserSettings;
  notes: readonly LessonNote[];
  deadlines: readonly DeadlineItem[];
  academicCompletions?: Readonly<Record<string, AcademicEventCompletion>>;
  onImportReplace: (
    data: UniScheduleBackupData,
    meta?: BackupImportMeta
  ) => RecoverableWriteResult | void;
  onImportMerge: (
    data: UniScheduleBackupData,
    meta?: BackupImportMeta
  ) => RecoverableWriteResult | void;
  onClearAll?: () => void;
  onClearLocal?: () => void;
  onClearAccountSynced?: () => Promise<{ ok: true } | { ok: false; message: string }>;
  className?: string;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function readPortablePreferencesForExport(): {
  statsOnlyMyLessons?: boolean;
  notificationPreferences?: PortableNotificationPreferences;
  seenReleases?: string[];
} {
  const statsOnlyMyLessons = readStorage<boolean | null>(
    'uni_schedule_stats_only_my_lessons_v1',
    null
  );
  const rawPushPrefs = readStorage<NotificationPreferences | null>(
    'uni_schedule_push_prefs_v1',
    null
  );
  const rawReleaseDecision = readStorage<string | null>(
    'uni_schedule_release_push_decision_v1',
    null
  );
  const releasePushDecision: ReleasePushDecision | null | undefined =
    rawReleaseDecision === 'opt_in' || rawReleaseDecision === 'opt_out'
      ? rawReleaseDecision
      : undefined;

  const notificationPreferences: PortableNotificationPreferences | undefined = rawPushPrefs
    ? {
        ...rawPushPrefs,
        ...(releasePushDecision !== undefined ? { releasePushDecision } : {}),
      }
    : undefined;

  const rawSeenReleases = readStorage<unknown>('uni_schedule_seen_releases_v1', null);
  const seenReleases = Array.isArray(rawSeenReleases)
    ? rawSeenReleases.filter((item): item is string => typeof item === 'string')
    : undefined;

  return {
    ...(typeof statsOnlyMyLessons === 'boolean' ? { statsOnlyMyLessons } : {}),
    ...(notificationPreferences ? { notificationPreferences } : {}),
    ...(seenReleases && seenReleases.length > 0 ? { seenReleases } : {}),
  };
}

function canShareBackupFile(file: File): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  if (typeof navigator.canShare === 'function') {
    try {
      return navigator.canShare({ files: [file] });
    } catch {
      return false;
    }
  }
  return false;
}

export const BackupSection: React.FC<BackupSectionProps> = ({
  attendanceRecords,
  settings,
  notes,
  deadlines,
  academicCompletions = {},
  onImportReplace,
  onImportMerge,
  onClearAll,
  onClearLocal,
  onClearAccountSynced,
  className,
}) => {
  const { toast } = useToast();
  const fileInputId = useId();
  const pasteTextareaId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pastedJson, setPastedJson] = useState('');
  const [importError, setImportError] = useState<{
    message: string;
    details?: string[];
  } | null>(null);
  const [pendingImport, setPendingImport] = useState<BackupValidationSuccess | null>(null);
  const [confirmClearLocalOpen, setConfirmClearLocalOpen] = useState(false);
  const [confirmClearAccountOpen, setConfirmClearAccountOpen] = useState(false);
  const [accountConfirmPhrase, setAccountConfirmPhrase] = useState('');
  const [accountClearBusy, setAccountClearBusy] = useState(false);
  const [accountClearError, setAccountClearError] = useState<string | null>(null);

  const academicCompletionCount = Object.keys(academicCompletions).length;

  const createSerializedBackup = () => {
    const portablePrefs = readPortablePreferencesForExport();
    const payload = buildBackupPayload({
      attendance: [...attendanceRecords],
      settings,
      notes: [...notes],
      deadlines: [...deadlines],
      academicCompletions: { ...academicCompletions },
      ...portablePrefs,
    });
    return {
      filename: formatBackupFilename(),
      json: JSON.stringify(payload, null, 2),
    };
  };

  const handleDownloadJson = () => {
    const { filename, json } = createSerializedBackup();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // V5-043: Defer revokeObjectURL so iOS Safari / WebKit finishes initiating async blob download
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);

    toast.success('Резервну копію завантажено', {
      description: filename,
    });
  };

  const handleShareJson = async () => {
    const { filename, json } = createSerializedBackup();
    const file = new File([json], filename, { type: 'application/json' });

    if (canShareBackupFile(file)) {
      try {
        await navigator.share({
          files: [file],
          title: 'Резервна копія Uni Schedule',
          text: 'Локальна резервна копія даних Uni Schedule (збережіть у «Файли»)',
        });
        toast.success('Резервну копію передано через меню «Поділитися»', {
          description: filename,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          // User cancelled iOS Share Sheet — do not show an error
          return;
        }
        // Fallback to direct download if Share Sheet failed unexpectedly
      }
    }

    handleDownloadJson();
  };

  const handleCopyJson = async () => {
    const { json } = createSerializedBackup();
    const copied = await copyTextToClipboard(json);
    if (copied) {
      toast.success('JSON скопійовано в буфер обміну', {
        description: `Відміток: ${attendanceRecords.length}, нотаток: ${notes.length}, дедлайнів: ${deadlines.length}, сесія: ${academicCompletionCount}`,
      });
    } else {
      toast.error('Не вдалося скопіювати JSON', {
        description: 'Скористайтеся збереженням файлу нижче.',
      });
    }
  };

  const validateAndStageImport = (rawText: string) => {
    if (!rawText.trim()) {
      setImportError({
        message: 'Файл або поле введення порожнє. Вставте коректний JSON резервної копії.',
      });
      return;
    }

    const result = parseAndValidateBackup(rawText);
    if (!result.valid) {
      setImportError({
        message: result.error,
        details: result.details,
      });
      setPendingImport(null);
      return;
    }

    setImportError(null);
    setPendingImport(result);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > MAX_BACKUP_BYTES) {
      setImportError({
        message: `Розмір файлу перевищує дозволений ліміт (${Math.round(MAX_BACKUP_BYTES / (1024 * 1024))} МБ).`,
      });
      setPendingImport(null);
      return;
    }

    try {
      const content = await file.text();
      validateAndStageImport(content);
    } catch {
      setImportError({
        message: 'Не вдалося прочитати вибраний файл.',
      });
    }
  };

  const handleApplyImport = (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    const meta: BackupImportMeta = {
      format: pendingImport.format,
      isPartialAttendanceOnly: pendingImport.isPartialAttendanceOnly,
      presentSections: pendingImport.presentSections,
    };

    const result =
      mode === 'merge'
        ? onImportMerge(pendingImport.backup.data, meta)
        : onImportReplace(pendingImport.backup.data, meta);

    if (result && !result.ok) {
      setImportError({
        message: result.message,
        details: result.rollbackErrors.length > 0 ? result.rollbackErrors : undefined,
      });
      toast.error('Імпорт скасовано', {
        description: result.message,
      });
      return;
    }

    const summary = `Відміток: ${pendingImport.counts.attendance}, нотаток: ${pendingImport.counts.notes}, дедлайнів: ${pendingImport.counts.deadlines}${
      pendingImport.counts.academicCompletions > 0
        ? `, сесія: ${pendingImport.counts.academicCompletions}`
        : ''
    }`;

    if (mode === 'merge') {
      toast.success('Дані успішно об’єднано', {
        description: summary,
      });
    } else {
      toast.success('Дані відновлено з резервної копії', {
        description: summary,
      });
    }

    setPendingImport(null);
    setPastedJson('');
    setShowPasteBox(false);
    setImportError(null);
  };

  const handleConfirmClearLocal = () => {
    if (onClearLocal) {
      onClearLocal();
    } else if (onClearAll) {
      onClearAll();
    }
    setConfirmClearLocalOpen(false);
    toast.info('Локальні дані на цьому пристрої очищено', {
      description: 'Серверні дані акаунта та інші пристрої не змінювалися.',
    });
  };

  const handleConfirmClearAccount = async () => {
    if (!onClearAccountSynced || accountConfirmPhrase.trim().toUpperCase() !== 'ВИДАЛИТИ') {
      return;
    }
    setAccountClearBusy(true);
    setAccountClearError(null);
    try {
      const result = await onClearAccountSynced();
      if (!result.ok) {
        setAccountClearError(result.message);
        return;
      }
      setConfirmClearAccountOpen(false);
      setAccountConfirmPhrase('');
      toast.info('Синхронізовані дані акаунта видалено', {
        description: 'Відвідуваність та відмітки сесії очищено на сервері й синхронізовано між пристроями.',
      });
    } catch {
      setAccountClearError('Мережева помилка. Перевірте підключення та спробуйте ще раз.');
    } finally {
      setAccountClearBusy(false);
    }
  };

  const shareSupported =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function';

  return (
    <GlassCard
      variant="glass"
      padding="lg"
      id="backup-section"
      data-testid="backup-section"
      className={className}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber/30 bg-amber-soft text-amber-fg">
            <Database weight="duotone" className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-serif text-sm font-semibold tracking-[-0.01em] text-ink">
              Резервна копія та перенесення
            </h3>
            <p className="text-xs text-ink-secondary">
              Локальний експорт та імпорт JSON (v3, сумісний із v2/v1)
            </p>
          </div>
        </div>

        <MetaChip variant="neutral" mono>
          {attendanceRecords.length + notes.length + deadlines.length + academicCompletionCount}{' '}
          записів
        </MetaChip>
      </div>

      {/* Local cache, server sync and portable export have different scopes. */}
      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-line bg-surface-elevated/55 p-3">
        <HardDrive
          weight="duotone"
          className="mt-0.5 h-4 w-4 shrink-0 text-amber-fg"
          aria-hidden="true"
        />
        <p className="text-xs leading-relaxed text-ink-secondary">
          Резервна копія створюється повністю локально без передачі на сторонні сервери та включає
          профіль, налаштування оформлення, відвідуваність, нотатки, дедлайни, академічні відмітки
          й параметри сповіщень. Токени синхронізації та push-підписки не копіюються — дозволи на
          сповіщення потрібно ввімкнути окремо на новій іконці.
        </p>
      </div>

      {/* Current data summary chips */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <MetaChip variant="sage" mono>
          Відміток: {attendanceRecords.length}
        </MetaChip>
        <MetaChip variant="beige" mono>
          Нотаток: {notes.length}
        </MetaChip>
        <MetaChip variant="amber" mono>
          Дедлайнів: {deadlines.length}
        </MetaChip>
        {academicCompletionCount > 0 && (
          <MetaChip variant="neutral" mono>
            Сесія: {academicCompletionCount}
          </MetaChip>
        )}
      </div>

      {/* Export JSON */}
      <div className="mt-4 space-y-2">
        <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary">
          Експорт даних
        </span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {shareSupported && (
            <button
              type="button"
              data-testid="backup-share-btn"
              onClick={() => void handleShareJson()}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-amber/45 bg-amber-soft px-3.5 py-2 text-xs font-semibold text-amber-fg transition-colors hover:border-amber/70 hover:bg-amber/20 active:scale-[0.98] sm:col-span-2"
            >
              <Export weight="regular" className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Поділитися / Зберегти у «Файли»</span>
            </button>
          )}

          <button
            type="button"
            data-testid="backup-download-btn"
            onClick={handleDownloadJson}
            className={[
              'inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors active:scale-[0.98]',
              shareSupported
                ? 'border-line bg-surface-elevated/80 text-ink hover:border-line-strong hover:bg-surface-elevated'
                : 'border-amber/40 bg-amber-soft text-amber-fg hover:border-amber/65 hover:bg-amber/20',
            ].join(' ')}
          >
            <DownloadSimple weight="regular" className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Завантажити JSON</span>
          </button>

          <button
            type="button"
            data-testid="backup-copy-btn"
            onClick={() => void handleCopyJson()}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-line bg-surface-elevated/80 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-line-strong hover:bg-surface-elevated active:scale-[0.98]"
          >
            <Copy
              weight="regular"
              className="h-4 w-4 shrink-0 text-ink-secondary"
              aria-hidden="true"
            />
            <span>Копіювати JSON</span>
          </button>
        </div>
      </div>

      {/* Import JSON */}
      <div className="mt-4 space-y-2.5 border-t border-line/70 pt-4">
        <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary">
          Імпорт даних
        </span>

        <input
          ref={fileInputRef}
          id={fileInputId}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="sr-only"
        />

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            data-testid="backup-choose-file-btn"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-line bg-surface-elevated/80 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-amber/45 hover:bg-surface-elevated active:scale-[0.98]"
          >
            <UploadSimple
              weight="regular"
              className="h-4 w-4 shrink-0 text-amber-fg"
              aria-hidden="true"
            />
            <span>Обрати файл .json</span>
          </button>

          <button
            type="button"
            data-testid="backup-toggle-paste-btn"
            aria-expanded={showPasteBox}
            onClick={() => setShowPasteBox((prev) => !prev)}
            className={[
              'inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors active:scale-[0.98]',
              showPasteBox
                ? 'border-amber/45 bg-amber-soft text-amber-fg'
                : 'border-line bg-surface-elevated/80 text-ink-secondary hover:border-line-strong hover:text-ink',
            ].join(' ')}
          >
            <ClipboardText weight="regular" className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Вставити JSON</span>
          </button>
        </div>

        {showPasteBox && (
          <div className="space-y-2 rounded-xl border border-line bg-surface-elevated/50 p-3">
            <label
              htmlFor={pasteTextareaId}
              className="block text-xs font-medium text-ink-secondary"
            >
              Вставте вміст резервної копії JSON:
            </label>
            <textarea
              id={pasteTextareaId}
              data-testid="backup-paste-textarea"
              rows={4}
              value={pastedJson}
              onChange={(e) => setPastedJson(e.target.value)}
              placeholder='{"schemaVersion": 3, "data": ...}'
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-amber focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPasteBox(false);
                  setImportError(null);
                }}
                className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink"
              >
                Закрити
              </button>
              <button
                type="button"
                data-testid="backup-validate-btn"
                onClick={() => validateAndStageImport(pastedJson)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber/45 bg-amber-soft px-3 py-1.5 text-xs font-semibold text-amber-fg hover:bg-amber/20"
              >
                <FileJs weight="regular" className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Перевірити JSON</span>
              </button>
            </div>
          </div>
        )}

        {/* Validation Error Alert */}
        {importError && (
          <div
            role="alert"
            data-testid="backup-import-error"
            className="rounded-xl border border-terracotta/40 bg-terracotta-soft p-3 text-xs text-terracotta-fg"
          >
            <div className="flex items-start gap-2">
              <Warning weight="duotone" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-semibold">{importError.message}</p>
                {importError.details && importError.details.length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-ink-secondary">
                    {importError.details.map((detail, idx) => (
                      <li key={idx}>{detail}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* V5-037 Option C: Two clearly separated clear actions */}
      <div className="mt-4 space-y-2 border-t border-line/70 pt-4">
        <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary">
          Очищення даних
        </span>

        <button
          type="button"
          data-testid="clear-local-data-btn"
          onClick={() => setConfirmClearLocalOpen(true)}
          className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-terracotta/30 bg-terracotta-soft/70 px-3.5 py-2 text-xs font-semibold text-terracotta-fg transition-colors hover:border-terracotta/55 hover:bg-terracotta-soft active:scale-[0.98]"
        >
          <Trash weight="regular" className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Очистити дані лише на цьому пристрої</span>
        </button>

        {onClearAccountSynced && (
          <button
            type="button"
            data-testid="clear-account-synced-btn"
            onClick={() => {
              setAccountConfirmPhrase('');
              setAccountClearError(null);
              setConfirmClearAccountOpen(true);
            }}
            className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-terracotta/50 bg-transparent px-3.5 py-2 text-xs font-semibold text-terracotta-fg transition-colors hover:bg-terracotta-soft/60 active:scale-[0.98]"
          >
            <CloudSlash weight="regular" className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Видалити синхронізовані дані акаунта</span>
          </button>
        )}
      </div>

      {/* Import Confirmation ModalDrawer */}
      <ModalDrawer
        open={pendingImport !== null}
        onClose={() => setPendingImport(null)}
        title="Підтвердження імпорту"
        description="Оберіть режим застосування перевіреної резервної копії"
      >
        {pendingImport && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <MetaChip variant="sage" icon={<CheckCircle weight="duotone" className="h-3 w-3" />}>
                JSON валідний
              </MetaChip>
              <MetaChip variant="amber" mono>
                {pendingImport.format === 'v3'
                  ? 'Формат v3.0'
                  : pendingImport.format === 'v2'
                    ? 'Формат v2.0'
                    : 'Формат v1 (лише відвідуваність)'}
              </MetaChip>
            </div>

            {pendingImport.warnings.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-amber/35 bg-amber-soft p-3 text-xs text-amber-fg">
                {pendingImport.warnings.map((warn, i) => (
                  <p key={i} className="leading-relaxed">
                    {warn}
                  </p>
                ))}
              </div>
            )}

            {/* Exact preview counts */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-line bg-surface-elevated/70 p-3">
                <span className="block text-[11px] text-ink-secondary">Відвідуваність</span>
                <span className="mt-0.5 block font-mono text-lg font-bold tabular-nums text-ink">
                  {pendingImport.counts.attendance}
                </span>
              </div>
              <div className="rounded-xl border border-line bg-surface-elevated/70 p-3">
                <span className="block text-[11px] text-ink-secondary">Нотатки</span>
                <span className="mt-0.5 block font-mono text-lg font-bold tabular-nums text-ink">
                  {pendingImport.counts.notes}
                </span>
              </div>
              <div className="rounded-xl border border-line bg-surface-elevated/70 p-3">
                <span className="block text-[11px] text-ink-secondary">Дедлайни</span>
                <span className="mt-0.5 block font-mono text-lg font-bold tabular-nums text-ink">
                  {pendingImport.counts.deadlines}
                </span>
              </div>
              <div className="rounded-xl border border-line bg-surface-elevated/70 p-3">
                <span className="block text-[11px] text-ink-secondary">Академічні відмітки</span>
                <span className="mt-0.5 block font-mono text-lg font-bold tabular-nums text-ink">
                  {pendingImport.presentSections.academicCompletions
                    ? pendingImport.counts.academicCompletions
                    : '—'}
                </span>
              </div>
              <div className="rounded-xl border border-line bg-surface-elevated/70 p-3">
                <span className="block text-[11px] text-ink-secondary">Налаштування</span>
                <span className="mt-0.5 block text-sm font-semibold text-ink">
                  {pendingImport.counts.hasSettings
                    ? pendingImport.counts.hasSeasonalSettings
                      ? 'Повні (+ сезонні)'
                      : 'Базові'
                    : 'Відсутні'}
                </span>
              </div>
              <div className="rounded-xl border border-line bg-surface-elevated/70 p-3">
                <span className="block text-[11px] text-ink-secondary">Сповіщення</span>
                <span className="mt-0.5 block text-sm font-semibold text-ink">
                  {pendingImport.counts.hasNotificationPreferences ? 'Параметри включено' : 'Відсутні'}
                </span>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-line/80 bg-surface/60 p-3 text-xs text-ink-secondary">
              <p>
                <strong className="text-ink">Об&apos;єднати (Merge):</strong> збереже наявні записи
                й додасть нові (при збігу ID перемагають новіші зміни).
              </p>
              <p>
                <strong className="text-terracotta-fg">Замінити все (Replace):</strong> перезапише
                наявні розділи вмістом копії (відсутні у старій копії розділи залишаться без змін).
              </p>
            </div>

            {importError && (
              <div
                role="alert"
                data-testid="backup-modal-import-error"
                className="flex items-start gap-2 rounded-xl border border-terracotta/45 bg-terracotta-soft px-3.5 py-2.5 text-xs text-terracotta-fg"
              >
                <Warning weight="duotone" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{importError.message}</span>
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              <button
                type="button"
                data-testid="backup-apply-merge-btn"
                onClick={() => handleApplyImport('merge')}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-sage/45 bg-sage-soft px-4 py-2 text-xs font-semibold text-sage-fg transition-colors hover:bg-sage/25 active:scale-[0.98]"
              >
                <GitMerge weight="regular" className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Об&apos;єднати (Merge)</span>
              </button>

              <button
                type="button"
                data-testid="backup-apply-replace-btn"
                onClick={() => handleApplyImport('replace')}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-terracotta/45 bg-terracotta-soft px-4 py-2 text-xs font-semibold text-terracotta-fg transition-colors hover:bg-terracotta/25 active:scale-[0.98]"
              >
                <ArrowsClockwise weight="regular" className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Замінити все (Replace)</span>
              </button>
            </div>
          </div>
        )}
      </ModalDrawer>

      {/* Device-Local Clear Confirmation ModalDrawer */}
      <ModalDrawer
        open={confirmClearLocalOpen}
        onClose={() => setConfirmClearLocalOpen(false)}
        title="Очистити дані на цьому пристрої?"
        description="Локальне очищення браузера без видалення даних на сервері"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-amber/35 bg-amber-soft p-3.5 text-xs text-amber-fg">
            <Warning weight="duotone" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-1.5 leading-relaxed">
              <p>
                Буде видалено <strong className="font-semibold">лише на цьому пристрої</strong>:
                локальні відмітки відвідуваності ({attendanceRecords.length}), відмітки сесії (
                {academicCompletionCount}), нотатки ({notes.length}) та дедлайни ({deadlines.length}
                ).
              </p>
              <p>
                Дані на сервері та на інших підключених пристроях <strong>не видаляються</strong>.
                Профіль групи та налаштування залишаються без змін.
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setConfirmClearLocalOpen(false)}
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-line bg-surface-elevated px-4 py-2 text-xs font-semibold text-ink hover:border-line-strong"
            >
              Скасувати
            </button>
            <button
              type="button"
              data-testid="confirm-clear-local-btn"
              onClick={handleConfirmClearLocal}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-terracotta/50 bg-terracotta-soft px-4 py-2 text-xs font-semibold text-terracotta-fg hover:bg-terracotta/25"
            >
              <Trash weight="regular" className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Очистити локально</span>
            </button>
          </div>
        </div>
      </ModalDrawer>

      {/* Account-Wide Synchronized Delete ModalDrawer */}
      <ModalDrawer
        open={confirmClearAccountOpen}
        onClose={() => {
          if (!accountClearBusy) setConfirmClearAccountOpen(false);
        }}
        title="Видалити синхронізовані дані акаунта?"
        description="Поширюється на сервер та всі підключені пристрої"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-terracotta/45 bg-terracotta-soft p-3.5 text-xs text-terracotta-fg">
            <Warning weight="duotone" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-1.5 leading-relaxed">
              <p>
                Буде безповоротно очищено синхронізовану <strong>відвідуваність</strong> та{' '}
                <strong>відмітки сесії</strong> у вашому акаунті на сервері та на всіх пов&apos;язаних
                пристроях. Сервер зафіксує маркери видалення, щоб старі офлайн-копії не відновили
                видалені записи.
              </p>
              <p>
                Нотатки та дедлайни зберігаються лише локально й цією дією не зачіпаються.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-amber/40 bg-amber-soft px-3.5 py-2 text-xs font-semibold text-amber-fg transition-colors hover:bg-amber/20"
          >
            <DownloadSimple weight="regular" className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Рекомендовано: спершу зберегти резервну копію JSON</span>
          </button>

          <div className="space-y-1.5">
            <label
              htmlFor="clear-account-confirm-input"
              className="block text-xs font-medium text-ink-secondary"
            >
              Для підтвердження введіть слово <strong className="font-mono text-ink">ВИДАЛИТИ</strong>:
            </label>
            <input
              id="clear-account-confirm-input"
              data-testid="clear-account-confirm-input"
              type="text"
              autoComplete="off"
              value={accountConfirmPhrase}
              onChange={(e) => setAccountConfirmPhrase(e.target.value)}
              placeholder="ВИДАЛИТИ"
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-terracotta focus:outline-none"
            />
          </div>

          {accountClearError && (
            <div
              role="alert"
              className="rounded-xl border border-terracotta/45 bg-terracotta-soft px-3 py-2 text-xs text-terracotta-fg"
            >
              {accountClearError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={accountClearBusy}
              onClick={() => setConfirmClearAccountOpen(false)}
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-line bg-surface-elevated px-4 py-2 text-xs font-semibold text-ink hover:border-line-strong disabled:opacity-50"
            >
              Скасувати
            </button>
            <button
              type="button"
              data-testid="confirm-clear-account-btn"
              disabled={
                accountClearBusy ||
                accountConfirmPhrase.trim().toUpperCase() !== 'ВИДАЛИТИ'
              }
              onClick={() => void handleConfirmClearAccount()}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-terracotta/55 bg-terracotta-soft px-4 py-2 text-xs font-semibold text-terracotta-fg hover:bg-terracotta/25 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CloudSlash weight="regular" className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{accountClearBusy ? 'Видалення…' : 'Видалити в акаунті'}</span>
            </button>
          </div>
        </div>
      </ModalDrawer>
    </GlassCard>
  );
};
