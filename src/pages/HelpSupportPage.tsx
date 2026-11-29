import React, { useState, useEffect } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  HelpCircle,
  CheckCircle2,
  Send,
  ShieldCheck,
  Search,
  Copy,
  Clock,
  MessageSquare
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { UIButton, UIInput } from '../components/UIKit';
import { submitGrievance, trackGrievance } from '../services/grievanceService';
import { GrievanceStatusDoc } from '../types';
import { pushSectionHistoryState, readSectionHistoryParam } from '../utils/backNavigation';

const HELP_FAQS = [
  {
    q: 'How does Yogya check my scholarship eligibility?',
    a: 'Yogya compares your education level, latest percentage or CGPA, state of domicile, social category, and annual household income against verified rules from official Central, State, and CSR trust portals.'
  },
  {
    q: 'How does ID Verification work?',
    a: 'Inside your Profile (Step 6), upload a clear image or PDF of your Government ID, College ID, or School ID. Once Yogya staff verify it, a Verified badge appears next to your account.'
  },
  {
    q: 'Why does a scheme show "CHECK DETAILS" instead of "ELIGIBLE"?',
    a: 'One or more required fields (like Class 10 marks, income, or entrance exam rank) are missing from your profile. Complete those fields to get a clear YES or NO result.'
  },
  {
    q: 'How do I track my Grievance ticket?',
    a: 'Save the unique ticket ID (YG-YYYY-XXXXXX) shown after submitting your grievance, then open the Track Grievance tab with your Ticket ID and Email address.'
  }
];

export const HelpSupportPage: React.FC = () => {
  const { user } = useApp();
  const { t } = useI18n();
  const { showToast } = useToast();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const initialTab: 'submit' | 'track' =
    location.pathname === '/track-grievance' || searchParams.get('ticketId')
      ? 'track'
      : readSectionHistoryParam<'submit' | 'track'>('tab', ['submit', 'track'], 'submit');

  const [activeTab, setActiveTab] = useState<'submit' | 'track'>(initialTab);
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const selectHelpTab = (next: 'submit' | 'track') => {
    setActiveTab(next);
    pushSectionHistoryState('tab', next, 'submit');
  };

  // Grievance submit state
  const [name, setName] = useState(user?.fullName || user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || user?.mobile || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdTicketId, setCreatedTicketId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState('');

  // Track grievance state
  const [trackTicketId, setTrackTicketId] = useState(searchParams.get('ticketId') || '');
  const [trackEmail, setTrackEmail] = useState(user?.email || '');
  const [tracking, setTracking] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackedDoc, setTrackedDoc] = useState<GrievanceStatusDoc | null>(null);

  useEffect(() => {
    if (location.pathname === '/track-grievance') {
      setActiveTab('track');
    } else {
      setActiveTab(
        searchParams.get('ticketId')
          ? 'track'
          : readSectionHistoryParam<'submit' | 'track'>('tab', ['submit', 'track'], 'submit')
      );
    }
  }, [location.pathname, searchParams]);

  useEffect(() => {
    const onPop = () => {
      if (window.location.pathname === '/track-grievance') {
        setActiveTab('track');
      } else {
        setActiveTab(readSectionHistoryParam<'submit' | 'track'>('tab', ['submit', 'track'], 'submit'));
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (user) {
      setName((p) => p || user.fullName || user.name || '');
      setEmail((p) => p || user.email || '');
      setPhone((p) => p || user.phone || user.mobile || '');
      setTrackEmail((p) => p || user.email || '');
    }
  }, [user?.id]);

  const handleSubmitGrievance = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);
    try {
      const res = await submitGrievance({ name, email, phone, subject, message });
      if (!res.success || !res.ticketId) {
        setSubmitError(res.error || 'Could not submit grievance.');
        return;
      }
      setCreatedTicketId(res.ticketId);
      setTrackTicketId(res.ticketId);
      setTrackEmail(email.trim().toLowerCase());
      setSubject('');
      setMessage('');
      showToast({
        variant: 'success',
        title: `Ticket ${res.ticketId} created`,
        message: 'Save your Ticket ID to check staff replies anytime.'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackGrievance = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackedDoc(null);
    setTracking(true);
    try {
      const res = await trackGrievance(trackTicketId, trackEmail);
      if (!res.found || !res.record) {
        setTrackError(res.error || 'Ticket not found.');
        return;
      }
      setTrackedDoc(res.record);
    } finally {
      setTracking(false);
    }
  };

  const handleCopyTicket = () => {
    if (!createdTicketId) return;
    navigator.clipboard?.writeText(createdTicketId).catch(() => undefined);
    showToast({ variant: 'info', title: 'Ticket ID copied' });
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12 space-y-8">
      <div className="space-y-2 border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-text flex items-center gap-2.5">
          <HelpCircle className="w-6 h-6 text-primary-text" aria-hidden="true" />
          <span>{t('help.title')} & Grievance Box</span>
        </h1>
        <p className="text-sm sm:text-base text-text-muted">{t('help.sub')}</p>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => selectHelpTab('submit')}
          className={`min-h-[44px] px-4 rounded-[10px] border text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            activeTab === 'submit'
              ? 'bg-primary text-primary-foreground border-primary'
              : 'bg-surface border-border text-text-muted hover:text-text'
          }`}
        >
          <Send className="w-4 h-4" />
          <span>Submit Grievance</span>
        </button>
        <button
          type="button"
          onClick={() => selectHelpTab('track')}
          className={`min-h-[44px] px-4 rounded-[10px] border text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            activeTab === 'track'
              ? 'bg-primary text-primary-foreground border-primary'
              : 'bg-surface border-border text-text-muted hover:text-text'
          }`}
        >
          <Search className="w-4 h-4" />
          <span>{t('help.track_grievance')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Grievance / Track Box */}
        <section className="lg:col-span-7 rounded-2xl bg-surface border border-border p-5 sm:p-6 space-y-5">
          {activeTab === 'submit' ? (
            <>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-text">Submit a Grievance</h2>
                <p className="text-xs sm:text-sm text-text-muted">
                  Report eligibility rule issues, broken official links, ID review delays, or account help. You will receive a unique tracking ID (`YG-YYYY-XXXXXX`).
                </p>
              </div>

              {createdTicketId && (
                <div className="p-4 rounded-2xl bg-success-soft border border-success-border text-success-text space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-bold text-sm">Grievance Submitted Successfully</div>
                      <p className="text-xs opacity-90">Keep this Ticket ID and your email to track staff replies:</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-surface border border-success-border">
                    <span className="font-mono font-extrabold text-base text-text tracking-wide">
                      {createdTicketId}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyTicket}
                        className="min-h-[36px] px-3 rounded-lg border border-border bg-surface-elevated text-xs font-bold text-text inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => selectHelpTab('track')}
                        className="min-h-[36px] px-3 rounded-lg bg-primary text-primary-foreground text-xs font-bold cursor-pointer"
                      >
                        Track status
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-[10px] bg-danger-soft border border-danger-border text-danger-text text-xs sm:text-sm font-semibold"
                >
                  {submitError}
                </div>
              )}

              <form onSubmit={handleSubmitGrievance} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <UIInput
                    label="Full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Ananya Roy"
                    required
                  />
                  <UIInput
                    label="Indian mobile number"
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile (6-9...)"
                    required
                  />
                </div>
                <UIInput
                  label="Email address"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  required
                />
                <UIInput
                  label="Subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., SVMCM eligibility mismatch or ID verification"
                  required
                />
                <div className="space-y-1.5">
                  <label htmlFor="help-message" className="block text-sm font-semibold text-text">
                    Message
                  </label>
                  <textarea
                    id="help-message"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Explain your issue with scheme name or details..."
                    required
                    className="w-full p-3.5 rounded-[10px] border border-border bg-surface-elevated text-text placeholder:text-placeholder text-sm focus:outline-hidden focus:ring-2 focus:ring-focus-ring"
                  />
                </div>

                <UIButton type="submit" variant="gold" fullWidth size="lg" disabled={submitting}>
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? 'Submitting...' : 'Submit Grievance'}</span>
                </UIButton>
              </form>
            </>
          ) : (
            <>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-text">{t('help.track_grievance')}</h2>
                <p className="text-xs sm:text-sm text-text-muted">
                  Enter your Grievance Ticket ID (`YG-YYYY-XXXXXX`) and the email address used during submission.
                </p>
              </div>

              {trackError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-[10px] bg-danger-soft border border-danger-border text-danger-text text-xs sm:text-sm font-semibold"
                >
                  {trackError}
                </div>
              )}

              <form onSubmit={handleTrackGrievance} className="space-y-4">
                <UIInput
                  label="Grievance Ticket ID"
                  value={trackTicketId}
                  onChange={(e) => setTrackTicketId(e.target.value.toUpperCase())}
                  placeholder="YG-2026-XXXXXX"
                  required
                />
                <UIInput
                  label="Email address"
                  type="email"
                  value={trackEmail}
                  onChange={(e) => setTrackEmail(e.target.value)}
                  placeholder="student@example.com"
                  required
                />
                <UIButton type="submit" variant="gold" fullWidth size="lg" disabled={tracking}>
                  <Search className="w-4 h-4" />
                  <span>{tracking ? 'Checking status...' : 'Check Grievance Status'}</span>
                </UIButton>
              </form>

              {trackedDoc && (
                <div className="p-4 rounded-2xl bg-surface-elevated border border-border space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                    <span className="font-mono font-bold text-sm text-text">{trackedDoc.ticketId}</span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                        trackedDoc.status === 'Resolved'
                          ? 'bg-success-soft text-success-text border-success-border'
                          : trackedDoc.status === 'In progress'
                          ? 'bg-warning-soft text-warning-text border-warning-border'
                          : 'bg-info-soft text-info-text border-info-border'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{trackedDoc.status}</span>
                    </span>
                  </div>

                  <div>
                    <div className="text-xs text-text-muted">Subject</div>
                    <div className="text-sm font-bold text-text">{trackedDoc.subject}</div>
                  </div>

                  <div className="p-3 rounded-xl bg-surface border border-border space-y-1">
                    <div className="text-xs font-bold text-primary-text flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Latest Staff Reply</span>
                    </div>
                    <p className="text-xs sm:text-sm text-text break-words">
                      {trackedDoc.latestReply
                        ? trackedDoc.latestReply
                        : 'No staff reply yet. Our team reviews tickets in order of receipt.'}
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          <p className="text-xs text-text-muted flex items-center gap-1.5 pt-2 border-t border-border">
            <ShieldCheck className="w-4 h-4 text-success-text shrink-0" aria-hidden="true" />
            <span>Private ticket tracking secured by email verification</span>
          </p>
        </section>

        {/* FAQ Accordion */}
        <section aria-labelledby="help-faq-heading" className="lg:col-span-5 space-y-3">
          <h2 id="help-faq-heading" className="text-lg font-bold text-text mb-2">
            Frequently Asked Questions
          </h2>
          {HELP_FAQS.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={idx} className="rounded-2xl bg-surface border border-border overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full min-h-[52px] flex items-center justify-between gap-3 p-4 text-left font-bold text-sm text-text hover:bg-surface-elevated transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-text-muted shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-border text-xs sm:text-sm text-text-muted leading-relaxed">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
};
