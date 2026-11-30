import React from 'react';
import { Archive, CheckCircle, Clock, Info, XCircle } from '@phosphor-icons/react';
import type { AttendanceStatus } from '../../types';
import type { HistoricalAttendanceEntry } from '../../utils/attendanceResolution';

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: 'Був',
  absent: 'Не був',
  excused: 'Поважна причина',
};

const STATUSES: AttendanceStatus[] = ['present', 'absent', 'excused'];
const STATUS_STYLE = {
  present: { Icon: CheckCircle, pill: 'bg-sage-soft text-sage-fg', active: 'border-sage/60 bg-sage-soft text-sage-fg' },
  absent: { Icon: XCircle, pill: 'bg-terracotta-soft text-terracotta-fg', active: 'border-terracotta/60 bg-terracotta-soft text-terracotta-fg' },
  excused: { Icon: Clock, pill: 'bg-amber-soft text-amber-fg', active: 'border-amber/60 bg-amber-soft text-amber-fg' },
} as const;

export interface HistoricalAttendanceSectionProps {
  entries: readonly HistoricalAttendanceEntry[];
  onToggleAttendance: (lessonId: string, dateIso: string, status: AttendanceStatus) => void;
  compact?: boolean;
}

/** Displays original saved rows without adding lessons to the official timetable. */
export const HistoricalAttendanceSection: React.FC<HistoricalAttendanceSectionProps> = ({
  entries,
  onToggleAttendance,
  compact = false,
}) => {
  if (entries.length === 0) return null;

  const archived = entries.filter((entry) => entry.archivedLesson);
  const unmatched = entries.filter((entry) => !entry.archivedLesson);

  const renderEntry = (entry: HistoricalAttendanceEntry) => {
    const { record, archivedLesson } = entry;
    return (
      <div
        key={`${record.lessonId}::${record.date}`}
        data-testid={archivedLesson ? 'archived-attendance' : 'unmatched-attendance'}
        className="rounded-2xl border border-line bg-surface px-3.5 py-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {archivedLesson && (
              <span className="mb-1 inline-flex items-center gap-1 text-[11px] font-medium text-amber-fg">
                <Archive size={12} aria-hidden="true" /> Архівний запис
              </span>
            )}
            <p className="text-sm font-semibold text-ink break-words">
              {archivedLesson?.name ?? 'Збережена відмітка'}
            </p>
            <p className="mt-0.5 text-xs text-ink-secondary">
              {archivedLesson
                ? [archivedLesson.order ? `${archivedLesson.order} пара` : null, archivedLesson.startTime || null, archivedLesson.type || null].filter(Boolean).join(' · ')
                : `Дата: ${record.date}`}
            </p>
          </div>
          <span className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${STATUS_STYLE[record.status].pill}`}>
            {React.createElement(STATUS_STYLE[record.status].Icon, { size: 13, weight: 'fill', 'aria-hidden': true })}
            {STATUS_LABEL[record.status]}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Змінити збережену відмітку">
          {STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={record.status === status}
              onClick={() => onToggleAttendance(record.lessonId, record.date, status)}
              className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${record.status === status ? STATUS_STYLE[status].active : 'border-line bg-surface-elevated text-ink-secondary hover:text-ink'}`}
            >
              {STATUS_LABEL[status]}
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      {archived.length > 0 && <div className="space-y-2">{archived.map(renderEntry)}</div>}
      {unmatched.length > 0 && (
        <section className="space-y-2" aria-label="Збережені відмітки">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">Збережені відмітки</h3>
            <span className="font-mono text-xs text-ink-muted">{unmatched.length}</span>
            <details className="relative group">
              <summary className="list-none cursor-pointer text-ink-muted hover:text-ink" aria-label="Пояснення збережених відміток"><Info size={15} /></summary>
              <p className="absolute left-0 z-10 mt-1 w-60 rounded-xl border border-line bg-surface p-3 text-xs text-ink-secondary shadow-elevated">
                Ця відмітка збережена зі старого розкладу. Зіставити її з поточними даними деканату не вдалося.
              </p>
            </details>
          </div>
          {unmatched.map(renderEntry)}
        </section>
      )}
    </div>
  );
};
