import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Search, CalendarClock, HelpCircle } from 'lucide-react';
import { useI18n } from '../context/LanguageContext';

export const NotFoundPage: React.FC = () => {
  const { t } = useI18n();

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl bg-surface border border-border p-6 sm:p-8 text-center space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-danger-soft border border-danger-border text-danger-text text-xs font-bold">
          <AlertCircle className="w-4 h-4" aria-hidden="true" />
          <span>404 — Page not found</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-text">{t('err404.title')}</h1>
        <p className="text-sm sm:text-base text-text-muted leading-relaxed">
          {t('err404.sub')}
        </p>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/"
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-[10px] bg-action hover:bg-action-hover text-action-fg font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t('err404.back_home')}</span>
          </Link>
          <Link
            to="/scholarships"
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-[10px] bg-surface-elevated border border-border hover:border-border-strong text-text font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Search className="w-4 h-4 text-primary-text" aria-hidden="true" />
            <span>{t('nav.browse')}</span>
          </Link>
        </div>

        <div className="pt-4 border-t border-border flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-primary-text">
          <Link to="/deadlines" className="inline-flex items-center gap-1 hover:underline">
            <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('nav.deadlines')}</span>
          </Link>
          <Link to="/help" className="inline-flex items-center gap-1 hover:underline">
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('nav.help')}</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
