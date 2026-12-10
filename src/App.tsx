/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Award, Loader2, RefreshCw, X } from 'lucide-react';
import { AppNavbar } from './components/AppNavbar';
import { AuthScreen } from './components/AuthScreen';
import { CountryExplorer } from './components/CountryExplorer';
import { RegionalExplorer } from './components/RegionalExplorer';
import { MunicipalityDetail } from './components/MunicipalityDetail';
import { MemoriesWall } from './components/MemoriesWall';
import { TravelReports } from './components/TravelReports';
import { ProfilePassportPage } from './pages/ProfilePassportPage';
import { ThemeFloatingMenu } from './components/ThemeFloatingMenu';
import { CapsLockIndicator } from './components/CapsLockIndicator';
import { ConnectionBanner } from './components/ConnectionBanner';
import { OfflineDoodle, PassportDoodle } from './components/summaryIcons';
import { getSavedDarkMode } from './utils/colorUtils';
import {
    DEPARTMENTS_MOCK,
    MUNICIPALITIES_MOCK,
    getMunicipalitiesForDepartment
} from './data/colombiaData';
import { Municipality, PassportMilestonesData, TravelTag, TripEntry, TripPhoto } from './types';
import * as api from './services/api';
import { TripSync, rehydrateDraftsWithServer } from './services/tripSync';
import {
    clearAllUserDrafts,
    clearHomeDraft,
    countUserDrafts,
    getHomeDraft,
    saveHomeDraft
} from './services/offlineDrafts';
import { clearTrackedFiles } from './services/photoFiles';
import { toUrl, fromLocation } from './utils/routing';

function isAuthenticatedAppRoute(route: string): boolean {
    if (
        route === '/explorador' ||
        route === '/recuerdos' ||
        route === '/reportes' ||
        route === '/perfil'
    ) {
        return true;
    }
    if (route.startsWith('/departamento/')) {
        return route.slice('/departamento/'.length).split('/')[0].length > 0;
    }
    if (route.startsWith('/municipio/')) {
        return route.slice('/municipio/'.length).split('/')[0].length > 0;
    }
    return false;
}

function safeDecodeSegment(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
}

// Catálogo oficial (DIVIPOLA) embebido. El front usa "id" (a veces un nombre corto como "salento")
// y el backend usa el código de 5 dígitos, así que guardamos la equivalencia en ambos sentidos.
const BASE_MUNICIPALITIES: Municipality[] = MUNICIPALITIES_MOCK.map((m) => ({
    ...m,
    isVisited: false,
    isHome: false
}));
const CODE_BY_ID = new Map<string, string>(MUNICIPALITIES_MOCK.map((m) => [m.id, m.code || m.id]));
const ID_BY_CODE = new Map<string, string>(MUNICIPALITIES_MOCK.map((m) => [m.code || m.id, m.id]));

type AuthPhase = 'checking' | 'offline' | 'anon' | 'authed';

export default function App() {
    // Navigation Route State: reads initial route relative to BASE (falls back to '/login' when unauthenticated)
    const [currentRoute, setCurrentRoute] = useState<string>(() => {
        if (!api.hasSession()) return '/login';
        const initial = fromLocation();
        return isAuthenticatedAppRoute(initial) ? initial : '/explorador';
    });
    // La sesión real la valida el servidor (JWT). Si hay un token guardado se verifica antes de entrar.
    const [phase, setPhase] = useState<AuthPhase>(() => (api.hasSession() ? 'checking' : 'anon'));
    const isAuthenticated = phase === 'authed';
    const [userId, setUserId] = useState<string | null>(() => api.getSessionUser()?.id ?? null);
    const [userName, setUserName] = useState<string>(() => api.getSessionUser()?.name ?? '');
    const [authNotice, setAuthNotice] = useState<string | null>(null);
    const authRef = useRef<boolean>(false);

    // Conexión con el servidor, borradores offline (IndexedDB) y avisos
    const [serverOnline, setServerOnline] = useState<boolean>(api.isServerOnline());
    const [pendingChanges, setPendingChanges] = useState<number>(0);
    const [offlineDraftCount, setOfflineDraftCount] = useState<number>(0);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [infoMessage, setInfoMessage] = useState<string | null>(null);
    const needsInitialLoadRef = useRef<boolean>(false);

    // Reactive dark mode state synced with DOM and localStorage (dark por defecto)
    const [isDarkMode, setIsDarkMode] = useState<boolean>(() => getSavedDarkMode());

    useEffect(() => {
        const handleThemeChange = (e: Event) => {
            const customEvent = e as CustomEvent<{ isDark: boolean }>;
            if (customEvent.detail && typeof customEvent.detail.isDark === 'boolean') {
                setIsDarkMode(customEvent.detail.isDark);
            } else if (typeof document !== 'undefined') {
                setIsDarkMode(document.documentElement.classList.contains('dark'));
            }
        };
        window.addEventListener('theme-mode-changed', handleThemeChange);
        return () => window.removeEventListener('theme-mode-changed', handleThemeChange);
    }, []);

    useEffect(() => {
        authRef.current = isAuthenticated;
    }, [isAuthenticated]);

    // Selected entities (initialized from current URL when reloading directly on a department or municipality)
    const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>(() => {
        const initial = fromLocation();
        if (initial.startsWith('/departamento/')) {
            const deptId = safeDecodeSegment(initial.slice('/departamento/'.length).split('/')[0] || '');
            if (deptId) return deptId;
        }
        if (initial.startsWith('/municipio/')) {
            const muniId = safeDecodeSegment(initial.slice('/municipio/'.length).split('/')[0] || '');
            const found = MUNICIPALITIES_MOCK.find((item) => item.id === muniId);
            if (found) return found.departmentId;
        }
        return 'quindio';
    });
    const [selectedMunicipalityId, setSelectedMunicipalityId] = useState<string>(() => {
        const initial = fromLocation();
        if (initial.startsWith('/municipio/')) {
            const muniId = safeDecodeSegment(initial.slice('/municipio/'.length).split('/')[0] || '');
            if (muniId) return muniId;
        }
        return 'salento';
    });

    // ───────────── Datos: viven en el servidor, aquí solo hay una copia en memoria ─────────────
    const [trips, setTrips] = useState<TripEntry[]>([]);
    const tripsRef = useRef<TripEntry[]>([]);
    const [homeMunicipalityId, setHomeMunicipalityId] = useState<string | null>(null);
    const [passportData, setPassportData] = useState<PassportMilestonesData | null>(null);
    const [passportLoading, setPassportLoading] = useState<boolean>(false);
    const [passportError, setPassportError] = useState<string | null>(null);
    const [travelTags, setTravelTags] = useState<TravelTag[]>([]);
    const [recentCompanions, setRecentCompanions] = useState<string[]>([]);
    const [dismissedCompanions, setDismissedCompanions] = useState<string[]>([]);
    const refreshPassportRef = useRef<() => void>(() => {});

    const refreshPassportMilestones = useCallback(async () => {
        if (!api.hasSession()) return;
        setPassportLoading(true);
        setPassportError(null);
        try {
            const data = await api.getPassportMilestones();
            setPassportData(data);
        } catch (err) {
            if (!(err instanceof api.ApiError && (err.isNetwork || err.status === 401))) {
                setPassportError(
                    err instanceof Error ? err.message : 'No se pudieron cargar los sellos del pasaporte.'
                );
            }
        } finally {
            setPassportLoading(false);
        }
    }, []);

    useEffect(() => {
        refreshPassportRef.current = () => {
            void refreshPassportMilestones();
        };
    }, [refreshPassportMilestones]);

    const handleMarkPassportSeen = useCallback((stampKeys?: string[]) => {
        const keySet = stampKeys && stampKeys.length > 0 ? new Set(stampKeys) : null;
        setPassportData((prev) => {
            if (!prev) return prev;
            const milestones = prev.milestones.map((m) =>
                !keySet || keySet.has(m.stampKey) ? { ...m, isNew: false } : m
            );
            const completedDepartments = prev.completedDepartments.map((d) =>
                !keySet || keySet.has(d.stampKey) ? { ...d, isNew: false } : d
            );
            const unseenCount =
                milestones.filter((m) => m.isNew).length +
                completedDepartments.filter((d) => d.isNew).length;
            return { ...prev, unseenCount, milestones, completedDepartments };
        });
        void api.markPassportStampsSeen(stampKeys).catch(() => undefined);
    }, []);

    const commitTrips = useCallback((next: TripEntry[]) => {
        tripsRef.current = next;
        setTrips(next);
    }, []);

    const reportError = useCallback((err: unknown) => {
        if (err instanceof api.ApiError && (err.isNetwork || err.status === 401)) return; // ya se avisa aparte
        setErrorMessage(err instanceof Error ? err.message : 'Ocurrió un error inesperado.');
    }, []);

    const syncRef = useRef<TripSync | null>(null);
    if (!syncRef.current) {
        syncRef.current = new TripSync({
            getUserId: () => api.getSessionUser()?.id ?? null,
            getTrip: (id) => tripsRef.current.find((t) => t.id === id),
            getAllTripIds: () => tripsRef.current.map((t) => t.id),
            codeById: CODE_BY_ID,
            onPhotoUploaded: (tripId: string, localPhotoId: string, saved: TripPhoto) => {
                commitTrips(
                    tripsRef.current.map((t) =>
                        t.id === tripId
                            ? { ...t, photos: t.photos.map((p) => (p.id === localPhotoId ? saved : p)) }
                            : t
                    )
                );
            },
            onTripSynced: (tripId: string, updatedAt?: string) => {
                if (updatedAt) {
                    commitTrips(
                        tripsRef.current.map((t) => (t.id === tripId ? { ...t, updatedAt } : t))
                    );
                }
                refreshPassportRef.current();
            },
            onError: reportError,
            onPendingChange: setPendingChanges
        });
    }
    const sync = syncRef.current;

    // Un municipio cuenta como visitado si tiene al menos un viaje o es "Mi hogar".
    const visitedKey = useMemo(
        () => [...new Set(trips.map((t) => t.municipalityId))].sort().join('|'),
        [trips]
    );
    const municipalities = useMemo<Municipality[]>(() => {
        const visited = new Set(visitedKey ? visitedKey.split('|') : []);
        return BASE_MUNICIPALITIES.map((m) => {
            const isHome = m.id === homeMunicipalityId;
            return visited.has(m.id) || isHome ? { ...m, isVisited: true, isHome } : m;
        });
    }, [visitedKey, homeMunicipalityId]);

    // El avance por departamento se calcula a partir de lo anterior (igual que lo hace el backend).
    const departments = useMemo(
        () =>
            DEPARTMENTS_MOCK.map((dept) => {
                const visited = municipalities.filter((m) => m.departmentId === dept.id && m.isVisited).length;
                const total = dept.totalMunicipalities || 1;
                return {
                    ...dept,
                    visitedMunicipalities: visited,
                    isVisited: visited > 0,
                    progressPercentage: Math.min(100, Math.round((visited / total) * 100))
                };
            }),
        [municipalities]
    );

    const loadServerData = useCallback(async (): Promise<boolean> => {
        try {
            const [me, apiTrips, tagsList] = await Promise.all([
                api.fetchMe(),
                api.getTrips(),
                api.getTravelTags().catch(() => [] as TravelTag[])
            ]);
            if (tagsList.length > 0) setTravelTags(tagsList);
            try {
                const rawRecent = localStorage.getItem(`passport_recent_companions_${me.id}`);
                const parsedRecent = rawRecent ? (JSON.parse(rawRecent) as unknown) : [];
                setRecentCompanions(
                    Array.isArray(parsedRecent)
                        ? parsedRecent.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
                        : []
                );
                const rawDismissed = localStorage.getItem(`passport_dismissed_companions_${me.id}`);
                const parsedDismissed = rawDismissed ? (JSON.parse(rawDismissed) as unknown) : [];
                setDismissedCompanions(
                    Array.isArray(parsedDismissed)
                        ? parsedDismissed
                              .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
                              .map((v) => v.toLowerCase())
                        : []
                );
            } catch {
                setRecentCompanions([]);
                setDismissedCompanions([]);
            }
            const serverList = apiTrips.map((t) => api.apiTripToFront(t, ID_BY_CODE, me.id));
            sync.seed(serverList);

            // Rehidratar borradores offline (IndexedDB) sobre el estado oficial del servidor
            const { mergedTrips, pendingUpsertIds, pendingDeleteIds, conflicts } =
                await rehydrateDraftsWithServer(me.id, serverList);
            commitTrips(mergedTrips);

            // Sincronizar marca "Casa" pendiente si fue modificada offline
            const serverHomeId = me.homeMunicipalityId
                ? ID_BY_CODE.get(me.homeMunicipalityId) ?? me.homeMunicipalityId
                : null;
            const pendingHome = await getHomeDraft(me.id);
            if (pendingHome) {
                setHomeMunicipalityId(pendingHome.municipalityId);
                const homeReq = pendingHome.municipalityId
                    ? api.setHome(CODE_BY_ID.get(pendingHome.municipalityId) ?? pendingHome.municipalityId)
                    : api.clearHome();
                void homeReq
                    .then(() => clearHomeDraft(me.id))
                    .catch((err) => reportError(err));
            } else {
                setHomeMunicipalityId(serverHomeId);
            }

            setUserId(me.id);
            setUserName(me.name || me.email);
            setOfflineDraftCount(0);
            needsInitialLoadRef.current = false;
            void refreshPassportMilestones();

            // Encolar envío inmediato de todos los borradores recuperados de IndexedDB
            const recoveredCount = pendingUpsertIds.length + pendingDeleteIds.length + (pendingHome ? 1 : 0);
            pendingUpsertIds.forEach((id) => sync.schedule(id, 150));
            pendingDeleteIds.forEach((id) => void sync.remove(id));

            if (conflicts.length > 0) {
                const uniqueNames = [...new Set(conflicts)].join(', ');
                setInfoMessage(
                    `Detectamos cambios remotos en ${uniqueNames}; conservamos tu borrador offline y lo sincronizamos con el servidor.`
                );
            } else if (recoveredCount > 0) {
                setInfoMessage(
                    `Recuperamos ${recoveredCount} borrador(es) guardado(s) sin conexión y los estamos sincronizando.`
                );
            }
            return true;
        } catch (err) {
            if (err instanceof api.ApiError && err.isNetwork) {
                needsInitialLoadRef.current = true;
            } else {
                reportError(err);
            }
            throw err;
        }
    }, [sync, commitTrips, reportError]);

    // Map explorer routes where AppNavbar is strictly hidden
    const isMapExplorerRoute =
        currentRoute === '/explorador' ||
        currentRoute.startsWith('/departamento') ||
        currentRoute === 'regional';

    // Navigation router with strict authentication guard
    const navigateTo = (targetRoute: string, bypassAuthCheck = false, replace = false) => {
        const isUserAuth = bypassAuthCheck || authRef.current;

        if (!isUserAuth && targetRoute !== '/login') {
            setCurrentRoute('/login');
            setAuthNotice('Debes iniciar sesión para acceder al mapa y bitácora.');
            window.history.replaceState(null, '', toUrl('/login'));
            return;
        }

        setAuthNotice(null);
        let normalized = targetRoute;
        if (targetRoute === 'explorador' || targetRoute === 'country') {
            normalized = '/explorador';
        } else if (targetRoute === 'municipality' || targetRoute === 'bitacora') {
            normalized = `/municipio/${selectedMunicipalityId}`;
        } else if (targetRoute === 'recuerdos' || targetRoute === '/recuerdos') {
            normalized = '/recuerdos';
        } else if (targetRoute === 'reportes' || targetRoute === '/reportes') {
            normalized = '/reportes';
        } else if (targetRoute === 'perfil' || targetRoute === '/perfil') {
            normalized = '/perfil';
        }

        setCurrentRoute(normalized);
        if (replace || fromLocation() === normalized) {
            window.history.replaceState(null, '', toUrl(normalized));
        } else {
            window.history.pushState(null, '', toUrl(normalized));
        }
    };

    // ───────────── Sesión ─────────────

    const resetLocalData = useCallback((userIdToWipe?: string | null) => {
        sync.clear();
        clearTrackedFiles();
        if (userIdToWipe) {
            void clearAllUserDrafts(userIdToWipe);
        }
        commitTrips([]);
        setHomeMunicipalityId(null);
        setPassportData(null);
        setPassportError(null);
        setRecentCompanions([]);
        setDismissedCompanions([]);
        setOfflineDraftCount(0);
        setInfoMessage(null);
        setUserId(null);
        setUserName('');
    }, [sync, commitTrips]);

    const enterOfflineDraftMode = useCallback(async () => {
        const sessionUser = api.getSessionUser();
        if (!sessionUser) return;

        const { mergedTrips, pendingUpsertIds, pendingDeleteIds } = await rehydrateDraftsWithServer(
            sessionUser.id,
            []
        );
        commitTrips(mergedTrips);

        const homeDraft = await getHomeDraft(sessionUser.id);
        if (homeDraft) {
            setHomeMunicipalityId(homeDraft.municipalityId);
        } else if (sessionUser.homeMunicipalityId) {
            setHomeMunicipalityId(
                ID_BY_CODE.get(sessionUser.homeMunicipalityId) ?? sessionUser.homeMunicipalityId
            );
        }

        setUserId(sessionUser.id);
        setUserName(sessionUser.name || sessionUser.email);
        needsInitialLoadRef.current = true;
        setPendingChanges(pendingUpsertIds.length + pendingDeleteIds.length + (homeDraft ? 1 : 0));

        authRef.current = true;
        setPhase('authed');
        const requested = fromLocation();
        const targetRoute = isAuthenticatedAppRoute(requested) ? requested : '/explorador';
        navigateTo(targetRoute, true, true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [commitTrips]);

    const verifySession = useCallback(async () => {
        setPhase('checking');
        try {
            await loadServerData();
            authRef.current = true;
            setPhase('authed');
            const requested = fromLocation();
            const targetRoute = isAuthenticatedAppRoute(requested) ? requested : '/explorador';
            navigateTo(targetRoute, true, true);
        } catch (err) {
            if (err instanceof api.ApiError && err.isNetwork) {
                const sessionUser = api.getSessionUser();
                const drafts = sessionUser ? await countUserDrafts(sessionUser.id) : 0;
                setOfflineDraftCount(drafts);
                setPhase('offline'); // hay sesión guardada pero el servidor no responde
            } else {
                const outgoingUserId = api.getSessionUser()?.id ?? null;
                api.clearSession();
                resetLocalData(outgoingUserId);
                setPhase('anon');
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loadServerData, resetLocalData]);

    // Al abrir la app: limpiar restos de la versión anterior y validar la sesión guardada
    useEffect(() => {
        api.purgeLegacyStorage();
        if (api.hasSession()) void verifySession();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Sincronizar navegación con los botones Atrás / Adelante del navegador
    useEffect(() => {
        const handlePopState = () => {
            const route = fromLocation();
            if (!authRef.current) {
                setCurrentRoute('/login');
                if (route !== '/login') {
                    window.history.replaceState(null, '', toUrl('/login'));
                }
                return;
            }
            if (isAuthenticatedAppRoute(route)) {
                setCurrentRoute(route);
            } else {
                setCurrentRoute('/explorador');
                window.history.replaceState(null, '', toUrl('/explorador'));
            }
        };
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    // Guard: sin sesión siempre se ve el login
    useEffect(() => {
        if (phase === 'anon') {
            setCurrentRoute('/login');
            if (fromLocation() !== '/login') {
                window.history.replaceState(null, '', toUrl('/login'));
            }
        }
    }, [phase]);

    const handleLogout = async (notice?: string) => {
        const outgoingUserId = api.getSessionUser()?.id ?? userId;
        authRef.current = false;
        api.clearLegacyDisplayNameStorage(outgoingUserId);
        setPhase('anon');
        setAuthNotice(notice ?? null);
        navigateTo('/login', true);
        try {
            await Promise.race([sync.flushAll(), new Promise((r) => setTimeout(r, 3000))]);
        } catch {
            /* si falla, igual cerramos sesión */
        }
        await api.logout();
        resetLocalData(outgoingUserId);
    };

    const handleAccountDeleted = () => {
        const outgoingUserId = api.getSessionUser()?.id ?? userId;
        authRef.current = false;
        api.clearSession();
        api.purgeLegacyStorage();
        api.clearLegacyDisplayNameStorage(outgoingUserId);
        resetLocalData(outgoingUserId);
        setPhase('anon');
        setAuthNotice('Tu cuenta y todos tus datos han sido eliminados de forma permanente.');
        navigateTo('/login', true, true);
    };

    const handleLoginSuccess = async (email: string) => {
        api.clearLegacyDisplayNameStorage();
        const sessionUser = api.getSessionUser();
        setUserId(sessionUser?.id ?? null);
        setUserName(sessionUser?.name || email);
        try {
            await loadServerData();
        } catch {
            /* si no hay conexión, el aviso rojo se muestra y se reintenta al volver */
        }
        authRef.current = true;
        setPhase('authed');
        setAuthNotice(null);
        navigateTo('/explorador', true);
    };

    const handleUpdateUserName = useCallback(
        async (nextName: string) => {
            const cleaned = nextName.trim();
            if (!cleaned) return;
            setUserName(cleaned);
            const activeUserId = api.getSessionUser()?.id ?? userId;
            if (activeUserId) {
                try {
                    localStorage.setItem(api.getDisplayNameStorageKey(activeUserId), cleaned);
                } catch {
                    /* ignorar */
                }
            }
            try {
                const updated = await api.updateAccountDisplayName(cleaned);
                setUserName(updated.name);
            } catch (err) {
                // Si está sin conexión mantenemos el nombre local aislado por userId; si es otro error lo informamos
                if (!(err instanceof api.ApiError && err.isNetwork)) {
                    reportError(err);
                }
            }
        },
        [userId, reportError]
    );

    // El servidor dijo que la sesión ya no sirve
    useEffect(
        () =>
            api.onSessionExpired(() => {
                const outgoingUserId = api.getSessionUser()?.id ?? null;
                authRef.current = false;
                setPhase('anon');
                setAuthNotice('Tu sesión expiró. Inicia sesión de nuevo.');
                resetLocalData(outgoingUserId);
            }),
        [resetLocalData]
    );

    // Estado de la conexión: cuando vuelve, se reanuda lo pendiente y se fusionan borradores de IndexedDB
    useEffect(
        () =>
            api.onConnectionChange((online) => {
                setServerOnline(online);
                if (!online) return;
                if (phase === 'offline') {
                    void verifySession();
                } else if (phase === 'authed') {
                    if (needsInitialLoadRef.current) {
                        void loadServerData().catch(() => undefined);
                    } else {
                        sync.retryAll();
                        const uid = api.getSessionUser()?.id;
                        if (uid) {
                            void getHomeDraft(uid).then((draft) => {
                                if (!draft) return;
                                const req = draft.municipalityId
                                    ? api.setHome(CODE_BY_ID.get(draft.municipalityId) ?? draft.municipalityId)
                                    : api.clearHome();
                                return req.then(() => clearHomeDraft(uid)).catch((err) => reportError(err));
                            });
                        }
                    }
                }
            }),
        [phase, verifySession, loadServerData, sync]
    );

    // Reaccionar al instante cuando el navegador recupera o pierde la señal
    useEffect(() => {
        const handleOnline = () => void api.checkHealth();
        const handleOffline = () => setServerOnline(false);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    // Mientras el servidor no responde, lo consultamos cada 5 segundos
    useEffect(() => {
        if (serverOnline) return;
        const id = window.setInterval(() => void api.checkHealth(), 5000);
        return () => window.clearInterval(id);
    }, [serverOnline]);

    // Avisar si intenta cerrar la pestaña con cambios sin guardar
    useEffect(() => {
        if (pendingChanges === 0) return;
        const handler = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', handler);
        return () => window.removeEventListener('beforeunload', handler);
    }, [pendingChanges]);

    // ───────────── Handlers ─────────────
    const handleSelectDepartment = (deptId: string) => {
        if (!isAuthenticated) {
            navigateTo('/login');
            return;
        }
        setSelectedDepartmentId(deptId);
        navigateTo(`/departamento/${deptId}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleSelectMunicipality = (muniId: string) => {
        if (!isAuthenticated) {
            navigateTo('/login');
            return;
        }
        setSelectedMunicipalityId(muniId);
        const m = municipalities.find((item) => item.id === muniId);
        if (m) {
            setSelectedDepartmentId(m.departmentId);
        }
        navigateTo(`/municipio/${muniId}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // Synchronize route if user hits a direct link or goes back
    useEffect(() => {
        if (currentRoute.startsWith('/departamento/')) {
            const deptId = safeDecodeSegment(currentRoute.slice('/departamento/'.length).split('/')[0] || '');
            if (deptId && deptId !== selectedDepartmentId) {
                setSelectedDepartmentId(deptId);
            }
        } else if (currentRoute.startsWith('/municipio/')) {
            const muniId = safeDecodeSegment(currentRoute.slice('/municipio/'.length).split('/')[0] || '');
            if (muniId && muniId !== selectedMunicipalityId) {
                setSelectedMunicipalityId(muniId);
                const m = municipalities.find((item) => item.id === muniId);
                if (m && m.departmentId !== selectedDepartmentId) {
                    setSelectedDepartmentId(m.departmentId);
                }
            }
        }
    }, [currentRoute, municipalities, selectedDepartmentId, selectedMunicipalityId]);

    const persistRecentCompanions = useCallback(
        (nextRecent: string[], nextDismissed?: string[]) => {
            const activeUserId = api.getSessionUser()?.id ?? userId;
            if (!activeUserId) return;
            try {
                localStorage.setItem(
                    `passport_recent_companions_${activeUserId}`,
                    JSON.stringify(nextRecent)
                );
                if (nextDismissed) {
                    localStorage.setItem(
                        `passport_dismissed_companions_${activeUserId}`,
                        JSON.stringify(nextDismissed)
                    );
                }
            } catch {
                /* ignorar */
            }
        },
        [userId]
    );

    const handleDismissCompanionSuggestion = useCallback(
        (name: string) => {
            const key = name.trim().toLowerCase();
            if (!key) return;
            const nextDismissed = Array.from(new Set([...dismissedCompanions, key]));
            const nextRecent = recentCompanions.filter((c) => c.trim().toLowerCase() !== key);
            setDismissedCompanions(nextDismissed);
            setRecentCompanions(nextRecent);
            persistRecentCompanions(nextRecent, nextDismissed);
        },
        [dismissedCompanions, recentCompanions, persistRecentCompanions]
    );

    // Cada cambio se refleja al instante en pantalla y se envía al servidor en segundo plano
    const handleSaveTrip = (savedTrip: TripEntry) => {
        const prev = tripsRef.current;
        const idx = prev.findIndex((t) => t.id === savedTrip.id);
        const prevTrip = idx >= 0 ? prev[idx] : null;
        const next = idx >= 0 ? prev.map((t, i) => (i === idx ? savedTrip : t)) : [...prev, savedTrip];
        commitTrips(next);
        sync.schedule(savedTrip.id);

        // Registrar en Recientes los compañeros usados o recién quitados de esta visita
        const prevList = prevTrip?.companions || [];
        const nextList = savedTrip.companions || [];
        const touched = [...nextList, ...prevList]
            .map((c) => c.trim())
            .filter(Boolean);
        if (touched.length > 0) {
            const addedKeys = new Set(nextList.map((c) => c.trim().toLowerCase()));
            const nextDismissed = dismissedCompanions.filter((k) => !addedKeys.has(k));
            const seen = new Set<string>();
            const mergedRecent: string[] = [];
            for (const item of [...touched, ...recentCompanions]) {
                const k = item.toLowerCase();
                if (!seen.has(k) && !nextDismissed.includes(k)) {
                    seen.add(k);
                    mergedRecent.push(item);
                }
                if (mergedRecent.length >= 12) break;
            }
            setDismissedCompanions(nextDismissed);
            setRecentCompanions(mergedRecent);
            persistRecentCompanions(mergedRecent, nextDismissed);
        }
    };

    const handleDeleteTrip = (_municipalityId: string, tripId: string) => {
        const prev = tripsRef.current;
        const deletedTrip = prev.find((t) => t.id === tripId);
        const remaining = prev.filter((t) => t.id !== tripId);
        commitTrips(remaining);

        // Quitar de Recientes cualquier compañero que pertenecía solo a la visita eliminada
        if (deletedTrip?.companions?.length) {
            const remainingKeys = new Set(
                remaining.flatMap((t) => (t.companions || []).map((c) => c.trim().toLowerCase()))
            );
            const removedOnlyKeys = new Set(
                deletedTrip.companions
                    .map((c) => c.trim().toLowerCase())
                    .filter((k) => k && !remainingKeys.has(k))
            );
            if (removedOnlyKeys.size > 0) {
                const nextRecent = recentCompanions.filter(
                    (c) => !removedOnlyKeys.has(c.trim().toLowerCase())
                );
                setRecentCompanions(nextRecent);
                persistRecentCompanions(nextRecent);
            }
        }

        void sync.remove(tripId).then(() => {
            window.setTimeout(() => refreshPassportRef.current(), 600);
        });
    };

    const handleSetHomeMunicipality = (muniId: string | null) => {
        const previous = homeMunicipalityId;
        const userId = api.getSessionUser()?.id ?? null;
        setHomeMunicipalityId(muniId);
        const request = muniId ? api.setHome(CODE_BY_ID.get(muniId) ?? muniId) : api.clearHome();
        request
            .then(() => {
                if (userId) void clearHomeDraft(userId);
            })
            .catch((err) => {
                if (err instanceof api.ApiError && err.isNetwork && userId) {
                    // Sin conexión: persistimos el borrador de Casa en IndexedDB para enviarlo al volver la señal
                    void saveHomeDraft(userId, muniId);
                    setPendingChanges((c) => Math.max(1, c));
                    return;
                }
                setHomeMunicipalityId(previous); // error de servidor: volvemos al valor anterior
                reportError(err);
            });
    };

    const homeDepartmentId = useMemo(() => {
        if (!homeMunicipalityId) return null;
        const m = municipalities.find((item) => item.id === homeMunicipalityId);
        return m?.departmentId || null;
    }, [homeMunicipalityId, municipalities]);

    const activeDepartment =
        departments.find((d) => d.id === selectedDepartmentId) || departments[0];

    const activeDepartmentMunicipalities = useMemo(() => {
        const list = municipalities.filter((m) => m.departmentId === selectedDepartmentId);
        if (list.length > 0) return list;
        return getMunicipalitiesForDepartment(selectedDepartmentId);
    }, [municipalities, selectedDepartmentId]);

    const activeMunicipality = useMemo(() => {
        return (
            municipalities.find((m) => m.id === selectedMunicipalityId) ||
            activeDepartmentMunicipalities.find((m) => m.id === selectedMunicipalityId) ||
            activeDepartmentMunicipalities[0] ||
            municipalities[0]
        );
    }, [municipalities, selectedMunicipalityId, activeDepartmentMunicipalities]);

    const activeMunicipalityTrips = trips.filter(
        (t) => t.municipalityId === selectedMunicipalityId
    );

    const effectiveSavedCompanions = useMemo(() => {
        const dismissedSet = new Set(dismissedCompanions);
        const seen = new Set<string>();
        const merged: string[] = [];

        // 1) Recientes del usuario (incluye recién agregados o quitados para re-añadir con un clic)
        for (const name of recentCompanions) {
            const clean = name.trim();
            const key = clean.toLowerCase();
            if (clean && !dismissedSet.has(key) && !seen.has(key)) {
                seen.add(key);
                merged.push(clean);
            }
        }

        // 2) Compañeros presentes en las visitas actuales del usuario (siempre sincronizado en vivo)
        for (const t of trips) {
            for (const name of t.companions || []) {
                const clean = name.trim();
                const key = clean.toLowerCase();
                if (clean && !dismissedSet.has(key) && !seen.has(key)) {
                    seen.add(key);
                    merged.push(clean);
                }
            }
        }
        return merged;
    }, [recentCompanions, dismissedCompanions, trips]);

    const unseenStamps = useMemo(() => {
        if (!passportData) return [] as Array<{ stampKey: string; title: string; stampCode: string }>;
        const list: Array<{ stampKey: string; title: string; stampCode: string }> = [];
        passportData.milestones.forEach((m) => {
            if (m.isNew) list.push({ stampKey: m.stampKey, title: m.title, stampCode: m.stampCode });
        });
        passportData.completedDepartments.forEach((d) => {
            if (d.isNew) {
                list.push({
                    stampKey: d.stampKey,
                    title: `${d.departmentName} 100%`,
                    stampCode: d.stampCode
                });
            }
        });
        return list;
    }, [passportData]);

    return (
        <div
            id="app"
            className={`min-h-screen w-full transition-colors duration-200 ${
                isDarkMode ? 'dark' : ''
            } bg-[var(--bg-canvas)] text-[var(--text-primary)] font-sans antialiased relative`}
        >
            {/* Cabecera unificada para Bitácora, Recuerdos y Reportes */}
            {isAuthenticated && !isMapExplorerRoute && currentRoute !== '/login' && (
                <AppNavbar
                    currentRoute={currentRoute}
                    onNavigate={(route) => {
                        if (route === 'bitacora' || route === 'municipality' || route.startsWith('/municipio')) {
                            navigateTo(`/municipio/${selectedMunicipalityId}`);
                        } else if (route === 'country' || route === 'explorador' || route === '/explorador') {
                            navigateTo('/explorador');
                        } else {
                            navigateTo(route);
                        }
                    }}
                    isAuthenticated={isAuthenticated}
                    onLogout={() => void handleLogout()}
                    userId={userId}
                    userName={userName}
                    onUpdateUserName={handleUpdateUserName}
                />
            )}

            {/* Screen Routing with Guard */}
            <main>
                {phase === 'anon' && (
                    <AuthScreen
                        onLoginSuccess={handleLoginSuccess}
                        authRequiredNotice={authNotice}
                    />
                )}

                {(phase === 'checking' || phase === 'offline') && (
                    <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
                        {phase === 'checking' ? (
                            <>
                                <PassportDoodle className="w-24 h-24 text-[var(--text-secondary)]" />
                                <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)]">
                                    <Loader2 className="w-4 h-4 animate-spin text-accent-readable" />
                                    <span>Conectando con tu pasaporte…</span>
                                </div>
                            </>
                        ) : (
                            <div className="surface-card p-8 max-w-md w-full flex flex-col items-center gap-3">
                                <OfflineDoodle className="w-24 h-20 text-[var(--text-secondary)]" />
                                <h1 className="font-display text-2xl font-medium text-[var(--text-primary)]">
                                    Sin conexión con el servidor
                                </h1>
                                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                                    Tu bitácora principal vive en el servidor para mantenerse privada y sincronizada.
                                    {offlineDraftCount > 0
                                        ? ` Conservamos ${offlineDraftCount} borrador(es) guardado(s) en este dispositivo para que no pierdas tu trabajo.`
                                        : ' Si lo necesitas, puedes redactar borradores temporales sin conexión y se enviarán al volver la señal.'}
                                </p>
                                {offlineDraftCount > 0 && (
                                    <span className="home-badge px-3 py-1 rounded-full text-xs font-semibold">
                                        {offlineDraftCount} borrador(es) en IndexedDB
                                    </span>
                                )}
                                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 mt-2 w-full">
                                    <button
                                        type="button"
                                        onClick={() => void verifySession()}
                                        className="btn-accent w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer"
                                    >
                                        <RefreshCw className="w-4 h-4" />
                                        <span>Reintentar conexión</span>
                                    </button>
                                    <button
                                        id="continue-offline-drafts-btn"
                                        type="button"
                                        onClick={() => void enterOfflineDraftMode()}
                                        className="btn-secondary w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer"
                                    >
                                        <span>
                                            {offlineDraftCount > 0
                                                ? 'Continuar con mis borradores'
                                                : 'Trabajar en borradores sin conexión'}
                                        </span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {isAuthenticated && currentRoute === '/explorador' && (
                    <CountryExplorer
                        departments={departments}
                        homeDepartmentId={homeDepartmentId}
                        userId={userId}
                        userName={userName}
                        onUpdateUserName={handleUpdateUserName}
                        onSelectDepartment={handleSelectDepartment}
                        onNavigateToRecuerdos={() => navigateTo('/recuerdos')}
                        onNavigateToReportes={() => navigateTo('/reportes')}
                        onNavigateToPerfil={() => navigateTo('/perfil')}
                        onLogout={() => void handleLogout()}
                    />
                )}

                {isAuthenticated && (currentRoute.startsWith('/departamento') || currentRoute === 'regional') && activeDepartment && (
                    <RegionalExplorer
                        department={activeDepartment}
                        departments={departments}
                        municipalities={activeDepartmentMunicipalities}
                        trips={trips}
                        homeMunicipalityId={homeMunicipalityId}
                        userId={userId}
                        userName={userName}
                        onUpdateUserName={handleUpdateUserName}
                        onBackToCountry={() => navigateTo('/explorador')}
                        onSelectMunicipality={handleSelectMunicipality}
                        onSelectDepartment={handleSelectDepartment}
                        onNavigateToRecuerdos={() => navigateTo('/recuerdos')}
                        onNavigateToReportes={() => navigateTo('/reportes')}
                        onNavigateToPerfil={() => navigateTo('/perfil')}
                        onLogout={() => void handleLogout()}
                    />
                )}

                {isAuthenticated && (currentRoute.startsWith('/municipio') || currentRoute === 'municipality') && activeMunicipality && (
                    <MunicipalityDetail
                        municipality={activeMunicipality}
                        trips={activeMunicipalityTrips}
                        homeMunicipalityId={homeMunicipalityId}
                        availableTags={travelTags}
                        savedCompanions={effectiveSavedCompanions}
                        onDismissCompanionSuggestion={handleDismissCompanionSuggestion}
                        onSetHomeMunicipality={handleSetHomeMunicipality}
                        onBack={() => navigateTo(`/departamento/${selectedDepartmentId}`)}
                        onSaveTrip={handleSaveTrip}
                        onDeleteTrip={handleDeleteTrip}
                        isSaving={pendingChanges > 0 && serverOnline}
                        hasSyncProblem={!serverOnline || (Boolean(errorMessage) && pendingChanges > 0)}
                        onRetrySync={() => sync.retryAll()}
                    />
                )}

                {isAuthenticated && (currentRoute === '/recuerdos' || currentRoute === 'recuerdos') && (
                    <MemoriesWall
                        trips={trips}
                        municipalities={municipalities}
                        departments={departments}
                        userName={userName}
                        onNavigateToMunicipality={handleSelectMunicipality}
                        onNavigateToMap={() => navigateTo('/explorador')}
                    />
                )}

                {isAuthenticated && (currentRoute === '/perfil' || currentRoute === 'perfil') && (
                    <ProfilePassportPage
                        onNavigateToReports={() => navigateTo('/reportes')}
                        onNavigateToExplorer={() => navigateTo('/explorador')}
                        onAccountDeleted={handleAccountDeleted}
                    />
                )}

                {isAuthenticated && (currentRoute === '/reportes' || currentRoute === 'reportes') && (
                    <TravelReports
                        departments={departments}
                        municipalities={municipalities}
                        trips={trips}
                        homeMunicipalityId={homeMunicipalityId}
                        userName={userName}
                        passportData={passportData}
                        passportLoading={passportLoading}
                        passportError={passportError}
                        onRefreshPassport={() => void refreshPassportMilestones()}
                        onMarkPassportSeen={handleMarkPassportSeen}
                        onNavigateToMunicipality={handleSelectMunicipality}
                        onNavigateToDepartment={handleSelectDepartment}
                        onNavigateToMap={() => navigateTo('/explorador')}
                    />
                )}
            </main>

            {phase !== 'offline' && phase !== 'checking' && (
                <ConnectionBanner
                    online={serverOnline}
                    pendingChanges={pendingChanges}
                    errorMessage={errorMessage}
                    infoMessage={infoMessage}
                    onRetry={() => void api.checkHealth()}
                    onDismissError={() => setErrorMessage(null)}
                    onDismissInfo={() => setInfoMessage(null)}
                />
            )}

            {/* Toast estilo sello recién desbloqueado (sincronizado entre dispositivos vía SeenAt) */}
            {isAuthenticated && unseenStamps.length > 0 && (
                <div
                    id="new-passport-stamp-toast"
                    role="status"
                    aria-live="polite"
                    className="fixed bottom-20 md:bottom-6 left-4 right-4 sm:right-auto sm:max-w-md z-[175]"
                >
                    <div
                        className="rounded-2xl p-3.5 shadow-2xl border-2 border-dashed flex items-center gap-3.5 bg-[var(--passport-paper-card)]"
                        style={{ borderColor: 'var(--color-accent)' }}
                    >
                        <div
                            className="w-11 h-11 rounded-full border-2 border-dashed flex items-center justify-center flex-shrink-0 -rotate-6"
                            style={{
                                borderColor: 'var(--color-accent)',
                                backgroundColor: 'var(--color-accent-light)',
                                color: 'var(--color-accent-text)'
                            }}
                        >
                            <Award className="w-5 h-5" aria-hidden="true" />
                        </div>

                        <div className="flex-1 min-w-0">
                            <p className="font-mono-data text-[10px] uppercase tracking-[0.12em] text-accent-readable font-semibold">
                                {unseenStamps[0].stampCode}
                                {unseenStamps.length > 1 ? ` · +${unseenStamps.length - 1} más` : ''}
                            </p>
                            <p className="font-display text-sm sm:text-base font-medium text-[var(--text-primary)] leading-snug">
                                ¡Nuevo sello en tu pasaporte: {unseenStamps[0].title}!
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    handleMarkPassportSeen(unseenStamps.map((s) => s.stampKey));
                                    navigateTo('/reportes');
                                }}
                                className="mt-1 text-xs font-semibold text-accent-readable hover:underline cursor-pointer"
                            >
                                Ver en Reportes →
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => handleMarkPassportSeen(unseenStamps.map((s) => s.stampKey))}
                            aria-label="Cerrar notificación de sello"
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer self-start"
                        >
                            <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                    </div>
                </div>
            )}

            {/* Indicador global discreto de Bloq Mayús en todos los campos de texto */}
            <CapsLockIndicator offsetForMobileNav={isAuthenticated} />

            {/* Selector flotante de apariencia (Modo oscuro y acentos pastel) */}
            <ThemeFloatingMenu offsetForMobileNav={isAuthenticated} />
        </div>
    );
}
