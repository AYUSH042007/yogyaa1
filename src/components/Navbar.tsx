import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Menu,
  X,
  User,
  Settings,
  LogOut,
  ChevronDown,
  Sparkles,
  ShieldCheck,
  LayoutDashboard,
  Globe,
  Check,
  Bell,
  HelpCircle,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Info,
  XCircle,
  Trash2
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/LanguageContext';
import { useNotifications } from '../context/NotificationContext';
import { formatNumber } from '../services/i18n';
import { BrandLogo } from './BrandLogo';
import { ThemeToggleIcon } from './ThemeToggleIcon';
import { useBackCloseOverlay } from '../utils/backNavigation';

interface NavbarProps {
  mobileMenuOpen?: boolean;
  onMobileMenuOpenChange?: (open: boolean) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  mobileMenuOpen: controlledMobileMenuOpen,
  onMobileMenuOpenChange
}) => {
  const { user, isAuthenticated, isIdVerified, logout, theme, toggleTheme, bookmarks } = useApp();
  const { lang: language, setLang: setLanguage, t } = useI18n();
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    dismissNotification,
    clearAllNotifications
  } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();

  const [internalMobileMenuOpen, setInternalMobileMenuOpen] = useState(false);
  const isControlledMenu = controlledMobileMenuOpen !== undefined;
  const mobileMenuOpen = isControlledMenu ? controlledMobileMenuOpen : internalMobileMenuOpen;
  const setMobileMenuOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(mobileMenuOpen) : next;
    if (!isControlledMenu) setInternalMobileMenuOpen(resolved);
    onMobileMenuOpenChange?.(resolved);
  };
  const [avatarDropdownOpen, setAvatarDropdownOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);

  useBackCloseOverlay(mobileMenuOpen, () => setMobileMenuOpen(false), 'nav-mobile');
  useBackCloseOverlay(notifDropdownOpen, () => setNotifDropdownOpen(false), 'nav-notif');
  useBackCloseOverlay(avatarDropdownOpen, () => setAvatarDropdownOpen(false), 'nav-avatar');
  useBackCloseOverlay(langDropdownOpen, () => setLangDropdownOpen(false), 'nav-lang');

  const dropdownRef = useRef<HTMLDivElement>(null);
  const langDropdownRef = useRef<HTMLDivElement>(null);
  const notifDropdownRef = useRef<HTMLDivElement>(null);

  const savedCount = Object.keys(bookmarks).length;

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setAvatarDropdownOpen(false);
      }
      if (langDropdownRef.current && !langDropdownRef.current.contains(event.target as Node)) {
        setLangDropdownOpen(false);
      }
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(event.target as Node)) {
        setNotifDropdownOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setAvatarDropdownOpen(false);
        setLangDropdownOpen(false);
        setNotifDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setLangDropdownOpen(false);
    setAvatarDropdownOpen(false);
    setNotifDropdownOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  const handleLogout = () => {
    setAvatarDropdownOpen(false);
    setMobileMenuOpen(false);
    logout();
    navigate('/login');
  };

  const navLinks = isAuthenticated
    ? [
        { to: '/dashboard', label: t('nav.dashboard') },
        { to: '/scholarships', label: t('nav.browse') },
        { to: '/eligibility', label: t('nav.eligibility') },
        { to: '/deadlines', label: t('nav.deadlines') },
        { to: '/saved', label: t('nav.saved') }
      ]
    : [
        { to: '/', label: t('nav.home') },
        { to: '/#scholarships-overview', label: t('nav.overview') }
      ];

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/' && !location.hash;
    if (path === '/#scholarships-overview') {
      return location.pathname === '/' && location.hash === '#scholarships-overview';
    }
    return location.pathname.startsWith(path);
  };

  const getInitials = (name?: string) => {
    if (!name) return 'S';
    return name
      .split(' ')
      .map((p) => p[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getNotifIcon = (urgency: string) => {
    if (urgency === 'success') return <CheckCircle2 className="w-4 h-4 text-success-text shrink-0" />;
    if (urgency === 'warning') return <AlertTriangle className="w-4 h-4 text-warning-text shrink-0" />;
    if (urgency === 'danger') return <XCircle className="w-4 h-4 text-danger-text shrink-0" />;
    if (urgency === 'pending') return <Clock className="w-4 h-4 text-pending-text shrink-0" />;
    return <Info className="w-4 h-4 text-info-text shrink-0" />;
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-surface border-b border-border transition-colors px-safe">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-1.5 sm:gap-4 h-14 sm:h-16 min-w-0">
          {/* Zone 1: Logo + Verified status */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
            <Link
              to={isAuthenticated ? '/dashboard' : '/'}
              aria-label={isAuthenticated ? `Yogya - ${t('nav.dashboard')}` : `Yogya - ${t('nav.home')}`}
              className="flex items-center gap-1.5 sm:gap-2 group rounded-[10px] py-1 pr-1 shrink-0 min-h-[40px] sm:min-h-[44px]"
            >
              <BrandLogo
                sizeClass="w-7 h-7 sm:w-9 sm:h-9"
                radiusClass="rounded-[10px]"
                className="group-hover:scale-105 transition-transform"
              />
              <span className="font-display font-bold text-base sm:text-xl tracking-tight text-text whitespace-nowrap">
                Yogya
              </span>
              <span
                className={`hidden sm:inline-flex text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-surface-elevated border border-border text-primary-text shrink-0 ${
                  language === 'en' ? 'uppercase tracking-wider' : ''
                }`}
              >
                {t('brand.country')}
              </span>
            </Link>

            {isAuthenticated && isIdVerified && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-soft text-success-text border border-success-border text-[11px] font-bold shrink-0"
                title="Student ID Verified"
              >
                <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{t('nav.verified')}</span>
              </span>
            )}
          </div>

          {/* Zone 2: Desktop Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center justify-center gap-1 xl:gap-2 min-w-0"
          >
            {navLinks.map((link) => {
              const active = isActive(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`relative min-h-[44px] px-3 py-2 rounded-[10px] inline-flex items-center text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-surface-elevated text-primary-text'
                      : 'text-text-muted hover:text-text hover:bg-surface-elevated/60'
                  }`}
                >
                  <span>{link.label}</span>
                  {isAuthenticated && link.to === '/saved' && savedCount > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-background border border-border font-mono text-[11px] text-primary-text tabular-nums">
                      {formatNumber(savedCount)}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Language Switcher, Notifications (auth only), Theme Toggle, Account & Mobile Menu */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0 min-w-0">
            {/* Mobile Compact Language Dropdown (< sm) */}
            <div className="relative sm:hidden" ref={langDropdownRef}>
              <button
                type="button"
                onClick={() => setLangDropdownOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={langDropdownOpen}
                aria-label={t('nav.lang_switcher_title')}
                className="min-h-[40px] min-w-[40px] px-2 flex items-center justify-center gap-1 rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong text-text text-xs font-bold transition-colors cursor-pointer shrink-0"
              >
                <Globe className="w-3.5 h-3.5 text-primary-text shrink-0" aria-hidden="true" />
                <span>{language === 'en' ? 'EN' : language === 'hi' ? 'हिं' : 'বাং'}</span>
              </button>

              {langDropdownOpen && (
                <div
                  role="menu"
                  aria-label={t('nav.lang_switcher_title')}
                  className="absolute right-0 mt-2 w-40 rounded-2xl bg-surface-elevated border border-border py-1.5 z-50"
                >
                  {(
                    [
                      { code: 'en', label: 'English' },
                      { code: 'hi', label: 'हिन्दी' },
                      { code: 'bn', label: 'বাংলা' }
                    ] as const
                  ).map((item) => {
                    const active = language === item.code;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          setLanguage(item.code);
                          setLangDropdownOpen(false);
                        }}
                        className={`w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-primary-soft text-primary-text'
                            : 'text-text hover:bg-surface'
                        }`}
                      >
                        <span>{item.label}</span>
                        {active && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Desktop & Tablet Language Switcher (>= sm) */}
            <div
              role="group"
              aria-label={t('nav.lang_switcher_title')}
              className="hidden sm:flex items-center rounded-[10px] bg-background p-1 border border-border shrink-0"
              title={t('nav.lang_switcher_title')}
            >
              {(
                [
                  { code: 'en', label: 'English', short: 'EN' },
                  { code: 'hi', label: 'हिन्दी', short: 'हिन्दी' },
                  { code: 'bn', label: 'বাংলা', short: 'বাংলা' }
                ] as const
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setLanguage(item.code)}
                  aria-pressed={language === item.code}
                  className={`min-h-[34px] px-2.5 py-1 rounded-[8px] text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    language === item.code
                      ? 'bg-primary text-primary-foreground'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  <span className="hidden xl:inline">{item.label}</span>
                  <span className="xl:hidden">{item.short}</span>
                </button>
              ))}
            </div>

            {/* Notifications Bell & Dropdown — only shown when signed in */}
            {isAuthenticated && (
              <div className="relative" ref={notifDropdownRef}>
                <button
                  type="button"
                  onClick={() => setNotifDropdownOpen((prev) => !prev)}
                  aria-expanded={notifDropdownOpen}
                  aria-label={t('nav.notifications')}
                  title={t('nav.notifications')}
                  className="relative min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong text-text transition-colors cursor-pointer shrink-0"
                >
                  <Bell className="w-4 h-4 sm:w-5 sm:h-5 text-text" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span
                      aria-label={`${unreadCount} unread notifications`}
                      className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 w-2.5 h-2.5 rounded-full bg-action border-2 border-surface-elevated"
                    />
                  )}
                </button>

                {notifDropdownOpen && (
                  <div
                    role="region"
                    aria-label={t('notif.title')}
                    className="fixed inset-x-2 top-16 sm:inset-x-auto sm:absolute sm:right-0 sm:top-auto sm:mt-2 w-auto sm:w-96 max-w-[calc(100vw-1rem)] max-h-[75vh] flex flex-col rounded-2xl bg-surface-elevated border border-border z-50 overflow-hidden shadow-lg"
                  >
                    <div className="px-3.5 py-3 border-b border-border flex flex-wrap items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-sm text-text truncate">{t('nav.notifications')}</span>
                        {unreadCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-info-soft border border-border text-primary-text text-[11px] font-bold tabular-nums shrink-0">
                            {formatNumber(unreadCount)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllAsRead}
                            className="text-xs font-semibold text-primary-text hover:underline cursor-pointer"
                          >
                            {t('notif.mark_all_read')}
                          </button>
                        )}
                        {notifications.length > 0 && (
                          <button
                            type="button"
                            onClick={clearAllNotifications}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-danger-text hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            <span>{t('notif.clear_all')}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto divide-y divide-border">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-text-muted">
                          {t('notif.empty')}
                        </div>
                      ) : (
                        notifications.slice(0, 6).map((item) => (
                          <div
                            key={item.id}
                            className={`flex items-start gap-2.5 px-3.5 py-3 hover:bg-surface transition-colors ${
                              item.unread ? 'bg-primary-soft/40' : ''
                            }`}
                          >
                            <Link
                              to={item.link}
                              onClick={() => {
                                markAsRead(item.id);
                                setNotifDropdownOpen(false);
                              }}
                              className="flex items-start gap-2.5 flex-1 min-w-0"
                            >
                              <div className="mt-0.5">{getNotifIcon(item.urgency)}</div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold text-text line-clamp-1">
                                    {item.title}
                                  </span>
                                  {item.unread && (
                                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                                  )}
                                </div>
                                <p className="text-xs text-text-muted line-clamp-2 mt-0.5 break-words">
                                  {item.body}
                                </p>
                              </div>
                            </Link>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                dismissNotification(item.id);
                              }}
                              aria-label={t('notif.dismiss')}
                              title={t('notif.dismiss')}
                              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-text-muted hover:text-danger-text hover:bg-danger-soft transition-colors shrink-0 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="p-2.5 border-t border-border bg-surface shrink-0">
                      <Link
                        to="/notifications"
                        onClick={() => setNotifDropdownOpen(false)}
                        className="w-full min-h-[42px] flex items-center justify-center rounded-[10px] bg-surface-elevated hover:bg-background border border-border text-xs font-bold text-primary-text transition-colors"
                      >
                        {t('notif.view_all')}
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong text-text transition-colors active:scale-95 cursor-pointer shrink-0"
              aria-label={t('nav.toggle_theme')}
              title={theme === 'dark' ? t('nav.switch_to_light') : t('nav.switch_to_dark')}
            >
              <ThemeToggleIcon
                mode={theme === 'dark' ? 'sun' : 'moon'}
                className="w-4 h-4 sm:w-5 sm:h-5"
                sunClassName="text-primary-text"
                moonClassName="text-text-muted"
              />
            </button>

            {/* Sign in + Sign up / Avatar Menu */}
            {isAuthenticated && user ? (
              <div className="relative hidden sm:block" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setAvatarDropdownOpen((prev) => !prev)}
                  className="flex items-center gap-2 min-h-[44px] pl-2.5 pr-2 rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong transition-colors cursor-pointer"
                  aria-expanded={avatarDropdownOpen}
                >
                  <span className="text-xs font-bold text-text hidden md:inline max-w-[100px] truncate">
                    {user.name.split(' ')[0]}
                  </span>
                  <div className="w-7 h-7 rounded-[8px] bg-primary text-primary-foreground text-xs font-extrabold flex items-center justify-center shrink-0">
                    {getInitials(user.name)}
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-text-muted hidden sm:block" />
                </button>

                {avatarDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-surface-elevated border border-border py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-border space-y-1">
                      <div className="font-bold text-sm text-text truncate">
                        {user.fullName || user.name}
                      </div>
                      <div className="text-xs text-text-muted truncate">{user.email}</div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-[11px] font-semibold">
                        {isIdVerified ? (
                          <span className="text-success-text flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t('nav.verified')}</span>
                          </span>
                        ) : user.profileComplete ? (
                          <span className="text-primary-text flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{t('nav.verified_profile')}</span>
                          </span>
                        ) : (
                          <Link
                            to="/onboarding"
                            onClick={() => setAvatarDropdownOpen(false)}
                            className="text-warning-text hover:underline"
                          >
                            {t('nav.step_incomplete', { step: user.onboardingStep })}
                          </Link>
                        )}
                      </div>
                    </div>

                    <div className="py-1">
                      {!user.profileComplete && (
                        <Link
                          to="/onboarding"
                          onClick={() => setAvatarDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-bold text-primary-text hover:bg-surface transition-colors"
                        >
                          <Sparkles className="w-4 h-4 shrink-0" />
                          <span>{t('nav.complete_onboarding', { step: user.onboardingStep })}</span>
                        </Link>
                      )}
                      <Link
                        to="/dashboard"
                        onClick={() => setAvatarDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm font-medium text-text hover:bg-surface transition-colors"
                      >
                        <LayoutDashboard className="w-4 h-4 text-primary-text" />
                        <span>{t('nav.dashboard')}</span>
                      </Link>
                      <Link
                        to="/profile"
                        onClick={() => setAvatarDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm font-medium text-text hover:bg-surface transition-colors"
                      >
                        <User className="w-4 h-4 text-primary-text" />
                        <span>{t('nav.profile')}</span>
                      </Link>
                      <Link
                        to="/saved"
                        onClick={() => setAvatarDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm font-medium text-text hover:bg-surface transition-colors"
                      >
                        <Bookmark className="w-4 h-4 text-primary-text" />
                        <span>{t('nav.saved')}</span>
                      </Link>
                      <Link
                        to="/settings"
                        onClick={() => setAvatarDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm font-medium text-text hover:bg-surface transition-colors"
                      >
                        <Settings className="w-4 h-4 text-text-muted" />
                        <span>{t('nav.settings')}</span>
                      </Link>
                      <Link
                        to="/help"
                        onClick={() => setAvatarDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm font-medium text-text hover:bg-surface transition-colors"
                      >
                        <HelpCircle className="w-4 h-4 text-text-muted" />
                        <span>{t('nav.help')}</span>
                      </Link>
                    </div>

                    <div className="pt-1 border-t border-border">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full min-h-[44px] flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-danger-text hover:bg-danger-soft transition-colors text-left cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>{t('nav.logout')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden lg:flex items-center gap-2 shrink-0">
                <Link
                  to="/login"
                  className="min-h-[44px] inline-flex items-center px-3.5 py-2 rounded-[10px] text-sm font-semibold border border-border bg-surface-elevated hover:border-border-strong text-text transition-colors whitespace-nowrap"
                >
                  {t('nav.signin')}
                </Link>
                <Link
                  to="/signup"
                  className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-[10px] text-sm font-bold bg-primary hover:bg-primary-hover text-primary-foreground transition-colors whitespace-nowrap"
                >
                  {t('nav.signup')}
                </Link>
              </div>
            )}

            {/* Mobile & Tablet Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong text-text transition-colors cursor-pointer shrink-0"
              aria-expanded={mobileMenuOpen}
              aria-label={t('nav.toggle_menu')}
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Slide-In Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Menu"
          className="lg:hidden fixed inset-0 z-50 flex justify-end bg-overlay"
        >
          <div
            className="flex-1"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="w-80 max-w-[85vw] h-[100dvh] max-h-[100dvh] bg-surface-elevated border-l border-border p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] flex flex-col justify-between overflow-y-auto overscroll-contain">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div className="flex items-center gap-2">
                  <BrandLogo sizeClass="w-8 h-8" radiusClass="rounded-[10px]" />
                  <span className="font-bold text-lg text-text">Yogya</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] border border-border bg-surface text-text cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {/* Language Switcher inside Drawer */}
              <div
                role="group"
                aria-label={t('nav.lang_switcher_title')}
                className="grid grid-cols-3 gap-1.5 rounded-[10px] bg-background p-1 border border-border"
              >
                {(
                  [
                    { code: 'en', label: 'English' },
                    { code: 'hi', label: 'हिन्दी' },
                    { code: 'bn', label: 'বাংলা' }
                  ] as const
                ).map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLanguage(item.code)}
                    aria-pressed={language === item.code}
                    className={`min-h-[40px] px-2 rounded-[8px] text-xs font-bold transition-colors cursor-pointer ${
                      language === item.code
                        ? 'bg-primary text-primary-foreground'
                        : 'text-text-muted hover:text-text'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {isAuthenticated && user && (
                <div className="p-3 rounded-2xl bg-surface border border-border flex items-center gap-3">
                  <div className="w-10 h-10 rounded-[10px] bg-primary text-primary-foreground font-bold flex items-center justify-center text-sm shrink-0">
                    {getInitials(user.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm text-text truncate flex items-center gap-1.5">
                      <span className="truncate">{user.name}</span>
                      {isIdVerified && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-success-text shrink-0" />
                      )}
                    </div>
                    <div className="text-xs text-text-muted truncate">{user.email}</div>
                  </div>
                </div>
              )}

              <nav className="space-y-1">
                {navLinks.map((link) => {
                  const active = isActive(link.to);
                  return (
                    <Link
                      key={link.to}
                      to={link.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-[10px] text-sm font-semibold transition-colors ${
                        active
                          ? 'bg-primary text-primary-foreground'
                          : 'text-text hover:bg-surface'
                      }`}
                    >
                      <span>{link.label}</span>
                      {isAuthenticated && link.to === '/saved' && savedCount > 0 && (
                        <span className="font-mono text-xs tabular-nums">
                          {formatNumber(savedCount)}
                        </span>
                      )}
                    </Link>
                  );
                })}

                {isAuthenticated && (
                  <>
                    <Link
                      to="/profile"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2 min-h-[44px] px-3.5 py-2.5 rounded-[10px] text-sm font-semibold text-text hover:bg-surface"
                    >
                      <User className="w-4 h-4 text-primary-text" />
                      <span>{t('nav.profile')}</span>
                    </Link>
                    <Link
                      to="/notifications"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-[10px] text-sm font-semibold text-text hover:bg-surface"
                    >
                      <span className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-primary-text" />
                        <span>{t('nav.notifications')}</span>
                      </span>
                      {unreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-info-soft border border-border text-primary-text text-xs font-bold tabular-nums">
                          {formatNumber(unreadCount)}
                        </span>
                      )}
                    </Link>
                  </>
                )}

                <Link
                  to="/help"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 min-h-[44px] px-3.5 py-2.5 rounded-[10px] text-sm font-semibold text-text hover:bg-surface"
                >
                  <HelpCircle className="w-4 h-4 text-primary-text" />
                  <span>{t('nav.help')}</span>
                </Link>
              </nav>
            </div>

            <div className="pt-4 border-t border-border space-y-2">
              {!isAuthenticated ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="min-h-[44px] flex items-center justify-center rounded-[10px] text-sm font-bold bg-primary hover:bg-primary-hover text-primary-foreground transition-colors"
                  >
                    {t('nav.signin')}
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="min-h-[44px] flex items-center justify-center rounded-[10px] text-sm font-semibold border border-border bg-surface text-text hover:border-border-strong transition-colors"
                  >
                    {t('nav.signup')}
                  </Link>
                </div>
              ) : (
                <>
                  <Link
                    to="/settings"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 min-h-[44px] px-3.5 py-2 text-sm text-text hover:bg-surface rounded-[10px] font-semibold"
                  >
                    <Settings className="w-4 h-4 text-text-muted" />
                    <span>{t('nav.settings')}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 min-h-[44px] px-3.5 py-2 text-sm text-danger-text hover:bg-danger-soft rounded-[10px] font-semibold text-left cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t('nav.logout')}</span>
                  </button>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </header>
  );
};
