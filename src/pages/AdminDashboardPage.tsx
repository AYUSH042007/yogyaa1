import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  Activity,
  Settings,
  Plus,
  Search,
  Edit3,
  Copy,
  EyeOff,
  Eye,
  Trash2,
  RotateCcw,
  LogOut,
  Sun,
  Moon,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  CalendarClock,
  Menu,
  X,
  Database,
  KeyRound,
  ChevronDown,
  ChevronRight,
  FileCheck2,
  MessageSquareWarning,
  Send,
  FileText,
  Maximize2,
  Download,
  RefreshCw
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from '../services/firebase';
import { useApp } from '../context/AppContext';
import {
  MAX_ADMINS,
  AdminDashboardSnapshot,
  StudentUploadedDocumentEntry,
  adminChangePassword,
  duplicateAdminScholarship,
  fetchAdminDashboardData,
  fetchAllStudentDocumentsForAdmin,
  fetchStudentDocumentsForAdmin,
  parseAmountValue,
  replyAndUpdateGrievance,
  restoreScholarship,
  seedStarterDirectoryToFirestore,
  sendStaffDocumentFeedback,
  reviewStudentIdVerification,
  softDeleteScholarship,
  toggleScholarshipVisibility
} from '../services/adminService';
import { AdminScholarshipEditor } from '../components/AdminScholarshipEditor';
import { AdminFooterContentManager } from '../components/AdminFooterContentManager';
import { MostSearchedCategoriesWidget } from '../components/MostSearchedCategoriesWidget';
import {
  pushSectionHistoryState,
  readSectionHistoryParam,
  useBackCloseOverlay
} from '../utils/backNavigation';
import {
  ActivityLogEntry,
  AdminRecord,
  GrievanceStatus,
  GrievanceTicket,
  Scholarship,
  UploadedDocumentRecord,
  UserDocument
} from '../types';

type AdminTab =
  | 'overview'
  | 'scholarships'
  | 'students'
  | 'documents'
  | 'grievances'
  | 'logs'
  | 'settings'
  | 'footer-content';
const ADMIN_TABS: readonly AdminTab[] = [
  'overview',
  'scholarships',
  'students',
  'documents',
  'grievances',
  'logs',
  'settings',
  'footer-content'
];
type SortKey = 'deadline' | 'amount' | 'name' | 'status';

function formatTimestamp(ts: any): string {
  if (!ts) return '—';
  try {
    const date = ts?.toDate ? ts.toDate() : new Date(ts);
    if (isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('en-IN-u-nu-latn', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  } catch {
    return '—';
  }
}

export const AdminDashboardPage: React.FC<{ adminDoc: AdminRecord }> = ({ adminDoc }) => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useApp();

  const [activeTab, setActiveTab] = useState<AdminTab>(() =>
    readSectionHistoryParam<AdminTab>('tab', ADMIN_TABS, 'overview')
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<AdminDashboardSnapshot>({
    scholarships: [],
    students: [],
    admins: [],
    activityLogs: [],
    searchQueries: [],
    grievances: [],
    firestoreScholarshipCount: 0
  });
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Scholarship editor mode
  const [editingTarget, setEditingTarget] = useState<Scholarship | null | 'new'>(null);

  // Scholarships filters & sort
  const [scholSearch, setScholSearch] = useState('');
  const [scholStatusFilter, setScholStatusFilter] = useState<'active' | 'Published' | 'Draft' | 'Closed' | 'trash'>('active');
  const [scholProviderFilter, setScholProviderFilter] = useState<string>('ALL');
  const [scholSort, setScholSort] = useState<SortKey>('deadline');

  // Confirm Soft Delete Modal
  const [deleteTarget, setDeleteTarget] = useState<Scholarship | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Students Filters & Read-only Viewer + Account ID Verification
  const [studentSearch, setStudentSearch] = useState('');
  const [studentStatusFilter, setStudentStatusFilter] = useState<
    'all' | 'id_pending' | 'id_verified' | 'complete' | 'incomplete'
  >('all');
  const [selectedStudent, setSelectedStudent] = useState<UserDocument | null>(null);
  const [studentDocs, setStudentDocs] = useState<UploadedDocumentRecord[]>([]);
  const [studentDocsLoading, setStudentDocsLoading] = useState(false);
  const [idRejectionReason, setIdRejectionReason] = useState('');
  const [idReviewSaving, setIdReviewSaving] = useState(false);
  const [lightboxDoc, setLightboxDoc] = useState<UploadedDocumentRecord | null>(null);

  // Student Documents Tab & Staff Feedback (No accept/reject)
  const [allStudentDocs, setAllStudentDocs] = useState<StudentUploadedDocumentEntry[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docFilter, setDocFilter] = useState<'all' | 'with_note' | 'no_note'>('all');
  const [docSearch, setDocSearch] = useState('');
  const [feedbackTarget, setFeedbackTarget] = useState<{
    uid: string;
    studentName: string;
    studentEmail: string;
    doc: UploadedDocumentRecord;
  } | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackSaving, setFeedbackSaving] = useState(false);

  // Grievances Tab
  const [grievFilter, setGrievFilter] = useState<'ALL' | GrievanceStatus>('ALL');
  const [grievSearch, setGrievSearch] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<GrievanceTicket | null>(null);
  const [replyStatus, setReplyStatus] = useState<GrievanceStatus>('In progress');
  const [replyMessage, setReplyMessage] = useState('');
  const [replySaving, setReplySaving] = useState(false);

  // Activity Log Filters & Expanded Diff
  const [logActionFilter, setLogActionFilter] = useState<string>('ALL');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Settings: Password Change
  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const selectAdminTab = useCallback((nextTab: AdminTab) => {
    setEditingTarget(null);
    setActiveTab(nextTab);
    pushSectionHistoryState('tab', nextTab, 'overview');
  }, []);

  useEffect(() => {
    const onPop = () => {
      setActiveTab(readSectionHistoryParam<AdminTab>('tab', ADMIN_TABS, 'overview'));
      setEditingTarget(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useBackCloseOverlay(mobileNavOpen, () => setMobileNavOpen(false), 'admin-drawer');
  useBackCloseOverlay(Boolean(deleteTarget), () => setDeleteTarget(null), 'admin-delete');
  useBackCloseOverlay(Boolean(selectedStudent), () => setSelectedStudent(null), 'admin-student');
  useBackCloseOverlay(Boolean(feedbackTarget), () => setFeedbackTarget(null), 'admin-doc-feedback');
  useBackCloseOverlay(Boolean(selectedTicket), () => setSelectedTicket(null), 'admin-ticket');
  useBackCloseOverlay(Boolean(lightboxDoc), () => setLightboxDoc(null), 'admin-lightbox');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminDashboardData();
      setSnapshot(data);
      setDocsLoading(true);
      fetchAllStudentDocumentsForAdmin(data.students)
        .then((docs) => setAllStudentDocs(docs))
        .catch(() => {})
        .finally(() => setDocsLoading(false));
    } catch (err: any) {
      setBannerMsg({
        type: 'error',
        text: err?.message || 'Failed to load admin data from Firestore.'
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeScholarships = useMemo(
    () => snapshot.scholarships.filter((s) => !s.isDeleted),
    [snapshot.scholarships]
  );

  const deletedScholarships = useMemo(
    () => snapshot.scholarships.filter((s) => !!s.isDeleted),
    [snapshot.scholarships]
  );

  const closingSoonScholarships = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    return activeScholarships
      .filter((s) => {
        if (!s.deadline || s.publishStatus !== 'Published') return false;
        const d = new Date(s.deadline).getTime();
        if (isNaN(d)) return false;
        return d >= now && d - now <= sevenDaysMs;
      })
      .sort((a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime());
  }, [activeScholarships]);

  const filteredScholarships = useMemo(() => {
    const base =
      scholStatusFilter === 'trash'
        ? deletedScholarships
        : scholStatusFilter === 'active'
        ? activeScholarships
        : activeScholarships.filter((s) => (s.publishStatus || 'Published') === scholStatusFilter);

    const searched = base.filter((s) => {
      if (scholProviderFilter !== 'ALL' && s.provider !== scholProviderFilter) return false;
      if (scholSearch.trim()) {
        const q = scholSearch.toLowerCase().trim();
        return (
          s.name.toLowerCase().includes(q) ||
          s.provider.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...searched].sort((a, b) => {
      if (scholSort === 'name') return a.name.localeCompare(b.name);
      if (scholSort === 'status') return (a.publishStatus || 'Published').localeCompare(b.publishStatus || 'Published');
      if (scholSort === 'amount') {
        const amtA = a.amountValue || parseAmountValue(a.amount);
        const amtB = b.amountValue || parseAmountValue(b.amount);
        return amtB - amtA;
      }
      // deadline ascending
      const timeA = a.deadline ? new Date(a.deadline).getTime() : Number.MAX_SAFE_INTEGER;
      const timeB = b.deadline ? new Date(b.deadline).getTime() : Number.MAX_SAFE_INTEGER;
      return timeA - timeB;
    });
  }, [activeScholarships, deletedScholarships, scholStatusFilter, scholProviderFilter, scholSearch, scholSort]);

  const filteredStudents = useMemo(() => {
    return snapshot.students.filter((st) => {
      const vStatus = st.idVerification?.status || 'Unsubmitted';
      if (studentStatusFilter === 'id_pending' && vStatus !== 'Pending') return false;
      if (studentStatusFilter === 'id_verified' && vStatus !== 'Verified') return false;
      if (studentStatusFilter === 'complete' && !st.profileComplete) return false;
      if (studentStatusFilter === 'incomplete' && st.profileComplete) return false;
      if (studentSearch.trim()) {
        const q = studentSearch.toLowerCase().trim();
        return (
          (st.fullName || '').toLowerCase().includes(q) ||
          (st.email || '').toLowerCase().includes(q) ||
          (st.domicileState || '').toLowerCase().includes(q) ||
          (st.category || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [snapshot.students, studentStatusFilter, studentSearch]);

  const filteredLogs = useMemo(() => {
    return snapshot.activityLogs.filter((l) => {
      if (logActionFilter !== 'ALL' && l.action !== logActionFilter) return false;
      return true;
    });
  }, [snapshot.activityLogs, logActionFilter]);

  const studentDocCounts = useMemo(() => {
    const counts = new Map<string, number>();
    allStudentDocs.forEach((entry) => {
      counts.set(entry.student.uid, (counts.get(entry.student.uid) || 0) + 1);
    });
    return counts;
  }, [allStudentDocs]);

  const filteredStudentDocs = useMemo(() => {
    return allStudentDocs.filter(({ student, doc: docItem }) => {
      const hasNote = Boolean(docItem.staffNote && docItem.staffNote.trim().length > 0);
      if (docFilter === 'with_note' && !hasNote) return false;
      if (docFilter === 'no_note' && hasNote) return false;
      if (docSearch.trim()) {
        const q = docSearch.toLowerCase().trim();
        return (
          (student.fullName || '').toLowerCase().includes(q) ||
          (student.email || '').toLowerCase().includes(q) ||
          (docItem.docName || '').toLowerCase().includes(q) ||
          (docItem.fileName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allStudentDocs, docFilter, docSearch]);

  const filteredGrievances = useMemo(() => {
    return snapshot.grievances.filter((g) => {
      if (grievFilter !== 'ALL' && g.status !== grievFilter) return false;
      if (grievSearch.trim()) {
        const q = grievSearch.toLowerCase().trim();
        return (
          (g.ticketId || '').toLowerCase().includes(q) ||
          (g.name || '').toLowerCase().includes(q) ||
          (g.email || '').toLowerCase().includes(q) ||
          (g.subject || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [snapshot.grievances, grievFilter, grievSearch]);

  const openStudentInspector = async (st: UserDocument) => {
    setSelectedStudent(st);
    setIdRejectionReason(st.idVerification?.rejectionReason || '');
    setStudentDocs([]);
    setStudentDocsLoading(true);
    try {
      const docs = await fetchStudentDocumentsForAdmin(st.uid);
      setStudentDocs(docs);
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Could not load student uploaded documents.' });
    } finally {
      setStudentDocsLoading(false);
    }
  };

  const handleReviewStudentId = async (decision: 'Verified' | 'Rejected') => {
    if (!selectedStudent) return;
    setIdReviewSaving(true);
    try {
      const updatedVerification = await reviewStudentIdVerification({
        student: selectedStudent,
        decision,
        rejectionReason: decision === 'Rejected' ? idRejectionReason : undefined
      });
      setSnapshot((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.uid === selectedStudent.uid ? { ...s, idVerification: updatedVerification } : s
        )
      }));
      setSelectedStudent((prev) => (prev ? { ...prev, idVerification: updatedVerification } : null));
      setBannerMsg({
        type: 'success',
        text:
          decision === 'Verified'
            ? `Verified ${selectedStudent.fullName || selectedStudent.email}. Verified badge is now active on their account and Application Kit.`
            : `Requested ID re-upload from ${selectedStudent.fullName || selectedStudent.email}.`
      });
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Failed to update ID verification status.' });
    } finally {
      setIdReviewSaving(false);
    }
  };

  const openFeedbackModal = (student: UserDocument, docItem: UploadedDocumentRecord) => {
    setFeedbackTarget({
      uid: student.uid,
      studentName: student.fullName || student.email || 'Student',
      studentEmail: student.email || '',
      doc: docItem
    });
    setFeedbackMessage(
      docItem.staffNote ||
        `Your "${docItem.fileName}" is not up to the mark — please upload a clearer copy.`
    );
  };

  const handleSendDocumentFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackTarget) return;
    if (!feedbackMessage.trim()) {
      setBannerMsg({ type: 'error', text: 'Enter a message for the student before sending.' });
      return;
    }
    setFeedbackSaving(true);
    try {
      const updated = await sendStaffDocumentFeedback({
        uid: feedbackTarget.uid,
        docId: feedbackTarget.doc.docId,
        docName: feedbackTarget.doc.docName,
        fileName: feedbackTarget.doc.fileName,
        message: feedbackMessage
      });

      setAllStudentDocs((prev) =>
        prev.map((entry) =>
          entry.student.uid === feedbackTarget.uid && entry.doc.docId === feedbackTarget.doc.docId
            ? { ...entry, doc: { ...entry.doc, ...updated } }
            : entry
        )
      );
      setStudentDocs((prev) =>
        prev.map((d) =>
          d.docId === feedbackTarget.doc.docId ? { ...d, ...updated } : d
        )
      );
      setBannerMsg({
        type: 'success',
        text: `Feedback sent to ${feedbackTarget.studentName} on "${feedbackTarget.doc.fileName}".`
      });
      setFeedbackTarget(null);
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Failed to send message to student.' });
    } finally {
      setFeedbackSaving(false);
    }
  };

  const openGrievanceModal = (ticket: GrievanceTicket) => {
    setSelectedTicket(ticket);
    setReplyStatus(ticket.status);
    setReplyMessage('');
  };

  const handleGrievanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    if (!replyMessage.trim() && replyStatus === selectedTicket.status) {
      setBannerMsg({ type: 'error', text: 'Enter a reply or change the ticket status before saving.' });
      return;
    }
    setReplySaving(true);
    try {
      const updated = await replyAndUpdateGrievance(selectedTicket, replyStatus, replyMessage);
      setSnapshot((prev) => ({
        ...prev,
        grievances: prev.grievances.map((g) => (g.ticketId === updated.ticketId ? updated : g))
      }));
      setSelectedTicket(updated);
      setReplyMessage('');
      setBannerMsg({
        type: 'success',
        text: `Updated ticket ${updated.ticketId} (${updated.status}).`
      });
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Failed to update grievance ticket.' });
    } finally {
      setReplySaving(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/admin-portal', { replace: true });
  };

  const handleSeedStarter = async () => {
    setSeeding(true);
    setBannerMsg(null);
    try {
      const added = await seedStarterDirectoryToFirestore();
      setBannerMsg({
        type: 'success',
        text: added > 0
          ? `Synced ${added} starter schemes into Firestore.`
          : 'All starter schemes are already synced in Firestore.'
      });
      await loadData();
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Failed to sync starter directory.' });
    } finally {
      setSeeding(false);
    }
  };

  const handleDuplicate = async (sch: Scholarship) => {
    try {
      await duplicateAdminScholarship(sch);
      setBannerMsg({ type: 'success', text: `Duplicated "${sch.name}" as Draft.` });
      await loadData();
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Duplicate failed.' });
    }
  };

  const handleToggleHide = async (sch: Scholarship) => {
    try {
      const updated = await toggleScholarshipVisibility(sch);
      setBannerMsg({
        type: 'success',
        text: updated.publishStatus === 'Published' ? `Published "${sch.name}".` : `Moved "${sch.name}" to Draft (hidden).`
      });
      await loadData();
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Status update failed.' });
    }
  };

  const handleConfirmSoftDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await softDeleteScholarship(deleteTarget);
      setBannerMsg({ type: 'success', text: `Moved "${deleteTarget.name}" to Trash.` });
      setDeleteTarget(null);
      await loadData();
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Delete failed.' });
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (sch: Scholarship) => {
    try {
      await restoreScholarship(sch);
      setBannerMsg({ type: 'success', text: `Restored "${sch.name}".` });
      await loadData();
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Restore failed.' });
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 8 || !/(?=.*[a-zA-Z])(?=.*\d)/.test(newPwd)) {
      setBannerMsg({ type: 'error', text: 'New password must be at least 8 characters with letters and numbers.' });
      return;
    }
    if (newPwd !== confirmPwd) {
      setBannerMsg({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    setPwdSaving(true);
    const res = await adminChangePassword(currPwd, newPwd);
    setPwdSaving(false);
    if (res.success) {
      setCurrPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setBannerMsg({ type: 'success', text: 'Admin password updated successfully.' });
    } else {
      setBannerMsg({ type: 'error', text: res.error || 'Password change failed.' });
    }
  };

  const openGrievanceCount = snapshot.grievances.filter((g) => g.status !== 'Resolved').length;
  const pendingIdVerificationCount = snapshot.students.filter(
    (s) => s.idVerification?.status === 'Pending'
  ).length;

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number; nested?: boolean }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'scholarships', label: 'Scholarships', icon: GraduationCap },
    { id: 'students', label: 'Students', icon: Users, badge: pendingIdVerificationCount },
    { id: 'documents', label: 'Student Documents', icon: FileCheck2, badge: allStudentDocs.length },
    { id: 'grievances', label: 'Grievances', icon: MessageSquareWarning, badge: openGrievanceCount },
    { id: 'logs', label: 'Activity Log', icon: Activity },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'footer-content', label: 'Footer & Content', icon: FileText, nested: true }
  ];

  const publishedCount = activeScholarships.filter((s) => (s.publishStatus || 'Published') === 'Published').length;
  const draftCount = activeScholarships.filter((s) => s.publishStatus === 'Draft').length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex min-w-0">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-slate-800 text-amber-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="font-bold text-sm text-slate-900 dark:text-white block truncate">Yogya Admin</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">Staff Console</span>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !editingTarget;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectAdminTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 ${
                  item.nested ? 'pl-8 pr-3' : 'px-3'
                } py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-bold tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-slate-900 dark:text-white truncate">
              {adminDoc.fullName || adminDoc.name || adminDoc.email}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{adminDoc.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative w-64 max-w-full bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 p-4 flex flex-col z-10">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <span className="font-bold text-sm text-slate-900 dark:text-white">Yogya Admin</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      selectAdminTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 ${
                      item.nested ? 'pl-8 pr-3' : 'px-3'
                    } py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      activeTab === item.id
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-bold tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              aria-label="Open admin menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              <span>Admin</span>
              <span className="mx-1.5">/</span>
              <span className="font-semibold text-slate-900 dark:text-white capitalize">
                {editingTarget ? (editingTarget === 'new' ? 'New Scholarship' : 'Edit Scholarship') : activeTab}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                selectAdminTab('scholarships');
                setEditingTarget('new');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
            >
              <Plus className="w-4 h-4" />
              <span>Add New</span>
            </button>
          </div>
        </header>

        <div className="flex-1 p-3 sm:p-4 lg:p-5 max-w-[1400px] w-full min-w-0 mx-auto space-y-5">
          {bannerMsg && (
            <div
              className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 ${
                bannerMsg.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {bannerMsg.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                )}
                <span>{bannerMsg.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setBannerMsg(null)}
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {editingTarget ? (
            <AdminScholarshipEditor
              initialScholarship={editingTarget === 'new' ? null : editingTarget}
              onCancel={() => setEditingTarget(null)}
              onSaved={async (saved) => {
                setEditingTarget(null);
                setBannerMsg({
                  type: 'success',
                  text: `Saved "${saved.name}" (${saved.publishStatus}). Audit log recorded.`
                });
                await loadData();
              }}
            />
          ) : loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : activeTab === 'overview' ? (
            <div className="space-y-6">
              {/* KPI Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-1">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Students</span>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {snapshot.students.length}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {snapshot.students.filter((s) => s.profileComplete).length} profile completed
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-1">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Firestore Scholarships</span>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {activeScholarships.length}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {publishedCount} Published · {draftCount} Draft · {deletedScholarships.length} Trash
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-1">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Closing in 7 Days</span>
                  <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                    {closingSoonScholarships.length}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Published deadlines approaching
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-1">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Admin Seats</span>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {snapshot.admins.length} / {MAX_ADMINS}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {snapshot.activityLogs.length} audit events recorded
                  </p>
                </div>
              </div>

              {/* Starter Catalog Import Notice when Firestore has few scholarships */}
              {snapshot.firestoreScholarshipCount < 103 && (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Database className="w-4 h-4 text-indigo-600" />
                      <span>Sync Bundled 103 Starter Scholarships to Firestore</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Firestore currently holds {snapshot.firestoreScholarshipCount} schemes. Import any missing starter schemes so every listing can be edited, hidden, or deleted here.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSeedStarter}
                    disabled={seeding}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    {seeding ? 'Syncing...' : 'Sync Directory to Firestore'}
                  </button>
                </div>
              )}

              {/* Most Searched Scholarship Categories Analytics Widget */}
              <MostSearchedCategoriesWidget
                searchQueries={snapshot.searchQueries}
                loading={loading}
                onRefresh={loadData}
              />

              {/* Closing in 7 Days Table */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-amber-600" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Closing Within 7 Days
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectAdminTab('scholarships')}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    Manage All
                  </button>
                </div>

                {closingSoonScholarships.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No published scholarships in Firestore are closing within the next 7 days.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-3 px-4 font-semibold">Scholarship</th>
                          <th className="py-3 px-4 font-semibold">Provider</th>
                          <th className="py-3 px-4 font-semibold">Deadline</th>
                          <th className="py-3 px-4 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {closingSoonScholarships.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{s.name}</td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{s.provider}</td>
                            <td className="py-3 px-4 font-mono tabular-nums text-amber-700 dark:text-amber-400">{s.deadline}</td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setEditingTarget(s)}
                                className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                              >
                                Edit Deadline
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'scholarships' ? (
            <div className="space-y-4 min-w-0">
              {/* Filter & Search Toolbar */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between min-w-0">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={scholSearch}
                    onChange={(e) => setScholSearch(e.target.value)}
                    placeholder="Search scholarship name, ID, or provider..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
                  <div className="flex flex-wrap items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    {(['active', 'Published', 'Draft', 'Closed', 'trash'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setScholStatusFilter(st)}
                        className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer capitalize transition-colors ${
                          scholStatusFilter === st
                            ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {st === 'active' ? 'All Active' : st === 'trash' ? `Trash (${deletedScholarships.length})` : st}
                      </button>
                    ))}
                  </div>

                  <select
                    value={scholProviderFilter}
                    onChange={(e) => setScholProviderFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  >
                    <option value="ALL">All Types</option>
                    <option value="Central">Central</option>
                    <option value="West Bengal">West Bengal</option>
                    <option value="Private">Private</option>
                    <option value="Fellowship">Fellowship</option>
                    <option value="Other">Other</option>
                  </select>

                  <select
                    value={scholSort}
                    onChange={(e) => setScholSort(e.target.value as SortKey)}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                  >
                    <option value="deadline">Sort: Deadline</option>
                    <option value="amount">Sort: Highest Amount</option>
                    <option value="name">Sort: Name A–Z</option>
                    <option value="status">Sort: Status</option>
                  </select>
                </div>
              </div>

              {/* Scholarships Table (Desktop >= 900px) & Stacked Cards (< 900px) */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden min-w-0">
                {filteredScholarships.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {snapshot.firestoreScholarshipCount === 0
                        ? 'No scholarships stored in Firestore yet.'
                        : 'No scholarships match your current filters.'}
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      {snapshot.firestoreScholarshipCount === 0 && (
                        <button
                          type="button"
                          onClick={handleSeedStarter}
                          disabled={seeding}
                          className="px-4 py-2 rounded-xl border border-indigo-300 dark:border-indigo-700 text-xs font-bold text-indigo-700 dark:text-indigo-300 cursor-pointer"
                        >
                          {seeding ? 'Syncing...' : 'Sync 103 Starter Schemes'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditingTarget('new')}
                        className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Add New Scholarship
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Desktop Table (>= 900px): table-fixed, width 100%, zero horizontal scroll */}
                    <div className="hidden min-[900px]:block w-full min-w-0">
                      <table className="w-full table-fixed text-left text-xs border-collapse">
                        <colgroup>
                          <col className="w-[40%]" />
                          <col className="w-[30%]" />
                          <col className="w-[10%]" />
                          <col className="w-[8%]" />
                          <col className="w-[12%]" />
                        </colgroup>
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            <th className="py-3 pl-4 pr-2.5 font-semibold">Scheme</th>
                            <th className="py-3 px-2.5 font-semibold">Amount</th>
                            <th className="py-3 px-2 font-semibold">Deadline</th>
                            <th className="py-3 px-2 font-semibold">Status</th>
                            <th className="py-3 pl-2 pr-3 font-semibold text-right sticky right-0 bg-slate-50 dark:bg-slate-800">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {filteredScholarships.map((s) => (
                            <tr key={s.id} className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="py-3 pl-4 pr-2.5 align-middle min-w-0">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-11 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                                    {s.imageUrl ? (
                                      <img
                                        src={s.imageUrl}
                                        alt={s.name}
                                        referrerPolicy="no-referrer"
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <GraduationCap className="w-4 h-4 text-slate-400" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p
                                      title={s.name}
                                      className="font-semibold text-slate-900 dark:text-white line-clamp-2 break-words leading-snug"
                                    >
                                      {s.name}
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                      {s.provider} · {s.level.join(', ')}
                                      {s.featured ? ' · Featured' : ''}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-2.5 align-middle min-w-0">
                                <p
                                  title={s.amount || '—'}
                                  className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums line-clamp-2 break-words leading-snug"
                                >
                                  {s.amount || '—'}
                                </p>
                              </td>
                              <td className="py-3 px-2 align-middle font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300 truncate">
                                <span title={s.deadline || '—'}>{s.deadline || '—'}</span>
                              </td>
                              <td className="py-3 px-2 align-middle whitespace-nowrap">
                                <span
                                  className={`text-[11px] font-semibold ${
                                    s.isDeleted
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : s.publishStatus === 'Published'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : s.publishStatus === 'Closed'
                                      ? 'text-slate-500'
                                      : 'text-amber-600 dark:text-amber-400'
                                  }`}
                                >
                                  {s.isDeleted ? 'Deleted' : s.publishStatus || 'Published'}
                                </span>
                              </td>
                              <td className="py-3 pl-2 pr-3 align-middle text-right whitespace-nowrap sticky right-0 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/60">
                                <div className="inline-flex items-center justify-end gap-0.5">
                                  {!s.isDeleted ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => setEditingTarget(s)}
                                        className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                        title="Edit"
                                        aria-label={`Edit ${s.name}`}
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDuplicate(s)}
                                        className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                        title="Duplicate as Draft"
                                        aria-label={`Duplicate ${s.name}`}
                                      >
                                        <Copy className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleToggleHide(s)}
                                        className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                        title={s.publishStatus === 'Published' ? 'Hide (Move to Draft)' : 'Publish'}
                                        aria-label={s.publishStatus === 'Published' ? `Hide ${s.name}` : `Publish ${s.name}`}
                                      >
                                        {s.publishStatus === 'Published' ? (
                                          <EyeOff className="w-3.5 h-3.5" />
                                        ) : (
                                          <Eye className="w-3.5 h-3.5 text-emerald-600" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setDeleteTarget(s)}
                                        className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                        title="Soft Delete"
                                        aria-label={`Delete ${s.name}`}
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleRestore(s)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold hover:bg-emerald-100 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      <span>Restore</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Tablet/Mobile Stacked Cards (< 900px): zero horizontal scroll */}
                    <div className="min-[900px]:hidden divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredScholarships.map((s) => (
                        <div key={s.id} className="p-4 space-y-3 min-w-0">
                          <div className="flex items-start justify-between gap-3 min-w-0">
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              <div className="w-12 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 flex items-center justify-center mt-0.5">
                                {s.imageUrl ? (
                                  <img
                                    src={s.imageUrl}
                                    alt={s.name}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <GraduationCap className="w-4 h-4 text-slate-400" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p
                                  title={s.name}
                                  className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2 break-words leading-snug"
                                >
                                  {s.name}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                  {s.provider} · {s.level.join(', ')}
                                  {s.featured ? ' · Featured' : ''}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`text-[11px] font-semibold shrink-0 ${
                                s.isDeleted
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : s.publishStatus === 'Published'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : s.publishStatus === 'Closed'
                                  ? 'text-slate-500'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {s.isDeleted ? 'Deleted' : s.publishStatus || 'Published'}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs min-w-0">
                            <div className="min-w-0">
                              <span className="text-[11px] text-slate-400 block">Amount</span>
                              <p
                                title={s.amount || '—'}
                                className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums line-clamp-2 break-words"
                              >
                                {s.amount || '—'}
                              </p>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[11px] text-slate-400 block">Deadline</span>
                              <p className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                                {s.deadline || '—'}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                            {!s.isDeleted ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setEditingTarget(s)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                  title="Edit"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDuplicate(s)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                  title="Duplicate as Draft"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Duplicate</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleHide(s)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                  title={s.publishStatus === 'Published' ? 'Hide (Move to Draft)' : 'Publish'}
                                >
                                  {s.publishStatus === 'Published' ? (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5" />
                                      <span>Hide</span>
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>Publish</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(s)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-medium hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                  title="Soft Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleRestore(s)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold hover:bg-emerald-100 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Restore</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : activeTab === 'students' ? (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search students by name, email, domicile, or category..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                </div>
                <div className="flex flex-wrap items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'id_pending', label: `ID Pending (${pendingIdVerificationCount})` },
                      { id: 'id_verified', label: 'ID Verified' },
                      { id: 'complete', label: 'Complete' },
                      { id: 'incomplete', label: 'Incomplete' }
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStudentStatusFilter(f.id)}
                      className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                        studentStatusFilter === f.id
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                {filteredStudents.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">No matching students found.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-3 px-4 font-semibold">Student</th>
                          <th className="py-3 px-4 font-semibold">Phone</th>
                          <th className="py-3 px-4 font-semibold">Domicile · Category</th>
                          <th className="py-3 px-4 font-semibold">Academic</th>
                          <th className="py-3 px-4 font-semibold">ID Verification</th>
                          <th className="py-3 px-4 font-semibold">Documents</th>
                          <th className="py-3 px-4 font-semibold">Profile</th>
                          <th className="py-3 px-4 font-semibold text-right">View</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredStudents.map((st) => {
                          const docCount = studentDocCounts.get(st.uid) || 0;
                          const idStatus = st.idVerification?.status || 'Unsubmitted';
                          return (
                            <tr key={st.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="py-3 px-4">
                                <p className="font-semibold text-slate-900 dark:text-white">{st.fullName}</p>
                                <p className="text-[11px] text-slate-500">{st.email}</p>
                              </td>
                              <td className="py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                                {st.phone || '—'}
                              </td>
                              <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                                {st.domicileState || '—'} · {st.category || '—'}
                              </td>
                              <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                                {st.academicLevel || '—'} {st.percentageOrCGPA ? `(${st.percentageOrCGPA})` : ''}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                    idStatus === 'Verified'
                                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                      : idStatus === 'Pending'
                                      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                                      : idStatus === 'Rejected'
                                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {idStatus === 'Verified' ? 'Verified ✓' : idStatus}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`text-[11px] font-semibold font-mono tabular-nums ${
                                    docCount > 0
                                      ? 'text-indigo-600 dark:text-indigo-400'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {docCount} {docCount === 1 ? 'file' : 'files'}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`font-semibold ${
                                    st.profileComplete
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-amber-600 dark:text-amber-400'
                                  }`}
                                >
                                  {st.profileComplete ? 'Complete' : `Step ${st.onboardingStep || 1}/7`}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => openStudentInspector(st)}
                                  className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                                >
                                  Inspect
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'documents' ? (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">
                      Student Uploaded Documents (View &amp; Message Only)
                    </h3>
                    <p className="text-slate-500 dark:text-slate-400">
                      Every compressed JPEG uploaded by students in their Profile is accessible here. Staff cannot accept or reject documents, but can send a message if a file needs improvement.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={docsLoading}
                    onClick={() => {
                      setDocsLoading(true);
                      fetchAllStudentDocumentsForAdmin(snapshot.students)
                        .then((docs) => setAllStudentDocs(docs))
                        .catch(() => {})
                        .finally(() => setDocsLoading(false));
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${docsLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={docSearch}
                      onChange={(e) => setDocSearch(e.target.value)}
                      placeholder="Search by student name, email, document type, or file name..."
                      className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                    />
                  </div>
                  <div className="flex flex-wrap items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    {(
                      [
                        { id: 'all', label: `All Files (${allStudentDocs.length})` },
                        {
                          id: 'with_note',
                          label: `With Staff Message (${
                            allStudentDocs.filter((e) => Boolean(e.doc.staffNote?.trim())).length
                          })`
                        },
                        {
                          id: 'no_note',
                          label: `No Message (${
                            allStudentDocs.filter((e) => !e.doc.staffNote?.trim()).length
                          })`
                        }
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setDocFilter(f.id)}
                        className={`px-3 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
                          docFilter === f.id
                            ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                {docsLoading ? (
                  <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    Loading student-uploaded JPEG files...
                  </div>
                ) : filteredStudentDocs.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    No student-uploaded documents match this filter yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredStudentDocs.map(({ student, doc: docItem }) => (
                      <div
                        key={`${student.uid}_${docItem.docId}`}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 text-xs"
                      >
                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => setLightboxDoc(docItem)}
                            className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 shrink-0 relative group cursor-pointer"
                            title="Inspect full JPEG"
                          >
                            <img
                              src={docItem.jpegDataUrl}
                              alt={docItem.docName}
                              className="w-full h-full object-contain"
                            />
                            <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <Maximize2 className="w-4 h-4 text-white" />
                            </span>
                          </button>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {docItem.docName}
                              </span>
                              {docItem.docId === 'id-proof' && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    student.idVerification?.status === 'Verified'
                                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                      : student.idVerification?.status === 'Rejected'
                                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                                      : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  Account ID: {student.idVerification?.status || 'Pending'}
                                </span>
                              )}
                              <span className="text-[11px] font-mono text-slate-500">
                                {docItem.fileName} · {(docItem.sizeBytes / 1024).toFixed(1)} KB JPEG
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Student: <strong className="text-slate-700 dark:text-slate-200">{student.fullName}</strong> ({student.email})
                            </p>
                            {docItem.staffNote && (
                              <div className="mt-1 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-[11px]">
                                <strong>Staff message:</strong> {docItem.staffNote}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {docItem.docId === 'id-proof' && (
                            <button
                              type="button"
                              onClick={() => openStudentInspector(student)}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Review ID</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setLightboxDoc(docItem)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openFeedbackModal(student, docItem)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{docItem.staffNote ? 'Edit Message' : 'Message Student'}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'grievances' ? (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={grievSearch}
                    onChange={(e) => setGrievSearch(e.target.value)}
                    placeholder="Search ticket ID (YG-YYYY-XXXXXX), name, email, or subject..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                </div>
                <div className="flex flex-wrap items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                  {(['ALL', 'Open', 'In progress', 'Resolved'] as const).map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setGrievFilter(statusKey)}
                      className={`px-3 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
                        grievFilter === statusKey
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {statusKey === 'ALL' ? 'All Tickets' : statusKey}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                {filteredGrievances.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    No grievance tickets match this filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-3 px-4 font-semibold">Ticket ID</th>
                          <th className="py-3 px-4 font-semibold">Subject</th>
                          <th className="py-3 px-4 font-semibold">Submitter</th>
                          <th className="py-3 px-4 font-semibold">Status</th>
                          <th className="py-3 px-4 font-semibold">Created</th>
                          <th className="py-3 px-4 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredGrievances.map((ticket) => (
                          <tr key={ticket.ticketId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                              {ticket.ticketId}
                            </td>
                            <td className="py-3 px-4 max-w-xs">
                              <p className="font-semibold text-slate-900 dark:text-white truncate">{ticket.subject}</p>
                              <p className="text-[11px] text-slate-500 truncate">{ticket.message}</p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-800 dark:text-slate-200">{ticket.name}</p>
                              <p className="text-[11px] text-slate-500">{ticket.email} · {ticket.phone}</p>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span
                                className={`text-[11px] font-semibold ${
                                  ticket.status === 'Resolved'
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : ticket.status === 'In progress'
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-sky-600 dark:text-sky-400'
                                }`}
                              >
                                {ticket.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                              {formatTimestamp(ticket.createdAt)}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openGrievanceModal(ticket)}
                                className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                              >
                                Reply ({ticket.replies?.length || 0})
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'logs' ? (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <h3 className="font-bold text-slate-900 dark:text-white">Immutable Audit Log (Read-Only)</h3>
                  <p className="text-slate-500 dark:text-slate-400">
                    Every create, edit, visibility change, soft-delete, restore, and admin change is logged.
                  </p>
                </div>
                <select
                  value={logActionFilter}
                  onChange={(e) => setLogActionFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="ALL">All Actions</option>
                  <option value="create">Create</option>
                  <option value="update">Update</option>
                  <option value="publish">Publish</option>
                  <option value="hide">Hide</option>
                  <option value="duplicate">Duplicate</option>
                  <option value="soft_delete">Soft Delete</option>
                  <option value="restore">Restore</option>
                  <option value="seed_directory">Seed Directory</option>
                  <option value="admin_added">Admin Added</option>
                  <option value="admin_removed">Admin Removed</option>
                  <option value="update_site_settings">Update Site Settings</option>
                  <option value="reset_site_settings">Reset Site Settings</option>
                  <option value="update_footer_links">Update Footer Links</option>
                  <option value="reset_footer_links">Reset Footer Links</option>
                  <option value="update_faq">Update FAQs</option>
                  <option value="reset_faqs">Reset FAQs</option>
                  <option value="document_feedback">Document Feedback</option>
                  <option value="id_verification_review">ID Verification Review</option>
                </select>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                {filteredLogs.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">No audit entries recorded yet.</div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredLogs.map((log: ActivityLogEntry) => {
                      const diffKeys = Object.keys(log.changedFields || {});
                      const isExpanded = expandedLogId === log.id;
                      return (
                        <div key={log.id} className="p-4 text-xs space-y-2 hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono font-bold uppercase text-[11px] text-indigo-600 dark:text-indigo-400">
                                {log.action}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="font-semibold text-slate-900 dark:text-white truncate">
                                {log.scholarshipName || log.scholarshipId}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {formatTimestamp(log.timestamp)}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <span>
                              By <strong className="text-slate-700 dark:text-slate-300">{log.adminEmail}</strong> ({log.adminUid})
                            </span>
                            {diffKeys.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                                className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold cursor-pointer"
                              >
                                {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                <span>{diffKeys.length} changed field(s)</span>
                              </button>
                            )}
                          </div>

                          {isExpanded && diffKeys.length > 0 && (
                            <div className="mt-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5 font-mono text-[11px] overflow-x-auto">
                              {diffKeys.map((k) => (
                                <div key={k} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                  <span className="sm:col-span-3 font-bold text-slate-700 dark:text-slate-200">{k}</span>
                                  <span className="sm:col-span-4 text-rose-600 dark:text-rose-400 break-all">
                                    old: {JSON.stringify(log.changedFields[k]?.old)}
                                  </span>
                                  <span className="sm:col-span-5 text-emerald-700 dark:text-emerald-400 break-all">
                                    new: {JSON.stringify(log.changedFields[k]?.new)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'footer-content' ? (
            <AdminFooterContentManager onSaved={loadData} />
          ) : (
            /* Settings Tab */
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <FileText className="w-4 h-4 text-indigo-600" />
                    <span>Footer &amp; Content Management</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Edit footer address, phone, email, social links, navigation columns, legal notices, and homepage FAQs live.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => selectAdminTab('footer-content')}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Footer &amp; Content
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Change Password */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <KeyRound className="w-4 h-4 text-indigo-600" />
                  <span>Change Admin Password</span>
                </h3>

                <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Current Password
                    </label>
                    <input
                      type="password"
                      required
                      value={currPwd}
                      onChange={(e) => setCurrPwd(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      New Password
                    </label>
                    <input
                      type="password"
                      required
                      value={newPwd}
                      onChange={(e) => setNewPwd(e.target.value)}
                      placeholder="Min 8 chars, letter & number"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmPwd}
                      onChange={(e) => setConfirmPwd(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={pwdSaving}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {pwdSaving ? 'Updating Password...' : 'Update Password'}
                  </button>
                </form>
              </div>

              {/* Admin Seats Roster */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    <span>Staff Seats (First-3-Wins)</span>
                  </h3>
                  <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                    {snapshot.admins.length} / {MAX_ADMINS} Seats Filled
                  </span>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {snapshot.admins.map((adm) => {
                    const isSelf = adm.uid === adminDoc.uid;
                    return (
                      <div key={adm.uid} className="py-3 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-white truncate">
                            {adm.fullName || adm.name || adm.email}{' '}
                            {isSelf && <span className="text-indigo-600 dark:text-indigo-400">(You)</span>}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{adm.email}</p>
                        </div>
                        <span className="font-mono text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                          {adm.slot || 'admin'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <p className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  All {MAX_ADMINS} staff seats (<code>adminSlots/slot1..slot3</code>) are permanent once claimed. Staff registration closes automatically once all 3 seats are filled.
                </p>
              </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Soft Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl">
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              Move scholarship to Trash?
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <strong>{deleteTarget.name}</strong> will be hidden from all students via soft delete. You can restore it anytime from the Trash filter, and this action will be logged.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmSoftDelete}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Moving to Trash...' : 'Confirm Soft Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Read-only Complete Student Profile & Documents Inspector Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[88vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-6 py-4 shrink-0">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">{selectedStudent.fullName}</h4>
                <p className="text-[11px] text-slate-500 truncate">
                  Read-Only Student Record · UID: {selectedStudent.uid} · Onboarding: {selectedStudent.profileComplete ? 'Complete' : `Step ${selectedStudent.onboardingStep || 1}/7`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
              {/* Account ID Verification Section (Admin Verify / Request Re-upload) */}
              {(() => {
                const idDoc = studentDocs.find((d) => d.docId === 'id-proof');
                const vStatus = selectedStudent.idVerification?.status || 'Unsubmitted';
                return (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h5 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        <span>Account ID Verification</span>
                      </h5>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          vStatus === 'Verified'
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : vStatus === 'Pending'
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                            : vStatus === 'Rejected'
                            ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {vStatus === 'Verified' ? 'Verified ✓' : vStatus}
                      </span>
                    </div>

                    {studentDocsLoading ? (
                      <p className="text-slate-500">Loading submitted ID document...</p>
                    ) : idDoc ? (
                      <div className="space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setLightboxDoc(idDoc)}
                            className="w-24 h-16 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shrink-0 relative group cursor-pointer"
                            title="Inspect uploaded ID"
                          >
                            <img src={idDoc.jpegDataUrl} alt={idDoc.docName} className="w-full h-full object-contain" />
                            <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <Maximize2 className="w-4 h-4 text-white" />
                            </span>
                          </button>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="font-semibold text-slate-900 dark:text-white">{idDoc.docName}</p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {idDoc.fileName} · {(idDoc.sizeBytes / 1024).toFixed(1)} KB JPEG
                            </p>
                            {selectedStudent.idVerification?.reviewedBy && (
                              <p className="text-[11px] text-slate-500">
                                Reviewed by {selectedStudent.idVerification.reviewedBy}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={idRejectionReason}
                            onChange={(e) => setIdRejectionReason(e.target.value)}
                            maxLength={400}
                            placeholder="Optional note if requesting re-upload (e.g., ID photo blurry)..."
                            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={idReviewSaving || vStatus === 'Verified'}
                              onClick={() => handleReviewStudentId('Verified')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{vStatus === 'Verified' ? 'Verified ✓' : idReviewSaving ? 'Saving...' : 'Verify Account'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={idReviewSaving}
                              onClick={() => handleReviewStudentId('Rejected')}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <span>Request Re-upload</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-slate-500">
                        Student has not uploaded an Account Verification ID yet.
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Personal & Contact */}
              <div className="space-y-2">
                <h5 className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[11px] border-b border-slate-100 dark:border-slate-800 pb-1">
                  Personal &amp; Domicile
                </h5>
                <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div><dt className="text-slate-400">Email</dt><dd className="font-medium break-all">{selectedStudent.email || '—'}</dd></div>
                  <div><dt className="text-slate-400">Phone</dt><dd className="font-mono">{selectedStudent.phone || '—'}</dd></div>
                  <div><dt className="text-slate-400">Father&apos;s Name</dt><dd className="font-medium">{selectedStudent.fatherName || '—'}</dd></div>
                  <div><dt className="text-slate-400">DOB</dt><dd className="font-mono">{selectedStudent.dob || '—'}</dd></div>
                  <div><dt className="text-slate-400">Gender</dt><dd className="capitalize">{selectedStudent.gender || '—'}</dd></div>
                  <div><dt className="text-slate-400">Domicile State</dt><dd>{selectedStudent.domicileState || '—'}</dd></div>
                  <div><dt className="text-slate-400">District</dt><dd>{selectedStudent.district || '—'}</dd></div>
                  <div><dt className="text-slate-400">Area Type</dt><dd className="capitalize">{selectedStudent.area || '—'}</dd></div>
                  <div><dt className="text-slate-400">WB Resident</dt><dd>{selectedStudent.isWestBengalResident ? 'Yes' : 'No'}</dd></div>
                </dl>
              </div>

              {/* Category & Income */}
              <div className="space-y-2">
                <h5 className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[11px] border-b border-slate-100 dark:border-slate-800 pb-1">
                  Category &amp; Family Income
                </h5>
                <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div><dt className="text-slate-400">Category</dt><dd>{selectedStudent.category || '—'}</dd></div>
                  <div><dt className="text-slate-400">Minority</dt><dd>{selectedStudent.minorityCommunity || selectedStudent.religion || '—'}</dd></div>
                  <div>
                    <dt className="text-slate-400">Annual Family Income</dt>
                    <dd className="font-mono">
                      {selectedStudent.incomePreferNotToSay
                        ? 'Prefer not to say'
                        : selectedStudent.annualIncome != null
                        ? `₹${Number(selectedStudent.annualIncome).toLocaleString('en-IN')}`
                        : selectedStudent.incomeRange || '—'}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Academics & Entrance */}
              <div className="space-y-2">
                <h5 className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[11px] border-b border-slate-100 dark:border-slate-800 pb-1">
                  Academics &amp; Entrance Exam
                </h5>
                <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div><dt className="text-slate-400">Current Level</dt><dd>{selectedStudent.academicLevel || '—'}</dd></div>
                  <div><dt className="text-slate-400">School Class</dt><dd>{selectedStudent.schoolClass || '—'}</dd></div>
                  <div><dt className="text-slate-400">Board</dt><dd>{selectedStudent.board === 'Other' ? selectedStudent.boardOther || 'Other' : selectedStudent.board || '—'}</dd></div>
                  <div><dt className="text-slate-400">Course / Stream</dt><dd>{selectedStudent.course === 'Other' ? selectedStudent.courseOther || 'Other' : selectedStudent.course || '—'}</dd></div>
                  <div><dt className="text-slate-400">Institute</dt><dd>{selectedStudent.institute || '—'}</dd></div>
                  <div><dt className="text-slate-400">Institute Type</dt><dd className="capitalize">{selectedStudent.instituteType || '—'}</dd></div>
                  <div><dt className="text-slate-400">Year of Study / Passing</dt><dd>{selectedStudent.yearOfStudy || '—'} / {selectedStudent.yearOfPassing || '—'}</dd></div>
                  <div>
                    <dt className="text-slate-400">Marks / CGPA</dt>
                    <dd className="font-mono">
                      {selectedStudent.percentageOrCGPA ?? '—'} ({selectedStudent.lastExamScale || 'percentage'})
                      {selectedStudent.lastExamPercentage != null ? ` ≈ ${selectedStudent.lastExamPercentage}%` : ''}
                    </dd>
                  </div>
                  <div><dt className="text-slate-400">Class 10 / 12 %</dt><dd className="font-mono">{selectedStudent.percentageClass10 ?? '—'}% / {selectedStudent.percentageClass12 ?? '—'}%</dd></div>
                  <div><dt className="text-slate-400">Entrance Exam</dt><dd>{selectedStudent.entranceExamName === 'others' ? selectedStudent.entranceExamOther || 'Other' : selectedStudent.entranceExamName || '—'}</dd></div>
                  <div><dt className="text-slate-400">Entrance Rank</dt><dd className="font-mono">{selectedStudent.entranceExamRank ?? '—'}</dd></div>
                  <div><dt className="text-slate-400">Other Scholarship</dt><dd className="capitalize">{selectedStudent.receivingOtherScholarship || '—'}</dd></div>
                </dl>
              </div>

              {/* Special Criteria */}
              <div className="space-y-2">
                <h5 className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[11px] border-b border-slate-100 dark:border-slate-800 pb-1">
                  Special Criteria
                </h5>
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <dt className="text-slate-400">PwD</dt>
                    <dd>
                      {selectedStudent.specialCriteria?.hasDisability || selectedStudent.hasDisability || '—'}
                      {selectedStudent.specialCriteria?.disabilityPercentage ? ` (${selectedStudent.specialCriteria.disabilityPercentage}%)` : ''}
                    </dd>
                  </div>
                  <div><dt className="text-slate-400">Single Girl Child</dt><dd>{selectedStudent.specialCriteria?.isSingleGirlChild || '—'}</dd></div>
                  <div><dt className="text-slate-400">Orphan</dt><dd>{selectedStudent.specialCriteria?.isOrphan || '—'}</dd></div>
                  <div><dt className="text-slate-400">Defence Ward</dt><dd>{selectedStudent.specialCriteria?.isDefenceWard || '—'}</dd></div>
                  <div><dt className="text-slate-400">Freedom Fighter Ward</dt><dd>{selectedStudent.specialCriteria?.isFreedomFighterWard || '—'}</dd></div>
                  <div><dt className="text-slate-400">First-Gen Learner</dt><dd>{selectedStudent.specialCriteria?.isFirstGenLearner || '—'}</dd></div>
                  <div><dt className="text-slate-400">Covered Worker Ward</dt><dd>{selectedStudent.specialCriteria?.isCoveredOccupationWard || '—'} {selectedStudent.specialCriteria?.parentOccupation ? `(${selectedStudent.specialCriteria.parentOccupation})` : ''}</dd></div>
                  <div><dt className="text-slate-400">BPL / Ration Card</dt><dd>{selectedStudent.specialCriteria?.isBplOrRation || '—'}</dd></div>
                  <div><dt className="text-slate-400">Hosteller</dt><dd>{selectedStudent.specialCriteria?.isHosteller || '—'}</dd></div>
                  <div><dt className="text-slate-400">Sportsperson</dt><dd>{selectedStudent.specialCriteria?.isSportsperson || '—'}</dd></div>
                  <div><dt className="text-slate-400">Kanyashree</dt><dd>{selectedStudent.specialCriteria?.isKanyashreeBeneficiary || '—'}</dd></div>
                </dl>
              </div>

              {/* Uploaded Documents Vault (View & Message Only — No Accept/Reject) */}
              <div className="space-y-3">
                <h5 className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[11px] border-b border-slate-100 dark:border-slate-800 pb-1 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Uploaded Documents Vault (Staff View &amp; Message)</span>
                </h5>
                {studentDocsLoading ? (
                  <p className="text-slate-500">Loading uploaded JPEG documents...</p>
                ) : studentDocs.length === 0 ? (
                  <p className="text-slate-500">No documents uploaded by this student yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {studentDocs.map((docItem) => (
                      <div
                        key={docItem.docId}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2.5 bg-slate-50/70 dark:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setLightboxDoc(docItem)}
                            className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-white dark:bg-slate-900 relative group cursor-pointer"
                            title="View full JPEG"
                          >
                            <img src={docItem.jpegDataUrl} alt={docItem.docName} className="w-full h-full object-contain" />
                            <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <Maximize2 className="w-4 h-4 text-white" />
                            </span>
                          </button>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">{docItem.docName}</p>
                            <p className="text-[11px] text-slate-500 truncate">{docItem.fileName}</p>
                            <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                              JPEG · {(docItem.sizeBytes / 1024).toFixed(1)} KB
                            </p>
                          </div>
                        </div>

                        {docItem.staffNote && (
                          <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200">
                            <strong>Staff message:</strong> {docItem.staffNote}
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                          <button
                            type="button"
                            onClick={() => setLightboxDoc(docItem)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            View JPEG
                          </button>
                          <button
                            type="button"
                            onClick={() => openFeedbackModal(selectedStudent, docItem)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            <span>{docItem.staffNote ? 'Edit Message' : 'Message Student'}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Staff Document Feedback Modal (Message Only — No Accept/Reject) */}
      {feedbackTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl max-h-[88vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-6 py-4 shrink-0">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  Message Student: {feedbackTarget.doc.docName}
                </h4>
                <p className="text-[11px] text-slate-500 truncate">
                  {feedbackTarget.studentName} ({feedbackTarget.studentEmail}) · File: {feedbackTarget.doc.fileName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendDocumentFeedback} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>File: {feedbackTarget.doc.fileName}</span>
                  <span className="font-mono">
                    {(feedbackTarget.doc.sizeBytes / 1024).toFixed(1)} KB JPEG · {feedbackTarget.doc.width}×{feedbackTarget.doc.height}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxDoc(feedbackTarget.doc)}
                  className="w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 cursor-pointer"
                >
                  <img
                    src={feedbackTarget.doc.jpegDataUrl}
                    alt={feedbackTarget.doc.docName}
                    className="w-full max-h-64 object-contain mx-auto"
                  />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 dark:text-slate-300">
                  Message to Student (e.g., if &ldquo;{feedbackTarget.doc.fileName}&rdquo; is not up to the mark)
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={600}
                  value={feedbackMessage}
                  onChange={(e) => setFeedbackMessage(e.target.value)}
                  placeholder={`Your "${feedbackTarget.doc.fileName}" is not up to the mark — please upload a clearer copy.`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
                <p className="text-[11px] text-slate-500">
                  Sent directly to the student&apos;s Profile Documents section and notification bell. Staff cannot accept or reject documents.
                </p>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFeedbackTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={feedbackSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{feedbackSaving ? 'Sending...' : 'Send Message to Student'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grievance Inspector & Reply Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[88vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-6 py-4 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {selectedTicket.ticketId}
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                    {selectedTicket.status}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                  {selectedTicket.subject}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>
                    <strong className="text-slate-800 dark:text-slate-200">{selectedTicket.name}</strong> ({selectedTicket.email} · {selectedTicket.phone})
                  </span>
                  <span className="font-mono">{formatTimestamp(selectedTicket.createdAt)}</span>
                </div>
                <p className="text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {selectedTicket.message}
                </p>
              </div>

              <div className="space-y-2.5">
                <h5 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px]">
                  Reply Thread ({selectedTicket.replies?.length || 0})
                </h5>
                {(!selectedTicket.replies || selectedTicket.replies.length === 0) ? (
                  <p className="text-slate-500">No staff replies posted yet.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedTicket.replies.map((rep) => (
                      <div
                        key={rep.id}
                        className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/60 space-y-1"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-semibold text-indigo-700 dark:text-indigo-300">{rep.authorEmail}</span>
                          <span className="font-mono">{formatTimestamp(rep.createdAt)}</span>
                        </div>
                        <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{rep.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form onSubmit={handleGrievanceSubmit} className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">Ticket Status</label>
                    <select
                      value={replyStatus}
                      onChange={(e) => setReplyStatus(e.target.value as GrievanceStatus)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="Open">Open</option>
                      <option value="In progress">In progress</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">
                    Official Reply (visible to student &amp; public ticket status tracker)
                  </label>
                  <textarea
                    rows={3}
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    placeholder="Write a clear response for the student..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={replySaving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{replySaving ? 'Saving...' : 'Send Reply & Update Status'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Document Lightbox */}
      {lightboxDoc && (
        <div className="fixed inset-0 z-[60] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 dark:border-slate-800 text-xs gap-3">
              <div className="min-w-0">
                <p className="font-bold text-slate-900 dark:text-white truncate">{lightboxDoc.docName}</p>
                <p className="text-[11px] text-slate-500 truncate">
                  {lightboxDoc.fileName} · {(lightboxDoc.sizeBytes / 1024).toFixed(1)} KB JPEG
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={lightboxDoc.jpegDataUrl}
                  download={`${lightboxDoc.docName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download JPEG</span>
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxDoc(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-slate-100 dark:bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img src={lightboxDoc.jpegDataUrl} alt={lightboxDoc.docName} className="max-w-full max-h-[70vh] object-contain rounded-lg bg-white" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
