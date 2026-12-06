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

export const CarIcon: React.FC<DoodleProps> = ({ className, ...props }) => (
  <svg viewBox="0 0 120 78" {...BASE_SVG_PROPS} className={className || BASE_DOODLE_CLASS} {...props}>
    <ellipse cx="66" cy="50" rx="34" ry="16" fill="var(--color-accent)" fillOpacity="0.12" stroke="none" />
    <g transform="translate(-4,-31) scale(0.82)" strokeWidth="1.75">
      <path d="M12 108V92Q12 84 22 82L70 74L98 46Q102 42 110 42H182" />
      <path d="M12 108H38M86 108H214" />
      <path d="M38 108A24 24 0 0 1 86 108" />
      <circle cx="62" cy="110" r="18" />
      <circle cx="62" cy="110" r="7" />
      <path d="M104 70L118 48H172V70Z" />
      <path d="M16 91Q24 85 32 88" />
    </g>
  </svg>
);

export const PlateIcon: React.FC<DoodleProps> = ({ className, ...props }) => (
  <svg viewBox="0 0 120 120" {...BASE_SVG_PROPS} className={className || BASE_DOODLE_CLASS} {...props}>
    <circle cx="64" cy="64" r="36" fill="var(--color-accent)" fillOpacity="0.12" stroke="none" />
    <circle cx="60" cy="60" r="50" />
    <circle cx="60" cy="60" r="41" strokeDasharray="220 38" />
    <path d="M42 35V56M48 35V56M54 35V56" />
    <path d="M42 56Q42 64 48 64Q54 64 54 56" />
    <path d="M48 64V90" />
    <path d="M64 35Q74 40 72 62H64Z" />
    <path d="M64 62V90" />
    <ellipse cx="84" cy="46" rx="8" ry="12" />
    <path d="M84 58V90" />
  </svg>
);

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

export const NotebookIcon: React.FC<DoodleProps> = ({ className, ...props }) => (
  <svg viewBox="0 0 120 96" {...BASE_SVG_PROPS} className={className || BASE_DOODLE_CLASS} {...props}>
    <rect x="40" y="14" width="52" height="74" rx="6" fill="var(--color-accent)" fillOpacity="0.12" stroke="none" />
    <rect x="34" y="8" width="56" height="80" rx="6" />
    <path d="M26 22H38M26 34H38M26 46H38M26 58H38M26 70H38" />
    <path d="M52 30H76M52 44H76M52 58H68" />
  </svg>
);

export const WeatherIcon: React.FC<DoodleProps> = ({ className, ...props }) => (
  <svg viewBox="0 0 120 100" {...BASE_SVG_PROPS} className={className || BASE_DOODLE_CLASS} {...props}>
    <circle cx="38" cy="34" r="16" fill="var(--color-accent)" fillOpacity="0.14" stroke="none" />
    <path d="M27 38 A9 9 0 1 1 43 34" />
    <path d="M35 14V18M22 19L25 22M17 31H21M22 43L25 40M48 19L45 22" />
    <path d="M32 68H72A10 10 0 0 0 73 48A13.5 13.5 0 0 0 46 48A12.5 12.5 0 0 0 32 68Z" />
    <path d="M64 46L83 24Q86 21 89 24L112 78" />
    <path d="M79 40L86 44L93 39" />
    <path d="M14 78L25 63L31 68" />
    <path d="M12 78H112" />
  </svg>
);

/** Doodle UI: Diario y pluma para Anécdotas e Historias */
export const JournalDoodle: React.FC<DoodleProps> = ({ className, ...props }) => (
  <svg viewBox="0 0 120 96" {...BASE_SVG_PROPS} className={className || BASE_DOODLE_CLASS} {...props}>
    <circle cx="52" cy="52" r="28" fill="var(--color-accent)" fillOpacity="0.12" stroke="none" />
    <path d="M18 22Q38 16 58 24V78Q38 70 18 76Z" />
    <path d="M98 22Q78 16 58 24V78Q78 70 98 76Z" />
    <path d="M28 36H48M28 46H46M28 56H42" />
    <path d="M68 38H86M68 48H82" />
    <path d="M76 74L102 30Q106 24 100 22Q94 20 90 27L68 68L66 78Z" />
  </svg>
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
