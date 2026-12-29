import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Event } from './types/event';
import EventForm from './components/EventForm/EventForm';
import EventList from './components/EventList/EventList';
import PDFPreview from './components/PDFPreview/PDFPreview';
import BackupRestore from './components/BackupRestore/BackupRestore';
import ConfirmClear from './components/ConfirmClear/ConfirmClear';
import Modal from './components/Modal/Modal';
import Toast, { ToastMessage } from './components/Toast/Toast';
import YearSelect from './components/YearSelect/YearSelect';
import { exportBackup, shareBackup } from './utils/backupRestore';
import { downloadCalendarPdf } from './utils/downloadPdf';
import { knownLocations } from './utils/displayText';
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
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [savedEvent, setSavedEvent] = useState<Event | null>(null);
  const formDirty = useRef(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [churchName] = useState('Igreja Evangélica Assembleia de Deus no Brasil');
  const [ministryName] = useState('Ministério da Graça');

  const locations = useMemo(() => knownLocations(events), [events]);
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

  const showToast = (message: Omit<ToastMessage, 'id'>) => {
    setToast({ ...message, id: Date.now() });
  };

  const closeForm = () => {
    formDirty.current = false;
    setFormOpen(false);
    setEditingEvent(undefined);
  };

  const handleRequestCloseForm = () => {
    if (formDirty.current && !window.confirm('Fechar sem salvar o que você preencheu?')) return;
    closeForm();
  };

  const handleOpenCreate = () => {
    setEditingEvent(undefined);
    setFormOpen(true);
  };

  const handleSaveEvent = (event: Event, keepOpen: boolean) => {
    setEvents((current) =>
      editingEvent
        ? current.map((item) => (item.id === event.id ? event : item))
        : [...current, event]
    );
    setSavedEvent(event);
    formDirty.current = false;
    if (keepOpen) return;
    showToast({ text: editingEvent ? 'Alterações salvas.' : `“${event.name}” adicionado.` });
    closeForm();
  };

  const handleEditEvent = (event: Event) => {
    setEditingEvent(event);
    setFormOpen(true);
  };

  const handleDeleteEvent = (eventId: string) => {
    const index = events.findIndex((event) => event.id === eventId);
    if (index === -1) return;
    const removed = events[index];
    setEvents((current) => current.filter((event) => event.id !== eventId));
    showToast({
      text: `“${removed.name}” excluído.`,
      actionLabel: 'Desfazer',
      onAction: () => {
        setEvents((current) => [...current.slice(0, index), removed, ...current.slice(index)]);
        setToast(null);
      },
    });
  };

  const handleRestore = (
    restoredEvents: Event[],
    metadata?: { churchName?: string; ministryName?: string; year?: number }
  ) => {
    setEvents(restoredEvents);
    setToast(null);
    setSavedEvent(null);
    setJsonSignature(null);
    setEditingEvent(undefined);
    if (metadata?.year) setYear(metadata.year);
  };

  const handleClear = () => {
    setEvents([]);
    setToast(null);
    setSavedEvent(null);
    setJsonSignature(null);
    setEditingEvent(undefined);
    setPdfError('');
    setShowClearConfirm(false);
  };

  const handleCloseClear = useCallback(() => {
    setShowClearConfirm(false);
  }, []);

  const handleExportJson = () => {
    if (events.length === 0) return;
    const signatureAtExport = draftSignature(events, year);
    exportBackup(events, { churchName, ministryName, year });
    setJsonSignature(signatureAtExport);
  };

  const handleShareWhatsApp = async () => {
    if (events.length === 0) return;
    const signatureAtExport = draftSignature(events, year);
    setToast(null);
    const result = await shareBackup(events, { churchName, ministryName, year });
    if (result === 'cancelled') return;
    setJsonSignature(signatureAtExport);
    if (result === 'downloaded') {
      showToast({
        text: `O calendário foi baixado e o WhatsApp foi aberto. Anexe o arquivo calendario-${year}.json na conversa.${
          SHOW_INTERNAL_TOOLS ? ' Não envie o PDF.' : ''
        }`,
        sticky: true,
      });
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

  // Downloading also counts as exported, so the label does not claim it was sent.
  const exportLabel = isJsonExported
    ? 'Enviado ou baixado'
    : jsonSignature !== null
      ? 'Há alterações não enviadas'
      : 'Ainda não enviado';
  const hasEvents = events.length > 0;

  return (
    <div className={`App${hasEvents ? ' has-export-bar' : ''}`}>
      <header className="app-header">
        <div className="brand">
          <p className="eyebrow">{ministryName}</p>
          <h1>Calendário anual</h1>
          <p className="church-name">{churchName}</p>
        </div>
        <div className="header-actions">
          <YearSelect id="calendar-year" year={year} onChange={setYear} />
          <a className="btn btn-secondary" href="#/visualizar">
            Revisar calendário
          </a>
        </div>
      </header>

      {storageWarning && (
        <p className="storage-warning" role="alert">
          Não foi possível salvar neste aparelho. Baixe o calendário para não perdê-lo.
        </p>
      )}

      <main className="app-main">
        <div className="workspace">
          {hasEvents && (
            <div className="action-bar">
              <div className="status-strip" role="status">
                <span className={`export-badge${isJsonExported ? ' is-exported' : ' is-pending'}`}>
                  {exportLabel}
                </span>
                {persisted && <span className="save-note">Salvo neste aparelho</span>}
              </div>
              {/* On phones this group is a bar fixed to the bottom of the screen. */}
              <div className="main-actions">
                <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
                  Adicionar evento
                </button>
                <button type="button" className="btn btn-whatsapp" onClick={handleShareWhatsApp}>
                  <WhatsAppIcon />
                  <span>
                    Enviar<span className="wide-only"> pelo WhatsApp</span>
                  </span>
                </button>
              </div>
            </div>
          )}

          <EventList
            events={events}
            year={year}
            onAdd={handleOpenCreate}
            onEdit={handleEditEvent}
            onDelete={handleDeleteEvent}
            savedEvent={savedEvent}
          />

          {(hasEvents || SHOW_INTERNAL_TOOLS) && (
            <section className="draft-actions">
              <div>
                <h2>Arquivo do calendário</h2>
                <p className="draft-note">
                  Baixe uma cópia para guardar. Limpar apaga os eventos salvos neste aparelho.
                </p>
              </div>
              <div className="draft-actions-row">
                <BackupRestore
                  events={events}
                  onRestore={handleRestore}
                  onExport={handleExportJson}
                  exportDisabled={!hasEvents}
                  exportClassName="btn btn-secondary"
                  exportLabel="Baixar calendário"
                  showRestore={SHOW_INTERNAL_TOOLS}
                  metadata={{ churchName, ministryName, year }}
                />
                <button
                  type="button"
                  className="btn btn-quiet-danger"
                  onClick={() => setShowClearConfirm(true)}
                  disabled={!hasEvents}
                >
                  Limpar calendário
                </button>
              </div>
            </section>
          )}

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

      {formOpen && (
        <Modal
          className="modal-form"
          labelledBy="event-form-title"
          onRequestClose={handleRequestCloseForm}
        >
          <EventForm
            key={editingEvent?.id ?? 'new'}
            event={editingEvent}
            year={year}
            locations={locations}
            onSubmit={handleSaveEvent}
            onClose={handleRequestCloseForm}
            onDirtyChange={(dirty) => {
              formDirty.current = dirty;
            }}
          />
        </Modal>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />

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
