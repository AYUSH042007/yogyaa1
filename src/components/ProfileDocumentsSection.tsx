import React, { useMemo, useState } from 'react';
import {
  Upload,
  Eye,
  Trash2,
  RefreshCw,
  Download,
  X,
  FileCheck2,
  FolderOpen,
  MessageSquareWarning,
  Plus,
  Image as ImageIcon,
  ShieldCheck,
  BadgeCheck,
  Clock
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { STANDARD_DOCUMENTS } from '../services/dataService';
import { UploadedDocumentRecord } from '../types';
import { useI18n } from '../context/LanguageContext';
import { useBackCloseOverlay } from '../utils/backNavigation';

const ACCEPTED_FILE_INPUT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

interface DisplayDocEntry {
  id: string;
  name: string;
  description?: string;
  isCustom: boolean;
  uploaded?: UploadedDocumentRecord;
}

export const ProfileDocumentsSection: React.FC = () => {
  const {
    user,
    uploadedDocs,
    uploadDocument,
    deleteUploadedDocument,
    submitIdVerification,
    idVerificationStatus,
    isIdVerified
  } = useApp();
  const { t } = useI18n();
  const { showToast } = useToast();

  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'uploaded' | 'missing'>('all');
  const [customTitle, setCustomTitle] = useState('');
  const [customUploading, setCustomUploading] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<UploadedDocumentRecord | null>(null);

  useBackCloseOverlay(Boolean(previewDoc), () => setPreviewDoc(null), 'profile-doc-preview');

  const standardIds = useMemo(() => new Set(STANDARD_DOCUMENTS.map((d) => d.id)), []);

  const allEntries: DisplayDocEntry[] = useMemo(() => {
    const standardList: DisplayDocEntry[] = STANDARD_DOCUMENTS.map((d) => ({
      id: d.id,
      name: t(`doc.${d.id}.name`) || d.name,
      description: t(`doc.${d.id}.desc`) || d.description,
      isCustom: false,
      uploaded: uploadedDocs[d.id]
    }));

    const customList: DisplayDocEntry[] = Object.values(uploadedDocs)
      .filter((docRec) => !standardIds.has(docRec.docId))
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
      .map((docRec) => ({
        id: docRec.docId,
        name: docRec.docName || 'Additional Document',
        isCustom: true,
        uploaded: docRec
      }));

    return [...customList, ...standardList];
  }, [uploadedDocs, standardIds, t]);

  const docsWithStaffFeedback = useMemo(
    () =>
      Object.values(uploadedDocs).filter(
        (d) => typeof d.staffNote === 'string' && d.staffNote.trim().length > 0
      ),
    [uploadedDocs]
  );

  const uploadedCount = Object.keys(uploadedDocs).length;
  const standardUploadedCount = STANDARD_DOCUMENTS.filter((d) => Boolean(uploadedDocs[d.id])).length;

  const filteredEntries = useMemo(() => {
    if (filterMode === 'uploaded') return allEntries.filter((e) => Boolean(e.uploaded));
    if (filterMode === 'missing') return allEntries.filter((e) => !e.uploaded);
    return allEntries;
  }, [allEntries, filterMode]);

  const handleUploadFile = async (
    docId: string,
    docName: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusyDocId(docId);
    try {
      if (docId === 'id-proof') {
        const preferredType =
          uploadedDocs['id-proof']?.idType || user?.idVerification?.idType || 'government_id';
        await submitIdVerification(preferredType, file);
        showToast({
          variant: 'success',
          title: 'ID submitted for verification',
          message: 'Your ID was converted without cropping to JPEG (≤ 250 KB) and queued for admin verification.'
        });
      } else {
        const saved = await uploadDocument(docId, docName, file);
        showToast({
          variant: 'success',
          title: 'Document uploaded',
          message: `"${saved.fileName}" converted without cropping to ${Math.max(
            1,
            Math.round(saved.sizeBytes / 1024)
          )} KB JPEG.`
        });
      }
    } catch (err: any) {
      showToast({
        variant: 'error',
        title: 'Upload rejected',
        message: err?.message || 'Only PDF, JPG, JPEG, or PNG files up to 2 MB are allowed.'
      });
    } finally {
      setBusyDocId(null);
    }
  };

  const handleCustomUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const cleanLabel =
      customTitle.trim().slice(0, 100) ||
      file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 100) ||
      'Other Document';
    const slug = cleanLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    const docId = `custom-${slug || 'doc'}-${Date.now().toString(36)}`;

    setCustomUploading(true);
    try {
      const saved = await uploadDocument(docId, cleanLabel, file);
      setCustomTitle('');
      showToast({
        variant: 'success',
        title: 'Document added',
        message: `"${saved.fileName}" compressed to ${Math.max(
          1,
          Math.round(saved.sizeBytes / 1024)
        )} KB JPEG.`
      });
    } catch (err: any) {
      showToast({
        variant: 'error',
        title: 'Upload failed',
        message: err?.message || 'Only PDF, JPG, JPEG, or PNG files up to 2 MB are allowed.'
      });
    } finally {
      setCustomUploading(false);
    }
  };

  const handleDelete = async (docId: string, docName: string) => {
    setBusyDocId(docId);
    try {
      await deleteUploadedDocument(docId);
      if (previewDoc?.docId === docId) setPreviewDoc(null);
      showToast({
        variant: 'info',
        title: 'Document removed',
        message: `${docName} deleted from your profile.`
      });
    } catch (err: any) {
      showToast({
        variant: 'error',
        title: 'Could not delete',
        message: err?.message || 'Please try again.'
      });
    } finally {
      setBusyDocId(null);
    }
  };

  return (
    <section
      id="profile-documents"
      aria-labelledby="profile-documents-heading"
      className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 pb-10 space-y-5 scroll-mt-20"
    >
      <div className="bg-surface border border-border rounded-2xl p-5 sm:p-7 space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-border pb-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-primary-text shrink-0" aria-hidden="true" />
              <h2
                id="profile-documents-heading"
                className="font-display font-bold text-lg sm:text-xl text-text"
              >
                My Documents
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
              Upload scholarship documents here in your profile. Accepted formats:{' '}
              <strong className="text-text">PDF, JPG, JPEG, or PNG (max 2 MB)</strong>. Every file is
              automatically converted <strong className="text-text">without cropping</strong> into a
              <strong className="text-text"> ≤ 200–250 KB JPEG</strong> and shared securely with Yogya staff.
            </p>
          </div>

          <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-1 bg-surface-elevated border border-border rounded-xl px-3.5 py-2.5">
            <span className="text-[11px] font-semibold text-text-muted">Uploaded</span>
            <span className="font-mono font-bold text-sm sm:text-base text-primary-text tabular-nums">
              {uploadedCount} {uploadedCount === 1 ? 'file' : 'files'} ({standardUploadedCount}/
              {STANDARD_DOCUMENTS.length} standard)
            </span>
          </div>
        </div>

        {/* Staff Feedback Alert Banner */}
        {docsWithStaffFeedback.length > 0 && (
          <div className="p-4 rounded-2xl bg-warning-soft border border-warning-border space-y-2.5">
            <div className="flex items-center gap-2 text-warning-text font-bold text-xs sm:text-sm">
              <MessageSquareWarning className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Message from Staff ({docsWithStaffFeedback.length}{' '}
                {docsWithStaffFeedback.length === 1 ? 'document' : 'documents'})
              </span>
            </div>
            <div className="space-y-2">
              {docsWithStaffFeedback.map((docItem) => (
                <div
                  key={docItem.docId}
                  className="p-3 rounded-xl bg-surface border border-warning-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold text-text truncate">
                      {docItem.docName}{' '}
                      <span className="font-normal text-text-muted">({docItem.fileName})</span>
                    </div>
                    <p className="text-warning-text font-medium break-words">
                      &ldquo;{docItem.staffNote}&rdquo;
                    </p>
                  </div>
                  <label className="min-h-[38px] px-3 py-1.5 rounded-[10px] bg-action hover:bg-action-hover text-action-fg font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${busyDocId === docItem.docId ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {busyDocId === docItem.docId ? 'Uploading...' : 'Upload Clearer Copy'}
                    </span>
                    <input
                      type="file"
                      accept={ACCEPTED_FILE_INPUT}
                      disabled={busyDocId === docItem.docId}
                      onChange={(e) => handleUploadFile(docItem.docId, docItem.docName, e)}
                      className="sr-only"
                    />
                  </label>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Custom Document Quick Uploader */}
        <div className="p-4 rounded-2xl bg-surface-elevated border border-border flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          <div className="flex-1 space-y-1">
            <label htmlFor="custom-doc-name" className="block text-xs font-bold text-text">
              Upload Another Document (Optional Name)
            </label>
            <input
              id="custom-doc-name"
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              maxLength={100}
              placeholder="e.g., Hostel Fee Receipt, Disability UDID, Rank Card"
              className="w-full min-h-[42px] px-3.5 rounded-[10px] bg-surface border border-border focus:border-primary focus:outline-none text-xs sm:text-sm text-text"
            />
          </div>
          <label className="min-h-[42px] px-4 py-2 rounded-[10px] bg-primary hover:bg-primary-hover text-primary-foreground font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer shrink-0">
            <Plus className="w-4 h-4" />
            <span>{customUploading ? 'Compressing to JPEG...' : 'Upload PDF / Image'}</span>
            <input
              type="file"
              accept={ACCEPTED_FILE_INPUT}
              disabled={customUploading}
              onChange={handleCustomUpload}
              className="sr-only"
            />
          </label>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-[10px] bg-surface-subtle border border-border text-xs">
            {(
              [
                { id: 'all', label: `All (${allEntries.length})` },
                { id: 'uploaded', label: `Uploaded (${uploadedCount})` },
                { id: 'missing', label: `Not Uploaded (${allEntries.length - uploadedCount})` }
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`min-h-[36px] px-3 py-1 rounded-[8px] font-semibold cursor-pointer transition-colors ${
                  filterMode === tab.id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-[11px] text-text-muted">
            PDF / JPG / JPEG / PNG ≤ 2 MB → JPEG ≤ 250 KB (no cropping)
          </span>
        </div>

        {/* Document Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredEntries.map((entry) => {
            const uploaded = entry.uploaded;
            const isBusy = busyDocId === entry.id;
            const hasStaffNote = Boolean(uploaded?.staffNote?.trim());

            return (
              <div
                key={entry.id}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-colors ${
                  hasStaffNote
                    ? 'bg-surface border-warning-border'
                    : uploaded
                    ? 'bg-surface border-success-border'
                    : 'bg-surface-elevated border-border'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-xs sm:text-sm text-text leading-snug">
                      {entry.name}
                    </h3>
                    {entry.id === 'id-proof' ? (
                      isIdVerified ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-soft border border-success-border text-success-text text-[10px] font-bold shrink-0">
                          <BadgeCheck className="w-3 h-3" />
                          <span>Verified Account</span>
                        </span>
                      ) : idVerificationStatus === 'Pending' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-soft border border-warning-border text-warning-text text-[10px] font-bold shrink-0">
                          <Clock className="w-3 h-3" />
                          <span>Pending Admin Review</span>
                        </span>
                      ) : idVerificationStatus === 'Rejected' ? (
                        <span className="px-2 py-0.5 rounded-full bg-danger-soft border border-danger-border text-danger-text text-[10px] font-bold shrink-0">
                          Re-upload Needed
                        </span>
                      ) : uploaded ? (
                        <span className="px-2 py-0.5 rounded-full bg-success-soft border border-success-border text-success-text text-[10px] font-bold shrink-0">
                          Uploaded
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-surface-subtle border border-border text-text-muted text-[10px] font-semibold shrink-0">
                          Required for Badge
                        </span>
                      )
                    ) : uploaded ? (
                      <span className="px-2 py-0.5 rounded-full bg-success-soft border border-success-border text-success-text text-[10px] font-bold shrink-0">
                        Uploaded
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-surface-subtle border border-border text-text-muted text-[10px] font-semibold shrink-0">
                        Not uploaded
                      </span>
                    )}
                  </div>

                  {entry.description && (
                    <p className="text-[11px] text-text-muted leading-relaxed line-clamp-2">
                      {entry.description}
                    </p>
                  )}

                  {uploaded && (
                    <div className="p-2.5 rounded-xl bg-surface-subtle border border-border flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(uploaded)}
                        className="w-12 h-12 rounded-lg border border-border bg-white overflow-hidden shrink-0 cursor-pointer"
                        title="Preview full JPEG"
                      >
                        <img
                          src={uploaded.jpegDataUrl}
                          alt={entry.name}
                          className="w-full h-full object-contain"
                        />
                      </button>
                      <div className="min-w-0 flex-1 space-y-0.5 text-[11px]">
                        <div className="font-semibold text-text flex items-center gap-1 min-w-0">
                          <FileCheck2 className="w-3.5 h-3.5 text-success-text shrink-0" />
                          <span className="truncate">{uploaded.fileName}</span>
                        </div>
                        <div className="font-mono text-text-muted">
                          {Math.max(1, Math.round(uploaded.sizeBytes / 1024))} KB JPEG ·{' '}
                          {uploaded.width}×{uploaded.height}
                        </div>
                      </div>
                    </div>
                  )}

                  {hasStaffNote && uploaded?.staffNote && (
                    <div className="p-2.5 rounded-xl bg-warning-soft border border-warning-border text-[11px] text-warning-text space-y-0.5">
                      <div className="font-bold flex items-center gap-1">
                        <MessageSquareWarning className="w-3.5 h-3.5 shrink-0" />
                        <span>Message from Staff</span>
                      </div>
                      <p className="break-words leading-relaxed">{uploaded.staffNote}</p>
                    </div>
                  )}
                </div>

                {/* Action Row */}
                <div className="pt-2 border-t border-border flex items-center gap-2 text-xs">
                  {uploaded ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(uploaded)}
                        className="flex-1 min-h-[38px] px-2.5 rounded-[10px] bg-surface-subtle hover:bg-surface-elevated border border-border text-text font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-primary-text" />
                        <span>View</span>
                      </button>

                      <label className="min-h-[38px] px-3 rounded-[10px] border border-border bg-surface-elevated hover:border-border-strong text-text font-semibold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0">
                        <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                        <span>{isBusy ? 'Saving...' : 'Replace'}</span>
                        <input
                          type="file"
                          accept={ACCEPTED_FILE_INPUT}
                          disabled={isBusy}
                          onChange={(e) => handleUploadFile(entry.id, entry.name, e)}
                          className="sr-only"
                        />
                      </label>

                      {entry.id !== 'id-proof' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(entry.id, entry.name)}
                          aria-label={`Delete ${entry.name}`}
                          title={`Delete ${entry.name}`}
                          className="min-w-[38px] min-h-[38px] p-2 rounded-[10px] text-text-muted hover:text-danger-text hover:bg-danger-soft inline-flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </>
                  ) : (
                    <label className="flex-1 min-h-[42px] px-3 py-2 rounded-[10px] border border-dashed border-border-strong hover:border-primary hover:bg-surface-subtle text-text-muted hover:text-text font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                      <Upload className="w-4 h-4 shrink-0" />
                      <span>
                        {isBusy
                          ? 'Compressing without cropping...'
                          : 'Upload PDF, JPG, or PNG (≤ 2 MB)'}
                      </span>
                      <input
                        type="file"
                        accept={ACCEPTED_FILE_INPUT}
                        disabled={isBusy}
                        onChange={(e) => handleUploadFile(entry.id, entry.name, e)}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay">
          <div className="bg-surface-elevated rounded-2xl p-5 max-w-xl w-full border border-border space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border gap-2">
              <div className="flex items-center gap-2 font-bold text-sm text-text min-w-0">
                <ImageIcon className="w-4 h-4 text-primary-text shrink-0" />
                <span className="truncate">{previewDoc.docName}</span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="Close preview"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[10px] text-text-muted hover:text-text hover:bg-surface cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-surface-subtle max-h-[60vh] flex items-center justify-center p-2">
              <img
                src={previewDoc.jpegDataUrl}
                alt={previewDoc.docName}
                className="max-h-[56vh] w-auto object-contain rounded-lg bg-white"
              />
            </div>

            {previewDoc.staffNote && (
              <div className="p-3 rounded-xl bg-warning-soft border border-warning-border text-xs text-warning-text space-y-0.5">
                <div className="font-bold">Message from Staff</div>
                <p className="break-words">{previewDoc.staffNote}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <div className="text-text-muted flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-success-text shrink-0" />
                <span>
                  {previewDoc.fileName} ({Math.max(1, Math.round(previewDoc.sizeBytes / 1024))} KB
                  JPEG · {previewDoc.width}×{previewDoc.height})
                </span>
              </div>
              <a
                href={previewDoc.jpegDataUrl}
                download={`${previewDoc.docName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`}
                className="min-h-[38px] px-3 rounded-[10px] bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download JPEG</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
