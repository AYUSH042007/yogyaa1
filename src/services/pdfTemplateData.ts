/**
 * @file pdfTemplateData.ts
 * Builds the pure, fully verified view-model for the shared Application Kit PDF template
 * from live scholarship, student profile, and document checklist data.
 */

import type {
  Scholarship,
  StudentProfile,
  DocumentChecklist,
  LanguageCode,
  CriterionOutcome
} from '../types';
import {
  evaluateEligibility,
  getDocumentReadiness,
  normalizeScholarshipCriteria
} from './matcher';
import {
  getPdfCopy,
  formatPdfDate,
  formatPdfRupees,
  sanitizePdfText,
  translateCriterionLabel,
  translateCommonValue,
  getDocumentNote
} from './pdfI18n';

export type PdfChipTone = 'green' | 'amber' | 'red';
export type PdfCriterionResult = 'met' | 'not_met' | 'verify';
export type PdfOverallEligibility = 'ELIGIBLE' | 'CHECK_DETAILS' | 'NOT_ELIGIBLE';

export interface PdfProfileCell {
  label: string;
  value: string;
}

export interface PdfCriterionRow {
  key: string;
  criterion: string;
  requirement: string;
  yourProfile: string;
  result: PdfCriterionResult;
  resultLabel: string;
}

export interface PdfDocumentRow {
  name: string;
  note: string;
  ready: boolean;
  chipLabel: string;
}

export interface PdfReminderItem {
  lead: string;
  body: string;
}

export interface PdfKitModel {
  lang: LanguageCode;
  referenceId: string;
  generatedDateText: string;
  scheme: {
    name: string;
    provider: string;
    levelsText: string;
    statusLabel: string;
    statusTone: PdfChipTone;
    deadlineText: string;
    benefitText: string;
    portalUrl: string;
  };
  profileCells: PdfProfileCell[];
  applicantVerified: boolean;
  eligibility: {
    overallStatus: PdfOverallEligibility;
    overallLabel: string;
    overallTone: PdfChipTone;
    summarySentence: string;
    rows: PdfCriterionRow[];
  };
  documents: {
    readyCount: number;
    totalCount: number;
    rows: PdfDocumentRow[];
  };
  reminders: PdfReminderItem[];
  safeFileName: string;
}

function outcomeToResult(outcome: CriterionOutcome): PdfCriterionResult {
  if (outcome === 'PASS') return 'met';
  if (outcome === 'FAIL') return 'not_met';
  return 'verify';
}

function formatGenderValue(gender: string | undefined, lang: LanguageCode): string {
  const copy = getPdfCopy(lang);
  if (!gender) return copy.notProvided;
  if (gender === 'male') return copy.genderMale;
  if (gender === 'female') return copy.genderFemale;
  if (gender === 'other') return copy.genderOther;
  if (gender === 'prefer_not_to_say') return copy.preferNotToSay;
  return gender.charAt(0).toUpperCase() + gender.slice(1);
}

function formatEducationValue(profile: StudentProfile | null, lang: LanguageCode): string {
  const copy = getPdfCopy(lang);
  const edu = profile?.education;
  if (!edu || !edu.level) return copy.notProvided;
  const levelLabel =
    edu.level === 'school'
      ? edu.schoolClass
        ? `School (Class ${edu.schoolClass})`
        : 'School'
      : edu.level === 'diploma'
        ? 'Diploma'
        : edu.level === 'research'
          ? 'Research'
          : edu.level;
  const rawCourse = edu.course === 'Other' ? edu.courseOther || 'Other' : edu.course;
  const parts = [levelLabel];
  if (rawCourse) parts.push(rawCourse);
  if (edu.yearOfStudy && edu.level !== 'school') {
    const yrStr = String(edu.yearOfStudy).trim();
    parts.push(/\b(?:year|yr)\b/i.test(yrStr) ? yrStr : `Yr ${yrStr}`);
  }
  return sanitizePdfText(parts.join(' · '), lang);
}

function formatAcademicScores(profile: StudentProfile | null, lang: LanguageCode): string {
  const copy = getPdfCopy(lang);
  const edu = profile?.education;
  if (!edu) return copy.notProvided;
  const parts: string[] = [];
  if (typeof edu.percentageClass10 === 'number' && edu.percentageClass10 > 0) {
    parts.push(`10th: ${edu.percentageClass10}%`);
  }
  if (typeof edu.percentageClass12 === 'number' && edu.percentageClass12 > 0) {
    parts.push(`12th: ${edu.percentageClass12}%`);
  }
  if (typeof edu.lastExamPercentage === 'number' && edu.lastExamPercentage > 0) {
    parts.push(`Latest: ${edu.lastExamPercentage}%`);
  } else if (typeof edu.currentMarksOrCGPA === 'number' && edu.currentMarksOrCGPA > 0) {
    const suffix = edu.lastExamScale === 'percentage' ? '%' : ' CGPA';
    parts.push(`Latest: ${edu.currentMarksOrCGPA}${suffix}`);
  }
  return parts.length > 0 ? parts.join(' · ') : copy.notProvided;
}

function formatIncomeValue(profile: StudentProfile | null, lang: LanguageCode): string {
  const copy = getPdfCopy(lang);
  const fam = profile?.family;
  if (!fam) return copy.notStated;
  if (fam.incomePreferNotToSay || fam.incomeRange === 'prefer_not_to_say') {
    return copy.preferNotToSay;
  }
  if (typeof fam.annualIncome === 'number' && !Number.isNaN(fam.annualIncome) && fam.annualIncome >= 0) {
    return `${formatPdfRupees(fam.annualIncome)} ${copy.perYearSuffix}`;
  }
  if (fam.incomeRange && fam.incomeRange !== 'unknown') {
    return sanitizePdfText(`${fam.incomeRange} ${copy.perYearSuffix}`, lang);
  }
  return copy.notStated;
}

function formatSpecialAttributes(profile: StudentProfile | null, lang: LanguageCode): string {
  const copy = getPdfCopy(lang);
  const sp = profile?.special;
  if (!sp) return copy.noneSelected;
  const tags: string[] = [];
  if (sp.hasDisability === 'yes') {
    tags.push(
      typeof sp.disabilityPercentage === 'number' && sp.disabilityPercentage > 0
        ? `PwD (${sp.disabilityPercentage}%)`
        : 'PwD'
    );
  }
  if (sp.isSingleGirlChild === 'yes') tags.push('Single Girl Child');
  if (sp.isKanyashreeBeneficiary === 'yes') tags.push('Kanyashree');
  if (sp.isOrphan === 'yes') tags.push('Orphan');
  if (sp.isDefenceWard === 'yes' || sp.isArmedForcesOrPoliceWard) tags.push('Defence/Police Ward');
  if (sp.isFreedomFighterWard === 'yes') tags.push('Freedom Fighter Ward');
  if (sp.isFirstGenLearner === 'yes') tags.push('First-Gen Learner');
  if (sp.isCoveredOccupationWard === 'yes') {
    tags.push(
      sp.parentOccupation && sp.parentOccupation !== 'none'
        ? `Ward (${sp.parentOccupation})`
        : 'Covered Occupation Ward'
    );
  }
  if (sp.isBplOrRation === 'yes') tags.push('BPL / Ration');
  if (sp.isHosteller === 'yes') tags.push('Hosteller');
  if (sp.isSportsperson === 'yes') tags.push('Sportsperson');
  return tags.length > 0 ? sanitizePdfText(tags.join(', '), lang) : copy.noneSelected;
}

function buildCriteriaRowsForEmptyProfile(
  scholarship: Scholarship,
  lang: LanguageCode,
  refDate: Date
): PdfCriterionRow[] {
  const copy = getPdfCopy(lang);
  const criteria = normalizeScholarshipCriteria(scholarship);
  const rows: PdfCriterionRow[] = [];
  const refYmd = `${refDate.getFullYear()}-${String(refDate.getMonth() + 1).padStart(2, '0')}-${String(refDate.getDate()).padStart(2, '0')}`;

  if (scholarship.status === 'CLOSED' || scholarship.status === 'DISCONTINUED') {
    rows.push({
      key: 'status',
      criterion: translateCriterionLabel('status', 'Scheme status', lang),
      requirement: 'Active / Open',
      yourProfile: scholarship.status,
      result: 'not_met',
      resultLabel: copy.resNotMet
    });
  } else if (scholarship.deadline && /^\d{4}-\d{2}-\d{2}$/.test(scholarship.deadline) && scholarship.deadline < refYmd) {
    rows.push({
      key: 'deadline',
      criterion: translateCriterionLabel('deadline', 'Application deadline', lang),
      requirement: sanitizePdfText(`On or before ${formatPdfDate(scholarship.deadline)}`, lang),
      yourProfile: formatPdfDate(refDate),
      result: 'not_met',
      resultLabel: copy.resNotMet
    });
  }

  const pushVerify = (key: string, fallbackLabel: string, reqValue: string) => {
    rows.push({
      key,
      criterion: translateCriterionLabel(key, fallbackLabel, lang),
      requirement: sanitizePdfText(reqValue, lang),
      yourProfile: copy.notProvided,
      result: 'verify',
      resultLabel: copy.resVerify
    });
  };

  if (criteria.levels.length > 0) {
    const levelVal =
      criteria.schoolClasses && criteria.schoolClasses.length > 0
        ? `${criteria.levels.map((l) => l.toUpperCase()).join(', ')} (Class ${criteria.schoolClasses.join(', ')})`
        : criteria.levels.map((l) => l.toUpperCase()).join(', ');
    pushVerify('level', 'Education level', levelVal);
  }
  if (criteria.courses.length > 0) {
    pushVerify(
      'course',
      'Course / Stream',
      criteria.courses.slice(0, 6).join(', ') + (criteria.courses.length > 6 ? '…' : '')
    );
  }
  if (criteria.states !== 'all' && Array.isArray(criteria.states) && criteria.states.length > 0) {
    pushVerify('state', 'State of domicile', criteria.states.join(', '));
  }
  if (criteria.genders.length > 0) {
    pushVerify('gender', 'Gender', criteria.genders.map((g) => formatGenderValue(g, lang)).join(', '));
  }
  if (criteria.categories.length > 0) {
    pushVerify('category', 'Social category', criteria.categories.join(', '));
  }
  if (criteria.minorityCommunities.length > 0) {
    pushVerify('minority', 'Minority community', criteria.minorityCommunities.join(', '));
  }
  if (typeof criteria.maxIncome === 'number' && criteria.maxIncome > 0) {
    pushVerify('income', 'Annual family income', `≤ ${formatPdfRupees(criteria.maxIncome)}`);
  }
  if (typeof criteria.minPercentage === 'number' && criteria.minPercentage > 0) {
    const label =
      criteria.percentageBasis === 'class10'
        ? 'Class 10 marks'
        : criteria.percentageBasis === 'class12'
          ? 'Class 12 marks'
          : 'Qualifying exam marks';
    pushVerify('minPercentage', label, `≥ ${criteria.minPercentage}%`);
  } else if (typeof criteria.minCGPA === 'number' && criteria.minCGPA > 0) {
    pushVerify('minCGPA', 'Academic CGPA', `≥ ${criteria.minCGPA.toFixed(1)} CGPA`);
  }
  if (criteria.entranceExamRequired) {
    pushVerify('entranceExam', 'Entrance exam', criteria.entranceExamRequired.replace(/\|/g, ' / '));
  }
  if (typeof criteria.maxRank === 'number' || typeof criteria.minRank === 'number') {
    const reqRange =
      criteria.minRank != null && criteria.maxRank != null
        ? `Rank ${criteria.minRank}–${criteria.maxRank}`
        : criteria.maxRank != null
          ? `Rank ≤ ${criteria.maxRank}`
          : `Rank ≥ ${criteria.minRank}`;
    pushVerify('entranceRank', 'Entrance exam rank / score', reqRange);
  }
  if (typeof criteria.minAge === 'number' || typeof criteria.maxAge === 'number') {
    const ageLabel =
      criteria.minAge != null && criteria.maxAge != null
        ? `${criteria.minAge}–${criteria.maxAge} years`
        : criteria.maxAge != null
          ? `Up to ${criteria.maxAge} years`
          : `At least ${criteria.minAge} years`;
    pushVerify('age', 'Age limit', ageLabel);
  }
  if (criteria.instituteTypes.length > 0) {
    pushVerify('instituteType', 'Institution type', criteria.instituteTypes.join(', '));
  }
  if (criteria.areas && criteria.areas.length > 0) {
    pushVerify('area', 'Area (Rural / Urban)', criteria.areas.join(', '));
  }
  if (criteria.requiresDisability) {
    pushVerify('disability', 'Person with disability (PwD)', `Yes (≥ ${criteria.minDisabilityPercentage ?? 40}%)`);
  }
  if (criteria.requiresSingleGirlChild) pushVerify('singleGirlChild', 'Single girl child', 'Yes');
  if (criteria.requiresKanyashree) pushVerify('kanyashree', 'Kanyashree registration', 'Yes');
  if (criteria.requiresOrphan) pushVerify('orphan', 'Orphan / Loss of parents', 'Yes');
  if (criteria.requiresDefenceWard) pushVerify('defenceWard', 'Defence / Police ward', 'Yes');
  if (criteria.requiresFreedomFighterWard) pushVerify('freedomFighterWard', 'Freedom fighter ward', 'Yes');
  if (criteria.requiresFirstGen) pushVerify('firstGen', 'First-generation learner', 'Yes');
  if (criteria.requiresOccupation.length > 0) {
    pushVerify('occupation', 'Parent occupation', criteria.requiresOccupation.join(', '));
  }
  if (criteria.requiresBpl) pushVerify('bpl', 'BPL / Ration category', 'Yes');
  if (criteria.requiresHosteller) pushVerify('hosteller', 'Hosteller status', 'Yes');
  if (criteria.requiresSportsperson) pushVerify('sportsperson', 'Sportsperson achievement', 'Yes');
  if (criteria.notReceivingOtherScholarship) {
    pushVerify('otherScholarship', 'Not receiving another scholarship', 'No overlapping scholarship');
  }

  if (rows.length === 0) {
    pushVerify('general', 'General eligibility', 'Confirm scheme rules on official portal');
  }

  return rows;
}

function buildEligibilitySummarySentence(
  rows: PdfCriterionRow[],
  overallStatus: PdfOverallEligibility,
  lang: LanguageCode
): string {
  const metCount = rows.filter((r) => r.result === 'met').length;
  const notMetRows = rows.filter((r) => r.result === 'not_met');
  const verifyRows = rows.filter((r) => r.result === 'verify');

  if (overallStatus === 'ELIGIBLE') {
    if (lang === 'hi') {
      return `आपकी प्रोफाइल इस योजना के सभी ${rows.length} लागू पात्रता मानदंडों को पूरा करती है।`;
    }
    if (lang === 'bn') {
      return `আপনার প্রোফাইল এই প্রকল্পের প্রযোজ্য সকল ${rows.length}টি যোগ্যতার মানদণ্ড পূরণ করেছে।`;
    }
    return `Your profile meets all ${rows.length} applicable eligibility criteria for this scheme.`;
  }

  if (overallStatus === 'NOT_ELIGIBLE') {
    const names = notMetRows.slice(0, 2).map((r) => r.criterion).join(', ');
    const extra = notMetRows.length > 2 ? ` (+${notMetRows.length - 2})` : '';
    if (lang === 'hi') {
      return `आपकी प्रोफाइल ${notMetRows.length} मानदंड पूरा नहीं करती (${names}${extra}), इसलिए वर्तमान में आप पात्र नहीं हैं।`;
    }
    if (lang === 'bn') {
      return `আপনার প্রোফাইল ${notMetRows.length}টি শর্ত পূরণ করছে না (${names}${extra}), তাই বর্তমানে আবেদনযোগ্য নন।`;
    }
    return `Your profile does not meet ${notMetRows.length} required ${notMetRows.length === 1 ? 'criterion' : 'criteria'} (${names}${extra}).`;
  }

  const verifyNames = verifyRows.slice(0, 2).map((r) => r.criterion).join(', ');
  const extra = verifyRows.length > 2 ? ` (+${verifyRows.length - 2})` : '';
  if (lang === 'hi') {
    return `${metCount} मानदंड पूर्ण हैं, लेकिन आवेदन से पहले ${verifyRows.length} विवरण की पुष्टि आवश्यक है: ${verifyNames}${extra}।`;
  }
  if (lang === 'bn') {
    return `${metCount}টি শর্ত পূরণ হয়েছে, তবে আবেদনের আগে ${verifyRows.length}টি তথ্য যাচাই করা প্রয়োজন: ${verifyNames}${extra}।`;
  }
  return `You meet ${metCount} ${metCount === 1 ? 'criterion' : 'criteria'}, and ${verifyRows.length} ${verifyRows.length === 1 ? 'item requires' : 'items require'} verification before applying: ${verifyNames}${extra}.`;
}

function buildReminders(
  scholarship: Scholarship,
  rows: PdfCriterionRow[],
  daysLeft: number | null,
  lang: LanguageCode
): PdfReminderItem[] {
  const criteria = normalizeScholarshipCriteria(scholarship);
  const portalUrl = scholarship.portalUrl || scholarship.applyLink || '';
  let portalHost = 'official portal';
  if (portalUrl) {
    try {
      portalHost = new URL(portalUrl).hostname;
    } catch {
      portalHost = portalUrl;
    }
  }

  const verifyRows = rows.filter((r) => r.result === 'verify');
  const reminders: PdfReminderItem[] = [];

  if (lang === 'hi') {
    if (daysLeft !== null && daysLeft >= 0 && daysLeft <= 7) {
      reminders.push({
        lead: `शीघ्र अंतिम तिथि (${daysLeft} दिन शेष):`,
        body: `अंतिम दिन पोर्टल ट्रैफिक से बचने के लिए ${formatPdfDate(scholarship.deadline)} से पहले आवेदन जमा करें।`
      });
    } else {
      reminders.push({
        lead: 'आधिकारिक पोर्टल जांच:',
        body: `आवेदन से पहले ${portalHost} पर वर्तमान सत्र की तिथियां और संस्थान सत्यापन नियम अवश्य जांचें।`
      });
    }
    reminders.push({
      lead: 'आधार-DBT बैंक सीडिंग:',
      body: 'छात्रवृत्ति राशि प्राप्त करने के लिए आपका बैंक खाता NPCI मैपर पर Aadhaar से सक्रिय रूप से जुड़ा होना चाहिए।'
    });
    if (criteria.incompleteReasons && criteria.incompleteReasons.length > 0) {
      reminders.push({
        lead: 'योजना-विशेष शर्त:',
        body: sanitizePdfText(criteria.incompleteReasons[0], lang)
      });
    } else if (typeof criteria.maxIncome === 'number' && criteria.maxIncome > 0) {
      reminders.push({
        lead: 'आय प्रमाण पत्र वैधता:',
        body: `SDO/BDO या सक्षम प्राधिकारी द्वारा जारी वैध पारिवारिक आय प्रमाण पत्र (${formatPdfRupees(criteria.maxIncome)} सीमा के भीतर) अपलोड करें।`
      });
    } else if (criteria.entranceExamRequired) {
      reminders.push({
        lead: 'प्रवेश परीक्षा स्कोरकार्ड:',
        body: `अपना आधिकारिक ${criteria.entranceExamRequired.replace(/\|/g, ' / ')} रैंक कार्ड और प्रवेश आवंटन पत्र तैयार रखें।`
      });
    }
    if (verifyRows.length > 0) {
      reminders.push({
        lead: 'प्रोफाइल सत्यापन:',
        body: `सबमिट करने से पहले ये विवरण जांचें: ${verifyRows.slice(0, 3).map((r) => r.criterion).join(', ')}।`
      });
    } else {
      reminders.push({
        lead: 'एकल छात्रवृत्ति नियम:',
        body: 'एक ही शैक्षणिक वर्ष के लिए एक साथ दो समान सरकारी छात्रवृत्तियों में आवेदन करने से बचें।'
      });
    }
    return reminders.slice(0, 4);
  }

  if (lang === 'bn') {
    if (daysLeft !== null && daysLeft >= 0 && daysLeft <= 7) {
      reminders.push({
        lead: `শেষ তারিখ আসন্ন (${daysLeft} দিন বাকি):`,
        body: `শেষ মুহূর্তের পোর্টাল ভিড় এড়াতে ${formatPdfDate(scholarship.deadline)} তারিখের আগেই আবেদন জমা দিন।`
      });
    } else {
      reminders.push({
        lead: 'অফিসিয়াল পোর্টাল যাচাই:',
        body: `আবেদনের আগে ${portalHost} পোর্টালে চলতি বছরের বিজ্ঞপ্তি ও প্রতিষ্ঠানের অনুমোদনের নিয়ম দেখে নিন।`
      });
    }
    reminders.push({
      lead: 'আধার-DBT ব্যাংক সংযোগ:',
      body: 'বৃত্তির টাকা সরাসরি পেতে আপনার ব্যাংক অ্যাকাউন্ট NPCI ম্যাপারে Aadhaar-এর সাথে সক্রিয়ভাবে যুক্ত থাকতে হবে।'
    });
    if (criteria.incompleteReasons && criteria.incompleteReasons.length > 0) {
      reminders.push({
        lead: 'প্রকল্প-নির্দিষ্ট শর্ত:',
        body: sanitizePdfText(criteria.incompleteReasons[0], lang)
      });
    } else if (typeof criteria.maxIncome === 'number' && criteria.maxIncome > 0) {
      reminders.push({
        lead: 'আয়ের শংসাপত্রের বৈধতা:',
        body: `SDO/BDO বা সক্ষম কর্তৃপক্ষের স্বাক্ষরিত বৈধ পারিবারিক আয়ের শংসাপত্র (${formatPdfRupees(criteria.maxIncome)} সীমার মধ্যে) আপলোড করুন।`
      });
    } else if (criteria.entranceExamRequired) {
      reminders.push({
        lead: 'প্রবেশিকা স্কোরকার্ড:',
        body: `আপনার অফিসিয়াল ${criteria.entranceExamRequired.replace(/\|/g, ' / ')} র‍্যাঙ্ক কার্ড ও ভর্তি অ্যালটমেন্ট লেটার প্রস্তুত রাখুন।`
      });
    }
    if (verifyRows.length > 0) {
      reminders.push({
        lead: 'তথ্য যাচাই প্রয়োজন:',
        body: `চূড়ান্ত জমা দেওয়ার আগে এই বিষয়গুলো নিশ্চিত করুন: ${verifyRows.slice(0, 3).map((r) => r.criterion).join(', ')}।`
      });
    } else {
      reminders.push({
        lead: 'একক বৃত্তির নিয়ম:',
        body: 'একই শিক্ষাবর্ষে একাধিক সমান্তরাল সরকারি বৃত্তিতে আবেদন করলে আবেদন বাতিল হতে পারে।'
      });
    }
    return reminders.slice(0, 4);
  }

  // English
  if (daysLeft !== null && daysLeft >= 0 && daysLeft <= 7) {
    reminders.push({
      lead: `Closing Soon (${daysLeft === 0 ? 'Today' : `${daysLeft}d left`}):`,
      body: `Submit on ${portalHost} before ${formatPdfDate(scholarship.deadline)} to avoid last-day server congestion.`
    });
  } else {
    reminders.push({
      lead: 'Official Portal Verification:',
      body: `Confirm active cycle dates, institute verification deadlines, and renewal rules directly on ${portalHost}.`
    });
  }

  reminders.push({
    lead: 'Aadhaar-DBT Bank Seeding:',
    body: 'Keep your own bank account active and seeded with Aadhaar on the NPCI mapper for Direct Benefit Transfer.'
  });

  if (criteria.incompleteReasons && criteria.incompleteReasons.length > 0) {
    reminders.push({
      lead: 'Scheme-Specific Condition:',
      body: sanitizePdfText(criteria.incompleteReasons[0], lang)
    });
  } else if (typeof criteria.maxIncome === 'number' && criteria.maxIncome > 0) {
    reminders.push({
      lead: 'Income Certificate Rule:',
      body: `Obtain a valid SDO/BDO/competent authority family income certificate confirming ≤ ${formatPdfRupees(criteria.maxIncome)}/year.`
    });
  } else if (criteria.entranceExamRequired) {
    reminders.push({
      lead: 'Entrance Exam Proof:',
      body: `Keep your official ${criteria.entranceExamRequired.replace(/\|/g, ' / ')} scorecard and college allotment letter ready to upload.`
    });
  } else if (criteria.requiresDisability) {
    reminders.push({
      lead: 'Disability Certificate:',
      body: `Upload a valid UDID card or Medical Board certificate confirming ≥ ${criteria.minDisabilityPercentage ?? 40}% disability.`
    });
  } else if (criteria.states !== 'all' && criteria.states.includes('West Bengal')) {
    reminders.push({
      lead: 'West Bengal Verification:',
      body: 'Get institutional Head/Principal verification done promptly after uploading domicile and marksheets.'
    });
  }

  if (verifyRows.length > 0) {
    reminders.push({
      lead: 'Check Details Before Applying:',
      body: `Confirm these ${verifyRows.length === 1 ? 'item' : 'items'} in your profile/documents: ${verifyRows.slice(0, 3).map((r) => r.criterion).join(', ')}.`
    });
  } else {
    reminders.push({
      lead: 'Single Scholarship Rule:',
      body: 'Avoid holding overlapping government scholarships for the same course year unless explicitly permitted by both schemes.'
    });
  }

  return reminders.slice(0, 4);
}

export function buildPdfKitModel(
  scholarship: Scholarship,
  profile: StudentProfile | null,
  checklist: DocumentChecklist,
  lang: LanguageCode = 'en',
  referenceDate?: Date,
  isAccountVerified?: boolean
): PdfKitModel {
  const now = referenceDate ?? new Date();
  const copy = getPdfCopy(lang);
  const evaluation = evaluateEligibility(scholarship, profile, 'en', now);
  const criteria = normalizeScholarshipCriteria(scholarship);

  // Deadline & status badge
  let daysLeft: number | null = null;
  if (scholarship.deadline && /^\d{4}-\d{2}-\d{2}$/.test(scholarship.deadline)) {
    const target = new Date(`${scholarship.deadline}T23:59:59`);
    if (!Number.isNaN(target.getTime())) {
      daysLeft = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    }
  }

  let statusLabel = copy.statusOpen;
  let statusTone: PdfChipTone = 'green';
  if (evaluation.isExpiredOrClosed || scholarship.status === 'CLOSED' || scholarship.status === 'DISCONTINUED') {
    statusLabel = copy.statusClosed;
    statusTone = 'red';
  } else if (scholarship.status === 'OPEN') {
    if (daysLeft !== null && daysLeft >= 0 && daysLeft <= 7) {
      statusLabel = copy.statusClosingSoon;
      statusTone = 'amber';
    } else {
      statusLabel = copy.statusOpen;
      statusTone = 'green';
    }
  } else if (scholarship.status === 'CHECK OFFICIAL SITE') {
    statusLabel = copy.statusCheckPortal;
    statusTone = 'amber';
  } else if (scholarship.status === 'EXAM-CYCLE BASED') {
    statusLabel = copy.statusExamCycle;
    statusTone = 'amber';
  } else if (scholarship.status === 'RENEWAL ONLY') {
    statusLabel = copy.statusRenewalOnly;
    statusTone = 'amber';
  } else {
    statusLabel = copy.statusCheckPortal;
    statusTone = 'amber';
  }

  const levelsText = (scholarship.level || criteria.levels || [])
    .map((l) => (l === 'school' ? 'School' : l === 'diploma' ? 'Diploma' : l === 'research' ? 'Research' : l))
    .join(', ');

  // Applicant profile 3x3 cells
  const domicileParts: string[] = [];
  if (profile?.domicile?.state) domicileParts.push(profile.domicile.state);
  else if (profile?.domicile?.isWestBengalResident) domicileParts.push('West Bengal');
  if (profile?.domicile?.district) domicileParts.push(profile.domicile.district);

  const categoryParts: string[] = [];
  if (profile?.category && profile.category !== 'prefer_not_to_say') categoryParts.push(profile.category);
  else if (profile?.category === 'prefer_not_to_say') categoryParts.push(copy.preferNotToSay);
  if (profile?.minorityCommunity && profile.minorityCommunity !== 'none' && profile.minorityCommunity !== 'prefer_not_to_say') {
    categoryParts.push(profile.minorityCommunity);
  }

  const instParts: string[] = [];
  if (profile?.education?.instituteType) {
    const it = profile.education.instituteType;
    instParts.push(it.charAt(0).toUpperCase() + it.slice(1));
  }
  if (profile?.domicile?.area && profile.domicile.area !== 'prefer_not_to_say') {
    const ar = profile.domicile.area.replace('_', '-');
    instParts.push(ar.charAt(0).toUpperCase() + ar.slice(1));
  }

  const profileCells: PdfProfileCell[] = [
    { label: copy.profName, value: sanitizePdfText(profile?.personal?.name || copy.notProvided, lang) },
    { label: copy.profGender, value: formatGenderValue(profile?.personal?.gender, lang) },
    { label: copy.profEducation, value: formatEducationValue(profile, lang) },
    { label: copy.profMarks, value: formatAcademicScores(profile, lang) },
    { label: copy.profDomicile, value: domicileParts.length > 0 ? sanitizePdfText(domicileParts.join(', '), lang) : copy.notProvided },
    { label: copy.profCategory, value: categoryParts.length > 0 ? sanitizePdfText(categoryParts.join(' · '), lang) : copy.notProvided },
    { label: copy.profIncome, value: formatIncomeValue(profile, lang) },
    { label: copy.profInstitute, value: instParts.length > 0 ? sanitizePdfText(instParts.join(' · '), lang) : copy.notProvided },
    { label: copy.profSpecial, value: formatSpecialAttributes(profile, lang) }
  ];

  // Eligibility match rows: strictly one row per real criterion of THAT scheme
  const criterionRows: PdfCriterionRow[] =
    evaluation.criteriaChecks.length > 0
      ? evaluation.criteriaChecks.map((chk) => {
          const result = outcomeToResult(chk.outcome);
          return {
            key: chk.key,
            criterion: translateCriterionLabel(chk.key, chk.label, lang),
            requirement: translateCommonValue(chk.requiredValue, lang),
            yourProfile: translateCommonValue(chk.studentValue, lang),
            result,
            resultLabel:
              result === 'met' ? copy.resMet : result === 'not_met' ? copy.resNotMet : copy.resVerify
          };
        })
      : buildCriteriaRowsForEmptyProfile(scholarship, lang, now);

  // Strict invariant: overall status ALWAYS matches the table rows
  const hasNotMet = criterionRows.some((r) => r.result === 'not_met');
  const hasVerify = criterionRows.some((r) => r.result === 'verify');
  const overallStatus: PdfOverallEligibility = hasNotMet
    ? 'NOT_ELIGIBLE'
    : hasVerify
      ? 'CHECK_DETAILS'
      : 'ELIGIBLE';

  const overallLabel =
    overallStatus === 'ELIGIBLE'
      ? copy.chipEligible
      : overallStatus === 'CHECK_DETAILS'
        ? copy.chipCheckDetails
        : copy.chipNotEligible;

  const overallTone: PdfChipTone =
    overallStatus === 'ELIGIBLE' ? 'green' : overallStatus === 'CHECK_DETAILS' ? 'amber' : 'red';

  const summarySentence = buildEligibilitySummarySentence(criterionRows, overallStatus, lang);

  // Required Documents
  const readiness = getDocumentReadiness(scholarship, checklist || {});
  const docRows: PdfDocumentRow[] = (scholarship.documentsRequired || []).map((docName) => {
    const ready = readiness.readyDocuments.includes(docName);
    return {
      name: sanitizePdfText(docName, lang),
      note: getDocumentNote(docName, ready, lang),
      ready,
      chipLabel: ready ? copy.docChipReady : copy.docChipPending
    };
  });

  const safeSlug = scholarship.name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 32);

  return {
    lang,
    referenceId: `YG-${scholarship.id.toUpperCase()}`,
    generatedDateText: formatPdfDate(now),
    scheme: {
      name: sanitizePdfText(scholarship.name, 'en', true),
      provider: sanitizePdfText(scholarship.provider, 'en', true),
      levelsText: levelsText || 'All levels',
      statusLabel,
      statusTone,
      deadlineText: scholarship.deadline ? formatPdfDate(scholarship.deadline) : copy.checkOfficialPortal,
      benefitText: scholarship.amount ? sanitizePdfText(scholarship.amount, lang) : copy.checkOfficialPortal,
      portalUrl: (scholarship.portalUrl || scholarship.applyLink || '').trim()
    },
    profileCells,
    applicantVerified: Boolean(isAccountVerified ?? profile?.isAccountVerified),
    eligibility: {
      overallStatus,
      overallLabel,
      overallTone,
      summarySentence,
      rows: criterionRows
    },
    documents: {
      readyCount: readiness.readyDocuments.length,
      totalCount: (scholarship.documentsRequired || []).length,
      rows: docRows
    },
    reminders: buildReminders(scholarship, criterionRows, daysLeft, lang),
    safeFileName: `Yogya_${safeSlug || 'Scholarship'}_Kit.pdf`
  };
}
