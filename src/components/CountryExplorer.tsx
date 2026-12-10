import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  Dices,
  ChevronRight,
  Home,
  Map as MapIcon,
  LayoutGrid,
  X,
  Stamp
} from 'lucide-react';
import { Department } from '../types';
import { DEPARTMENT_NATURAL_REGION } from '../data/colombiaData';
import { DestinationRouletteModal } from './DestinationRouletteModal';
import { PassportDesktopHeader, syncPassportVisitStats } from './AppNavbar';
import { ColombiaInteractiveSvgMap } from './explorer/ColombiaInteractiveSvgMap';
import { PassportVisualCard } from './explorer/PassportVisualCard';

interface CountryExplorerProps {
  departments: Department[];
  homeDepartmentId?: string | null;
  userId?: string | null;
  userName?: string;
  onUpdateUserName?: (nextName: string) => void | Promise<void>;
  onSelectDepartment: (deptId: string) => void;
  onNavigateToRecuerdos?: () => void;
  onNavigateToReportes?: () => void;
  onNavigateToPerfil?: () => void;
  onLogout?: () => void;
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Sello de tinta circular/ondulado para departamentos visitados o casa en la hoja del pasaporte */
const PassportInkStampIcon: React.FC<{ isHome: boolean }> = ({ isHome }) => (
  <div className="relative w-9 h-9 flex items-center justify-center flex-shrink-0">
    <svg
      viewBox="0 0 40 40"
      className="absolute inset-0 w-full h-full -rotate-6"
      aria-hidden="true"
    >
      {/* Borde ondulado tipo sello postal / sello de migración */}
      <circle
        cx="20"
        cy="20"
        r="17.5"
        fill="var(--color-accent-light)"
        stroke="var(--color-accent)"
        strokeWidth="1.5"
        strokeDasharray="3.2 2.1"
      />
      <circle
        cx="20"
        cy="20"
        r="14.2"
        fill="none"
        stroke={isHome ? 'var(--color-home)' : 'var(--color-accent-readable)'}
        strokeOpacity="0.65"
        strokeWidth="0.9"
      />
    </svg>
    {isHome ? (
      <Home
        className="relative w-3.5 h-3.5 text-[var(--color-home)]"
        strokeWidth={2.1}
        aria-hidden="true"
      />
    ) : (
      <MapPin
        className="relative w-3.5 h-3.5 text-accent-readable"
        strokeWidth={2.1}
        aria-hidden="true"
      />
    )}
  </div>
);

export const CountryExplorer: React.FC<CountryExplorerProps> = ({
  departments,
  homeDepartmentId,
  userId,
  userName,
  onUpdateUserName,
  onSelectDepartment,
  onNavigateToRecuerdos,
  onNavigateToReportes,
  onNavigateToPerfil,
  onLogout
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'visited' | 'pending'>('all');
  const [viewMode, setViewMode] = useState<'map' | 'grid'>('map');
  const [isRouletteOpen, setIsRouletteOpen] = useState(false);
  const [listHoveredDeptId, setListHoveredDeptId] = useState<string | null>(null);

  const visitedCount = useMemo(
    () => departments.filter((d) => d.isVisited || d.visitedMunicipalities > 0).length,
    [departments]
  );
  const totalCount = departments.length;
  const pendingCount = Math.max(0, totalCount - visitedCount);
  const progressPct = totalCount > 0 ? Math.round((visitedCount / totalCount) * 100) : 0;

  useEffect(() => {
    syncPassportVisitStats(visitedCount, totalCount);
  }, [visitedCount, totalCount]);

  const displayedDepartments = useMemo(() => {
    const query = normalizeSearch(searchQuery);
    return departments.filter((d) => {
      const matchesQuery =
        !query ||
        normalizeSearch(d.name).includes(query) ||
        normalizeSearch(d.capital).includes(query);
      if (!matchesQuery) return false;
      const isDeptVisited = d.isVisited || d.visitedMunicipalities > 0;
      if (filterTab === 'visited') return isDeptVisited;
      if (filterTab === 'pending') return !isDeptVisited;
      return true;
    });
  }, [departments, searchQuery, filterTab]);

  const displayedDeptIds = useMemo(
    () => new Set(displayedDepartments.map((d) => d.id)),
    [displayedDepartments]
  );

  return (
    <div className="min-h-screen md:h-screen w-full md:overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col transition-colors duration-200">
      {/* 1. Barra de navegación superior editorial (#F8F4ED con borde fino #E5DDD0) */}
      <PassportDesktopHeader
        activeTab="explorador"
        sectionTitle="Explorador Nacional"
        visitedCount={visitedCount}
        totalCount={totalCount}
        visitedSuffix="visitados"
        editableSubtitle
        onSelectExplorador={() => {}}
        onSelectRecuerdos={onNavigateToRecuerdos}
        onSelectReportes={onNavigateToReportes}
        onSelectPerfil={onNavigateToPerfil}
        onLogout={onLogout}
        userId={userId}
        userName={userName}
        onUpdateUserName={onUpdateUserName}
      />

      {/* 2. Layout principal de 2 columnas (mismas proporciones exactas que RegionalExplorer para cero saltos) */}
      <div className="flex-1 min-h-0 px-3 sm:px-5 lg:px-6 pt-3 sm:pt-4 pb-24 md:pb-5 flex flex-col md:flex-row gap-4">
        {/* ═══ COLUMNA IZQUIERDA (flex-1): Mapa Cartográfico Beige de Colombia o Cuadrícula ═══ */}
        <section
          aria-label={viewMode === 'map' ? 'Mapa cartográfico de Colombia' : 'Cuadrícula de departamentos'}
          className={`relative flex-1 min-h-0 rounded-[22px] border border-[var(--border-subtle)] bg-[var(--map-canvas)] shadow-[0_10px_28px_-18px_rgba(44,30,27,0.22)] overflow-hidden flex flex-col ${
            viewMode === 'map' ? 'h-[340px] sm:h-[400px] md:h-full' : 'min-h-[420px] md:h-full'
          }`}
        >
          {/* Control flotante arriba a la izquierda en crema (#FDFBF7): [ Mapa | Cuadrícula ] */}
          <div className="absolute top-4 left-4 z-20 pointer-events-auto">
            <div
              role="group"
              aria-label="Cambiar entre vista de mapa y vista de cuadrícula"
              className="inline-flex items-center p-1 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-sm"
            >
              <button
                id="header-view-mode-map-btn"
                type="button"
                aria-pressed={viewMode === 'map'}
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                  viewMode === 'map'
                    ? 'bg-[var(--color-accent-light)] text-[var(--text-primary)] border border-[var(--color-accent)]/60 shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <MapIcon
                  className={`w-3.5 h-3.5 ${viewMode === 'map' ? 'text-accent-readable' : ''}`}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <span>Mapa</span>
              </button>

              <button
                id="header-view-mode-grid-btn"
                type="button"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                  viewMode === 'grid'
                    ? 'bg-[var(--color-accent-light)] text-[var(--text-primary)] border border-[var(--color-accent)]/60 shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <LayoutGrid
                  className={`w-3.5 h-3.5 ${viewMode === 'grid' ? 'text-accent-readable' : ''}`}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <span>Cuadrícula</span>
              </button>
            </div>
          </div>

          {viewMode === 'map' ? (
            <ColombiaInteractiveSvgMap
              departments={departments}
              displayedDeptIds={displayedDeptIds}
              homeDepartmentId={homeDepartmentId}
              externalHighlightedDeptId={listHoveredDeptId}
              onSelectDepartment={onSelectDepartment}
            />
          ) : (
            <div className="w-full h-full overflow-y-auto px-4 sm:px-6 pt-16 pb-6 bg-[var(--bg-canvas)]">
              <div className="flex items-baseline justify-between gap-2 pb-3 mb-5 border-b border-[var(--border-subtle)]">
                <h2 className="font-editorial text-xl text-[var(--text-primary)] tracking-wide">
                  Departamentos de Colombia
                </h2>
                <span className="font-mono-data text-xs font-medium text-[var(--text-muted)]">
                  {displayedDepartments.length} de {totalCount}
                </span>
              </div>

              {displayedDepartments.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {displayedDepartments.map((dept) => {
                    const isHomeDept = homeDepartmentId === dept.id;
                    const isVisited = dept.isVisited || dept.visitedMunicipalities > 0;
                    const region = DEPARTMENT_NATURAL_REGION[dept.id];
                    const tags = [
                      region ? `Región ${region}` : 'Colombia',
                      dept.capital
                    ].filter(Boolean);

                    return (
                      <PassportVisualCard
                        key={dept.id}
                        entityId={`dept-${dept.id}`}
                        title={dept.name}
                        imageQueryName={dept.capital}
                        departmentContext={dept.name}
                        description={
                          dept.description ||
                          `Capital: ${dept.capital}. Explora sus ${dept.totalMunicipalities} municipios.`
                        }
                        countLabel={`${dept.visitedMunicipalities}/${dept.totalMunicipalities}`}
                        tags={tags}
                        isVisited={isVisited}
                        isHome={isHomeDept}
                        ctaLabel="Explorar"
                        onSelect={() => onSelectDepartment(dept.id)}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/60">
                  <MapPin className="w-7 h-7 text-[var(--text-muted)] mx-auto mb-2" strokeWidth={1.6} />
                  <p className="text-sm font-semibold text-[var(--text-secondary)]">
                    No se encontraron departamentos con ese criterio.
                  </p>
                  {(searchQuery || filterTab !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setFilterTab('all');
                      }}
                      className="mt-3 text-xs font-bold text-accent-readable hover:underline cursor-pointer"
                    >
                      Limpiar filtros
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* ═══ COLUMNA DERECHA: Pasaporte Físico Abierto (mismo ancho exacto que RegionalExplorer) ═══ */}
        <aside
          aria-label="Pasaporte físico abierto de departamentos"
          className="w-full md:w-[365px] lg:w-[410px] xl:w-[430px] flex-shrink-0 md:h-full passport-hardcover-frame rounded-r-[26px] rounded-l-[10px] p-[9px] pl-[7px] flex flex-col"
        >
          {/* Hoja interior de papel beige/crema (#F4EFE6) con sombra del pliegue izquierdo */}
          <div className="relative z-10 flex-1 min-h-0 passport-open-sheet rounded-r-[18px] rounded-l-[4px] flex flex-col overflow-hidden text-[var(--passport-ink)]">
            {/* 1. Encabezado impreso sobre el papel + doble línea horizontal (#3B2428) */}
            <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3 flex-shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <Stamp
                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--passport-rule)] opacity-85 flex-shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="font-editorial text-[10.5px] sm:text-[12.5px] uppercase tracking-[0.09em] sm:tracking-[0.15em] text-[var(--passport-ink)] whitespace-nowrap">
                    Pasaporte de Viajes • Registro
                  </span>
                </div>
                <span className="font-editorial text-[11.5px] sm:text-[13px] uppercase tracking-[0.16em] sm:tracking-[0.2em] text-[var(--passport-rule)] flex-shrink-0">
                  COL
                </span>
              </div>

              {/* Doble línea horizontal fina editorial */}
              <div className="mt-2.5 border-t border-[var(--passport-rule)]/70 pt-[2.5px]">
                <div className="border-t border-[var(--passport-rule)]/40" />
              </div>
            </div>

            {/* 2. Buscador integrado al papel + Botón Ruleta estilo sello vintage vinotinto (#5B2834) */}
            <div className="px-4 sm:px-6 pb-3.5 flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <input
                  id="search-department-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar departamento o capital..."
                  className="w-full rounded-full pl-9 pr-8 py-2 text-xs font-medium bg-[var(--passport-paper-card)] text-[var(--passport-ink)] placeholder:text-[var(--text-muted)] border border-[var(--passport-paper-border)] focus:outline-none focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent-light)] transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Limpiar búsqueda"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--passport-ink)] cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>

              <button
                id="country-roulette-trigger-btn"
                type="button"
                onClick={() => setIsRouletteOpen(true)}
                className="passport-vintage-stamp-btn h-[36px] px-3.5 rounded-lg flex items-center gap-1.5 text-[11.5px] font-semibold tracking-wide cursor-pointer whitespace-nowrap flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
                title="Girar ruleta para elegir tu próximo destino"
              >
                <Dices className="w-3.5 h-3.5 flex-shrink-0 text-[#F4DFC8]" strokeWidth={1.9} aria-hidden="true" />
                <span>¿A dónde ir?</span>
              </button>
            </div>

            {/* 3. Bloque sutil de progreso en crema más claro (#FAF7F2) */}
            <div className="px-4 sm:px-6 pb-3.5 flex-shrink-0">
              <div className="px-4 py-3 rounded-xl bg-[var(--passport-paper-card)] border border-[var(--passport-paper-border)]/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono-data text-2xl font-semibold text-[var(--passport-ink)] leading-none">
                        {visitedCount}
                      </span>
                      <span className="font-mono-data text-sm font-normal text-[var(--text-muted)]">
                        / {totalCount}
                      </span>
                    </div>
                    <p className="text-[11.5px] font-medium text-[var(--text-secondary)] mt-1">
                      Departamentos explorados
                    </p>
                  </div>

                  <span className="font-mono-data text-xs font-semibold px-2.5 py-0.5 rounded-full accent-feedback-badge">
                    {progressPct}%
                  </span>
                </div>

                <div className="w-full h-1.5 rounded-full bg-[var(--passport-paper-border)]/55 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${progressPct}%`,
                      backgroundColor: 'var(--color-accent-fill, var(--color-accent))'
                    }}
                  />
                </div>
              </div>
            </div>

            {/* 4. Pestañas de filtro editoriales sobre línea base fina con subrayado oscuro (#2C1E1B) */}
            <div className="px-4 sm:px-6 flex-shrink-0">
              <div
                role="group"
                aria-label="Filtrar departamentos por estado"
                className="flex items-center justify-between gap-2 border-b border-[var(--passport-ink)]/15"
              >
                {(
                  [
                    { id: 'all', label: `Todos (${totalCount})` },
                    { id: 'visited', label: `Visitados (${visitedCount})` },
                    { id: 'pending', label: `Pendientes (${pendingCount})` }
                  ] as const
                ).map((tab) => {
                  const active = filterTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`country-filter-${tab.id}-btn`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilterTab(tab.id)}
                      className={`relative pb-2.5 pt-0.5 px-0.5 sm:px-1 text-[11.5px] sm:text-xs transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                        active
                          ? 'font-bold text-[var(--passport-ink)] border-b-2 border-[var(--passport-ink)] -mb-[1px]'
                          : 'font-medium text-[var(--text-muted)] hover:text-[var(--passport-ink)] border-b-2 border-transparent -mb-[1px]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. Lista editorial de departamentos (filas limpias separadas solo por líneas punteadas finas) */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-1 max-h-[440px] md:max-h-none">
              {displayedDepartments.map((dept) => {
                const isHomeDept = homeDepartmentId === dept.id;
                const isVisited = dept.isVisited || dept.visitedMunicipalities > 0;

                return (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => onSelectDepartment(dept.id)}
                    onMouseEnter={() => setListHoveredDeptId(dept.id)}
                    onMouseLeave={() =>
                      setListHoveredDeptId((prev) => (prev === dept.id ? null : prev))
                    }
                    className="w-full py-3 px-1.5 -mx-1.5 rounded-lg border-b border-dashed border-[var(--passport-ink)]/15 last:border-b-0 hover:bg-[var(--passport-ink)]/[0.035] transition-colors cursor-pointer flex items-center gap-3 text-left group"
                  >
                    {/* Visitados/Casa: sello de tinta circular/ondulado en acento; Pendientes: pin minimalista en contorno oscuro */}
                    {isHomeDept || isVisited ? (
                      <PassportInkStampIcon isHome={isHomeDept} />
                    ) : (
                      <div className="w-9 h-9 flex items-center justify-center flex-shrink-0 text-[var(--passport-ink)]/60 group-hover:text-[var(--passport-ink)] transition-colors">
                        <MapPin className="w-[18px] h-[18px]" strokeWidth={1.65} aria-hidden="true" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold text-[var(--passport-ink)] group-hover:text-accent-readable truncate transition-colors">
                          {dept.name}
                        </span>
                        <span className="font-mono-data text-[11px] font-medium text-[var(--text-secondary)] flex-shrink-0">
                          {dept.visitedMunicipalities}/{dept.totalMunicipalities}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="text-[11.5px] text-[var(--text-muted)] truncate">
                          {dept.capital}
                        </span>
                        <div className="w-16 h-1 rounded-full bg-[var(--passport-paper-border)]/75 overflow-hidden flex-shrink-0">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${dept.progressPercentage}%`,
                              backgroundColor: 'var(--color-accent-fill, var(--color-accent))'
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <ChevronRight
                      className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--passport-ink)] group-hover:translate-x-0.5 transition-all flex-shrink-0"
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}

              {displayedDepartments.length === 0 && (
                <div className="py-10 px-4 text-center">
                  <MapPin className="w-6 h-6 text-[var(--text-muted)] mx-auto mb-2" strokeWidth={1.5} />
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    {searchQuery.trim()
                      ? `Sin resultados para "${searchQuery}".`
                      : filterTab === 'visited'
                        ? 'Aún no tienes departamentos visitados.'
                        : 'No hay departamentos en este filtro.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setFilterTab('all');
                    }}
                    className="mt-2.5 text-xs font-semibold text-accent-readable hover:underline cursor-pointer"
                  >
                    Ver todos los departamentos
                  </button>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      <DestinationRouletteModal
        isOpen={isRouletteOpen}
        onClose={() => setIsRouletteOpen(false)}
        mode="departments"
        items={departments.map((d) => ({
          id: d.id,
          name: d.name,
          isVisited: d.isVisited,
          subtitle: d.capital,
          totalMunicipalities: d.totalMunicipalities
        }))}
        onSelectWinner={(id) => onSelectDepartment(id)}
      />
    </div>
  );
};
