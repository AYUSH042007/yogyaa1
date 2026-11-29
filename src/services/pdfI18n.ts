/**
 * @file pdfI18n.ts
 * Trilingual (en / hi / bn) text dictionary and safe formatting helpers
 * for the Yogya Application Preparation Dossier PDF template.
 */

import type { LanguageCode } from '../types';

export interface PdfCopy {
  dossierSubtitle: string;
  referenceLabel: string;
  generatedLabel: string;
  providerLabel: string;
  levelLabel: string;
  deadlineLabel: string;
  benefitLabel: string;
  officialPortalLabel: string;
  checkOfficialPortal: string;
  statusOpen: string;
  statusClosingSoon: string;
  statusClosed: string;
  statusCheckPortal: string;
  statusExamCycle: string;
  statusRenewalOnly: string;
  secApplicantProfile: string;
  verifiedBadge: string;
  profName: string;
  profGender: string;
  profEducation: string;
  profMarks: string;
  profDomicile: string;
  profCategory: string;
  profIncome: string;
  profInstitute: string;
  profSpecial: string;
  notProvided: string;
  notStated: string;
  preferNotToSay: string;
  noneSelected: string;
  genderMale: string;
  genderFemale: string;
  genderOther: string;
  perYearSuffix: string;
  secEligibilityMatch: string;
  chipEligible: string;
  chipCheckDetails: string;
  chipNotEligible: string;
  colCriterion: string;
  colRequirement: string;
  colProfile: string;
  colResult: string;
  resMet: string;
  resNotMet: string;
  resVerify: string;
  secRequiredDocs: string;
  docChipReady: string;
  docChipPending: string;
  noDocsListed: string;
  secBeforeSubmit: string;
  disclaimer: string;
  footerTagline: string;
}

const PDF_COPY: Record<LanguageCode, PdfCopy> = {
  en: {
    dossierSubtitle: 'APPLICATION PREPARATION DOSSIER',
    referenceLabel: 'Reference',
    generatedLabel: 'Generated',
    providerLabel: 'Provider',
    levelLabel: 'Level',
    deadlineLabel: 'Deadline',
    benefitLabel: 'Benefit',
    officialPortalLabel: 'Official portal',
    checkOfficialPortal: 'Check official portal',
    statusOpen: 'Open',
    statusClosingSoon: 'Closing soon',
    statusClosed: 'Closed',
    statusCheckPortal: 'Check portal',
    statusExamCycle: 'Exam cycle',
    statusRenewalOnly: 'Renewal only',
    secApplicantProfile: 'APPLICANT PROFILE',
    verifiedBadge: 'Verified',
    profName: 'Full name',
    profGender: 'Gender',
    profEducation: 'Education level',
    profMarks: 'Academic scores',
    profDomicile: 'Domicile state',
    profCategory: 'Social category',
    profIncome: 'Annual family income',
    profInstitute: 'Institution & area',
    profSpecial: 'Special attributes',
    notProvided: 'Not provided',
    notStated: 'Not stated',
    preferNotToSay: 'Prefer not to say',
    noneSelected: 'None',
    genderMale: 'Male',
    genderFemale: 'Female',
    genderOther: 'Other',
    perYearSuffix: '/ year',
    secEligibilityMatch: 'ELIGIBILITY MATCH',
    chipEligible: 'ELIGIBLE',
    chipCheckDetails: 'CHECK DETAILS',
    chipNotEligible: 'NOT ELIGIBLE',
    colCriterion: 'Criterion',
    colRequirement: 'Requirement',
    colProfile: 'Your profile',
    colResult: 'Result',
    resMet: 'Met',
    resNotMet: 'Not met',
    resVerify: 'Verify',
    secRequiredDocs: 'REQUIRED DOCUMENTS',
    docChipReady: 'Ready',
    docChipPending: 'Pending',
    noDocsListed: 'Verify the required documents directly on the official portal.',
    secBeforeSubmit: 'Before you submit',
    disclaimer:
      'This site is a guide. Eligibility is decided by the scholarship provider. Always confirm details and apply on the official portal.',
    footerTagline: 'Yogya — Find every scholarship you deserve.'
  },
  hi: {
    dossierSubtitle: 'आवेदन तैयारी डोजियर',
    referenceLabel: 'संदर्भ',
    generatedLabel: 'तैयार',
    providerLabel: 'प्रदाता',
    levelLabel: 'स्तर',
    deadlineLabel: 'अंतिम तिथि',
    benefitLabel: 'छात्रवृत्ति राशि',
    officialPortalLabel: 'आधिकारिक पोर्टल',
    checkOfficialPortal: 'आधिकारिक पोर्टल देखें',
    statusOpen: 'खुला है',
    statusClosingSoon: 'शीघ्र बंद',
    statusClosed: 'बंद',
    statusCheckPortal: 'पोर्टल देखें',
    statusExamCycle: 'परीक्षा चक्र',
    statusRenewalOnly: 'केवल नवीनीकरण',
    secApplicantProfile: 'आवेदक प्रोफाइल',
    verifiedBadge: 'सत्यापित',
    profName: 'पूरा नाम',
    profGender: 'लिंग',
    profEducation: 'शिक्षा स्तर',
    profMarks: 'शैक्षणिक अंक',
    profDomicile: 'निवास राज्य',
    profCategory: 'सामाजिक श्रेणी',
    profIncome: 'वार्षिक पारिवारिक आय',
    profInstitute: 'संस्थान व क्षेत्र',
    profSpecial: 'विशेष विवरण',
    notProvided: 'उपलब्ध नहीं',
    notStated: 'उल्लिखित नहीं',
    preferNotToSay: 'बताना नहीं चाहते',
    noneSelected: 'कोई नहीं',
    genderMale: 'पुरुष',
    genderFemale: 'महिला',
    genderOther: 'अन्य',
    perYearSuffix: '/ वर्ष',
    secEligibilityMatch: 'पात्रता मिलान',
    chipEligible: 'पात्र',
    chipCheckDetails: 'विवरण जांचें',
    chipNotEligible: 'पात्र नहीं',
    colCriterion: 'मानदंड',
    colRequirement: 'आवश्यक शर्त',
    colProfile: 'आपकी प्रोफाइल',
    colResult: 'परिणाम',
    resMet: 'पूर्ण',
    resNotMet: 'अपूर्ण',
    resVerify: 'जांचें',
    secRequiredDocs: 'आवश्यक दस्तावेज़',
    docChipReady: 'तैयार',
    docChipPending: 'शेष',
    noDocsListed: 'आवश्यक दस्तावेज़ों की पुष्टि सीधे आधिकारिक पोर्टल पर करें।',
    secBeforeSubmit: 'आवेदन जमा करने से पहले',
    disclaimer:
      'यह साइट केवल एक मार्गदर्शक है। अंतिम पात्रता का निर्णय छात्रवृत्ति प्रदाता द्वारा किया जाता है। हमेशा आधिकारिक पोर्टल पर पुष्टि करें और आवेदन करें।',
    footerTagline: 'Yogya — हर वह छात्रवृत्ति खोजें जिसके आप हकदार हैं।'
  },
  bn: {
    dossierSubtitle: 'আবেদন প্রস্তুতি ডসিয়ার',
    referenceLabel: 'রেফারেন্স',
    generatedLabel: 'তৈরি',
    providerLabel: 'প্রদানকারী',
    levelLabel: 'স্তর',
    deadlineLabel: 'শেষ তারিখ',
    benefitLabel: 'বৃত্তির পরিমাণ',
    officialPortalLabel: 'অফিসিয়াল পোর্টাল',
    checkOfficialPortal: 'অফিসিয়াল পোর্টাল দেখুন',
    statusOpen: 'খোলা',
    statusClosingSoon: 'শীঘ্রই বন্ধ',
    statusClosed: 'বন্ধ',
    statusCheckPortal: 'পোর্টাল দেখুন',
    statusExamCycle: 'পরীক্ষা চক্র',
    statusRenewalOnly: 'শুধুমাত্র নবীকরণ',
    secApplicantProfile: 'আবেদনকারীর প্রোফাইল',
    verifiedBadge: 'যাচাইকৃত',
    profName: 'পুরো নাম',
    profGender: 'লিঙ্গ',
    profEducation: 'শিক্ষা স্তর',
    profMarks: 'শিক্ষাগত নম্বর',
    profDomicile: 'বাসস্থানের রাজ্য',
    profCategory: 'সামাজিক শ্রেণি',
    profIncome: 'বার্ষিক পারিবারিক আয়',
    profInstitute: 'প্রতিষ্ঠান ও এলাকা',
    profSpecial: 'বিশেষ তথ্য',
    notProvided: 'দেওয়া হয়নি',
    notStated: 'উল্লিখিত নয়',
    preferNotToSay: 'জানাতে অনিচ্ছুক',
    noneSelected: 'কিছুই নয়',
    genderMale: 'পুরুষ',
    genderFemale: 'মহিলা',
    genderOther: 'অন্যান্য',
    perYearSuffix: '/ বছর',
    secEligibilityMatch: 'যোগ্যতা যাচাই',
    chipEligible: 'যোগ্য',
    chipCheckDetails: 'তথ্য যাচাই করুন',
    chipNotEligible: 'যোগ্য নন',
    colCriterion: 'মানদণ্ড',
    colRequirement: 'প্রয়োজনীয় শর্ত',
    colProfile: 'আপনার প্রোফাইল',
    colResult: 'ফলাফল',
    resMet: 'পূরণ',
    resNotMet: 'অপূর্ণ',
    resVerify: 'যাচাই',
    secRequiredDocs: 'প্রয়োজনীয় নথিপত্র',
    docChipReady: 'প্রস্তুত',
    docChipPending: 'বাকি',
    noDocsListed: 'প্রয়োজনীয় নথিপত্র সরাসরি অফিসিয়াল পোর্টালে যাচাই করুন।',
    secBeforeSubmit: 'আবেদন জমা দেওয়ার আগে',
    disclaimer:
      'এই সাইটটি একটি নির্দেশিকা। যোগ্যতা নির্ধারণ করে বৃত্তি প্রদানকারী সংস্থা। সর্বদা অফিসিয়াল পোর্টালে তথ্য নিশ্চিত করে আবেদন করুন।',
    footerTagline: 'Yogya — আপনার প্রাপ্য প্রতিটি বৃত্তি খুঁজে নিন।'
  }
};

export function getPdfCopy(lang: LanguageCode): PdfCopy {
  return PDF_COPY[lang] || PDF_COPY.en;
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Formats an ISO or parseable date cleanly as "15 Dec 2026" using Latin digits.
 */
export function formatPdfDate(dateInput: string | Date | undefined | null): string {
  if (!dateInput) return '';
  if (dateInput instanceof Date) {
    if (Number.isNaN(dateInput.getTime())) return '';
    return `${dateInput.getDate()} ${MONTHS_EN[dateInput.getMonth()]} ${dateInput.getFullYear()}`;
  }
  const raw = dateInput.trim();
  if (!raw) return '';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    if (month >= 0 && month < 12 && day >= 1 && day <= 31) {
      return `${day} ${MONTHS_EN[month]} ${year}`;
    }
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return sanitizePdfText(raw);
  return `${parsed.getDate()} ${MONTHS_EN[parsed.getMonth()]} ${parsed.getFullYear()}`;
}

/**
 * Formats an integer amount in Indian numbering format with ₹ (never "Rs" or "¹").
 */
export function formatPdfRupees(amount: number): string {
  return `₹${new Intl.NumberFormat('en-IN').format(amount)}`;
}

/**
 * Normalizes text for embedded TTF PDF rendering:
 * - Replaces legacy "Rs." / "Rs " / "INR " prefixes with ₹
 * - Strips stray superscript-1 ("¹") artifacts if any
 * - Normalizes non-supported comparison symbols when rendering in Noto fonts
 */
export function sanitizePdfText(text: string, lang: LanguageCode = 'en', forceLatin = false): string {
  let out = String(text ?? '')
    .replace(/\bRs\.?\s*/gi, '₹')
    .replace(/\bINR\s+/g, '₹')
    .replace(/\u00B9/g, '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Noto Sans Devanagari and Noto Sans Bengali lack U+2264 (≤) and U+2265 (≥)
  if (!forceLatin && lang !== 'en') {
    out = out
      .replace(/≤\s*/g, lang === 'hi' ? 'अधिकतम ' : 'সর্বোচ্চ ')
      .replace(/≥\s*/g, lang === 'hi' ? 'न्यूनतम ' : 'ন্যূনতম ');
  }
  return out;
}

export function formatDocsReadyCounter(ready: number, total: number, lang: LanguageCode): string {
  if (lang === 'hi') return `${total} में से ${ready} तैयार`;
  if (lang === 'bn') return `${total}-এর মধ্যে ${ready}টি প্রস্তুত`;
  return `${ready} of ${total} ready`;
}

export function formatPageCounter(page: number, total: number, lang: LanguageCode): string {
  if (lang === 'hi') return `पृष्ठ ${page} / ${total}`;
  if (lang === 'bn') return `পৃষ্ঠা ${page} / ${total}`;
  return `Page ${page} of ${total}`;
}

const CRITERION_LABELS_HI: Record<string, string> = {
  status: 'योजना स्थिति',
  deadline: 'आवेदन अंतिम तिथि',
  level: 'शिक्षा स्तर',
  schoolClass: 'विद्यालय कक्षा',
  course: 'पाठ्यक्रम / संकाय',
  state: 'निवास राज्य',
  gender: 'लिंग',
  category: 'सामाजिक श्रेणी',
  minority: 'अल्पसंख्यक समुदाय',
  income: 'वार्षिक पारिवारिक आय',
  minPercentage: 'न्यूनतम अंक (%)',
  minCGPA: 'न्यूनतम CGPA',
  meritMarks: 'शैक्षणिक योग्यता अंक',
  entranceExam: 'प्रवेश परीक्षा',
  entranceRank: 'प्रवेश परीक्षा रैंक',
  age: 'आयु सीमा',
  instituteType: 'संस्थान का प्रकार',
  area: 'निवास क्षेत्र',
  disability: 'दिव्यांगजन (PwD)',
  singleGirlChild: 'इकलौती कन्या संतान',
  kanyashree: 'कन्याश्री पंजीकरण',
  orphan: 'अनाथ स्थिति',
  defenceWard: 'रक्षा / पुलिस आश्रित',
  freedomFighterWard: 'स्वतंत्रता सेनानी आश्रित',
  firstGen: 'प्रथम पीढ़ी शिक्षार्थी',
  occupation: 'अभिभावक व्यवसाय',
  bpl: 'BPL / राशन श्रेणी',
  hosteller: 'छात्रावास निवासी',
  sportsperson: 'खिलाड़ी उपलब्धि',
  otherScholarship: 'अन्य छात्रवृत्ति स्थिति',
  general: 'सामान्य पात्रता'
};

const CRITERION_LABELS_BN: Record<string, string> = {
  status: 'প্রকল্পের অবস্থা',
  deadline: 'আবেদনের শেষ তারিখ',
  level: 'শিক্ষা স্তর',
  schoolClass: 'বিদ্যালয়ের শ্রেণি',
  course: 'পাঠ্যক্রম / বিভাগ',
  state: 'বাসস্থানের রাজ্য',
  gender: 'লিঙ্গ',
  category: 'সামাজিক শ্রেণি',
  minority: 'সংখ্যালঘু সম্প্রদায়',
  income: 'বার্ষিক পারিবারিক আয়',
  minPercentage: 'ন্যূনতম নম্বর (%)',
  minCGPA: 'ন্যূনতম CGPA',
  meritMarks: 'মেধা নম্বর',
  entranceExam: 'প্রবেশিকা পরীক্ষা',
  entranceRank: 'প্রবেশিকা র‍্যাঙ্ক',
  age: 'বয়স সীমা',
  instituteType: 'প্রতিষ্ঠানের ধরন',
  area: 'বসবাসের এলাকা',
  disability: 'বিশেষ চাহিদাসম্পন্ন (PwD)',
  singleGirlChild: 'একমাত্র কন্যা সন্তান',
  kanyashree: 'কন্যাশ্রী নিবন্ধন',
  orphan: 'অনাথ অবস্থা',
  defenceWard: 'প্রতিরক্ষা / পুলিশ পোষ্য',
  freedomFighterWard: 'স্বাধীনতা সংগ্রামী পোষ্য',
  firstGen: 'প্রথম প্রজন্মের শিক্ষার্থী',
  occupation: 'অভিভাবকের পেশা',
  bpl: 'BPL / রেশন শ্রেণি',
  hosteller: 'হোস্টেল আবাসিক',
  sportsperson: 'ক্রীড়া কৃতিত্ব',
  otherScholarship: 'অন্য বৃত্তির অবস্থা',
  general: 'সাধারণ যোগ্যতা'
};

export function translateCriterionLabel(key: string, fallbackEnLabel: string, lang: LanguageCode): string {
  if (lang === 'hi') return CRITERION_LABELS_HI[key] || fallbackEnLabel;
  if (lang === 'bn') return CRITERION_LABELS_BN[key] || fallbackEnLabel;
  return fallbackEnLabel;
}

export function translateCommonValue(value: string, lang: LanguageCode): string {
  const trimmed = value.trim();
  const lower = trimmed.toLowerCase();
  if (lang === 'en') {
    if (lower === 'male') return 'Male';
    if (lower === 'female') return 'Female';
    if (lower === 'other') return 'Other';
    return sanitizePdfText(trimmed, lang);
  }
  const copy = getPdfCopy(lang);
  if (lower === 'not specified' || lower === 'not provided') return copy.notProvided;
  if (lower === 'not answered') return lang === 'hi' ? 'उत्तर नहीं दिया' : 'উত্তর দেওয়া হয়নি';
  if (lower === 'prefer not to say') return copy.preferNotToSay;
  if (lower === 'yes') return lang === 'hi' ? 'हाँ' : 'হ্যাঁ';
  if (lower === 'no') return lang === 'hi' ? 'नहीं' : 'না';
  if (lower === 'male') return copy.genderMale;
  if (lower === 'female') return copy.genderFemale;
  if (lower === 'other') return copy.genderOther;
  if (lower === 'no other scholarship') return lang === 'hi' ? 'कोई अन्य छात्रवृत्ति नहीं' : 'অন্য কোনো বৃত্তি নেই';
  if (lower === 'no overlapping scholarship') return lang === 'hi' ? 'कोई अन्य सक्रिय छात्रवृत्ति न हो' : 'অন্য কোনো চলমান বৃত্তি থাকা চলবে না';
  return sanitizePdfText(trimmed, lang);
}

export function getDocumentNote(docName: string, isReady: boolean, lang: LanguageCode): string {
  const lower = docName.toLowerCase();
  if (lang === 'hi') {
    if (isReady) return 'चेकलिस्ट में तैयार चिह्नित; मूल व स्कैन प्रति साथ रखें।';
    if (lower.includes('income')) return 'SDO/BDO/सक्षम अधिकारी द्वारा जारी वैध आय प्रमाण पत्र तैयार रखें।';
    if (lower.includes('aadhaar') || lower.includes('id')) return 'स्व-सत्यापित प्रति (नाम व जन्मतिथि अंकतालिका के अनुसार)।';
    if (lower.includes('bank') || lower.includes('passbook') || lower.includes('cheque')) return 'आधार-सीडेड (NPCI/DBT सक्रिय) छात्र बैंक खाता पासबुक।';
    if (lower.includes('marksheet') || lower.includes('score')) return 'मूल अंकतालिका की स्पष्ट स्कैन व स्व-सत्यापित प्रति।';
    if (lower.includes('domicile') || lower.includes('residential')) return 'सक्षम प्राधिकारी से जारी स्थायी निवास प्रमाण पत्र।';
    if (lower.includes('caste') || lower.includes('category') || lower.includes('community')) return 'राज्य/केंद्र प्राधिकारी द्वारा जारी वैध श्रेणी प्रमाण पत्र।';
    if (lower.includes('bonafide') || lower.includes('admission')) return 'वर्तमान शैक्षणिक वर्ष का संस्थान प्रमुख द्वारा प्रमाणित पत्र।';
    if (lower.includes('fee')) return 'संस्थान द्वारा जारी आधिकारिक ट्यूशन/प्रवेश शुल्क रसीद।';
    if (lower.includes('disability') || lower.includes('udid')) return 'UDID कार्ड या मेडिकल बोर्ड प्रमाण पत्र (न्यूनतम 40%)।';
    if (lower.includes('photo')) return 'हाल ही में खींची गई पासपोर्ट आकार की रंगीन फोटो।';
    return 'मूल दस्तावेज़ तथा स्पष्ट PDF/JPEG स्कैन प्रति तैयार रखें।';
  }
  if (lang === 'bn') {
    if (isReady) return 'চেকলিস্টে প্রস্তুত হিসেবে চিহ্নিত; মূল ও স্ক্যান কপি সাথে রাখুন।';
    if (lower.includes('income')) return 'SDO/BDO/সক্ষম কর্তৃপক্ষের স্বাক্ষরিত বৈধ আয়ের শংসাপত্র।';
    if (lower.includes('aadhaar') || lower.includes('id')) return 'স্ব-প্রত্যয়িত কপি (নাম ও জন্মতারিখ মার্কশিটের সাথে মিল থাকতে হবে)।';
    if (lower.includes('bank') || lower.includes('passbook') || lower.includes('cheque')) return 'আধার-সংযুক্ত (NPCI/DBT সক্রিয়) নিজস্ব ব্যাংক পাসবুক।';
    if (lower.includes('marksheet') || lower.includes('score')) return 'মূল মার্কশিটের পরিষ্কার স্ক্যান ও স্ব-প্রত্যয়িত ফটোকপি।';
    if (lower.includes('domicile') || lower.includes('residential')) return 'সক্ষম কর্তৃপক্ষ প্রদত্ত স্থায়ী বাসস্থানের শংসাপত্র।';
    if (lower.includes('caste') || lower.includes('category') || lower.includes('community')) return 'সরকারি কর্তৃপক্ষের বৈধ জাতি/শ্রেণি শংসাপত্র।';
    if (lower.includes('bonafide') || lower.includes('admission')) return 'চলতি শিক্ষাবর্ষের শিক্ষাপ্রতিষ্ঠান প্রধান প্রদত্ত প্রত্যয়নপত্র।';
    if (lower.includes('fee')) return 'কলেজ/বিদ্যালয়ের অফিসিয়াল টিউশন বা ভর্তি ফি রসিদ।';
    if (lower.includes('disability') || lower.includes('udid')) return 'UDID কার্ড বা মেডিকেল বোর্ডের শংসাপত্র (ন্যূনতম 40%)।';
    if (lower.includes('photo')) return 'সাম্প্রতিক তোলা পাসপোর্ট সাইজের রঙিন ছবি।';
    return 'মূল নথি ও পরিষ্কার PDF/JPEG স্ক্যান কপি প্রস্তুত রাখুন।';
  }
  if (isReady) return 'Marked ready in your checklist — keep original & scan handy';
  if (lower.includes('income')) return 'Issued by SDO/BDO or competent authority within validity';
  if (lower.includes('aadhaar') || lower.includes('id')) return 'Self-attested copy matching name & DOB on marksheet';
  if (lower.includes('bank') || lower.includes('passbook') || lower.includes('cheque')) return 'Student account seeded with Aadhaar (NPCI / DBT active)';
  if (lower.includes('marksheet') || lower.includes('score')) return 'Original scan & self-attested photocopy of all pages';
  if (lower.includes('domicile') || lower.includes('residential')) return 'Permanent residence certificate from competent authority';
  if (lower.includes('caste') || lower.includes('category') || lower.includes('community')) return 'Valid caste/community certificate from state/central authority';
  if (lower.includes('bonafide') || lower.includes('admission')) return 'Current academic year letter signed by Head of Institution';
  if (lower.includes('fee')) return 'Official tuition/admission payment receipt from institution';
  if (lower.includes('disability') || lower.includes('udid')) return 'Valid UDID card or Medical Board certificate (≥ 40%)';
  if (lower.includes('photo')) return 'Recent passport-size colour photograph';
  return 'Keep original document & clear PDF/JPEG scan ready';
}
