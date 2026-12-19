import fs from 'node:fs';
import path from 'node:path';
import {
  cert,
  getApp,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

export const EXPECTED_FIREBASE_PROJECT_ID = 'netlab-7c157';

export type AdminSdkDiagnosticCode =
  | 'ready'
  | 'missing-env'
  | 'invalid-json'
  | 'invalid-service-account'
  | 'invalid-private-key'
  | 'project-id-mismatch'
  | 'init-failed'
  | 'firestore-unreachable'
  | 'auth-verification-failed';

export type AdminCredentialSource = 'inline-json' | 'file-path' | 'none';

export interface AdminSdkDiagnostics {
  configured: boolean;
  credentialsConfigured: boolean;
  credentialSource: AdminCredentialSource;
  code: AdminSdkDiagnosticCode;
  message: string;
  projectId: string;
}

export interface FirebaseAdminContext {
  app: App;
  auth: Auth;
  db: Firestore;
  projectId: string;
  credentialSource: AdminCredentialSource;
}

export type ValidatedServiceAccount = ServiceAccount & {
  type: 'service_account';
  project_id: string;
  client_email: string;
  private_key: string;
};

export type ServiceAccountValidationResult =
  | { ok: true; serviceAccount: ValidatedServiceAccount }
  | { ok: false; code: Exclude<AdminSdkDiagnosticCode, 'ready' | 'init-failed' | 'firestore-unreachable' | 'auth-verification-failed'>; message: string };

/**
 * Strips sensitive strings (private keys, service account emails, tokens) from error text
 * before returning safe diagnostics to admin clients or logs.
 */
export function sanitizeDiagnosticMessage(rawMessage: string): string {
  return String(rawMessage || '')
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[redacted-key]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.iam\.gserviceaccount\.com/g, '[redacted-service-account]')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[redacted-api-key]')
    .slice(0, 240);
}

function normalizePrivateKey(rawKey: string): string {
  let key = String(rawKey || '').trim();
  // Handle double-escaped newlines ("\\n") and Windows CRLF
  for (let i = 0; i < 3; i += 1) {
    if (key.includes('\\n')) {
      key = key.replace(/\\n/g, '\n');
    }
  }
  key = key.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return key;
}

/**
 * Attempts to parse JSON directly, after unwrapping outer quotes/BOM,
 * after unwrapping double-JSON-stringification, after fixing raw newlines inside strings,
 * or after decoding Base64-encoded service account JSON (common in Vercel env vars).
 */
function parseFlexibleJson(rawInput: string): { ok: true; value: unknown } | { ok: false; reason: string } {
  let candidate = String(rawInput || '')
    .replace(/^\uFEFF/, '')
    .trim();

  if (!candidate) {
    return { ok: false, reason: 'Empty value.' };
  }

  // Unwrap accidental outer single/double/smart quotes introduced in env dashboards
  const unwrapQuotes = (s: string): string => {
    let out = s.trim();
    if (
      ((out.startsWith("'") && out.endsWith("'")) ||
        (out.startsWith('"') && out.endsWith('"')) ||
        (out.startsWith('“') && out.endsWith('”'))) &&
      out.length >= 2
    ) {
      out = out.slice(1, -1).trim();
    }
    return out;
  };

  candidate = unwrapQuotes(candidate);

  const tryParse = (str: string): unknown | undefined => {
    try {
      let parsed: unknown = JSON.parse(str);
      // Unwrap double-encoded JSON strings (e.g. JSON.stringify(JSON.stringify(key)))
      if (typeof parsed === 'string') {
        const inner = parsed.trim();
        if (inner.startsWith('{') && inner.endsWith('}')) {
          parsed = JSON.parse(inner);
        }
      }
      return parsed;
    } catch {
      return undefined;
    }
  };

  // 1. Direct parse
  let parsed = tryParse(candidate);
  if (parsed !== undefined) return { ok: true, value: parsed };

  // 2. Replace unescaped literal newlines/tabs (Vercel multi-line paste quirk)
  if (candidate.startsWith('{') && /[\r\n]/.test(candidate)) {
    const fixedNewlines = candidate.replace(/\r\n/g, '\\n').replace(/\r/g, '\\n').replace(/\n/g, '\\n');
    // Only valid if we don't break JSON structural newlines — test via JSON.parse
    parsed = tryParse(fixedNewlines);
    if (parsed !== undefined) return { ok: true, value: parsed };

    // Selective fix: only escape literal newlines inside private_key value quotes
    const keyFixed = candidate.replace(
      /("private_key"\s*:\s*")([\s\S]*?)(")/,
      (_m, p1: string, body: string, p3: string) =>
        `${p1}${body.replace(/\r\n/g, '\\n').replace(/\r/g, '\\n').replace(/\n/g, '\\n')}${p3}`
    );
    parsed = tryParse(keyFixed);
    if (parsed !== undefined) return { ok: true, value: parsed };
  }

  // 3. Unescape literal \" sequences (common when JSON was copied from .env / shell scripts)
  if (candidate.includes('\\"type\\"') || candidate.includes('\\"project_id\\"')) {
    const unescaped = candidate
      .replace(/\\"/g, '"')
      .replace(/\\\\n/g, '\\n');
    parsed = tryParse(unescaped);
    if (parsed !== undefined) return { ok: true, value: parsed };
  }

  // 4. Base64-encoded service account JSON (common production secret format on Vercel)
  if (!candidate.startsWith('{') && /^[A-Za-z0-9+/=\s_-]+$/.test(candidate) && candidate.length > 60) {
    try {
      const normalizedB64 = candidate.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
      const decoded = Buffer.from(normalizedB64, 'base64').toString('utf8').replace(/^\uFEFF/, '').trim();
      if (decoded.startsWith('{')) {
        parsed = tryParse(decoded);
        if (parsed !== undefined) return { ok: true, value: parsed };
      }
    } catch {
      // Ignore base64 decode errors
    }
  }

  return {
    ok: false,
    reason:
      'FIREBASE_SERVICE_ACCOUNT_JSON could not be parsed as valid JSON (or Base64-encoded JSON). Check quotes and private_key newline escaping.',
  };
}

/**
 * Parses and validates a Firebase Service Account JSON string without logging or leaking secrets.
 * Verifies required Service Account fields and enforces `project_id === 'netlab-7c157'`.
 */
export function parseAndValidateServiceAccountJson(rawInput: string): ServiceAccountValidationResult {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return {
      ok: false,
      code: 'missing-env',
      message: 'FIREBASE_SERVICE_ACCOUNT_JSON is empty or not set.',
    };
  }

  const parsedResult = parseFlexibleJson(trimmed);
  if (!parsedResult.ok) {
    return {
      ok: false,
      code: 'invalid-json',
      message: parsedResult.reason,
    };
  }

  const parsed = parsedResult.value;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      code: 'invalid-service-account',
      message: 'Service account JSON must be a JSON object.',
    };
  }

  const obj = parsed as Record<string, unknown>;
  const type = typeof obj.type === 'string' ? obj.type.trim() : '';
  const projectId =
    typeof obj.project_id === 'string'
      ? obj.project_id.trim()
      : typeof obj.projectId === 'string'
      ? obj.projectId.trim()
      : '';
  const clientEmail =
    typeof obj.client_email === 'string'
      ? obj.client_email.trim()
      : typeof obj.clientEmail === 'string'
      ? obj.clientEmail.trim()
      : '';
  const rawPrivateKey =
    typeof obj.private_key === 'string'
      ? obj.private_key
      : typeof obj.privateKey === 'string'
      ? obj.privateKey
      : '';
  const privateKey = normalizePrivateKey(rawPrivateKey);

  if (type && type !== 'service_account') {
    return {
      ok: false,
      code: 'invalid-service-account',
      message: `Unexpected credential type "${sanitizeDiagnosticMessage(type)}" (expected "service_account").`,
    };
  }

  if (!projectId || !clientEmail || !clientEmail.includes('@') || !privateKey) {
    return {
      ok: false,
      code: 'invalid-service-account',
      message:
        'Service account JSON is missing required fields (project_id, client_email, or private_key).',
    };
  }

  if (
    !privateKey.includes('BEGIN PRIVATE KEY') &&
    !privateKey.includes('BEGIN RSA PRIVATE KEY')
  ) {
    return {
      ok: false,
      code: 'invalid-private-key',
      message:
        'Service account private_key is malformed (missing PEM BEGIN/END PRIVATE KEY header). Ensure \\n escapes are preserved.',
    };
  }

  if (
    !privateKey.includes('END PRIVATE KEY') &&
    !privateKey.includes('END RSA PRIVATE KEY')
  ) {
    return {
      ok: false,
      code: 'invalid-private-key',
      message:
        'Service account private_key appears truncated (missing PEM END PRIVATE KEY footer).',
    };
  }

  if (projectId !== EXPECTED_FIREBASE_PROJECT_ID) {
    return {
      ok: false,
      code: 'project-id-mismatch',
      message: `Service account project_id mismatch (expected "${EXPECTED_FIREBASE_PROJECT_ID}").`,
    };
  }

  return {
    ok: true,
    serviceAccount: {
      ...(obj as ServiceAccount),
      type: 'service_account',
      project_id: projectId,
      projectId,
      client_email: clientEmail,
      clientEmail,
      private_key: privateKey,
      privateKey,
    },
  };
}

function getEnvCredentialSignature(): {
  source: AdminCredentialSource;
  signature: string;
} {
  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() || '';
  if (inlineJson) {
    // Store only source + length + non-secret prefix/suffix checksum to detect runtime env changes
    return {
      source: 'inline-json',
      signature: `inline:${inlineJson.length}:${inlineJson.slice(0, 12)}:${inlineJson.slice(-12)}`,
    };
  }
  const filePath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim() ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim() ||
    '';
  if (filePath) {
    return {
      source: 'file-path',
      signature: `file:${filePath}`,
    };
  }
  return { source: 'none', signature: 'none' };
}

function loadServiceAccountFromEnv(): {
  result: ServiceAccountValidationResult;
  source: AdminCredentialSource;
} {
  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (inlineJson) {
    const result = parseAndValidateServiceAccountJson(inlineJson);
    if (!result.ok) {
      console.error(`[PrasaTek Admin SDK] Configuration error (${result.code}): ${result.message}`);
    }
    return { result, source: 'inline-json' };
  }

  const candidatePath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim() ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();

  if (candidatePath) {
    const resolved = path.resolve(candidatePath);
    if (!fs.existsSync(resolved)) {
      const msg = 'Configured service account file path does not exist on server.';
      console.error(`[PrasaTek Admin SDK] ${msg}`);
      return {
        result: { ok: false, code: 'missing-env', message: msg },
        source: 'file-path',
      };
    }
    try {
      const raw = fs.readFileSync(resolved, 'utf8');
      const result = parseAndValidateServiceAccountJson(raw);
      if (!result.ok) {
        console.error(
          `[PrasaTek Admin SDK] Service account file validation error (${result.code}): ${result.message}`
        );
      }
      return { result, source: 'file-path' };
    } catch {
      const msg = 'Failed to read server service account file.';
      console.error(`[PrasaTek Admin SDK] ${msg}`);
      return {
        result: { ok: false, code: 'invalid-json', message: msg },
        source: 'file-path',
      };
    }
  }

  return {
    result: {
      ok: false,
      code: 'missing-env',
      message:
        'Server environment variable FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_SERVICE_ACCOUNT_PATH) is not set in this deployment environment.',
    },
    source: 'none',
  };
}

let cachedContext: FirebaseAdminContext | null = null;
let lastAttemptSignature = '';
let cachedDiagnostic: AdminSdkDiagnostics = {
  configured: false,
  credentialsConfigured: false,
  credentialSource: 'none',
  code: 'missing-env',
  message: 'Firebase Admin SDK has not been initialized yet.',
  projectId: EXPECTED_FIREBASE_PROJECT_ID,
};

/**
 * Returns a singleton Firebase Admin SDK context if valid server credentials are configured.
 * Unlike a permanently poisoned cache, re-evaluates dynamically whenever environment variables
 * change or a prior failure occurred so serverless cold/warm transitions recover cleanly.
 * Never hardcodes or logs private credentials.
 */
export function getFirebaseAdminContext(): FirebaseAdminContext | null {
  const { source, signature } = getEnvCredentialSignature();

  // Reuse healthy singleton immediately
  if (cachedContext && signature === lastAttemptSignature) {
    return cachedContext;
  }

  // Re-evaluate on every request if previously failed/unconfigured and env changed or never succeeded
  lastAttemptSignature = signature;

  try {
    if (getApps().length > 0) {
      const existingApp = getApp();
      const existingProjectId =
        existingApp.options.projectId || EXPECTED_FIREBASE_PROJECT_ID;
      if (existingProjectId !== EXPECTED_FIREBASE_PROJECT_ID) {
        cachedDiagnostic = {
          configured: false,
          credentialsConfigured: source !== 'none',
          credentialSource: source,
          code: 'project-id-mismatch',
          message: `Existing Firebase Admin app targets "${existingProjectId}" instead of "${EXPECTED_FIREBASE_PROJECT_ID}".`,
          projectId: EXPECTED_FIREBASE_PROJECT_ID,
        };
        cachedContext = null;
        return null;
      }

      cachedContext = {
        app: existingApp,
        auth: getAuth(existingApp),
        db: getFirestore(existingApp),
        projectId: existingProjectId,
        credentialSource: source,
      };
      cachedDiagnostic = {
        configured: true,
        credentialsConfigured: source !== 'none',
        credentialSource: source,
        code: 'ready',
        message: 'Firebase Admin SDK initialized (singleton reused).',
        projectId: existingProjectId,
      };
      return cachedContext;
    }

    const { result: validation, source: loadedSource } = loadServiceAccountFromEnv();
    if (!validation.ok) {
      cachedDiagnostic = {
        configured: false,
        credentialsConfigured: loadedSource !== 'none',
        credentialSource: loadedSource,
        code: validation.code,
        message: validation.message,
        projectId: EXPECTED_FIREBASE_PROJECT_ID,
      };
      cachedContext = null;
      return null;
    }

    const { serviceAccount } = validation;
    const adminApp = initializeApp({
      credential: cert(serviceAccount),
      projectId: EXPECTED_FIREBASE_PROJECT_ID,
    });

    cachedContext = {
      app: adminApp,
      auth: getAuth(adminApp),
      db: getFirestore(adminApp),
      projectId: EXPECTED_FIREBASE_PROJECT_ID,
      credentialSource: loadedSource,
    };
    cachedDiagnostic = {
      configured: true,
      credentialsConfigured: true,
      credentialSource: loadedSource,
      code: 'ready',
      message: 'Firebase Admin SDK initialized cleanly.',
      projectId: EXPECTED_FIREBASE_PROJECT_ID,
    };
    return cachedContext;
  } catch (err) {
    const safeMsg = sanitizeDiagnosticMessage(
      err instanceof Error ? err.message : 'Firebase Admin SDK initialization failed.'
    );
    console.error('[PrasaTek Admin SDK] Initialization failed:', safeMsg);
    cachedDiagnostic = {
      configured: false,
      credentialsConfigured: source !== 'none',
      credentialSource: source,
      code: 'init-failed',
      message: `Firebase Admin SDK failed to initialize: ${safeMsg}`,
      projectId: EXPECTED_FIREBASE_PROJECT_ID,
    };
    cachedContext = null;
    return null;
  }
}

export function isAdminSdkConfigured(): boolean {
  return Boolean(getFirebaseAdminContext());
}

export function getAdminSdkDiagnostics(): AdminSdkDiagnostics {
  getFirebaseAdminContext();
  return cachedDiagnostic;
}

export interface LiveAdminHealthReport {
  status: 'ok' | 'unconfigured' | 'init-failed' | 'degraded';
  ok: boolean;
  service: string;
  adminSdkInitialized: boolean;
  adminSdkConfigured: boolean;
  credentialsConfigured: boolean;
  credentialSource: AdminCredentialSource;
  authVerificationAvailable: boolean;
  firestoreAvailable: boolean;
  diagnosticCode: AdminSdkDiagnosticCode;
  diagnosticMessage: string;
  projectId: string;
  environment: string;
  runtime: string;
  nodeVersion: string;
}

/**
 * Performs a safe live connectivity probe of both Firebase Auth and Firestore using Admin SDK.
 * Never returns secrets, private keys, service account emails, or tokens.
 */
export async function probeAdminSdkHealth(
  ctx: FirebaseAdminContext | null,
  diag: AdminSdkDiagnostics,
  runtimeLabel: string
): Promise<LiveAdminHealthReport> {
  const environment = process.env.VERCEL_ENV || process.env.NODE_ENV || 'unknown';
  const nodeVersion = process.version;

  if (!ctx) {
    return {
      status: diag.code === 'missing-env' ? 'unconfigured' : 'init-failed',
      ok: true,
      service: 'PrasaTek NetLab Admin & Assessment API',
      adminSdkInitialized: false,
      adminSdkConfigured: false,
      credentialsConfigured: diag.credentialsConfigured,
      credentialSource: diag.credentialSource,
      authVerificationAvailable: false,
      firestoreAvailable: false,
      diagnosticCode: diag.code,
      diagnosticMessage: diag.message,
      projectId: diag.projectId || EXPECTED_FIREBASE_PROJECT_ID,
      environment,
      runtime: runtimeLabel,
      nodeVersion,
    };
  }

  let authOk = false;
  let firestoreOk = false;
  let authErr = '';
  let fsErr = '';

  const withTimeout = async <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<T>((_resolve, reject) => {
          timer = setTimeout(() => reject(new Error(`${label} probe timed out after ${ms}ms`)), ms);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  await Promise.all([
    withTimeout(ctx.auth.listUsers(1), 5000, 'Auth')
      .then(() => {
        authOk = true;
      })
      .catch((err) => {
        authErr = sanitizeDiagnosticMessage(err instanceof Error ? err.message : 'Auth check failed.');
      }),
    withTimeout(ctx.db.collection('system').doc('settings').get(), 5000, 'Firestore')
      .then(() => {
        firestoreOk = true;
      })
      .catch((err) => {
        fsErr = sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : 'Firestore check failed.'
        );
      }),
  ]);

  let code: AdminSdkDiagnosticCode = 'ready';
  let status: LiveAdminHealthReport['status'] = 'ok';
  let message = 'Firebase Admin SDK connected and verified with Auth & Firestore.';

  if (!authOk && !firestoreOk) {
    code = 'auth-verification-failed';
    status = 'degraded';
    message = `Admin SDK initialized, but Auth (${authErr}) and Firestore (${fsErr}) probes failed.`;
  } else if (!authOk) {
    code = 'auth-verification-failed';
    status = 'degraded';
    message = `Admin SDK initialized, but Auth probe failed: ${authErr}`;
  } else if (!firestoreOk) {
    code = 'firestore-unreachable';
    status = 'degraded';
    message = `Admin SDK initialized, but Firestore probe failed: ${fsErr}`;
  }

  return {
    status,
    ok: true,
    service: 'PrasaTek NetLab Admin & Assessment API',
    adminSdkInitialized: true,
    adminSdkConfigured: authOk && firestoreOk,
    credentialsConfigured: true,
    credentialSource: ctx.credentialSource || diag.credentialSource,
    authVerificationAvailable: authOk,
    firestoreAvailable: firestoreOk,
    diagnosticCode: code,
    diagnosticMessage: message,
    projectId: ctx.projectId || EXPECTED_FIREBASE_PROJECT_ID,
    environment,
    runtime: runtimeLabel,
    nodeVersion,
  };
}
