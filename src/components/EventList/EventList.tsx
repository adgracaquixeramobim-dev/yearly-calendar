import React, { useEffect, useMemo, useState } from 'react';
import { Event, MeetingEvent, isRecurrentWorshipEvent, isMeetingEvent } from '../../types/event';
import { getMonthNamePT } from '../../utils/dateUtils';
import { departmentLabel } from '../../utils/departments';
import { describeDates, describeRecurrence, matchesSearch } from '../../utils/displayText';
import { conflictPartnerNames, findDraftConflicts } from '../../utils/eventOrganizer';
import RecurrentCalendar from './RecurrentCalendar';

interface EventListProps {
  events: Event[];
  year: number;
  onAdd?: () => void;
  onEdit?: (event: Event) => void;
  onDelete?: (eventId: string) => void;
  title?: string;
  /** Event just added or edited: its tab opens and its card is shown. */
  savedEvent?: Event | null;
}

interface EventCardProps {
  id: string;
  title: string;
  when: string;
  meta: string;
  isSaved: boolean;
  conflictWith?: string;
  onEdit?: () => void;
  onDelete?: () => void;
}

const EventCard: React.FC<EventCardProps> = ({
  id,
  title,
  when,
  meta,
  isSaved,
  conflictWith,
  onEdit,
  onDelete,
}) => (
  <article
    className={`event-card${conflictWith ? ' is-conflict' : ''}${isSaved ? ' is-saved' : ''}`}
    data-event-id={id}
  >
    <div className="event-copy">
      <h4>{title}</h4>
      <p className="event-meta">
        <strong>{when}</strong>
        {meta && ` · ${meta}`}
      </p>
      {conflictWith && <p className="event-conflict">Conflito com {conflictWith}</p>}
    </div>
    {(onEdit || onDelete) && (
      <div className="event-actions">
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="btn btn-sm btn-secondary"
            aria-label={`Editar ${title}`}
          >
            Editar
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="btn btn-sm btn-quiet-danger"
            aria-label={`Excluir ${title}`}
          >
            Excluir
          </button>
        )}
      </div>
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

function eventCardProps(event: Event, year: number) {
  const isWorship = isRecurrentWorshipEvent(event);
  return {
    id: event.id,
    title: event.name,
    when: isWorship
      ? describeRecurrence(event.recurrence) || 'Sem dias definidos'
      : describeDates(event.startDate, event.endDate, year),
    meta: joinMeta([
      isWorship ? event.time : event.hour,
      event.location,
      departmentLabel(event.department),
    ]),
  };
}

const SEARCH_MIN_EVENTS = 6;

type DraftTab = 'recurrent' | 'dated';

const EventList: React.FC<EventListProps> = ({
  events,
  year,
  onAdd,
  onEdit,
  onDelete,
  title = 'Eventos do calendário',
  savedEvent,
}) => {
  const [query, setQuery] = useState('');
  const conflicts = useMemo(() => findDraftConflicts(events, year), [events, year]);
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
  const canSearch = events.length >= SEARCH_MIN_EVENTS || query !== '';
  const isSearching = query.trim() !== '';
  const found = isSearching ? events.filter((event) => matchesSearch(event, query)) : [];
  const foundRecurrent = found.filter(isRecurrentWorshipEvent);
  const foundDated = found.filter(isMeetingEvent).sort(compareDated);

  useEffect(() => {
    if (events.length === 0) setQuery('');
  }, [events.length]);

  useEffect(() => {
    if (!savedEvent) return;
    setTab(isRecurrentWorshipEvent(savedEvent) ? 'recurrent' : 'dated');
    // Wait for the dialog to close and the tab to show the card.
    const timer = window.setTimeout(() => {
      const card = Array.from(document.querySelectorAll<HTMLElement>('[data-event-id]')).find(
        (item) => item.dataset.eventId === savedEvent.id && item.offsetParent !== null
      );
      card?.scrollIntoView({ block: 'nearest' });
    }, 50);
    return () => window.clearTimeout(timer);
  }, [savedEvent]);

  const goToMonth = (key: string) => {
    document.getElementById(`month-${key}`)?.scrollIntoView({ block: 'start' });
  };

  const renderEventCards = (items: Event[]) => (
    <div className="events-grid">
      {items.map((event) => (
        <EventCard
          key={event.id}
          {...eventCardProps(event, year)}
          isSaved={savedEvent?.id === event.id}
          conflictWith={conflictPartnerNames(conflicts, event.id)}
          onEdit={onEdit ? () => onEdit(event) : undefined}
          onDelete={onDelete ? () => onDelete(event.id) : undefined}
        />
      ))}
    </div>
  );

  return (
    <div className="event-list">
      <div className="event-list-header">
        <h2>
          {title} {events.length > 0 && <span className="count">{events.length}</span>}
        </h2>
        {canSearch && (
          <input
            type="search"
            className="form-control event-search"
            placeholder="Buscar por nome, local ou departamento"
            aria-label="Buscar eventos por nome, local ou departamento"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        )}
      </div>

      {events.length > 0 && !isSearching && (
        conflicts.length === 0 ? (
          <p className="conflict-clear">Nenhum conflito de dia, local e horário.</p>
        ) : (
          <details className="conflict-summary" open={conflicts.length <= 3}>
            <summary>
              {conflicts.length} {conflicts.length === 1 ? 'conflito' : 'conflitos'} de dia, local e
              horário
            </summary>
            <ul>
              {conflicts.map((conflict) => (
                <li key={conflict.id}>
                  <strong>{conflict.eventNames.join(' × ')}</strong>
                  <span>{conflict.summary}</span>
                </li>
              ))}
            </ul>
          </details>
        )
      )}

      {isSearching && (
        <div className="search-results">
          <p className="search-count" role="status">
            {found.length === 0
              ? `Nenhum evento encontrado para “${query.trim()}”.`
              : `${found.length} ${found.length === 1 ? 'evento encontrado' : 'eventos encontrados'}`}
          </p>
          {foundRecurrent.length > 0 && (
            <section className="event-section">
              <h3>Cultos ({foundRecurrent.length})</h3>
              {renderEventCards(foundRecurrent)}
            </section>
          )}
          {foundDated.length > 0 && (
            <section className="event-section">
              <h3>Eventos ({foundDated.length})</h3>
              {renderEventCards(foundDated)}
            </section>
          )}
        </div>
      )}

      {events.length > 0 && (
        <div hidden={isSearching}>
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
                {groups.length > 1 && (
                  <nav className="month-jump" aria-label="Ir para o mês">
                    {groups.map((group) => (
                      <button
                        type="button"
                        key={group.key}
                        aria-label={`${group.title}, ${group.events.length} eventos`}
                        onClick={() => goToMonth(group.key)}
                      >
                        {group.title.slice(0, 3)}
                      </button>
                    ))}
                  </nav>
                )}
                {groups.map((group) => (
                  <section className="event-section" key={group.key} id={`month-${group.key}`}>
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
        </div>
      )}

      {events.length === 0 && (
        <div className="event-empty">
          <p className="event-empty-title">Comece pelo primeiro evento</p>
          <ol>
            <li>Adicione os cultos que se repetem e os eventos com data marcada.</li>
            <li>Confira o calendário. Tudo fica salvo neste aparelho.</li>
            <li>Envie o calendário pelo WhatsApp.</li>
          </ol>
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
