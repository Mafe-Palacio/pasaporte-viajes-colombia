/**
 * Optimización de fotografías en el cliente antes de subirlas (RNF-05 / P-06):
 * - Redimensiona manteniendo relación de aspecto con lado mayor máximo de 1.600 px (sin ampliar fotos pequeñas).
 * - Recodifica en Canvas a WebP (con fallback a JPEG si el navegador no soporta WebP),
 *   lo que elimina automáticamente metadatos EXIF (incluidas coordenadas GPS) y reduce drásticamente el peso.
 * - Garantiza que el archivo resultante no supere los 5 MB definidos en RNF-05.
 */

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB (RNF-05)
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024; // Límite de lectura previa antes de comprimir
export const MAX_DIMENSION_PX = 1600; // Lado mayor máximo (P-06)
export const ALLOWED_PHOTO_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

function buildOutputFileName(originalName: string, mimeType: string): string {
  const base = originalName.replace(/\.[^/.]+$/, '').trim() || 'recuerdo';
  const ext = mimeType === 'image/webp' ? '.webp' : '.jpg';
  return `${base}${ext}`;
}

export async function optimizePhotoForUpload(file: File): Promise<File> {
  if (!ALLOWED_PHOTO_MIME_TYPES.has(file.type)) {
    throw new Error(`"${file.name}": formato no soportado (usa JPG, PNG o WebP).`);
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error(`"${file.name}": el archivo original es demasiado grande (máximo 25 MB antes de optimizar).`);
  }

  // En entornos sin DOM/Canvas (p. ej. pruebas sin navegador), validamos el límite directo de 5 MB
  if (typeof document === 'undefined') {
    if (file.size > MAX_PHOTO_BYTES) {
      throw new Error(`"${file.name}": supera el límite de 5 MB.`);
    }
    return file;
  }

  const img = await loadImageElement(file);
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) {
    throw new Error(`"${file.name}": imagen vacía o dañada.`);
  }

  const longestSide = Math.max(naturalW, naturalH);
  const scale = longestSide > MAX_DIMENSION_PX ? MAX_DIMENSION_PX / longestSide : 1;
  const targetW = Math.max(1, Math.round(naturalW * scale));
  const targetH = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    if (file.size > MAX_PHOTO_BYTES) {
      throw new Error(`"${file.name}": supera el límite de 5 MB.`);
    }
    return file;
  }

  // Dibujar en Canvas recodifica los píxeles y elimina todos los metadatos EXIF / GPS
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Intentamos WebP con degradación progresiva de calidad si aún pesa más de 5 MB
  const qualitySteps = [0.82, 0.72, 0.6];
  let bestBlob: Blob | null = null;
  let targetMime = 'image/webp';

  for (const q of qualitySteps) {
    const candidate = await canvasToBlob(canvas, 'image/webp', q);
    if (candidate && candidate.type === 'image/webp') {
      bestBlob = candidate;
      targetMime = 'image/webp';
      if (candidate.size <= MAX_PHOTO_BYTES) break;
    } else {
      // Fallback a JPEG solo si el navegador no soporta codificación WebP en Canvas
      const jpegCandidate = await canvasToBlob(canvas, 'image/jpeg', q);
      if (jpegCandidate) {
        bestBlob = jpegCandidate;
        targetMime = 'image/jpeg';
        if (jpegCandidate.size <= MAX_PHOTO_BYTES) break;
      }
    }
  }

  if (!bestBlob) {
    if (file.size > MAX_PHOTO_BYTES) {
      throw new Error(`"${file.name}": supera el límite de 5 MB.`);
    }
    return file;
  }

  if (bestBlob.size > MAX_PHOTO_BYTES) {
    throw new Error(`"${file.name}": incluso optimizada supera el límite de 5 MB.`);
  }

  return new File([bestBlob], buildOutputFileName(file.name, targetMime), {
    type: targetMime,
    lastModified: Date.now()
  });
}
