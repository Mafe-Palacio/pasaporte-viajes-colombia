/**
 * Sincroniza los viajes con el servidor con respaldo persistente en IndexedDB (RNF-02).
 *
 * - Cada cambio se refleja al instante en memoria y se persiste como borrador temporal en IndexedDB
 *   (incluyendo archivos binarios de fotos nuevas), por lo que sobrevive a recargas o cierres sin señal.
 * - Cuando la sincronización con PostgreSQL + S3 finaliza, el borrador se elimina de IndexedDB
 *   para mantener el servidor como única fuente de verdad (RNF-11).
 * - Si durante el tiempo offline hubo cambios remotos en el mismo viaje, detecta el conflicto
 *   comparando `updatedAt` y preserva el borrador local informando al usuario.
 */
import type { TripEntry, TripPhoto } from '../types';
import * as api from './api';
import {
    clearTripDraft,
    deletePendingPhotoBlob,
    getPendingPhotosForTrip,
    getUserTripDrafts,
    saveDeleteTripDraft,
    savePendingPhotoBlob,
    saveTripDraft
} from './offlineDrafts';
import { getTrackedFile, isLocalBlobUrl, releaseTrackedFile, trackedObjectURL } from './photoFiles';

interface Snapshot {
    scalars: string; // el viaje serializado, para detectar cambios
    expenses: Map<string, string>; // id -> huella del gasto
    photos: Map<string, string>; // id -> huella de título/descripción de la foto
    serverUpdatedAt?: string | null;
}

export interface RehydrateResult {
    mergedTrips: TripEntry[];
    pendingUpsertIds: string[];
    pendingDeleteIds: string[];
    conflicts: string[];
}

interface Deps {
    getUserId: () => string | null;
    getTrip: (id: string) => TripEntry | undefined;
    getAllTripIds: () => string[];
    codeById: Map<string, string>;
    /** Cuando una foto local se sube, reemplazarla en el estado por la foto del servidor. */
    onPhotoUploaded: (tripId: string, localPhotoId: string, saved: TripPhoto) => void;
    /** Actualiza `updatedAt` en memoria cuando el servidor confirma el guardado. */
    onTripSynced?: (tripId: string, updatedAt?: string) => void;
    onError: (error: unknown) => void;
    onPendingChange: (count: number) => void;
}

const DEBOUNCE_MS = 700;
const RETRY_MS = 5000;

/**
 * Combina los borradores persistidos en IndexedDB con la lista del servidor (o lista vacía si
 * se arranca completamente sin conexión), rehidratando blobs de fotos y detectando conflictos.
 */
export async function rehydrateDraftsWithServer(
    userId: string,
    serverTrips: TripEntry[]
): Promise<RehydrateResult> {
    const drafts = await getUserTripDrafts(userId);
    if (drafts.length === 0) {
        return {
            mergedTrips: serverTrips,
            pendingUpsertIds: [],
            pendingDeleteIds: [],
            conflicts: []
        };
    }

    const byId = new Map<string, TripEntry>(serverTrips.map((t) => [t.id, t]));
    const pendingUpsertIds: string[] = [];
    const pendingDeleteIds: string[] = [];
    const conflicts: string[] = [];

    for (const draft of drafts) {
        if (draft.action === 'delete') {
            byId.delete(draft.tripId);
            pendingDeleteIds.push(draft.tripId);
            continue;
        }

        if (!draft.trip) continue;

        const serverTrip = byId.get(draft.tripId);
        // Detección de conflicto: el viaje cambió en otro dispositivo o fue borrado en el servidor
        // mientras el usuario lo editaba sin conexión.
        if (
            serverTrips.length > 0 &&
            draft.baseUpdatedAt &&
            (!serverTrip || (serverTrip.updatedAt && serverTrip.updatedAt !== draft.baseUpdatedAt))
        ) {
            conflicts.push(draft.trip.municipalityName || 'Destino');
        }

        // Rehidratar fotos locales desde IndexedDB a blob: URLs válidas en esta sesión
        const pendingBlobs = await getPendingPhotosForTrip(userId, draft.tripId);
        const rehydratedPhotos: TripPhoto[] = [];
        for (const p of draft.trip.photos || []) {
            const blobFile = pendingBlobs.get(p.id);
            if (blobFile) {
                rehydratedPhotos.push({ ...p, url: trackedObjectURL(blobFile) });
            } else if (!isLocalBlobUrl(p.url)) {
                rehydratedPhotos.push(p);
            }
        }

        // Si el servidor tiene fotos remotas válidas que el borrador no eliminó intencionalmente,
        // conservamos las fotos del borrador (ya reflejan las altas/bajas del usuario).
        const mergedTrip: TripEntry = {
            ...draft.trip,
            userId: draft.trip.userId || userId,
            photos: rehydratedPhotos
        };

        byId.set(draft.tripId, mergedTrip);
        pendingUpsertIds.push(draft.tripId);
    }

    return {
        mergedTrips: [...byId.values()],
        pendingUpsertIds,
        pendingDeleteIds,
        conflicts
    };
}

export class TripSync {
    private snapshots = new Map<string, Snapshot>();
    private timers = new Map<string, ReturnType<typeof setTimeout>>();
    private chains = new Map<string, Promise<void>>();
    private pending = new Set<string>();
    private pendingDeletes = new Set<string>();

    constructor(private deps: Deps) { }

    /** Registra lo que ya está guardado en el servidor (después de cargar los viajes). */
    seed(trips: TripEntry[]) {
        this.clear();
        for (const trip of trips) {
            this.snapshots.set(trip.id, {
                scalars: JSON.stringify(api.tripToWrite(trip, this.deps.codeById)),
                expenses: new Map(trip.expenses.map((e) => [e.id, this.fingerprint(e, trip.tripDate)])),
                photos: new Map(trip.photos.map((p) => [p.id, this.photoFingerprint(p)])),
                serverUpdatedAt: trip.updatedAt ?? null
            });
        }
    }

    /** Programa el envío de un viaje y persiste inmediatamente su borrador en IndexedDB. */
    schedule(tripId: string, delay = DEBOUNCE_MS) {
        this.pendingDeletes.delete(tripId);
        const existing = this.timers.get(tripId);
        if (existing) clearTimeout(existing);
        this.markPending(tripId, true);

        // Guardar borrador + archivos de fotos nuevas en IndexedDB de inmediato
        void this.persistDraftSnapshot(tripId);

        this.timers.set(
            tripId,
            setTimeout(() => {
                this.timers.delete(tripId);
                this.enqueue(tripId);
            }, delay)
        );
    }

    /** Reintenta todo lo pendiente (cambios y eliminaciones), por ejemplo al volver la conexión. */
    retryAll() {
        for (const tripId of [...this.pendingDeletes]) {
            void this.remove(tripId);
        }
        const idsToRetry = new Set<string>([...this.pending, ...this.deps.getAllTripIds()]);
        idsToRetry.forEach((id) => {
            if (!this.pendingDeletes.has(id)) {
                this.schedule(id, 0);
            }
        });
    }

    /** Envía ya todo lo pendiente y espera a que termine. */
    async flushAll(): Promise<void> {
        for (const tripId of [...this.pendingDeletes]) {
            void this.remove(tripId);
        }
        this.deps.getAllTripIds().forEach((id) => {
            if (this.pendingDeletes.has(id)) return;
            const t = this.timers.get(id);
            if (t) clearTimeout(t);
            this.timers.delete(id);
            this.enqueue(id);
        });
        await Promise.allSettled([...this.chains.values()]);
    }

    /** Borra el viaje en el servidor (persistiendo tombstone en IndexedDB por si no hay señal). */
    async remove(tripId: string): Promise<void> {
        const t = this.timers.get(tripId);
        if (t) clearTimeout(t);
        this.timers.delete(tripId);
        this.pendingDeletes.add(tripId);
        this.markPending(tripId, true);

        const userId = this.deps.getUserId();
        if (userId) {
            void saveDeleteTripDraft(userId, tripId);
        }

        const run = (this.chains.get(tripId) ?? Promise.resolve()).then(async () => {
            try {
                if (this.snapshots.has(tripId)) {
                    await api.deleteTrip(tripId);
                    this.snapshots.delete(tripId);
                } else {
                    // Puede haber sido creado en una sesión previa antes de recargar sin snapshot
                    try {
                        await api.deleteTrip(tripId);
                    } catch (err) {
                        if (!(err instanceof api.ApiError && err.status === 404)) throw err;
                    }
                }
            } finally {
                /* el borrado de IndexedDB ocurre solo si no lanzó error */
            }
            this.pendingDeletes.delete(tripId);
            if (userId) await clearTripDraft(userId, tripId);
        });
        this.track(tripId, run, () => {
            setTimeout(() => {
                if (this.pendingDeletes.has(tripId)) void this.remove(tripId);
            }, RETRY_MS);
        });
    }

    clear() {
        this.timers.forEach((t) => clearTimeout(t));
        this.timers.clear();
        this.chains.clear();
        this.snapshots.clear();
        this.pending.clear();
        this.pendingDeletes.clear();
        this.deps.onPendingChange(0);
    }

    pendingCount() {
        return this.pending.size;
    }

    // ───────────── interno ─────────────

    private async persistDraftSnapshot(tripId: string): Promise<void> {
        const userId = this.deps.getUserId();
        const trip = this.deps.getTrip(tripId);
        if (!userId || !trip) return;

        const baseUpdatedAt = this.snapshots.get(tripId)?.serverUpdatedAt ?? trip.updatedAt ?? null;
        await saveTripDraft(userId, trip, baseUpdatedAt);

        for (const photo of trip.photos || []) {
            const file = getTrackedFile(photo.url);
            if (file) {
                await savePendingPhotoBlob(userId, tripId, photo.id, file);
            }
        }
    }

    private enqueue(tripId: string) {
        const run = (this.chains.get(tripId) ?? Promise.resolve()).then(() => this.sync(tripId));
        this.track(tripId, run, () => this.schedule(tripId, RETRY_MS));
    }

    /** Encadena la operación por viaje (nunca dos a la vez) y maneja errores. */
    private track(tripId: string, run: Promise<void>, retry: () => void) {
        const chained = run
            .then(() => {
                if (!this.timers.has(tripId) && !this.pendingDeletes.has(tripId)) {
                    this.markPending(tripId, false);
                }
            })
            .catch((err) => {
                if (err instanceof api.ApiError && err.isNetwork) {
                    retry(); // sin conexión: queda en IndexedDB y reintenta solo
                } else if (err instanceof api.ApiError && err.status === 401) {
                    this.markPending(tripId, false); // la sesión expiró; la app se encarga
                } else {
                    this.markPending(tripId, false);
                    this.deps.onError(err);
                }
            })
            .finally(() => {
                if (this.chains.get(tripId) === chained) this.chains.delete(tripId);
            });
        this.chains.set(tripId, chained);
    }

    private markPending(tripId: string, value: boolean) {
        const before = this.pending.size;
        if (value) this.pending.add(tripId);
        else this.pending.delete(tripId);
        if (this.pending.size !== before) this.deps.onPendingChange(this.pending.size);
    }

    private fingerprint(e: TripEntry['expenses'][number], tripDate: string) {
        return JSON.stringify(api.expenseToWrite(e, tripDate));
    }

    private photoFingerprint(p: Pick<TripPhoto, 'title' | 'caption'>) {
        return JSON.stringify({
            title: (p.title ?? '').trim().slice(0, 120),
            caption: (p.caption ?? '').trim().slice(0, 255)
        });
    }

    private async sync(tripId: string): Promise<void> {
        const trip = this.deps.getTrip(tripId);
        if (!trip) return;
        const userId = this.deps.getUserId();

        // 1) El viaje
        const body = api.tripToWrite(trip, this.deps.codeById);
        const bodyJson = JSON.stringify(body);
        let snap = this.snapshots.get(tripId);
        if (!snap) {
            const saved = await api.createTrip({ ...body, id: tripId });
            snap = {
                scalars: bodyJson,
                expenses: new Map(),
                photos: new Map(),
                serverUpdatedAt: saved.updatedAt ?? null
            };
            this.snapshots.set(tripId, snap);
            if (saved.updatedAt) this.deps.onTripSynced?.(tripId, saved.updatedAt);
        } else if (snap.scalars !== bodyJson) {
            const saved = await api.updateTrip(tripId, body);
            snap.scalars = bodyJson;
            snap.serverUpdatedAt = saved.updatedAt ?? snap.serverUpdatedAt;
            if (saved.updatedAt) this.deps.onTripSynced?.(tripId, saved.updatedAt);
        }

        // 2) Gastos (solo sincronizamos montos > 0 según validación del backend)
        const activeExpenses = trip.expenses.filter((e) => Number(e.amountCop) > 0);
        const expenseIds = new Set(activeExpenses.map((e) => e.id));
        for (const exp of activeExpenses) {
            const fp = this.fingerprint(exp, trip.tripDate);
            const known = snap.expenses.get(exp.id);
            if (known === undefined) {
                await api.createExpense(tripId, api.expenseToWrite(exp, trip.tripDate));
                snap.expenses.set(exp.id, fp);
            } else if (known !== fp) {
                await api.updateExpense(tripId, exp.id, api.expenseToWrite(exp, trip.tripDate));
                snap.expenses.set(exp.id, fp);
            }
        }
        for (const knownId of [...snap.expenses.keys()]) {
            if (!expenseIds.has(knownId)) {
                await api.deleteExpense(tripId, knownId);
                snap.expenses.delete(knownId);
            }
        }

        // 3) Fotos: primero se borran las quitadas, luego se suben las nuevas o se actualiza título/descripción
        const latest = this.deps.getTrip(tripId) ?? trip;
        const currentPhotoIds = new Set(latest.photos.map((p) => p.id));
        for (const knownId of [...snap.photos.keys()]) {
            if (!currentPhotoIds.has(knownId)) {
                await api.deletePhoto(tripId, knownId);
                snap.photos.delete(knownId);
            }
        }
        for (const photo of latest.photos) {
            const fp = this.photoFingerprint(photo);
            const knownFp = snap.photos.get(photo.id);
            if (knownFp !== undefined) {
                if (knownFp !== fp) {
                    await api.updatePhoto(tripId, photo.id, photo.title, photo.caption);
                    snap.photos.set(photo.id, fp);
                }
                continue;
            }
            const file = getTrackedFile(photo.url);
            if (!file) continue; // no es una foto local nueva
            const saved = await api.uploadPhoto(tripId, file, photo.title, photo.caption);
            const frontPhoto = api.apiPhotoToFront(saved);
            snap.photos.set(saved.id, this.photoFingerprint(frontPhoto));
            releaseTrackedFile(photo.url);
            if (userId) await deletePendingPhotoBlob(userId, tripId, photo.id);
            this.deps.onPhotoUploaded(tripId, photo.id, frontPhoto);
        }

        // 4) Sincronización confirmada: eliminar borrador temporal de IndexedDB si no hay otro cambio en cola
        if (userId && !this.timers.has(tripId)) {
            await clearTripDraft(userId, tripId);
        }
    }
}
