import React from 'react';
import { MatchEvaluation, MatchResultStatus } from '../types';
import { CheckCircle2, AlertTriangle, XCircle, HelpCircle } from 'lucide-react';
import { useI18n } from '../context/LanguageContext';

interface Props {
  status?: MatchResultStatus;
  evaluation?: MatchEvaluation;
  size?: 'sm' | 'md';
}

export const MatchResultBadge: React.FC<Props> = ({ status, evaluation, size = 'sm' }) => {
  const { t } = useI18n();
  const isSm = size === 'sm';
  const textClasses = isSm ? 'text-xs px-2.5 py-1' : 'text-sm px-3 py-1.5';
  const iconClass = isSm ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0';

  if (evaluation) {
    if (evaluation.badgeTier === 'eligible') {
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold rounded-md bg-success-soft text-success-text border border-success-border ${textClasses}`}
        >
          <CheckCircle2 className={iconClass} aria-hidden="true" />
          <span>{evaluation.badgeLabel}</span>
        </span>
      );
    }

    if (evaluation.badgeTier === 'check_details' || evaluation.badgeTier === 'mostly_matches') {
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold rounded-md bg-warning-soft text-warning-text border border-warning-border ${textClasses}`}
        >
          <AlertTriangle className={iconClass} aria-hidden="true" />
          <span>{evaluation.badgeLabel}</span>
        </span>
      );
    }

    return (
      <span
        className={`inline-flex items-center gap-1.5 font-bold rounded-md bg-danger-soft text-danger-text border border-danger-border ${textClasses}`}
      >
        <XCircle className={iconClass} aria-hidden="true" />
        <span>{evaluation.badgeLabel}</span>
      </span>
    );
  }

  switch (status) {
    case 'Likely eligible':
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold rounded-md bg-success-soft text-success-text border border-success-border ${textClasses}`}
        >
          <CheckCircle2 className={iconClass} aria-hidden="true" />
          <span>100% Eligible</span>
        </span>
      );

    case 'Possibly eligible (check conditions)':
    case 'Profile not completed':
    case "Can't tell - check official site":
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold rounded-md bg-warning-soft text-warning-text border border-warning-border ${textClasses}`}
        >
          {status === 'Possibly eligible (check conditions)' ? (
            <AlertTriangle className={iconClass} aria-hidden="true" />
          ) : (
            <HelpCircle className={iconClass} aria-hidden="true" />
          )}
          <span>{t('match.possibly')}</span>
        </span>
      );

    case 'Not eligible':
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold rounded-md bg-danger-soft text-danger-text border border-danger-border ${textClasses}`}
        >
          <XCircle className={iconClass} aria-hidden="true" />
          <span>Not eligible</span>
        </span>
      );

    default:
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold rounded-md bg-warning-soft text-warning-text border border-warning-border ${textClasses}`}
        >
          <HelpCircle className={iconClass} aria-hidden="true" />
          <span>{t('match.possibly')}</span>
        </span>
      );
  }
};
