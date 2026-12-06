export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSV {
  h: number; // 0 - 360
  s: number; // 0 - 100
  v: number; // 0 - 100
}

export interface ColorPreset {
  id: string;
  name: string;
  /** Color pastel luminoso calibrado para Modo Oscuro */
  darkHex: string;
  /** Color profundo calibrado para Modo Claro */
  lightHex: string;
  /** Alias retrocompatible para la muestra principal */
  hex: string;
}

export const PRESET_PASTEL_COLORS: ColorPreset[] = [
  { id: 'coral', name: 'Rosa Pastel', darkHex: '#EFA3B5', lightHex: '#EFA3B5', hex: '#EFA3B5' },
  { id: 'sky', name: 'Azul Cielo', darkHex: '#93C5FD', lightHex: '#84BEEB', hex: '#84BEEB' },
  { id: 'emerald', name: 'Verde Menta', darkHex: '#6EE7B7', lightHex: '#7BC9A8', hex: '#7BC9A8' },
  { id: 'violet', name: 'Lavanda', darkHex: '#C4B5FD', lightHex: '#B7A2E3', hex: '#B7A2E3' },
  { id: 'amber', name: 'Durazno Dorado', darkHex: '#FCD34D', lightHex: '#E8B478', hex: '#E8B478' }
];

export const DEFAULT_PRESET_ID = 'coral';

export function hsvToRgb(h: number, s: number, v: number): RGB {
  const normS = Math.max(0, Math.min(100, s)) / 100;
  const normV = Math.max(0, Math.min(100, v)) / 100;
  const c = normV * normS;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = normV - c;
  let r1 = 0,
    g1 = 0,
    b1 = 0;

  if (h >= 0 && h < 60) {
    r1 = c;
    g1 = x;
  } else if (h >= 60 && h < 120) {
    r1 = x;
    g1 = c;
  } else if (h >= 120 && h < 180) {
    g1 = c;
    b1 = x;
  } else if (h >= 180 && h < 240) {
    g1 = x;
    b1 = c;
  } else if (h >= 240 && h < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255)
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToRgb(hex: string): RGB | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!isNaN(r) && !isNaN(g) && !isNaN(b)) return { r, g, b };
  } else if (clean.length === 6) {
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    if (!isNaN(r) && !isNaN(g) && !isNaN(b)) return { r, g, b };
  }
  return null;
}

export function rgbToHsv(r: number, g: number, b: number): HSV {
  const normR = r / 255;
  const normG = g / 255;
  const normB = b / 255;
  const max = Math.max(normR, normG, normB);
  const min = Math.min(normR, normG, normB);
  const d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;

  if (d !== 0) {
    switch (max) {
      case normR:
        h = (normG - normB) / d + (normG < normB ? 6 : 0);
        break;
      case normG:
        h = (normB - normR) / d + 2;
        break;
      case normB:
        h = (normR - normG) / d + 4;
        break;
    }
    h = h * 60;
  }

  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    v: Math.round(v * 100)
  };
}

/** Luminancia relativa WCAG 2.1 (0 = negro, 1 = blanco) */
export function getRelativeLuminance(rgb: RGB): number {
  const toLinear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

/** Retorna texto oscuro o blanco para garantizar contraste AA sobre un fondo hex */
export function getContrastTextColor(rgb: RGB): string {
  const lum = getRelativeLuminance(rgb);
  return lum > 0.34 ? '#0F1216' : '#FFFFFF';
}

export function findPresetByHexOrId(value?: string | null): ColorPreset | undefined {
  if (!value) return undefined;
  const upper = value.trim().toUpperCase();
  const lower = value.trim().toLowerCase();
  return PRESET_PASTEL_COLORS.find(
    (p) =>
      p.id === lower ||
      p.darkHex.toUpperCase() === upper ||
      p.lightHex.toUpperCase() === upper ||
      (lower === 'rose' && p.id === 'coral') ||
      (lower === 'mint' && p.id === 'emerald') ||
      (lower === 'cyan' && p.id === 'sky') ||
      (lower === 'lavender' && p.id === 'violet') ||
      (lower === 'peach' && p.id === 'amber') ||
      (upper === '#F44566' && p.id === 'coral')
  );
}

export function getSavedDarkMode(): boolean {
  if (typeof window === 'undefined') return false;
  const saved = localStorage.getItem('theme-mode') || localStorage.getItem('theme_mode');
  if (saved) return saved === 'dark';
  return false; // Modo claro con detalles rosa pastel por defecto
}

export function getColorToneName(hex: string, _rgb: RGB, hsv: HSV): string {
  const preset = findPresetByHexOrId(hex);
  if (preset) return preset.name;

  const { h, s, v } = hsv;
  if (v < 18) return 'Carbón Oscuro';
  if (s < 10 && v > 85) return 'Marfil Suave';
  if (s < 12) return 'Gris Neutro';

  let tone = '';
  if (h >= 345 || h < 15) tone = 'Coral';
  else if (h >= 15 && h < 45) tone = 'Terracota';
  else if (h >= 45 && h < 70) tone = 'Ámbar';
  else if (h >= 70 && h < 165) tone = 'Esmeralda';
  else if (h >= 165 && h < 200) tone = 'Brisa';
  else if (h >= 200 && h < 255) tone = 'Océano';
  else if (h >= 255 && h < 290) tone = 'Orquídea';
  else if (h >= 290 && h < 345) tone = 'Bugambilia';

  if (v > 75 && s < 65) return `${tone} Pastel`;
  if (v > 65 && s >= 65) return `${tone} Vivo`;
  return `${tone} Profundo`;
}

function adjustHexBrightness(rgb: RGB, factor: number): string {
  return rgbToHex(
    Math.min(255, Math.max(0, Math.round(rgb.r * factor))),
    Math.min(255, Math.max(0, Math.round(rgb.g * factor))),
    Math.min(255, Math.max(0, Math.round(rgb.b * factor)))
  );
}

/**
 * Aplica el color de acento calibrado al modo actual (oscuro o claro).
 * Si coincide con un preset curado, selecciona automáticamente su par exacto darkHex/lightHex.
 */
export function applyAccentColor(hexOrPresetId: string, explicitDarkMode?: boolean) {
  if (typeof document === 'undefined') return;

  const isDark =
    typeof explicitDarkMode === 'boolean'
      ? explicitDarkMode
      : document.documentElement.classList.contains('dark');

  const preset = findPresetByHexOrId(hexOrPresetId);
  const resolvedHex = preset
    ? isDark
      ? preset.darkHex
      : preset.lightHex
    : hexOrPresetId.startsWith('#')
      ? hexOrPresetId.toUpperCase()
      : `#${hexOrPresetId.toUpperCase()}`;

  const rgb = hexToRgb(resolvedHex);
  if (!rgb) return;

  const onAccent = getContrastTextColor(rgb);
  const lum = getRelativeLuminance(rgb);

  // Color legible para texto/enlaces sobre el fondo actual (garantizando contraste AA >= 4.5:1)
  let readableHex = resolvedHex;
  if (!isDark && lum > 0.24) {
    readableHex = adjustHexBrightness(rgb, lum > 0.45 ? 0.54 : 0.66);
  } else if (isDark && lum < 0.25) {
    readableHex = rgbToHex(
      Math.min(255, Math.round(rgb.r + (255 - rgb.r) * 0.45)),
      Math.min(255, Math.round(rgb.g + (255 - rgb.g) * 0.45)),
      Math.min(255, Math.round(rgb.b + (255 - rgb.b) * 0.45))
    );
  }

  const hoverHex = isDark
    ? rgbToHex(
        Math.min(255, Math.round(rgb.r + (255 - rgb.r) * 0.16)),
        Math.min(255, Math.round(rgb.g + (255 - rgb.g) * 0.16)),
        Math.min(255, Math.round(rgb.b + (255 - rgb.b) * 0.16))
      )
    : adjustHexBrightness(rgb, 0.9);

  const softHex = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${isDark ? '0.26' : '0.28'})`;
  const lightHex = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${isDark ? '0.14' : '0.16'})`;
  const ringHex = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.42)`;

  const root = document.documentElement;
  root.style.setProperty('--color-accent', resolvedHex);
  root.style.setProperty('--color-accent-fill', preset?.hex ?? resolvedHex);
  root.style.setProperty('--color-on-accent', onAccent);
  root.style.setProperty('--color-accent-soft', softHex);
  root.style.setProperty('--color-accent-light', lightHex);
  root.style.setProperty('--color-accent-hover', hoverHex);
  root.style.setProperty('--color-accent-readable', readableHex);

  // Aliases retrocompatibles
  root.style.setProperty('--accent-primary', resolvedHex);
  root.style.setProperty('--accent-soft', softHex);
  root.style.setProperty('--accent-light', lightHex);
  root.style.setProperty('--accent-border', softHex);
  root.style.setProperty('--accent-hover', hoverHex);
  root.style.setProperty('--accent-ring', ringHex);

  const storageValue = preset ? preset.id : resolvedHex;
  try {
    localStorage.setItem('theme-accent-preset', preset ? preset.id : '');
    localStorage.setItem('theme-accent-color', resolvedHex);
    localStorage.setItem('theme_palette', storageValue);
    localStorage.setItem('theme-color', resolvedHex);
  } catch {
    /* modo privado sin almacenamiento */
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('theme-accent-changed', {
        detail: { hex: resolvedHex, presetId: preset?.id ?? null }
      })
    );
  }
}

export function applyDarkMode(isDark: boolean) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', isDark);
  document.body.classList.toggle('dark', isDark);
  const appEl = document.getElementById('app');
  if (appEl) {
    appEl.classList.toggle('dark', isDark);
  }
  try {
    localStorage.setItem('theme-mode', isDark ? 'dark' : 'light');
    localStorage.setItem('theme_mode', isDark ? 'dark' : 'light');
  } catch {
    /* ignorar */
  }

  // Recalibrar el acento al cambiar entre modo oscuro y modo claro
  const savedPresetOrHex =
    (typeof window !== 'undefined' &&
      (localStorage.getItem('theme-accent-preset') ||
        localStorage.getItem('theme-accent-color') ||
        localStorage.getItem('theme_palette'))) ||
    DEFAULT_PRESET_ID;
  applyAccentColor(savedPresetOrHex, isDark);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('theme-mode-changed', { detail: { isDark } }));
  }
}
