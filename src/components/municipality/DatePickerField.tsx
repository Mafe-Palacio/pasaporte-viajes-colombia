import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

export interface DatePickerFieldProps {
  id: string;
  value: string;
  min?: string;
  max?: string;
  required?: boolean;
  allowClear?: boolean;
  align?: 'left' | 'right';
  onChange: (isoDate: string) => void;
  onBlur?: () => void;
}

export const MIN_VALID_DATE = '1900-01-01';
export const MAX_VALID_DATE = '2100-12-31';

/** Verifica formato YYYY-MM-DD real con año de 4 dígitos entre 1900 y 2100. */
export function isCompleteValidDate(val?: string | null): boolean {
  if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map((n) => parseInt(n, 10));
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

const MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre'
];

const WEEKDAYS_ES = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function parseIsoDate(iso?: string): { year: number; month: number; day: number } | null {
  if (!isCompleteValidDate(iso)) return null;
  const [y, m, d] = iso!.split('-').map((n) => parseInt(n, 10));
  return { year: y, month: m - 1, day: d };
}

/**
 * Campo de fecha híbrido:
 * - Mantiene <input type="date"> nativo para ingresar la fecha directamente con teclado (dd/mm/aaaa).
 * - Incluye botón de calendario clicable que despliega un calendario editorial en español
 *   compatible con Modo Claro, Modo Oscuro y cualquier navegador o webview.
 */
export const DatePickerField: React.FC<DatePickerFieldProps> = ({
  id,
  value,
  min,
  max,
  required = false,
  allowClear = false,
  align = 'left',
  onChange,
  onBlur
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  const effectiveMin = min && isCompleteValidDate(min) ? min : MIN_VALID_DATE;
  const effectiveMax = max && isCompleteValidDate(max) ? max : MAX_VALID_DATE;

  const todayIso = getTodayIso();
  const initialRefDate =
    parseIsoDate(value) ?? parseIsoDate(effectiveMin === MIN_VALID_DATE ? '' : effectiveMin) ?? parseIsoDate(todayIso)!;
  const [viewYear, setViewYear] = useState(initialRefDate.year);
  const [viewMonth, setViewMonth] = useState(initialRefDate.month);

  // Sincronizar mes/año mostrado al abrir el calendario
  useEffect(() => {
    if (!isOpen) return;
    const target =
      parseIsoDate(value) ??
      parseIsoDate(effectiveMin === MIN_VALID_DATE ? '' : effectiveMin) ??
      parseIsoDate(getTodayIso())!;
    setViewYear(target.year);
    setViewMonth(target.month);
  }, [isOpen, value, effectiveMin]);

  // Cerrar al hacer clic fuera o presionar Escape
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
        inputRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen]);

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const startYear = Math.min(1960, viewYear - 5);
    const endYear = Math.max(currentYear + 5, viewYear + 5);
    const list: number[] = [];
    for (let y = endYear; y >= startYear; y--) {
      list.push(y);
    }
    return list;
  }, [viewYear]);

  const calendarCells = useMemo(() => {
    const firstDayJs = new Date(viewYear, viewMonth, 1).getDay(); // 0=Dom .. 6=Sab
    const leadingBlanks = (firstDayJs + 6) % 7; // Lunes=0 .. Domingo=6
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ iso: string; day: number; disabled: boolean } | null> = [];
    for (let i = 0; i < leadingBlanks; i++) cells.push(null);

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = toIsoDate(viewYear, viewMonth, day);
      const isBeforeMin = Boolean(effectiveMin && iso < effectiveMin);
      const isAfterMax = Boolean(effectiveMax && iso > effectiveMax);
      cells.push({ iso, day, disabled: isBeforeMin || isAfterMax });
    }
    return cells;
  }, [viewYear, viewMonth, effectiveMin, effectiveMax]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDate = (iso: string) => {
    onChange(iso);
    setIsOpen(false);
    inputRef.current?.focus();
  };

  const isTodayDisabled = Boolean(
    (effectiveMin && todayIso < effectiveMin) || (effectiveMax && todayIso > effectiveMax)
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Desplegar calendario"
        aria-expanded={isOpen}
        aria-controls={`${id}-calendar-popover`}
        title="Elegir fecha en el calendario"
        className={`absolute left-1.5 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
          isOpen
            ? 'bg-[var(--color-accent-light)] text-accent-readable'
            : 'text-[var(--text-muted)] hover:text-accent-readable hover:bg-[var(--bg-surface-hover)]'
        }`}
      >
        <Calendar className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
      </button>

      <input
        ref={inputRef}
        id={id}
        type="date"
        value={value}
        min={effectiveMin}
        max={effectiveMax}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className="input-field w-full pl-9 pr-3 py-2.5 text-sm [color-scheme:light] dark:[color-scheme:dark]"
      />

      {isOpen && (
        <div
          id={`${id}-calendar-popover`}
          role="dialog"
          aria-label="Selector de fecha"
          className={`absolute top-full mt-1.5 z-[70] w-[268px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl p-3 select-none ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {/* Navegación mes y año */}
          <div className="flex items-center justify-between gap-1.5 mb-2.5">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Mes anterior"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-1 min-w-0">
              <select
                aria-label="Mes"
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="text-xs font-semibold bg-[var(--bg-surface-2)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-lg px-1.5 py-1 focus:outline-none focus:border-[var(--color-accent)] cursor-pointer"
              >
                {MONTHS_ES.map((name, idx) => (
                  <option key={name} value={idx}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Año"
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="font-mono-data text-xs font-semibold bg-[var(--bg-surface-2)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-lg px-1.5 py-1 focus:outline-none focus:border-[var(--color-accent)] cursor-pointer"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Mes siguiente"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Días de la semana */}
          <div className="grid grid-cols-7 gap-0.5 mb-1 text-center">
            {WEEKDAYS_ES.map((dayLabel) => (
              <span
                key={dayLabel}
                className="font-mono-data text-[10px] font-medium uppercase text-[var(--text-muted)] py-1"
              >
                {dayLabel}
              </span>
            ))}
          </div>

          {/* Cuadrícula de días */}
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <span key={`empty-${idx}`} className="h-8" />;
              }
              const isSelected = cell.iso === value;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={cell.disabled}
                  onClick={() => handleSelectDate(cell.iso)}
                  aria-pressed={isSelected}
                  className={`h-8 w-full rounded-lg font-mono-data text-xs transition-colors flex items-center justify-center ${
                    cell.disabled
                      ? 'text-[var(--text-muted)] opacity-35 cursor-not-allowed'
                      : isSelected
                        ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)] font-semibold shadow-xs cursor-pointer'
                        : isToday
                          ? 'border border-[var(--color-accent)]/70 text-[var(--text-primary)] font-semibold hover:bg-[var(--color-accent-light)] cursor-pointer'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Accesos rápidos */}
          <div className="mt-2.5 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={isTodayDisabled}
              onClick={() => handleSelectDate(todayIso)}
              className="text-[11px] font-semibold text-accent-readable hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Hoy
            </button>
            {allowClear && value ? (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setIsOpen(false);
                }}
                className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Limpiar fecha
              </button>
            ) : (
              <span className="font-mono-data text-[10px] text-[var(--text-muted)]">
                O escribe con teclado
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
