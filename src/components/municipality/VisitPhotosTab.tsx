import React, { useState } from 'react';
import { AlertCircle, Camera, Loader2, Trash2, Upload } from 'lucide-react';
import { Municipality, TripEntry, TripPhoto } from '../../types';
import { newId } from '../../services/api';
import { trackedObjectURL } from '../../services/photoFiles';
import { optimizePhotoForUpload } from '../../services/photoOptimizer';
import { CameraDoodle } from '../summaryIcons';
import { DoneButton } from '../DoneButton';

interface VisitPhotosTabProps {
  municipality: Municipality;
  trip: TripEntry;
  dirty: boolean;
  isSaving: boolean;
  hasSyncProblem: boolean;
  onUpdateTrip: (next: TripEntry) => void;
  onMarkDirty: () => void;
  onOpenLightbox: (index: number) => void;
  onRequestDeletePhoto: (photo: TripPhoto, index: number) => void;
  onDone: () => void;
  onRetrySync: () => void;
}

export const VisitPhotosTab: React.FC<VisitPhotosTabProps> = ({
  municipality,
  trip,
  dirty,
  isSaving,
  hasSyncProblem,
  onUpdateTrip,
  onMarkDirty,
  onOpenLightbox,
  onRequestDeletePhoto,
  onDone,
  onRetrySync
}) => {
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const photos = trip.photos || [];

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? (Array.from(e.target.files) as File[]) : [];
    e.target.value = '';
    if (files.length === 0) return;

    setIsOptimizing(true);
    setUploadWarning(null);

    const accepted: TripPhoto[] = [];
    const rejectedReasons: string[] = [];

    try {
      for (const rawFile of files) {
        try {
          const optimized = await optimizePhotoForUpload(rawFile);
          accepted.push({
            id: newId(),
            tripEntryId: trip.id,
            url: trackedObjectURL(optimized),
            title: rawFile.name.replace(/\.[^/.]+$/, '').slice(0, 120),
            caption: '',
            uploadedAt: trip.tripDate
          });
        } catch (err) {
          rejectedReasons.push(
            err instanceof Error ? err.message : `"${rawFile.name}": no se pudo procesar.`
          );
        }
      }

      setUploadWarning(rejectedReasons.length > 0 ? rejectedReasons.join(' ') : null);

      if (accepted.length > 0) {
        onMarkDirty();
        onUpdateTrip({ ...trip, photos: [...accepted, ...photos] });
      }
    } finally {
      setIsOptimizing(false);
    }
  };

  const handlePhotoMetaChange = (photoId: string, patch: { title?: string; caption?: string }) => {
    onMarkDirty();
    onUpdateTrip({
      ...trip,
      photos: photos.map((p) => (p.id === photoId ? { ...p, ...patch } : p))
    });
  };

  return (
    <div className="surface-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Galería de la visita (<span className="font-mono-data">{photos.length}</span>)
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Recuerdos en {municipality.name} · JPG, PNG o WebP (se optimiza a WebP máx. 5 MB sin GPS)
          </p>
        </div>

        {photos.length > 0 && (
          <label
            className={`btn-accent px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              isOptimizing ? 'opacity-70 pointer-events-none' : 'cursor-pointer'
            }`}
          >
            {isOptimizing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isOptimizing ? 'Optimizando…' : 'Subir fotos'}</span>
            <input
              type="file"
              multiple
              disabled={isOptimizing}
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handleUploadFiles(e)}
            />
          </label>
        )}
      </div>

      {uploadWarning && (
        <div
          role="alert"
          className="p-3 rounded-xl text-xs flex items-start gap-2 border"
          style={{
            backgroundColor: 'var(--color-danger-tint)',
            borderColor: 'var(--color-danger-border)',
            color: 'var(--color-danger)'
          }}
        >
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <span>{uploadWarning}</span>
        </div>
      )}

      {photos.length === 0 ? (
        <div className="py-12 px-6 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-2)]/40 flex flex-col items-center text-center gap-3">
          <CameraDoodle className="w-24 h-20 text-[var(--text-muted)]" />
          <div className="space-y-1 max-w-sm">
            <h4 className="font-display text-xl font-medium text-[var(--text-primary)]">
              Aún no hay recuerdos en esta visita
            </h4>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Adjunta fotografías de tu paso por {municipality.name} para verlas aquí y en tu Muro
              de Recuerdos.
            </p>
          </div>
          <label
            className={`btn-accent mt-1 px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 ${
              isOptimizing ? 'opacity-70 pointer-events-none' : 'cursor-pointer'
            }`}
          >
            {isOptimizing ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Camera className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isOptimizing ? 'Optimizando fotos…' : 'Seleccionar fotografías'}</span>
            <input
              type="file"
              multiple
              disabled={isOptimizing}
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handleUploadFiles(e)}
            />
          </label>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {photos.map((photo, idx) => (
            <div
              key={photo.id}
              className="rounded-xl overflow-hidden bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] flex flex-col group"
            >
              <div
                role="button"
                tabIndex={0}
                onClick={() => onOpenLightbox(idx)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenLightbox(idx);
                  }
                }}
                className="relative aspect-[4/3] overflow-hidden bg-[var(--bg-canvas)] cursor-pointer"
              >
                <img
                  src={photo.url}
                  alt={photo.caption || `Foto ${idx + 1}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRequestDeletePhoto(photo, idx);
                  }}
                  className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-black/65 hover:bg-red-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                  aria-label={`Eliminar foto ${photo.caption || idx + 1}`}
                  title="Eliminar foto"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="p-2.5 space-y-1.5">
                <input
                  type="text"
                  maxLength={120}
                  value={photo.title || ''}
                  onChange={(e) => handlePhotoMetaChange(photo.id, { title: e.target.value })}
                  placeholder="Título de la foto..."
                  aria-label="Título de la fotografía"
                  className="input-field w-full px-2.5 py-1.5 text-xs font-semibold"
                />
                <input
                  type="text"
                  maxLength={255}
                  value={photo.caption || ''}
                  onChange={(e) => handlePhotoMetaChange(photo.id, { caption: e.target.value })}
                  placeholder="Descripción corta o contexto..."
                  aria-label="Descripción de la fotografía"
                  className="input-field w-full px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          ))}
        </div>
      )}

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
