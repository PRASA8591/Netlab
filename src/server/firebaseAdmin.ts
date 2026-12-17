import fs from 'node:fs';
import path from 'node:path';
import { cert, getApp, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

export interface FirebaseAdminContext {
  app: App;
  auth: Auth;
  db: Firestore;
  projectId: string;
}

const DEFAULT_PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || 'netlab-7c157';

function loadServiceAccountFromEnv(): ServiceAccount | null {
  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (inlineJson) {
    try {
      return JSON.parse(inlineJson) as ServiceAccount;
    } catch (err) {
      console.error('[PrasaTek Admin SDK] Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON:', err);
      return null;
    }
  }

  const candidatePath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim() ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();

  if (candidatePath) {
    const resolved = path.resolve(candidatePath);
    if (fs.existsSync(resolved)) {
      try {
        const raw = fs.readFileSync(resolved, 'utf8');
        return JSON.parse(raw) as ServiceAccount;
      } catch (err) {
        console.error(
          `[PrasaTek Admin SDK] Failed to read service account file at ${resolved}:`,
          err
        );
        return null;
      }
    }
  }

  return null;
}

let cachedContext: FirebaseAdminContext | null | undefined;

/**
 * Returns a singleton Firebase Admin SDK context if valid server credentials are configured.
 * Never hardcodes or commits private credentials; reads solely from server environment variables.
 */
export function getFirebaseAdminContext(): FirebaseAdminContext | null {
  if (cachedContext !== undefined) {
    return cachedContext;
  }

  try {
    if (getApps().length > 0) {
      const existingApp = getApp();
      cachedContext = {
        app: existingApp,
        auth: getAuth(existingApp),
        db: getFirestore(existingApp),
        projectId: DEFAULT_PROJECT_ID,
      };
      return cachedContext;
    }

    const serviceAccount = loadServiceAccountFromEnv();
    if (!serviceAccount) {
      cachedContext = null;
      return null;
    }

    const projectId =
      (serviceAccount as { project_id?: string }).project_id || DEFAULT_PROJECT_ID;
    const adminApp = initializeApp({
      credential: cert(serviceAccount),
      projectId,
    });

    cachedContext = {
      app: adminApp,
      auth: getAuth(adminApp),
      db: getFirestore(adminApp),
      projectId,
    };
    return cachedContext;
  } catch (err) {
    console.error('[PrasaTek Admin SDK] Initialization failed:', err);
    cachedContext = null;
    return null;
  }
}

export function isAdminSdkConfigured(): boolean {
  return Boolean(getFirebaseAdminContext());
}
