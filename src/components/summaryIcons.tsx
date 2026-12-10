import React from 'react';

type DoodleProps = React.SVGProps<SVGSVGElement>;

const BASE_DOODLE_CLASS = 'w-20 h-20';

const BASE_SVG_PROPS: React.SVGProps<SVGSVGElement> = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round'
};

/** Emblema vectorial minimalista del Pasaporte (reemplaza emoji de bandera) */
export const BrandMark: React.FC<DoodleProps> = ({ className = 'w-6 h-6', ...props }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
    <rect
      x="4"
      y="3"
      width="24"
      height="26"
      rx="5"
      fill="var(--color-accent-light)"
      stroke="var(--color-accent)"
      strokeWidth="1.75"
    />
    <circle cx="16" cy="14" r="5.2" stroke="var(--color-accent)" strokeWidth="1.6" />
    <path
      d="M16 8.8v10.4M10.8 14h10.4M12.2 10.6c1.1 1 2.4 1.5 3.8 1.5s2.7-.5 3.8-1.5M12.2 17.4c1.1-1 2.4-1.5 3.8-1.5s2.7.5 3.8 1.5"
      stroke="var(--color-accent)"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <path d="M11 23.5h10" stroke="var(--color-accent)" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export type WeatherStampVariant = 'mixed' | 'sun' | 'cloudy' | 'rain';

/**
 * Sello grabado de pasaporte: Gastronomía
 * Taza de café colombiano humeante + cubiertos cruzados dentro de un arco punteado vintage.
 */
export const GastronomyStampIllustration: React.FC<DoodleProps> = ({
  className = 'w-28 h-28',
  ...props
}) => (
  <svg
    viewBox="0 0 132 132"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    {...props}
  >
    {/* Detalle translúcido en el color de acento activo */}
    <circle cx="70" cy="70" r="36" fill="var(--color-accent)" fillOpacity="0.18" stroke="none" />
    <ellipse cx="66" cy="83" rx="22" ry="7" fill="var(--color-accent)" fillOpacity="0.14" stroke="none" />

    {/* Marco circular punteado tipo sello de correo/pasaporte */}
    <circle cx="68" cy="68" r="54" strokeDasharray="3.5 4.5" strokeOpacity="0.75" />
    <path d="M22 68A46 46 0 0 1 114 68" strokeOpacity="0.55" />
    <path d="M28 84A44 44 0 0 0 108 84" strokeDasharray="2 4" strokeOpacity="0.5" />

    {/* Pequeños ornamentos de sello */}
    <path d="M23 50L26 53M26 50L23 53" strokeWidth="1.25" strokeOpacity="0.7" />
    <path d="M108 50L111 53M111 50L108 53" strokeWidth="1.25" strokeOpacity="0.7" />

    {/* Cubiertos cruzados detrás de la taza */}
    {/* Tenedor (diagonal izquierda-arriba a derecha-abajo) */}
    <path d="M38 40L44 46M42 36L48 42M46 32L52 38" strokeOpacity="0.75" />
    <path d="M40 42Q45 48 51 43" strokeOpacity="0.75" />
    <path d="M47 46L92 91" strokeOpacity="0.7" />
    {/* Cuchillo (diagonal derecha-arriba a izquierda-abajo) */}
    <path d="M94 38Q99 45 91 53L85 59" strokeOpacity="0.75" />
    <path d="M94 38L44 91" strokeOpacity="0.7" />

    {/* Vapor aromático del café */}
    <path d="M58 46C55 41 61 37 58 32" />
    <path d="M67 44C64 38 71 34 68 28" />
    <path d="M76 46C73 41 79 37 76 32" />

    {/* Taza clásica de café + asa + platillo */}
    <path d="M48 55H84V69C84 78 76 84 66 84C56 84 48 78 48 69V55Z" fill="var(--bg-surface)" fillOpacity="0.55" />
    <path d="M84 59H90C94 59 96 62 96 66C96 70 93 73 89 73H83.5" />
    <path d="M54 62H78" strokeDasharray="2 3" strokeOpacity="0.5" />
    <path d="M41 85.5Q66 92 91 85.5" />
    <path d="M49 90Q66 94 83 90" strokeOpacity="0.65" />
  </svg>
);

/**
 * Sello grabado de pasaporte: Ruta y transporte
 * Carretera serpenteante cartográfica, pin de destino y rosa de los vientos con líneas de trayecto.
 */
export const RouteStampIllustration: React.FC<DoodleProps> = ({
  className = 'w-28 h-28',
  ...props
}) => (
  <svg
    viewBox="0 0 132 132"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    {...props}
  >
    {/* Detalle translúcido en el color de acento activo */}
    <circle cx="88" cy="52" r="24" fill="var(--color-accent)" fillOpacity="0.18" stroke="none" />
    <path
      d="M28 104C42 84 66 86 78 70C88 57 86 44 98 38"
      stroke="var(--color-accent)"
      strokeOpacity="0.24"
      strokeWidth="9"
    />

    {/* Sello exterior y arco cartográfico */}
    <circle cx="68" cy="68" r="54" strokeDasharray="3.5 4.5" strokeOpacity="0.72" />
    <path d="M26 36A50 50 0 0 1 108 34" strokeOpacity="0.45" />

    {/* Líneas de coordenadas sutiles (estilo mapa de Colombia) */}
    <path d="M22 68H114" strokeDasharray="1.5 5" strokeOpacity="0.35" />
    <path d="M68 22V114" strokeDasharray="1.5 5" strokeOpacity="0.35" />

    {/* Rosa de los vientos cartográfica arriba a la izquierda */}
    <g transform="translate(36 44)">
      <circle cx="0" cy="0" r="11" strokeOpacity="0.65" />
      <path d="M0 -14L2.8 -2.8L14 0L2.8 2.8L0 14L-2.8 2.8L-14 0L-2.8 -2.8Z" fill="var(--color-accent)" fillOpacity="0.16" />
      <circle cx="0" cy="0" r="1.8" fill="currentColor" />
    </g>

    {/* Carretera serpenteante con bordes y línea central punteada */}
    <path d="M24 108C39 85 65 89 79 74C88 64 89 55 96 49" />
    <path d="M41 112C54 94 74 96 87 80C94 71 96 63 102 57" />
    <path d="M32 110C46 89 70 92 83 77C91 67 93 59 99 53" strokeDasharray="4 5" strokeOpacity="0.85" />

    {/* Pin de destino en el extremo superior de la ruta */}
    <path
      d="M92 49C92 49 104 37.5 104 29C104 22.4 98.6 17 92 17C85.4 17 80 22.4 80 29C80 37.5 92 49 92 49Z"
      fill="var(--bg-surface)"
      fillOpacity="0.6"
    />
    <circle cx="92" cy="29" r="4.2" fill="var(--color-accent)" fillOpacity="0.35" />

    {/* Pequeño perfil de montaña / hito en el horizonte */}
    <path d="M52 62L62 48L70 57L76 51L83 61" strokeOpacity="0.6" />
    <circle cx="38" cy="100" r="2.2" fill="currentColor" stroke="none" />
  </svg>
);

/**
 * Sello grabado de pasaporte: Clima
 * Grabado meteorológico de bitácora con perfil de cordillera andina, reactivo al clima registrado.
 */
export const WeatherStampIllustration: React.FC<
  DoodleProps & { variant?: WeatherStampVariant }
> = ({ className = 'w-28 h-28', variant = 'mixed', ...props }) => (
  <svg
    viewBox="0 0 132 132"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    {...props}
  >
    {/* Marco circular punteado de bitácora meteorológica */}
    <circle cx="68" cy="68" r="54" strokeDasharray="3.5 4.5" strokeOpacity="0.72" />
    <path d="M22 92H114" strokeOpacity="0.5" />

    {/* Detalle translúcido en el color de acento activo */}
    {variant === 'sun' ? (
      <circle cx="68" cy="48" r="22" fill="var(--color-accent)" fillOpacity="0.2" stroke="none" />
    ) : variant === 'rain' ? (
      <ellipse cx="68" cy="52" rx="28" ry="16" fill="var(--color-accent)" fillOpacity="0.18" stroke="none" />
    ) : variant === 'cloudy' ? (
      <ellipse cx="68" cy="54" rx="30" ry="15" fill="var(--color-accent)" fillOpacity="0.18" stroke="none" />
    ) : (
      <circle cx="52" cy="46" r="18" fill="var(--color-accent)" fillOpacity="0.2" stroke="none" />
    )}

    {/* Cielo reactivo según clima registrado */}
    {variant === 'sun' && (
      <g>
        <circle cx="68" cy="48" r="13" fill="var(--bg-surface)" fillOpacity="0.55" />
        <path d="M68 25V30M68 66V71M45 48H50M86 48H91M51.7 31.7L55.3 35.3M80.7 60.7L84.3 64.3M84.3 31.7L80.7 35.3M55.3 60.7L51.7 64.3" />
        <path d="M36 42Q40 39 44 42" strokeOpacity="0.5" />
        <path d="M90 38Q95 35 100 38" strokeOpacity="0.5" />
      </g>
    )}

    {variant === 'cloudy' && (
      <g>
        <path
          d="M42 63H92C98.5 63 103 58.2 103 52.5C103 47 98.7 42.6 93.2 42.2C91.3 34.4 84.3 29 76 29C66.8 29 59.3 35.7 58.2 44.6C56.7 43.9 55 43.5 53.2 43.5C46.5 43.5 41 48.8 41 55.4C41 58.4 41.4 60.8 42 63Z"
          fill="var(--bg-surface)"
          fillOpacity="0.6"
        />
        <path d="M31 53H45" strokeOpacity="0.55" />
        <path d="M27 59H38" strokeOpacity="0.45" />
      </g>
    )}

    {variant === 'rain' && (
      <g>
        <path
          d="M43 58H91C97.2 58 101.5 53.6 101.5 48.2C101.5 43.1 97.6 39 92.5 38.6C90.7 31.3 84.1 26 76.2 26C67.4 26 60.2 32.5 59.3 41C57.8 40.3 56.2 40 54.4 40C48 40 42.8 45 42.8 51.3C42.8 53.8 43 56 43 58Z"
          fill="var(--bg-surface)"
          fillOpacity="0.6"
        />
        {/* Gotas finas grabadas en diagonal */}
        <path d="M51 64L47 73" />
        <path d="M62 64L58 75" />
        <path d="M73 64L69 73" />
        <path d="M84 64L80 75" />
        <path d="M56 76L53 81" strokeOpacity="0.65" />
        <path d="M78 76L75 81" strokeOpacity="0.65" />
      </g>
    )}

    {variant === 'mixed' && (
      <g>
        {/* Sol con rayos finos */}
        <path d="M42 52A11 11 0 1 1 61 44" />
        <path d="M51 27V31M36 33L39 36M31 46H35M66 33L63 36M36 58L39 55" />
        {/* Nube suave superpuesta */}
        <path
          d="M48 68H91C96.5 68 100.5 64 100.5 59C100.5 54.2 96.8 50.4 92 50.1C90.3 43.6 84.4 39 77.4 39C69.4 39 63 45 62.3 52.8C60.9 52.2 59.5 52 58 52C52.4 52 48 56.4 48 61.8C48 64.2 48 66.2 48 68Z"
          fill="var(--bg-surface)"
          fillOpacity="0.62"
        />
      </g>
    )}

    {/* Perfil de montaña andina con trazo de grabado en la base */}
    <path d="M24 92L46 68L61 83L82 58L109 92" />
    <path d="M74 68L82 73L90 68" strokeOpacity="0.7" />
    <path d="M40 75L46 78L52 74" strokeOpacity="0.6" />
    {/* Líneas horizontales finas estilo grabado antiguo */}
    <path d="M34 98H98" strokeDasharray="3 4" strokeOpacity="0.5" />
    <path d="M46 104H86" strokeOpacity="0.4" />
  </svg>
);

export const CarIcon: React.FC<DoodleProps> = (props) => <RouteStampIllustration {...props} />;

export const PlateIcon: React.FC<DoodleProps> = (props) => <GastronomyStampIllustration {...props} />;

export const MoneyIcon: React.FC<DoodleProps> = ({ className, ...props }) => (
  <svg viewBox="0 0 120 90" {...BASE_SVG_PROPS} className={className || BASE_DOODLE_CLASS} {...props}>
    <rect x="14" y="34" width="66" height="38" rx="6" fill="var(--color-accent)" fillOpacity="0.12" stroke="none" />
    <path d="M14 28L24 18H92V50" />
    <rect x="6" y="28" width="74" height="44" rx="6" />
    <circle cx="43" cy="50" r="11" />
    <path d="M43 43V57M47 46Q43 43 39 46Q39 50 43 50Q47 50 47 54Q43 57 39 54" />
    <circle cx="88" cy="68" r="14" />
    <circle cx="88" cy="68" r="9" />
  </svg>
);

/**
 * Sello grabado de pasaporte: Recomendaciones · No olvidar
 * Libreta de campo abierta con marcador/lista de verificación dentro de un arco punteado vintage.
 */
export const RecommendationsStampIllustration: React.FC<DoodleProps> = ({
  className = 'w-28 h-28',
  ...props
}) => (
  <svg
    viewBox="0 0 132 132"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    {...props}
  >
    {/* Detalle translúcido en el color de acento activo */}
    <circle cx="68" cy="68" r="36" fill="var(--color-accent)" fillOpacity="0.18" stroke="none" />
    <path
      d="M78 36H88V61L83 56.5L78 61V36Z"
      fill="var(--color-accent)"
      fillOpacity="0.28"
      stroke="none"
    />

    {/* Marco circular punteado tipo sello de pasaporte */}
    <circle cx="68" cy="68" r="54" strokeDasharray="3.5 4.5" strokeOpacity="0.72" />
    <path d="M24 64A45 45 0 0 1 112 64" strokeOpacity="0.48" />
    <path d="M30 92A43 43 0 0 0 106 92" strokeDasharray="2 4" strokeOpacity="0.45" />

    {/* Ornamentos diminutos de sello */}
    <path d="M24 46L27 49M27 46L24 49" strokeWidth="1.25" strokeOpacity="0.65" />
    <path d="M107 46L110 49M110 46L107 49" strokeWidth="1.25" strokeOpacity="0.65" />

    {/* Libreta de campo abierta (dos páginas curvas + lomo central) */}
    <path
      d="M32 42Q49 36 66 44V94Q49 86 32 92Z"
      fill="var(--bg-surface)"
      fillOpacity="0.58"
    />
    <path
      d="M102 42Q85 36 66 44V94Q85 86 102 92Z"
      fill="var(--bg-surface)"
      fillOpacity="0.58"
    />

    {/* Cinta marcadora (bookmark) sobresaliendo de la página derecha */}
    <path d="M78 39V60L83 55.5L88 60V40" />

    {/* Lista de verificación en página izquierda */}
    <path d="M39 56L42 59L47 53" />
    <path d="M51 56H59" strokeOpacity="0.75" />
    <path d="M39 68L42 71L47 65" />
    <path d="M51 68H59" strokeOpacity="0.75" />
    <path d="M39 80L42 83L47 77" />
    <path d="M51 80H58" strokeOpacity="0.75" />

    {/* Líneas de notas y pequeña estrella/pin en página derecha */}
    <path d="M73 68H93" strokeOpacity="0.7" />
    <path d="M73 76H91" strokeOpacity="0.65" />
    <path d="M73 84H86" strokeOpacity="0.6" />
    <circle cx="93" cy="52" r="2.2" fill="var(--color-accent)" fillOpacity="0.4" />
  </svg>
);

/**
 * Sello grabado de pasaporte: Anécdotas e historia del viaje
 * Diario abierto con pluma fuente editorial dentro de un marco punteado de sello.
 */
export const JournalStampIllustration: React.FC<DoodleProps> = ({
  className = 'w-28 h-28',
  ...props
}) => (
  <svg
    viewBox="0 0 132 132"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    {...props}
  >
    {/* Detalle translúcido en el color de acento activo */}
    <circle cx="66" cy="68" r="35" fill="var(--color-accent)" fillOpacity="0.18" stroke="none" />

    {/* Marco circular punteado de sello editorial */}
    <circle cx="68" cy="68" r="54" strokeDasharray="3.5 4.5" strokeOpacity="0.72" />
    <path d="M26 76A44 44 0 0 1 110 56" strokeOpacity="0.42" />

    {/* Libro / diario abierto */}
    <path
      d="M28 46Q47 40 65 48V94Q47 86 28 92Z"
      fill="var(--bg-surface)"
      fillOpacity="0.58"
    />
    <path
      d="M98 46Q81 40 65 48V94Q81 86 98 92Z"
      fill="var(--bg-surface)"
      fillOpacity="0.58"
    />
    {/* Líneas caligráficas en páginas */}
    <path d="M36 59H56M36 68H55M36 77H51" strokeOpacity="0.72" />
    <path d="M72 60H86M72 69H82" strokeOpacity="0.65" />

    {/* Pluma fuente clásica / cálamo en diagonal */}
    <path
      d="M78 86L104 38Q108 31 101 28Q94 26 90 34L70 76L68 89Z"
      fill="var(--bg-surface)"
      fillOpacity="0.7"
    />
    <path d="M74 82L96 42" strokeOpacity="0.6" />
    <circle cx="75" cy="79" r="1.6" fill="currentColor" stroke="none" />
    {/* Trazo de tinta saliendo de la punta */}
    <path d="M62 89Q65 88 68 89" strokeDasharray="2 3" strokeOpacity="0.7" />
  </svg>
);

export const NotebookIcon: React.FC<DoodleProps> = (props) => (
  <RecommendationsStampIllustration {...props} />
);

export const WeatherIcon: React.FC<DoodleProps & { variant?: WeatherStampVariant }> = (props) => (
  <WeatherStampIllustration {...props} />
);

/** Doodle UI: Diario y pluma para Anécdotas e Historias */
export const JournalDoodle: React.FC<DoodleProps> = (props) => (
  <JournalStampIllustration {...props} />
);

/** Doodle UI: Pasaporte abierto y brújula (Auth y estados vacíos) */
export const PassportDoodle: React.FC<DoodleProps> = ({ className = 'w-28 h-28', ...props }) => (
  <svg viewBox="0 0 140 120" {...BASE_SVG_PROPS} className={className} {...props}>
    <circle cx="74" cy="60" r="38" fill="var(--color-accent)" fillOpacity="0.13" stroke="none" />
    <rect x="26" y="18" width="66" height="86" rx="10" />
    <path d="M36 18V104" strokeDasharray="3 4" />
    <circle cx="64" cy="54" r="16" />
    <path d="M64 38V70M48 54H80" />
    <path d="M52 44Q64 51 76 44M52 64Q64 57 76 64" />
    <path d="M50 82H78M54 90H74" />
    <circle cx="104" cy="84" r="16" fill="var(--bg-surface)" />
    <path d="M104 72L108 84L104 96L100 84Z" />
    <path d="M92 84H116" strokeDasharray="2 3" />
  </svg>
);

/** Doodle UI: Casa cafetera con balcón (Ciudad Hogar / 0 visitas) */
export const HomeDoodle: React.FC<DoodleProps> = ({ className = 'w-24 h-24', ...props }) => (
  <svg viewBox="0 0 120 110" {...BASE_SVG_PROPS} className={className} {...props}>
    <circle cx="64" cy="60" r="34" fill="var(--color-accent)" fillOpacity="0.12" stroke="none" />
    <path d="M16 54L60 22L104 54" />
    <path d="M26 48V92H94V48" />
    <rect x="49" y="64" width="22" height="28" rx="3" />
    <rect x="33" y="54" width="12" height="12" rx="2" />
    <rect x="75" y="54" width="12" height="12" rx="2" />
    <path d="M30 42H90" strokeDasharray="3 4" />
    <path d="M12 92H108" />
    <path d="M78 24V34" />
  </svg>
);

/** Doodle UI: Cámara fotográfica minimalista (Muro de Recuerdos vacío) */
export const CameraDoodle: React.FC<DoodleProps> = ({ className = 'w-24 h-24', ...props }) => (
  <svg viewBox="0 0 120 100" {...BASE_SVG_PROPS} className={className} {...props}>
    <circle cx="64" cy="56" r="28" fill="var(--color-accent)" fillOpacity="0.13" stroke="none" />
    <path d="M22 36H36L42 26H78L84 36H98Q104 36 104 42V80Q104 86 98 86H22Q16 86 16 80V42Q16 36 22 36Z" />
    <circle cx="60" cy="60" r="16" />
    <circle cx="60" cy="60" r="8" />
    <circle cx="88" cy="48" r="2.5" />
    <path d="M24 22L28 26M96 20L92 25M60 12V17" />
  </svg>
);

/** Doodle UI: Nube y brújula sin conexión */
export const OfflineDoodle: React.FC<DoodleProps> = ({ className = 'w-24 h-24', ...props }) => (
  <svg viewBox="0 0 120 100" {...BASE_SVG_PROPS} className={className} {...props}>
    <circle cx="62" cy="52" r="28" fill="var(--color-danger-tint)" stroke="none" />
    <path d="M32 68H86A14 14 0 0 0 88 40A20 20 0 0 0 50 34A16 16 0 0 0 32 68Z" />
    <path d="M24 24L96 82" stroke="var(--color-danger)" strokeWidth="1.75" />
  </svg>
);
