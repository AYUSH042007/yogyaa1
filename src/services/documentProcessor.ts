/**
 * @file documentProcessor.ts
 * Client-side document validator, converter & compressor (without cropping).
 * - Accepts ONLY PDF, JPG, JPEG, or PNG files <= 2 MB.
 * - Converts directly (preserving full frame, zero cropping) to JPEG <= 250 KB (targeting <= 200-250 KB).
 */

import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export const MAX_INPUT_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const TARGET_JPEG_BYTES = 200 * 1024; // 200 KB ideal target
export const MAX_JPEG_BYTES = 250 * 1024; // 250 KB hard ceiling

export const ACCEPTED_DOCUMENT_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png'
]);

const ACCEPTED_EXT_REGEX = /\.(pdf|jpe?g|png)$/i;

export interface ProcessedDocumentResult {
  jpegBlob: Blob;
  jpegDataUrl: string;
  sizeBytes: number;
  sizeKB: number;
  width: number;
  height: number;
  originalFileName: string;
  originalMimeType: string;
}

export interface FileValidationResult {
  valid: boolean;
  kind?: 'pdf' | 'image';
  error?: string;
}

export function isPdfDocumentFile(file: { name: string; type: string }): boolean {
  const mime = (file.type || '').toLowerCase().trim();
  if (mime === 'application/pdf') return true;
  if ((!mime || mime === 'application/octet-stream') && /\.pdf$/i.test(file.name)) return true;
  return false;
}

export function isAllowedRasterImageFile(file: { name: string; type: string }): boolean {
  const mime = (file.type || '').toLowerCase().trim();
  if (mime === 'image/jpeg' || mime === 'image/jpg' || mime === 'image/png') return true;
  if ((!mime || mime === 'application/octet-stream') && /\.(jpe?g|png)$/i.test(file.name)) return true;
  return false;
}

/**
 * Validates input file format (PDF, JPG, JPEG, PNG only) and size (<= 2 MB).
 */
export function validateUploadableDocumentFile(file: {
  name: string;
  type: string;
  size: number;
}): FileValidationResult {
  const mime = (file.type || '').toLowerCase().trim();

  if (file.size <= 0) {
    return { valid: false, error: 'The selected file is empty. Please choose a valid PDF, JPG, JPEG, or PNG file.' };
  }

  if (file.size > MAX_INPUT_FILE_BYTES) {
    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      error: `File size is ${sizeMB} MB. Please upload a file of 2 MB or less.`
    };
  }

  if (isPdfDocumentFile(file)) {
    return { valid: true, kind: 'pdf' };
  }

  if (isAllowedRasterImageFile(file)) {
    return { valid: true, kind: 'image' };
  }

  // Fallback guard if a file has an unsupported mime or extension
  if (mime && !ACCEPTED_DOCUMENT_MIME_TYPES.has(mime)) {
    return {
      valid: false,
      error: 'Unsupported file format. Only PDF, JPG, JPEG, and PNG files are allowed.'
    };
  }

  if (!ACCEPTED_EXT_REGEX.test(file.name)) {
    return {
      valid: false,
      error: 'Unsupported file format. Only PDF, JPG, JPEG, and PNG files are allowed.'
    };
  }

  return { valid: false, error: 'Only PDF, JPG, JPEG, and PNG files are allowed.' };
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode canvas to JPEG'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      quality
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert JPEG blob to Data URL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

async function renderPdfFirstPageToCanvas(file: File): Promise<HTMLCanvasElement> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(1);

  const baseViewport = page.getViewport({ scale: 1 });
  const targetMaxDim = 1600;
  const scale = Math.min(2.2, Math.max(1.0, targetMaxDim / Math.max(baseViewport.width, baseViewport.height)));
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  return canvas;
}

async function renderImageToCanvas(file: File): Promise<HTMLCanvasElement> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode uploaded image file'));
      el.src = objectUrl;
    });

    const naturalW = img.naturalWidth || 800;
    const naturalH = img.naturalHeight || 600;
    const maxDim = 1800;
    // Preserve full aspect ratio without any cropping
    const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
    const width = Math.max(1, Math.round(naturalW * scale));
    const height = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    // White background so transparent PNGs convert cleanly to JPEG without cropping
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function resizeCanvasProportionally(source: HTMLCanvasElement, factor: number): HTMLCanvasElement {
  const target = document.createElement('canvas');
  target.width = Math.max(240, Math.round(source.width * factor));
  target.height = Math.max(240, Math.round(source.height * factor));
  const ctx = target.getContext('2d');
  if (!ctx) return source;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, target.width, target.height);
  ctx.drawImage(source, 0, 0, target.width, target.height);
  return target;
}

/**
 * Converts a PDF, JPG, JPEG, or PNG file (<= 2 MB) directly to a JPEG under 200-250 KB
 * without any cropping (full frame & aspect ratio preserved).
 */
export async function processDocumentToJpeg(file: File): Promise<ProcessedDocumentResult> {
  const validation = validateUploadableDocumentFile(file);
  if (!validation.valid || !validation.kind) {
    throw new Error(validation.error || 'Only PDF, JPG, JPEG, or PNG files up to 2 MB are allowed.');
  }

  let canvas =
    validation.kind === 'pdf'
      ? await renderPdfFirstPageToCanvas(file)
      : await renderImageToCanvas(file);

  const qualitySteps = [0.88, 0.78, 0.68, 0.58, 0.48, 0.38];
  let bestBlob: Blob | null = null;
  let finalWidth = canvas.width;
  let finalHeight = canvas.height;

  for (let pass = 0; pass < 6; pass++) {
    for (const q of qualitySteps) {
      const blob = await canvasToBlob(canvas, q);
      bestBlob = blob;
      finalWidth = canvas.width;
      finalHeight = canvas.height;
      // Accept once within <= 250 KB (ideally <= 200 KB at higher passes, never exceeding 250 KB)
      if (blob.size <= TARGET_JPEG_BYTES || (blob.size <= MAX_JPEG_BYTES && q >= 0.58)) {
        const jpegDataUrl = await blobToDataUrl(blob);
        return {
          jpegBlob: blob,
          jpegDataUrl,
          sizeBytes: blob.size,
          sizeKB: Number((blob.size / 1024).toFixed(1)),
          width: finalWidth,
          height: finalHeight,
          originalFileName: file.name,
          originalMimeType: file.type || (validation.kind === 'pdf' ? 'application/pdf' : 'image/jpeg')
        };
      }
    }
    if (bestBlob && bestBlob.size <= MAX_JPEG_BYTES) {
      const jpegDataUrl = await blobToDataUrl(bestBlob);
      return {
        jpegBlob: bestBlob,
        jpegDataUrl,
        sizeBytes: bestBlob.size,
        sizeKB: Number((bestBlob.size / 1024).toFixed(1)),
        width: finalWidth,
        height: finalHeight,
        originalFileName: file.name,
        originalMimeType: file.type || (validation.kind === 'pdf' ? 'application/pdf' : 'image/jpeg')
      };
    }
    canvas = resizeCanvasProportionally(canvas, 0.78);
  }

  const tinyBlob = await canvasToBlob(canvas, 0.32);
  const chosenBlob = bestBlob && bestBlob.size < tinyBlob.size ? bestBlob : tinyBlob;
  if (chosenBlob.size > MAX_JPEG_BYTES) {
    throw new Error('Could not compress document under 250 KB. Please upload a clearer PDF, JPG, or PNG file.');
  }
  const jpegDataUrl = await blobToDataUrl(chosenBlob);
  return {
    jpegBlob: chosenBlob,
    jpegDataUrl,
    sizeBytes: chosenBlob.size,
    sizeKB: Number((chosenBlob.size / 1024).toFixed(1)),
    width: canvas.width,
    height: canvas.height,
    originalFileName: file.name,
    originalMimeType: file.type || (validation.kind === 'pdf' ? 'application/pdf' : 'image/jpeg')
  };
}
