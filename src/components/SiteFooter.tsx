import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Share2,
  ShieldCheck
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { BrandLogo } from './BrandLogo';
import {
  DEFAULT_FOOTER_LINKS,
  DEFAULT_SITE_SETTINGS,
  buildWhatsappHref,
  cloneDefaults,
  formatTelHref,
  resolveLocalizedField,
  subscribeFooterLinks,
  subscribeSiteSettings
} from '../services/siteContentService';
import type {
  FooterLinksConfig,
  LanguageCode,
  SiteSettingsConfig
} from '../types';

const PROTECTED_STUDENT_PATHS = new Set([
  '/dashboard',
  '/scholarships',
  '/eligibility',
  '/deadlines',
  '/saved',
  '/profile',
  '/documents',
  '/settings',
  '/notifications'
]);

interface SiteFooterProps {
  previewMode?: boolean;
  overrideSettings?: SiteSettingsConfig;
  overrideFooterLinks?: FooterLinksConfig;
  overrideLang?: LanguageCode;
  hasPhoneTabBar?: boolean;
}

export const SiteFooter: React.FC<SiteFooterProps> = React.memo(({
  previewMode = false,
  overrideSettings,
  overrideFooterLinks,
  overrideLang,
  hasPhoneTabBar = false
}) => {
  const { isAuthenticated } = useApp();
  const location = useLocation();
  const { lang, t } = useI18n();
  const { showToast } = useToast();

  const activeLang = overrideLang || lang;
  const isEnglish = activeLang === 'en';
  const [alertEmail, setAlertEmail] = useState('');

  const [liveSettings, setLiveSettings] = useState<SiteSettingsConfig>(() =>
    cloneDefaults(DEFAULT_SITE_SETTINGS)
  );
  const [liveLinks, setLiveLinks] = useState<FooterLinksConfig>(() =>
    cloneDefaults(DEFAULT_FOOTER_LINKS)
  );
  const [settingsLoading, setSettingsLoading] = useState(!previewMode);
  const [linksLoading, setLinksLoading] = useState(!previewMode);

  useEffect(() => {
    if (previewMode) return;
    const unsubSettings = subscribeSiteSettings((state) => {
      setLiveSettings(state.data);
      setSettingsLoading(state.loading);
    });
    const unsubLinks = subscribeFooterLinks((state) => {
      setLiveLinks(state.data);
      setLinksLoading(state.loading);
    });
    return () => {
      unsubSettings();
      unsubLinks();
    };
  }, [previewMode]);

  const settings = overrideSettings || liveSettings;
  const footerLinks = overrideFooterLinks || liveLinks;
  const isLoading = !previewMode && (settingsLoading || linksLoading);

  const showFooterCta = !previewMode && !isAuthenticated && location.pathname === '/';

  const handleAlertSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (previewMode) return;
    const cleaned = alertEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      showToast({
        variant: 'error',
        title: t('footer.alert_title'),
        message: t('footer.alert_placeholder')
      });
      return;
    }
    setAlertEmail('');
    showToast({
      variant: 'success',
      title: t('footer.alert_title'),
      message: cleaned
    });
  };

  if (isLoading) {
    return (
      <footer
        aria-busy="true"
        aria-label="Footer loading"
        className={`border-t border-border bg-surface pt-10 pb-10 md:pb-12 mt-auto transition-colors px-safe ${
          !previewMode && hasPhoneTabBar ? 'yogya-phone-tabbar-content-pad' : ''
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-3">
              <div className="h-7 w-36 rounded-lg bg-surface-elevated" />
              <div className="h-4 w-3/4 rounded-md bg-surface-elevated" />
              <div className="h-4 w-1/2 rounded-md bg-surface-elevated" />
              <div className="h-24 w-full rounded-2xl bg-surface-elevated mt-3" />
            </div>
            <div className="lg:col-span-2 space-y-2.5">
              <div className="h-4 w-24 rounded bg-surface-elevated" />
              <div className="h-4 w-28 rounded bg-surface-elevated" />
              <div className="h-4 w-20 rounded bg-surface-elevated" />
              <div className="h-4 w-24 rounded bg-surface-elevated" />
            </div>
            <div className="lg:col-span-3 space-y-2.5">
              <div className="h-4 w-24 rounded bg-surface-elevated" />
              <div className="h-4 w-40 rounded bg-surface-elevated" />
              <div className="h-4 w-36 rounded bg-surface-elevated" />
            </div>
            <div className="lg:col-span-2 space-y-2.5">
              <div className="h-4 w-24 rounded bg-surface-elevated" />
              <div className="h-4 w-32 rounded bg-surface-elevated" />
              <div className="h-4 w-28 rounded bg-surface-elevated" />
            </div>
          </div>
          <div className="h-12 w-full rounded-2xl bg-surface-elevated" />
        </div>
      </footer>
    );
  }

  const taglineText = resolveLocalizedField(settings.brandTagline, activeLang);
  const schemeCountText = resolveLocalizedField(settings.schemeCountText, activeLang);
  const officeHoursText = resolveLocalizedField(settings.officeHours, activeLang);
  const dpdpNoticeText = resolveLocalizedField(settings.dpdpNotice, activeLang);
  const scamWarningText = resolveLocalizedField(settings.scamWarning, activeLang);
  const copyrightText = resolveLocalizedField(settings.copyrightText, activeLang);

  const addressText = (settings.address || '').trim();
  const phoneText = (settings.phone || '').trim();
  const altPhoneText = (settings.altPhone || '').trim();
  const emailText = (settings.email || '').trim();
  const mapLinkUrl = (settings.mapLink || '').trim();
  const whatsappHref = buildWhatsappHref(settings.whatsapp || '');

  const hasContactDetails = Boolean(
    addressText || phoneText || altPhoneText || emailText || officeHoursText || mapLinkUrl || whatsappHref
  );

  const visibleColumns = [...(footerLinks.columns || [])]
    .filter((c) => c.visible !== false)
    .sort((a, b) => a.order - b.order);

  const socialItems = [
    { key: 'instagram', label: 'Instagram', url: (settings.social?.instagram || '').trim() },
    { key: 'youtube', label: 'YouTube', url: (settings.social?.youtube || '').trim() },
    { key: 'telegram', label: 'Telegram', url: (settings.social?.telegram || '').trim() },
    { key: 'linkedin', label: 'LinkedIn', url: (settings.social?.linkedin || '').trim() },
    { key: 'x', label: 'X (Twitter)', url: (settings.social?.x || '').trim() }
  ].filter((item) => item.url.startsWith('https://'));

  const hasCompanyColumn = visibleColumns.some((c) => c.id === 'company');

  return (
    <footer
      className={`border-t border-border bg-surface transition-colors ${
        previewMode
          ? 'p-6 rounded-2xl border'
          : `pt-10 pb-10 md:pb-12 mt-auto px-safe ${
              hasPhoneTabBar ? 'yogya-phone-tabbar-content-pad' : ''
            }`
      }`}
    >
      <div className={previewMode ? 'space-y-8' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10'}>
        {/* Call-to-Action Band: shown only on logged-out Home page */}
        {showFooterCta && (
          <div className="bg-surface-elevated border border-border rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1.5 min-w-0">
              <h2 className="font-display font-bold text-xl sm:text-2xl text-text">
                {t('footer.cta_title')}
              </h2>
              <p className="text-sm text-text-muted leading-relaxed max-w-2xl">
                {t('footer.cta_sub')}
              </p>
            </div>
            <Link
              to="/signup"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-[10px] bg-action hover:bg-action-hover active:bg-action-hover text-action-fg font-bold text-sm transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span>{t('nav.signup')}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* Main Footer Grid */}
        <div
          className={`grid grid-cols-1 gap-8 ${
            previewMode ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-12'
          }`}
        >
          {/* Brand, Contact & Newsletter */}
          <div className={`${previewMode ? 'md:col-span-2' : 'lg:col-span-5'} space-y-5 min-w-0`}>
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <BrandLogo sizeClass="w-8 h-8" radiusClass="rounded-lg" />
                <span className="font-display font-extrabold text-lg text-text">Yogya</span>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-md bg-surface-elevated border border-border text-text-muted shrink-0 ${
                    isEnglish ? 'uppercase tracking-wider' : ''
                  }`}
                >
                  {t('brand.country')}
                </span>
              </div>

              {taglineText && (
                <p className="text-sm text-text-muted leading-relaxed break-words">
                  {taglineText}
                </p>
              )}

              {schemeCountText && (
                <p className="text-xs font-semibold text-primary-text">
                  {schemeCountText}
                </p>
              )}

              {hasContactDetails && (
                <ul className="pt-1 space-y-1.5 text-xs text-text-muted break-words">
                  {addressText && (
                    <li className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-primary-text shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        {addressText}
                        {mapLinkUrl.startsWith('https://') && (
                          <>
                            {' '}
                            <a
                              href={mapLinkUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary-text hover:underline inline-flex items-center gap-0.5 font-semibold"
                            >
                              <span>Map</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          </>
                        )}
                      </span>
                    </li>
                  )}

                  {!addressText && mapLinkUrl.startsWith('https://') && (
                    <li className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-primary-text shrink-0" aria-hidden="true" />
                      <a
                        href={mapLinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary-text hover:underline inline-flex items-center gap-1 font-semibold"
                      >
                        <span>Office Location</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </li>
                  )}

                  {(phoneText || altPhoneText) && (
                    <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {phoneText && (
                        <a
                          href={formatTelHref(phoneText)}
                          className="inline-flex items-center gap-1.5 hover:text-primary-text transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5 text-primary-text shrink-0" aria-hidden="true" />
                          <span className="tabular-nums">{phoneText}</span>
                        </a>
                      )}
                      {altPhoneText && (
                        <a
                          href={formatTelHref(altPhoneText)}
                          className="inline-flex items-center gap-1.5 hover:text-primary-text transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5 text-primary-text shrink-0" aria-hidden="true" />
                          <span className="tabular-nums">{altPhoneText}</span>
                        </a>
                      )}
                    </li>
                  )}

                  {emailText && (
                    <li>
                      <a
                        href={`mailto:${emailText}`}
                        className="inline-flex items-center gap-1.5 hover:text-primary-text transition-colors break-all"
                      >
                        <Mail className="w-3.5 h-3.5 text-primary-text shrink-0" aria-hidden="true" />
                        <span>{emailText}</span>
                      </a>
                    </li>
                  )}

                  {whatsappHref && (
                    <li>
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 hover:text-primary-text transition-colors font-medium"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-success-text shrink-0" aria-hidden="true" />
                        <span>WhatsApp Support</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </li>
                  )}

                  {officeHoursText && (
                    <li className="flex items-start gap-2">
                      <Clock className="w-3.5 h-3.5 text-text-muted shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{officeHoursText}</span>
                    </li>
                  )}
                </ul>
              )}
            </div>

            {/* Deadline-alert email signup */}
            {settings.newsletterEnabled && (
              <form
                onSubmit={handleAlertSubmit}
                className="bg-surface-elevated border border-border rounded-2xl p-4 space-y-2.5"
                noValidate
              >
                <label
                  htmlFor={previewMode ? 'preview-footer-alert-email' : 'footer-alert-email'}
                  className="flex items-center gap-2 text-sm font-semibold text-text"
                >
                  <Mail className="w-4 h-4 text-primary-text shrink-0" aria-hidden="true" />
                  <span>{t('footer.alert_title')}</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id={previewMode ? 'preview-footer-alert-email' : 'footer-alert-email'}
                    type="email"
                    value={alertEmail}
                    onChange={(e) => setAlertEmail(e.target.value)}
                    placeholder={t('footer.alert_placeholder')}
                    className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-[10px] bg-surface border border-border hover:border-border-strong focus:border-primary focus:outline-none text-sm text-text placeholder:text-placeholder transition-colors"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 rounded-[10px] bg-primary hover:bg-primary-hover text-primary-foreground font-semibold text-sm transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    {t('footer.alert_btn')}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Dynamic Footer Columns */}
          <div
            className={`${
              previewMode ? 'md:col-span-2' : 'lg:col-span-7'
            } grid grid-cols-1 sm:grid-cols-3 gap-6 min-w-0`}
          >
            {visibleColumns.map((col) => {
              const colTitle = resolveLocalizedField(col.title, activeLang);
              const rawLinks = [...(col.links || [])]
                .filter((lnk) => lnk.visible !== false && lnk.url !== '/design-system')
                .sort((a, b) => a.order - b.order);

              // Preserve logged-out safety on Students column while keeping custom public/external links
              const displayLinks =
                !previewMode && !isAuthenticated && col.id === 'students'
                  ? [
                      {
                        id: 'guest-home',
                        label: { en: t('nav.home'), hi: t('nav.home'), bn: t('nav.home') },
                        url: '/',
                        external: false,
                        order: 0,
                        visible: true
                      },
                      {
                        id: 'guest-overview',
                        label: { en: t('nav.overview'), hi: t('nav.overview'), bn: t('nav.overview') },
                        url: '/#scholarships-overview',
                        external: false,
                        order: 1,
                        visible: true
                      },
                      {
                        id: 'guest-login',
                        label: { en: t('nav.signin'), hi: t('nav.signin'), bn: t('nav.signin') },
                        url: '/login',
                        external: false,
                        order: 2,
                        visible: true
                      },
                      {
                        id: 'guest-signup',
                        label: { en: t('nav.signup'), hi: t('nav.signup'), bn: t('nav.signup') },
                        url: '/signup',
                        external: false,
                        order: 3,
                        visible: true
                      },
                      ...rawLinks.filter(
                        (l) => l.external || !PROTECTED_STUDENT_PATHS.has(l.url.split('?')[0])
                      )
                    ]
                  : rawLinks;

              return (
                <div key={col.id} className="space-y-2 min-w-0">
                  {colTitle && (
                    <h2 className="text-sm font-bold text-text pb-1 break-words">{colTitle}</h2>
                  )}
                  <ul className="space-y-0.5 text-sm text-text-muted">
                    {displayLinks.map((lnk) => {
                      const labelText = resolveLocalizedField(lnk.label, activeLang);
                      if (!labelText || !lnk.url) return null;
                      return (
                        <li key={lnk.id}>
                          {lnk.external ? (
                            <a
                              href={lnk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={previewMode ? (e) => e.preventDefault() : undefined}
                              className="min-h-[44px] inline-flex items-center gap-1.5 hover:text-primary-text transition-colors rounded-[10px] break-words"
                            >
                              <span>{labelText}</span>
                              <ExternalLink className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
                            </a>
                          ) : (
                            <Link
                              to={lnk.url}
                              onClick={previewMode ? (e) => e.preventDefault() : undefined}
                              className="min-h-[44px] inline-flex items-center hover:text-primary-text transition-colors rounded-[10px] break-words"
                            >
                              {labelText}
                            </Link>
                          )}
                        </li>
                      );
                    })}

                    {/* Keep small Staff link inside Company column */}
                    {col.id === 'company' && (
                      <li>
                        <Link
                          to="/admin-portal"
                          rel="nofollow"
                          onClick={previewMode ? (e) => e.preventDefault() : undefined}
                          className="min-h-[44px] inline-flex items-center text-text-muted/80 hover:text-primary-text transition-colors rounded-[10px]"
                        >
                          Staff
                        </Link>
                      </li>
                    )}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>

        {/* Data-privacy note & anti-scam warning */}
        {(dpdpNoticeText || scamWarningText) && (
          <div className="bg-surface-elevated border border-border rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs sm:text-sm">
            {dpdpNoticeText && (
              <div className="flex items-start sm:items-center gap-2.5 text-text-muted">
                <ShieldCheck className="w-4 h-4 text-success-text shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <span>{dpdpNoticeText}</span>
              </div>
            )}
            {scamWarningText && (
              <span className="font-medium text-text shrink-0">{scamWarningText}</span>
            )}
          </div>
        )}

        {/* Copyright & Social Links */}
        <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs sm:text-sm text-text-muted">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {(copyrightText || schemeCountText) && (
              <p>
                {copyrightText}
                {copyrightText && schemeCountText ? ' ' : ''}
                {schemeCountText}
              </p>
            )}
            {!hasCompanyColumn && (
              <Link
                to="/admin-portal"
                rel="nofollow"
                onClick={previewMode ? (e) => e.preventDefault() : undefined}
                className="text-text-muted/80 hover:text-primary-text transition-colors"
              >
                Staff
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {socialItems.map((soc) => (
              <a
                key={soc.key}
                href={soc.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={previewMode ? (e) => e.preventDefault() : undefined}
                aria-label={soc.label}
                title={soc.label}
                className="min-h-[40px] px-3 rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong text-text-muted hover:text-primary-text inline-flex items-center gap-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span>{soc.label}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            ))}

            <a
              href="https://scholarships.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              onClick={previewMode ? (e) => e.preventDefault() : undefined}
              aria-label="National Scholarship Portal"
              className="min-w-[44px] min-h-[44px] rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong text-text-muted hover:text-primary-text inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Globe className="w-4 h-4" aria-hidden="true" />
            </a>
            <Link
              to="/help"
              onClick={previewMode ? (e) => e.preventDefault() : undefined}
              aria-label={t('help.title')}
              className="min-w-[44px] min-h-[44px] rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong text-text-muted hover:text-primary-text inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-primary"
            >
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
            </Link>
            {isAuthenticated && !previewMode && (
              <Link
                to="/notifications"
                aria-label={t('nav.notifications')}
                className="min-w-[44px] min-h-[44px] rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong text-text-muted hover:text-primary-text inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Share2 className="w-4 h-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
});
SiteFooter.displayName = 'SiteFooter';
