import { z } from 'zod';
import { Event, isRecurrentWorshipEvent, isMeetingEvent } from '../types/event';

export const recurrencePatternSchema = z.object({
  type: z.enum(['daily', 'weekly', 'monthly', 'custom']),
  interval: z.number().positive().optional(),
  daysOfWeek: z.array(z.number().min(0).max(6)).optional(),
  weekOfMonth: z.array(z.number().min(1).max(5)).optional(),
  endDate: z.date().optional(),
});

export const recurrentWorshipEventSchema = z.object({
  id: z.string(),
  eventType: z.literal('recurrent-worship'),
  name: z.string().min(1, 'Informe o nome do evento.'),
  location: z.string().min(1, 'Informe o local.'),
  recurrence: recurrencePatternSchema,
  time: z.string().optional(),
  department: z.string().optional(),
}).refine(
  (data) => {
    if (data.recurrence.type === 'weekly' || data.recurrence.type === 'monthly') {
      return !!(data.recurrence.daysOfWeek && data.recurrence.daysOfWeek.length > 0);
    }
    return true;
  },
  {
    message: 'Escolha pelo menos um dia da semana.',
    path: ['recurrence'],
  }
).refine(
  (data) => {
    if (data.recurrence.type === 'monthly') {
      return !!(data.recurrence.weekOfMonth && data.recurrence.weekOfMonth.length > 0);
    }
    return true;
  },
  {
    message: 'Escolha em qual semana do mês o culto acontece.',
    path: ['recurrence'],
  }
);

export const meetingEventSchema = z.object({
  id: z.string(),
  eventType: z.literal('meeting-event'),
  name: z.string().min(1, 'Informe o nome do evento.'),
  startDate: z.date({ required_error: 'Informe a data de início.' }),
  endDate: z.date().optional(),
  hour: z.string().optional(),
  location: z.string().optional(),
  department: z.string().optional(),
}).refine(
  (data) => {
    if (data.endDate) {
      return data.endDate >= data.startDate;
    }
    return true;
  },
  {
    message: 'A data de fim não pode ser antes da data de início.',
    path: ['endDate'],
  }
);

export function validateEvent(event: Event): { valid: boolean; errors: string[] } {
  try {
    if (isRecurrentWorshipEvent(event)) {
      recurrentWorshipEventSchema.parse(event);
    } else if (isMeetingEvent(event)) {
      meetingEventSchema.parse(event);
    } else {
      return { valid: false, errors: ['Tipo de evento inválido'] };
    }
    return { valid: true, errors: [] };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        valid: false,
        errors: error.errors.map((e) => e.message),
      };
    }
    return { valid: false, errors: ['Erro de validação desconhecido'] };
  }
}
