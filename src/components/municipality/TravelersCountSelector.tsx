import React from 'react';
import { Minus, Plus, Users } from 'lucide-react';

interface TravelersCountSelectorProps {
  id?: string;
  label?: string;
  value: number;
  onChange: (next: number) => void;
}

const QUICK_PRESETS = [1, 2, 4] as const;

function clampTravelers(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(99, Math.round(n)));
}

export const TravelersCountSelector: React.FC<TravelersCountSelectorProps> = ({
  id = 'travelers-count-input',
  label = '¿Cuántas personas viajaron?',
  value,
  onChange
}) => {
  const safeVal = clampTravelers(value);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]"
        >
          <Users className="w-3.5 h-3.5 text-accent-readable" aria-hidden="true" />
          <span>{label}</span>
        </label>
        <span className="font-mono-data text-[11px] font-semibold text-accent-readable">
          {safeVal} {safeVal === 1 ? 'persona' : 'personas'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {/* Control numérico - / input / + */}
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
          <button
            type="button"
            disabled={safeVal <= 1}
            onClick={() => onChange(clampTravelers(safeVal - 1))}
            className="w-8 h-8 rounded-lg hover:bg-[var(--bg-surface-hover)] disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Disminuir personas"
          >
            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <input
            id={id}
            type="number"
            min={1}
            max={99}
            inputMode="numeric"
            value={safeVal}
            onChange={(e) => {
              const parsed = parseInt(e.target.value, 10);
              if (!Number.isNaN(parsed)) onChange(clampTravelers(parsed));
            }}
            className="w-12 text-center font-mono-data text-sm font-semibold text-[var(--text-primary)] bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />

          <button
            type="button"
            disabled={safeVal >= 99}
            onClick={() => onChange(clampTravelers(safeVal + 1))}
            className="w-8 h-8 rounded-lg hover:bg-[var(--bg-surface-hover)] disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Aumentar personas"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Atajos rápidos tipo píldora (1, 2, 4) */}
        <div className="inline-flex items-center gap-1.5" role="group" aria-label="Atajos de personas">
          {QUICK_PRESETS.map((preset) => {
            const active = safeVal === preset;
            return (
              <button
                key={preset}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(preset)}
                className={`px-3 py-1.5 rounded-full font-mono-data text-xs font-semibold transition-all cursor-pointer border ${
                  active
                    ? 'bg-[var(--color-accent-light)] text-[var(--text-primary)] border-[var(--color-accent)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                }`}
              >
                {preset}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
