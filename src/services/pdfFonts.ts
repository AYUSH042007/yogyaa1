/**
 * @file pdfFonts.ts
 * Loads and caches embedded TTF fonts (DM Sans, Noto Sans Devanagari, Noto Sans Bengali)
 * and the Yogya header emblem for jsPDF across both browser and Node test environments.
 */

import type { jsPDF } from 'jspdf';
import type { LanguageCode } from '../types';
import { YOGYA_LOGO_SRC } from '../components/BrandLogo';

export type PdfFontWeight = 'regular' | 'medium' | 'semibold' | 'bold';

interface FontRegistrationSpec {
  file: string;
  family: string;
  style: 'normal' | 'bold';
}

const DM_SANS_SPECS: FontRegistrationSpec[] = [
  { file: 'DMSans-Regular.ttf', family: 'DMSans', style: 'normal' },
  { file: 'DMSans-Medium.ttf', family: 'DMSansMedium', style: 'normal' },
  { file: 'DMSans-SemiBold.ttf', family: 'DMSansSemiBold', style: 'normal' },
  { file: 'DMSans-Bold.ttf', family: 'DMSans', style: 'bold' }
];

const DEVANAGARI_SPECS: FontRegistrationSpec[] = [
  { file: 'NotoSansDevanagari-Regular.ttf', family: 'NotoDevanagari', style: 'normal' },
  { file: 'NotoSansDevanagari-Medium.ttf', family: 'NotoDevanagariMedium', style: 'normal' },
  { file: 'NotoSansDevanagari-SemiBold.ttf', family: 'NotoDevanagariSemiBold', style: 'normal' },
  { file: 'NotoSansDevanagari-Bold.ttf', family: 'NotoDevanagari', style: 'bold' }
];

const BENGALI_SPECS: FontRegistrationSpec[] = [
  { file: 'NotoSansBengali-Regular.ttf', family: 'NotoBengali', style: 'normal' },
  { file: 'NotoSansBengali-Medium.ttf', family: 'NotoBengaliMedium', style: 'normal' },
  { file: 'NotoSansBengali-SemiBold.ttf', family: 'NotoBengaliSemiBold', style: 'normal' },
  { file: 'NotoSansBengali-Bold.ttf', family: 'NotoBengali', style: 'bold' }
];

const fontBase64Cache = new Map<string, string>();
const pendingFontLoads = new Map<string, Promise<string>>();

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

async function loadFontBase64(fileName: string): Promise<string> {
  const cached = fontBase64Cache.get(fileName);
  if (cached) return cached;

  const inflight = pendingFontLoads.get(fileName);
  if (inflight) return inflight;

  const promise = (async () => {
    if (typeof window === 'undefined') {
      const fsModName = 'node:fs/promises';
      const pathModName = 'node:path';
      const fs = await import(/* @vite-ignore */ fsModName);
      const path = await import(/* @vite-ignore */ pathModName);
      const fullPath = path.resolve(process.cwd(), 'public', 'fonts', fileName);
      const buf: Buffer = await fs.readFile(fullPath);
      const b64 = buf.toString('base64');
      fontBase64Cache.set(fileName, b64);
      return b64;
    }

    const res = await fetch(`/fonts/${fileName}`);
    if (!res.ok) {
      throw new Error(`Failed to fetch PDF font /fonts/${fileName}: HTTP ${res.status}`);
    }
    const buffer = await res.arrayBuffer();
    const b64 = uint8ToBase64(new Uint8Array(buffer));
    fontBase64Cache.set(fileName, b64);
    return b64;
  })();

  pendingFontLoads.set(fileName, promise);
  try {
    return await promise;
  } finally {
    pendingFontLoads.delete(fileName);
  }
}

export async function ensurePdfFontsLoaded(doc: jsPDF, lang: LanguageCode): Promise<void> {
  const specs: FontRegistrationSpec[] = [...DM_SANS_SPECS];
  if (lang === 'hi') {
    specs.push(...DEVANAGARI_SPECS);
  } else if (lang === 'bn') {
    specs.push(...BENGALI_SPECS);
  }

  const loaded = await Promise.all(
    specs.map(async (spec) => ({
      spec,
      base64: await loadFontBase64(spec.file)
    }))
  );

  for (const { spec, base64 } of loaded) {
    doc.addFileToVFS(spec.file, base64);
    doc.addFont(spec.file, spec.family, spec.style);
  }
}

export function applyPdfFont(
  doc: jsPDF,
  lang: LanguageCode,
  weight: PdfFontWeight = 'regular',
  forceLatin = false
): void {
  if (forceLatin || lang === 'en') {
    if (weight === 'bold') doc.setFont('DMSans', 'bold');
    else if (weight === 'semibold') doc.setFont('DMSansSemiBold', 'normal');
    else if (weight === 'medium') doc.setFont('DMSansMedium', 'normal');
    else doc.setFont('DMSans', 'normal');
    return;
  }

  if (lang === 'hi') {
    if (weight === 'bold') doc.setFont('NotoDevanagari', 'bold');
    else if (weight === 'semibold') doc.setFont('NotoDevanagariSemiBold', 'normal');
    else if (weight === 'medium') doc.setFont('NotoDevanagariMedium', 'normal');
    else doc.setFont('NotoDevanagari', 'normal');
    return;
  }

  if (weight === 'bold') doc.setFont('NotoBengali', 'bold');
  else if (weight === 'semibold') doc.setFont('NotoBengaliSemiBold', 'normal');
  else if (weight === 'medium') doc.setFont('NotoBengaliMedium', 'normal');
  else doc.setFont('NotoBengali', 'normal');
}

let cachedHeaderLogoDataUrl: string | null = null;
let pendingLogoPromise: Promise<string | null> | null = null;

export function loadHeaderLogoDataUrl(): Promise<string | null> {
  if (cachedHeaderLogoDataUrl) return Promise.resolve(cachedHeaderLogoDataUrl);
  if (pendingLogoPromise) return pendingLogoPromise;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }

  pendingLogoPromise = new Promise<string | null>((resolve) => {
    const timeout = window.setTimeout(() => resolve(null), 2500);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      window.clearTimeout(timeout);
      try {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        cachedHeaderLogoDataUrl = canvas.toDataURL('image/png');
        resolve(cachedHeaderLogoDataUrl);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };
    img.src = YOGYA_LOGO_SRC;
  });

  return pendingLogoPromise;
}

if (typeof window !== 'undefined') {
  void loadHeaderLogoDataUrl();
}
