import React, { useEffect, useState } from 'react';
import { Star, Utensils, BookOpen, BookmarkCheck, BedDouble, Tag } from 'lucide-react';
import { Municipality, TravelTag, TripEntry } from '../../types';
import { DoneButton } from '../DoneButton';
import { TravelersCountSelector } from './TravelersCountSelector';
import {
  DatePickerField,
  MAX_VALID_DATE,
  MIN_VALID_DATE,
  isCompleteValidDate
} from './DatePickerField';
import { TripTagsAndCompanionsEditor } from './TripTagsAndCompanionsEditor';

interface VisitExperienceTabProps {
  municipality: Municipality;
  trip: TripEntry;
  availableTags?: TravelTag[];
  savedCompanions?: string[];
  onDismissCompanionSuggestion?: (name: string) => void;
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
  availableTags = [],
  savedCompanions = [],
  onDismissCompanionSuggestion,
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
  const savedStartIso = passportToIsoDate(trip.tripDate);
  const savedEndIso = trip.endDate ? passportToIsoDate(trip.endDate) : '';

  // Estado local independiente para evitar que React reinicie <input type="date"> mientras se digita el año
  const [localStartDate, setLocalStartDate] = useState<string>(savedStartIso);
  const [localEndDate, setLocalEndDate] = useState<string>(savedEndIso);

  useEffect(() => {
    setLocalStartDate(passportToIsoDate(trip.tripDate));
    setLocalEndDate(trip.endDate ? passportToIsoDate(trip.endDate) : '');
    setDateError(null);
    // Sincronizar únicamente al cambiar de visita (trip.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip.id]);

  const updateField = (patch: Partial<TripEntry>) => {
    onMarkDirty();
    onUpdateTrip({ ...trip, ...patch });
  };

  const handleStartDateChange = (iso: string) => {
    setLocalStartDate(iso);
    if (!isCompleteValidDate(iso)) {
      return;
    }

    const formatted = formatSafePassportDate(iso);
    if (localEndDate && isCompleteValidDate(localEndDate) && localEndDate < iso) {
      setDateError('La fecha de regreso no puede ser anterior a la fecha de inicio.');
      return;
    }
    setDateError(null);
    updateField({
      tripDate: formatted,
      ...(localEndDate && isCompleteValidDate(localEndDate)
        ? { endDate: formatSafePassportDate(localEndDate) }
        : {})
    });
  };

  const handleEndDateChange = (iso: string) => {
    setLocalEndDate(iso);
    if (!iso) {
      setDateError(null);
      updateField({ endDate: null });
      return;
    }
    // Mientras el usuario digita el año (ej. 0002-12-16 o 0020-12-16), no validar ni reiniciar
    if (!isCompleteValidDate(iso)) {
      return;
    }

    const effectiveStart = isCompleteValidDate(localStartDate) ? localStartDate : savedStartIso;
    if (iso < effectiveStart) {
      setDateError('La fecha de regreso no puede ser anterior a la fecha de inicio.');
      return;
    }
    setDateError(null);
    updateField({ endDate: formatSafePassportDate(iso) });
  };

  const handleStartDateBlur = () => {
    if (!isCompleteValidDate(localStartDate)) {
      setLocalStartDate(savedStartIso);
      setDateError('Ingresa una fecha de inicio válida (año de 4 dígitos entre 1900 y 2100).');
      return;
    }
    if (localEndDate && isCompleteValidDate(localEndDate) && localEndDate < localStartDate) {
      setDateError('La fecha de regreso no puede ser anterior a la fecha de inicio.');
    }
  };

  const handleEndDateBlur = () => {
    if (!localEndDate) {
      setDateError(null);
      return;
    }
    if (!isCompleteValidDate(localEndDate)) {
      setLocalEndDate(savedEndIso);
      setDateError('Ingresa una fecha de regreso válida (año de 4 dígitos entre 1900 y 2100).');
      return;
    }
    const effectiveStart = isCompleteValidDate(localStartDate) ? localStartDate : savedStartIso;
    if (localEndDate < effectiveStart) {
      setDateError('La fecha de regreso no puede ser anterior a la fecha de inicio.');
    }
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
            <DatePickerField
              id="trip-start-date"
              value={localStartDate}
              min={MIN_VALID_DATE}
              max={MAX_VALID_DATE}
              align="left"
              onChange={(nextIso) => handleStartDateChange(nextIso)}
              onBlur={handleStartDateBlur}
            />
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label
              htmlFor="trip-end-date"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Fecha de regreso <span className="font-normal text-[var(--text-muted)]">(opcional)</span>
            </label>
            <DatePickerField
              id="trip-end-date"
              value={localEndDate}
              min={isCompleteValidDate(localStartDate) ? localStartDate : MIN_VALID_DATE}
              max={MAX_VALID_DATE}
              allowClear
              align="left"
              onChange={(nextIso) => handleEndDateChange(nextIso)}
              onBlur={handleEndDateBlur}
            />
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

        <div className="pt-1">
          <TravelersCountSelector
            id="trip-travelers-count"
            label="Personas que viajaron"
            value={trip.travelersCount || 1}
            onChange={(next) => updateField({ travelersCount: next })}
          />
        </div>
      </section>

      {/* 0.5 Etiquetas y compañeros (P-12) */}
      <section className="pt-5 border-t border-[var(--border-subtle)] space-y-4">
        <div className="flex items-center gap-2">
          <Tag className="w-4 h-4 text-accent-readable" strokeWidth={1.75} aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Etiquetas y compañeros
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Clasifica el estilo del viaje y registra quiénes te acompañaron
            </p>
          </div>
        </div>

        <TripTagsAndCompanionsEditor
          availableTags={availableTags}
          selectedTagIds={trip.tagIds ?? (trip.tags || []).map((t) => t.id)}
          onChangeTags={(nextIds, nextTags) =>
            updateField({ tagIds: nextIds, tags: nextTags })
          }
          companions={trip.companions || []}
          savedCompanions={savedCompanions}
          onChangeCompanions={(next) => updateField({ companions: next })}
          onDismissSuggestion={onDismissCompanionSuggestion}
        />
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
