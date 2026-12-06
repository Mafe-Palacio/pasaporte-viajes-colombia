import React, { useState } from 'react';
import { Star, Utensils, BookOpen, BookmarkCheck, Calendar, BedDouble } from 'lucide-react';
import { Municipality, TripEntry } from '../../types';
import { DoneButton } from '../DoneButton';

interface VisitExperienceTabProps {
  municipality: Municipality;
  trip: TripEntry;
  dirty: boolean;
  isSaving: boolean;
  hasSyncProblem: boolean;
  formatSafePassportDate: (iso: string) => string;
  passportToIsoDate: (val?: string) => string;
  onUpdateTrip: (next: TripEntry) => void;
  onMarkDirty: () => void;
  onDone: () => void;
  onRetrySync: () => void;
}

/**
 * Pestaña unificada de Experiencia:
 * Separa claramente Anécdotas e Historia, Gastronomía y Recomendaciones (No olvidar).
 */
export const VisitExperienceTab: React.FC<VisitExperienceTabProps> = ({
  municipality,
  trip,
  dirty,
  isSaving,
  hasSyncProblem,
  formatSafePassportDate,
  passportToIsoDate,
  onUpdateTrip,
  onMarkDirty,
  onDone,
  onRetrySync
}) => {
  const [dateError, setDateError] = useState<string | null>(null);
  const startIso = passportToIsoDate(trip.tripDate);
  const endIso = trip.endDate ? passportToIsoDate(trip.endDate) : '';

  const updateField = (patch: Partial<TripEntry>) => {
    onMarkDirty();
    onUpdateTrip({ ...trip, ...patch });
  };

  const handleStartDateChange = (iso: string) => {
    if (!iso) return;
    const formatted = formatSafePassportDate(iso);
    if (endIso && endIso < iso) {
      setDateError('La fecha de regreso se ajustó porque era anterior a la de inicio.');
      updateField({ tripDate: formatted, endDate: formatted });
      return;
    }
    setDateError(null);
    updateField({ tripDate: formatted });
  };

  const handleEndDateChange = (iso: string) => {
    if (!iso) {
      setDateError(null);
      updateField({ endDate: null });
      return;
    }
    if (iso < startIso) {
      setDateError('La fecha de regreso no puede ser anterior a la fecha de inicio.');
      return;
    }
    setDateError(null);
    updateField({ endDate: formatSafePassportDate(iso) });
  };

  return (
    <div className="surface-card p-5 sm:p-6 space-y-6">
      {/* 0. Fechas y hospedaje */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BedDouble className="w-4 h-4 text-accent-readable" strokeWidth={1.75} aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Fechas y hospedaje
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Duración del viaje y lugar donde te alojaste en {municipality.name}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-3 space-y-1.5">
            <label
              htmlFor="trip-start-date"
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
                id="trip-start-date"
                type="date"
                value={startIso}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="input-field w-full pl-9 pr-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label
              htmlFor="trip-end-date"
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
                id="trip-end-date"
                type="date"
                min={startIso}
                value={endIso}
                onChange={(e) => handleEndDateChange(e.target.value)}
                className="input-field w-full pl-9 pr-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="md:col-span-6 space-y-1.5">
            <label
              htmlFor="trip-accommodation"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Hospedaje <span className="font-normal text-[var(--text-muted)]">(opcional)</span>
            </label>
            <input
              id="trip-accommodation"
              type="text"
              maxLength={150}
              value={trip.accommodation || ''}
              onChange={(e) =>
                updateField({ accommodation: e.target.value.trim() ? e.target.value : null })
              }
              placeholder="Ej. Finca cafetera El Mirador, Hotel boutique, pasadía..."
              className="input-field w-full px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        {dateError && (
          <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
            {dateError}
          </p>
        )}
      </section>

      {/* 1. Anécdotas e historia */}
      <section className="pt-5 border-t border-[var(--border-subtle)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-accent-readable" strokeWidth={1.75} aria-hidden="true" />
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Anécdotas e historia del viaje
            </h3>
          </div>

          <div className="flex items-center gap-1" role="group" aria-label="Calificación">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => updateField({ rating: star })}
                className="p-0.5 cursor-pointer hover:scale-110 transition-transform"
                aria-label={`${star} estrellas`}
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
            <span className="font-mono-data text-xs text-[var(--text-secondary)] ml-1">
              {trip.rating}/5
            </span>
          </div>
        </div>

        <textarea
          value={trip.summary}
          onChange={(e) => updateField({ summary: e.target.value })}
          rows={4}
          placeholder={`¿Qué fue lo más memorable de esta visita a ${municipality.name}?`}
          className="input-field w-full p-3.5 text-sm leading-relaxed"
        />
      </section>

      {/* 2. Gastronomía */}
      <section className="pt-5 border-t border-[var(--border-subtle)] space-y-4">
        <div className="flex items-center gap-2">
          <Utensils className="w-4 h-4 text-accent-readable" strokeWidth={1.75} aria-hidden="true" />
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Gastronomía y sabores locales
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5 space-y-1.5">
            <label
              htmlFor="trip-favorite-dish"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Plato o café favorito
            </label>
            <input
              id="trip-favorite-dish"
              type="text"
              value={trip.favoriteDish || ''}
              onChange={(e) => updateField({ favoriteDish: e.target.value })}
              placeholder="Ej. Trucha al ajillo, bandeja paisa, café de origen"
              className="input-field w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="md:col-span-7 space-y-1.5">
            <label
              htmlFor="trip-food-review"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Restaurantes, cafés y notas gastronómicas
            </label>
            <textarea
              id="trip-food-review"
              value={trip.foodReview || ''}
              onChange={(e) => updateField({ foodReview: e.target.value })}
              rows={3}
              placeholder="¿Dónde comiste bien? ¿Qué lugar recomiendas repetir?"
              className="input-field w-full p-3 text-sm leading-relaxed"
            />
          </div>
        </div>
      </section>

      {/* 3. Recomendaciones / No olvidar */}
      <section className="pt-5 border-t border-[var(--border-subtle)] space-y-3">
        <div className="flex items-center gap-2">
          <BookmarkCheck className="w-4 h-4 text-accent-readable" strokeWidth={1.75} aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Recomendaciones · No olvidar
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Consejos prácticos, hospedaje recomendado o recordatorios para una próxima visita
            </p>
          </div>
        </div>

        <textarea
          value={trip.doNotForgetNotes || ''}
          onChange={(e) => updateField({ doNotForgetNotes: e.target.value })}
          rows={4}
          placeholder="Ej. Llevar chaqueta impermeable, reservar hospedaje en finca con vista al valle, evitar horas pico en la salida..."
          className="input-field w-full p-3.5 text-sm leading-relaxed"
        />
      </section>

      <DoneButton
        dirty={dirty}
        isSaving={isSaving}
        hasSyncProblem={hasSyncProblem}
        onDone={onDone}
        onRetry={onRetrySync}
      />
    </div>
  );
};
