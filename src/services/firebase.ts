/**
 * @file firebase.ts
 * Real Firebase initialization and client instances for Yogya.
 */

import { initializeApp, getApps, getApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
  type Firestore
} from 'firebase/firestore';
import { getFunctions, type Functions } from 'firebase/functions';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import { getAnalytics, isSupported } from 'firebase/analytics';
import firebaseConfig from '../../firebase-applet-config.json';
import type { LanguageCode } from '../types';
import { translateKey } from './i18n';
import {
  resolveFirebaseConfig,
  loadStoredFirebaseConfigRaw,
  normalizeDatabaseId,
  type FirebaseConfigObject,
  type FirebaseConfigSource
} from '../utils/firebaseConfig';

const resolved = resolveFirebaseConfig({
  appletConfig: firebaseConfig as Partial<FirebaseConfigObject>,
  env: typeof import.meta !== 'undefined' ? (import.meta as any).env : undefined,
  storedRaw: loadStoredFirebaseConfigRaw()
});

export const isFirebaseConfigured: boolean = resolved.isConfigured;
export const firebaseConfigSource: FirebaseConfigSource = resolved.source;
export const activeFirebaseConfig: FirebaseConfigObject | null = resolved.config;
export const firebaseProjectId: string = resolved.config?.projectId || '';
export const firestoreDatabaseId: string = resolved.config?.firestoreDatabaseId || '(default)';

function createFirestoreInstance(targetApp: FirebaseApp, databaseId?: string): Firestore {
  const settings = { experimentalAutoDetectLongPolling: true };
  const normalizedDbId = normalizeDatabaseId(databaseId);
  try {
    return normalizedDbId
      ? initializeFirestore(targetApp, settings, normalizedDbId)
      : initializeFirestore(targetApp, settings);
  } catch {
    return normalizedDbId
      ? getFirestore(targetApp, normalizedDbId)
      : getFirestore(targetApp);
  }
}

export const app: FirebaseApp =
  resolved.isConfigured && resolved.config
    ? !getApps().length
      ? initializeApp(resolved.config)
      : getApp()
    : (null as unknown as FirebaseApp);

export const auth: Auth =
  resolved.isConfigured && app ? getAuth(app) : (null as unknown as Auth);

export const functions: Functions =
  resolved.isConfigured && app ? getFunctions(app) : (null as unknown as Functions);

export const storage: FirebaseStorage =
  resolved.isConfigured && app ? getStorage(app) : (null as unknown as FirebaseStorage);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

export const db: Firestore =
  resolved.isConfigured && app
    ? createFirestoreInstance(app, resolved.config?.firestoreDatabaseId)
    : (null as unknown as Firestore);

// Non-blocking connection verification against Firestore server
if (typeof window !== 'undefined' && resolved.isConfigured && db) {
  getDocFromServer(doc(db, 'test', 'connection')).catch((error: any) => {
    if (error?.message?.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.', error);
    }
  });
}

// Safe Analytics initialization
export const initAnalytics = async () => {
  if (typeof window !== 'undefined' && resolved.isConfigured && app) {
    try {
      const supported = await isSupported();
      if (supported) {
        return getAnalytics(app);
      }
    } catch {
      // Optional analytics
    }
  }
  return null;
};

initAnalytics();

/**
 * Probes a candidate Firebase config using a temporary secondary FirebaseApp instance
 * so remixers can verify connectivity before connecting their project.
 */
export async function testFirebaseConnection(candidate: FirebaseConfigObject): Promise<{
  ok: boolean;
  needsRulesDeploy?: boolean;
  message: string;
}> {
  const probeName = `__yogya_probe_${Date.now()}`;
  let tempApp: FirebaseApp | null = null;
  try {
    tempApp = initializeApp(candidate, probeName);
    getAuth(tempApp);
    const probeDb = createFirestoreInstance(tempApp, candidate.firestoreDatabaseId);
    await getDocFromServer(doc(probeDb, 'test', 'connection'));
    return {
      ok: true,
      message: `Connected cleanly to project "${candidate.projectId}" (${candidate.firestoreDatabaseId || '(default)'}).`
    };
  } catch (error: any) {
    const code = String(error?.code || '');
    const msg = String(error?.message || '');
    if (code === 'permission-denied' || code === 'firestore/permission-denied' || /insufficient permissions/i.test(msg)) {
      return {
        ok: true,
        needsRulesDeploy: true,
        message: `Reachable project "${candidate.projectId}", but Firestore rules are not deployed yet. Copy and deploy firestore.rules to finish setup.`
      };
    }
    if (code === 'auth/invalid-api-key' || /api-key-not-valid/i.test(msg)) {
      return { ok: false, message: 'Invalid Firebase API key. Double-check the apiKey from Project Settings.' };
    }
    if (msg.includes('the client is offline') || code === 'unavailable' || code === 'firestore/unavailable') {
      return {
        ok: false,
        message: `Could not reach Firestore for "${candidate.projectId}" (${candidate.firestoreDatabaseId || '(default)'}). Confirm Firestore is created and the database ID is correct.`
      };
    }
    return {
      ok: false,
      message: msg || `Unable to connect (${code || 'unknown error'}).`
    };
  } finally {
    if (tempApp) {
      await deleteApp(tempApp).catch(() => undefined);
    }
  }
}

function getStoredLang(): LanguageCode {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('yogya.lang') || localStorage.getItem('yogya_lang');
    if (saved === 'en' || saved === 'hi' || saved === 'bn') return saved;
  }
  return 'en';
}

/**
 * Format Firebase Auth and Firestore errors into clear, actionable localized messages
 */
export function formatFirebaseAuthError(error: any, lang?: LanguageCode): string {
  const activeLang = lang || getStoredLang();
  if (!error) return translateKey('err.unknown', activeLang) || 'An unknown error occurred. Please try again.';

  const code: string = typeof error?.code === 'string' ? error.code : '';
  const message: string = typeof error?.message === 'string' ? error.message : '';

  const expectedUserCodes = new Set([
    'auth/wrong-password',
    'auth/invalid-credential',
    'auth/user-not-found',
    'auth/email-already-in-use',
    'auth/weak-password',
    'auth/invalid-email',
    'auth/popup-closed-by-user',
    'auth/cancelled-popup-request',
    'auth/popup-blocked'
  ]);

  if (expectedUserCodes.has(code)) {
    console.warn(code, message || '(expected auth rejection)');
  } else {
    console.error(code || 'firebase/unknown-error', message || '(no message)', error);
  }

  const domain = typeof window !== 'undefined' ? window.location.hostname : 'current domain';

  switch (code) {
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return translateKey('err.auth.wrong_credential', activeLang);
    case 'auth/user-not-found':
      return translateKey('err.auth.user_not_found', activeLang);
    case 'auth/email-already-in-use':
      return translateKey('err.auth.email_in_use', activeLang);
    case 'auth/weak-password':
      return translateKey('val.password_weak', activeLang);
    case 'auth/operation-not-allowed':
      return translateKey('err.auth.operation_not_allowed', activeLang);
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return translateKey('err.auth.popup_closed', activeLang);
    case 'auth/popup-blocked':
      return translateKey('err.auth.popup_blocked', activeLang);
    case 'auth/network-request-failed':
      return translateKey('err.auth.network', activeLang);
    case 'auth/unauthorized-domain':
      return translateKey('err.auth.unauthorized_domain', activeLang, { domain });
    case 'auth/invalid-email':
      return translateKey('val.email_invalid', activeLang);
    case 'auth/user-disabled':
      return translateKey('err.auth.user_disabled', activeLang);
    case 'auth/too-many-requests':
      return translateKey('err.auth.too_many_requests', activeLang);
    case 'auth/requires-recent-login':
      return translateKey('err.auth.requires_recent_login', activeLang);
    case 'auth/account-exists-with-different-credential':
      return translateKey('err.auth.account_exists_different_cred', activeLang);
    case 'auth/invalid-api-key':
      return translateKey('err.auth.invalid_api_key', activeLang);
    case 'auth/internal-error':
      return translateKey('err.auth.internal_error', activeLang);
    case 'auth/admin-restricted-operation':
      return translateKey('err.auth.admin_restricted', activeLang);
    case 'permission-denied':
    case 'firestore/permission-denied':
      return translateKey('err.firestore.permission_denied', activeLang);
    case 'unavailable':
    case 'firestore/unavailable':
      return translateKey('err.firestore.unavailable', activeLang);
    case 'failed-precondition':
    case 'firestore/failed-precondition':
      return translateKey('err.firestore.failed_precondition', activeLang);
    case 'not-found':
    case 'firestore/not-found':
      return translateKey('err.firestore.not_found', activeLang);
    default:
      if (/permission-denied|insufficient permissions/i.test(message)) {
        return translateKey('err.firestore.permission_denied', activeLang);
      }
      if (code) {
        return `${message || translateKey('err.unknown', activeLang)} (${code})`;
      }
      return message || translateKey('err.unknown', activeLang);
  }
}

export default app;
