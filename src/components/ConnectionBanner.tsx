import React from 'react';
import { WifiOff, AlertTriangle, X, RefreshCw, Loader2, CheckCircle2 } from 'lucide-react';

interface ConnectionBannerProps {
  online: boolean;
  pendingChanges: number;
  errorMessage: string | null;
  infoMessage?: string | null;
  onRetry: () => void;
  onDismissError: () => void;
  onDismissInfo?: () => void;
}

/** Avisos de conectividad, borradores offline en IndexedDB y sincronización. */
export const ConnectionBanner: React.FC<ConnectionBannerProps> = ({
  online,
  pendingChanges,
  errorMessage,
  infoMessage,
  onRetry,
  onDismissError,
  onDismissInfo
}) => {
  if (online && !errorMessage && !infoMessage && pendingChanges === 0) return null;

  return (
    <div className="fixed top-[66px] md:top-[68px] inset-x-0 z-[180] flex flex-col items-center gap-2 px-3 pointer-events-none">
      {!online && (
        <div
          id="offline-connection-banner"
          role="alert"
          className="pointer-events-auto max-w-2xl w-full rounded-xl px-4 py-3 flex items-center gap-3 text-xs sm:text-sm shadow-xl border"
          style={{
            backgroundColor: '#7F1D1D',
            borderColor: '#B91C1C',
            color: '#FEF2F2'
          }}
        >
          <WifiOff className="w-4 h-4 flex-shrink-0" strokeWidth={1.85} aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <p className="font-semibold leading-tight">Sin conexión con el servidor</p>
            <p className="text-xs opacity-90 mt-0.5 leading-snug">
              {pendingChanges > 0
                ? `Tienes ${pendingChanges} borrador(es) guardado(s) localmente en IndexedDB. No se perderán al recargar y se sincronizarán al volver la señal.`
                : 'Tus nuevos cambios se guardarán como borrador temporal en este dispositivo hasta que vuelva la conexión.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="flex items-center gap-1.5 bg-white/15 hover:bg-white/25 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer flex-shrink-0 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reintentar</span>
          </button>
        </div>
      )}

      {online && pendingChanges > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-strong)] rounded-full shadow-lg px-3.5 py-1.5 flex items-center gap-2 text-xs font-medium"
        >
          <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-readable" aria-hidden="true" />
          <span>Sincronizando {pendingChanges} cambio(s) pendiente(s)…</span>
        </div>
      )}

      {infoMessage && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto max-w-2xl w-full rounded-xl px-4 py-3 flex items-center gap-3 text-xs sm:text-sm shadow-xl border bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-strong)]"
        >
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-[var(--color-home)]" strokeWidth={1.85} aria-hidden="true" />
          <p className="flex-1 min-w-0">{infoMessage}</p>
          {onDismissInfo && (
            <button
              type="button"
              onClick={onDismissInfo}
              aria-label="Cerrar aviso informativo"
              className="p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] cursor-pointer flex-shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="pointer-events-auto max-w-2xl w-full rounded-xl px-4 py-3 flex items-center gap-3 text-xs sm:text-sm shadow-xl border"
          style={{
            backgroundColor: '#78350F',
            borderColor: '#B45309',
            color: '#FFFBEB'
          }}
        >
          <AlertTriangle className="w-4 h-4 flex-shrink-0" strokeWidth={1.85} aria-hidden="true" />
          <p className="flex-1 min-w-0">{errorMessage}</p>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Cerrar aviso"
            className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer flex-shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};
