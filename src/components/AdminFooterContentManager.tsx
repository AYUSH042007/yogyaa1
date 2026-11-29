import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  ExternalLink,
  Globe,
  GripVertical,
  HelpCircle,
  Link2,
  Mail,
  Phone,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { SiteFooter } from './SiteFooter';
import {
  DEFAULT_FAQS,
  DEFAULT_FOOTER_LINKS,
  DEFAULT_SITE_SETTINGS,
  MAX_CONTENT_STRING_LEN,
  cloneDefaults,
  isValidFooterLinkUrl,
  isValidHttpsUrl,
  isValidIndianPhoneStrict,
  isValidOptionalEmail,
  resetFaqsToDefault,
  resetFooterLinksToDefault,
  resetSiteSettingsToDefault,
  resolveLocalizedField,
  saveAllFaqs,
  saveFooterLinks,
  saveSiteSettings,
  stripIndianPhonePrefix,
  subscribeFaqs,
  subscribeFooterLinks,
  subscribeSiteSettings
} from '../services/siteContentService';
import { pushSectionHistoryState, readSectionHistoryParam, useBackCloseOverlay } from '../utils/backNavigation';
import type {
  FaqItem,
  FooterColumnConfig,
  FooterLinkItem,
  FooterLinksConfig,
  LanguageCode,
  LocalizedText,
  SiteSettingsConfig
} from '../types';

type ManagerSubTab = 'contact' | 'links' | 'faqs';

const SUBTABS: { id: ManagerSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'contact', label: 'Contact & Notices', icon: Phone },
  { id: 'links', label: 'Footer Links', icon: Link2 },
  { id: 'faqs', label: 'FAQs', icon: HelpCircle }
];

const LANG_OPTIONS: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English (EN)' },
  { code: 'hi', label: 'हिन्दी (HI)' },
  { code: 'bn', label: 'বাংলা (BN)' }
];

interface ConfirmModalState {
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface AdminFooterContentManagerProps {
  onSaved?: () => Promise<void> | void;
}

export const AdminFooterContentManager: React.FC<AdminFooterContentManagerProps> = ({ onSaved }) => {
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<ManagerSubTab>(() =>
    readSectionHistoryParam<ManagerSubTab>('fcTab', ['contact', 'links', 'faqs'], 'contact')
  );
  const [editLang, setEditLang] = useState<LanguageCode>('en');
  const [previewLang, setPreviewLang] = useState<LanguageCode>('en');

  // Saved baselines (from Firestore onSnapshot)
  const [savedSettings, setSavedSettings] = useState<SiteSettingsConfig>(() => cloneDefaults(DEFAULT_SITE_SETTINGS));
  const [savedLinks, setSavedLinks] = useState<FooterLinksConfig>(() => cloneDefaults(DEFAULT_FOOTER_LINKS));
  const [savedFaqs, setSavedFaqs] = useState<FaqItem[]>(() => cloneDefaults(DEFAULT_FAQS));

  // Draft states
  const [draftSettings, setDraftSettings] = useState<SiteSettingsConfig>(() => cloneDefaults(DEFAULT_SITE_SETTINGS));
  const [draftLinks, setDraftLinks] = useState<FooterLinksConfig>(() => cloneDefaults(DEFAULT_FOOTER_LINKS));
  const [draftFaqs, setDraftFaqs] = useState<FaqItem[]>(() => cloneDefaults(DEFAULT_FAQS));

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [previewFaqOpen, setPreviewFaqOpen] = useState<number | null>(0);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);
  const [pendingTabSwitch, setPendingTabSwitch] = useState<ManagerSubTab | null>(null);

  // Drag states
  const [dragColIdx, setDragColIdx] = useState<number | null>(null);
  const [dragLinkState, setDragLinkState] = useState<{ colIdx: number; linkIdx: number } | null>(null);
  const [dragFaqIdx, setDragFaqIdx] = useState<number | null>(null);

  // Selected column/FAQ expanders
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(null);

  useBackCloseOverlay(Boolean(confirmModal), () => setConfirmModal(null), 'admin-fc-confirm');
  useBackCloseOverlay(Boolean(pendingTabSwitch), () => setPendingTabSwitch(null), 'admin-fc-unsaved');

  const settingsDirty = useMemo(
    () =>
      JSON.stringify({ ...draftSettings, updatedAt: undefined }) !==
      JSON.stringify({ ...savedSettings, updatedAt: undefined }),
    [draftSettings, savedSettings]
  );

  const linksDirty = useMemo(
    () => JSON.stringify(draftLinks.columns) !== JSON.stringify(savedLinks.columns),
    [draftLinks.columns, savedLinks.columns]
  );

  const faqsDirty = useMemo(
    () =>
      JSON.stringify(
        draftFaqs.map(({ id, question, answer, order, visible }) => ({ id, question, answer, order, visible }))
      ) !==
      JSON.stringify(
        savedFaqs.map(({ id, question, answer, order, visible }) => ({ id, question, answer, order, visible }))
      ),
    [draftFaqs, savedFaqs]
  );

  const activeTabDirty =
    subTab === 'contact' ? settingsDirty : subTab === 'links' ? linksDirty : faqsDirty;
  const anyDirty = settingsDirty || linksDirty || faqsDirty;

  // Browser popstate sync for fcTab
  useEffect(() => {
    const onPop = () => {
      setSubTab(readSectionHistoryParam<ManagerSubTab>('fcTab', ['contact', 'links', 'faqs'], 'contact'));
      setValidationError(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Warn before browser refresh/close if there are unsaved changes
  useEffect(() => {
    if (!anyDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [anyDirty]);

  // Live Firestore subscriptions
  useEffect(() => {
    let loadedSettings = false;
    let loadedLinks = false;
    let loadedFaqs = false;
    const markReady = () => {
      if (loadedSettings && loadedLinks && loadedFaqs) {
        setLoadingInitial(false);
      }
    };

    const u1 = subscribeSiteSettings((st) => {
      setSavedSettings(st.data);
      setDraftSettings((prev) => {
        if (!loadedSettings) return cloneDefaults(st.data);
        return prev;
      });
      loadedSettings = true;
      markReady();
    });

    const u2 = subscribeFooterLinks((st) => {
      setSavedLinks(st.data);
      setDraftLinks((prev) => {
        if (!loadedLinks) return cloneDefaults(st.data);
        return prev;
      });
      loadedLinks = true;
      markReady();
    });

    const u3 = subscribeFaqs((st) => {
      setSavedFaqs(st.data);
      setDraftFaqs((prev) => {
        if (!loadedFaqs) {
          const cloned = cloneDefaults(st.data);
          if (cloned[0]) setExpandedFaqId(cloned[0].id);
          return cloned;
        }
        return prev;
      });
      loadedFaqs = true;
      markReady();
    });

    return () => {
      u1();
      u2();
      u3();
    };
  }, []);

  const switchSubTab = (target: ManagerSubTab) => {
    if (target === subTab) return;
    if (activeTabDirty) {
      setPendingTabSwitch(target);
      return;
    }
    setValidationError(null);
    setSubTab(target);
    pushSectionHistoryState('fcTab', target, 'contact');
  };

  // Localized field updater for SiteSettings
  const updateSettingsLocalized = (
    field: 'brandTagline' | 'schemeCountText' | 'officeHours' | 'dpdpNotice' | 'scamWarning' | 'copyrightText',
    value: string
  ) => {
    setValidationError(null);
    setDraftSettings((prev) => ({
      ...prev,
      [field]: {
        ...prev[field],
        [editLang]: value.slice(0, MAX_CONTENT_STRING_LEN)
      }
    }));
  };

  // Validate Contact & Notices
  const validateContactSettings = (): string | null => {
    if (!isValidIndianPhoneStrict(draftSettings.phone)) {
      return 'Primary phone must be a valid 10-digit Indian mobile starting with 6–9 (after removing +91/spaces).';
    }
    if (!isValidIndianPhoneStrict(draftSettings.altPhone)) {
      return 'Alternate phone must be a valid 10-digit Indian mobile starting with 6–9 (after removing +91/spaces).';
    }
    if (!isValidOptionalEmail(draftSettings.email)) {
      return 'Support email must be a valid email address (or left blank).';
    }
    if (draftSettings.whatsapp.trim()) {
      const w = draftSettings.whatsapp.trim();
      if (w.startsWith('http://')) {
        return 'WhatsApp link must start with https:// (or enter a 10-digit Indian mobile number).';
      }
      if (w.startsWith('https://')) {
        if (!isValidHttpsUrl(w)) return 'WhatsApp URL must be a valid https:// link.';
      } else if (!/^[6-9]\d{9}$/.test(stripIndianPhonePrefix(w))) {
        return 'WhatsApp must be a valid 10-digit Indian mobile (starting with 6–9) or an https://wa.me/... URL.';
      }
    }
    const urlChecks: [string, string][] = [
      ['Map link', draftSettings.mapLink],
      ['Instagram URL', draftSettings.social.instagram],
      ['YouTube URL', draftSettings.social.youtube],
      ['Telegram URL', draftSettings.social.telegram],
      ['LinkedIn URL', draftSettings.social.linkedin],
      ['X (Twitter) URL', draftSettings.social.x]
    ];
    for (const [label, val] of urlChecks) {
      if (!isValidHttpsUrl(val)) {
        return `${label} must start with https:// and be a valid URL under ${MAX_CONTENT_STRING_LEN + 1} characters.`;
      }
    }
    if (!draftSettings.brandTagline.en.trim()) {
      return 'English Brand Tagline cannot be empty.';
    }
    return null;
  };

  // Validate Footer Links
  const validateFooterLinks = (): string | null => {
    if (draftLinks.columns.length === 0) {
      return 'At least one footer column is required.';
    }
    for (let i = 0; i < draftLinks.columns.length; i++) {
      const col = draftLinks.columns[i];
      if (!col.title.en.trim()) {
        return `Column #${i + 1} needs an English title.`;
      }
      for (let j = 0; j < col.links.length; j++) {
        const lnk = col.links[j];
        if (!lnk.label.en.trim()) {
          return `Link #${j + 1} in "${col.title.en}" needs an English label.`;
        }
        if (!isValidFooterLinkUrl(lnk.url, lnk.external)) {
          return lnk.external
            ? `External link "${lnk.label.en}" URL must start with https://.`
            : `Internal link "${lnk.label.en}" path must start with /.`;
        }
      }
    }
    return null;
  };

  // Validate FAQs
  const validateFaqs = (): string | null => {
    for (let i = 0; i < draftFaqs.length; i++) {
      const f = draftFaqs[i];
      if (!f.question.en.trim()) {
        return `FAQ #${i + 1} requires an English question.`;
      }
      if (!f.answer.en.trim()) {
        return `FAQ #${i + 1} requires an English answer.`;
      }
      const allStrings = [f.question.en, f.question.hi, f.question.bn, f.answer.en, f.answer.hi, f.answer.bn];
      if (allStrings.some((s) => (s || '').length > MAX_CONTENT_STRING_LEN)) {
        return `FAQ #${i + 1} exceeds the ${MAX_CONTENT_STRING_LEN}-character limit.`;
      }
    }
    return null;
  };

  const handleSaveCurrentTab = async () => {
    setValidationError(null);
    let err: string | null = null;
    if (subTab === 'contact') err = validateContactSettings();
    else if (subTab === 'links') err = validateFooterLinks();
    else err = validateFaqs();

    if (err) {
      setValidationError(err);
      showToast({ variant: 'error', title: 'Validation error', message: err });
      return;
    }

    setSaving(true);
    try {
      if (subTab === 'contact') {
        const saved = await saveSiteSettings(draftSettings, savedSettings);
        setSavedSettings(cloneDefaults(saved));
        setDraftSettings(cloneDefaults(saved));
        showToast({ variant: 'success', title: 'Contact & Notices saved', message: 'Public footer updated live.' });
      } else if (subTab === 'links') {
        const saved = await saveFooterLinks(draftLinks, savedLinks);
        setSavedLinks(cloneDefaults(saved));
        setDraftLinks(cloneDefaults(saved));
        showToast({ variant: 'success', title: 'Footer links saved', message: 'Columns & links updated live.' });
      } else {
        const saved = await saveAllFaqs(draftFaqs, savedFaqs);
        setSavedFaqs(cloneDefaults(saved));
        setDraftFaqs(cloneDefaults(saved));
        showToast({ variant: 'success', title: 'FAQs saved', message: 'Homepage FAQ section updated live.' });
      }
      await onSaved?.();
    } catch (e: any) {
      const msg = e?.message || 'Failed to save changes.';
      setValidationError(msg);
      showToast({ variant: 'error', title: 'Save failed', message: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleResetTab = () => {
    const label =
      subTab === 'contact' ? 'Contact & Notices' : subTab === 'links' ? 'Footer Links' : 'Homepage FAQs';
    setConfirmModal({
      title: `Reset ${label} to default?`,
      body: `This will restore ${label} to Yogya's built-in defaults in Firestore immediately and record an audit log entry.`,
      confirmLabel: 'Reset to Default',
      danger: true,
      onConfirm: async () => {
        setSaving(true);
        try {
          if (subTab === 'contact') {
            const saved = await resetSiteSettingsToDefault(savedSettings);
            setSavedSettings(cloneDefaults(saved));
            setDraftSettings(cloneDefaults(saved));
          } else if (subTab === 'links') {
            const saved = await resetFooterLinksToDefault(savedLinks);
            setSavedLinks(cloneDefaults(saved));
            setDraftLinks(cloneDefaults(saved));
          } else {
            const saved = await resetFaqsToDefault(savedFaqs);
            setSavedFaqs(cloneDefaults(saved));
            setDraftFaqs(cloneDefaults(saved));
          }
          setValidationError(null);
          showToast({ variant: 'success', title: `${label} reset to default` });
          await onSaved?.();
        } catch (e: any) {
          showToast({ variant: 'error', title: 'Reset failed', message: e?.message || 'Could not reset.' });
        } finally {
          setSaving(false);
        }
      }
    });
  };

  // Column & Link mutators
  const addColumn = () => {
    const newCol: FooterColumnConfig = {
      id: `col-${Date.now()}`,
      title: { en: 'New Column', hi: '', bn: '' },
      order: draftLinks.columns.length,
      visible: true,
      links: []
    };
    setDraftLinks((prev) => ({
      ...prev,
      columns: [...prev.columns, newCol]
    }));
  };

  const moveColumn = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftLinks.columns.length) return;
    setDraftLinks((prev) => {
      const cols = [...prev.columns];
      const [moved] = cols.splice(idx, 1);
      cols.splice(target, 0, moved);
      return {
        ...prev,
        columns: cols.map((c, i) => ({ ...c, order: i }))
      };
    });
  };

  const reorderColumns = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    setDraftLinks((prev) => {
      const cols = [...prev.columns];
      const [moved] = cols.splice(fromIdx, 1);
      cols.splice(toIdx, 0, moved);
      return {
        ...prev,
        columns: cols.map((c, i) => ({ ...c, order: i }))
      };
    });
  };

  const deleteColumn = (colIdx: number) => {
    const col = draftLinks.columns[colIdx];
    setConfirmModal({
      title: `Delete column "${col.title.en || 'Untitled'}"?`,
      body: `This will remove the column and its ${col.links.length} link(s) from your draft. Click Save Changes to publish.`,
      confirmLabel: 'Delete Column',
      danger: true,
      onConfirm: () => {
        setDraftLinks((prev) => ({
          ...prev,
          columns: prev.columns
            .filter((_, i) => i !== colIdx)
            .map((c, i) => ({ ...c, order: i }))
        }));
      }
    });
  };

  const addLinkToColumn = (colIdx: number) => {
    setDraftLinks((prev) => {
      const cols = prev.columns.map((c, idx) => {
        if (idx !== colIdx) return c;
        const nextLink: FooterLinkItem = {
          id: `lnk-${Date.now()}`,
          label: { en: 'New Link', hi: '', bn: '' },
          url: '/',
          external: false,
          order: c.links.length,
          visible: true
        };
        return { ...c, links: [...c.links, nextLink] };
      });
      return { ...prev, columns: cols };
    });
  };

  const moveLink = (colIdx: number, linkIdx: number, dir: -1 | 1) => {
    setDraftLinks((prev) => {
      const cols = prev.columns.map((c, idx) => {
        if (idx !== colIdx) return c;
        const target = linkIdx + dir;
        if (target < 0 || target >= c.links.length) return c;
        const links = [...c.links];
        const [moved] = links.splice(linkIdx, 1);
        links.splice(target, 0, moved);
        return { ...c, links: links.map((l, i) => ({ ...l, order: i })) };
      });
      return { ...prev, columns: cols };
    });
  };

  const reorderLinks = (colIdx: number, fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    setDraftLinks((prev) => {
      const cols = prev.columns.map((c, idx) => {
        if (idx !== colIdx) return c;
        const links = [...c.links];
        const [moved] = links.splice(fromIdx, 1);
        links.splice(toIdx, 0, moved);
        return { ...c, links: links.map((l, i) => ({ ...l, order: i })) };
      });
      return { ...prev, columns: cols };
    });
  };

  const deleteLink = (colIdx: number, linkIdx: number) => {
    const lnk = draftLinks.columns[colIdx]?.links[linkIdx];
    setConfirmModal({
      title: `Delete link "${lnk?.label?.en || 'Untitled'}"?`,
      body: 'Remove this link from the footer draft? Save Changes to publish live.',
      confirmLabel: 'Delete Link',
      danger: true,
      onConfirm: () => {
        setDraftLinks((prev) => ({
          ...prev,
          columns: prev.columns.map((c, cIdx) =>
            cIdx === colIdx
              ? {
                  ...c,
                  links: c.links.filter((_, lIdx) => lIdx !== linkIdx).map((l, i) => ({ ...l, order: i }))
                }
              : c
          )
        }));
      }
    });
  };

  // FAQ mutators
  const addFaq = () => {
    const newId = `faq-${Date.now()}`;
    const item: FaqItem = {
      id: newId,
      question: { en: '', hi: '', bn: '' },
      answer: { en: '', hi: '', bn: '' },
      order: draftFaqs.length,
      visible: true
    };
    setDraftFaqs((prev) => [...prev, item]);
    setExpandedFaqId(newId);
  };

  const moveFaq = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftFaqs.length) return;
    setDraftFaqs((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next.map((f, i) => ({ ...f, order: i }));
    });
  };

  const reorderFaqs = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    setDraftFaqs((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next.map((f, i) => ({ ...f, order: i }));
    });
  };

  const deleteFaq = (idx: number) => {
    const item = draftFaqs[idx];
    setConfirmModal({
      title: `Delete FAQ "${item?.question?.en || `#${idx + 1}`}"?`,
      body: 'This will remove the FAQ item from your draft. Click Save Changes to update the live homepage.',
      confirmLabel: 'Delete FAQ',
      danger: true,
      onConfirm: () => {
        setDraftFaqs((prev) => prev.filter((_, i) => i !== idx).map((f, i) => ({ ...f, order: i })));
      }
    });
  };

  if (loadingInitial) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        <div className="h-80 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5 min-w-0">
      {/* Header & Sub-tab Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Footer &amp; Content Manager</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Update footer contact details, links, legal notices, and homepage FAQs live without redeploying.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetTab}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to default</span>
            </button>
            <button
              type="button"
              onClick={handleSaveCurrentTab}
              disabled={saving || !activeTabDirty}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </div>

        {/* 3 Sub-Tabs + Editing Language Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            {SUBTABS.map((tItem) => {
              const Icon = tItem.icon;
              const isActive = subTab === tItem.id;
              const tabHasUnsaved =
                (tItem.id === 'contact' && settingsDirty) ||
                (tItem.id === 'links' && linksDirty) ||
                (tItem.id === 'faqs' && faqsDirty);
              return (
                <button
                  key={tItem.id}
                  type="button"
                  onClick={() => switchSubTab(tItem.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tItem.label}</span>
                  {tabHasUnsaved && (
                    <span
                      title="Unsaved changes"
                      className="w-2 h-2 rounded-full bg-amber-500 inline-block"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
              Edit Language:
            </span>
            {LANG_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => {
                  setEditLang(opt.code);
                  setPreviewLang(opt.code);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                  editLang === opt.code
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {opt.code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Unsaved Changes Warning */}
        {activeTabDirty && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>You have unsaved changes in this tab. Visitors will not see them until you click Save Changes.</span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (subTab === 'contact') setDraftSettings(cloneDefaults(savedSettings));
                else if (subTab === 'links') setDraftLinks(cloneDefaults(savedLinks));
                else setDraftFaqs(cloneDefaults(savedFaqs));
                setValidationError(null);
              }}
              className="text-xs font-bold underline cursor-pointer"
            >
              Discard Changes
            </button>
          </div>
        )}

        {validationError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{validationError}</span>
          </div>
        )}
      </div>

      {/* Form + Side-by-Side Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: FORM */}
        <div className="xl:col-span-6 space-y-4 min-w-0">
          {subTab === 'contact' && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-5 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                  Translatable Text ({LANG_OPTIONS.find((l) => l.code === editLang)?.label})
                </h3>
                <span className="text-[11px] text-slate-500">
                  Empty HI/BN automatically falls back to EN
                </span>
              </div>

              {(
                [
                  { key: 'brandTagline', label: 'Brand Tagline', required: true },
                  { key: 'schemeCountText', label: 'Scheme Count Text (e.g. 103+ Verified Schemes)', required: false },
                  { key: 'officeHours', label: 'Office Hours (hidden if blank)', required: false },
                  { key: 'dpdpNotice', label: 'DPDP Privacy Notice', required: false },
                  { key: 'scamWarning', label: 'Anti-Scam Warning', required: false },
                  { key: 'copyrightText', label: 'Copyright Line (e.g. © 2026 Yogya.)', required: false }
                ] as const
              ).map(({ key, label, required }) => {
                const locObj = draftSettings[key] as LocalizedText;
                const val = locObj?.[editLang] || '';
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        {label} {required && editLang === 'en' ? '*' : ''}
                      </label>
                      <span className="font-mono text-[10px] text-slate-400">
                        {val.length}/{MAX_CONTENT_STRING_LEN}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={val}
                      maxLength={MAX_CONTENT_STRING_LEN}
                      placeholder={editLang !== 'en' ? `Fallback (EN): ${locObj?.en || '—'}` : 'Leave empty to hide'}
                      onChange={(e) => updateSettingsLocalized(key, e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                );
              })}

              <h3 className="font-bold text-slate-900 dark:text-white text-sm border-b border-slate-100 dark:border-slate-800 pb-2 pt-2">
                Contact &amp; Social URLs (Not Translated)
              </h3>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300">Office Address (leave empty to hide)</label>
                <textarea
                  rows={2}
                  maxLength={MAX_CONTENT_STRING_LEN}
                  value={draftSettings.address}
                  onChange={(e) => setDraftSettings((p) => ({ ...p, address: e.target.value }))}
                  placeholder="e.g., Salt Lake Sector V, Kolkata 700091"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">
                    Primary Phone (tel:)
                  </label>
                  <input
                    type="tel"
                    value={draftSettings.phone}
                    onChange={(e) => setDraftSettings((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="9876543210 or +91 9876543210"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">
                    Alternate Phone (tel:)
                  </label>
                  <input
                    type="tel"
                    value={draftSettings.altPhone}
                    onChange={(e) => setDraftSettings((p) => ({ ...p, altPhone: e.target.value }))}
                    placeholder="Optional second helpline"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Support Email (mailto:)</label>
                  <input
                    type="email"
                    value={draftSettings.email}
                    onChange={(e) => setDraftSettings((p) => ({ ...p, email: e.target.value }))}
                    placeholder="support@example.org"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">WhatsApp (10-digit or https://)</label>
                  <input
                    type="text"
                    value={draftSettings.whatsapp}
                    onChange={(e) => setDraftSettings((p) => ({ ...p, whatsapp: e.target.value }))}
                    placeholder="9876543210 or https://wa.me/91..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300">Map Link (https://)</label>
                <input
                  type="url"
                  value={draftSettings.mapLink}
                  onChange={(e) => setDraftSettings((p) => ({ ...p, mapLink: e.target.value }))}
                  placeholder="https://maps.google.com/..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    ['instagram', 'Instagram URL (https://)'],
                    ['youtube', 'YouTube URL (https://)'],
                    ['telegram', 'Telegram URL (https://)'],
                    ['linkedin', 'LinkedIn URL (https://)'],
                    ['x', 'X (Twitter) URL (https://)']
                  ] as const
                ).map(([sKey, sLabel]) => (
                  <div key={sKey} className="space-y-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">{sLabel}</label>
                    <input
                      type="url"
                      value={draftSettings.social[sKey]}
                      onChange={(e) =>
                        setDraftSettings((p) => ({
                          ...p,
                          social: { ...p.social, [sKey]: e.target.value }
                        }))
                      }
                      placeholder="https://..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                ))}
              </div>

              <label className="flex items-center gap-2.5 pt-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draftSettings.newsletterEnabled}
                  onChange={(e) => setDraftSettings((p) => ({ ...p, newsletterEnabled: e.target.checked }))}
                  className="w-4 h-4 rounded accent-indigo-600"
                />
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Show deadline alert email signup box in footer
                </span>
              </label>
            </div>
          )}

          {subTab === 'links' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Drag handles or use Up/Down arrows to reorder columns and links. Editing in <strong>{editLang.toUpperCase()}</strong>.
                </p>
                <button
                  type="button"
                  onClick={addColumn}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Column</span>
                </button>
              </div>

              {draftLinks.columns.map((col, colIdx) => (
                <div
                  key={col.id}
                  draggable
                  onDragStart={() => setDragColIdx(colIdx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragColIdx !== null) {
                      reorderColumns(dragColIdx, colIdx);
                      setDragColIdx(null);
                    }
                  }}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <GripVertical className="w-4 h-4 text-slate-400 cursor-grab shrink-0" />
                    <input
                      type="text"
                      value={col.title[editLang] || ''}
                      maxLength={MAX_CONTENT_STRING_LEN}
                      placeholder={editLang !== 'en' ? `EN: ${col.title.en}` : 'Column Title'}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftLinks((prev) => ({
                          ...prev,
                          columns: prev.columns.map((c, idx) =>
                            idx === colIdx ? { ...c, title: { ...c.title, [editLang]: val } } : c
                          )
                        }));
                      }}
                      className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                    />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveColumn(colIdx, -1)}
                        disabled={colIdx === 0}
                        title="Move column up"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveColumn(colIdx, 1)}
                        disabled={colIdx === draftLinks.columns.length - 1}
                        title="Move column down"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftLinks((prev) => ({
                            ...prev,
                            columns: prev.columns.map((c, idx) =>
                              idx === colIdx ? { ...c, visible: !c.visible } : c
                            )
                          }))
                        }
                        title={col.visible ? 'Hide column' : 'Show column'}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        {col.visible ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteColumn(colIdx)}
                        title="Delete column"
                        className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Links within column */}
                  <div className="space-y-2">
                    {col.links.map((lnk, linkIdx) => (
                      <div
                        key={lnk.id}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDragLinkState({ colIdx, linkIdx });
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onDrop={(e) => {
                          e.stopPropagation();
                          if (dragLinkState && dragLinkState.colIdx === colIdx) {
                            reorderLinks(colIdx, dragLinkState.linkIdx, linkIdx);
                          }
                          setDragLinkState(null);
                        }}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 cursor-grab shrink-0" />
                          <input
                            type="text"
                            value={lnk.label[editLang] || ''}
                            maxLength={MAX_CONTENT_STRING_LEN}
                            placeholder={editLang !== 'en' ? `EN: ${lnk.label.en}` : 'Link Label'}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftLinks((prev) => ({
                                ...prev,
                                columns: prev.columns.map((c, cI) =>
                                  cI === colIdx
                                    ? {
                                        ...c,
                                        links: c.links.map((l, lI) =>
                                          lI === linkIdx ? { ...l, label: { ...l.label, [editLang]: val } } : l
                                        )
                                      }
                                    : c
                                )
                              }));
                            }}
                            className="flex-1 min-w-[130px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                          />
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveLink(colIdx, linkIdx, -1)}
                              disabled={linkIdx === 0}
                              className="p-1 rounded border border-slate-200 dark:border-slate-600 disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveLink(colIdx, linkIdx, 1)}
                              disabled={linkIdx === col.links.length - 1}
                              className="p-1 rounded border border-slate-200 dark:border-slate-600 disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDraftLinks((prev) => ({
                                  ...prev,
                                  columns: prev.columns.map((c, cI) =>
                                    cI === colIdx
                                      ? {
                                          ...c,
                                          links: c.links.map((l, lI) =>
                                            lI === linkIdx ? { ...l, visible: !l.visible } : l
                                          )
                                        }
                                      : c
                                  )
                                }))
                              }
                              className="p-1 rounded border border-slate-200 dark:border-slate-600 cursor-pointer"
                            >
                              {lnk.visible ? (
                                <Eye className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <EyeOff className="w-3 h-3 text-slate-400" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteLink(colIdx, linkIdx)}
                              className="p-1 rounded border border-rose-200 dark:border-rose-700 text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pl-5">
                          <input
                            type="text"
                            value={lnk.url}
                            maxLength={MAX_CONTENT_STRING_LEN}
                            placeholder={lnk.external ? 'https://...' : '/path'}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftLinks((prev) => ({
                                ...prev,
                                columns: prev.columns.map((c, cI) =>
                                  cI === colIdx
                                    ? {
                                        ...c,
                                        links: c.links.map((l, lI) => (lI === linkIdx ? { ...l, url: val } : l))
                                      }
                                    : c
                                )
                              }));
                            }}
                            className="flex-1 min-w-[160px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono text-[11px] text-slate-800 dark:text-slate-200"
                          />
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={lnk.external}
                              onChange={(e) => {
                                const ext = e.target.checked;
                                setDraftLinks((prev) => ({
                                  ...prev,
                                  columns: prev.columns.map((c, cI) =>
                                    cI === colIdx
                                      ? {
                                          ...c,
                                          links: c.links.map((l, lI) =>
                                            lI === linkIdx ? { ...l, external: ext } : l
                                          )
                                        }
                                      : c
                                  )
                                }));
                              }}
                              className="rounded accent-indigo-600"
                            />
                            <span>External (https://)</span>
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => addLinkToColumn(colIdx)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Link</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {subTab === 'faqs' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage homepage FAQ items in EN / HI / BN ({MAX_CONTENT_STRING_LEN} chars max).
                </p>
                <button
                  type="button"
                  onClick={addFaq}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add FAQ</span>
                </button>
              </div>

              {draftFaqs.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
                  No FAQs configured yet. Click &ldquo;Add FAQ&rdquo; or &ldquo;Reset to default&rdquo;.
                </div>
              ) : (
                draftFaqs.map((faq, idx) => {
                  const isExpanded = expandedFaqId === faq.id;
                  const qVal = faq.question[editLang] || '';
                  const aVal = faq.answer[editLang] || '';
                  return (
                    <div
                      key={faq.id}
                      draggable
                      onDragStart={() => setDragFaqIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragFaqIdx !== null) {
                          reorderFaqs(dragFaqIdx, idx);
                          setDragFaqIdx(null);
                        }
                      }}
                      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedFaqId(isExpanded ? null : faq.id)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                          <span className="font-mono text-[11px] text-slate-400 shrink-0">#{idx + 1}</span>
                          <span className="font-bold text-slate-900 dark:text-white truncate">
                            {resolveLocalizedField(faq.question, editLang) || '(Untitled FAQ)'}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveFaq(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveFaq(idx, 1)}
                            disabled={idx === draftFaqs.length - 1}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftFaqs((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, visible: !item.visible } : item))
                              )
                            }
                            title={faq.visible ? 'Hide FAQ' : 'Show FAQ'}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                          >
                            {faq.visible ? (
                              <Eye className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteFaq(idx)}
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <label className="font-semibold text-slate-700 dark:text-slate-300">
                                Question ({editLang.toUpperCase()}) {editLang === 'en' ? '*' : ''}
                              </label>
                              <span className="font-mono text-[10px] text-slate-400">
                                {qVal.length}/{MAX_CONTENT_STRING_LEN}
                              </span>
                            </div>
                            <input
                              type="text"
                              maxLength={MAX_CONTENT_STRING_LEN}
                              value={qVal}
                              placeholder={editLang !== 'en' ? `EN: ${faq.question.en}` : 'Enter question...'}
                              onChange={(e) => {
                                const val = e.target.value.slice(0, MAX_CONTENT_STRING_LEN);
                                setDraftFaqs((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, question: { ...item.question, [editLang]: val } } : item
                                  )
                                );
                              }}
                              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <label className="font-semibold text-slate-700 dark:text-slate-300">
                                Answer ({editLang.toUpperCase()}) — plain text / line breaks {editLang === 'en' ? '*' : ''}
                              </label>
                              <span className="font-mono text-[10px] text-slate-400">
                                {aVal.length}/{MAX_CONTENT_STRING_LEN}
                              </span>
                            </div>
                            <textarea
                              rows={4}
                              maxLength={MAX_CONTENT_STRING_LEN}
                              value={aVal}
                              placeholder={editLang !== 'en' ? `EN: ${faq.answer.en}` : 'Enter answer...'}
                              onChange={(e) => {
                                const val = e.target.value.slice(0, MAX_CONTENT_STRING_LEN);
                                setDraftFaqs((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, answer: { ...item.answer, [editLang]: val } } : item
                                  )
                                );
                              }}
                              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: LIVE PREVIEW */}
        <div className="xl:col-span-6 space-y-3 min-w-0 xl:sticky xl:top-20">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Live Preview ({subTab === 'faqs' ? 'Homepage FAQs' : 'Public Footer'})</span>
              </div>
              <div className="flex items-center gap-1">
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setPreviewLang(opt.code)}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                      previewLang === opt.code
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {opt.code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {subTab === 'faqs' ? (
              <div className="p-4 rounded-xl bg-surface border border-border space-y-2.5">
                {draftFaqs.filter((f) => f.visible !== false).length === 0 ? (
                  <p className="text-xs text-text-muted text-center py-6">
                    All FAQ items are currently hidden.
                  </p>
                ) : (
                  draftFaqs
                    .filter((f) => f.visible !== false)
                    .map((faq, idx) => {
                      const qText = resolveLocalizedField(faq.question, previewLang) || '(Empty question)';
                      const aText = resolveLocalizedField(faq.answer, previewLang) || '(Empty answer)';
                      const isOpen = previewFaqOpen === idx;
                      return (
                        <div
                          key={faq.id}
                          className="bg-background rounded-xl border border-border overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewFaqOpen(isOpen ? null : idx)}
                            className="w-full flex items-center justify-between gap-3 p-3.5 text-left font-bold text-sm text-text cursor-pointer"
                          >
                            <span className="break-words min-w-0">{qText}</span>
                            <ChevronDown
                              className={`w-4 h-4 text-text-muted shrink-0 transition-transform ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {isOpen && (
                            <div className="px-3.5 pb-3.5 pt-2.5 border-t border-border text-xs sm:text-sm text-text-muted whitespace-pre-line break-words">
                              {aText}
                            </div>
                          )}
                        </div>
                      );
                    })
                )}
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl">
                <SiteFooter
                  previewMode
                  overrideSettings={draftSettings}
                  overrideFooterLinks={draftLinks}
                  overrideLang={previewLang}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confirm Delete / Reset Modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl">
            <h4 className="text-base font-bold text-slate-900 dark:text-white">{confirmModal.title}</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{confirmModal.body}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmModal.onConfirm;
                  setConfirmModal(null);
                  await fn();
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer ${
                  confirmModal.danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {confirmModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved-Changes Tab Switch Warning Modal */}
      {pendingTabSwitch && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl">
            <h4 className="text-base font-bold text-slate-900 dark:text-white">Unsaved changes</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              You have unsaved edits in the current tab. Stay to save them, or switch anyway (your draft in this tab will remain until you reload, or click Discard).
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingTabSwitch(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Stay Here
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingTabSwitch;
                  setPendingTabSwitch(null);
                  setValidationError(null);
                  setSubTab(target);
                  pushSectionHistoryState('fcTab', target, 'contact');
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                Switch Tab
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
