import { afterEach, describe, expect, it } from 'vitest';
import type { TripEntry } from '../types';
import {
  clearAllUserDrafts,
  countUserDrafts,
  getHomeDraft,
  getUserTripDrafts,
  saveHomeDraft,
  saveTripDraft
} from '../services/offlineDrafts';
import { rehydrateDraftsWithServer } from '../services/tripSync';
import { MAX_SOURCE_BYTES, optimizePhotoForUpload } from '../services/photoOptimizer';
import { readError } from '../services/api';

function buildSampleTrip(overrides: Partial<TripEntry> = {}): TripEntry {
  return {
    id: overrides.id ?? '11111111-1111-4111-8111-111111111111',
    municipalityId: 'medellin',
    municipalityName: 'Medellín',
    departmentName: 'Antioquia',
    userId: overrides.userId ?? 'user-a',
    tripDate: '10/Ene/2026',
    endDate: '12/Ene/2026',
    label: 'Visita 1: 10/Ene/2026',
    rating: 5,
    travelersCount: 2,
    accommodation: 'Hotel Laureles',
    summary: 'Recorrido por el centro y el metro cable',
    foodReview: 'Bandeja paisa deliciosa',
    favoriteDish: 'Bandeja paisa',
    transportNotes: 'Vía excelente',
    roadCondition: 'Excelente',
    hasTolls: true,
    tollCount: 2,
    transportMode: 'Carro propio',
    transport: {
      roadCondition: 'Excelente',
      tollCount: 2,
      hasTolls: true,
      transportMode: 'Carro propio',
      notes: 'Vía excelente'
    },
    doNotForgetNotes: 'Llevar bloqueador',
    climateFeeling: 'templado',
    climateNotes: 'Clima agradable',
    weatherAvgTempC: 22.1,
    weatherCondition: 'Parcialmente nublado',
    updatedAt: '2026-01-10T10:00:00Z',
    tags: [],
    tagIds: [],
    companions: ['Mamá'],
    expenses: [],
    photos: [],
    ...overrides
  };
}

describe('Suite QA Frontend — Casos Críticos (CP-08 a CP-11)', () => {
  afterEach(async () => {
    await clearAllUserDrafts('user-a');
    await clearAllUserDrafts('user-b');
    await clearAllUserDrafts('user-conflict');
  });

  // ───────────────────────── CP-08: IndexedDB Offline ─────────────────────────
  it('CP-08: Guarda y recupera borradores de visitas y casa en IndexedDB, aísla por userId y limpia al cerrar sesión', async () => {
    const tripA = buildSampleTrip({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', userId: 'user-a' });
    const tripB = buildSampleTrip({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      userId: 'user-b',
      municipalityName: 'Salento'
    });

    await saveTripDraft('user-a', tripA, tripA.updatedAt);
    await saveHomeDraft('user-a', 'medellin');
    await saveTripDraft('user-b', tripB, tripB.updatedAt);

    // Aislamiento por userId
    const draftsA = await getUserTripDrafts('user-a');
    const draftsB = await getUserTripDrafts('user-b');
    expect(draftsA).toHaveLength(1);
    expect(draftsA[0].trip?.id).toBe(tripA.id);
    expect(draftsB).toHaveLength(1);
    expect(draftsB[0].trip?.municipalityName).toBe('Salento');

    const homeA = await getHomeDraft('user-a');
    const homeB = await getHomeDraft('user-b');
    expect(homeA?.municipalityId).toBe('medellin');
    expect(homeB).toBeNull();
    expect(await countUserDrafts('user-a')).toBe(2);

    // clearAllUserDrafts limpia únicamente al usuario saliente (simulando logout)
    await clearAllUserDrafts('user-a');
    expect(await getUserTripDrafts('user-a')).toHaveLength(0);
    expect(await getHomeDraft('user-a')).toBeNull();
    expect(await countUserDrafts('user-a')).toBe(0);

    // Los borradores del Usuario B siguen intactos
    expect(await getUserTripDrafts('user-b')).toHaveLength(1);
  });

  // ───────────────────────── CP-09: Conflictos Offline ─────────────────────────
  it('CP-09: Detecta conflictos comparando updatedAt vs baseUpdatedAt sin perder el borrador local', async () => {
    const tripId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    const localDraftTrip = buildSampleTrip({
      id: tripId,
      userId: 'user-conflict',
      municipalityName: 'Medellín',
      summary: 'Borrador editado sin conexión',
      updatedAt: '2026-01-10T10:00:00Z'
    });

    // Guardamos el borrador offline con la marca baseUpdatedAt original
    await saveTripDraft('user-conflict', localDraftTrip, '2026-01-10T10:00:00Z');

    // Caso 1: el servidor tiene un updatedAt más reciente -> debe reportar conflicto pero conservar el borrador local
    const remoteUpdatedTrip = buildSampleTrip({
      id: tripId,
      userId: 'user-conflict',
      municipalityName: 'Medellín',
      summary: 'Cambio hecho en otro dispositivo',
      updatedAt: '2026-01-10T14:30:00Z'
    });

    const conflictResult = await rehydrateDraftsWithServer('user-conflict', [remoteUpdatedTrip]);
    expect(conflictResult.conflicts).toContain('Medellín');
    expect(conflictResult.pendingUpsertIds).toContain(tripId);
    const mergedTrip = conflictResult.mergedTrips.find((t) => t.id === tripId);
    expect(mergedTrip?.summary).toBe('Borrador editado sin conexión');

    // Caso 2: el servidor coincide con baseUpdatedAt -> NO hay conflicto
    const sameVersionTrip = buildSampleTrip({
      id: tripId,
      userId: 'user-conflict',
      municipalityName: 'Medellín',
      summary: 'Versión base',
      updatedAt: '2026-01-10T10:00:00Z'
    });
    const noConflictResult = await rehydrateDraftsWithServer('user-conflict', [sameVersionTrip]);
    expect(noConflictResult.conflicts).toHaveLength(0);
    expect(noConflictResult.mergedTrips[0].summary).toBe('Borrador editado sin conexión');
  });

  // ───────────────────────── CP-10: Validador de Fotos ─────────────────────────
  it('CP-10: photoOptimizer rechaza formatos no permitidos (PDF, GIF) y archivos inválidos o sobredimensionados', async () => {
    const pdfFile = new File(['%PDF-1.4'], 'itinerario.pdf', { type: 'application/pdf' });
    await expect(optimizePhotoForUpload(pdfFile)).rejects.toThrow(/formato no soportado/i);

    const gifFile = new File(['GIF89a'], 'animacion.gif', { type: 'image/gif' });
    await expect(optimizePhotoForUpload(gifFile)).rejects.toThrow(/formato no soportado/i);

    // Archivo mayor al límite de lectura previa (25 MB)
    const oversizedFile = new File(['x'], 'enorme.jpg', { type: 'image/jpeg' });
    Object.defineProperty(oversizedFile, 'size', { value: MAX_SOURCE_BYTES + 1024 });
    await expect(optimizePhotoForUpload(oversizedFile)).rejects.toThrow(/demasiado grande/i);
  });

  // ───────────────────────── CP-11: Errores ProblemDetails RFC 7807 ─────────────────────────
  it('CP-11: readError() extrae correctamente detail de respuestas ProblemDetails (429 y 500)', async () => {
    const problem429 = new Response(
      JSON.stringify({
        type: 'https://httpstatuses.com/429',
        title: 'Demasiados intentos',
        status: 429,
        detail: 'Has superado el límite de intentos de autenticación. Espera 60 segundos e inténtalo de nuevo.',
        instance: '/api/auth/login'
      }),
      {
        status: 429,
        headers: { 'Content-Type': 'application/problem+json' }
      }
    );
    expect(await readError(problem429)).toBe(
      'Has superado el límite de intentos de autenticación. Espera 60 segundos e inténtalo de nuevo.'
    );

    const problem500 = new Response(
      JSON.stringify({
        type: 'https://httpstatuses.com/500',
        title: 'Error interno del servidor',
        status: 500,
        detail: 'Ocurrió un error inesperado procesando tu solicitud.'
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/problem+json' }
      }
    );
    expect(await readError(problem500)).toBe(
      'Ocurrió un error inesperado procesando tu solicitud.'
    );

    const plainText503 = new Response('Service Unavailable', { status: 503 });
    expect(await readError(plainText503)).toBe('Error 503 del servidor.');
  });
});
