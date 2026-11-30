import React, { useRef } from 'react';
import { BookOpen, Buildings, ClockCounterClockwise, Translate, Users } from '@phosphor-icons/react';
import { DEPARTMENT_OPTIONS, ELECTIVE_OPTIONS } from '../../constants/profile';
import { getLnuCatalogElectives } from '../../data/lnuElectiveCatalog';
import type {
  HistoryLoadProgress,
  HistoryLoadStatus,
  ScheduleActivationResult,
  ScheduleSyncStatus,
} from '../../hooks/useScheduleSource';
import type { UseSettingsResult } from '../../hooks/useSettings';
import type { StudentSelection } from '../../integrations/universities/types';
import type { ResolvedUserSettings, UserSettings } from '../../types';
import type { ParallelGroupDimension } from '../../utils/parallelGroups';
import { MetaChip, StatusDot } from '../ui/Badge';
import { GlassCard } from '../ui/GlassCard';
import { PremiumSelect, type PremiumSelectOption } from '../ui/PremiumSelect';
import { SegmentedControl, type SegmentedOption } from '../ui/SegmentedControl';
import { UniversitySelectorCard } from './UniversitySelectorCard';

type SubgroupString = '1' | '2';

const SUBGROUP_OPTIONS: Array<SegmentedOption<SubgroupString>> = [
  { value: '1', label: '1-ша підгрупа' },
  { value: '2', label: '2-га підгрупа' },
];

function handleRadioGroupKeyDown<T extends string>(
  event: React.KeyboardEvent<HTMLButtonElement>,
  items: ReadonlyArray<{ id: T }>,
  currentIndex: number,
  refs: React.MutableRefObject<Array<HTMLButtonElement | null>>,
  onSelect: (id: T) => void
) {
  let nextIndex: number | undefined;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    event.preventDefault();
    nextIndex = (currentIndex + 1) % items.length;
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    event.preventDefault();
    nextIndex = (currentIndex - 1 + items.length) % items.length;
  } else if (event.key === 'Home') {
    event.preventDefault();
    nextIndex = 0;
  } else if (event.key === 'End') {
    event.preventDefault();
    nextIndex = items.length - 1;
  }

  if (nextIndex !== undefined) {
    const nextItem = items[nextIndex];
    if (nextItem) {
      onSelect(nextItem.id);
      refs.current[nextIndex]?.focus();
    }
  }
}

function formatMissingElectiveLabel(key: string): string {
  const cleaned = key
    .replace(/^el_/, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return cleaned || key;
}

export interface ProfileSettingsSectionProps {
  resolved: ResolvedUserSettings;
  onUpdate: (newSettings: Partial<UserSettings>) => void;
  syncStatus?: ScheduleSyncStatus;
  lastSyncedAt?: string | null;
  syncError?: string | null;
  historyStatus?: HistoryLoadStatus;
  historyProgress?: HistoryLoadProgress | null;
  historyError?: string | null;
  availableHistoryRange?: { from: string; to: string } | null;
  isFullSemesterLoaded?: boolean;
  onLoadFullSemesterHistory?: () => Promise<boolean>;
  profileSyncStatus?: UseSettingsResult['profileSyncStatus'];
  profileSyncError?: string | null;
  onConfirmProfileOverwrite?: () => void;
  onActivateGroupSchedule?: (
    selection: StudentSelection,
    options?: { force?: boolean }
  ) => Promise<ScheduleActivationResult>;
  onSyncGroupSchedule?: (selection: StudentSelection, options?: { force?: boolean }) => Promise<boolean>;
  onResetBuiltinSchedule?: () => void;
  isUsingCustomGroup?: boolean;
  availableElectives?: Array<{ key: string; subject: string }>;
  availableTracks?: Array<{ number: number; subjects: string[] }>;
  availableParallelGroups?: ParallelGroupDimension[];
  hasSubgroups?: boolean;
  hasDepartments?: boolean;
}

export const ProfileSettingsSection: React.FC<ProfileSettingsSectionProps> = ({
  resolved,
  onUpdate,
  syncStatus,
  lastSyncedAt,
  syncError,
  historyStatus = 'idle',
  historyProgress = null,
  historyError = null,
  availableHistoryRange = null,
  isFullSemesterLoaded = false,
  onLoadFullSemesterHistory,
  profileSyncStatus = 'idle',
  profileSyncError,
  onConfirmProfileOverwrite,
  onActivateGroupSchedule,
  onSyncGroupSchedule,
  onResetBuiltinSchedule,
  isUsingCustomGroup = false,
  availableElectives = [],
  availableTracks = [],
  availableParallelGroups = [],
  hasSubgroups = true,
  hasDepartments = false,
}) => {
  const deptRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const electiveRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedElectives = resolved.selectedElectives ?? [];
  const selectedParallelGroups = resolved.selectedParallelGroups ?? {};
  const hasLiveProfile = resolved.scheduleSourceMode === 'live' && Boolean(resolved.universityProfile);
  const catalogElectives = hasLiveProfile && resolved.universityProfile?.universityId === 'lnu'
    ? getLnuCatalogElectives(resolved.universityProfile.course)
    : [];
  const liveElectiveKeys = new Set(availableElectives.map((e) => e.key));
  const catalogOnlyElectives = catalogElectives.filter((e) => !liveElectiveKeys.has(e.key));
  const showDepartmentSelector = resolved.scheduleSourceMode === 'builtin' || (hasLiveProfile && hasDepartments);
  const showMissingDepartmentsNote =
    hasLiveProfile && isUsingCustomGroup && !showDepartmentSelector && availableParallelGroups.length === 0;
  const availableElectiveKeys = new Set([...liveElectiveKeys, ...catalogOnlyElectives.map((e) => e.key)]);
  const savedMissingElectives = selectedElectives.filter(
    (key) => !availableElectiveKeys.has(key)
  );

  const handleSelectParallelGroup = (dimensionKey: string, optionKey: string) => {
    const next: Record<string, string> = { ...selectedParallelGroups };
    if (!optionKey) {
      delete next[dimensionKey];
    } else {
      next[dimensionKey] = optionKey;
    }
    onUpdate({
      selectedParallelGroups: Object.keys(next).length > 0 ? next : undefined,
    });
  };

  const toggleLiveElective = (key: string) => {
    const next = selectedElectives.includes(key)
      ? selectedElectives.filter((k) => k !== key)
      : [...selectedElectives, key];
    onUpdate({ selectedElectives: next });
  };

  return (
    <>
      <UniversitySelectorCard
        resolved={resolved}
        onUpdate={onUpdate}
        syncStatus={syncStatus}
        lastSyncedAt={lastSyncedAt}
        syncError={syncError}
        profileSyncStatus={profileSyncStatus}
        profileSyncError={profileSyncError}
        onConfirmProfileOverwrite={onConfirmProfileOverwrite}
        onActivateGroupSchedule={onActivateGroupSchedule}
        onSyncGroupSchedule={onSyncGroupSchedule}
        onResetBuiltinSchedule={onResetBuiltinSchedule}
      />

      {hasLiveProfile && onLoadFullSemesterHistory && (
        <GlassCard variant="glass" padding="lg" data-testid="semester-history-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary">
              <ClockCounterClockwise weight="duotone" className="h-4 w-4 text-amber-fg" aria-hidden="true" />
              <span>Історія семестру</span>
            </div>
            {availableHistoryRange && (
              <MetaChip variant={isFullSemesterLoaded ? 'sage' : 'amber'} mono>
                {availableHistoryRange.from.split('-').reverse().join('.')} —{' '}
                {availableHistoryRange.to.split('-').reverse().join('.')}
              </MetaChip>
            )}
          </div>

          <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
            Офіційний датований розклад за базою деканату ЛНУ (осінній семестр із 01.09.2026). Після завантаження
            історія доступна в режимах «День», «Тиждень» та офлайн.
          </p>

          {historyStatus === 'error' && historyError && (
            <div
              role="alert"
              className="mt-2.5 rounded-xl border border-danger/35 bg-danger-soft/50 px-3 py-2 text-xs text-danger"
            >
              {historyError}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              disabled={historyStatus === 'loading'}
              onClick={() => void onLoadFullSemesterHistory()}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-amber/40 bg-amber-soft/70 px-3.5 py-2 text-xs font-semibold text-amber-fg transition-colors hover:bg-amber-soft disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.98]"
            >
              <ClockCounterClockwise weight="bold" className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {historyStatus === 'loading'
                  ? `Завантаження: ${historyProgress?.label ?? 'історія'}${historyProgress && historyProgress.total > 1 ? ` (${historyProgress.current}/${historyProgress.total})` : ''}…`
                  : historyStatus === 'error'
                    ? 'Повторити завантаження історії'
                    : isFullSemesterLoaded
                      ? 'Оновити історію семестру'
                      : 'Завантажити історію семестру'}
              </span>
            </button>

            {isFullSemesterLoaded && historyStatus !== 'loading' && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-sage">
                <StatusDot tone="sage" size="sm" />
                <span>Весь семестр доступний офлайн</span>
              </span>
            )}
          </div>
        </GlassCard>
      )}

      {showDepartmentSelector && (
        <GlassCard variant="glass" padding="lg">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary">
            <Buildings weight="duotone" className="h-4 w-4 text-amber-fg" aria-hidden="true" />
            <span>Твоя кафедра</span>
          </div>

          <div
            role="radiogroup"
            aria-label="Вибір кафедри"
            className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
          >
            {DEPARTMENT_OPTIONS.map((dept, index) => {
              const isSelected = resolved.department === dept.id;
              return (
                <button
                  key={dept.id}
                  ref={(el) => {
                    deptRefs.current[index] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => onUpdate({ department: dept.id })}
                  onKeyDown={(e) =>
                    handleRadioGroupKeyDown(e, DEPARTMENT_OPTIONS, index, deptRefs, (id) =>
                      onUpdate({ department: id })
                    )
                  }
                  className={[
                    'flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors duration-150 active:scale-[0.99]',
                    isSelected
                      ? 'border-amber/55 bg-amber-soft shadow-elevated'
                      : 'border-line bg-surface-elevated/60 hover:border-line-strong hover:bg-surface-elevated',
                  ].join(' ')}
                >
                  <div className="min-w-0">
                    <span
                      className={[
                        'block text-sm font-bold tracking-tight',
                        isSelected ? 'text-amber-fg' : 'text-ink',
                      ].join(' ')}
                    >
                      {dept.label}
                    </span>
                    {resolved.scheduleSourceMode === 'builtin' && (
                      <span className="mt-0.5 block text-xs leading-snug text-ink-secondary">
                        {dept.sub}
                      </span>
                    )}
                  </div>
                  <span className="mt-1 shrink-0">
                    {isSelected ? (
                      <StatusDot tone="amber" size="md" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="inline-block h-2.5 w-2.5 rounded-full border border-line-strong"
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </GlassCard>
      )}

      {hasLiveProfile && availableParallelGroups.length > 0 && (() => {
        const concreteCount = availableParallelGroups.filter((d) => {
          const val = selectedParallelGroups[d.key];
          if (!val) return false;
          const matched = d.options.find((o) => o.key === val);
          return Boolean(matched && !matched.isVariantGroup);
        }).length;
        const partialCount = availableParallelGroups.filter((d) => {
          const val = selectedParallelGroups[d.key];
          if (!val) return false;
          const matched = d.options.find((o) => o.key === val);
          return Boolean(matched && matched.isVariantGroup);
        }).length;
        const fullyPersonalized = concreteCount === availableParallelGroups.length;
        return (
        <GlassCard variant="glass" padding="lg" data-testid="parallel-groups-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary">
              <Translate weight="duotone" className="h-4 w-4 text-amber-fg" aria-hidden="true" />
              <span>Мовні та паралельні підгрупи</span>
            </div>
            <MetaChip
              variant={fullyPersonalized ? 'sage' : 'amber'}
              mono
            >
              {concreteCount + partialCount}/{availableParallelGroups.length} обрано
              {partialCount > 0 ? ' (частково)' : ''}
            </MetaChip>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
            У розкладі групи є паралельні збірні заняття. Обери свою мову або викладача для кожного
            напряму, щоб у розкладі залишилися лише твої пари.
          </p>
          <div className="mt-4 space-y-3.5">
            {availableParallelGroups.map((dim) => {
              const rawSavedVal = selectedParallelGroups[dim.key] ?? '';
              const matchedOpt = rawSavedVal ? dim.options.find((o) => o.key === rawSavedVal) : undefined;
              const isStale = Boolean(rawSavedVal && !matchedOpt);
              const isPartial = Boolean(matchedOpt?.isVariantGroup);
              const currentVal = matchedOpt ? rawSavedVal : '';
              const options: PremiumSelectOption[] = [
                {
                  value: '',
                  label: 'Показувати всі підгрупи',
                  description: 'Без фільтрації — усі паралельні варіанти в розкладі',
                },
                ...dim.options.map((opt) => ({
                  value: opt.key,
                  label: opt.label,
                  description: opt.description,
                  badge: opt.badge,
                })),
              ];
              return (
                <div key={dim.key} data-testid={`parallel-dim-${dim.key}`}>
                  <PremiumSelect
                    id={`parallel-dim-${dim.key}`}
                    label={dim.label}
                    value={currentVal}
                    options={options}
                    onChange={(nextVal) => handleSelectParallelGroup(dim.key, nextVal)}
                    placeholder="Обери свою підгрупу або викладача"
                    searchable={dim.options.length > 4}
                    searchPlaceholder="Пошук мови або викладача…"
                  />
                  {isStale && (
                    <p className="mt-1.5 text-[11px] leading-snug text-amber-fg">
                      Збережений викладач відсутній у поточному вікні розкладу (можлива заміна). Тимчасово показано всі підгрупи — оберіть актуальний варіант.
                    </p>
                  )}
                  {isPartial && (
                    <p className="mt-1.5 text-[11px] leading-snug text-ink-secondary">
                      Застосовано частковий фільтр за мовою — у розкладі можуть залишатися пари інших викладачів цієї мови.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          {Object.keys(selectedParallelGroups).length > 0 && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => onUpdate({ selectedParallelGroups: undefined })}
                className="text-xs font-medium text-ink-secondary underline-offset-4 transition-colors hover:text-amber-fg hover:underline"
              >
                Скинути вибір підгруп
              </button>
            </div>
          )}
        </GlassCard>
        );
      })()}

      {showMissingDepartmentsNote && (
        <GlassCard variant="glass" padding="lg">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary">
            <Buildings weight="duotone" className="h-4 w-4 text-amber-fg" aria-hidden="true" />
            <span>Поділ за кафедрами</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
            Університетський розклад не передає кодів кафедр для автоматичного фільтрування (лише
            потоки та підгрупи), тому всі пари групи відображаються разом.
          </p>
        </GlassCard>
      )}

      {isUsingCustomGroup && availableTracks.length > 0 && (
        <GlassCard variant="glass" padding="lg">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary">
            <Buildings weight="duotone" className="h-4 w-4 text-amber-fg" aria-hidden="true" />
            <span>Профіль / Потік групи</span>
          </div>
          <p className="mt-1 text-xs text-ink-secondary">
            У розкладі знайдено пронумеровані варіанти курсів. Обери свій або залиш усі.
          </p>
          <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onUpdate({ selectedTrack: undefined })}
              className={[
                'flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors',
                resolved.selectedTrack === undefined
                  ? 'border-amber/55 bg-amber-soft text-amber-fg'
                  : 'border-line bg-surface-elevated/60 text-ink hover:bg-surface-elevated',
              ].join(' ')}
            >
              <span>Показувати всі варіанти</span>
              {resolved.selectedTrack === undefined && <StatusDot tone="amber" size="sm" />}
            </button>
            {availableTracks.map((track) => {
              const isSelected = resolved.selectedTrack === track.number;
              return (
                <button
                  key={track.number}
                  type="button"
                  onClick={() => onUpdate({ selectedTrack: track.number })}
                  className={[
                    'flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors',
                    isSelected
                      ? 'border-amber/55 bg-amber-soft text-amber-fg'
                      : 'border-line bg-surface-elevated/60 text-ink hover:bg-surface-elevated',
                  ].join(' ')}
                >
                  <span className="truncate">{track.subjects.join(', ')}</span>
                  {isSelected && <StatusDot tone="amber" size="sm" />}
                </button>
              );
            })}
          </div>
        </GlassCard>
      )}

      {(resolved.scheduleSourceMode === 'builtin' || (hasLiveProfile && hasSubgroups)) && (
      <GlassCard variant="glass" padding="lg">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary">
          <Users weight="duotone" className="h-4 w-4 text-amber-fg" aria-hidden="true" />
          <span>Підгрупа для лабораторних</span>
        </div>
        <p className="mt-1 text-xs text-ink-secondary">
          Визначає відображення лабораторних та практичних пар за підгрупами.
        </p>
        <div className="mt-3.5">
          <SegmentedControl
            options={SUBGROUP_OPTIONS}
            value={String(resolved.subgroup) as SubgroupString}
            onChange={(val) => onUpdate({ subgroup: val === '2' ? 2 : 1 })}
            layoutId="settings-subgroup"
            ariaLabel="Підгрупа для лабораторних"
            fullWidth
          />
        </div>
      </GlassCard>
      )}

      {(resolved.scheduleSourceMode === 'builtin' || hasLiveProfile) && <GlassCard variant="glass" padding="lg">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary">
          <BookOpen weight="duotone" className="h-4 w-4 text-amber-fg" aria-hidden="true" />
          <span>Вибіркові дисципліни (ДВВС)</span>
        </div>

        {hasLiveProfile ? (
          availableElectives.length > 0 || catalogOnlyElectives.length > 0 || savedMissingElectives.length > 0 ? (
            <>
              <p className="mt-1 text-xs text-ink-secondary">
                Обери лише ті ДВВС, на які ти записався(лась). Необрані вибіркові пари приховуються.
              </p>
              <div className="mt-3.5 divide-y divide-line/70 overflow-hidden rounded-xl border border-line bg-surface-elevated/50">
                {availableElectives.map((elective) => {
                  const isChecked = selectedElectives.includes(elective.key);
                  return (
                    <button
                      key={elective.key}
                      type="button"
                      role="checkbox"
                      aria-checked={isChecked}
                      onClick={() => toggleLiveElective(elective.key)}
                      className={[
                        'flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150',
                        isChecked ? 'bg-amber-soft/75' : 'hover:bg-surface-elevated/80',
                      ].join(' ')}
                    >
                      <span
                        className={[
                          'text-xs font-semibold',
                          isChecked ? 'text-amber-fg' : 'text-ink',
                        ].join(' ')}
                      >
                        {elective.subject}
                      </span>
                      {isChecked ? (
                        <StatusDot tone="amber" size="md" />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-line-strong"
                        />
                      )}
                    </button>
                  );
                })}
                {catalogOnlyElectives.map((elective) => {
                  const isChecked = selectedElectives.includes(elective.key);
                  return (
                    <button
                      key={elective.key}
                      type="button"
                      role="checkbox"
                      aria-checked={isChecked}
                      onClick={() => toggleLiveElective(elective.key)}
                      className={[
                        'flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150',
                        isChecked ? 'bg-amber-soft/75' : 'hover:bg-surface-elevated/80',
                      ].join(' ')}
                    >
                      <span className="min-w-0 text-xs">
                        <span className={`block font-semibold ${isChecked ? 'text-amber-fg' : 'text-ink'}`}>{elective.subject}</span>
                        <span className="mt-0.5 block text-[11px] text-ink-secondary">Каталог ДВВС · заняття в розкладі не підтверджені</span>
                      </span>
                      {isChecked ? <StatusDot tone="amber" size="md" /> : (
                        <span aria-hidden="true" className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-line-strong" />
                      )}
                    </button>
                  );
                })}
                {savedMissingElectives.map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="checkbox"
                    aria-checked={true}
                    onClick={() => toggleLiveElective(key)}
                    className="flex w-full items-center justify-between gap-3 bg-amber-soft/75 px-4 py-3 text-left transition-colors duration-150"
                  >
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold text-amber-fg">
                        {formatMissingElectiveLabel(key)}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-ink-secondary">
                        Збережено (поза поточним вікном розкладу)
                      </span>
                    </div>
                    <StatusDot tone="amber" size="md" />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-2 text-xs text-ink-secondary">
              {isUsingCustomGroup
                ? 'У завантаженому розкладі цієї групи вибіркових дисциплін (ДВВС) не виявлено.'
                : 'Отримай розклад групи, щоб побачити доступні вибіркові дисципліни.'}
            </p>
          )
        ) : (
          <div
            role="radiogroup"
            aria-label="Вибіркова дисципліна"
            className="mt-3.5 divide-y divide-line/70 overflow-hidden rounded-xl border border-line bg-surface-elevated/50"
          >
            {ELECTIVE_OPTIONS.map((elective, index) => {
              const isSelected = resolved.electiveCourse === elective.id;
              return (
                <button
                  key={elective.id}
                  ref={(el) => {
                    electiveRefs.current[index] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => onUpdate({ electiveCourse: elective.id })}
                  onKeyDown={(e) =>
                    handleRadioGroupKeyDown(e, ELECTIVE_OPTIONS, index, electiveRefs, (id) =>
                      onUpdate({ electiveCourse: id })
                    )
                  }
                  className={[
                    'flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150',
                    isSelected ? 'bg-amber-soft/75' : 'hover:bg-surface-elevated/80',
                  ].join(' ')}
                >
                  <div className="min-w-0">
                    <span
                      className={[
                        'block text-xs font-semibold',
                        isSelected ? 'text-amber-fg' : 'text-ink',
                      ].join(' ')}
                    >
                      {elective.label}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-ink-secondary">
                      {elective.hint}
                    </span>
                  </div>
                  {isSelected ? (
                    <StatusDot tone="amber" size="md" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-line-strong"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </GlassCard>}
    </>
  );
};
