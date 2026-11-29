/**
 * @file adminService.ts
 * Admin Authentication, Cloud Function RBAC, Audit Logging, Image Compression, and Firestore CRUD.
 */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  signOut
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  addDoc,
  query,
  orderBy,
  limit,
  writeBatch,
  serverTimestamp
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage } from './firebase';
import { runWithAuthSetup, handleFirestoreError, OperationType } from './dataService';
import { fetchRecentSearchQueries } from './searchAnalyticsService';
import scholarshipsData from '../data/scholarships.json';
import {
  Scholarship,
  UserDocument,
  AdminRecord,
  ActivityLogEntry,
  ActivityActionType,
  ChangedFieldDiff,
  SearchQueryLogEntry,
  UploadedDocumentRecord,
  GrievanceTicket,
  GrievanceStatus,
  GrievanceReply,
  IdVerificationRecord
} from '../types';

export const MAX_ADMINS = 3;
export const ADMIN_SLOTS = ['slot1', 'slot2', 'slot3'] as const;
export type AdminSlotId = (typeof ADMIN_SLOTS)[number];

export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const LOCKOUT_STORAGE_KEY = 'yogya.admin_auth_lock';

interface LockoutState {
  failedAttempts: number;
  lockedUntil: number | null;
}

export interface AdminSlotsStatus {
  totalSeats: number;
  occupiedCount: number;
  remainingSeats: number;
  isClosed: boolean;
  occupiedSlots: AdminSlotId[];
}

export function getAdminLockoutState(): LockoutState & { isLocked: boolean; remainingMs: number } {
  try {
    const raw = localStorage.getItem(LOCKOUT_STORAGE_KEY);
    if (!raw) return { failedAttempts: 0, lockedUntil: null, isLocked: false, remainingMs: 0 };
    const parsed = JSON.parse(raw) as LockoutState;
    const now = Date.now();
    if (parsed.lockedUntil && parsed.lockedUntil > now) {
      return {
        failedAttempts: parsed.failedAttempts || MAX_FAILED_LOGIN_ATTEMPTS,
        lockedUntil: parsed.lockedUntil,
        isLocked: true,
        remainingMs: parsed.lockedUntil - now
      };
    }
    if (parsed.lockedUntil && parsed.lockedUntil <= now) {
      localStorage.removeItem(LOCKOUT_STORAGE_KEY);
      return { failedAttempts: 0, lockedUntil: null, isLocked: false, remainingMs: 0 };
    }
    return {
      failedAttempts: parsed.failedAttempts || 0,
      lockedUntil: null,
      isLocked: false,
      remainingMs: 0
    };
  } catch {
    return { failedAttempts: 0, lockedUntil: null, isLocked: false, remainingMs: 0 };
  }
}

export function recordFailedAdminLogin(): LockoutState & { isLocked: boolean; remainingMs: number } {
  const current = getAdminLockoutState();
  const nextAttempts = current.failedAttempts + 1;
  const shouldLock = nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS;
  const nextState: LockoutState = {
    failedAttempts: nextAttempts,
    lockedUntil: shouldLock ? Date.now() + LOCKOUT_DURATION_MS : null
  };
  try {
    localStorage.setItem(LOCKOUT_STORAGE_KEY, JSON.stringify(nextState));
  } catch {
    // ignore storage errors
  }
  return {
    ...nextState,
    isLocked: shouldLock,
    remainingMs: shouldLock ? LOCKOUT_DURATION_MS : 0
  };
}

export function clearAdminLockout(): void {
  try {
    localStorage.removeItem(LOCKOUT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function formatLockCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Reads the 3 fixed adminSlots docs (slot1, slot2, slot3) using getDoc (allow get: if true).
 * Retries once on transient offline/unavailable network errors during SDK initialization.
 */
export async function getAdminSlotsStatus(): Promise<AdminSlotsStatus> {
  const readAllSlots = async () => {
    return Promise.all(
      ADMIN_SLOTS.map(async (slot) => {
        const ref = doc(db, 'adminSlots', slot);
        try {
          return await getDocFromServer(ref);
        } catch (err: any) {
          const msg = String(err?.message || '');
          const code = String(err?.code || '');
          if (code === 'unavailable' || msg.includes('the client is offline')) {
            return await getDoc(ref);
          }
          throw err;
        }
      })
    );
  };

  let snaps;
  try {
    snaps = await readAllSlots();
  } catch (firstErr: any) {
    const msg = String(firstErr?.message || '');
    const code = String(firstErr?.code || '');
    if (code === 'unavailable' || msg.includes('the client is offline')) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      snaps = await readAllSlots();
    } else {
      throw firstErr;
    }
  }

  const occupiedSlots: AdminSlotId[] = [];
  snaps.forEach((snap, idx) => {
    if (snap.exists()) {
      occupiedSlots.push(ADMIN_SLOTS[idx]);
    }
  });
  const occupiedCount = occupiedSlots.length;
  const remainingSeats = Math.max(0, MAX_ADMINS - occupiedCount);
  return {
    totalSeats: MAX_ADMINS,
    occupiedCount,
    remainingSeats,
    isClosed: occupiedCount >= MAX_ADMINS,
    occupiedSlots
  };
}

/**
 * Checks whether the currently signed-in Firebase user has an admins/{uid} doc.
 */
export async function verifyActiveAdminSession(): Promise<{
  isAdmin: boolean;
  adminDoc?: AdminRecord;
}> {
  const fbUser = auth.currentUser;
  if (!fbUser) return { isAdmin: false };

  try {
    const snap = await getDoc(doc(db, 'admins', fbUser.uid));
    if (!snap.exists()) {
      return { isAdmin: false };
    }
    const data = snap.data() as AdminRecord;
    return {
      isAdmin: true,
      adminDoc: {
        ...data,
        uid: snap.id,
        fullName: data.fullName || data.name || data.email
      }
    };
  } catch (err) {
    console.error('Admin verification check error:', err);
    return { isAdmin: false };
  }
}

/**
 * Staff Login:
 * - Enforces 15-minute lockout after 5 failed attempts
 * - Requires admins/{uid} to exist
 * - Signs out immediately and shows "Access denied" otherwise
 */
export async function adminSignIn(email: string, password: string): Promise<{
  success: boolean;
  adminDoc?: AdminRecord;
  error?: string;
  lockedRemainingMs?: number;
}> {
  const lockState = getAdminLockoutState();
  if (lockState.isLocked) {
    return {
      success: false,
      lockedRemainingMs: lockState.remainingMs,
      error: `Access denied. Too many failed attempts. Try again in ${formatLockCountdown(lockState.remainingMs)}.`
    };
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();
    const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);

    const adminSnap = await getDoc(doc(db, 'admins', cred.user.uid));
    if (!adminSnap.exists()) {
      await signOut(auth).catch(() => undefined);
      const nextLock = recordFailedAdminLogin();
      return {
        success: false,
        lockedRemainingMs: nextLock.isLocked ? nextLock.remainingMs : undefined,
        error: nextLock.isLocked
          ? `Access denied. Account locked for 15 minutes after ${MAX_FAILED_LOGIN_ATTEMPTS} failed attempts.`
          : 'Access denied'
      };
    }

    const data = adminSnap.data() as AdminRecord;
    clearAdminLockout();
    return {
      success: true,
      adminDoc: {
        ...data,
        uid: adminSnap.id,
        fullName: data.fullName || data.name || data.email
      }
    };
  } catch (err: any) {
    const code = typeof err?.code === 'string' ? err.code : '';
    const isExpectedAuthRejection =
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-email';
    if (isExpectedAuthRejection) {
      console.warn('Admin login rejected:', code);
    } else {
      console.error(code || 'admin/login-failed', err);
    }
    const nextLock = recordFailedAdminLogin();
    return {
      success: false,
      lockedRemainingMs: nextLock.isLocked ? nextLock.remainingMs : undefined,
      error: nextLock.isLocked
        ? `Access denied. Too many failed attempts. Try again in ${formatLockCountdown(nextLock.remainingMs)}.`
        : 'Access denied'
    };
  }
}

/**
 * First-3-Wins Staff Signup:
 * - Creates Auth user with email & password
 * - Atomically claims slot1, slot2, or slot3 AND creates admins/{uid} in ONE writeBatch
 * - If all 3 slots fail, deletes the created Auth user (cred.user.delete()) and returns "Staff registration is closed"
 */
export async function registerAdminFirstThreeWins(params: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{
  success: boolean;
  slot?: AdminSlotId;
  registrationClosed?: boolean;
  error?: string;
}> {
  return runWithAuthSetup(async () => {
    const trimmedName = params.fullName.trim().slice(0, 100);
    const normalizedEmail = params.email.trim().toLowerCase().slice(0, 120);

    try {
      const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, params.password);
      await cred.user.getIdToken(true).catch(() => undefined);

      let claimedSlot: AdminSlotId | null = null;
      for (const slot of ADMIN_SLOTS) {
        try {
          const slotRef = doc(db, 'adminSlots', slot);
          const existing = await getDoc(slotRef);
          if (existing.exists()) {
            continue;
          }

          const batch = writeBatch(db);
          batch.set(slotRef, { uid: cred.user.uid });
          batch.set(doc(db, 'admins', cred.user.uid), {
            slot,
            email: normalizedEmail,
            fullName: trimmedName,
            createdAt: serverTimestamp()
          });
          await batch.commit();
          claimedSlot = slot;
          break;
        } catch (slotErr: any) {
          console.warn(`Admin slot ${slot} attempt skipped:`, slotErr?.code || slotErr?.message);
        }
      }

      if (!claimedSlot) {
        try {
          await cred.user.delete();
        } catch (delErr: any) {
          console.error(delErr?.code || 'admin/delete-user-failed', delErr);
          await signOut(auth).catch(() => undefined);
        }
        return {
          success: false,
          registrationClosed: true,
          error: 'Staff registration is closed'
        };
      }

      await updateProfile(cred.user, { displayName: trimmedName }).catch(() => undefined);

      clearAdminLockout();
      return {
        success: true,
        slot: claimedSlot
      };
    } catch (err: any) {
      console.error(err?.code || 'admin/signup-error', err);
      if (err?.code === 'auth/email-already-in-use') {
        return {
          success: false,
          error: 'An account with this email already exists. Please use Staff Login.'
        };
      }
      if (err?.code === 'auth/weak-password') {
        return {
          success: false,
          error: 'Password must be at least 8 characters and include a letter and a number.'
        };
      }
      if (err?.code === 'auth/invalid-email') {
        return { success: false, error: 'Please enter a valid email address.' };
      }
      if (err?.code === 'auth/operation-not-allowed') {
        return { success: false, error: 'Email/Password sign-in is disabled in Firebase Authentication.' };
      }
      if (err?.code === 'auth/network-request-failed') {
        return { success: false, error: 'Network error. Check your internet connection and try again.' };
      }
      return { success: false, error: err?.message || 'Unable to register staff account.' };
    }
  });
}

export async function adminChangePassword(
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    return { success: false, error: 'No signed-in admin user.' };
  }
  try {
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
    return { success: true };
  } catch (err: any) {
    console.error(err?.code || 'admin/change-password-error', err);
    if (err?.code === 'auth/wrong-password' || err?.code === 'auth/invalid-credential') {
      return { success: false, error: 'Current password is incorrect.' };
    }
    if (err?.code === 'auth/weak-password') {
      return { success: false, error: 'New password must be at least 8 characters with letters and numbers.' };
    }
    return { success: false, error: err?.message || 'Failed to update password.' };
  }
}

/**
 * Helper to parse numeric INR amount from free-form scholarship amount strings
 */
export function parseAmountValue(amountStr?: string): number {
  if (!amountStr) return 0;
  const cleaned = amountStr.replace(/,/g, '');
  const match = cleaned.match(/\d+/);
  if (!match) return 0;
  const num = parseInt(match[0], 10);
  if (/lakh/i.test(amountStr) && num < 1000) {
    return num * 100000;
  }
  return num;
}

/**
 * Normalizes a scholarship object for Firestore storage
 */
export function normalizeScholarshipForFirestore(s: Scholarship): Record<string, any> {
  const deadline = s.timeline?.lastDate || s.deadline || '';
  const amountValue =
    typeof s.amountValue === 'number' && s.amountValue > 0
      ? s.amountValue
      : Math.max(1, parseAmountValue(s.amount));

  const payload: Record<string, any> = {
    id: s.id,
    name: s.name.trim(),
    provider: s.provider,
    type: s.type || s.provider,
    level: Array.isArray(s.level) && s.level.length > 0 ? s.level : ['UG'],
    eligibilityText: s.eligibilityText || { en: '', hi: '', bn: '' },
    structuredRules: s.structuredRules || {},
    ...(s.criteria ? { criteria: s.criteria } : {}),
    documentsRequired: Array.isArray(s.documentsRequired) ? s.documentsRequired : [],
    status: s.status || 'OPEN',
    publishStatus: s.publishStatus || 'Published',
    featured: !!s.featured,
    imageUrl: s.imageUrl || '',
    deadline,
    timeline: s.timeline || { lastDate: deadline },
    portalUrl: s.portalUrl || s.applyLink || '',
    applyLink: s.applyLink || s.portalUrl || '',
    amount: s.amount || `₹${amountValue.toLocaleString('en-IN')}`,
    amountValue,
    amountFrequency: s.amountFrequency || 'per_year',
    description: s.description || { en: '', hi: '', bn: '' },
    howToApply: s.howToApply || { en: '', hi: '', bn: '' },
    isDeleted: !!s.isDeleted
  };

  return payload;
}

/**
 * Computes field-level diff old -> new for audit logs
 */
export function computeScholarshipDiff(
  oldDoc: Partial<Scholarship> | null,
  newDoc: Partial<Scholarship>
): Record<string, ChangedFieldDiff> {
  const keysToTrack: (keyof Scholarship)[] = [
    'name',
    'provider',
    'status',
    'publishStatus',
    'featured',
    'amount',
    'amountValue',
    'amountFrequency',
    'deadline',
    'portalUrl',
    'imageUrl',
    'isDeleted',
    'level',
    'documentsRequired',
    'structuredRules',
    'criteria',
    'timeline',
    'description',
    'eligibilityText',
    'howToApply'
  ];

  const diff: Record<string, ChangedFieldDiff> = {};

  keysToTrack.forEach((key) => {
    const oldVal = oldDoc ? oldDoc[key] : undefined;
    const newVal = newDoc[key];
    const oldSerialized = JSON.stringify(oldVal ?? null);
    const newSerialized = JSON.stringify(newVal ?? null);
    if (oldSerialized !== newSerialized) {
      diff[String(key)] = {
        old: key === 'imageUrl' && typeof oldVal === 'string' && oldVal.length > 120 ? '[image]' : oldVal ?? null,
        new: key === 'imageUrl' && typeof newVal === 'string' && newVal.length > 120 ? '[image]' : newVal ?? null
      };
    }
  });

  return diff;
}

export async function writeActivityLog(params: {
  action: ActivityActionType;
  scholarshipId: string;
  scholarshipName?: string;
  changedFields: Record<string, ChangedFieldDiff>;
}): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser) return;
  try {
    await addDoc(collection(db, 'activityLogs'), {
      adminUid: fbUser.uid,
      adminEmail: (fbUser.email || '').toLowerCase(),
      action: params.action,
      scholarshipId: params.scholarshipId,
      scholarshipName: params.scholarshipName || '',
      changedFields: params.changedFields,
      timestamp: serverTimestamp()
    });
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}

export interface AdminDashboardSnapshot {
  scholarships: Scholarship[];
  students: UserDocument[];
  admins: AdminRecord[];
  activityLogs: ActivityLogEntry[];
  searchQueries: SearchQueryLogEntry[];
  grievances: GrievanceTicket[];
  firestoreScholarshipCount: number;
}

/**
 * Fetches full Admin Dashboard dataset from Firestore
 */
export async function fetchAdminDashboardData(): Promise<AdminDashboardSnapshot> {
  const [scholSnap, usersSnap, adminsSnap, logsSnap, searchQueries, grievances] = await Promise.all([
    getDocs(collection(db, 'scholarships')),
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'admins')),
    getDocs(query(collection(db, 'activityLogs'), orderBy('timestamp', 'desc'), limit(200))),
    fetchRecentSearchQueries(500).catch((err) => {
      console.warn('Could not load searchQueries analytics:', err);
      return [] as SearchQueryLogEntry[];
    }),
    fetchAllGrievances().catch((err) => {
      console.warn('Could not load grievances:', err);
      return [] as GrievanceTicket[];
    })
  ]);

  const firestoreScholarships: Scholarship[] = [];
  scholSnap.forEach((d) => {
    const data = d.data() as Scholarship;
    firestoreScholarships.push({
      ...data,
      id: d.id,
      publishStatus: data.publishStatus || 'Published',
      isDeleted: !!data.isDeleted
    });
  });

  const students: UserDocument[] = [];
  usersSnap.forEach((d) => {
    students.push({ ...(d.data() as UserDocument), uid: d.id });
  });

  const admins: AdminRecord[] = [];
  adminsSnap.forEach((d) => {
    const data = d.data() as AdminRecord;
    admins.push({
      ...data,
      uid: d.id,
      fullName: data.fullName || data.name || data.email
    });
  });
  admins.sort((a, b) => (a.slot || 'slot9').localeCompare(b.slot || 'slot9'));

  const activityLogs: ActivityLogEntry[] = [];
  logsSnap.forEach((d) => {
    activityLogs.push({ id: d.id, ...(d.data() as Omit<ActivityLogEntry, 'id'>) });
  });

  return {
    scholarships: firestoreScholarships,
    students,
    admins,
    activityLogs,
    searchQueries,
    grievances,
    firestoreScholarshipCount: firestoreScholarships.length
  };
}

export async function saveAdminScholarship(
  scholarship: Scholarship,
  existing: Scholarship | null,
  actionOverride?: ActivityActionType
): Promise<Scholarship> {
  const fbUser = auth.currentUser;
  if (!fbUser) throw new Error('Authentication required.');

  const normalized = normalizeScholarshipForFirestore(scholarship);
  const docRef = doc(db, 'scholarships', scholarship.id);
  const diff = computeScholarshipDiff(existing, normalized as Scholarship);

  const payload = {
    ...normalized,
    updatedAt: serverTimestamp(),
    updatedBy: fbUser.uid,
    ...(existing ? {} : { createdAt: serverTimestamp(), createdBy: fbUser.uid })
  };

  await setDoc(docRef, payload, { merge: true });

  const inferredAction: ActivityActionType =
    actionOverride ||
    (!existing
      ? 'create'
      : existing.publishStatus !== normalized.publishStatus && normalized.publishStatus === 'Published'
      ? 'publish'
      : 'update');

  await writeActivityLog({
    action: inferredAction,
    scholarshipId: scholarship.id,
    scholarshipName: scholarship.name,
    changedFields: diff
  });

  return {
    ...(normalized as Scholarship),
    updatedAt: new Date().toISOString()
  };
}

export async function duplicateAdminScholarship(source: Scholarship): Promise<Scholarship> {
  const suffix = Math.random().toString(36).slice(2, 6);
  const newId = `${source.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60)}-copy-${suffix}`;
  const clone: Scholarship = {
    ...source,
    id: newId,
    name: `${source.name} (Copy)`,
    publishStatus: 'Draft',
    featured: false,
    isDeleted: false
  };
  return saveAdminScholarship(clone, null, 'duplicate');
}

export async function toggleScholarshipVisibility(scholarship: Scholarship): Promise<Scholarship> {
  const nextPublishStatus = scholarship.publishStatus === 'Published' ? 'Draft' : 'Published';
  const updated: Scholarship = {
    ...scholarship,
    publishStatus: nextPublishStatus
  };
  return saveAdminScholarship(
    updated,
    scholarship,
    nextPublishStatus === 'Published' ? 'publish' : 'hide'
  );
}

export async function softDeleteScholarship(scholarship: Scholarship): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser) throw new Error('Authentication required.');

  const docRef = doc(db, 'scholarships', scholarship.id);
  await updateDoc(docRef, {
    isDeleted: true,
    deletedAt: serverTimestamp(),
    deletedBy: fbUser.uid,
    updatedAt: serverTimestamp(),
    updatedBy: fbUser.uid
  });

  await writeActivityLog({
    action: 'soft_delete',
    scholarshipId: scholarship.id,
    scholarshipName: scholarship.name,
    changedFields: {
      isDeleted: { old: false, new: true }
    }
  });
}

export async function restoreScholarship(scholarship: Scholarship): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser) throw new Error('Authentication required.');

  const docRef = doc(db, 'scholarships', scholarship.id);
  await updateDoc(docRef, {
    isDeleted: false,
    deletedAt: null,
    deletedBy: null,
    updatedAt: serverTimestamp(),
    updatedBy: fbUser.uid
  });

  await writeActivityLog({
    action: 'restore',
    scholarshipId: scholarship.id,
    scholarshipName: scholarship.name,
    changedFields: {
      isDeleted: { old: true, new: false }
    }
  });
}

/**
 * Seeds all bundled starter scholarships into Firestore collection `scholarships`
 * so every scheme can be edited, hidden, or soft-deleted in Firestore.
 */
export async function seedStarterDirectoryToFirestore(): Promise<number> {
  const fbUser = auth.currentUser;
  if (!fbUser) throw new Error('Authentication required.');

  const starter = scholarshipsData as Scholarship[];
  const existingSnap = await getDocs(collection(db, 'scholarships'));
  const existingIds = new Set<string>();
  existingSnap.forEach((d) => existingIds.add(d.id));

  const missing = starter.filter((s) => !existingIds.has(s.id));
  if (missing.length === 0) return 0;

  // Firestore batches max 500 ops; chunk cleanly at 100
  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100);
    const batch = writeBatch(db);
    chunk.forEach((item) => {
      const normalized = normalizeScholarshipForFirestore({
        ...item,
        publishStatus: 'Published',
        isDeleted: false
      });
      batch.set(doc(db, 'scholarships', item.id), {
        ...normalized,
        createdAt: serverTimestamp(),
        createdBy: fbUser.uid,
        updatedAt: serverTimestamp(),
        updatedBy: fbUser.uid
      });
    });
    await batch.commit();
  }

  await writeActivityLog({
    action: 'seed_directory',
    scholarshipId: 'starter-directory',
    scholarshipName: `Imported ${missing.length} starter schemes`,
    changedFields: {
      seededCount: { old: existingIds.size, new: existingIds.size + missing.length }
    }
  });

  return missing.length;
}

/**
 * Compress a cropped canvas to guaranteed < 280 KB data URL (WebP or JPEG),
 * then attempt Firebase Storage upload with automatic Firestore compressed fallback.
 */
export async function compressCanvasUnder300KB(
  canvas: HTMLCanvasElement
): Promise<{ dataUrl: string; blob: Blob; sizeKB: number }> {
  const maxBytes = 280 * 1024;
  let currentCanvas = canvas;
  let quality = 0.86;
  let mimeType = 'image/jpeg';

  // Try webp support first for smaller footprint
  const testWebp = canvas.toDataURL('image/webp', 0.8);
  if (testWebp.startsWith('data:image/webp')) {
    mimeType = 'image/webp';
  }

  let dataUrl = currentCanvas.toDataURL(mimeType, quality);

  while (dataUrl.length * 0.75 > maxBytes && quality > 0.35) {
    quality -= 0.1;
    dataUrl = currentCanvas.toDataURL(mimeType, quality);
  }

  // Downscale iteratively if still > 280KB
  while (dataUrl.length * 0.75 > maxBytes && currentCanvas.width > 480) {
    const scaled = document.createElement('canvas');
    scaled.width = Math.round(currentCanvas.width * 0.75);
    scaled.height = Math.round(currentCanvas.height * 0.75);
    const ctx = scaled.getContext('2d');
    if (!ctx) break;
    ctx.drawImage(currentCanvas, 0, 0, scaled.width, scaled.height);
    currentCanvas = scaled;
    dataUrl = currentCanvas.toDataURL(mimeType, 0.72);
  }

  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const sizeKB = Math.round(blob.size / 1024);
  return { dataUrl, blob, sizeKB };
}

export async function uploadScholarshipImage(
  canvas: HTMLCanvasElement,
  scholarshipId: string
): Promise<{ url: string; method: 'storage' | 'firestore_compressed'; sizeKB: number }> {
  const { dataUrl, blob, sizeKB } = await compressCanvasUnder300KB(canvas);

  // Attempt Firebase Storage with a 6s timeout; fall back cleanly to <300KB compressed Firestore data URL if Storage isn't provisioned/CORS-blocked
  try {
    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
    const storageRef = ref(storage, `scholarships/${scholarshipId}-${Date.now()}.${ext}`);
    const uploadPromise = uploadBytes(storageRef, blob, { contentType: blob.type }).then(() =>
      getDownloadURL(storageRef)
    );
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Storage upload timeout')), 6000)
    );
    const downloadUrl = await Promise.race([uploadPromise, timeoutPromise]);
    return { url: downloadUrl, method: 'storage', sizeKB };
  } catch (err) {
    console.warn('Firebase Storage unavailable or blocked; using compressed <300KB Firestore image fallback:', err);
    return { url: dataUrl, method: 'firestore_compressed', sizeKB };
  }
}

/**
 * ADMIN: Read access to a student's uploaded documents (users/{uid}/documents)
 */
export async function fetchStudentDocumentsForAdmin(uid: string): Promise<UploadedDocumentRecord[]> {
  if (!uid) return [];
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'documents'));
    const list: UploadedDocumentRecord[] = [];
    snap.forEach((d) => {
      list.push({ ...(d.data() as UploadedDocumentRecord), docId: d.id });
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/documents`);
    throw err;
  }
}

export interface StudentUploadedDocumentEntry {
  student: UserDocument;
  doc: UploadedDocumentRecord;
}

/**
 * ADMIN: Fetch all student-uploaded JPEG documents across registered students (in batches of 10).
 */
export async function fetchAllStudentDocumentsForAdmin(
  students: UserDocument[]
): Promise<StudentUploadedDocumentEntry[]> {
  const results: StudentUploadedDocumentEntry[] = [];
  for (let i = 0; i < students.length; i += 10) {
    const chunk = students.slice(i, i + 10);
    const chunkLists = await Promise.all(
      chunk.map(async (student) => {
        try {
          const docs = await fetchStudentDocumentsForAdmin(student.uid);
          return docs.map((docItem) => ({ student, doc: docItem }));
        } catch {
          return [] as StudentUploadedDocumentEntry[];
        }
      })
    );
    chunkLists.forEach((entries) => results.push(...entries));
  }
  results.sort((a, b) =>
    String(b.doc.updatedAt || b.doc.uploadedAt || '').localeCompare(
      String(a.doc.updatedAt || a.doc.uploadedAt || '')
    )
  );
  return results;
}

/**
 * ADMIN: Send a feedback message on a student's uploaded file (NO accept/reject status).
 */
export async function sendStaffDocumentFeedback(params: {
  uid: string;
  docId: string;
  docName: string;
  fileName: string;
  message: string;
}): Promise<{ staffNote: string; staffNoteBy: string; staffNoteAt: string; updatedAt: string }> {
  const fbUser = auth.currentUser;
  if (!fbUser) throw new Error('Staff authentication required.');

  const trimmedMsg = params.message.trim().slice(0, 600);
  if (!trimmedMsg) {
    throw new Error('Please enter a message for the student.');
  }

  const nowIso = new Date().toISOString();
  const staffEmail = (fbUser.email || fbUser.uid).toLowerCase().slice(0, 120);
  const targetDocPath = `users/${params.uid}/documents/${params.docId}`;

  try {
    await updateDoc(doc(db, 'users', params.uid, 'documents', params.docId), {
      staffNote: trimmedMsg,
      staffNoteBy: staffEmail,
      staffNoteAt: nowIso,
      updatedAt: nowIso
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, targetDocPath);
    throw err;
  }

  await addDoc(collection(db, 'users', params.uid, 'notifications'), {
    kind: 'system',
    title: `Staff message on "${(params.fileName || params.docName).slice(0, 110)}"`.slice(0, 160),
    body: trimmedMsg,
    link: '/profile#profile-documents',
    urgency: 'warning',
    read: false,
    createdAt: serverTimestamp()
  }).catch((err) => {
    handleFirestoreError(err, OperationType.CREATE, `users/${params.uid}/notifications`);
  });

  await writeActivityLog({
    action: 'document_feedback',
    scholarshipId: `${params.uid}_${params.docId}`.slice(0, 128),
    scholarshipName: `${params.docName} (${params.fileName})`.slice(0, 140),
    changedFields: {
      staffNote: { old: null, new: trimmedMsg }
    }
  });

  return {
    staffNote: trimmedMsg,
    staffNoteBy: staffEmail,
    staffNoteAt: nowIso,
    updatedAt: nowIso
  };
}

/**
 * ADMIN: Verify or request re-upload for a student's Account Verification ID (users/{uid}.idVerification).
 * Approving sets status = 'Verified', granting the Verified badge on their account and Application Kit PDFs.
 */
export async function reviewStudentIdVerification(params: {
  student: UserDocument;
  decision: 'Verified' | 'Rejected';
  rejectionReason?: string;
}): Promise<IdVerificationRecord> {
  const fbUser = auth.currentUser;
  if (!fbUser) throw new Error('Staff authentication required.');

  const staffEmail = (fbUser.email || fbUser.uid).toLowerCase().slice(0, 120);
  const nowIso = new Date().toISOString();
  const prev = params.student.idVerification;
  const trimmedReason = (params.rejectionReason || '').trim().slice(0, 400);

  const nextVerification: IdVerificationRecord = {
    status: params.decision,
    idType: prev?.idType || 'government_id',
    documentId: prev?.documentId || 'id-proof',
    fileName: prev?.fileName || '',
    submittedAt: prev?.submittedAt || nowIso,
    reviewedAt: nowIso,
    reviewedBy: staffEmail,
    rejectionReason: params.decision === 'Rejected' ? trimmedReason : ''
  };

  try {
    await updateDoc(doc(db, 'users', params.student.uid), {
      idVerification: nextVerification,
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${params.student.uid}`);
    throw err;
  }

  await addDoc(collection(db, 'users', params.student.uid, 'notifications'), {
    kind: 'verification',
    title: params.decision === 'Verified' ? 'Account Verified ✓' : 'ID Verification Needs Re-upload',
    body:
      params.decision === 'Verified'
        ? 'Your uploaded ID document has been verified by Yogya staff. Your Verified badge is now active on your account and Application Kit PDFs.'
        : trimmedReason ||
          'Your uploaded ID document could not be verified. Please upload a clearer photo or scan in your Profile.',
    link: '/profile',
    urgency: params.decision === 'Verified' ? 'success' : 'warning',
    read: false,
    createdAt: serverTimestamp()
  }).catch((err) => {
    handleFirestoreError(err, OperationType.CREATE, `users/${params.student.uid}/notifications`);
  });

  await writeActivityLog({
    action: 'id_verification_review',
    scholarshipId: params.student.uid,
    scholarshipName: `${params.student.fullName || params.student.email} (${params.decision})`.slice(0, 140),
    changedFields: {
      idVerificationStatus: {
        old: prev?.status || 'Unsubmitted',
        new: params.decision
      }
    }
  });

  return nextVerification;
}

/**
 * ADMIN: Fetch all Help & Support grievance tickets
 */
export async function fetchAllGrievances(): Promise<GrievanceTicket[]> {
  const q = query(collection(db, 'grievances'), orderBy('createdAt', 'desc'), limit(200));
  const snap = await getDocs(q);
  const tickets: GrievanceTicket[] = [];
  snap.forEach((d) => {
    tickets.push({ ...(d.data() as GrievanceTicket), ticketId: d.id });
  });
  return tickets;
}

/**
 * ADMIN: Reply to a grievance, update status in grievances/{id} & grievanceStatus/{id}, and notify student if signed in
 */
export async function replyAndUpdateGrievance(
  ticket: GrievanceTicket,
  status: GrievanceStatus,
  replyMessage: string
): Promise<GrievanceTicket> {
  const fbUser = auth.currentUser;
  if (!fbUser) throw new Error('Staff authentication required.');

  const trimmedReply = replyMessage.trim();
  const nowIso = new Date().toISOString();
  const authorEmail = (fbUser.email || 'staff@yogya').toLowerCase();

  const nextReplies: GrievanceReply[] = Array.isArray(ticket.replies) ? [...ticket.replies] : [];
  if (trimmedReply) {
    nextReplies.push({
      id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      message: trimmedReply,
      authorEmail,
      authorRole: 'admin',
      createdAt: nowIso
    });
  }

  const latestReply =
    trimmedReply ||
    (nextReplies.length > 0 ? nextReplies[nextReplies.length - 1].message : '');
  const latestReplyAt =
    trimmedReply
      ? nowIso
      : nextReplies.length > 0
      ? nextReplies[nextReplies.length - 1].createdAt
      : null;

  const batch = writeBatch(db);
  batch.update(doc(db, 'grievances', ticket.ticketId), {
    status,
    replies: nextReplies,
    updatedAt: serverTimestamp()
  });

  batch.update(doc(db, 'grievanceStatus', ticket.ticketId), {
    status,
    latestReply,
    latestReplyAt,
    updatedAt: serverTimestamp()
  });

  await batch.commit();

  if (ticket.uid) {
    await addDoc(collection(db, 'users', ticket.uid, 'notifications'), {
      kind: 'grievance',
      title: `Grievance ${ticket.ticketId}: ${status}`,
      body: trimmedReply
        ? `Staff reply: ${trimmedReply}`
        : `Your support ticket status changed to ${status}.`,
      link: `/track-grievance?ticketId=${encodeURIComponent(ticket.ticketId)}`,
      urgency: status === 'Resolved' ? 'success' : status === 'In progress' ? 'pending' : 'info',
      read: false,
      createdAt: serverTimestamp()
    }).catch((err) => console.warn('Could not notify student of grievance reply:', err));
  }

  return {
    ...ticket,
    status,
    replies: nextReplies,
    updatedAt: nowIso
  };
}
