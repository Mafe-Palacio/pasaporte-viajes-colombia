import React from 'react';
import { Home } from 'lucide-react';

interface PassportStampProps {
  municipalityName: string;
  departmentName: string;
  isHome: boolean;
  visitCount: number;
  latestDate?: string;
  onCelebrate?: () => void;
}

/**
 * Sello de pasaporte translúcido estilo tinta timbrada.
 * Armoniza en modo oscuro (tinta pastel) y modo claro (tinta profunda),
 * reemplazando el círculo blanco gigante anterior.
 */
export const PassportStamp: React.FC<PassportStampProps> = ({
  municipalityName,
  departmentName,
  isHome,
  visitCount,
  latestDate,
  onCelebrate
}) => {
  const toneVar = isHome ? 'var(--color-home)' : 'var(--color-accent)';
  const tintVar = isHome ? 'var(--color-home-tint)' : 'var(--color-accent-light)';

  return (
    <button
      id={isHome ? 'residence-passport-stamp' : 'tourist-passport-stamp'}
      type="button"
      onClick={onCelebrate}
      title={isHome ? 'Sello de residencia (clic para celebrar)' : 'Sello de pasaporte (clic para celebrar)'}
      style={{
        borderColor: toneVar,
        backgroundColor: tintVar,
        color: toneVar
      }}
      className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-dashed p-1.5 flex items-center justify-center flex-shrink-0 -rotate-4 hover:rotate-0 hover:scale-105 active:scale-95 transition-transform cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
    >
      <div
        style={{ borderColor: toneVar }}
        className="w-full h-full rounded-full border flex flex-col items-center justify-center text-center px-2 py-1 font-stamp"
      >
        <span className="text-[7px] sm:text-[8px] tracking-[0.16em] uppercase opacity-90 leading-none">
          {isHome ? 'RESIDENCIA' : 'COLOMBIA'}
        </span>

        {isHome && <Home className="w-3.5 h-3.5 my-0.5" strokeWidth={2} aria-hidden="true" />}

        <span className="text-[10px] sm:text-[11px] font-bold uppercase leading-tight line-clamp-2 my-0.5">
          {municipalityName}
        </span>

        <span className="text-[7px] sm:text-[8px] uppercase tracking-wider opacity-85 truncate max-w-full">
          {isHome ? departmentName : latestDate || `${visitCount} vis.`}
        </span>
      </div>
    </button>
  );
};
