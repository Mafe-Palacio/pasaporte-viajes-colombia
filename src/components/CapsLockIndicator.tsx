import React from 'react';
import { ArrowBigUpDash } from 'lucide-react';
import { useCapsLock } from '../hooks/useCapsLock';

export interface CapsLockIndicatorProps {
  offsetForMobileNav?: boolean;
}

/**
 * Indicador flotante global de Bloq Mayús para todos los campos de texto de la app.
 * Se monta una sola vez en App.tsx y solo aparece cuando un input/textarea editable
 * está enfocado y el navegador ha reportado el estado real de CapsLock.
 */
export const CapsLockIndicator: React.FC<CapsLockIndicatorProps> = ({
  offsetForMobileNav = false
}) => {
  const { capsLockState, isTextFieldFocused } = useCapsLock();

  if (!isTextFieldFocused || capsLockState === null) {
    return null;
  }

  const isOn = capsLockState === true;

  return (
    <div
      id="global-capslock-indicator"
      role="status"
      aria-live="polite"
      className={`fixed left-4 z-[9999] pointer-events-none select-none ${
        offsetForMobileNav ? 'bottom-20 md:bottom-4' : 'bottom-4'
      }`}
    >
      <div
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border backdrop-blur-md transition-all duration-150 ${
          isOn
            ? 'bg-[#FFF6E0]/95 dark:bg-[#2B1F0B]/95 border-amber-500/55 text-amber-800 dark:text-amber-300 shadow-lg shadow-amber-900/15'
            : 'bg-[#FAF7F2]/92 dark:bg-[#1C1917]/92 border-[#DCD3C4] dark:border-white/10 text-[#6B5B53] dark:text-stone-400 shadow-sm'
        }`}
      >
        <ArrowBigUpDash
          className={`w-3.5 h-3.5 flex-shrink-0 ${
            isOn
              ? 'text-amber-600 dark:text-amber-300'
              : 'text-[#8C7B70] dark:text-stone-500 opacity-75'
          }`}
          strokeWidth={isOn ? 2.25 : 1.75}
          aria-hidden="true"
        />
        <span className="font-mono-data text-[10.5px] font-medium tracking-[0.04em] leading-none">
          {isOn ? 'MAYÚS ACTIVADAS' : 'Mayús desactivadas'}
        </span>
      </div>
    </div>
  );
};

export interface CapsLockInlineBadgeProps {
  capsLockState: boolean | null;
  variant?: 'leather' | 'paper' | 'surface';
  className?: string;
}

/**
 * Badge inline contextual para campos de contraseña en Login, Registro y Cambiar contraseña.
 */
export const CapsLockInlineBadge: React.FC<CapsLockInlineBadgeProps> = ({
  capsLockState,
  variant = 'surface',
  className = ''
}) => {
  if (capsLockState === null) return null;

  const isOn = capsLockState === true;

  const variantClasses =
    variant === 'leather'
      ? isOn
        ? 'bg-amber-400/20 border-amber-300/60 text-amber-200'
        : 'bg-[#240711]/75 border-[#D4AF37]/25 text-[#E7D3A8]/75'
      : variant === 'paper'
        ? isOn
          ? 'bg-amber-500/15 border-amber-600/45 text-amber-900'
          : 'bg-[#EFE7D8]/85 border-[#C9B387]/70 text-[#6B5B53]'
        : isOn
          ? 'bg-amber-500/15 border-amber-500/50 text-amber-800 dark:text-amber-300'
          : 'bg-[#FAF7F2]/90 dark:bg-[#1C1917]/90 border-[#DCD3C4] dark:border-white/10 text-[#6B5B53] dark:text-stone-400';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-mono-data leading-none transition-colors duration-150 ${variantClasses} ${className}`}
    >
      <ArrowBigUpDash
        className={`w-3.5 h-3.5 flex-shrink-0 ${isOn ? '' : 'opacity-70'}`}
        strokeWidth={isOn ? 2.25 : 1.75}
        aria-hidden="true"
      />
      <span>{isOn ? 'Mayúsculas activadas' : 'Mayúsculas desactivadas'}</span>
    </div>
  );
};
