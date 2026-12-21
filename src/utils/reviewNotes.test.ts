import { describe, expect, it } from '@jest/globals';
import { MeetingEvent } from '../types/event';
import { buildReviewData, parsePendingQuestions } from './reviewNotes';

function meeting(
  id: string,
  name: string,
  start: [number, number],
  extra: Partial<MeetingEvent> = {},
  end?: [number, number]
): MeetingEvent {
  return {
    id,
    eventType: 'meeting-event',
    name,
    startDate: new Date(2027, start[0] - 1, start[1]),
    endDate: end ? new Date(2027, end[0] - 1, end[1]) : undefined,
    ...extra,
  };
}

const QUESTIONS = `Congregação Monteiro de Morais

1. Culto da Família: coloquei 04/07 (domingo). Confirma?
2. Encontro unificado: pela ordem da lista (entre 05/09 e 12/10), coloquei de 23 a 25/09. Confirma?

Departamento de Missão

1. Abril: o rascunho diz "2º sábado de abril dia 17". Coloquei 17/04. Confirma?
2. 13/03 (sábado), Campanha Mensagem da Cruz na Pompéia às 19h: no mesmo dia a Pompéia tem o
Aniversário do círculo de oração. Qual dos dois fica?

Departamento de Varões

1. Grande Vigília de agosto: coloquei 28/08. Qual é o dia certo?

Congregação Pontal Alegre

1. Semana da mulher (março): quais são as datas?
`;

const EVENTS: MeetingEvent[] = [
  meeting('familia', 'Culto da família', [7, 4], { location: 'Monteiro de Morais' }),
  meeting('setembro', 'Culto de oração', [9, 5], { location: 'Monteiro de Morais' }),
  meeting('outubro', 'Culto de jovens', [10, 12], { location: 'Monteiro de Morais' }),
  meeting('unificado', 'Encontro unificado', [9, 23], { location: 'Monteiro de Morais' }, [9, 25]),
  meeting('campanha-abril', 'Campanha Mensagem da Cruz', [4, 17], { location: 'Sabonete', department: 'MIS' }),
  meeting('outro-abril', 'Aniversário', [4, 17], { location: 'Sede' }),
  meeting('campanha', 'Campanha Mensagem da Cruz', [3, 13], { location: 'Pompéia', department: 'MIS', hour: '19:00' }),
  meeting('aniversario', 'Aniversário do círculo de oração', [3, 13], { location: 'Pompéia', hour: '19:00' }),
  meeting('casais', 'Encontro de Casais', [8, 28], { location: 'Fogareiro', department: 'FAM' }),
  meeting('vigilia', 'Grande Vigília', [8, 28], { location: 'Sede', hour: '22:30' }),
];

describe('parsePendingQuestions', () => {
  it('reads sections, numbers and continued lines', () => {
    const questions = parsePendingQuestions(QUESTIONS);
    expect(questions).toHaveLength(6);
    expect(questions[0]).toEqual({
      section: 'Congregação Monteiro de Morais',
      number: 1,
      text: 'Culto da Família: coloquei 04/07 (domingo). Confirma?',
    });
    expect(questions[3].section).toBe('Departamento de Missão');
    expect(questions[3].text).toContain('Aniversário do círculo de oração. Qual dos dois fica?');
  });
});

describe('buildReviewData', () => {
  const review = buildReviewData(EVENTS, 2027, parsePendingQuestions(QUESTIONS));
  const linked = (label: string) => review.questions.find((q) => q.label === label)?.eventIds;

  it('links questions to the events they are about', () => {
    expect(linked('P1')).toEqual(['familia']);
    // Dates that only explain the order of the list are ignored when the event is named.
    expect(linked('P2')).toEqual(['unificado']);
    // Same date, other events: the department code decides.
    expect(linked('P3')).toEqual(['campanha-abril']);
    expect(linked('P4')).toEqual(['campanha', 'aniversario']);
    // No department code: the event name decides.
    expect(linked('P5')).toEqual(['vigilia']);
    // Nothing in the calendar for it: listed only.
    expect(linked('P6')).toEqual([]);
  });

  it('numbers conflicts and labels their events', () => {
    expect(review.conflicts).toHaveLength(1);
    expect(review.conflicts[0].label).toBe('C1');
    expect(review.labelsByEvent.get('campanha')).toEqual(['C1', 'P4']);
    expect(review.conflictEventIds.has('aniversario')).toBe(true);
  });
});
