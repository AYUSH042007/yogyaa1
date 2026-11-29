import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  ListChecks,
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  CheckCircle2
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/LanguageContext';
import { formatDate, formatNumber } from '../services/i18n';
import { StatusBadge } from '../components/StatusBadge';

export const DeadlinesPage: React.FC = () => {
  const { scholarships, bookmarks } = useApp();
  const { t } = useI18n();

  const [viewMode, setViewMode] = useState<'timeline' | 'calendar'>('timeline');
  const [filterMode, setFilterMode] = useState<'all' | 'urgent' | 'saved'>('all');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const firstDated = scholarships.find((s) => s.deadline && s.status !== 'CLOSED');
    if (firstDated?.deadline) {
      const d = new Date(firstDated.deadline);
      if (!Number.isNaN(d.getTime())) return new Date(d.getFullYear(), d.getMonth(), 1);
    }
    return new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  });

  const datedScholarships = useMemo(() => {
    const now = Date.now();
    return scholarships
      .filter((s) => Boolean(s.deadline) && s.status !== 'DISCONTINUED')
      .map((s) => {
        const ts = new Date(s.deadline!).getTime();
        const daysLeft = Number.isNaN(ts) ? 999 : Math.ceil((ts - now) / (1000 * 60 * 60 * 24));
        const isWithin7Days = daysLeft >= 0 && daysLeft <= 7;
        const isClosed = daysLeft < 0 || s.status === 'CLOSED';
        return {
          scholarship: s,
          daysLeft,
          isWithin7Days,
          isClosed,
          isSaved: Boolean(bookmarks[s.id])
        };
      })
      .sort((a, b) => new Date(a.scholarship.deadline!).getTime() - new Date(b.scholarship.deadline!).getTime());
  }, [scholarships, bookmarks]);

  const filteredItems = useMemo(() => {
    return datedScholarships.filter((item) => {
      if (filterMode === 'urgent') return item.isWithin7Days || (!item.isClosed && item.daysLeft <= 15);
      if (filterMode === 'saved') return item.isSaved;
      return !item.isClosed;
    });
  }, [datedScholarships, filterMode]);

  const monthDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateStr: string }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null, dateStr: '' });
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ day: d, dateStr: `${year}-${mm}-${dd}` });
    }
    return cells;
  }, [calendarMonth]);

  const byDateMap = useMemo(() => {
    const map: Record<string, typeof datedScholarships> = {};
    datedScholarships.forEach((item) => {
      const dStr = item.scholarship.deadline?.slice(0, 10);
      if (!dStr) return;
      if (!map[dStr]) map[dStr] = [];
      map[dStr].push(item);
    });
    return map;
  }, [datedScholarships]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold text-text">{t('deadlines.title')}</h1>
          <p className="text-sm sm:text-base text-text-muted">{t('deadlines.sub')}</p>
        </div>

        {/* View Tabs */}
        <div
          role="tablist"
          aria-label="Deadlines display mode"
          className="inline-flex rounded-[10px] bg-surface border border-border p-1 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'timeline'}
            onClick={() => setViewMode('timeline')}
            className={`min-h-[44px] px-3.5 rounded-[8px] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              viewMode === 'timeline'
                ? 'bg-primary text-primary-foreground'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <ListChecks className="w-4 h-4" aria-hidden="true" />
            <span>{t('deadlines.timeline_view')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'calendar'}
            onClick={() => setViewMode('calendar')}
            className={`min-h-[44px] px-3.5 rounded-[8px] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              viewMode === 'calendar'
                ? 'bg-primary text-primary-foreground'
                : 'text-text-muted hover:text-text'
            }`}
          >
            <CalendarIcon className="w-4 h-4" aria-hidden="true" />
            <span>{t('deadlines.calendar_view')}</span>
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all' as const, label: 'All Open Deadlines' },
          { id: 'urgent' as const, label: 'Closing Soon (<= 15 days)' },
          { id: 'saved' as const, label: 'Saved Only' }
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilterMode(f.id)}
            className={`min-h-[44px] px-4 rounded-[10px] border text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              filterMode === f.id
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-surface text-text-muted border-border hover:border-border-strong hover:text-text'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {viewMode === 'timeline' ? (
        filteredItems.length === 0 ? (
          <div className="rounded-2xl bg-surface border border-border p-10 text-center space-y-3">
            <CalendarIcon className="w-8 h-8 text-primary-text mx-auto" />
            <h2 className="text-lg font-bold text-text">No deadlines match this filter</h2>
            <p className="text-sm text-text-muted">
              Switch to All Open Deadlines or browse the full scholarship directory.
            </p>
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className="min-h-[44px] px-5 rounded-[10px] bg-primary text-primary-foreground text-sm font-bold cursor-pointer"
            >
              Show all deadlines
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredItems.map(({ scholarship, daysLeft, isWithin7Days, isClosed, isSaved }) => (
              <div
                key={scholarship.id}
                className="rounded-2xl bg-surface border border-border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-[10px] bg-surface-elevated border border-border text-xs font-semibold text-text-muted">
                      {scholarship.provider}
                    </span>
                    {isWithin7Days ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-soft text-warning-text border border-warning-border text-xs font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{t('deadlines.within_7_days', { days: Math.max(0, daysLeft) })}</span>
                      </span>
                    ) : isClosed ? (
                      <StatusBadge status="CLOSED" />
                    ) : (
                      <StatusBadge status="OPEN" deadline={scholarship.deadline} showDeadline={false} />
                    )}
                    {isSaved && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-info-soft text-info-text border border-info-border text-xs font-semibold">
                        <Bookmark className="w-3 h-3 fill-current" aria-hidden="true" />
                        <span>Saved</span>
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/scholarships/${scholarship.id}`}
                    className="block font-bold text-base sm:text-lg text-text hover:text-primary-text transition-colors"
                  >
                    {scholarship.name}
                  </Link>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-text-muted">
                    <span className="font-semibold text-text tabular-nums">
                      {t('home.card_deadline')}: {formatDate(scholarship.deadline || '')}
                    </span>
                    {scholarship.amount && <span>{scholarship.amount}</span>}
                  </div>
                </div>

                <Link
                  to={`/scholarships/${scholarship.id}`}
                  className="min-h-[44px] px-4 py-2 rounded-[10px] bg-apply-bg hover:bg-apply-hover text-apply-fg text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                >
                  <span>{t('btn.apply_now')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="rounded-2xl bg-surface border border-border p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-text">
              {calendarMonth.toLocaleString('en-IN', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setCalendarMonth(
                    new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                  )
                }
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] border border-border bg-surface-elevated text-text hover:border-border-strong cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setCalendarMonth(
                    new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                  )
                }
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] border border-border bg-surface-elevated text-text hover:border-border-strong cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-bold text-text-muted">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthDays.map((cell, idx) => {
              if (!cell.day) {
                return <div key={`empty-${idx}`} className="min-h-[68px] rounded-[10px] bg-background/40" />;
              }
              const items = byDateMap[cell.dateStr] || [];
              const hasUrgent = items.some((i) => i.isWithin7Days);
              return (
                <div
                  key={cell.dateStr}
                  className={`min-h-[68px] p-1.5 rounded-[10px] border flex flex-col justify-between ${
                    hasUrgent
                      ? 'bg-warning-soft border-warning-border'
                      : items.length > 0
                      ? 'bg-surface-elevated border-primary/50'
                      : 'bg-background border-border'
                  }`}
                >
                  <span className="text-xs font-bold text-text tabular-nums">{formatNumber(cell.day)}</span>
                  {items.length > 0 && (
                    <Link
                      to={`/scholarships/${items[0].scholarship.id}`}
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded truncate inline-flex items-center gap-1 ${
                        hasUrgent ? 'text-warning-text' : 'text-primary-text'
                      }`}
                    >
                      {hasUrgent ? (
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                      )}
                      <span>{formatNumber(items.length)}</span>
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
