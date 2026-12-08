/**
 * Cola persistente de borradores offline en IndexedDB (RNF-02 / Fase 2).
 *
 * Principios de diseño (alineados con RNF-10 y RNF-11):
 * - El servidor (PostgreSQL + S3) sigue siendo la única fuente de verdad.
 * - IndexedDB guarda ÚNICAMENTE borradores temporales pendientes de sincronizar
 *   (visitas editadas/creadas/eliminadas, archivos binarios de fotos nuevas y marca Casa).
 * - Todo registro está aislado por `userId` y se elimina automáticamente al sincronizar
 *   con éxito o al cerrar sesión.
 */
import type { TripEntry } from '../types';

const DB_NAME = 'pasaporte-offline-queue-v1';
const DB_VERSION = 1;
const STORE_TRIPS = 'tripDrafts';
const STORE_PHOTOS = 'pendingPhotos';
const STORE_HOME = 'homeDrafts';

export interface TripDraftRecord {
  key: string; // `${userId}:${tripId}`
  userId: string;
  tripId: string;
  action: 'upsert' | 'delete';
  trip?: TripEntry;
  /** `updatedAt` conocido del servidor cuando inició el borrador (detección de conflictos). */
  baseUpdatedAt?: string | null;
  queuedAt: string;
}

export interface PendingPhotoRecord {
  key: string; // `${userId}:${tripId}:${localPhotoId}`
  userId: string;
  tripId: string;
  localPhotoId: string;
  fileName: string;
  mimeType: string;
  blob: Blob;
  queuedAt: string;
}

export interface HomeDraftRecord {
  userId: string;
  municipalityId: string | null;
  queuedAt: string;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_TRIPS)) {
          const store = db.createObjectStore(STORE_TRIPS, { keyPath: 'key' });
          store.createIndex('byUser', 'userId', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
          const store = db.createObjectStore(STORE_PHOTOS, { keyPath: 'key' });
          store.createIndex('byUser', 'userId', { unique: false });
          store.createIndex('byUserTrip', ['userId', 'tripId'], { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_HOME)) {
          db.createObjectStore(STORE_HOME, { keyPath: 'userId' });
        }
      };

      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };

      req.onblocked = () => {
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

function reqResult<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

const tripKey = (userId: string, tripId: string) => `${userId}:${tripId}`;
const photoKey = (userId: string, tripId: string, localPhotoId: string) =>
  `${userId}:${tripId}:${localPhotoId}`;

/** Guarda o actualiza el borrador de una visita en IndexedDB. */
export async function saveTripDraft(
  userId: string,
  trip: TripEntry,
  baseUpdatedAt?: string | null
): Promise<void> {
  if (!userId || !trip?.id) return;
  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_TRIPS, 'readwrite');
    const store = tx.objectStore(STORE_TRIPS);
    const key = tripKey(userId, trip.id);
    // Preservamos el `baseUpdatedAt` original del borrador si ya existía uno previo
    const existing = (await reqResult(store.get(key))) as TripDraftRecord | undefined;
    const record: TripDraftRecord = {
      key,
      userId,
      tripId: trip.id,
      action: 'upsert',
      trip,
      baseUpdatedAt: existing?.baseUpdatedAt !== undefined ? existing.baseUpdatedAt : (baseUpdatedAt ?? trip.updatedAt ?? null),
      queuedAt: new Date().toISOString()
    };
    store.put(record);
    await txDone(tx);
  } catch {
    /* modo privado o cuota llena: la sincronización en memoria sigue operando */
  }
}

/** Registra la eliminación pendiente de una visita en IndexedDB. */
export async function saveDeleteTripDraft(userId: string, tripId: string): Promise<void> {
  if (!userId || !tripId) return;
  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction([STORE_TRIPS, STORE_PHOTOS], 'readwrite');
    const tripsStore = tx.objectStore(STORE_TRIPS);
    tripsStore.put({
      key: tripKey(userId, tripId),
      userId,
      tripId,
      action: 'delete',
      queuedAt: new Date().toISOString()
    } satisfies TripDraftRecord);

    // También limpiamos fotos locales pendientes de ese viaje eliminado
    const photosIdx = tx.objectStore(STORE_PHOTOS).index('byUserTrip');
    const keys = await reqResult(photosIdx.getAllKeys(IDBKeyRange.only([userId, tripId])));
    const photosStore = tx.objectStore(STORE_PHOTOS);
    keys.forEach((k) => photosStore.delete(k));

    await txDone(tx);
  } catch {
    /* ignorar fallos de IDB */
  }
}

/** Elimina el borrador de una visita y sus fotos pendientes cuando ya sincronizó con el servidor. */
export async function clearTripDraft(userId: string, tripId: string): Promise<void> {
  if (!userId || !tripId) return;
  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction([STORE_TRIPS, STORE_PHOTOS], 'readwrite');
    tx.objectStore(STORE_TRIPS).delete(tripKey(userId, tripId));

    const photosIdx = tx.objectStore(STORE_PHOTOS).index('byUserTrip');
    const keys = await reqResult(photosIdx.getAllKeys(IDBKeyRange.only([userId, tripId])));
    const photosStore = tx.objectStore(STORE_PHOTOS);
    keys.forEach((k) => photosStore.delete(k));

    await txDone(tx);
  } catch {
    /* ignorar */
  }
}

/** Devuelve todos los borradores pendientes de un usuario ordenados por antigüedad. */
export async function getUserTripDrafts(userId: string): Promise<TripDraftRecord[]> {
  if (!userId) return [];
  const db = await openDb();
  if (!db) return [];

  try {
    const tx = db.transaction(STORE_TRIPS, 'readonly');
    const idx = tx.objectStore(STORE_TRIPS).index('byUser');
    const records = (await reqResult(idx.getAll(IDBKeyRange.only(userId)))) as TripDraftRecord[];
    return (records ?? []).sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
  } catch {
    return [];
  }
}

/** Guarda el archivo binario de una foto nueva en IndexedDB para que sobreviva a recargas sin señal. */
export async function savePendingPhotoBlob(
  userId: string,
  tripId: string,
  localPhotoId: string,
  file: File
): Promise<void> {
  if (!userId || !tripId || !localPhotoId) return;
  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    const record: PendingPhotoRecord = {
      key: photoKey(userId, tripId, localPhotoId),
      userId,
      tripId,
      localPhotoId,
      fileName: file.name || `${localPhotoId}.jpg`,
      mimeType: file.type || 'image/jpeg',
      blob: file,
      queuedAt: new Date().toISOString()
    };
    tx.objectStore(STORE_PHOTOS).put(record);
    await txDone(tx);
  } catch {
    /* ignorar */
  }
}

/** Recupera todas las fotos binarias pendientes de un viaje para rehidratar sus blob: URLs. */
export async function getPendingPhotosForTrip(
  userId: string,
  tripId: string
): Promise<Map<string, File>> {
  const map = new Map<string, File>();
  if (!userId || !tripId) return map;
  const db = await openDb();
  if (!db) return map;

  try {
    const tx = db.transaction(STORE_PHOTOS, 'readonly');
    const idx = tx.objectStore(STORE_PHOTOS).index('byUserTrip');
    const records = (await reqResult(
      idx.getAll(IDBKeyRange.only([userId, tripId]))
    )) as PendingPhotoRecord[];

    for (const rec of records ?? []) {
      const file =
        rec.blob instanceof File
          ? rec.blob
          : new File([rec.blob], rec.fileName, { type: rec.mimeType });
      map.set(rec.localPhotoId, file);
    }
  } catch {
    /* ignorar */
  }
  return map;
}

/** Elimina el binario local de una foto que ya fue subida o descartada. */
export async function deletePendingPhotoBlob(
  userId: string,
  tripId: string,
  localPhotoId: string
): Promise<void> {
  if (!userId || !tripId || !localPhotoId) return;
  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    tx.objectStore(STORE_PHOTOS).delete(photoKey(userId, tripId, localPhotoId));
    await txDone(tx);
  } catch {
    /* ignorar */
  }
}

/** Guarda un cambio pendiente de municipio hogar ("Casa") cuando no hay conexión. */
export async function saveHomeDraft(userId: string, municipalityId: string | null): Promise<void> {
  if (!userId) return;
  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_HOME, 'readwrite');
    tx.objectStore(STORE_HOME).put({
      userId,
      municipalityId,
      queuedAt: new Date().toISOString()
    } satisfies HomeDraftRecord);
    await txDone(tx);
  } catch {
    /* ignorar */
  }
}

export async function getHomeDraft(userId: string): Promise<HomeDraftRecord | null> {
  if (!userId) return null;
  const db = await openDb();
  if (!db) return null;

  try {
    const tx = db.transaction(STORE_HOME, 'readonly');
    const rec = (await reqResult(tx.objectStore(STORE_HOME).get(userId))) as
      | HomeDraftRecord
      | undefined;
    return rec ?? null;
  } catch {
    return null;
  }
}

export async function clearHomeDraft(userId: string): Promise<void> {
  if (!userId) return;
  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_HOME, 'readwrite');
    tx.objectStore(STORE_HOME).delete(userId);
    await txDone(tx);
  } catch {
    /* ignorar */
  }
}

/** Cuenta cuántos borradores pendientes (visitas + hogar) tiene guardados el usuario. */
export async function countUserDrafts(userId: string): Promise<number> {
  if (!userId) return 0;
  const [trips, home] = await Promise.all([getUserTripDrafts(userId), getHomeDraft(userId)]);
  return trips.length + (home ? 1 : 0);
}

/** Limpia todos los borradores de un usuario (al cerrar sesión o expirar token — RNF-10). */
export async function clearAllUserDrafts(userId: string): Promise<void> {
  if (!userId) return;
  const db = await openDb();
  if (!db) return;

  try {
    const tx = db.transaction([STORE_TRIPS, STORE_PHOTOS, STORE_HOME], 'readwrite');

    const tripKeys = await reqResult(
      tx.objectStore(STORE_TRIPS).index('byUser').getAllKeys(IDBKeyRange.only(userId))
    );
    const tripsStore = tx.objectStore(STORE_TRIPS);
    tripKeys.forEach((k) => tripsStore.delete(k));

    const photoKeys = await reqResult(
      tx.objectStore(STORE_PHOTOS).index('byUser').getAllKeys(IDBKeyRange.only(userId))
    );
    const photosStore = tx.objectStore(STORE_PHOTOS);
    photoKeys.forEach((k) => photosStore.delete(k));

    tx.objectStore(STORE_HOME).delete(userId);
    await txDone(tx);
  } catch {
    /* ignorar */
  }
}
