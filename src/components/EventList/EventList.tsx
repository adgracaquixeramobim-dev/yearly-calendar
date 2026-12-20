import React, { useMemo, useState } from 'react';
import { Event, MeetingEvent, isRecurrentWorshipEvent, isMeetingEvent } from '../../types/event';
import { formatRecurrencePT, formatDatePT, getMonthNamePT } from '../../utils/dateUtils';
import { conflictPartnerNames, findDraftConflicts } from '../../utils/eventOrganizer';
import RecurrentCalendar from './RecurrentCalendar';

interface EventListProps {
  events: Event[];
  year: number;
  onAdd?: () => void;
  onEdit?: (event: Event) => void;
  onDelete?: (eventId: string) => void;
  title?: string;
}

interface EventCardProps {
  title: string;
  typeLabel: string;
  meta: string;
  conflictWith?: string;
  onEdit?: () => void;
  onDelete?: () => void;
}

const EventCard: React.FC<EventCardProps> = ({
  title,
  typeLabel,
  meta,
  conflictWith,
  onEdit,
  onDelete,
}) => (
  <article className={`event-card${conflictWith ? ' is-conflict' : ''}`}>
    <header className="event-header">
      <h3>{title}</h3>
      <span className="event-type">{typeLabel}</span>
      {(onEdit || onDelete) && (
        <div className="event-actions">
          {onEdit && (
            <button type="button" onClick={onEdit} className="btn btn-sm btn-secondary">
              Editar
            </button>
          )}
          {onDelete && (
            <button type="button" onClick={onDelete} className="btn btn-sm btn-danger">
              Excluir
            </button>
          )}
        </div>
      )}
    </header>
    {meta && <p className="event-meta">{meta}</p>}
    {conflictWith && (
      <p className="event-conflict">Conflito com {conflictWith}</p>
    )}
  </article>
);

function monthTitle(month: number): string {
  const name = getMonthNamePT(month);
  return name.charAt(0) + name.slice(1).toLowerCase();
}

function monthsInYear(event: MeetingEvent, year: number): number[] {
  const end = event.endDate ?? event.startDate;
  if (end.getFullYear() < year || event.startDate.getFullYear() > year) return [];

  const startMonth = event.startDate.getFullYear() < year ? 0 : event.startDate.getMonth();
  const endMonth = end.getFullYear() > year ? 11 : end.getMonth();
  const months: number[] = [];
  for (let month = startMonth; month <= endMonth; month += 1) months.push(month);
  return months;
}

function compareDated(a: MeetingEvent, b: MeetingEvent): number {
  const byDate = a.startDate.getTime() - b.startDate.getTime();
  if (byDate !== 0) return byDate;
  return a.name.localeCompare(b.name, 'pt');
}

function groupByMonth(events: MeetingEvent[], year: number) {
  const byMonth = new Map<number, MeetingEvent[]>();
  const outsideYear: MeetingEvent[] = [];

  events.forEach((event) => {
    const months = monthsInYear(event, year);
    if (months.length === 0) {
      outsideYear.push(event);
      return;
    }
    months.forEach((month) => {
      const group = byMonth.get(month) ?? [];
      group.push(event);
      byMonth.set(month, group);
    });
  });

  const groups = Array.from(byMonth.keys()).sort((a, b) => a - b).map((month) => ({
    key: String(month),
    title: monthTitle(month),
    events: byMonth.get(month)!.sort(compareDated),
  }));

  outsideYear.sort(compareDated);
  return { groups, outsideYear };
}

function joinMeta(parts: Array<string | undefined>): string {
  return parts.filter((part): part is string => Boolean(part && part.trim())).join(' · ');
}

function eventCardProps(event: Event) {
  if (isRecurrentWorshipEvent(event)) {
    return {
      title: event.name,
      typeLabel: 'Culto',
      meta: joinMeta([event.location, formatRecurrencePT(event), event.time, event.department]),
    };
  }

  const dateLabel = event.endDate && event.endDate.getTime() !== event.startDate.getTime()
    ? `${formatDatePT(event.startDate)} – ${formatDatePT(event.endDate)}`
    : formatDatePT(event.startDate);

  return {
    title: event.name,
    typeLabel: 'Evento',
    meta: joinMeta([dateLabel, event.hour, event.location, event.department]),
  };
}

type DraftTab = 'recurrent' | 'dated';

const EventList: React.FC<EventListProps> = ({
  events,
  year,
  onAdd,
  onEdit,
  onDelete,
  title = 'Rascunho',
}) => {
  const conflicts = findDraftConflicts(events, year);
  const recurrent = useMemo(() => events.filter(isRecurrentWorshipEvent), [events]);
  const dated = useMemo(() => events.filter(isMeetingEvent), [events]);
  const [tab, setTab] = useState<DraftTab>(
    recurrent.length > 0 || dated.length === 0 ? 'recurrent' : 'dated'
  );
  const conflictIds = useMemo(
    () => new Set(conflicts.flatMap((conflict) => conflict.eventIds)),
    [conflicts]
  );
  const { groups, outsideYear } = groupByMonth(dated, year);

  const renderEventCards = (items: Event[]) => (
    <div className="events-grid">
      {items.map((event) => (
        <EventCard
          key={event.id}
          {...eventCardProps(event)}
          conflictWith={conflictPartnerNames(conflicts, event.id)}
          onEdit={onEdit ? () => onEdit(event) : undefined}
          onDelete={onDelete ? () => onDelete(event.id) : undefined}
        />
      ))}
    </div>
  );

  return (
    <div className="event-list">
      <h2>
        {title} ({events.length})
      </h2>

      {events.length > 0 && (
        <section className={`conflict-summary${conflicts.length > 0 ? ' has-conflicts' : ' is-clear'}`}>
          <h3>Conflitos ({conflicts.length})</h3>
          {conflicts.length === 0 ? (
            <p>Nenhum conflito de dia, local e horário.</p>
          ) : (
            <ul>
              {conflicts.map((conflict) => (
                <li key={conflict.id}>
                  <strong>{conflict.summary}</strong>
                  <span>{conflict.eventNames.join(', ')}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {events.length > 0 && (
        <>
          <div
            className="draft-tabs"
            role="tablist"
            aria-label="Tipo de evento"
            onKeyDown={(event) => {
              if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
              event.preventDefault();
              const next: DraftTab = tab === 'recurrent' ? 'dated' : 'recurrent';
              setTab(next);
              const target = document.getElementById(
                next === 'recurrent' ? 'draft-tab-cultos' : 'draft-tab-eventos'
              );
              target?.focus();
            }}
          >
            <button
              type="button"
              id="draft-tab-cultos"
              className={`draft-tab${tab === 'recurrent' ? ' is-selected' : ''}`}
              role="tab"
              aria-selected={tab === 'recurrent'}
              aria-controls="draft-panel-cultos"
              tabIndex={tab === 'recurrent' ? 0 : -1}
              onClick={() => setTab('recurrent')}
            >
              Cultos ({recurrent.length})
            </button>
            <button
              type="button"
              id="draft-tab-eventos"
              className={`draft-tab${tab === 'dated' ? ' is-selected' : ''}`}
              role="tab"
              aria-selected={tab === 'dated'}
              aria-controls="draft-panel-eventos"
              tabIndex={tab === 'dated' ? 0 : -1}
              onClick={() => setTab('dated')}
            >
              Eventos ({dated.length})
            </button>
          </div>

          <div
            id="draft-panel-cultos"
            role="tabpanel"
            aria-labelledby="draft-tab-cultos"
            hidden={tab !== 'recurrent'}
          >
            {recurrent.length > 0 ? (
              <RecurrentCalendar
                events={recurrent}
                year={year}
                conflictIds={conflictIds}
                renderEvents={renderEventCards}
              />
            ) : (
              <p className="calendar-empty">Nenhum culto recorrente.</p>
            )}
          </div>

          <div
            id="draft-panel-eventos"
            role="tabpanel"
            aria-labelledby="draft-tab-eventos"
            hidden={tab !== 'dated'}
          >
            {groups.length === 0 && outsideYear.length === 0 ? (
              <p className="calendar-empty">Nenhum evento com data marcada.</p>
            ) : (
              <>
                {groups.map((group) => (
                  <section className="event-section" key={group.key}>
                    <h3>
                      {group.title} ({group.events.length})
                    </h3>
                    {renderEventCards(group.events)}
                  </section>
                ))}
                {outsideYear.length > 0 && (
                  <section className="event-section">
                    <h3>
                      Fora de {year} ({outsideYear.length})
                    </h3>
                    {renderEventCards(outsideYear)}
                  </section>
                )}
              </>
            )}
          </div>
        </>
      )}

      {events.length === 0 && (
        <div className="event-empty">
          <p>Nenhum evento no rascunho.</p>
          <p>Toque em Adicionar evento para montar o calendário. Quando terminar, envie o calendário pelo WhatsApp.</p>
          {onAdd && (
            <button type="button" className="btn btn-primary" onClick={onAdd}>
              Adicionar evento
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default EventList;
