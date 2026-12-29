import React, { useState, useEffect } from 'react';
import { Event, RecurrentWorshipEvent, MeetingEvent, isRecurrentWorshipEvent, isMeetingEvent } from '../../types/event';
import RecurrenceSelector from '../RecurrenceSelector/RecurrenceSelector';
import { validateEvent } from '../../utils/validation';
import { parseCalendarDate, toCalendarDateString } from '../../utils/dateUtils';

interface EventFormProps {
  event?: Event;
  year: number;
  onSubmit: (event: Event) => void;
  onCancel?: () => void;
}

const EventForm: React.FC<EventFormProps> = ({ event, year, onSubmit, onCancel }) => {
  const minDate = `${year}-01-01`;
  const maxDate = `${year}-12-31`;
  const [eventType, setEventType] = useState<'recurrent-worship' | 'meeting-event'>(
    event ? (isRecurrentWorshipEvent(event) ? 'recurrent-worship' : 'meeting-event') : 'recurrent-worship'
  );
  
  const [name, setName] = useState(event?.name || '');
  const [errors, setErrors] = useState<string[]>([]);

  const [location, setLocation] = useState(
    (event && isRecurrentWorshipEvent(event)) ? event.location : ''
  );
  const [recurrence, setRecurrence] = useState(
    (event && isRecurrentWorshipEvent(event)) ? event.recurrence : undefined
  );
  const [time, setTime] = useState(
    (event && isRecurrentWorshipEvent(event)) ? event.time : ''
  );
  const [department, setDepartment] = useState(
    (event && isRecurrentWorshipEvent(event)) ? event.department : ''
  );

  const [startDate, setStartDate] = useState<string>(
    (event && isMeetingEvent(event)) ? toCalendarDateString(event.startDate) : ''
  );
  const [endDate, setEndDate] = useState<string>(
    (event && isMeetingEvent(event) && event.endDate) ? toCalendarDateString(event.endDate) : ''
  );
  const [hour, setHour] = useState(
    (event && isMeetingEvent(event)) ? event.hour : ''
  );
  const [meetingLocation, setMeetingLocation] = useState(
    (event && isMeetingEvent(event)) ? event.location : ''
  );
  const [meetingDepartment, setMeetingDepartment] = useState(
    (event && isMeetingEvent(event)) ? event.department : ''
  );

  const departments = [
    { value: 'MIS', label: 'MIS - Missão' },
    { value: 'JOV', label: 'JOV - Jovens' },
    { value: 'SEN', label: 'SEN - Senhoras' },
    { value: 'INF', label: 'INF - Infantil' },
    { value: 'EBD', label: 'EBD - Escola Bíblica Dominical' },
    { value: 'FAM', label: 'FAM - Família' },
    { value: 'ASO', label: 'ASO - Assistência Social' },
    { value: 'VAR', label: 'VAR - Varões' },
    { value: '', label: 'Nenhum' },
  ];

  useEffect(() => {
    if (event) {
      setName(event.name || '');
      if (isRecurrentWorshipEvent(event)) {
        setEventType('recurrent-worship');
        setLocation(event.location || '');
        setRecurrence(event.recurrence);
        setTime(event.time || '');
        setDepartment(event.department || '');
      } else if (isMeetingEvent(event)) {
        setEventType('meeting-event');
        setStartDate(event.startDate ? toCalendarDateString(event.startDate) : '');
        setEndDate(event.endDate ? toCalendarDateString(event.endDate) : '');
        setHour(event.hour || '');
        setMeetingLocation(event.location || '');
        setMeetingDepartment(event.department || '');
      }
      setErrors([]);
    }
  }, [event]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let eventData: Event;

    if (eventType === 'recurrent-worship') {
      if (!recurrence) {
        setErrors(['Recorrência é obrigatória para cultos recorrentes']);
        return;
      }
      eventData = {
        id: event?.id || Date.now().toString(),
        eventType: 'recurrent-worship',
        name,
        location,
        recurrence,
        time: time || undefined,
        department: department || undefined,
        // The form does not edit review questions: keep the ones the event already has.
        ...(event?.questions ? { questions: event.questions } : {}),
      } as RecurrentWorshipEvent;
    } else {
      if (!startDate) {
        setErrors(['Data de início é obrigatória para reuniões/eventos']);
        return;
      }
      const start = parseCalendarDate(startDate);
      const end = endDate ? parseCalendarDate(endDate) : undefined;
      
      if (end && end < start) {
        setErrors(['Data de fim deve ser posterior à data de início']);
        return;
      }
      
      eventData = {
        id: event?.id || Date.now().toString(),
        eventType: 'meeting-event',
        name,
        startDate: start,
        endDate: end,
        hour: hour || undefined,
        location: meetingLocation || undefined,
        department: meetingDepartment || undefined,
        ...(event?.questions ? { questions: event.questions } : {}),
      } as MeetingEvent;
    }

    const validation = validateEvent(eventData);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors([]);
    onSubmit(eventData);
    
    if (!event) {
      setName('');
      setLocation('');
      setStartDate('');
      setEndDate('');
      setTime('');
      setHour('');
      setDepartment('');
      setMeetingLocation('');
      setMeetingDepartment('');
      setRecurrence(undefined);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="event-form">
      <h2 id="event-form-title">{event ? 'Editar Evento' : 'Adicionar Evento'}</h2>

      {errors.length > 0 && (
        <div className="error-messages">
          <strong>Erros de validação:</strong>
          <ul>
            {errors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <fieldset className="type-picker">
        <legend>Escolha um tipo de evento</legend>
        <p className="type-picker-hint">Selecione apenas uma opção. O formulário abaixo vale só para o tipo escolhido.</p>
        <div className="type-picker-options">
          <label className="type-option">
            <input
              type="radio"
              name="eventType"
              value="recurrent-worship"
              checked={eventType === 'recurrent-worship'}
              onChange={() => {
                setEventType('recurrent-worship');
                setErrors([]);
              }}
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
              value="meeting-event"
              checked={eventType === 'meeting-event'}
              onChange={() => {
                setEventType('meeting-event');
                setErrors([]);
              }}
            />
            <span className="type-option-copy">
              <span className="type-option-title">Reunião ou evento</span>
              <span className="type-option-detail">Acontece em uma data marcada.</span>
            </span>
          </label>
        </div>
      </fieldset>

      <div className="form-group">
        <label htmlFor="name">Nome do Evento *</label>
        <input
          id="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
          className="form-control"
        />
      </div>

      {eventType === 'recurrent-worship' ? (
        <>
          <div className="form-group">
            <label htmlFor="location">Localização *</label>
            <input
              id="location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              required
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Recorrência *</label>
            <RecurrenceSelector
              value={recurrence}
              onChange={setRecurrence}
              enabled={true}
              year={year}
            />
          </div>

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
              {departments.map((dept) => (
                <option key={dept.value || 'none'} value={dept.value}>
                  {dept.label}
                </option>
              ))}
            </select>
          </div>
        </>
      ) : (
        <>
          <div className="form-group">
            <label htmlFor="startDate">Data de Início *</label>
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
            <label htmlFor="endDate">Data de Fim (opcional)</label>
            <input
              id="endDate"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              min={startDate || minDate}
              max={maxDate}
              className="form-control"
            />
            <small className="form-text text-muted">
              Deixe em branco para evento de um único dia
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="hour">Horário (opcional)</label>
            <input
              id="hour"
              type="time"
              value={hour}
              onChange={(e) => setHour(e.target.value)}
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label htmlFor="meetingLocation">Localização (opcional)</label>
            <input
              id="meetingLocation"
              type="text"
              value={meetingLocation}
              onChange={(e) => setMeetingLocation(e.target.value)}
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label htmlFor="meetingDepartment">Departamento (opcional)</label>
            <select
              id="meetingDepartment"
              value={meetingDepartment}
              onChange={(e) => setMeetingDepartment(e.target.value)}
              className="form-control"
            >
              {departments.map((dept) => (
                <option key={dept.value || 'none'} value={dept.value}>
                  {dept.label}
                </option>
              ))}
            </select>
          </div>
        </>
      )}

      <div className="form-actions">
        <button type="submit" className="btn btn-primary">
          {event ? 'Salvar Alterações' : 'Adicionar Evento'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-secondary">
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
};

export default EventForm;
