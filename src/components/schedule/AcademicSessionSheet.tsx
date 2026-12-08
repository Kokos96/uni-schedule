import React, { useMemo, useState } from 'react';
import { CaretRight, CheckCircle } from '@phosphor-icons/react';
import { ModalDrawer } from '../ui/ModalDrawer';
import {
  getAcademicCoverageNotice,
  type AcademicEvent,
  type AcademicSessionSummary,
  type FacultyAcademicSource,
} from '../../utils/academicCalendar';
import { formatShortDateUa } from '../../utils/date';

const isSessionItem = (event: AcademicEvent) =>
  event.confirmationStatus === 'confirmed' && (event.eventType === 'credit' || event.eventType === 'exam');

export interface AcademicSessionSheetProps {
  open: boolean;
  onClose: () => void;
  events: ReadonlyArray<AcademicEvent>;
  summary: AcademicSessionSummary;
  facultySource?: FacultyAcademicSource | null;
  groupName?: string;
  isCompleted: (eventId: string) => boolean;
  onSelectEvent: (event: AcademicEvent) => void;
}

export const AcademicSessionSheet: React.FC<AcademicSessionSheetProps> = ({
  open,
  onClose,
  events,
  summary,
  facultySource,
  groupName,
  isCompleted,
  onSelectEvent,
}) => {
  const [filter, setFilter] = useState<'all' | 'credit' | 'exam'>('all');
  const items = useMemo(
    () =>
      events
        .filter(isSessionItem)
        .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '').localeCompare(b.startTime ?? '')),
    [events]
  );
  const filtered = filter === 'all' ? items : items.filter((event) => event.eventType === filter);
  const total = items.length;
  const completed = items.filter((event) => isCompleted(event.id)).length;
  const coverageNotice = getAcademicCoverageNotice(facultySource, events, groupName);

  return (
    <ModalDrawer
      open={open}
      onClose={onClose}
      title="Зимова сесія"
      description={`2026/2027${groupName ? ` · ${groupName}` : ''}`}
      surface="solid"
      maxWidthClassName="md:max-w-[540px]"
    >
      <div className="space-y-4" data-testid="academic-session-sheet">
        <div className="rounded-2xl border border-line bg-surface-elevated p-3.5">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold text-ink">{completed} із {total} складено</span>
            <span className="text-xs text-ink-secondary">Підтверджені події</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-amber transition-[width] duration-300"
              style={{ width: `${total ? (completed / total) * 100 : 0}%` }}
            />
          </div>
          {coverageNotice && <p className="mt-2 text-xs text-ink-secondary">{coverageNotice.short}</p>}
        </div>
        <div className="flex rounded-xl bg-surface-elevated p-1" aria-label="Фільтр подій сесії">
          {([['all', 'Усі'], ['credit', 'Заліки'], ['exam', 'Іспити']] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={`min-h-9 flex-1 rounded-lg px-2 text-xs font-semibold transition-colors ${
                filter === value ? 'bg-surface text-ink shadow-elevated' : 'text-ink-secondary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {filtered.length ? (
          <div className="space-y-2">
            {filtered.map((event) => (
              <button
                key={event.id}
                type="button"
                onClick={() => onSelectEvent(event)}
                className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left hover:border-amber/60"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-ink-secondary">
                    {formatShortDateUa(event.date)}
                    {event.startTime ? ` · ${event.startTime}` : ''} ·{' '}
                    {event.eventType === 'exam' ? 'Іспит' : 'Залік'}
                  </span>
                  <span className="block text-sm font-medium text-ink">{event.subject}</span>
                  {event.classroom && <span className="block text-xs text-ink-secondary">{event.classroom}</span>}
                </span>
                {isCompleted(event.id) ? (
                  <CheckCircle size={18} weight="fill" className="shrink-0 text-sage" aria-label="Складено" />
                ) : (
                  <CaretRight size={16} className="shrink-0 text-ink-secondary" />
                )}
              </button>
            ))}
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-ink-secondary">Підтверджених подій поки немає.</p>
        )}
        {summary.overdueUnfinishedEvent && (
          <p className="text-xs text-ink-secondary">
            Є минулі події без особистої відмітки. Вони залишаються в плані.
          </p>
        )}
      </div>
    </ModalDrawer>
  );
};
