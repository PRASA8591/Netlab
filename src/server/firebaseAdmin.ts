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
  | 'project-id-mismatch'
  | 'init-failed';

export interface AdminSdkDiagnostics {
  configured: boolean;
  code: AdminSdkDiagnosticCode;
  message: string;
  projectId: string;
}

export interface FirebaseAdminContext {
  app: App;
  auth: Auth;
  db: Firestore;
  projectId: string;
}

export type ValidatedServiceAccount = ServiceAccount & {
  type: 'service_account';
  project_id: string;
  client_email: string;
  private_key: string;
};

export type ServiceAccountValidationResult =
  | { ok: true; serviceAccount: ValidatedServiceAccount }
  | { ok: false; code: Exclude<AdminSdkDiagnosticCode, 'ready' | 'init-failed'>; message: string };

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

  let candidate = trimmed;
  // Unwrap accidental outer quotes often introduced when pasting JSON into env dashboards
  if (
    ((candidate.startsWith("'") && candidate.endsWith("'")) ||
      (candidate.startsWith('"') && candidate.endsWith('"'))) &&
    candidate.length >= 2
  ) {
    const inner = candidate.slice(1, -1).trim();
    if (inner.startsWith('{') && inner.endsWith('}')) {
      candidate = inner;
    }
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    return {
      ok: false,
      code: 'invalid-json',
      message: 'FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      code: 'invalid-service-account',
      message: 'Service account JSON must be an object.',
    };
  }

  const obj = parsed as Record<string, unknown>;
  const type = typeof obj.type === 'string' ? obj.type.trim() : '';
  const projectId = typeof obj.project_id === 'string' ? obj.project_id.trim() : '';
  const clientEmail = typeof obj.client_email === 'string' ? obj.client_email.trim() : '';
  const rawPrivateKey = typeof obj.private_key === 'string' ? obj.private_key : '';
  const privateKey = rawPrivateKey.includes('\\n')
    ? rawPrivateKey.replace(/\\n/g, '\n')
    : rawPrivateKey;

  if (
    type !== 'service_account' ||
    !projectId ||
    !clientEmail ||
    !clientEmail.includes('@') ||
    !privateKey.includes('BEGIN PRIVATE KEY')
  ) {
    return {
      ok: false,
      code: 'invalid-service-account',
      message:
        'Service account JSON is missing required fields (type, project_id, client_email, or private_key).',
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

function loadServiceAccountFromEnv(): ServiceAccountValidationResult {
  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (inlineJson) {
    const result = parseAndValidateServiceAccountJson(inlineJson);
    if (!result.ok) {
      console.error(`[PrasaTek Admin SDK] Configuration error (${result.code}): ${result.message}`);
    }
    return result;
  }

  const candidatePath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim() ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();

  if (candidatePath) {
    const resolved = path.resolve(candidatePath);
    if (!fs.existsSync(resolved)) {
      const msg = 'Configured service account file path does not exist on server.';
      console.error(`[PrasaTek Admin SDK] ${msg}`);
      return { ok: false, code: 'missing-env', message: msg };
    }
    try {
      const raw = fs.readFileSync(resolved, 'utf8');
      const result = parseAndValidateServiceAccountJson(raw);
      if (!result.ok) {
        console.error(
          `[PrasaTek Admin SDK] Service account file validation error (${result.code}): ${result.message}`
        );
      }
      return result;
    } catch {
      const msg = 'Failed to read server service account file.';
      console.error(`[PrasaTek Admin SDK] ${msg}`);
      return { ok: false, code: 'invalid-json', message: msg };
    }
  }

  return {
    ok: false,
    code: 'missing-env',
    message:
      'Server environment variable FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_SERVICE_ACCOUNT_PATH) is not set.',
  };
}

let cachedContext: FirebaseAdminContext | null | undefined;
let cachedDiagnostic: AdminSdkDiagnostics = {
  configured: false,
  code: 'missing-env',
  message: 'Firebase Admin SDK has not been initialized yet.',
  projectId: EXPECTED_FIREBASE_PROJECT_ID,
};

/**
 * Returns a singleton Firebase Admin SDK context if valid server credentials are configured.
 * Never hardcodes or commits private credentials; reads solely from server environment variables.
 * Never logs raw credentials or private keys.
 */
export function getFirebaseAdminContext(): FirebaseAdminContext | null {
  if (cachedContext !== undefined) {
    return cachedContext;
  }

  try {
    if (getApps().length > 0) {
      const existingApp = getApp();
      const existingProjectId =
        existingApp.options.projectId || EXPECTED_FIREBASE_PROJECT_ID;
      if (existingProjectId !== EXPECTED_FIREBASE_PROJECT_ID) {
        cachedDiagnostic = {
          configured: false,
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
      };
      cachedDiagnostic = {
        configured: true,
        code: 'ready',
        message: 'Firebase Admin SDK initialized (singleton reused).',
        projectId: existingProjectId,
      };
      return cachedContext;
    }

    const validation = loadServiceAccountFromEnv();
    if (!validation.ok) {
      cachedDiagnostic = {
        configured: false,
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
    };
    cachedDiagnostic = {
      configured: true,
      code: 'ready',
      message: 'Firebase Admin SDK initialized cleanly.',
      projectId: EXPECTED_FIREBASE_PROJECT_ID,
    };
    return cachedContext;
  } catch (err) {
    const safeMsg = err instanceof Error ? err.message : 'Firebase Admin SDK initialization failed.';
    console.error('[PrasaTek Admin SDK] Initialization failed:', safeMsg);
    cachedDiagnostic = {
      configured: false,
      code: 'init-failed',
      message: 'Firebase Admin SDK failed to initialize with server credentials.',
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
