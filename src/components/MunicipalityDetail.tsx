import React, { useState, useMemo, useRef, useEffect } from 'react';
import html2canvas from 'html2canvas';
import {
  ArrowLeft,
  Plus,
  Camera,
  Star,
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  MapPin,
  FileDown,
  Share2,
  Trash2,
  Home,
  Download,
  Loader2,
  Calendar
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Municipality, TripEntry, TripPhoto } from '../types';
import { newId } from '../services/api';
import { useMunicipalityImage } from '../hooks/useMunicipalityImage';
import { useTripWeather } from '../hooks/useTripWeather';
import { suggestThermalFloor } from '../services/weather';
import { ConfirmDialog } from './ConfirmDialog';
import { PassportDoodle } from './summaryIcons';
import { PassportStamp } from './municipality/PassportStamp';
import { VisitSummaryBento, type VisitTabId } from './municipality/VisitSummaryBento';
import { VisitExpensesTab } from './municipality/VisitExpensesTab';
import { VisitExperienceTab } from './municipality/VisitExperienceTab';
import { VisitRouteWeatherTab } from './municipality/VisitRouteWeatherTab';
import { VisitPhotosTab } from './municipality/VisitPhotosTab';

type EditableTab = Exclude<VisitTabId, 'resumen'>;

const EMPTY_DIRTY: Record<EditableTab, boolean> = {
  gastos: false,
  experiencia: false,
  ruta: false,
  fotos: false
};

interface MunicipalityDetailProps {
  municipality: Municipality;
  trips: TripEntry[];
  homeMunicipalityId?: string | null;
  onSetHomeMunicipality?: (municipalityId: string | null) => void;
  onBack: () => void;
  onSaveTrip: (trip: TripEntry) => void;
  onDeleteTrip?: (municipalityId: string, tripId: string) => void;
  isSaving?: boolean;
  hasSyncProblem?: boolean;
  onRetrySync?: () => void;
}

const formatThousands = (val: number) =>
  new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Math.max(0, Math.round(val || 0)));

const getTodayIsoDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
};

const formatSafePassportDate = (dateVal: string): string => {
  if (!dateVal) return '01/Ene/2026';
  if (/^\d{1,2}\/[A-Za-z]{3}\/\d{4}$/.test(dateVal)) return dateVal;
  const parts = dateVal.split('-');
  if (parts.length === 3) {
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const monthName = months[parseInt(parts[1], 10) - 1] || 'Ene';
    return `${parts[2].padStart(2, '0')}/${monthName}/${parts[0]}`;
  }
  return dateVal;
};

const passportToIsoDate = (dateVal?: string): string => {
  if (!dateVal) return getTodayIsoDate();
  if (/^\d{4}-\d{2}-\d{2}/.test(dateVal)) return dateVal.slice(0, 10);
  const match = dateVal.match(/^(\d{1,2})\/([A-Za-z]{3})\/(\d{4})$/);
  if (match) {
    const mon = match[2].toLowerCase();
    const monthsEs = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const monthsEn = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    let idx = monthsEs.indexOf(mon);
    if (idx < 0) idx = monthsEn.indexOf(mon);
    if (idx >= 0) return `${match[3]}-${String(idx + 1).padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  }
  return getTodayIsoDate();
};

export const MunicipalityDetail: React.FC<MunicipalityDetailProps> = ({
  municipality,
  trips,
  homeMunicipalityId,
  onSetHomeMunicipality,
  onBack,
  onSaveTrip,
  onDeleteTrip,
  isSaving = false,
  hasSyncProblem = false,
  onRetrySync
}) => {
  const isHome = Boolean(
    municipality.isHome ||
      (homeMunicipalityId &&
        (homeMunicipalityId === municipality.id || homeMunicipalityId === municipality.code))
  );

  const [selectedTripIndex, setSelectedTripIndex] = useState(trips.length > 0 ? trips.length - 1 : 0);
  const [activeTab, setActiveTab] = useState<VisitTabId>('resumen');
  const [dirtyTabs, setDirtyTabs] = useState<Record<EditableTab, boolean>>(EMPTY_DIRTY);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [photoToDelete, setPhotoToDelete] = useState<TripPhoto | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showHomeChangeConfirm, setShowHomeChangeConfirm] = useState(false);

  const [showNewVisitModal, setShowNewVisitModal] = useState(false);
  const [newVisitDate, setNewVisitDate] = useState(getTodayIsoDate);
  const [newVisitEndDate, setNewVisitEndDate] = useState('');
  const [newVisitAccommodation, setNewVisitAccommodation] = useState('');
  const [newVisitSummary, setNewVisitSummary] = useState('');
  const [newVisitDateError, setNewVisitDateError] = useState<string | null>(null);

  const [showStoryModal, setShowStoryModal] = useState(false);
  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const storyCardRef = useRef<HTMLDivElement>(null);
  const tabsBarRef = useRef<HTMLDivElement>(null);

  const safeIndex = trips.length > 0 ? Math.min(selectedTripIndex, trips.length - 1) : 0;
  const currentTrip = trips[safeIndex];

  useEffect(() => {
    if (trips.length > 0 && selectedTripIndex >= trips.length) {
      setSelectedTripIndex(Math.max(0, trips.length - 1));
    }
  }, [trips.length, selectedTripIndex]);

  useEffect(() => {
    setDirtyTabs(EMPTY_DIRTY);
    setLightboxIndex(null);
  }, [activeTab, currentTrip?.id]);

  const {
    data: weatherData,
    loading: weatherLoading,
    error: weatherError,
    retry: retryWeather,
    isFuture: weatherIsFuture,
    hasCoordinates: weatherHasCoords
  } = useTripWeather(municipality, isHome ? null : currentTrip?.tripDate);
  const suggestedThermalFloor =
    ((municipality.thermalFloor as ReturnType<typeof suggestThermalFloor>) || null) ??
    weatherData?.suggestedThermalFloor ??
    suggestThermalFloor(weatherData?.elevationM);

  // Persiste el clima histórico obtenido del backend en la visita (WeatherAvgTempC y WeatherCondition)
  // para que quede guardado en PostgreSQL y no dependa de Open-Meteo en futuras visitas.
  const persistedWeatherKeyRef = useRef<string>('');
  useEffect(() => {
    if (isHome || !currentTrip || !weatherData) return;

    const alreadySaved =
      typeof currentTrip.weatherAvgTempC === 'number' &&
      Boolean(currentTrip.weatherCondition && currentTrip.weatherCondition.trim().length > 0);
    if (alreadySaved) return;

    const key = `${currentTrip.id}:${currentTrip.tripDate}`;
    if (persistedWeatherKeyRef.current === key) return;
    persistedWeatherKeyRef.current = key;

    const avgTemp = Math.round(weatherData.tempMean * 10) / 10;
    const condition = weatherData.description.trim().slice(0, 50) || null;
    if (!condition && !Number.isFinite(avgTemp)) return;

    onSaveTrip({
      ...currentTrip,
      weatherAvgTempC: Number.isFinite(avgTemp) ? avgTemp : null,
      weatherCondition: condition
    });
  }, [isHome, currentTrip, weatherData, onSaveTrip]);

  const firstTripPhotoUrl = useMemo(() => {
    if (currentTrip?.photos?.length && currentTrip.photos[0]?.url) return currentTrip.photos[0].url;
    return trips.find((t) => t.photos?.length)?.photos?.[0]?.url;
  }, [currentTrip, trips]);

  const {
    ref: storyImageRef,
    imageUrl: storyImageUrl,
    description: storyDescription,
    onImageError: onStoryImageError
  } = useMunicipalityImage({
    municipalityId: municipality.id,
    municipalityName: municipality.name,
    departmentName: municipality.departmentName,
    userPhotoUrl: firstTripPhotoUrl,
    curatedDescription: municipality.description,
    disabled: !showStoryModal && trips.length > 0
  });

  const totalExpensesCop = useMemo(() => {
    if (!currentTrip?.expenses) return 0;
    return currentTrip.expenses.reduce((sum, exp) => sum + (Number(exp.amountCop) || 0), 0);
  }, [currentTrip]);

  const markTabDirty = (tab: EditableTab) => {
    setDirtyTabs((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
  };

  const handleGoToTab = (tab: VisitTabId) => {
    setActiveTab(tab);
    requestAnimationFrame(() => {
      tabsBarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleTabDone = (tab: EditableTab) => {
    setDirtyTabs((prev) => ({ ...prev, [tab]: false }));
    handleGoToTab('resumen');
  };

  const handleStampCelebration = () => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    try {
      confetti({
        particleCount: 55,
        spread: 65,
        origin: { y: 0.28 },
        colors: ['#FDA4AF', '#6EE7B7', '#7DD3FC', '#C4B5FD', '#FCD34D']
      });
    } catch {
      /* ignorar */
    }
  };

  const openNewVisitModal = () => {
    setNewVisitDate(getTodayIsoDate());
    setNewVisitEndDate('');
    setNewVisitAccommodation('');
    setNewVisitSummary('');
    setNewVisitDateError(null);
    setShowNewVisitModal(true);
  };

  const handleAddNewTrip = (e: React.FormEvent) => {
    e.preventDefault();
    if (newVisitEndDate && newVisitEndDate < newVisitDate) {
      setNewVisitDateError('La fecha de regreso no puede ser anterior a la fecha de inicio.');
      return;
    }
    setNewVisitDateError(null);
    const formattedDate = formatSafePassportDate(newVisitDate);
    const formattedEndDate = newVisitEndDate ? formatSafePassportDate(newVisitEndDate) : null;
    const accommodation = newVisitAccommodation.trim() || null;
    const newTripId = newId();
    const newTrip: TripEntry = {
      id: newTripId,
      municipalityId: municipality.id,
      municipalityName: municipality.name,
      departmentName: municipality.departmentName,
      userId: '',
      tripDate: formattedDate,
      endDate: formattedEndDate,
      label: `Visita ${trips.length + 1}: ${formattedDate}`,
      rating: 5,
      accommodation,
      summary: newVisitSummary.trim(),
      foodReview: '',
      favoriteDish: '',
      transportNotes: '',
      roadCondition: 'Buena',
      hasTolls: false,
      tollCount: 0,
      transportMode: 'Carro propio',
      transport: {
        roadCondition: 'Buena',
        tollCount: 0,
        hasTolls: false,
        transportMode: 'Carro propio',
        notes: ''
      },
      doNotForgetNotes: '',
      climateFeeling: '',
      climateNotes: '',
      expenses: [],
      photos: []
    };

    onSaveTrip(newTrip);
    setShowNewVisitModal(false);
    setSelectedTripIndex(trips.length);
    setActiveTab('resumen');
    handleStampCelebration();
  };

  const handleDeleteTripConfirmed = () => {
    if (!currentTrip) return;
    onDeleteTrip?.(municipality.id, currentTrip.id);
    setShowDeleteConfirm(false);
    setSelectedTripIndex(trips.length > 1 ? Math.max(0, safeIndex - 1) : 0);
  };

  const handleConfirmDeletePhoto = () => {
    if (!photoToDelete || !currentTrip) return;
    markTabDirty('fotos');
    onSaveTrip({
      ...currentTrip,
      photos: (currentTrip.photos || []).filter((p) => p.id !== photoToDelete.id)
    });
    setPhotoToDelete(null);
  };

  // Navegación por teclado del Lightbox
  useEffect(() => {
    if (lightboxIndex === null || !currentTrip?.photos?.length) return;
    const total = currentTrip.photos.length;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      else if (e.key === 'ArrowLeft') setLightboxIndex((prev) => (prev !== null ? (prev - 1 + total) % total : 0));
      else if (e.key === 'ArrowRight') setLightboxIndex((prev) => (prev !== null ? (prev + 1) % total : 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIndex, currentTrip?.photos?.length]);

  const handleDownloadStory = async () => {
    if (!storyCardRef.current) return;
    setIsGeneratingStory(true);
    try {
      const canvas = await html2canvas(storyCardRef.current, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: null
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `Pasaporte_${municipality.name}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Error generating story card:', err);
    } finally {
      setIsGeneratingStory(false);
    }
  };

  const lightboxPhoto =
    lightboxIndex !== null && currentTrip?.photos?.[lightboxIndex]
      ? currentTrip.photos[lightboxIndex]
      : null;

  const tabs: Array<{ id: VisitTabId; label: string }> = [
    { id: 'resumen', label: 'Resumen' },
    { id: 'gastos', label: 'Finanzas' },
    { id: 'experiencia', label: 'Experiencia' },
    { id: 'ruta', label: 'Ruta y clima' },
    { id: 'fotos', label: `Fotos (${currentTrip?.photos?.length || 0})` }
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pt-4 sm:pt-6 pb-24 md:pb-16 px-4 sm:px-6 lg:px-8 print:p-0">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Barra superior contextual (Volver + Acciones secundarias limpias) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 print:hidden">
          <button
            id="back-to-regional-btn"
            type="button"
            onClick={onBack}
            className="btn-secondary px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Volver a {municipality.departmentName}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {isHome ? (
              <button
                id="home-city-badge-top-btn"
                type="button"
                onClick={() => setShowHomeChangeConfirm(true)}
                className="home-badge px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                title="Cambiar o quitar ciudad hogar"
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Casa · Cambiar</span>
              </button>
            ) : (
              <button
                id="set-as-home-top-btn"
                type="button"
                onClick={() => {
                  onSetHomeMunicipality?.(municipality.id);
                  handleStampCelebration();
                }}
                className="btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 text-[var(--color-home)]" aria-hidden="true" />
                <span>Marcar como casa</span>
              </button>
            )}

            {!isHome && trips.length > 0 && (
              <>
                <button
                  id="export-pdf-btn"
                  type="button"
                  onClick={() => window.print()}
                  className="btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  <span className="hidden sm:inline">PDF</span>
                </button>
                <button
                  id="share-story-btn"
                  type="button"
                  onClick={() => setShowStoryModal(true)}
                  className="btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  <span className="hidden sm:inline">Historia</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* ───────────── ESTADO HOGAR: Vista limpia de residencia sin pestañas ni recuadros de visita ───────────── */}
        {isHome ? (
          <div className="space-y-5">
            {/* Encabezado limpio conservando únicamente el sello de residencia y los datos base */}
            <header className="surface-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-center gap-4 sm:gap-5 min-w-0">
                <PassportStamp
                  municipalityName={municipality.name}
                  departmentName={municipality.departmentName}
                  isHome={true}
                  visitCount={0}
                  onCelebrate={handleStampCelebration}
                />

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-data text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                      {municipality.departmentName}
                    </span>
                    <span className="home-badge px-2 py-0.5 rounded-md text-[10px] font-semibold">
                      Casa
                    </span>
                  </div>

                  <h1 className="font-display text-2xl sm:text-3xl font-medium text-[var(--text-primary)] truncate">
                    {municipality.name}
                  </h1>
                </div>
              </div>
            </header>

            {/* Tarjeta editorial minimalista de hogar */}
            <section
              id="home-municipality-card"
              aria-label="Municipio hogar"
              className="rounded-3xl bg-[var(--passport-paper-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] px-6 py-12 sm:px-10 sm:py-16 text-center"
            >
              <div className="max-w-md mx-auto flex flex-col items-center space-y-5">
                <div
                  className="w-20 h-20 rounded-full flex items-center justify-center border"
                  style={{
                    backgroundColor: 'var(--color-home-tint)',
                    borderColor: 'var(--color-home-border)',
                    color: 'var(--color-home)'
                  }}
                >
                  <Home className="w-9 h-9" strokeWidth={1.6} aria-hidden="true" />
                </div>

                <div className="space-y-2.5">
                  <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
                    Estás en casa
                  </h2>
                  <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                    Tu punto de partida para explorar Colombia. Desde aquí comienzan todas tus rutas.
                  </p>
                </div>

                <div className="pt-2">
                  <button
                    id="change-home-municipality-btn"
                    type="button"
                    onClick={() => setShowHomeChangeConfirm(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] border border-transparent hover:border-[var(--border-subtle)] transition-colors cursor-pointer"
                  >
                    <Home className="w-3.5 h-3.5 text-[var(--color-home)]" aria-hidden="true" />
                    <span>Cambiar municipio hogar</span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        ) : trips.length === 0 ? (
          /* ───────────── ESTADO A: 0 VISITAS (Bienvenida + Marcar como casa) ───────────── */
          <div className="surface-card p-8 sm:p-12 max-w-2xl mx-auto text-center space-y-5">
            <div className="text-[var(--text-secondary)] flex justify-center">
              <PassportDoodle className="w-28 h-24" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 font-mono-data text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                <MapPin className="w-3.5 h-3.5 text-accent-readable" aria-hidden="true" />
                <span>
                  {municipality.departmentName}
                  {municipality.code ? ` · DIVIPOLA ${municipality.code}` : ''}
                </span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-medium text-[var(--text-primary)]">
                Aún no has visitado {municipality.name}
              </h1>
              <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
                {municipality.description ||
                  storyDescription ||
                  `Registra tu primera experiencia en ${municipality.name} para sellar este destino en tu pasaporte de Colombia.`}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                id="first-visit-btn"
                type="button"
                onClick={openNewVisitModal}
                className="btn-accent w-full sm:w-auto px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Registrar primera visita</span>
              </button>

              <button
                id="set-home-city-initial-btn"
                type="button"
                onClick={() => {
                  onSetHomeMunicipality?.(municipality.id);
                  handleStampCelebration();
                }}
                className="btn-secondary w-full sm:w-auto px-5 py-3 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4 text-[var(--color-home)]" aria-hidden="true" />
                <span>Marcar como casa</span>
              </button>
            </div>
          </div>
        ) : (
          /* ───────────── ESTADOS B (1 visita) y C (2+ visitas) ───────────── */
          <div className="space-y-5">
            {/* Cabecera editorial del destino con Sello translúcido */}
            <header className="surface-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-center gap-4 sm:gap-5 min-w-0">
                <PassportStamp
                  municipalityName={municipality.name}
                  departmentName={municipality.departmentName}
                  isHome={isHome}
                  visitCount={trips.length}
                  latestDate={currentTrip?.tripDate}
                  onCelebrate={handleStampCelebration}
                />

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-data text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                      {municipality.departmentName}
                    </span>
                    {isHome && (
                      <span className="home-badge px-2 py-0.5 rounded-md text-[10px] font-semibold">
                        Casa
                      </span>
                    )}
                    <span className="accent-feedback-badge px-2 py-0.5 rounded-md font-mono-data text-[10px] font-semibold">
                      {trips.length} {trips.length === 1 ? 'visita' : 'visitas'}
                    </span>
                  </div>

                  <h1 className="font-display text-2xl sm:text-3xl font-medium text-[var(--text-primary)] truncate">
                    {municipality.name}
                  </h1>

                  <p className="font-mono-data text-xs text-[var(--text-secondary)]">
                    Visita {safeIndex + 1} · {currentTrip.tripDate}
                    {currentTrip.endDate ? ` – ${currentTrip.endDate}` : ''} · ★ {currentTrip.rating}/5
                    {currentTrip.accommodation ? ` · ${currentTrip.accommodation}` : ''}
                  </p>
                </div>
              </div>

              {/* Acciones de visita (agregar nueva + eliminar) */}
              <div className="flex flex-wrap items-center gap-2 sm:flex-shrink-0 print:hidden">
                <button
                  id="add-new-visit-btn"
                  type="button"
                  onClick={openNewVisitModal}
                  className="btn-accent px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Nueva visita</span>
                </button>

                <button
                  id="delete-current-trip-btn"
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="p-2.5 rounded-xl btn-secondary text-[var(--text-muted)] hover:text-[var(--color-danger)] cursor-pointer"
                  title="Eliminar esta visita"
                  aria-label="Eliminar esta visita"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </header>

            {/* ESTADO C (2+ visitas): Franja de vistas previas y pestañas independientes (HU-03) */}
            {trips.length >= 2 && (
              <section aria-label="Historial de visitas al municipio" className="print:hidden">
                <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {trips.map((t, idx) => {
                    const isSelected = idx === safeIndex;
                    const tripTotal = (t.expenses || []).reduce(
                      (acc, e) => acc + (Number(e.amountCop) || 0),
                      0
                    );
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTripIndex(idx)}
                        className={`min-w-[175px] p-3 rounded-xl border text-left transition-all cursor-pointer flex-shrink-0 ${
                          isSelected
                            ? 'bg-[var(--bg-surface)] border-[var(--color-accent)] shadow-xs'
                            : 'bg-[var(--bg-surface)]/60 border-[var(--border-subtle)] hover:border-[var(--border-strong)] opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs font-semibold ${
                              isSelected ? 'text-accent-readable' : 'text-[var(--text-primary)]'
                            }`}
                          >
                            Visita {idx + 1}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-mono-data text-[11px] text-amber-400">
                            <Star className="w-3 h-3 fill-amber-400" aria-hidden="true" />
                            {t.rating}
                          </span>
                        </div>
                        <p className="font-mono-data text-[11px] text-[var(--text-secondary)] mt-1">
                          {t.tripDate}
                        </p>
                        <p className="font-mono-data text-[11px] text-[var(--text-muted)] mt-0.5">
                          $ {formatThousands(tripTotal)} · {t.photos?.length || 0} fotos
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Sub-navegación limpia de 5 pestañas */}
            <div ref={tabsBarRef} className="scroll-mt-20 print:hidden">
              <div
                role="tablist"
                aria-label="Secciones de la visita"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-x-auto max-w-full no-scrollbar"
              >
                {tabs.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`tab-${tab.id}-btn`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                        active
                          ? 'btn-accent'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Contenido de la pestaña activa */}
            {activeTab === 'resumen' && (
              <VisitSummaryBento
                municipality={municipality}
                trip={currentTrip}
                visitNumber={safeIndex + 1}
                isHome={isHome}
                totalExpensesCop={totalExpensesCop}
                weatherData={weatherData}
                suggestedThermalFloor={suggestedThermalFloor}
                onGoToTab={handleGoToTab}
                onOpenPhoto={(idx) => setLightboxIndex(idx)}
                onUpdateTrip={onSaveTrip}
              />
            )}

            {activeTab === 'gastos' && (
              <VisitExpensesTab
                trip={currentTrip}
                allMunicipalityTrips={trips}
                isHome={isHome}
                totalExpensesCop={totalExpensesCop}
                dirty={dirtyTabs.gastos}
                isSaving={isSaving}
                hasSyncProblem={hasSyncProblem}
                formatSafePassportDate={formatSafePassportDate}
                passportToIsoDate={passportToIsoDate}
                onUpdateTrip={onSaveTrip}
                onMarkDirty={() => markTabDirty('gastos')}
                onDone={() => handleTabDone('gastos')}
                onRetrySync={() => onRetrySync?.()}
              />
            )}

            {activeTab === 'experiencia' && (
              <VisitExperienceTab
                municipality={municipality}
                trip={currentTrip}
                dirty={dirtyTabs.experiencia}
                isSaving={isSaving}
                hasSyncProblem={hasSyncProblem}
                formatSafePassportDate={formatSafePassportDate}
                passportToIsoDate={passportToIsoDate}
                onUpdateTrip={onSaveTrip}
                onMarkDirty={() => markTabDirty('experiencia')}
                onDone={() => handleTabDone('experiencia')}
                onRetrySync={() => onRetrySync?.()}
              />
            )}

            {activeTab === 'ruta' && (
              <VisitRouteWeatherTab
                municipality={municipality}
                trip={currentTrip}
                weatherData={weatherData}
                weatherLoading={weatherLoading}
                weatherError={weatherError}
                weatherIsFuture={weatherIsFuture}
                weatherHasCoords={weatherHasCoords}
                suggestedThermalFloor={suggestedThermalFloor}
                onRetryWeather={retryWeather}
                dirty={dirtyTabs.ruta}
                isSaving={isSaving}
                hasSyncProblem={hasSyncProblem}
                onUpdateTrip={onSaveTrip}
                onMarkDirty={() => markTabDirty('ruta')}
                onDone={() => handleTabDone('ruta')}
                onRetrySync={() => onRetrySync?.()}
              />
            )}

            {activeTab === 'fotos' && (
              <VisitPhotosTab
                municipality={municipality}
                trip={currentTrip}
                dirty={dirtyTabs.fotos}
                isSaving={isSaving}
                hasSyncProblem={hasSyncProblem}
                onUpdateTrip={onSaveTrip}
                onMarkDirty={() => markTabDirty('fotos')}
                onOpenLightbox={(idx) => setLightboxIndex(idx)}
                onRequestDeletePhoto={(photo) => setPhotoToDelete(photo)}
                onDone={() => handleTabDone('fotos')}
                onRetrySync={() => onRetrySync?.()}
              />
            )}
          </div>
        )}
      </div>

      {/* Modal: Registrar nueva visita */}
      {showNewVisitModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowNewVisitModal(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-visit-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddNewTrip}
            className="surface-card p-6 max-w-md w-full shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 id="new-visit-title" className="font-display text-2xl font-medium text-[var(--text-primary)]">
                  Nueva visita a {municipality.name}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Crea una entrada independiente en tu bitácora. Luego podrás añadir gastos y fotos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewVisitModal(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="new-visit-date"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Fecha de inicio
                </label>
                <div className="relative">
                  <Calendar
                    className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="new-visit-date"
                    type="date"
                    value={newVisitDate}
                    onChange={(e) => {
                      setNewVisitDate(e.target.value);
                      setNewVisitDateError(null);
                    }}
                    className="input-field w-full pl-9 pr-3 py-2.5 text-sm"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-visit-end-date"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Fecha de regreso <span className="font-normal text-[var(--text-muted)]">(opcional)</span>
                </label>
                <div className="relative">
                  <Calendar
                    className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="new-visit-end-date"
                    type="date"
                    min={newVisitDate}
                    value={newVisitEndDate}
                    onChange={(e) => {
                      setNewVisitEndDate(e.target.value);
                      setNewVisitDateError(null);
                    }}
                    className="input-field w-full pl-9 pr-3 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>

            {newVisitDateError && (
              <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
                {newVisitDateError}
              </p>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="new-visit-accommodation"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Hospedaje <span className="font-normal text-[var(--text-muted)]">(opcional)</span>
              </label>
              <input
                id="new-visit-accommodation"
                type="text"
                maxLength={150}
                value={newVisitAccommodation}
                onChange={(e) => setNewVisitAccommodation(e.target.value)}
                placeholder="Ej. Hotel boutique, finca cafetera, pasadía..."
                className="input-field w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-visit-summary"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Anécdota o resumen inicial (opcional)
              </label>
              <textarea
                id="new-visit-summary"
                value={newVisitSummary}
                onChange={(e) => setNewVisitSummary(e.target.value)}
                rows={3}
                placeholder="Ej. Puente festivo recorriendo fincas cafeteras y el mirador..."
                className="input-field w-full p-3 text-sm leading-relaxed"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewVisitModal(false)}
                className="btn-secondary flex-1 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-accent flex-1 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Crear visita
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Compartir Historia 9:16 */}
      {showStoryModal && currentTrip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setShowStoryModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="surface-card p-5 max-w-sm w-full space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-medium">Postal para Historia (9:16)</h3>
              <button
                type="button"
                onClick={() => setShowStoryModal(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              ref={(el) => {
                storyCardRef.current = el;
                if (storyImageRef && 'current' in storyImageRef) {
                  storyImageRef.current = el;
                }
              }}
              className="relative aspect-[9/16] max-h-[58vh] mx-auto rounded-2xl overflow-hidden bg-[#0F1216] text-white flex flex-col justify-between p-6 border border-white/15"
            >
              {storyImageUrl && (
                <img
                  src={storyImageUrl}
                  alt={municipality.name}
                  onError={onStoryImageError}
                  crossOrigin="anonymous"
                  className="absolute inset-0 w-full h-full object-cover opacity-55"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F1216] via-[#0F1216]/35 to-[#0F1216]/60" />

              <div className="relative z-10 flex items-center justify-between">
                <span className="font-mono-data text-[10px] uppercase tracking-[0.14em] px-2.5 py-1 rounded-md bg-white/15 backdrop-blur-xs">
                  Pasaporte Colombia
                </span>
                <span className="font-mono-data text-xs">{currentTrip.tripDate}</span>
              </div>

              <div className="relative z-10 space-y-2">
                <p className="font-mono-data text-[11px] uppercase tracking-widest text-white/75">
                  {municipality.departmentName}
                </p>
                <h4 className="font-display text-3xl font-medium leading-tight">
                  {municipality.name}
                </h4>
                {currentTrip.summary && (
                  <p className="text-xs text-white/85 line-clamp-3 leading-relaxed">
                    “{currentTrip.summary}”
                  </p>
                )}
                <div className="pt-2 flex items-center justify-between text-xs font-mono-data border-t border-white/15">
                  <span>★ {currentTrip.rating}/5</span>
                  <span>$ {formatThousands(totalExpensesCop)} COP</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={isGeneratingStory}
              onClick={() => void handleDownloadStory()}
              className="btn-accent w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isGeneratingStory ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{isGeneratingStory ? 'Generando imagen…' : 'Descargar PNG'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Lightbox fotográfico */}
      {lightboxPhoto && currentTrip && (
        <div
          className="fixed inset-0 z-[100] bg-black/92 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6"
          onClick={() => setLightboxIndex(null)}
        >
          <div className="flex items-center justify-between text-white" onClick={(e) => e.stopPropagation()}>
            <span className="font-mono-data text-xs text-white/80">
              {municipality.name} · Foto {(lightboxIndex ?? 0) + 1} de {currentTrip.photos.length}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
              aria-label="Cerrar visor"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="relative flex-1 flex items-center justify-center my-4"
            onClick={(e) => e.stopPropagation()}
          >
            {currentTrip.photos.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((prev) =>
                    prev !== null
                      ? (prev - 1 + currentTrip.photos.length) % currentTrip.photos.length
                      : 0
                  )
                }
                className="absolute left-2 sm:left-6 p-3 rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer"
                aria-label="Foto anterior"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              src={lightboxPhoto.url}
              alt={lightboxPhoto.caption || municipality.name}
              referrerPolicy="no-referrer"
              className="max-h-[72vh] max-w-full object-contain rounded-xl"
            />

            {currentTrip.photos.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((prev) =>
                    prev !== null ? (prev + 1) % currentTrip.photos.length : 0
                  )
                }
                className="absolute right-2 sm:right-6 p-3 rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer"
                aria-label="Foto siguiente"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="text-center text-white/90 text-xs sm:text-sm max-w-2xl mx-auto space-y-0.5">
            {lightboxPhoto.title && (
              <p className="font-semibold text-white">{lightboxPhoto.title}</p>
            )}
            <p className={lightboxPhoto.title ? 'text-white/75 text-xs' : ''}>
              {lightboxPhoto.caption ||
                (!lightboxPhoto.title ? `${municipality.name}, ${municipality.departmentName}` : '')}
            </p>
          </div>
        </div>
      )}

      {/* Diálogos de confirmación accesibles */}
      <ConfirmDialog
        open={showDeleteConfirm}
        destructive
        title="¿Eliminar esta visita?"
        description={`Se borrarán los gastos, notas y fotografías de la visita del ${currentTrip?.tripDate ?? ''}. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar visita"
        onConfirm={handleDeleteTripConfirmed}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      <ConfirmDialog
        open={Boolean(photoToDelete)}
        destructive
        title="¿Eliminar esta fotografía?"
        description="La imagen se eliminará de esta visita y del Muro de Recuerdos."
        confirmLabel="Eliminar foto"
        onConfirm={handleConfirmDeletePhoto}
        onCancel={() => setPhotoToDelete(null)}
      />

      <ConfirmDialog
        open={showHomeChangeConfirm}
        title="¿Quitar marca de Casa?"
        description={`${municipality.name} dejará de figurar como tu ciudad hogar. Podrás marcar cualquier otro municipio en cualquier momento.`}
        confirmLabel="Quitar marca"
        onConfirm={() => {
          onSetHomeMunicipality?.(null);
          setShowHomeChangeConfirm(false);
        }}
        onCancel={() => setShowHomeChangeConfirm(false)}
      />
    </div>
  );
};
