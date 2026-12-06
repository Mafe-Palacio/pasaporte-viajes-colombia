import React from 'react';
import { Star, Utensils, BookOpen, BookmarkCheck } from 'lucide-react';
import { Municipality, TripEntry } from '../../types';
import { DoneButton } from '../DoneButton';

interface VisitExperienceTabProps {
  municipality: Municipality;
  trip: TripEntry;
  dirty: boolean;
  isSaving: boolean;
  hasSyncProblem: boolean;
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
  onUpdateTrip,
  onMarkDirty,
  onDone,
  onRetrySync
}) => {
  const updateField = (patch: Partial<TripEntry>) => {
    onMarkDirty();
    onUpdateTrip({ ...trip, ...patch });
  };

  return (
    <div className="surface-card p-5 sm:p-6 space-y-6">
      {/* 1. Anécdotas e historia */}
      <section className="space-y-3">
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
