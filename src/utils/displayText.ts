import { Event, RecurrencePattern } from '../types/event';
import { departmentLabel } from './departments';

/*
 * Text for the screen. The PDF has its own abbreviated format (formatRecurrencePT),
 * which is also used to detect conflicts, so the two are kept apart.
 */

const WEEKDAYS = [
  'domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado',
];
const WEEKDAYS_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
const LAST_WEEK = 5;

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function joinPT(items: string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

function sorted(values: number[] = []): number[] {
  return [...values].sort((a, b) => a - b);
}

function isMasculine(day: number): boolean {
  return day === 0 || day === 6;
}

function untilText(recurrence: RecurrencePattern): string {
  const end = recurrence.endDate;
  return end ? `, até ${end.getDate()} de ${MONTHS[end.getMonth()]}` : '';
}

/** E.g. "Toda sexta-feira", "1ª e 3ª quarta-feira do mês". Empty while days are missing. */
export function describeRecurrence(recurrence?: RecurrencePattern): string {
  if (!recurrence) return '';
  const days = sorted(recurrence.daysOfWeek);
  const interval = recurrence.interval ?? 1;
  const until = untilText(recurrence);

  if (recurrence.type === 'daily') {
    return `${interval > 1 ? `A cada ${interval} dias` : 'Todos os dias'}${until}`;
  }
  if (days.length === 0) return '';

  if (recurrence.type === 'weekly') {
    const names = joinPT(days.map((day) => WEEKDAYS[day]));
    if (interval > 1) return `A cada ${interval} semanas: ${names}${until}`;
    if (days.length === 1) return `${isMasculine(days[0]) ? 'Todo' : 'Toda'} ${names}${until}`;
    return `Toda semana: ${names}${until}`;
  }

  if (recurrence.type === 'monthly') {
    const weeks = sorted(recurrence.weekOfMonth);
    if (weeks.length === 0) return '';
    const parts = days.map((day) => {
      const suffix = isMasculine(day) ? 'º' : 'ª';
      const last = isMasculine(day) ? 'último' : 'última';
      const ordinals = weeks.map((week) => (week === LAST_WEEK ? last : `${week}${suffix}`));
      return `${joinPT(ordinals)} ${WEEKDAYS[day]}`;
    });
    return `${capitalize(parts.join('; '))} do mês${until}`;
  }
  return '';
}

/** E.g. "Sáb, 9 de janeiro", "1 a 21 de janeiro". The year is shown only outside `year`. */
export function describeDates(start: Date, end: Date | undefined, year: number): string {
  const dayAndMonth = (date: Date) =>
    `${date.getDate()} de ${MONTHS[date.getMonth()]}${
      date.getFullYear() === year ? '' : ` de ${date.getFullYear()}`
    }`;

  if (!end || end.getTime() === start.getTime()) {
    return `${capitalize(WEEKDAYS_SHORT[start.getDay()])}, ${dayAndMonth(start)}`;
  }
  const sameMonth =
    start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  return `${sameMonth ? start.getDate() : dayAndMonth(start)} a ${dayAndMonth(end)}`;
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Every word typed must appear in the name, place or department. Accents and case are ignored. */
export function matchesSearch(event: Event, query: string): boolean {
  const text = normalize(
    [event.name, event.location, event.department, departmentLabel(event.department)]
      .filter(Boolean)
      .join(' ')
  );
  return normalize(query).split(/\s+/).filter(Boolean).every((word) => text.includes(word));
}

/** Places already used, so the same place is not typed in two different ways. */
export function knownLocations(events: Event[]): string[] {
  const places = new Set(events.map((event) => event.location?.trim() ?? '').filter(Boolean));
  return Array.from(places).sort((a, b) => a.localeCompare(b, 'pt'));
}
