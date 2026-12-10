import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Crown,
  Download,
  KeyRound,
  Loader2,
  MapPin,
  RefreshCw,
  Shield,
  ShieldAlert,
  Sparkles,
  Stamp,
  Trash2,
  X
} from 'lucide-react';
import type { AccountProfile } from '../types';
import * as api from '../services/api';
import { useCapsLock } from '../hooks/useCapsLock';
import { CapsLockInlineBadge } from '../components/CapsLockIndicator';

interface ProfilePassportPageProps {
  onNavigateToReports: () => void;
  onNavigateToExplorer: () => void;
  onAccountDeleted: () => void;
}

const STAMP_ROTATIONS = [
  '-rotate-[3.5deg]',
  'rotate-[2.5deg]',
  '-rotate-[1.8deg]',
  'rotate-[3.2deg]',
  '-rotate-[2.6deg]',
  'rotate-[1.6deg]'
];

function getInitials(name: string): string {
  const parts = (name || 'V').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'V';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatLongDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  }).format(d);
}

function formatShortStampDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
    .format(d)
    .replace(/\./g, '')
    .toUpperCase();
}

function buildMrzLine(fullName: string): string {
  const normalized = (fullName || 'VIAJERO COLOMBIA')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z\s]/g, '')
    .trim()
    .replace(/\s+/g, '<');
  return `P<COL${normalized}`.padEnd(36, '<').slice(0, 36);
}

export const ProfilePassportPage: React.FC<ProfilePassportPageProps> = ({
  onNavigateToReports,
  onNavigateToExplorer,
  onAccountDeleted
}) => {
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Exportación JSON
  const [isExporting, setIsExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Modal cambiar contraseña
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [focusedPasswordField, setFocusedPasswordField] = useState<
    null | 'current' | 'new' | 'confirm' | 'delete'
  >(null);
  const { capsLockState } = useCapsLock();
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Modal eliminar cuenta (Ley 1581)
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.getAccountProfile();
      setProfile(data);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'No se pudo cargar la información de tu pasaporte.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const progressPct = useMemo(() => {
    if (!profile || profile.totalMunicipalities <= 0) return 0;
    return Math.min(
      100,
      Math.round((profile.visitedMunicipalitiesCount / profile.totalMunicipalities) * 1000) / 10
    );
  }, [profile]);

  const handleExportJson = async () => {
    setIsExporting(true);
    setExportFeedback(null);
    try {
      const filename = await api.exportAccountJson();
      setExportFeedback({
        kind: 'ok',
        text: `Copia de seguridad descargada correctamente (${filename}).`
      });
    } catch (err) {
      setExportFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo exportar tu bitácora.'
      });
    } finally {
      setIsExporting(false);
    }
  };

  const openPasswordModal = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordFeedback(null);
    setShowPasswordModal(true);
  };

  const handleSubmitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (newPassword.length < 8) {
      setPasswordFeedback({
        kind: 'err',
        text: 'La nueva contraseña debe tener al menos 8 caracteres.'
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordFeedback({
        kind: 'err',
        text: 'La confirmación no coincide con la nueva contraseña.'
      });
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordFeedback({
        kind: 'err',
        text: 'La nueva contraseña debe ser diferente a la contraseña actual.'
      });
      return;
    }

    setPasswordLoading(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setPasswordFeedback({
        kind: 'ok',
        text: 'Contraseña actualizada. Se cerró tu sesión en los demás dispositivos por seguridad.'
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      setPasswordFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo actualizar la contraseña.'
      });
    } finally {
      setPasswordLoading(false);
    }
  };

  const openDeleteModal = () => {
    setDeletePassword('');
    setDeleteConfirmText('');
    setDeleteError(null);
    setShowDeleteModal(true);
  };

  const handleSubmitDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);

    if (deleteConfirmText.trim() !== 'ELIMINAR') {
      setDeleteError('Debes escribir exactamente la palabra ELIMINAR en mayúsculas.');
      return;
    }
    if (!deletePassword) {
      setDeleteError('Ingresa tu contraseña actual para confirmar.');
      return;
    }

    setDeleteLoading(true);
    try {
      await api.deleteAccount(deletePassword, deleteConfirmText.trim());
      setShowDeleteModal(false);
      onAccountDeleted();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'No se pudo eliminar la cuenta. Verifica tu contraseña.'
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const mrzLine = useMemo(() => buildMrzLine(profile?.fullName || ''), [profile?.fullName]);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pt-5 sm:pt-7 pb-28 md:pb-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-7">
        {/* Encabezado contextual */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono-data text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Documento del viajero
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-[var(--text-primary)] tracking-tight">
              Mi Pasaporte
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNavigateToReports}
              className="btn-secondary px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Award className="w-3.5 h-3.5 text-accent-readable" aria-hidden="true" />
              <span>Ver todos mis sellos</span>
            </button>
            <button
              type="button"
              onClick={() => void loadProfile()}
              disabled={loading}
              className="btn-secondary p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
              aria-label="Actualizar datos del pasaporte"
              title="Actualizar"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Estado de carga / error */}
        {loading && !profile ? (
          <div className="surface-card py-20 flex flex-col items-center justify-center gap-3 text-xs text-[var(--text-secondary)]">
            <Loader2 className="w-6 h-6 animate-spin text-accent-readable" aria-hidden="true" />
            <span>Abriendo tu pasaporte de viajes…</span>
          </div>
        ) : loadError && !profile ? (
          <div className="surface-card p-8 text-center space-y-3">
            <p className="text-sm text-[var(--text-secondary)]">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadProfile()}
              className="btn-accent px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        ) : profile ? (
          <>
            {/* ════════════════════════════════════════════════════════════════
                PASAPORTE FÍSICO ABIERTO (Tapa vinotinto #2D0C15 + 2 hojas)
                ════════════════════════════════════════════════════════════════ */}
            <section
              id="open-physical-passport"
              aria-label="Pasaporte físico abierto del viajero"
              className="rounded-[28px] p-2.5 sm:p-3.5 shadow-2xl border relative"
              style={{
                background:
                  'linear-gradient(145deg, #3A101C 0%, #2D0C15 55%, #20070E 100%)',
                borderColor: 'rgba(201, 164, 92, 0.55)'
              }}
            >
              {/* Ribete dorado fino en la tapa */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-1.5 rounded-[22px] border"
                style={{ borderColor: 'rgba(201, 164, 92, 0.25)' }}
              />

              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 rounded-[20px] overflow-hidden shadow-inner border border-black/15">
                {/* ─── HOJA IZQUIERDA / SUPERIOR: SELLOS Y CONTADORES ─── */}
                <div className="passport-open-sheet p-5 sm:p-7 flex flex-col justify-between gap-6 border-b lg:border-b-0 lg:border-r border-[var(--border-strong)]/60 relative">
                  {/* Sombra suave del pliegue central en escritorio */}
                  <div
                    aria-hidden="true"
                    className="hidden lg:block pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-black/[0.08] to-transparent"
                  />

                  <div className="space-y-4 relative z-10">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Stamp
                          className="w-4 h-4 text-[var(--passport-rule)] opacity-85 flex-shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="font-display text-xs sm:text-sm uppercase tracking-[0.14em] text-[var(--passport-ink)] truncate">
                          PASAPORTE DE VIAJES • COLOMBIA
                        </span>
                      </div>
                      <span className="font-mono-data text-[11px] uppercase tracking-[0.18em] text-[var(--passport-rule)] flex-shrink-0">
                        COL
                      </span>
                    </div>

                    <div className="border-t border-[var(--passport-rule)]/65 pt-[2.5px]">
                      <div className="border-t border-[var(--passport-rule)]/35" />
                    </div>

                    {/* Collage orgánico de sellos recientes */}
                    <div className="pt-1">
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-mono-data text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                          Sellos estampados ({profile.unlockedStampsCount})
                        </span>
                        <button
                          type="button"
                          onClick={onNavigateToReports}
                          className="text-[11px] font-semibold text-accent-readable hover:underline cursor-pointer"
                        >
                          Hoja completa ›
                        </button>
                      </div>

                      {profile.recentStamps.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          {profile.recentStamps.map((stamp, idx) => {
                            const tilt = STAMP_ROTATIONS[idx % STAMP_ROTATIONS.length];
                            const isDept = stamp.kind === 'department';
                            return (
                              <div
                                key={stamp.stampKey}
                                className={`rounded-2xl p-1.5 border-2 border-dashed transition-transform hover:rotate-0 ${tilt}`}
                                style={
                                  isDept
                                    ? {
                                        borderColor: '#C9A45C',
                                        backgroundColor: 'rgba(127, 29, 29, 0.1)'
                                      }
                                    : {
                                        borderColor: 'var(--color-accent)',
                                        backgroundColor: 'var(--color-accent-light)'
                                      }
                                }
                              >
                                <div
                                  className="rounded-xl border px-2.5 py-2.5 text-center space-y-1 h-full flex flex-col justify-between"
                                  style={{
                                    borderColor: isDept
                                      ? 'rgba(201, 164, 92, 0.45)'
                                      : 'var(--color-accent)'
                                  }}
                                >
                                  <div className="flex items-center justify-center gap-1 font-mono-data text-[9px] uppercase tracking-[0.1em] opacity-90">
                                    {isDept ? (
                                      <Crown className="w-3 h-3 text-[#C9A45C]" aria-hidden="true" />
                                    ) : (
                                      <Sparkles
                                        className="w-3 h-3 text-accent-readable"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span className="truncate">{stamp.stampCode}</span>
                                  </div>
                                  <p className="font-display text-xs sm:text-[13px] font-medium text-[var(--text-primary)] leading-tight line-clamp-2">
                                    {stamp.title}
                                  </p>
                                  <span className="font-mono-data text-[8.5px] text-[var(--text-muted)] block">
                                    {formatShortStampDate(stamp.unlockedAt)}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="py-8 px-4 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/45 text-center space-y-2">
                          <MapPin
                            className="w-6 h-6 mx-auto text-[var(--text-muted)]"
                            strokeWidth={1.5}
                          />
                          <p className="font-display text-base text-[var(--text-primary)]">
                            Tu pasaporte espera su primer sello
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            Registra tu primera visita en el explorador para estampar esta página.
                          </p>
                          <button
                            type="button"
                            onClick={onNavigateToExplorer}
                            className="btn-accent mt-1 px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            Ir al Explorador
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Contadores en IBM Plex Mono */}
                  <div className="relative z-10 pt-4 border-t border-dashed border-[var(--border-strong)]/80 grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-xl bg-[var(--bg-surface)]/75 border border-[var(--border-subtle)] px-2.5 py-2.5">
                      <p className="font-mono-data text-sm sm:text-base font-semibold text-[var(--text-primary)]">
                        {profile.visitedMunicipalitiesCount}
                        <span className="text-[11px] font-normal text-[var(--text-muted)]">
                          /{profile.totalMunicipalities}
                        </span>
                      </p>
                      <p className="font-mono-data text-[9.5px] uppercase tracking-wider text-[var(--text-muted)] mt-0.5">
                        Municipios
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-surface)]/75 border border-[var(--border-subtle)] px-2.5 py-2.5">
                      <p className="font-mono-data text-sm sm:text-base font-semibold text-[var(--text-primary)]">
                        {profile.visitedDepartmentsCount}
                        <span className="text-[11px] font-normal text-[var(--text-muted)]">
                          /{profile.totalDepartments}
                        </span>
                      </p>
                      <p className="font-mono-data text-[9.5px] uppercase tracking-wider text-[var(--text-muted)] mt-0.5">
                        Departamentos
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-surface)]/75 border border-[var(--border-subtle)] px-2.5 py-2.5">
                      <p className="font-mono-data text-sm sm:text-base font-semibold text-[var(--text-primary)]">
                        {profile.totalTripsCount}
                      </p>
                      <p className="font-mono-data text-[9.5px] uppercase tracking-wider text-[var(--text-muted)] mt-0.5">
                        Visitas · {profile.totalPhotosCount} fotos
                      </p>
                    </div>
                  </div>
                </div>

                {/* ─── HOJA DERECHA / INFERIOR: DATOS DEL VIAJERO ─── */}
                <div className="passport-open-sheet p-5 sm:p-7 flex flex-col justify-between gap-6 relative">
                  {/* Sombra sutil del pliegue izquierdo en escritorio */}
                  <div
                    aria-hidden="true"
                    className="hidden lg:block pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-black/[0.07] to-transparent"
                  />

                  <div className="space-y-4 relative z-10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs sm:text-sm uppercase tracking-[0.14em] text-[var(--passport-ink)]">
                        REPÚBLICA DE COLOMBIA · TITULAR
                      </span>
                      <span className="font-mono-data text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                        PASAPORTE DIGITAL
                      </span>
                    </div>

                    <div className="border-t border-[var(--passport-rule)]/65 pt-[2.5px]">
                      <div className="border-t border-[var(--passport-rule)]/35" />
                    </div>

                    {/* Foto pasaporte + firma (izquierda) y campos numerados 1–5 (derecha) */}
                    <div className="grid grid-cols-1 sm:grid-cols-[148px_minmax(0,1fr)] gap-5 pt-1 items-start">
                      {/* Avatar estilo foto pasaporte + línea de firma */}
                      <div className="flex flex-col items-center space-y-3">
                        <div
                          className="w-32 sm:w-full aspect-[3/4] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center relative overflow-hidden shadow-inner"
                          style={{
                            borderColor: 'var(--color-accent)',
                            backgroundColor: 'var(--color-accent-light)'
                          }}
                        >
                          <span
                            className="font-display text-4xl font-semibold tracking-wider"
                            style={{ color: 'var(--color-accent-text)' }}
                          >
                            {getInitials(profile.fullName)}
                          </span>
                          <span className="font-mono-data text-[9px] uppercase tracking-[0.16em] text-[var(--text-muted)] mt-2">
                            COL · VIAJERO
                          </span>
                        </div>

                        <div className="w-full max-w-[170px] text-center pt-1">
                          <p className="font-display italic text-base text-[var(--text-primary)] truncate">
                            {profile.fullName}
                          </p>
                          <div className="border-t border-[var(--passport-rule)]/60 mt-1 pt-1">
                            <span className="font-mono-data text-[8.5px] uppercase tracking-[0.12em] text-[var(--text-muted)] block">
                              Firma del viajero autorizado
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Rejilla de campos numerados oficiales */}
                      <dl className="space-y-3 text-sm">
                        <div className="pb-2 border-b border-[var(--border-subtle)]/80">
                          <dt className="font-mono-data text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                            1. NOMBRE
                          </dt>
                          <dd className="font-display text-lg font-medium text-[var(--text-primary)] mt-0.5 break-words">
                            {profile.fullName}
                          </dd>
                        </div>

                        <div className="pb-2 border-b border-[var(--border-subtle)]/80">
                          <dt className="font-mono-data text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                            2. CORREO
                          </dt>
                          <dd className="font-display text-base sm:text-lg font-medium text-[var(--text-primary)] mt-0.5 break-all">
                            {profile.email}
                          </dd>
                        </div>

                        <div className="pb-2 border-b border-[var(--border-subtle)]/80">
                          <dt className="font-mono-data text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                            3. HOGAR
                          </dt>
                          <dd className="font-display text-lg font-medium text-[var(--text-primary)] mt-0.5 break-words">
                            {profile.homeMunicipalityName
                              ? `${profile.homeMunicipalityName}${
                                  profile.homeDepartmentName
                                    ? `, ${profile.homeDepartmentName}`
                                    : ''
                                }`
                              : 'Sin definir'}
                          </dd>
                        </div>

                        <div className="pb-2 border-b border-[var(--border-subtle)]/80">
                          <dt className="font-mono-data text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                            4. VIAJERO DESDE
                          </dt>
                          <dd className="text-sm text-[var(--text-secondary)] mt-0.5">
                            {formatLongDate(profile.createdAt)}
                          </dd>
                        </div>

                        <div>
                          <dt className="font-mono-data text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)] flex items-center justify-between">
                            <span>5. AVANCE TERRITORIAL</span>
                            <span className="text-accent-readable font-semibold">
                              {progressPct}%
                            </span>
                          </dt>
                          <dd className="mt-1.5 space-y-1.5">
                            <div className="h-2 w-full rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${Math.max(
                                    profile.visitedMunicipalitiesCount > 0 ? 4 : 0,
                                    progressPct
                                  )}%`,
                                  backgroundColor: 'var(--color-accent)'
                                }}
                              />
                            </div>
                            <p className="font-mono-data text-[11px] text-[var(--text-secondary)]">
                              {profile.visitedMunicipalitiesCount} municipios ·{' '}
                              {profile.visitedDepartmentsCount} departamentos explorados
                            </p>
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>

                  {/* Banda inferior estilo MRZ */}
                  <div className="relative z-10 pt-3 border-t border-dashed border-[var(--border-strong)]/70">
                    <p className="font-mono-data text-[10px] tracking-[0.2em] text-[var(--text-muted)]/75 truncate select-none">
                      {mrzLine}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* ════════════════════════════════════════════════════════════════
                BLOQUE DE PRIVACIDAD Y SEGURIDAD
                ════════════════════════════════════════════════════════════════ */}
            <section aria-label="Privacidad y seguridad" className="space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-accent-readable" aria-hidden="true" />
                <h2 className="font-display text-2xl font-medium text-[var(--text-primary)]">
                  Privacidad y seguridad
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. Exportar copia de seguridad */}
                <div className="rounded-2xl bg-[var(--passport-paper-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-xl accent-feedback-badge flex items-center justify-center">
                      <Download className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-lg font-medium text-[var(--text-primary)]">
                      Exportar bitácora completa
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      Descarga una copia de seguridad con tu perfil, tu hogar, tus sellos y todas
                      tus visitas, gastos y recuerdos.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {exportFeedback && (
                      <p
                        role="status"
                        className={`text-xs flex items-start gap-1.5 ${
                          exportFeedback.kind === 'ok'
                            ? 'text-[var(--color-home)]'
                            : 'text-[var(--color-danger)]'
                        }`}
                      >
                        {exportFeedback.kind === 'ok' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                        )}
                        <span>{exportFeedback.text}</span>
                      </p>
                    )}

                    <button
                      id="export-account-json-btn"
                      type="button"
                      disabled={isExporting}
                      onClick={() => void handleExportJson()}
                      className="btn-accent w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {isExporting ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Download className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {isExporting ? 'Generando copia…' : 'Descargar copia de seguridad'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* 2. Cambiar contraseña */}
                <div className="rounded-2xl bg-[var(--passport-paper-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--text-primary)] flex items-center justify-center">
                      <KeyRound className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-lg font-medium text-[var(--text-primary)]">
                      Cambiar contraseña
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      Actualiza tu clave de acceso cuando quieras. Al cambiarla, se cerrará tu
                      sesión en los demás dispositivos por seguridad.
                    </p>
                  </div>

                  <button
                    id="open-change-password-btn"
                    type="button"
                    onClick={openPasswordModal}
                    className="btn-secondary w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4" aria-hidden="true" />
                    <span>Cambiar contraseña</span>
                  </button>
                </div>

                {/* 3. Eliminar cuenta */}
                <div
                  className="rounded-2xl p-5 flex flex-col justify-between gap-4 border"
                  style={{
                    backgroundColor: 'var(--color-danger-tint)',
                    borderColor: 'var(--color-danger-border)'
                  }}
                >
                  <div className="space-y-2">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center border"
                      style={{
                        borderColor: 'var(--color-danger-border)',
                        color: 'var(--color-danger)'
                      }}
                    >
                      <ShieldAlert className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-lg font-medium text-[var(--text-primary)]">
                      Eliminar cuenta
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      Esta acción borrará de forma permanente tu cuenta, tus visitas, gastos,
                      sellos y fotografías.
                    </p>
                  </div>

                  <button
                    id="open-delete-account-btn"
                    type="button"
                    onClick={openDeleteModal}
                    className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer border transition-colors bg-red-600 hover:bg-red-700 text-white border-red-700"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>Eliminar mi cuenta</span>
                  </button>
                </div>
              </div>
            </section>
          </>
        ) : null}
      </div>

      {/* ─── MODAL: CAMBIAR CONTRASEÑA ─── */}
      {showPasswordModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => !passwordLoading && setShowPasswordModal(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-password-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSubmitPassword(e)}
            className="surface-card p-6 max-w-md w-full shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3
                  id="change-password-title"
                  className="font-display text-2xl font-medium text-[var(--text-primary)]"
                >
                  Cambiar contraseña
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Usa al menos 8 caracteres. Se cerrará tu sesión en los demás dispositivos.
                </p>
              </div>
              <button
                type="button"
                disabled={passwordLoading}
                onClick={() => setShowPasswordModal(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="current-password-input"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Contraseña actual
                </label>
                <input
                  id="current-password-input"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onFocus={() => setFocusedPasswordField('current')}
                  onBlur={() =>
                    setFocusedPasswordField((prev) => (prev === 'current' ? null : prev))
                  }
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="input-field w-full px-3.5 py-2.5 text-sm"
                />
                {focusedPasswordField === 'current' && (
                  <CapsLockInlineBadge
                    capsLockState={capsLockState}
                    variant="surface"
                    className="mt-1"
                  />
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="new-password-input"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Nueva contraseña
                </label>
                <input
                  id="new-password-input"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onFocus={() => setFocusedPasswordField('new')}
                  onBlur={() =>
                    setFocusedPasswordField((prev) => (prev === 'new' ? null : prev))
                  }
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-field w-full px-3.5 py-2.5 text-sm"
                />
                {focusedPasswordField === 'new' && (
                  <CapsLockInlineBadge
                    capsLockState={capsLockState}
                    variant="surface"
                    className="mt-1"
                  />
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="confirm-new-password-input"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Confirmar nueva contraseña
                </label>
                <input
                  id="confirm-new-password-input"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmNewPassword}
                  onFocus={() => setFocusedPasswordField('confirm')}
                  onBlur={() =>
                    setFocusedPasswordField((prev) => (prev === 'confirm' ? null : prev))
                  }
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="input-field w-full px-3.5 py-2.5 text-sm"
                />
                {focusedPasswordField === 'confirm' && (
                  <CapsLockInlineBadge
                    capsLockState={capsLockState}
                    variant="surface"
                    className="mt-1"
                  />
                )}
              </div>
            </div>

            {passwordFeedback && (
              <div
                role="alert"
                className={`p-3 rounded-xl text-xs border flex items-start gap-2 ${
                  passwordFeedback.kind === 'ok'
                    ? 'bg-[var(--color-home-tint)] border-[var(--color-home-border)] text-[var(--color-home)]'
                    : 'bg-[var(--color-danger-tint)] border-[var(--color-danger-border)] text-[var(--color-danger)]'
                }`}
              >
                {passwordFeedback.kind === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                )}
                <span>{passwordFeedback.text}</span>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={passwordLoading}
                onClick={() => setShowPasswordModal(false)}
                className="btn-secondary flex-1 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="submit"
                disabled={passwordLoading}
                className="btn-accent flex-1 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {passwordLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Guardar clave</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: ELIMINAR CUENTA DEFINITIVAMENTE ─── */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => !deleteLoading && setShowDeleteModal(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSubmitDelete(e)}
            className="surface-card p-6 max-w-md w-full shadow-2xl space-y-4 border-red-500/40"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <h3
                  id="delete-account-title"
                  className="font-display text-2xl font-medium text-[var(--color-danger)]"
                >
                  ¿Eliminar tu cuenta?
                </h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Esta acción es <strong>permanente</strong>. Se borrarán todas tus visitas,
                  gastos, sellos del pasaporte y fotografías. Te recomendamos descargar una copia
                  de seguridad antes de continuar.
                </p>
              </div>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setShowDeleteModal(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="delete-confirm-word"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Escribe <span className="font-mono-data text-[var(--color-danger)]">ELIMINAR</span> para confirmar
                </label>
                <input
                  id="delete-confirm-word"
                  type="text"
                  required
                  autoComplete="off"
                  placeholder="ELIMINAR"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  className="input-field w-full px-3.5 py-2.5 text-sm font-mono-data"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="delete-confirm-password"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Contraseña actual
                </label>
                <input
                  id="delete-confirm-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={deletePassword}
                  onFocus={() => setFocusedPasswordField('delete')}
                  onBlur={() =>
                    setFocusedPasswordField((prev) => (prev === 'delete' ? null : prev))
                  }
                  onChange={(e) => setDeletePassword(e.target.value)}
                  className="input-field w-full px-3.5 py-2.5 text-sm"
                />
                {focusedPasswordField === 'delete' && (
                  <CapsLockInlineBadge
                    capsLockState={capsLockState}
                    variant="surface"
                    className="mt-1"
                  />
                )}
              </div>
            </div>

            {deleteError && (
              <div
                role="alert"
                className="p-3 rounded-xl text-xs border flex items-start gap-2 bg-[var(--color-danger-tint)] border-[var(--color-danger-border)] text-[var(--color-danger)]"
              >
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setShowDeleteModal(false)}
                className="btn-secondary flex-1 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                id="confirm-delete-account-btn"
                type="submit"
                disabled={deleteLoading || deleteConfirmText.trim() !== 'ELIMINAR' || !deletePassword}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer bg-red-600 hover:bg-red-700 text-white disabled:opacity-45 transition-colors"
              >
                {deleteLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>{deleteLoading ? 'Eliminando…' : 'Eliminar definitivamente'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
