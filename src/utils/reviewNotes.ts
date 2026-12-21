import { Event, MeetingEvent, isMeetingEvent } from '../types/event';
import { findDraftConflicts } from './eventOrganizer';

export type PdfVariant = 'review' | 'final';

export interface ParsedQuestion {
  section: string;
  number: number;
  text: string;
}

export interface PendingQuestion extends ParsedQuestion {
  /** Label printed on the PDF, e.g. "P3". */
  label: string;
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
  /** worshipCellKey(location, pattern) -> conflict labels. */
  labelsByWorshipCell: Map<string, string[]>;
  questionEventIds: Set<string>;
  conflictEventIds: Set<string>;
}

export function worshipCellKey(location: string, pattern: string): string {
  return `${location}\0${pattern}`;
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Reads perguntas-pendentes.txt: a section title on its own line
 * ("Congregação X", "Departamento de X"), then numbered questions ("1. ...").
 * A line right after a question, with no blank line between, continues it.
 */
export function parsePendingQuestions(text: string): ParsedQuestion[] {
  const questions: ParsedQuestion[] = [];
  let section = '';
  let current: ParsedQuestion | null = null;

  text.split(/\r?\n/).forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) {
      current = null;
      return;
    }
    const numbered = line.match(/^(\d+)[.)]\s+(.*)$/);
    if (numbered) {
      current = { section, number: Number(numbered[1]), text: numbered[2] };
      questions.push(current);
      return;
    }
    if (current) {
      current.text = `${current.text} ${line}`;
      return;
    }
    section = line;
  });

  return questions;
}

const DEPARTMENT_CODES: Array<[string, string]> = [
  ['missao', 'MIS'],
  ['familia', 'FAM'],
  ['senhoras', 'SEN'],
  ['mulheres', 'SEN'],
  ['infantil', 'INF'],
  ['criancas', 'INF'],
  ['jovens', 'JOV'],
  ['mocidade', 'JOV'],
  ['ebd', 'EBD'],
  ['escola biblica', 'EBD'],
  ['assistencia social', 'ASO'],
];

type SectionScope = { location?: string; department?: string };

function sectionScope(section: string): SectionScope {
  const normalized = normalize(section);
  const congregation = normalized.match(/^congregacao\s+(?:d[aeo]s?\s+)?(.+)$/);
  if (congregation) return { location: congregation[1] };
  const department = normalized.match(/^departamento\s+(?:d[aeo]s?\s+)?(.+)$/);
  if (department) {
    const code = DEPARTMENT_CODES.find(([name]) => department[1].includes(name))?.[1];
    return code ? { department: code } : {};
  }
  return normalized ? { location: normalized } : {};
}

function inScope(event: MeetingEvent, scope: SectionScope): boolean {
  if (scope.location) return normalize(event.location ?? '') === scope.location;
  if (scope.department) return event.department === scope.department;
  return false;
}

function mentionedDates(text: string, year: number): Date[] {
  const dates: Date[] = [];
  const pattern = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const day = Number(match[1]);
    const month = Number(match[2]);
    const dateYear = match[3] ? Number(match[3]) : year;
    if (dateYear !== year || month < 1 || month > 12 || day < 1 || day > 31) continue;
    dates.push(new Date(year, month - 1, day));
  }
  return dates;
}

function covers(event: MeetingEvent, date: Date): boolean {
  const start = new Date(event.startDate.getFullYear(), event.startDate.getMonth(), event.startDate.getDate());
  const endSource = event.endDate ?? event.startDate;
  const end = new Date(endSource.getFullYear(), endSource.getMonth(), endSource.getDate());
  return date >= start && date <= end;
}

/**
 * Finds the events a question is about. Only links when the match is clear:
 * 1. events on a date the question mentions (dd/mm) whose name the question also mentions;
 * 2. otherwise, events on those dates that belong to the question's section
 *    (same congregation, or same department code);
 * 3. with no dates, events of the section whose name the question mentions.
 * Anything else stays unlinked and is only listed on the review page.
 */
function linkQuestion(question: ParsedQuestion, meetings: MeetingEvent[], year: number): string[] {
  const text = normalize(question.text);
  const scope = sectionScope(question.section);
  const namedInText = (event: MeetingEvent) => {
    const name = normalize(event.name);
    return name.length >= 4 && text.includes(name);
  };

  const dates = mentionedDates(question.text, year);
  if (dates.length > 0) {
    const onDates = meetings.filter((event) => dates.some((date) => covers(event, date)));
    const named = onDates.filter(namedInText);
    if (named.length > 0) return named.map((event) => event.id);
    return onDates.filter((event) => inScope(event, scope)).map((event) => event.id);
  }

  return meetings
    .filter((event) => inScope(event, scope) && namedInText(event))
    .map((event) => event.id);
}

function addLabel(map: Map<string, string[]>, key: string, label: string) {
  const labels = map.get(key) ?? [];
  if (!labels.includes(label)) labels.push(label);
  map.set(key, labels);
}

export function buildReviewData(
  events: Event[],
  year: number,
  parsedQuestions: ParsedQuestion[] = []
): ReviewData {
  const meetings = events
    .filter(isMeetingEvent)
    .filter((event) => event.startDate.getFullYear() === year);
  const meetingIds = new Set(meetings.map((event) => event.id));
  const startById = new Map(meetings.map((event) => [event.id, event.startDate.getTime()]));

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

  const questionEventIds = new Set<string>();
  const questions: PendingQuestion[] = parsedQuestions.map((question, index) => {
    const label = `P${index + 1}`;
    const eventIds = linkQuestion(question, meetings, year);
    eventIds.forEach((id) => {
      addLabel(labelsByEvent, id, label);
      questionEventIds.add(id);
    });
    return { ...question, label, eventIds };
  });

  return {
    conflicts,
    questions,
    labelsByEvent,
    labelsByWorshipCell,
    questionEventIds,
    conflictEventIds,
  };
}
