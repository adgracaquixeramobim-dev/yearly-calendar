import React, { useEffect, useMemo, useState } from 'react';
import { RecurrencePattern } from '../../types/event';
import { expandRecurrentEvent, parseCalendarDate, toCalendarDateString } from '../../utils/dateUtils';
import { describeRecurrence } from '../../utils/displayText';

interface RecurrenceSelectorProps {
  value?: RecurrencePattern;
  onChange: (pattern: RecurrencePattern) => void;
  year: number;
}

const DAYS = [
  { short: 'Dom', long: 'Domingo' },
  { short: 'Seg', long: 'Segunda-feira' },
  { short: 'Ter', long: 'Terça-feira' },
  { short: 'Qua', long: 'Quarta-feira' },
  { short: 'Qui', long: 'Quinta-feira' },
  { short: 'Sex', long: 'Sexta-feira' },
  { short: 'Sáb', long: 'Sábado' },
];
const WEEKS = ['1ª', '2ª', '3ª', '4ª', 'Última'];

function toggle(values: number[], value: number): number[] {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value].sort((a, b) => a - b);
}

const RecurrenceSelector: React.FC<RecurrenceSelectorProps> = ({ value, onChange, year }) => {
  const [type, setType] = useState<RecurrencePattern['type']>(value?.type || 'weekly');
  // Kept as text so the field can be emptied while typing.
  const [intervalText, setIntervalText] = useState(String(value?.interval || 1));
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(value?.daysOfWeek || []);
  const [weekOfMonth, setWeekOfMonth] = useState<number[]>(value?.weekOfMonth || []);
  const [endDate, setEndDate] = useState<string>(
    value?.endDate ? toCalendarDateString(value.endDate) : ''
  );
  const interval = Math.max(1, parseInt(intervalText, 10) || 1);

  const pattern = useMemo<RecurrencePattern>(
    () => ({
      type,
      interval: type === 'daily' || type === 'weekly' ? interval : undefined,
      daysOfWeek: type === 'weekly' || type === 'monthly' ? daysOfWeek : undefined,
      weekOfMonth: type === 'monthly' ? weekOfMonth : undefined,
      endDate: endDate ? parseCalendarDate(endDate) : undefined,
    }),
    [type, interval, daysOfWeek, weekOfMonth, endDate]
  );

  useEffect(() => {
    onChange(pattern);
  }, [pattern, onChange]);

  const description = describeRecurrence(pattern);
  const dateCount = useMemo(
    () =>
      expandRecurrentEvent(
        { id: '', eventType: 'recurrent-worship', name: '', location: '', recurrence: pattern },
        year
      ).length,
    [pattern, year]
  );

  return (
    <fieldset className="recurrence-selector">
      <legend>Quando se repete *</legend>

      <div className="form-group">
        <label htmlFor="recurrence-type">Frequência</label>
        <select
          id="recurrence-type"
          value={type}
          onChange={(e) => setType(e.target.value as RecurrencePattern['type'])}
          className="form-control"
        >
          <option value="weekly">Toda semana</option>
          <option value="monthly">Todo mês</option>
          <option value="daily">Todo dia</option>
        </select>
      </div>

      {type === 'monthly' && (
        <div className="form-group" role="group" aria-labelledby="recurrence-weeks">
          <span className="form-label" id="recurrence-weeks">Qual semana do mês</span>
          <div className="week-selector">
            {WEEKS.map((label, index) => (
              <label key={label} className="week-checkbox">
                <input
                  type="checkbox"
                  checked={weekOfMonth.includes(index + 1)}
                  onChange={() => setWeekOfMonth((current) => toggle(current, index + 1))}
                />
                {label}
              </label>
            ))}
          </div>
        </div>
      )}

      {(type === 'weekly' || type === 'monthly') && (
        <div className="form-group" role="group" aria-labelledby="recurrence-days">
          <span className="form-label" id="recurrence-days">Dia da semana</span>
          <div className="day-selector">
            {DAYS.map((day, index) => (
              <label key={day.long} className="day-checkbox">
                <input
                  type="checkbox"
                  aria-label={day.long}
                  checked={daysOfWeek.includes(index)}
                  onChange={() => setDaysOfWeek((current) => toggle(current, index))}
                />
                {day.short}
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="form-row">
        {(type === 'weekly' || type === 'daily') && (
          <div className="form-group">
            <label htmlFor="recurrence-interval">
              {type === 'weekly' ? 'A cada quantas semanas' : 'A cada quantos dias'}
            </label>
            <input
              id="recurrence-interval"
              type="number"
              min="1"
              inputMode="numeric"
              value={intervalText}
              onChange={(e) => setIntervalText(e.target.value)}
              onBlur={() => setIntervalText(String(interval))}
              className="form-control"
            />
          </div>
        )}
        <div className="form-group">
          <label htmlFor="recurrence-end">Até quando (opcional)</label>
          <input
            id="recurrence-end"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            min={`${year}-01-01`}
            max={`${year}-12-31`}
            className="form-control"
          />
        </div>
      </div>

      <p className="recurrence-summary" aria-live="polite">
        {description ? (
          <>
            <strong>{description}</strong> · {dateCount} {dateCount === 1 ? 'data' : 'datas'} em {year}
          </>
        ) : type === 'monthly' ? (
          'Escolha a semana e o dia para ver o resumo.'
        ) : (
          'Escolha pelo menos um dia para ver o resumo.'
        )}
      </p>
    </fieldset>
  );
};

export default RecurrenceSelector;
