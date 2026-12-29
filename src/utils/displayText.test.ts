import { expect, it } from '@jest/globals';
import { MeetingEvent } from '../types/event';
import { describeDates, describeRecurrence, knownLocations, matchesSearch } from './displayText';

const event: MeetingEvent = {
  id: '1',
  eventType: 'meeting-event',
  name: 'Culto de missão',
  startDate: new Date(2027, 0, 9),
  location: 'Pompéia',
  department: 'FAM',
};

it('describes recurrences in plain words', () => {
  expect(describeRecurrence({ type: 'weekly', daysOfWeek: [5] })).toBe('Toda sexta-feira');
  expect(describeRecurrence({ type: 'weekly', daysOfWeek: [0] })).toBe('Todo domingo');
  expect(describeRecurrence({ type: 'weekly', interval: 2, daysOfWeek: [3, 1] })).toBe(
    'A cada 2 semanas: segunda-feira e quarta-feira'
  );
  expect(describeRecurrence({ type: 'monthly', daysOfWeek: [3], weekOfMonth: [5, 1] })).toBe(
    '1ª e última quarta-feira do mês'
  );
  expect(
    describeRecurrence({ type: 'daily', endDate: new Date(2027, 5, 30) })
  ).toBe('Todos os dias, até 30 de junho');
  expect(describeRecurrence({ type: 'weekly', daysOfWeek: [] })).toBe('');
});

it('describes dates, with the year only when it is another one', () => {
  expect(describeDates(new Date(2027, 0, 9), undefined, 2027)).toBe('Sáb, 9 de janeiro');
  expect(describeDates(new Date(2027, 0, 1), new Date(2027, 0, 21), 2027)).toBe('1 a 21 de janeiro');
  expect(describeDates(new Date(2027, 0, 30), new Date(2027, 1, 2), 2027)).toBe(
    '30 de janeiro a 2 de fevereiro'
  );
  expect(describeDates(new Date(2026, 0, 9), undefined, 2027)).toBe('Sex, 9 de janeiro de 2026');
});

it('search ignores accents and case and looks at name, place and department', () => {
  expect(matchesSearch(event, 'MISSAO pompeia')).toBe(true);
  expect(matchesSearch(event, 'família')).toBe(true);
  expect(matchesSearch(event, 'missão belém')).toBe(false);
});

it('lists each known place once', () => {
  const other = { ...event, id: '2', location: ' Belém ' };
  expect(knownLocations([event, other, { ...event, id: '3' }])).toEqual(['Belém', 'Pompéia']);
});
