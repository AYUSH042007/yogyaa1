import React, { useState, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  AlertCircle,
  XCircle,
  Search,
  ArrowRight,
  RotateCcw,
  IndianRupee,
  Clock,
  ShieldAlert,
  ExternalLink,
  Tag,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Calendar,
  Bookmark,
  Briefcase,
  ShieldCheck,
  TrendingUp,
  Lock,
  FileCheck2,
  MessageSquareWarning,
  BadgeCheck
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/LanguageContext';
import { formatNumber, formatDate, getLocalizedText } from '../services/i18n';
import { evaluateEligibility } from '../services/matcher';
import { EligibilityGroup, ApplicationStatus, BookmarkStatus } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { MatchResultBadge } from '../components/MatchResultBadge';
import { pushSectionHistoryState, readSectionHistoryParam } from '../utils/backNavigation';

const DASHBOARD_GROUPS: readonly EligibilityGroup[] = ['eligible', 'almost_eligible', 'not_eligible'];

type AppDisplayMode = 'approved' | 'rejected' | 'pending' | 'closing_soon';

function bookmarkStatusToApplicationStatus(status?: BookmarkStatus): ApplicationStatus {
  if (status === 'in_progress') return 'In Progress';
  if (status === 'applied') return 'Applied';
  if (status === 'awarded') return 'Awarded';
  if (status === 'rejected' || status === 'not_applying') return 'Rejected';
  return 'Not Started';
}

export const DashboardPage: React.FC = () => {
  const {
    user,
    userDoc,
    profile,
    scholarships,
    bookmarks,
    uploadedDocs,
    isIdVerified,
    idVerificationStatus,
    updateApplicationStatus,
    evaluations,
    evaluationCounts
  } = useApp();
  const { lang, t } = useI18n();
  const isEnglish = lang === 'en';

  const [activeTab, setActiveTab] = useState<EligibilityGroup>(() =>
    readSectionHistoryParam<EligibilityGroup>('group', DASHBOARD_GROUPS, 'eligible')
  );
  const [trackerFilter, setTrackerFilter] = useState<'ALL' | ApplicationStatus>('ALL');
  const [expandedWhyIds, setExpandedWhyIds] = useState<Record<string, boolean>>({});
  const resultsSectionRef = useRef<HTMLElement>(null);

  // Search and Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterState, setFilterState] = useState<string>('ALL');
  const [filterLevel, setFilterLevel] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'match' | 'deadline'>('match');

  React.useEffect(() => {
    const onPop = () => {
      setActiveTab(readSectionHistoryParam<EligibilityGroup>('group', DASHBOARD_GROUPS, 'eligible'));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const toggleWhy = (id: string) => {
    setExpandedWhyIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelectTab = (group: EligibilityGroup) => {
    setActiveTab(group);
    pushSectionHistoryState('group', group, 'eligible');
    requestAnimationFrame(() => {
      const el = resultsSectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < 72 || rect.top > window.innerHeight - 100) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  // Build evaluated list using single shared AppContext evaluations
  const evaluatedList = useMemo(() => {
    return scholarships.map((s) => {
      const evaluation = evaluations[s.id] || evaluateEligibility(s, profile, lang);
      const trackerStatus: ApplicationStatus = bookmarkStatusToApplicationStatus(bookmarks?.[s.id]?.status);

      let daysRemaining: number | null = null;
      if (s.deadline) {
        const diff = new Date(s.deadline).getTime() - new Date().getTime();
        daysRemaining = Math.ceil(diff / (1000 * 60 * 60 * 24));
      }

      return {
        scholarship: s,
        evaluation,
        trackerStatus,
        daysRemaining
      };
    });
  }, [scholarships, evaluations, profile, lang, bookmarks]);

  // My Applications rows: strictly built from student's real saved bookmarks
  const myApplications = useMemo(() => {
    const trackedList: { id: string; name: string; provider: string; amount: string; deadline?: string; displayMode: AppDisplayMode }[] = [];

    Object.entries(bookmarks || {}).forEach(([id, bm]) => {
      const s = scholarships.find((item) => item.id === id);
      if (!s) return;
      let displayMode: AppDisplayMode = 'pending';
      if (bm.status === 'awarded') displayMode = 'approved';
      else if (bm.status === 'rejected' || bm.status === 'not_applying') displayMode = 'rejected';
      else if (s.deadline) {
        const days = Math.ceil((new Date(s.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        displayMode = days >= 0 && days <= 7 ? 'closing_soon' : 'pending';
      }
      trackedList.push({
        id: s.id,
        name: s.name,
        provider: s.provider,
        amount: s.amount || t('dashboard.as_per_norms'),
        deadline: s.deadline,
        displayMode
      });
    });

    return trackedList.slice(0, 8);
  }, [bookmarks, scholarships, t]);

  // Upcoming Deadlines list
  const upcomingDeadlines = useMemo(() => {
    return evaluatedList
      .filter((item) => item.scholarship.deadline && !item.evaluation.isExpiredOrClosed)
      .sort((a, b) => (a.daysRemaining ?? 9999) - (b.daysRemaining ?? 9999))
      .slice(0, 4);
  }, [evaluatedList]);

  // Saved Scholarships list
  const savedScholarships = useMemo(() => {
    const ids = Object.keys(bookmarks || {});
    return scholarships.filter((s) => ids.includes(s.id)).slice(0, 4);
  }, [scholarships, bookmarks]);

  const eligibleSchemes = useMemo(() => evaluatedList.filter((i) => i.evaluation.group === 'eligible'), [evaluatedList]);
  const almostEligibleSchemes = useMemo(() => evaluatedList.filter((i) => i.evaluation.group === 'almost_eligible'), [evaluatedList]);
  const notEligibleSchemes = useMemo(() => evaluatedList.filter((i) => i.evaluation.group === 'not_eligible'), [evaluatedList]);

  const currentGroupList = useMemo(() => {
    if (activeTab === 'eligible') return eligibleSchemes;
    if (activeTab === 'almost_eligible') return almostEligibleSchemes;
    return notEligibleSchemes;
  }, [activeTab, eligibleSchemes, almostEligibleSchemes, notEligibleSchemes]);

  const filteredList = useMemo(() => {
    return currentGroupList
      .filter(({ scholarship, trackerStatus }) => {
        if (trackerFilter !== 'ALL' && trackerStatus !== trackerFilter) {
          return false;
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchesName = scholarship.name.toLowerCase().includes(q);
          const matchesProv = scholarship.provider.toLowerCase().includes(q);
          const descEn = getLocalizedText(scholarship.description, 'en').toLowerCase();
          const descLocal = getLocalizedText(scholarship.description, lang).toLowerCase();
          const matchesDesc = descEn.includes(q) || descLocal.includes(q);
          if (!matchesName && !matchesProv && !matchesDesc) return false;
        }

        if (filterType !== 'ALL') {
          const type = (scholarship.type || scholarship.provider).toLowerCase();
          if (!type.includes(filterType.toLowerCase())) return false;
        }

        if (filterState !== 'ALL') {
          if (filterState === 'WB') {
            if (scholarship.provider !== 'West Bengal' && !scholarship.structuredRules?.requiresWestBengalDomicile) {
              return false;
            }
          } else if (filterState === 'CENTRAL') {
            if (scholarship.provider !== 'Central') return false;
          }
        }

        if (filterLevel !== 'ALL') {
          const hasLevel = scholarship.level.some((l) => l.toLowerCase().includes(filterLevel.toLowerCase()));
          if (!hasLevel) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'deadline') {
          return (a.daysRemaining ?? 9999) - (b.daysRemaining ?? 9999);
        }
        if (sortBy === 'match') {
          if (b.evaluation.matchPercentage !== a.evaluation.matchPercentage) {
            return b.evaluation.matchPercentage - a.evaluation.matchPercentage;
          }
          return a.scholarship.name.localeCompare(b.scholarship.name);
        }
        return 0;
      });
  }, [currentGroupList, trackerFilter, searchQuery, filterType, filterState, filterLevel, sortBy, lang]);

  return (
    <div className="min-h-screen bg-background py-8 px-4 sm:px-6 lg:px-8 pb-24 lg:pb-12">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Student Profile Header & Metrics */}
        <div className="bg-surface p-5 sm:p-8 rounded-2xl border border-border flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Link
                to="/profile#profile-documents"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border border-border bg-surface-subtle hover:border-border-strong text-xs font-bold text-text transition-colors"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-primary-text" />
                <span>
                  {Object.keys(uploadedDocs).length}{' '}
                  {Object.keys(uploadedDocs).length === 1 ? 'Doc Uploaded' : 'Docs Uploaded'}
                </span>
              </Link>
              <span className="text-xs text-text-muted">•</span>
              <span className="text-xs text-text-muted">
                {userDoc?.domicileState || 'State not set'} • {userDoc?.category || 'Category not set'}
              </span>
              {!isIdVerified && (
                <>
                  <span className="text-xs text-text-muted">•</span>
                  <Link
                    to="/profile"
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold transition-colors ${
                      idVerificationStatus === 'Rejected'
                        ? 'bg-danger-soft text-danger-text border-danger-border'
                        : 'bg-warning-soft text-warning-text border-warning-border'
                    }`}
                  >
                    <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>
                      {idVerificationStatus === 'Pending'
                        ? 'ID Pending Verification'
                        : idVerificationStatus === 'Rejected'
                        ? 'Re-upload ID'
                        : 'Upload ID to Verify'}
                    </span>
                  </Link>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-text flex items-center gap-2.5 flex-wrap">
              <span>{t('dashboard.greeting')}, {userDoc?.fullName || user?.name || 'Student'}</span>
              {isIdVerified && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-success-soft text-success-text border border-success-border text-xs font-bold align-middle"
                  title="Verified Student Account"
                >
                  <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('nav.verified')}</span>
                </span>
              )}
            </h1>
            <p className="text-xs sm:text-sm text-text-muted">
              {userDoc?.percentageOrCGPA && (userDoc?.annualIncome || userDoc?.incomeRange)
                ? t('dashboard.matching_summary', {
                    marks: formatNumber(Number(userDoc.percentageOrCGPA)),
                    income: formatNumber(userDoc.annualIncome || 0)
                  })
                : 'Complete your state, income, academic marks, and special criteria to get strict eligibility results.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/profile"
              className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-[10px] border border-border-strong bg-surface hover:bg-surface-elevated text-xs sm:text-sm font-semibold text-text transition-colors"
            >
              {t('btn.edit_profile')}
            </Link>
            <Link
              to="/scholarships"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[10px] bg-action hover:bg-action-hover active:bg-action-pressed text-action-fg text-xs sm:text-sm font-bold transition-colors"
            >
              <span>{t('dashboard.explore_all', { count: scholarships.length || 103 })}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* 2. 3 Summary Tab Cards: Eligible, Check Details, Not Eligible */}
        <div
          role="tablist"
          aria-label="Scholarship eligibility groups"
          className="grid grid-cols-3 gap-2 sm:gap-4 lg:gap-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'eligible'}
            onClick={() => handleSelectTab('eligible')}
            className={`min-h-[44px] min-w-0 p-2.5 sm:p-5 rounded-2xl text-left transition-all cursor-pointer ${
              activeTab === 'eligible'
                ? 'bg-success-soft border-2 border-success-border ring-2 ring-success-border/35'
                : 'bg-surface border border-border hover:border-border-strong'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className={`text-[11px] sm:text-xs font-bold text-success-text leading-tight truncate ${isEnglish ? 'uppercase tracking-wider' : ''}`}>
                Eligible
              </span>
              <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-success-text shrink-0" />
            </div>
            <p className="text-xl sm:text-3xl font-extrabold text-text mt-1.5 sm:mt-2 tabular-nums">
              {formatNumber(evaluationCounts.eligible)}
            </p>
            <p className="text-[10px] sm:text-xs text-text-muted mt-1 line-clamp-2 leading-snug">
              100% Eligible only
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'almost_eligible'}
            onClick={() => handleSelectTab('almost_eligible')}
            className={`min-h-[44px] min-w-0 p-2.5 sm:p-5 rounded-2xl text-left transition-all cursor-pointer ${
              activeTab === 'almost_eligible'
                ? 'bg-warning-soft border-2 border-warning-border ring-2 ring-warning-border/35'
                : 'bg-surface border border-border hover:border-border-strong'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className={`text-[11px] sm:text-xs font-bold text-warning-text leading-tight truncate ${isEnglish ? 'uppercase tracking-wider' : ''}`}>
                Check Details
              </span>
              <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-warning-text shrink-0" />
            </div>
            <p className="text-xl sm:text-3xl font-extrabold text-text mt-1.5 sm:mt-2 tabular-nums">
              {formatNumber(evaluationCounts.almost_eligible)}
            </p>
            <p className="text-[10px] sm:text-xs text-text-muted mt-1 line-clamp-2 leading-snug">
              Missing profile details or incomplete criteria
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'not_eligible'}
            onClick={() => handleSelectTab('not_eligible')}
            className={`min-h-[44px] min-w-0 p-2.5 sm:p-5 rounded-2xl text-left transition-all cursor-pointer ${
              activeTab === 'not_eligible'
                ? 'bg-danger-soft border-2 border-danger-border ring-2 ring-danger-border/35'
                : 'bg-surface border border-border hover:border-border-strong'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className={`text-[11px] sm:text-xs font-bold text-danger-text leading-tight truncate ${isEnglish ? 'uppercase tracking-wider' : ''}`}>
                Not Eligible
              </span>
              <XCircle className="w-4 h-4 sm:w-5 sm:h-5 text-danger-text shrink-0" />
            </div>
            <p className="text-xl sm:text-3xl font-extrabold text-text mt-1.5 sm:mt-2 tabular-nums">
              {formatNumber(evaluationCounts.not_eligible)}
            </p>
            <p className="text-[10px] sm:text-xs text-text-muted mt-1 line-clamp-2 leading-snug">
              {t('dashboard.card_not_sub')}
            </p>
          </button>
        </div>

        {/* 3. Scholarship Results Section (directly below summary cards) */}
        <section
          ref={resultsSectionRef}
          role="tabpanel"
          aria-label="Scholarship results"
          className="space-y-4 scroll-mt-20"
        >
          {/* Search & Quick Filters */}
          <div className="bg-surface p-4 sm:p-5 rounded-2xl border border-border space-y-4">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('dashboard.search_placeholder')}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-[10px] border border-border-strong bg-surface text-text placeholder:text-placeholder text-xs sm:text-sm focus:ring-2 focus:ring-focus-ring focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-[10px] border border-border-strong bg-surface text-xs font-semibold text-text focus:ring-2 focus:ring-focus-ring"
                >
                  <option value="ALL">{t('dashboard.filter_all_types')}</option>
                  <option value="central">{t('dashboard.filter_central')}</option>
                  <option value="state">{t('dashboard.filter_state')}</option>
                  <option value="private">{t('dashboard.filter_private')}</option>
                </select>

                <select
                  value={filterState}
                  onChange={(e) => setFilterState(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-[10px] border border-border-strong bg-surface text-xs font-semibold text-text focus:ring-2 focus:ring-focus-ring"
                >
                  <option value="ALL">{t('dashboard.filter_all_states')}</option>
                  <option value="WB">West Bengal</option>
                  <option value="CENTRAL">{t('dashboard.filter_all_india')}</option>
                </select>

                <select
                  value={filterLevel}
                  onChange={(e) => setFilterLevel(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-[10px] border border-border-strong bg-surface text-xs font-semibold text-text focus:ring-2 focus:ring-focus-ring"
                >
                  <option value="ALL">{t('dashboard.filter_all_levels')}</option>
                  <option value="UG">{t('opt.level.ug_short')}</option>
                  <option value="PG">{t('opt.level.pg_short')}</option>
                  <option value="school">{t('opt.level.school')}</option>
                  <option value="diploma">{t('opt.level.diploma_short')}</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="min-h-[44px] px-3 py-2 rounded-[10px] border border-border-strong bg-surface text-xs font-semibold text-text focus:ring-2 focus:ring-focus-ring"
                >
                  <option value="match">{t('dashboard.sort_match')}</option>
                  <option value="deadline">{t('dashboard.sort_deadline')}</option>
                </select>
              </div>
            </div>

            {/* Application Tracker Status Filter Chips */}
            <div className="pt-3 border-t border-border flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-text-muted mr-1 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" />
                {t('dashboard.tracker_label')}
              </span>
              {(['ALL', 'Not Started', 'In Progress', 'Applied', 'Awarded', 'Rejected'] as const).map((st) => {
                const label =
                  st === 'ALL'
                    ? t('dashboard.tracker_all')
                    : st === 'Not Started'
                    ? t('status.not_started')
                    : st === 'In Progress'
                    ? t('status.in_progress')
                    : st === 'Applied'
                    ? t('status.applied')
                    : st === 'Awarded'
                    ? t('status.awarded')
                    : t('status.rejected');

                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTrackerFilter(st)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-colors cursor-pointer ${
                      trackerFilter === st
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-surface-subtle text-text-muted hover:text-text'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scheme List Heading (matches active summary card) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <h2 className="text-lg sm:text-xl font-bold text-text flex items-center gap-2">
              <span>
                {activeTab === 'eligible' && 'Eligible Scholarships for You'}
                {activeTab === 'almost_eligible' && 'Check Details'}
                {activeTab === 'not_eligible' && 'Not Eligible'}
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-surface-subtle border border-border text-text-muted tabular-nums">
                {formatNumber(filteredList.length)}
              </span>
            </h2>

            {(searchQuery.trim() !== '' ||
              filterType !== 'ALL' ||
              filterState !== 'ALL' ||
              filterLevel !== 'ALL' ||
              trackerFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterType('ALL');
                  setFilterState('ALL');
                  setFilterLevel('ALL');
                  setTrackerFilter('ALL');
                }}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-[10px] border border-border bg-surface hover:bg-surface-elevated text-xs font-semibold text-primary-text cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('btn.reset_all')}</span>
              </button>
            )}
          </div>

          {/* Scholarships Grid */}
          {filteredList.length === 0 ? (
            <div className="bg-surface p-10 sm:p-12 rounded-2xl border border-border text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-surface-subtle text-text-muted mx-auto flex items-center justify-center">
                <Search className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-text">
                  {t('dashboard.empty_title')}
                </h3>
                <p className="text-xs text-text-muted max-w-md mx-auto">
                  {t('dashboard.empty_sub')}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {activeTab === 'eligible' && evaluationCounts.almost_eligible > 0 && (
                  <button
                    type="button"
                    onClick={() => handleSelectTab('almost_eligible')}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold cursor-pointer"
                  >
                    <span>Check details ({formatNumber(evaluationCounts.almost_eligible)})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterType('ALL');
                    setFilterState('ALL');
                    setFilterLevel('ALL');
                    setTrackerFilter('ALL');
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[10px] bg-surface-subtle hover:bg-surface-elevated border border-border text-xs font-semibold text-text cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('btn.reset_all')}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredList.map(({ scholarship, evaluation, trackerStatus, daysRemaining }) => {
                const descText =
                  getLocalizedText(scholarship.description, lang) ||
                  getLocalizedText(scholarship.eligibilityText, lang);
                const isWhyOpen = !!expandedWhyIds[scholarship.id];
                return (
                  <div
                    key={scholarship.id}
                    className="bg-surface rounded-2xl border border-border hover:border-border-strong transition-colors p-5 flex flex-col justify-between space-y-4 min-w-0"
                  >
                    {/* Header */}
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2.5 py-1 rounded-[10px] bg-surface-subtle border border-border text-[11px] font-bold text-text-muted">
                            {scholarship.provider}
                          </span>
                          <StatusBadge
                            status={evaluation.isExpiredOrClosed ? 'CLOSED' : scholarship.status}
                            deadline={scholarship.deadline}
                            displayMode={
                              daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 7 && !evaluation.isExpiredOrClosed
                                ? 'closing_soon'
                                : undefined
                            }
                            showDeadline={false}
                          />
                          {evaluation.criteriaIncomplete && !evaluation.isExpiredOrClosed && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-soft text-warning-text border border-warning-border text-[10px] font-semibold">
                              <AlertTriangle className="w-3 h-3" />
                              Criteria incomplete
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                          <MatchResultBadge evaluation={evaluation} status={evaluation.status} size="sm" />
                          {evaluation.badgeTier !== 'eligible' && (
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[11px] font-bold font-mono tabular-nums ${
                                evaluation.badgeTier === 'check_details' || evaluation.badgeTier === 'mostly_matches'
                                  ? 'bg-warning-soft border-warning-border text-warning-text'
                                  : 'bg-danger-soft border-danger-border text-danger-text'
                              }`}
                            >
                              {formatNumber(evaluation.matchPercentage)}% match
                            </span>
                          )}
                        </div>
                      </div>

                      <Link
                        to={`/scholarships/${scholarship.id}`}
                        className="block font-bold text-text text-base hover:text-primary-text line-clamp-2 transition-colors"
                      >
                        {scholarship.name}
                      </Link>

                      <p className="text-xs text-text-muted line-clamp-2">
                        {descText}
                      </p>
                    </div>

                    {/* Key Details */}
                    <div className="space-y-3 pt-3 border-t border-border text-xs">
                      <div className="flex items-center justify-between text-text font-medium">
                        <span className="flex items-center gap-1 text-text-muted">
                          <IndianRupee className="w-3.5 h-3.5" />
                          {t('dashboard.amount_label')}
                        </span>
                        <span className="font-bold text-text truncate max-w-[170px]">
                          {scholarship.amount || t('dashboard.as_per_norms')}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-text font-medium">
                        <span className="flex items-center gap-1 text-text-muted">
                          <Clock className="w-3.5 h-3.5" />
                          {t('dashboard.deadline_label')}
                        </span>
                        <span className="font-semibold text-text tabular-nums">
                          {scholarship.deadline
                            ? daysRemaining !== null && daysRemaining > 0
                              ? t('dashboard.days_left', { days: daysRemaining, date: formatDate(scholarship.deadline) })
                              : formatDate(scholarship.deadline)
                            : t('dashboard.check_portal')}
                        </span>
                      </div>

                      {/* Summary Reason Box + Expandable "Why?" */}
                      <div
                        className={`p-2.5 rounded-[10px] text-[11px] border ${
                          evaluation.badgeTier === 'eligible'
                            ? 'bg-success-soft text-success-text border-success-border'
                            : evaluation.badgeTier === 'check_details' || evaluation.badgeTier === 'mostly_matches'
                            ? 'bg-warning-soft text-warning-text border-warning-border'
                            : 'bg-danger-soft text-danger-text border-danger-border'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <strong>{t('dashboard.reason_label')}</strong> {evaluation.summaryReason}
                            {evaluation.badgeTier === 'not_eligible' && evaluation.failedDetails.length > 1 && (
                              <ul className="mt-1 space-y-0.5 list-disc pl-3.5 break-words opacity-95">
                                {evaluation.failedDetails.slice(0, 3).map((detail, idx) => (
                                  <li key={idx}>{detail}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                          {(evaluation.criteriaChecks.length > 0 || (evaluation.criteriaIncomplete && evaluation.group === 'almost_eligible')) && (
                            <button
                              type="button"
                              onClick={() => toggleWhy(scholarship.id)}
                              aria-expanded={isWhyOpen}
                              className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md bg-surface text-text border border-border text-[10px] font-bold shrink-0 cursor-pointer"
                            >
                              <span>Why?</span>
                              {isWhyOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          )}
                        </div>

                        {isWhyOpen && (evaluation.criteriaChecks.length > 0 || (evaluation.gapAnalysis && evaluation.gapAnalysis.length > 0) || (evaluation.criteriaIncomplete && evaluation.group === 'almost_eligible')) && (
                          <div className="mt-2 pt-2 border-t border-border/50 space-y-2 text-[11px] text-text bg-surface rounded-[10px] p-2">
                            {evaluation.group === 'not_eligible' &&
                              evaluation.gapAnalysis &&
                              evaluation.gapAnalysis.length > 0 && (
                                <div className="space-y-1.5 pb-2 border-b border-border">
                                  <div className="font-bold text-text flex items-center gap-1">
                                    <TrendingUp className="w-3.5 h-3.5 text-warning-text shrink-0" />
                                    <span>{t('elig.how_to_eligible')}</span>
                                  </div>
                                  {evaluation.gapAnalysis.map((gap) => (
                                    <div
                                      key={gap.key}
                                      className={`p-2 rounded-lg border ${
                                        gap.changeable
                                          ? 'bg-warning-soft/50 border-warning-border text-text'
                                          : 'bg-surface-elevated border-border text-text-muted'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2 font-semibold">
                                        <span>{gap.label}</span>
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold">
                                          {!gap.changeable && <Lock className="w-3 h-3" />}
                                          {gap.changeable ? 'Can improve' : 'Fixed criterion'}
                                        </span>
                                      </div>
                                      <p className="mt-0.5 break-words">{gap.message}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            <ul className="space-y-1.5">
                              {evaluation.criteriaChecks.map((chk) => (
                                <li key={chk.key} className="flex items-start gap-1.5">
                                  <span
                                    className={`font-bold shrink-0 mt-0.5 text-xs leading-none ${
                                      chk.outcome === 'PASS'
                                        ? 'text-success-text'
                                        : chk.outcome === 'FAIL'
                                        ? 'text-danger-text'
                                        : 'text-warning-text'
                                    }`}
                                    aria-label={
                                      chk.outcome === 'PASS' ? 'Pass' : chk.outcome === 'FAIL' ? 'Fail' : 'Unknown'
                                    }
                                  >
                                    {chk.outcome === 'PASS' ? '✓' : chk.outcome === 'FAIL' ? '✗' : '?'}
                                  </span>
                                  <div className="min-w-0">
                                    <span className="font-semibold">{chk.label}:</span>{' '}
                                    <span className="text-text-muted">
                                      {chk.studentValue} vs Required: {chk.requiredValue}
                                    </span>
                                    <div className="text-text-muted">{chk.reason}</div>
                                  </div>
                                </li>
                              ))}
                              {evaluation.criteriaIncomplete && evaluation.group === 'almost_eligible' && (
                                <li className="flex items-start gap-1.5">
                                  <span
                                    className="font-bold shrink-0 mt-0.5 text-xs leading-none text-warning-text"
                                    aria-label="Unknown"
                                  >
                                    ?
                                  </span>
                                  <div className="min-w-0">
                                    <span className="font-semibold">Official portal criteria:</span>{' '}
                                    <span className="text-text-muted">
                                      Needs verification vs Required: Confirm on official portal
                                    </span>
                                    <div className="text-text-muted">
                                      {evaluation.missingRequirements[evaluation.missingRequirements.length - 1] ||
                                        'Additional scheme rules require verification on the official portal.'}
                                    </div>
                                  </div>
                                </li>
                              )}
                            </ul>
                          </div>
                        )}
                      </div>

                      {evaluation.missingRequirements.length > 0 && (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[10px] bg-surface-subtle border border-border text-[11px]">
                          <span className="text-text-muted truncate">
                            Missing: {evaluation.missingRequirements.slice(0, 2).join(', ')}
                          </span>
                          <Link to="/profile" className="font-bold text-primary-text hover:underline shrink-0">
                            Complete profile
                          </Link>
                        </div>
                      )}

                      {/* Application Tracker Selector */}
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] font-bold text-text-muted">{t('dashboard.tracker_status')}</span>
                        <select
                          value={trackerStatus}
                          onChange={(e) => updateApplicationStatus(scholarship.id, e.target.value as ApplicationStatus)}
                          className="min-h-[38px] px-2.5 py-1 rounded-[10px] border border-border-strong bg-surface text-[11px] font-semibold text-text cursor-pointer"
                        >
                          <option value="Not Started">{t('status.not_started')}</option>
                          <option value="In Progress">{t('status.in_progress')}</option>
                          <option value="Applied">{t('status.applied')}</option>
                          <option value="Awarded">{t('status.awarded')}</option>
                          <option value="Rejected">{t('status.rejected')}</option>
                        </select>
                      </div>
                    </div>

                    {/* Footer Action Buttons (Sky Blue Apply on cards, Gold reserved for main CTA) */}
                    <div className="pt-3 border-t border-border flex items-center gap-2">
                      <a
                        href={scholarship.applyLink || scholarship.portalUrl || 'https://scholarships.gov.in'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-h-[44px] py-2 px-3 rounded-[10px] bg-apply-bg hover:bg-apply-hover text-apply-fg font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <span>{t('btn.apply_official')}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>

                      <Link
                        to={`/scholarships/${scholarship.id}`}
                        className="min-h-[44px] py-2 px-3.5 rounded-[10px] border border-border-strong hover:bg-surface-elevated text-xs font-semibold text-text transition-colors flex items-center justify-center"
                      >
                        {t('btn.details')}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 4a. MY APPLICATIONS SECTION: Real saved applications only */}
        <section className="bg-surface rounded-2xl border border-border p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-text flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-primary-text" />
                <span>{t('dash.apps_title')}</span>
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                {t('dash.apps_sub')}
              </p>
            </div>
            <Link
              to="/saved"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-[10px] border border-border bg-surface-subtle hover:bg-surface-elevated text-xs font-semibold text-primary-text transition-colors self-start sm:self-auto"
            >
              <span>Manage tracker</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {myApplications.length === 0 ? (
            <div className="p-8 rounded-2xl bg-surface-subtle border border-border text-center space-y-3">
              <p className="text-base font-bold text-text">{t('tracker.no_apps')}</p>
              <p className="text-xs sm:text-sm text-text-muted max-w-md mx-auto">
                {t('tracker.no_apps_sub')}
              </p>
              <Link
                to="/scholarships"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold"
              >
                <span>{t('nav.browse')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto rounded-2xl border border-border">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-surface-subtle border-b border-border text-xs text-text-muted">
                      <th className="py-3 px-4 font-semibold">Scholarship</th>
                      <th className="py-3 px-4 font-semibold">Provider</th>
                      <th className="py-3 px-4 font-semibold">Amount</th>
                      <th className="py-3 px-4 font-semibold">Deadline</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {myApplications.map((row) => (
                      <tr key={row.id} className="hover:bg-surface-subtle/60 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-text max-w-xs truncate">
                          <Link to={`/scholarships/${row.id}`} className="hover:text-primary-text transition-colors">
                            {row.name}
                          </Link>
                        </td>
                        <td className="py-3.5 px-4 text-text-muted text-xs">{row.provider}</td>
                        <td className="py-3.5 px-4 text-text text-xs font-medium">{row.amount}</td>
                        <td className="py-3.5 px-4 text-text-muted text-xs tabular-nums">
                          {row.deadline ? formatDate(row.deadline) : t('dashboard.check_portal')}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status="OPEN" displayMode={row.displayMode} showDeadline={false} />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <Link
                            to={`/scholarships/${row.id}`}
                            className="inline-flex items-center justify-center min-h-[38px] px-3 rounded-[10px] border border-border bg-surface-subtle hover:bg-surface-elevated text-xs font-semibold text-primary-text"
                          >
                            {t('btn.details')}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden grid grid-cols-1 gap-3">
                {myApplications.map((row) => (
                  <div
                    key={row.id}
                    className="p-4 rounded-2xl bg-surface-subtle border border-border space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-text-muted">{row.provider}</span>
                      <StatusBadge status="OPEN" displayMode={row.displayMode} showDeadline={false} />
                    </div>
                    <Link
                      to={`/scholarships/${row.id}`}
                      className="block text-sm font-bold text-text hover:text-primary-text"
                    >
                      {row.name}
                    </Link>
                    <div className="flex items-center justify-between gap-2 text-xs text-text-muted pt-1">
                      <span>{row.amount}</span>
                      <span className="tabular-nums">
                        {row.deadline ? formatDate(row.deadline) : t('dashboard.check_portal')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        {/* 4b. UPCOMING DEADLINES & SAVED SCHOLARSHIPS STRIP */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Upcoming Deadlines Card */}
          <section className="bg-surface rounded-2xl border border-border p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-text flex items-center gap-2">
                <Calendar className="w-5 h-5 text-warning-text" />
                <span>{t('dash.deadlines_title')}</span>
              </h2>
              <Link
                to="/deadlines"
                className="min-h-[44px] inline-flex items-center gap-1 px-3 rounded-[10px] text-xs font-semibold text-primary-text hover:bg-surface-subtle"
              >
                <span>View all</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {upcomingDeadlines.length === 0 ? (
              <p className="text-xs text-text-muted py-4">No active upcoming deadlines available.</p>
            ) : (
              <ul className="space-y-2.5">
                {upcomingDeadlines.map(({ scholarship, daysRemaining }) => {
                  const isUrgent = daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 7;
                  return (
                    <li key={scholarship.id}>
                      <Link
                        to={`/scholarships/${scholarship.id}`}
                        className="flex items-center justify-between gap-3 p-3.5 rounded-[10px] bg-surface-subtle border border-border hover:border-border-strong transition-colors min-h-[44px]"
                      >
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-text truncate">{scholarship.name}</p>
                          <p className="text-[11px] text-text-muted tabular-nums mt-0.5">
                            {formatDate(scholarship.deadline || '')}
                          </p>
                        </div>
                        {isUrgent ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-warning-soft text-warning-text border border-warning-border text-[11px] font-bold shrink-0">
                            <AlertTriangle className="w-3 h-3" />
                            <span>{t('deadlines.within_7_days', { days: daysRemaining || 1 })}</span>
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-primary-text shrink-0 tabular-nums">
                            {daysRemaining != null ? `${formatNumber(daysRemaining)}d` : ''}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Saved Scholarships Card */}
          <section className="bg-surface rounded-2xl border border-border p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-text flex items-center gap-2">
                <Bookmark className="w-5 h-5 text-primary-text" />
                <span>{t('dash.saved_title')}</span>
              </h2>
              <Link
                to="/saved"
                className="min-h-[44px] inline-flex items-center gap-1 px-3 rounded-[10px] text-xs font-semibold text-primary-text hover:bg-surface-subtle"
              >
                <span>Open Saved</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {savedScholarships.length === 0 ? (
              <div className="p-5 rounded-[10px] bg-surface-subtle border border-border text-center space-y-2.5">
                <p className="text-xs text-text-muted">
                  You have not saved any scholarships yet. Bookmark schemes to build your shortlist.
                </p>
                <Link
                  to="/scholarships"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-[10px] bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold"
                >
                  <span>Browse scholarships</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {savedScholarships.map((s) => (
                  <li key={s.id}>
                    <Link
                      to={`/scholarships/${s.id}`}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-[10px] bg-surface-subtle border border-border hover:border-border-strong transition-colors min-h-[44px]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-text truncate">{s.name}</p>
                        <p className="text-[11px] text-text-muted mt-0.5">
                          {s.provider} • {s.amount || t('dashboard.as_per_norms')}
                        </p>
                      </div>
                      <StatusBadge status={s.status} deadline={s.deadline} showDeadline={false} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* FRAUD WARNING BANNER */}
        <div className="p-4 sm:p-5 rounded-2xl bg-warning-soft border border-warning-border flex items-start gap-3">
          <ShieldAlert className="w-6 h-6 text-warning-text shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className={`text-xs sm:text-sm font-extrabold text-warning-text ${isEnglish ? 'uppercase tracking-wider' : ''}`}>
              {t('dashboard.fraud_title')}
            </h3>
            <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
              <strong className="text-text">{t('dashboard.fraud_bold')}</strong> {t('dashboard.fraud_body')}
            </p>
          </div>
        </div>

        {/* PROFILE DOCUMENTS & STAFF FEEDBACK BANNER */}
        {(() => {
          const docsWithFeedback = Object.values(uploadedDocs).filter(
            (d) => typeof d.staffNote === 'string' && d.staffNote.trim().length > 0
          );
          if (docsWithFeedback.length > 0) {
            return (
              <div className="p-4 sm:p-5 rounded-2xl border bg-warning-soft border-warning-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <MessageSquareWarning className="w-5 h-5 shrink-0 mt-0.5 text-warning-text" />
                  <div className="space-y-1 min-w-0">
                    <p className="font-bold text-sm text-warning-text">
                      Message from Staff on your uploaded{' '}
                      {docsWithFeedback.length === 1 ? 'document' : 'documents'}
                    </p>
                    <ul className="space-y-1 text-xs text-text">
                      {docsWithFeedback.map((docItem) => (
                        <li key={docItem.docId} className="break-words">
                          <strong>&ldquo;{docItem.fileName || docItem.docName}&rdquo;:</strong>{' '}
                          {docItem.staffNote}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <Link
                  to="/profile#profile-documents"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-xs transition-colors shrink-0"
                >
                  <span>Update in Profile</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            );
          }

          if (Object.keys(uploadedDocs).length === 0) {
            return (
              <div className="p-4 sm:p-5 rounded-2xl border bg-surface border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-primary-text" />
                  <div className="space-y-0.5">
                    <p className="font-bold text-sm text-text">
                      Upload your scholarship documents in Profile
                    </p>
                    <p className="text-xs text-text-muted">
                      Upload PDF, JPG, JPEG, or PNG files (≤ 2 MB) in your Profile — converted automatically without cropping to ≤ 200–250 KB JPEG.
                    </p>
                  </div>
                </div>

                <Link
                  to="/profile#profile-documents"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-xs transition-colors shrink-0"
                >
                  <span>Upload Documents</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            );
          }

          return null;
        })()}
      </div>
    </div>
  );
};
