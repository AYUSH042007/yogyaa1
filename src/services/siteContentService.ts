/**
 * @file siteContentService.ts
 * Real-time Firestore subscriptions (onSnapshot), built-in defaults, validation,
 * and Admin CRUD + audit logging for config/siteSettings, config/footerLinks, and faqs/{id}.
 */

import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  getDocs,
  writeBatch,
  serverTimestamp,
  query,
  orderBy
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { handleFirestoreError, OperationType } from './dataService';
import { writeActivityLog } from './adminService';
import type {
  ChangedFieldDiff,
  FaqItem,
  FooterColumnConfig,
  FooterLinkItem,
  FooterLinksConfig,
  LanguageCode,
  LocalizedText,
  SiteSettingsConfig
} from '../types';

export const MAX_CONTENT_STRING_LEN = 999;

export const DEFAULT_SITE_SETTINGS: SiteSettingsConfig = {
  brandTagline: {
    en: 'Find every scholarship you deserve.',
    hi: 'हर वह छात्रवृत्ति खोजें जिसके आप हकदार हैं।',
    bn: 'আপনার প্রাপ্য প্রতিটি বৃত্তি খুঁজুন।'
  },
  schemeCountText: {
    en: '103+ Verified Schemes',
    hi: '103+ सत्यापित योजनाएं',
    bn: '103+ যাচাইকৃত প্রকল্প'
  },
  address: '',
  phone: '',
  altPhone: '',
  email: '',
  officeHours: {
    en: '',
    hi: '',
    bn: ''
  },
  mapLink: '',
  whatsapp: '',
  social: {
    instagram: '',
    youtube: '',
    telegram: '',
    linkedin: '',
    x: ''
  },
  dpdpNotice: {
    en: 'DPDP Act 2023 aligned: No Aadhaar numbers or bank credentials are ever collected.',
    hi: 'DPDP अधिनियम 2023 अनुरूप: कोई Aadhaar नंबर या बैंक विवरण नहीं लिया जाता।',
    bn: 'DPDP আইন 2023 অনুযায়ী: কোনো Aadhaar নম্বর বা ব্যাংকের তথ্য সংগ্রহ করা হয় না।'
  },
  scamWarning: {
    en: 'Never pay anyone to get a scholarship.',
    hi: 'छात्रवृत्ति पाने के लिए कभी किसी को पैसे न दें।',
    bn: 'বৃত্তি পাওয়ার জন্য কখনোই কাউকে টাকা দেবেন না।'
  },
  copyrightText: {
    en: '© 2026 Yogya.',
    hi: '© 2026 Yogya.',
    bn: '© 2026 Yogya.'
  },
  newsletterEnabled: true
};

export const DEFAULT_FOOTER_LINKS: FooterLinksConfig = {
  columns: [
    {
      id: 'students',
      title: {
        en: 'Students',
        hi: 'छात्रों के लिए',
        bn: 'শিক্ষার্থীদের জন্য'
      },
      order: 0,
      visible: true,
      links: [
        {
          id: 'stu-dashboard',
          label: { en: 'Dashboard', hi: 'डैशबोर्ड', bn: 'ড্যাশবোর্ড' },
          url: '/dashboard',
          external: false,
          order: 0,
          visible: true
        },
        {
          id: 'stu-browse',
          label: { en: 'Browse', hi: 'छात्रवृत्ति खोजें', bn: 'বৃত্তি দেখুন' },
          url: '/scholarships',
          external: false,
          order: 1,
          visible: true
        },
        {
          id: 'stu-eligibility',
          label: { en: 'Eligibility', hi: 'पात्रता जांच', bn: 'যোগ্যতা যাচাই' },
          url: '/eligibility',
          external: false,
          order: 2,
          visible: true
        },
        {
          id: 'stu-deadlines',
          label: { en: 'Deadlines', hi: 'अंतिम तिथियाँ', bn: 'শেষ তারিখ' },
          url: '/deadlines',
          external: false,
          order: 3,
          visible: true
        },
        {
          id: 'stu-saved',
          label: { en: 'Saved', hi: 'सहेजी गई', bn: 'সংরক্ষিত' },
          url: '/saved',
          external: false,
          order: 4,
          visible: true
        }
      ]
    },
    {
      id: 'resources',
      title: {
        en: 'Resources',
        hi: 'आधिकारिक संसाधन',
        bn: 'অফিসিয়াল পোর্টাল'
      },
      order: 1,
      visible: true,
      links: [
        {
          id: 'res-nsp',
          label: {
            en: 'National Scholarship Portal',
            hi: 'राष्ट्रीय छात्रवृत्ति पोर्टल (NSP)',
            bn: 'ন্যাশনাল স্কলারশিপ পোর্টাল (NSP)'
          },
          url: 'https://scholarships.gov.in',
          external: true,
          order: 0,
          visible: true
        },
        {
          id: 'res-svmcm',
          label: {
            en: 'West Bengal SVMCM',
            hi: 'पश्चिम बंगाल SVMCM',
            bn: 'পশ্চিমবঙ্গ SVMCM'
          },
          url: 'https://svmcm.wbhed.gov.in',
          external: true,
          order: 1,
          visible: true
        },
        {
          id: 'res-oasis',
          label: {
            en: 'Oasis Scholarship',
            hi: 'Oasis छात्रवृत्ति',
            bn: 'Oasis বৃত্তি'
          },
          url: 'https://oasis.gov.in',
          external: true,
          order: 2,
          visible: true
        }
      ]
    },
    {
      id: 'company',
      title: {
        en: 'Company',
        hi: 'संस्था',
        bn: 'সংস্থা'
      },
      order: 2,
      visible: true,
      links: [
        {
          id: 'comp-help',
          label: { en: 'Help & Support', hi: 'सहायता व शिकायत', bn: 'সাহায্য ও অভিযোগ' },
          url: '/help',
          external: false,
          order: 0,
          visible: true
        },
        {
          id: 'comp-privacy',
          label: {
            en: 'Privacy Policy (DPDP Act)',
            hi: 'गोपनीयता नीति (DPDP अधिनियम)',
            bn: 'গোপনীয়তা নীতি (DPDP আইন)'
          },
          url: '/privacy-policy',
          external: false,
          order: 1,
          visible: true
        },
        {
          id: 'comp-terms',
          label: { en: 'Terms', hi: 'शर्तें', bn: 'শর্তাবলি' },
          url: '/terms',
          external: false,
          order: 2,
          visible: true
        }
      ]
    }
  ]
};

export const DEFAULT_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    order: 0,
    visible: true,
    question: {
      en: 'What is Yogya?',
      hi: 'Yogya क्या है?',
      bn: 'Yogya কী?'
    },
    answer: {
      en: 'Yogya is an independent scholarship discovery and eligibility-matching platform for students in India. It checks your marks, family income, state and category against 103+ verified Central, State and Private schemes.',
      hi: 'Yogya भारत में छात्रों के लिए एक स्वतंत्र छात्रवृत्ति खोज और पात्रता मिलान मंच है। यह 103+ सत्यापित केंद्रीय, राज्य और निजी योजनाओं के मुकाबले आपके अंकों, पारिवारिक आय, राज्य और श्रेणी की जांच करता है।',
      bn: 'Yogya ভারতের শিক্ষার্থীদের জন্য একটি স্বাধীন বৃত্তি অনুসন্ধান ও যোগ্যতা যাচাই প্ল্যাটফর্ম। এটি 103+ যাচাইকৃত কেন্দ্রীয়, রাজ্য ও বেসরকারি প্রকল্পের সঙ্গে আপনার নম্বর, পারিবারিক আয়, রাজ্য ও শ্রেণি মিলিয়ে দেখে।'
    }
  },
  {
    id: 'faq-2',
    order: 1,
    visible: true,
    question: {
      en: 'Is my data secure?',
      hi: 'क्या मेरा डेटा सुरक्षित है?',
      bn: 'আমার তথ্য কি সুরক্ষিত?'
    },
    answer: {
      en: "Yes. Your academic and family income profile is protected in accordance with India's DPDP Act standards and is never sold or shared with third-party marketers.",
      hi: 'हाँ। आपकी शैक्षणिक और पारिवारिक आय प्रोफाइल भारत के DPDP अधिनियम मानकों के अनुरूप सुरक्षित रहती है और इसे कभी भी तीसरे पक्ष को बेचा या साझा नहीं किया जाता।',
      bn: 'হ্যাঁ। আপনার শিক্ষাগত ও পারিবারিক আয়ের প্রোফাইল ভারতের DPDP আইন অনুযায়ী সুরক্ষিত থাকে এবং কখনোই তৃতীয় পক্ষের কাছে বিক্রি বা ভাগ করা হয় না।'
    }
  },
  {
    id: 'faq-3',
    order: 2,
    visible: true,
    question: {
      en: 'Does Yogya charge any application fee?',
      hi: 'क्या Yogya कोई आवेदन शुल्क लेता है?',
      bn: 'Yogya কি কোনো আবেদন ফি নেয়?'
    },
    answer: {
      en: 'No, never. Yogya is 100% free for students and never asks for payment or agents. After checking eligibility, you always apply directly on the official government or trust portal.',
      hi: 'नहीं, कभी नहीं। Yogya छात्रों के लिए 100% मुफ़्त है और कभी भी किसी शुल्क या एजेंट की मांग नहीं करता। पात्रता जांचने के बाद आप हमेशा सीधे आधिकारिक सरकारी या ट्रस्ट पोर्टल पर आवेदन करते हैं।',
      bn: 'না, কখনোই নয়। Yogya শিক্ষার্থীদের জন্য 100% বিনামূল্যে এবং কখনোই কোনো টাকা বা দালালের সাহায্য চায় না। যোগ্যতা যাচাইয়ের পর আপনি সর্বদা সরাসরি অফিসিয়াল সরকারি বা ট্রাস্ট পোর্টালে আবেদন করবেন।'
    }
  }
];

export function cloneDefaults<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function resolveLocalizedField(
  text: LocalizedText | string | undefined | null,
  lang: LanguageCode
): string {
  if (!text) return '';
  if (typeof text === 'string') return text.trim();
  const chosen = typeof text[lang] === 'string' ? text[lang].trim() : '';
  if (chosen) return chosen;
  return typeof text.en === 'string' ? text.en.trim() : '';
}

function normalizeLocalizedText(
  raw: any,
  fallback: LocalizedText
): LocalizedText {
  if (typeof raw === 'string') {
    return { en: raw.slice(0, MAX_CONTENT_STRING_LEN), hi: fallback.hi, bn: fallback.bn };
  }
  return {
    en: typeof raw?.en === 'string' ? raw.en.slice(0, MAX_CONTENT_STRING_LEN) : fallback.en,
    hi: typeof raw?.hi === 'string' ? raw.hi.slice(0, MAX_CONTENT_STRING_LEN) : fallback.hi,
    bn: typeof raw?.bn === 'string' ? raw.bn.slice(0, MAX_CONTENT_STRING_LEN) : fallback.bn
  };
}

export function normalizeSiteSettings(raw: any): SiteSettingsConfig {
  if (!raw || typeof raw !== 'object') return cloneDefaults(DEFAULT_SITE_SETTINGS);
  return {
    brandTagline: normalizeLocalizedText(raw.brandTagline, DEFAULT_SITE_SETTINGS.brandTagline),
    schemeCountText: normalizeLocalizedText(raw.schemeCountText, DEFAULT_SITE_SETTINGS.schemeCountText),
    address: typeof raw.address === 'string' ? raw.address.slice(0, MAX_CONTENT_STRING_LEN) : '',
    phone: typeof raw.phone === 'string' ? raw.phone.slice(0, MAX_CONTENT_STRING_LEN) : '',
    altPhone: typeof raw.altPhone === 'string' ? raw.altPhone.slice(0, MAX_CONTENT_STRING_LEN) : '',
    email: typeof raw.email === 'string' ? raw.email.slice(0, MAX_CONTENT_STRING_LEN) : '',
    officeHours: normalizeLocalizedText(raw.officeHours, DEFAULT_SITE_SETTINGS.officeHours),
    mapLink: typeof raw.mapLink === 'string' ? raw.mapLink.slice(0, MAX_CONTENT_STRING_LEN) : '',
    whatsapp: typeof raw.whatsapp === 'string' ? raw.whatsapp.slice(0, MAX_CONTENT_STRING_LEN) : '',
    social: {
      instagram: typeof raw.social?.instagram === 'string' ? raw.social.instagram.slice(0, MAX_CONTENT_STRING_LEN) : '',
      youtube: typeof raw.social?.youtube === 'string' ? raw.social.youtube.slice(0, MAX_CONTENT_STRING_LEN) : '',
      telegram: typeof raw.social?.telegram === 'string' ? raw.social.telegram.slice(0, MAX_CONTENT_STRING_LEN) : '',
      linkedin: typeof raw.social?.linkedin === 'string' ? raw.social.linkedin.slice(0, MAX_CONTENT_STRING_LEN) : '',
      x: typeof raw.social?.x === 'string' ? raw.social.x.slice(0, MAX_CONTENT_STRING_LEN) : ''
    },
    dpdpNotice: normalizeLocalizedText(raw.dpdpNotice, DEFAULT_SITE_SETTINGS.dpdpNotice),
    scamWarning: normalizeLocalizedText(raw.scamWarning, DEFAULT_SITE_SETTINGS.scamWarning),
    copyrightText: normalizeLocalizedText(raw.copyrightText, DEFAULT_SITE_SETTINGS.copyrightText),
    newsletterEnabled: typeof raw.newsletterEnabled === 'boolean' ? raw.newsletterEnabled : true,
    updatedAt: raw.updatedAt
  };
}

export function normalizeFooterLinks(raw: any): FooterLinksConfig {
  if (!raw || !Array.isArray(raw.columns)) {
    return cloneDefaults(DEFAULT_FOOTER_LINKS);
  }
  const columns: FooterColumnConfig[] = raw.columns
    .filter((c: any) => c && typeof c === 'object')
    .map((c: any, colIdx: number) => ({
      id: typeof c.id === 'string' && c.id.trim() ? c.id.trim().slice(0, 64) : `col-${colIdx + 1}`,
      title: normalizeLocalizedText(c.title, { en: 'Column', hi: '', bn: '' }),
      order: typeof c.order === 'number' ? c.order : colIdx,
      visible: typeof c.visible === 'boolean' ? c.visible : true,
      links: Array.isArray(c.links)
        ? c.links
            .filter((l: any) => l && typeof l === 'object')
            .map((l: any, linkIdx: number): FooterLinkItem => ({
              id: typeof l.id === 'string' && l.id.trim() ? l.id.trim().slice(0, 64) : `link-${colIdx}-${linkIdx}`,
              label: normalizeLocalizedText(l.label, { en: 'Link', hi: '', bn: '' }),
              url: typeof l.url === 'string' ? l.url.trim().slice(0, MAX_CONTENT_STRING_LEN) : '/',
              external: Boolean(l.external),
              order: typeof l.order === 'number' ? l.order : linkIdx,
              visible: typeof l.visible === 'boolean' ? l.visible : true
            }))
            .sort((a: FooterLinkItem, b: FooterLinkItem) => a.order - b.order)
        : []
    }))
    .sort((a: FooterColumnConfig, b: FooterColumnConfig) => a.order - b.order);

  return {
    columns,
    updatedAt: raw.updatedAt
  };
}

export function normalizeFaqItem(id: string, raw: any, fallbackIndex = 0): FaqItem {
  return {
    id,
    question: normalizeLocalizedText(raw?.question, { en: '', hi: '', bn: '' }),
    answer: normalizeLocalizedText(raw?.answer, { en: '', hi: '', bn: '' }),
    order: typeof raw?.order === 'number' ? raw.order : fallbackIndex,
    visible: typeof raw?.visible === 'boolean' ? raw.visible : true,
    updatedAt: raw?.updatedAt
  };
}

// Validation helpers
export function stripIndianPhonePrefix(value: string): string {
  return value
    .trim()
    .replace(/^\+?91/, '')
    .replace(/[\s\-()]/g, '');
}

export function isValidIndianPhoneStrict(value: string): boolean {
  if (!value.trim()) return true; // optional when left empty
  const cleaned = stripIndianPhonePrefix(value);
  return /^[6-9]\d{9}$/.test(cleaned);
}

export function isValidOptionalEmail(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) && trimmed.length <= 160;
}

export function isValidHttpsUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (!trimmed.startsWith('https://') || trimmed.length > MAX_CONTENT_STRING_LEN) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isValidFooterLinkUrl(url: string, external: boolean): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > MAX_CONTENT_STRING_LEN) return false;
  if (external) {
    return isValidHttpsUrl(trimmed);
  }
  return trimmed.startsWith('/');
}

export function buildWhatsappHref(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://')) return trimmed;
  const cleaned = stripIndianPhonePrefix(trimmed);
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `https://wa.me/91${cleaned}`;
  }
  return '';
}

export function formatTelHref(value: string): string {
  const cleaned = stripIndianPhonePrefix(value);
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `tel:+91${cleaned}`;
  }
  return `tel:${value.replace(/[^\d+]/g, '')}`;
}

export interface SubscriptionState<T> {
  data: T;
  loading: boolean;
  fromFirestore: boolean;
}

function createSharedSubscription<T>(
  initialDefault: () => T,
  attach: (emit: (next: SubscriptionState<T>) => void) => () => void
): (callback: (state: SubscriptionState<T>) => void) => () => void {
  const listeners = new Set<(state: SubscriptionState<T>) => void>();
  let currentState: SubscriptionState<T> = {
    data: initialDefault(),
    loading: true,
    fromFirestore: false
  };
  let unsubscribeFirestore: (() => void) | null = null;
  let teardownTimer: number | null = null;

  const emit = (next: SubscriptionState<T>) => {
    currentState = next;
    listeners.forEach((cb) => cb(next));
  };

  return (callback) => {
    if (teardownTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(teardownTimer);
      teardownTimer = null;
    }

    listeners.add(callback);

    // Synchronously deliver cached state if already loaded, or loading baseline once
    callback(currentState);

    if (!unsubscribeFirestore) {
      unsubscribeFirestore = attach(emit);
    }

    return () => {
      listeners.delete(callback);
      if (listeners.size === 0 && unsubscribeFirestore) {
        if (typeof window !== 'undefined') {
          teardownTimer = window.setTimeout(() => {
            if (listeners.size === 0 && unsubscribeFirestore) {
              unsubscribeFirestore();
              unsubscribeFirestore = null;
            }
            teardownTimer = null;
          }, 5000);
        } else {
          unsubscribeFirestore();
          unsubscribeFirestore = null;
        }
      }
    };
  };
}

export const subscribeSiteSettings = createSharedSubscription<SiteSettingsConfig>(
  () => cloneDefaults(DEFAULT_SITE_SETTINGS),
  (emit) => {
    const docRef = doc(db, 'config', 'siteSettings');
    return onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          emit({
            data: normalizeSiteSettings(snap.data()),
            loading: false,
            fromFirestore: true
          });
        } else {
          emit({
            data: cloneDefaults(DEFAULT_SITE_SETTINGS),
            loading: false,
            fromFirestore: false
          });
        }
      },
      (error) => {
        console.warn('config/siteSettings listener error:', error?.code || error?.message);
        emit({
          data: cloneDefaults(DEFAULT_SITE_SETTINGS),
          loading: false,
          fromFirestore: false
        });
      }
    );
  }
);

export const subscribeFooterLinks = createSharedSubscription<FooterLinksConfig>(
  () => cloneDefaults(DEFAULT_FOOTER_LINKS),
  (emit) => {
    const docRef = doc(db, 'config', 'footerLinks');
    return onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          emit({
            data: normalizeFooterLinks(snap.data()),
            loading: false,
            fromFirestore: true
          });
        } else {
          emit({
            data: cloneDefaults(DEFAULT_FOOTER_LINKS),
            loading: false,
            fromFirestore: false
          });
        }
      },
      (error) => {
        console.warn('config/footerLinks listener error:', error?.code || error?.message);
        emit({
          data: cloneDefaults(DEFAULT_FOOTER_LINKS),
          loading: false,
          fromFirestore: false
        });
      }
    );
  }
);

export const subscribeFaqs = createSharedSubscription<FaqItem[]>(
  () => cloneDefaults(DEFAULT_FAQS),
  (emit) => {
    const q = query(collection(db, 'faqs'), orderBy('order', 'asc'));
    return onSnapshot(
      q,
      (snap) => {
        if (snap.empty) {
          emit({
            data: cloneDefaults(DEFAULT_FAQS),
            loading: false,
            fromFirestore: false
          });
          return;
        }
        const list: FaqItem[] = [];
        let idx = 0;
        snap.forEach((d) => {
          list.push(normalizeFaqItem(d.id, d.data(), idx++));
        });
        list.sort((a, b) => a.order - b.order);
        emit({
          data: list,
          loading: false,
          fromFirestore: true
        });
      },
      (error) => {
        console.warn('faqs listener error:', error?.code || error?.message);
        emit({
          data: cloneDefaults(DEFAULT_FAQS),
          loading: false,
          fromFirestore: false
        });
      }
    );
  }
);

function computeObjectDiff<T extends Record<string, any>>(
  prev: T,
  next: T,
  keys: (keyof T)[]
): Record<string, ChangedFieldDiff> {
  const diff: Record<string, ChangedFieldDiff> = {};
  keys.forEach((key) => {
    const oldVal = prev?.[key];
    const newVal = next?.[key];
    if (JSON.stringify(oldVal ?? null) !== JSON.stringify(newVal ?? null)) {
      diff[String(key)] = {
        old: oldVal ?? null,
        new: newVal ?? null
      };
    }
  });
  return diff;
}

function sanitizeSiteSettingsForSave(input: SiteSettingsConfig): Record<string, any> {
  const cleanLoc = (t: LocalizedText): LocalizedText => ({
    en: (t.en || '').trim().slice(0, MAX_CONTENT_STRING_LEN),
    hi: (t.hi || '').trim().slice(0, MAX_CONTENT_STRING_LEN),
    bn: (t.bn || '').trim().slice(0, MAX_CONTENT_STRING_LEN)
  });
  return {
    brandTagline: cleanLoc(input.brandTagline),
    schemeCountText: cleanLoc(input.schemeCountText),
    address: input.address.trim().slice(0, MAX_CONTENT_STRING_LEN),
    phone: input.phone.trim() ? stripIndianPhonePrefix(input.phone).slice(0, 20) : '',
    altPhone: input.altPhone.trim() ? stripIndianPhonePrefix(input.altPhone).slice(0, 20) : '',
    email: input.email.trim().toLowerCase().slice(0, 160),
    officeHours: cleanLoc(input.officeHours),
    mapLink: input.mapLink.trim().slice(0, MAX_CONTENT_STRING_LEN),
    whatsapp: input.whatsapp.trim()
      ? input.whatsapp.trim().startsWith('https://')
        ? input.whatsapp.trim().slice(0, MAX_CONTENT_STRING_LEN)
        : stripIndianPhonePrefix(input.whatsapp).slice(0, 20)
      : '',
    social: {
      instagram: input.social.instagram.trim().slice(0, MAX_CONTENT_STRING_LEN),
      youtube: input.social.youtube.trim().slice(0, MAX_CONTENT_STRING_LEN),
      telegram: input.social.telegram.trim().slice(0, MAX_CONTENT_STRING_LEN),
      linkedin: input.social.linkedin.trim().slice(0, MAX_CONTENT_STRING_LEN),
      x: input.social.x.trim().slice(0, MAX_CONTENT_STRING_LEN)
    },
    dpdpNotice: cleanLoc(input.dpdpNotice),
    scamWarning: cleanLoc(input.scamWarning),
    copyrightText: cleanLoc(input.copyrightText),
    newsletterEnabled: Boolean(input.newsletterEnabled)
  };
}

export async function saveSiteSettings(
  next: SiteSettingsConfig,
  previous: SiteSettingsConfig,
  isReset = false
): Promise<SiteSettingsConfig> {
  if (!auth.currentUser) throw new Error('Staff authentication required.');
  const payload = sanitizeSiteSettingsForSave(next);
  const keys: (keyof SiteSettingsConfig)[] = [
    'brandTagline',
    'schemeCountText',
    'address',
    'phone',
    'altPhone',
    'email',
    'officeHours',
    'mapLink',
    'whatsapp',
    'social',
    'dpdpNotice',
    'scamWarning',
    'copyrightText',
    'newsletterEnabled'
  ];
  const diff = computeObjectDiff(previous, payload as SiteSettingsConfig, keys);

  try {
    await setDoc(doc(db, 'config', 'siteSettings'), {
      ...payload,
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'config/siteSettings');
  }

  await writeActivityLog({
    action: isReset ? 'reset_site_settings' : 'update_site_settings',
    scholarshipId: 'config/siteSettings',
    scholarshipName: isReset ? 'Reset Contact & Notices to Default' : 'Footer Contact & Notices',
    changedFields: diff
  });

  return payload as SiteSettingsConfig;
}

export async function resetSiteSettingsToDefault(previous: SiteSettingsConfig): Promise<SiteSettingsConfig> {
  return saveSiteSettings(cloneDefaults(DEFAULT_SITE_SETTINGS), previous, true);
}

function sanitizeFooterLinksForSave(input: FooterLinksConfig): FooterLinksConfig {
  const columns: FooterColumnConfig[] = input.columns.map((col, colIdx) => ({
    id: (col.id || `col-${colIdx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64),
    title: {
      en: (col.title.en || '').trim().slice(0, MAX_CONTENT_STRING_LEN),
      hi: (col.title.hi || '').trim().slice(0, MAX_CONTENT_STRING_LEN),
      bn: (col.title.bn || '').trim().slice(0, MAX_CONTENT_STRING_LEN)
    },
    order: colIdx,
    visible: Boolean(col.visible),
    links: col.links.map((lnk, linkIdx) => ({
      id: (lnk.id || `link-${colIdx}-${linkIdx}`).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64),
      label: {
        en: (lnk.label.en || '').trim().slice(0, MAX_CONTENT_STRING_LEN),
        hi: (lnk.label.hi || '').trim().slice(0, MAX_CONTENT_STRING_LEN),
        bn: (lnk.label.bn || '').trim().slice(0, MAX_CONTENT_STRING_LEN)
      },
      url: (lnk.url || '/').trim().slice(0, MAX_CONTENT_STRING_LEN),
      external: Boolean(lnk.external),
      order: linkIdx,
      visible: Boolean(lnk.visible)
    }))
  }));
  return { columns };
}

export async function saveFooterLinks(
  next: FooterLinksConfig,
  previous: FooterLinksConfig,
  isReset = false
): Promise<FooterLinksConfig> {
  if (!auth.currentUser) throw new Error('Staff authentication required.');
  const payload = sanitizeFooterLinksForSave(next);
  const diff: Record<string, ChangedFieldDiff> = {};
  if (JSON.stringify(previous.columns) !== JSON.stringify(payload.columns)) {
    diff.columns = {
      old: previous.columns,
      new: payload.columns
    };
  }

  try {
    await setDoc(doc(db, 'config', 'footerLinks'), {
      columns: payload.columns,
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'config/footerLinks');
  }

  await writeActivityLog({
    action: isReset ? 'reset_footer_links' : 'update_footer_links',
    scholarshipId: 'config/footerLinks',
    scholarshipName: isReset ? 'Reset Footer Links to Default' : 'Footer Navigation Columns & Links',
    changedFields: diff
  });

  return payload;
}

export async function resetFooterLinksToDefault(previous: FooterLinksConfig): Promise<FooterLinksConfig> {
  return saveFooterLinks(cloneDefaults(DEFAULT_FOOTER_LINKS), previous, true);
}

export async function saveAllFaqs(
  nextFaqs: FaqItem[],
  previousFaqs: FaqItem[],
  isReset = false
): Promise<FaqItem[]> {
  if (!auth.currentUser) throw new Error('Staff authentication required.');

  const sanitized: FaqItem[] = nextFaqs.map((item, idx) => ({
    id: (item.id || `faq-${Date.now()}-${idx}`).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64),
    question: {
      en: (item.question.en || '').trim().slice(0, MAX_CONTENT_STRING_LEN),
      hi: (item.question.hi || '').trim().slice(0, MAX_CONTENT_STRING_LEN),
      bn: (item.question.bn || '').trim().slice(0, MAX_CONTENT_STRING_LEN)
    },
    answer: {
      en: (item.answer.en || '').trim().slice(0, MAX_CONTENT_STRING_LEN),
      hi: (item.answer.hi || '').trim().slice(0, MAX_CONTENT_STRING_LEN),
      bn: (item.answer.bn || '').trim().slice(0, MAX_CONTENT_STRING_LEN)
    },
    order: idx,
    visible: Boolean(item.visible)
  }));

  try {
    const existingSnap = await getDocs(collection(db, 'faqs'));
    const nextIds = new Set(sanitized.map((f) => f.id));
    const batch = writeBatch(db);

    existingSnap.forEach((docSnap) => {
      if (!nextIds.has(docSnap.id)) {
        batch.delete(doc(db, 'faqs', docSnap.id));
      }
    });

    sanitized.forEach((item) => {
      batch.set(doc(db, 'faqs', item.id), {
        question: item.question,
        answer: item.answer,
        order: item.order,
        visible: item.visible,
        updatedAt: serverTimestamp()
      });
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'faqs');
  }

  const prevMap = new Map(previousFaqs.map((f) => [f.id, f]));
  const nextMap = new Map(sanitized.map((f) => [f.id, f]));
  const diff: Record<string, ChangedFieldDiff> = {};

  sanitized.forEach((item) => {
    const oldItem = prevMap.get(item.id);
    if (!oldItem) {
      diff[item.id] = { old: null, new: item };
    } else if (
      JSON.stringify({ q: oldItem.question, a: oldItem.answer, o: oldItem.order, v: oldItem.visible }) !==
      JSON.stringify({ q: item.question, a: item.answer, o: item.order, v: item.visible })
    ) {
      diff[item.id] = { old: oldItem, new: item };
    }
  });
  previousFaqs.forEach((oldItem) => {
    if (!nextMap.has(oldItem.id)) {
      diff[oldItem.id] = { old: oldItem, new: null };
    }
  });

  await writeActivityLog({
    action: isReset ? 'reset_faqs' : 'update_faq',
    scholarshipId: 'faqs',
    scholarshipName: isReset ? 'Reset FAQs to Default' : `Homepage FAQs (${sanitized.length} items)`,
    changedFields: diff
  });

  return sanitized;
}

export async function resetFaqsToDefault(previousFaqs: FaqItem[]): Promise<FaqItem[]> {
  return saveAllFaqs(cloneDefaults(DEFAULT_FAQS), previousFaqs, true);
}
