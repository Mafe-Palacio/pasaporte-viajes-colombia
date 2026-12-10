import { jsPDF } from 'jspdf';
import type { Municipality, TripEntry, TripPhoto } from '../types';
import { getThermalFloorLabel, type ThermalFloor, type TripWeather } from '../services/weather';
import * as api from '../services/api';
import { isTransportCategory, normalizeCategory } from './expenseCategories';

export interface VisitPdfParams {
  municipality: Municipality;
  trip: TripEntry;
  visitNumber: number;
  totalExpensesCop: number;
  weatherData?: TripWeather | null;
  suggestedThermalFloor?: ThermalFloor | null;
}

const COLORS = {
  paperBg: [250, 247, 242] as [number, number, number],
  cardBg: [244, 239, 230] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  burgundy: [45, 12, 21] as [number, number, number],
  burgundySoft: [91, 40, 52] as [number, number, number],
  gold: [197, 160, 89] as [number, number, number],
  goldLight: [232, 209, 157] as [number, number, number],
  inkPrimary: [44, 30, 27] as [number, number, number],
  inkSecondary: [92, 73, 66] as [number, number, number],
  inkMuted: [130, 110, 100] as [number, number, number],
  border: [216, 205, 189] as [number, number, number],
  rowAlt: [247, 243, 236] as [number, number, number]
};

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 16;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const FOOTER_SAFE_Y = PAGE_H - 18;

const MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_EN = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function formatCop(amount: number): string {
  const rounded = Math.max(0, Math.round(Number(amount) || 0));
  return `$ ${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(rounded)} COP`;
}

/**
 * Normaliza caracteres para fuentes WinAnsi integradas de jsPDF manteniendo tildes, ñ, ° y signos en español,
 * evitando caracteres corruptos por emojis o símbolos fuera de Latin-1.
 */
function sanitizePdfText(value?: string | null): string {
  if (!value) return '';
  return value
    .replace(/\r\n/g, '\n')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013/g, '-')
    .replace(/\u2014/g, ' - ')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '·')
    .replace(/[^\x09\x0A\x20-\x7E\xA0-\xFF]/g, '')
    .trim();
}

function slugifyMunicipality(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean || 'Visita';
}

function toFilenameDate(tripDate?: string): string {
  if (!tripDate) return new Date().toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}/.test(tripDate)) return tripDate.slice(0, 10);
  const match = tripDate.match(/^(\d{1,2})\/([A-Za-z]{3})\/(\d{4})$/);
  if (match) {
    const mon = match[2].toLowerCase();
    let idx = MONTHS_ES.indexOf(mon);
    if (idx < 0) idx = MONTHS_EN.indexOf(mon);
    if (idx >= 0) {
      return `${match[3]}-${String(idx + 1).padStart(2, '0')}-${match[1].padStart(2, '0')}`;
    }
  }
  return new Date().toISOString().slice(0, 10);
}

interface LoadedPhotoThumbnail {
  dataUrl: string;
  aspectRatio: number;
  title: string;
  caption: string;
}

async function blobToJpegThumbnail(
  blob: Blob,
  photo: TripPhoto
): Promise<LoadedPhotoThumbnail | null> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    return await new Promise<LoadedPhotoThumbnail | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const naturalW = img.naturalWidth || img.width;
          const naturalH = img.naturalHeight || img.height;
          if (!naturalW || !naturalH) {
            resolve(null);
            return;
          }
          const maxDim = 720;
          const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
          const targetW = Math.max(1, Math.round(naturalW * scale));
          const targetH = Math.max(1, Math.round(naturalH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.fillStyle = '#FAF7F2';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          resolve({
            dataUrl: canvas.toDataURL('image/jpeg', 0.82),
            aspectRatio: targetW / targetH,
            title: sanitizePdfText(photo.title),
            caption: sanitizePdfText(photo.caption)
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Carga y redimensiona de forma segura una foto vía fetch CORS con respaldo al proxy autenticado del backend.
 * Si falla por red, offline, timeout o CORS, retorna null silenciosamente sin interrumpir el PDF.
 */
async function loadPhotoThumbnail(
  photo: TripPhoto,
  tripId: string,
  timeoutMs = 5000
): Promise<LoadedPhotoThumbnail | null> {
  if (!photo?.url || typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  // 1) Intento directo CORS
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(photo.url, {
        mode: photo.url.startsWith('blob:') || photo.url.startsWith('data:') ? 'same-origin' : 'cors',
        cache: 'no-store',
        signal: controller.signal
      });
      if (res.ok) {
        const blob = await res.blob();
        if (blob.size > 0) {
          const thumb = await blobToJpegThumbnail(blob, photo);
          if (thumb) return thumb;
        }
      }
    } finally {
      window.clearTimeout(timer);
    }
  } catch {
    /* continuar con respaldo autenticado del backend */
  }

  // 2) Respaldo vía proxy autenticado (/api/trips/{tripId}/photos/{photoId}/content)
  if (tripId && photo.id) {
    try {
      const blob = await api.fetchTripPhotoBlob(tripId, photo.id);
      if (blob.size > 0) {
        return await blobToJpegThumbnail(blob, photo);
      }
    } catch {
      /* omitir silenciosamente */
    }
  }

  return null;
}

/** Dibuja una estrella de 5 puntas vectorial para la calificación (sin problemas de fuente Unicode). */
function drawVectorStar(
  doc: jsPDF,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  filled: boolean
) {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const angle = (-Math.PI / 2) + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
  }
  const lines: Array<[number, number]> = [];
  for (let i = 1; i < pts.length; i++) {
    lines.push([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]);
  }
  if (filled) {
    doc.setFillColor(...COLORS.gold);
    doc.setDrawColor(...COLORS.gold);
    doc.setLineWidth(0.2);
    doc.lines(lines, pts[0][0], pts[0][1], [1, 1], 'FD', true);
  } else {
    doc.setDrawColor(...COLORS.goldLight);
    doc.setLineWidth(0.25);
    doc.lines(lines, pts[0][0], pts[0][1], [1, 1], 'S', true);
  }
}

export async function downloadVisitPdf({
  municipality,
  trip,
  visitNumber,
  totalExpensesCop,
  weatherData = null,
  suggestedThermalFloor = null
}: VisitPdfParams): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const muniName = sanitizePdfText(municipality.name) || 'Municipio';
  const deptName = sanitizePdfText(municipality.departmentName) || 'Colombia';
  const travelersCount = Math.max(1, Math.round(trip.travelersCount || 1));

  // Cargar hasta 6 miniaturas fotográficas en paralelo sin bloquear si fallan
  const rawPhotos = (trip.photos || []).slice(0, 6);
  const loadedPhotos = (
    await Promise.all(rawPhotos.map((photo) => loadPhotoThumbnail(photo, trip.id)))
  ).filter((item): item is LoadedPhotoThumbnail => item !== null);

  const paintPaperBackdrop = () => {
    doc.setFillColor(...COLORS.paperBg);
    doc.rect(0, 0, PAGE_W, PAGE_H, 'F');
  };

  let cursorY = 0;

  const addContinuationPage = () => {
    doc.addPage();
    paintPaperBackdrop();
    // Cabecera discreta en páginas siguientes
    doc.setFillColor(...COLORS.burgundy);
    doc.rect(0, 0, PAGE_W, 11, 'F');
    doc.setDrawColor(...COLORS.gold);
    doc.setLineWidth(0.5);
    doc.line(0, 11, PAGE_W, 11);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.goldLight);
    doc.text('PASAPORTE DE VIAJES · COLOMBIA', MARGIN_X, 7);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(244, 239, 230);
    doc.text(`${muniName}, ${deptName} · Visita ${visitNumber}`, PAGE_W - MARGIN_X, 7, {
      align: 'right'
    });

    cursorY = 19;
  };

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > FOOTER_SAFE_Y) {
      addContinuationPage();
    }
  };

  // ════════════════════════════════════════════════════════════════
  // PÁGINA 1: FONDO DE PAPEL + ENCABEZADO ESTILO PASAPORTE
  // ════════════════════════════════════════════════════════════════
  paintPaperBackdrop();

  const headerHeight = 42;
  doc.setFillColor(...COLORS.burgundy);
  doc.rect(0, 0, PAGE_W, headerHeight, 'F');

  // Líneas doradas finas estilo portada oficial de pasaporte
  doc.setDrawColor(...COLORS.gold);
  doc.setLineWidth(0.75);
  doc.line(0, headerHeight, PAGE_W, headerHeight);
  doc.setLineWidth(0.25);
  doc.line(MARGIN_X, 6.5, PAGE_W - MARGIN_X, 6.5);

  // Eyebrow superior
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.goldLight);
  doc.text('PASAPORTE DE VIAJES · BITÁCORA DE VISITA', MARGIN_X, 12);

  // Nombre del municipio y departamento
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(250, 247, 242);
  const titleLines = doc.splitTextToSize(muniName, CONTENT_W - 44);
  doc.text(titleLines[0] || muniName, MARGIN_X, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(232, 220, 200);
  doc.text(`${deptName} · Visita #${visitNumber}`, MARGIN_X, 28.5);

  // Rango de fechas en la franja inferior del encabezado
  const dateRangeLabel = trip.endDate
    ? `${sanitizePdfText(trip.tripDate)}  -  ${sanitizePdfText(trip.endDate)}`
    : sanitizePdfText(trip.tripDate);
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.goldLight);
  doc.text(`Fechas: ${dateRangeLabel}`, MARGIN_X, 36);

  // Calificación con estrellas vectoriales a la derecha del encabezado
  const ratingValue = Math.max(0, Math.min(5, Math.round(trip.rating || 0)));
  const ratingBoxW = 38;
  const ratingBoxX = PAGE_W - MARGIN_X - ratingBoxW;
  const ratingBoxY = 14;
  doc.setDrawColor(...COLORS.gold);
  doc.setLineWidth(0.35);
  doc.roundedRect(ratingBoxX, ratingBoxY, ratingBoxW, 20, 3, 3, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...COLORS.goldLight);
  doc.text('CALIFICACIÓN', ratingBoxX + ratingBoxW / 2, ratingBoxY + 5.5, { align: 'center' });

  const starStartX = ratingBoxX + 6.5;
  for (let i = 0; i < 5; i++) {
    drawVectorStar(doc, starStartX + i * 6.2, ratingBoxY + 11.2, 2.2, 0.95, i < ratingValue);
  }

  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(250, 247, 242);
  doc.text(`${ratingValue} / 5`, ratingBoxX + ratingBoxW / 2, ratingBoxY + 17.5, {
    align: 'center'
  });

  cursorY = headerHeight + 8;

  // ════════════════════════════════════════════════════════════════
  // FICHA RÁPIDA DE LA VISITA
  // ════════════════════════════════════════════════════════════════
  const activeFloor = trip.climateFeeling || suggestedThermalFloor || municipality.thermalFloor || '';
  const floorLabel = sanitizePdfText(getThermalFloorLabel(activeFloor)) || 'No definido';
  const tempMean = weatherData
    ? Math.round(weatherData.tempMean)
    : typeof trip.weatherAvgTempC === 'number' && Number.isFinite(trip.weatherAvgTempC)
      ? Math.round(trip.weatherAvgTempC)
      : null;
  const weatherCond = sanitizePdfText(weatherData?.description || trip.weatherCondition || '');
  const climateSummary = [
    tempMean !== null ? `${tempMean}°C` : null,
    weatherCond || null,
    floorLabel !== 'No definido' ? floorLabel : null
  ]
    .filter(Boolean)
    .join(' · ');

  const companionsText =
    trip.companions && trip.companions.length > 0
      ? sanitizePdfText(trip.companions.join(', '))
      : 'Sin nombres registrados';
  const tagsText =
    trip.tags && trip.tags.length > 0
      ? sanitizePdfText(trip.tags.map((t) => t.name).join(' · '))
      : 'Sin etiquetas';
  const accommodationText = sanitizePdfText(trip.accommodation) || 'No registrado';
  const peopleText = `${travelersCount} ${travelersCount === 1 ? 'persona' : 'personas'}`;

  const factPairs: Array<{ label: string; value: string }> = [
    { label: 'VIAJEROS', value: peopleText },
    { label: 'COMPAÑEROS DE VIAJE', value: companionsText },
    { label: 'HOSPEDAJE', value: accommodationText },
    { label: 'PISO TÉRMICO Y CLIMA', value: climateSummary || 'No registrado' },
    { label: 'ETIQUETAS DEL VIAJE', value: tagsText },
    {
      label: 'TOTAL INVERTIDO',
      value:
        travelersCount > 1 && totalExpensesCop > 0
          ? `${formatCop(totalExpensesCop)} (~${formatCop(totalExpensesCop / travelersCount)}/pers.)`
          : formatCop(totalExpensesCop)
    }
  ];

  // Calcular altura exacta de la ficha rápida (2 columnas x 3 filas)
  const colGap = 6;
  const colW = (CONTENT_W - 10 - colGap) / 2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  const factRows: Array<{ left: { label: string; lines: string[] }; right: { label: string; lines: string[] }; rowH: number }> = [];
  let cardContentH = 8;
  for (let i = 0; i < factPairs.length; i += 2) {
    const leftItem = factPairs[i];
    const rightItem = factPairs[i + 1];
    const leftLines = doc.splitTextToSize(leftItem.value, colW);
    const rightLines = doc.splitTextToSize(rightItem.value, colW);
    const maxLines = Math.max(leftLines.length, rightLines.length);
    const rowH = 5 + maxLines * 4.3 + 2.5;
    factRows.push({
      left: { label: leftItem.label, lines: leftLines },
      right: { label: rightItem.label, lines: rightLines },
      rowH
    });
    cardContentH += rowH;
  }

  ensureSpace(cardContentH + 6);

  doc.setFillColor(...COLORS.cardBg);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.35);
  doc.roundedRect(MARGIN_X, cursorY, CONTENT_W, cardContentH, 3, 3, 'FD');

  // Título interno de la ficha
  let fy = cursorY + 6;
  const leftX = MARGIN_X + 5;
  const rightX = MARGIN_X + 5 + colW + colGap;

  for (const row of factRows) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.burgundySoft);
    doc.text(row.left.label, leftX, fy);
    doc.text(row.right.label, rightX, fy);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.inkPrimary);
    doc.text(row.left.lines, leftX, fy + 4.3);
    doc.text(row.right.lines, rightX, fy + 4.3);

    fy += row.rowH;
  }

  cursorY += cardContentH + 8;

  // ════════════════════════════════════════════════════════════════
  // HELPER DE SECCIONES EDITORIALES CON SALTO DE PÁGINA AUTOMÁTICO
  // ════════════════════════════════════════════════════════════════
  const drawSectionHeader = (title: string) => {
    ensureSpace(14);
    doc.setFillColor(...COLORS.burgundy);
    doc.rect(MARGIN_X, cursorY - 3.6, 2.2, 5.2, 'F');
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...COLORS.burgundy);
    doc.text(title, MARGIN_X + 5, cursorY);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);
    doc.line(MARGIN_X, cursorY + 2.2, PAGE_W - MARGIN_X, cursorY + 2.2);
    cursorY += 7.5;
  };

  const drawParagraph = (text: string, options?: { muted?: boolean; boldPrefix?: string }) => {
    const clean = sanitizePdfText(text);
    const full = options?.boldPrefix ? `${options.boldPrefix} ${clean}` : clean;
    if (!full) return;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...(options?.muted ? COLORS.inkMuted : COLORS.inkPrimary));

    const lines: string[] = doc.splitTextToSize(full, CONTENT_W);
    const lineHeight = 4.7;
    for (const line of lines) {
      ensureSpace(lineHeight + 1.5);
      doc.text(line, MARGIN_X, cursorY);
      cursorY += lineHeight;
    }
    cursorY += 2.2;
  };

  // ════════════════════════════════════════════════════════════════
  // 1) RUTA, TRANSPORTE Y CLIMA
  // ════════════════════════════════════════════════════════════════
  drawSectionHeader('Ruta, transporte y clima');

  const transportMode = sanitizePdfText(trip.transport?.transportMode || trip.transportMode || '');
  const roadCondition = sanitizePdfText(trip.transport?.roadCondition || trip.roadCondition || '');
  const tollCount = trip.transport?.tollCount ?? trip.tollCount ?? 0;
  const transportNotes = sanitizePdfText(trip.transport?.notes ?? trip.transportNotes ?? '');
  const climateNotes = sanitizePdfText(trip.climateNotes);

  const routeMeta = [
    transportMode ? `Medio: ${transportMode}` : null,
    roadCondition ? `Estado de la vía: ${roadCondition}` : null,
    `Peajes: ${tollCount}`
  ]
    .filter(Boolean)
    .join('   |   ');

  drawParagraph(routeMeta);
  if (transportNotes) {
    drawParagraph(transportNotes, { boldPrefix: 'Notas de ruta:' });
  }
  if (climateNotes) {
    drawParagraph(climateNotes, { boldPrefix: 'Percepción del clima:' });
  }
  if (!transportMode && !roadCondition && !transportNotes && !climateNotes && !climateSummary) {
    drawParagraph('No se registraron detalles adicionales de ruta o clima.', { muted: true });
  }
  cursorY += 2;

  // ════════════════════════════════════════════════════════════════
  // 2) GASTRONOMÍA
  // ════════════════════════════════════════════════════════════════
  drawSectionHeader('Gastronomía');
  const favDish = sanitizePdfText(trip.favoriteDish);
  const foodReview = sanitizePdfText(trip.foodReview);

  if (favDish) {
    drawParagraph(favDish, { boldPrefix: 'Plato destacado:' });
  }
  if (foodReview) {
    drawParagraph(foodReview);
  }
  if (!favDish && !foodReview) {
    drawParagraph('Sin registros gastronómicos en esta visita.', { muted: true });
  }
  cursorY += 2;

  // ════════════════════════════════════════════════════════════════
  // 3) ANÉCDOTAS E HISTORIA DEL VIAJE
  // ════════════════════════════════════════════════════════════════
  drawSectionHeader('Anécdotas e historia del viaje');
  const summaryText = sanitizePdfText(trip.summary);
  if (summaryText) {
    drawParagraph(summaryText);
  } else {
    drawParagraph('No se registraron anécdotas en esta visita.', { muted: true });
  }
  cursorY += 2;

  // ════════════════════════════════════════════════════════════════
  // 4) RECOMENDACIONES ("NO OLVIDAR")
  // ════════════════════════════════════════════════════════════════
  drawSectionHeader('Recomendaciones · No olvidar');
  const notesText = sanitizePdfText(trip.doNotForgetNotes);
  if (notesText) {
    drawParagraph(notesText);
  } else {
    drawParagraph('Sin recomendaciones pendientes para próximas visitas.', { muted: true });
  }
  cursorY += 2;

  // ════════════════════════════════════════════════════════════════
  // 5) RESUMEN FINANCIERO Y TABLA DE GASTOS
  // ════════════════════════════════════════════════════════════════
  drawSectionHeader('Resumen financiero y tabla de gastos');

  const meaningfulExpenses = (trip.expenses || []).filter(
    (e) => (Number(e.amountCop) || 0) > 0 || (e.notes || '').trim().length > 0
  );

  const colCatW = 42;
  const colAmountW = 38;
  const colDescW = CONTENT_W - colCatW - colAmountW;

  const drawExpensesTableHeader = () => {
    ensureSpace(12);
    doc.setFillColor(...COLORS.burgundy);
    doc.rect(MARGIN_X, cursorY, CONTENT_W, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(250, 247, 242);
    doc.text('CATEGORÍA', MARGIN_X + 3, cursorY + 5.3);
    doc.text('DESCRIPCIÓN', MARGIN_X + colCatW + 3, cursorY + 5.3);
    doc.text('MONTO (COP)', PAGE_W - MARGIN_X - 3, cursorY + 5.3, { align: 'right' });
    cursorY += 8;
  };

  if (meaningfulExpenses.length === 0) {
    drawParagraph('No se registraron gastos detallados para esta visita.', { muted: true });
  } else {
    drawExpensesTableHeader();

    meaningfulExpenses.forEach((exp, idx) => {
      const catLabel = sanitizePdfText(
        isTransportCategory(exp.category)
          ? 'Transporte'
          : normalizeCategory(exp.category || 'Otros')
      );
      const descLabel = sanitizePdfText(exp.notes) || '-';
      const amountLabel = formatCop(Number(exp.amountCop) || 0);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      const catLines: string[] = doc.splitTextToSize(catLabel, colCatW - 5);
      const descLines: string[] = doc.splitTextToSize(descLabel, colDescW - 5);
      const lineCount = Math.max(catLines.length, descLines.length);
      const rowH = Math.max(7.5, lineCount * 4.2 + 3.2);

      if (cursorY + rowH > FOOTER_SAFE_Y) {
        addContinuationPage();
        drawExpensesTableHeader();
      }

      if (idx % 2 === 1) {
        doc.setFillColor(...COLORS.rowAlt);
        doc.rect(MARGIN_X, cursorY, CONTENT_W, rowH, 'F');
      } else {
        doc.setFillColor(...COLORS.white);
        doc.rect(MARGIN_X, cursorY, CONTENT_W, rowH, 'F');
      }

      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.2);
      doc.line(MARGIN_X, cursorY + rowH, PAGE_W - MARGIN_X, cursorY + rowH);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...COLORS.inkPrimary);
      doc.text(catLines, MARGIN_X + 3, cursorY + 4.8);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...COLORS.inkSecondary);
      doc.text(descLines, MARGIN_X + colCatW + 3, cursorY + 4.8);

      doc.setFont('courier', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...COLORS.inkPrimary);
      doc.text(amountLabel, PAGE_W - MARGIN_X - 3, cursorY + 4.8, { align: 'right' });

      cursorY += rowH;
    });
  }

  // Fila de Total invertido (+ promedio por persona si travelersCount > 1)
  const hasPerPerson = travelersCount > 1 && totalExpensesCop > 0;
  const totalBoxH = hasPerPerson ? 15.5 : 9.5;
  ensureSpace(totalBoxH + 6);

  doc.setFillColor(...COLORS.cardBg);
  doc.setDrawColor(...COLORS.gold);
  doc.setLineWidth(0.45);
  doc.rect(MARGIN_X, cursorY, CONTENT_W, totalBoxH, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.burgundy);
  doc.text('TOTAL INVERTIDO', MARGIN_X + 3.5, cursorY + 6.2);

  doc.setFont('courier', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.burgundy);
  doc.text(formatCop(totalExpensesCop), PAGE_W - MARGIN_X - 3.5, cursorY + 6.2, {
    align: 'right'
  });

  if (hasPerPerson) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...COLORS.inkSecondary);
    doc.text(
      `Promedio por persona (${travelersCount} personas)`,
      MARGIN_X + 3.5,
      cursorY + 12.2
    );
    doc.setFont('courier', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.burgundySoft);
    doc.text(
      `${formatCop(totalExpensesCop / travelersCount)} / pers.`,
      PAGE_W - MARGIN_X - 3.5,
      cursorY + 12.2,
      { align: 'right' }
    );
  }

  cursorY += totalBoxH + 8;

  // ════════════════════════════════════════════════════════════════
  // 6) RECUERDOS FOTOGRÁFICOS (OPCIONAL SEGURO — HASTA 6 MINIATURAS)
  // ════════════════════════════════════════════════════════════════
  if (loadedPhotos.length > 0) {
    drawSectionHeader(`Recuerdos fotográficos (${loadedPhotos.length})`);

    const photoGap = 6;
    const photoCardW = (CONTENT_W - photoGap) / 2;
    const photoFrameH = 48;

    for (let i = 0; i < loadedPhotos.length; i += 2) {
      const pair = loadedPhotos.slice(i, i + 2);

      // Calcular altura del texto debajo de cada foto en la fila
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const captionMeta = pair.map((item) => {
        const titleLines = item.title ? doc.splitTextToSize(item.title, photoCardW - 6).slice(0, 1) : [];
        const capLines = item.caption ? doc.splitTextToSize(item.caption, photoCardW - 6).slice(0, 2) : [];
        const textH = (titleLines.length > 0 ? 4.5 : 0) + capLines.length * 3.8 + 4;
        return { item, titleLines, capLines, textH };
      });
      const rowTextH = Math.max(...captionMeta.map((m) => m.textH), 6);
      const cardH = photoFrameH + rowTextH + 4;

      ensureSpace(cardH + 5);

      captionMeta.forEach((meta, colIdx) => {
        const x = MARGIN_X + colIdx * (photoCardW + photoGap);
        const y = cursorY;

        // Tarjeta estilo postal de pasaporte
        doc.setFillColor(...COLORS.white);
        doc.setDrawColor(...COLORS.border);
        doc.setLineWidth(0.3);
        doc.roundedRect(x, y, photoCardW, cardH, 2.5, 2.5, 'FD');

        // Imagen centrada respetando relación de aspecto dentro del marco
        const innerPad = 2.5;
        const maxImgW = photoCardW - innerPad * 2;
        const maxImgH = photoFrameH - innerPad;
        let drawW = maxImgW;
        let drawH = drawW / meta.item.aspectRatio;
        if (drawH > maxImgH) {
          drawH = maxImgH;
          drawW = drawH * meta.item.aspectRatio;
        }
        const imgX = x + (photoCardW - drawW) / 2;
        const imgY = y + innerPad + (maxImgH - drawH) / 2;

        doc.setFillColor(...COLORS.cardBg);
        doc.rect(x + innerPad, y + innerPad, maxImgW, maxImgH, 'F');
        try {
          doc.addImage(meta.item.dataUrl, 'JPEG', imgX, imgY, drawW, drawH, undefined, 'FAST');
        } catch {
          /* si jsPDF rechaza una imagen corrupta, seguimos con el resto */
        }

        let textY = y + photoFrameH + 4;
        if (meta.titleLines.length > 0) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.2);
          doc.setTextColor(...COLORS.inkPrimary);
          doc.text(meta.titleLines, x + 3, textY);
          textY += 4.2;
        }
        if (meta.capLines.length > 0) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.6);
          doc.setTextColor(...COLORS.inkMuted);
          doc.text(meta.capLines, x + 3, textY);
        } else if (meta.titleLines.length === 0) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(7.5);
          doc.setTextColor(...COLORS.inkMuted);
          doc.text(`Recuerdo de ${muniName}`, x + 3, textY);
        }
      });

      cursorY += cardH + 5;
    }
  }

  // ════════════════════════════════════════════════════════════════
  // PIE DE PÁGINA EN TODAS LAS PÁGINAS (Numeración + Fecha)
  // ════════════════════════════════════════════════════════════════
  const totalPages = doc.getNumberOfPages();
  const generatedLabel = sanitizePdfText(
    new Intl.DateTimeFormat('es-CO', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date())
  );

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);
    doc.line(MARGIN_X, PAGE_H - 13, PAGE_W - MARGIN_X, PAGE_H - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.inkMuted);
    doc.text(
      `Pasaporte de Viajes Colombia · Generado el ${generatedLabel}`,
      MARGIN_X,
      PAGE_H - 8.5
    );

    doc.setFont('courier', 'normal');
    doc.setFontSize(7.5);
    doc.text(`Página ${page} de ${totalPages}`, PAGE_W - MARGIN_X, PAGE_H - 8.5, {
      align: 'right'
    });
  }

  // Descarga directa sin window.open ni window.print
  const fileName = `Pasaporte_${slugifyMunicipality(municipality.name)}_${toFilenameDate(
    trip.tripDate
  )}.pdf`;
  doc.save(fileName);
}
