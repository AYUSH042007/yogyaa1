import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ExternalLink,
  Download,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  HelpCircle,
  AlertTriangle,
  ShieldCheck,
  Building,
  IndianRupee,
  Share2,
  Check,
  FileCheck2,
  ClipboardList,
  Bookmark,
  ListChecks,
  TrendingUp,
  Lock
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { formatNumber, formatDate, getLocalizedText } from '../services/i18n';
import { StatusBadge } from '../components/StatusBadge';
import { MatchResultBadge } from '../components/MatchResultBadge';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { evaluateEligibility, getDocumentReadiness, normalizeScholarshipCriteria } from '../services/matcher';
import { generateApplicationKitPdf } from '../services/pdfGenerator';
import { BookmarkStatus } from '../types';

export const ScholarshipDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { scholarships, profile, checklist, bookmarks, updateBookmark, evaluations, isAuthenticated } = useApp();
  const { lang, t } = useI18n();
  const { showToast } = useToast();
  const isEnglish = lang === 'en';

  const [copiedLink, setCopiedLink] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const scholarship = scholarships.find((s) => s.id === id);

  if (!scholarship) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-2xl font-bold text-text">{t('detail.not_found_title')}</h2>
        <p className="text-text-muted text-sm">{t('detail.not_found_sub')}</p>
        <Link
          to="/scholarships"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-[10px] bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-bold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('detail.back_directory')}</span>
        </Link>
      </div>
    );
  }

  const evaluation = evaluations[scholarship.id] || evaluateEligibility(scholarship, profile, lang);
  const criteria = normalizeScholarshipCriteria(scholarship);
  const docReadiness = getDocumentReadiness(scholarship, checklist);

  const isBookmarked = !!bookmarks[scholarship.id];
  const currentBookmarkStatus: BookmarkStatus = bookmarks[scholarship.id]?.status || 'will_apply';

  const descText = getLocalizedText(scholarship.description, lang);
  const eligText = getLocalizedText(scholarship.eligibilityText, lang);
  const howToApplyText = getLocalizedText(scholarship.howToApply, lang);

  // Format How to Apply into crisp steps
  const applySteps = howToApplyText
    ? howToApplyText
        .split(/\n+|(?<=\.)\s+(?=[A-Z0-9\u0900-\u09FF])/)
        .map((s) => s.replace(/^\d+[\).\s-]+/, '').trim())
        .filter((s) => s.length > 3)
    : [];

  const getDeadlineCountdown = () => {
    if (!scholarship.deadline) return null;
    const target = new Date(scholarship.deadline).getTime();
    const now = new Date().getTime();
    const diff = target - now;
    if (diff <= 0) return { days: 0, isPassed: true };
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return { days, isPassed: false };
  };

  const countdown = getDeadlineCountdown();

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      showToast({ variant: 'success', title: t('btn.copied_link') });
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleToggleSave = () => {
    if (!isAuthenticated) {
      showToast({
        variant: 'info',
        title: 'Sign in to save scholarships',
        message: 'Create a free student account to bookmark schemes and track deadlines.'
      });
      navigate('/login');
      return;
    }
    if (isBookmarked) {
      updateBookmark(scholarship.id, null);
      showToast({ variant: 'info', title: 'Removed from Saved' });
    } else {
      updateBookmark(scholarship.id, 'will_apply');
      showToast({ variant: 'success', title: 'Saved to your shortlist' });
    }
  };

  const handleTrackerStage = (st: BookmarkStatus) => {
    if (!isAuthenticated) {
      showToast({
        variant: 'info',
        title: 'Sign in to track applications',
        message: 'Create a free student account to save status and deadlines.'
      });
      navigate('/login');
      return;
    }
    const next = isBookmarked && currentBookmarkStatus === st ? null : st;
    updateBookmark(scholarship.id, next);
    showToast({
      variant: next ? 'success' : 'info',
      title: next ? 'Application status updated' : 'Removed from Saved'
    });
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await generateApplicationKitPdf(scholarship, profile, checklist, lang);
      showToast({ variant: 'success', title: 'Application checklist PDF downloaded' });
    } catch (err) {
      console.warn('Failed to generate PDF:', err);
      showToast({ variant: 'error', title: 'Could not generate PDF' });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const displayStatus = evaluation.isExpiredOrClosed ? 'CLOSED' : scholarship.status;
  const hasTimeline =
    !!scholarship.deadline ||
    !!(
      scholarship.timeline &&
      (scholarship.timeline.startDate ||
        scholarship.timeline.lastDate ||
        scholarship.timeline.verificationDate ||
        scholarship.timeline.resultDate ||
        (scholarship.timeline.milestones && scholarship.timeline.milestones.length > 0))
    );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-12">
      {/* Top Breadcrumb, Save & Share */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-[10px] text-xs sm:text-sm font-semibold text-text-muted hover:text-text hover:bg-surface border border-transparent hover:border-border transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('btn.back')}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleSave}
            aria-pressed={isBookmarked}
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-[10px] border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              isBookmarked
                ? 'bg-primary-soft border-primary text-primary-text'
                : 'border-border-strong bg-surface text-text hover:bg-surface-elevated'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
            <span>{isBookmarked ? 'Saved' : t('card.save')}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-[10px] border border-border-strong bg-surface text-xs sm:text-sm font-semibold text-text hover:bg-surface-elevated transition-colors cursor-pointer"
          >
            {copiedLink ? <Check className="w-4 h-4 text-success-text" /> : <Share2 className="w-4 h-4" />}
            <span>{copiedLink ? t('btn.copied_link') : t('btn.share')}</span>
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Column (Content) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Summary Header Card */}
          <div className="bg-surface rounded-2xl border border-border p-5 sm:p-8 space-y-4 overflow-hidden">
            {scholarship.imageUrl && (
              <div className="-mx-5 -mt-5 sm:-mx-8 sm:-mt-8 mb-6 aspect-16/9 max-h-72 overflow-hidden bg-surface-subtle border-b border-border">
                <img
                  src={scholarship.imageUrl}
                  alt={scholarship.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-primary-soft text-primary-text border border-border">
                {t('detail.scheme_suffix', { provider: scholarship.provider })}
              </span>
              <StatusBadge
                status={displayStatus}
                deadline={scholarship.deadline}
                displayMode={
                  countdown && !countdown.isPassed && countdown.days <= 7 && displayStatus === 'OPEN'
                    ? 'closing_soon'
                    : undefined
                }
                size="md"
              />
              {evaluation.criteriaIncomplete && !evaluation.isExpiredOrClosed && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-warning-soft text-warning-text border border-warning-border">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Criteria incomplete</span>
                </span>
              )}
              {scholarship.level.map((lvl) => (
                <span
                  key={lvl}
                  className={`px-2.5 py-0.5 rounded-full text-xs font-medium bg-surface-subtle border border-border text-text-muted ${
                    isEnglish ? 'uppercase' : ''
                  }`}
                >
                  {lvl}
                </span>
              ))}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-text leading-snug">
              {scholarship.name}
            </h1>

            {descText && (
              <p className="text-sm sm:text-base text-text-muted leading-relaxed font-normal">
                {descText}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {scholarship.amount && (
                <div className="flex items-center gap-2.5 p-3.5 rounded-[10px] bg-surface-subtle border border-border text-text text-sm font-semibold">
                  <IndianRupee className="w-4 h-4 text-primary-text shrink-0" />
                  <span>{t('detail.benefit')} {scholarship.amount}</span>
                </div>
              )}
              {scholarship.deadline && (
                <div className="flex items-center gap-2.5 p-3.5 rounded-[10px] bg-surface-subtle border border-border text-text text-sm font-semibold">
                  <Calendar className="w-4 h-4 text-warning-text shrink-0" />
                  <span className="tabular-nums">
                    {t('card.deadline_label')}: {formatDate(scholarship.deadline)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Apply on Official Portal / Save / Download in normal page flow directly under scheme summary */}
          <div className="bg-surface rounded-2xl border border-border p-5 sm:p-6 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {scholarship.portalUrl ? (
                <a
                  href={scholarship.portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sm:col-span-1 w-full min-h-[48px] py-3 px-4 rounded-[10px] font-bold text-sm bg-action hover:bg-action-hover active:bg-action-pressed text-action-fg flex items-center justify-center gap-2 transition-colors text-center"
                >
                  <span>{t('btn.apply_official_portal')}</span>
                  <ExternalLink className="w-4 h-4 shrink-0" />
                </a>
              ) : (
                <div className="sm:col-span-1 p-3 text-center text-xs text-text-muted bg-surface-subtle rounded-[10px] border border-border flex items-center justify-center">
                  {t('detail.check_college_portal')}
                </div>
              )}

              <button
                type="button"
                onClick={handleToggleSave}
                aria-pressed={isBookmarked}
                className={`w-full min-h-[48px] py-2.5 px-4 rounded-[10px] font-bold text-xs sm:text-sm border flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  isBookmarked
                    ? 'bg-primary-soft border-primary text-primary-text'
                    : 'border-border-strong bg-surface hover:bg-surface-elevated text-text'
                }`}
              >
                <Bookmark className={`w-4 h-4 shrink-0 ${isBookmarked ? 'fill-current' : ''}`} />
                <span>{isBookmarked ? 'Saved to Shortlist' : t('card.save')}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={downloadingPdf}
                className="w-full min-h-[48px] py-2.5 px-4 rounded-[10px] font-semibold text-xs sm:text-sm border border-border-strong hover:bg-surface-elevated text-text flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4 text-text-muted shrink-0" />
                <span>{downloadingPdf ? t('btn.preparing_pdf') : t('btn.download_app_pdf')}</span>
              </button>
            </div>

            <div className="pt-3 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <label className="text-xs font-semibold text-text-muted shrink-0">
                {t('detail.tracker_label')}
              </label>
              <div className="grid grid-cols-3 gap-1.5 sm:max-w-sm w-full">
                {(['will_apply', 'applied', 'not_applying'] as BookmarkStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleTrackerStage(st)}
                    className={`min-h-[40px] py-1.5 px-2 text-[11px] font-bold rounded-[10px] border text-center transition-colors cursor-pointer ${
                      isBookmarked && currentBookmarkStatus === st
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-surface-subtle text-text-muted border-border hover:border-border-strong hover:text-text'
                    }`}
                  >
                    {st === 'will_apply' && t('detail.will_apply')}
                    {st === 'applied' && t('status.applied')}
                    {st === 'not_applying' && t('detail.skipping')}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-[11px] text-text-muted flex items-center justify-center sm:justify-start gap-1 pt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-success-text shrink-0" />
              <span>{t('detail.free_offline_kit')}</span>
            </div>
          </div>

          {/* Eligibility Checklist (Tick for met, Cross for not met) */}
          <div className="bg-surface rounded-2xl border border-border p-5 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-text flex items-center gap-2">
                <ListChecks className="w-5 h-5 text-primary-text" />
                <span>{t('detail.eligibility_title')}</span>
              </h2>
              <MatchResultBadge evaluation={evaluation} status={evaluation.status} size="sm" />
            </div>

            {evaluation.criteriaChecks.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-text-muted">
                  Eligibility checklist (tick for met, cross for not met):
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {evaluation.criteriaChecks.map((chk) => {
                    const isPass = chk.outcome === 'PASS';
                    const isFail = chk.outcome === 'FAIL';
                    return (
                      <li
                        key={chk.key}
                        className={`flex items-start gap-2.5 p-3.5 rounded-[10px] border text-xs ${
                          isPass
                            ? 'bg-success-soft border-success-border'
                            : isFail
                            ? 'bg-danger-soft border-danger-border'
                            : 'bg-warning-soft border-warning-border'
                        }`}
                      >
                        {isPass ? (
                          <CheckCircle2 className="w-4 h-4 text-success-text shrink-0 mt-0.5" aria-label="Met" />
                        ) : isFail ? (
                          <XCircle className="w-4 h-4 text-danger-text shrink-0 mt-0.5" aria-label="Not met" />
                        ) : (
                          <HelpCircle className="w-4 h-4 text-warning-text shrink-0 mt-0.5" aria-label="Needs check" />
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="font-bold text-text">{chk.label}</div>
                          <div className="text-text-muted">Required: {chk.requiredValue}</div>
                          <div className="text-text-muted">
                            Yours: <strong className="text-text">{chk.studentValue}</strong>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {evaluation.group === 'not_eligible' &&
              evaluation.gapAnalysis &&
              evaluation.gapAnalysis.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-border">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-warning-text shrink-0" />
                    <h3 className="text-sm font-bold text-text">{t('elig.how_to_eligible')}</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {evaluation.gapAnalysis.map((gap) => (
                      <div
                        key={gap.key}
                        className={`p-3.5 rounded-[10px] border text-xs space-y-1.5 ${
                          gap.changeable
                            ? 'bg-warning-soft border-warning-border text-text'
                            : 'bg-surface-subtle border-border text-text-muted'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-bold text-text">
                          <span>{gap.label}</span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              gap.changeable
                                ? 'bg-warning-soft text-warning-text border-warning-border'
                                : 'bg-surface-elevated text-text-muted border-border'
                            }`}
                          >
                            {!gap.changeable && <Lock className="w-3 h-3" />}
                            {gap.changeable ? 'Can improve' : 'Fixed criterion'}
                          </span>
                        </div>
                        <p className="leading-relaxed break-words text-text">{gap.message}</p>
                        <div className="text-[11px] text-text-muted pt-0.5">
                          Yours: <strong className="text-text">{gap.currentValue}</strong> · Need:{' '}
                          <strong className="text-text">{gap.requiredValue}</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {evaluation.criteriaIncomplete && !evaluation.isExpiredOrClosed && (
              <div className="p-3.5 rounded-2xl bg-warning-soft border border-warning-border text-warning-text text-xs sm:text-sm flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong className="block">Official portal verification required</strong>
                  <span>
                    {criteria.incompleteReasons && criteria.incompleteReasons.length > 0
                      ? criteria.incompleteReasons.join(' ')
                      : 'Some criteria for this scheme are not fully verified in structured form. Check the official notification before applying.'}
                  </span>
                </div>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-surface-subtle border border-border text-sm leading-relaxed text-text">
              <p className="whitespace-pre-line font-medium">
                {eligText}
              </p>
            </div>

            {/* Normalized Criteria breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs sm:text-sm">
              <div className="p-3 rounded-[10px] bg-surface-subtle border border-border text-text">
                <strong>Domicile / States:</strong>{' '}
                {criteria.states === 'all' ? 'All India' : criteria.states.join(', ')}
              </div>
              {criteria.maxIncome !== null && (
                <div className="p-3 rounded-[10px] bg-surface-subtle border border-border text-text">
                  <strong>{t('detail.rule_income')}</strong>{' '}
                  {t('detail.rule_income_val', { amount: formatNumber(criteria.maxIncome) })}
                </div>
              )}
              {criteria.minPercentage !== null && (
                <div className="p-3 rounded-[10px] bg-surface-subtle border border-border text-text">
                  <strong>Minimum Marks:</strong> {formatNumber(criteria.minPercentage)}% ({criteria.percentageBasis || 'latest'})
                </div>
              )}
              {criteria.minCGPA != null && (
                <div className="p-3 rounded-[10px] bg-surface-subtle border border-border text-text">
                  <strong>Minimum CGPA:</strong> {formatNumber(criteria.minCGPA)} / 10
                </div>
              )}
              {criteria.courses.length > 0 && (
                <div className="p-3 rounded-[10px] bg-surface-subtle border border-border text-text">
                  <strong>Eligible Courses / Streams:</strong> {criteria.courses.join(', ')}
                </div>
              )}
              {criteria.genders.length > 0 && (
                <div className="p-3 rounded-[10px] bg-surface-subtle border border-border text-text">
                  <strong>{t('detail.rule_gender')}</strong> {criteria.genders.join(', ')}
                </div>
              )}
              {criteria.categories.length > 0 && (
                <div className="p-3 rounded-[10px] bg-surface-subtle border border-border text-text">
                  <strong>{t('detail.rule_categories')}</strong> {criteria.categories.join(', ')}
                </div>
              )}
              {criteria.minorityCommunities.length > 0 && (
                <div className="p-3 rounded-[10px] bg-surface-subtle border border-border text-text">
                  <strong>Minority Communities:</strong> {criteria.minorityCommunities.join(', ')}
                </div>
              )}
              {criteria.entranceExamRequired && (
                <div className="p-3 rounded-[10px] bg-surface-subtle border border-border text-text">
                  <strong>Entrance Exam:</strong> {criteria.entranceExamRequired}
                  {criteria.maxRank !== null ? ` (Rank <= ${formatNumber(criteria.maxRank)})` : ''}
                </div>
              )}
              {(criteria.minAge !== null || criteria.maxAge !== null) && (
                <div className="p-3 rounded-[10px] bg-surface-subtle border border-border text-text">
                  <strong>Age Limit:</strong>{' '}
                  {criteria.minAge ?? 'Any'} – {criteria.maxAge ?? 'Any'} years
                </div>
              )}
            </div>
          </div>

          {/* Steps to Apply Section */}
          {howToApplyText && (
            <div className="bg-surface rounded-2xl border border-border p-5 sm:p-8 space-y-4">
              <h2 className="text-lg sm:text-xl font-bold text-text flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-primary-text" />
                <span>{t('detail.how_to_apply')}</span>
              </h2>
              {applySteps.length > 1 ? (
                <ol className="space-y-3">
                  {applySteps.map((stepText, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 p-3.5 rounded-[10px] bg-surface-subtle border border-border text-sm text-text leading-relaxed"
                    >
                      <span className="w-7 h-7 rounded-[10px] bg-primary-soft border border-border text-primary-text font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                        {formatNumber(idx + 1)}
                      </span>
                      <span className="pt-0.5">{stepText}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="p-4 rounded-2xl bg-surface-subtle border border-border text-sm leading-relaxed text-text">
                  <p className="whitespace-pre-line font-medium">{howToApplyText}</p>
                </div>
              )}
            </div>
          )}

          {/* Important Dates & Timeline */}
          {hasTimeline && (
            <div className="bg-surface rounded-2xl border border-border p-5 sm:p-8 space-y-4">
              <h2 className="text-lg sm:text-xl font-bold text-text flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary-text" />
                <span>Important Dates &amp; Schedule</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                {scholarship.timeline?.startDate && (
                  <div className="p-3.5 rounded-[10px] bg-surface-subtle border border-border">
                    <span className="text-text-muted block text-xs">Application Start</span>
                    <strong className="text-text tabular-nums">{formatDate(scholarship.timeline.startDate)}</strong>
                  </div>
                )}
                {(scholarship.timeline?.lastDate || scholarship.deadline) && (
                  <div className="p-3.5 rounded-[10px] bg-surface-subtle border border-border">
                    <span className="text-text-muted block text-xs">Last Date to Apply</span>
                    <strong className="text-text tabular-nums">
                      {formatDate((scholarship.timeline?.lastDate || scholarship.deadline)!)}
                    </strong>
                  </div>
                )}
                {scholarship.timeline?.verificationDate && (
                  <div className="p-3.5 rounded-[10px] bg-surface-subtle border border-border">
                    <span className="text-text-muted block text-xs">Institute Verification Deadline</span>
                    <strong className="text-text tabular-nums">{formatDate(scholarship.timeline.verificationDate)}</strong>
                  </div>
                )}
                {scholarship.timeline?.resultDate && (
                  <div className="p-3.5 rounded-[10px] bg-surface-subtle border border-border">
                    <span className="text-text-muted block text-xs">Expected Result Date</span>
                    <strong className="text-text tabular-nums">{formatDate(scholarship.timeline.resultDate)}</strong>
                  </div>
                )}
              </div>
              {scholarship.timeline?.milestones && scholarship.timeline.milestones.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-border">
                  {scholarship.timeline.milestones.map((ms) => (
                    <div key={ms.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-2 border-b last:border-b-0 border-border text-xs sm:text-sm">
                      <div>
                        <span className="font-semibold text-text">{ms.title}</span>
                        {ms.note && <p className="text-xs text-text-muted">{ms.note}</p>}
                      </div>
                      <span className="font-mono text-xs text-primary-text tabular-nums shrink-0">
                        {ms.date ? formatDate(ms.date) : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Required Documents Section */}
          <div className="bg-surface rounded-2xl border border-border p-5 sm:p-8 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-bold text-text flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-primary-text" />
                <span>{t('detail.docs_title')}</span>
              </h2>
              <Link
                to="/documents"
                className="inline-flex items-center min-h-[44px] px-3 rounded-[10px] text-xs font-semibold text-primary-text hover:bg-surface-subtle transition-colors shrink-0"
              >
                {t('detail.manage_docs')}
              </Link>
            </div>

            <p className="text-xs sm:text-sm text-text-muted">
              {t('detail.docs_sub')}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {scholarship.documentsRequired.map((docName) => {
                const isReady = docReadiness.readyDocuments.includes(docName);
                return (
                  <div
                    key={docName}
                    className={`flex items-start gap-3 p-3.5 rounded-2xl border transition-colors ${
                      isReady
                        ? 'bg-success-soft border-success-border'
                        : 'bg-surface-subtle border-border'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {isReady ? (
                        <CheckCircle2 className="w-5 h-5 text-success-text" />
                      ) : (
                        <Clock className="w-5 h-5 text-text-muted" />
                      )}
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-semibold text-text">
                        {docName}
                      </div>
                      <span className={`text-[11px] font-medium ${isReady ? 'text-success-text' : 'text-text-muted'}`}>
                        {isReady ? t('detail.doc_ready') : t('detail.doc_pending')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <DisclaimerBanner />
        </div>

        {/* Right Column (Match Analysis Panel — normal flow) */}
        <div className="space-y-6">
          {/* Match Result Card */}
          <div className="bg-surface rounded-2xl border border-border p-5 sm:p-6 space-y-4">
            <h3 className={`text-xs font-bold text-text-muted ${isEnglish ? 'uppercase tracking-wider' : ''}`}>
              {t('detail.match_analysis')}
            </h3>

            <div className="flex items-center justify-between gap-2">
              <MatchResultBadge evaluation={evaluation} status={evaluation.status} size="md" />
              <span
                className={`px-3 py-1 rounded-full text-xs font-black border shrink-0 tabular-nums ${
                  evaluation.badgeTier === 'eligible'
                    ? 'text-success-text bg-success-soft border-success-border'
                    : evaluation.badgeTier === 'check_details' || evaluation.badgeTier === 'mostly_matches'
                    ? 'text-warning-text bg-warning-soft border-warning-border'
                    : 'text-danger-text bg-danger-soft border-danger-border'
                }`}
              >
                {t('detail.match_pct', { pct: evaluation.matchPercentage })}
              </span>
            </div>

            <div className="p-3 rounded-[10px] bg-surface-subtle border border-border text-xs text-text leading-relaxed">
              {evaluation.summaryReason}
            </div>

            {evaluation.missingRequirements.length > 0 && (
              <div className="p-3.5 rounded-[10px] bg-warning-soft border border-warning-border text-xs text-warning-text space-y-2.5">
                <p className="font-semibold">
                  Missing profile info: {evaluation.missingRequirements.join(', ')}
                </p>
                <Link
                  to="/profile"
                  className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover text-primary-foreground font-bold transition-colors"
                >
                  Complete profile
                </Link>
              </div>
            )}

            {scholarship.status === 'OPEN' && countdown && !evaluation.isExpiredOrClosed && (
              <div className="pt-3 border-t border-border">
                <div className="flex items-center gap-2 text-xs font-semibold text-text">
                  <Calendar className="w-4 h-4 text-warning-text" />
                  <span>{t('detail.closing_date', { date: scholarship.deadline ? formatDate(scholarship.deadline) : '' })}</span>
                </div>
                {!countdown.isPassed ? (
                  <div className="mt-1.5 text-xs font-bold text-text-muted">
                    {countdown.days === 1
                      ? t('detail.day_remaining_cycle')
                      : t('detail.days_remaining_cycle', { days: countdown.days })}
                  </div>
                ) : (
                  <div className="mt-1.5 text-xs font-semibold text-danger-text">
                    {t('detail.cycle_completed')}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
