import React, { useEffect, useRef, useState } from 'react';

export interface ToastMessage {
  id: number;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Stays until dismissed, for instructions the person has to follow. */
  sticky?: boolean;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  const [paused, setPaused] = useState(false);
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  });

  useEffect(() => {
    setPaused(false);
  }, [toast]);

  useEffect(() => {
    if (!toast || toast.sticky || paused) return;
    const timer = window.setTimeout(() => onDismissRef.current(), toast.onAction ? 10000 : 4000);
    return () => window.clearTimeout(timer);
  }, [toast, paused]);

  // The live region is always in the page so screen readers announce what enters it.
  return (
    <div className="toast-region" role="status">
      {toast && (
        <div
          className="toast"
          key={toast.id}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <p>{toast.text}</p>
          {toast.onAction && (
            <button type="button" className="toast-action" onClick={toast.onAction}>
              {toast.actionLabel}
            </button>
          )}
          <button type="button" className="toast-close" aria-label="Fechar aviso" onClick={onDismiss}>
            ×
          </button>
        </div>
      )}
    </div>
  );
};

export default Toast;
