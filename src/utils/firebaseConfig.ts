/**
 * @file firebaseConfig.ts
 * Multi-source Firebase config resolver, snippet parser, and placeholder detector
 * so remixed or self-hosted deployments can connect their own Firebase project seamlessly.
 */

export const CUSTOM_FIREBASE_CONFIG_STORAGE_KEY = 'yogya.custom_firebase_config_v1';

export interface FirebaseConfigObject {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  measurementId?: string;
  firestoreDatabaseId?: string;
}

export type FirebaseConfigSource = 'browser' | 'env' | 'applet-config' | 'unconfigured';

export interface ResolvedFirebaseConfig {
  isConfigured: boolean;
  source: FirebaseConfigSource;
  config: FirebaseConfigObject | null;
  placeholderProjectId?: string;
}

const PLACEHOLDER_TOKENS = new Set([
  'remixed-project-id',
  'your-project-id',
  'your_project_id',
  'my-project-id',
  'my_project_id',
  'your_api_key',
  'your-api-key',
  'my_api_key',
  'your_app_id',
  'your-app-id',
  'placeholder',
  'replace-me',
  'undefined',
  'null'
]);

export function isPlaceholderValue(value?: string | null): boolean {
  if (typeof value !== 'string') return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  if (PLACEHOLDER_TOKENS.has(lower)) return true;
  if (/^(your|replace|placeholder)[-_]/i.test(trimmed)) return true;
  if (/^MY_[A-Z0-9_]+$/.test(trimmed)) return true;
  if (/^<.*>$/.test(trimmed)) return true;
  return false;
}

export function normalizeDatabaseId(raw?: string | null): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '(default)' || isPlaceholderValue(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function normalizeFirebaseConfig(
  raw: Partial<FirebaseConfigObject> | null | undefined
): FirebaseConfigObject | null {
  if (!raw || typeof raw !== 'object') return null;

  const apiKey = typeof raw.apiKey === 'string' ? raw.apiKey.trim() : '';
  const projectId = typeof raw.projectId === 'string' ? raw.projectId.trim() : '';
  const appId = typeof raw.appId === 'string' ? raw.appId.trim() : '';

  if (
    isPlaceholderValue(apiKey) ||
    apiKey.length < 15 ||
    isPlaceholderValue(projectId) ||
    projectId.length < 3 ||
    isPlaceholderValue(appId) ||
    appId.length < 8
  ) {
    return null;
  }

  const rawAuthDomain = typeof raw.authDomain === 'string' ? raw.authDomain.trim() : '';
  const authDomain =
    rawAuthDomain && !isPlaceholderValue(rawAuthDomain)
      ? rawAuthDomain
      : `${projectId}.firebaseapp.com`;

  const rawBucket = typeof raw.storageBucket === 'string' ? raw.storageBucket.trim() : '';
  const storageBucket =
    rawBucket && !isPlaceholderValue(rawBucket)
      ? rawBucket
      : `${projectId}.firebasestorage.app`;

  const messagingSenderId =
    typeof raw.messagingSenderId === 'string' && !isPlaceholderValue(raw.messagingSenderId)
      ? raw.messagingSenderId.trim()
      : '';

  const measurementId =
    typeof raw.measurementId === 'string' && !isPlaceholderValue(raw.measurementId)
      ? raw.measurementId.trim()
      : '';

  const firestoreDatabaseId = normalizeDatabaseId(raw.firestoreDatabaseId);

  const normalized: FirebaseConfigObject = {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId,
    appId
  };

  if (measurementId) normalized.measurementId = measurementId;
  if (firestoreDatabaseId) normalized.firestoreDatabaseId = firestoreDatabaseId;

  return normalized;
}

/**
 * Extracts VITE_FIREBASE_* config from an env object (e.g. import.meta.env).
 */
export function extractEnvFirebaseConfig(
  env?: Record<string, unknown> | null
): Partial<FirebaseConfigObject> | null {
  if (!env || typeof env !== 'object') return null;
  const read = (k: string): string => (typeof env[k] === 'string' ? (env[k] as string).trim() : '');

  const apiKey = read('VITE_FIREBASE_API_KEY');
  const projectId = read('VITE_FIREBASE_PROJECT_ID');
  const appId = read('VITE_FIREBASE_APP_ID');

  if (!apiKey && !projectId && !appId) return null;

  return {
    apiKey,
    authDomain: read('VITE_FIREBASE_AUTH_DOMAIN'),
    projectId,
    storageBucket: read('VITE_FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: read('VITE_FIREBASE_MESSAGING_SENDER_ID'),
    appId,
    measurementId: read('VITE_FIREBASE_MEASUREMENT_ID'),
    firestoreDatabaseId: read('VITE_FIREBASE_DATABASE_ID')
  };
}

/**
 * Safely parses either JSON (firebase-applet-config.json) or a Firebase Console JS snippet
 * (`const firebaseConfig = { apiKey: "...", ... };`) without using eval.
 */
export function parseFirebaseConfigInput(rawText: string): {
  config?: FirebaseConfigObject;
  error?: string;
} {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    return { error: 'Paste your Firebase JSON or SDK snippet first.' };
  }

  // Extract object literal block if pasted as `const firebaseConfig = { ... };`
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return { error: 'Could not find a `{ ... }` Firebase config object.' };
  }
  const objectSlice = trimmed.slice(firstBrace, lastBrace + 1);

  // Attempt strict JSON first
  try {
    const parsed = JSON.parse(objectSlice) as Partial<FirebaseConfigObject>;
    const normalized = normalizeFirebaseConfig(parsed);
    if (normalized) return { config: normalized };
  } catch {
    // Fall through to JS object-literal key extraction
  }

  // Safe field-by-field extraction for JS object literal syntax (supports single/double quotes & unquoted keys)
  const fields = [
    'apiKey',
    'authDomain',
    'projectId',
    'storageBucket',
    'messagingSenderId',
    'appId',
    'measurementId',
    'firestoreDatabaseId'
  ] as const;

  const extracted: Partial<FirebaseConfigObject> = {};
  for (const field of fields) {
    const pattern = new RegExp(
      `(?:["']?${field}["']?)\\s*:\\s*(?:"([^"]*)"|'([^']*)')`,
      'm'
    );
    const match = pattern.exec(objectSlice);
    if (match) {
      const value = (match[1] ?? match[2] ?? '').trim();
      extracted[field] = value;
    }
  }

  const normalized = normalizeFirebaseConfig(extracted);
  if (!normalized) {
    return {
      error:
        'Config must include valid non-placeholder values for apiKey, projectId, and appId.'
    };
  }
  return { config: normalized };
}

export function resolveFirebaseConfig(options: {
  appletConfig?: Partial<FirebaseConfigObject> | null;
  env?: Record<string, unknown> | null;
  storedRaw?: string | null;
}): ResolvedFirebaseConfig {
  // 1. Browser custom config (localStorage)
  if (options.storedRaw && options.storedRaw.trim()) {
    try {
      const parsed = JSON.parse(options.storedRaw) as Partial<FirebaseConfigObject>;
      const normalized = normalizeFirebaseConfig(parsed);
      if (normalized) {
        return { isConfigured: true, source: 'browser', config: normalized };
      }
    } catch {
      // Ignore malformed stored JSON
    }
  }

  // 2. VITE_FIREBASE_* environment variables
  const envCfg = normalizeFirebaseConfig(extractEnvFirebaseConfig(options.env));
  if (envCfg) {
    return { isConfigured: true, source: 'env', config: envCfg };
  }

  // 3. firebase-applet-config.json
  const appletCfg = normalizeFirebaseConfig(options.appletConfig);
  if (appletCfg) {
    return { isConfigured: true, source: 'applet-config', config: appletCfg };
  }

  const placeholderProjectId =
    typeof options.appletConfig?.projectId === 'string'
      ? options.appletConfig.projectId.trim()
      : undefined;

  return {
    isConfigured: false,
    source: 'unconfigured',
    config: null,
    placeholderProjectId
  };
}

export function loadStoredFirebaseConfigRaw(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(CUSTOM_FIREBASE_CONFIG_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveStoredFirebaseConfig(config: FirebaseConfigObject): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_FIREBASE_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export function clearStoredFirebaseConfig(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CUSTOM_FIREBASE_CONFIG_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function formatAppletConfigJson(config: FirebaseConfigObject): string {
  const output: Record<string, string> = {
    projectId: config.projectId,
    appId: config.appId,
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    firestoreDatabaseId: config.firestoreDatabaseId || '(default)',
    storageBucket: config.storageBucket || `${config.projectId}.firebasestorage.app`,
    messagingSenderId: config.messagingSenderId || '',
    measurementId: config.measurementId || ''
  };
  return JSON.stringify(output, null, 2);
}

export function formatEnvSnippet(config: FirebaseConfigObject): string {
  const lines = [
    `VITE_FIREBASE_API_KEY="${config.apiKey}"`,
    `VITE_FIREBASE_AUTH_DOMAIN="${config.authDomain}"`,
    `VITE_FIREBASE_PROJECT_ID="${config.projectId}"`,
    `VITE_FIREBASE_STORAGE_BUCKET="${config.storageBucket || `${config.projectId}.firebasestorage.app`}"`,
    `VITE_FIREBASE_MESSAGING_SENDER_ID="${config.messagingSenderId || ''}"`,
    `VITE_FIREBASE_APP_ID="${config.appId}"`
  ];
  if (config.measurementId) {
    lines.push(`VITE_FIREBASE_MEASUREMENT_ID="${config.measurementId}"`);
  }
  if (config.firestoreDatabaseId) {
    lines.push(`VITE_FIREBASE_DATABASE_ID="${config.firestoreDatabaseId}"`);
  }
  return lines.join('\n');
}
