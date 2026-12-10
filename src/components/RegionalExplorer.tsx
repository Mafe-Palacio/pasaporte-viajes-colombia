import React, { useState, useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
import {
  Search,
  CheckCircle2,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  Dices,
  Home,
  MapPin,
  Map as MapIcon,
  LayoutGrid,
  Stamp,
  X
} from 'lucide-react';
import { Department, Municipality, TripEntry } from '../types';
import {
  DEPARTMENT_NATURAL_REGION,
  getMunicipalitiesForDepartment
} from '../data/colombiaData';
import {
  DEPT_ABBR,
  DestinationRouletteModal,
  RouletteItem
} from './DestinationRouletteModal';
import { PassportDesktopHeader, syncPassportVisitStats } from './AppNavbar';
import { PassportVisualCard } from './explorer/PassportVisualCard';

const HOME_MARKER_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

/** Sello circular punteado en el color de acento activo para municipios visitados o marcados como Casa */
const RegionalPassportInkStampIcon: React.FC<{ isHome: boolean }> = ({ isHome }) => (
  <div className="relative w-9 h-9 flex items-center justify-center flex-shrink-0">
    <svg
      viewBox="0 0 40 40"
      className="absolute inset-0 w-full h-full -rotate-6"
      aria-hidden="true"
    >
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

interface RegionalExplorerProps {
  department: Department;
  departments?: Department[];
  municipalities: Municipality[];
  trips?: TripEntry[];
  homeMunicipalityId?: string | null;
  userId?: string | null;
  userName?: string;
  onUpdateUserName?: (nextName: string) => void | Promise<void>;
  onBackToCountry: () => void;
  onSelectMunicipality: (municipalityId: string) => void;
  onSelectDepartment?: (deptId: string) => void;
  onNavigateToRecuerdos?: () => void;
  onNavigateToReportes?: () => void;
  onNavigateToPerfil?: () => void;
  onLogout?: () => void;
}

export const RegionalExplorer: React.FC<RegionalExplorerProps> = ({
  department,
  departments = [],
  municipalities,
  trips = [],
  homeMunicipalityId,
  userId,
  userName,
  onUpdateUserName,
  onBackToCountry,
  onSelectMunicipality,
  onNavigateToRecuerdos,
  onNavigateToReportes,
  onNavigateToPerfil,
  onLogout
}) => {
  const [filter, setFilter] = useState<'all' | 'visited' | 'pending'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'map' | 'grid'>('map');
  const [mapFailed, setMapFailed] = useState(false);
  const [isRouletteOpen, setIsRouletteOpen] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectMuniRef = useRef(onSelectMunicipality);
  onSelectMuniRef.current = onSelectMunicipality;

  const effectiveMunicipalities = useMemo(() => {
    if (municipalities && municipalities.length > 0) return municipalities;
    return getMunicipalitiesForDepartment(department.id);
  }, [municipalities, department.id]);

  const visitedCount = useMemo(
    () => effectiveMunicipalities.filter((m) => m.isVisited).length,
    [effectiveMunicipalities]
  );
  const totalCount = effectiveMunicipalities.length;
  const progressPercentage =
    totalCount > 0 ? Math.round((visitedCount / totalCount) * 100) : 0;

  const filteredMunicipalities = useMemo(() => {
    return effectiveMunicipalities.filter((m) => {
      const matchesSearch = m.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
      if (!matchesSearch) return false;
      if (filter === 'visited') return m.isVisited;
      if (filter === 'pending') return !m.isVisited;
      return true;
    });
  }, [effectiveMunicipalities, searchQuery, filter]);

  useEffect(() => {
    if (departments.length > 0) {
      syncPassportVisitStats(
        departments.filter((d) => d.isVisited).length,
        departments.length
      );
    }
  }, [departments]);

  const rouletteMunicipalities: RouletteItem[] = useMemo(
    () =>
      effectiveMunicipalities.map((m) => ({
        id: m.id,
        name: m.name,
        isVisited: m.isVisited,
        subtitle: department.name,
        code: m.code
      })),
    [effectiveMunicipalities, department.name]
  );

  const userPhotoByMuni = useMemo(() => {
    const map = new Map<string, string>();
    trips.forEach((t) => {
      if (!map.has(t.municipalityId) && t.photos?.length && t.photos[0]?.url) {
        map.set(t.municipalityId, t.photos[0].url);
      }
    });
    return map;
  }, [trips]);

  const visitCountByMuni = useMemo(() => {
    const map = new Map<string, number>();
    trips.forEach((t) => {
      map.set(t.municipalityId, (map.get(t.municipalityId) ?? 0) + 1);
    });
    return map;
  }, [trips]);

  const effectiveMunisRef = useRef(effectiveMunicipalities);
  effectiveMunisRef.current = effectiveMunicipalities;

  useEffect(() => {
    if (viewMode !== 'map' || mapFailed || !mapContainerRef.current) return;
    let resizeObserver: ResizeObserver | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    try {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      timer = setTimeout(() => {
        if (!mapInstanceRef.current && viewMode === 'map') {
          setMapFailed(true);
          setViewMode('grid');
        }
      }, 3500);

      const map = L.map(mapContainerRef.current, {
        center: [department.latitude, department.longitude],
        zoom: 10,
        minZoom: 7,
        maxZoom: 13,
        zoomControl: false,
        attributionControl: false
      });

      L.control.zoom({ position: 'bottomleft' }).addTo(map);
      mapInstanceRef.current = map;

      resizeObserver = new ResizeObserver(() => {
        mapInstanceRef.current?.invalidateSize();
      });
      resizeObserver.observe(mapContainerRef.current);

      setTimeout(() => {
        mapInstanceRef.current?.invalidateSize();
      }, 220);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(map);

      const validPoints = effectiveMunisRef.current
        .map((m) => [m.latitude ?? m.lat, m.longitude ?? m.lng])
        .filter((pt): pt is [number, number] => pt[0] !== undefined && pt[1] !== undefined);

      if (validPoints.length > 0) {
        try {
          map.fitBounds(L.latLngBounds(validPoints), { padding: [45, 45], maxZoom: 11 });
        } catch {
          map.setView([department.latitude, department.longitude], 9);
        }
      } else {
        map.setView([department.latitude, department.longitude], 9);
      }

      markersLayerRef.current = L.layerGroup().addTo(map);
      if (timer) clearTimeout(timer);
    } catch (err) {
      console.error('Error initializing Regional Leaflet map:', err);
      setMapFailed(true);
      setViewMode('grid');
    }

    return () => {
      if (timer) clearTimeout(timer);
      if (resizeObserver) resizeObserver.disconnect();
      markersLayerRef.current = null;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [department, viewMode, mapFailed]);

  useEffect(() => {
    const markersGroup = markersLayerRef.current;
    if (viewMode !== 'map' || mapFailed || !markersGroup) return;

    markersGroup.clearLayers();

    filteredMunicipalities.forEach((muni) => {
      const lat = muni.latitude ?? muni.lat;
      const lng = muni.longitude ?? muni.lng;
      if (lat === undefined || lng === undefined) return;

      const isMuniHome = Boolean(
        muni.isHome ||
          (homeMunicipalityId && (homeMunicipalityId === muni.id || homeMunicipalityId === muni.code))
      );
      const statusClass = isMuniHome ? 'home' : muni.isVisited ? 'visited' : 'pending';

      const customIcon = L.divIcon({
        className: 'custom-centroid-marker',
        html: `
          <div class="centroid-dot muni-dot ${statusClass}" id="muni-centroid-${muni.id}">
            ${isMuniHome ? HOME_MARKER_SVG : ''}
          </div>
        `,
        iconSize: isMuniHome ? [26, 26] : [18, 18],
        iconAnchor: isMuniHome ? [13, 13] : [9, 9]
      });

      const marker = L.marker([lat, lng], { icon: customIcon });
      marker.on('click', () => onSelectMuniRef.current(muni.id));

      marker.bindTooltip(
        `<div style="font-family:var(--font-sans);">
          <div style="font-weight:600;font-size:12px;">${muni.name}</div>
          <div style="font-size:11px;margin-top:2px;color:${
            isMuniHome
              ? 'var(--color-home)'
              : muni.isVisited
                ? 'var(--color-accent-readable)'
                : 'var(--text-muted)'
          };">
            ${isMuniHome ? 'Casa / Residencia' : muni.isVisited ? 'Visitado' : 'Pendiente'} · Ver bitácora
          </div>
        </div>`,
        { direction: 'top', offset: [0, isMuniHome ? -14 : -10] }
      );

      markersGroup.addLayer(marker);
    });
  }, [filteredMunicipalities, homeMunicipalityId, viewMode, mapFailed, department.id]);

  const effectiveViewMode = mapFailed ? 'grid' : viewMode;

  return (
    <div className="min-h-screen md:h-screen w-full md:overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      {/* Cabecera unificada idéntica al Explorador Nacional */}
      <PassportDesktopHeader
        activeTab="explorador"
        eyebrowLabel="Colombia / Departamento"
        sectionTitle={department.name}
        visitedCount={visitedCount}
        totalCount={totalCount}
        onBack={onBackToCountry}
        backTitle="Volver al Explorador Nacional"
        onSelectExplorador={onBackToCountry}
        onSelectRecuerdos={onNavigateToRecuerdos}
        onSelectReportes={onNavigateToReportes}
        onSelectPerfil={onNavigateToPerfil}
        onLogout={onLogout}
        userId={userId}
        userName={userName}
        onUpdateUserName={onUpdateUserName}
      />

      {/* Área Principal Unificada (misma anatomía exacta que CountryExplorer) */}
      <div className="flex-1 min-h-0 px-3 sm:px-5 lg:px-6 pt-3 sm:pt-4 pb-24 md:pb-5 flex flex-col md:flex-row gap-4">
        {/* Lienzo izquierdo: Mapa interactivo o Cuadrícula fotográfica */}
        <section
          aria-label={
            effectiveViewMode === 'map'
              ? `Mapa de ${department.name}`
              : `Cuadrícula de municipios de ${department.name}`
          }
          className={`flex-1 min-h-0 surface-card overflow-hidden relative flex flex-col ${
            effectiveViewMode === 'map'
              ? 'h-[340px] sm:h-[400px] md:h-full'
              : 'min-h-[420px] md:h-full'
          }`}
        >
          {/* Selector flotante [ Mapa | Cuadrícula ] en la esquina superior izquierda (visible en Mapa y Cuadrícula) */}
          <div className="absolute top-4 left-4 z-30 pointer-events-auto">
            <div
              role="group"
              aria-label="Cambiar entre vista de mapa y vista de cuadrícula"
              className="inline-flex items-center p-1 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-sm"
            >
              <button
                id="header-view-mode-map-btn"
                type="button"
                aria-pressed={effectiveViewMode === 'map'}
                onClick={() => {
                  setMapFailed(false);
                  setViewMode('map');
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                  effectiveViewMode === 'map'
                    ? 'bg-[var(--color-accent-light)] text-[var(--text-primary)] border border-[var(--color-accent)]/60 shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <MapIcon
                  className={`w-3.5 h-3.5 ${effectiveViewMode === 'map' ? 'text-accent-readable' : ''}`}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <span>Mapa</span>
              </button>

              <button
                id="header-view-mode-grid-btn"
                type="button"
                aria-pressed={effectiveViewMode === 'grid'}
                onClick={() => {
                  setMapFailed(false);
                  setViewMode('grid');
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                  effectiveViewMode === 'grid'
                    ? 'bg-[var(--color-accent-light)] text-[var(--text-primary)] border border-[var(--color-accent)]/60 shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <LayoutGrid
                  className={`w-3.5 h-3.5 ${effectiveViewMode === 'grid' ? 'text-accent-readable' : ''}`}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <span>Cuadrícula</span>
              </button>
            </div>
          </div>

          {effectiveViewMode === 'map' ? (
            <>
              <div
                id="department-leaflet-map"
                ref={mapContainerRef}
                className="w-full h-full z-10 map-pastel-filter"
              />
              <div className="absolute bottom-3 left-14 right-3 sm:right-auto w-fit z-20 bg-[var(--bg-surface)]/95 backdrop-blur-md px-3.5 py-2 rounded-full border border-[var(--border-subtle)] shadow-md flex flex-wrap items-center gap-3.5 text-xs pointer-events-none">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-3.5 h-3.5 rounded-full inline-block flex-shrink-0 transition-colors duration-150"
                    style={{
                      backgroundColor: 'var(--color-accent-fill, var(--color-accent))',
                      border: '1.5px solid var(--color-accent-hover, var(--color-accent))'
                    }}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-[var(--text-secondary)]">Visitado</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-3.5 h-3.5 rounded-full inline-block flex-shrink-0 transition-colors duration-150"
                    style={{
                      backgroundColor: '#FFFFFF',
                      border: '2.5px solid var(--color-accent-fill, var(--color-accent))'
                    }}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-[var(--text-secondary)]">Pendiente</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Home className="w-3.5 h-3.5 text-[var(--color-home)] flex-shrink-0" aria-hidden="true" />
                  <span className="font-medium text-[var(--text-secondary)]">Casa</span>
                </div>
              </div>
            </>
          ) : (
            <div className="w-full h-full overflow-y-auto px-4 sm:px-6 pt-16 pb-6 bg-[var(--bg-canvas)]">
              {mapFailed && (
                <div className="mb-5 p-3.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-[var(--color-warning)]">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                    <span>No se pudo cargar el mapa. Mostrando cuadrícula de municipios.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMapFailed(false);
                      setViewMode('map');
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-accent-readable hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reintentar mapa</span>
                  </button>
                </div>
              )}

              <div className="flex items-baseline justify-between gap-2 pb-3 mb-5 border-b border-[var(--border-subtle)]">
                <h2 className="font-editorial text-xl text-[var(--text-primary)] tracking-wide">
                  Municipios de {department.name}
                </h2>
                <span className="font-mono-data text-xs font-medium text-[var(--text-muted)]">
                  {filteredMunicipalities.length} de {totalCount}
                </span>
              </div>

              {filteredMunicipalities.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {filteredMunicipalities.map((muni) => {
                    const isHome = Boolean(
                      muni.isHome ||
                        (homeMunicipalityId &&
                          (homeMunicipalityId === muni.id || homeMunicipalityId === muni.code))
                    );
                    const userPhotoUrl =
                      userPhotoByMuni.get(muni.id) ??
                      muni.trips?.find((t) => t.photos?.length)?.photos[0]?.url;
                    const visitCount = visitCountByMuni.get(muni.id) ?? muni.trips?.length ?? 0;
                    const visitLabel =
                      visitCount === 0
                        ? 'Sin visitas'
                        : visitCount === 1
                          ? '1 visita'
                          : `${visitCount} visitas`;
                    const deptRegion = DEPARTMENT_NATURAL_REGION[department.id];
                    const muniTags =
                      muni.tags && muni.tags.length > 0
                        ? muni.tags.slice(0, 2)
                        : [deptRegion ? `Región ${deptRegion}` : '', department.name].filter(Boolean);

                    return (
                      <PassportVisualCard
                        key={muni.id}
                        entityId={muni.id}
                        title={muni.name}
                        imageQueryName={muni.name}
                        departmentContext={department.name}
                        userPhotoUrl={userPhotoUrl}
                        description={muni.description}
                        countLabel={visitLabel}
                        tags={muniTags}
                        isVisited={muni.isVisited}
                        isHome={isHome}
                        ctaLabel="Ver Bitácora"
                        onSelect={() => onSelectMunicipality(muni.id)}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="py-12 px-4 text-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-2)]/50">
                  <MapPin className="w-7 h-7 text-[var(--text-muted)] mx-auto mb-2" strokeWidth={1.5} />
                  <p className="text-sm font-medium text-[var(--text-secondary)]">
                    No se encontraron municipios con ese criterio en {department.name}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setFilter('all');
                    }}
                    className="mt-3 text-xs font-semibold text-accent-readable hover:underline cursor-pointer"
                  >
                    Limpiar búsqueda y filtros
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Panel Lateral Derecho: Pasaporte Físico Abierto (Pasta de Cuero #2D0C15 + Hoja #F4EFE6) */}
        <aside
          aria-label={`Municipios de ${department.name}`}
          className="w-full md:w-[365px] lg:w-[410px] xl:w-[430px] flex-shrink-0 md:h-full passport-hardcover-frame rounded-r-[26px] rounded-l-[10px] p-[9px] pl-[7px] flex flex-col"
        >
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
                  {DEPT_ABBR[department.id] ?? 'COL'}
                </span>
              </div>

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
                  id="search-regional-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Buscar municipio de ${department.name}...`}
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
                id="regional-roulette-sidebar-btn"
                type="button"
                onClick={() => setIsRouletteOpen(true)}
                className="passport-vintage-stamp-btn h-[36px] px-3.5 rounded-lg flex items-center gap-1.5 text-[11.5px] font-semibold tracking-wide cursor-pointer whitespace-nowrap flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
                title={`Ruleta de municipios en ${department.name}`}
              >
                <Dices className="w-3.5 h-3.5 flex-shrink-0 text-[#F4DFC8]" strokeWidth={1.9} aria-hidden="true" />
                <span>¿A dónde ir?</span>
              </button>
            </div>

            {/* 3. Bloque sutil de progreso departamental en crema (#FAF7F2) */}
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
                      Municipios visitados en {department.name}
                    </p>
                  </div>

                  <span className="font-mono-data text-xs font-semibold px-2.5 py-0.5 rounded-full accent-feedback-badge">
                    {progressPercentage}%
                  </span>
                </div>

                <div className="w-full h-1.5 rounded-full bg-[var(--passport-paper-border)]/55 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${progressPercentage}%`,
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
                aria-label="Filtrar municipios"
                className="flex items-center justify-between gap-2 border-b border-[var(--passport-ink)]/15"
              >
                {(
                  [
                    { id: 'all', label: `Todos (${totalCount})` },
                    { id: 'visited', label: `Visitados (${visitedCount})` },
                    { id: 'pending', label: `Pend. (${totalCount - visitedCount})` }
                  ] as const
                ).map((tab) => {
                  const active = filter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`filter-${tab.id}-btn`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilter(tab.id)}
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

            {/* 5. Lista editorial de municipios (filas limpias separadas por líneas punteadas finas) */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-1 max-h-[440px] md:max-h-none">
              {filteredMunicipalities.length > 0 ? (
                filteredMunicipalities.map((muni) => {
                  const isMuniHome = Boolean(
                    muni.isHome ||
                      (homeMunicipalityId &&
                        (homeMunicipalityId === muni.id || homeMunicipalityId === muni.code))
                  );
                  const visitCount = visitCountByMuni.get(muni.id) ?? muni.trips?.length ?? 0;

                  return (
                    <button
                      key={muni.id}
                      type="button"
                      onClick={() => onSelectMunicipality(muni.id)}
                      className="w-full py-3 px-1.5 -mx-1.5 rounded-lg border-b border-dashed border-[var(--passport-ink)]/15 last:border-b-0 hover:bg-[var(--passport-ink)]/[0.035] transition-colors cursor-pointer flex items-center justify-between gap-2.5 text-left group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isMuniHome || muni.isVisited ? (
                          <RegionalPassportInkStampIcon isHome={isMuniHome} />
                        ) : (
                          <div className="w-9 h-9 flex items-center justify-center flex-shrink-0 text-[var(--passport-ink)]/60 group-hover:text-[var(--passport-ink)] transition-colors">
                            <MapPin className="w-[18px] h-[18px]" strokeWidth={1.65} aria-hidden="true" />
                          </div>
                        )}

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13.5px] font-semibold text-[var(--passport-ink)] group-hover:text-accent-readable truncate transition-colors">
                              {muni.name}
                            </span>
                            {isMuniHome && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full home-badge flex-shrink-0 leading-none">
                                Casa
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] font-mono-data mt-0.5">
                            {visitCount > 0
                              ? `${visitCount} ${visitCount === 1 ? 'visita' : 'visitas'}`
                              : isMuniHome
                                ? 'Residencia'
                                : 'Pendiente'}
                          </p>
                        </div>
                      </div>

                      <ChevronRight
                        className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--passport-ink)] group-hover:translate-x-0.5 transition-all flex-shrink-0"
                        strokeWidth={1.85}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })
              ) : (
                <div className="py-10 px-4 text-center">
                  <MapPin className="w-6 h-6 text-[var(--text-muted)] mx-auto mb-2" strokeWidth={1.5} />
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    No se encontraron municipios con ese criterio.
                  </p>
                  {(searchQuery || filter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setFilter('all');
                      }}
                      className="mt-2.5 text-xs font-semibold text-accent-readable hover:underline cursor-pointer"
                    >
                      Limpiar filtros
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      <DestinationRouletteModal
        isOpen={isRouletteOpen}
        onClose={() => setIsRouletteOpen(false)}
        mode="municipalities"
        title={`Ruleta de ${department.name}`}
        items={rouletteMunicipalities}
        onSelectWinner={(muniId) => onSelectMunicipality(muniId)}
      />
    </div>
  );
};
