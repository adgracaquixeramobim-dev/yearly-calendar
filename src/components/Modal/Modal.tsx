import React, { useEffect, useLayoutEffect, useRef } from 'react';

interface ModalProps {
  labelledBy: string;
  describedBy?: string;
  className?: string;
  /** Called on Escape, the Android back button, and a click outside the dialog. */
  onRequestClose: () => void;
  children: React.ReactNode;
}

/**
 * Native modal dialog: the browser keeps focus inside, makes the page behind inert,
 * and returns focus to the button that opened it.
 */
const Modal: React.FC<ModalProps> = ({
  labelledBy,
  describedBy,
  className = '',
  onRequestClose,
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressStartedOutside = useRef(false);
  const onRequestCloseRef = useRef(onRequestClose);

  useEffect(() => {
    onRequestCloseRef.current = onRequestClose;
  });

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const open = () => {
      dialog.showModal();
      // On touch screens, focusing a field would open the keyboard over the form.
      const field = dialog.querySelector<HTMLElement>('[data-autofocus]');
      const target = field && window.matchMedia('(pointer: fine)').matches ? field : dialog;
      target.focus();
    };
    const onCancel = (event: globalThis.Event) => {
      if (event.target !== dialog) return;
      event.preventDefault();
      onRequestCloseRef.current();
    };
    // Browsers may close the dialog without a cancelable event. React owns the state, so reopen.
    const onClose = () => {
      if (dialog.isConnected && !dialog.open) {
        dialog.showModal();
        onRequestCloseRef.current();
      }
    };

    open();
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('close', onClose);
    return () => {
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('close', onClose);
      dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={`modal ${className}`}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      tabIndex={-1}
      onMouseDown={(event) => {
        pressStartedOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Only a full click on the backdrop closes: not a text selection dragged outside.
        if (event.target === event.currentTarget && pressStartedOutside.current) onRequestClose();
      }}
    >
      <div className="modal-body">{children}</div>
    </dialog>
  );
};

export default Modal;
