import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, RefreshCw } from 'lucide-react';

export interface DoneButtonProps {
  dirty: boolean;
  isSaving: boolean;
  hasSyncProblem: boolean;
  onDone: () => void;
  onRetry: () => void;
}

export const DoneButton: React.FC<DoneButtonProps> = ({
  dirty,
  isSaving,
  hasSyncProblem,
  onDone,
  onRetry
}) => {
  const [showSaving, setShowSaving] = useState(false);
  const savingShownAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (hasSyncProblem) {
      savingShownAtRef.current = null;
      setShowSaving(false);
      return;
    }

    if (isSaving) {
      if (showSaving) return;
      const showTimer = window.setTimeout(() => {
        savingShownAtRef.current = Date.now();
        setShowSaving(true);
      }, 400);
      return () => window.clearTimeout(showTimer);
    }

    if (showSaving) {
      const elapsed = savingShownAtRef.current ? Date.now() - savingShownAtRef.current : 600;
      const remaining = Math.max(0, 600 - elapsed);
      const hideTimer = window.setTimeout(() => {
        savingShownAtRef.current = null;
        setShowSaving(false);
      }, remaining);
      return () => window.clearTimeout(hideTimer);
    }
  }, [isSaving, hasSyncProblem, showSaving]);

  const isRetryState = hasSyncProblem;
  const isShowingSaving = !isRetryState && showSaving;
  const isWaitingFastSave = !isRetryState && !showSaving && isSaving;
  const isReadyToConfirm = !isRetryState && !showSaving && !isSaving && dirty;
  const isCleanDisabled = !isRetryState && !showSaving && !isSaving && !dirty;
  const isButtonDisabled = isShowingSaving || isWaitingFastSave || isCleanDisabled;

  return (
    <div className="pt-5 border-t border-[var(--border-subtle)] flex justify-end">
      <button
        type="button"
        disabled={isButtonDisabled}
        aria-disabled={isButtonDisabled}
        aria-live="polite"
        title={isCleanDisabled ? 'No hay cambios pendientes' : undefined}
        onClick={() => {
          if (isRetryState) onRetry();
          else if (isReadyToConfirm) onDone();
        }}
        className={`w-full sm:w-auto sm:min-w-[180px] py-2.5 px-5 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 ${
          isRetryState
            ? 'bg-[var(--color-warning-tint)] text-[var(--color-warning)] border border-[var(--border-strong)] cursor-pointer'
            : isShowingSaving || isWaitingFastSave
              ? 'bg-[var(--bg-surface-2)] text-[var(--text-muted)] border border-[var(--border-subtle)] cursor-not-allowed'
              : isReadyToConfirm
                ? 'btn-accent cursor-pointer'
                : 'bg-[var(--bg-surface-2)] text-[var(--text-muted)] border border-[var(--border-subtle)] cursor-not-allowed opacity-70'
        }`}
      >
        {isRetryState ? (
          <>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Reintentar guardado</span>
          </>
        ) : isShowingSaving ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>Guardando…</span>
          </>
        ) : (
          <>
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>Listo · Volver al resumen</span>
          </>
        )}
      </button>
    </div>
  );
};
