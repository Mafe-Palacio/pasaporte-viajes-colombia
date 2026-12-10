import React, { useEffect, useRef, useState } from 'react';
import {
  Compass,
  Images,
  BarChart3,
  LogOut,
  ArrowLeft,
  Map as MapIcon,
  LayoutGrid,
  Pencil,
  Check,
  Download,
  BookUser
} from 'lucide-react';
import { BrandMark } from './summaryIcons';
import { usePwaInstall } from '../hooks/usePwaInstall';
import {
  clearLegacyDisplayNameStorage,
  getDisplayNameStorageKey
} from '../services/api';

interface VisitStats {
  visitedCount: number;
  totalCount: number;
}

let cachedVisitStats: VisitStats = {
  visitedCount: 0,
  totalCount: 32
};

const visitStatsListeners = new Set<(stats: VisitStats) => void>();

export function syncPassportVisitStats(visitedCount: number, totalCount: number) {
  if (
    cachedVisitStats.visitedCount === visitedCount &&
    cachedVisitStats.totalCount === totalCount
  ) {
    return;
  }
  cachedVisitStats = { visitedCount, totalCount };
  visitStatsListeners.forEach((listener) => listener(cachedVisitStats));
}

export interface PassportDesktopHeaderProps {
  activeTab: 'explorador' | 'recuerdos' | 'reportes' | 'perfil' | 'other';
  sectionTitle?: string;
  eyebrowLabel?: string;
  visitedCount: number;
  totalCount: number;
  visitedSuffix?: string;
  editableSubtitle?: boolean;
  onBack?: () => void;
  backTitle?: string;
  onSelectExplorador: () => void;
  onSelectRecuerdos?: () => void;
  onSelectReportes?: () => void;
  onSelectPerfil?: () => void;
  onLogout?: () => void;
  viewMode?: 'map' | 'grid';
  onViewModeChange?: (mode: 'map' | 'grid') => void;
  userId?: string | null;
  userName?: string;
  onUpdateUserName?: (nextName: string) => void | Promise<void>;
}

function resolveUserSubtitle(userId?: string | null, userName?: string): string {
  const fromAuth = userName?.trim() || '';
  if (typeof window === 'undefined') return fromAuth;
  clearLegacyDisplayNameStorage();
  if (fromAuth) return fromAuth;
  if (!userId) return '';
  try {
    const saved = localStorage.getItem(getDisplayNameStorageKey(userId));
    return saved && saved.trim().length > 0 ? saved.trim() : '';
  } catch {
    return '';
  }
}

/**
 * Cabecera unificada (Desktop + Móvil) y barra de navegación inferior móvil
 * para todas las vistas autenticadas del sistema.
 */
export const PassportDesktopHeader: React.FC<PassportDesktopHeaderProps> = ({
  activeTab,
  sectionTitle = 'Explorador Nacional',
  eyebrowLabel = 'Pasaporte Colombia',
  visitedCount,
  totalCount,
  visitedSuffix,
  editableSubtitle = false,
  onBack,
  backTitle = 'Volver al mapa nacional',
  onSelectExplorador,
  onSelectRecuerdos,
  onSelectReportes,
  onSelectPerfil,
  onLogout,
  viewMode,
  onViewModeChange,
  userId,
  userName,
  onUpdateUserName
}) => {
  const TitleTag = activeTab === 'explorador' ? 'h1' : 'p';
  const showViewToggle = Boolean(viewMode && onViewModeChange);
  const { canInstall, isPrompting, promptInstall } = usePwaInstall();

  const defaultSubtitle = userName?.trim() || '';
  const [travelerSubtitle, setTravelerSubtitle] = useState<string>(() =>
    resolveUserSubtitle(userId, userName)
  );
  const [isEditingSubtitle, setIsEditingSubtitle] = useState(false);
  const [draftSubtitle, setDraftSubtitle] = useState(travelerSubtitle);
  const subtitleInputRef = useRef<HTMLInputElement>(null);

  // Sincroniza automáticamente el subtítulo al cambiar de usuario o actualizar el nombre de la cuenta
  useEffect(() => {
    const nextSubtitle = resolveUserSubtitle(userId, userName);
    setTravelerSubtitle(nextSubtitle);
    setDraftSubtitle(nextSubtitle);
    setIsEditingSubtitle(false);
  }, [userId, userName]);

  useEffect(() => {
    if (isEditingSubtitle) {
      subtitleInputRef.current?.focus();
      subtitleInputRef.current?.select();
    }
  }, [isEditingSubtitle]);

  const commitSubtitle = () => {
    const cleaned = draftSubtitle.trim() || defaultSubtitle;
    setIsEditingSubtitle(false);
    if (!cleaned) {
      setDraftSubtitle(travelerSubtitle);
      return;
    }
    setTravelerSubtitle(cleaned);
    setDraftSubtitle(cleaned);
    clearLegacyDisplayNameStorage();
    if (userId) {
      try {
        localStorage.setItem(getDisplayNameStorageKey(userId), cleaned);
      } catch {
        /* ignorar si storage no está disponible */
      }
    }
    if (cleaned !== defaultSubtitle && onUpdateUserName) {
      void onUpdateUserName(cleaned);
    }
  };

  const navItems = [
    {
      id: 'explorador' as const,
      label: 'Explorador',
      icon: Compass,
      onClick: onSelectExplorador,
      buttonId: activeTab === 'explorador' ? 'country-nav-explorer-btn' : 'nav-country-btn'
    },
    ...(onSelectRecuerdos
      ? [
          {
            id: 'recuerdos' as const,
            label: 'Recuerdos',
            icon: Images,
            onClick: onSelectRecuerdos,
            buttonId: activeTab === 'explorador' ? 'country-nav-recuerdos-btn' : 'nav-profile-btn'
          }
        ]
      : []),
    ...(onSelectReportes
      ? [
          {
            id: 'reportes' as const,
            label: 'Reportes',
            icon: BarChart3,
            onClick: onSelectReportes,
            buttonId: activeTab === 'explorador' ? 'country-nav-reportes-btn' : 'nav-reports-btn'
          }
        ]
      : []),
    ...(onSelectPerfil
      ? [
          {
            id: 'perfil' as const,
            label: 'Mi Pasaporte',
            icon: BookUser,
            onClick: onSelectPerfil,
            buttonId: activeTab === 'explorador' ? 'country-nav-perfil-btn' : 'nav-passport-btn'
          }
        ]
      : [])
  ];

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-[var(--bg-canvas)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] flex-shrink-0 transition-colors">
        <div className="w-full max-w-[1560px] mx-auto h-15 md:h-[64px] px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-2 md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-4">
          {/* Izquierda: Pasaporte / Volver + Título + Subtítulo editable + Badge de progreso */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 justify-self-start">
            {onBack ? (
              <button
                id="back-to-country-desktop-btn"
                type="button"
                onClick={onBack}
                className="w-9 h-9 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
                title={backTitle}
                aria-label={backTitle}
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSelectExplorador}
                className="w-10 h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center flex-shrink-0 cursor-pointer hover:border-[var(--color-accent)] transition-all shadow-2xs"
                aria-label="Ir al Explorador Nacional"
              >
                <BrandMark className="w-6 h-6" />
              </button>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <TitleTag className="text-[15px] sm:text-[17px] font-bold tracking-tight text-[var(--text-primary)] truncate leading-tight">
                  {sectionTitle}
                </TitleTag>
                <span className="font-mono-data text-[11px] font-medium px-2.5 py-0.5 rounded-full accent-feedback-badge whitespace-nowrap leading-snug">
                  {visitedCount}/{totalCount}
                  {visitedSuffix ? ` ${visitedSuffix}` : ''}
                </span>
              </div>

              {editableSubtitle ? (
                <div className="flex items-center gap-1 mt-0.5 min-w-0">
                  {isEditingSubtitle ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitSubtitle();
                      }}
                      className="flex items-center gap-1"
                    >
                      <input
                        ref={subtitleInputRef}
                        type="text"
                        maxLength={36}
                        value={draftSubtitle}
                        onChange={(e) => setDraftSubtitle(e.target.value)}
                        onBlur={commitSubtitle}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            setDraftSubtitle(travelerSubtitle);
                            setIsEditingSubtitle(false);
                          }
                        }}
                        aria-label="Editar nombre de familia o viajero"
                        className="h-5 px-2 rounded-md bg-[var(--bg-surface)] border border-[var(--color-accent)] text-xs font-medium text-[var(--text-primary)] focus:outline-none w-36 sm:w-44"
                      />
                      <button
                        type="submit"
                        aria-label="Guardar nombre"
                        className="w-5 h-5 rounded-md bg-[var(--color-accent)] text-[var(--color-on-accent)] flex items-center justify-center cursor-pointer"
                      >
                        <Check className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftSubtitle(travelerSubtitle);
                        setIsEditingSubtitle(true);
                      }}
                      title="Haz clic para personalizar el nombre de tu familia o viajero"
                      className="group inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-accent-readable transition-colors cursor-pointer max-w-[180px] sm:max-w-[230px] truncate"
                    >
                      <span className="truncate">{travelerSubtitle}</span>
                      <Pencil
                        className="w-3 h-3 text-[var(--text-muted)] group-hover:text-accent-readable flex-shrink-0 transition-colors"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </div>
              ) : (
                <span className="block font-mono-data text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)] truncate mt-0.5">
                  {eyebrowLabel}
                </span>
              )}
            </div>
          </div>

          {/* Centro (Desktop >= md): Navegación principal limpia tipo pill */}
          <nav
            className="hidden md:flex items-center gap-1 p-1 rounded-full bg-[var(--bg-surface-2)]/85 border border-[var(--border-subtle)] justify-self-center"
            aria-label="Navegación principal"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={item.buttonId}
                  type="button"
                  onClick={item.onClick}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-4 py-1.5 rounded-full text-[13px] font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                    isActive
                      ? 'bg-[var(--color-accent-light)] text-[var(--text-primary)] shadow-2xs border border-[var(--color-accent)]/60'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/75 border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 flex-shrink-0 ${
                      isActive ? 'text-accent-readable' : 'text-[var(--text-muted)]'
                    }`}
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Derecha: Control opcional Mapa | Cuadrícula + Salir */}
          <div className="flex items-center justify-end gap-2 justify-self-end flex-shrink-0">
            {showViewToggle && viewMode && onViewModeChange && (
              <div
                role="group"
                aria-label="Modo de visualización"
                className="inline-flex items-center p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
              >
                <button
                  id="header-view-mode-map-btn"
                  type="button"
                  aria-pressed={viewMode === 'map'}
                  onClick={() => onViewModeChange('map')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    viewMode === 'map'
                      ? 'bg-[var(--color-accent-light)] text-accent-readable border border-[var(--color-accent-soft)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                  title="Vista de mapa interactivo"
                >
                  <MapIcon
                    className={`w-3.5 h-3.5 ${
                      viewMode === 'map' ? 'text-accent-readable' : ''
                    }`}
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">Mapa</span>
                </button>
                <button
                  id="header-view-mode-grid-btn"
                  type="button"
                  aria-pressed={viewMode === 'grid'}
                  onClick={() => onViewModeChange('grid')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    viewMode === 'grid'
                      ? 'bg-[var(--color-accent-light)] text-accent-readable border border-[var(--color-accent-soft)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                  title="Vista de cuadrícula"
                >
                  <LayoutGrid
                    className={`w-3.5 h-3.5 ${
                      viewMode === 'grid' ? 'text-accent-readable' : ''
                    }`}
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">Cuadrícula</span>
                </button>
              </div>
            )}

            {!editableSubtitle && userName && (
              <span
                className="hidden xl:inline-block max-w-[130px] truncate text-xs font-medium text-[var(--text-secondary)] px-2"
                title={userName}
              >
                {userName}
              </span>
            )}

            {canInstall && (
              <button
                id="header-pwa-install-btn"
                type="button"
                disabled={isPrompting}
                onClick={() => void promptInstall()}
                className="h-9 px-3 sm:px-3.5 rounded-full bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)] hover:border-[var(--color-accent)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors disabled:opacity-60"
                title="Instalar Pasaporte de Viajes como aplicación"
                aria-label="Instalar aplicación"
              >
                <Download
                  className="w-3.5 h-3.5 flex-shrink-0 text-accent-readable"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Instalar app</span>
              </button>
            )}

            {onLogout && (
              <button
                id={activeTab === 'explorador' ? 'header-logout-btn' : 'nav-logout-btn'}
                type="button"
                onClick={onLogout}
                className="h-9 px-3 sm:px-3.5 rounded-full bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--color-danger)] flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
              >
                <LogOut className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.85} aria-hidden="true" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Navegación inferior fija para móvil (< 768px) con áreas táctiles >= 44px */}
      <nav
        aria-label="Navegación principal móvil"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div
          className={`grid ${
            navItems.length >= 4 ? 'grid-cols-4' : 'grid-cols-3'
          } gap-1 max-w-md mx-auto`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--color-accent-light)] text-accent-readable'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};

interface AppNavbarProps {
  currentRoute: string;
  onNavigate: (route: string) => void;
  isAuthenticated: boolean;
  onLogout: () => void;
  userId?: string | null;
  userName?: string;
  onUpdateUserName?: (nextName: string) => void | Promise<void>;
}

export const AppNavbar: React.FC<AppNavbarProps> = ({
  currentRoute,
  onNavigate,
  isAuthenticated,
  onLogout,
  userId,
  userName,
  onUpdateUserName
}) => {
  const [visitStats, setVisitStats] = useState<VisitStats>(() => cachedVisitStats);

  useEffect(() => {
    setVisitStats(cachedVisitStats);
    const listener = (stats: VisitStats) => setVisitStats(stats);
    visitStatsListeners.add(listener);
    return () => {
      visitStatsListeners.delete(listener);
    };
  }, []);

  if (
    !isAuthenticated ||
    currentRoute === '/login' ||
    currentRoute === '/explorador' ||
    currentRoute.startsWith('/departamento') ||
    currentRoute === 'regional'
  ) {
    return null;
  }

  const isRecuerdosActive = currentRoute === 'recuerdos' || currentRoute === '/recuerdos';
  const isReportesActive = currentRoute === 'reportes' || currentRoute === '/reportes';
  const isPerfilActive = currentRoute === 'perfil' || currentRoute === '/perfil';

  const activeTab: 'explorador' | 'recuerdos' | 'reportes' | 'perfil' | 'other' = isRecuerdosActive
    ? 'recuerdos'
    : isReportesActive
      ? 'reportes'
      : isPerfilActive
        ? 'perfil'
        : 'other';

  const sectionTitle = isRecuerdosActive
    ? 'Muro de Recuerdos'
    : isReportesActive
      ? 'Reportes y Métricas'
      : isPerfilActive
        ? 'Mi Pasaporte'
        : 'Bitácora Municipal';

  return (
    <PassportDesktopHeader
      activeTab={activeTab}
      sectionTitle={sectionTitle}
      visitedCount={visitStats.visitedCount}
      totalCount={visitStats.totalCount}
      onSelectExplorador={() => onNavigate('explorador')}
      onSelectRecuerdos={() => onNavigate('/recuerdos')}
      onSelectReportes={() => onNavigate('/reportes')}
      onSelectPerfil={() => onNavigate('/perfil')}
      onLogout={onLogout}
      userId={userId}
      userName={userName}
      onUpdateUserName={onUpdateUserName}
    />
  );
};
