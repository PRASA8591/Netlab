import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  collection,
  getDocsFromServer,
  getFirestore,
  initializeFirestore,
  limit,
  query,
  where,
  type Firestore,
} from 'firebase/firestore';
import type { LanguageCode } from '../types/academy';

const viteEnv =
  (import.meta as unknown as { env?: Record<string, string | undefined> })?.env || {};

export const firebaseConfig = {
  apiKey: viteEnv.VITE_FIREBASE_API_KEY || 'AIzaSyASsumTjTF9i_jz47nZ3hA8wINi2BdHaH8',
  authDomain: viteEnv.VITE_FIREBASE_AUTH_DOMAIN || 'netlab-7c157.firebaseapp.com',
  databaseURL:
    viteEnv.VITE_FIREBASE_DATABASE_URL || 'https://netlab-7c157-default-rtdb.firebaseio.com',
  projectId: viteEnv.VITE_FIREBASE_PROJECT_ID || 'netlab-7c157',
  storageBucket: viteEnv.VITE_FIREBASE_STORAGE_BUCKET || 'netlab-7c157.firebasestorage.app',
  messagingSenderId: viteEnv.VITE_FIREBASE_MESSAGING_SENDER_ID || '78203095447',
  appId: viteEnv.VITE_FIREBASE_APP_ID || '1:78203095447:web:b2195d15809ac027e35cd2',
};

// Initialize Firebase App strictly once (singleton)
export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth: Auth = getAuth(app);

// Configure browser persistence safely when executing inside a browser window
if (typeof window !== 'undefined') {
  setPersistence(auth, browserLocalPersistence).catch(() => {
    // Fallback to Firebase Auth default persistence if browser storage is restricted
  });
}

// Initialize Firestore with ignoreUndefinedProperties so optional simulator properties never crash setDoc()
function initDb(firebaseApp: FirebaseApp): Firestore {
  try {
    return initializeFirestore(firebaseApp, {
      ignoreUndefinedProperties: true,
    });
  } catch {
    return getFirestore(firebaseApp);
  }
}

export const db: Firestore = initDb(app);

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
} as const;

export type OperationType = (typeof OperationType)[keyof typeof OperationType];

export interface FirestoreErrorInfo {
  error: string;
  code: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string | null;
    emailVerified?: boolean;
  };
}

/**
 * Waits until Firebase Authentication has restored any cached session and verifies
 * that an authenticated user is present (and optionally matches expectedUid).
 */
export async function waitForAuthenticatedUser(expectedUid?: string): Promise<User> {
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  } else if (!auth.currentUser) {
    await new Promise<void>((resolve) => {
      const unsub = onAuthStateChanged(auth, () => {
        unsub();
        resolve();
      });
    });
  }

  const current = auth.currentUser;
  if (!current) {
    throw Object.assign(new Error('No authenticated Firebase session is active.'), {
      code: 'unauthenticated',
    });
  }
  if (expectedUid && current.uid !== expectedUid) {
    throw Object.assign(
      new Error('Authenticated user UID does not match the target Firestore document owner.'),
      { code: 'permission-denied' }
    );
  }
  return current;
}

/**
 * Recursively removes undefined values from objects and arrays before Firestore writes.
 * Ensures clean serialization regardless of optional UI or simulator properties.
 */
export function sanitizeForFirestore<T>(input: T): T {
  if (input === null || input === undefined) {
    return input;
  }
  if (Array.isArray(input)) {
    return input
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (typeof input === 'object') {
    const proto = Object.getPrototypeOf(input);
    // Preserve Firestore FieldValue sentinels (serverTimestamp, increment) or Date instances
    if (proto !== Object.prototype && proto !== null) {
      return input;
    }
    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (value !== undefined) {
        clean[key] = sanitizeForFirestore(value);
      }
    }
    return clean as T;
  }
  return input;
}

/**
 * Converts Firestore Timestamp, numeric epoch ms, or Date to epoch milliseconds.
 */
export function timestampToMillis(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof Date) return value.getTime();
  if (value && typeof value === 'object') {
    const maybeTs = value as { toMillis?: () => number; seconds?: number };
    if (typeof maybeTs.toMillis === 'function') {
      return maybeTs.toMillis();
    }
    if (typeof maybeTs.seconds === 'number') {
      return maybeTs.seconds * 1000;
    }
  }
  return fallback;
}

export function classifyFirebaseError(
  error: unknown,
  lang: LanguageCode = 'en',
  path?: string | null
): string {
  if (!error || typeof error !== 'object') {
    return lang === 'si'
      ? 'Cloud දත්ත ගබඩාව සමඟ දෝෂයක් ඇති විය.'
      : 'Cloud storage error occurred.';
  }

  const errObj = error as { code?: string; message?: string };
  const code = (errObj.code || '').toLowerCase();
  const message = errObj.message || '';
  const targetLabel = path ? ` (${path})` : '';

  if (code === 'invalid-context') {
    return message
      ? `Invalid project context${targetLabel}: ${message}`
      : `Invalid project context${targetLabel}. Reopen the department from Virtual Office Builder and try again.`;
  }
  if (code === 'invalid-payload') {
    return message
      ? `Invalid data structure${targetLabel}: ${message}`
      : `Invalid data structure${targetLabel}: Please verify device fields and retry.`;
  }
  if (code === 'document-too-large') {
    return message
      ? `Firestore write failed (size limit)${targetLabel}: ${message}`
      : `Firestore write failed${targetLabel}: Project exceeds Firestore's 1 MB document size limit.`;
  }
  if (code === 'permission-denied' || message.includes('Missing or insufficient permissions')) {
    return lang === 'si'
      ? `අවසරය ප්‍රතික්ෂේප විය${targetLabel}: කරුණාකර Firebase Console හි යාවත්කාලීන කළ firestore.rules ප්‍රකාශයට පත් කර ඇති බව තහවුරු කරන්න.`
      : `Permission denied${targetLabel}: Verify you are signed in as the project owner and that the current firestore.rules are published in Firebase Console.`;
  }
  if (code === 'unauthenticated') {
    return lang === 'si'
      ? 'ඔබගේ පිවිසුම් සැසිය අවලංගු වී ඇත. කරුණාකර නැවත Sign In වන්න.'
      : 'Authentication required: Please sign in again to save to Cloud Firestore.';
  }
  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    message.toLowerCase().includes('offline') ||
    message.toLowerCase().includes('network')
  ) {
    return lang === 'si'
      ? 'Cloud Firestore වෙත සම්බන්ධ විය නොහැක (Network Connection Error). වෙනස්කම් තාවකාලිකව Local ලෙස සුරැකේ.'
      : 'Network connection problem: Cloud Firestore is offline, unreachable, or timed out. Changes are kept locally until reconnected.';
  }
  if (code === 'invalid-argument' || message.includes('Unsupported field value')) {
    return lang === 'si'
      ? 'වලංගු නොවන දත්ත ආකෘතියක් හඳුනාගත්තේය. කරුණාකර නැවත උත්සාහ කරන්න.'
      : `Invalid data structure${targetLabel}: Firestore rejected the payload (${message || 'unsupported field value'}).`;
  }
  if (code === 'not-found') {
    return lang === 'si'
      ? `ඉල්ලූ Cloud ලේඛනය හමු නොවීය${targetLabel}.`
      : `Project not found${targetLabel}: Target Cloud Firestore document does not exist.`;
  }
  if (code === 'resource-exhausted') {
    return lang === 'si'
      ? 'Firebase දත්ත සීමාව (Quota) ඉක්මවා ඇත. මඳ වේලාවකින් නැවත උත්සාහ කරන්න.'
      : 'Firestore quota exceeded. Please wait briefly before retrying.';
  }
  if (code === 'failed-precondition') {
    return `Firestore write failed (precondition)${targetLabel}: Refresh the project and retry.`;
  }
  if (code === 'aborted' || code === 'cancelled') {
    return `Firestore write failed (interrupted)${targetLabel}: Conflicting update interrupted the save. Please retry.`;
  }

  return message
    ? `Firestore write failed${targetLabel}: ${message}`
    : lang === 'si'
    ? 'Cloud දෝෂයක් ඇති විය.'
    : `Firestore write failed${targetLabel}.`;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  lang: LanguageCode = 'en',
  context?: Record<string, unknown>
): Error {
  const errCode = (error as { code?: string })?.code || 'unknown';
  const errInfo: FirestoreErrorInfo & { context?: Record<string, unknown> } = {
    error: error instanceof Error ? error.message : String(error),
    code: errCode,
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
    ...(context ? { context } : {}),
  };
  if (typeof console !== 'undefined' && console.error) {
    console.error('[PrasaTek Firestore Error]', errInfo);
  }
  return Object.assign(new Error(classifyFirebaseError(error, lang, path)), { code: errCode });
}

export async function testFirestoreConnection(): Promise<{
  connected: boolean;
  reason?: string;
}> {
  try {
    const publishedCoursesQuery = query(
      collection(db, 'courses'),
      where('published', '==', true),
      limit(1)
    );
    await getDocsFromServer(publishedCoursesQuery);
    return { connected: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('offline') || msg.toLowerCase().includes('unavailable')) {
      return {
        connected: false,
        reason: 'Firestore server unreachable or client offline.',
      };
    }
    return { connected: true };
  }
}
