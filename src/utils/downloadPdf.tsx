import { pdf } from '@react-pdf/renderer';
import { Event } from '../types/event';
import { CalendarPDFDocument } from './pdfGenerator';
import { PdfVariant } from './reviewNotes';

interface DownloadCalendarPdfOptions {
  events: Event[];
  year: number;
  churchName?: string;
  ministryName?: string;
  detectConflicts: boolean;
  variant?: PdfVariant;
  /** Calendar-wide questions from the JSON (top-level "questions"). */
  generalQuestions?: string[];
}

export async function downloadCalendarPdf({
  events,
  year,
  churchName,
  ministryName,
  detectConflicts,
  variant = 'final',
  generalQuestions,
}: DownloadCalendarPdfOptions): Promise<void> {
  const blob = await pdf(
    <CalendarPDFDocument
      events={events}
      year={year}
      churchName={churchName}
      ministryName={ministryName}
      detectConflicts={detectConflicts}
      variant={variant}
      generalQuestions={generalQuestions}
    />
  ).toBlob();

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = variant === 'review' ? `calendario-${year}-revisao.pdf` : `calendario-${year}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
