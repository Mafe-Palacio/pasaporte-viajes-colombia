import React, { useState, useEffect, useRef } from 'react';
import { Palette, Sun, Moon, ChevronRight, ArrowLeft, Check, Download } from 'lucide-react';
import { usePwaInstall } from '../hooks/usePwaInstall';
import {
  RGB,
  HSV,
  PRESET_PASTEL_COLORS,
  DEFAULT_PRESET_ID,
  hsvToRgb,
  rgbToHex,
  hexToRgb,
  rgbToHsv,
  getColorToneName,
  applyAccentColor,
  applyDarkMode,
  getSavedDarkMode,
  findPresetByHexOrId
} from '../utils/colorUtils';

interface ThemeFloatingMenuProps {
  offsetForMobileNav?: boolean;
}

export const ThemeFloatingMenu: React.FC<ThemeFloatingMenuProps> = ({
  offsetForMobileNav = false
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [activeView, setActiveView] = useState<'menu' | 'color'>('menu');
  const [inputFormat, setInputFormat] = useState<'HEX' | 'RGB'>('HEX');
  const { canInstall, isPrompting, promptInstall } = usePwaInstall();

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => getSavedDarkMode());

  const [activePresetId, setActivePresetId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return DEFAULT_PRESET_ID;
    const saved =
      localStorage.getItem('theme-accent-preset') ||
      localStorage.getItem('theme_palette') ||
      localStorage.getItem('theme-accent-color');
    const found = findPresetByHexOrId(saved);
    return found ? found.id : saved ? null : DEFAULT_PRESET_ID;
  });

  const [currentHex, setCurrentHex] = useState<string>(() => {
    const dark = getSavedDarkMode();
    if (typeof window !== 'undefined') {
      const saved =
        localStorage.getItem('theme-accent-preset') ||
        localStorage.getItem('theme-accent-color') ||
        localStorage.getItem('theme_palette');
      const preset = findPresetByHexOrId(saved);
      if (preset) return dark ? preset.darkHex : preset.lightHex;
      if (saved && saved.startsWith('#')) return saved.toUpperCase();
    }
    return dark ? '#EFA3B5' : '#EFA3B5';
  });

  const initialRgb = hexToRgb(currentHex) || { r: 239, g: 163, b: 181 };
  const [rgb, setRgb] = useState<RGB>(initialRgb);
  const [hsv, setHsv] = useState<HSV>(() => rgbToHsv(initialRgb.r, initialRgb.g, initialRgb.b));
  const [hexInputString, setHexInputString] = useState<string>(currentHex.replace('#', ''));

  const menuContainerRef = useRef<HTMLDivElement>(null);
  const triggerButtonRef = useRef<HTMLButtonElement>(null);
  const spectrumRef = useRef<HTMLDivElement>(null);
  const isDraggingSpectrum = useRef<boolean>(false);

  useEffect(() => {
    applyDarkMode(isDarkMode);
    applyAccentColor(activePresetId || currentHex, isDarkMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mantener sincronizado el interruptor interno si otra vista (ej. AuthScreen) cambia el tema
  useEffect(() => {
    const handleExternalThemeChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ isDark?: boolean }>;
      const nextDark =
        typeof customEvent.detail?.isDark === 'boolean'
          ? customEvent.detail.isDark
          : document.documentElement.classList.contains('dark');
      setIsDarkMode(nextDark);
    };
    window.addEventListener('theme-mode-changed', handleExternalThemeChange);
    return () => window.removeEventListener('theme-mode-changed', handleExternalThemeChange);
  }, []);

  const syncLocalColorState = (hex: string, presetId: string | null) => {
    const parsed = hexToRgb(hex);
    if (!parsed) return;
    const clean = hex.startsWith('#') ? hex.toUpperCase() : `#${hex.toUpperCase()}`;
    setRgb(parsed);
    setHsv(rgbToHsv(parsed.r, parsed.g, parsed.b));
    setCurrentHex(clean);
    setHexInputString(clean.replace('#', ''));
    setActivePresetId(presetId);
  };

  const updateColorFromHsv = (newH: number, newS: number, newV: number) => {
    const clampedH = ((newH % 360) + 360) % 360;
    const clampedS = Math.max(0, Math.min(100, newS));
    const clampedV = Math.max(0, Math.min(100, newV));
    const nextRgb = hsvToRgb(clampedH, clampedS, clampedV);
    const nextHex = rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b);

    setHsv({ h: clampedH, s: clampedS, v: clampedV });
    setRgb(nextRgb);
    setCurrentHex(nextHex);
    setHexInputString(nextHex.replace('#', ''));
    setActivePresetId(null);
    applyAccentColor(nextHex, isDarkMode);
  };

  const updateColorFromPreset = (presetId: string) => {
    const preset = findPresetByHexOrId(presetId);
    if (!preset) return;
    const targetHex = isDarkMode ? preset.darkHex : preset.lightHex;
    syncLocalColorState(targetHex, preset.id);
    applyAccentColor(preset.id, isDarkMode);
  };

  const updateColorFromHex = (newHex: string) => {
    const parsedRgb = hexToRgb(newHex);
    if (!parsedRgb) return;
    const cleanHex = newHex.startsWith('#') ? newHex.toUpperCase() : `#${newHex.toUpperCase()}`;
    const preset = findPresetByHexOrId(cleanHex);
    syncLocalColorState(cleanHex, preset?.id ?? null);
    applyAccentColor(preset?.id ?? cleanHex, isDarkMode);
  };

  const updateColorFromRgb = (field: keyof RGB, value: number) => {
    const clampedVal = Math.max(0, Math.min(255, isNaN(value) ? 0 : value));
    const nextRgb = { ...rgb, [field]: clampedVal };
    const nextHex = rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b);
    syncLocalColorState(nextHex, null);
    applyAccentColor(nextHex, isDarkMode);
  };

  const calculateSpectrumPosition = (clientX: number, clientY: number) => {
    if (!spectrumRef.current) return;
    const rect = spectrumRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
    const s = Math.round((x / rect.width) * 100);
    const v = Math.round((1 - y / rect.height) * 100);
    updateColorFromHsv(hsv.h, s, v);
  };

  const handleSpectrumPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingSpectrum.current = true;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    calculateSpectrumPosition(e.clientX, e.clientY);
  };

  const handleSpectrumPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingSpectrum.current) {
      calculateSpectrumPosition(e.clientX, e.clientY);
    }
  };

  const handleSpectrumPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingSpectrum.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {
      /* ignorar */
    }
  };

  const closeMenu = () => {
    setIsOpen(false);
    setActiveView('menu');
  };

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        closeMenu();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMenu();
        triggerButtonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const toggleDarkMode = () => {
    const nextMode = !isDarkMode;
    setIsDarkMode(nextMode);
    applyDarkMode(nextMode);
    if (activePresetId) {
      const preset = findPresetByHexOrId(activePresetId);
      if (preset) {
        syncLocalColorState(nextMode ? preset.darkHex : preset.lightHex, preset.id);
      }
    }
  };

  const toneName = activePresetId
    ? findPresetByHexOrId(activePresetId)?.name ?? getColorToneName(currentHex, rgb, hsv)
    : getColorToneName(currentHex, rgb, hsv);

  return (
    <div
      ref={menuContainerRef}
      className={`fixed right-4 md:bottom-5 md:right-5 z-[190] select-none print:hidden ${
        offsetForMobileNav ? 'bottom-20' : 'bottom-4'
      }`}
    >
      <button
        ref={triggerButtonRef}
        id="theme-settings-trigger"
        type="button"
        onClick={() => {
          if (isOpen) closeMenu();
          else {
            setActiveView('menu');
            setIsOpen(true);
          }
        }}
        title="Apariencia y tema"
        aria-label="Configuración de apariencia"
        aria-expanded={isOpen}
        aria-controls="theme-color-picker-popover"
        className="w-11 h-11 rounded-full bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-lg hover:bg-[var(--bg-surface-hover)] flex items-center justify-center transition-all cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
      >
        <Palette
          className="w-5 h-5 text-accent-readable"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          id="theme-color-picker-popover"
          role="dialog"
          aria-label="Configuración de apariencia"
          className="absolute right-0 bottom-full mb-2.5 w-[min(18.5rem,calc(100vw-2rem))] max-h-[78vh] overflow-y-auto no-scrollbar rounded-2xl p-4 shadow-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-primary)]"
        >
          {activeView === 'menu' ? (
            <div className="space-y-3">
              <div className="pb-2 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <span className="font-mono-data text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  Personalización
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {isDarkMode ? 'Modo oscuro' : 'Modo claro'}
                </span>
              </div>

              {/* Presets rápidos de color de sombreado */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    Color de sombreado
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] truncate max-w-[140px]">
                    {toneName}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2 p-2 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
                  {PRESET_PASTEL_COLORS.map((preset) => {
                    const swatchHex = isDarkMode ? preset.darkHex : preset.lightHex;
                    const isSelected = activePresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => updateColorFromPreset(preset.id)}
                        title={preset.name}
                        aria-label={`Seleccionar color de sombreado ${preset.name}`}
                        aria-pressed={isSelected}
                        style={{ backgroundColor: swatchHex }}
                        className={`h-8 rounded-lg cursor-pointer transition-transform hover:scale-105 flex items-center justify-center ${
                          isSelected
                            ? 'ring-2 ring-offset-2 ring-[var(--text-primary)] ring-offset-[var(--bg-surface-2)]'
                            : ''
                        }`}
                      >
                        {isSelected && (
                          <Check
                            className="w-3.5 h-3.5"
                            style={{ color: '#2D141C' }}
                            strokeWidth={2.5}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interruptor Modo Claro / Modo Oscuro */}
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center flex-shrink-0">
                    {isDarkMode ? (
                      <Moon className="w-4 h-4 text-amber-300" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <Sun className="w-4 h-4 text-amber-500" strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold leading-tight">Modo oscuro</span>
                    <span className="block text-[11px] text-[var(--text-muted)] mt-0.5">
                      {isDarkMode ? 'Slate profundo' : 'Claro pastel'}
                    </span>
                  </div>
                </div>

                <button
                  id="theme-toggle-dark-btn"
                  type="button"
                  role="switch"
                  aria-checked={isDarkMode}
                  aria-label="Cambiar entre modo claro y modo oscuro"
                  onClick={toggleDarkMode}
                  style={isDarkMode ? { backgroundColor: 'var(--color-accent)' } : undefined}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                    isDarkMode ? '' : 'bg-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full shadow-xs transition-transform ${
                      isDarkMode
                        ? 'translate-x-5 bg-[#0F1419]'
                        : 'translate-x-0 bg-white'
                    }`}
                  />
                </button>
              </div>

              {/* Acceso a selector personalizado */}
              <button
                id="theme-accent-nav-btn"
                type="button"
                onClick={() => setActiveView('color')}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl btn-secondary text-xs font-medium cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <span
                    className="w-4 h-4 rounded-full border border-[var(--border-strong)]"
                    style={{ backgroundColor: currentHex }}
                    aria-hidden="true"
                  />
                  <span>Color personalizado</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
              </button>

              {/* Botón discreto de instalación PWA (visible solo si el navegador soporta beforeinstallprompt) */}
              {canInstall && (
                <button
                  id="theme-pwa-install-btn"
                  type="button"
                  disabled={isPrompting}
                  onClick={async () => {
                    const accepted = await promptInstall();
                    if (accepted) closeMenu();
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)] hover:border-[var(--color-accent)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5 text-accent-readable" strokeWidth={2} aria-hidden="true" />
                  <span>Instalar app</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
                <button
                  id="theme-color-back-btn"
                  type="button"
                  onClick={() => setActiveView('menu')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Volver</span>
                </button>
                <span className="font-mono-data text-[10px] font-medium px-2 py-0.5 rounded-md accent-feedback-badge">
                  {currentHex}
                </span>
              </div>

              <div
                ref={spectrumRef}
                onPointerDown={handleSpectrumPointerDown}
                onPointerMove={handleSpectrumPointerMove}
                onPointerUp={handleSpectrumPointerUp}
                className="relative w-full h-32 rounded-xl cursor-crosshair overflow-hidden border border-[var(--border-subtle)] touch-none"
                style={{
                  backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
                  backgroundImage: `
                    linear-gradient(to top, #000 0%, transparent 100%),
                    linear-gradient(to right, #FFF 0%, transparent 100%)
                  `
                }}
              >
                <div
                  className="absolute w-4 h-4 rounded-full border-2 border-white shadow-md -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                  style={{
                    left: `${hsv.s}%`,
                    top: `${100 - hsv.v}%`,
                    backgroundColor: currentHex
                  }}
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-[var(--text-muted)] font-mono-data">
                  <span>Matiz</span>
                  <span>{hsv.h}°</span>
                </div>
                <input
                  id="color-picker-hue-slider"
                  type="range"
                  min="0"
                  max="360"
                  value={hsv.h}
                  onChange={(e) => updateColorFromHsv(Number(e.target.value), hsv.s, hsv.v)}
                  className="w-full h-2.5 rounded-full appearance-none cursor-pointer outline-none"
                  style={{
                    background:
                      'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)'
                  }}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[var(--text-muted)] font-medium">Formato</span>
                  <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[10px]">
                    {(['HEX', 'RGB'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setInputFormat(fmt)}
                        className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                          inputFormat === fmt
                            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                {inputFormat === 'HEX' ? (
                  <div className="flex items-center gap-2 input-field px-3 py-2">
                    <span className="text-xs text-[var(--text-muted)] font-mono-data">#</span>
                    <input
                      id="color-picker-hex-input"
                      type="text"
                      maxLength={6}
                      value={hexInputString}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9A-Fa-f]/g, '');
                        setHexInputString(val);
                        if (val.length === 6) updateColorFromHex(`#${val}`);
                      }}
                      onBlur={() => {
                        if (hexInputString.length === 6) updateColorFromHex(`#${hexInputString}`);
                        else setHexInputString(currentHex.replace('#', ''));
                      }}
                      className="w-full bg-transparent font-mono-data text-xs uppercase outline-none"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['r', 'g', 'b'] as const).map((ch) => (
                      <div key={ch} className="input-field px-2 py-1.5 text-center">
                        <span className="block text-[10px] uppercase text-[var(--text-muted)]">
                          {ch}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={255}
                          value={rgb[ch]}
                          onChange={(e) => updateColorFromRgb(ch, Number(e.target.value))}
                          className="w-full text-center bg-transparent font-mono-data text-xs outline-none"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
