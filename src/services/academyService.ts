import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  createEmptyLearningProgress,
  type CertificateRecord,
  type LanguageCode,
  type LearningProgress,
  type QuizAttempt,
} from '../types/academy';
import {
  db,
  handleFirestoreError,
  OperationType,
  sanitizeForFirestore,
  timestampToMillis,
  waitForAuthenticatedUser,
} from './firebase';

const GUEST_PROGRESS_KEY = 'prasatek_netlab_guest_academy_progress_v1';
const GUEST_QUIZ_KEY = 'prasatek_netlab_guest_quiz_results_v1';
const GUEST_CERTS_KEY = 'prasatek_netlab_guest_certificates_v1';

// ---------- Local Guest Academy Storage ----------

export function loadGuestLearningProgress(): LearningProgress {
  try {
    const raw = localStorage.getItem(GUEST_PROGRESS_KEY);
    if (!raw) return createEmptyLearningProgress();
    const parsed = JSON.parse(raw) as Partial<LearningProgress>;
    const empty = createEmptyLearningProgress();
    return {
      ...empty,
      ...parsed,
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
      completedCourses: Array.isArray(parsed.completedCourses) ? parsed.completedCourses : [],
      completedLabs: Array.isArray(parsed.completedLabs) ? parsed.completedLabs : [],
      quizScores: parsed.quizScores && typeof parsed.quizScores === 'object' ? parsed.quizScores : {},
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
    };
  } catch {
    return createEmptyLearningProgress();
  }
}

export function saveGuestLearningProgress(progress: LearningProgress): void {
  try {
    localStorage.setItem(GUEST_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore localStorage quota error
  }
}

export function loadGuestQuizResults(): QuizAttempt[] {
  try {
    const raw = localStorage.getItem(GUEST_QUIZ_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestQuizResult(attempt: QuizAttempt): void {
  const existing = loadGuestQuizResults();
  localStorage.setItem(GUEST_QUIZ_KEY, JSON.stringify([attempt, ...existing].slice(0, 100)));
}

export function loadGuestCertificates(): CertificateRecord[] {
  try {
    const raw = localStorage.getItem(GUEST_CERTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuestCertificate(cert: CertificateRecord): void {
  const existing = loadGuestCertificates().filter((c) => c.courseId !== cert.courseId);
  localStorage.setItem(GUEST_CERTS_KEY, JSON.stringify([cert, ...existing]));
}

// ---------- Cloud Firestore Academy Sync ----------

export async function saveCloudLearningProgress(
  uid: string,
  progress: LearningProgress,
  lang: LanguageCode = 'en'
): Promise<void> {
  await waitForAuthenticatedUser(uid);
  const path = `users/${uid}`;
  try {
    await setDoc(
      doc(db, 'users', uid),
      sanitizeForFirestore({
        uid,
        learningProgress: progress,
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    );

    // Keep /users/{uid}/progress/academy synchronized alongside profile summary
    await setDoc(
      doc(db, 'users', uid, 'progress', 'academy'),
      sanitizeForFirestore({
        uid,
        ...progress,
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.UPDATE, path, lang);
  }
}

export async function syncCloudBookmark(
  uid: string,
  lessonId: string,
  bookmarked: boolean,
  lang: LanguageCode = 'en'
): Promise<void> {
  await waitForAuthenticatedUser(uid);
  const path = `users/${uid}/bookmarks/${lessonId}`;
  const ref = doc(db, 'users', uid, 'bookmarks', lessonId);
  try {
    if (bookmarked) {
      await setDoc(
        ref,
        sanitizeForFirestore({
          uid,
          lessonId,
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      );
    } else {
      await deleteDoc(ref);
    }
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, path, lang);
  }
}

export async function syncCloudNote(
  uid: string,
  lessonId: string,
  content: string,
  lang: LanguageCode = 'en'
): Promise<void> {
  await waitForAuthenticatedUser(uid);
  const path = `users/${uid}/notes/${lessonId}`;
  const ref = doc(db, 'users', uid, 'notes', lessonId);
  try {
    if (content.trim()) {
      await setDoc(
        ref,
        sanitizeForFirestore({
          uid,
          lessonId,
          content,
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      );
    } else {
      await deleteDoc(ref);
    }
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, path, lang);
  }
}

export async function saveCloudQuizAttempt(
  uid: string,
  attempt: QuizAttempt,
  lang: LanguageCode = 'en'
): Promise<QuizAttempt> {
  await waitForAuthenticatedUser(uid);
  const path = `users/${uid}/quizResults/${attempt.resultId}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'quizResults', attempt.resultId),
      sanitizeForFirestore({
        ...attempt,
        uid,
        completedAt: serverTimestamp(),
      })
    );
    return attempt;
  } catch (err) {
    throw handleFirestoreError(err, OperationType.CREATE, path, lang);
  }
}

export async function loadCloudQuizAttempts(
  uid: string,
  lang: LanguageCode = 'en'
): Promise<QuizAttempt[]> {
  await waitForAuthenticatedUser(uid);
  const path = `users/${uid}/quizResults`;
  try {
    const q = query(collection(db, 'users', uid, 'quizResults'), orderBy('completedAt', 'desc'));
    const snap = await getDocs(q);
    const list: QuizAttempt[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      list.push({
        resultId: String(data.resultId || docSnap.id),
        uid: String(data.uid || uid),
        courseId: String(data.courseId || ''),
        lessonId: typeof data.lessonId === 'string' ? data.lessonId : undefined,
        score: Number(data.score || 0),
        maxScore: Number(data.maxScore || 1),
        percentage: Number(data.percentage || 0),
        passed: Boolean(data.passed),
        completedAt: timestampToMillis(data.completedAt, Date.now()),
      });
    });
    return list;
  } catch (err) {
    throw handleFirestoreError(err, OperationType.LIST, path, lang);
  }
}

export async function saveCloudCertificate(
  uid: string,
  cert: CertificateRecord,
  lang: LanguageCode = 'en'
): Promise<CertificateRecord> {
  await waitForAuthenticatedUser(uid);
  const path = `users/${uid}/certificates/${cert.certId}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'certificates', cert.certId),
      sanitizeForFirestore({
        ...cert,
        uid,
        issuedAt: serverTimestamp(),
      })
    );
    return cert;
  } catch (err) {
    throw handleFirestoreError(err, OperationType.CREATE, path, lang);
  }
}

export async function loadCloudCertificates(
  uid: string,
  lang: LanguageCode = 'en'
): Promise<CertificateRecord[]> {
  await waitForAuthenticatedUser(uid);
  const path = `users/${uid}/certificates`;
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'certificates'));
    const list: CertificateRecord[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      list.push({
        certId: String(data.certId || docSnap.id),
        uid: String(data.uid || uid),
        studentName: String(data.studentName || ''),
        courseId: String(data.courseId || ''),
        courseTitle: String(data.courseTitle || ''),
        verificationCode: String(data.verificationCode || ''),
        issuedAt: timestampToMillis(data.issuedAt, Date.now()),
      });
    });
    return list.sort((a, b) => b.issuedAt - a.issuedAt);
  } catch (err) {
    throw handleFirestoreError(err, OperationType.LIST, path, lang);
  }
}

export interface CourseMetadataOverride {
  courseId: string;
  level: number;
  published: boolean;
  titleEn: string;
  titleSi: string;
  updatedAt: number;
}

/**
 * Queries published courses publicly (satisfying `resource.data.published == true`),
 * or all courses (including unpublished drafts) when caller holds Firebase Admin Custom Claim.
 */
export async function loadCourseOverrides(
  isAdmin = false
): Promise<Record<string, CourseMetadataOverride>> {
  try {
    const q = isAdmin
      ? query(collection(db, 'courses'))
      : query(collection(db, 'courses'), where('published', '==', true));
    const snap = await getDocs(q);
    const map: Record<string, CourseMetadataOverride> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      map[docSnap.id] = {
        courseId: String(data.courseId || docSnap.id),
        level: Number(data.level || 1),
        published: typeof data.published === 'boolean' ? data.published : true,
        titleEn: String(data.titleEn || ''),
        titleSi: String(data.titleSi || ''),
        updatedAt: timestampToMillis(data.updatedAt, Date.now()),
      };
    });
    return map;
  } catch {
    return {};
  }
}

export async function saveCourseOverride(
  course: Omit<CourseMetadataOverride, 'updatedAt'>,
  lang: LanguageCode = 'en'
): Promise<void> {
  await waitForAuthenticatedUser();
  const path = `courses/${course.courseId}`;
  try {
    await setDoc(
      doc(db, 'courses', course.courseId),
      sanitizeForFirestore({
        ...course,
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, path, lang);
  }
}

// ---------- Achievements & Streak Calculation Helpers ----------

export function applyLessonCompletionToProgress(
  progress: LearningProgress,
  lessonId: string,
  allCourseIdsCompleted: string[],
  earnedPoints: number
): LearningProgress {
  const today = new Date().toISOString().slice(0, 10);
  const completedLessons = progress.completedLessons.includes(lessonId)
    ? progress.completedLessons
    : [...progress.completedLessons, lessonId];

  let streakDays = progress.streakDays || 1;
  if (progress.lastActiveDate && progress.lastActiveDate !== today) {
    const lastTime = new Date(progress.lastActiveDate).getTime();
    const todayTime = new Date(today).getTime();
    const diffDays = Math.round((todayTime - lastTime) / (1000 * 60 * 60 * 24));
    streakDays = diffDays === 1 ? streakDays + 1 : 1;
  }

  const achievements = new Set(progress.achievements || []);
  if (completedLessons.length >= 1) achievements.add('first-lesson');
  if (completedLessons.length >= 10) achievements.add('level-explorer');
  if (completedLessons.length >= 45) achievements.add('halfway-engineer');
  if (completedLessons.length >= 90) achievements.add('master-architect');
  if (allCourseIdsCompleted.length >= 1) achievements.add('course-graduate');

  return {
    ...progress,
    completedLessons,
    completedCourses: allCourseIdsCompleted,
    totalPoints: progress.totalPoints + earnedPoints,
    streakDays,
    lastActiveDate: today,
    achievements: Array.from(achievements),
  };
}

export function generateVerificationCode(uid: string, courseId: string): string {
  const seed = `${uid}-${courseId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return `PTN-${courseId.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)}-${hash
    .toString(36)
    .toUpperCase()
    .padStart(6, '0')}`;
}
