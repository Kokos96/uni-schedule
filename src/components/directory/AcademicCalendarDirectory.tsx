import React, { useMemo, useState } from 'react';
import {
  ArrowSquareOut, CalendarBlank, CaretDown, CheckCircle, Clock,
  GraduationCap, MapPin, ShieldCheck, User,
} from '@phosphor-icons/react';
import type { StudentSelection } from '../../integrations/universities/types';
import type { UseAcademicCalendarResult } from '../../hooks/useAcademicCalendar';
import { useSeasonalTheme } from '../../hooks/useSeasonalTheme';
import { ChristmasGarland } from '../seasonal/ChristmasGarland';
import { SnowCap } from '../seasonal/SnowCap';
import {
  getAcademicCoverageNotice,
  getAcademicSemesterForDate,
  type AcademicEvent,
} from '../../utils/academicCalendar';
import { formatShortDateUa } from '../../utils/date';
import { normalizeExternalUrl } from '../../utils/url';
import { AcademicEventDrawer } from '../schedule/AcademicEventDrawer';

interface Props {
  calendar: UseAcademicCalendarResult;
  profile?: StudentSelection;
  todayIso: string;
}

const isSessionItem = (event: AcademicEvent) =>
  event.confirmationStatus === 'confirmed' &&
  (event.eventType === 'credit' || event.eventType === 'exam');

const dateRange = (start: string, end?: string | null) =>
  end && end !== start
    ? `${formatShortDateUa(start)} — ${formatShortDateUa(end)}`
    : formatShortDateUa(start);

function ProgressLine({ label, completed, total, tone = 'amber' }: {
  label: string;
  completed: number;
  total: number;
  tone?: 'amber' | 'terracotta' | 'sage';
}) {
  const percentage = total ? Math.round(completed / total * 100) : 0;
  return <div>
    <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
      <span className="font-medium text-ink-secondary">{label}</span>
      <span className="font-mono font-semibold tabular-nums text-ink">{completed} / {total}</span>
    </div>
    <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={label}
      aria-valuemin={0} aria-valuemax={total} aria-valuenow={completed}>
      <div className={`h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none ${
        tone === 'terracotta' ? 'bg-terracotta' : tone === 'sage' ? 'bg-sage' : 'bg-amber'
      }`} style={{ width: `${percentage}%` }} />
    </div>
  </div>;
}

function Expandable({ title, meta, children, defaultOpen = false }: {
  title: string;
  meta?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  return <details className="group rounded-2xl border border-line bg-surface" open={defaultOpen || undefined}>
    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber [&::-webkit-details-marker]:hidden">
      <span className="min-w-0">
        <span className="block font-serif text-lg font-semibold text-ink">{title}</span>
        {meta && <span className="block text-xs text-ink-secondary">{meta}</span>}
      </span>
      <CaretDown size={17} className="shrink-0 text-ink-secondary transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
    </summary>
    <div className="border-t border-line px-4 pb-4 pt-3">{children}</div>
  </details>;
}

function EventRow({ event, completed, onClick }: {
  event: AcademicEvent;
  completed: boolean;
  onClick: () => void;
}) {
  return <button type="button" onClick={onClick}
    className="flex min-h-16 w-full items-start gap-3 rounded-xl border border-line bg-surface-elevated/55 px-3 py-3 text-left transition-colors hover:border-amber/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber">
    <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${event.eventType === 'exam' ? 'bg-terracotta/10 text-terracotta-fg' : 'bg-amber-soft text-amber-fg'}`}>
      <GraduationCap size={17} weight="duotone" aria-hidden="true" />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block font-serif text-base font-semibold leading-snug text-ink">{event.subject}</span>
      <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-1"><CalendarBlank size={13} aria-hidden="true" />{formatShortDateUa(event.date)}</span>
        <span className="inline-flex items-center gap-1"><Clock size={13} aria-hidden="true" />{event.startTime || 'Час уточнюється'}</span>
        {event.teacher && <span className="inline-flex items-center gap-1"><User size={13} aria-hidden="true" />{event.teacher}</span>}
        {event.classroom && <span className="inline-flex items-center gap-1"><MapPin size={13} aria-hidden="true" />{event.classroom}{event.building ? `/${event.building}` : ''}</span>}
      </span>
    </span>
    {completed && <CheckCircle size={19} weight="fill" className="mt-1 shrink-0 text-sage-fg" aria-label="Складено" />}
  </button>;
}

export const AcademicCalendarDirectory: React.FC<Props> = ({ calendar, profile, todayIso }) => {
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const events = calendar.events;
  const session = useMemo(() => events.filter(isSessionItem)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '').localeCompare(b.startTime ?? '')), [events]);
  const credits = session.filter((event) => event.eventType === 'credit');
  const exams = session.filter((event) => event.eventType === 'exam');
  const completed = (list: AcademicEvent[]) => list.filter((event) => calendar.isEventCompleted(event.id)).length;
  const selectedEvent = events.find((event) => event.id === selectedEventId) ?? null;
  const year = session[0]?.academicYear ?? events[0]?.academicYear;
  const semesterStart = events.find((event) => event.confirmationStatus === 'confirmed' &&
    event.eventType === 'semester_start' && event.date <= todayIso);
  const semester = semesterStart
    ? 'Весняний семестр'
    : getAcademicSemesterForDate(todayIso)?.label ?? 'Міжсеместровий період';
  const milestone = calendar.sessionSummary.nextEvent ?? calendar.sessionSummary.overdueUnfinishedEvent;
  const periods = useMemo(() => {
    const confirmed = events.filter((event) => event.confirmationStatus === 'confirmed');
    const rows: Array<{ id: string; label: string; range: string; note?: string }> = [];
    if (credits.length) rows.push({ id: 'credits', label: 'Заліковий період', range: dateRange(credits[0]!.date, credits[credits.length - 1]!.date) });
    if (exams.length) rows.push({ id: 'exams', label: 'Іспити', range: dateRange(exams[0]!.date, exams[exams.length - 1]!.date) });
    for (const event of confirmed) {
      if (event.eventType === 'holiday') rows.push({ id: event.id, label: event.subject, range: dateRange(event.date, event.endDate) });
      if (event.eventType === 'retake') rows.push({ id: event.id, label: 'Загальний період перескладань', range: dateRange(event.date, event.endDate), note: 'Не означає особисту академічну заборгованість.' });
      if (event.eventType === 'semester_start') rows.push({ id: event.id, label: 'Початок нового семестру', range: dateRange(event.date) });
    }
    return rows.sort((a, b) => {
      const dateA = a.id === 'credits' ? credits[0]!.date : a.id === 'exams' ? exams[0]!.date : confirmed.find((event) => event.id === a.id)?.date ?? '';
      const dateB = b.id === 'credits' ? credits[0]!.date : b.id === 'exams' ? exams[0]!.date : confirmed.find((event) => event.id === b.id)?.date ?? '';
      return dateA.localeCompare(dateB);
    });
  }, [events, credits, exams]);
  const sources = useMemo(() => {
    const unique = new Map<string, { title: string; checked: string }>();
    for (const event of events) {
      if (!event.sourceUrl) continue;
      const existing = unique.get(event.sourceUrl);
      if (!existing || event.lastVerifiedAt > existing.checked) {
        unique.set(event.sourceUrl, { title: event.description || event.subject, checked: event.lastVerifiedAt });
      }
    }
    if (calendar.facultySource?.sourceUrl && !unique.has(calendar.facultySource.sourceUrl)) {
      unique.set(calendar.facultySource.sourceUrl, {
        title: calendar.facultySource.facultyName,
        checked: calendar.facultySource.lastCheckedAt,
      });
    }
    return [...unique.entries()];
  }, [events, calendar.facultySource]);
  const coverage = getAcademicCoverageNotice(calendar.facultySource, events, profile?.groupName);
  const { isChristmas, garlandsAnimated } = useSeasonalTheme();

  return <div className="space-y-3 pb-[calc(env(safe-area-inset-bottom)+1rem)]" data-testid="academic-calendar-directory">
    <div className="relative">
    <SnowCap variant="mounds" />
    <section className={`relative overflow-hidden rounded-2xl border border-amber/30 bg-surface px-4 pb-4 sm:px-5 ${isChristmas ? 'pt-7' : 'pt-4'}`}>
      {isChristmas && (
        <>
          <ChristmasGarland
            variant="card"
            animated={garlandsAnimated}
            className="absolute inset-x-0 top-0 h-[28px] rounded-t-2xl"
          />
        </>
      )}
      <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full border border-amber/20" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 rounded-full border border-amber/15" aria-hidden="true" />
      <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-amber-fg">Академічний маршрут</p>
      <h3 className="mt-1 font-serif text-2xl font-semibold leading-tight text-ink">Академічний календар</h3>
      <p className="mt-1 text-xs text-ink-secondary">{year ? `Навчальний рік ${year.replace('-', '/')} · ` : ''}{semester}</p>
      <div className="mt-4 grid gap-2 border-t border-line pt-3 text-xs sm:grid-cols-2">
        <div><p className="text-ink-secondary">Профіль</p><p className="mt-0.5 font-semibold text-ink">{profile?.groupName || 'Групу не вибрано'}{profile?.course ? ` · ${profile.course} курс` : ''}</p></div>
        <div><p className="text-ink-secondary">Поточний етап</p><p className="mt-0.5 font-semibold text-ink">{calendar.sessionSummary.currentPeriodLabel}</p></div>
      </div>
      {milestone && <p className="mt-3 rounded-xl bg-amber-soft px-3 py-2 text-xs text-ink-secondary">
        {milestone.date < todayIso ? 'Минула подія без відмітки' : 'Наступна підтверджена подія'} · <span className="font-semibold text-ink">{formatShortDateUa(milestone.date)} · {milestone.subject}</span>
      </p>}
    </section>
    </div>

    {calendar.isOfflineCached && <p className="rounded-xl border border-amber/30 bg-amber-soft p-3 text-xs text-ink-secondary">Показано збережені академічні дані. Оновіть після відновлення мережі.</p>}
    {calendar.isLoading && !events.length && <p className="rounded-xl border border-line bg-surface p-4 text-sm text-ink-secondary">Завантажуємо академічний календар…</p>}

    <section className="rounded-2xl border border-line bg-surface p-4" aria-label="Прогрес зимової сесії">
      <div className="mb-3 flex items-baseline justify-between gap-2"><h3 className="font-serif text-lg font-semibold text-ink">Зимова сесія</h3><span className="text-xs text-ink-secondary">Підтверджені події</span></div>
      <div className="space-y-3">
        <ProgressLine label="Усього" completed={completed(session)} total={session.length} />
        <ProgressLine label="Заліки" completed={completed(credits)} total={credits.length} tone="sage" />
        <ProgressLine label="Іспити" completed={completed(exams)} total={exams.length} tone="terracotta" />
      </div>
      {calendar.sessionSummary.nextEvent && <p className="mt-3 border-t border-line pt-3 text-xs text-ink-secondary">Далі · <span className="font-semibold text-ink">{formatShortDateUa(calendar.sessionSummary.nextEvent.date)} · {calendar.sessionSummary.nextEvent.subject}</span></p>}
      {calendar.sessionSummary.overdueUnfinishedEvent && <p className="mt-2 text-xs text-ink-secondary">Минулі події без особистої відмітки залишаються у списку.</p>}
    </section>

    <Expandable title="Заліки" meta={`${completed(credits)} з ${credits.length} складено`} defaultOpen>
      {credits.length ? <div className="space-y-2">{credits.map((event) => <EventRow key={event.id} event={event} completed={calendar.isEventCompleted(event.id)} onClick={() => setSelectedEventId(event.id)} />)}</div>
        : <p className="text-sm text-ink-secondary">Підтверджених заліків для вибраного профілю поки немає.</p>}
    </Expandable>
    <Expandable title="Іспити" meta={`${completed(exams)} з ${exams.length} складено`}>
      {exams.length ? <div className="space-y-2">{exams.map((event) => <EventRow key={event.id} event={event} completed={calendar.isEventCompleted(event.id)} onClick={() => setSelectedEventId(event.id)} />)}</div>
        : <p className="text-sm text-ink-secondary">Підтверджених іспитів для вибраного профілю поки немає.</p>}
    </Expandable>
    <Expandable title="Академічна шкала" meta="Підтверджені періоди та віхи">
      {periods.length ? <ol className="space-y-3 border-l border-amber/40 pl-4">{periods.map((period) => <li key={period.id} className="relative text-xs text-ink-secondary before:absolute before:-left-[21px] before:top-1 before:h-2 before:w-2 before:rounded-full before:bg-amber">
        <span className="block font-semibold text-ink">{period.label}</span><span>{period.range}</span>{period.note && <span className="mt-0.5 block">{period.note}</span>}
      </li>)}</ol> : <p className="text-sm text-ink-secondary">Підтверджених академічних періодів для вибраного профілю поки немає.</p>}
    </Expandable>
    <Expandable title="Джерела та покриття" meta="Офіційні документи й перевірка">
      <div className="space-y-3 text-xs text-ink-secondary">
        <p className="flex items-start gap-2"><ShieldCheck size={16} className="shrink-0 text-amber-fg" aria-hidden="true" /><span>{coverage?.detail || 'Повноту академічного календаря для цього профілю ще не підтверджено.'}</span></p>
        {calendar.facultySource && <p>Факультет: {calendar.facultySource.facultyName}. Перевірено: {calendar.facultySource.lastCheckedAt.slice(0, 10)}. Статус джерел: {calendar.facultySource.coverageStatus}.</p>}
        {sources.length ? <ul className="space-y-2">{sources.map(([url, source]) => {
          const safeUrl = normalizeExternalUrl(url);
          return <li key={url} className="rounded-xl border border-line bg-surface-elevated/55 p-3">
            {safeUrl ? (
              <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1 font-semibold text-amber-fg hover:underline">
                <span className="break-words">{source.title}</span><ArrowSquareOut size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              </a>
            ) : (
              <span className="font-semibold text-ink break-words">{source.title}</span>
            )}
            <span className="mt-1 block">Остання перевірка: {source.checked.slice(0, 10)}</span>
          </li>;
        })}</ul> : <p>Посилань на підтверджені академічні документи для цього профілю поки немає.</p>}
      </div>
    </Expandable>

    <AcademicEventDrawer event={selectedEvent} isCompleted={selectedEvent ? calendar.isEventCompleted(selectedEvent.id) : false}
      onClose={() => setSelectedEventId(null)} onToggleCompleted={calendar.toggleEventCompleted} />
  </div>;
};
