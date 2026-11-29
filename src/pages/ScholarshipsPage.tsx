import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import {
  Search,
  Filter,
  SlidersHorizontal,
  LayoutGrid,
  Table as TableIcon,
  X,
  RotateCcw,
  ChevronDown,
  CheckCircle2,
  AlertCircle,
  XCircle,
  AlertTriangle
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EducationLevel, CategoryType, SearchQuerySource, EligibilityGroup, Scholarship } from '../types';
import { ScholarshipCard } from '../components/ScholarshipCard';
import { StatusBadge } from '../components/StatusBadge';
import { MatchResultBadge } from '../components/MatchResultBadge';
import { evaluateEligibility, normalizeScholarshipCriteria } from '../services/matcher';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { useI18n } from '../context/LanguageContext';
import { formatNumber, formatDate, getLocalizedText } from '../services/i18n';
import { classifyQueryCategories, logScholarshipSearchQuery } from '../services/searchAnalyticsService';
import { useBackCloseOverlay } from '../utils/backNavigation';

type SortOption = 'eligible-first' | 'match-desc' | 'deadline-asc' | 'deadline-desc' | 'amount-desc' | 'name-asc' | 'provider';

function parseScholarshipAmount(amtStr?: string): number {
  if (!amtStr) return 0;
  const digits = amtStr.replace(/,/g, '').match(/\d+/g);
  if (digits && digits.length > 0) {
    return parseInt(digits[0], 10);
  }
  return 0;
}

export const ScholarshipsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { scholarships, profile, evaluations } = useApp();
  const { lang, t } = useI18n();

  const initialStatusParam = searchParams.get('status');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');

  const hasInitialSearchFilter = Boolean(
    searchParams.get('q') ||
      searchParams.get('state') ||
      searchParams.get('category') ||
      searchParams.get('provider') ||
      searchParams.get('level') ||
      searchParams.get('course')
  );

  const [selectedEligibility, setSelectedEligibility] = useState<string>(
    initialStatusParam || (hasInitialSearchFilter || !profile?.personal?.name ? 'ALL' : 'eligible')
  );
  const userPickedTabRef = useRef<boolean>(!!initialStatusParam || hasInitialSearchFilter);

  const [selectedCourse, setSelectedCourse] = useState<string>(searchParams.get('course') || 'ALL');
  const [selectedProvider, setSelectedProvider] = useState<string>(searchParams.get('provider') || 'ALL');
  const [selectedLevel, setSelectedLevel] = useState<string>(searchParams.get('level') || 'ALL');
  const [selectedAmount, setSelectedAmount] = useState<string>(searchParams.get('amount') || 'ALL');
  const [selectedState, setSelectedState] = useState<string>(searchParams.get('state') || 'ALL');
  const [selectedIncomeLimit, setSelectedIncomeLimit] = useState<string>(searchParams.get('income') || 'ALL');
  const [selectedGender, setSelectedGender] = useState<string>(searchParams.get('gender') || 'ALL');
  const [openNowOnly, setOpenNowOnly] = useState<boolean>(searchParams.get('openNow') === 'true');
  const [forGirlsOnly, setForGirlsOnly] = useState<boolean>(searchParams.get('forGirls') === 'true');
  const [forDisabilityOnly, setForDisabilityOnly] = useState<boolean>(searchParams.get('disability') === 'true');
  const [westBengalOnly, setWestBengalOnly] = useState<boolean>(searchParams.get('wbOnly') === 'true');
  const [selectedCategory, setSelectedCategory] = useState<string>(searchParams.get('category') || 'ALL');

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [sortBy, setSortBy] = useState<SortOption>('eligible-first');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  useBackCloseOverlay(mobileFiltersOpen, () => setMobileFiltersOpen(false), 'schol-filters');

  const getGridColumnCount = () => {
    if (typeof window === 'undefined') return 1;
    if (window.innerWidth >= 1280) return 3;
    if (window.innerWidth >= 640) return 2;
    return 1;
  };
  const [gridColumns, setGridColumns] = useState<number>(getGridColumnCount);

  useEffect(() => {
    const updateCols = () => {
      const next = getGridColumnCount();
      setGridColumns((prev) => (prev !== next ? next : prev));
    };
    window.addEventListener('resize', updateCols, { passive: true });
    return () => window.removeEventListener('resize', updateCols);
  }, []);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearchQuery(q);
    const st = searchParams.get('status');
    if (st) {
      setSelectedEligibility(st);
      userPickedTabRef.current = true;
    }
    const course = searchParams.get('course');
    if (course) setSelectedCourse(course);
    const prov = searchParams.get('provider');
    if (prov) setSelectedProvider(prov);
    const lvl = searchParams.get('level');
    if (lvl) setSelectedLevel(lvl);
    const amt = searchParams.get('amount');
    if (amt) setSelectedAmount(amt);
    const state = searchParams.get('state');
    if (state) setSelectedState(state);
    const inc = searchParams.get('income');
    if (inc) setSelectedIncomeLimit(inc);
    const gen = searchParams.get('gender');
    if (gen) setSelectedGender(gen);
    if (searchParams.get('forGirls') === 'true') setForGirlsOnly(true);
    if (searchParams.get('disability') === 'true') setForDisabilityOnly(true);
    if (searchParams.get('wbOnly') === 'true') setWestBengalOnly(true);
    const cat = searchParams.get('category');
    if (cat) setSelectedCategory(cat);
  }, [searchParams]);

  const activeFiltersCount = [
    searchQuery.trim().length > 0,
    selectedCourse !== 'ALL',
    selectedProvider !== 'ALL',
    selectedLevel !== 'ALL',
    selectedAmount !== 'ALL',
    selectedState !== 'ALL',
    selectedIncomeLimit !== 'ALL',
    selectedGender !== 'ALL',
    openNowOnly,
    forGirlsOnly,
    forDisabilityOnly,
    westBengalOnly,
    selectedCategory !== 'ALL'
  ].filter(Boolean).length;

  const handleResetFilters = () => {
    setSelectedCourse('ALL');
    setSelectedProvider('ALL');
    setSelectedLevel('ALL');
    setSelectedAmount('ALL');
    setSelectedState('ALL');
    setSelectedIncomeLimit('ALL');
    setSelectedGender('ALL');
    setOpenNowOnly(false);
    setForGirlsOnly(false);
    setForDisabilityOnly(false);
    setWestBengalOnly(false);
    setSelectedCategory('ALL');
    setSearchQuery('');
    setSelectedEligibility('ALL');
    setSearchParams({});
  };

  // Base filtered scholarships (before Eligibility Tier split) so tab counts match active filters
  const baseFilteredScholarships = useMemo(() => {
    return scholarships.filter((item) => {
      const criteria = normalizeScholarshipCriteria(item);

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const eligEn = getLocalizedText(item.eligibilityText, 'en').toLowerCase();
        const eligLocal = getLocalizedText(item.eligibilityText, lang).toLowerCase();
        const descEn = getLocalizedText(item.description, 'en').toLowerCase();
        const descLocal = getLocalizedText(item.description, lang).toLowerCase();
        const matchesName = item.name.toLowerCase().includes(query);
        const matchesElig = eligEn.includes(query) || eligLocal.includes(query);
        const matchesProvider = item.provider.toLowerCase().includes(query);
        const matchesDesc = descEn.includes(query) || descLocal.includes(query);
        if (!matchesName && !matchesElig && !matchesProvider && !matchesDesc) {
          return false;
        }
      }

      if (selectedProvider !== 'ALL' && item.provider !== selectedProvider) {
        return false;
      }

      if (selectedLevel !== 'ALL' && !criteria.levels.includes(selectedLevel as EducationLevel) && !item.level.includes(selectedLevel as EducationLevel)) {
        return false;
      }

      if (selectedAmount !== 'ALL') {
        const val = parseScholarshipAmount(item.amount);
        if (selectedAmount === 'above-50k' && val < 50000) return false;
        if (selectedAmount === '25k-50k' && (val < 25000 || val >= 50000)) return false;
        if (selectedAmount === 'under-25k' && (val === 0 || val >= 25000)) return false;
      }

      if (selectedState !== 'ALL') {
        if (selectedState === 'West Bengal') {
          const isWB =
            criteria.states === 'all' ||
            criteria.states.some((s) => s.toLowerCase() === 'west bengal') ||
            item.provider === 'West Bengal';
          if (!isWB) return false;
        }
      }

      if (openNowOnly && item.status !== 'OPEN') {
        return false;
      }

      if (forGirlsOnly) {
        const eligEn = getLocalizedText(item.eligibilityText, 'en');
        const textMentionsGirls = /girls?|women|female|kanyashree|pragati/i.test(item.name + ' ' + eligEn);
        const isGirls = criteria.genders.includes('female') || textMentionsGirls;
        if (!isGirls) return false;
      }

      if (forDisabilityOnly) {
        const eligEn = getLocalizedText(item.eligibilityText, 'en');
        const textDisability = /disabilit|pwd|specially-abled|handicapped/i.test(item.name + ' ' + eligEn);
        if (!criteria.requiresDisability && !textDisability) return false;
      }

      if (westBengalOnly) {
        const reqWB =
          (criteria.states !== 'all' && criteria.states.some((s) => s.toLowerCase() === 'west bengal')) ||
          item.structuredRules?.requiresWestBengalDomicile ||
          item.provider === 'West Bengal';
        if (!reqWB) return false;
      }

      if (selectedCourse !== 'ALL') {
        const courseCorpus = `${item.name} ${criteria.courses.join(' ')} ${item.level.join(' ')} ${getLocalizedText(item.eligibilityText, 'en')}`.toLowerCase();
        if (selectedCourse === 'engineering' && !/(b\.?tech|b\.?e\.?|engineering|computer|diploma|polytechnic|stem)/i.test(courseCorpus)) return false;
        if (selectedCourse === 'medical' && !/(mbbs|medical|nursing|bds|pharma|health)/i.test(courseCorpus)) return false;
        if (selectedCourse === 'science' && !/(science|b\.?sc|m\.?sc|physics|chemistry|math|research|fellowship)/i.test(courseCorpus)) return false;
        if (selectedCourse === 'arts_commerce' && !/(arts|commerce|b\.?a|b\.?com|humanities|law|management|all)/i.test(courseCorpus)) return false;
        if (selectedCourse === 'school' && !item.level.includes('school')) return false;
      }

      if (selectedIncomeLimit !== 'ALL') {
        const limitVal = parseInt(selectedIncomeLimit, 10);
        if (criteria.maxIncome !== null && criteria.maxIncome > limitVal) {
          return false;
        }
      }

      if (selectedGender !== 'ALL') {
        const eligEn = getLocalizedText(item.eligibilityText, 'en');
        const girlsOnly = criteria.genders.includes('female') && !criteria.genders.includes('male');
        if (selectedGender === 'male' && (girlsOnly || /girls only|women only|for female/i.test(eligEn))) {
          return false;
        }
        if (selectedGender === 'female' && criteria.genders.length > 0 && !criteria.genders.includes('female')) {
          return false;
        }
      }

      if (selectedCategory !== 'ALL') {
        if (selectedCategory === 'minority') {
          if (criteria.minorityCommunities.length === 0 && !criteria.categories.includes('minority')) {
            return false;
          }
        } else if (criteria.categories.length > 0 && !criteria.categories.includes(selectedCategory as CategoryType)) {
          return false;
        }
      }

      return true;
    });
  }, [
    scholarships,
    lang,
    searchQuery,
    selectedCourse,
    selectedProvider,
    selectedLevel,
    selectedAmount,
    selectedState,
    selectedIncomeLimit,
    selectedGender,
    openNowOnly,
    forGirlsOnly,
    forDisabilityOnly,
    westBengalOnly,
    selectedCategory
  ]);

  const tabCounts = useMemo(() => {
    const counts: Record<EligibilityGroup, number> = {
      eligible: 0,
      almost_eligible: 0,
      not_eligible: 0
    };
    baseFilteredScholarships.forEach((item) => {
      const ev = evaluations[item.id] || evaluateEligibility(item, profile, lang);
      counts[ev.group] += 1;
    });
    return counts;
  }, [baseFilteredScholarships, evaluations, profile, lang]);

  // Keep 'Not eligible' hidden behind its tab by default; auto-switch from empty 'eligible' to 'almost_eligible' only before manual selection
  useEffect(() => {
    if (!userPickedTabRef.current && selectedEligibility === 'eligible' && tabCounts.eligible === 0 && tabCounts.almost_eligible > 0) {
      setSelectedEligibility('almost_eligible');
    }
  }, [tabCounts.eligible, tabCounts.almost_eligible, selectedEligibility]);

  const filteredScholarships = useMemo(() => {
    return baseFilteredScholarships
      .filter((item) => {
        if (selectedEligibility === 'ALL') return true;
        const evaluation = evaluations[item.id] || evaluateEligibility(item, profile, lang);
        return evaluation.group === selectedEligibility;
      })
      .sort((a, b) => {
        if (sortBy === 'eligible-first' || sortBy === 'match-desc') {
          const evalA = evaluations[a.id] || evaluateEligibility(a, profile, lang);
          const evalB = evaluations[b.id] || evaluateEligibility(b, profile, lang);
          const groupOrder: Record<string, number> = { eligible: 0, almost_eligible: 1, not_eligible: 2 };
          if (sortBy === 'eligible-first') {
            const orderA = groupOrder[evalA.group] ?? 3;
            const orderB = groupOrder[evalB.group] ?? 3;
            if (orderA !== orderB) return orderA - orderB;
          }
          if (evalB.matchPercentage !== evalA.matchPercentage) {
            return evalB.matchPercentage - evalA.matchPercentage;
          }
          if (sortBy === 'match-desc') {
            const orderA = groupOrder[evalA.group] ?? 3;
            const orderB = groupOrder[evalB.group] ?? 3;
            if (orderA !== orderB) return orderA - orderB;
          }
          return a.name.localeCompare(b.name);
        }

        if (sortBy === 'amount-desc') {
          const amtA = parseScholarshipAmount(a.amount);
          const amtB = parseScholarshipAmount(b.amount);
          if (amtB !== amtA) return amtB - amtA;
          return a.name.localeCompare(b.name);
        }

        if (sortBy === 'deadline-asc') {
          if (a.status === 'OPEN' && b.status !== 'OPEN') return -1;
          if (a.status !== 'OPEN' && b.status === 'OPEN') return 1;
          if (a.deadline && b.deadline) {
            return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
          }
          if (a.deadline) return -1;
          if (b.deadline) return 1;
          return a.name.localeCompare(b.name);
        }

        if (sortBy === 'deadline-desc') {
          if (a.deadline && b.deadline) {
            return new Date(b.deadline).getTime() - new Date(a.deadline).getTime();
          }
          if (a.deadline) return -1;
          if (b.deadline) return 1;
          return a.name.localeCompare(b.name);
        }

        if (sortBy === 'name-asc') {
          return a.name.localeCompare(b.name);
        }

        if (sortBy === 'provider') {
          return a.provider.localeCompare(b.provider);
        }

        return 0;
      });
  }, [baseFilteredScholarships, selectedEligibility, evaluations, profile, lang, sortBy]);

  const gridRows = useMemo(() => {
    const rows: Scholarship[][] = [];
    for (let i = 0; i < filteredScholarships.length; i += gridColumns) {
      rows.push(filteredScholarships.slice(i, i + gridColumns));
    }
    return rows;
  }, [filteredScholarships, gridColumns]);

  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const tableBodyRef = useRef<HTMLTableSectionElement | null>(null);

  const rowVirtualizer = useWindowVirtualizer({
    count: viewMode === 'grid' ? gridRows.length : filteredScholarships.length,
    estimateSize: () => (viewMode === 'grid' ? 430 : 84),
    overscan: 4,
    scrollMargin:
      viewMode === 'grid'
        ? (gridContainerRef.current?.offsetTop ?? 0)
        : (tableBodyRef.current?.offsetTop ?? 0)
  });

  const handleSelectEligibilityTab = (val: string) => {
    userPickedTabRef.current = true;
    setSelectedEligibility(val);
  };

  const lastLoggedSignatureRef = useRef<string>('');
  const hadInitialCategoryParamRef = useRef<boolean>(
    Boolean(
      searchParams.get('provider') ||
        searchParams.get('level') ||
        searchParams.get('category') ||
        searchParams.get('forGirls') === 'true' ||
        searchParams.get('disability') === 'true' ||
        searchParams.get('wbOnly') === 'true'
    )
  );

  useEffect(() => {
    if (scholarships.length === 0) return;

    const trimmedQuery = searchQuery.trim();
    const hasCategoryFilter =
      selectedProvider !== 'ALL' ||
      selectedLevel !== 'ALL' ||
      selectedCategory !== 'ALL' ||
      forGirlsOnly ||
      forDisabilityOnly ||
      westBengalOnly ||
      selectedState !== 'ALL' ||
      selectedAmount !== 'ALL';

    if (trimmedQuery.length < 2 && !hasCategoryFilter) {
      return;
    }

    const signature = JSON.stringify({
      q: trimmedQuery.toLowerCase(),
      p: selectedProvider,
      l: selectedLevel,
      c: selectedCategory,
      g: forGirlsOnly,
      d: forDisabilityOnly,
      w: westBengalOnly,
      s: selectedState,
      a: selectedAmount
    });

    if (lastLoggedSignatureRef.current === signature) {
      return;
    }

    const timer = window.setTimeout(() => {
      try {
        const recentRaw = sessionStorage.getItem('yogya.last_search_sig');
        if (recentRaw) {
          const recent = JSON.parse(recentRaw) as { sig: string; at: number };
          if (recent.sig === signature && Date.now() - recent.at < 15000) {
            lastLoggedSignatureRef.current = signature;
            return;
          }
        }
      } catch {
        // Ignore sessionStorage errors
      }

      const categories = classifyQueryCategories({
        queryText: trimmedQuery,
        provider: selectedProvider,
        level: selectedLevel,
        category: selectedCategory,
        amount: selectedAmount,
        state: selectedState,
        eligibility: selectedEligibility,
        forGirlsOnly,
        forDisabilityOnly,
        westBengalOnly,
        openNowOnly
      });

      const source: SearchQuerySource =
        trimmedQuery.length >= 2
          ? 'search'
          : hadInitialCategoryParamRef.current
          ? 'home_quick_category'
          : 'category_filter';

      hadInitialCategoryParamRef.current = false;
      lastLoggedSignatureRef.current = signature;

      try {
        sessionStorage.setItem(
          'yogya.last_search_sig',
          JSON.stringify({ sig: signature, at: Date.now() })
        );
      } catch {
        // Ignore sessionStorage errors
      }

      logScholarshipSearchQuery({
        queryText: trimmedQuery,
        categories,
        filterSource: source,
        lang,
        resultCount: filteredScholarships.length
      });
    }, 750);

    return () => window.clearTimeout(timer);
  }, [
    scholarships.length,
    searchQuery,
    selectedProvider,
    selectedLevel,
    selectedCategory,
    selectedAmount,
    selectedState,
    selectedEligibility,
    forGirlsOnly,
    forDisabilityOnly,
    westBengalOnly,
    openNowOnly,
    lang,
    filteredScholarships.length
  ]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-text tracking-tight">
            {t('dir.title')}
          </h1>
          <p className="text-xs sm:text-sm text-text-muted mt-1">
            {t('dir.showing', { shown: filteredScholarships.length, total: scholarships.length })}
          </p>
        </div>

        {/* View Mode Toggle (desktop) and Mobile Filter Trigger */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden min-h-[44px] flex items-center gap-2 py-2 px-3.5 rounded-[10px] border border-border-strong bg-surface text-text text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-primary-text" />
            <span>{t('btn.filters')}</span>
            {activeFiltersCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[11px] flex items-center justify-center font-bold">
                {formatNumber(activeFiltersCount)}
              </span>
            )}
          </button>

          <div className="hidden lg:flex items-center bg-surface-elevated p-1 rounded-[10px] border border-border">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`min-h-[38px] px-3 py-1.5 rounded-[8px] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-text-muted hover:text-text'
              }`}
              title="Card Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>{t('dir.view_cards', 'Cards')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`min-h-[38px] px-3 py-1.5 rounded-[8px] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-text-muted hover:text-text'
              }`}
              title="Compact Table View"
            >
              <TableIcon className="w-4 h-4" />
              <span>{t('dir.view_table', 'Table')}</span>
            </button>
          </div>

          <div className="relative">
            <select
              value={sortBy}
              aria-label="Sort scholarships"
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="min-h-[44px] py-2 pl-3 pr-8 rounded-[10px] border border-border-strong bg-surface text-text text-xs sm:text-sm font-semibold appearance-none focus:outline-hidden focus:ring-2 focus:ring-focus-ring cursor-pointer"
            >
              <option value="eligible-first">{t('sort.eligible_first', 'Sort: Eligible First (Recommended)')}</option>
              <option value="match-desc">Sort: Match % (Highest First)</option>
              <option value="amount-desc">{t('sort.amount_desc', 'Sort: Amount (Highest First)')}</option>
              <option value="deadline-asc">{t('sort.deadline_asc', 'Sort: Deadline (Open First)')}</option>
              <option value="deadline-desc">{t('sort.deadline_desc', 'Sort: Deadline (Latest First)')}</option>
              <option value="name-asc">{t('sort.name_asc', 'Sort: Scheme Name (A-Z)')}</option>
              <option value="provider">{t('sort.provider', 'Sort: Provider Category')}</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-text-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Three Strict Eligibility Group Tabs (Not eligible hidden behind its tab by default) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="tablist" aria-label="Eligibility match groups">
        <button
          type="button"
          role="tab"
          aria-selected={selectedEligibility === 'eligible'}
          onClick={() => handleSelectEligibilityTab('eligible')}
          className={`flex items-center justify-between gap-3 p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            selectedEligibility === 'eligible'
              ? 'bg-success-soft border-success-border text-success-text ring-2 ring-success-border/30'
              : 'bg-surface border-border text-text hover:border-border-strong'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-5 h-5 text-success-text shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">ELIGIBLE</div>
              <div className="text-[11px] opacity-80 truncate">100% Eligible only</div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-surface text-text border border-border text-xs font-extrabold tabular-nums shrink-0">
            {formatNumber(tabCounts.eligible)}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={selectedEligibility === 'almost_eligible'}
          onClick={() => handleSelectEligibilityTab('almost_eligible')}
          className={`flex items-center justify-between gap-3 p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            selectedEligibility === 'almost_eligible'
              ? 'bg-warning-soft border-warning-border text-warning-text ring-2 ring-warning-border/30'
              : 'bg-surface border-border text-text hover:border-border-strong'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertCircle className="w-5 h-5 text-warning-text shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">CHECK DETAILS</div>
              <div className="text-[11px] opacity-80 truncate">Missing or unverified details</div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-surface text-text border border-border text-xs font-extrabold tabular-nums shrink-0">
            {formatNumber(tabCounts.almost_eligible)}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={selectedEligibility === 'not_eligible'}
          onClick={() => handleSelectEligibilityTab('not_eligible')}
          className={`flex items-center justify-between gap-3 p-4 rounded-2xl border text-left transition-all cursor-pointer ${
            selectedEligibility === 'not_eligible'
              ? 'bg-danger-soft border-danger-border text-danger-text ring-2 ring-danger-border/30'
              : 'bg-surface border-border text-text hover:border-border-strong'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <XCircle className="w-5 h-5 text-danger-text shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">NOT ELIGIBLE</div>
              <div className="text-[11px] opacity-80 truncate">Closest match first</div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-surface text-text border border-border text-xs font-extrabold tabular-nums shrink-0">
            {formatNumber(tabCounts.not_eligible)}
          </span>
        </button>
      </div>

      {/* Main Layout: Desktop Sidebar + Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Desktop Permanent Filter Sidebar */}
        <aside className="hidden lg:block bg-surface rounded-2xl border border-border p-5 space-y-5 sticky top-20">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div className="flex items-center gap-2 font-bold text-text text-sm">
              <Filter className="w-4 h-4 text-primary-text" />
              <span>{t('dir.filter_title', 'Filter Directory')}</span>
            </div>
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[36px] px-2 text-xs font-semibold text-danger-text hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t('dir.clear_filters_btn')}</span>
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dir-search" className="text-xs font-semibold text-text-muted">{t('dir.search_label', 'Search')}</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="dir-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('dir.search_placeholder', 'Scheme name, keyword...')}
                className="w-full min-h-[44px] py-2 pl-8 pr-8 text-sm bg-background rounded-[10px] border border-border-strong text-text placeholder:text-placeholder focus:outline-hidden focus:ring-2 focus:ring-focus-ring"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text cursor-pointer p-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dir-eligibility" className="text-xs font-semibold text-text-muted">{t('dir.eligibility_filter', 'Eligibility Status')}</label>
            <select
              id="dir-eligibility"
              value={selectedEligibility}
              onChange={(e) => handleSelectEligibilityTab(e.target.value)}
              className="w-full min-h-[44px] py-2 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text font-medium focus:outline-hidden"
            >
              <option value="ALL">{t('dir.eligibility_all', 'All Match Tiers')}</option>
              <option value="eligible">Eligible ({formatNumber(tabCounts.eligible)})</option>
              <option value="almost_eligible">Check details ({formatNumber(tabCounts.almost_eligible)})</option>
              <option value="not_eligible">Not eligible ({formatNumber(tabCounts.not_eligible)})</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dir-course" className="text-xs font-semibold text-text-muted">{t('home.filter_course_label')}</label>
            <select
              id="dir-course"
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="w-full min-h-[44px] py-2 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text font-medium focus:outline-hidden"
            >
              <option value="ALL">All Courses / Streams</option>
              <option value="engineering">Engineering / Tech / Polytechnic</option>
              <option value="medical">Medical / Nursing / Pharma</option>
              <option value="science">Science &amp; Research</option>
              <option value="arts_commerce">Arts, Commerce &amp; Law</option>
              <option value="school">School (Class 9–12)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dir-amount" className="text-xs font-semibold text-text-muted">{t('dir.amount_filter', 'Scholarship Amount')}</label>
            <select
              id="dir-amount"
              value={selectedAmount}
              onChange={(e) => setSelectedAmount(e.target.value)}
              className="w-full min-h-[44px] py-2 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text font-medium focus:outline-hidden"
            >
              <option value="ALL">{t('dir.amount_all', 'Any Amount')}</option>
              <option value="above-50k">{t('dir.amount_above_50k', 'Above ₹50,000 / year')}</option>
              <option value="25k-50k">{t('dir.amount_25k_50k', '₹25,000 - ₹50,000 / year')}</option>
              <option value="under-25k">{t('dir.amount_under_25k', 'Under ₹25,000 / year')}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dir-income" className="text-xs font-semibold text-text-muted">Income Limit</label>
            <select
              id="dir-income"
              value={selectedIncomeLimit}
              onChange={(e) => setSelectedIncomeLimit(e.target.value)}
              className="w-full min-h-[44px] py-2 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text font-medium focus:outline-hidden"
            >
              <option value="ALL">Any Income Ceiling</option>
              <option value="100000">Up to ₹1,00,000 / yr</option>
              <option value="250000">Up to ₹2,50,000 / yr</option>
              <option value="450000">Up to ₹4,50,000 / yr</option>
              <option value="600000">Up to ₹6,00,000 / yr</option>
              <option value="800000">Up to ₹8,00,000 / yr</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dir-gender" className="text-xs font-semibold text-text-muted">Gender</label>
            <select
              id="dir-gender"
              value={selectedGender}
              onChange={(e) => setSelectedGender(e.target.value)}
              className="w-full min-h-[44px] py-2 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text font-medium focus:outline-hidden"
            >
              <option value="ALL">All Genders</option>
              <option value="female">Female / Girls</option>
              <option value="male">Male / Boys</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dir-state" className="text-xs font-semibold text-text-muted">{t('dir.state_filter', 'State of Domicile')}</label>
            <select
              id="dir-state"
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="w-full min-h-[44px] py-2 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text font-medium focus:outline-hidden"
            >
              <option value="ALL">{t('dir.state_all', 'All States / Central')}</option>
              <option value="West Bengal">{t('dir.state_wb', 'West Bengal Domicile')}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dir-provider" className="text-xs font-semibold text-text-muted">{t('dir.provider_filter')}</label>
            <select
              id="dir-provider"
              value={selectedProvider}
              onChange={(e) => setSelectedProvider(e.target.value)}
              className="w-full min-h-[44px] py-2 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text focus:outline-hidden"
            >
              <option value="ALL">{t('dir.provider_all')}</option>
              <option value="West Bengal">{t('opt.provider.wb')}</option>
              <option value="Central">{t('opt.provider.central')}</option>
              <option value="Private">{t('opt.provider.private')}</option>
              <option value="Fellowship">{t('opt.provider.fellowship')}</option>
              <option value="Other">{t('opt.provider.other')}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dir-level" className="text-xs font-semibold text-text-muted">{t('dir.level_filter')}</label>
            <select
              id="dir-level"
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="w-full min-h-[44px] py-2 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text focus:outline-hidden"
            >
              <option value="ALL">{t('dir.level_all')}</option>
              <option value="school">{t('opt.level.school')}</option>
              <option value="diploma">{t('opt.level.diploma_short')}</option>
              <option value="UG">{t('opt.level.ug_short')}</option>
              <option value="PG">{t('opt.level.pg_short')}</option>
              <option value="research">{t('opt.level.research_short')}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dir-cat" className="text-xs font-semibold text-text-muted">{t('dir.category_filter')}</label>
            <select
              id="dir-cat"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full min-h-[44px] py-2 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text focus:outline-hidden"
            >
              <option value="ALL">{t('dir.category_all')}</option>
              <option value="SC">{t('opt.cat.sc')}</option>
              <option value="ST">{t('opt.cat.st')}</option>
              <option value="OBC-NCL">OBC-NCL</option>
              <option value="OBC">{t('opt.cat.obc')}</option>
              <option value="minority">{t('opt.cat.minority')}</option>
              <option value="EWS">{t('opt.cat.ews')}</option>
              <option value="General">{t('opt.cat.general')}</option>
            </select>
          </div>

          <div className="pt-2 border-t border-border space-y-2.5">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-text select-none">
              <input
                type="checkbox"
                checked={openNowOnly}
                onChange={(e) => setOpenNowOnly(e.target.checked)}
                className="w-4 h-4 rounded accent-primary"
              />
              <span>{t('dir.open_only')}</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-text select-none">
              <input
                type="checkbox"
                checked={westBengalOnly}
                onChange={(e) => setWestBengalOnly(e.target.checked)}
                className="w-4 h-4 rounded accent-primary"
              />
              <span>{t('dir.wb_only')}</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-text select-none">
              <input
                type="checkbox"
                checked={forGirlsOnly}
                onChange={(e) => setForGirlsOnly(e.target.checked)}
                className="w-4 h-4 rounded accent-primary"
              />
              <span>{t('dir.girls_only')}</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-text select-none">
              <input
                type="checkbox"
                checked={forDisabilityOnly}
                onChange={(e) => setForDisabilityOnly(e.target.checked)}
                className="w-4 h-4 rounded accent-primary"
              />
              <span>{t('dir.disability_only')}</span>
            </label>
          </div>
        </aside>

        {/* Results Container */}
        <div className="lg:col-span-3 space-y-4 min-w-0">
          {/* Active filter chips */}
          {activeFiltersCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 pb-1">
              <span className="text-xs text-text-muted font-medium">{t('dir.applied_chips')}</span>
              {selectedProvider !== 'ALL' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-primary-soft text-primary-text border border-border">
                  {selectedProvider}
                  <button type="button" onClick={() => setSelectedProvider('ALL')} className="cursor-pointer"><X className="w-3 h-3" /></button>
                </span>
              )}
              {selectedLevel !== 'ALL' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-primary-soft text-primary-text border border-border">
                  {selectedLevel.toUpperCase()}
                  <button type="button" onClick={() => setSelectedLevel('ALL')} className="cursor-pointer"><X className="w-3 h-3" /></button>
                </span>
              )}
              {openNowOnly && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-success-soft text-success-text border border-success-border">
                  {t('dir.chip_open')}
                  <button type="button" onClick={() => setOpenNowOnly(false)} className="cursor-pointer"><X className="w-3 h-3" /></button>
                </span>
              )}
              {westBengalOnly && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-info-soft text-info-text border border-info-border">
                  West Bengal
                  <button type="button" onClick={() => setWestBengalOnly(false)} className="cursor-pointer"><X className="w-3 h-3" /></button>
                </span>
              )}
              {forGirlsOnly && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-warning-soft text-warning-text border border-warning-border">
                  {t('dir.chip_girls')}
                  <button type="button" onClick={() => setForGirlsOnly(false)} className="cursor-pointer"><X className="w-3 h-3" /></button>
                </span>
              )}
              {forDisabilityOnly && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-warning-soft text-warning-text border border-warning-border">
                  {t('dir.chip_pwd')}
                  <button type="button" onClick={() => setForDisabilityOnly(false)} className="cursor-pointer"><X className="w-3 h-3" /></button>
                </span>
              )}
              {selectedCategory !== 'ALL' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-warning-soft text-warning-text border border-warning-border">
                  {t('dir.chip_cat', { cat: selectedCategory })}
                  <button type="button" onClick={() => setSelectedCategory('ALL')} className="cursor-pointer"><X className="w-3 h-3" /></button>
                </span>
              )}
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-text-muted hover:text-text underline ml-1 cursor-pointer"
              >
                {t('btn.clear_all')}
              </button>
            </div>
          )}

          {/* Empty State */}
          {filteredScholarships.length === 0 ? (
            <div className="bg-surface rounded-2xl border border-border p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-surface-elevated flex items-center justify-center mx-auto text-primary-text">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg text-text">
                {t('dir.no_scholarships_found')}
              </h3>
              <p className="text-sm text-text-muted max-w-md mx-auto">
                {selectedEligibility === 'eligible' && tabCounts.almost_eligible > 0
                  ? 'Complete any remaining profile fields or review the "Check details" tab for schemes needing verification.'
                  : t('dir.empty_sub')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-[44px] py-2.5 px-5 rounded-[10px] text-sm font-bold bg-action text-action-fg hover:bg-action-hover transition-colors cursor-pointer"
                >
                  {t('dir.clear_filters_btn')}
                </button>
                {selectedEligibility === 'eligible' && tabCounts.almost_eligible > 0 && (
                  <button
                    type="button"
                    onClick={() => handleSelectEligibilityTab('almost_eligible')}
                    className="min-h-[44px] py-2.5 px-5 rounded-[10px] text-sm font-bold bg-primary text-primary-foreground hover:bg-primary-hover transition-colors cursor-pointer"
                  >
                    View Check details ({formatNumber(tabCounts.almost_eligible)})
                  </button>
                )}
                <Link
                  to="/eligibility"
                  className="min-h-[44px] inline-flex items-center py-2.5 px-5 rounded-[10px] text-sm font-semibold border border-border-strong bg-surface-elevated text-text hover:border-primary transition-colors"
                >
                  {t('nav.eligibility')}
                </Link>
              </div>
            </div>
          ) : (
            <>
              {viewMode === 'grid' ? (
                <div
                  ref={gridContainerRef}
                  className="relative w-full"
                  style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
                >
                  {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                    const rowItems = gridRows[virtualRow.index] || [];
                    return (
                      <div
                        key={virtualRow.key}
                        data-index={virtualRow.index}
                        ref={rowVirtualizer.measureElement}
                        className="pb-4 sm:pb-5"
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: '100%',
                          transform: `translateY(${virtualRow.start - rowVirtualizer.options.scrollMargin}px)`
                        }}
                      >
                        <div
                          className={`grid gap-4 sm:gap-5 ${
                            gridColumns === 3
                              ? 'grid-cols-3'
                              : gridColumns === 2
                              ? 'grid-cols-2'
                              : 'grid-cols-1'
                          }`}
                        >
                          {rowItems.map((scholarship) => (
                            <ScholarshipCard key={scholarship.id} scholarship={scholarship} />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-surface rounded-2xl border border-border overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-surface-elevated border-b border-border text-text-muted font-semibold">
                          <th className="py-3 px-4">{t('dir.table_name')}</th>
                          <th className="py-3 px-3">{t('dir.table_provider')}</th>
                          <th className="py-3 px-3">{t('dir.table_level')}</th>
                          <th className="py-3 px-3">{t('dir.table_status')}</th>
                          <th className="py-3 px-3">{t('card.deadline_label')}</th>
                          <th className="py-3 px-3">{t('dir.table_match')}</th>
                          <th className="py-3 px-4 text-right">{t('dir.table_action')}</th>
                        </tr>
                      </thead>
                      <tbody ref={tableBodyRef} className="divide-y divide-border">
                        {(() => {
                          const virtualItems = rowVirtualizer.getVirtualItems();
                          const firstStart = virtualItems.length > 0 ? virtualItems[0].start : 0;
                          const lastEnd =
                            virtualItems.length > 0
                              ? virtualItems[virtualItems.length - 1].end
                              : 0;
                          const paddingTop = Math.max(0, firstStart - rowVirtualizer.options.scrollMargin);
                          const paddingBottom = Math.max(
                            0,
                            rowVirtualizer.getTotalSize() - (lastEnd - rowVirtualizer.options.scrollMargin)
                          );

                          return (
                            <>
                              {paddingTop > 0 && (
                                <tr aria-hidden="true">
                                  <td colSpan={7} style={{ height: `${paddingTop}px`, padding: 0, border: 0 }} />
                                </tr>
                              )}
                              {virtualItems.map((virtualRow) => {
                                const s = filteredScholarships[virtualRow.index];
                                if (!s) return null;
                                const evalResult = evaluations[s.id] || evaluateEligibility(s, profile, lang);
                                return (
                                  <tr
                                    key={s.id}
                                    data-index={virtualRow.index}
                                    ref={rowVirtualizer.measureElement}
                                    className="hover:bg-surface-elevated/60 transition-colors"
                                  >
                                    <td className="py-3.5 px-4 font-semibold text-text max-w-xs">
                                      <Link to={`/scholarships/${s.id}`} className="hover:text-primary-text block line-clamp-1">
                                        {s.name}
                                      </Link>
                                      <span className="text-[11px] font-normal text-text-muted line-clamp-1">
                                        {evalResult.summaryReason}
                                      </span>
                                      {evalResult.criteriaIncomplete && !evalResult.isExpiredOrClosed && (
                                        <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-semibold text-warning-text">
                                          <AlertTriangle className="w-3 h-3" />
                                          Criteria incomplete
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-3.5 px-3 whitespace-nowrap">
                                      <span className="px-2 py-0.5 rounded-[8px] text-[11px] font-medium bg-surface-elevated text-text-muted border border-border">
                                        {s.provider}
                                      </span>
                                    </td>
                                    <td className="py-3.5 px-3 whitespace-nowrap text-xs text-text-muted uppercase">
                                      {s.level.join(', ')}
                                    </td>
                                    <td className="py-3.5 px-3 whitespace-nowrap">
                                      <StatusBadge status={evalResult.isExpiredOrClosed ? 'CLOSED' : s.status} />
                                    </td>
                                    <td className="py-3.5 px-3 whitespace-nowrap text-xs text-text-muted tabular-nums">
                                      {s.deadline ? formatDate(s.deadline) : t('dir.ongoing_cycle')}
                                    </td>
                                    <td className="py-3.5 px-3 whitespace-nowrap">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <MatchResultBadge evaluation={evalResult} status={evalResult.status} size="sm" />
                                        {evalResult.badgeTier !== 'eligible' && (
                                          <span className="text-[11px] font-bold text-text-muted tabular-nums">
                                            {formatNumber(evalResult.matchPercentage)}% match
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                      <Link
                                        to={`/scholarships/${s.id}`}
                                        className="inline-flex min-h-[36px] items-center py-1.5 px-3 rounded-[10px] text-xs font-bold bg-primary text-primary-foreground hover:bg-primary-hover transition-colors"
                                      >
                                        {t('btn.details')}
                                      </Link>
                                    </td>
                                  </tr>
                                );
                              })}
                              {paddingBottom > 0 && (
                                <tr aria-hidden="true">
                                  <td colSpan={7} style={{ height: `${paddingBottom}px`, padding: 0, border: 0 }} />
                                </tr>
                              )}
                            </>
                          );
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Bottom Disclaimer */}
          <div className="pt-4">
            <DisclaimerBanner compact />
          </div>
        </div>
      </div>

      {/* Mobile Slide-Up Filter Modal Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-overlay backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full max-h-[85vh] bg-surface-elevated rounded-t-3xl sm:rounded-2xl p-5 overflow-y-auto space-y-5 border border-border">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2 font-bold text-text text-base">
                <SlidersHorizontal className="w-5 h-5 text-primary-text" />
                <span>{t('dir.filter_modal_title')}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 rounded-lg text-text-muted hover:text-text cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text-muted">{t('home.filter_course_label')}</label>
              <select
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
                className="w-full min-h-[44px] py-2.5 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text font-medium"
              >
                <option value="ALL">All Courses / Streams</option>
                <option value="engineering">Engineering / Tech / Polytechnic</option>
                <option value="medical">Medical / Nursing / Pharma</option>
                <option value="science">Science &amp; Research</option>
                <option value="arts_commerce">Arts, Commerce &amp; Law</option>
                <option value="school">School (Class 9–12)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text-muted">Income Limit</label>
              <select
                value={selectedIncomeLimit}
                onChange={(e) => setSelectedIncomeLimit(e.target.value)}
                className="w-full min-h-[44px] py-2.5 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text font-medium"
              >
                <option value="ALL">Any Income Ceiling</option>
                <option value="100000">Up to ₹1,00,000 / yr</option>
                <option value="250000">Up to ₹2,50,000 / yr</option>
                <option value="450000">Up to ₹4,50,000 / yr</option>
                <option value="600000">Up to ₹6,00,000 / yr</option>
                <option value="800000">Up to ₹8,00,000 / yr</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text-muted">Gender</label>
              <select
                value={selectedGender}
                onChange={(e) => setSelectedGender(e.target.value)}
                className="w-full min-h-[44px] py-2.5 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text font-medium"
              >
                <option value="ALL">All Genders</option>
                <option value="female">Female / Girls</option>
                <option value="male">Male / Boys</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text-muted">{t('dir.eligibility_filter')}</label>
              <select
                value={selectedEligibility}
                onChange={(e) => handleSelectEligibilityTab(e.target.value)}
                className="w-full min-h-[44px] py-2.5 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text font-medium"
              >
                <option value="ALL">{t('dir.eligibility_all')}</option>
                <option value="eligible">Eligible ({formatNumber(tabCounts.eligible)})</option>
                <option value="almost_eligible">Check details ({formatNumber(tabCounts.almost_eligible)})</option>
                <option value="not_eligible">Not eligible ({formatNumber(tabCounts.not_eligible)})</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text-muted">{t('dir.amount_filter')}</label>
              <select
                value={selectedAmount}
                onChange={(e) => setSelectedAmount(e.target.value)}
                className="w-full min-h-[44px] py-2.5 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text font-medium"
              >
                <option value="ALL">{t('dir.amount_all')}</option>
                <option value="above-50k">{t('dir.amount_above_50k')}</option>
                <option value="25k-50k">{t('dir.amount_25k_50k')}</option>
                <option value="under-25k">{t('dir.amount_under_25k')}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text-muted">{t('dir.state_filter')}</label>
              <select
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                className="w-full min-h-[44px] py-2.5 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text font-medium"
              >
                <option value="ALL">{t('dir.state_all')}</option>
                <option value="West Bengal">{t('dir.state_wb')}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text-muted">{t('dir.provider_filter')}</label>
              <select
                value={selectedProvider}
                onChange={(e) => setSelectedProvider(e.target.value)}
                className="w-full min-h-[44px] py-2.5 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text"
              >
                <option value="ALL">{t('dir.provider_all')}</option>
                <option value="West Bengal">{t('opt.provider.wb')}</option>
                <option value="Central">{t('opt.provider.central')}</option>
                <option value="Private">{t('opt.provider.private')}</option>
                <option value="Fellowship">{t('opt.provider.fellowship')}</option>
                <option value="Other">{t('opt.provider.other')}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text-muted">{t('dir.level_filter')}</label>
              <select
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                className="w-full min-h-[44px] py-2.5 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text"
              >
                <option value="ALL">{t('dir.level_all')}</option>
                <option value="school">{t('opt.level.school')}</option>
                <option value="diploma">{t('opt.level.diploma_short')}</option>
                <option value="UG">{t('opt.level.ug_short')}</option>
                <option value="PG">{t('opt.level.pg_short')}</option>
                <option value="research">{t('opt.level.research_short')}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-text-muted">{t('dir.category_filter')}</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full min-h-[44px] py-2.5 px-3 text-sm bg-background rounded-[10px] border border-border-strong text-text"
              >
                <option value="ALL">{t('dir.category_all')}</option>
                <option value="SC">{t('opt.cat.sc')}</option>
                <option value="ST">{t('opt.cat.st')}</option>
                <option value="OBC-NCL">OBC-NCL</option>
                <option value="OBC">{t('opt.cat.obc')}</option>
                <option value="minority">{t('opt.cat.minority')}</option>
                <option value="EWS">{t('opt.cat.ews')}</option>
                <option value="General">{t('opt.cat.general')}</option>
              </select>
            </div>

            <div className="space-y-3 pt-2">
              <label className="min-h-[44px] flex items-center justify-between p-3 rounded-[10px] bg-background border border-border text-sm font-medium text-text">
                <span>{t('dir.open_only')}</span>
                <input
                  type="checkbox"
                  checked={openNowOnly}
                  onChange={(e) => setOpenNowOnly(e.target.checked)}
                  className="w-5 h-5 rounded accent-primary"
                />
              </label>

              <label className="min-h-[44px] flex items-center justify-between p-3 rounded-[10px] bg-background border border-border text-sm font-medium text-text">
                <span>{t('dir.wb_only')}</span>
                <input
                  type="checkbox"
                  checked={westBengalOnly}
                  onChange={(e) => setWestBengalOnly(e.target.checked)}
                  className="w-5 h-5 rounded accent-primary"
                />
              </label>

              <label className="min-h-[44px] flex items-center justify-between p-3 rounded-[10px] bg-background border border-border text-sm font-medium text-text">
                <span>{t('dir.girls_only')}</span>
                <input
                  type="checkbox"
                  checked={forGirlsOnly}
                  onChange={(e) => setForGirlsOnly(e.target.checked)}
                  className="w-5 h-5 rounded accent-primary"
                />
              </label>

              <label className="min-h-[44px] flex items-center justify-between p-3 rounded-[10px] bg-background border border-border text-sm font-medium text-text">
                <span>{t('dir.disability_only')}</span>
                <input
                  type="checkbox"
                  checked={forDisabilityOnly}
                  onChange={(e) => setForDisabilityOnly(e.target.checked)}
                  className="w-5 h-5 rounded accent-primary"
                />
              </label>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={handleResetFilters}
                className="w-1/3 min-h-[44px] py-2.5 rounded-[10px] border border-border-strong text-text font-semibold text-sm cursor-pointer"
              >
                {t('dir.clear_filters_btn')}
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="w-2/3 min-h-[44px] py-2.5 rounded-[10px] bg-primary text-primary-foreground font-bold text-sm hover:bg-primary-hover transition-colors cursor-pointer"
              >
                {t('dir.show_results', { count: filteredScholarships.length })}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
