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
} from './firebase';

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
    learningProgress: createEmptyLearningProgress(),
  };
}

function normalizeUserProfile(raw: Record<string, unknown>, fallbackUser?: User): UserProfile {
  const empty = createEmptyLearningProgress();
  const rawProg = (raw.learningProgress as Partial<LearningProgress> | undefined) || {};
  const roleVal = raw.role as UserRole | undefined;
  const validRole: UserRole =
    roleVal === 'admin' || roleVal === 'instructor' || roleVal === 'student'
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
  };
}

export async function ensureUserProfile(
  user: User,
  preferredLanguage: LanguageCode = 'en'
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return normalizeUserProfile(snap.data() as Record<string, unknown>, user);
    }
    const payload = buildUserProfilePayload(
      user.uid,
      user.email || '',
      user.displayName || '',
      preferredLanguage
    );
    await setDoc(
      ref,
      sanitizeForFirestore({
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return {
      ...payload,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, path, preferredLanguage);
  }
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user) return false;
  try {
    const tokenResult = await user.getIdTokenResult();
    if (tokenResult.claims?.admin === true) return true;
  } catch {
    // Ignore token claim failure and check allowlist doc
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName?: string,
  preferredLanguage: LanguageCode = 'en'
): Promise<{ user: User; profile: UserProfile }> {
  const cleanEmail = email.trim();
  const cleanName = (displayName || '').trim() || cleanEmail.split('@')[0] || 'Network Engineer';
  const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  await updateProfile(credential.user, { displayName: cleanName });

  const profilePayload = buildUserProfilePayload(
    credential.user.uid,
    cleanEmail,
    cleanName,
    preferredLanguage
  );

  const path = `users/${credential.user.uid}`;
  try {
    await setDoc(
      doc(db, 'users', credential.user.uid),
      sanitizeForFirestore({
        ...profilePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.CREATE, path, preferredLanguage);
  }

  return {
    user: credential.user,
    profile: {
      ...profilePayload,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
  };
}

export async function loginWithEmail(
  email: string,
  password: string,
  preferredLanguage: LanguageCode = 'en'
): Promise<{ user: User; profile: UserProfile }> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  const profile = await ensureUserProfile(credential.user, preferredLanguage);
  return { user: credential.user, profile };
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function updateUserDisplayName(
  displayName: string,
  preferredLanguage?: LanguageCode
): Promise<void> {
  if (!auth.currentUser) throw new Error('No signed-in user.');
  const cleanName = displayName.trim();
  await updateProfile(auth.currentUser, { displayName: cleanName });

  const path = `users/${auth.currentUser.uid}`;
  try {
    const patch: Record<string, unknown> = {
      uid: auth.currentUser.uid,
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    };
    if (preferredLanguage) {
      patch.preferredLanguage = preferredLanguage;
    }
    await setDoc(doc(db, 'users', auth.currentUser.uid), sanitizeForFirestore(patch), {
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
