import React, { useEffect, useId, useState } from 'react';
import Modal from '../Modal/Modal';

interface ConfirmClearProps {
  open: boolean;
  eventCount: number;
  onCancel: () => void;
  onConfirm: () => void;
}

const CONFIRM_PHRASE = 'LIMPAR';

const ConfirmClear: React.FC<ConfirmClearProps> = ({
  open,
  eventCount,
  onCancel,
  onConfirm,
}) => {
  const [phrase, setPhrase] = useState('');
  const titleId = useId();
  const descriptionId = useId();
  const canConfirm = phrase.trim().toUpperCase() === CONFIRM_PHRASE;

  useEffect(() => {
    if (!open) setPhrase('');
  }, [open]);

  if (!open) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (canConfirm) onConfirm();
  };

  return (
    <Modal labelledBy={titleId} describedBy={descriptionId} onRequestClose={onCancel}>
      <h2 id={titleId}>Limpar calendário</h2>
      <div id={descriptionId} className="modal-copy">
        <p>
          Isso apaga {eventCount === 1 ? 'o único evento' : `os ${eventCount} eventos`} deste
          aparelho e não pode ser desfeito. Se ainda precisar deles, baixe o calendário antes.
        </p>
      </div>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="clear-confirm">Digite LIMPAR para confirmar</label>
          <input
            id="clear-confirm"
            data-autofocus
            type="text"
            value={phrase}
            onChange={(event) => setPhrase(event.target.value)}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            className="form-control"
            placeholder="LIMPAR"
          />
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-danger" disabled={!canConfirm}>
            Limpar tudo
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ConfirmClear;
