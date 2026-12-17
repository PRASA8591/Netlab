import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  createEmptyLearningProgress,
  type AuthClaims,
  type LanguageCode,
  type LearningProgress,
  type UserProfile,
  type UserRole,
} from '../types/academy';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  sanitizeForFirestore,
  timestampToMillis,
  waitForAuthenticatedUser,
} from './firebase';

// Deduplicates overlapping profile create/sync calls between registerWithEmail and onAuthStateChanged
const inFlightProfileSync = new Map<string, Promise<UserProfile>>();

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export function buildUserProfilePayload(
  uid: string,
  email: string,
  displayName: string,
  preferredLanguage: LanguageCode = 'en'
): Omit<UserProfile, 'createdAt' | 'updatedAt'> {
  return {
    uid,
    email: email.trim(),
    displayName: displayName.trim() || email.split('@')[0] || 'Network Engineer',
    role: 'student',
    preferredLanguage,
    disabled: false,
    projectCount: 0,
    learningProgress: createEmptyLearningProgress(),
  };
}

function normalizeUserProfile(raw: Record<string, unknown>, fallbackUser?: User): UserProfile {
  const empty = createEmptyLearningProgress();
  const rawProg = (raw.learningProgress as Partial<LearningProgress> | undefined) || {};
  const roleVal = raw.role as UserRole | undefined;
  const validRole: UserRole =
    roleVal === 'super_admin' ||
    roleVal === 'admin' ||
    roleVal === 'instructor' ||
    roleVal === 'student'
      ? roleVal
      : 'student';

  return {
    uid: String(raw.uid || fallbackUser?.uid || ''),
    displayName: String(
      raw.displayName || fallbackUser?.displayName || fallbackUser?.email?.split('@')[0] || 'Student'
    ),
    email: String(raw.email || fallbackUser?.email || ''),
    role: validRole,
    preferredLanguage: raw.preferredLanguage === 'si' ? 'si' : 'en',
    disabled: Boolean(raw.disabled),
    projectCount: typeof raw.projectCount === 'number' ? raw.projectCount : 0,
    learningProgress: {
      completedLessons: Array.isArray(rawProg.completedLessons) ? rawProg.completedLessons : [],
      completedCourses: Array.isArray(rawProg.completedCourses) ? rawProg.completedCourses : [],
      completedLabs: Array.isArray(rawProg.completedLabs) ? rawProg.completedLabs : [],
      currentLessonId: typeof rawProg.currentLessonId === 'string' ? rawProg.currentLessonId : null,
      quizScores:
        rawProg.quizScores && typeof rawProg.quizScores === 'object' ? rawProg.quizScores : {},
      totalPoints: typeof rawProg.totalPoints === 'number' ? rawProg.totalPoints : 0,
      bookmarks: Array.isArray(rawProg.bookmarks) ? rawProg.bookmarks : [],
      notes: rawProg.notes && typeof rawProg.notes === 'object' ? rawProg.notes : {},
      streakDays: typeof rawProg.streakDays === 'number' ? rawProg.streakDays : empty.streakDays,
      lastActiveDate:
        typeof rawProg.lastActiveDate === 'string' ? rawProg.lastActiveDate : empty.lastActiveDate,
      achievements: Array.isArray(rawProg.achievements) ? rawProg.achievements : [],
    },
    createdAt: timestampToMillis(raw.createdAt, Date.now()),
    updatedAt: timestampToMillis(raw.updatedAt, Date.now()),
    lastLoginAt: raw.lastLoginAt ? timestampToMillis(raw.lastLoginAt, Date.now()) : undefined,
  };
}

/**
 * Ensures /users/{uid} exists and is synchronized safely without race conditions.
 * - Waits for auth initialization and verifies owner UID.
 * - Preserves existing profile fields and never overwrites administrator privileges.
 * - Creates missing profiles with role: 'student' and serverTimestamp().
 */
export async function ensureUserProfile(
  user: User,
  preferredLanguage: LanguageCode = 'en',
  overrideDisplayName?: string,
  options?: { recordLogin?: boolean }
): Promise<UserProfile> {
  const existingTask = inFlightProfileSync.get(user.uid);
  if (existingTask) {
    return existingTask;
  }

  const task = (async (): Promise<UserProfile> => {
    const authedUser = await waitForAuthenticatedUser(user.uid);
    const path = `users/${authedUser.uid}`;
    const ref = doc(db, 'users', authedUser.uid);

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const raw = snap.data() as Record<string, unknown>;
        const normalized = normalizeUserProfile(raw, authedUser);

        // Safely backfill only missing metadata without ever modifying `role` or `disabled`
        const repairPatch: Record<string, unknown> = {};
        if (!raw.uid) repairPatch.uid = authedUser.uid;
        if (!raw.email && authedUser.email) repairPatch.email = authedUser.email;
        if (!raw.displayName && (overrideDisplayName || authedUser.displayName)) {
          repairPatch.displayName =
            overrideDisplayName?.trim() || authedUser.displayName || normalized.displayName;
        }
        if (options?.recordLogin) {
          repairPatch.lastLoginAt = serverTimestamp();
        }
        if (Object.keys(repairPatch).length > 0) {
          repairPatch.uid = authedUser.uid;
          repairPatch.updatedAt = serverTimestamp();
          await setDoc(ref, sanitizeForFirestore(repairPatch), { merge: true });
          return {
            ...normalized,
            displayName: String(repairPatch.displayName || normalized.displayName),
            email: String(repairPatch.email || normalized.email),
            updatedAt: Date.now(),
            lastLoginAt: options?.recordLogin ? Date.now() : normalized.lastLoginAt,
          };
        }
        return normalized;
      }

      // Create brand-new profile with strict 'student' role
      const payload = buildUserProfilePayload(
        authedUser.uid,
        authedUser.email || '',
        overrideDisplayName || authedUser.displayName || '',
        preferredLanguage
      );
      await setDoc(
        ref,
        sanitizeForFirestore({
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        })
      );
      return {
        ...payload,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        lastLoginAt: Date.now(),
      };
    } catch (err) {
      throw handleFirestoreError(err, OperationType.WRITE, path, preferredLanguage);
    }
  })();

  inFlightProfileSync.set(user.uid, task);
  try {
    return await task;
  } finally {
    if (inFlightProfileSync.get(user.uid) === task) {
      inFlightProfileSync.delete(user.uid);
    }
  }
}

export function extractAuthClaimsFromMap(claims: Record<string, unknown> | undefined): AuthClaims {
  const isSuperAdmin = claims?.superAdmin === true;
  const isAdmin = isSuperAdmin || claims?.admin === true;
  return {
    isAdmin,
    isSuperAdmin,
    effectiveRole: isSuperAdmin ? 'super_admin' : isAdmin ? 'admin' : 'student',
  };
}

/**
 * Retrieves and optionally force-refreshes the Firebase ID Token to verify
 * Custom Claims (`admin === true` or `superAdmin === true`).
 * Never trusts localStorage or client-editable Firestore fields.
 */
export async function resolveAuthClaims(
  user: User | null,
  forceRefresh = false
): Promise<AuthClaims> {
  if (!user) {
    return { isAdmin: false, isSuperAdmin: false, effectiveRole: 'student' };
  }
  try {
    const tokenResult = await user.getIdTokenResult(forceRefresh);
    return extractAuthClaimsFromMap(tokenResult.claims as Record<string, unknown>);
  } catch {
    return { isAdmin: false, isSuperAdmin: false, effectiveRole: 'student' };
  }
}

export async function checkIsAdmin(user: User | null, forceRefresh = false): Promise<boolean> {
  const claims = await resolveAuthClaims(user, forceRefresh);
  return claims.isAdmin;
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName?: string,
  preferredLanguage: LanguageCode = 'en'
): Promise<{ user: User; profile: UserProfile; claims: AuthClaims }> {
  const cleanEmail = email.trim();
  const cleanName = (displayName || '').trim() || cleanEmail.split('@')[0] || 'Network Engineer';
  const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);

  // Set displayName on Auth user before creating/syncing Firestore profile
  await updateProfile(credential.user, { displayName: cleanName });

  // Deduplicated via inFlightProfileSync if onAuthStateChanged fires concurrently
  const [profile, claims] = await Promise.all([
    ensureUserProfile(credential.user, preferredLanguage, cleanName, { recordLogin: true }),
    resolveAuthClaims(credential.user, true),
  ]);

  return {
    user: credential.user,
    profile,
    claims,
  };
}

export async function loginWithEmail(
  email: string,
  password: string,
  preferredLanguage: LanguageCode = 'en'
): Promise<{ user: User; profile: UserProfile; claims: AuthClaims }> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  // Refresh ID token immediately so newly-granted Custom Claims take effect on login
  const [claims, profile] = await Promise.all([
    resolveAuthClaims(credential.user, true),
    ensureUserProfile(credential.user, preferredLanguage, undefined, { recordLogin: true }),
  ]);
  return { user: credential.user, profile, claims };
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function updateUserDisplayName(
  displayName: string,
  preferredLanguage?: LanguageCode
): Promise<void> {
  const authedUser = await waitForAuthenticatedUser();
  const cleanName = displayName.trim();
  await updateProfile(authedUser, { displayName: cleanName });

  const path = `users/${authedUser.uid}`;
  try {
    // Wait for doc existence guarantee first so update preserves existing role & progress
    await ensureUserProfile(authedUser, preferredLanguage || 'en', cleanName);

    const patch: Record<string, unknown> = {
      uid: authedUser.uid,
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    };
    if (preferredLanguage) {
      patch.preferredLanguage = preferredLanguage;
    }
    await setDoc(doc(db, 'users', authedUser.uid), sanitizeForFirestore(patch), {
      merge: true,
    });
  } catch (err) {
    throw handleFirestoreError(
      err,
      OperationType.UPDATE,
      path,
      preferredLanguage || 'en'
    );
  }
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export function formatAuthError(error: unknown, lang: LanguageCode = 'en'): string {
  if (!error || typeof error !== 'object') {
    return lang === 'si'
      ? 'සත්‍යාපනය අසාර්ථක විය. නැවත උත්සාහ කරන්න.'
      : 'Authentication failed. Please try again.';
  }
  const code = (error as { code?: string }).code || '';
  switch (code) {
    case 'auth/invalid-email':
      return lang === 'si'
        ? 'කරුණාකර වලංගු ඊමේල් ලිපිනයක් ඇතුළත් කරන්න.'
        : 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return lang === 'si' ? 'මෙම ගිණුම අක්‍රීය කර ඇත.' : 'This account has been disabled.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return lang === 'si'
        ? 'ඊමේල් ලිපිනය හෝ මුරපදය වැරදියි.'
        : 'Invalid email or password.';
    case 'auth/email-already-in-use':
      return lang === 'si'
        ? 'මෙම ඊමේල් ලිපිනය සඳහා දැනටමත් ගිණුමක් ඇත.'
        : 'An account with this email already exists.';
    case 'auth/weak-password':
      return lang === 'si'
        ? 'මුරපදය අවම වශයෙන් අක්ෂර 6ක් විය යුතුය.'
        : 'Password must be at least 6 characters.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Authentication Console.';
    case 'auth/network-request-failed':
      return lang === 'si'
        ? 'Firebase Authentication සමඟ සම්බන්ධ වීමේ ජාල දෝෂයකි.'
        : 'Network error while contacting Firebase Authentication.';
    case 'auth/too-many-requests':
      return lang === 'si'
        ? 'උත්සාහයන් වැඩිය. මඳ වේලාවක් රැඳී සිට නැවත උත්සාහ කරන්න.'
        : 'Too many attempts. Please wait a moment and try again.';
    default:
      return (
        (error as { message?: string }).message ||
        (lang === 'si' ? 'සත්‍යාපන දෝෂයක් ඇති විය.' : 'Authentication error occurred.')
      );
  }
}
