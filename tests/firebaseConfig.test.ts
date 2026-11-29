import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAppletConfigJson,
  formatEnvSnippet,
  normalizeDatabaseId,
  normalizeFirebaseConfig,
  parseFirebaseConfigInput,
  resolveFirebaseConfig
} from '../src/utils/firebaseConfig.ts';

const SAMPLE_VALID = {
  apiKey: 'AIzaSyDemoValidKey1234567890',
  authDomain: 'my-yogya-remix.firebaseapp.com',
  projectId: 'my-yogya-remix',
  storageBucket: 'my-yogya-remix.firebasestorage.app',
  messagingSenderId: '123456789012',
  appId: '1:123456789012:web:abcdef1234567890'
};

test('Detects remixed-project-id and empty/placeholder configs as unconfigured', () => {
  const remixed = resolveFirebaseConfig({
    appletConfig: {
      projectId: 'remixed-project-id',
      apiKey: 'AIzaSyDemoValidKey1234567890',
      appId: '1:123:web:abc123456'
    }
  });
  assert.equal(remixed.isConfigured, false);
  assert.equal(remixed.source, 'unconfigured');
  assert.equal(remixed.placeholderProjectId, 'remixed-project-id');

  const empty = resolveFirebaseConfig({
    appletConfig: { projectId: '', apiKey: '', appId: '' }
  });
  assert.equal(empty.isConfigured, false);
  assert.equal(empty.source, 'unconfigured');
});

test('Normalizes standard (default) Firestore database ID cleanly', () => {
  assert.equal(normalizeDatabaseId(undefined), undefined);
  assert.equal(normalizeDatabaseId(''), undefined);
  assert.equal(normalizeDatabaseId('(default)'), undefined);
  assert.equal(normalizeDatabaseId('custom-db-id'), 'custom-db-id');

  const cfg = normalizeFirebaseConfig({
    apiKey: SAMPLE_VALID.apiKey,
    projectId: SAMPLE_VALID.projectId,
    appId: SAMPLE_VALID.appId,
    firestoreDatabaseId: '(default)'
  });
  assert.ok(cfg);
  assert.equal(cfg.authDomain, 'my-yogya-remix.firebaseapp.com');
  assert.equal(cfg.firestoreDatabaseId, undefined);
});

test('Parses both JSON and Firebase Console JS snippet syntax cleanly', () => {
  const jsSnippet = `
    // Your web app's Firebase configuration
    const firebaseConfig = {
      apiKey: "AIzaSyCustomKeyForRemix999999",
      authDomain: 'custom-remix.firebaseapp.com',
      projectId: "custom-remix",
      storageBucket: "custom-remix.firebasestorage.app",
      messagingSenderId: "9988776655",
      appId: "1:9988776655:web:fedcba987654"
    };
  `;
  const parsedJs = parseFirebaseConfigInput(jsSnippet);
  assert.ok(parsedJs.config, parsedJs.error);
  assert.equal(parsedJs.config.projectId, 'custom-remix');
  assert.equal(parsedJs.config.authDomain, 'custom-remix.firebaseapp.com');

  const parsedJson = parseFirebaseConfigInput(formatAppletConfigJson(SAMPLE_VALID));
  assert.ok(parsedJson.config, parsedJson.error);
  assert.equal(parsedJson.config.projectId, SAMPLE_VALID.projectId);
  assert.equal(parsedJson.config.firestoreDatabaseId, undefined);
});

test('Resolves config priority: browser > env > applet-config', () => {
  const browserCfg = { ...SAMPLE_VALID, projectId: 'browser-project' };
  const envRecord = {
    VITE_FIREBASE_API_KEY: 'AIzaSyEnvKeyForRemix1234567890',
    VITE_FIREBASE_PROJECT_ID: 'env-project',
    VITE_FIREBASE_APP_ID: '1:555:web:abcdef1234',
    VITE_FIREBASE_DATABASE_ID: 'enterprise-db'
  };

  const browserWins = resolveFirebaseConfig({
    storedRaw: JSON.stringify(browserCfg),
    env: envRecord,
    appletConfig: SAMPLE_VALID
  });
  assert.equal(browserWins.source, 'browser');
  assert.equal(browserWins.config?.projectId, 'browser-project');

  const envWins = resolveFirebaseConfig({
    storedRaw: null,
    env: envRecord,
    appletConfig: SAMPLE_VALID
  });
  assert.equal(envWins.source, 'env');
  assert.equal(envWins.config?.projectId, 'env-project');
  assert.equal(envWins.config?.firestoreDatabaseId, 'enterprise-db');

  const appletWins = resolveFirebaseConfig({
    storedRaw: null,
    env: {},
    appletConfig: SAMPLE_VALID
  });
  assert.equal(appletWins.source, 'applet-config');
  assert.equal(appletWins.config?.projectId, 'my-yogya-remix');

  const envSnippet = formatEnvSnippet(envWins.config!);
  assert.ok(envSnippet.includes('VITE_FIREBASE_PROJECT_ID="env-project"'));
  assert.ok(envSnippet.includes('VITE_FIREBASE_DATABASE_ID="enterprise-db"'));
});
