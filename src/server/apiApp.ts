import crypto from 'node:crypto';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import type { DecodedIdToken } from 'firebase-admin/auth';
import {
  EXPECTED_FIREBASE_PROJECT_ID,
  getAdminSdkDiagnostics,
  getFirebaseAdminContext,
  probeAdminSdkHealth,
  sanitizeDiagnosticMessage,
  type AdminSdkDiagnostics,
  type FirebaseAdminContext,
} from './firebaseAdmin';
import {
  getEmailServiceDiagnostics,
  sendOtpEmailViaAppsScript,
  type EmailSenderFn,
} from './emailService';
import type { OtpEmailPurpose } from './emailTemplates';
import {
  COLLECTION_OTP_CHALLENGES,
  COLLECTION_OTP_RATE_LIMITS,
  COLLECTION_RESET_GRANTS,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_SENDS_PER_HOUR_EMAIL,
  OTP_MAX_SENDS_PER_HOUR_IP,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  REG_RETRY_TOKEN_TTL_MS,
  RESET_GRANT_TTL_MS,
  challengeDocId,
  evaluateRateLimit,
  extractClientIp,
  generateOpaqueToken,
  generateSixDigitOtp,
  getConfiguredOtpHashSecret,
  hashEmailId,
  hashOtpValue,
  hashTokenValue,
  isValidEmailAddress,
  isValidOtpCode,
  normalizeEmailAddress,
  rateLimitEmailDocId,
  rateLimitIpDocId,
  sha256Hex,
  timingSafeHexEqual,
  validatePasswordStrength,
  type OtpChallengeRecord,
  type PasswordResetGrantRecord,
} from './otpService';

export interface ApiAuthUserRecord {
  uid: string;
  email?: string;
  displayName?: string;
  disabled?: boolean;
  emailVerified?: boolean;
  customClaims?: Record<string, unknown>;
  metadata?: {
    creationTime?: string;
    lastSignInTime?: string;
  };
}

export interface ApiDependencies {
  getContext: () => FirebaseAdminContext | null;
  getDiagnostics: () => AdminSdkDiagnostics;
  runtimeLabel?: string;
  emailSender?: EmailSenderFn;
  getOtpSecret?: () => string | null;
  now?: () => number;
}

export interface AuthedRequest extends Request {
  decodedToken?: DecodedIdToken & { disabled?: boolean };
}

function normalizeQuizAnswer(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

function sanitizeUidParam(raw: unknown): string {
  const clean = String(raw || '').trim();
  if (!clean || clean.includes('/') || clean.length > 128) {
    return '';
  }
  return clean;
}

async function writeServerAuditLog(
  ctx: FirebaseAdminContext | null,
  actorUid: string,
  actorEmail: string | undefined,
  action: string,
  target: string,
  details?: string
): Promise<void> {
  if (!ctx) return;
  try {
    await ctx.db.collection('auditLogs').add({
      actorUid,
      actorEmail: actorEmail || '',
      action,
      target,
      details: details || '',
      timestamp: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    console.error(
      '[PrasaTek Audit Log Error]',
      err instanceof Error ? err.message : 'Failed to record audit event.'
    );
  }
}

export function createApiApp(customDeps?: Partial<ApiDependencies>): Express {
  const deps: ApiDependencies = {
    getContext: customDeps?.getContext || getFirebaseAdminContext,
    getDiagnostics: customDeps?.getDiagnostics || getAdminSdkDiagnostics,
    runtimeLabel:
      customDeps?.runtimeLabel || (process.env.VERCEL ? 'vercel-serverless' : 'node-express'),
    emailSender: customDeps?.emailSender || sendOtpEmailViaAppsScript,
    getOtpSecret: customDeps?.getOtpSecret || getConfiguredOtpHashSecret,
    now: customDeps?.now || (() => Date.now()),
  };

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Prevent proxy/CDN caching of auth-sensitive admin and health API responses
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  async function verifyAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    const ctx = deps.getContext();
    if (!ctx) {
      const diag = deps.getDiagnostics();
      res.status(503).json({
        error:
          'Firebase Admin SDK credentials are not mounted on the server. Set FIREBASE_SERVICE_ACCOUNT_JSON in your server environment.',
        code: 'admin-sdk-unconfigured',
        diagnosticCode: diag.code,
        diagnosticMessage: diag.message,
      });
      return;
    }

    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      res.status(401).json({ error: 'Missing Authorization Bearer Firebase ID token.' });
      return;
    }

    try {
      const decoded = await ctx.auth.verifyIdToken(match[1], true);
      req.decodedToken = decoded as DecodedIdToken & { disabled?: boolean };
      if (req.decodedToken.disabled === true) {
        res.status(403).json({ error: 'This user account is disabled.' });
        return;
      }
      next();
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Invalid or expired Firebase ID token.',
      });
    }
  }

  function requireAdminClaim(requireSuperAdmin = false) {
    return (req: AuthedRequest, res: Response, next: NextFunction) => {
      const token = req.decodedToken;
      if (!token) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const isSuper = token.superAdmin === true;
      const isAdm = token.admin === true || isSuper;

      if (requireSuperAdmin && !isSuper) {
        res.status(403).json({ error: 'Super Admin custom claim required for this operation.' });
        return;
      }
      if (!requireSuperAdmin && !isAdm) {
        res.status(403).json({ error: 'Administrator custom claim required.' });
        return;
      }
      next();
    };
  }

  // ---------- Health & Capabilities ----------
  app.get('/api/health', (_req, res) => {
    const diag = deps.getDiagnostics();
    const emailDiag = getEmailServiceDiagnostics();
    const otpSecretConfigured = Boolean(deps.getOtpSecret?.());
    res.json({
      ok: true,
      status: diag.configured ? 'ok' : diag.code === 'missing-env' ? 'unconfigured' : 'init-failed',
      service: 'PrasaTek NetLab Admin & Assessment API',
      adminSdkInitialized: diag.configured,
      adminSdkConfigured: diag.configured,
      credentialsConfigured: diag.credentialsConfigured ?? diag.configured,
      credentialSource: diag.credentialSource ?? (diag.configured ? 'inline-json' : 'none'),
      emailOtpConfigured: Boolean(diag.configured && emailDiag.configured && otpSecretConfigured),
      emailGatewayConfigured: emailDiag.configured,
      appsScriptUrlValid: emailDiag.urlValid,
      appsScriptUrlEndsWithExec: emailDiag.urlEndsWithExec,
      otpSecretConfigured,
      diagnosticCode: diag.code,
      diagnosticMessage: diag.message,
      projectId: diag.projectId || EXPECTED_FIREBASE_PROJECT_ID,
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'unknown',
      runtime: deps.runtimeLabel,
      nodeVersion: process.version,
    });
  });

  // Live deep diagnostic probe verifying real Auth & Firestore IAM connectivity (zero secrets exposed)
  app.get('/api/admin/health', async (_req, res) => {
    try {
      const ctx = deps.getContext();
      const diag = deps.getDiagnostics();
      const report = await probeAdminSdkHealth(
        ctx,
        diag,
        deps.runtimeLabel || (process.env.VERCEL ? 'vercel-serverless' : 'node-express')
      );
      res.status(200).json(report);
    } catch (err) {
      res.status(200).json({
        status: 'init-failed',
        ok: true,
        service: 'PrasaTek NetLab Admin & Assessment API',
        adminSdkInitialized: false,
        adminSdkConfigured: false,
        credentialsConfigured: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()),
        credentialSource: process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() ? 'inline-json' : 'none',
        authVerificationAvailable: false,
        firestoreAvailable: false,
        diagnosticCode: 'init-failed',
        diagnosticMessage: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : 'Admin health probe failed.'
        ),
        projectId: EXPECTED_FIREBASE_PROJECT_ID,
        environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'unknown',
        runtime: deps.runtimeLabel || 'node-express',
        nodeVersion: process.version,
      });
    }
  });

  // ---------- Server-Side Quiz Grading (Protects Answer Keys) ----------
  app.post('/api/quiz/grade', verifyAuth, async (req: AuthedRequest, res: Response) => {
    const ctx = deps.getContext()!;
    const uid = req.decodedToken!.uid;
    const { quizId, answers } = req.body as {
      quizId?: string;
      answers?: Record<string, string | number>;
    };

    if (!quizId || typeof quizId !== 'string' || !answers || typeof answers !== 'object') {
      res.status(400).json({ error: 'Invalid quizId or answers payload.' });
      return;
    }

    try {
      const [quizSnap, keySnap] = await Promise.all([
        ctx.db.collection('quizzes').doc(quizId).get(),
        ctx.db.collection('quizKeys').doc(quizId).get(),
      ]);

      if (!quizSnap.exists || !keySnap.exists) {
        res.status(404).json({ error: 'Managed quiz or answer key not found.' });
        return;
      }

      const quizData = quizSnap.data()!;
      const isCallerAdmin =
        req.decodedToken!.admin === true || req.decodedToken!.superAdmin === true;
      if (quizData.published !== true && !isCallerAdmin) {
        res.status(403).json({ error: 'This quiz is not currently published.' });
        return;
      }

      const answerKeys = (keySnap.data()?.answers || {}) as Record<
        string,
        {
          type: string;
          correctAnswer: string | number;
          acceptedAnswers?: string[];
          explanation?: { en: string; si: string };
          points?: number;
        }
      >;

      const questions = Array.isArray(quizData.questions) ? quizData.questions : [];
      let score = 0;
      let maxScore = 0;
      const perQuestion: Record<
        string,
        {
          correct: boolean;
          expectedAnswer: string | number;
          explanation: { en: string; si: string };
        }
      > = {};

      for (const q of questions) {
        const key = answerKeys[q.id];
        if (!key) continue;
        const pts = Number(key.points || q.points || 10);
        maxScore += pts;
        const submittedVal = answers[q.id];

        let isCorrect = false;
        if (submittedVal !== undefined && submittedVal !== '') {
          if (key.type === 'mcq' || key.type === 'true-false') {
            isCorrect = Number(submittedVal) === Number(key.correctAnswer);
          } else {
            const clean = normalizeQuizAnswer(submittedVal);
            if (Array.isArray(key.acceptedAnswers) && key.acceptedAnswers.length > 0) {
              isCorrect = key.acceptedAnswers.some((a) => normalizeQuizAnswer(a) === clean);
            } else {
              isCorrect = normalizeQuizAnswer(key.correctAnswer) === clean;
            }
          }
        }
        if (isCorrect) score += pts;
        perQuestion[q.id] = {
          correct: isCorrect,
          expectedAnswer: key.correctAnswer,
          explanation: key.explanation || { en: '', si: '' },
        };
      }

      const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
      const passingScorePercent = Number(quizData.passingScorePercent || 70);
      const passed = percentage >= passingScorePercent;
      const resultId = `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const courseId = String(quizData.courseId || 'custom');
      const lessonId = typeof quizData.lessonId === 'string' && quizData.lessonId ? quizData.lessonId : undefined;

      await ctx.db
        .collection('users')
        .doc(uid)
        .collection('quizResults')
        .doc(resultId)
        .set({
          resultId,
          uid,
          courseId,
          lessonId: lessonId || null,
          quizId,
          score,
          maxScore,
          percentage,
          passed,
          serverVerified: true,
          completedAt: FieldValue.serverTimestamp(),
        });

      res.json({
        attempt: {
          resultId,
          uid,
          courseId,
          lessonId,
          score,
          maxScore,
          percentage,
          passed,
          serverVerified: true,
          completedAt: Date.now(),
        },
        perQuestion,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Server quiz grading failed.',
      });
    }
  });

  // ---------- Admin User Directory (Role-Scoped RBAC) ----------
  app.get(
    '/api/admin/users',
    verifyAuth,
    requireAdminClaim(false),
    async (req: AuthedRequest, res: Response) => {
      const ctx = deps.getContext()!;
      const callerIsSuperAdmin = req.decodedToken?.superAdmin === true;

      try {
        const [authList, profileSnap] = await Promise.all([
          ctx.auth.listUsers(1000),
          callerIsSuperAdmin
            ? ctx.db.collection('users').get()
            : ctx.db.collection('users').where('role', '==', 'student').get(),
        ]);

        const profilesByUid = new Map<string, Record<string, unknown>>();
        profileSnap.forEach((d) => profilesByUid.set(d.id, d.data() as Record<string, unknown>));

        const visibleAuthUsers = (authList.users as ApiAuthUserRecord[]).filter((u) => {
          if (callerIsSuperAdmin) return true;
          const claims = u.customClaims || {};
          // Regular Admins can only read permitted Student records (no Super Admin or peer Admin PII)
          return claims.admin !== true && claims.superAdmin !== true;
        });

        const users = await Promise.all(
          visibleAuthUsers.map(async (u) => {
            const p = profilesByUid.get(u.uid) || {};
            const claims = u.customClaims || {};
            const isSuper = claims.superAdmin === true;
            const isAdm = claims.admin === true || isSuper;
            const prog = (p.learningProgress as Record<string, unknown> | undefined) || {};

            let projectCount = typeof p.projectCount === 'number' ? p.projectCount : 0;
            if (typeof p.projectCount !== 'number') {
              try {
                const countSnap = await ctx.db
                  .collection('users')
                  .doc(u.uid)
                  .collection('projects')
                  .count()
                  .get();
                projectCount = countSnap.data().count;
              } catch {
                projectCount = 0;
              }
            }

            return {
              uid: u.uid,
              email: u.email || String(p.email || ''),
              displayName:
                u.displayName || String(p.displayName || u.email?.split('@')[0] || 'Student'),
              role: isSuper ? 'super_admin' : isAdm ? 'admin' : 'student',
              claims: {
                admin: isAdm,
                superAdmin: isSuper,
              },
              disabled: Boolean(u.disabled || p.disabled),
              preferredLanguage: p.preferredLanguage === 'si' ? 'si' : 'en',
              projectCount,
              completedLessonsCount: Array.isArray(prog.completedLessons)
                ? prog.completedLessons.length
                : 0,
              completedCoursesCount: Array.isArray(prog.completedCourses)
                ? prog.completedCourses.length
                : 0,
              totalPoints: typeof prog.totalPoints === 'number' ? prog.totalPoints : 0,
              createdAt: u.metadata?.creationTime
                ? new Date(u.metadata.creationTime).getTime()
                : Date.now(),
              lastSignInTime: u.metadata?.lastSignInTime
                ? new Date(u.metadata.lastSignInTime).getTime()
                : undefined,
              learningProgress: prog,
            };
          })
        );

        users.sort((a, b) => b.createdAt - a.createdAt);
        res.json({ users, scope: callerIsSuperAdmin ? 'all' : 'students' });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to list users.',
        });
      }
    }
  );

  // ---------- Super Admin Role Assignment / Revocation (Custom Claims) ----------
  app.post(
    '/api/admin/users/:uid/role',
    verifyAuth,
    requireAdminClaim(true),
    async (req: AuthedRequest, res: Response) => {
      const ctx = deps.getContext()!;
      const actor = req.decodedToken!;
      const targetUid = sanitizeUidParam(req.params.uid);
      const { role } = req.body as { role?: 'student' | 'admin' | 'super_admin' };

      if (!targetUid || (role !== 'student' && role !== 'admin' && role !== 'super_admin')) {
        res
          .status(400)
          .json({ error: 'Valid target uid and role (student|admin|super_admin) required.' });
        return;
      }

      if (targetUid === actor.uid && role !== 'super_admin') {
        res.status(400).json({
          error: 'Super Admins cannot demote their own active Super Admin privileges here.',
        });
        return;
      }

      try {
        const targetUser = await ctx.auth.getUser(targetUid);
        const existingClaims = targetUser.customClaims || {};
        const newClaims =
          role === 'super_admin'
            ? { ...existingClaims, admin: true, superAdmin: true }
            : role === 'admin'
            ? { ...existingClaims, admin: true, superAdmin: false }
            : { ...existingClaims, admin: false, superAdmin: false };

        await ctx.auth.setCustomUserClaims(targetUid, newClaims);
        await ctx.db.collection('users').doc(targetUid).set(
          {
            uid: targetUid,
            email: targetUser.email || '',
            role,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

        const actionName =
          role === 'student' ? 'ADMINISTRATOR_REMOVED' : 'ADMINISTRATOR_APPOINTED';
        await writeServerAuditLog(
          ctx,
          actor.uid,
          actor.email,
          actionName,
          `${targetUid} (${targetUser.email || 'no-email'})`,
          `Assigned role: ${role} (admin=${newClaims.admin}, superAdmin=${newClaims.superAdmin})`
        );

        res.json({
          ok: true,
          uid: targetUid,
          role,
          claims: { admin: newClaims.admin, superAdmin: newClaims.superAdmin },
          message:
            'Custom claims updated. Target user must refresh their ID token (or sign in again) to receive updated privileges.',
        });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to update user role.',
        });
      }
    }
  );

  // ---------- Disable / Enable User Account (Server Admin SDK) ----------
  app.post(
    '/api/admin/users/:uid/status',
    verifyAuth,
    requireAdminClaim(false),
    async (req: AuthedRequest, res: Response) => {
      const ctx = deps.getContext()!;
      const actor = req.decodedToken!;
      const targetUid = sanitizeUidParam(req.params.uid);
      const { disabled } = req.body as { disabled?: boolean };

      if (!targetUid || typeof disabled !== 'boolean') {
        res.status(400).json({ error: 'Valid target uid and boolean disabled required.' });
        return;
      }

      if (targetUid === actor.uid) {
        res.status(400).json({ error: 'Administrators cannot disable their own account.' });
        return;
      }

      try {
        const targetUser = await ctx.auth.getUser(targetUid);
        const targetClaims = targetUser.customClaims || {};
        if (
          (targetClaims.admin === true || targetClaims.superAdmin === true) &&
          actor.superAdmin !== true
        ) {
          res.status(403).json({
            error: 'Only Super Admins can disable or enable administrator accounts.',
          });
          return;
        }

        await ctx.auth.updateUser(targetUid, { disabled });
        await ctx.db.collection('users').doc(targetUid).set(
          {
            uid: targetUid,
            disabled,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

        await writeServerAuditLog(
          ctx,
          actor.uid,
          actor.email,
          disabled ? 'USER_ACCOUNT_DISABLED' : 'USER_ACCOUNT_ENABLED',
          `${targetUid} (${targetUser.email || 'no-email'})`,
          `Account disabled=${disabled}`
        );

        res.json({ ok: true, uid: targetUid, disabled });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to update account status.',
        });
      }
    }
  );

  // ---------- Secure User Deletion Workflow (Super Admin ONLY) ----------
  app.delete(
    '/api/admin/users/:uid',
    verifyAuth,
    requireAdminClaim(true),
    async (req: AuthedRequest, res: Response) => {
      const ctx = deps.getContext()!;
      const actor = req.decodedToken!;
      const targetUid = sanitizeUidParam(req.params.uid);

      if (!targetUid) {
        res.status(400).json({ error: 'Target uid required.' });
        return;
      }
      if (targetUid === actor.uid) {
        res.status(400).json({ error: 'Super Admins cannot delete their own account.' });
        return;
      }

      try {
        const targetUser = await ctx.auth.getUser(targetUid);
        await ctx.auth.deleteUser(targetUid);
        await ctx.db.recursiveDelete(ctx.db.collection('users').doc(targetUid));

        await writeServerAuditLog(
          ctx,
          actor.uid,
          actor.email,
          'USER_ACCOUNT_DELETED',
          `${targetUid} (${targetUser.email || 'no-email'})`,
          'Deleted Firebase Auth user and Firestore user subtree'
        );

        res.json({ ok: true, uid: targetUid });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to delete user account.',
        });
      }
    }
  );

  // ---------- Trusted Server-Side Audit Logging & Audit Log Reader ----------
  app.post(
    '/api/admin/audit',
    verifyAuth,
    requireAdminClaim(false),
    async (req: AuthedRequest, res: Response) => {
      const ctx = deps.getContext()!;
      const actor = req.decodedToken!;
      const { action, target, details } = req.body as {
        action?: string;
        target?: string;
        details?: string;
      };
      if (!action || !target) {
        res.status(400).json({ error: 'action and target are required.' });
        return;
      }
      await writeServerAuditLog(
        ctx,
        actor.uid,
        actor.email,
        String(action).slice(0, 80),
        String(target).slice(0, 160),
        details ? String(details).slice(0, 400) : ''
      );
      res.json({ ok: true });
    }
  );

  app.get(
    '/api/admin/audit-logs',
    verifyAuth,
    requireAdminClaim(true),
    async (_req: AuthedRequest, res: Response) => {
      const ctx = deps.getContext()!;
      try {
        const snap = await ctx.db
          .collection('auditLogs')
          .orderBy('timestamp', 'desc')
          .limit(200)
          .get();
        const logs = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.timestamp?.toMillis ? data.timestamp.toMillis() : Date.now();
          return {
            id: d.id,
            actorUid: String(data.actorUid || ''),
            actorEmail: String(data.actorEmail || ''),
            action: String(data.action || ''),
            target: String(data.target || ''),
            details: String(data.details || ''),
            timestamp: ts,
          };
        });
        res.json({ logs });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to load audit logs.',
        });
      }
    }
  );

  // ---------- Secure Email OTP Authentication Routes ----------

  function requireOtpBackend(res: Response): { ctx: FirebaseAdminContext; secret: string } | null {
    const ctx = deps.getContext();
    if (!ctx) {
      const diag = deps.getDiagnostics();
      res.status(503).json({
        ok: false,
        code: 'admin-sdk-unconfigured',
        error:
          'Server authentication service is not configured. Please ensure FIREBASE_SERVICE_ACCOUNT_JSON is set.',
        diagnosticCode: diag.code,
      });
      return null;
    }
    const secret = deps.getOtpSecret?.() || null;
    if (!secret) {
      res.status(503).json({
        ok: false,
        code: 'otp-secret-unconfigured',
        error:
          'Verification code security secret is not configured on the server. Set OTP_HASH_SECRET (16+ characters).',
      });
      return null;
    }
    return { ctx, secret };
  }

  function isUserNotFoundError(err: unknown): boolean {
    if (!err || typeof err !== 'object') return false;
    const code = String((err as { code?: string }).code || '');
    return code === 'auth/user-not-found';
  }

  function isEmailAlreadyExistsError(err: unknown): boolean {
    if (!err || typeof err !== 'object') return false;
    const code = String((err as { code?: string }).code || '');
    return code === 'auth/email-already-exists';
  }

  function newRequestId(): string {
    return crypto.randomBytes(4).toString('hex');
  }

  async function withServerTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<T>((_resolve, reject) => {
          timer = setTimeout(() => {
            reject(Object.assign(new Error(`${label} timed out after ${ms}ms.`), { code: 'server-timeout' }));
          }, ms);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function reserveRateLimits(
    ctx: FirebaseAdminContext,
    emailNormalized: string,
    clientIp: string,
    nowMs: number
  ): Promise<
    | { ok: true; emailRef: FirebaseFirestore.DocumentReference; ipRef: FirebaseFirestore.DocumentReference }
    | { ok: false; code: 'cooldown-active' | 'rate-limited'; retryAfterSeconds: number; message: string }
  > {
    const emailRef = ctx.db.collection(COLLECTION_OTP_RATE_LIMITS).doc(rateLimitEmailDocId(emailNormalized));
    const ipRef = ctx.db.collection(COLLECTION_OTP_RATE_LIMITS).doc(rateLimitIpDocId(clientIp));

    const result = await ctx.db.runTransaction(async (tx) => {
      const [emailSnap, ipSnap] = await Promise.all([tx.get(emailRef), tx.get(ipRef)]);
      const emailCheck = evaluateRateLimit(emailSnap.exists ? emailSnap.data()?.sends : [], nowMs, {
        maxPerHour: OTP_MAX_SENDS_PER_HOUR_EMAIL,
        cooldownMs: OTP_RESEND_COOLDOWN_MS,
      });
      if (!emailCheck.allowed) {
        return emailCheck;
      }
      const ipCheck = evaluateRateLimit(ipSnap.exists ? ipSnap.data()?.sends : [], nowMs, {
        maxPerHour: OTP_MAX_SENDS_PER_HOUR_IP,
        cooldownMs: 0,
      });
      if (!ipCheck.allowed) {
        return ipCheck;
      }
      tx.set(emailRef, { sends: emailCheck.nextSends, updatedAtMs: nowMs });
      tx.set(ipRef, { sends: ipCheck.nextSends, updatedAtMs: nowMs });
      return { allowed: true as const };
    });

    if (!result.allowed) {
      return {
        ok: false,
        code: result.code,
        retryAfterSeconds: result.retryAfterSeconds,
        message: result.message,
      };
    }
    return { ok: true, emailRef, ipRef };
  }

  async function rollbackEmailRateLimitTimestamp(
    ctx: FirebaseAdminContext,
    emailRef: FirebaseFirestore.DocumentReference,
    timestampToRemove: number
  ): Promise<void> {
    try {
      await ctx.db.runTransaction(async (tx) => {
        const snap = await tx.get(emailRef);
        if (!snap.exists) return;
        const sends = Array.isArray(snap.data()?.sends)
          ? (snap.data()!.sends as number[]).filter((ts) => ts !== timestampToRemove)
          : [];
        tx.set(emailRef, { sends, updatedAtMs: Date.now() });
      });
    } catch {
      // Best-effort rollback only
    }
  }

  async function issueAndDeliverOtp(params: {
    ctx: FirebaseAdminContext;
    secret: string;
    purpose: OtpEmailPurpose;
    emailNormalized: string;
    displayName?: string;
    lang: 'en' | 'si';
    clientIp: string;
    requestId: string;
    targetUid?: string | null;
    skipEmailDelivery?: boolean;
  }): Promise<
    | { ok: true; expiresInSeconds: number; cooldownSeconds: number }
    | { ok: false; status: number; code: string; message: string; retryAfterSeconds?: number }
  > {
    const nowMs = deps.now!();
    const {
      ctx,
      secret,
      purpose,
      emailNormalized,
      displayName,
      lang,
      clientIp,
      requestId,
      targetUid,
      skipEmailDelivery,
    } = params;

    const rl = await withServerTimeout(
      reserveRateLimits(ctx, emailNormalized, clientIp, nowMs),
      8000,
      'Rate-limit check'
    );
    if (!rl.ok) {
      console.warn(`[OTP:${requestId}] Rate limit blocked (purpose=${purpose}, code=${rl.code})`);
      return {
        ok: false,
        status: 429,
        code: rl.code,
        message: rl.message,
        retryAfterSeconds: rl.retryAfterSeconds,
      };
    }

    if (skipEmailDelivery) {
      // Used to prevent email enumeration on password reset when account does not exist
      console.log(`[OTP:${requestId}] Skipping delivery (enumeration-safe no-op, purpose=${purpose})`);
      return {
        ok: true,
        expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
        cooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
      };
    }

    const otp = generateSixDigitOtp();
    console.log(`[OTP:${requestId}] Stage 3: OTP generated (purpose=${purpose})`);

    const otpHash = hashOtpValue(secret, purpose, emailNormalized, otp);
    const challengeRef = ctx.db
      .collection(COLLECTION_OTP_CHALLENGES)
      .doc(challengeDocId(purpose, emailNormalized));

    // Overwriting challenge doc immediately invalidates any prior OTP for this purpose+email
    const record: OtpChallengeRecord = {
      purpose,
      emailHash: hashEmailId(emailNormalized),
      emailNormalized,
      otpHash,
      expiresAtMs: nowMs + OTP_TTL_MS,
      createdAtMs: nowMs,
      lastSentAtMs: nowMs,
      attempts: 0,
      maxAttempts: OTP_MAX_ATTEMPTS,
      consumed: false,
      consumedAtMs: null,
      pendingDisplayName: purpose === 'register' ? (displayName || '').trim().slice(0, 120) : '',
      pendingLanguage: lang,
      retryTokenHash: null,
      retryExpiresAtMs: null,
      completedUid: null,
      targetUid: targetUid || null,
    };

    await withServerTimeout(challengeRef.set(record), 8000, 'OTP storage write');
    console.log(`[OTP:${requestId}] Stage 4: OTP hash stored (purpose=${purpose})`);

    const sendRes = await deps.emailSender!({
      to: emailNormalized,
      purpose,
      otp,
      recipientName: displayName,
      expiresInMinutes: Math.floor(OTP_TTL_MS / 60000),
      lang,
      requestId,
    });

    if (!sendRes.ok) {
      // Delete unusable challenge and roll back email rate-limit slot on gateway failure
      await Promise.all([
        challengeRef.delete().catch(() => undefined),
        rollbackEmailRateLimitTimestamp(ctx, rl.emailRef, nowMs),
      ]);
      const status =
        sendRes.code === 'email-service-unconfigured' || sendRes.code === 'invalid-email-endpoint'
          ? 503
          : 502;
      return {
        ok: false,
        status,
        code: sendRes.code || 'email-delivery-failed',
        message: sendRes.message || 'Failed to deliver verification email.',
      };
    }

    return {
      ok: true,
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      cooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
    };
  }

  // 1. POST /api/auth/register/request-otp
  app.post('/api/auth/register/request-otp', async (req: Request, res: Response) => {
    const requestId = newRequestId();
    res.setHeader('X-Request-Id', requestId);
    console.log(`[OTP:${requestId}] Stage 1: Registration OTP request received`);

    const backend = requireOtpBackend(res);
    if (!backend) {
      console.error(`[OTP:${requestId}] Stage 8: Final response returned (status=503, backend unconfigured)`);
      return;
    }
    const { ctx, secret } = backend;

    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const fullName = String(body.displayName ?? body.fullName ?? '').trim().slice(0, 120);
      const emailNormalized = normalizeEmailAddress(body.email);
      const password = body.password;
      const confirmPassword = body.confirmPassword;
      const lang: 'en' | 'si' = body.lang === 'si' ? 'si' : 'en';

      if (!fullName || fullName.length < 2) {
        console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=400, invalid-name)`);
        res.status(400).json({ ok: false, code: 'invalid-name', error: 'Full name is required.', requestId });
        return;
      }
      if (!isValidEmailAddress(emailNormalized)) {
        console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=400, invalid-email)`);
        res.status(400).json({ ok: false, code: 'invalid-email', error: 'Please enter a valid email address.', requestId });
        return;
      }
      const pwdCheck = validatePasswordStrength(password);
      if (!pwdCheck.ok) {
        console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=400, weak-password)`);
        res.status(400).json({ ok: false, code: 'weak-password', error: pwdCheck.message, requestId });
        return;
      }
      if (confirmPassword !== undefined && password !== confirmPassword) {
        console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=400, password-mismatch)`);
        res.status(400).json({ ok: false, code: 'password-mismatch', error: 'Passwords do not match.', requestId });
        return;
      }

      console.log(`[OTP:${requestId}] Stage 2: Input validation passed`);

      // Check registration toggle in system/settings if present
      try {
        const settingsSnap = await withServerTimeout(
          ctx.db.collection('system').doc('settings').get(),
          6000,
          'Settings check'
        );
        if (settingsSnap.exists && settingsSnap.data()?.allowNewRegistrations === false) {
          console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=403, registrations-paused)`);
          res.status(403).json({
            ok: false,
            code: 'registrations-paused',
            error: 'New user registrations are currently paused by the administrator.',
            requestId,
          });
          return;
        }
      } catch {
        // Proceed safely if system/settings document does not exist or times out
      }

      // Prevent duplicate accounts (do not reveal role/UID/disabled status)
      try {
        await withServerTimeout(
          ctx.auth.getUserByEmail(emailNormalized),
          8000,
          'Auth account lookup'
        );
        console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=409, email-already-registered)`);
        res.status(409).json({
          ok: false,
          code: 'email-already-registered',
          error: 'An account with this email already exists. Please sign in or reset your password.',
          requestId,
        });
        return;
      } catch (err) {
        if (!isUserNotFoundError(err)) {
          throw err;
        }
      }

      const clientIp = extractClientIp(req.headers, req.ip);
      const issued = await issueAndDeliverOtp({
        ctx,
        secret,
        purpose: 'register',
        emailNormalized,
        displayName: fullName,
        lang,
        clientIp,
        requestId,
      });

      if (!issued.ok) {
        console.error(`[OTP:${requestId}] Stage 8: Final response returned (status=${issued.status}, code=${issued.code})`);
        res.status(issued.status).json({
          ok: false,
          code: issued.code,
          error: issued.message,
          retryAfterSeconds: issued.retryAfterSeconds,
          requestId,
        });
        return;
      }

      console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=200, ok=true)`);
      res.status(200).json({
        ok: true,
        email: emailNormalized,
        expiresInSeconds: issued.expiresInSeconds,
        cooldownSeconds: issued.cooldownSeconds,
        message: 'A 6-digit verification code has been sent to your email address.',
        requestId,
      });
    } catch (err) {
      const isTimeout = err && typeof err === 'object' && (err as { code?: string }).code === 'server-timeout';
      const status = isTimeout ? 504 : 500;
      const safeErr = isTimeout
        ? 'Server temporarily unavailable. Please try again.'
        : sanitizeDiagnosticMessage(err instanceof Error ? err.message : 'Unable to send verification code.');
      console.error(`[OTP:${requestId}] Stage 8: Final response returned (status=${status}, err=${safeErr})`);
      res.status(status).json({
        ok: false,
        code: isTimeout ? 'server-timeout' : 'server-error',
        error: safeErr,
        requestId,
      });
    }
  });

  // 2. POST /api/auth/register/verify-otp
  app.post('/api/auth/register/verify-otp', async (req: Request, res: Response) => {
    const backend = requireOtpBackend(res);
    if (!backend) return;
    const { ctx, secret } = backend;
    const nowMs = deps.now!();

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const emailNormalized = normalizeEmailAddress(body.email);
      const otp = typeof body.otp === 'string' ? body.otp.trim() : '';
      const retryToken = typeof body.retryToken === 'string' ? body.retryToken.trim() : '';
      const displayName = String(body.displayName ?? body.fullName ?? '').trim().slice(0, 120);
      const password = body.password;
      const lang: 'en' | 'si' = body.lang === 'si' ? 'si' : 'en';

      if (!isValidEmailAddress(emailNormalized)) {
        res.status(400).json({ ok: false, code: 'invalid-email', error: 'Invalid email address.' });
        return;
      }
      if (!retryToken && !isValidOtpCode(otp)) {
        res.status(400).json({ ok: false, code: 'invalid-otp-format', error: 'Enter a valid 6-digit verification code.' });
        return;
      }
      const pwdCheck = validatePasswordStrength(password);
      if (!pwdCheck.ok) {
        res.status(400).json({ ok: false, code: 'weak-password', error: pwdCheck.message });
        return;
      }

      const challengeRef = ctx.db
        .collection(COLLECTION_OTP_CHALLENGES)
        .doc(challengeDocId('register', emailNormalized));

      // Issue a single-use retryToken so transient createUser errors can be safely retried without OTP replay
      let activeRetryToken = retryToken;
      let resolvedDisplayName = displayName;
      let resolvedLang: 'en' | 'si' = lang;

      const txResult = await ctx.db.runTransaction(async (tx) => {
        const snap = await tx.get(challengeRef);
        if (!snap.exists) {
          return { ok: false as const, status: 400, code: 'otp-not-found', error: 'No active verification code found. Please request a new code.' };
        }
        const data = snap.data() as OtpChallengeRecord;

        if (data.completedUid) {
          return { ok: false as const, status: 409, code: 'already-completed', error: 'This verification has already been completed. Please sign in.' };
        }

        if (retryToken) {
          const expectedHash = data.retryTokenHash || '';
          const providedHash = hashTokenValue(secret, 'register-retry', `${emailNormalized}:${retryToken}`);
          if (
            !expectedHash ||
            !data.retryExpiresAtMs ||
            nowMs > data.retryExpiresAtMs ||
            !timingSafeHexEqual(expectedHash, providedHash)
          ) {
            return {
              ok: false as const,
              status: 400,
              code: 'invalid-retry-token',
              error: 'Verification retry session expired. Please request a new verification code.',
            };
          }
          resolvedDisplayName = resolvedDisplayName || data.pendingDisplayName || emailNormalized.split('@')[0];
          resolvedLang = data.pendingLanguage === 'si' ? 'si' : lang;
          return { ok: true as const };
        }

        if (data.consumed) {
          return { ok: false as const, status: 400, code: 'otp-already-used', error: 'This verification code has already been used. Please request a new code.' };
        }
        if (nowMs > data.expiresAtMs) {
          return { ok: false as const, status: 400, code: 'otp-expired', error: 'Verification code has expired. Please request a new code.' };
        }
        if ((data.attempts || 0) >= (data.maxAttempts || OTP_MAX_ATTEMPTS)) {
          return { ok: false as const, status: 429, code: 'otp-locked', error: 'Too many incorrect attempts. Please request a new verification code.' };
        }

        const candidateHash = hashOtpValue(secret, 'register', emailNormalized, otp);
        if (!timingSafeHexEqual(data.otpHash, candidateHash)) {
          const nextAttempts = (data.attempts || 0) + 1;
          const locked = nextAttempts >= (data.maxAttempts || OTP_MAX_ATTEMPTS);
          tx.update(challengeRef, {
            attempts: nextAttempts,
            consumed: locked,
            consumedAtMs: locked ? nowMs : null,
          });
          return {
            ok: false as const,
            status: 400,
            code: locked ? 'otp-locked' : 'invalid-otp',
            error: locked
              ? 'Too many incorrect attempts. Please request a new verification code.'
              : `Incorrect verification code. ${Math.max(0, (data.maxAttempts || OTP_MAX_ATTEMPTS) - nextAttempts)} attempts remaining.`,
            remainingAttempts: Math.max(0, (data.maxAttempts || OTP_MAX_ATTEMPTS) - nextAttempts),
          };
        }

        activeRetryToken = generateOpaqueToken();
        const retryHash = hashTokenValue(secret, 'register-retry', `${emailNormalized}:${activeRetryToken}`);
        resolvedDisplayName = resolvedDisplayName || data.pendingDisplayName || emailNormalized.split('@')[0];
        resolvedLang = data.pendingLanguage === 'si' ? 'si' : lang;

        // Atomically consume OTP and record retry token hash
        tx.update(challengeRef, {
          consumed: true,
          consumedAtMs: nowMs,
          retryTokenHash: retryHash,
          retryExpiresAtMs: nowMs + REG_RETRY_TOKEN_TTL_MS,
        });
        return { ok: true as const };
      });

      if (!txResult.ok) {
        res.status(txResult.status).json({
          ok: false,
          code: txResult.code,
          error: txResult.error,
          ...('remainingAttempts' in txResult ? { remainingAttempts: txResult.remainingAttempts } : {}),
        });
        return;
      }

      // Create Firebase Authentication user (strictly student role — NEVER trust client-supplied role!)
      let createdUid = '';
      try {
        const userRecord = await ctx.auth.createUser({
          email: emailNormalized,
          password: pwdCheck.value,
          displayName: resolvedDisplayName || emailNormalized.split('@')[0],
          emailVerified: true,
          disabled: false,
        });
        createdUid = userRecord.uid;
      } catch (err) {
        if (isEmailAlreadyExistsError(err)) {
          await challengeRef.update({ retryTokenHash: null, retryExpiresAtMs: null }).catch(() => undefined);
          res.status(409).json({
            ok: false,
            code: 'email-already-registered',
            error: 'An account with this email already exists. Please sign in or reset your password.',
          });
          return;
        }
        res.status(503).json({
          ok: false,
          code: 'account-creation-failed',
          retryToken: activeRetryToken,
          error: 'Your email was verified, but account creation failed temporarily. Please click Retry to finish creating your account.',
        });
        return;
      }

      // Ensure strict default student custom claims (no admin/superAdmin)
      await ctx.auth.setCustomUserClaims(createdUid, { admin: false, superAdmin: false }).catch(() => undefined);

      // Create Firestore user profile (serverTimestamp + strict student role + emailVerified: true)
      const nowIso = new Date(nowMs).toISOString();
      await ctx.db
        .collection('users')
        .doc(createdUid)
        .set({
          uid: createdUid,
          email: emailNormalized,
          displayName: resolvedDisplayName || emailNormalized.split('@')[0],
          role: 'student',
          emailVerified: true,
          preferredLanguage: resolvedLang,
          disabled: false,
          projectCount: 0,
          learningProgress: {
            completedLessons: [],
            completedCourses: [],
            completedLabs: [],
            currentLessonId: null,
            quizScores: {},
            totalPoints: 0,
            bookmarks: [],
            notes: {},
            streakDays: 0,
            lastActiveDate: nowIso.slice(0, 10),
            achievements: [],
          },
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
          lastLoginAt: FieldValue.serverTimestamp(),
        });

      await challengeRef
        .update({
          completedUid: createdUid,
          retryTokenHash: null,
          retryExpiresAtMs: null,
        })
        .catch(() => undefined);

      await writeServerAuditLog(
        ctx,
        createdUid,
        emailNormalized,
        'USER_REGISTERED_OTP',
        `${createdUid} (${emailNormalized})`,
        'Account created after email OTP verification with default student role.'
      );

      res.status(201).json({
        ok: true,
        uid: createdUid,
        email: emailNormalized,
        displayName: resolvedDisplayName || emailNormalized.split('@')[0],
        role: 'student',
        emailVerified: true,
        message: 'Email verified and account created successfully.',
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        code: 'server-error',
        error: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : 'Unable to complete verification.'
        ),
      });
    }
  });

  // 3. POST /api/auth/password/request-otp
  app.post('/api/auth/password/request-otp', async (req: Request, res: Response) => {
    const backend = requireOtpBackend(res);
    if (!backend) return;
    const { ctx, secret } = backend;

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const emailNormalized = normalizeEmailAddress(body.email);
      const lang: 'en' | 'si' = body.lang === 'si' ? 'si' : 'en';

      if (!isValidEmailAddress(emailNormalized)) {
        res.status(400).json({ ok: false, code: 'invalid-email', error: 'Please enter a valid email address.' });
        return;
      }

      // Check account existence silently (prevent email enumeration!)
      let targetUid: string | null = null;
      let targetName: string | undefined;
      let accountExists = false;
      try {
        const userRecord = await ctx.auth.getUserByEmail(emailNormalized);
        if (!userRecord.disabled) {
          targetUid = userRecord.uid;
          targetName = userRecord.displayName || undefined;
          accountExists = true;
        }
      } catch (err) {
        if (!isUserNotFoundError(err)) {
          throw err;
        }
      }

      const requestId = newRequestId();
      res.setHeader('X-Request-Id', requestId);
      console.log(`[OTP:${requestId}] Stage 1: Password reset OTP request received`);
      const clientIp = extractClientIp(req.headers, req.ip);
      const issued = await issueAndDeliverOtp({
        ctx,
        secret,
        purpose: 'password_reset',
        emailNormalized,
        displayName: targetName,
        lang,
        clientIp,
        requestId,
        targetUid,
        skipEmailDelivery: !accountExists,
      });

      if (!issued.ok) {
        res.status(issued.status).json({
          ok: false,
          code: issued.code,
          error: issued.message,
          retryAfterSeconds: issued.retryAfterSeconds,
        });
        return;
      }

      // Always return uniform response regardless of whether account exists
      res.status(200).json({
        ok: true,
        expiresInSeconds: issued.expiresInSeconds,
        cooldownSeconds: issued.cooldownSeconds,
        message:
          'If an active account matches that email address, a 6-digit password reset code has been sent.',
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        code: 'server-error',
        error: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : 'Unable to process password reset request.'
        ),
      });
    }
  });

  // 4. POST /api/auth/password/verify-otp
  app.post('/api/auth/password/verify-otp', async (req: Request, res: Response) => {
    const backend = requireOtpBackend(res);
    if (!backend) return;
    const { ctx, secret } = backend;
    const nowMs = deps.now!();

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const emailNormalized = normalizeEmailAddress(body.email);
      const otp = typeof body.otp === 'string' ? body.otp.trim() : '';

      if (!isValidEmailAddress(emailNormalized) || !isValidOtpCode(otp)) {
        res.status(400).json({ ok: false, code: 'invalid-otp', error: 'Enter a valid email and 6-digit verification code.' });
        return;
      }

      const challengeRef = ctx.db
        .collection(COLLECTION_OTP_CHALLENGES)
        .doc(challengeDocId('password_reset', emailNormalized));

      const resetToken = generateOpaqueToken();
      const grantId = sha256Hex(hashTokenValue(secret, 'password-reset-grant', resetToken));
      const grantRef = ctx.db.collection(COLLECTION_RESET_GRANTS).doc(grantId);

      const txResult = await ctx.db.runTransaction(async (tx) => {
        const snap = await tx.get(challengeRef);
        if (!snap.exists) {
          return { ok: false as const, status: 400, code: 'invalid-otp', error: 'Invalid or expired verification code.' };
        }
        const data = snap.data() as OtpChallengeRecord;
        if (data.consumed) {
          return { ok: false as const, status: 400, code: 'otp-already-used', error: 'This verification code has already been used. Please request a new code.' };
        }
        if (nowMs > data.expiresAtMs) {
          return { ok: false as const, status: 400, code: 'otp-expired', error: 'Verification code has expired. Please request a new code.' };
        }
        if ((data.attempts || 0) >= (data.maxAttempts || OTP_MAX_ATTEMPTS)) {
          return { ok: false as const, status: 429, code: 'otp-locked', error: 'Too many incorrect attempts. Please request a new verification code.' };
        }

        const candidateHash = hashOtpValue(secret, 'password_reset', emailNormalized, otp);
        if (!timingSafeHexEqual(data.otpHash, candidateHash)) {
          const nextAttempts = (data.attempts || 0) + 1;
          const locked = nextAttempts >= (data.maxAttempts || OTP_MAX_ATTEMPTS);
          tx.update(challengeRef, {
            attempts: nextAttempts,
            consumed: locked,
            consumedAtMs: locked ? nowMs : null,
          });
          return {
            ok: false as const,
            status: 400,
            code: locked ? 'otp-locked' : 'invalid-otp',
            error: locked
              ? 'Too many incorrect attempts. Please request a new verification code.'
              : `Incorrect verification code. ${Math.max(0, (data.maxAttempts || OTP_MAX_ATTEMPTS) - nextAttempts)} attempts remaining.`,
            remainingAttempts: Math.max(0, (data.maxAttempts || OTP_MAX_ATTEMPTS) - nextAttempts),
          };
        }

        if (!data.targetUid) {
          return { ok: false as const, status: 400, code: 'invalid-otp', error: 'Invalid or expired verification code.' };
        }

        // Atomically consume OTP and create short-lived single-use password reset grant bound to email+uid
        const grantRecord: PasswordResetGrantRecord = {
          emailHash: hashEmailId(emailNormalized),
          emailNormalized,
          uid: data.targetUid,
          expiresAtMs: nowMs + RESET_GRANT_TTL_MS,
          createdAtMs: nowMs,
          used: false,
          usedAtMs: null,
        };

        tx.update(challengeRef, { consumed: true, consumedAtMs: nowMs });
        tx.set(grantRef, grantRecord);
        return { ok: true as const };
      });

      if (!txResult.ok) {
        res.status(txResult.status).json({
          ok: false,
          code: txResult.code,
          error: txResult.error,
          ...('remainingAttempts' in txResult ? { remainingAttempts: txResult.remainingAttempts } : {}),
        });
        return;
      }

      res.status(200).json({
        ok: true,
        resetToken,
        expiresInSeconds: Math.floor(RESET_GRANT_TTL_MS / 1000),
        message: 'Verification code confirmed. You may now set a new password.',
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        code: 'server-error',
        error: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : 'Unable to verify reset code.'
        ),
      });
    }
  });

  // 5. POST /api/auth/password/reset
  app.post('/api/auth/password/reset', async (req: Request, res: Response) => {
    const backend = requireOtpBackend(res);
    if (!backend) return;
    const { ctx, secret } = backend;
    const nowMs = deps.now!();

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const emailNormalized = normalizeEmailAddress(body.email);
      const resetToken = typeof body.resetToken === 'string' ? body.resetToken.trim() : '';
      const newPassword = body.newPassword;
      const confirmPassword = body.confirmPassword;

      if (!isValidEmailAddress(emailNormalized) || !resetToken) {
        res.status(400).json({ ok: false, code: 'invalid-reset-grant', error: 'Invalid or missing password reset authorization.' });
        return;
      }
      const pwdCheck = validatePasswordStrength(newPassword);
      if (!pwdCheck.ok) {
        res.status(400).json({ ok: false, code: 'weak-password', error: pwdCheck.message });
        return;
      }
      if (confirmPassword !== undefined && newPassword !== confirmPassword) {
        res.status(400).json({ ok: false, code: 'password-mismatch', error: 'Passwords do not match.' });
        return;
      }

      const grantId = sha256Hex(hashTokenValue(secret, 'password-reset-grant', resetToken));
      const grantRef = ctx.db.collection(COLLECTION_RESET_GRANTS).doc(grantId);

      const grantTx = await ctx.db.runTransaction(async (tx) => {
        const snap = await tx.get(grantRef);
        if (!snap.exists) {
          return { ok: false as const, status: 400, code: 'invalid-reset-grant', error: 'Password reset session is invalid or has expired.' };
        }
        const grant = snap.data() as PasswordResetGrantRecord;
        if (grant.used) {
          return { ok: false as const, status: 400, code: 'reset-grant-used', error: 'This password reset authorization has already been used.' };
        }
        if (nowMs > grant.expiresAtMs) {
          return { ok: false as const, status: 400, code: 'reset-grant-expired', error: 'Password reset session has expired. Please request a new code.' };
        }
        // Strictly bind reset grant to the exact email verified with the OTP
        if (grant.emailNormalized !== emailNormalized || !grant.uid) {
          return { ok: false as const, status: 403, code: 'email-mismatch', error: 'Reset authorization does not match this email address.' };
        }
        tx.update(grantRef, { used: true, usedAtMs: nowMs });
        return { ok: true as const, uid: grant.uid };
      });

      if (!grantTx.ok) {
        res.status(grantTx.status).json({
          ok: false,
          code: grantTx.code,
          error: grantTx.error,
        });
        return;
      }

      try {
        await ctx.auth.updateUser(grantTx.uid, { password: pwdCheck.value });
        // Revoke active refresh tokens so any compromised old sessions are invalidated
        if (typeof ctx.auth.revokeRefreshTokens === 'function') {
          await ctx.auth.revokeRefreshTokens(grantTx.uid).catch(() => undefined);
        }
      } catch (err) {
        // Restore grant only on transient update failure so user can safely retry within expiry
        await grantRef.update({ used: false, usedAtMs: null }).catch(() => undefined);
        throw err;
      }

      await writeServerAuditLog(
        ctx,
        grantTx.uid,
        emailNormalized,
        'PASSWORD_RESET_OTP',
        `${grantTx.uid} (${emailNormalized})`,
        'Password updated securely via email OTP verification and active tokens revoked.'
      );

      res.status(200).json({
        ok: true,
        message: 'Your password has been reset successfully. Please sign in with your new password.',
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        code: 'server-error',
        error: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : 'Unable to update password.'
        ),
      });
    }
  });

  // 6. POST /api/auth/otp/resend
  app.post('/api/auth/otp/resend', async (req: Request, res: Response) => {
    const backend = requireOtpBackend(res);
    if (!backend) return;
    const { ctx, secret } = backend;

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const emailNormalized = normalizeEmailAddress(body.email);
      const purposeRaw = String(body.purpose || '');
      const purpose: OtpEmailPurpose | null =
        purposeRaw === 'register' || purposeRaw === 'password_reset' ? purposeRaw : null;
      const lang: 'en' | 'si' = body.lang === 'si' ? 'si' : 'en';
      const displayNameInput = String(body.displayName ?? body.fullName ?? '').trim().slice(0, 120);

      if (!purpose || !isValidEmailAddress(emailNormalized)) {
        res.status(400).json({ ok: false, code: 'bad-request', error: 'Valid email and purpose (register|password_reset) are required.' });
        return;
      }

      const clientIp = extractClientIp(req.headers, req.ip);

      if (purpose === 'register') {
        try {
          await ctx.auth.getUserByEmail(emailNormalized);
          res.status(409).json({
            ok: false,
            code: 'email-already-registered',
            error: 'An account with this email already exists. Please sign in or reset your password.',
          });
          return;
        } catch (err) {
          if (!isUserNotFoundError(err)) throw err;
        }

        const existingSnap = await ctx.db
          .collection(COLLECTION_OTP_CHALLENGES)
          .doc(challengeDocId('register', emailNormalized))
          .get();
        const storedName = existingSnap.exists
          ? String((existingSnap.data() as OtpChallengeRecord).pendingDisplayName || '')
          : '';

        const requestId = newRequestId();
        res.setHeader('X-Request-Id', requestId);
        console.log(`[OTP:${requestId}] Stage 1: Resend register OTP request received`);
        const issued = await issueAndDeliverOtp({
          ctx,
          secret,
          purpose: 'register',
          emailNormalized,
          displayName: displayNameInput || storedName || undefined,
          lang,
          clientIp,
          requestId,
        });

        if (!issued.ok) {
          res.status(issued.status).json({
            ok: false,
            code: issued.code,
            error: issued.message,
            retryAfterSeconds: issued.retryAfterSeconds,
          });
          return;
        }

        res.status(200).json({
          ok: true,
          expiresInSeconds: issued.expiresInSeconds,
          cooldownSeconds: issued.cooldownSeconds,
          message: 'A new 6-digit verification code has been sent to your email address.',
        });
        return;
      }

      // password_reset resend — preserve enumeration protection
      let targetUid: string | null = null;
      let targetName: string | undefined;
      let accountExists = false;
      try {
        const userRecord = await ctx.auth.getUserByEmail(emailNormalized);
        if (!userRecord.disabled) {
          targetUid = userRecord.uid;
          targetName = userRecord.displayName || undefined;
          accountExists = true;
        }
      } catch (err) {
        if (!isUserNotFoundError(err)) throw err;
      }

      const requestId = newRequestId();
      res.setHeader('X-Request-Id', requestId);
      console.log(`[OTP:${requestId}] Stage 1: Resend password_reset OTP request received`);
      const issued = await issueAndDeliverOtp({
        ctx,
        secret,
        purpose: 'password_reset',
        emailNormalized,
        displayName: targetName,
        lang,
        clientIp,
        requestId,
        targetUid,
        skipEmailDelivery: !accountExists,
      });

      if (!issued.ok) {
        res.status(issued.status).json({
          ok: false,
          code: issued.code,
          error: issued.message,
          retryAfterSeconds: issued.retryAfterSeconds,
        });
        return;
      }

      res.status(200).json({
        ok: true,
        expiresInSeconds: issued.expiresInSeconds,
        cooldownSeconds: issued.cooldownSeconds,
        message: 'If an active account matches that email address, a new 6-digit code has been sent.',
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        code: 'server-error',
        error: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : 'Unable to resend verification code.'
        ),
      });
    }
  });

  // AI Network Engineer endpoint (optional server-side Gemini grounded strictly in live simulator state)
  app.post('/api/ai/engineer', async (req: Request, res: Response) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      const question = String(req.body?.question || '').trim().slice(0, 1500);
      const lang = req.body?.lang === 'si' ? 'si' : 'en';
      const snapshotSummary = String(req.body?.snapshotSummary || '').slice(0, 6000);

      if (!question) {
        res.status(400).json({ ok: false, error: 'Question is required.' });
        return;
      }

      if (!apiKey) {
        res.status(200).json({
          ok: true,
          mode: 'live-engine',
          reply: null,
          note: 'GEMINI_API_KEY is not configured in this environment; using live deterministic simulator diagnostics.',
        });
        return;
      }

      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const systemInstruction =
        lang === 'si'
          ? 'ඔබ PrasaTek NetLab AI Network Engineer වේ. ඔබට ලබා දී ඇති REAL LIVE SIMULATOR STATE දත්ත මත පමණක් පදනම්ව සිංහල සහ තාක්ෂණික ඉංග්‍රීසි පද යොදාගෙන පැහැදිලිව පිළිතුරු දෙන්න. සැමවිටම Detected Problems, Possible Causes, සහ Recommendations වෙන වෙනම දක්වන්න. කිසිදු ව්‍යාජ ping/IP ප්‍රතිඵලයක් නිර්මාණය නොකරන්න.'
          : 'You are PrasaTek NetLab AI Network Engineer. Base every factual claim strictly on the supplied REAL LIVE SIMULATOR STATE. Never fabricate ping results, IPs, or hardware readings that are not in the snapshot. Clearly separate: (1) Detected Problems, (2) Possible Causes, and (3) Recommendations. Be concise, practical, and beginner-friendly.';

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: systemInstruction,
        input: `LIVE SIMULATOR STATE:\n${snapshotSummary || 'No active devices loaded.'}\n\nUSER QUESTION:\n${question}`,
      });

      let replyText = '';
      const interactionRecord = interaction as unknown as {
        outputs?: Array<{ type?: string; text?: string }>;
        output?: Array<{ type?: string; text?: string }>;
      };
      const outList = Array.isArray(interactionRecord?.outputs)
        ? interactionRecord.outputs
        : Array.isArray(interactionRecord?.output)
        ? interactionRecord.output
        : [];
      for (const out of outList) {
        if (out && out.type === 'text' && typeof out.text === 'string') {
          replyText += out.text;
        }
      }

      res.status(200).json({
        ok: true,
        mode: replyText ? 'gemini-api' : 'live-engine',
        reply: replyText || null,
      });
    } catch (err) {
      res.status(200).json({
        ok: true,
        mode: 'live-engine',
        reply: null,
        note: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : 'AI service unavailable; using live simulator diagnostics.'
        ),
      });
    }
  });

  // Unknown /api/* routes always return JSON 404 (never fall back to SPA HTML)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Safe global API error handler (never expose stack traces, secrets, or internal details)
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api')) {
      next(err);
      return;
    }
    console.error(
      '[PrasaTek API Error]',
      sanitizeDiagnosticMessage(err instanceof Error ? err.message : 'Unhandled API error.')
    );
    if (res.headersSent) {
      next(err);
      return;
    }
    res.status(500).json({ error: 'Internal server error. Please try again later.' });
  });

  return app;
}
