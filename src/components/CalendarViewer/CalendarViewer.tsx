import React, { useRef, useState } from 'react';
import { Event } from '../../types/event';
import { importBackup } from '../../utils/backupRestore';
import { downloadCalendarPdf } from '../../utils/downloadPdf';
import { DEFAULT_CALENDAR_YEAR } from '../../config';
import EventList from '../EventList/EventList';
import PDFPreview from '../PDFPreview/PDFPreview';

const DEFAULT_CHURCH_NAME = 'Igreja Evangélica Assembleia de Deus no Brasil';
const DEFAULT_MINISTRY_NAME = 'Ministério da Graça';

interface LoadedCalendar {
  fileName: string;
  events: Event[];
  churchName: string;
  ministryName: string;
}

const CalendarViewer: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [calendar, setCalendar] = useState<LoadedCalendar | null>(null);
  const [year, setYear] = useState(DEFAULT_CALENDAR_YEAR);
  const [loadError, setLoadError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [detectConflicts, setDetectConflicts] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfError, setPdfError] = useState('');

  const loadFile = async (file: File) => {
    setLoadError('');
    setPdfError('');
    const result = await importBackup(file);
    if (result.error) {
      setLoadError(`Não foi possível ler o arquivo: ${result.error}`);
      return;
    }
    if (result.events.length === 0) {
      setLoadError('Nenhum evento encontrado no arquivo.');
      return;
    }
    setCalendar({
      fileName: file.name,
      events: result.events,
      churchName: result.metadata?.churchName || DEFAULT_CHURCH_NAME,
      ministryName: result.metadata?.ministryName || DEFAULT_MINISTRY_NAME,
    });
    setYear(result.metadata?.year ?? DEFAULT_CALENDAR_YEAR);
    setShowPreview(false);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) await loadFile(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) await loadFile(file);
  };

  const handleDownloadPdf = async () => {
    if (!calendar || isGenerating) return;
    setPdfError('');
    setIsGenerating(true);
    try {
      await downloadCalendarPdf({
        events: calendar.events,
        year,
        churchName: calendar.churchName,
        ministryName: calendar.ministryName,
        detectConflicts,
      });
    } catch {
      setPdfError('Não foi possível gerar o PDF. Tente de novo.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="App">
      <header className="app-header">
        <div className="brand">
          <p className="eyebrow">{calendar?.ministryName ?? DEFAULT_MINISTRY_NAME}</p>
          <h1>Visualizar calendário</h1>
          <p className="church-name">{calendar?.churchName ?? DEFAULT_CHURCH_NAME}</p>
        </div>
        <div className="header-actions">
          {calendar && (
            <div className="year-selector">
              <label htmlFor="viewer-year">Ano</label>
              <input
                id="viewer-year"
                type="number"
                value={year}
                onChange={(event) =>
                  setYear(parseInt(event.target.value, 10) || DEFAULT_CALENDAR_YEAR)
                }
                min="2020"
                max="2100"
                inputMode="numeric"
                className="form-control-small"
              />
            </div>
          )}
          <a className="btn btn-secondary" href="#/">
            Voltar ao editor
          </a>
        </div>
      </header>

      <main className="app-main">
        <div className="workspace">
          <div
            className={`viewer-dropzone${isDragging ? ' is-dragging' : ''}`}
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <p>
              {calendar ? (
                <>
                  Arquivo carregado: <strong>{calendar.fileName}</strong> ·{' '}
                  {calendar.events.length}{' '}
                  {calendar.events.length === 1 ? 'evento' : 'eventos'}
                </>
              ) : (
                'Escolha ou arraste aqui um arquivo de calendário (.json).'
              )}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => fileInputRef.current?.click()}
            >
              {calendar ? 'Carregar outro arquivo' : 'Escolher arquivo'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
            {loadError && <p className="export-error">{loadError}</p>}
          </div>

          {calendar && (
            <>
              <section className="viewer-pdf">
                <h2>PDF</h2>
                <label className="conflict-toggle">
                  <input
                    type="checkbox"
                    checked={detectConflicts}
                    onChange={(event) => setDetectConflicts(event.target.checked)}
                  />
                  <span>Marcar conflitos quando houver 2 ou mais eventos no mesmo dia e local</span>
                </label>
                <div className="export-buttons">
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="btn btn-primary"
                    disabled={isGenerating}
                  >
                    {isGenerating ? 'Gerando PDF...' : 'Baixar PDF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPreview((open) => !open)}
                    className="btn btn-secondary"
                  >
                    {showPreview ? 'Ocultar prévia' : 'Pré-visualizar PDF'}
                  </button>
                </div>
                {pdfError && <p className="export-error">{pdfError}</p>}
                {showPreview && (
                  <PDFPreview
                    events={calendar.events}
                    year={year}
                    churchName={calendar.churchName}
                    ministryName={calendar.ministryName}
                    detectConflicts={detectConflicts}
                  />
                )}
              </section>

              <EventList
                key={calendar.fileName + calendar.events.length}
                events={calendar.events}
                year={year}
                title="Calendário"
              />
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default CalendarViewer;
