import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RecurrentWorshipEvent } from '../../types/event';
import { expandRecurrentEvent, getDayNamePT, getMonthNamePT } from '../../utils/dateUtils';

interface RecurrentCalendarProps {
  events: RecurrentWorshipEvent[];
  year: number;
  conflictIds: ReadonlySet<string>;
  renderEvents: (events: RecurrentWorshipEvent[]) => React.ReactNode;
}

const WEEKDAY_LONG = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
];

function monthLabel(month: number): string {
  const name = getMonthNamePT(month);
  return name.charAt(0) + name.slice(1).toLowerCase();
}

function initialMonth(year: number): number {
  const today = new Date();
  return today.getFullYear() === year ? today.getMonth() : 0;
}

function dayHeading(year: number, month: number, day: number): string {
  const date = new Date(year, month, day);
  const weekday = WEEKDAY_LONG[date.getDay()];
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${day} de ${monthLabel(month).toLowerCase()}`;
}

const RecurrentCalendar: React.FC<RecurrentCalendarProps> = ({
  events,
  year,
  conflictIds,
  renderEvents,
}) => {
  const [month, setMonth] = useState(() => initialMonth(year));
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [yearSeen, setYearSeen] = useState(year);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  if (year !== yearSeen) {
    setYearSeen(year);
    setMonth(initialMonth(year));
    setSelectedDay(null);
  }

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leadingBlanks = new Date(year, month, 1).getDay();

  const occurrences = useMemo(() => {
    const byDay = new Map<number, RecurrentWorshipEvent[]>();
    events.forEach((event) => {
      expandRecurrentEvent(event, year).forEach((item) => {
        if (item.date.getFullYear() !== year || item.date.getMonth() !== month) return;
        const day = item.date.getDate();
        const list = byDay.get(day) ?? [];
        if (!list.some((existing) => existing.id === event.id)) list.push(event);
        byDay.set(day, list);
      });
    });
    return byDay;
  }, [events, year, month]);

  const undated = useMemo(
    () => events.filter((event) => expandRecurrentEvent(event, year).length === 0),
    [events, year]
  );

  useEffect(() => {
    setSelectedDay((current) => {
      if (current !== null && current >= 1 && current <= daysInMonth) return current;
      const today = new Date();
      if (
        today.getFullYear() === year &&
        today.getMonth() === month &&
        occurrences.has(today.getDate())
      ) {
        return today.getDate();
      }
      const first = Array.from(occurrences.keys()).sort((a, b) => a - b)[0];
      return first ?? null;
    });
  }, [daysInMonth, month, occurrences, year]);

  const selectDay = (day: number) => {
    setSelectedDay(day);
    window.requestAnimationFrame(() => {
      panelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  };

  const showMonth = (next: number) => {
    if (next < 0 || next > 11 || next === month) return;
    setMonth(next);
    setSelectedDay(null);
  };

  const onTouchStart = (event: React.TouchEvent) => {
    const touch = event.changedTouches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const onTouchEnd = (event: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    showMonth(month + (dx < 0 ? 1 : -1));
  };

  const today = new Date();
  const selectedEvents = selectedDay ? occurrences.get(selectedDay) ?? [] : [];
  const monthName = monthLabel(month);

  return (
    <div className="recurrent-layout">
      <div className="recurrent-calendar">
        <div className="calendar-nav">
          <button
            type="button"
            className="calendar-nav-btn"
            aria-label="Mês anterior"
            disabled={month === 0}
            onClick={() => showMonth(month - 1)}
          >
            <Chevron direction="left" />
          </button>
          <h4>
            {monthName} {year}
          </h4>
          <button
            type="button"
            className="calendar-nav-btn"
            aria-label="Próximo mês"
            disabled={month === 11}
            onClick={() => showMonth(month + 1)}
          >
            <Chevron direction="right" />
          </button>
        </div>

        <div
          className="calendar-board"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div className="calendar-weekdays" aria-hidden="true">
            {Array.from({ length: 7 }, (_, day) => (
              <span key={day}>{getDayNamePT(day)}</span>
            ))}
          </div>
          <div className="calendar-grid">
            {Array.from({ length: leadingBlanks }, (_, index) => (
              <span key={`pad-${index}`} className="calendar-day is-pad" />
            ))}
            {Array.from({ length: daysInMonth }, (_, index) => {
              const day = index + 1;
              const dayEvents = occurrences.get(day) ?? [];
              const isSelected = selectedDay === day;
              const isToday =
                today.getFullYear() === year &&
                today.getMonth() === month &&
                today.getDate() === day;
              const hasConflict = dayEvents.some((event) => conflictIds.has(event.id));
              const className = [
                'calendar-day',
                dayEvents.length > 0 ? 'has-events' : '',
                isSelected ? 'is-selected' : '',
                isToday ? 'is-today' : '',
                hasConflict ? 'is-conflict' : '',
              ]
                .filter(Boolean)
                .join(' ');
              const eventLabel =
                dayEvents.length === 0
                  ? 'nenhum culto'
                  : dayEvents.length === 1
                    ? dayEvents[0].name
                    : `${dayEvents.length} cultos`;
              const dayName = `${day} de ${monthName.toLowerCase()}`;

              return (
                <button
                  key={day}
                  type="button"
                  className={className}
                  aria-pressed={isSelected}
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={`${dayName}, ${eventLabel}`}
                  onClick={() => selectDay(day)}
                >
                  <span>{day}</span>
                  {dayEvents.length > 0 && (
                    <span className="calendar-dots" aria-hidden="true">
                      {Array.from({ length: Math.min(dayEvents.length, 3) }, (_, dot) => (
                        <span key={dot} />
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="calendar-day-panel" ref={panelRef}>
        {selectedDay ? (
          <>
            <h4>{dayHeading(year, month, selectedDay)}</h4>
            {selectedEvents.length > 0 ? (
              renderEvents(selectedEvents)
            ) : (
              <p className="calendar-empty">Nenhum culto neste dia.</p>
            )}
          </>
        ) : (
          <p className="calendar-empty">Nenhum culto em {monthName.toLowerCase()}.</p>
        )}
        {undated.length > 0 && (
          <div className="calendar-undated">
            <h4>Sem datas em {year}</h4>
            {renderEvents(undated)}
          </div>
        )}
      </div>
    </div>
  );
};

function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d={direction === 'left' ? 'M14 6l-6 6 6 6' : 'M10 6l6 6-6 6'}
      />
    </svg>
  );
}

export default RecurrentCalendar;
