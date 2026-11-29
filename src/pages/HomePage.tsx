import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import {
  Search,
  Award,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  ArrowRight,
  ChevronDown,
  AlertCircle,
  XCircle,
  Calendar,
  Bookmark,
  Briefcase
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatNumber, getLocalizedText } from '../services/i18n';
import { StatusBadge } from '../components/StatusBadge';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import {
  DEFAULT_FAQS,
  cloneDefaults,
  resolveLocalizedField,
  subscribeFaqs
} from '../services/siteContentService';
import type { FaqItem, Scholarship } from '../types';

interface FeaturedSchemeSpec {
  id: string;
  fallbackName: string;
  fallbackDesc: { en: string; hi: string; bn: string };
  typeLabelKey: 'home.type_central' | 'home.type_state' | 'home.type_private';
  levelSummary: string;
  amountSummary: { en: string; hi: string; bn: string };
  fallbackDeadline: string;
  badgeMode: 'open' | 'closing_soon';
}

const FEATURED_SCHEME_SPECS: FeaturedSchemeSpec[] = [
  {
    id: 'pvt-adobe-wit',
    fallbackName: 'Adobe India Women-in-Technology (WIT) Scholarship',
    fallbackDesc: {
      en: 'Supports female undergraduate and master students in computer science and engineering across India.',
      hi: 'भारत भर में कंप्यूटर विज्ञान और इंजीनियरिंग की छात्राओं को ट्यूशन व लैपटॉप सहायता।',
      bn: 'সারা ভারতে কম্পিউটার সায়েন্স ও ইঞ্জিনিয়ারিং ছাত্রীদের টিউশন ও ল্যাপটপ সহায়তা।'
    },
    typeLabelKey: 'home.type_private',
    levelSummary: 'UG / PG',
    amountSummary: {
      en: 'Full tuition + ₹1,00,000 laptop grant',
      hi: 'पूर्ण ट्यूशन शुल्क + ₹1,00,000 लैपटॉप अनुदान',
      bn: 'সম্পূর্ণ টিউশন ফি + ₹1,00,000 ল্যাপটপ অনুদান'
    },
    fallbackDeadline: '2026-11-25',
    badgeMode: 'closing_soon'
  },
  {
    id: 'pvt-dr-reddy-sashakt',
    fallbackName: "Dr. Reddy's Foundation Sashakt Scholarship for Young Women",
    fallbackDesc: {
      en: 'Three-year undergraduate support for young women pursuing pure sciences in India.',
      hi: 'भारत में विज्ञान स्नातक की पढ़ाई करने वाली युवा महिलाओं के लिए तीन वर्षीय छात्रवृत्ति।',
      bn: 'ভারতে বিজ্ঞান বিভাগে স্নাতক ছাত্রীদের জন্য তিন বছরের বৃত্তি সহায়তা।'
    },
    typeLabelKey: 'home.type_private',
    levelSummary: 'UG',
    amountSummary: {
      en: '₹80,000 per year for 3 years',
      hi: '3 वर्षों तक ₹80,000 प्रति वर्ष',
      bn: '3 বছরের জন্য প্রতি বছর ₹80,000'
    },
    fallbackDeadline: '2026-11-30',
    badgeMode: 'closing_soon'
  },
  {
    id: 'cen-begum-hazrat-mahal',
    fallbackName: 'Begum Hazrat Mahal National Scholarship for Minority Girls',
    fallbackDesc: {
      en: 'Merit-based support for minority girl students studying in Classes 9 to 12.',
      hi: 'कक्षा 9 से 12 में पढ़ने वाली अल्पसंख्यक छात्राओं के लिए मेधावी छात्रवृत्ति।',
      bn: 'নবম থেকে দ্বাদশ শ্রেণির সংখ্যালঘু ছাত্রীদের জন্য মেধা-ভিত্তিক বৃত্তি।'
    },
    typeLabelKey: 'home.type_central',
    levelSummary: 'School',
    amountSummary: {
      en: '₹5,000–₹6,000 per year',
      hi: '₹5,000–₹6,000 प्रति वर्ष',
      bn: 'প্রতি বছর ₹5,000–₹6,000'
    },
    fallbackDeadline: '2026-12-15',
    badgeMode: 'open'
  },
  {
    id: 'cen-nsp-prematric-minorities',
    fallbackName: 'Pre-Matric Scholarship for Minorities (NSP)',
    fallbackDesc: {
      en: 'Annual admission and tuition support for minority students in Classes 9 and 10.',
      hi: 'कक्षा 9 और 10 के अल्पसंख्यक छात्रों के लिए वार्षिक प्रवेश व शिक्षण सहायता।',
      bn: 'নবম ও দশম শ্রেণির সংখ্যালঘু শিক্ষার্থীদের জন্য বার্ষিক ভর্তি ও টিউশন সহায়তা।'
    },
    typeLabelKey: 'home.type_central',
    levelSummary: 'School',
    amountSummary: {
      en: '₹4,000 per year',
      hi: '₹4,000 प्रति वर्ष',
      bn: 'প্রতি বছর ₹4,000'
    },
    fallbackDeadline: '2026-12-15',
    badgeMode: 'open'
  },
  {
    id: 'wb-taruner-swapno',
    fallbackName: 'Taruner Swapno (WB Tablet / Smartphone Grant for Class 12)',
    fallbackDesc: {
      en: 'One-time digital device grant for Class 11–12 students in West Bengal government schools.',
      hi: 'पश्चिम बंगाल के सरकारी स्कूलों में कक्षा 11–12 के छात्रों के लिए डिजिटल उपकरण अनुदान।',
      bn: 'পশ্চিমবঙ্গের সরকারি বিদ্যালয়ের একাদশ–দ্বাদশ শ্রেণির শিক্ষার্থীদের ডিজিটাল অনুদান।'
    },
    typeLabelKey: 'home.type_state',
    levelSummary: 'School',
    amountSummary: {
      en: '₹10,000',
      hi: '₹10,000 एकमुश्त अनुदान',
      bn: '₹10,000 এককালীন অনুদান'
    },
    fallbackDeadline: '2026-11-30',
    badgeMode: 'open'
  },
  {
    id: 'cen-pm-usp-csss',
    fallbackName: 'Central Sector Scheme of Scholarships for College & University Students (PM-USP)',
    fallbackDesc: {
      en: 'Merit-cum-income support for top Class 12 board qualifiers entering regular college degrees.',
      hi: 'कॉलेज और विश्वविद्यालय में प्रवेश लेने वाले शीर्ष कक्षा 12 छात्रों के लिए केंद्रीय छात्रवृत्ति।',
      bn: 'কলেজ ও বিশ্ববিদ্যালয়ে ভর্তি হওয়া উচ্চ মাধ্যমিক মেধাবী শিক্ষার্থীদের কেন্দ্রীয় বৃত্তি।'
    },
    typeLabelKey: 'home.type_central',
    levelSummary: 'UG / PG',
    amountSummary: {
      en: '₹12,000 per year for UG',
      hi: 'UG के लिए ₹12,000 प्रति वर्ष',
      bn: 'UG-র জন্য প্রতি বছর ₹12,000'
    },
    fallbackDeadline: '2026-12-15',
    badgeMode: 'open'
  }
];

type RealTrackerDisplayMode = 'approved' | 'rejected' | 'pending' | 'closing_soon';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { scholarships, profile, userDoc, isAuthenticated, evaluationCounts, bookmarks, updateBookmark } = useApp();
  const { lang, t } = useI18n();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedState, setSelectedState] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [faqItems, setFaqItems] = useState<FaqItem[]>(() => cloneDefaults(DEFAULT_FAQS));
  const [faqsLoading, setFaqsLoading] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = subscribeFaqs((state) => {
      setFaqItems(state.data);
      setFaqsLoading(state.loading);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (location.hash === '#scholarships-overview') {
      const target = document.getElementById('scholarships-overview');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    } else if (!location.hash && location.pathname === '/') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [location.hash, location.pathname]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const targets = Array.from(root.querySelectorAll<HTMLElement>('.reveal-up'));
    if (targets.length === 0) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('reveal-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('reveal-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [isAuthenticated]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    const params = new URLSearchParams();
    if (searchQuery.trim()) {
      params.set('q', searchQuery.trim());
    }
    if (selectedState !== 'ALL') {
      if (selectedState === 'Central') {
        params.set('provider', 'Central');
      } else {
        params.set('state', selectedState);
      }
    }
    if (selectedCategory !== 'ALL') {
      params.set('category', selectedCategory);
    }
    const qs = params.toString();
    navigate(qs ? `/scholarships?${qs}` : '/scholarships');
  };

  const handleFeaturedBookmark = (id: string) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    const saved = !!bookmarks[id];
    updateBookmark(id, saved ? null : 'will_apply');
    showToast({
      variant: saved ? 'info' : 'success',
      title: saved ? 'Removed from Saved' : 'Saved to your shortlist'
    });
  };

  const featuredCards = useMemo(() => {
    const byId = new Map<string, Scholarship>();
    scholarships.forEach((s) => byId.set(s.id, s));
    return FEATURED_SCHEME_SPECS.map((spec) => {
      const record = byId.get(spec.id);
      const description =
        (record ? getLocalizedText(record.description, lang) : '') ||
        spec.fallbackDesc[lang] ||
        spec.fallbackDesc.en;
      return {
        spec,
        record,
        id: spec.id,
        name: record?.name || spec.fallbackName,
        description,
        deadline: record?.deadline || spec.fallbackDeadline,
        status: record?.status || 'OPEN'
      };
    });
  }, [scholarships, lang]);

  const hasLiveProfile = Boolean(isAuthenticated && profile?.personal?.name?.trim());

  // Strict real tracked applications only (no demo / mock entries)
  const realTrackedApplications = useMemo(() => {
    if (!isAuthenticated) return [];
    const trackedMap = new Map<
      string,
      {
        id: string;
        name: string;
        provider: string;
        amount: string;
        deadline?: string;
        displayMode: RealTrackerDisplayMode;
        statusLabel: string;
      }
    >();

    Object.entries(bookmarks || {}).forEach(([id, bm]) => {
      const s = scholarships.find((item) => item.id === id);
      if (!s) return;
      let displayMode: RealTrackerDisplayMode = 'pending';
      if (bm.status === 'awarded') displayMode = 'approved';
      else if (bm.status === 'rejected' || bm.status === 'not_applying') displayMode = 'rejected';
      else if (s.deadline) {
        const days = Math.ceil((new Date(s.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        displayMode = days >= 0 && days <= 7 ? 'closing_soon' : 'pending';
      }
      trackedMap.set(id, {
        id: s.id,
        name: s.name,
        provider: s.provider,
        amount: s.amount || 'As per scheme norms',
        deadline: s.deadline,
        displayMode,
        statusLabel: bm.status.replace('_', ' ')
      });
    });

    return Array.from(trackedMap.values()).slice(0, 6);
  }, [isAuthenticated, userDoc, bookmarks, scholarships]);

  const totalCount = scholarships.length || 103;
  const isCatalogLoading = scholarships.length === 0;
  const isEnglish = lang === 'en';

  const faqs = useMemo(() => {
    return faqItems
      .filter((item) => item.visible !== false)
      .sort((a, b) => a.order - b.order)
      .map((item) => ({
        id: item.id,
        q: resolveLocalizedField(item.question, lang),
        a: resolveLocalizedField(item.answer, lang)
      }))
      .filter((item) => item.q && item.a);
  }, [faqItems, lang]);

  const trustItems = [
    { icon: Award, label: t('home.trust_schemes') },
    { icon: CheckCircle2, label: t('home.trust_free') },
    { icon: ExternalLink, label: t('home.trust_official') },
    { icon: ShieldCheck, label: t('home.trust_private') }
  ];

  return (
    <div ref={rootRef} className="w-full max-w-full overflow-x-clip">
      {/* ================================================================
          SECTION 1: HERO
         ================================================================ */}
      <section aria-labelledby="hero-heading" className="border-b border-border bg-background">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20">
          <div className="max-w-4xl mx-auto text-center space-y-6 min-w-0">
            <div className="flex justify-center">
              <span
                className={`inline-flex items-center px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold bg-hero-kicker-bg text-hero-kicker-fg border border-hero-kicker-border ${
                  isEnglish ? 'uppercase tracking-wider' : ''
                }`}
              >
                {t('home.pill_badge')}
              </span>
            </div>

            <h1
              id="hero-heading"
              className={`text-3xl sm:text-5xl lg:text-6xl font-bold text-text tracking-tight text-balance break-words ${
                isEnglish ? 'leading-[1.15]' : 'leading-[1.3]'
              }`}
            >
              {t('home.hero_title_lead')}{' '}
              <span className="text-heading-accent">{t('home.hero_title_accent')}</span>
            </h1>

            <p className="text-base sm:text-lg text-text-muted max-w-2xl mx-auto break-words">
              {t('home.hero_sub')}
            </p>

            {isAuthenticated ? (
              <>
                {/* Interactive Search Bar (Signed-in students) */}
                <form
                  onSubmit={handleSearchSubmit}
                  className="w-full max-w-4xl mx-auto pt-2"
                  role="search"
                  aria-label={t('btn.search')}
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 p-3 rounded-2xl bg-surface border border-border-strong">
                    <div className="md:col-span-5 flex items-center gap-2.5 px-3 rounded-[10px] bg-background border border-border focus-within:border-primary focus-within:ring-2 focus-within:ring-focus-ring min-w-0">
                      <Search className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
                      <label htmlFor="hero-search-query" className="sr-only">
                        {t('home.filter_course_label')}
                      </label>
                      <input
                        id="hero-search-query"
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t('home.search_placeholder')}
                        className="w-full min-w-0 min-h-[44px] py-2 bg-transparent text-base text-text placeholder:text-placeholder focus:outline-hidden"
                      />
                    </div>

                    <div className="md:col-span-3 min-w-0">
                      <label htmlFor="hero-filter-state" className="sr-only">
                        {t('home.filter_state_label')}
                      </label>
                      <select
                        id="hero-filter-state"
                        value={selectedState}
                        onChange={(e) => setSelectedState(e.target.value)}
                        aria-label={t('home.filter_state_label')}
                        className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-background border border-border text-sm font-medium text-text focus:outline-hidden focus:ring-2 focus:ring-focus-ring cursor-pointer"
                      >
                        <option value="ALL">
                          {t('home.filter_state_label')}: {t('home.state_all')}
                        </option>
                        <option value="West Bengal">{t('home.type_state')}</option>
                        <option value="Central">{t('home.type_central')}</option>
                      </select>
                    </div>

                    <div className="md:col-span-2 min-w-0">
                      <label htmlFor="hero-filter-category" className="sr-only">
                        {t('home.filter_category_label')}
                      </label>
                      <select
                        id="hero-filter-category"
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        aria-label={t('home.filter_category_label')}
                        className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-background border border-border text-sm font-medium text-text focus:outline-hidden focus:ring-2 focus:ring-focus-ring cursor-pointer"
                      >
                        <option value="ALL">
                          {t('home.filter_category_label')}: {t('home.cat_all')}
                        </option>
                        <option value="General">{t('opt.cat.general')}</option>
                        <option value="SC">{t('opt.cat.sc')}</option>
                        <option value="ST">{t('opt.cat.st')}</option>
                        <option value="OBC">{t('opt.cat.obc')}</option>
                        <option value="EWS">{t('opt.cat.ews')}</option>
                        <option value="minority">{t('opt.cat.minority')}</option>
                      </select>
                    </div>

                    <div className="md:col-span-2 min-w-0">
                      <button
                        type="submit"
                        className="w-full min-h-[48px] md:min-h-[44px] px-4 py-2.5 rounded-[10px] font-bold text-base bg-hero-search hover:bg-hero-search-hover text-hero-search-fg transition-colors cursor-pointer active:brightness-95 whitespace-nowrap"
                      >
                        {t('btn.search')}
                      </button>
                    </div>
                  </div>
                </form>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                  <Link
                    to="/eligibility"
                    className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[10px] font-bold text-base bg-primary hover:bg-primary-hover text-primary-foreground transition-colors text-center"
                  >
                    <span>{t('nav.eligibility')}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/scholarships"
                    className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[10px] font-semibold text-base bg-surface hover:bg-surface-elevated text-text border border-border-strong transition-colors text-center"
                  >
                    <span>{t('home.browse_all', { count: formatNumber(totalCount) })}</span>
                  </Link>
                </div>
              </>
            ) : (
              /* Logged-out Hero: Only Sign up, Log in, and Scholarships overview anchor */
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Link
                  to="/signup"
                  className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-7 py-3 rounded-[10px] font-bold text-base bg-hero-search hover:bg-hero-search-hover text-hero-search-fg transition-colors text-center"
                >
                  <span>{t('nav.signup')}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>
                <Link
                  to="/login"
                  className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[10px] font-bold text-base bg-primary hover:bg-primary-hover text-primary-foreground transition-colors text-center"
                >
                  <span>{t('nav.login')}</span>
                </Link>
                <a
                  href="#scholarships-overview"
                  className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[10px] font-semibold text-base bg-surface hover:bg-surface-elevated text-text border border-border-strong transition-colors text-center"
                >
                  <span>{t('nav.overview')}</span>
                </a>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 2: TRUST ROW
         ================================================================ */}
      <section aria-label="Trust commitments" className="border-b border-border bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {trustItems.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={idx}
                  className="flex items-center gap-3 p-3.5 rounded-[10px] bg-background border border-border min-w-0"
                >
                  <span className="w-9 h-9 rounded-[10px] bg-surface-elevated border border-border text-primary-text flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="text-sm sm:text-base font-semibold text-text break-words min-w-0">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 3: SCHOLARSHIPS OVERVIEW / FEATURED SCHEMES
         ================================================================ */}
      <section
        id="scholarships-overview"
        aria-labelledby="matched-heading"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 reveal-up"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div className="space-y-1.5 min-w-0 max-w-2xl">
            <h2
              id="matched-heading"
              className="text-2xl sm:text-3xl font-bold text-text tracking-tight break-words"
            >
              {isAuthenticated ? t('home.matched_title') : t('nav.overview')}
            </h2>
            <p className="text-base text-text-muted break-words">{t('home.matched_sub')}</p>
          </div>
          {isAuthenticated ? (
            <Link
              to="/scholarships"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-sm sm:text-base font-bold text-primary-text hover:underline shrink-0 self-start sm:self-auto"
            >
              <span>{t('btn.view_all')}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
          ) : (
            <Link
              to="/signup"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-sm sm:text-base font-bold text-primary-text hover:underline shrink-0 self-start sm:self-auto"
            >
              <span>{t('nav.signup')}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
          )}
        </div>

        {isCatalogLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-64 rounded-2xl bg-surface border border-border p-6 animate-pulse space-y-4"
              >
                <div className="h-4 w-28 rounded bg-surface-elevated" />
                <div className="h-6 w-full rounded bg-surface-elevated" />
                <div className="h-4 w-2/3 rounded bg-surface-elevated" />
                <div className="h-11 w-full rounded-[10px] bg-surface-elevated mt-auto" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredCards.map(({ spec, id, name, description, deadline, status }) => {
              const typeLabel = t(spec.typeLabelKey);
              const amountLine = spec.amountSummary[lang] || spec.amountSummary.en;
              const isBookmarked = !!bookmarks[id];
              return (
                <article
                  key={id}
                  className="flex flex-col justify-between h-full p-5 sm:p-6 rounded-2xl bg-surface border border-border hover:border-border-strong transition-colors min-w-0"
                >
                  <div className="space-y-3 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <StatusBadge
                          status={status}
                          deadline={deadline}
                          displayMode={spec.badgeMode}
                          showDeadline={false}
                        />
                        <span className="text-xs font-semibold text-text-muted">
                          {typeLabel} · {spec.levelSummary}
                        </span>
                      </div>
                      {isAuthenticated && (
                        <button
                          type="button"
                          onClick={() => handleFeaturedBookmark(id)}
                          aria-label={isBookmarked ? t('card.remove_bookmark') : t('card.save_later')}
                          className={`min-w-[44px] min-h-[44px] rounded-[10px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            isBookmarked
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'bg-surface-elevated text-text-muted border-border hover:text-text hover:border-border-strong'
                          }`}
                        >
                          <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-lg font-bold text-text break-words leading-snug">
                        {name}
                      </h3>
                      <p className="text-sm text-text-muted line-clamp-2 leading-relaxed">
                        {description}
                      </p>
                    </div>

                    <div className="space-y-1.5 pt-2 text-sm text-text-muted">
                      <p className="font-bold text-text break-words">{amountLine}</p>
                      <p className="flex items-center gap-1.5 text-xs sm:text-sm tabular-nums">
                        <Calendar className="w-4 h-4 shrink-0 text-text-muted" aria-hidden="true" />
                        <span>
                          {t('home.card_deadline')}: {formatDate(deadline)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 mt-5 border-t border-border">
                    <Link
                      to={isAuthenticated ? `/scholarships/${id}` : '/login'}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] font-bold text-sm sm:text-base bg-apply-bg hover:bg-apply-hover text-apply-fg transition-colors"
                    >
                      <span>{isAuthenticated ? t('btn.apply_now') : t('nav.login')}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ================================================================
          SECTION 4: THREE ELIGIBILITY GROUPS (Live counts when logged in, no fake counts)
         ================================================================ */}
      <section aria-labelledby="groups-heading" className="border-y border-border bg-surface reveal-up">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl min-w-0">
              <h2
                id="groups-heading"
                className="text-2xl sm:text-3xl font-bold text-text tracking-tight break-words"
              >
                {t('home.groups_title')}
              </h2>
              <p className="text-base text-text-muted break-words">{t('home.groups_sub')}</p>
            </div>
            <p className="text-sm font-medium text-text-muted">
              {hasLiveProfile
                ? t('home.groups_live_note', { total: formatNumber(evaluationCounts.total) })
                : t('home.groups_preview_note')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Group 1: ELIGIBLE */}
            <Link
              to={isAuthenticated ? '/scholarships?status=eligible' : '/login'}
              className="flex flex-col justify-between h-full p-6 rounded-2xl bg-background border border-border hover:border-border-strong transition-colors space-y-4 min-w-0 group"
            >
              <div className="space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-semibold bg-success-soft text-success-text border border-success-border">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t('home.group_eligible_title')}</span>
                  </span>
                </div>
                <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-text">
                  {hasLiveProfile ? (
                    <>
                      {formatNumber(evaluationCounts.eligible)}{' '}
                      <span className="text-sm font-sans font-medium text-text-muted">
                        {t('home.schemes_unit')}
                      </span>
                    </>
                  ) : (
                    <span className="text-lg font-sans font-semibold text-text-muted">
                      {isAuthenticated ? 'Complete profile to see count' : 'Sign in to calculate'}
                    </span>
                  )}
                </div>
                <p className="text-sm sm:text-base text-text-muted break-words">
                  {t('home.group_eligible_desc')}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-primary-text group-hover:underline pt-2">
                <span>{isAuthenticated ? t('btn.view_all') : t('nav.login')}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </span>
            </Link>

            {/* Group 2: CHECK DETAILS */}
            <Link
              to={isAuthenticated ? '/scholarships?status=almost_eligible' : '/login'}
              className="flex flex-col justify-between h-full p-6 rounded-2xl bg-background border border-border hover:border-border-strong transition-colors space-y-4 min-w-0 group"
            >
              <div className="space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-semibold bg-warning-soft text-warning-text border border-warning-border">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>CHECK DETAILS</span>
                  </span>
                </div>
                <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-text">
                  {hasLiveProfile ? (
                    <>
                      {formatNumber(evaluationCounts.almost_eligible)}{' '}
                      <span className="text-sm font-sans font-medium text-text-muted">
                        {t('home.schemes_unit')}
                      </span>
                    </>
                  ) : (
                    <span className="text-lg font-sans font-semibold text-text-muted">
                      {isAuthenticated ? 'Complete profile to see count' : 'Sign in to calculate'}
                    </span>
                  )}
                </div>
                <p className="text-sm sm:text-base text-text-muted break-words">
                  {t('home.group_almost_desc')}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-primary-text group-hover:underline pt-2">
                <span>{isAuthenticated ? t('btn.view_all') : t('nav.login')}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </span>
            </Link>

            {/* Group 3: NOT ELIGIBLE */}
            <Link
              to={isAuthenticated ? '/scholarships?status=not_eligible' : '/login'}
              className="flex flex-col justify-between h-full p-6 rounded-2xl bg-background border border-border hover:border-border-strong transition-colors space-y-4 min-w-0 group"
            >
              <div className="space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-semibold bg-danger-soft text-danger-text border border-danger-border">
                    <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t('home.group_not_title')}</span>
                  </span>
                </div>
                <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-text">
                  {hasLiveProfile ? (
                    <>
                      {formatNumber(evaluationCounts.not_eligible)}{' '}
                      <span className="text-sm font-sans font-medium text-text-muted">
                        {t('home.schemes_unit')}
                      </span>
                    </>
                  ) : (
                    <span className="text-lg font-sans font-semibold text-text-muted">
                      {isAuthenticated ? 'Complete profile to see count' : 'Sign in to calculate'}
                    </span>
                  )}
                </div>
                <p className="text-sm sm:text-base text-text-muted break-words">
                  {t('home.group_not_desc')}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-primary-text group-hover:underline pt-2">
                <span>{isAuthenticated ? t('btn.view_all') : t('nav.login')}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 5: APPLICATION TRACKER (Authenticated only; strictly real data)
         ================================================================ */}
      {isAuthenticated && (
        <section
          aria-labelledby="tracker-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8 reveal-up"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-1.5 min-w-0">
              <h2
                id="tracker-heading"
                className="text-2xl sm:text-3xl font-bold text-text tracking-tight break-words"
              >
                {t('home.tracker_title')}
              </h2>
              <p className="text-base text-text-muted break-words">{t('home.tracker_sub')}</p>
            </div>
            <Link
              to="/saved"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-bold text-primary-text hover:underline shrink-0"
            >
              <span>{t('nav.saved')}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>

          {realTrackedApplications.length === 0 ? (
            <div className="p-8 sm:p-10 rounded-2xl bg-surface border border-border text-center space-y-3">
              <Briefcase className="w-8 h-8 text-text-muted mx-auto" aria-hidden="true" />
              <h3 className="text-lg font-bold text-text">{t('tracker.no_apps')}</h3>
              <p className="text-sm text-text-muted max-w-md mx-auto">
                {t('tracker.no_apps_sub')}
              </p>
              <Link
                to="/scholarships"
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-[10px] bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-bold"
              >
                <span>{t('nav.browse')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {realTrackedApplications.map((app) => (
                <article
                  key={app.id}
                  className="flex flex-col justify-between p-6 rounded-2xl bg-surface border border-border space-y-4 min-w-0"
                >
                  <div className="space-y-3 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-semibold text-text-muted">
                        {app.provider}
                      </span>
                      <StatusBadge status="OPEN" displayMode={app.displayMode} size="md" showDeadline={false} />
                    </div>
                    <h3 className="text-lg font-bold text-text break-words">{app.name}</h3>
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-sm text-text-muted">
                      <span className="font-semibold text-text">{app.amount}</span>
                      {app.deadline && (
                        <span className="tabular-nums">{formatDate(app.deadline)}</span>
                      )}
                    </div>
                  </div>
                  <Link
                    to={`/scholarships/${app.id}`}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-[10px] border border-border-strong bg-surface-subtle hover:bg-surface-elevated text-sm font-bold text-text"
                  >
                    <span>{t('btn.details')}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ================================================================
          SECTION 6: FAQ ACCORDION (3 Items)
         ================================================================ */}
      <section aria-labelledby="faq-heading" className="border-t border-border bg-surface reveal-up">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
          <div className="text-center space-y-1.5">
            <h2
              id="faq-heading"
              className="text-2xl sm:text-3xl font-bold text-text tracking-tight break-words"
            >
              {t('home.faq_title')}
            </h2>
            <p className="text-base text-text-muted break-words">{t('home.faq_sub')}</p>
          </div>

          <div className="space-y-3">
            {faqsLoading ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  aria-hidden="true"
                  className="h-16 rounded-2xl bg-background border border-border animate-pulse"
                />
              ))
            ) : faqs.length === 0 ? null : (
              faqs.map((faq, i) => {
                const isOpen = openFaq === i;
                return (
                  <div
                    key={faq.id || i}
                    className="bg-background rounded-2xl border border-border overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : i)}
                      className="w-full min-h-[56px] flex items-center justify-between gap-3 p-4 sm:p-5 text-left font-bold text-base text-text cursor-pointer hover:bg-surface-subtle/60 transition-colors"
                    >
                      <span className="break-words min-w-0">{faq.q}</span>
                      <ChevronDown
                        className={`w-5 h-5 text-text-muted shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-5 sm:px-5 text-base text-text-muted border-t border-border pt-3.5 break-words whitespace-pre-line">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 7: DISCLAIMER STRIP
         ================================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <DisclaimerBanner />
      </section>
    </div>
  );
};
