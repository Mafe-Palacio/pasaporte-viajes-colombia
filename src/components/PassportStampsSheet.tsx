import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Compass, Crown, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import type { PassportMilestonesData } from '../types';

interface PassportStampsSheetProps {
  data: PassportMilestonesData | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onNavigateToDepartment?: (departmentId: string) => void;
  onMarkSeen?: (stampKeys: string[]) => void;
}

type StampFilter = 'all' | 'unlocked' | 'pending';

const TILT_CLASSES = [
  '-rotate-[1.8deg]',
  'rotate-[1.4deg]',
  '-rotate-[1.1deg]',
  'rotate-[1.9deg]',
  '-rotate-[0.9deg]',
  'rotate-[1.1deg]'
];

const CATEGORY_LABELS: Record<string, string> = {
  Municipalities: 'Municipios',
  Departments: 'Departamentos',
  DepartmentComplete: '100% Departamental',
  ThermalFloors: 'Pisos térmicos'
};

function formatStampDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
    .format(d)
    .replace(/\./g, '')
    .toUpperCase();
}

export const PassportStampsSheet: React.FC<PassportStampsSheetProps> = ({
  data,
  loading,
  error,
  onRefresh,
  onNavigateToDepartment,
  onMarkSeen
}) => {
  const [filter, setFilter] = useState<StampFilter>('all');

  const milestones = data?.milestones ?? [];
  const completedDepartments = data?.completedDepartments ?? [];

  const filteredMilestones = useMemo(() => {
    if (filter === 'unlocked') return milestones.filter((m) => m.unlocked);
    if (filter === 'pending') return milestones.filter((m) => !m.unlocked);
    return milestones;
  }, [milestones, filter]);

  const showCompletedDepartments = filter !== 'pending' && completedDepartments.length > 0;

  const unseenKeys = useMemo(() => {
    const keys: string[] = [];
    milestones.forEach((m) => {
      if (m.isNew) keys.push(m.stampKey);
    });
    completedDepartments.forEach((d) => {
      if (d.isNew) keys.push(d.stampKey);
    });
    return keys;
  }, [milestones, completedDepartments]);

  return (
    <section
      id="passport-stamps-sheet"
      aria-label="Hoja de sellos e hitos del pasaporte"
      className="rounded-3xl bg-[var(--passport-paper-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] p-5 sm:p-7 space-y-6 relative overflow-hidden"
    >
      {/* Marco interior sutil tipo hoja de pasaporte físico */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-dashed border-[var(--border-subtle)] opacity-70"
      />

      <div className="relative z-10 space-y-5">
        {/* Cabecera editorial + contador + filtros */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono-data text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                <Award className="w-3.5 h-3.5 text-accent-readable" aria-hidden="true" />
                República de Colombia · Hoja de Sellos
              </span>
              {data && (
                <span className="accent-feedback-badge px-2.5 py-0.5 rounded-full font-mono-data text-[11px] font-semibold">
                  {data.unlockedCount} / {data.totalCount} sellos estampados
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[var(--text-primary)] tracking-tight">
              Sellos e hitos del pasaporte
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Reconocimientos oficiales sincronizados con tu avance real por los municipios,
              departamentos y pisos térmicos de Colombia.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Filtrar sellos del pasaporte"
              className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
            >
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'unlocked', label: 'Desbloqueados' },
                  { id: 'pending', label: 'Por lograr' }
                ] as const
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'btn-accent'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {unseenKeys.length > 0 && onMarkSeen && (
              <button
                type="button"
                onClick={() => onMarkSeen(unseenKeys)}
                className="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                title="Marcar sellos nuevos como vistos"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-home)]" aria-hidden="true" />
                <span>Marcar vistos ({unseenKeys.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="btn-secondary p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
              aria-label="Actualizar sellos del pasaporte"
              title="Actualizar sellos"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Estado de carga / error */}
        {loading && !data ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
            <Loader2 className="w-4 h-4 animate-spin text-accent-readable" aria-hidden="true" />
            <span>Evaluando sellos de tu pasaporte…</span>
          </div>
        ) : error && !data ? (
          <div className="py-8 px-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center space-y-2">
            <p className="text-xs text-[var(--text-secondary)]">{error}</p>
            <button
              type="button"
              onClick={onRefresh}
              className="btn-secondary px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Sellos especiales de Departamentos 100% completos (vinotinto / dorado) */}
            {showCompletedDepartments && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Crown className="w-4 h-4 text-[#C9A45C]" aria-hidden="true" />
                  <h3 className="font-mono-data text-[11px] uppercase tracking-[0.12em] font-semibold text-[var(--text-secondary)]">
                    Departamentos completados al 100% ({completedDepartments.length})
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {completedDepartments.map((dept, idx) => (
                    <button
                      key={dept.stampKey}
                      type="button"
                      onClick={() => onNavigateToDepartment?.(dept.departmentId)}
                      className={`group text-left rounded-2xl p-4 border-2 border-dashed transition-all hover:rotate-0 hover:-translate-y-0.5 cursor-pointer ${
                        TILT_CLASSES[idx % TILT_CLASSES.length]
                      }`}
                      style={{
                        borderColor: '#C9A45C',
                        backgroundColor: 'rgba(127, 29, 29, 0.09)'
                      }}
                    >
                      <div
                        className="rounded-xl border p-3.5 space-y-2.5 h-full flex flex-col justify-between"
                        style={{ borderColor: 'rgba(201, 164, 92, 0.45)' }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-mono-data text-[10px] uppercase tracking-[0.14em] font-semibold"
                            style={{ color: '#A37A2D' }}
                          >
                            {dept.stampCode} · 100%
                          </span>
                          {dept.isNew && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#C9A45C] text-[#2D0C15]">
                              Nuevo
                            </span>
                          )}
                        </div>

                        <div>
                          <p className="font-display text-xl font-medium text-[var(--text-primary)] leading-snug">
                            {dept.departmentName}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                            {dept.totalMunicipalities} de {dept.totalMunicipalities} municipios
                            explorados
                          </p>
                        </div>

                        <div className="pt-2 border-t border-dashed border-[#C9A45C]/40 flex items-center justify-between font-mono-data text-[10px] text-[var(--text-muted)]">
                          <span>SELLO DEPARTAMENTAL</span>
                          <span>{formatStampDate(dept.unlockedAt)}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Cuadrícula de hitos globales del catálogo */}
            {filteredMilestones.length === 0 ? (
              <div className="py-10 px-4 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/50 text-center space-y-2">
                <Compass className="w-7 h-7 mx-auto text-[var(--text-muted)]" strokeWidth={1.5} />
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {filter === 'unlocked'
                    ? 'Aún no has desbloqueado sellos en esta categoría.'
                    : '¡Felicidades! Ya completaste todos los hitos disponibles.'}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Registra tus visitas a municipios de Colombia para ir estampando nuevos sellos.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredMilestones.map((item, idx) => {
                  const tilt = TILT_CLASSES[idx % TILT_CLASSES.length];
                  const categoryLabel = CATEGORY_LABELS[item.category] || item.category;

                  if (item.unlocked) {
                    return (
                      <article
                        key={item.code}
                        className={`rounded-2xl p-2 border-2 border-dashed transition-transform duration-200 hover:rotate-0 hover:-translate-y-0.5 ${tilt}`}
                        style={{
                          borderColor: 'var(--color-accent)',
                          backgroundColor: 'var(--color-accent-light)'
                        }}
                      >
                        <div
                          className="rounded-xl border p-3.5 h-full flex flex-col justify-between gap-3"
                          style={{ borderColor: 'var(--color-accent)' }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className="w-11 h-11 rounded-full border-2 border-dashed flex flex-col items-center justify-center flex-shrink-0 font-mono-data"
                                style={{
                                  borderColor: 'var(--color-accent)',
                                  color: 'var(--color-accent-text)'
                                }}
                              >
                                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                                <span className="text-[8px] font-bold leading-none mt-0.5">
                                  {item.target}
                                </span>
                              </div>
                              <div className="min-w-0">
                                <span className="font-mono-data text-[10px] uppercase tracking-[0.12em] text-accent-readable font-semibold block">
                                  {item.stampCode} · {categoryLabel}
                                </span>
                                <h3 className="font-display text-lg font-medium text-[var(--text-primary)] leading-tight truncate">
                                  {item.title}
                                </h3>
                              </div>
                            </div>

                            {item.isNew && (
                              <span className="btn-accent px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider flex-shrink-0">
                                Nuevo
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                            {item.subtitle}
                          </p>

                          <div
                            className="pt-2 border-t border-dashed flex items-center justify-between font-mono-data text-[10px] text-[var(--text-secondary)]"
                            style={{ borderColor: 'var(--color-accent)' }}
                          >
                            <span>
                              {item.current} / {item.target}
                            </span>
                            <span>{formatStampDate(item.unlockedAt)}</span>
                          </div>
                        </div>
                      </article>
                    );
                  }

                  // Sello pendiente en marca de agua tenue con barra de progreso
                  return (
                    <article
                      key={item.code}
                      className="rounded-2xl p-4 border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/55 flex flex-col justify-between gap-3 opacity-85 hover:opacity-100 transition-opacity"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-full border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-2)]/70 flex flex-col items-center justify-center flex-shrink-0 font-mono-data text-[var(--text-muted)]">
                          <span className="text-[11px] font-semibold leading-none">
                            {item.target}
                          </span>
                          <span className="text-[7px] uppercase tracking-wider mt-0.5">META</span>
                        </div>
                        <div className="min-w-0">
                          <span className="font-mono-data text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)] block">
                            {item.stampCode} · {categoryLabel}
                          </span>
                          <h3 className="font-display text-lg font-medium text-[var(--text-primary)]/80 leading-tight truncate">
                            {item.title}
                          </h3>
                        </div>
                      </div>

                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {item.subtitle}
                      </p>

                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between font-mono-data text-[10px] text-[var(--text-secondary)]">
                          <span>
                            {item.current} / {item.target}
                          </span>
                          <span>{item.progressPercent}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.max(item.current > 0 ? 6 : 0, item.progressPercent)}%`,
                              backgroundColor: 'var(--color-accent)'
                            }}
                          />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
