import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { buildApplicationKitPdfBytes } from '../src/services/pdfGenerator';
import type { Scholarship, StudentProfile, DocumentChecklist, LanguageCode } from '../src/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const scholarshipsJsonPath = path.resolve(__dirname, '../src/data/scholarships.json');
const allScholarships: Scholarship[] = JSON.parse(fs.readFileSync(scholarshipsJsonPath, 'utf-8'));

function findScheme(id: string): Scholarship {
  const found = allScholarships.find((s) => s.id === id);
  assert.ok(found, `Expected scheme ${id} in scholarships.json`);
  return found;
}

interface ProfileOverrides {
  personal?: Partial<StudentProfile['personal']>;
  education?: Partial<StudentProfile['education']>;
  domicile?: Partial<StudentProfile['domicile']>;
  family?: Partial<StudentProfile['family']>;
  category?: StudentProfile['category'];
  minorityCommunity?: StudentProfile['minorityCommunity'];
  special?: Partial<StudentProfile['special']>;
  isAccountVerified?: boolean;
}

function makeProfile(overrides: ProfileOverrides = {}): StudentProfile {
  return {
    personal: {
      name: 'Ananya Chatterjee',
      dob: '2006-04-12',
      gender: 'female',
      mobile: '9876543210',
      email: 'ananya@example.com',
      ...overrides.personal
    },
    education: {
      level: 'UG',
      schoolClass: null,
      course: 'B.Sc Physics',
      college: 'Presidency University',
      instituteType: 'govt',
      yearOfStudy: '1',
      percentageClass10: 88,
      percentageClass12: 84,
      currentMarksOrCGPA: 84,
      lastExamScale: 'percentage',
      lastExamPercentage: 84,
      entranceExamName: 'none',
      entranceExamRank: null,
      receivingOtherScholarship: 'no',
      ...overrides.education
    },
    domicile: {
      state: 'West Bengal',
      district: 'Kolkata',
      area: 'urban',
      isWestBengalResident: true,
      ...overrides.domicile
    },
    family: {
      annualIncome: 200000,
      incomeRange: '1L-2.5L',
      incomePreferNotToSay: false,
      ...overrides.family
    },
    category: overrides.category ?? 'General',
    minorityCommunity: overrides.minorityCommunity ?? 'none',
    special: {
      hasDisability: 'no',
      disabilityType: '',
      disabilityPercentage: null,
      isOrphan: 'no',
      isDefenceWard: 'no',
      isFreedomFighterWard: 'no',
      isFirstGenLearner: 'no',
      isCoveredOccupationWard: 'no',
      parentOccupation: 'none',
      isBplOrRation: 'no',
      isHosteller: 'no',
      isSingleGirlChild: 'no',
      isSportsperson: 'no',
      isKanyashreeBeneficiary: 'no',
      ...overrides.special
    },
    isAccountVerified: overrides.isAccountVerified
  };
}

interface ParsedPageInfo {
  width: number;
  height: number;
  fullText: string;
  items: Array<{ str: string; x: number; y: number; w: number; h: number }>;
  links: string[];
}

async function inspectPdf(bytes: Uint8Array): Promise<{ pageCount: number; pages: ParsedPageInfo[]; fullText: string }> {
  const doc = await pdfjsLib.getDocument({ data: bytes, useSystemFonts: true }).promise;
  const pages: ParsedPageInfo[] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const textContent = await page.getTextContent();
    const annots = await page.getAnnotations();

    const items: ParsedPageInfo['items'] = [];
    for (const item of textContent.items as Array<any>) {
      if (!item.str || !item.str.trim()) continue;
      items.push({
        str: item.str,
        x: item.transform[4],
        y: item.transform[5],
        w: item.width,
        h: item.height || Math.abs(item.transform[3]) || 8
      });
    }

    pages.push({
      width: vp.width,
      height: vp.height,
      fullText: items.map((i) => i.str).join(' '),
      items,
      links: annots.map((a: any) => a.url).filter(Boolean)
    });
  }

  return {
    pageCount: doc.numPages,
    pages,
    fullText: pages.map((p) => p.fullText).join('\n')
  };
}

function assertCleanGeometry(parsed: Awaited<ReturnType<typeof inspectPdf>>, schemeId: string) {
  for (let idx = 0; idx < parsed.pages.length; idx++) {
    const page = parsed.pages[idx];
    // A4 size check (595.28 x 841.89 pt)
    assert.ok(Math.abs(page.width - 595.28) < 1, `${schemeId} page ${idx + 1} width must be A4`);
    assert.ok(Math.abs(page.height - 841.89) < 1, `${schemeId} page ${idx + 1} height must be A4`);

    // Margin bounds check (40pt left/right margin; allow slight glyph overhang tolerance 1.5pt)
    for (const item of page.items) {
      assert.ok(
        item.x >= 38.5,
        `${schemeId} p${idx + 1}: text "${item.str}" crosses left 40pt margin at x=${item.x.toFixed(1)}`
      );
      assert.ok(
        item.x + item.w <= 595.28 - 38.0,
        `${schemeId} p${idx + 1}: text "${item.str}" crosses right 40pt margin at right=${(item.x + item.w).toFixed(1)}`
      );
    }

    // Never print ¹ or "Rs"
    assert.ok(!page.fullText.includes('¹'), `${schemeId} p${idx + 1}: must never contain broken ¹ rupee glyph`);
    assert.ok(!/\bRs\.?\b/i.test(page.fullText), `${schemeId} p${idx + 1}: must never print Rs instead of ₹`);
  }
}

const REF_DATE = new Date('2026-08-15T10:00:00Z');

test('1. School scheme (wb-svmcm-hs) renders clean single-page dossier with ₹ and Male/Female formatting', async () => {
  const schoolScheme = findScheme('wb-svmcm-hs');
  const profile = makeProfile({
    personal: { name: 'Rohan Das', gender: 'male' },
    education: {
      level: 'school',
      schoolClass: 11,
      course: 'Science (Class 11-12)',
      percentageClass10: 78,
      percentageClass12: null,
      lastExamPercentage: 78
    },
    family: { annualIncome: 200000, incomeRange: '1L-2.5L' }
  });
  const checklist: DocumentChecklist = {
    'class-10-marksheet': { hasDocument: true },
    'income-cert': { hasDocument: true }
  };

  const result = await buildApplicationKitPdfBytes(schoolScheme, profile, checklist, 'en', REF_DATE);
  const parsed = await inspectPdf(result.bytes);

  assert.equal(result.pageCount, 1);
  assertCleanGeometry(parsed, schoolScheme.id);
  assert.equal(result.model.eligibility.overallStatus, 'ELIGIBLE');
  assert.ok(parsed.fullText.includes('ELIGIBLE'));
  assert.ok(parsed.fullText.includes('Male'));
  assert.ok(parsed.fullText.includes('₹2,00,000 / year'));
  assert.ok(parsed.fullText.includes('15 Dec 2026'));
  assert.ok(parsed.fullText.includes('2 of 6 ready'));
  assert.ok(parsed.fullText.includes('Page 1 of 1'));
  assert.ok(parsed.pages[0].links.some((u) => u.includes('svmcm.wbhed.gov.in')));
});

test('2. UG scheme (cen-pm-usp-csss) and State scheme (wb-svmcm-ug) render accurately with matching rows', async () => {
  const ugCentral = findScheme('cen-pm-usp-csss');
  const ugState = findScheme('wb-svmcm-ug');

  const qualifyingProfile = makeProfile({
    personal: { name: 'Priya Sen', gender: 'female' },
    education: {
      level: 'UG',
      course: 'B.Sc Mathematics',
      percentageClass10: 85,
      percentageClass12: 88,
      lastExamPercentage: 88,
      receivingOtherScholarship: 'no'
    },
    family: { annualIncome: 180000, incomeRange: '1L-2.5L' }
  });

  const centralRes = await buildApplicationKitPdfBytes(ugCentral, qualifyingProfile, {}, 'en', REF_DATE);
  const centralParsed = await inspectPdf(centralRes.bytes);
  assertCleanGeometry(centralParsed, ugCentral.id);
  assert.equal(centralRes.model.eligibility.overallStatus, 'ELIGIBLE');
  assert.ok(centralRes.model.eligibility.rows.every((r) => r.result === 'met'));
  assert.ok(centralParsed.fullText.includes('₹'));

  const stateRes = await buildApplicationKitPdfBytes(ugState, qualifyingProfile, {
    'class-10-marksheet': { hasDocument: true },
    'class-12-marksheet': { hasDocument: true },
    'income-cert': { hasDocument: true }
  }, 'en', REF_DATE);
  const stateParsed = await inspectPdf(stateRes.bytes);
  assertCleanGeometry(stateParsed, ugState.id);
  assert.equal(stateRes.model.eligibility.overallStatus, 'ELIGIBLE');
  assert.ok(stateParsed.fullText.includes('3 of 7 ready'));
});

test('3. PG scheme (wb-svmcm-pg) handles CHECK DETAILS / ELIGIBLE / NOT ELIGIBLE row invariant strictly', async () => {
  const pgScheme = findScheme('wb-svmcm-pg');

  // Case A: Missing income -> CHECK DETAILS
  const checkProfile = makeProfile({
    education: { level: 'PG', course: 'M.Sc Physics', lastExamPercentage: 72 },
    family: { annualIncome: null, incomeRange: 'prefer_not_to_say', incomePreferNotToSay: true }
  });
  const checkRes = await buildApplicationKitPdfBytes(pgScheme, checkProfile, {}, 'en', REF_DATE);
  const checkParsed = await inspectPdf(checkRes.bytes);
  assertCleanGeometry(checkParsed, `${pgScheme.id}-check`);
  assert.equal(checkRes.model.eligibility.overallStatus, 'CHECK_DETAILS');
  assert.ok(checkRes.model.eligibility.rows.some((r) => r.result === 'verify'));
  assert.ok(!checkRes.model.eligibility.rows.some((r) => r.result === 'not_met'));
  assert.ok(checkParsed.fullText.includes('CHECK DETAILS'));

  // Case B: Income too high -> NOT ELIGIBLE
  const failProfile = makeProfile({
    education: { level: 'PG', course: 'M.Sc Physics', lastExamPercentage: 72 },
    family: { annualIncome: 450000, incomeRange: '2.5L-4.5L' }
  });
  const failRes = await buildApplicationKitPdfBytes(pgScheme, failProfile, {}, 'en', REF_DATE);
  const failParsed = await inspectPdf(failRes.bytes);
  assertCleanGeometry(failParsed, `${pgScheme.id}-fail`);
  assert.equal(failRes.model.eligibility.overallStatus, 'NOT_ELIGIBLE');
  assert.ok(failRes.model.eligibility.rows.some((r) => r.result === 'not_met'));
  assert.ok(failParsed.fullText.includes('NOT ELIGIBLE'));
});

test('4. Long-name scheme wraps cleanly without colliding with status chip and keeps clean geometry', async () => {
  const longScheme = findScheme('cen-pm-ssb-police'); // 95-char name
  const profile = makeProfile({
    education: { level: 'UG', course: 'B.Tech CSE', percentageClass12: 80, lastExamPercentage: 80 },
    special: { isDefenceWard: '' } // triggers Verify on defence ward
  });

  const res = await buildApplicationKitPdfBytes(longScheme, profile, {}, 'en', REF_DATE);
  const parsed = await inspectPdf(res.bytes);
  assertCleanGeometry(parsed, longScheme.id);
  assert.equal(res.model.eligibility.overallStatus, 'CHECK_DETAILS');
  assert.ok(parsed.fullText.includes("Prime Minister's Scholarship Scheme"));
  assert.ok(parsed.fullText.includes('CAPFs & AR'));
  assert.ok(parsed.fullText.includes('₹3,000/month'));
});

test('5. Hindi and Bangla kits embed Noto fonts, preserve scholarship names & Latin numbers, and include ₹', async () => {
  const stateScheme = findScheme('wb-svmcm-ug');
  const profile = makeProfile({
    personal: { name: 'Sourav Roy', gender: 'male' },
    education: { level: 'UG', course: 'B.Com Honours', percentageClass12: 75, lastExamPercentage: 75 }
  });

  for (const lang of ['hi', 'bn'] as LanguageCode[]) {
    const res = await buildApplicationKitPdfBytes(stateScheme, profile, {}, lang, REF_DATE);
    const parsed = await inspectPdf(res.bytes);
    assertCleanGeometry(parsed, `${stateScheme.id}-${lang}`);

    // Untranslated scheme name & Latin digits preserved
    assert.ok(parsed.fullText.includes('Swami Vivekananda Merit-cum-Means Scholarship (SVMCM) - UG General / Honors'));
    assert.ok(parsed.fullText.includes('₹2,00,000'));
    assert.ok(parsed.fullText.includes('Yogya'));

    if (lang === 'hi') {
      assert.ok(parsed.fullText.includes('आवेदन तैयारी डोजियर'));
      assert.ok(parsed.fullText.includes('पुरुष'));
    } else {
      assert.ok(parsed.fullText.includes('আবেদন প্রস্তুতি ডসিয়ার'));
      assert.ok(parsed.fullText.includes('পুরুষ'));
    }
  }
});

test('6. Multi-page overflow repeats navy header + gold line and prints accurate Page X of N footer', async () => {
  const base = findScheme('wb-svmcm-ug');
  const hugeScheme: Scholarship = {
    ...base,
    id: 'test-multipage-kit',
    documentsRequired: [
      'Class 10 marksheet',
      'Class 12 marksheet',
      'Latest semester/year marksheet',
      'Admission / bonafide certificate',
      'Income certificate (SDO/BDO)',
      'Domicile certificate',
      'Caste / Community certificate',
      'Bank passbook or cancelled cheque',
      'Passport photo (2 copies)',
      'Aadhaar ID proof',
      'Tuition fee receipt',
      'Hostel residence declaration certificate',
      'Parent declaration affidavit on non-judicial stamp paper',
      'Previous year attendance certificate from Head of Department',
      'Migration / Transfer certificate for university verification'
    ]
  };
  const profile = makeProfile();
  const res = await buildApplicationKitPdfBytes(hugeScheme, profile, {}, 'en', REF_DATE);
  const parsed = await inspectPdf(res.bytes);

  assert.ok(res.pageCount >= 2, `Expected multi-page overflow (>=2 pages), got ${res.pageCount}`);
  assertCleanGeometry(parsed, hugeScheme.id);

  for (let p = 1; p <= parsed.pageCount; p++) {
    const pageText = parsed.pages[p - 1].fullText;
    // Repeated header + accurate Page X of N on every page
    assert.ok(pageText.includes('APPLICATION PREPARATION DOSSIER'), `Page ${p} missing repeated header`);
    assert.ok(pageText.includes(`Page ${p} of ${parsed.pageCount}`), `Page ${p} missing Page X of N footer`);
  }
});

test('7. Null profile still renders one row per real scheme criterion with Verify and CHECK DETAILS', async () => {
  const schoolScheme = findScheme('wb-svmcm-hs');
  const res = await buildApplicationKitPdfBytes(schoolScheme, null, {}, 'en', REF_DATE);
  const parsed = await inspectPdf(res.bytes);

  assertCleanGeometry(parsed, 'null-profile');
  assert.ok(res.model.eligibility.rows.length >= 4);
  assert.ok(res.model.eligibility.rows.every((r) => r.result === 'verify'));
  assert.equal(res.model.eligibility.overallStatus, 'CHECK_DETAILS');
  assert.ok(parsed.fullText.includes('CHECK DETAILS'));
});

test('8. Verified badge appears in EN/HI/BN Application Kits only when account is verified', async () => {
  const scheme = findScheme('wb-svmcm-ug');

  const unverifiedProfile = makeProfile({ isAccountVerified: false });
  const unverifiedRes = await buildApplicationKitPdfBytes(scheme, unverifiedProfile, {}, 'en', REF_DATE);
  const unverifiedParsed = await inspectPdf(unverifiedRes.bytes);
  assert.equal(unverifiedRes.model.applicantVerified, false);
  assertCleanGeometry(unverifiedParsed, `${scheme.id}-unverified`);
  assert.ok(!/\bVerified\b/.test(unverifiedParsed.fullText));

  const verifiedProfile = makeProfile({ isAccountVerified: true });
  const expectedLabels: Record<LanguageCode, string> = {
    en: 'Verified',
    hi: 'सत्यापित',
    bn: 'যাচাইকৃত'
  };

  for (const lang of ['en', 'hi', 'bn'] as LanguageCode[]) {
    const res = await buildApplicationKitPdfBytes(scheme, verifiedProfile, {}, lang, REF_DATE);
    const parsed = await inspectPdf(res.bytes);
    assert.equal(res.model.applicantVerified, true);
    assert.equal(res.pageCount, 1);
    assertCleanGeometry(parsed, `${scheme.id}-verified-${lang}`);
    assert.ok(
      parsed.fullText.includes(expectedLabels[lang]),
      `Expected ${lang} Verified badge "${expectedLabels[lang]}" in PDF`
    );
  }
});
