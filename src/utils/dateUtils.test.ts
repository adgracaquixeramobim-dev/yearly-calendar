import { expect, it } from '@jest/globals';
import { RecurrentWorshipEvent } from '../types/event';
import {
  expandRecurrentEvent,
  formatRecurrencePT,
  toCalendarDateString,
  unusualTimeSuffix,
} from './dateUtils';

const monthly = (daysOfWeek: number[], weekOfMonth: number[]): RecurrentWorshipEvent => ({
  id: '1',
  eventType: 'recurrent-worship',
  name: 'Santa ceia',
  location: 'Senador Pompeu',
  recurrence: { type: 'monthly', daysOfWeek, weekOfMonth },
});

const dates = (event: RecurrentWorshipEvent) =>
  expandRecurrentEvent(event, 2027).map((item) => toCalendarDateString(item.date));

it('week 5 is the last weekday of every month, in months with four or five', () => {
  expect(dates(monthly([3], [5]))).toEqual([
    '2027-01-27', '2027-02-24', '2027-03-31', '2027-04-28', '2027-05-26', '2027-06-30',
    '2027-07-28', '2027-08-25', '2027-09-29', '2027-10-27', '2027-11-24', '2027-12-29',
  ]);
});

it('the last week is written as a word', () => {
  expect(formatRecurrencePT(monthly([3], [5]))).toBe('ÚLTIMA QUA');
  expect(formatRecurrencePT(monthly([0], [5]))).toBe('ÚLTIMO DOM');
});

it('2nd to 5th Sunday leaves out only the first one', () => {
  const event = monthly([0], [2, 3, 4, 5]);
  expect(dates(event)).toHaveLength(52 - 12);
  expect(formatRecurrencePT(event)).toBe('2º, 3º, 4º, 5º DOM');
});

it('every two weeks skips a week, all year long', () => {
  const event: RecurrentWorshipEvent = {
    ...monthly([], []),
    recurrence: { type: 'weekly', interval: 2, daysOfWeek: [5] },
  };
  expect(dates(event)).toHaveLength(27);
  expect(dates(event).slice(0, 4)).toEqual([
    '2027-01-01', '2027-01-15', '2027-01-29', '2027-02-12',
  ]);
});

it('every week has all the dates of each chosen day', () => {
  const event: RecurrentWorshipEvent = {
    ...monthly([], []),
    recurrence: { type: 'weekly', daysOfWeek: [0, 5] },
  };
  expect(dates(event)).toHaveLength(52 + 53);
});

it('the time is written only when it is not the usual 19:00', () => {
  expect(unusualTimeSuffix('16:00')).toBe(' (16h)');
  expect(unusualTimeSuffix('08:30')).toBe(' (8h30)');
  expect(unusualTimeSuffix('19:00')).toBe('');
  expect(unusualTimeSuffix(undefined)).toBe('');
});
