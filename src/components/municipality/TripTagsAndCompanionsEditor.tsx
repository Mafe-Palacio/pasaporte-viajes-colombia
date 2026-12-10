import React, { useMemo, useState } from 'react';
import {
  Camera,
  Coffee,
  Compass,
  Heart,
  Landmark,
  Mountain,
  Plus,
  Sparkles,
  Tag,
  Trees,
  Users,
  Utensils,
  X
} from 'lucide-react';
import type { TravelTag } from '../../types';

export const TravelTagIcon: React.FC<{ name?: string; className?: string }> = ({
  name,
  className = 'w-3.5 h-3.5'
}) => {
  switch (name) {
    case 'Trees':
      return <Trees className={className} aria-hidden="true" />;
    case 'Landmark':
      return <Landmark className={className} aria-hidden="true" />;
    case 'Utensils':
      return <Utensils className={className} aria-hidden="true" />;
    case 'Compass':
      return <Compass className={className} aria-hidden="true" />;
    case 'Mountain':
      return <Mountain className={className} aria-hidden="true" />;
    case 'Coffee':
      return <Coffee className={className} aria-hidden="true" />;
    case 'Camera':
      return <Camera className={className} aria-hidden="true" />;
    case 'Heart':
      return <Heart className={className} aria-hidden="true" />;
    case 'Users':
      return <Users className={className} aria-hidden="true" />;
    case 'Sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    default:
      return <Tag className={className} aria-hidden="true" />;
  }
};

interface TripTagsAndCompanionsEditorProps {
  availableTags: TravelTag[];
  selectedTagIds: number[];
  onChangeTags: (nextIds: number[], nextTags: TravelTag[]) => void;
  companions: string[];
  savedCompanions: string[];
  onChangeCompanions: (next: string[]) => void;
  onDismissSuggestion?: (name: string) => void;
  draftValue?: string;
  onDraftChange?: (val: string) => void;
  compact?: boolean;
}

const MAX_COMPANIONS = 20;
const MAX_COMPANION_LEN = 60;

/**
 * Combina el arreglo actual de compañeros con cualquier texto pendiente (incluso separado por comas),
 * limpiando espacios, eliminando duplicados sin distinguir mayúsculas y respetando los límites.
 */
export function mergeCompanionsFromRaw(existing: string[], rawText: string): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (candidate: string) => {
    const cleaned = candidate.trim().slice(0, MAX_COMPANION_LEN);
    if (!cleaned || result.length >= MAX_COMPANIONS) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(cleaned);
  };

  for (const item of existing) {
    pushUnique(item);
  }
  for (const chunk of rawText.split(',')) {
    pushUnique(chunk);
  }
  return result;
}

export const TripTagsAndCompanionsEditor: React.FC<TripTagsAndCompanionsEditorProps> = ({
  availableTags,
  selectedTagIds,
  onChangeTags,
  companions,
  savedCompanions,
  onChangeCompanions,
  onDismissSuggestion,
  draftValue,
  onDraftChange,
  compact = false
}) => {
  const [internalDraft, setInternalDraft] = useState('');
  const [locallyRemoved, setLocallyRemoved] = useState<string[]>([]);
  const draftCompanion = draftValue !== undefined ? draftValue : internalDraft;
  const setDraftCompanion = (next: string) => {
    if (onDraftChange) onDraftChange(next);
    else setInternalDraft(next);
  };

  const selectedSet = useMemo(() => new Set(selectedTagIds), [selectedTagIds]);

  const companionKeys = useMemo(
    () => new Set(companions.map((c) => c.trim().toLowerCase())),
    [companions]
  );

  const suggestions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of [...locallyRemoved, ...savedCompanions]) {
      const clean = raw.trim();
      const key = clean.toLowerCase();
      if (!clean || companionKeys.has(key) || seen.has(key)) continue;
      seen.add(key);
      list.push(clean);
      if (list.length >= 8) break;
    }
    return list;
  }, [locallyRemoved, savedCompanions, companionKeys]);

  const commitRawCompanions = (raw: string, remainingDraft = '') => {
    const next = mergeCompanionsFromRaw(companions, raw);
    const changed =
      next.length !== companions.length ||
      next.some((val, idx) => val !== companions[idx]);
    if (changed) {
      onChangeCompanions(next);
    }
    setDraftCompanion(remainingDraft);
  };

  const removeCompanion = (nameToRemove: string) => {
    const target = nameToRemove.toLowerCase();
    setLocallyRemoved((prev) => [
      nameToRemove,
      ...prev.filter((c) => c.toLowerCase() !== target)
    ]);
    onChangeCompanions(companions.filter((c) => c.toLowerCase() !== target));
  };

  const dismissSuggestion = (name: string) => {
    const target = name.toLowerCase();
    setLocallyRemoved((prev) => prev.filter((c) => c.toLowerCase() !== target));
    onDismissSuggestion?.(name);
  };

  const handleCompanionKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (draftCompanion.trim()) {
        commitRawCompanions(draftCompanion);
      }
    } else if (e.key === 'Backspace' && !draftCompanion && companions.length > 0) {
      onChangeCompanions(companions.slice(0, -1));
    }
  };

  const handleCompanionBlur = () => {
    if (draftCompanion.trim()) {
      commitRawCompanions(draftCompanion);
    }
  };

  const toggleTag = (tag: TravelTag) => {
    const nextIds = selectedSet.has(tag.id)
      ? selectedTagIds.filter((id) => id !== tag.id)
      : [...selectedTagIds, tag.id];
    const nextIdSet = new Set(nextIds);
    const nextTags = availableTags.filter((t) => nextIdSet.has(t.id));
    onChangeTags(nextIds, nextTags);
  };

  return (
    <div className={compact ? 'space-y-3.5' : 'space-y-5'}>
      {/* Compañeros de viaje */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <Users className="w-3.5 h-3.5 text-accent-readable" aria-hidden="true" />
            <span>
              Compañeros de viaje{' '}
              <span className="font-normal text-[var(--text-muted)]">(opcional)</span>
            </span>
          </label>
          {companions.length > 0 && (
            <span className="font-mono-data text-[10px] text-[var(--text-muted)]">
              {companions.length}/{MAX_COMPANIONS}
            </span>
          )}
        </div>

        {/* Input tipo chips */}
        <div className="input-field px-2.5 py-2 flex flex-wrap items-center gap-1.5 min-h-[42px]">
          {companions.map((name) => (
            <span
              key={name}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--color-accent-light)] text-[var(--text-primary)] border border-[var(--color-accent)]/50"
            >
              <span>{name}</span>
              <button
                type="button"
                onClick={() => removeCompanion(name)}
                className="p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                aria-label={`Quitar a ${name}`}
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </span>
          ))}

          {companions.length < MAX_COMPANIONS && (
            <div className="flex items-center gap-1 flex-1 min-w-[140px]">
              <input
                type="text"
                maxLength={MAX_COMPANION_LEN * 4}
                value={draftCompanion}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.includes(',')) {
                    const parts = val.split(',');
                    const completed = parts.slice(0, -1).join(',');
                    const trailing = parts[parts.length - 1] ?? '';
                    commitRawCompanions(completed, trailing);
                  } else {
                    setDraftCompanion(val);
                  }
                }}
                onKeyDown={handleCompanionKeyDown}
                onBlur={handleCompanionBlur}
                placeholder={
                  companions.length === 0
                    ? 'Ej. Mamá, Mafe, Tío Carlos (Enter o coma)'
                    : 'Añadir otro compañero...'
                }
                aria-label="Compañeros de viaje"
                className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none py-0.5"
              />
              {draftCompanion.trim() && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => commitRawCompanions(draftCompanion)}
                  className="w-6 h-6 rounded-lg bg-[var(--color-accent-light)] hover:bg-[var(--color-accent)] text-accent-readable hover:text-[var(--color-on-accent)] border border-[var(--color-accent)]/40 flex items-center justify-center cursor-pointer flex-shrink-0 transition-colors"
                  title="Añadir compañero"
                  aria-label="Añadir compañero"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Sugerencias rápidas de viajes previos */}
        {suggestions.length > 0 && companions.length < MAX_COMPANIONS && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono-data text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Recientes:
            </span>
            {suggestions.map((name) => (
              <span
                key={name}
                className="inline-flex items-center rounded-full bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)] overflow-hidden"
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => commitRawCompanions(name, draftCompanion)}
                  className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                  title={`Añadir a ${name}`}
                >
                  <Plus className="w-2.5 h-2.5 text-accent-readable" aria-hidden="true" />
                  <span>{name}</span>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => dismissSuggestion(name)}
                  className="pr-2 pl-1 py-0.5 text-[var(--text-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--bg-surface-hover)] cursor-pointer transition-colors"
                  title={`Quitar ${name} de recientes`}
                  aria-label={`Quitar ${name} de recientes`}
                >
                  <X className="w-2.5 h-2.5" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Etiquetas del viaje (catálogo dinámico desde GET /api/trips/tags) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <Tag className="w-3.5 h-3.5 text-accent-readable" aria-hidden="true" />
            <span>
              Etiquetas del viaje{' '}
              <span className="font-normal text-[var(--text-muted)]">(opcional)</span>
            </span>
          </span>
          {selectedTagIds.length > 0 && (
            <span className="font-mono-data text-[10px] text-accent-readable font-semibold">
              {selectedTagIds.length} {selectedTagIds.length === 1 ? 'seleccionada' : 'seleccionadas'}
            </span>
          )}
        </div>

        {availableTags.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Cargando catálogo de etiquetas…
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Etiquetas del viaje">
            {availableTags.map((tag) => {
              const active = selectedSet.has(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleTag(tag)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer border ${
                    active
                      ? 'bg-[var(--color-accent-light)] text-[var(--text-primary)] border-[var(--color-accent)] shadow-2xs'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <TravelTagIcon
                    name={tag.icon}
                    className={`w-3.5 h-3.5 ${active ? 'text-accent-readable' : 'opacity-75'}`}
                  />
                  <span>{tag.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
