import type { Municipality, TripEntry } from '../types';
import * as api from '../services/api';

export interface StoryCardParams {
  municipality: Municipality;
  trip: TripEntry;
  totalExpensesCop: number;
  photoUrl?: string | null;
  photoId?: string | null;
}

const STORY_W = 1080;
const STORY_H = 1920;

const MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_EN = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function formatCop(val: number): string {
  const rounded = Math.max(0, Math.round(Number(val) || 0));
  return `$ ${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(rounded)} COP`;
}

function slugify(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean || 'Viaje';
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

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

async function decodeBlobToImage(blob: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => {
        try {
          bitmap.close();
        } catch {
          /* ignorar */
        }
      }
    };
  }

  const objectUrl = URL.createObjectURL(blob);
  return await new Promise<DecodedImage>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl)
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo decodificar la imagen.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Carga la foto en modo CORS (cache: 'no-store') y, si falla por políticas CORS de S3,
 * recurre automáticamente al proxy autenticado del backend GET /api/trips/{tripId}/photos/{photoId}/content.
 */
async function loadStoryPhotoSafely(
  photoUrl?: string | null,
  tripId?: string,
  photoId?: string | null
): Promise<DecodedImage | null> {
  // 1) Intento directo vía fetch CORS (evita Tainted Canvas)
  if (photoUrl) {
    try {
      const res = await fetch(photoUrl, {
        mode: photoUrl.startsWith('blob:') || photoUrl.startsWith('data:') ? 'same-origin' : 'cors',
        cache: 'no-store'
      });
      if (res.ok) {
        const blob = await res.blob();
        if (blob.size > 0 && (!blob.type || blob.type.startsWith('image/'))) {
          return await decodeBlobToImage(blob);
        }
      }
    } catch {
      /* si S3 rechaza CORS o falla la red, pasamos al proxy autenticado */
    }
  }

  // 2) Respaldo definitivo vía proxy autenticado en el backend (.NET 10 -> S3/Local)
  if (tripId && photoId) {
    try {
      const blob = await api.fetchTripPhotoBlob(tripId, photoId);
      if (blob.size > 0) {
        return await decodeBlobToImage(blob);
      }
    } catch {
      /* si tampoco responde (ej. offline), usamos el fondo cartográfico vinotinto */
    }
  }

  return null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;

    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
        if (lines.length >= maxLines) break;
      }
    }
    if (lines.length < maxLines) {
      lines.push(current);
    }
    if (lines.length >= maxLines) break;
  }

  if (lines.length === maxLines) {
    const originalClean = text.replace(/\s+/g, ' ').trim();
    const joined = lines.join(' ');
    if (joined.length < originalClean.length) {
      let last = lines[maxLines - 1];
      while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
        last = last.slice(0, -1).trimEnd();
      }
      lines[maxLines - 1] = `${last}…`;
    }
  }

  return lines;
}

/** Fondo editorial de pasaporte vinotinto + grilla cartográfica cuando no hay foto disponible. */
function drawPassportFallbackBackdrop(ctx: CanvasRenderingContext2D) {
  const baseGrad = ctx.createLinearGradient(0, 0, STORY_W, STORY_H);
  baseGrad.addColorStop(0, '#3D111E');
  baseGrad.addColorStop(0.5, '#2A0B15');
  baseGrad.addColorStop(1, '#17060C');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  // Halo dorado cálido centrado
  const glow = ctx.createRadialGradient(STORY_W * 0.5, STORY_H * 0.42, 40, STORY_W * 0.5, STORY_H * 0.42, 620);
  glow.addColorStop(0, 'rgba(212, 175, 55, 0.16)');
  glow.addColorStop(0.6, 'rgba(239, 163, 181, 0.06)');
  glow.addColorStop(1, 'rgba(23, 6, 12, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  // Retícula cartográfica sutil
  ctx.save();
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.08)';
  ctx.lineWidth = 1.5;
  for (let x = 120; x < STORY_W; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, STORY_H);
    ctx.stroke();
  }
  for (let y = 160; y < STORY_H; y += 160) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(STORY_W, y);
    ctx.stroke();
  }

  // Rosa de los vientos / sello cartográfico decorativo en el centro superior
  const cx = STORY_W / 2;
  const cy = STORY_H * 0.41;
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.22)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 12]);
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 185, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, cy - 275);
  ctx.lineTo(cx + 22, cy - 22);
  ctx.lineTo(cx + 275, cy);
  ctx.lineTo(cx + 22, cy + 22);
  ctx.lineTo(cx, cy + 275);
  ctx.lineTo(cx - 22, cy + 22);
  ctx.lineTo(cx - 275, cy);
  ctx.lineTo(cx - 22, cy - 22);
  ctx.closePath();
  ctx.fillStyle = 'rgba(212, 175, 55, 0.08)';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export async function downloadStoryCardPng({
  municipality,
  trip,
  totalExpensesCop,
  photoUrl,
  photoId
}: StoryCardParams): Promise<void> {
  if (typeof document === 'undefined') {
    throw new Error('La exportación solo está disponible en el navegador.');
  }

  // Esperamos las fuentes cargadas (Marcellus, IBM Plex Mono, Plus Jakarta Sans)
  try {
    await document.fonts?.ready;
  } catch {
    /* continuar con fallback serif/sans/mono */
  }

  const canvas = document.createElement('canvas');
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el lienzo Canvas 2D.');
  }

  const decoded = await loadStoryPhotoSafely(photoUrl, trip.id, photoId);

  try {
    // 1) FONDO: Foto en modo cover centrado + degradado cálido, o respaldo pasaporte vinotinto
    if (decoded && decoded.width > 0 && decoded.height > 0) {
      ctx.fillStyle = '#140C0F';
      ctx.fillRect(0, 0, STORY_W, STORY_H);

      const scale = Math.max(STORY_W / decoded.width, STORY_H / decoded.height);
      const drawW = decoded.width * scale;
      const drawH = decoded.height * scale;
      const offsetX = (STORY_W - drawW) / 2;
      const offsetY = (STORY_H - drawH) / 2;

      ctx.save();
      ctx.drawImage(decoded.source, offsetX, offsetY, drawW, drawH);
      ctx.restore();

      // Veladura cálida superior para la cabecera
      const topScrim = ctx.createLinearGradient(0, 0, 0, 440);
      topScrim.addColorStop(0, 'rgba(22, 10, 14, 0.72)');
      topScrim.addColorStop(0.55, 'rgba(22, 10, 14, 0.28)');
      topScrim.addColorStop(1, 'rgba(22, 10, 14, 0)');
      ctx.fillStyle = topScrim;
      ctx.fillRect(0, 0, STORY_W, 440);

      // Degradado oscuro cálido inferior para 100% de legibilidad editorial
      const bottomScrim = ctx.createLinearGradient(0, STORY_H * 0.42, 0, STORY_H);
      bottomScrim.addColorStop(0, 'rgba(24, 10, 14, 0)');
      bottomScrim.addColorStop(0.38, 'rgba(24, 10, 14, 0.48)');
      bottomScrim.addColorStop(0.72, 'rgba(22, 9, 13, 0.86)');
      bottomScrim.addColorStop(1, 'rgba(18, 7, 11, 0.96)');
      ctx.fillStyle = bottomScrim;
      ctx.fillRect(0, STORY_H * 0.42, STORY_W, STORY_H * 0.58);
    } else {
      drawPassportFallbackBackdrop(ctx);
    }

    // 2) MARCO INTERIOR SUTIL DE PASAPORTE
    ctx.save();
    ctx.strokeStyle = 'rgba(229, 193, 88, 0.24)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 42, 42, STORY_W - 84, STORY_H - 84, 34);
    ctx.stroke();
    ctx.restore();

    const padX = 88;
    const contentW = STORY_W - padX * 2;

    // 3) CABECERA SUPERIOR BIEN ESPACIADA (sin solapamiento entre badge y fecha)
    const headerY = 104;
    const badgeLabel = 'PASAPORTE COLOMBIA';
    ctx.font = '600 24px "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';
    const badgeTextW = ctx.measureText(badgeLabel).width;
    const badgePadX = 28;
    const badgeW = badgeTextW + badgePadX * 2;
    const badgeH = 58;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.strokeStyle = 'rgba(229, 193, 88, 0.38)';
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, padX, headerY, badgeW, badgeH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FAF7F2';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(badgeLabel, padX + badgePadX, headerY + badgeH / 2 + 1);

    // Fecha alineada a la derecha con amplio aire respecto al badge
    const dateLabel = trip.endDate ? `${trip.tripDate} – ${trip.endDate}` : trip.tripDate;
    ctx.font = '500 28px "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = 'rgba(250, 247, 242, 0.92)';
    ctx.textAlign = 'right';
    ctx.fillText(dateLabel, STORY_W - padX, headerY + badgeH / 2 + 1);
    ctx.restore();

    // 4) BLOQUE EDITORIAL INFERIOR (calculado de abajo hacia arriba para que siempre encaje)
    const bottomAnchorY = STORY_H - 110;
    const footerRowY = bottomAnchorY;
    const dividerY = footerRowY - 62;

    // 4a) Fila inferior: Calificación (★ X/5) a la izquierda + Total invertido a la derecha
    const ratingVal = Math.max(0, Math.min(5, Math.round(trip.rating || 0)));
    ctx.save();
    ctx.fillStyle = '#E5C158';
    drawStar(ctx, padX + 18, footerRowY - 12, 17, 7.5);
    ctx.fill();

    ctx.font = '600 34px "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#FAF7F2';
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillText(`${ratingVal}/5`, padX + 50, footerRowY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FAF7F2';
    ctx.fillText(formatCop(totalExpensesCop), STORY_W - padX, footerRowY);
    ctx.restore();

    // 4b) Línea divisoria
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 247, 242, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, dividerY);
    ctx.lineTo(STORY_W - padX, dividerY);
    ctx.stroke();
    ctx.restore();

    // 4c) Frase / anécdota entre comillas (si existe)
    let cursorTopY = dividerY - 46;
    const rawSummary = (trip.summary || '').trim();
    if (rawSummary) {
      ctx.save();
      ctx.font = '400 36px "Plus Jakarta Sans", "Nunito", system-ui, sans-serif';
      const quoteLines = wrapTextLines(ctx, `“${rawSummary}”`, contentW, 4);
      const quoteLineHeight = 52;
      const quoteBlockH = quoteLines.length * quoteLineHeight;
      const quoteStartY = cursorTopY - quoteBlockH + quoteLineHeight;

      ctx.fillStyle = 'rgba(248, 244, 237, 0.88)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      quoteLines.forEach((line, idx) => {
        ctx.fillText(line, padX, quoteStartY + idx * quoteLineHeight);
      });
      ctx.restore();

      cursorTopY = quoteStartY - quoteLineHeight - 16;
    }

    // 4d) Nombre del municipio en grande (Marcellus / serif, con salto automático)
    const muniName = (municipality.name || 'Colombia').trim();
    const titleFontSize = muniName.length > 20 ? 84 : muniName.length > 14 ? 96 : 112;
    const titleLineHeight = Math.round(titleFontSize * 1.12);

    ctx.save();
    ctx.font = `400 ${titleFontSize}px "Marcellus", Georgia, "Times New Roman", serif`;
    const titleLines = wrapTextLines(ctx, muniName, contentW, 2);
    const titleBlockH = titleLines.length * titleLineHeight;
    const titleStartY = cursorTopY - titleBlockH + titleLineHeight;

    ctx.fillStyle = '#FAF7F2';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, padX, titleStartY + idx * titleLineHeight);
    });
    ctx.restore();

    // 4e) Departamento en mayúsculas encima del nombre del municipio
    const deptY = titleStartY - titleLineHeight + 20;
    ctx.save();
    ctx.font = '600 30px "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#E5C158';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const deptLabel = (municipality.departmentName || 'COLOMBIA').toUpperCase();
    ctx.fillText(deptLabel, padX, deptY);
    ctx.restore();

    // 5) EXPORTAR PNG COMO BLOB Y DISPARAR DESCARGA CONFIABLE
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error('El navegador no pudo exportar el archivo PNG.'));
      }, 'image/png');
    });

    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `Postal_${slugify(municipality.name)}_${toFilenameDate(trip.tripDate)}.png`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  } finally {
    decoded?.cleanup();
  }
}
