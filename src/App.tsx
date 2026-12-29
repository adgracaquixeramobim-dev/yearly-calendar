import React, { useCallback, useEffect, useState } from 'react';
import { Event } from './types/event';
import EventForm from './components/EventForm/EventForm';
import EventList from './components/EventList/EventList';
import PDFPreview from './components/PDFPreview/PDFPreview';
import BackupRestore from './components/BackupRestore/BackupRestore';
import ConfirmClear from './components/ConfirmClear/ConfirmClear';
import { exportBackup, shareBackup } from './utils/backupRestore';
import { downloadCalendarPdf } from './utils/downloadPdf';
import { draftSignature, loadDraft, saveDraft } from './utils/storage';
import { SHOW_INTERNAL_TOOLS, DEFAULT_CALENDAR_YEAR } from './config';
import './App.css';

function App() {
  const [initialDraft] = useState(() => loadDraft());
  const [events, setEvents] = useState<Event[]>(initialDraft?.events ?? []);
  const [editingEvent, setEditingEvent] = useState<Event | undefined>();
  const [showPDFPreview, setShowPDFPreview] = useState(false);
  const [year, setYear] = useState(initialDraft?.year ?? DEFAULT_CALENDAR_YEAR);
  const [jsonSignature, setJsonSignature] = useState<string | null>(
    initialDraft?.jsonSignature ?? null
  );
  const [persisted, setPersisted] = useState(Boolean(initialDraft));
  const [storageWarning, setStorageWarning] = useState(false);
  const [detectConflicts, setDetectConflicts] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [shareHint, setShareHint] = useState('');
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [churchName] = useState('Igreja Evangélica Assembleia de Deus no Brasil');
  const [ministryName] = useState('Ministério da Graça');

  const currentSignature = draftSignature(events, year);
  const isJsonExported = jsonSignature !== null && jsonSignature === currentSignature;

  useEffect(() => {
    const saved = saveDraft({ events, year, jsonSignature });
    setPersisted(saved);
    setStorageWarning(!saved);
  }, [events, year, jsonSignature]);

  useEffect(() => {
    if (events.length === 0) setShowPDFPreview(false);
  }, [events.length]);

  const handleCloseForm = useCallback(() => {
    setFormOpen(false);
    setEditingEvent(undefined);
  }, []);

  const handleOpenCreate = () => {
    setEditingEvent(undefined);
    setFormOpen(true);
  };

  const handleAddEvent = (event: Event) => {
    if (editingEvent) {
      setEvents(events.map((item) => (item.id === event.id ? event : item)));
    } else {
      setEvents([...events, event]);
    }
    setEditingEvent(undefined);
    setFormOpen(false);
  };

  const handleEditEvent = (event: Event) => {
    setEditingEvent(event);
    setFormOpen(true);
  };

  const handleDeleteEvent = (eventId: string) => {
    if (window.confirm('Tem certeza que deseja excluir este evento?')) {
      setEvents(events.filter((event) => event.id !== eventId));
      if (editingEvent?.id === eventId) setEditingEvent(undefined);
    }
  };

  const handleRestore = (
    restoredEvents: Event[],
    metadata?: { churchName?: string; ministryName?: string; year?: number }
  ) => {
    setEvents(restoredEvents);
    setJsonSignature(null);
    setEditingEvent(undefined);
    if (metadata?.year) setYear(metadata.year);
  };

  const handleClear = () => {
    setEvents([]);
    setJsonSignature(null);
    setEditingEvent(undefined);
    setPdfError('');
    setShowClearConfirm(false);
  };

  const handleCloseClear = useCallback(() => {
    setShowClearConfirm(false);
  }, []);

  useEffect(() => {
    if (!formOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handleCloseForm();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [formOpen, handleCloseForm]);

  const handleExportJson = () => {
    if (events.length === 0) return;
    const signatureAtExport = draftSignature(events, year);
    exportBackup(events, { churchName, ministryName, year });
    setJsonSignature(signatureAtExport);
  };

  const handleShareWhatsApp = async () => {
    if (events.length === 0) return;
    const signatureAtExport = draftSignature(events, year);
    setShareHint('');
    const result = await shareBackup(events, { churchName, ministryName, year });
    if (result === 'cancelled') return;
    setJsonSignature(signatureAtExport);
    if (result === 'downloaded') {
      setShareHint(
        SHOW_INTERNAL_TOOLS
          ? 'O calendário foi baixado e o WhatsApp foi aberto. Anexe esse arquivo na conversa. Não envie o PDF.'
          : 'O calendário foi baixado e o WhatsApp foi aberto. Anexe esse arquivo na conversa.'
      );
    }
  };

  const handleDownloadPdf = async () => {
    if (events.length === 0 || isGenerating) return;

    setPdfError('');
    setIsGenerating(true);
    try {
      await downloadCalendarPdf({
        events,
        year,
        churchName,
        ministryName,
        detectConflicts,
      });
    } catch {
      setPdfError('Não foi possível gerar o PDF. Tente de novo.');
    } finally {
      setIsGenerating(false);
    }
  };

  const exportLabel = isJsonExported ? 'Calendário enviado' : 'Ainda não enviado';

  return (
    <div className={`App${events.length > 0 ? ' has-export-bar' : ''}`}>
      <header className="app-header">
        <div className="brand">
          <p className="eyebrow">{ministryName}</p>
          <h1>Calendário anual</h1>
          <p className="church-name">{churchName}</p>
        </div>
        <div className="header-actions">
          <div className="year-selector">
            <label htmlFor="calendar-year">Ano</label>
            <input
              id="calendar-year"
              type="number"
              value={year}
              onChange={(event) => setYear(parseInt(event.target.value, 10) || DEFAULT_CALENDAR_YEAR)}
              min="2020"
              max="2100"
              inputMode="numeric"
              className="form-control-small"
            />
          </div>
          <a className="btn btn-secondary" href="#/visualizar">
            Revisar calendário
          </a>
        </div>
      </header>

      <div className="status-strip" role="status">
        <ul className="status-facts">
          <li>
            <strong>{events.length}</strong> {events.length === 1 ? 'evento' : 'eventos'}
          </li>
          <li>Ano {year}</li>
          <li className={`export-badge${isJsonExported ? ' is-exported' : ' is-pending'}`}>
            {events.length === 0 ? 'Rascunho vazio' : exportLabel}
          </li>
        </ul>
        <p className="status-message">
          {SHOW_INTERNAL_TOOLS
            ? 'Envie o calendário pelo WhatsApp. Não envie o PDF.'
            : 'Envie o calendário pelo WhatsApp.'}
        </p>
        {persisted && <p className="save-note">Salvo neste dispositivo</p>}
        {storageWarning && (
          <p className="save-note is-warning">
            Não foi possível salvar neste dispositivo. Baixe o calendário para não perdê-lo.
          </p>
        )}
      </div>

      <main className="app-main">
        <div className="workspace">
          <div className="action-bar">
            <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
              Adicionar evento
            </button>
            <div className="action-bar-send">
              <button
                type="button"
                className="btn btn-whatsapp"
                onClick={handleShareWhatsApp}
                disabled={events.length === 0}
              >
                <WhatsAppIcon />
                Enviar pelo WhatsApp
              </button>
              <BackupRestore
                events={events}
                onRestore={handleRestore}
                onExport={handleExportJson}
                exportDisabled={events.length === 0}
                exportClassName="btn btn-secondary"
                exportLabel="Baixar calendário"
                showRestore={SHOW_INTERNAL_TOOLS}
                metadata={{ churchName, ministryName, year }}
              />
            </div>
          </div>
          {shareHint && <p className="share-hint">{shareHint}</p>}
          {events.length === 0 && (
            <p className="export-waiting">
              Adicione pelo menos um evento para enviar o calendário.
            </p>
          )}

          <EventList
            events={events}
            year={year}
            onAdd={handleOpenCreate}
            onEdit={handleEditEvent}
            onDelete={handleDeleteEvent}
          />

          <section className="draft-actions">
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => setShowClearConfirm(true)}
              disabled={events.length === 0}
            >
              Limpar calendário
            </button>
            <p className="draft-note">
              Limpar apaga os eventos salvos neste dispositivo. Baixe o calendário antes, se ainda
              for enviá-lo.
            </p>
          </section>

          {SHOW_INTERNAL_TOOLS && (
          <details className="pdf-tools">
            <summary>PDF para impressão (opcional)</summary>
            <div className="pdf-tools-body">
              <p>
                Não envie o PDF no lugar do calendário. Ele serve apenas para conferir ou imprimir
                o calendário.
              </p>
              {events.length > 0 ? (
                <>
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
                      className="btn btn-secondary"
                      disabled={isGenerating}
                    >
                      {isGenerating ? 'Gerando PDF...' : 'Baixar PDF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPDFPreview((open) => !open)}
                      className="btn btn-secondary"
                    >
                      {showPDFPreview ? 'Ocultar prévia' : 'Pré-visualizar'}
                    </button>
                  </div>
                  {pdfError && <p className="export-error">{pdfError}</p>}
                  {showPDFPreview && (
                    <PDFPreview
                      events={events}
                      year={year}
                      churchName={churchName}
                      ministryName={ministryName}
                      detectConflicts={detectConflicts}
                    />
                  )}
                </>
              ) : (
                <p className="export-waiting">O PDF fica disponível depois que houver eventos.</p>
              )}
            </div>
          </details>
          )}
        </div>
      </main>

      {events.length > 0 && (
        <div className="export-sticky">
          <div className="export-sticky-copy">
            <strong>{exportLabel}</strong>
          </div>
          <button type="button" className="btn btn-whatsapp" onClick={handleShareWhatsApp}>
            <WhatsAppIcon />
            Enviar pelo WhatsApp
          </button>
        </div>
      )}

      {formOpen && (
        <div className="modal-backdrop" onClick={handleCloseForm}>
          <div
            className="modal modal-form"
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-form-title"
            onClick={(event) => event.stopPropagation()}
          >
            <EventForm
              key={editingEvent?.id ?? 'new'}
              event={editingEvent}
              year={year}
              onSubmit={handleAddEvent}
              onCancel={handleCloseForm}
            />
          </div>
        </div>
      )}

      <ConfirmClear
        open={showClearConfirm}
        eventCount={events.length}
        onCancel={handleCloseClear}
        onConfirm={handleClear}
      />
    </div>
  );
}

function WhatsAppIcon() {
  // Official WhatsApp glyph (Simple Icons).
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"
      />
    </svg>
  );
}

export default App;
