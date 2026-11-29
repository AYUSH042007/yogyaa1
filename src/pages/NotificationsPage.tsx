import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  XCircle,
  ArrowRight,
  Trash2,
  X
} from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { useI18n } from '../context/LanguageContext';
import { formatDate, formatNumber } from '../services/i18n';

export const NotificationsPage: React.FC = () => {
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    dismissNotification,
    clearAllNotifications
  } = useNotifications();
  const { t } = useI18n();
  const [tab, setTab] = useState<'all' | 'unread'>('all');

  const visible = tab === 'unread' ? notifications.filter((n) => n.unread) : notifications;

  const badgeByUrgency = (urgency: string) => {
    if (urgency === 'success') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-soft text-success-text border border-success-border text-xs font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('badge.approved')}</span>
        </span>
      );
    }
    if (urgency === 'warning') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-soft text-warning-text border border-warning-border text-xs font-semibold">
          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('badge.closing_soon')}</span>
        </span>
      );
    }
    if (urgency === 'danger') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-danger-soft text-danger-text border border-danger-border text-xs font-semibold">
          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('badge.rejected')}</span>
        </span>
      );
    }
    if (urgency === 'pending') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-pending-soft text-pending-text border border-pending-border text-xs font-semibold">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('badge.pending')}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-info-soft text-info-text border border-info-border text-xs font-semibold">
        <Info className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t('badge.info')}</span>
      </span>
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-text flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-primary-text" aria-hidden="true" />
            <span>{t('notif.title')}</span>
          </h1>
          <p className="text-sm text-text-muted">{t('notif.sub')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="min-h-[44px] px-3.5 rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong text-xs sm:text-sm font-bold text-primary-text inline-flex items-center gap-2 cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" aria-hidden="true" />
              <span>{t('notif.mark_all_read')}</span>
            </button>
          )}
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={clearAllNotifications}
              className="min-h-[44px] px-3.5 rounded-[10px] border border-danger-border bg-danger-soft text-xs sm:text-sm font-bold text-danger-text inline-flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>{t('notif.clear_all')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('all')}
          className={`min-h-[44px] px-4 rounded-[10px] border text-sm font-bold transition-colors cursor-pointer ${
            tab === 'all'
              ? 'bg-primary text-primary-foreground border-primary'
              : 'bg-surface text-text-muted border-border hover:text-text'
          }`}
        >
          All ({formatNumber(notifications.length)})
        </button>
        <button
          type="button"
          onClick={() => setTab('unread')}
          className={`min-h-[44px] px-4 rounded-[10px] border text-sm font-bold transition-colors cursor-pointer ${
            tab === 'unread'
              ? 'bg-primary text-primary-foreground border-primary'
              : 'bg-surface text-text-muted border-border hover:text-text'
          }`}
        >
          Unread ({formatNumber(unreadCount)})
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl bg-surface border border-border p-10 text-center space-y-3">
          <CheckCircle2 className="w-8 h-8 text-success-text mx-auto" />
          <p className="text-base font-bold text-text">{t('notif.empty')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                item.unread
                  ? 'bg-surface-elevated border-primary/50'
                  : 'bg-surface border-border'
              }`}
            >
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {item.unread && (
                    <span
                      aria-label="Unread"
                      className="w-2.5 h-2.5 rounded-full bg-action shrink-0"
                    />
                  )}
                  {badgeByUrgency(item.urgency)}
                  <span className="text-xs text-text-muted tabular-nums">
                    {formatDate(item.timestamp)}
                  </span>
                </div>
                <h2 className="text-base font-bold text-text break-words">{item.title}</h2>
                <p className="text-xs sm:text-sm text-text-muted leading-relaxed break-words">
                  {item.body}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {item.unread && (
                  <button
                    type="button"
                    onClick={() => markAsRead(item.id)}
                    className="min-h-[44px] px-3 rounded-[10px] border border-border bg-surface text-xs font-semibold text-text-muted hover:text-text cursor-pointer"
                  >
                    Mark read
                  </button>
                )}
                <Link
                  to={item.link}
                  onClick={() => markAsRead(item.id)}
                  className="min-h-[44px] px-4 rounded-[10px] bg-primary hover:bg-primary-hover text-primary-foreground text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                >
                  <span>Open</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => dismissNotification(item.id)}
                  aria-label={t('notif.dismiss')}
                  title={t('notif.dismiss')}
                  className="min-w-[44px] min-h-[44px] rounded-[10px] border border-border bg-surface text-text-muted hover:text-danger-text hover:bg-danger-soft inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
