import { describe, expect, it } from '@jest/globals';
import { MeetingEvent, RecurrentWorshipEvent } from '../types/event';
import { formatRecurrencePT } from './dateUtils';
import { buildReviewData, worshipCellKey } from './reviewNotes';
import { deserializeEvent, serializeEvent } from './backupRestore';

function meeting(
  id: string,
  name: string,
  start: [number, number],
  extra: Partial<MeetingEvent> = {}
): MeetingEvent {
  return {
    id,
    eventType: 'meeting-event',
    name,
    startDate: new Date(2027, start[0] - 1, start[1]),
    ...extra,
  };
}

const CONFLICT_QUESTION = 'Qual dos dois fica no dia 13/03?';

const doctrine: RecurrentWorshipEvent = {
  id: 'doutrina',
  eventType: 'recurrent-worship',
  name: 'Culto de doutrina',
  location: 'Jupira',
  recurrence: { type: 'monthly', daysOfWeek: [2], weekOfMonth: [2, 4] },
  time: '19:00',
  questions: ['É toda terça ou só na 2ª e 4ª?'],
};

const EVENTS = [
  doctrine,
  meeting('vigilia', 'Grande Vigília', [8, 28], {
    location: 'Sede',
    questions: ['  Qual é o dia certo?  '],
  }),
  meeting('campanha', 'Campanha Mensagem da Cruz', [3, 13], {
    location: 'Pompéia',
    hour: '19:00',
    questions: [CONFLICT_QUESTION],
  }),
  meeting('aniversario', 'Aniversário do círculo de oração', [3, 13], {
    location: 'Pompéia',
    hour: '19:00',
    questions: [CONFLICT_QUESTION],
  }),
  meeting('sem-pergunta', 'Dia das mães', [5, 9], { location: 'Sede' }),
];

describe('buildReviewData', () => {
  const review = buildReviewData(EVENTS, 2027, ['Semana da mulher (março): quais são as datas?']);
  const byLabel = (label: string) => review.questions.find((q) => q.label === label);

  it('numbers questions in PDF order: events by date, fixed services, then general ones', () => {
    expect(review.questions.map((q) => [q.label, q.eventIds])).toEqual([
      ['P1', ['campanha', 'aniversario']],
      ['P2', ['vigilia']],
      ['P3', ['doutrina']],
      ['P4', []],
    ]);
    expect(byLabel('P2')?.text).toBe('Qual é o dia certo?');
  });

  it('gives one label to the same question written on several events', () => {
    expect(review.labelsByEvent.get('campanha')).toEqual(['C1', 'P1']);
    expect(review.labelsByEvent.get('aniversario')).toEqual(['C1', 'P1']);
    expect(review.labelsByEvent.has('sem-pergunta')).toBe(false);
  });

  it('marks the fixed-service cell of a question', () => {
    const cell = worshipCellKey('Jupira', formatRecurrencePT(doctrine));
    expect(review.labelsByWorshipCell.get(cell)).toEqual(['P3']);
    expect(review.questionWorshipCells.has(cell)).toBe(true);
  });

  it('still finds conflicts on its own', () => {
    expect(review.conflicts).toHaveLength(1);
    expect(review.conflictEventIds.has('aniversario')).toBe(true);
  });

  it('finds a conflict on any day of an event of several days', () => {
    const at = { location: 'Sede', hour: '19:00' };
    const { conflicts } = buildReviewData(
      [
        meeting('cadud', 'CADUD', [3, 25], { ...at, endDate: new Date(2027, 2, 28) }),
        meeting('familia', 'Culto da Família', [3, 28], at),
        meeting('ebd', 'Encerramento da EBD', [3, 28], { ...at, hour: '09:00' }),
        meeting('semana', 'Semana da Mulher', [5, 10], { ...at, endDate: new Date(2027, 4, 15) }),
        meeting('encontro', 'Encontro', [5, 14], { ...at, endDate: new Date(2027, 4, 16) }),
      ],
      2027
    );
    expect(conflicts.map((c) => [c.label, c.summary, c.eventIds])).toEqual([
      ['C1', '28/03/2027 · Sede · 19:00', ['cadud', 'familia']],
      ['C2', '14/05/2027 a 15/05/2027 · Sede · 19:00', ['semana', 'encontro']],
    ]);
  });

  it('has no questions when the JSON has none', () => {
    expect(buildReviewData([meeting('x', 'Culto', [1, 3])], 2027).questions).toEqual([]);
  });
});

describe('questions in the JSON', () => {
  it('survive a save and load', () => {
    const event = EVENTS[1];
    expect(deserializeEvent(JSON.parse(JSON.stringify(serializeEvent(event))))).toEqual(event);
  });
});
