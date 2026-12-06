import React from 'react';
import { ArrowRight, Home } from 'lucide-react';
import { useMunicipalityImage } from '../../hooks/useMunicipalityImage';

export interface PassportVisualCardProps {
  /** Identificador único para caché de imagen */
  entityId: string;
  /** Título principal (nombre del departamento o municipio) */
  title: string;
  /** Nombre para búsqueda de imagen en Wikipedia (ej. capital para departamentos o nombre del municipio) */
  imageQueryName: string;
  /** Contexto departamental para desambiguar la búsqueda */
  departmentContext: string;
  /** Foto subida por el usuario (tiene prioridad sobre Wikipedia) */
  userPhotoUrl?: string | null;
  /** Descripción breve curada (se complementa con Wikipedia si hace falta) */
  description?: string | null;
  /** Texto de la píldora de conteo (ej. "2/125" o "1 visita" / "Sin visitas") */
  countLabel: string;
  /** 1 o 2 etiquetas clave (región, capital, piso térmico, etc.) */
  tags: string[];
  /** Estado de visita */
  isVisited: boolean;
  /** Si es el lugar marcado como Casa */
  isHome?: boolean;
  /** Etiqueta del botón inferior ("Explorar" o "Ver Bitácora") */
  ctaLabel: string;
  /** Acción al seleccionar la tarjeta */
  onSelect: () => void;
}

/**
 * Tarjeta fotográfica editorial con difuminado progresivo cálido inferior,
 * insignia de estado crema translúcida y reacción dinámica al color de acento.
 */
export const PassportVisualCard: React.FC<PassportVisualCardProps> = ({
  entityId,
  title,
  imageQueryName,
  departmentContext,
  userPhotoUrl,
  description: curatedDescription,
  countLabel,
  tags,
  isVisited,
  isHome = false,
  ctaLabel,
  onSelect
}) => {
  const { ref, imageUrl, description, isLoading, isDescriptionLoading, onImageError } =
    useMunicipalityImage({
      municipalityId: entityId,
      municipalityName: imageQueryName,
      departmentName: departmentContext,
      userPhotoUrl,
      curatedDescription
    });

  const initial = title.trim().charAt(0).toUpperCase() || 'C';
  const visibleTags = tags.filter((t) => Boolean(t && t.trim())).slice(0, 2);
  const isExplored = isVisited || isHome;

  return (
    <article
      ref={ref}
      tabIndex={0}
      role="button"
      aria-label={`${ctaLabel}: ${title} (${countLabel})`}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className="relative h-[340px] w-full rounded-3xl overflow-hidden cursor-pointer group border border-[var(--border-subtle)] hover:border-[var(--color-accent)] shadow-[0_12px_28px_-14px_rgba(44,30,27,0.28)] hover:shadow-[0_20px_38px_-14px_rgba(44,30,27,0.4)] hover:-translate-y-1 transition-all duration-300 ease-out select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]"
    >
      {/* 1. Imagen de fondo completa o fallback degradado cálido arena/beige/rosa tenue */}
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={onImageError}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
      ) : (
        <div
          className={`absolute inset-0 w-full h-full flex items-center justify-center passport-card-fallback ${
            isLoading ? 'animate-pulse' : ''
          }`}
        >
          <span
            className="font-editorial text-[116px] leading-none text-current opacity-[0.16] -translate-y-8 select-none"
            aria-hidden="true"
          >
            {initial}
          </span>
        </div>
      )}

      {/* Viñeta superior muy suave para mantener contraste del badge de estado */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#241418]/28 to-transparent"
        aria-hidden="true"
      />

      {/* 2. Efecto difuminado inferior: Blur progresivo + degradado cálido oscuro */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[66%] backdrop-blur-md"
        style={{
          maskImage: 'linear-gradient(to top, black 45%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to top, black 45%, transparent 100%)'
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#241418]/92 via-[#241418]/55 via-45% to-transparent"
        aria-hidden="true"
      />

      {/* 3. Esquina superior derecha: Badge de estado en crema translúcido */}
      <div className="absolute top-3.5 right-3.5 z-10">
        {isHome ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF7F2]/92 text-[#2C1E1B] border border-[#E5DDD0]/80 backdrop-blur-sm shadow-xs text-[11px] font-semibold">
            <Home className="w-3 h-3 text-[var(--color-home)] flex-shrink-0" strokeWidth={2.2} aria-hidden="true" />
            <span>Casa</span>
          </span>
        ) : isVisited ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF7F2]/92 text-[#2C1E1B] border border-[#E5DDD0]/80 backdrop-blur-sm shadow-xs text-[11px] font-semibold">
            <span
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ backgroundColor: 'var(--color-accent-fill, var(--color-accent))' }}
              aria-hidden="true"
            />
            <span>Visitado</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF7F2]/90 text-[#2C1E1B] border border-[#E5DDD0]/80 backdrop-blur-sm shadow-xs text-[11px] font-semibold">
            <span>Pendiente</span>
          </span>
        )}
      </div>

      {/* 4. Zona inferior sobre el difuminado */}
      <div className="absolute inset-x-0 bottom-0 z-10 p-4 flex flex-col gap-2.5">
        {/* Fila de título + píldora de conteo */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[16px] font-bold text-[#FAF7F2] leading-snug truncate drop-shadow-xs">
            {title}
          </h3>
          <span className="font-mono-data text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-sm border border-white/15 text-[#FAF7F2] whitespace-nowrap flex-shrink-0">
            {countLabel}
          </span>
        </div>

        {/* Descripción corta (máximo 2 líneas) */}
        {isDescriptionLoading ? (
          <div className="space-y-1.5 py-0.5">
            <div className="h-2.5 w-11/12 rounded bg-white/20 animate-pulse" />
            <div className="h-2.5 w-3/4 rounded bg-white/15 animate-pulse" />
          </div>
        ) : (
          <p className="text-xs text-[#F4EFE6]/85 line-clamp-2 leading-relaxed min-h-[2.45rem]">
            {description}
          </p>
        )}

        {/* 1 o 2 etiquetas translúcidas */}
        {visibleTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleTags.map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-xs border border-white/15 text-[#FAF7F2] text-[11px] font-medium truncate max-w-[140px]"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Botón principal inferior de ancho completo (píldora) */}
        <div className="pt-0.5">
          {isExplored ? (
            <span
              className="w-full py-2 px-4 rounded-full text-xs font-bold tracking-wide inline-flex items-center justify-center gap-1.5 shadow-sm transition-all duration-200 group-hover:brightness-105"
              style={{
                backgroundColor: 'var(--color-accent-fill, var(--color-accent))',
                color: 'var(--color-on-accent)'
              }}
            >
              <span>{ctaLabel}</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                strokeWidth={2.2}
                aria-hidden="true"
              />
            </span>
          ) : (
            <span className="w-full py-2 px-4 rounded-full bg-[#FAF7F2] text-[#2C1E1B] group-hover:bg-white text-xs font-bold tracking-wide inline-flex items-center justify-center gap-1.5 shadow-sm transition-all duration-200">
              <span>{ctaLabel}</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                strokeWidth={2.2}
                aria-hidden="true"
              />
            </span>
          )}
        </div>
      </div>
    </article>
  );
};
