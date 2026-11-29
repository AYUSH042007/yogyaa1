/**
 * @file pdfGenerator.ts
 * Generates the redesigned Yogya Application Preparation Dossier PDF
 * using one shared template across all scholarships and languages (EN / HI / BN).
 */

import { jsPDF } from 'jspdf';
import type { Scholarship, StudentProfile, DocumentChecklist, LanguageCode } from '../types';
import { ensurePdfFontsLoaded, applyPdfFont, loadHeaderLogoDataUrl, type PdfFontWeight } from './pdfFonts';
import { getPdfCopy, formatDocsReadyCounter, formatPageCounter, sanitizePdfText } from './pdfI18n';
import {
  buildPdfKitModel,
  type PdfKitModel,
  type PdfChipTone,
  type PdfCriterionResult
} from './pdfTemplateData';

const PAGE_W = 595.28; // A4 width in pt
const PAGE_H = 841.89; // A4 height in pt
const MARGIN = 40;
const CONTENT_W = PAGE_W - MARGIN * 2; // 515.28pt

const HEADER_NAVY_H = 66;
const HEADER_GOLD_H = 2.5;
const BODY_START_Y = 81;
const DIVIDER_Y = PAGE_H - 52; // 789.89
const FOOTER_TEXT_Y = PAGE_H - 40; // 801.89 (40pt bottom margin)
const DISCLAIMER_BOTTOM_Y = DIVIDER_Y - 7;
const BODY_MAX_Y = PAGE_H - 80; // 761.89 (keeps safe space above footer)

type Rgb = readonly [number, number, number];

const PALETTE = {
  navy: [11, 18, 31] as Rgb,        // #0B121F
  gold: [232, 169, 28] as Rgb,      // #E8A91C
  goldSoft: [255, 251, 235] as Rgb, // #FFFBEB
  goldBorder: [243, 224, 173] as Rgb,
  ink: [17, 24, 39] as Rgb,         // #111827
  muted: [107, 114, 128] as Rgb,    // #6B7280
  lines: [229, 231, 235] as Rgb,    // #E5E7EB
  card: [246, 248, 252] as Rgb,     // #F6F8FC
  blue: [47, 95, 208] as Rgb,       // #2F5FD0
  white: [255, 255, 255] as Rgb,
  headerMuted: [156, 163, 175] as Rgb,
  headerSubtle: [229, 231, 235] as Rgb,
  status: {
    green: { fg: [21, 128, 61] as Rgb, bg: [236, 253, 243] as Rgb },  // #15803D on #ECFDF3
    red: { fg: [185, 28, 28] as Rgb, bg: [254, 242, 242] as Rgb },    // #B91C1C on #FEF2F2
    amber: { fg: [180, 83, 9] as Rgb, bg: [255, 251, 235] as Rgb }    // #B45309 on #FFFBEB
  }
};

function setFill(doc: jsPDF, rgb: Rgb): void {
  doc.setFillColor(rgb[0], rgb[1], rgb[2]);
}

function setStroke(doc: jsPDF, rgb: Rgb): void {
  doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
}

function setColor(doc: jsPDF, rgb: Rgb): void {
  doc.setTextColor(rgb[0], rgb[1], rgb[2]);
}

function setFontStyle(
  doc: jsPDF,
  lang: LanguageCode,
  weight: PdfFontWeight,
  size: number,
  options?: { forceLatin?: boolean; tracking?: number }
): void {
  applyPdfFont(doc, lang, weight, options?.forceLatin);
  doc.setFontSize(size);
  if (options?.tracking && (options.forceLatin || lang === 'en')) {
    doc.setCharSpace(options.tracking);
  } else {
    doc.setCharSpace(0);
  }
}

function resetTracking(doc: jsPDF): void {
  doc.setCharSpace(0);
}

function measureChipWidth(
  doc: jsPDF,
  lang: LanguageCode,
  label: string,
  forceLatin = false,
  tracking = 0
): number {
  setFontStyle(doc, lang, 'semibold', 7.5, { forceLatin, tracking });
  const w = doc.getTextWidth(label) + 14;
  resetTracking(doc);
  return w;
}

function drawStatusChip(
  doc: jsPDF,
  lang: LanguageCode,
  label: string,
  anchorX: number,
  textBaselineY: number,
  tone: PdfChipTone,
  options?: { alignRight?: boolean; forceLatin?: boolean }
): number {
  setFontStyle(doc, lang, 'semibold', 7.5, {
    forceLatin: options?.forceLatin,
    tracking: 0
  });
  const textW = doc.getTextWidth(label);
  const chipW = textW + 14;
  const chipH = 14.5;
  const chipX = options?.alignRight ? anchorX - chipW : anchorX;
  const chipY = textBaselineY - 10;

  const palette = PALETTE.status[tone];
  setFill(doc, palette.bg);
  doc.roundedRect(chipX, chipY, chipW, chipH, 3.5, 3.5, 'F');

  setColor(doc, palette.fg);
  doc.text(label, chipX + 7, textBaselineY);
  resetTracking(doc);
  return chipW;
}

function drawVerifiedAccountBadge(
  doc: jsPDF,
  lang: LanguageCode,
  label: string,
  anchorXRight: number,
  textBaselineY: number
): void {
  setFontStyle(doc, lang, 'semibold', 7.4, { tracking: 0 });
  const textW = doc.getTextWidth(label);
  const iconDiameter = 8.4;
  const padLeft = 5.5;
  const gap = 4;
  const padRight = 6.5;
  const chipW = padLeft + iconDiameter + gap + textW + padRight;
  const chipH = 14.5;
  const chipX = anchorXRight - chipW;
  const chipY = textBaselineY - 10;

  setFill(doc, PALETTE.status.green.bg);
  setStroke(doc, PALETTE.status.green.fg);
  doc.setLineWidth(0.5);
  doc.roundedRect(chipX, chipY, chipW, chipH, 4, 4, 'FD');

  // Vector checkmark inside a small solid green circle (glyph-safe across EN/HI/BN fonts)
  const cx = chipX + padLeft + iconDiameter / 2;
  const cy = chipY + chipH / 2;
  setFill(doc, PALETTE.status.green.fg);
  doc.circle(cx, cy, iconDiameter / 2, 'F');

  setStroke(doc, PALETTE.white);
  doc.setLineWidth(1.1);
  doc.line(cx - 2.1, cy + 0.1, cx - 0.5, cy + 1.8);
  doc.line(cx - 0.5, cy + 1.8, cx + 2.3, cy - 1.7);

  setColor(doc, PALETTE.status.green.fg);
  doc.text(label, chipX + padLeft + iconDiameter + gap, textBaselineY);
  resetTracking(doc);
}

function drawCheckbox(doc: jsPDF, x: number, textBaselineY: number, checked: boolean): void {
  const size = 9;
  const boxY = textBaselineY - 7.4;
  if (checked) {
    setFill(doc, PALETTE.status.green.fg);
    doc.roundedRect(x, boxY, size, size, 1.8, 1.8, 'F');
    setStroke(doc, PALETTE.white);
    doc.setLineWidth(1.25);
    doc.line(x + 2.2, boxY + 4.7, x + 4.0, boxY + 6.5);
    doc.line(x + 4.0, boxY + 6.5, x + 7.0, boxY + 2.6);
  } else {
    setFill(doc, PALETTE.white);
    setStroke(doc, PALETTE.muted);
    doc.setLineWidth(0.8);
    doc.roundedRect(x, boxY, size, size, 1.8, 1.8, 'FD');
  }
}

interface MixedSegment {
  text: string;
  weight: PdfFontWeight;
}

interface MixedToken {
  text: string;
  weight: PdfFontWeight;
  width: number;
  isSpace: boolean;
}

function layoutMixedLines(
  doc: jsPDF,
  lang: LanguageCode,
  segments: MixedSegment[],
  fontSize: number,
  maxWidth: number
): MixedToken[][] {
  const tokens: MixedToken[] = [];
  for (const seg of segments) {
    setFontStyle(doc, lang, seg.weight, fontSize);
    const parts = seg.text.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      tokens.push({
        text: part,
        weight: seg.weight,
        width: doc.getTextWidth(part),
        isSpace: /^\s+$/.test(part)
      });
    }
  }

  const lines: MixedToken[][] = [];
  let currentLine: MixedToken[] = [];
  let lineWidth = 0;

  for (const tok of tokens) {
    if (tok.isSpace && currentLine.length === 0) continue;
    if (lineWidth + tok.width > maxWidth && currentLine.length > 0 && !tok.isSpace) {
      // Trim trailing space token
      while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
        currentLine.pop();
      }
      lines.push(currentLine);
      currentLine = [tok];
      lineWidth = tok.width;
    } else {
      currentLine.push(tok);
      lineWidth += tok.width;
    }
  }
  while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
    currentLine.pop();
  }
  if (currentLine.length > 0) lines.push(currentLine);
  return lines;
}

function drawMixedLines(
  doc: jsPDF,
  lang: LanguageCode,
  lines: MixedToken[][],
  x: number,
  startY: number,
  lineHeight: number,
  fontSize: number,
  color: Rgb
): number {
  let cursorY = startY;
  setColor(doc, color);
  for (const line of lines) {
    let cursorX = x;
    for (const tok of line) {
      setFontStyle(doc, lang, tok.weight, fontSize);
      doc.text(tok.text, cursorX, cursorY);
      cursorX += tok.width;
    }
    cursorY += lineHeight;
  }
  resetTracking(doc);
  return cursorY;
}

function drawPageHeader(
  doc: jsPDF,
  model: PdfKitModel,
  headerLogoDataUrl: string | null
): void {
  const copy = getPdfCopy(model.lang);

  setFill(doc, PALETTE.navy);
  doc.rect(0, 0, PAGE_W, HEADER_NAVY_H, 'F');

  setFill(doc, PALETTE.gold);
  doc.rect(0, HEADER_NAVY_H, PAGE_W, HEADER_GOLD_H, 'F');

  // Logo emblem (32x32pt)
  const logoX = MARGIN;
  const logoY = 17;
  const logoSize = 32;
  if (headerLogoDataUrl) {
    doc.addImage(headerLogoDataUrl, 'PNG', logoX, logoY, logoSize, logoSize);
    setStroke(doc, [38, 50, 74]);
    doc.setLineWidth(0.6);
    doc.roundedRect(logoX, logoY, logoSize, logoSize, 3, 3, 'S');
  } else {
    setFill(doc, [22, 34, 56]);
    setStroke(doc, PALETTE.gold);
    doc.setLineWidth(0.8);
    doc.roundedRect(logoX, logoY, logoSize, logoSize, 4, 4, 'FD');
    setFontStyle(doc, model.lang, 'bold', 12, { forceLatin: true });
    setColor(doc, PALETTE.gold);
    doc.text('YG', logoX + logoSize / 2, logoY + 20.5, { align: 'center' });
  }

  const brandX = logoX + logoSize + 11;
  setFontStyle(doc, model.lang, 'bold', 15, { forceLatin: true });
  setColor(doc, PALETTE.white);
  doc.text('Yogya', brandX, 30.5);

  setFontStyle(doc, model.lang, 'semibold', 7.2, {
    tracking: model.lang === 'en' ? 0.45 : 0
  });
  setColor(doc, PALETTE.gold);
  doc.text(copy.dossierSubtitle, brandX, 44);
  resetTracking(doc);

  // Right-side Reference and Generated Date
  const rightX = PAGE_W - MARGIN;
  setFontStyle(doc, model.lang, 'medium', 8);
  setColor(doc, PALETTE.headerSubtle);
  doc.text(`${copy.referenceLabel}: ${model.referenceId}`, rightX, 30, { align: 'right' });

  setFontStyle(doc, model.lang, 'regular', 7.6);
  setColor(doc, PALETTE.headerMuted);
  doc.text(`${copy.generatedLabel} ${model.generatedDateText}`, rightX, 43, { align: 'right' });
  resetTracking(doc);
}

function drawSectionHeading(
  doc: jsPDF,
  lang: LanguageCode,
  title: string,
  x: number,
  y: number
): void {
  setFontStyle(doc, lang, 'bold', 8, {
    tracking: lang === 'en' ? 0.45 : 0
  });
  setColor(doc, PALETTE.muted);
  doc.text(title, x, y);
  resetTracking(doc);
}

function drawFooterOnAllPages(doc: jsPDF, model: PdfKitModel): void {
  const copy = getPdfCopy(model.lang);
  const totalPages = doc.getNumberOfPages();

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);

    // Disclaimer above divider
    setFontStyle(doc, model.lang, 'regular', 6.8);
    setColor(doc, PALETTE.muted);
    const discLines: string[] = doc.splitTextToSize(copy.disclaimer, CONTENT_W);
    const lineH = 8.8;
    const discStartY = DISCLAIMER_BOTTOM_Y - (discLines.length - 1) * lineH;
    doc.text(discLines, MARGIN, discStartY);

    // Divider line
    setStroke(doc, PALETTE.lines);
    doc.setLineWidth(0.75);
    doc.line(MARGIN, DIVIDER_Y, PAGE_W - MARGIN, DIVIDER_Y);

    // Left tagline & right page count at exact 40pt bottom margin
    setFontStyle(doc, model.lang, 'medium', 7.6);
    setColor(doc, PALETTE.muted);
    doc.text(copy.footerTagline, MARGIN, FOOTER_TEXT_Y);

    setFontStyle(doc, model.lang, 'semibold', 7.6);
    setColor(doc, PALETTE.ink);
    doc.text(formatPageCounter(page, totalPages, model.lang), PAGE_W - MARGIN, FOOTER_TEXT_Y, {
      align: 'right'
    });
    resetTracking(doc);
  }
}

export async function renderApplicationKitPdf(
  doc: jsPDF,
  model: PdfKitModel,
  headerLogoDataUrl: string | null
): Promise<void> {
  const copy = getPdfCopy(model.lang);
  const lang = model.lang;

  drawPageHeader(doc, model, headerLogoDataUrl);
  let y = BODY_START_Y;

  const startNewPage = () => {
    doc.addPage();
    drawPageHeader(doc, model, headerLogoDataUrl);
    y = BODY_START_Y;
  };

  const ensureSpace = (requiredHeight: number) => {
    if (y + requiredHeight > BODY_MAX_Y) {
      startNewPage();
    }
  };

  // ===========================================================================
  // SECTION 2: SCHEME CARD
  // ===========================================================================
  {
    const padX = 14;
    const padY = 12;
    const innerW = CONTENT_W - padX * 2;
    const chipW = measureChipWidth(doc, lang, model.scheme.statusLabel);
    const titleMaxW = innerW - chipW - 12;

    // Scholarship name always untranslated in DM Sans Bold
    setFontStyle(doc, lang, 'bold', 11.5, { forceLatin: true });
    const titleLines: string[] = doc.splitTextToSize(model.scheme.name, titleMaxW);
    const titleLineH = 14.5;

    setFontStyle(doc, lang, 'medium', 8.5);
    const metaText = `${copy.providerLabel}: ${model.scheme.provider}   •   ${copy.levelLabel}: ${model.scheme.levelsText}`;
    const metaLines: string[] = doc.splitTextToSize(metaText, innerW);
    const metaLineH = 11.5;

    // Deadline (left col ~165pt) & Benefit (right col ~310pt)
    const colGap = 14;
    const deadlineColW = 158;
    const benefitColW = innerW - deadlineColW - colGap;

    setFontStyle(doc, lang, 'semibold', 8.8);
    const deadlineValLines: string[] = doc.splitTextToSize(model.scheme.deadlineText, deadlineColW);
    setFontStyle(doc, lang, 'bold', 8.8);
    const benefitValLines: string[] = doc.splitTextToSize(model.scheme.benefitText, benefitColW);
    const infoRowsCount = Math.max(deadlineValLines.length, benefitValLines.length);
    const infoBlockH = 10 + infoRowsCount * 11.5;

    const hasPortal = Boolean(model.scheme.portalUrl);
    let portalUrlLines: string[] = [];
    if (hasPortal) {
      setFontStyle(doc, lang, 'semibold', 7.8);
      const labelW = doc.getTextWidth(`${copy.officialPortalLabel}: `);
      setFontStyle(doc, lang, 'medium', 8, { forceLatin: true });
      portalUrlLines = doc.splitTextToSize(model.scheme.portalUrl, innerW - labelW - 4);
    }

    const cardH =
      padY +
      titleLines.length * titleLineH +
      4 +
      metaLines.length * metaLineH +
      8 +
      infoBlockH +
      (hasPortal ? 6 + portalUrlLines.length * 10.5 : 0) +
      padY;

    ensureSpace(cardH);

    // Draw card container
    setFill(doc, PALETTE.card);
    setStroke(doc, PALETTE.lines);
    doc.setLineWidth(0.8);
    doc.roundedRect(MARGIN, y, CONTENT_W, cardH, 5, 5, 'FD');

    let cy = y + padY + 10;

    // Title (left) + Status chip (right, baseline aligned to first line)
    setFontStyle(doc, lang, 'bold', 11.5, { forceLatin: true });
    setColor(doc, PALETTE.ink);
    doc.text(titleLines, MARGIN + padX, cy);

    drawStatusChip(doc, lang, model.scheme.statusLabel, MARGIN + CONTENT_W - padX, cy, model.scheme.statusTone, {
      alignRight: true
    });

    cy += titleLines.length * titleLineH + 2;

    // Provider + Level
    setFontStyle(doc, lang, 'medium', 8.5);
    setColor(doc, PALETTE.muted);
    doc.text(metaLines, MARGIN + padX, cy);
    cy += metaLines.length * metaLineH + 8;

    // Thin subtle separator inside card
    setStroke(doc, PALETTE.lines);
    doc.setLineWidth(0.5);
    doc.line(MARGIN + padX, cy - 4, MARGIN + CONTENT_W - padX, cy - 4);

    // Deadline + Benefit labels & values
    const leftColX = MARGIN + padX;
    const rightColX = leftColX + deadlineColW + colGap;

    setFontStyle(doc, lang, 'medium', 7.3);
    setColor(doc, PALETTE.muted);
    doc.text(copy.deadlineLabel.toUpperCase(), leftColX, cy + 4);
    doc.text(copy.benefitLabel.toUpperCase(), rightColX, cy + 4);

    const valY = cy + 15.5;
    setFontStyle(doc, lang, 'semibold', 8.8);
    setColor(doc, PALETTE.ink);
    doc.text(deadlineValLines, leftColX, valY);

    setFontStyle(doc, lang, 'bold', 8.8);
    setColor(doc, PALETTE.blue);
    doc.text(benefitValLines, rightColX, valY);

    cy = valY + infoRowsCount * 11.5;

    if (hasPortal) {
      cy += 4;
      setFontStyle(doc, lang, 'medium', 7.8);
      setColor(doc, PALETTE.muted);
      const prefix = `${copy.officialPortalLabel}: `;
      const prefixW = doc.getTextWidth(prefix);
      doc.text(prefix, leftColX, cy);

      setFontStyle(doc, lang, 'medium', 8, { forceLatin: true });
      setColor(doc, PALETTE.blue);
      for (let i = 0; i < portalUrlLines.length; i++) {
        const lineText = portalUrlLines[i];
        const lx = i === 0 ? leftColX + prefixW : leftColX;
        const ly = cy + i * 10.5;
        doc.textWithLink(lineText, lx, ly, { url: model.scheme.portalUrl });
        const linkW = doc.getTextWidth(lineText);
        setStroke(doc, PALETTE.blue);
        doc.setLineWidth(0.5);
        doc.line(lx, ly + 1.5, lx + linkW, ly + 1.5);
      }
    }

    y += cardH + 11;
  }

  // ===========================================================================
  // SECTION 3: APPLICANT PROFILE (3-column grid)
  // ===========================================================================
  {
    const colGap = 12;
    const padX = 12;
    const padY = 10;
    const innerW = CONTENT_W - padX * 2;
    const colW = (innerW - colGap * 2) / 3;

    const rowsData = [
      model.profileCells.slice(0, 3),
      model.profileCells.slice(3, 6),
      model.profileCells.slice(6, 9)
    ];

    const rowHeights: number[] = [];
    const wrappedCells: string[][][] = [];
    for (const row of rowsData) {
      let maxLines = 1;
      const rowWrapped: string[][] = [];
      for (const cell of row) {
        setFontStyle(doc, lang, 'bold', 8.6);
        const lines: string[] = doc.splitTextToSize(cell.value, colW);
        rowWrapped.push(lines);
        if (lines.length > maxLines) maxLines = lines.length;
      }
      wrappedCells.push(rowWrapped);
      rowHeights.push(11 + maxLines * 10.5 + 5);
    }

    const totalGridH = padY * 2 + rowHeights.reduce((a, b) => a + b, 0);
    ensureSpace(14 + totalGridH);

    drawSectionHeading(doc, lang, copy.secApplicantProfile, MARGIN, y);
    if (model.applicantVerified) {
      drawVerifiedAccountBadge(doc, lang, copy.verifiedBadge, MARGIN + CONTENT_W, y);
    }
    y += 6;

    setFill(doc, PALETTE.white);
    setStroke(doc, PALETTE.lines);
    doc.setLineWidth(0.8);
    doc.roundedRect(MARGIN, y, CONTENT_W, totalGridH, 5, 5, 'FD');

    let ry = y + padY;
    for (let r = 0; r < rowsData.length; r++) {
      const row = rowsData[r];
      const rH = rowHeights[r];
      if (r > 0) {
        setStroke(doc, PALETTE.lines);
        doc.setLineWidth(0.5);
        doc.line(MARGIN + padX, ry - 3, MARGIN + CONTENT_W - padX, ry - 3);
      }

      for (let c = 0; c < row.length; c++) {
        const cx = MARGIN + padX + c * (colW + colGap);
        setFontStyle(doc, lang, 'regular', 7.3);
        setColor(doc, PALETTE.muted);
        doc.text(row[c].label, cx, ry + 6.5);

        setFontStyle(doc, lang, 'bold', 8.6);
        setColor(doc, PALETTE.ink);
        doc.text(wrappedCells[r][c], cx, ry + 17.5);
      }
      ry += rH;
    }

    y += totalGridH + 11;
  }

  // ===========================================================================
  // SECTION 4: ELIGIBILITY MATCH (Status chip + Summary + Table)
  // ===========================================================================
  {
    const colWidths = [116, 166, 158, CONTENT_W - (116 + 166 + 158)]; // sum = 515.28
    const colX = [
      MARGIN + 8,
      MARGIN + colWidths[0] + 6,
      MARGIN + colWidths[0] + colWidths[1] + 6,
      MARGIN + colWidths[0] + colWidths[1] + colWidths[2] + 6
    ];

    setFontStyle(doc, lang, 'regular', 8.5);
    const summaryLines: string[] = doc.splitTextToSize(model.eligibility.summarySentence, CONTENT_W);
    const summaryH = summaryLines.length * 11 + 8;

    const tableHeaderH = 20;
    // Measure first row so heading + summary + table header + 1st row never orphan
    let firstRowH = 22;
    if (model.eligibility.rows.length > 0) {
      const first = model.eligibility.rows[0];
      setFontStyle(doc, lang, 'semibold', 8.1);
      const cL = doc.splitTextToSize(first.criterion, colWidths[0] - 12).length;
      setFontStyle(doc, lang, 'regular', 8.1);
      const rL = doc.splitTextToSize(first.requirement, colWidths[1] - 12).length;
      const pL = doc.splitTextToSize(first.yourProfile, colWidths[2] - 12).length;
      firstRowH = Math.max(20, Math.max(cL, rL, pL) * 10.2 + 10);
    }

    ensureSpace(16 + summaryH + tableHeaderH + firstRowH);

    // Heading + Right-aligned Overall Chip
    drawSectionHeading(doc, lang, copy.secEligibilityMatch, MARGIN, y);
    drawStatusChip(
      doc,
      lang,
      model.eligibility.overallLabel,
      MARGIN + CONTENT_W,
      y,
      model.eligibility.overallTone,
      { alignRight: true }
    );
    y += 12;

    // One plain sentence explaining the outcome
    setFontStyle(doc, lang, 'regular', 8.5);
    setColor(doc, PALETTE.ink);
    doc.text(summaryLines, MARGIN, y);
    y += summaryLines.length * 11 + 4;

    const drawTableHeader = () => {
      setFill(doc, PALETTE.card);
      setStroke(doc, PALETTE.lines);
      doc.setLineWidth(0.75);
      doc.rect(MARGIN, y, CONTENT_W, tableHeaderH, 'FD');

      setFontStyle(doc, lang, 'bold', 7.3, { tracking: lang === 'en' ? 0.25 : 0 });
      setColor(doc, PALETTE.muted);
      const headerBaseY = y + 13;
      doc.text(copy.colCriterion, colX[0], headerBaseY);
      doc.text(copy.colRequirement, colX[1], headerBaseY);
      doc.text(copy.colProfile, colX[2], headerBaseY);
      doc.text(copy.colResult, colX[3], headerBaseY);
      resetTracking(doc);
      y += tableHeaderH;
    };

    drawTableHeader();

    const resultColor = (res: PdfCriterionResult): Rgb => {
      if (res === 'met') return PALETTE.status.green.fg;
      if (res === 'not_met') return PALETTE.status.red.fg;
      return PALETTE.status.amber.fg;
    };

    model.eligibility.rows.forEach((row, idx) => {
      setFontStyle(doc, lang, 'semibold', 8.1);
      const critLines: string[] = doc.splitTextToSize(row.criterion, colWidths[0] - 12);
      setFontStyle(doc, lang, 'regular', 8.1);
      const reqLines: string[] = doc.splitTextToSize(row.requirement, colWidths[1] - 12);
      const profLines: string[] = doc.splitTextToSize(row.yourProfile, colWidths[2] - 12);
      const maxLines = Math.max(critLines.length, reqLines.length, profLines.length);
      const rowH = Math.max(18.5, maxLines * 10 + 8.5);

      if (y + rowH > BODY_MAX_Y) {
        startNewPage();
        drawTableHeader();
      }

      // Alternating ultra-subtle surface & border
      setFill(doc, idx % 2 === 1 ? PALETTE.card : PALETTE.white);
      setStroke(doc, PALETTE.lines);
      doc.setLineWidth(0.6);
      doc.rect(MARGIN, y, CONTENT_W, rowH, 'FD');

      const baseLineY = y + 12;
      setFontStyle(doc, lang, 'semibold', 8.1);
      setColor(doc, PALETTE.ink);
      doc.text(critLines, colX[0], baseLineY);

      setFontStyle(doc, lang, 'regular', 8.1);
      setColor(doc, PALETTE.muted);
      doc.text(reqLines, colX[1], baseLineY);

      setColor(doc, PALETTE.ink);
      doc.text(profLines, colX[2], baseLineY);

      // Dot + Result text baseline aligned
      const fg = resultColor(row.result);
      setFill(doc, fg);
      doc.circle(colX[3] + 2.5, baseLineY - 2.6, 2.3, 'F');

      setFontStyle(doc, lang, 'semibold', 8.1);
      setColor(doc, fg);
      doc.text(row.resultLabel, colX[3] + 8.5, baseLineY);

      y += rowH;
    });

    y += 11;
  }

  // ===========================================================================
  // SECTION 5: REQUIRED DOCUMENTS
  // ===========================================================================
  {
    const readyText = formatDocsReadyCounter(
      model.documents.readyCount,
      model.documents.totalCount,
      lang
    );

    const checkBoxColW = 16;
    const chipColW = 64;
    const nameColW = 195;
    const noteColW = CONTENT_W - 16 - checkBoxColW - nameColW - chipColW - 12;

    const firstDocH = (() => {
      if (model.documents.rows.length === 0) return 24;
      const r0 = model.documents.rows[0];
      setFontStyle(doc, lang, 'semibold', 8.4);
      const nL = doc.splitTextToSize(r0.name, nameColW).length;
      setFontStyle(doc, lang, 'regular', 7.8);
      const mL = doc.splitTextToSize(r0.note, noteColW).length;
      return Math.max(21, Math.max(nL * 10.5, mL * 9.8) + 9);
    })();

    ensureSpace(18 + firstDocH);

    drawSectionHeading(doc, lang, copy.secRequiredDocs, MARGIN, y);

    setFontStyle(doc, lang, 'semibold', 8.5);
    const allReady = model.documents.totalCount > 0 && model.documents.readyCount === model.documents.totalCount;
    setColor(doc, allReady ? PALETTE.status.green.fg : PALETTE.ink);
    doc.text(readyText, PAGE_W - MARGIN, y, { align: 'right' });

    y += 6;

    // Top rule
    setStroke(doc, PALETTE.lines);
    doc.setLineWidth(0.75);
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);

    if (model.documents.rows.length === 0) {
      setFontStyle(doc, lang, 'regular', 8.4);
      setColor(doc, PALETTE.muted);
      doc.text(copy.noDocsListed, MARGIN + 4, y + 15);
      y += 26;
    } else {
      model.documents.rows.forEach((docRow) => {
        setFontStyle(doc, lang, 'semibold', 8.4);
        const nameLines: string[] = doc.splitTextToSize(docRow.name, nameColW);
        setFontStyle(doc, lang, 'regular', 7.8);
        const noteLines: string[] = doc.splitTextToSize(docRow.note, noteColW);
        const rowH = Math.max(19.5, Math.max(nameLines.length * 10.2, noteLines.length * 9.6) + 7.5);

        if (y + rowH > BODY_MAX_Y) {
          startNewPage();
          setStroke(doc, PALETTE.lines);
          doc.setLineWidth(0.75);
          doc.line(MARGIN, y, PAGE_W - MARGIN, y);
        }

        const baseLineY = y + 12.5;

        // Checkbox
        drawCheckbox(doc, MARGIN + 4, baseLineY, docRow.ready);

        // Document name
        setFontStyle(doc, lang, 'semibold', 8.4);
        setColor(doc, PALETTE.ink);
        doc.text(nameLines, MARGIN + 4 + checkBoxColW, baseLineY);

        // Preparation note
        setFontStyle(doc, lang, 'regular', 7.8);
        setColor(doc, PALETTE.muted);
        doc.text(noteLines, MARGIN + 4 + checkBoxColW + nameColW + 8, baseLineY);

        // Ready / Pending chip
        drawStatusChip(
          doc,
          lang,
          docRow.chipLabel,
          PAGE_W - MARGIN - 2,
          baseLineY,
          docRow.ready ? 'green' : 'amber',
          { alignRight: true }
        );

        // Row bottom divider
        setStroke(doc, PALETTE.lines);
        doc.setLineWidth(0.5);
        doc.line(MARGIN, y + rowH, PAGE_W - MARGIN, y + rowH);

        y += rowH;
      });
    }

    y += 11;
  }

  // ===========================================================================
  // SECTION 6: BEFORE YOU SUBMIT BOX (soft gold + left gold bar)
  // ===========================================================================
  {
    const padLeft = 14;
    const padRight = 12;
    const padY = 11;
    const barW = 3.5;
    const textMaxW = CONTENT_W - padLeft - padRight;

    const preparedReminders = model.reminders.map((item, idx) =>
      layoutMixedLines(
        doc,
        lang,
        [
          { text: `${idx + 1}. ${item.lead} `, weight: 'bold' },
          { text: item.body, weight: 'regular' }
        ],
        8,
        textMaxW
      )
    );

    const reminderLineH = 10.4;
    const totalReminderH = preparedReminders.reduce(
      (sum, lines) => sum + lines.length * reminderLineH + 3.5,
      0
    );
    const boxH = padY + 13 + totalReminderH + padY - 3;

    ensureSpace(boxH);

    // Soft gold box + border
    setFill(doc, PALETTE.goldSoft);
    setStroke(doc, PALETTE.goldBorder);
    doc.setLineWidth(0.75);
    doc.roundedRect(MARGIN, y, CONTENT_W, boxH, 4, 4, 'FD');

    // Left gold bar
    setFill(doc, PALETTE.gold);
    doc.rect(MARGIN, y, barW, boxH, 'F');

    let ry = y + padY + 8;
    setFontStyle(doc, lang, 'bold', 9.2);
    setColor(doc, PALETTE.ink);
    doc.text(copy.secBeforeSubmit, MARGIN + padLeft, ry);
    ry += 13;

    for (const lines of preparedReminders) {
      ry = drawMixedLines(doc, lang, lines, MARGIN + padLeft, ry, reminderLineH, 8, PALETTE.ink);
      ry += 3.5;
    }

    y += boxH;
  }

  // ===========================================================================
  // SECTION 7: FOOTER ON EVERY PAGE
  // ===========================================================================
  drawFooterOnAllPages(doc, model);
}

export interface GeneratedPdfResult {
  bytes: Uint8Array;
  filename: string;
  pageCount: number;
  model: PdfKitModel;
}

/**
 * Generates the Application Preparation Dossier PDF in-memory and returns bytes + metadata.
 * Safe in both browser and Node environments (used by unit tests & generateApplicationKitPdf).
 */
export async function buildApplicationKitPdfBytes(
  scholarship: Scholarship,
  profile: StudentProfile | null,
  checklist: DocumentChecklist,
  lang: LanguageCode = 'en',
  referenceDate?: Date,
  isAccountVerified?: boolean
): Promise<GeneratedPdfResult> {
  const model = buildPdfKitModel(
    scholarship,
    profile,
    checklist,
    lang,
    referenceDate,
    isAccountVerified
  );
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4'
  });

  const [headerLogoDataUrl] = await Promise.all([
    loadHeaderLogoDataUrl(),
    ensurePdfFontsLoaded(doc, lang)
  ]);

  await renderApplicationKitPdf(doc, model, headerLogoDataUrl);

  const bytes = new Uint8Array(doc.output('arraybuffer'));
  return {
    bytes,
    filename: model.safeFileName,
    pageCount: doc.getNumberOfPages(),
    model
  };
}

/**
 * Triggers a browser download of the Yogya Application Preparation Dossier PDF.
 */
export async function generateApplicationKitPdf(
  scholarship: Scholarship,
  profile: StudentProfile | null,
  checklist: DocumentChecklist,
  lang: LanguageCode = 'en',
  isAccountVerified?: boolean
): Promise<void> {
  const model = buildPdfKitModel(
    scholarship,
    profile,
    checklist,
    lang,
    undefined,
    isAccountVerified
  );
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4'
  });

  const [headerLogoDataUrl] = await Promise.all([
    loadHeaderLogoDataUrl(),
    ensurePdfFontsLoaded(doc, lang)
  ]);

  await renderApplicationKitPdf(doc, model, headerLogoDataUrl);

  // Double-check generated filename safety
  const safeName = sanitizePdfText(model.safeFileName, 'en', true);
  doc.save(safeName);
}
