import React, { useRef, useState } from 'react';
import { Event, RecurrencePattern, isMeetingEvent, isRecurrentWorshipEvent } from '../../types/event';
import RecurrenceSelector from '../RecurrenceSelector/RecurrenceSelector';
import { validateEvent } from '../../utils/validation';
import { parseCalendarDate, toCalendarDateString } from '../../utils/dateUtils';
import { DEPARTMENTS } from '../../utils/departments';

interface EventFormProps {
  event?: Event;
  year: number;
  /** Places already used in the calendar, offered as suggestions. */
  locations: string[];
  /** keepOpen: the person wants to add another event right after this one. */
  onSubmit: (event: Event, keepOpen: boolean) => void;
  onClose: () => void;
  /** Something was typed and not saved yet. */
  onDirtyChange: (dirty: boolean) => void;
}

const EventForm: React.FC<EventFormProps> = ({
  event,
  year,
  locations,
  onSubmit,
  onClose,
  onDirtyChange,
}) => {
  const worship = event && isRecurrentWorshipEvent(event) ? event : undefined;
  const meeting = event && isMeetingEvent(event) ? event : undefined;

  const [eventType, setEventType] = useState<Event['eventType']>(
    event?.eventType ?? 'recurrent-worship'
  );
  const [name, setName] = useState(event?.name ?? '');
  // Shared by both types, so switching the type keeps what was already typed.
  const [location, setLocation] = useState(event?.location ?? '');
  const [time, setTime] = useState(worship?.time ?? meeting?.hour ?? '');
  const [department, setDepartment] = useState(event?.department ?? '');
  const [recurrence, setRecurrence] = useState<RecurrencePattern | undefined>(worship?.recurrence);
  const [startDate, setStartDate] = useState(
    meeting ? toCalendarDateString(meeting.startDate) : ''
  );
  const [endDate, setEndDate] = useState(
    meeting?.endDate ? toCalendarDateString(meeting.endDate) : ''
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [savedNote, setSavedNote] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);

  const isWorship = eventType === 'recurrent-worship';
  const minDate = `${year}-01-01`;
  const maxDate = `${year}-12-31`;
  const isKnownDepartment = !department || DEPARTMENTS.some((item) => item.value === department);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const keepOpen = submitter?.value === 'another';
    setSavedNote('');

    const base = {
      id: event?.id || Date.now().toString(),
      name: name.trim(),
      department: department || undefined,
      // The form does not edit review questions: keep the ones the event already has.
      ...(event?.questions ? { questions: event.questions } : {}),
    };
    const eventData = (
      isWorship
        ? {
            ...base,
            eventType: 'recurrent-worship',
            location: location.trim(),
            recurrence,
            time: time || undefined,
          }
        : {
            ...base,
            eventType: 'meeting-event',
            startDate: parseCalendarDate(startDate),
            endDate: endDate ? parseCalendarDate(endDate) : undefined,
            hour: time || undefined,
            location: location.trim() || undefined,
          }
    ) as Event;

    const validation = validateEvent(eventData);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors([]);
    onSubmit(eventData, keepOpen);

    if (keepOpen) {
      // Place, time, department and recurrence usually repeat from one event to the next.
      setSavedNote(`“${eventData.name}” adicionado. Preencha o próximo.`);
      setName('');
      setStartDate('');
      setEndDate('');
      nameRef.current?.focus();
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      onChange={() => {
        onDirtyChange(true);
        setErrors([]);
      }}
      className="event-form"
    >
      <header className="modal-header">
        <h2 id="event-form-title">{event ? 'Editar evento' : 'Adicionar evento'}</h2>
        <button type="button" className="icon-btn" aria-label="Fechar" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      <div className="modal-scroll">
        <fieldset className="type-picker">
          <legend>Tipo</legend>
          <div className="type-picker-options">
            <label className="type-option">
              <input
                type="radio"
                name="eventType"
                checked={isWorship}
                onChange={() => setEventType('recurrent-worship')}
              />
              <span className="type-option-copy">
                <span className="type-option-title">Culto recorrente</span>
                <span className="type-option-detail">Repete ao longo do ano, como todo domingo.</span>
              </span>
            </label>
            <label className="type-option">
              <input
                type="radio"
                name="eventType"
                checked={!isWorship}
                onChange={() => setEventType('meeting-event')}
              />
              <span className="type-option-copy">
                <span className="type-option-title">Reunião ou evento</span>
                <span className="type-option-detail">Acontece em uma data marcada.</span>
              </span>
            </label>
          </div>
        </fieldset>

        <div className="form-group">
          <label htmlFor="name">Nome *</label>
          <input
            id="name"
            ref={nameRef}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            data-autofocus
            autoComplete="off"
            placeholder={isWorship ? 'Ex.: Culto de doutrina' : 'Ex.: Aniversário do templo'}
            className="form-control"
          />
        </div>

        {isWorship ? (
          <RecurrenceSelector value={recurrence} onChange={setRecurrence} year={year} />
        ) : (
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="startDate">Data *</label>
              <input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                min={minDate}
                max={maxDate}
                required
                className="form-control"
              />
            </div>
            <div className="form-group">
              <label htmlFor="endDate">Até (se durar mais de um dia)</label>
              <input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                min={startDate || minDate}
                max={maxDate}
                className="form-control"
              />
            </div>
          </div>
        )}

        <div className="form-group">
          <label htmlFor="location">{isWorship ? 'Local *' : 'Local (opcional)'}</label>
          <input
            id="location"
            type="text"
            list="known-locations"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            required={isWorship}
            autoComplete="off"
            placeholder="Ex.: Sede"
            className="form-control"
          />
          <datalist id="known-locations">
            {locations.map((place) => (
              <option key={place} value={place} />
            ))}
          </datalist>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="time">Horário (opcional)</label>
            <input
              id="time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="form-control"
            />
          </div>
          <div className="form-group">
            <label htmlFor="department">Departamento (opcional)</label>
            <select
              id="department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="form-control"
            >
              <option value="">Nenhum</option>
              {DEPARTMENTS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
              {!isKnownDepartment && <option value={department}>{department}</option>}
            </select>
          </div>
        </div>
      </div>

      <footer className="modal-footer">
        <div role="alert">
          {errors.length > 0 && <p className="form-error">{errors.join(' ')}</p>}
        </div>
        <div role="status">{savedNote && <p className="form-saved">{savedNote}</p>}</div>
        <div className="form-actions">
          {/* First in the page, so Enter saves and closes. */}
          <button type="submit" className="btn btn-primary">
            {event ? 'Salvar alterações' : 'Adicionar'}
          </button>
          {event ? (
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
          ) : (
            <button type="submit" value="another" className="btn btn-secondary">
              Adicionar e criar outro
            </button>
          )}
        </div>
      </footer>
    </form>
  );
};

export default EventForm;
