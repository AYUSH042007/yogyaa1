import React, { useState } from 'react';
import {
  Image as ImageIcon,
  AlertTriangle,
  ShieldCheck,
  Eye,
  X,
  Upload,
  Info,
  Trash2,
  Download,
  RefreshCw,
  FileCheck2,
  MessageSquareWarning
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { STANDARD_DOCUMENTS, DocumentDefinition } from '../services/dataService';
import { PrivacyNotice } from '../components/DisclaimerBanner';
import { useI18n } from '../context/LanguageContext';
import { formatNumber } from '../services/i18n';
import { useBackCloseOverlay } from '../utils/backNavigation';

export const DocumentsPage: React.FC = () => {
  const {
    checklist,
    uploadedDocs,
    uploadDocument,
    deleteUploadedDocument,
    toggleDocument,
    documentCompletionPercentage
  } = useApp();
  const { t } = useI18n();
  const { showToast } = useToast();

  const [filterMode, setFilterMode] = useState<'all' | 'ready' | 'pending'>('all');
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [activePreviewDoc, setActivePreviewDoc] = useState<{
    name: string;
    fileName?: string;
    sizeBytes?: number;
    url: string;
    staffNote?: string;
  } | null>(null);

  useBackCloseOverlay(Boolean(activePreviewDoc), () => setActivePreviewDoc(null), 'doc-preview');

  const readyCount = STANDARD_DOCUMENTS.filter((doc) => checklist[doc.id]?.hasDocument).length;

  const handleFileChange = async (
    docId: string,
    docName: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyDocId(docId);
    try {
      const rec = await uploadDocument(docId, docName, file);
      showToast({
        variant: 'success',
        title: 'Document saved',
        message: `Converted to ${Math.max(1, Math.round(rec.sizeBytes / 1024))} KB JPEG and synced to your vault.`
      });
    } catch (err: any) {
      showToast({
        variant: 'error',
        title: 'Upload failed',
        message: err?.message || 'Could not process or upload this file.'
      });
    } finally {
      setBusyDocId(null);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    setBusyDocId(docId);
    try {
      await deleteUploadedDocument(docId);
      showToast({ variant: 'info', title: 'Document deleted from vault' });
    } catch (err: any) {
      showToast({
        variant: 'error',
        title: 'Delete failed',
        message: err?.message || 'Could not remove document.'
      });
    } finally {
      setBusyDocId(null);
    }
  };

  const filteredDocs = STANDARD_DOCUMENTS.filter((doc) => {
    const isReady = !!checklist[doc.id]?.hasDocument;
    if (filterMode === 'ready') return isReady;
    if (filterMode === 'pending') return !isReady;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 space-y-6 pb-24 lg:pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-text">{t('docs.title')}</h1>
          <p className="text-xs sm:text-sm text-text-muted mt-1">
            Upload PDF, JPG, JPEG, or PNG files (≤ 2 MB) — Yogya compresses them without cropping to a ≤ 200–250 KB JPEG shared securely with staff.{' '}
            <Link to="/profile#profile-documents" className="text-primary-text font-semibold underline hover:opacity-80">
              Also accessible in Profile
            </Link>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <PrivacyNotice />
        </div>
      </div>

      {/* Progress & Readiness Overview Bar */}
      <div className="bg-surface rounded-2xl border border-border p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 flex-1">
          <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
            <span className="text-text-muted">
              {t('docs.readiness')}{' '}
              <strong className="text-text">
                {t('docs.ready_of', { ready: readyCount, total: STANDARD_DOCUMENTS.length })}
              </strong>{' '}
              ({formatNumber(documentCompletionPercentage)}%)
            </span>
          </div>
          <div className="w-full bg-surface-subtle h-2.5 rounded-full overflow-hidden">
            <div
              className="bg-primary h-full rounded-full transition-all duration-300"
              style={{ width: `${documentCompletionPercentage}%` }}
            />
          </div>
        </div>

        {/* Filter buttons */}
        <div className="flex items-center bg-surface-subtle border border-border p-1 rounded-[10px] self-start sm:self-auto gap-1 flex-wrap">
          {[
            { id: 'all', label: t('docs.all'), count: STANDARD_DOCUMENTS.length },
            { id: 'ready', label: t('docs.ready'), count: readyCount },
            { id: 'pending', label: t('docs.pending'), count: STANDARD_DOCUMENTS.length - readyCount }
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setFilterMode(m.id as any)}
              className={`min-h-[40px] py-1.5 px-3 rounded-[10px] text-xs font-semibold transition-colors cursor-pointer ${
                filterMode === m.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              {m.label} ({formatNumber(m.count)})
            </button>
          ))}
        </div>
      </div>

      {/* Crucial Income Certificate Warning Callout */}
      <div className="p-4 rounded-2xl bg-warning-soft border border-warning-border">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-[10px] bg-surface/60 text-warning-text shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1 text-xs sm:text-sm text-warning-text">
            <h3 className="font-bold">{t('docs.crucial_title')}</h3>
            <p className="leading-relaxed">{t('docs.crucial_body')}</p>
          </div>
        </div>
      </div>

      {/* Documents Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredDocs.map((doc: DocumentDefinition) => {
          const docState = checklist[doc.id];
          const uploaded = uploadedDocs[doc.id];
          const isReady = !!docState?.hasDocument || !!uploaded;
          const previewUrl = uploaded?.jpegDataUrl || docState?.previewUrl;
          const sizeBytes = uploaded?.sizeBytes || docState?.sizeBytes;
          const fileName = uploaded?.fileName || docState?.fileName;
          const isBusy = busyDocId === doc.id;

          const localizedName = t(`doc.${doc.id}.name`) || doc.name;
          const localizedDesc = t(`doc.${doc.id}.desc`) || doc.description;
          const localizedWarn = doc.warning ? t(`doc.${doc.id}.warn`) || doc.warning : '';

          return (
            <div
              key={doc.id}
              className={`flex flex-col justify-between p-5 rounded-2xl border transition-colors ${
                isReady
                  ? 'bg-surface border-success-border'
                  : 'bg-surface border-border hover:border-border-strong'
              }`}
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-3 mb-2">
                  <h3 className="font-bold text-sm sm:text-base text-text leading-snug">
                    {localizedName}
                  </h3>

                  <label className="flex items-center gap-1.5 min-h-[40px] cursor-pointer shrink-0 select-none">
                    <input
                      type="checkbox"
                      checked={isReady}
                      onChange={(e) => toggleDocument(doc.id, e.target.checked)}
                      className="w-5 h-5 rounded accent-primary focus:ring-focus-ring border-border-strong"
                    />
                    <span className={`text-xs font-bold ${isReady ? 'text-success-text' : 'text-text-muted'}`}>
                      {isReady ? t('docs.ready') : t('docs.pending')}
                    </span>
                  </label>
                </div>

                <p className="text-xs text-text-muted leading-relaxed mb-3">{localizedDesc}</p>

                {localizedWarn && (
                  <div className="p-2.5 rounded-[10px] bg-warning-soft border border-warning-border text-[11px] text-warning-text mb-3 flex items-start gap-1.5">
                    <Info className="w-3.5 h-3.5 text-warning-text shrink-0 mt-0.5" />
                    <span>{localizedWarn}</span>
                  </div>
                )}

                {uploaded && (
                  <div className="p-2.5 rounded-[10px] bg-surface-elevated border border-border mb-3 flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-text flex items-center gap-1.5 min-w-0">
                      <FileCheck2 className="w-3.5 h-3.5 text-success-text shrink-0" />
                      <span className="truncate">{fileName || 'document.jpg'}</span>
                    </span>
                    {sizeBytes ? (
                      <span className="font-mono text-text-muted shrink-0">
                        {Math.max(1, Math.round(sizeBytes / 1024))} KB
                      </span>
                    ) : null}
                  </div>
                )}

                {uploaded?.staffNote && (
                  <div className="p-2.5 rounded-[10px] bg-warning-soft border border-warning-border text-[11px] text-warning-text mb-3 space-y-0.5">
                    <div className="font-bold flex items-center gap-1.5">
                      <MessageSquareWarning className="w-3.5 h-3.5 shrink-0" />
                      <span>Message from Staff</span>
                    </div>
                    <p className="leading-relaxed break-words">{uploaded.staffNote}</p>
                  </div>
                )}
              </div>

              {/* Persisted JPEG Vault Controls */}
              <div className="pt-3 border-t border-border mt-auto flex items-center justify-between gap-2 text-xs">
                {previewUrl ? (
                  <div className="flex items-center gap-1.5 w-full">
                    <button
                      type="button"
                      onClick={() =>
                        setActivePreviewDoc({
                          name: localizedName,
                          fileName,
                          sizeBytes,
                          url: previewUrl,
                          staffNote: uploaded?.staffNote
                        })
                      }
                      className="flex-1 min-h-[42px] py-2 px-2.5 rounded-[10px] bg-surface-subtle hover:bg-surface-elevated text-text font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-4 h-4 text-primary-text" />
                      <span>View</span>
                    </button>

                    <label
                      title="Replace with PDF, JPG, JPEG, or PNG (≤ 2 MB)"
                      className="min-h-[42px] px-2.5 rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong text-text font-semibold flex items-center justify-center gap-1 cursor-pointer shrink-0"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                      <span>{isBusy ? 'Saving...' : 'Replace'}</span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                        disabled={isBusy}
                        className="sr-only"
                        onChange={(e) => handleFileChange(doc.id, localizedName, e)}
                      />
                    </label>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteDoc(doc.id)}
                      className="min-w-[42px] min-h-[42px] p-2 rounded-[10px] text-text-muted hover:text-danger-text hover:bg-danger-soft flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      aria-label="Delete uploaded document"
                      title="Delete uploaded document"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-[10px] border border-dashed border-border-strong hover:border-focus-ring hover:bg-surface-subtle text-text-muted hover:text-text cursor-pointer transition-colors text-center">
                    <Upload className="w-4 h-4 text-text-muted" />
                    <span className="font-semibold text-xs">
                      {isBusy ? 'Compressing to ≤250KB JPEG...' : 'Upload PDF, JPG, or PNG (≤ 2 MB)'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      disabled={isBusy}
                      className="sr-only"
                      onChange={(e) => handleFileChange(doc.id, localizedName, e)}
                    />
                  </label>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Preview Modal */}
      {activePreviewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay">
          <div className="bg-surface-elevated rounded-2xl p-5 max-w-lg w-full border border-border space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border gap-2">
              <div className="flex items-center gap-2 font-bold text-sm text-text min-w-0">
                <ImageIcon className="w-4 h-4 text-primary-text shrink-0" />
                <span className="truncate">{activePreviewDoc.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setActivePreviewDoc(null)}
                aria-label="Close preview"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-text-muted hover:text-text hover:bg-surface cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative rounded-2xl overflow-hidden bg-surface-subtle max-h-[60vh] flex items-center justify-center">
              <img
                src={activePreviewDoc.url}
                alt={activePreviewDoc.name}
                className="max-h-[60vh] w-auto object-contain"
              />
            </div>

            {activePreviewDoc.staffNote && (
              <div className="p-3 rounded-xl bg-warning-soft border border-warning-border text-xs text-warning-text space-y-0.5">
                <div className="font-bold flex items-center gap-1.5">
                  <MessageSquareWarning className="w-4 h-4 shrink-0" />
                  <span>Message from Staff</span>
                </div>
                <p className="break-words">{activePreviewDoc.staffNote}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <div className="text-text-muted flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-success-text shrink-0" />
                <span>
                  Stored privately in your vault
                  {activePreviewDoc.sizeBytes
                    ? ` (${Math.max(1, Math.round(activePreviewDoc.sizeBytes / 1024))} KB JPEG)`
                    : ''}
                </span>
              </div>
              <a
                href={activePreviewDoc.url}
                download={`${activePreviewDoc.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`}
                className="min-h-[38px] px-3 rounded-[10px] bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download JPEG</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
