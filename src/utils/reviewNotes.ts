import { Event, isMeetingEvent, isRecurrentWorshipEvent } from '../types/event';
import { findDraftConflicts } from './eventOrganizer';
import { formatRecurrencePT } from './dateUtils';

export type PdfVariant = 'review' | 'final';

export interface PendingQuestion {
  /** Label printed on the PDF next to the events, e.g. "P3". */
  label: string;
  text: string;
  /** The events that carry this question in the JSON. Empty for a calendar-wide question. */
  eventIds: string[];
}

export interface ReviewConflict {
  label: string;
  summary: string;
  eventIds: string[];
  eventNames: string[];
  /** Set for cultos: the location and recurrence text of the conflicting cell. */
  worshipCell?: string;
}

export interface ReviewData {
  conflicts: ReviewConflict[];
  questions: PendingQuestion[];
  /** Event id -> labels (C1, P2...) to print next to the event. */
  labelsByEvent: Map<string, string[]>;
  /** worshipCellKey(location, pattern) -> labels (C1, P2...). */
  labelsByWorshipCell: Map<string, string[]>;
  questionEventIds: Set<string>;
  questionWorshipCells: Set<string>;
  conflictEventIds: Set<string>;
}

export function worshipCellKey(location: string, pattern: string): string {
  return `${location}\0${pattern}`;
}

function normalize(text: string): string {
  return text.normalize('NFC').replace(/\s+/g, ' ').trim();
}

function cleanQuestions(questions: unknown): string[] {
  if (!Array.isArray(questions)) return [];
  return questions
    .filter((question): question is string => typeof question === 'string')
    .map(normalize)
    .filter(Boolean);
}

function addLabel(map: Map<string, string[]>, key: string, label: string) {
  const labels = map.get(key) ?? [];
  if (!labels.includes(label)) labels.push(label);
  map.set(key, labels);
}

/**
 * Order in which events appear in the PDF: one-off events by date, then fixed services.
 * Questions are numbered in this order so P1, P2... follow the pages.
 */
function pdfOrder(events: Event[]): Event[] {
  const meetings = events
    .filter(isMeetingEvent)
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  const worship = events.filter(isRecurrentWorshipEvent);
  return [...meetings, ...worship];
}

/**
 * Builds the review marks from the calendar JSON alone:
 * - conflicts are detected from the events;
 * - questions are the `questions` written on each event, plus the calendar-wide
 *   `questions` (about something that has no event yet).
 * The same question text on several events gets one label, shown on all of them.
 */
export function buildReviewData(
  events: Event[],
  year: number,
  generalQuestions: string[] = []
): ReviewData {
  const meetingIds = new Set(
    events
      .filter(isMeetingEvent)
      .filter((event) => event.startDate.getFullYear() === year)
      .map((event) => event.id)
  );
  const startById = new Map(
    events.filter(isMeetingEvent).map((event) => [event.id, event.startDate.getTime()])
  );

  const rawConflicts = findDraftConflicts(events, year).filter(
    (conflict) => conflict.id.startsWith('worship:') || conflict.eventIds.some((id) => meetingIds.has(id))
  );
  const worship = rawConflicts.filter((conflict) => conflict.id.startsWith('worship:'));
  const meetingConflicts = rawConflicts
    .filter((conflict) => conflict.id.startsWith('meeting:'))
    .sort((a, b) => (startById.get(a.eventIds[0]) ?? 0) - (startById.get(b.eventIds[0]) ?? 0));

  const labelsByEvent = new Map<string, string[]>();
  const labelsByWorshipCell = new Map<string, string[]>();
  const conflictEventIds = new Set<string>();

  const conflicts: ReviewConflict[] = [...worship, ...meetingConflicts].map((conflict, index) => {
    const label = `C${index + 1}`;
    let worshipCell: string | undefined;
    if (conflict.id.startsWith('worship:')) {
      const [location, pattern] = conflict.id.slice('worship:'.length).split('\0');
      worshipCell = worshipCellKey(location, pattern);
      addLabel(labelsByWorshipCell, worshipCell, label);
    } else {
      conflict.eventIds.forEach((id) => {
        addLabel(labelsByEvent, id, label);
        conflictEventIds.add(id);
      });
    }
    return {
      label,
      summary: conflict.summary,
      eventIds: conflict.eventIds,
      eventNames: conflict.eventNames,
      worshipCell,
    };
  });

  const questions: PendingQuestion[] = [];
  const byText = new Map<string, PendingQuestion>();
  const questionEventIds = new Set<string>();
  const questionWorshipCells = new Set<string>();

  const questionFor = (text: string): PendingQuestion => {
    const existing = byText.get(text);
    if (existing) return existing;
    const question: PendingQuestion = { label: `P${questions.length + 1}`, text, eventIds: [] };
    questions.push(question);
    byText.set(text, question);
    return question;
  };

  pdfOrder(events).forEach((event) => {
    cleanQuestions(event.questions).forEach((text) => {
      const question = questionFor(text);
      if (!question.eventIds.includes(event.id)) question.eventIds.push(event.id);
      addLabel(labelsByEvent, event.id, question.label);
      questionEventIds.add(event.id);
      if (isRecurrentWorshipEvent(event)) {
        const cell = worshipCellKey(event.location, formatRecurrencePT(event));
        addLabel(labelsByWorshipCell, cell, question.label);
        questionWorshipCells.add(cell);
      }
    });
  });

  cleanQuestions(generalQuestions).forEach((text) => questionFor(text));

  return {
    conflicts,
    questions,
    labelsByEvent,
    labelsByWorshipCell,
    questionEventIds,
    questionWorshipCells,
    conflictEventIds,
  };
}
