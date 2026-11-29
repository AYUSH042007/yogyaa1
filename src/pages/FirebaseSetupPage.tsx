import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  FileCode2,
  Flame,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  AlertTriangle
} from 'lucide-react';
import firestoreRulesRaw from '../../firestore.rules?raw';
import {
  activeFirebaseConfig,
  firebaseConfigSource,
  firebaseProjectId,
  firestoreDatabaseId,
  isFirebaseConfigured,
  testFirebaseConnection
} from '../services/firebase';
import {
  clearStoredFirebaseConfig,
  formatAppletConfigJson,
  formatEnvSnippet,
  normalizeFirebaseConfig,
  parseFirebaseConfigInput,
  saveStoredFirebaseConfig,
  type FirebaseConfigObject
} from '../utils/firebaseConfig';

interface FirebaseSetupPageProps {
  unconfiguredGate?: boolean;
}

export const FirebaseSetupPage: React.FC<FirebaseSetupPageProps> = ({ unconfiguredGate = false }) => {
  const [snippetInput, setSnippetInput] = useState('');
  const [projectId, setProjectId] = useState(activeFirebaseConfig?.projectId || '');
  const [apiKey, setApiKey] = useState(activeFirebaseConfig?.apiKey || '');
  const [authDomain, setAuthDomain] = useState(activeFirebaseConfig?.authDomain || '');
  const [appId, setAppId] = useState(activeFirebaseConfig?.appId || '');
  const [storageBucket, setStorageBucket] = useState(activeFirebaseConfig?.storageBucket || '');
  const [messagingSenderId, setMessagingSenderId] = useState(
    activeFirebaseConfig?.messagingSenderId || ''
  );
  const [databaseId, setDatabaseId] = useState(
    activeFirebaseConfig?.firestoreDatabaseId || ''
  );

  const [parseError, setParseError] = useState<string | null>(null);
  const [parseNotice, setParseNotice] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    needsRulesDeploy?: boolean;
    message: string;
  } | null>(null);

  const [exportTab, setExportTab] = useState<'json' | 'env'>('json');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const currentHostname =
    typeof window !== 'undefined' && window.location.hostname
      ? window.location.hostname
      : 'localhost';

  const candidateConfig = useMemo<FirebaseConfigObject | null>(() => {
    return normalizeFirebaseConfig({
      projectId,
      apiKey,
      authDomain,
      appId,
      storageBucket,
      messagingSenderId,
      firestoreDatabaseId: databaseId
    });
  }, [projectId, apiKey, authDomain, appId, storageBucket, messagingSenderId, databaseId]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleParseSnippet = () => {
    setParseError(null);
    setParseNotice(null);
    setTestResult(null);

    const parsed = parseFirebaseConfigInput(snippetInput);
    if (!parsed.config) {
      setParseError(parsed.error || 'Could not parse Firebase config.');
      return;
    }

    const cfg = parsed.config;
    setProjectId(cfg.projectId);
    setApiKey(cfg.apiKey);
    setAuthDomain(cfg.authDomain);
    setAppId(cfg.appId);
    setStorageBucket(cfg.storageBucket || '');
    setMessagingSenderId(cfg.messagingSenderId || '');
    setDatabaseId(cfg.firestoreDatabaseId || '');
    setParseNotice(`Parsed configuration for "${cfg.projectId}". Test or connect below.`);
  };

  const handleTestConnection = async () => {
    setParseError(null);
    setTestResult(null);
    if (!candidateConfig) {
      setParseError(
        'Enter valid values for Project ID, Web API Key, and App ID before testing.'
      );
      return;
    }
    setTesting(true);
    const res = await testFirebaseConnection(candidateConfig);
    setTesting(false);
    setTestResult(res);
  };

  const handleSaveAndConnect = (e: React.FormEvent) => {
    e.preventDefault();
    setParseError(null);
    if (!candidateConfig) {
      setParseError(
        'Please fill in valid non-placeholder values for Project ID, Web API Key, and App ID.'
      );
      return;
    }
    saveStoredFirebaseConfig(candidateConfig);
    window.location.assign('/');
  };

  const handleResetToDefault = () => {
    clearStoredFirebaseConfig();
    window.location.assign('/');
  };

  const sourceLabel =
    firebaseConfigSource === 'browser'
      ? 'Browser Override (Custom Firebase)'
      : firebaseConfigSource === 'env'
      ? 'Environment Variables (VITE_FIREBASE_*)'
      : firebaseConfigSource === 'applet-config'
      ? 'firebase-applet-config.json'
      : 'Not Configured (Placeholder Detected)';

  const previewJson = candidateConfig
    ? formatAppletConfigJson(candidateConfig)
    : '{\n  "projectId": "your-firebase-project-id",\n  "appId": "1:1234567890:web:abcdef",\n  "apiKey": "AIzaSy...",\n  "authDomain": "your-firebase-project-id.firebaseapp.com",\n  "firestoreDatabaseId": "(default)",\n  "storageBucket": "your-firebase-project-id.firebasestorage.app",\n  "messagingSenderId": "1234567890"\n}';

  const previewEnv = candidateConfig
    ? formatEnvSnippet(candidateConfig)
    : 'VITE_FIREBASE_API_KEY="AIzaSy..."\nVITE_FIREBASE_AUTH_DOMAIN="your-project-id.firebaseapp.com"\nVITE_FIREBASE_PROJECT_ID="your-project-id"\nVITE_FIREBASE_STORAGE_BUCKET="your-project-id.firebasestorage.app"\nVITE_FIREBASE_MESSAGING_SENDER_ID="1234567890"\nVITE_FIREBASE_APP_ID="1:1234567890:web:abcdef"';

  return (
    <div className="min-h-screen bg-background text-text py-8 px-4 sm:px-6 lg:px-8 pb-24">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Navigation */}
        {!unconfiguredGate && (
          <div className="flex items-center justify-between gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-text-muted hover:text-text"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Yogya</span>
            </Link>
            <Link
              to="/admin-portal"
              className="text-xs font-semibold text-primary-text hover:underline"
            >
              Go to Staff Console →
            </Link>
          </div>
        )}

        {/* Header Banner */}
        <div className="bg-surface rounded-2xl border border-border p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-primary-soft border border-primary/20 text-primary-text flex items-center justify-center shrink-0">
                <Flame className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-text">
                  {unconfiguredGate
                    ? 'Connect Your Own Firebase Project'
                    : 'Remix & Custom Firebase Setup'}
                </h1>
                <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
                  {unconfiguredGate
                    ? 'This remixed copy does not have a live Firebase config yet. Connect your own Firebase project below to enable Auth, student profiles, document vault, and Staff Console.'
                    : 'Yogya is portable across any Firebase project. Paste your Firebase Web SDK config to test in this browser, or export it for firebase-applet-config.json / .env.'}
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border shrink-0 self-start ${
                isFirebaseConfigured
                  ? 'bg-success-soft text-success-text border-success-border'
                  : 'bg-warning-soft text-warning-text border-warning-border'
              }`}
            >
              {isFirebaseConfigured ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              <span>{isFirebaseConfigured ? 'Connected' : 'Setup Needed'}</span>
            </span>
          </div>

          {/* Active Config Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-surface-subtle border border-border">
              <span className="text-[11px] font-semibold text-text-muted block">Config Source</span>
              <strong className="text-xs sm:text-sm text-text mt-0.5 block truncate">
                {sourceLabel}
              </strong>
            </div>
            <div className="p-3.5 rounded-xl bg-surface-subtle border border-border">
              <span className="text-[11px] font-semibold text-text-muted block">Active Project ID</span>
              <strong className="text-xs sm:text-sm font-mono text-text mt-0.5 block truncate">
                {firebaseProjectId || 'None'}
              </strong>
            </div>
            <div className="p-3.5 rounded-xl bg-surface-subtle border border-border">
              <span className="text-[11px] font-semibold text-text-muted block">Firestore Database</span>
              <strong className="text-xs sm:text-sm font-mono text-text mt-0.5 block truncate">
                {isFirebaseConfigured ? firestoreDatabaseId : '(default)'}
              </strong>
            </div>
          </div>

          {firebaseConfigSource === 'browser' && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-primary-soft border border-primary/20 text-xs">
              <span className="text-text font-medium">
                You are currently running on a browser-saved Firebase project override.
              </span>
              <button
                type="button"
                onClick={handleResetToDefault}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border-strong text-text font-bold hover:bg-surface-elevated cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Default Config</span>
              </button>
            </div>
          )}
        </div>

        {/* Main 2-column Configurator + Checklist */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Quick Paste & Form */}
          <form
            onSubmit={handleSaveAndConnect}
            className="lg:col-span-7 bg-surface rounded-2xl border border-border p-6 space-y-5"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="firebase-snippet-paste"
                  className="text-sm font-bold text-text flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-primary-text" />
                  <span>1. Quick Paste from Firebase Console</span>
                </label>
                <a
                  href="https://console.firebase.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-primary-text inline-flex items-center gap-1 hover:underline"
                >
                  <span>Firebase Console</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <p className="text-xs text-text-muted">
                Paste either your <code className="font-mono">const firebaseConfig = {'{ ... }'}</code> snippet from Project Settings or a JSON config object.
              </p>
              <textarea
                id="firebase-snippet-paste"
                rows={5}
                value={snippetInput}
                onChange={(e) => setSnippetInput(e.target.value)}
                placeholder={`const firebaseConfig = {\n  apiKey: "AIzaSy...",\n  authDomain: "your-app.firebaseapp.com",\n  projectId: "your-app",\n  storageBucket: "your-app.firebasestorage.app",\n  messagingSenderId: "123456789",\n  appId: "1:123456789:web:abcdef"\n};`}
                className="w-full p-3 rounded-xl border border-border-strong bg-surface-subtle text-xs font-mono text-text focus:outline-hidden focus:ring-2 focus:ring-focus-ring"
              />
              <button
                type="button"
                onClick={handleParseSnippet}
                className="min-h-[40px] px-4 py-2 rounded-[10px] border border-border-strong bg-surface-subtle hover:bg-surface-elevated text-xs font-bold text-text cursor-pointer"
              >
                Parse &amp; Fill Fields
              </button>
            </div>

            {parseError && (
              <div className="p-3 rounded-xl bg-danger-soft border border-danger-border text-xs text-danger-text font-medium">
                {parseError}
              </div>
            )}
            {parseNotice && (
              <div className="p-3 rounded-xl bg-success-soft border border-success-border text-xs text-success-text font-medium">
                {parseNotice}
              </div>
            )}
            {testResult && (
              <div
                className={`p-3.5 rounded-xl border text-xs font-medium space-y-1 ${
                  testResult.ok
                    ? testResult.needsRulesDeploy
                      ? 'bg-warning-soft border-warning-border text-warning-text'
                      : 'bg-success-soft border-success-border text-success-text'
                    : 'bg-danger-soft border-danger-border text-danger-text'
                }`}
              >
                <p className="font-bold">
                  {testResult.ok
                    ? testResult.needsRulesDeploy
                      ? 'Reachable — Rules Deployment Needed'
                      : 'Connection Verified'
                    : 'Connection Failed'}
                </p>
                <p>{testResult.message}</p>
              </div>
            )}

            <div className="border-t border-border pt-4 space-y-3.5">
              <div className="text-sm font-bold text-text flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-primary-text" />
                <span>2. Firebase Credentials</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-text-muted">Project ID *</label>
                  <input
                    type="text"
                    required
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    placeholder="my-yogya-app"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-xs font-mono text-text focus:outline-hidden focus:ring-2 focus:ring-focus-ring"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-text-muted">Web API Key *</label>
                  <input
                    type="text"
                    required
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-xs font-mono text-text focus:outline-hidden focus:ring-2 focus:ring-focus-ring"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-text-muted">App ID *</label>
                <input
                  type="text"
                  required
                  value={appId}
                  onChange={(e) => setAppId(e.target.value)}
                  placeholder="1:1234567890:web:abcdef123456"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-xs font-mono text-text focus:outline-hidden focus:ring-2 focus:ring-focus-ring"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-text-muted">Auth Domain</label>
                  <input
                    type="text"
                    value={authDomain}
                    onChange={(e) => setAuthDomain(e.target.value)}
                    placeholder={projectId ? `${projectId}.firebaseapp.com` : 'project.firebaseapp.com'}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-xs font-mono text-text focus:outline-hidden focus:ring-2 focus:ring-focus-ring"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-text-muted">
                    Firestore Database ID
                  </label>
                  <input
                    type="text"
                    value={databaseId}
                    onChange={(e) => setDatabaseId(e.target.value)}
                    placeholder="(default) — leave blank for standard"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-xs font-mono text-text focus:outline-hidden focus:ring-2 focus:ring-focus-ring"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-text-muted">Storage Bucket</label>
                  <input
                    type="text"
                    value={storageBucket}
                    onChange={(e) => setStorageBucket(e.target.value)}
                    placeholder={
                      projectId ? `${projectId}.firebasestorage.app` : 'project.firebasestorage.app'
                    }
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-xs font-mono text-text focus:outline-hidden focus:ring-2 focus:ring-focus-ring"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-text-muted">Messaging Sender ID</label>
                  <input
                    type="text"
                    value={messagingSenderId}
                    onChange={(e) => setMessagingSenderId(e.target.value)}
                    placeholder="1234567890"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-xs font-mono text-text focus:outline-hidden focus:ring-2 focus:ring-focus-ring"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                disabled={testing}
                onClick={handleTestConnection}
                className="min-h-[44px] px-4 py-2.5 rounded-[10px] border border-border-strong bg-surface-subtle hover:bg-surface-elevated text-text text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${testing ? 'animate-spin' : ''}`} />
                <span>{testing ? 'Testing...' : 'Test Connection'}</span>
              </button>

              <button
                type="submit"
                className="flex-1 min-h-[44px] px-5 py-2.5 rounded-[10px] bg-primary hover:bg-primary-hover text-primary-foreground text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>Save &amp; Connect This Firebase</span>
              </button>
            </div>
          </form>

          {/* Right: Remix Checklist + Rules + Permanent Export */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-surface rounded-2xl border border-border p-5 sm:p-6 space-y-4">
              <h2 className="text-sm font-bold text-text flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-primary-text" />
                <span>Remix Checklist for a New Firebase Project</span>
              </h2>

              <ol className="space-y-3 text-xs text-text-muted leading-relaxed">
                <li className="p-3 rounded-xl bg-surface-subtle border border-border space-y-1">
                  <div className="font-bold text-text">Step 1: Enable Authentication Providers</div>
                  <p>
                    In Firebase Console → <strong>Authentication → Sign-in method</strong>, enable{' '}
                    <strong>Email/Password</strong> and <strong>Google</strong>.
                  </p>
                </li>

                <li className="p-3 rounded-xl bg-surface-subtle border border-border space-y-2">
                  <div className="font-bold text-text">Step 2: Whitelist Your App Domain</div>
                  <p>
                    Add this domain under <strong>Authentication → Settings → Authorized domains</strong> for Google Sign-In:
                  </p>
                  <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface border border-border">
                    <code className="font-mono text-[11px] text-primary-text truncate">
                      {currentHostname}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy('domain', currentHostname)}
                      className="px-2 py-1 rounded-md border border-border-strong bg-surface-subtle hover:bg-surface-elevated text-[11px] font-bold text-text inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedId === 'domain' ? (
                        <>
                          <Check className="w-3 h-3 text-success-text" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </li>

                <li className="p-3 rounded-xl bg-surface-subtle border border-border space-y-2">
                  <div className="font-bold text-text">Step 3: Deploy Firestore Security Rules</div>
                  <p>
                    Create Cloud Firestore (Native mode) and deploy <code className="font-mono">firestore.rules</code> via CLI (<code className="font-mono">firebase deploy --only firestore:rules</code>) or paste into Console → Rules:
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopy('rules', firestoreRulesRaw)}
                    className="w-full min-h-[38px] px-3 py-2 rounded-lg border border-border-strong bg-surface hover:bg-surface-elevated text-xs font-bold text-text inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'rules' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-success-text" />
                        <span className="text-success-text">Copied firestore.rules!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Complete firestore.rules</span>
                      </>
                    )}
                  </button>
                </li>

                <li className="p-3 rounded-xl bg-surface-subtle border border-border space-y-1">
                  <div className="font-bold text-text">Step 4: Claim Admin Seat &amp; Sync Schemes</div>
                  <p>
                    Open <code className="font-mono">/admin-portal</code> to register Staff Seat 1 of 3, then click{' '}
                    <strong>Sync 103 Starter Schemes</strong> in the Admin Dashboard.
                  </p>
                </li>
              </ol>
            </div>

            {/* Permanent Export Box */}
            <div className="bg-surface rounded-2xl border border-border p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-text flex items-center gap-2">
                  <FileCode2 className="w-4 h-4 text-primary-text" />
                  <span>Save Permanently in Remix Files</span>
                </h2>
                <div className="inline-flex p-0.5 rounded-lg bg-surface-subtle border border-border text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setExportTab('json')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      exportTab === 'json' ? 'bg-surface text-text shadow-2xs' : 'text-text-muted'
                    }`}
                  >
                    firebase-applet-config.json
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportTab('env')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      exportTab === 'env' ? 'bg-surface text-text shadow-2xs' : 'text-text-muted'
                    }`}
                  >
                    .env
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-text-muted">
                {exportTab === 'json'
                  ? 'Replace firebase-applet-config.json in your remixed project so all visitors use your Firebase automatically.'
                  : 'Or add these VITE_FIREBASE_* keys in .env.local / Vercel / Cloud Run environment settings.'}
              </p>

              <pre className="p-3 rounded-xl bg-surface-subtle border border-border text-[11px] font-mono text-text overflow-x-auto leading-relaxed">
                {exportTab === 'json' ? previewJson : previewEnv}
              </pre>

              <button
                type="button"
                onClick={() => handleCopy('export', exportTab === 'json' ? previewJson : previewEnv)}
                className="w-full min-h-[38px] px-3 py-2 rounded-lg border border-border-strong bg-surface-subtle hover:bg-surface-elevated text-xs font-bold text-text inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedId === 'export' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-success-text" />
                    <span className="text-success-text">Copied to clipboard</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>
                      Copy {exportTab === 'json' ? 'firebase-applet-config.json' : '.env snippet'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
