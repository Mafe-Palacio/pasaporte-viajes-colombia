import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  Sparkles,
  Compass,
  RotateCw,
  CheckCircle2,
  Clock,
  Award,
  ChevronDown,
  AlertCircle,
  Dices,
  SlidersHorizontal
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { PassportDoodle } from './summaryIcons';

export interface RouletteItem {
  id: string;
  name: string;
  isVisited: boolean;
  subtitle?: string;
  color?: string;
  code?: string;
  totalMunicipalities?: number;
}

interface DestinationRouletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'departments' | 'municipalities';
  title?: string;
  items: RouletteItem[];
  onSelectWinner: (id: string) => void;
}

const PASTEL_PALETTE = [
  '#FDA4AF',
  '#FDE68A',
  '#86EFAC',
  '#93C5FD',
  '#C4B5FD',
  '#F9A8D4',
  '#FDBA74',
  '#99F6E4'
];

export const COLOMBIA_REGIONS: Record<string, string[]> = {
  Andina: [
    'antioquia',
    'boyaca',
    'caldas',
    'cundinamarca',
    'huila',
    'norte-de-santander',
    'quindio',
    'risaralda',
    'santander',
    'tolima',
    'bogota'
  ],
  Caribe: [
    'atlantico',
    'bolivar',
    'cesar',
    'cordoba',
    'la-guajira',
    'magdalena',
    'sucre',
    'san-andres'
  ],
  Pacífica: ['choco', 'valle-del-cauca', 'cauca', 'narino'],
  Orinoquía: ['arauca', 'casanare', 'meta', 'vichada'],
  Amazonía: ['amazonas', 'caqueta', 'guainia', 'guaviare', 'putumayo', 'vaupes']
};

export const DEPT_ABBR: Record<string, string> = {
  amazonas: 'AMA',
  antioquia: 'ANT',
  arauca: 'ARA',
  atlantico: 'ATL',
  bogota: 'BOG',
  bolivar: 'BOL',
  boyaca: 'BOY',
  caldas: 'CAL',
  caqueta: 'CAQ',
  casanare: 'CAS',
  cauca: 'CAU',
  cesar: 'CES',
  choco: 'CHO',
  cordoba: 'COR',
  cundinamarca: 'CUN',
  guainia: 'GNA',
  guaviare: 'GVR',
  huila: 'HUI',
  'la-guajira': 'GUA',
  magdalena: 'MAG',
  meta: 'MET',
  narino: 'NAR',
  'norte-de-santander': 'NDS',
  putumayo: 'PUT',
  quindio: 'QUI',
  risaralda: 'RIS',
  'san-andres': 'SAP',
  santander: 'SAN',
  sucre: 'SUC',
  tolima: 'TOL',
  'valle-del-cauca': 'VAL',
  vaupes: 'VAU',
  vichada: 'VIC'
};

export const DestinationRouletteModal: React.FC<DestinationRouletteModalProps> = ({
  isOpen,
  onClose,
  mode,
  title,
  items,
  onSelectWinner
}) => {
  const [onlyPending, setOnlyPending] = useState<boolean>(true);
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [rotation, setRotation] = useState<number>(0);
  const [winner, setWinner] = useState<RouletteItem | null>(null);

  const spinTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isOpen && items.length > 0) {
      setSelectedIds(new Set(items.map((it) => it.id)));
      setWinner(null);
      setIsSpinning(false);
    } else if (spinTimeoutRef.current) {
      clearTimeout(spinTimeoutRef.current);
    }
  }, [isOpen, items]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSpinning) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSpinning, onClose]);

  const selectedCandidates = useMemo(
    () => items.filter((it) => selectedIds.has(it.id)),
    [items, selectedIds]
  );

  const activeCandidates = useMemo(
    () => (onlyPending ? selectedCandidates.filter((it) => !it.isVisited) : selectedCandidates),
    [selectedCandidates, onlyPending]
  );

  const pendingCount = useMemo(() => items.filter((item) => !item.isVisited).length, [items]);
  const allVisitedInScope = items.length > 0 && pendingCount === 0;

  const validationWarning = useMemo(() => {
    if (allVisitedInScope && onlyPending) return null;
    if (selectedIds.size < 2) {
      return mode === 'departments'
        ? 'Selecciona al menos 2 departamentos para girar.'
        : 'Selecciona al menos 2 destinos para girar.';
    }
    if (onlyPending && activeCandidates.length < 2) {
      if (activeCandidates.length === 0) {
        return 'Todos los destinos seleccionados ya fueron visitados. Desmarca "Solo pendientes" o amplía la selección.';
      }
      return 'Solo queda 1 destino pendiente seleccionado. Selecciona al menos 2 o desmarca "Solo pendientes".';
    }
    return null;
  }, [allVisitedInScope, selectedIds.size, onlyPending, activeCandidates.length, mode]);

  if (!isOpen) return null;

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const triggerConfetti = () => {
    if (prefersReducedMotion) return;
    try {
      confetti({
        particleCount: 60,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#FDA4AF', '#6EE7B7', '#7DD3FC', '#C4B5FD', '#FCD34D']
      });
    } catch {
      /* fallback */
    }
  };

  const handleSpin = () => {
    if (isSpinning || activeCandidates.length < 2) return;
    setWinner(null);

    const N = activeCandidates.length;
    const winnerIndex = Math.floor(Math.random() * N);
    const chosenWinner = activeCandidates[winnerIndex];

    if (prefersReducedMotion) {
      setWinner(chosenWinner);
      return;
    }

    setIsSpinning(true);
    const anglePerSlice = 360 / N;
    const sliceMidAngle = winnerIndex * anglePerSlice + anglePerSlice / 2;
    const spins = 6;
    const currentModulo = rotation % 360;
    const neededOffset = (360 - sliceMidAngle - currentModulo + 360) % 360;
    setRotation(rotation + spins * 360 + neededOffset);

    if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);
    spinTimeoutRef.current = setTimeout(() => {
      setIsSpinning(false);
      setWinner(chosenWinner);
      triggerConfetti();
    }, 3600);
  };

  const modalTitle =
    title || (mode === 'departments' ? '¿A dónde ir hoy?' : 'Ruleta de municipios');
  const modalSubtitle =
    mode === 'departments'
      ? 'Deja que el azar elija tu próximo departamento por explorar.'
      : 'Descubre el siguiente municipio para sellar en tu pasaporte.';

  const N = activeCandidates.length;
  const anglePerSlice = N > 0 ? 360 / N : 360;

  const getSliceText = (item: RouletteItem, count: number) => {
    if (count <= 8) return item.name.length > 9 ? `${item.name.slice(0, 8)}…` : item.name;
    if (count <= 12) return item.name.length > 7 ? `${item.name.slice(0, 6)}…` : item.name;
    if (DEPT_ABBR[item.id]) return DEPT_ABBR[item.id];
    const clean = item.name.replace(/^(de|del|la|los|el|san|santa)\s+/i, '').trim();
    return clean.slice(0, 3).toUpperCase();
  };

  const getTextY = (count: number) => {
    if (count <= 8) return 42;
    if (count <= 12) return 39;
    if (count <= 20) return 35;
    return 32;
  };

  const getTextClass = (count: number) => {
    if (count <= 8) return 'text-[9px] font-bold fill-slate-900';
    if (count <= 12) return 'text-[8px] font-bold fill-slate-900';
    if (count <= 20) return 'text-[7px] font-bold fill-slate-900';
    return 'text-[6px] font-bold fill-slate-900';
  };

  return (
    <div
      id="roulette-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSpinning) onClose();
      }}
    >
      <div
        id="roulette-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="roulette-modal-title"
        className="surface-card p-5 sm:p-6 max-w-md w-full text-center shadow-2xl relative max-h-[88vh] overflow-y-auto"
      >
        <button
          id="close-roulette-btn"
          type="button"
          onClick={onClose}
          disabled={isSpinning}
          className="absolute top-4 right-4 w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors disabled:opacity-30 cursor-pointer"
          aria-label="Cerrar ruleta"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Cabecera */}
        <div className="mb-4 pr-6">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold accent-feedback-badge mb-2">
            <Dices className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
            <span>Destino aleatorio</span>
          </div>
          <h2
            id="roulette-modal-title"
            className="font-display text-2xl font-medium text-[var(--text-primary)]"
          >
            {modalTitle}
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1">{modalSubtitle}</p>
        </div>

        {/* Estado completado: todos visitados en el alcance (CU-02 flujo alterno) */}
        {allVisitedInScope && onlyPending ? (
          <div className="py-6 px-4 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] space-y-3">
            <PassportDoodle className="w-24 h-20 mx-auto text-[var(--text-secondary)]" />
            <h3 className="font-display text-xl font-medium text-[var(--text-primary)]">
              ¡Felicitaciones! Ya exploraste todos los destinos
            </h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              No quedan destinos pendientes en este alcance. Puedes repetir una aventura desactivando
              el filtro de pendientes.
            </p>
            <button
              type="button"
              onClick={() => setOnlyPending(false)}
              className="btn-secondary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Incluir destinos ya visitados
            </button>
          </div>
        ) : (
          <>
            {/* Filtros previos al giro */}
            <div className="space-y-2 mb-4">
              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyPending}
                  disabled={isSpinning}
                  onChange={(e) => {
                    setOnlyPending(e.target.checked);
                    setWinner(null);
                  }}
                  className="w-3.5 h-3.5 rounded accent-[var(--color-accent)] cursor-pointer"
                />
                <span>
                  Solo pendientes (<span className="font-mono-data">{pendingCount}</span>)
                </span>
              </label>

              <div>
                <button
                  id="toggle-roulette-filter-btn"
                  type="button"
                  onClick={() => setIsFilterOpen(!isFilterOpen)}
                  disabled={isSpinning}
                  className="btn-secondary inline-flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer w-full"
                >
                  <span className="flex items-center gap-2 truncate">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    <span>
                      {mode === 'departments'
                        ? `Personalizar departamentos (${selectedIds.size})`
                        : `Personalizar municipios (${selectedIds.size})`}
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[var(--text-muted)] transition-transform ${
                      isFilterOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isFilterOpen && (
                  <div className="mt-2 p-3 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-left space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedIds(new Set(items.map((it) => it.id)));
                          setWinner(null);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold btn-secondary cursor-pointer"
                      >
                        Todos ({items.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedIds(new Set());
                          setWinner(null);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold btn-secondary cursor-pointer"
                      >
                        Limpiar
                      </button>
                    </div>

                    {mode === 'departments' && (
                      <div className="space-y-1.5">
                        <span className="font-mono-data text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                          Región
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {Object.entries(COLOMBIA_REGIONS).map(([regionName, deptIds]) => {
                            const availableRegionIds = items
                              .filter((it) => deptIds.includes(it.id))
                              .map((it) => it.id);
                            const isRegionActive =
                              availableRegionIds.length > 0 &&
                              selectedIds.size === availableRegionIds.length &&
                              availableRegionIds.every((id) => selectedIds.has(id));

                            return (
                              <button
                                key={regionName}
                                type="button"
                                onClick={() => {
                                  setSelectedIds(new Set(availableRegionIds));
                                  setWinner(null);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                                  isRegionActive ? 'btn-accent' : 'btn-secondary'
                                }`}
                              >
                                {regionName}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1">
                      {items.map((item) => {
                        const isSelected = selectedIds.has(item.id);
                        return (
                          <label
                            key={item.id}
                            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] border cursor-pointer select-none ${
                              isSelected
                                ? 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-primary)]'
                                : 'bg-transparent border-[var(--border-subtle)] text-[var(--text-muted)]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={isSpinning}
                              onChange={() => {
                                const next = new Set(selectedIds);
                                if (next.has(item.id)) next.delete(item.id);
                                else next.add(item.id);
                                setSelectedIds(next);
                                setWinner(null);
                              }}
                              className="w-3.5 h-3.5 rounded accent-[var(--color-accent)] cursor-pointer"
                            />
                            <span className="truncate">{item.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Rueda gráfica */}
            <div className="relative mx-auto my-3 w-[224px] h-[224px] flex items-center justify-center">
              <div
                className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 pointer-events-none"
                style={{ color: 'var(--color-accent)' }}
              >
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <polygon points="12,22 4,6 20,6" />
                </svg>
              </div>

              <div className="w-full h-full rounded-full p-2 bg-[var(--bg-surface-2)] border border-[var(--border-strong)] flex items-center justify-center">
                <div
                  className="w-full h-full rounded-full overflow-hidden relative"
                  style={{
                    transform: `rotate(${rotation}deg)`,
                    transition: isSpinning ? 'transform 3.6s cubic-bezier(0.15, 0.9, 0.25, 1)' : 'none'
                  }}
                >
                  <svg className="w-full h-full" viewBox="0 0 200 200">
                    {N >= 2 ? (
                      activeCandidates.map((item, i) => {
                        const startAngle = (i * anglePerSlice - 90) * (Math.PI / 180);
                        const endAngle = ((i + 1) * anglePerSlice - 90) * (Math.PI / 180);
                        const x1 = 100 + 100 * Math.cos(startAngle);
                        const y1 = 100 + 100 * Math.sin(startAngle);
                        const x2 = 100 + 100 * Math.cos(endAngle);
                        const y2 = 100 + 100 * Math.sin(endAngle);
                        const largeArcFlag = anglePerSlice > 180 ? 1 : 0;
                        const pathData = `M 100 100 L ${x1} ${y1} A 100 100 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;

                        let color = PASTEL_PALETTE[i % PASTEL_PALETTE.length];
                        if (i === N - 1 && color === PASTEL_PALETTE[0] && N > 1) {
                          color = PASTEL_PALETTE[1];
                        }

                        const midAngleDeg = i * anglePerSlice + anglePerSlice / 2;
                        const strokeW = N > 20 ? 0.75 : N > 12 ? 1 : 1.4;

                        return (
                          <g key={item.id + i}>
                            <path d={pathData} fill={color} stroke="var(--bg-surface)" strokeWidth={strokeW} />
                            <text
                              x={100}
                              y={getTextY(N)}
                              transform={`rotate(${midAngleDeg}, 100, 100)`}
                              textAnchor="middle"
                              dominantBaseline="central"
                              className={`${getTextClass(N)} pointer-events-none select-none`}
                            >
                              {getSliceText(item, N)}
                            </text>
                          </g>
                        );
                      })
                    ) : (
                      <g>
                        <circle cx="100" cy="100" r="100" fill="var(--bg-surface-hover)" />
                        <text
                          x="100"
                          y="100"
                          textAnchor="middle"
                          dominantBaseline="central"
                          className="text-[10px] font-semibold"
                          fill="var(--text-secondary)"
                        >
                          Elige al menos 2
                        </text>
                      </g>
                    )}
                  </svg>
                </div>

                <button
                  type="button"
                  onClick={handleSpin}
                  disabled={isSpinning || activeCandidates.length < 2}
                  className="absolute w-14 h-14 rounded-full bg-[var(--bg-surface)] border-2 border-[var(--color-accent)] shadow-lg flex flex-col items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 z-10 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Girar ruleta"
                >
                  <RotateCw
                    className={`w-4 h-4 text-accent-readable ${isSpinning ? 'animate-spin' : ''}`}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span className="font-mono-data text-[8px] font-semibold uppercase text-[var(--text-secondary)] mt-0.5">
                    {isSpinning ? '...' : 'Girar'}
                  </span>
                </button>
              </div>
            </div>

            {!winner ? (
              <div className="mt-4">
                {validationWarning ? (
                  <div className="p-3 rounded-xl text-xs font-medium bg-[var(--color-warning-tint)] text-[var(--color-warning)] border border-[var(--border-subtle)] flex items-center gap-2 text-left">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                    <span>{validationWarning}</span>
                  </div>
                ) : (
                  <button
                    id="spin-roulette-btn"
                    type="button"
                    onClick={handleSpin}
                    disabled={isSpinning || activeCandidates.length < 2}
                    className="btn-accent w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>{isSpinning ? 'Seleccionando destino…' : 'Girar ruleta'}</span>
                  </button>
                )}
              </div>
            ) : (
              <div
                id="roulette-winner-card"
                className="mt-4 p-4 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-strong)] space-y-2.5"
              >
                <div className="inline-flex items-center gap-1 font-mono-data text-[10px] font-semibold uppercase tracking-wider text-accent-readable">
                  <Award className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Destino seleccionado</span>
                </div>

                <div>
                  <h3 className="font-display text-2xl font-medium text-[var(--text-primary)]">
                    {winner.name}
                  </h3>
                  {winner.subtitle && (
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {mode === 'departments' ? `Capital: ${winner.subtitle}` : winner.subtitle}
                    </p>
                  )}
                </div>

                <div className="flex justify-center">
                  {winner.isVisited ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[var(--color-success-tint)] text-[var(--color-success)]">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      <span>Visitado</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[var(--color-warning-tint)] text-[var(--color-warning)]">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      <span>Pendiente por explorar</span>
                    </span>
                  )}
                </div>

                <div className="pt-1 flex flex-col gap-2">
                  <button
                    id="roulette-explore-winner-btn"
                    type="button"
                    onClick={() => {
                      onSelectWinner(winner.id);
                      onClose();
                    }}
                    className="btn-accent w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Compass className="w-4 h-4" aria-hidden="true" />
                    <span>Explorar {winner.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSpin}
                    className="btn-secondary w-full py-2 px-4 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Girar de nuevo</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
