import React from 'react';
import {
  ArrowSquareOut,
  CalendarBlank,
  CheckCircle,
  Clock,
  GraduationCap,
  MapPin,
  ShieldCheck,
  User,
} from '@phosphor-icons/react';
import type { AcademicEvent } from '../../utils/academicCalendar';
import { formatShortDateUa } from '../../utils/date';
import { normalizeExternalUrl } from '../../utils/url';
import { MetaChip } from '../ui/Badge';
import { ModalDrawer } from '../ui/ModalDrawer';

export interface AcademicEventDrawerProps {
  event: AcademicEvent | null;
  isCompleted: boolean;
  onClose: () => void;
  onToggleCompleted: (eventId: string) => void;
}

const TYPE_META: Record<
  string,
  { label: string; tone: 'terracotta' | 'sage' | 'amber' | 'neutral' }
> = {
  exam: { label: 'Іспит', tone: 'terracotta' },
  credit: { label: 'Залік', tone: 'amber' },
  consultation: { label: 'Консультація', tone: 'sage' },
  retake: { label: 'Перескладання', tone: 'terracotta' },
  practice: { label: 'Практика', tone: 'sage' },
  holiday: { label: 'Канікули / перерва', tone: 'neutral' },
  semester_start: { label: 'Початок семестру', tone: 'sage' },
  semester_end: { label: 'Завершення семестру', tone: 'neutral' },
};

export const AcademicEventDrawer: React.FC<AcademicEventDrawerProps> = ({
  event,
  isCompleted,
  onClose,
  onToggleCompleted,
}) => {
  if (!event) return null;

  const meta = TYPE_META[event.eventType] ?? { label: event.eventType, tone: 'neutral' as const };
  const canMarkCompleted =
    event.eventType === 'exam' ||
    event.eventType === 'credit';
  const isAcademicPeriod = event.eventType === 'holiday' || event.eventType === 'retake';

  const dateLabel =
    event.endDate && event.endDate !== event.date
      ? `${formatShortDateUa(event.date)} — ${formatShortDateUa(event.endDate)}`
      : formatShortDateUa(event.date);

  return (
    <ModalDrawer
      open={Boolean(event)}
      onClose={onClose}
      title={meta.label}
      description={event.subject}
    >
      <div className="space-y-4" data-testid="academic-event-drawer">
        <div className="flex flex-wrap items-center gap-2">
          <MetaChip variant={meta.tone}>
            <GraduationCap size={13} weight="bold" className="mr-1" />
            {meta.label}
          </MetaChip>
          {event.confirmationStatus === 'confirmed' && (
            <MetaChip variant="sage">
              <ShieldCheck size={13} weight="bold" className="mr-1" />
              Офіційно підтверджено
            </MetaChip>
          )}
          {isCompleted && canMarkCompleted && (
            <MetaChip variant="sage">
              <CheckCircle size={13} weight="fill" className="mr-1" />
              Складено
            </MetaChip>
          )}
        </div>

        <div className="rounded-2xl bg-surface-muted/70 p-3.5 space-y-2.5 text-sm">
          <div className="flex items-center gap-2.5 text-ink">
            <CalendarBlank size={17} className="text-terracotta shrink-0" />
            <span className="font-medium">{dateLabel}</span>
          </div>

          {!isAcademicPeriod && <div className="flex items-center gap-2.5 text-ink">
            <Clock size={17} className="text-terracotta shrink-0" />
            <span>
              {event.startTime
                ? event.endTime
                  ? `${event.startTime} – ${event.endTime}`
                  : `Початок о ${event.startTime}`
                : 'Час уточнюється'}
            </span>
          </div>}

          {event.teacher && (
            <div className="flex items-center gap-2.5 text-ink">
              <User size={17} className="text-ink-muted shrink-0" />
              <span>{event.teacher}</span>
            </div>
          )}

          {event.classroom && (
            <div className="flex items-center gap-2.5 text-ink">
              <MapPin size={17} className="text-ink-muted shrink-0" />
              <span>
                {event.classroom}
                {event.building ? ` (корпус ${event.building})` : ''}
              </span>
            </div>
          )}
        </div>

        {event.description && (
          <p className="text-xs leading-relaxed text-ink-muted">{event.description}</p>
        )}

        {canMarkCompleted && (
          <div className="rounded-2xl border border-border-subtle p-3.5 space-y-2">
            <button
              type="button"
              onClick={() => onToggleCompleted(event.id)}
              data-testid="academic-toggle-completed-btn"
              className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${
                isCompleted
                  ? 'bg-sage/20 text-sage border border-sage/40 hover:bg-sage/30'
                  : 'bg-terracotta text-white hover:opacity-95'
              }`}
            >
              <CheckCircle size={18} weight={isCompleted ? 'fill' : 'regular'} />
              {isCompleted ? 'Позначено як складено (скасувати)' : 'Позначити як складено'}
            </button>
            <p className="text-[11px] text-ink-muted text-center">
              Особиста відмітка для вашого прогресу сесії — не впливає на статистику відвідуваності пар.
            </p>
          </div>
        )}

        <div className="pt-2 border-t border-border-subtle/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
          <span>
            Перевірено: {event.lastVerifiedAt ? event.lastVerifiedAt.slice(0, 10) : '—'}
          </span>
          {(() => {
            const safeSourceUrl = event.sourceUrl ? normalizeExternalUrl(event.sourceUrl) : null;
            return safeSourceUrl ? (
              <a
                href={safeSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-terracotta hover:underline font-medium"
              >
                Офіційне джерело
                <ArrowSquareOut size={13} />
              </a>
            ) : null;
          })()}
        </div>
      </div>
    </ModalDrawer>
  );
};
