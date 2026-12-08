import React from 'react';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle,
  Clock,
  GraduationCap,
  Info,
  Sparkle,
} from '@phosphor-icons/react';
import type {
  AcademicEvent,
  AcademicSessionSummary,
  FacultyAcademicSource,
} from '../../utils/academicCalendar';
import { formatShortDateUa } from '../../utils/date';
import { normalizeExternalUrl } from '../../utils/url';
import { GlassCard } from '../ui/GlassCard';
import { MetaChip } from '../ui/Badge';

export interface SessionOverviewCardProps {
  summary: AcademicSessionSummary;
  facultySource?: FacultyAcademicSource | null;
  onJumpToDate?: (dateIso: string) => void;
  onSelectEvent?: (event: AcademicEvent) => void;
}

const EVENT_TYPE_LABEL: Record<string, string> = {
  exam: 'Іспит',
  credit: 'Залік',
  consultation: 'Консультація',
  retake: 'Перескладання',
  practice: 'Практика',
  holiday: 'Канікули',
  semester_start: 'Початок семестру',
  semester_end: 'Завершення семестру',
};

function formatCountdownUa(days: number): string {
  if (days <= 0) return 'Сьогодні';
  if (days === 1) return 'Завтра';
  const mod10 = days % 10;
  const mod100 = days % 100;
  if (mod10 === 1 && mod100 !== 11) return `За ${days} день`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `За ${days} дні`;
  return `За ${days} днів`;
}

export const SessionOverviewCard: React.FC<SessionOverviewCardProps> = ({
  summary,
  facultySource = null,
  onJumpToDate,
  onSelectEvent,
}) => {
  const {
    currentPeriodLabel,
    activeSimultaneousPeriods,
    nextEvent,
    daysUntilNextEvent,
    upcomingExamsCount,
    upcomingCreditsCount,
    completedSessionItems,
    totalSessionItems,
  } = summary;

  const coverageStatus = facultySource?.coverageStatus ?? null;
  const coverageNote = facultySource?.note ?? null;
  const sourceUrl = facultySource?.sourceUrl ?? null;

  const hasGroupEvents = totalSessionItems > 0;
  const isUnpublishedOrUnavailable =
    !hasGroupEvents &&
    (coverageStatus === 'NOT_PUBLISHED' ||
      coverageStatus === 'UNAVAILABLE' ||
      coverageStatus === 'NEEDS_REVIEW');

  if (!hasGroupEvents && !isUnpublishedOrUnavailable && activeSimultaneousPeriods.length === 0) {
    return null;
  }

  const progressPct =
    totalSessionItems > 0 ? Math.round((completedSessionItems / totalSessionItems) * 100) : 0;

  return (
    <GlassCard
      className="p-4 border border-border-subtle/80"
      data-testid="session-overview-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-terracotta/15 text-terracotta flex items-center justify-center shrink-0">
            <GraduationCap size={18} weight="duotone" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-ink truncate">
              Зимова сесія 2026/2027
            </h3>
            <p className="text-xs text-ink-muted truncate">
              {activeSimultaneousPeriods.length > 0
                ? activeSimultaneousPeriods.join(' · ')
                : currentPeriodLabel}
            </p>
          </div>
        </div>

        {hasGroupEvents && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {upcomingCreditsCount > 0 && (
              <MetaChip variant="neutral">
                Заліки: {upcomingCreditsCount}
              </MetaChip>
            )}
            {upcomingExamsCount > 0 && (
              <MetaChip variant="terracotta">
                Іспити: {upcomingExamsCount}
              </MetaChip>
            )}
          </div>
        )}
      </div>

      {hasGroupEvents && (
        <div className="mb-3">
          <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1">
            <span className="inline-flex items-center gap-1">
              <CheckCircle size={13} weight="bold" className="text-sage" />
              Особистий прогрес сесії
            </span>
            <span className="font-medium text-ink">
              {completedSessionItems} з {totalSessionItems} ({progressPct}%)
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-sage transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {nextEvent && (
        <button
          type="button"
          onClick={() => {
            if (onSelectEvent) onSelectEvent(nextEvent);
            else if (onJumpToDate) onJumpToDate(nextEvent.date);
          }}
          className="w-full text-left rounded-xl px-3 py-2.5 bg-surface-muted/70 hover:bg-surface-muted transition-colors flex items-center justify-between gap-3 group"
          data-testid="session-next-event-btn"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-terracotta mb-0.5">
              <Sparkle size={12} weight="fill" />
              <span>
                Найближча подія · {EVENT_TYPE_LABEL[nextEvent.eventType] ?? nextEvent.eventType}
              </span>
              {typeof daysUntilNextEvent === 'number' && (
                <span className="text-ink-muted">· {formatCountdownUa(daysUntilNextEvent)}</span>
              )}
            </div>
            <p className="text-sm font-medium text-ink truncate">{nextEvent.subject}</p>
            <div className="flex items-center gap-2 text-xs text-ink-muted mt-0.5 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <CalendarCheck size={13} />
                {formatShortDateUa(nextEvent.date)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock size={13} />
                {nextEvent.startTime ? nextEvent.startTime : 'Час уточнюється'}
              </span>
              {nextEvent.classroom && <span>· {nextEvent.classroom}</span>}
            </div>
          </div>
          <ArrowRight
            size={16}
            className="text-ink-muted group-hover:text-ink group-hover:translate-x-0.5 transition-all shrink-0"
          />
        </button>
      )}

      {isUnpublishedOrUnavailable && (
        <div
          className="rounded-xl px-3 py-2.5 bg-surface-muted/70 text-xs text-ink-muted flex items-start gap-2"
          data-testid="session-coverage-notice"
        >
          <Info size={16} className="text-amber shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-medium text-ink">
              {coverageStatus === 'UNAVAILABLE'
                ? 'Офіційна сторінка розкладу факультету тимчасово недоступна'
                : coverageStatus === 'NEEDS_REVIEW'
                  ? 'Офіційні файли сесії факультету проходять перевірку'
                  : 'Офіційний розклад сесії ще не опублікований'}
            </p>
            {coverageNote && <p>{coverageNote}</p>}
            {(() => {
              const safeSourceUrl = sourceUrl ? normalizeExternalUrl(sourceUrl) : null;
              return safeSourceUrl ? (
                <a
                  href={safeSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-terracotta hover:underline font-medium"
                >
                  Перевірити офіційну сторінку факультету
                  <ArrowRight size={12} />
                </a>
              ) : null;
            })()}
          </div>
        </div>
      )}
    </GlassCard>
  );
};
