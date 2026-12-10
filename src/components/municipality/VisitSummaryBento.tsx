import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkCheck,
  Camera,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudRain,
  CloudSun,
  Compass,
  Feather,
  Image as ImageIcon,
  Plus,
  Star,
  Sun,
  Users,
  UtensilsCrossed,
  Wallet
} from 'lucide-react';
import { Municipality, TripEntry, TripPhoto } from '../../types';
import {
  GastronomyStampIllustration,
  JournalStampIllustration,
  RecommendationsStampIllustration,
  RouteStampIllustration,
  WeatherStampIllustration,
  type WeatherStampVariant
} from '../summaryIcons';
import {
  getCategoryVisual,
  isFixedCategory,
  isTransportCategory,
  normalizeCategory
} from '../../utils/expenseCategories';
import { getThermalFloorLabel, type ThermalFloor, type TripWeather } from '../../services/weather';
import { TravelTagIcon } from './TripTagsAndCompanionsEditor';

export type VisitTabId = 'resumen' | 'gastos' | 'experiencia' | 'ruta' | 'fotos';

interface VisitSummaryBentoProps {
  municipality: Municipality;
  trip: TripEntry;
  visitNumber: number;
  isHome: boolean;
  totalExpensesCop: number;
  weatherData: TripWeather | null;
  suggestedThermalFloor: ThermalFloor | null;
  onGoToTab: (tab: VisitTabId) => void;
  onOpenPhoto: (index: number) => void;
  onUpdateTrip: (next: TripEntry) => void;
}

const formatThousands = (val: number) =>
  new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Math.max(0, Math.round(val || 0)));

function resolveWeatherStampVariant(
  weatherData: TripWeather | null,
  weatherCondition?: string | null,
  climateNotes?: string
): WeatherStampVariant {
  if (weatherData && typeof weatherData.weatherCode === 'number') {
    const code = weatherData.weatherCode;
    if (code === 0 || code === 1) return 'sun';
    if (code === 2) return 'mixed';
    if (code === 3 || code === 45 || code === 48) return 'cloudy';
    if (code >= 51) return 'rain';
  }
  const text = `${weatherData?.description ?? ''} ${weatherCondition ?? ''} ${climateNotes ?? ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (/(lluv|aguacer|torment|chubasc|llovizn|rain|storm|drizzle)/.test(text)) return 'rain';
  if (/(despejad|solead|sol\b|clear|sunny)/.test(text)) return 'sun';
  if (/(nublad|cubiert|niebl|neblin|overcast|fog|cloudy)/.test(text)) return 'cloudy';
  return 'mixed';
}

const CarouselPhotoTile: React.FC<{
  photo: TripPhoto;
  index: number;
  onOpen: () => void;
}> = ({ photo, index, onOpen }) => {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setStatus('loading');
    if (imgRef.current && imgRef.current.complete) {
      setStatus(imgRef.current.naturalWidth > 0 ? 'loaded' : 'error');
    }
  }, [photo.url]);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative h-36 sm:h-40 aspect-[4/3] shrink-0 snap-start rounded-xl overflow-hidden bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
      aria-label={photo.caption ? `Abrir foto: ${photo.caption}` : `Abrir foto ${index + 1}`}
    >
      {status === 'loading' && <div className="absolute inset-0 bg-[var(--bg-surface-2)] animate-pulse" />}
      {status === 'error' ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[var(--text-muted)] p-2">
          <ImageIcon className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px]">No disponible</span>
        </div>
      ) : (
        <img
          ref={imgRef}
          src={photo.url}
          alt={photo.caption || `Foto ${index + 1}`}
          loading="lazy"
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
          className={`w-full h-full object-cover transition-all duration-300 group-hover:scale-105 ${
            status === 'loaded' ? 'opacity-100' : 'opacity-0'
          }`}
          referrerPolicy="no-referrer"
        />
      )}
    </button>
  );
};

export const VisitSummaryBento: React.FC<VisitSummaryBentoProps> = ({
  municipality,
  trip,
  visitNumber,
  isHome,
  totalExpensesCop,
  weatherData,
  suggestedThermalFloor,
  onGoToTab,
  onOpenPhoto,
  onUpdateTrip
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const photosList = trip.photos || [];

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      const maxScroll = el.scrollWidth - el.clientWidth;
      setCanScrollLeft(el.scrollLeft > 4);
      setCanScrollRight(maxScroll - el.scrollLeft > 4);
    };
    const raf = requestAnimationFrame(update);
    el.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('scroll', update);
      ro?.disconnect();
    };
  }, [photosList.length]);

  const scrollPhotos = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.8, 220), behavior: 'smooth' });
  };

  // Desglose financiero unificado (sin duplicar tarjetas de gastos)
  const categoryTotals = new Map<string, number>();
  (trip.expenses || []).forEach((exp) => {
    const amt = Number(exp.amountCop) || 0;
    if (amt <= 0) return;
    const cat = isTransportCategory(exp.category)
      ? 'Transporte'
      : normalizeCategory(exp.category || 'Otros');
    categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + amt);
  });

  const sortedBreakdown = Array.from(categoryTotals.entries())
    .map(([category, total]) => ({
      category,
      total,
      pct: totalExpensesCop > 0 ? Math.round((total / totalExpensesCop) * 100) : 0,
      visual: getCategoryVisual(category)
    }))
    .sort((a, b) => b.total - a.total);

  const meaningfulExpensesCount = (trip.expenses || []).filter(
    (e) =>
      (Number(e.amountCop) || 0) > 0 ||
      (e.notes || '').trim().length > 0 ||
      !isFixedCategory(e.category)
  ).length;

  const favDish = (trip.favoriteDish || '').trim();
  const foodReview = (trip.foodReview || '').trim();
  const hasFood = Boolean(favDish || foodReview);

  const roadCond = trip.transport?.roadCondition || trip.roadCondition || '';
  const tMode = trip.transport?.transportMode || trip.transportMode || '';
  const tTolls = trip.transport?.tollCount ?? trip.tollCount ?? 0;
  const tNotes = (trip.transport?.notes ?? trip.transportNotes ?? '').trim();
  const hasTransport = Boolean(roadCond || tMode || tTolls > 0 || tNotes);

  const activeFloor = trip.climateFeeling || suggestedThermalFloor || '';
  const activeFloorLabel = getThermalFloorLabel(activeFloor);
  const climateNotesText = (trip.climateNotes || '').trim();
  const meanTemp = weatherData
    ? Math.round(weatherData.tempMean)
    : typeof trip.weatherAvgTempC === 'number' && Number.isFinite(trip.weatherAvgTempC)
      ? Math.round(trip.weatherAvgTempC)
      : null;
  const weatherStampVariant = resolveWeatherStampVariant(
    weatherData,
    trip.weatherCondition,
    climateNotesText
  );
  const WeatherHeaderIcon =
    weatherStampVariant === 'sun'
      ? Sun
      : weatherStampVariant === 'rain'
        ? CloudRain
        : weatherStampVariant === 'cloudy'
          ? Cloud
          : CloudSun;

  const anecdotesText = (trip.summary || '').trim();
  const notesText = (trip.doNotForgetNotes || '').trim();

  const handleCardKey = (e: React.KeyboardEvent<HTMLDivElement>, tab: VisitTabId) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onGoToTab(tab);
    }
  };

  const chipClass =
    'inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-secondary)]';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* 1) FOTOS DE LA VISITA (8 cols) */}
      <div className="lg:col-span-8 surface-card p-5 flex flex-col justify-between gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono-data text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span>
                Visita {visitNumber} · {trip.tripDate}
                {trip.endDate ? ` – ${trip.endDate}` : ''}
              </span>
              <span className="inline-flex items-center gap-1">
                · <Users className="w-3 h-3 text-accent-readable" aria-hidden="true" />
                {trip.travelersCount || 1}{' '}
                {(trip.travelersCount || 1) === 1 ? 'persona' : 'personas'}
                {trip.companions && trip.companions.length > 0
                  ? ` · ${trip.companions.join(', ')}`
                  : ''}
              </span>
              {trip.accommodation ? <span>· {trip.accommodation}</span> : null}
            </p>
            <h3 className="text-base font-semibold text-[var(--text-primary)] mt-0.5">
              Recuerdos de {municipality.name}
            </h3>
            {trip.tags && trip.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                {trip.tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--bg-surface-2)] border border-dashed border-[var(--border-strong)] text-[var(--text-secondary)]"
                  >
                    <TravelTagIcon name={tag.icon} className="w-2.5 h-2.5 text-accent-readable" />
                    <span>{tag.name}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onGoToTab('fotos')}
            className="text-xs font-semibold text-accent-readable hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Fotos (<span className="font-mono-data">{photosList.length}</span>)
            </span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {photosList.length === 0 ? (
          <button
            type="button"
            onClick={() => onGoToTab('fotos')}
            className="w-full h-36 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-2)]/50 hover:bg-[var(--bg-surface-2)] transition-colors flex flex-col items-center justify-center gap-2 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl accent-feedback-badge flex items-center justify-center">
              <Plus className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Aún no hay fotos en esta visita · Añadir recuerdos
            </span>
          </button>
        ) : (
          <div className="relative">
            {canScrollLeft && (
              <button
                type="button"
                onClick={() => scrollPhotos(-1)}
                className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-[var(--bg-surface)]/95 border border-[var(--border-strong)] shadow-md items-center justify-center cursor-pointer"
                aria-label="Desplazar fotos a la izquierda"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            <div
              ref={scrollRef}
              className="flex items-stretch gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar"
            >
              {photosList.map((photo, idx) => (
                <CarouselPhotoTile
                  key={photo.id}
                  photo={photo}
                  index={idx}
                  onOpen={() => onOpenPhoto(idx)}
                />
              ))}

              <button
                type="button"
                onClick={() => onGoToTab('fotos')}
                className="h-36 sm:h-40 aspect-[4/3] shrink-0 snap-start rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-2)]/50 hover:bg-[var(--bg-surface-2)] transition-colors flex flex-col items-center justify-center gap-2 p-3 cursor-pointer"
              >
                <span className="w-8 h-8 rounded-lg accent-feedback-badge flex items-center justify-center">
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Añadir foto
                </span>
              </button>
            </div>

            {canScrollRight && (
              <button
                type="button"
                onClick={() => scrollPhotos(1)}
                className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-[var(--bg-surface)]/95 border border-[var(--border-strong)] shadow-md items-center justify-center cursor-pointer"
                aria-label="Desplazar fotos a la derecha"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* 2) TARJETA ÚNICA DE FINANZAS (4 cols — elimina duplicación del SRS) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onGoToTab('gastos')}
        onKeyDown={(e) => handleCardKey(e, 'gastos')}
        className="lg:col-span-4 surface-card-interactive p-5 flex flex-col justify-between gap-4 cursor-pointer group"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono-data text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
              <Wallet className="w-3.5 h-3.5 text-accent-readable" aria-hidden="true" />
              <span>Finanzas de la visita</span>
            </span>
            <span className="text-xs font-semibold text-accent-readable group-hover:underline">
              {totalExpensesCop > 0 ? 'Gestionar ›' : 'Agregar ›'}
            </span>
          </div>

          <div>
            <p className="font-mono-data text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
              $ {formatThousands(totalExpensesCop)}
              <span className="text-xs font-normal text-[var(--text-muted)] ml-1.5">COP</span>
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {isHome && totalExpensesCop === 0
                ? 'Ciudad hogar · Balance $0 válido'
                : `${meaningfulExpensesCount} ${
                    meaningfulExpensesCount === 1 ? 'gasto registrado' : 'gastos registrados'
                  }`}
            </p>
            {totalExpensesCop > 0 && (trip.travelersCount || 1) > 1 && (
              <p className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] font-mono-data text-[11px] text-[var(--text-secondary)]">
                <Users className="w-3 h-3 text-accent-readable flex-shrink-0" aria-hidden="true" />
                <span>
                  ≈ $ {formatThousands(totalExpensesCop / (trip.travelersCount || 1))} COP / persona
                  ({trip.travelersCount} personas)
                </span>
              </p>
            )}
          </div>
        </div>

        {/* Barra apilada + desglose por categorías */}
        <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
          {sortedBreakdown.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Registra gastos en Comida, Transporte, Hospedaje u Otros.
            </p>
          ) : (
            <>
              <div className="w-full h-2 rounded-full bg-[var(--bg-surface-2)] overflow-hidden flex gap-0.5">
                {sortedBreakdown.map((item) => (
                  <div
                    key={item.category}
                    style={{
                      width: `${Math.max(4, item.pct)}%`,
                      backgroundColor: item.visual.chartColor
                    }}
                    title={`${item.category}: $ ${formatThousands(item.total)} (${item.pct}%)`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sortedBreakdown.slice(0, 4).map((item) => (
                  <span
                    key={item.category}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]"
                  >
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: item.visual.chartColor }}
                    />
                    <span className="text-[var(--text-secondary)] truncate max-w-[85px]">
                      {item.category}
                    </span>
                    <span className="font-mono-data font-medium text-[var(--text-primary)]">
                      ${formatThousands(item.total)}
                    </span>
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 3) GASTRONOMÍA (4 cols — Sello grabado de pasaporte) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onGoToTab('experiencia')}
        onKeyDown={(e) => handleCardKey(e, 'experiencia')}
        className="lg:col-span-4 surface-card-interactive relative overflow-hidden p-5 min-h-[172px] flex flex-col justify-between gap-3 cursor-pointer group"
      >
        <div
          aria-hidden="true"
          className="absolute -right-2 -bottom-2 pointer-events-none select-none text-[#5B2834]/25 dark:text-[#E5DDD0]/18 group-hover:text-[#5B2834]/42 dark:group-hover:text-[#E5DDD0]/32 transition-all duration-300 ease-out -rotate-6 group-hover:scale-105 [mask-image:radial-gradient(ellipse_115%_115%_at_76%_76%,#000_60%,transparent_100%)]"
        >
          <GastronomyStampIllustration className="w-[108px] h-[108px]" />
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 bg-[#F4EFE6] dark:bg-white/5 border border-[#E5DDD0] dark:border-white/10 text-[#5B2834] dark:text-[#E5DDD0]"
            >
              <UtensilsCrossed className="w-3.5 h-3.5" strokeWidth={1.75} />
            </span>
            <h4 className="text-base font-semibold text-[var(--text-primary)] truncate">
              Gastronomía
            </h4>
          </div>
          <span className="text-xs font-semibold text-accent-readable group-hover:underline shrink-0">
            {hasFood ? 'Editar ›' : 'Agregar ›'}
          </span>
        </div>

        <div className="relative z-10 space-y-2 pr-20">
          {favDish ? (
            <span className={chipClass}>{favDish}</span>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">Sin plato destacado aún</span>
          )}
          {foodReview && (
            <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
              {foodReview}
            </p>
          )}
        </div>
      </div>

      {/* 4) RUTA Y TRANSPORTE (4 cols — Sello cartográfico de pasaporte) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onGoToTab('ruta')}
        onKeyDown={(e) => handleCardKey(e, 'ruta')}
        className="lg:col-span-4 surface-card-interactive relative overflow-hidden p-5 min-h-[172px] flex flex-col justify-between gap-3 cursor-pointer group"
      >
        <div
          aria-hidden="true"
          className="absolute -right-2 -bottom-2 pointer-events-none select-none text-[#5B2834]/25 dark:text-[#E5DDD0]/18 group-hover:text-[#5B2834]/42 dark:group-hover:text-[#E5DDD0]/32 transition-all duration-300 ease-out group-hover:scale-105 [mask-image:radial-gradient(ellipse_115%_115%_at_76%_76%,#000_60%,transparent_100%)]"
        >
          <RouteStampIllustration className="w-[108px] h-[108px]" />
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 bg-[#F4EFE6] dark:bg-white/5 border border-[#E5DDD0] dark:border-white/10 text-[#5B2834] dark:text-[#E5DDD0]"
            >
              <Compass className="w-3.5 h-3.5" strokeWidth={1.75} />
            </span>
            <h4 className="text-base font-semibold text-[var(--text-primary)] truncate">
              Ruta y transporte
            </h4>
          </div>
          <span className="text-xs font-semibold text-accent-readable group-hover:underline shrink-0">
            {hasTransport ? 'Editar ›' : 'Agregar ›'}
          </span>
        </div>

        <div className="relative z-10 space-y-2 pr-20">
          {!hasTransport ? (
            <p className="text-xs text-[var(--text-muted)]">
              Registra el medio de transporte, estado de la vía y peajes.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {tMode && <span className={chipClass}>{tMode}</span>}
                {roadCond && <span className={chipClass}>Vía: {roadCond}</span>}
                <span className={chipClass}>
                  {tTolls} {tTolls === 1 ? 'peaje' : 'peajes'}
                </span>
              </div>
              {tNotes && (
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                  {tNotes}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* 5) CLIMA Y PISO TÉRMICO (4 cols — Grabado meteorológico de bitácora) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onGoToTab('ruta')}
        onKeyDown={(e) => handleCardKey(e, 'ruta')}
        className="lg:col-span-4 surface-card-interactive relative overflow-hidden p-5 min-h-[172px] flex flex-col justify-between gap-3 cursor-pointer group"
      >
        <div
          aria-hidden="true"
          className="absolute -right-2 -bottom-2 pointer-events-none select-none text-[#5B2834]/25 dark:text-[#E5DDD0]/18 group-hover:text-[#5B2834]/42 dark:group-hover:text-[#E5DDD0]/32 transition-all duration-300 ease-out group-hover:scale-105 [mask-image:radial-gradient(ellipse_115%_115%_at_76%_76%,#000_60%,transparent_100%)]"
        >
          <WeatherStampIllustration variant={weatherStampVariant} className="w-[108px] h-[108px]" />
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 bg-[#F4EFE6] dark:bg-white/5 border border-[#E5DDD0] dark:border-white/10 text-[#5B2834] dark:text-[#E5DDD0]"
            >
              <WeatherHeaderIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            </span>
            <h4 className="text-base font-semibold text-[var(--text-primary)] truncate">Clima</h4>
          </div>
          <span className="text-xs font-semibold text-accent-readable group-hover:underline shrink-0">
            Ver detalle ›
          </span>
        </div>

        <div className="relative z-10 space-y-2 pr-20">
          <div className="flex flex-wrap items-baseline gap-2">
            {meanTemp !== null && (
              <span className="font-mono-data text-2xl font-semibold text-[var(--text-primary)]">
                {meanTemp}°C
              </span>
            )}
            {activeFloorLabel && <span className={chipClass}>{activeFloorLabel}</span>}
          </div>
          <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
            {climateNotesText ||
              weatherData?.description ||
              trip.weatherCondition ||
              'Consulta el clima histórico y añade tu percepción personal.'}
          </p>
        </div>
      </div>

      {/* 6) ANÉCDOTAS E HISTORIA + CALIFICACIÓN (6 cols — Sello editorial) */}
      <div className="lg:col-span-6 surface-card relative overflow-hidden p-5 flex flex-col justify-between gap-3.5 group">
        <div
          aria-hidden="true"
          className="absolute -right-2 -bottom-2 pointer-events-none select-none text-[#5B2834]/22 dark:text-[#E5DDD0]/16 group-hover:text-[#5B2834]/38 dark:group-hover:text-[#E5DDD0]/28 transition-all duration-300 ease-out rotate-3 group-hover:scale-105 [mask-image:radial-gradient(ellipse_115%_115%_at_76%_76%,#000_60%,transparent_100%)]"
        >
          <JournalStampIllustration className="w-[104px] h-[104px]" />
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="w-7 h-7 mt-0.5 rounded-full flex items-center justify-center flex-shrink-0 bg-[#F4EFE6] dark:bg-white/5 border border-[#E5DDD0] dark:border-white/10 text-[#5B2834] dark:text-[#E5DDD0]"
            >
              <Feather className="w-3.5 h-3.5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <h4 className="text-base font-semibold text-[var(--text-primary)]">
                Anécdotas e historia del viaje
              </h4>
              <p className="text-xs text-[var(--text-muted)]">
                Calificación general y relato memorable de la visita
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1" role="group" aria-label="Calificación del viaje">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => onUpdateTrip({ ...trip, rating: star })}
                className="p-0.5 cursor-pointer hover:scale-110 transition-transform"
                aria-label={`Calificar con ${star} estrellas`}
              >
                <Star
                  className={`w-4 h-4 ${
                    star <= trip.rating
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-[var(--border-strong)]'
                  }`}
                />
              </button>
            ))}
            <span className="font-mono-data text-xs font-semibold text-[var(--text-secondary)] ml-1">
              {trip.rating}/5
            </span>
          </div>
        </div>

        <div className="relative z-10">
          <textarea
            value={trip.summary}
            onChange={(e) => onUpdateTrip({ ...trip, summary: e.target.value })}
            rows={3}
            placeholder="Cuenta qué hizo especial este viaje, momentos inolvidables o lugares descubiertos..."
            className="input-field w-full p-3 text-sm leading-relaxed resize-none"
          />
        </div>
      </div>

      {/* 7) RECOMENDACIONES / NO OLVIDAR (6 cols — Sello editorial de libreta) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onGoToTab('experiencia')}
        onKeyDown={(e) => handleCardKey(e, 'experiencia')}
        className="lg:col-span-6 surface-card-interactive relative overflow-hidden p-5 flex flex-col justify-between gap-3 cursor-pointer group"
      >
        <div
          aria-hidden="true"
          className="absolute -right-2 -bottom-2 pointer-events-none select-none text-[#5B2834]/22 dark:text-[#E5DDD0]/16 group-hover:text-[#5B2834]/40 dark:group-hover:text-[#E5DDD0]/30 transition-all duration-300 ease-out -rotate-[5deg] group-hover:scale-105 [mask-image:radial-gradient(ellipse_115%_115%_at_76%_76%,#000_60%,transparent_100%)]"
        >
          <RecommendationsStampIllustration className="w-[108px] h-[108px]" />
        </div>

        <div className="relative z-10 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="w-7 h-7 mt-0.5 rounded-full flex items-center justify-center flex-shrink-0 bg-[#F4EFE6] dark:bg-white/5 border border-[#E5DDD0] dark:border-white/10 text-[#5B2834] dark:text-[#E5DDD0]"
            >
              <BookmarkCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <h4 className="text-base font-semibold text-[var(--text-primary)]">
                Recomendaciones · No olvidar
              </h4>
              <p className="text-xs text-[var(--text-muted)]">
                Recordatorios prácticos para volver o recomendar
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-accent-readable group-hover:underline shrink-0 pt-1">
            {notesText ? 'Editar ›' : 'Agregar ›'}
          </span>
        </div>

        <div className="relative z-10 pr-24 flex-1">
          {notesText ? (
            <p className="text-sm text-[var(--text-secondary)] whitespace-pre-line line-clamp-4 leading-relaxed">
              {notesText}
            </p>
          ) : (
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Ej.: llevar chaqueta impermeable, reservar restaurante con anticipación, mejores horas
              para salir…
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
