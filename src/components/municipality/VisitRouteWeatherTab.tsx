import React from 'react';
import {
  Car,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  Minus,
  Plus,
  RefreshCw,
  Snowflake,
  Sun,
  Thermometer,
  Wind
} from 'lucide-react';
import { Municipality, TripEntry } from '../../types';
import {
  type ThermalFloor,
  type TripWeather,
  type WeatherIconName
} from '../../services/weather';
import { DoneButton } from '../DoneButton';

interface VisitRouteWeatherTabProps {
  municipality: Municipality;
  trip: TripEntry;
  weatherData: TripWeather | null;
  weatherLoading: boolean;
  weatherError: string | null;
  weatherIsFuture: boolean;
  weatherHasCoords: boolean;
  suggestedThermalFloor: ThermalFloor | null;
  onRetryWeather: () => void;
  dirty: boolean;
  isSaving: boolean;
  hasSyncProblem: boolean;
  onUpdateTrip: (next: TripEntry) => void;
  onMarkDirty: () => void;
  onDone: () => void;
  onRetrySync: () => void;
}

const TRANSPORT_MODES = [
  'Carro propio',
  'Moto',
  'Bus / Flota',
  'Avión',
  'Camioneta / 4x4',
  'Bicicleta',
  'Otro'
];

const ROAD_CONDITIONS = ['Excelente', 'Buena', 'Aceptable', 'Mala'];

const THERMAL_FLOOR_OPTIONS: Array<{
  value: ThermalFloor;
  label: string;
  rangeHint: string;
  dotColor: string;
}> = [
  { value: 'caliente', label: 'Tierra caliente', rangeHint: '< 1.000 m', dotColor: '#FDBA74' },
  { value: 'templado', label: 'Tierra templada', rangeHint: '1.000 – 2.000 m', dotColor: '#86EFAC' },
  { value: 'frio', label: 'Tierra fría', rangeHint: '2.000 – 3.000 m', dotColor: '#93C5FD' },
  { value: 'paramo', label: 'Páramo', rangeHint: '> 3.000 m', dotColor: '#C4B5FD' }
];

const formatThousands = (val: number) =>
  new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Math.max(0, Math.round(val)));

const renderWeatherIcon = (icon: WeatherIconName, className = 'w-6 h-6') => {
  switch (icon) {
    case 'sun':
      return <Sun className={className} />;
    case 'cloud-sun':
      return <CloudSun className={className} />;
    case 'cloud':
      return <Cloud className={className} />;
    case 'cloud-fog':
      return <CloudFog className={className} />;
    case 'cloud-drizzle':
      return <CloudDrizzle className={className} />;
    case 'cloud-rain':
      return <CloudRain className={className} />;
    case 'snowflake':
      return <Snowflake className={className} />;
    case 'cloud-lightning':
      return <CloudLightning className={className} />;
    default:
      return <CloudSun className={className} />;
  }
};

export const VisitRouteWeatherTab: React.FC<VisitRouteWeatherTabProps> = ({
  municipality,
  trip,
  weatherData,
  weatherLoading,
  weatherError,
  weatherIsFuture,
  weatherHasCoords,
  suggestedThermalFloor,
  onRetryWeather,
  dirty,
  isSaving,
  hasSyncProblem,
  onUpdateTrip,
  onMarkDirty,
  onDone,
  onRetrySync
}) => {
  const currentMode = trip.transport?.transportMode || trip.transportMode || 'Carro propio';
  const currentRoad = trip.transport?.roadCondition || trip.roadCondition || 'Buena';
  const currentTolls = trip.transport?.tollCount ?? trip.tollCount ?? 0;
  const currentTransportNotes = trip.transport?.notes ?? trip.transportNotes ?? '';

  const updateTransport = (patch: {
    transportMode?: string;
    roadCondition?: string;
    tollCount?: number;
    notes?: string;
  }) => {
    const nextMode = patch.transportMode ?? currentMode;
    const nextRoad = patch.roadCondition ?? currentRoad;
    const nextTolls = Math.max(0, Math.min(50, patch.tollCount ?? currentTolls));
    const nextNotes = patch.notes ?? currentTransportNotes;

    onMarkDirty();
    onUpdateTrip({
      ...trip,
      transportMode: nextMode,
      roadCondition: nextRoad,
      tollCount: nextTolls,
      hasTolls: nextTolls > 0,
      transportNotes: nextNotes,
      transport: {
        transportMode: nextMode,
        roadCondition: nextRoad,
        tollCount: nextTolls,
        hasTolls: nextTolls > 0,
        notes: nextNotes
      }
    });
  };

  const updateClimate = (patch: Partial<Pick<TripEntry, 'climateFeeling' | 'climateNotes'>>) => {
    onMarkDirty();
    onUpdateTrip({ ...trip, ...patch });
  };

  return (
    <div className="space-y-5">
      {/* Bloque 1: Ruta y Transporte */}
      <section className="surface-card p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Car className="w-4 h-4 text-accent-readable" strokeWidth={1.75} aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Ruta y transporte
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Cómo llegaste a {municipality.name} y en qué estado encontraste la carretera
            </p>
          </div>
        </div>

        {/* Medio de transporte */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
            Medio de transporte
          </label>
          <div className="flex flex-wrap gap-2">
            {TRANSPORT_MODES.map((mode) => {
              const active = currentMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateTransport({ transportMode: mode })}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    active ? 'btn-accent' : 'btn-secondary'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </div>

        {/* Estado de la vía + Peajes */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-8 space-y-2">
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              Estado de la carretera
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ROAD_CONDITIONS.map((cond) => {
                const active = currentRoad === cond;
                return (
                  <button
                    key={cond}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateTransport({ roadCondition: cond })}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      active ? 'btn-accent' : 'btn-secondary'
                    }`}
                  >
                    {cond}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-4 space-y-2">
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              Número de peajes
            </label>
            <div className="flex items-center justify-between gap-2 p-1 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => updateTransport({ tollCount: Math.max(0, currentTolls - 1) })}
                className="w-8 h-8 rounded-lg hover:bg-[var(--bg-surface-hover)] flex items-center justify-center cursor-pointer"
                aria-label="Disminuir peajes"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="font-mono-data text-sm font-semibold text-[var(--text-primary)]">
                {currentTolls}
              </span>
              <button
                type="button"
                onClick={() => updateTransport({ tollCount: currentTolls + 1 })}
                className="w-8 h-8 rounded-lg hover:bg-[var(--bg-surface-hover)] flex items-center justify-center cursor-pointer"
                aria-label="Aumentar peajes"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Notas de ruta */}
        <div className="space-y-1.5">
          <label
            htmlFor="trip-transport-notes"
            className="block text-xs font-semibold text-[var(--text-secondary)]"
          >
            Observaciones de la ruta
          </label>
          <textarea
            id="trip-transport-notes"
            value={currentTransportNotes}
            onChange={(e) => updateTransport({ notes: e.target.value })}
            rows={2}
            placeholder="Desvíos, derrumbes, tiempo de recorrido, recomendaciones de parqueadero..."
            className="input-field w-full p-3 text-sm leading-relaxed"
          />
        </div>
      </section>

      {/* Bloque 2: Clima histórico (Open-Meteo) y Piso térmico */}
      <section className="surface-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CloudSun className="w-4 h-4 text-accent-readable" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Clima histórico y piso térmico
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Registro del {trip.tripDate} en {municipality.name} (Open-Meteo)
              </p>
            </div>
          </div>
        </div>

        {/* Tarjeta Open-Meteo */}
        <div className="p-4 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] space-y-3">
          {weatherLoading ? (
            <div className="space-y-3 animate-pulse" aria-label="Consultando clima histórico">
              <div className="h-5 w-48 rounded bg-[var(--bg-surface-hover)]" />
              <div className="grid grid-cols-3 gap-2">
                <div className="h-12 rounded-lg bg-[var(--bg-surface-hover)]" />
                <div className="h-12 rounded-lg bg-[var(--bg-surface-hover)]" />
                <div className="h-12 rounded-lg bg-[var(--bg-surface-hover)]" />
              </div>
            </div>
          ) : weatherIsFuture ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Fecha futura: los datos meteorológicos históricos estarán disponibles cuando pase la
              fecha del viaje. Puedes registrar tu percepción manualmente abajo.
            </p>
          ) : !weatherHasCoords ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Este municipio no cuenta con coordenadas para consultar el clima histórico.
            </p>
          ) : weatherError || !weatherData ? (
            typeof trip.weatherAvgTempC === 'number' || Boolean(trip.weatherCondition) ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl accent-feedback-badge flex items-center justify-center flex-shrink-0">
                    <CloudSun className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {trip.weatherCondition || 'Clima registrado'}
                    </p>
                    <p className="font-mono-data text-xs text-[var(--text-muted)]">
                      {typeof trip.weatherAvgTempC === 'number'
                        ? `Media ${trip.weatherAvgTempC} °C · `
                        : ''}
                      Guardado en tu bitácora
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onRetryWeather}
                  className="btn-secondary px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Actualizar</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[var(--text-secondary)]">
                  No se pudo obtener el clima histórico en este momento. Puedes continuar guardando tu
                  percepción personal.
                </p>
                <button
                  type="button"
                  onClick={onRetryWeather}
                  className="btn-secondary px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reintentar</span>
                </button>
              </div>
            )
          ) : (
            <>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl accent-feedback-badge flex items-center justify-center flex-shrink-0">
                  {renderWeatherIcon(weatherData.icon, 'w-5 h-5')}
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {weatherData.description}
                  </p>
                  <p className="font-mono-data text-xs text-[var(--text-muted)]">
                    Media {Math.round(weatherData.tempMean)} °C
                    {weatherData.elevationM !== null
                      ? ` · Altitud ${formatThousands(weatherData.elevationM)} m s. n. m.`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center gap-2.5">
                  <Thermometer className="w-4 h-4 text-accent-readable flex-shrink-0" aria-hidden="true" />
                  <div>
                    <span className="block text-[10px] uppercase font-mono-data text-[var(--text-muted)]">
                      Máx / Mín
                    </span>
                    <span className="font-mono-data text-xs font-semibold text-[var(--text-primary)]">
                      {Math.round(weatherData.tempMax)}° / {Math.round(weatherData.tempMin)}°C
                    </span>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center gap-2.5">
                  <Droplets className="w-4 h-4 text-sky-400 flex-shrink-0" aria-hidden="true" />
                  <div>
                    <span className="block text-[10px] uppercase font-mono-data text-[var(--text-muted)]">
                      Precipitación
                    </span>
                    <span className="font-mono-data text-xs font-semibold text-[var(--text-primary)]">
                      {weatherData.precipitationMm} mm
                    </span>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center gap-2.5">
                  <Wind className="w-4 h-4 text-teal-400 flex-shrink-0" aria-hidden="true" />
                  <div>
                    <span className="block text-[10px] uppercase font-mono-data text-[var(--text-muted)]">
                      Viento máx.
                    </span>
                    <span className="font-mono-data text-xs font-semibold text-[var(--text-primary)]">
                      {Math.round(weatherData.windMax)} km/h
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Selector de piso térmico */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              Piso térmico percibido
            </label>
            {suggestedThermalFloor && !trip.climateFeeling && (
              <span className="font-mono-data text-[10px] text-[var(--text-muted)]">
                Sugerido por altitud:{' '}
                {THERMAL_FLOOR_OPTIONS.find((o) => o.value === suggestedThermalFloor)?.label}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {THERMAL_FLOOR_OPTIONS.map((opt) => {
              const isSelected = trip.climateFeeling === opt.value;
              const isSuggested = !trip.climateFeeling && suggestedThermalFloor === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    updateClimate({ climateFeeling: isSelected ? '' : opt.value })
                  }
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'accent-feedback-badge'
                      : isSuggested
                        ? 'bg-[var(--bg-surface-2)] border-[var(--border-strong)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-surface-2)]/60 border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: opt.dotColor }}
                    />
                    <span className="text-xs font-semibold truncate">{opt.label}</span>
                  </div>
                  <span className="block font-mono-data text-[10px] opacity-75 mt-1">
                    {opt.rangeHint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Percepción personal */}
        <div className="space-y-1.5">
          <label
            htmlFor="trip-climate-notes"
            className="block text-xs font-semibold text-[var(--text-secondary)]"
          >
            Percepción personal del clima
          </label>
          <textarea
            id="trip-climate-notes"
            value={trip.climateNotes || ''}
            onChange={(e) => updateClimate({ climateNotes: e.target.value })}
            rows={2}
            placeholder="Ej. Soleado en la mañana, brisa fresca y lluvia ligera al atardecer..."
            className="input-field w-full p-3 text-sm leading-relaxed"
          />
        </div>

        <DoneButton
          dirty={dirty}
          isSaving={isSaving}
          hasSyncProblem={hasSyncProblem}
          onDone={onDone}
          onRetry={onRetrySync}
        />
      </section>
    </div>
  );
};
