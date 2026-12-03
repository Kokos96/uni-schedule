import { CandyProgressEndpoint } from '../seasonal/CandyProgressEndpoint';
import { SnowCap } from '../seasonal/SnowCap';
import { useSeasonalTheme } from '../../hooks/useSeasonalTheme';
import { CozyWinterScene } from '../seasonal/CozyWinterScene';
import React, { useMemo, useState } from 'react';
import { CalendarBlank, CaretRight, CheckCircle, Clock, GraduationCap, MapPin, User } from '@phosphor-icons/react';
import { ModalDrawer } from '../ui/ModalDrawer';
import { MetaChip } from '../ui/Badge';
import {
  daysBetweenIso,
  getAcademicCoverageNotice,
  getAcademicEventsForDate,
  type AcademicEvent,
  type AcademicSessionSummary,
  type FacultyAcademicSource,
} from '../../utils/academicCalendar';
import { formatShortDateUa } from '../../utils/date';

export const SESSION_ANTICIPATION_DAYS = 7;

const isSessionItem = (event: AcademicEvent) =>
  event.confirmationStatus === 'confirmed' && (event.eventType === 'credit' || event.eventType === 'exam');

export function getAdaptiveSessionLabel(
  selectedIso: string,
  todayIso: string,
  events: ReadonlyArray<AcademicEvent>,
  isCompleted: (eventId: string) => boolean
): string | null {
  const items = events.filter(isSessionItem).sort((a, b) => a.date.localeCompare(b.date));
  if (!items.length) return null;
  const dayEvents = getAcademicEventsForDate(events, selectedIso);
  if (dayEvents.some((event) => event.eventType === 'holiday' || event.eventType === 'retake')) return null;
  const first = items[0]!;
  const daysBefore = daysBetweenIso(selectedIso, first.date);
  if (daysBefore > 0 && daysBefore <= SESSION_ANTICIPATION_DAYS) {
    const period = first.eventType === 'credit' ? 'Заліки' : 'Іспити';
    const days = `${daysBefore} ${daysBefore === 1 ? 'день' : daysBefore < 5 ? 'дні' : 'днів'}`;
    return selectedIso === todayIso ? `${period} через ${days}` : `${period} · до початку ${days} від обраної дати`;
  }
  const credits = items.filter((item) => item.eventType === 'credit');
  const exams = items.filter((item) => item.eventType === 'exam');
  const inRange = (subset: AcademicEvent[]) =>
    subset.length > 0 && selectedIso >= subset[0]!.date && selectedIso <= subset[subset.length - 1]!.date;
  const active = inRange(credits) ? credits : inRange(exams) ? exams : [];
  if (!active.length) return null;
  if (items.every((item) => isCompleted(item.id))) return 'Усі відомі події складено';
  const completed = active.filter((item) => isCompleted(item.id)).length;
  return `${active[0]!.eventType === 'credit' ? 'Залікова сесія' : 'Іспити'} · ${completed} із ${active.length}`;
}

export interface AdaptiveSessionRowProps {
  selectedIso: string;
  todayIso: string;
  events: ReadonlyArray<AcademicEvent>;
  isCompleted: (eventId: string) => boolean;
  onOpen: () => void;
}

export const AdaptiveSessionRow: React.FC<AdaptiveSessionRowProps> = ({ selectedIso, todayIso, events, isCompleted, onOpen }) => {
  const label = getAdaptiveSessionLabel(selectedIso, todayIso, events, isCompleted);
  if (!label) return null;
  const unfinished = events.filter(isSessionItem).filter((item) => !isCompleted(item.id))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '').localeCompare(b.startTime ?? ''));
  const next = unfinished.find((item) => item.date >= selectedIso);
  const pastUnfinished = unfinished.filter((item) => item.date < todayIso);
  const overdue = selectedIso === todayIso && !next && pastUnfinished.length > 0 ? pastUnfinished[pastUnfinished.length - 1] : undefined;
  const progressType = label.startsWith('Іспити') ? 'exam' : label.startsWith('Залікова сесія') ? 'credit' : null;
  const progressItems = progressType ? events.filter((item) => isSessionItem(item) && item.eventType === progressType) : [];
  const progress = progressItems.length
    ? Math.round(progressItems.filter((item) => isCompleted(item.id)).length / progressItems.length * 100)
    : 0;
  return (
    <button type="button" onClick={onOpen} data-testid="adaptive-session-row"
      className="flex min-h-[56px] w-full items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-left transition-colors duration-200 hover:border-amber/60 hover:bg-surface-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber/15 text-amber"><GraduationCap size={18} weight="duotone" /></span>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-ink">{label}</span>
        {next && <span className="block truncate text-xs text-ink-secondary">{selectedIso === todayIso ? "Наступна незавершена" : "Від обраної дати"}: {formatShortDateUa(next.date)} · {next.subject}</span>}
        {overdue && <span className="block truncate text-xs text-ink-secondary">Без відмітки з {formatShortDateUa(overdue.date)} · {overdue.subject}</span>}
        {progressItems.length > 0 && <span className="mt-1.5 block h-0.5 overflow-hidden rounded-full bg-line" aria-hidden="true"><span className="block h-full rounded-full bg-amber transition-[width] duration-300" style={{ width: `${progress}%` }} /></span>}
      </span>
      <CaretRight size={16} className="shrink-0 text-ink-secondary" />
    </button>
  );
};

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

export const AcademicSessionSheet: React.FC<AcademicSessionSheetProps> = ({ open, onClose, events, summary, facultySource, groupName, isCompleted, onSelectEvent }) => {
  const [filter, setFilter] = useState<'all' | 'credit' | 'exam'>('all');
  const items = useMemo(() => events.filter(isSessionItem).sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '').localeCompare(b.startTime ?? '')), [events]);
  const filtered = filter === 'all' ? items : items.filter((event) => event.eventType === filter);
  const total = items.length;
  const completed = items.filter((event) => isCompleted(event.id)).length;
  const coverageNotice = getAcademicCoverageNotice(facultySource, events, groupName);
  return (
    <ModalDrawer open={open} onClose={onClose} title="Зимова сесія" description={`2026/2027${groupName ? ` · ${groupName}` : ''}`} surface="solid" maxWidthClassName="md:max-w-[540px]">
      <div className="space-y-4" data-testid="academic-session-sheet">
        <div className="rounded-2xl border border-line bg-surface-elevated p-3.5">
          <div className="mb-2 flex items-baseline justify-between gap-2"><span className="text-sm font-semibold text-ink">{completed} із {total} складено</span><span className="text-xs text-ink-secondary">Підтверджені події</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-amber transition-[width] duration-300" style={{ width: `${total ? completed / total * 100 : 0}%` }} /></div>
          {coverageNotice && <p className="mt-2 text-xs text-ink-secondary">{coverageNotice.short}</p>}
        </div>
        <div className="flex rounded-xl bg-surface-elevated p-1" aria-label="Фільтр подій сесії">
          {([['all', 'Усі'], ['credit', 'Заліки'], ['exam', 'Іспити']] as const).map(([value, label]) =>
            <button key={value} type="button" onClick={() => setFilter(value)} aria-pressed={filter === value}
              className={`min-h-9 flex-1 rounded-lg px-2 text-xs font-semibold transition-colors ${filter === value ? 'bg-surface text-ink shadow-elevated' : 'text-ink-secondary'}`}>{label}</button>)}
        </div>
        {filtered.length ? <div className="space-y-2">
          {filtered.map((event) => <button key={event.id} type="button" onClick={() => onSelectEvent(event)}
            className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left hover:border-amber/60">
            <span className="min-w-0 flex-1"><span className="block text-xs text-ink-secondary">{formatShortDateUa(event.date)}{event.startTime ? ` · ${event.startTime}` : ''} · {event.eventType === 'exam' ? 'Іспит' : 'Залік'}</span>
              <span className="block text-sm font-medium text-ink">{event.subject}</span>{event.classroom && <span className="block text-xs text-ink-secondary">{event.classroom}</span>}</span>
            {isCompleted(event.id) ? <CheckCircle size={18} weight="fill" className="shrink-0 text-sage" aria-label="Складено" /> : <CaretRight size={16} className="shrink-0 text-ink-secondary" />}
          </button>)}
        </div> : <p className="py-6 text-center text-sm text-ink-secondary">Підтверджених подій поки немає.</p>}
        {summary.overdueUnfinishedEvent && <p className="text-xs text-ink-secondary">Є минулі події без особистої відмітки. Вони залишаються в плані.</p>}
      </div>
    </ModalDrawer>
  );
};

export interface AcademicDayEventsProps {
  events: ReadonlyArray<AcademicEvent>;
  allEvents?: ReadonlyArray<AcademicEvent>;
  selectedIso?: string;
  ordinaryScheduleAvailable?: boolean;
  isCompleted: (eventId: string) => boolean;
  onSelectEvent: (event: AcademicEvent) => void;
}

const rangeLabel = (event: AcademicEvent) =>
  `${formatShortDateUa(event.date)}${event.endDate ? ` — ${formatShortDateUa(event.endDate)}` : ''}`;

const periodEnd = (event: AcademicEvent) => event.endDate && event.endDate >= event.date ? event.endDate : event.date;

function AcademicArch({ sunrise = false }: { sunrise?: boolean }) {
  return <svg viewBox="0 0 220 108" fill="none" aria-hidden="true" className="h-24 w-full max-w-[220px] text-amber-fg">
    <path d="M27 100V82a83 83 0 0 1 166 0v18" stroke="currentColor" strokeWidth="1.2" opacity=".8" />
    <path d="M48 100V82a62 62 0 0 1 124 0v18" stroke="currentColor" strokeWidth="1" opacity=".35" />
    <circle cx="110" cy={sunrise ? 92 : 53} r="18" stroke="currentColor" strokeWidth="1.3" opacity=".85" />
    <path d="M27 100h166" stroke="currentColor" strokeWidth="1" opacity=".5" />
  </svg>;
}

export const AcademicDayEvents: React.FC<AcademicDayEventsProps> = ({ events, allEvents = events, selectedIso, ordinaryScheduleAvailable = false, isCompleted, onSelectEvent }) => {
  const { isChristmas } = useSeasonalTheme();
  if (!events.length) return null;
  const periodEvents = events.filter((event) => ['holiday', 'retake', 'practice', 'semester_start', 'semester_end'].includes(event.eventType));
  const lessonEvents = events.filter((event) => ['credit', 'exam', 'consultation'].includes(event.eventType));
  const vacation = periodEvents.find((event) => event.eventType === 'holiday' && !event.subject.toLowerCase().includes('святков'));
  const holidayBreak = periodEvents.find((event) => event.eventType === 'holiday' && event.subject.toLowerCase().includes('святков'));
  const retakes = periodEvents.filter((event) => event.eventType === 'retake');
  const semesterStart = periodEvents.find((event) => event.eventType === 'semester_start');
  const otherPeriods = periodEvents.filter((event) => event !== vacation && event !== holidayBreak && event !== semesterStart && event.eventType !== 'retake');
  const nextAfter = (dateIso: string) => allEvents
    .filter((event) => event.confirmationStatus === 'confirmed' && event.date > dateIso &&
      ['credit', 'exam', 'semester_start'].includes(event.eventType))
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const nextSemester = vacation && allEvents
    .filter((event) => event.confirmationStatus === 'confirmed' && event.eventType === 'semester_start' && event.date > periodEnd(vacation))
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const selectedInVacation = vacation && selectedIso && selectedIso >= vacation.date && selectedIso <= periodEnd(vacation);
  const vacationDays = vacation ? Math.max(1, daysBetweenIso(vacation.date, periodEnd(vacation)) + 1) : 1;
  const vacationElapsed = vacation && selectedInVacation ? Math.max(0, daysBetweenIso(vacation.date, selectedIso) + 1) : 0;
  const vacationProgress = Math.min(100, Math.round(vacationElapsed / vacationDays * 100));
  return <div className="mb-3 space-y-2.5" data-testid="academic-day-events">
    {vacation && <section className={`relative rounded-2xl border border-amber/35 bg-surface px-5 pb-5 pt-4 ${isChristmas ? 'overflow-visible' : 'overflow-hidden'}`} aria-label="Зимові канікули" data-testid="vacation-state">
      <SnowCap variant="island-md" /><span className="text-[10px] font-semibold uppercase tracking-[.15em] text-amber-fg">Академічний маршрут</span>
      <div className="mx-auto -mb-1 mt-1 flex justify-center">{isChristmas ? <CozyWinterScene /> : <AcademicArch />}</div>
      <div className="flex items-center gap-2 text-amber-fg"><CalendarBlank size={17} weight="duotone" aria-hidden="true" /><span className="text-xs font-medium">{rangeLabel(vacation)}</span></div>
      <h3 className="mt-2 font-serif text-2xl font-semibold leading-tight text-ink">Зимові канікули</h3>
      {nextSemester && <p className="mt-2 text-xs text-ink-secondary">До нового семестру від обраної дати: <span className="font-semibold text-ink">{selectedInVacation ? daysBetweenIso(selectedIso, nextSemester.date) : '—'} днів</span></p>}
      <div className="relative mt-4 h-1 rounded-full bg-line" role="progressbar" aria-label="Позиція обраної дати в канікулах" aria-valuemin={0} aria-valuemax={100} aria-valuenow={vacationProgress}><div className="h-full rounded-full bg-amber" style={{ width: `${vacationProgress}%` }} /><CandyProgressEndpoint value={vacationProgress} /></div>
      {nextSemester && <p className="mt-3 text-xs text-ink-secondary">Наступний підтверджений етап · {formatShortDateUa(nextSemester.date)} <span className="font-medium text-ink">Новий семестр</span></p>}
      {retakes.map((event) => <div key={event.id} className="mt-3 rounded-xl border border-line bg-surface-elevated px-3 py-2.5">
        <p className="text-xs font-semibold text-ink">Період перескладань <span className="font-normal text-ink-secondary">· {rangeLabel(event)}</span></p>
        {event.description && <p className="mt-1 text-xs text-ink-secondary">{event.description}</p>}
      </div>)}
    </section>}
    {holidayBreak && <section className={`relative rounded-2xl border border-amber/35 bg-surface px-5 pb-5 pt-4 ${isChristmas ? 'overflow-visible' : 'overflow-hidden'}`} aria-label="Святкова перерва" data-testid="holiday-state">
      <SnowCap variant="island-md" /><span className="text-[10px] font-semibold uppercase tracking-[.15em] text-amber-fg">Академічний маршрут</span>
      <div className="mx-auto -mb-2 flex justify-center">{isChristmas ? <CozyWinterScene /> : <AcademicArch />}</div>
      <div className="flex items-center gap-2 text-amber-fg"><CalendarBlank size={17} weight="duotone" aria-hidden="true" /><span className="text-xs font-medium">{rangeLabel(holidayBreak)}</span></div>
      <h3 className="mt-2 font-serif text-2xl font-semibold leading-tight text-ink">Святкова перерва</h3>
      {selectedIso && selectedIso >= holidayBreak.date && selectedIso <= periodEnd(holidayBreak) && <p className="mt-2 text-xs text-ink-secondary">Обрана дата входить до підтвердженої святкової перерви.</p>}
      {nextAfter(periodEnd(holidayBreak)) && <p className="mt-4 border-t border-line pt-3 text-xs text-ink-secondary">Наступний підтверджений етап · {formatShortDateUa(nextAfter(periodEnd(holidayBreak))!.date)} · <span className="font-medium text-ink">{nextAfter(periodEnd(holidayBreak))!.subject}</span></p>}
    </section>}
    {!vacation && retakes.map((event) => <section key={event.id} className="rounded-2xl border border-amber/25 bg-surface px-5 py-4" data-testid="retake-state">
      <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-amber-fg">Академічний період</p>
      <h3 className="mt-2 font-serif text-lg font-semibold text-ink">Період перескладань</h3>
      <p className="mt-1 text-xs text-ink-secondary">{rangeLabel(event)}</p>
      {event.description && <p className="mt-2 text-xs text-ink-secondary">{event.description}</p>}
    </section>)}
    {semesterStart && <section className={`relative rounded-2xl border border-amber/35 bg-surface px-5 pb-5 pt-4 ${isChristmas ? 'overflow-visible' : 'overflow-hidden'}`} data-testid="new-semester-state">
      <SnowCap variant="island-md" /><span className="text-[10px] font-semibold uppercase tracking-[.15em] text-amber-fg">Академічний маршрут</span>
      <div className="mx-auto -mb-2 flex justify-center"><AcademicArch sunrise /></div>
      <h3 className="font-serif text-2xl font-semibold text-ink">Новий семестр</h3>
      <p className="mt-1 text-xs text-ink-secondary">Початок · {formatShortDateUa(semesterStart.date)}</p>
      <p className="mt-4 border-t border-line pt-3 text-xs text-ink-secondary">{ordinaryScheduleAvailable ? 'Підтверджені заняття доступні в розкладі.' : 'Розклад занять для нового семестру ще уточнюється.'}</p>
    </section>}
    {otherPeriods.map((event) => <section key={event.id} className="rounded-2xl border border-line bg-surface px-5 py-4"><h3 className="font-serif text-lg font-semibold text-ink">{event.eventType === 'practice' ? 'Практика' : 'Завершення семестру'}</h3><p className="mt-1 text-xs text-ink-secondary">{rangeLabel(event)}</p></section>)}
    {lessonEvents.map((event) => <button key={event.id} type="button" onClick={() => onSelectEvent(event)} data-testid={`academic-event-card-${event.eventType}`}
      className={`w-full rounded-2xl border bg-surface p-4 text-left transition-colors hover:bg-surface-elevated ${event.eventType === 'exam' ? 'border-terracotta/40 hover:border-terracotta/70' : 'border-amber/35 hover:border-amber/65'}`}>
      <div className="flex items-center justify-between gap-2"><MetaChip variant={event.eventType === 'exam' ? 'terracotta' : event.eventType === 'credit' ? 'amber' : 'neutral'}>
        <GraduationCap size={12} weight="bold" className="mr-1" />{event.eventType === 'exam' ? 'Іспит' : event.eventType === 'credit' ? 'Залік' : 'Консультація'}</MetaChip>
        {isCompleted(event.id) && <span className="inline-flex items-center gap-1 text-xs font-semibold text-sage-fg"><CheckCircle size={16} weight="fill" aria-hidden="true" />Складено</span>}</div>
      <p className="mt-3 font-serif text-lg font-semibold leading-snug text-ink">{event.subject}</p>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-secondary">
        <span className={`inline-flex items-center gap-1 font-semibold ${event.eventType === 'exam' ? 'text-terracotta-fg' : 'text-amber-fg'}`}><Clock size={13} aria-hidden="true" />{event.startTime || 'Час уточнюється'}</span>
        {event.teacher && <span className="inline-flex items-center gap-1"><User size={13} />{event.teacher}</span>}
        {event.classroom && <span className="inline-flex items-center gap-1"><MapPin size={13} />{event.classroom}</span>}
      </div>
    </button>)}
  </div>;
};
