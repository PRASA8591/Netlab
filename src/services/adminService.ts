import type { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  createEmptyLearningProgress,
  type AdminUserSummary,
  type AnnouncementRecord,
  type AuditLogRecord,
  type CertificateRecord,
  type LanguageCode,
  type LearningProgress,
  type ManagedCourseRecord,
  type ManagedLessonRecord,
  type ManagedQuizRecord,
  type ManagedQuizWithKeys,
  type QuizAnswerKeyEntry,
  type QuizAttempt,
  type SystemSettingsRecord,
  type UserRole,
} from '../types/academy';
import {
  db,
  handleFirestoreError,
  OperationType,
  sanitizeForFirestore,
  timestampToMillis,
  waitForAuthenticatedUser,
} from './firebase';

export interface AdminServerHealth {
  ok: boolean;
  status?: 'ok' | 'unconfigured' | 'init-failed' | 'degraded';
  adminSdkInitialized?: boolean;
  adminSdkConfigured: boolean;
  credentialsConfigured?: boolean;
  credentialSource?: string;
  authVerificationAvailable?: boolean;
  firestoreAvailable?: boolean;
  diagnosticCode?: string;
  diagnosticMessage?: string;
  environment?: string;
  runtime?: string;
  nodeVersion?: string;
  projectId: string;
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettingsRecord = {
  maintenanceMode: false,
  allowNewRegistrations: true,
  requireEmailVerificationForCerts: false,
  defaultLanguage: 'en',
  maxGuestMigrationBatch: 25,
  platformNoticeEn: '',
  platformNoticeSi: '',
  updatedAt: 0,
};

async function authHeaders(user: User, forceRefresh = false): Promise<Record<string, string>> {
  const token = await user.getIdToken(forceRefresh);
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function getAdminServerHealth(): Promise<AdminServerHealth> {
  const endpoints = ['/api/admin/health', '/api/health'];
  let lastError: AdminServerHealth = {
    ok: false,
    status: 'unconfigured',
    adminSdkInitialized: false,
    adminSdkConfigured: false,
    credentialsConfigured: false,
    authVerificationAvailable: false,
    firestoreAvailable: false,
    diagnosticCode: 'api-unreachable',
    diagnosticMessage: 'Unable to reach /api/admin/health or /api/health.',
    projectId: 'netlab-7c157',
  };

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, { cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        lastError = {
          ok: false,
          status: 'init-failed',
          adminSdkInitialized: false,
          adminSdkConfigured: false,
          diagnosticCode: res.ok ? 'api-non-json' : `http-${res.status}`,
          diagnosticMessage: `Backend ${endpoint} returned HTTP ${res.status} (${contentType || 'no content-type'}).`,
          projectId: 'netlab-7c157',
        };
        continue;
      }
      const data = (await res.json()) as Partial<AdminServerHealth>;
      return {
        ok: Boolean(data.ok),
        status: data.status,
        adminSdkInitialized:
          typeof data.adminSdkInitialized === 'boolean'
            ? data.adminSdkInitialized
            : Boolean(data.adminSdkConfigured),
        adminSdkConfigured: Boolean(data.adminSdkConfigured),
        credentialsConfigured:
          typeof data.credentialsConfigured === 'boolean'
            ? data.credentialsConfigured
            : Boolean(data.adminSdkConfigured),
        credentialSource:
          typeof data.credentialSource === 'string' ? data.credentialSource : undefined,
        authVerificationAvailable:
          typeof data.authVerificationAvailable === 'boolean'
            ? data.authVerificationAvailable
            : Boolean(data.adminSdkConfigured),
        firestoreAvailable:
          typeof data.firestoreAvailable === 'boolean'
            ? data.firestoreAvailable
            : Boolean(data.adminSdkConfigured),
        diagnosticCode: typeof data.diagnosticCode === 'string' ? data.diagnosticCode : undefined,
        diagnosticMessage:
          typeof data.diagnosticMessage === 'string' ? data.diagnosticMessage : undefined,
        environment: typeof data.environment === 'string' ? data.environment : undefined,
        runtime: typeof data.runtime === 'string' ? data.runtime : undefined,
        nodeVersion: typeof data.nodeVersion === 'string' ? data.nodeVersion : undefined,
        projectId: String(data.projectId || 'netlab-7c157'),
      };
    } catch {
      // Try fallback endpoint
    }
  }
  return lastError;
}

export async function recordAdminAudit(
  user: User | null,
  action: string,
  target: string,
  details?: string
): Promise<void> {
  if (!user) return;
  try {
    const headers = await authHeaders(user);
    await fetch('/api/admin/audit', {
      method: 'POST',
      headers,
      body: JSON.stringify({ action, target, details }),
    });
  } catch {
    // Non-fatal when running without Express/Admin SDK backend
  }
}

// ---------- User & Role Management ----------

function mapFirestoreDocToAdminUser(
  id: string,
  raw: Record<string, unknown>
): AdminUserSummary {
  const roleRaw = (raw.role as UserRole) || 'student';
  const lp =
    (raw.learningProgress as LearningProgress | undefined) || createEmptyLearningProgress();
  const rowIsSuper = roleRaw === 'super_admin';
  const rowIsAdm = rowIsSuper || roleRaw === 'admin';
  return {
    uid: String(raw.uid || id),
    email: String(raw.email || ''),
    displayName: String(raw.displayName || 'Unnamed User'),
    role: roleRaw,
    claims: { admin: rowIsAdm, superAdmin: rowIsSuper },
    disabled: Boolean(raw.disabled),
    preferredLanguage: raw.preferredLanguage === 'si' ? 'si' : 'en',
    projectCount: typeof raw.projectCount === 'number' ? raw.projectCount : 0,
    completedLessonsCount: Array.isArray(lp.completedLessons) ? lp.completedLessons.length : 0,
    completedCoursesCount: Array.isArray(lp.completedCourses) ? lp.completedCourses.length : 0,
    totalPoints: typeof lp.totalPoints === 'number' ? lp.totalPoints : 0,
    createdAt: timestampToMillis(raw.createdAt, Date.now()),
    lastSignInTime: raw.lastLoginAt ? timestampToMillis(raw.lastLoginAt, 0) : undefined,
    learningProgress: lp,
  };
}

export async function fetchAllAdminUsers(
  user: User
): Promise<{ users: AdminUserSummary[]; source: 'admin-sdk' | 'firestore'; warning?: string }> {
  await waitForAuthenticatedUser(user.uid);
  let shouldFallbackToFirestore = false;
  let apiFailureReason: string | undefined;

  try {
    let headers = await authHeaders(user, false);
    let res = await fetch('/api/admin/users', { headers, cache: 'no-store' });
    if (res.status === 401) {
      headers = await authHeaders(user, true);
      res = await fetch('/api/admin/users', { headers, cache: 'no-store' });
    }

    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as { users: AdminUserSummary[] };
      return { users: data.users || [], source: 'admin-sdk' };
    }

    if (res.status === 401 || res.status === 403) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(
        errBody.error || 'Access denied: Administrator Custom Claims could not be verified.'
      );
    }

    if (res.status >= 500 && contentType.includes('application/json')) {
      const body = (await res.json().catch(() => ({}))) as {
        code?: string;
        diagnosticMessage?: string;
      };
      if (body.code === 'admin-sdk-unconfigured') {
        apiFailureReason = body.diagnosticMessage;
      }
    } else if (!res.ok) {
      apiFailureReason = `Backend /api/admin/users returned HTTP ${res.status}.`;
    }

    // 503 admin-sdk-unconfigured or static/edge fallback
    shouldFallbackToFirestore = true;
  } catch (err) {
    // Re-throw explicit 401/403 authorization errors; only fall back on transport/unconfigured server
    if (!shouldFallbackToFirestore && err instanceof Error && /access denied|claim|token/i.test(err.message)) {
      throw err;
    }
    shouldFallbackToFirestore = true;
  }

  try {
    // Force-refresh ID token claims before querying Firestore directly so newly granted claims are active
    await user.getIdToken(true);
    const tokenResult = await user.getIdTokenResult(true);
    const isSuper = tokenResult.claims?.superAdmin === true;
    const isAdm = isSuper || tokenResult.claims?.admin === true;

    if (!isAdm) {
      throw Object.assign(
        new Error('Permission denied (users): Administrator Custom Claim required.'),
        { code: 'permission-denied' }
      );
    }

    const list: AdminUserSummary[] = [];
    const seenUids = new Set<string>();
    let warning: string | undefined;

    try {
      const usersQuery = isSuper
        ? query(collection(db, 'users'))
        : query(collection(db, 'users'), where('role', '==', 'student'));

      const snap = await getDocs(usersQuery);
      snap.forEach((docSnap) => {
        const mapped = mapFirestoreDocToAdminUser(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        seenUids.add(mapped.uid);
        list.push(mapped);
      });
    } catch (primaryErr) {
      const code = (primaryErr as { code?: string })?.code || '';
      const msg = primaryErr instanceof Error ? primaryErr.message : '';
      const isPermErr = code === 'permission-denied' || msg.includes('Missing or insufficient permissions');

      if (!isPermErr) {
        throw primaryErr;
      }

      // If Super Admin collection list was denied (e.g. live Console firestore.rules need publishing),
      // attempt student-scoped query and self-doc read without crashing Courses/Lessons/Quizzes.
      if (isSuper) {
        try {
          const studentSnap = await getDocs(
            query(collection(db, 'users'), where('role', '==', 'student'))
          );
          studentSnap.forEach((docSnap) => {
            const mapped = mapFirestoreDocToAdminUser(
              docSnap.id,
              docSnap.data() as Record<string, unknown>
            );
            seenUids.add(mapped.uid);
            list.push(mapped);
          });
        } catch {
          // Fall through to self-profile fallback below
        }
      }

      if (!seenUids.has(user.uid)) {
        try {
          const selfSnap = await getDoc(doc(db, 'users', user.uid));
          if (selfSnap.exists()) {
            const selfMapped = mapFirestoreDocToAdminUser(
              selfSnap.id,
              selfSnap.data() as Record<string, unknown>
            );
            list.push(selfMapped);
            seenUids.add(selfMapped.uid);
          }
        } catch {
          // Ignore self-read error
        }
      }

      warning = apiFailureReason
        ? `User directory limited in Firestore fallback (${apiFailureReason}). Ensure FIREBASE_SERVICE_ACCOUNT_JSON is set in Vercel and updated firestore.rules are published in Firebase Console.`
        : 'User directory read on /users was denied by published Firebase Console rules. Publish the updated firestore.rules or set FIREBASE_SERVICE_ACCOUNT_JSON in Vercel for full user listing.';
    }

    list.sort((a, b) => b.createdAt - a.createdAt);
    return { users: list, source: 'firestore', warning };
  } catch (err) {
    throw handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function updateUserRoleServer(
  user: User,
  targetUid: string,
  role: 'student' | 'admin' | 'super_admin'
): Promise<void> {
  const headers = await authHeaders(user, true);
  const res = await fetch(`/api/admin/users/${encodeURIComponent(targetUid)}/role`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ role }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Failed to update user role (${res.status}).`);
  }
}

export async function setUserDisabledServer(
  user: User,
  targetUid: string,
  disabled: boolean
): Promise<void> {
  const headers = await authHeaders(user);
  const res = await fetch(`/api/admin/users/${encodeURIComponent(targetUid)}/status`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ disabled }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Failed to update account status (${res.status}).`);
  }
}

export async function deleteUserAccountServer(user: User, targetUid: string): Promise<void> {
  const headers = await authHeaders(user, true);
  const res = await fetch(`/api/admin/users/${encodeURIComponent(targetUid)}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Failed to delete user account (${res.status}).`);
  }
}

// ---------- Course Management ----------

export async function loadManagedCourses(isAdmin = false): Promise<ManagedCourseRecord[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'courses'))
      : query(collection(db, 'courses'), where('published', '==', true));
    const snap = await getDocs(q);
    const list: ManagedCourseRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      list.push({
        courseId: String(d.courseId || docSnap.id),
        level: Number(d.level || 1),
        titleEn: String(d.titleEn || ''),
        titleSi: String(d.titleSi || ''),
        subtitleEn: String(d.subtitleEn || ''),
        subtitleSi: String(d.subtitleSi || ''),
        descriptionEn: String(d.descriptionEn || ''),
        descriptionSi: String(d.descriptionSi || ''),
        illustrationKind: (d.illustrationKind as ManagedCourseRecord['illustrationKind']) || 'fundamentals-lan',
        illustrationUrl: typeof d.illustrationUrl === 'string' ? d.illustrationUrl : undefined,
        prerequisites: Array.isArray(d.prerequisites) ? (d.prerequisites as string[]) : [],
        estimatedHours: Number(d.estimatedHours || 2),
        passingScorePercent: Number(d.passingScorePercent || 70),
        published: typeof d.published === 'boolean' ? d.published : true,
        category: d.category === 'cctv' ? 'cctv' : d.category === 'networking' ? 'networking' : undefined,
        updatedAt: timestampToMillis(d.updatedAt, Date.now()),
        updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
      });
    });
    return list.sort((a, b) => a.level - b.level);
  } catch {
    return [];
  }
}

export async function saveManagedCourse(
  user: User,
  course: Omit<ManagedCourseRecord, 'updatedAt'>,
  lang: LanguageCode = 'en'
): Promise<void> {
  await waitForAuthenticatedUser(user.uid);
  const safeCourseId = course.courseId.trim().replace(/\//g, '-');
  if (!safeCourseId) {
    throw new Error('Course ID is required.');
  }
  const path = `courses/${safeCourseId}`;
  try {
    await setDoc(
      doc(db, 'courses', safeCourseId),
      sanitizeForFirestore({
        ...course,
        courseId: safeCourseId,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    await recordAdminAudit(
      user,
      'COURSE_SAVED',
      path,
      `Level ${course.level} · published=${course.published}`
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, path, lang);
  }
}

export async function deleteManagedCourse(
  user: User,
  courseId: string,
  lang: LanguageCode = 'en'
): Promise<void> {
  await waitForAuthenticatedUser(user.uid);
  const path = `courses/${courseId}`;
  try {
    await deleteDoc(doc(db, 'courses', courseId));
    await recordAdminAudit(user, 'COURSE_DELETED', path);
  } catch (err) {
    throw handleFirestoreError(err, OperationType.DELETE, path, lang);
  }
}

// ---------- Lesson Management ----------

export async function loadManagedLessons(isAdmin = false): Promise<ManagedLessonRecord[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'lessons'))
      : query(collection(db, 'lessons'), where('published', '==', true));
    const snap = await getDocs(q);
    const list: ManagedLessonRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      list.push({
        lessonId: String(d.lessonId || docSnap.id),
        courseId: String(d.courseId || 'level-1'),
        order: Number(d.order || 1),
        titleEn: String(d.titleEn || ''),
        titleSi: String(d.titleSi || ''),
        introEn: String(d.introEn || ''),
        introSi: String(d.introSi || ''),
        explanationEn: String(d.explanationEn || ''),
        explanationSi: String(d.explanationSi || ''),
        diagramKind: (d.diagramKind as ManagedLessonRecord['diagramKind']) || 'fundamentals-lan',
        realWorldEn: String(d.realWorldEn || ''),
        realWorldSi: String(d.realWorldSi || ''),
        practicalExerciseEn: String(d.practicalExerciseEn || ''),
        practicalExerciseSi: String(d.practicalExerciseSi || ''),
        commonMistakesEn: typeof d.commonMistakesEn === 'string' ? d.commonMistakesEn : undefined,
        commonMistakesSi: typeof d.commonMistakesSi === 'string' ? d.commonMistakesSi : undefined,
        troubleshootingTipsEn:
          typeof d.troubleshootingTipsEn === 'string' ? d.troubleshootingTipsEn : undefined,
        troubleshootingTipsSi:
          typeof d.troubleshootingTipsSi === 'string' ? d.troubleshootingTipsSi : undefined,
        summaryEn: String(d.summaryEn || ''),
        summarySi: String(d.summarySi || ''),
        keyTerms: Array.isArray(d.keyTerms)
          ? (d.keyTerms as ManagedLessonRecord['keyTerms'])
          : [],
        published: typeof d.published === 'boolean' ? d.published : true,
        updatedAt: timestampToMillis(d.updatedAt, Date.now()),
        updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
      });
    });
    return list.sort((a, b) => a.order - b.order);
  } catch {
    return [];
  }
}

export async function saveManagedLesson(
  user: User,
  lesson: Omit<ManagedLessonRecord, 'updatedAt'>,
  lang: LanguageCode = 'en'
): Promise<void> {
  await waitForAuthenticatedUser(user.uid);
  const safeLessonId = lesson.lessonId.trim().replace(/\//g, '-');
  if (!safeLessonId) {
    throw new Error('Lesson ID is required.');
  }
  const path = `lessons/${safeLessonId}`;
  try {
    await setDoc(
      doc(db, 'lessons', safeLessonId),
      sanitizeForFirestore({
        ...lesson,
        lessonId: safeLessonId,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    await recordAdminAudit(
      user,
      'LESSON_SAVED',
      path,
      `course=${lesson.courseId} · order=${lesson.order}`
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, path, lang);
  }
}

export async function deleteManagedLesson(
  user: User,
  lessonId: string,
  lang: LanguageCode = 'en'
): Promise<void> {
  await waitForAuthenticatedUser(user.uid);
  const path = `lessons/${lessonId}`;
  try {
    await deleteDoc(doc(db, 'lessons', lessonId));
    await recordAdminAudit(user, 'LESSON_DELETED', path);
  } catch (err) {
    throw handleFirestoreError(err, OperationType.DELETE, path, lang);
  }
}

// ---------- Quiz Management & Server Grading ----------

export async function loadPublishedManagedQuizzes(): Promise<ManagedQuizRecord[]> {
  try {
    const q = query(collection(db, 'quizzes'), where('published', '==', true));
    const snap = await getDocs(q);
    const list: ManagedQuizRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      list.push({
        quizId: String(d.quizId || docSnap.id),
        courseId: String(d.courseId || 'level-1'),
        lessonId: typeof d.lessonId === 'string' && d.lessonId ? d.lessonId : undefined,
        titleEn: String(d.titleEn || ''),
        titleSi: String(d.titleSi || ''),
        passingScorePercent: Number(d.passingScorePercent || 70),
        timeLimitMinutes: Number(d.timeLimitMinutes || 0),
        published: Boolean(d.published),
        questions: Array.isArray(d.questions)
          ? (d.questions as ManagedQuizRecord['questions'])
          : [],
        updatedAt: timestampToMillis(d.updatedAt, Date.now()),
        updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
      });
    });
    return list;
  } catch {
    return [];
  }
}

export async function loadAllManagedQuizzesAdmin(user: User): Promise<ManagedQuizWithKeys[]> {
  await waitForAuthenticatedUser(user.uid);
  try {
    const [quizSnap, keySnap] = await Promise.all([
      getDocs(collection(db, 'quizzes')),
      getDocs(collection(db, 'quizKeys')),
    ]);
    const keyMap = new Map<string, Record<string, QuizAnswerKeyEntry>>();
    keySnap.forEach((docSnap) => {
      const data = docSnap.data() as { answers?: Record<string, QuizAnswerKeyEntry> };
      keyMap.set(docSnap.id, data.answers || {});
    });

    const list: ManagedQuizWithKeys[] = [];
    quizSnap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const quizId = String(d.quizId || docSnap.id);
      list.push({
        quizId,
        courseId: String(d.courseId || 'level-1'),
        lessonId: typeof d.lessonId === 'string' && d.lessonId ? d.lessonId : undefined,
        titleEn: String(d.titleEn || ''),
        titleSi: String(d.titleSi || ''),
        passingScorePercent: Number(d.passingScorePercent || 70),
        timeLimitMinutes: Number(d.timeLimitMinutes || 0),
        published: typeof d.published === 'boolean' ? d.published : true,
        questions: Array.isArray(d.questions)
          ? (d.questions as ManagedQuizRecord['questions'])
          : [],
        answerKeys: keyMap.get(quizId) || {},
        updatedAt: timestampToMillis(d.updatedAt, Date.now()),
        updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
      });
    });
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    throw handleFirestoreError(err, OperationType.LIST, 'quizzes');
  }
}

export async function saveManagedQuiz(
  user: User,
  quiz: Omit<ManagedQuizWithKeys, 'updatedAt'>,
  lang: LanguageCode = 'en'
): Promise<void> {
  await waitForAuthenticatedUser(user.uid);
  const path = `quizzes/${quiz.quizId}`;
  try {
    // Public collection stores ONLY prompts/options/points — never correct answers!
    const publicDoc: Record<string, unknown> = {
      quizId: quiz.quizId,
      courseId: quiz.courseId,
      lessonId: quiz.lessonId || '',
      titleEn: quiz.titleEn,
      titleSi: quiz.titleSi,
      passingScorePercent: quiz.passingScorePercent,
      timeLimitMinutes: quiz.timeLimitMinutes,
      published: quiz.published,
      questions: quiz.questions,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };

    // Protected quizKeys/{quizId} collection is strictly Admin-only in firestore.rules
    const keyDoc: Record<string, unknown> = {
      quizId: quiz.quizId,
      courseId: quiz.courseId,
      lessonId: quiz.lessonId || '',
      passingScorePercent: quiz.passingScorePercent,
      answers: quiz.answerKeys,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };

    await Promise.all([
      setDoc(doc(db, 'quizzes', quiz.quizId), sanitizeForFirestore(publicDoc), { merge: true }),
      setDoc(doc(db, 'quizKeys', quiz.quizId), sanitizeForFirestore(keyDoc), { merge: true }),
    ]);

    await recordAdminAudit(
      user,
      'QUIZ_SAVED',
      `quizzes/${quiz.quizId}`,
      `${quiz.questions.length} questions · published=${quiz.published}`
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, path, lang);
  }
}

export async function deleteManagedQuiz(
  user: User,
  quizId: string,
  lang: LanguageCode = 'en'
): Promise<void> {
  await waitForAuthenticatedUser(user.uid);
  const path = `quizzes/${quizId}`;
  try {
    await Promise.all([
      deleteDoc(doc(db, 'quizzes', quizId)),
      deleteDoc(doc(db, 'quizKeys', quizId)).catch(() => {}),
    ]);
    await recordAdminAudit(user, 'QUIZ_DELETED', path);
  } catch (err) {
    throw handleFirestoreError(err, OperationType.DELETE, path, lang);
  }
}

export interface ServerQuizGradeResponse {
  attempt: QuizAttempt;
  perQuestion: Record<
    string,
    {
      correct: boolean;
      expectedAnswer: string | number;
      explanation: { en: string; si: string };
    }
  >;
}

export async function gradeManagedQuizOnServer(
  user: User,
  quizId: string,
  answers: Record<string, string | number>
): Promise<ServerQuizGradeResponse> {
  const headers = await authHeaders(user);
  const res = await fetch('/api/quiz/grade', {
    method: 'POST',
    headers,
    body: JSON.stringify({ quizId, answers }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Server quiz grading failed (${res.status}).`);
  }
  return (await res.json()) as ServerQuizGradeResponse;
}

// ---------- Announcements ----------

export async function loadAnnouncements(adminMode = false): Promise<AnnouncementRecord[]> {
  try {
    const q = adminMode
      ? query(collection(db, 'announcements'))
      : query(collection(db, 'announcements'), where('published', '==', true));
    const snap = await getDocs(q);
    const now = Date.now();
    const list: AnnouncementRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const expiresAt =
        typeof d.expiresAt === 'number'
          ? d.expiresAt
          : d.expiresAt
          ? timestampToMillis(d.expiresAt, 0)
          : null;
      if (!adminMode && expiresAt && expiresAt < now) {
        return;
      }
      list.push({
        id: String(d.id || docSnap.id),
        titleEn: String(d.titleEn || ''),
        titleSi: String(d.titleSi || ''),
        bodyEn: String(d.bodyEn || ''),
        bodySi: String(d.bodySi || ''),
        severity:
          d.severity === 'maintenance' || d.severity === 'important' ? d.severity : 'info',
        published: Boolean(d.published),
        expiresAt,
        createdAt: timestampToMillis(d.createdAt, now),
        updatedAt: timestampToMillis(d.updatedAt, now),
        createdBy: String(d.createdBy || ''),
      });
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function saveAnnouncement(
  user: User,
  item: Omit<AnnouncementRecord, 'createdAt' | 'updatedAt' | 'createdBy'> & { createdAt?: number },
  lang: LanguageCode = 'en'
): Promise<void> {
  await waitForAuthenticatedUser(user.uid);
  const path = `announcements/${item.id}`;
  try {
    await setDoc(
      doc(db, 'announcements', item.id),
      sanitizeForFirestore({
        ...item,
        createdBy: user.uid,
        createdAt: item.createdAt ? item.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    await recordAdminAudit(
      user,
      'ANNOUNCEMENT_SAVED',
      path,
      `${item.severity} · published=${item.published}`
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, path, lang);
  }
}

export async function deleteAnnouncement(
  user: User,
  id: string,
  lang: LanguageCode = 'en'
): Promise<void> {
  await waitForAuthenticatedUser(user.uid);
  const path = `announcements/${id}`;
  try {
    await deleteDoc(doc(db, 'announcements', id));
    await recordAdminAudit(user, 'ANNOUNCEMENT_DELETED', path);
  } catch (err) {
    throw handleFirestoreError(err, OperationType.DELETE, path, lang);
  }
}

// ---------- Certificates, Quiz Results & Student Analytics ----------

export async function loadAllCertificatesAdmin(user: User): Promise<CertificateRecord[]> {
  await waitForAuthenticatedUser(user.uid);
  try {
    const snap = await getDocs(collectionGroup(db, 'certificates'));
    const list: CertificateRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      list.push({
        certId: String(d.certId || docSnap.id),
        uid: String(d.uid || ''),
        studentName: String(d.studentName || ''),
        courseId: String(d.courseId || ''),
        courseTitle: String(d.courseTitle || ''),
        verificationCode: String(d.verificationCode || ''),
        issuedAt: timestampToMillis(d.issuedAt, Date.now()),
      });
    });
    return list.sort((a, b) => b.issuedAt - a.issuedAt);
  } catch (err) {
    throw handleFirestoreError(err, OperationType.LIST, 'certificates');
  }
}

export async function loadAllQuizResultsAdmin(user: User): Promise<QuizAttempt[]> {
  await waitForAuthenticatedUser(user.uid);
  try {
    const snap = await getDocs(collectionGroup(db, 'quizResults'));
    const list: QuizAttempt[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      list.push({
        resultId: String(d.resultId || docSnap.id),
        uid: String(d.uid || ''),
        courseId: String(d.courseId || ''),
        lessonId: typeof d.lessonId === 'string' ? d.lessonId : undefined,
        score: Number(d.score || 0),
        maxScore: Number(d.maxScore || 1),
        percentage: Number(d.percentage || 0),
        passed: Boolean(d.passed),
        completedAt: timestampToMillis(d.completedAt, Date.now()),
      });
    });
    return list.sort((a, b) => b.completedAt - a.completedAt);
  } catch {
    return [];
  }
}

// ---------- Audit Logs & System Settings ----------

export async function fetchAuditLogs(user: User): Promise<AuditLogRecord[]> {
  await waitForAuthenticatedUser(user.uid);
  try {
    const headers = await authHeaders(user);
    const res = await fetch('/api/admin/audit-logs', { headers });
    if (res.ok) {
      const data = (await res.json()) as { logs: AuditLogRecord[] };
      return data.logs || [];
    }
  } catch {
    // Fallback to direct Firestore read (still Super Admin only in firestore.rules)
  }

  try {
    const q = query(collection(db, 'auditLogs'), orderBy('timestamp', 'desc'), limit(150));
    const snap = await getDocs(q);
    const list: AuditLogRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      list.push({
        id: docSnap.id,
        actorUid: String(d.actorUid || ''),
        actorEmail: typeof d.actorEmail === 'string' ? d.actorEmail : undefined,
        action: String(d.action || ''),
        target: String(d.target || ''),
        details: typeof d.details === 'string' ? d.details : undefined,
        timestamp: timestampToMillis(d.timestamp, Date.now()),
      });
    });
    return list;
  } catch (err) {
    throw handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }
}

export async function loadSystemSettings(): Promise<SystemSettingsRecord> {
  try {
    const snap = await getDoc(doc(db, 'system', 'settings'));
    if (!snap.exists()) return { ...DEFAULT_SYSTEM_SETTINGS };
    const d = snap.data() as Record<string, unknown>;
    return {
      maintenanceMode: Boolean(d.maintenanceMode),
      allowNewRegistrations:
        typeof d.allowNewRegistrations === 'boolean' ? d.allowNewRegistrations : true,
      requireEmailVerificationForCerts: Boolean(d.requireEmailVerificationForCerts),
      defaultLanguage: d.defaultLanguage === 'si' ? 'si' : 'en',
      maxGuestMigrationBatch:
        typeof d.maxGuestMigrationBatch === 'number' ? d.maxGuestMigrationBatch : 25,
      platformNoticeEn: String(d.platformNoticeEn || ''),
      platformNoticeSi: String(d.platformNoticeSi || ''),
      updatedAt: timestampToMillis(d.updatedAt, 0),
      updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
    };
  } catch {
    return { ...DEFAULT_SYSTEM_SETTINGS };
  }
}

export async function saveSystemSettings(
  user: User,
  settings: Omit<SystemSettingsRecord, 'updatedAt' | 'updatedBy'>,
  lang: LanguageCode = 'en'
): Promise<void> {
  await waitForAuthenticatedUser(user.uid);
  const path = 'system/settings';
  try {
    await setDoc(
      doc(db, 'system', 'settings'),
      sanitizeForFirestore({
        ...settings,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    );
    await recordAdminAudit(
      user,
      'SYSTEM_SETTINGS_UPDATED',
      path,
      `maintenance=${settings.maintenanceMode} · reg=${settings.allowNewRegistrations}`
    );
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, path, lang);
  }
}
