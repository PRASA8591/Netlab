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

export interface ApiAuthUserRecord {
  uid: string;
  email?: string;
  displayName?: string;
  disabled?: boolean;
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
    res.json({
      ok: true,
      status: diag.configured ? 'ok' : diag.code === 'missing-env' ? 'unconfigured' : 'init-failed',
      service: 'PrasaTek NetLab Admin & Assessment API',
      adminSdkInitialized: diag.configured,
      adminSdkConfigured: diag.configured,
      credentialsConfigured: diag.credentialsConfigured ?? diag.configured,
      credentialSource: diag.credentialSource ?? (diag.configured ? 'inline-json' : 'none'),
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

  // Unknown /api/* routes always return JSON 404 (never fall back to SPA HTML)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
