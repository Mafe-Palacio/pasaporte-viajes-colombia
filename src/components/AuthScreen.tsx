import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Pause,
  Play,
  User as UserIcon,
  X
} from 'lucide-react';
import * as api from '../services/api';
import { getSavedDarkMode } from '../utils/colorUtils';
import { ColombiaMapBackdrop } from './auth/ColombiaMapBackdrop';
import { ColombiaCoatOfArms } from './auth/ColombiaCoatOfArms';
import { useCapsLock } from '../hooks/useCapsLock';
import { CapsLockInlineBadge } from './CapsLockIndicator';

interface AuthScreenProps {
  onLoginSuccess: (email: string) => void;
  authRequiredNotice?: string | null;
}

function useIsDesktop(breakpoint = 1024): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= breakpoint : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia(`(min-width: ${breakpoint}px)`);
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [breakpoint]);

  return isDesktop;
}

const BOOK_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function isPausedLabel(paused: boolean): string {
  return paused ? 'Reanudar desplazamiento del mapa' : 'Pausar desplazamiento del mapa';
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onLoginSuccess,
  authRequiredNotice
}) => {
  const isDesktop = useIsDesktop(1024);
  const prefersReducedMotion = useReducedMotion();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [name, setName] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [isMapPaused, setIsMapPaused] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => getSavedDarkMode());
  const [focusedPasswordField, setFocusedPasswordField] = useState<
    null | 'login' | 'register-password' | 'register-confirm'
  >(null);
  const { capsLockState } = useCapsLock();
  const forgotInputRef = useRef<HTMLInputElement>(null);

  // Sincronización con el tema global controlado desde el menú flotante inferior derecho (ThemeFloatingMenu)
  useEffect(() => {
    const handleThemeChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ isDark?: boolean }>;
      const nextDark =
        typeof customEvent.detail?.isDark === 'boolean'
          ? customEvent.detail.isDark
          : document.documentElement.classList.contains('dark');
      setIsDarkMode(nextDark);
    };
    window.addEventListener('theme-mode-changed', handleThemeChange);
    return () => window.removeEventListener('theme-mode-changed', handleThemeChange);
  }, []);

  const isRegister = mode === 'register';
  const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const showEmailError = emailTouched && !isValidEmail(email);
  const showConfirmMismatch =
    isRegister &&
    (confirmPassword.length > 0 || confirmTouched) &&
    confirmPassword !== password;
  const passwordsMatch =
    isRegister && confirmPassword.length > 0 && confirmPassword === password;

  useEffect(() => {
    if (!showForgotModal) return;
    const timer = window.setTimeout(() => forgotInputRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowForgotModal(false);
        setForgotSent(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showForgotModal]);

  const switchMode = (nextMode: 'login' | 'register') => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setFormError(null);
    setEmailTouched(false);
    setConfirmPassword('');
    setConfirmTouched(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setFocusedPasswordField(null);
  };

  const handleSubmit = async (e: React.FormEvent, submitMode: 'login' | 'register') => {
    e.preventDefault();
    setEmailTouched(true);
    setFormError(null);

    if (!isValidEmail(email)) {
      setFormError('Ingresa un correo electrónico válido.');
      return;
    }

    if (!password) {
      setFormError('Ingresa tu contraseña.');
      return;
    }

    if (submitMode === 'register') {
      setConfirmTouched(true);
      if (!name.trim()) {
        setFormError('Escribe tu nombre o el de tu familia.');
        return;
      }
      if (password.length < 8) {
        setFormError('La contraseña debe tener al menos 8 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setFormError('Las contraseñas no coinciden.');
        return;
      }
    }

    setIsLoading(true);
    try {
      const user =
        submitMode === 'register'
          ? await api.register(name.trim(), email.trim(), password)
          : await api.login(email.trim(), password);
      onLoginSuccess(user.email);
    } catch (err) {
      setFormError(
        err instanceof api.ApiError
          ? err.message
          : 'No se pudo completar la solicitud. Intenta de nuevo.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  /* ───────────────────────── Contenido del Formulario de Login (Portada Cerrada) ───────────────────────── */
  const renderLoginCoverContent = (idPrefix: string) => (
    <div className="relative z-10 flex flex-col h-full px-7 sm:px-9 pt-7 pb-6">
      {/* Marco dorado estampado en relieve */}
      <div
        className="pointer-events-none absolute inset-3.5 rounded-r-[20px] rounded-l-[5px] border border-[#D4AF37]/38"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-[18px] rounded-r-[16px] rounded-l-[3px] border border-[#D4AF37]/16"
        aria-hidden="true"
      />
      {/* Pliegue vertical del lomo de cuero izquierdo */}
      <div
        className="pointer-events-none absolute left-0 top-0 bottom-0 w-5 rounded-l-[8px]"
        style={{
          background:
            'linear-gradient(90deg, rgba(16,3,8,0.68) 0%, rgba(92,26,46,0.28) 42%, rgba(20,4,10,0.45) 75%, transparent 100%)'
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute left-[14px] top-6 bottom-6 w-[1px] border-l border-dashed border-[#D4AF37]/25"
        aria-hidden="true"
      />

      {/* Encabezado oficial del pasaporte */}
      <div className="text-center space-y-1 pt-1">
        <p className="font-mono-data text-[9px] uppercase tracking-[0.28em] text-[#E5C158]/70">
          República de Colombia
        </p>
        <h1 className="font-passport text-[21px] sm:text-[23px] font-semibold tracking-[0.14em] leading-snug passport-gold-foil uppercase">
          Pasaporte de Viajes
        </h1>
        <div className="mx-auto w-24 h-[1px] bg-gradient-to-r from-transparent via-[#D4AF37]/70 to-transparent mt-1.5" />
      </div>

      {/* Emblema: Escudo de Colombia en dorado */}
      <div className="flex justify-center my-3 sm:my-4">
        <div className="relative">
          <div
            className="pointer-events-none absolute inset-0 rounded-full blur-xl bg-[#D4AF37]/14"
            aria-hidden="true"
          />
          <ColombiaCoatOfArms className="relative w-[84px] h-[88px] sm:w-[92px] sm:h-[96px] drop-shadow-[0_3px_8px_rgba(12,2,6,0.75)]" />
        </div>
      </div>

      {/* Formulario de ingreso */}
      <form
        onSubmit={(e) => void handleSubmit(e, 'login')}
        className="space-y-3.5 mt-1 flex-1 flex flex-col justify-center"
        noValidate
      >
        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-email`}
            className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F1DBA0]/85"
          >
            Correo electrónico
          </label>
          <div className="relative">
            <Mail
              className="w-4 h-4 text-[#D4AF37]/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              id={`${idPrefix}-email`}
              type="email"
              autoComplete="email"
              value={email}
              aria-invalid={!isRegister && showEmailError}
              aria-describedby={!isRegister && showEmailError ? `${idPrefix}-email-err` : undefined}
              onBlur={() => setEmailTouched(true)}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailTouched) setEmailTouched(true);
              }}
              placeholder="viajero@ejemplo.com"
              className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#240711]/85 text-[#FBF5E8] placeholder:text-[#E7D3A8]/62 text-sm border transition-all focus:outline-none focus:ring-2 focus:ring-[#E5C158]/40 ${
                !isRegister && showEmailError
                  ? 'border-[#FCA5A5] focus:border-[#FCA5A5]'
                  : 'border-[#D4AF37]/32 focus:border-[#E5C158]'
              }`}
              required
            />
          </div>
          {!isRegister && showEmailError && (
            <p id={`${idPrefix}-email-err`} className="text-[11px] text-[#FCA5A5]">
              Ingresa un correo electrónico válido.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-password`}
            className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F1DBA0]/85"
          >
            Contraseña
          </label>
          <div className="relative">
            <Lock
              className="w-4 h-4 text-[#D4AF37]/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              id={`${idPrefix}-password`}
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onFocus={() => setFocusedPasswordField('login')}
              onBlur={() => setFocusedPasswordField((prev) => (prev === 'login' ? null : prev))}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-[#240711]/85 text-[#FBF5E8] placeholder:text-[#E7D3A8]/62 text-sm border border-[#D4AF37]/32 focus:border-[#E5C158] focus:outline-none focus:ring-2 focus:ring-[#E5C158]/40 transition-all"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#E5C158]/70 hover:text-[#FAEAAC] hover:bg-[#D4AF37]/12 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C158]"
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </div>
          {!isRegister && focusedPasswordField === 'login' && (
            <CapsLockInlineBadge capsLockState={capsLockState} variant="leather" className="mt-1" />
          )}
        </div>

        {!isRegister && formError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs font-medium bg-[#7F1D1D]/45 border border-[#FCA5A5]/45 text-[#FEE2E2]"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-[#FCA5A5]" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <button
          id={!isRegister ? 'auth-submit-btn' : undefined}
          type="submit"
          disabled={isLoading}
          className="passport-gold-btn w-full py-3 px-5 rounded-xl font-semibold text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed mt-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAEAAC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#3D101E]"
        >
          {isLoading && !isRegister ? (
            <span
              className="w-4 h-4 border-2 border-[#240811]/30 border-t-[#240811] rounded-full animate-spin"
              aria-label="Iniciando sesión"
            />
          ) : (
            <>
              <span>Iniciar sesión</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      {/* Pie del pasaporte: Olvido contraseña */}
      <div className="pt-4 mt-2 border-t border-[#D4AF37]/18 text-center">
        <button
          id="auth-forgot-password-link"
          type="button"
          onClick={() => {
            setForgotEmail(email);
            setShowForgotModal(true);
          }}
          className="text-xs font-medium text-[#E5C158]/85 hover:text-[#FAEAAC] underline-offset-4 hover:underline transition-colors cursor-pointer py-1 px-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C158]"
        >
          ¿Olvidaste tu contraseña?
        </button>
      </div>
    </div>
  );

  /* ───────────────────────── Página Izquierda del Pasaporte Abierto (Identidad Colombia) ───────────────────────── */
  const renderOpenLeftPageContent = () => (
    <div className="relative z-10 flex flex-col items-center justify-between h-full px-8 py-9 text-center">
      {/* Marco interior dorado con estética oficial de pasaporte */}
      <div
        className="pointer-events-none absolute inset-4 rounded-l-[20px] rounded-r-[4px] border border-[#D4AF37]/40"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-[21px] rounded-l-[16px] rounded-r-[2px] border border-[#D4AF37]/18"
        aria-hidden="true"
      />

      {/* Roseta guilloché de seguridad sutil detrás del escudo */}
      <svg
        viewBox="0 0 260 260"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 opacity-[0.11]"
        aria-hidden="true"
      >
        <circle cx="130" cy="130" r="112" fill="none" stroke="#E5C158" strokeWidth="0.9" strokeDasharray="3 5" />
        <circle cx="130" cy="130" r="92" fill="none" stroke="#E5C158" strokeWidth="0.8" />
        <circle cx="130" cy="130" r="72" fill="none" stroke="#E5C158" strokeWidth="0.7" strokeDasharray="2 4" />
        <path
          d="M130 14 L142 118 L246 130 L142 142 L130 246 L118 142 L14 130 L118 118 Z"
          fill="none"
          stroke="#E5C158"
          strokeWidth="0.7"
        />
      </svg>

      {/* Sombra del pliegue central (lomo interior derecho de la página izquierda) */}
      <div
        className="pointer-events-none absolute right-0 top-0 bottom-0 w-12"
        style={{
          background:
            'linear-gradient(270deg, rgba(14,3,7,0.72) 0%, rgba(14,3,7,0.28) 38%, transparent 100%)'
        }}
        aria-hidden="true"
      />

      {/* Título superior */}
      <div className="space-y-2 pt-2">
        <p className="font-mono-data text-[9px] uppercase tracking-[0.28em] text-[#E5C158]/70">
          Bitácora Oficial del Viajero
        </p>
        <h2 className="font-passport text-[24px] font-semibold tracking-[0.14em] leading-snug passport-gold-foil uppercase">
          Pasaporte de Viajes
        </h2>
        <div className="mx-auto w-28 h-[1px] bg-gradient-to-r from-transparent via-[#D4AF37]/75 to-transparent" />
      </div>

      {/* Escudo central prominente */}
      <div className="relative my-auto py-4">
        <div
          className="pointer-events-none absolute inset-0 rounded-full blur-2xl bg-[#D4AF37]/16"
          aria-hidden="true"
        />
        <ColombiaCoatOfArms className="relative w-44 h-48 drop-shadow-[0_6px_16px_rgba(12,2,6,0.75)]" />
      </div>

      {/* Pie de página: COLOMBIA con amplio espaciado */}
      <div className="space-y-3 pb-2">
        <p className="font-passport text-[22px] font-semibold uppercase tracking-[0.38em] pl-[0.38em] passport-gold-foil">
          COLOMBIA
        </p>
        {/* Símbolo sutil de pasaporte biométrico */}
        <div className="flex items-center justify-center gap-2 opacity-65" aria-hidden="true">
          <span className="w-8 h-[1px] bg-[#D4AF37]/60" />
          <svg viewBox="0 0 36 22" className="w-7 h-4 text-[#E5C158]" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="1.5" y="1.5" width="33" height="19" rx="3" />
            <line x1="1.5" y1="11" x2="13" y2="11" />
            <line x1="23" y1="11" x2="34.5" y2="11" />
            <circle cx="18" cy="11" r="4.5" />
          </svg>
          <span className="w-8 h-[1px] bg-[#D4AF37]/60" />
        </div>
      </div>
    </div>
  );

  /* ───────────────────────── Página Derecha del Pasaporte Abierto (Hoja de Datos / Registro) ───────────────────────── */
  const renderRegisterFormContent = (idPrefix: string, isMobileCard = false) => (
    <div
      className={`relative z-10 flex flex-col h-full ${
        isMobileCard ? 'px-6 py-6' : 'px-7 xl:px-8 pt-6 pb-5'
      }`}
    >
      {/* Marca de agua tenue del escudo en el fondo de la hoja de seguridad */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-[0.065]"
        aria-hidden="true"
      >
        <ColombiaCoatOfArms variant="watermark" className="w-60 h-64" />
      </div>

      {/* Borde de seguridad fino */}
      {!isMobileCard && (
        <>
          <div
            className="pointer-events-none absolute inset-3.5 rounded-r-[20px] rounded-l-[4px] border border-[#9E7C38]/28"
            aria-hidden="true"
          />
          {/* Sombra curva del lomo interior izquierdo de la hoja derecha */}
          <div
            className="pointer-events-none absolute left-0 top-0 bottom-0 w-10"
            style={{
              background:
                'linear-gradient(90deg, rgba(46,14,24,0.22) 0%, rgba(46,14,24,0.08) 40%, transparent 100%)'
            }}
            aria-hidden="true"
          />
        </>
      )}

      {/* Cabecera de la página de registro */}
      <div className="relative flex items-start justify-between gap-2 pb-3 mb-3 border-b border-[#B99A5B]/35">
        <div>
          <p className="font-mono-data text-[9px] uppercase tracking-[0.2em] text-[#7D5E29]">
            Hoja de registro · Tipo P · COL
          </p>
          <h2 className="font-passport text-xl sm:text-[22px] font-bold tracking-[0.06em] text-[#3F101F] mt-0.5">
            Registrarse
          </h2>
        </div>
        <button
          type="button"
          onClick={() => switchMode('login')}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold text-[#5E1A30] hover:text-[#360D1A] bg-[#4A1525]/8 hover:bg-[#4A1525]/14 border border-[#4A1525]/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A1525]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Iniciar</span>
        </button>
      </div>

      {/* Formulario de registro con campos estilo píldora */}
      <form
        onSubmit={(e) => void handleSubmit(e, 'register')}
        className="relative flex-1 flex flex-col justify-between gap-3"
        noValidate
      >
        <div className="space-y-3">
          {/* Nombre */}
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-name`}
              className="block pl-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#4A1525]"
            >
              Nombre
            </label>
            <div className="relative">
              <UserIcon
                className="w-4 h-4 text-[#7D5E29] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id={`${idPrefix}-name`}
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. María Fernanda o Familia Gómez"
                className="w-full pl-11 pr-4 py-2.5 rounded-full bg-white/90 text-[#230912] placeholder:text-[#8A7A68] text-[13.5px] border border-[#C9B387] focus:border-[#4A1525] focus:outline-none focus:ring-2 focus:ring-[#4A1525]/18 transition-all shadow-2xs"
                required
              />
            </div>
          </div>

          {/* Correo */}
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-email`}
              className="block pl-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#4A1525]"
            >
              Correo
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-[#7D5E29] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id={`${idPrefix}-email`}
                type="email"
                autoComplete="email"
                value={email}
                aria-invalid={isRegister && showEmailError}
                aria-describedby={isRegister && showEmailError ? `${idPrefix}-email-err` : undefined}
                onBlur={() => setEmailTouched(true)}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailTouched) setEmailTouched(true);
                }}
                placeholder="tu-correo@ejemplo.com"
                className={`w-full pl-11 pr-4 py-2.5 rounded-full bg-white/90 text-[#230912] placeholder:text-[#8A7A68] text-[13.5px] border focus:outline-none focus:ring-2 transition-all shadow-2xs ${
                  isRegister && showEmailError
                    ? 'border-[#B91C1C] focus:border-[#B91C1C] focus:ring-[#B91C1C]/18'
                    : 'border-[#C9B387] focus:border-[#4A1525] focus:ring-[#4A1525]/18'
                }`}
                required
              />
            </div>
            {isRegister && showEmailError && (
              <p id={`${idPrefix}-email-err`} className="pl-3 text-[11px] font-medium text-[#B91C1C]">
                Ingresa un correo electrónico válido.
              </p>
            )}
          </div>

          {/* Contraseña */}
          <div className="space-y-1">
            <div className="flex items-center justify-between px-3">
              <label
                htmlFor={`${idPrefix}-password`}
                className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#4A1525]"
              >
                Contraseña
              </label>
              <span className="text-[10px] text-[#786552]">Mín. 8 caracteres</span>
            </div>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-[#7D5E29] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id={`${idPrefix}-password`}
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onFocus={() => setFocusedPasswordField('register-password')}
                onBlur={() =>
                  setFocusedPasswordField((prev) => (prev === 'register-password' ? null : prev))
                }
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Crea tu contraseña"
                className="w-full pl-11 pr-11 py-2.5 rounded-full bg-white/90 text-[#230912] placeholder:text-[#8A7A68] text-[13.5px] border border-[#C9B387] focus:border-[#4A1525] focus:outline-none focus:ring-2 focus:ring-[#4A1525]/18 transition-all shadow-2xs"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-[#7A6147] hover:text-[#3F101F] hover:bg-[#4A1525]/8 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A1525]"
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
            {isRegister && focusedPasswordField === 'register-password' && (
              <CapsLockInlineBadge
                capsLockState={capsLockState}
                variant="paper"
                className="mt-1 ml-2"
              />
            )}
          </div>

          {/* Confirmar contraseña */}
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-confirm`}
              className="block pl-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#4A1525]"
            >
              Confirmar contraseña
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-[#7D5E29] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id={`${idPrefix}-confirm`}
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                aria-invalid={showConfirmMismatch}
                onFocus={() => setFocusedPasswordField('register-confirm')}
                onBlur={() => {
                  if (confirmPassword.length > 0) setConfirmTouched(true);
                  setFocusedPasswordField((prev) => (prev === 'register-confirm' ? null : prev));
                }}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (e.target.value.length > 0) setConfirmTouched(true);
                }}
                placeholder="Repite tu contraseña"
                className={`w-full pl-11 pr-11 py-2.5 rounded-full bg-white/90 text-[#230912] placeholder:text-[#8A7A68] text-[13.5px] border focus:outline-none focus:ring-2 transition-all shadow-2xs ${
                  showConfirmMismatch
                    ? 'border-[#B91C1C] focus:border-[#B91C1C] focus:ring-[#B91C1C]/18'
                    : 'border-[#C9B387] focus:border-[#4A1525] focus:ring-[#4A1525]/18'
                }`}
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-[#7A6147] hover:text-[#3F101F] hover:bg-[#4A1525]/8 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A1525]"
                aria-label={
                  showConfirmPassword
                    ? 'Ocultar confirmación de contraseña'
                    : 'Mostrar confirmación de contraseña'
                }
              >
                {showConfirmPassword ? (
                  <EyeOff className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
            {isRegister && focusedPasswordField === 'register-confirm' && (
              <CapsLockInlineBadge
                capsLockState={capsLockState}
                variant="paper"
                className="mt-1 ml-2"
              />
            )}
            {showConfirmMismatch && (
              <p className="pl-3 text-[11px] font-medium text-[#B91C1C]">
                Las contraseñas no coinciden.
              </p>
            )}
            {passwordsMatch && (
              <p className="pl-3 text-[11px] font-medium text-[#15803D] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Las contraseñas coinciden.</span>
              </p>
            )}
          </div>

          {isRegister && formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-medium bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B]"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}
        </div>

        {/* Botón principal Aceptar + zona MRZ decorativa */}
        <div className="space-y-3 pt-2">
          <button
            id={isRegister ? 'auth-submit-btn' : undefined}
            type="submit"
            disabled={isLoading}
            className="passport-burgundy-btn w-full py-3 px-6 rounded-full font-semibold text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A1525] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8F2E7]"
          >
            {isLoading && isRegister ? (
              <span
                className="w-4 h-4 border-2 border-[#F7E49E]/30 border-t-[#F7E49E] rounded-full animate-spin"
                aria-label="Creando pasaporte"
              />
            ) : (
              <>
                <span>Aceptar</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              </>
            )}
          </button>

          <p
            className="font-mono-data text-[8.5px] tracking-[0.18em] text-[#7D5E29]/55 text-center truncate select-none"
            aria-hidden="true"
          >
            P&lt;COLPASAPORTE&lt;&lt;DE&lt;VIAJES&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;
          </p>
        </div>
      </form>
    </div>
  );

  /* ───────────────────────── Pestañas superiores tipo libreta ("Iniciar" / "Registrar") ───────────────────────── */
  const renderNotebookTabs = (variant: 'cover' | 'paper' | 'mobile') => {
    const isPaperActive = variant === 'paper' && isRegister;
    const inactiveTabClass = isDarkMode
      ? 'bg-[#2A0914]/95 text-[#D8BE7B]/80 hover:text-[#FAEAAC] border-t border-x border-[#D4AF37]/30 hover:-translate-y-0.5 z-10'
      : 'bg-[#3A111E] text-[#F1DCA2] hover:text-[#FFF1C2] border-t border-x border-[#C5A059]/60 shadow-[0_-3px_10px_rgba(44,30,27,0.16)] hover:-translate-y-0.5 z-10';

    return (
      <div
        role="tablist"
        aria-label="Cambiar entre Iniciar sesión y Registrarse"
        className="flex items-end gap-1.5 select-none"
      >
        <button
          id={variant !== 'paper' || isRegister ? 'auth-toggle-login' : undefined}
          type="button"
          role="tab"
          aria-selected={!isRegister}
          onClick={() => switchMode('login')}
          className={`px-5 py-2 rounded-t-xl text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C158] ${
            !isRegister
              ? 'bg-[#4D1627] text-[#F5DF8E] border-t border-x border-[#D4AF37]/60 shadow-[0_-4px_12px_rgba(44,30,27,0.22)] translate-y-[1px] z-20'
              : inactiveTabClass
          }`}
        >
          Iniciar
        </button>

        <button
          id={variant !== 'cover' || !isRegister ? 'auth-toggle-register' : undefined}
          type="button"
          role="tab"
          aria-selected={isRegister}
          onClick={() => switchMode('register')}
          className={`px-5 py-2 rounded-t-xl text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C158] ${
            isRegister
              ? isPaperActive
                ? 'bg-[#FBF7EE] text-[#2C1E1B] border-t border-x border-[#C5A55A]/75 shadow-[0_-4px_14px_rgba(44,30,27,0.16)] translate-y-[1px] z-20'
                : 'bg-[#4D1627] text-[#F5DF8E] border-t border-x border-[#D4AF37]/60 shadow-[0_-4px_12px_rgba(44,30,27,0.22)] translate-y-[1px] z-20'
              : inactiveTabClass
          }`}
        >
          Registrar
        </button>
      </div>
    );
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden overflow-y-auto flex flex-col justify-center transition-colors duration-300">
      {/* 1. Fondo animado persistente: Mapa de Colombia (Beige en Modo Claro / Medianoche en Modo Oscuro) */}
      <ColombiaMapBackdrop isPaused={isMapPaused} isDarkMode={isDarkMode} />

      {/* Control accesible flotante inferior izquierdo para pausar/reanudar el desplazamiento del mapa */}
      <div className="fixed bottom-4 left-4 md:bottom-5 md:left-6 z-30">
        <button
          type="button"
          onClick={() => setIsMapPaused((prev) => !prev)}
          aria-pressed={isMapPaused}
          aria-label={isPausedLabel(isMapPaused)}
          title={isMapPaused ? 'Reanudar mapa' : 'Pausar mapa'}
          className={`h-9 px-3.5 rounded-full backdrop-blur-md inline-flex items-center gap-1.5 text-[11px] font-medium transition-colors duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
            isDarkMode
              ? 'bg-[#0E1823]/85 hover:bg-[#162433]/95 border border-[#D4AF37]/35 text-[#E8D59B] shadow-lg'
              : 'bg-[#FDFBF7]/90 hover:bg-white border border-[#E5DDD0] text-[#4A3B32] shadow-sm'
          }`}
        >
          {isMapPaused ? (
            <Play
              className={`w-3.5 h-3.5 ${isDarkMode ? 'text-[#E5C158]' : 'text-[#8C6D46]'}`}
              aria-hidden="true"
            />
          ) : (
            <Pause
              className={`w-3.5 h-3.5 ${isDarkMode ? 'text-[#E5C158]' : 'text-[#8C6D46]'}`}
              aria-hidden="true"
            />
          )}
          <span className="hidden sm:inline font-mono-data tracking-wider uppercase text-[10px]">
            {isMapPaused ? 'Mapa en pausa' : '32 Deptos · 1.122 Mpios'}
          </span>
        </button>
      </div>

      {/* Aviso de sesión requerida (si viene de App.tsx) */}
      {authRequiredNotice && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-40 w-[min(440px,calc(100vw-2rem))]">
          <div
            role="status"
            className="rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2.5 bg-[#360D1A]/95 border border-[#D4AF37]/50 text-[#FAEAAC] shadow-2xl backdrop-blur-md"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-[#E5C158]" aria-hidden="true" />
            <span>{authRequiredNotice}</span>
          </div>
        </div>
      )}

      {/* 2. Escenario principal del Pasaporte */}
      <div className="relative z-10 w-full min-h-screen flex items-center justify-center px-4 sm:px-6 lg:px-10 py-14">
        {isDesktop ? (
          /* ═══════════════════════════ DESKTOP (>= 1024px): PASAPORTE 3D REALISTA ═══════════════════════════ */
          <div className="w-full max-w-[1380px] flex items-center justify-center passport-perspective">
            <motion.div
              className="relative w-[836px] xl:w-[868px] h-[636px] passport-preserve-3d"
              initial={false}
              animate={{
                // Cerrado (Login): desplazado suavemente a la derecha para lucir el mapa de Colombia a la izquierda.
                // Abierto (Registro): centrado horizontalmente con ambas páginas abiertas.
                x: isRegister ? '0%' : '12%'
              }}
              transition={{
                duration: prefersReducedMotion ? 0.01 : 0.85,
                ease: BOOK_EASE
              }}
            >
              {/* Sombra realista proyectada sobre el mapa debajo del pasaporte */}
              <motion.div
                aria-hidden="true"
                className={`pointer-events-none absolute top-4 bottom-2 rounded-[28px] blur-2xl transition-colors duration-300 ${
                  isDarkMode ? 'bg-black/55' : 'bg-[#2C1E1B]/28'
                }`}
                initial={false}
                animate={{
                  left: isRegister ? '1%' : '51%',
                  right: '1%',
                  opacity: isRegister ? (isDarkMode ? 0.62 : 0.48) : isDarkMode ? 0.72 : 0.56
                }}
                transition={{
                  duration: prefersReducedMotion ? 0.01 : 0.85,
                  ease: BOOK_EASE
                }}
              />

              {/* ── PÁGINA BASE DERECHA: Hoja de Datos / Formulario de Registro ── */}
              <div
                aria-hidden={!isRegister}
                inert={!isRegister || undefined}
                className={`absolute top-0 right-0 w-1/2 h-full ${
                  isRegister ? 'pointer-events-auto z-20' : 'pointer-events-none z-0'
                }`}
                style={{ transform: 'translateZ(0px)' }}
              >
                {/* Pestañas superiores sobre la hoja abierta para volver a Iniciar */}
                <motion.div
                  className="absolute -top-[36px] right-7 z-30"
                  initial={false}
                  animate={{
                    opacity: isRegister ? 1 : 0,
                    y: isRegister ? 0 : 8
                  }}
                  transition={{
                    duration: prefersReducedMotion ? 0.01 : 0.35,
                    delay: isRegister && !prefersReducedMotion ? 0.42 : 0
                  }}
                >
                  {renderNotebookTabs('paper')}
                </motion.div>

                {/* Hoja de papel de seguridad crema con esquinas derechas redondeadas */}
                <div className="relative w-full h-full passport-paper rounded-r-[28px] rounded-l-[4px] border border-[#C6AB74]/70 border-l-[#8D6F3D]/45 shadow-[0_28px_60px_-14px_rgba(0,0,0,0.75)] overflow-hidden">
                  {/* Canto de páginas sutil a la derecha */}
                  <div
                    className="pointer-events-none absolute right-0 top-3 bottom-3 w-[4px] rounded-r-full opacity-60"
                    style={{
                      background:
                        'repeating-linear-gradient(90deg, #E7DAC2 0px, #E7DAC2 1px, #C8B48E 1px, #C8B48E 2px)'
                    }}
                    aria-hidden="true"
                  />
                  {renderRegisterFormContent('auth-reg-desk', false)}
                </div>
              </div>

              {/* ── HOJA BISAGRA 3D (Portada delantera = Login / Reverso = Página izquierda de Registro) ── */}
              <motion.div
                className={`absolute top-0 right-0 w-1/2 h-full passport-preserve-3d ${
                  isRegister ? 'z-10' : 'z-30'
                }`}
                style={{ transformOrigin: 'left center' }}
                initial={false}
                animate={{
                  rotateY: isRegister ? -180 : 0
                }}
                transition={{
                  duration: prefersReducedMotion ? 0.01 : 0.92,
                  ease: BOOK_EASE
                }}
              >
                {/* CARA FRONTAL (0deg): Portada cerrada del Pasaporte Colombiano -> LOGIN */}
                <div
                  aria-hidden={isRegister}
                  inert={isRegister || undefined}
                  className={`absolute inset-0 passport-backface-hidden ${
                    isRegister ? 'pointer-events-none' : 'pointer-events-auto'
                  }`}
                  style={{ transform: 'translateZ(1.5px)' }}
                >
                  {/* Pestañas sobresaliendo del borde superior del pasaporte cerrado */}
                  <div className="absolute -top-[36px] left-7 z-30">
                    {renderNotebookTabs('cover')}
                  </div>

                  {/* Cuerpo del pasaporte en cuero vinotinto con borde derecho redondeado */}
                  <div
                    className={`relative w-full h-full passport-leather rounded-r-[28px] rounded-l-[8px] border border-[#D4AF37]/40 overflow-hidden transition-shadow duration-300 ${
                      isDarkMode
                        ? 'shadow-[0_32px_70px_-12px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(245,223,142,0.22)]'
                        : 'shadow-2xl shadow-[#2C1E1B]/35'
                    }`}
                  >
                    {renderLoginCoverContent('auth-login-desk')}
                  </div>
                </div>

                {/* CARA POSTERIOR (rotateY 180deg): Página Izquierda del Pasaporte Abierto -> IDENTIDAD */}
                <div
                  aria-hidden={!isRegister}
                  className="absolute inset-0 passport-backface-hidden"
                  style={{ transform: 'rotateY(180deg) translateZ(1.5px)' }}
                >
                  <div className="relative w-full h-full passport-leather rounded-l-[28px] rounded-r-[4px] border border-[#D4AF37]/42 border-r-[#1E060E] shadow-[0_28px_60px_-14px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(245,223,142,0.18)] overflow-hidden">
                    {renderOpenLeftPageContent()}
                  </div>
                </div>
              </motion.div>

              {/* Línea de costura del lomo central visible cuando el pasaporte está abierto */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-2 bottom-2 -translate-x-1/2 w-[3px] z-30 rounded-full"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(212,175,55,0.45) 0%, rgba(16,4,9,0.7) 12%, rgba(16,4,9,0.75) 88%, rgba(212,175,55,0.45) 100%)'
                }}
                initial={false}
                animate={{ opacity: isRegister ? 1 : 0 }}
                transition={{ duration: prefersReducedMotion ? 0.01 : 0.4, delay: isRegister ? 0.35 : 0 }}
              />
            </motion.div>
          </div>
        ) : (
          /* ═══════════════════════════ MÓVIL / TABLET (< 1024px): PASAPORTE CENTRADO ADAPTATIVO ═══════════════════════════ */
          <div className="w-full max-w-[420px] mx-auto pt-8 pb-6 passport-perspective">
            {/* Pestañas superiores centradas a la izquierda del borde del pasaporte */}
            <div className="pl-5 relative z-20">{renderNotebookTabs('mobile')}</div>

            <AnimatePresence mode="wait" initial={false}>
              {!isRegister ? (
                <motion.div
                  key="mobile-login"
                  initial={prefersReducedMotion ? false : { opacity: 0, rotateY: 22, scale: 0.97 }}
                  animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, rotateY: -22, scale: 0.97 }}
                  transition={{ duration: prefersReducedMotion ? 0.01 : 0.42, ease: BOOK_EASE }}
                  className="relative w-full passport-leather rounded-r-[26px] rounded-l-[10px] border border-[#D4AF37]/40 shadow-[0_26px_60px_-14px_rgba(0,0,0,0.85)] overflow-hidden"
                >
                  {renderLoginCoverContent('auth-login-mob')}
                </motion.div>
              ) : (
                <motion.div
                  key="mobile-register"
                  initial={prefersReducedMotion ? false : { opacity: 0, rotateX: -14, scale: 0.97 }}
                  animate={{ opacity: 1, rotateX: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, rotateX: 14, scale: 0.97 }}
                  transition={{ duration: prefersReducedMotion ? 0.01 : 0.45, ease: BOOK_EASE }}
                  className="relative w-full rounded-[24px] overflow-hidden shadow-[0_28px_64px_-14px_rgba(0,0,0,0.85)] border border-[#D4AF37]/45"
                >
                  {/* Cabecera compacta vinotinto (Portada interior de identidad) */}
                  <div className="relative passport-leather px-6 py-5 text-center border-b-2 border-[#D4AF37]/45">
                    <div className="flex items-center justify-center gap-4">
                      <ColombiaCoatOfArms className="w-16 h-[68px] flex-shrink-0 drop-shadow-[0_3px_8px_rgba(12,2,6,0.75)]" />
                      <div className="text-left space-y-0.5">
                        <p className="font-mono-data text-[8.5px] uppercase tracking-[0.24em] text-[#E5C158]/75">
                          República de Colombia
                        </p>
                        <h1 className="font-passport text-lg font-semibold tracking-[0.11em] passport-gold-foil uppercase leading-tight">
                          Pasaporte de Viajes
                        </h1>
                        <p className="font-passport text-xs tracking-[0.34em] text-[#E5C158] uppercase pt-0.5">
                          COLOMBIA
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Hoja de datos inferior (Formulario de Registro) */}
                  <div className="relative passport-paper">
                    {renderRegisterFormContent('auth-reg-mob', true)}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* 3. Modal de recuperación de contraseña (estética pasaporte vinotinto y dorado) */}
      <AnimatePresence>
        {showForgotModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[210] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={() => {
              setShowForgotModal(false);
              setForgotSent(false);
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="forgot-modal-title"
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative passport-leather rounded-2xl border border-[#D4AF37]/45 p-6 sm:p-7 max-w-sm w-full shadow-2xl space-y-4 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => {
                  setShowForgotModal(false);
                  setForgotSent(false);
                }}
                aria-label="Cerrar ventana de recuperación"
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-lg flex items-center justify-center text-[#E5C158]/75 hover:text-[#FAEAAC] hover:bg-[#D4AF37]/12 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>

              <div className="space-y-1 pr-6">
                <p className="font-mono-data text-[9px] uppercase tracking-[0.22em] text-[#E5C158]/75">
                  Asistencia de acceso
                </p>
                <h3
                  id="forgot-modal-title"
                  className="font-passport text-lg font-semibold tracking-wider passport-gold-foil uppercase"
                >
                  Recuperar contraseña
                </h3>
                <p className="text-xs text-[#EEDFC0]/80 leading-relaxed pt-1">
                  Ingresa tu correo registrado para solicitar un enlace de restablecimiento.
                </p>
              </div>

              {forgotSent ? (
                <div className="rounded-xl p-4 text-center space-y-2 border border-[#D4AF37]/30 bg-[#230711]/75">
                  <CheckCircle2 className="w-7 h-7 text-[#86EFAC] mx-auto" aria-hidden="true" />
                  <p className="text-xs font-semibold text-[#FBF5E8]">Solicitud registrada</p>
                  <p className="text-xs text-[#EEDFC0]/80">
                    Revisa tu bandeja de entrada o carpeta de correo no deseado.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotModal(false);
                      setForgotSent(false);
                    }}
                    className="passport-gold-btn mt-2 w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Entendido
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (isValidEmail(forgotEmail || email)) setForgotSent(true);
                  }}
                  className="space-y-3"
                >
                  <input
                    ref={forgotInputRef}
                    type="email"
                    autoComplete="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="tu-correo@ejemplo.com"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#240711]/85 text-[#FBF5E8] placeholder:text-[#D9C398]/45 text-sm border border-[#D4AF37]/35 focus:border-[#E5C158] focus:outline-none focus:ring-2 focus:ring-[#E5C158]/35"
                    required
                  />
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowForgotModal(false);
                        setForgotSent(false);
                      }}
                      className="flex-1 py-2.5 rounded-xl text-xs font-semibold text-[#E8D59B] bg-[#240711]/70 hover:bg-[#2E0A17] border border-[#D4AF37]/30 transition-colors cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="passport-gold-btn flex-1 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Enviar enlace
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
