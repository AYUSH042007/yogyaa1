import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MatchEvaluation, Scholarship } from '../types';
import { StatusBadge } from './StatusBadge';
import { MatchResultBadge } from './MatchResultBadge';
import { evaluateEligibility, getDocumentReadiness } from '../services/matcher';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import {
  Bookmark,
  ArrowRight,
  FileCheck,
  CheckCircle2,
  AlertCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  Lock,
  TrendingUp
} from 'lucide-react';
import { useI18n } from '../context/LanguageContext';
import { formatDate, formatNumber, getLocalizedText } from '../services/i18n';

interface Props {
  scholarship: Scholarship;
  evaluationOverride?: MatchEvaluation;
}

export const ScholarshipCard: React.FC<Props> = React.memo(({ scholarship, evaluationOverride }) => {
  const { profile, checklist, bookmarks, updateBookmark, isAuthenticated, evaluations } = useApp();
  const { lang, t } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [showWhy, setShowWhy] = useState(false);

  const isBookmarked = !!bookmarks[scholarship.id];
  const bookmarkStatus = bookmarks[scholarship.id]?.status;

  const evaluation =
    evaluationOverride ||
    evaluations[scholarship.id] ||
    evaluateEligibility(scholarship, profile, lang);
  const docReadiness = useMemo(
    () => getDocumentReadiness(scholarship, checklist),
    [scholarship, checklist]
  );

  const handleToggleBookmark = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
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

  const providerColor =
    {
      'West Bengal': 'bg-success-soft text-success-text border-success-border',
      Central: 'bg-info-soft text-info-text border-info-border',
      Private: 'bg-surface-elevated text-primary-text border-border',
      Fellowship: 'bg-surface-elevated text-primary-text border-border',
      Other: 'bg-surface-elevated text-text-muted border-border'
    }[scholarship.provider] || 'bg-surface-elevated text-text-muted border-border';

  const matchPct = evaluation.matchPercentage;
  const matchColor =
    evaluation.badgeTier === 'eligible'
      ? 'text-success-text bg-success-soft border-success-border'
      : evaluation.badgeTier === 'check_details' || evaluation.badgeTier === 'mostly_matches'
      ? 'text-warning-text bg-warning-soft border-warning-border'
      : 'text-danger-text bg-danger-soft border-danger-border';

  const displayStatus = evaluation.isExpiredOrClosed ? 'CLOSED' : scholarship.status;
  const shortDesc =
    getLocalizedText(scholarship.description, lang) ||
    getLocalizedText(scholarship.eligibilityText, lang);

  const hasDetails =
    evaluation.criteriaChecks.length > 0 ||
    (evaluation.gapAnalysis && evaluation.gapAnalysis.length > 0) ||
    (evaluation.criteriaIncomplete && evaluation.group === 'almost_eligible');

  return (
    <article className="group relative flex flex-col justify-between bg-surface rounded-2xl border border-border hover:border-border-strong transition-colors p-4 sm:p-5 overflow-hidden min-w-0">
      <div className="min-w-0">
        {scholarship.imageUrl && (
          <div className="-mx-4 sm:-mx-5 -mt-4 sm:-mt-5 mb-4 aspect-16/9 overflow-hidden bg-surface-elevated border-b border-border">
            <img
              src={scholarship.imageUrl}
              alt={scholarship.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-150"
            />
          </div>
        )}

        {/* Top Header Row: Provider, Status Badge, Bookmark */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className={`px-2.5 py-1 text-xs font-semibold rounded-[10px] border ${providerColor}`}>
              {scholarship.provider}
            </span>
            <StatusBadge status={displayStatus} deadline={scholarship.deadline} />
          </div>

          <button
            type="button"
            onClick={handleToggleBookmark}
            aria-label={isBookmarked ? t('card.remove_bookmark') : t('card.save_later')}
            title={isBookmarked ? `${bookmarkStatus || t('nav.saved')}` : t('card.save_later')}
            className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[10px] border transition-colors cursor-pointer shrink-0 ${
              isBookmarked
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-surface-elevated text-text-muted border-border hover:text-text hover:border-border-strong'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} aria-hidden="true" />
          </button>
        </div>

        {/* Title & Short Description */}
        <Link
          to={`/scholarships/${scholarship.id}`}
          className="block rounded-[10px] group-hover:text-primary-text transition-colors"
        >
          <h3 className="font-bold text-base sm:text-lg text-text line-clamp-2 leading-snug break-words">
            {scholarship.name}
          </h3>
        </Link>
        {shortDesc && (
          <p className="text-xs sm:text-sm text-text-muted line-clamp-2 mt-1.5 leading-relaxed">
            {shortDesc}
          </p>
        )}

        {/* Amount & Deadline */}
        <div className="grid grid-cols-2 gap-2.5 my-3.5 p-3 rounded-[10px] bg-surface-elevated border border-border text-xs">
          <div className="min-w-0">
            <span className="text-[11px] text-text-muted font-medium block">
              {t('card.amount_label')}
            </span>
            <strong className="text-text font-bold truncate block mt-0.5">
              {scholarship.amount || t('card.grant_waiver')}
            </strong>
          </div>
          <div className="min-w-0">
            <span className="text-[11px] text-text-muted font-medium block">
              {t('card.deadline_label')}
            </span>
            <span className="text-text font-semibold truncate block tabular-nums mt-0.5">
              {scholarship.deadline
                ? formatDate(scholarship.deadline, { day: 'numeric', month: 'short', year: 'numeric' })
                : t('card.check_official')}
            </span>
          </div>
        </div>

        {/* Eligibility Summary + Expandable Why? & Gap Analysis */}
        <div className="my-2.5 text-xs leading-relaxed space-y-2">
          <div className={`p-2.5 rounded-[10px] border ${matchColor}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-1.5 min-w-0">
                {evaluation.badgeTier === 'eligible' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                ) : evaluation.badgeTier === 'check_details' || evaluation.badgeTier === 'mostly_matches' ? (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <span className="break-words block font-medium">
                    {evaluation.summaryReason}
                  </span>
                  {evaluation.badgeTier === 'check_details' && evaluation.missingRequirements.length > 0 && (
                    <span className="text-[11px] opacity-90 block mt-1 break-words">
                      Missing: {evaluation.missingRequirements.join(', ')}
                    </span>
                  )}
                  {evaluation.badgeTier === 'not_eligible' && evaluation.failedDetails.length > 1 && (
                    <ul className="text-[11px] opacity-95 mt-1 space-y-0.5 list-disc pl-3.5 break-words">
                      {evaluation.failedDetails.slice(0, 3).map((detail, idx) => (
                        <li key={idx}>{detail}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              {hasDetails && (
                <button
                  type="button"
                  onClick={() => setShowWhy((v) => !v)}
                  aria-expanded={showWhy}
                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded-[8px] bg-surface text-text border border-border text-[11px] font-bold shrink-0 cursor-pointer hover:border-border-strong"
                >
                  <span>Why?</span>
                  {showWhy ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              )}
            </div>

            {showWhy && hasDetails && (
              <div className="mt-2.5 pt-2.5 border-t border-border space-y-2.5 text-[11px] text-text bg-surface rounded-[10px] p-2.5">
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
                          <p className="mt-0.5 text-[11px] leading-snug break-words">{gap.message}</p>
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
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-text">
                          {chk.label}: <span className="font-normal text-text-muted">{chk.studentValue}</span>{' '}
                          <span className="font-normal text-text-muted">vs Required: {chk.requiredValue}</span>
                        </div>
                        <div className="text-text-muted break-words">{chk.reason}</div>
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
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-text">
                          Official portal criteria:{' '}
                          <span className="font-normal text-text-muted">Needs verification</span>{' '}
                          <span className="font-normal text-text-muted">vs Required: Confirm on official portal</span>
                        </div>
                        <div className="text-text-muted break-words">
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
        </div>
      </div>

      {/* Footer / CTA */}
      <div className="pt-3 border-t border-border mt-auto space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <MatchResultBadge evaluation={evaluation} status={evaluation.status} size="sm" />
          <div className="flex items-center gap-2">
            {evaluation.badgeTier !== 'eligible' && (
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-bold border font-mono tabular-nums ${matchColor}`}
              >
                {formatNumber(matchPct)}% match
              </span>
            )}
            <span className="text-[11px] text-text-muted flex items-center gap-1 tabular-nums">
              <FileCheck className="w-3.5 h-3.5 text-primary-text" aria-hidden="true" />
              <span>
                {formatNumber(docReadiness.readyDocuments.length)}/
                {formatNumber(scholarship.documentsRequired.length)}
              </span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/scholarships/${scholarship.id}`}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[10px] text-sm font-bold bg-apply-bg hover:bg-apply-hover text-apply-fg transition-colors"
          >
            <span>{t('btn.apply_now')}</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
});
ScholarshipCard.displayName = 'ScholarshipCard';
