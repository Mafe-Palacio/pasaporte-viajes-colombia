import React, { useState, useMemo, useEffect } from 'react';
import {
  MapPin,
  Calendar,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  Compass,
  BookOpen,
  Share2,
  Check,
  Star,
  Camera,
  Plus,
  Images
} from 'lucide-react';
import { TripEntry, Municipality, Department } from '../types';
import { CameraDoodle } from './summaryIcons';

export interface MemoryPhotoItem {
  id: string;
  tripId: string;
  tripLabel: string;
  url: string;
  title: string;
  caption: string;
  tripDate: string;
  municipalityId: string;
  municipalityName: string;
  departmentName: string;
  rating: number;
}

interface TripMemoryGroup {
  tripId: string;
  tripLabel: string;
  tripDate: string;
  municipalityId: string;
  municipalityName: string;
  departmentName: string;
  rating: number;
  summary: string;
  photos: MemoryPhotoItem[];
}

interface MemoriesWallProps {
  trips: TripEntry[];
  municipalities: Municipality[];
  departments: Department[];
  userName?: string;
  onNavigateToMunicipality: (municipalityId: string) => void;
  onNavigateToMap: () => void;
}

export const MemoriesWall: React.FC<MemoriesWallProps> = ({
  trips,
  userName,
  onNavigateToMunicipality,
  onNavigateToMap
}) => {
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>('todos');
  const [selectedTripFilter, setSelectedTripFilter] = useState<string>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeGalleryTripId, setActiveGalleryTripId] = useState<string | null>(null);
  const [activeLightboxId, setActiveLightboxId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Agrupar fotos por viaje (un bloque por visita según RF-14)
  const tripGroups: TripMemoryGroup[] = useMemo(() => {
    const groups: TripMemoryGroup[] = [];
    const seenUrls = new Set<string>();

    trips.forEach((trip) => {
      if (!trip.photos || trip.photos.length === 0) return;

      const uniquePhotos: MemoryPhotoItem[] = [];
      trip.photos.forEach((photo, idx) => {
        if (!photo.url || seenUrls.has(photo.url)) return;
        seenUrls.add(photo.url);
        uniquePhotos.push({
          id: photo.id || `${trip.id}-photo-${idx}`,
          tripId: trip.id,
          tripLabel: trip.label || `Visita a ${trip.municipalityName}`,
          url: photo.url,
          title: photo.title || '',
          caption: photo.caption || '',
          tripDate: photo.uploadedAt || trip.tripDate,
          municipalityId: trip.municipalityId,
          municipalityName: trip.municipalityName,
          departmentName: trip.departmentName,
          rating: trip.rating || 5
        });
      });

      if (uniquePhotos.length > 0) {
        groups.push({
          tripId: trip.id,
          tripLabel: trip.label || `Visita a ${trip.municipalityName}`,
          tripDate: trip.tripDate,
          municipalityId: trip.municipalityId,
          municipalityName: trip.municipalityName,
          departmentName: trip.departmentName,
          rating: trip.rating || 5,
          summary: trip.summary || '',
          photos: uniquePhotos
        });
      }
    });

    return groups;
  }, [trips]);

  const totalPhotosCount = useMemo(
    () => tripGroups.reduce((acc, g) => acc + g.photos.length, 0),
    [tripGroups]
  );

  const uniqueMunicipalitiesCount = useMemo(
    () => new Set(tripGroups.map((g) => g.municipalityId)).size,
    [tripGroups]
  );

  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    tripGroups.forEach((g) => set.add(g.departmentName));
    return ['todos', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))];
  }, [tripGroups]);

  const tripFilterOptions = useMemo(() => {
    return tripGroups.filter(
      (g) =>
        selectedDeptFilter === 'todos' ||
        g.departmentName.toLowerCase() === selectedDeptFilter.toLowerCase()
    );
  }, [tripGroups, selectedDeptFilter]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tripGroups
      .filter((group) => {
        if (
          selectedDeptFilter !== 'todos' &&
          group.departmentName.toLowerCase() !== selectedDeptFilter.toLowerCase()
        ) {
          return false;
        }
        if (selectedTripFilter !== 'todos' && group.tripId !== selectedTripFilter) {
          return false;
        }
        return true;
      })
      .map((group) => {
        if (!q) return group;
        const groupMatches =
          group.municipalityName.toLowerCase().includes(q) ||
          group.departmentName.toLowerCase().includes(q) ||
          group.tripLabel.toLowerCase().includes(q) ||
          group.summary.toLowerCase().includes(q);
        if (groupMatches) return group;
        const matchingPhotos = group.photos.filter((p) => p.caption.toLowerCase().includes(q));
        return { ...group, photos: matchingPhotos };
      })
      .filter((g) => g.photos.length > 0);
  }, [tripGroups, selectedDeptFilter, selectedTripFilter, searchQuery]);

  const activeGalleryGroup = useMemo(() => {
    if (!activeGalleryTripId) return null;
    return (
      filteredGroups.find((g) => g.tripId === activeGalleryTripId) ??
      tripGroups.find((g) => g.tripId === activeGalleryTripId) ??
      null
    );
  }, [activeGalleryTripId, filteredGroups, tripGroups]);

  const flatVisiblePhotos = useMemo(
    () => filteredGroups.flatMap((g) => g.photos),
    [filteredGroups]
  );

  // Si el visor grande se abre desde la galería de una visita, navega dentro de las fotos de esa visita
  const lightboxPhotosPool = useMemo(
    () => (activeGalleryGroup ? activeGalleryGroup.photos : flatVisiblePhotos),
    [activeGalleryGroup, flatVisiblePhotos]
  );

  const activeLightboxIndex = useMemo(() => {
    if (!activeLightboxId) return null;
    const idx = lightboxPhotosPool.findIndex((p) => p.id === activeLightboxId);
    return idx >= 0 ? idx : null;
  }, [activeLightboxId, lightboxPhotosPool]);

  useEffect(() => {
    if (activeLightboxIndex === null || lightboxPhotosPool.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveLightboxId(null);
      } else if (e.key === 'ArrowRight') {
        const next = (activeLightboxIndex + 1) % lightboxPhotosPool.length;
        setActiveLightboxId(lightboxPhotosPool[next].id);
      } else if (e.key === 'ArrowLeft') {
        const prev = (activeLightboxIndex - 1 + lightboxPhotosPool.length) % lightboxPhotosPool.length;
        setActiveLightboxId(lightboxPhotosPool[prev].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeLightboxIndex, lightboxPhotosPool]);

  // Cerrar el modal de galería con Escape solo si el Lightbox superior no está abierto
  useEffect(() => {
    if (!activeGalleryGroup || activeLightboxId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveGalleryTripId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeGalleryGroup, activeLightboxId]);

  useEffect(() => {
    if (!activeGalleryGroup && !activeLightboxId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [activeGalleryGroup, activeLightboxId]);

  const handleShare = () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        void navigator.clipboard.writeText(window.location.href).catch(() => undefined);
      }
    } catch {
      /* navegador sin acceso al portapapeles */
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const activeLightboxItem =
    activeLightboxIndex !== null ? lightboxPhotosPool[activeLightboxIndex] : null;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pt-5 sm:pt-7 pb-24 md:pb-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Cabecera editorial */}
        <header className="surface-card p-5 sm:p-7 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="space-y-1.5">
            <p className="font-mono-data text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
              {userName ? `Fototeca de ${userName}` : 'Fototeca de viajes'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-[var(--text-primary)]">
              Muro de Recuerdos
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
              Fotografías agrupadas por visita y municipio recorrido en Colombia. Haz clic en
              cualquier imagen para verla en pantalla completa o abre su bitácora.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-4 px-4 py-2.5 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
              <div>
                <span className="block font-mono-data text-lg font-semibold text-accent-readable leading-none">
                  {totalPhotosCount}
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">Fotos</span>
              </div>
              <div className="h-6 w-px bg-[var(--border-subtle)]" />
              <div>
                <span className="block font-mono-data text-lg font-semibold text-[var(--text-primary)] leading-none">
                  {tripGroups.length}
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">Viajes</span>
              </div>
              <div className="h-6 w-px bg-[var(--border-subtle)]" />
              <div>
                <span className="block font-mono-data text-lg font-semibold text-[var(--text-primary)] leading-none">
                  {uniqueMunicipalitiesCount}
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">Pueblos</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleShare}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                copiedLink ? 'accent-feedback-badge' : 'btn-secondary'
              }`}
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Enlace copiado</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  <span>Compartir</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Barra de filtros (Departamento + Visita + Búsqueda) */}
        {tripGroups.length > 0 && (
          <section
            aria-label="Filtros del muro de recuerdos"
            className="surface-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
              {departmentOptions.map((dept) => {
                const active = selectedDeptFilter.toLowerCase() === dept.toLowerCase();
                return (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => {
                      setSelectedDeptFilter(dept);
                      setSelectedTripFilter('todos');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      active ? 'btn-accent' : 'btn-secondary'
                    }`}
                  >
                    {dept === 'todos' ? 'Todos' : dept}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {/* Filtro por visita específica (RF-14) */}
              <select
                aria-label="Filtrar por visita"
                value={selectedTripFilter}
                onChange={(e) => setSelectedTripFilter(e.target.value)}
                className="input-field px-3 py-2 text-xs font-medium min-w-[190px] cursor-pointer"
              >
                <option value="todos">Todas las visitas ({tripFilterOptions.length})</option>
                {tripFilterOptions.map((g) => (
                  <option key={g.tripId} value={g.tripId}>
                    {g.municipalityName} · {g.tripDate}
                  </option>
                ))}
              </select>

              <div className="relative sm:w-64">
                <Search
                  className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar municipio o descripción..."
                  className="input-field w-full pl-9 pr-8 py-2 text-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    aria-label="Limpiar búsqueda"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Contenido principal: bloques agrupados por visita */}
        {tripGroups.length === 0 ? (
          <div className="surface-card p-10 sm:p-14 max-w-lg mx-auto text-center space-y-4">
            <CameraDoodle className="w-28 h-24 mx-auto text-[var(--text-muted)]" />
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-medium text-[var(--text-primary)]">
                Tu muro de recuerdos está listo
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                Aún no tienes fotografías guardadas. Explora el mapa de Colombia, registra una
                visita y sube tus mejores momentos para verlos organizados por viaje.
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateToMap}
              className="btn-accent mt-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Explorar mapa de Colombia</span>
            </button>
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="surface-card p-10 text-center space-y-3">
            <Camera className="w-8 h-8 text-[var(--text-muted)] mx-auto" strokeWidth={1.5} />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              No se encontraron recuerdos
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Ajusta el filtro de departamento, visita o término de búsqueda.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedDeptFilter('todos');
                setSelectedTripFilter('todos');
              }}
              className="btn-secondary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Restablecer filtros
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredGroups.map((group) => (
              <section
                key={group.tripId}
                aria-label={`Recuerdos de ${group.municipalityName}`}
                className="surface-card p-5 sm:p-6 space-y-4"
              >
                {/* Cabecera del capítulo/viaje */}
                <div className="flex flex-wrap items-start sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent-readable">
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {group.municipalityName}, {group.departmentName}
                        </span>
                      </span>
                      <span className="font-mono-data text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                        <Calendar className="w-3 h-3" aria-hidden="true" />
                        {group.tripDate}
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-mono-data text-[11px] text-amber-400">
                        <Star className="w-3 h-3 fill-amber-400" aria-hidden="true" />
                        {group.rating}/5
                      </span>
                    </div>
                    {group.summary && (
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2 max-w-3xl">
                        {group.summary}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigateToMunicipality(group.municipalityId)}
                    className="btn-secondary px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer flex-shrink-0"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-accent-readable" aria-hidden="true" />
                    <span>Ver bitácora</span>
                  </button>
                </div>

                {/* Fila única de máximo 4 fotos por visita (sin salto de línea en escritorio) */}
                {(() => {
                  const hasMorePhotos = group.photos.length > 4;
                  const previewPhotos = hasMorePhotos ? group.photos.slice(0, 3) : group.photos;
                  const fourthPhoto = hasMorePhotos ? group.photos[3] : null;
                  const hiddenCount = hasMorePhotos ? group.photos.length - 4 : 0;

                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                      {previewPhotos.map((photo) => (
                        <article
                          key={photo.id}
                          id={`memory-card-${photo.id}`}
                          onClick={() => setActiveLightboxId(photo.id)}
                          className="rounded-xl overflow-hidden bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] hover:border-[var(--color-accent)] transition-all cursor-pointer group flex flex-col"
                        >
                          <div className="relative aspect-[4/3] overflow-hidden bg-[var(--bg-canvas)]">
                            <img
                              src={photo.url}
                              alt={photo.caption || group.municipalityName}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveLightboxId(photo.id);
                              }}
                              className="absolute top-2.5 right-2.5 p-2 rounded-lg bg-black/55 hover:bg-black/80 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                              aria-label="Ver foto en pantalla completa"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {photo.caption && (
                            <div className="px-3.5 py-2.5">
                              <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                                {photo.caption}
                              </p>
                            </div>
                          )}
                        </article>
                      ))}

                      {/* 4.º espacio: botón "+" sobre la 4.ª foto cuando hay más de 4 fotos */}
                      {hasMorePhotos && fourthPhoto && (
                        <button
                          type="button"
                          id={`memory-more-photos-${group.tripId}`}
                          onClick={() => setActiveGalleryTripId(group.tripId)}
                          aria-label={`Ver las ${group.photos.length} fotos de ${group.municipalityName}`}
                          className="relative rounded-xl overflow-hidden bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] hover:border-[var(--color-accent)] transition-all duration-300 cursor-pointer group flex flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
                        >
                          <div className="relative aspect-[4/3] w-full flex-1 overflow-hidden bg-[var(--bg-canvas)]">
                            <img
                              src={fourthPhoto.url}
                              alt={fourthPhoto.caption || `Más fotos de ${group.municipalityName}`}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover scale-[1.03] group-hover:scale-110 transition-transform duration-500 ease-out"
                            />
                            {/* Overlay translúcido cálido oscuro sobre la 4.ª foto */}
                            <div className="absolute inset-0 bg-[#2C1E1B]/58 group-hover:bg-[#2C1E1B]/48 backdrop-blur-[2px] transition-colors duration-300 flex flex-col items-center justify-center p-3 text-center gap-1.5">
                              <span className="w-11 h-11 rounded-full bg-[#FDFBF7]/92 group-hover:bg-[var(--color-accent)] text-[#2C1E1B] group-hover:text-[var(--color-on-accent)] border border-[#E5DDD0] group-hover:border-[var(--color-accent)] shadow-md flex items-center justify-center transition-all duration-300 group-hover:scale-110">
                                <Plus className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" />
                              </span>
                              <span className="font-mono-data text-lg sm:text-xl font-bold text-[#FDFBF7] leading-none drop-shadow-xs">
                                +{hiddenCount}
                              </span>
                              <span className="text-[11px] font-semibold tracking-wide text-[#F8F4ED]/95 px-2.5 py-0.5 rounded-full bg-[#2C1E1B]/45 border border-[#F8F4ED]/25 group-hover:border-[var(--color-accent)]/70 transition-colors">
                                Ver todas ({group.photos.length})
                              </span>
                            </div>
                          </div>
                        </button>
                      )}
                    </div>
                  );
                })()}
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Modal de Galería Completa de una visita (al hacer clic en el botón "+") */}
      {activeGalleryGroup && (
        <div
          id="visit-gallery-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="visit-gallery-modal-title"
          className="fixed inset-0 z-[90] bg-[#1E1412]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setActiveGalleryTripId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[88vh] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Cabecera del modal de galería */}
            <div className="px-5 sm:px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex flex-wrap items-start justify-between gap-3 flex-shrink-0">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="visit-gallery-modal-title"
                    className="font-display text-lg sm:text-xl font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5"
                  >
                    <MapPin className="w-4 h-4 text-accent-readable flex-shrink-0" aria-hidden="true" />
                    <span>
                      {activeGalleryGroup.municipalityName}, {activeGalleryGroup.departmentName}
                    </span>
                  </h2>
                  <span className="font-mono-data text-[11px] font-semibold px-2.5 py-0.5 rounded-full accent-feedback-badge inline-flex items-center gap-1">
                    <Images className="w-3 h-3" aria-hidden="true" />
                    {activeGalleryGroup.photos.length} fotos
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                  <span className="font-mono-data inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    {activeGalleryGroup.tripDate}
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-mono-data text-amber-500">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                    {activeGalleryGroup.rating}/5
                  </span>
                </div>

                {activeGalleryGroup.summary && (
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] pt-1 max-w-3xl leading-relaxed">
                    {activeGalleryGroup.summary}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const muniId = activeGalleryGroup.municipalityId;
                    setActiveGalleryTripId(null);
                    onNavigateToMunicipality(muniId);
                  }}
                  className="btn-secondary px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-accent-readable" aria-hidden="true" />
                  <span>Ver bitácora</span>
                </button>
                <button
                  id="visit-gallery-close-btn"
                  type="button"
                  onClick={() => setActiveGalleryTripId(null)}
                  className="w-9 h-9 rounded-xl btn-secondary flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label="Cerrar galería de la visita"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Cuadrícula con el 100% de las fotos de esa visita */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {activeGalleryGroup.photos.map((photo, idx) => (
                  <article
                    key={photo.id}
                    onClick={() => setActiveLightboxId(photo.id)}
                    className="rounded-xl overflow-hidden bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] hover:border-[var(--color-accent)] transition-all cursor-pointer group flex flex-col"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-[var(--bg-canvas)]">
                      <img
                        src={photo.url}
                        alt={photo.caption || `${activeGalleryGroup.municipalityName} - foto ${idx + 1}`}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                      />
                      <span className="font-mono-data text-[10px] font-semibold px-2 py-0.5 rounded-full bg-black/55 text-white absolute top-2.5 left-2.5">
                        {idx + 1}/{activeGalleryGroup.photos.length}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveLightboxId(photo.id);
                        }}
                        className="absolute top-2.5 right-2.5 p-2 rounded-lg bg-black/55 hover:bg-black/80 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        aria-label="Ver foto en pantalla completa"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {(photo.title || photo.caption) && (
                      <div className="px-3.5 py-2.5 space-y-0.5">
                        {photo.title && (
                          <p className="text-xs font-semibold text-[var(--text-primary)] line-clamp-1">
                            {photo.title}
                          </p>
                        )}
                        {photo.caption && (
                          <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                            {photo.caption}
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox inmersivo */}
      {activeLightboxItem && activeLightboxIndex !== null && (
        <div
          id="memory-lightbox-modal"
          className="fixed inset-0 z-[100] bg-black/92 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6"
          onClick={() => setActiveLightboxId(null)}
        >
          <div className="flex items-center justify-between gap-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex flex-wrap items-center gap-2 text-white">
              <span className="px-3 py-1 rounded-lg bg-white/15 text-xs font-semibold inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                {activeLightboxItem.municipalityName}, {activeLightboxItem.departmentName}
              </span>
              <span className="font-mono-data text-xs text-white/75">
                {activeLightboxItem.tripDate} · Foto {activeLightboxIndex + 1}/{lightboxPhotosPool.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onNavigateToMunicipality(activeLightboxItem.municipalityId);
                  setActiveLightboxId(null);
                  setActiveGalleryTripId(null);
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl btn-accent text-xs font-semibold cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Abrir bitácora</span>
              </button>
              <button
                type="button"
                id="lightbox-close-btn"
                onClick={() => setActiveLightboxId(null)}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                aria-label="Cerrar visor"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            className="relative flex-1 flex items-center justify-center my-4 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            {lightboxPhotosPool.length > 1 && (
              <button
                type="button"
                id="lightbox-prev-btn"
                onClick={() => {
                  const prev =
                    (activeLightboxIndex - 1 + lightboxPhotosPool.length) % lightboxPhotosPool.length;
                  setActiveLightboxId(lightboxPhotosPool[prev].id);
                }}
                className="absolute left-2 sm:left-6 p-3 rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer"
                aria-label="Foto anterior"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              id="lightbox-active-img"
              src={activeLightboxItem.url}
              alt={activeLightboxItem.caption || activeLightboxItem.municipalityName}
              referrerPolicy="no-referrer"
              className="max-h-[72vh] max-w-full object-contain rounded-xl"
            />

            {lightboxPhotosPool.length > 1 && (
              <button
                type="button"
                id="lightbox-next-btn"
                onClick={() => {
                  const next = (activeLightboxIndex + 1) % lightboxPhotosPool.length;
                  setActiveLightboxId(lightboxPhotosPool[next].id);
                }}
                className="absolute right-2 sm:right-6 p-3 rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer"
                aria-label="Siguiente foto"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {(activeLightboxItem.title || activeLightboxItem.caption) && (
            <div
              className="max-w-2xl mx-auto text-center text-xs sm:text-sm text-white/90 space-y-0.5"
              onClick={(e) => e.stopPropagation()}
            >
              {activeLightboxItem.title && (
                <p className="font-semibold text-white">{activeLightboxItem.title}</p>
              )}
              {activeLightboxItem.caption && (
                <p className={activeLightboxItem.title ? 'text-white/75 text-xs' : ''}>
                  “{activeLightboxItem.caption}”
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
