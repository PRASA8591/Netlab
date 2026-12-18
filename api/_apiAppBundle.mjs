// Generated from src/server/apiApp.ts via scripts/buildApiBundle.mjs — do not edit manually.

// src/server/apiApp.ts
import express from "express";
import { FieldValue } from "firebase-admin/firestore";

// src/server/firebaseAdmin.ts
import fs from "node:fs";
import path from "node:path";
import {
  cert,
  getApp,
  getApps,
  initializeApp
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
var EXPECTED_FIREBASE_PROJECT_ID = "netlab-7c157";
function parseAndValidateServiceAccountJson(rawInput) {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) {
    return {
      ok: false,
      code: "missing-env",
      message: "FIREBASE_SERVICE_ACCOUNT_JSON is empty or not set."
    };
  }
  let candidate = trimmed;
  if ((candidate.startsWith("'") && candidate.endsWith("'") || candidate.startsWith('"') && candidate.endsWith('"')) && candidate.length >= 2) {
    const inner = candidate.slice(1, -1).trim();
    if (inner.startsWith("{") && inner.endsWith("}")) {
      candidate = inner;
    }
  }
  let parsed;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    return {
      ok: false,
      code: "invalid-json",
      message: "FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON."
    };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      ok: false,
      code: "invalid-service-account",
      message: "Service account JSON must be an object."
    };
  }
  const obj = parsed;
  const type = typeof obj.type === "string" ? obj.type.trim() : "";
  const projectId = typeof obj.project_id === "string" ? obj.project_id.trim() : "";
  const clientEmail = typeof obj.client_email === "string" ? obj.client_email.trim() : "";
  const rawPrivateKey = typeof obj.private_key === "string" ? obj.private_key : "";
  const privateKey = rawPrivateKey.includes("\\n") ? rawPrivateKey.replace(/\\n/g, "\n") : rawPrivateKey;
  if (type !== "service_account" || !projectId || !clientEmail || !clientEmail.includes("@") || !privateKey.includes("BEGIN PRIVATE KEY")) {
    return {
      ok: false,
      code: "invalid-service-account",
      message: "Service account JSON is missing required fields (type, project_id, client_email, or private_key)."
    };
  }
  if (projectId !== EXPECTED_FIREBASE_PROJECT_ID) {
    return {
      ok: false,
      code: "project-id-mismatch",
      message: `Service account project_id mismatch (expected "${EXPECTED_FIREBASE_PROJECT_ID}").`
    };
  }
  return {
    ok: true,
    serviceAccount: {
      ...obj,
      type: "service_account",
      project_id: projectId,
      projectId,
      client_email: clientEmail,
      clientEmail,
      private_key: privateKey,
      privateKey
    }
  };
}
function loadServiceAccountFromEnv() {
  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (inlineJson) {
    const result = parseAndValidateServiceAccountJson(inlineJson);
    if (!result.ok) {
      console.error(`[PrasaTek Admin SDK] Configuration error (${result.code}): ${result.message}`);
    }
    return result;
  }
  const candidatePath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim() || process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (candidatePath) {
    const resolved = path.resolve(candidatePath);
    if (!fs.existsSync(resolved)) {
      const msg = "Configured service account file path does not exist on server.";
      console.error(`[PrasaTek Admin SDK] ${msg}`);
      return { ok: false, code: "missing-env", message: msg };
    }
    try {
      const raw = fs.readFileSync(resolved, "utf8");
      const result = parseAndValidateServiceAccountJson(raw);
      if (!result.ok) {
        console.error(
          `[PrasaTek Admin SDK] Service account file validation error (${result.code}): ${result.message}`
        );
      }
      return result;
    } catch {
      const msg = "Failed to read server service account file.";
      console.error(`[PrasaTek Admin SDK] ${msg}`);
      return { ok: false, code: "invalid-json", message: msg };
    }
  }
  return {
    ok: false,
    code: "missing-env",
    message: "Server environment variable FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_SERVICE_ACCOUNT_PATH) is not set."
  };
}
var cachedContext;
var cachedDiagnostic = {
  configured: false,
  code: "missing-env",
  message: "Firebase Admin SDK has not been initialized yet.",
  projectId: EXPECTED_FIREBASE_PROJECT_ID
};
function getFirebaseAdminContext() {
  if (cachedContext !== void 0) {
    return cachedContext;
  }
  try {
    if (getApps().length > 0) {
      const existingApp = getApp();
      const existingProjectId = existingApp.options.projectId || EXPECTED_FIREBASE_PROJECT_ID;
      if (existingProjectId !== EXPECTED_FIREBASE_PROJECT_ID) {
        cachedDiagnostic = {
          configured: false,
          code: "project-id-mismatch",
          message: `Existing Firebase Admin app targets "${existingProjectId}" instead of "${EXPECTED_FIREBASE_PROJECT_ID}".`,
          projectId: EXPECTED_FIREBASE_PROJECT_ID
        };
        cachedContext = null;
        return null;
      }
      cachedContext = {
        app: existingApp,
        auth: getAuth(existingApp),
        db: getFirestore(existingApp),
        projectId: existingProjectId
      };
      cachedDiagnostic = {
        configured: true,
        code: "ready",
        message: "Firebase Admin SDK initialized (singleton reused).",
        projectId: existingProjectId
      };
      return cachedContext;
    }
    const validation = loadServiceAccountFromEnv();
    if (!validation.ok) {
      cachedDiagnostic = {
        configured: false,
        code: validation.code,
        message: validation.message,
        projectId: EXPECTED_FIREBASE_PROJECT_ID
      };
      cachedContext = null;
      return null;
    }
    const { serviceAccount } = validation;
    const adminApp = initializeApp({
      credential: cert(serviceAccount),
      projectId: EXPECTED_FIREBASE_PROJECT_ID
    });
    cachedContext = {
      app: adminApp,
      auth: getAuth(adminApp),
      db: getFirestore(adminApp),
      projectId: EXPECTED_FIREBASE_PROJECT_ID
    };
    cachedDiagnostic = {
      configured: true,
      code: "ready",
      message: "Firebase Admin SDK initialized cleanly.",
      projectId: EXPECTED_FIREBASE_PROJECT_ID
    };
    return cachedContext;
  } catch (err) {
    const safeMsg = err instanceof Error ? err.message : "Firebase Admin SDK initialization failed.";
    console.error("[PrasaTek Admin SDK] Initialization failed:", safeMsg);
    cachedDiagnostic = {
      configured: false,
      code: "init-failed",
      message: "Firebase Admin SDK failed to initialize with server credentials.",
      projectId: EXPECTED_FIREBASE_PROJECT_ID
    };
    cachedContext = null;
    return null;
  }
}
function getAdminSdkDiagnostics() {
  getFirebaseAdminContext();
  return cachedDiagnostic;
}

// src/server/apiApp.ts
function normalizeQuizAnswer(raw) {
  return String(raw ?? "").trim().toLowerCase().replace(/\s+/g, "");
}
function sanitizeUidParam(raw) {
  const clean = String(raw || "").trim();
  if (!clean || clean.includes("/") || clean.length > 128) {
    return "";
  }
  return clean;
}
async function writeServerAuditLog(ctx, actorUid, actorEmail, action, target, details) {
  if (!ctx) return;
  try {
    await ctx.db.collection("auditLogs").add({
      actorUid,
      actorEmail: actorEmail || "",
      action,
      target,
      details: details || "",
      timestamp: FieldValue.serverTimestamp()
    });
  } catch (err) {
    console.error(
      "[PrasaTek Audit Log Error]",
      err instanceof Error ? err.message : "Failed to record audit event."
    );
  }
}
function createApiApp(customDeps) {
  const deps = {
    getContext: customDeps?.getContext || getFirebaseAdminContext,
    getDiagnostics: customDeps?.getDiagnostics || getAdminSdkDiagnostics,
    runtimeLabel: customDeps?.runtimeLabel || (process.env.VERCEL ? "vercel-serverless" : "node-express")
  };
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "1mb" }));
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("X-Content-Type-Options", "nosniff");
    next();
  });
  async function verifyAuth(req, res, next) {
    const ctx = deps.getContext();
    if (!ctx) {
      const diag = deps.getDiagnostics();
      res.status(503).json({
        error: "Firebase Admin SDK credentials are not mounted on the server. Set FIREBASE_SERVICE_ACCOUNT_JSON in your server environment.",
        code: "admin-sdk-unconfigured",
        diagnosticCode: diag.code,
        diagnosticMessage: diag.message
      });
      return;
    }
    const authHeader = req.headers.authorization || "";
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      res.status(401).json({ error: "Missing Authorization Bearer Firebase ID token." });
      return;
    }
    try {
      const decoded = await ctx.auth.verifyIdToken(match[1], true);
      req.decodedToken = decoded;
      if (req.decodedToken.disabled === true) {
        res.status(403).json({ error: "This user account is disabled." });
        return;
      }
      next();
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : "Invalid or expired Firebase ID token."
      });
    }
  }
  function requireAdminClaim(requireSuperAdmin = false) {
    return (req, res, next) => {
      const token = req.decodedToken;
      if (!token) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      const isSuper = token.superAdmin === true;
      const isAdm = token.admin === true || isSuper;
      if (requireSuperAdmin && !isSuper) {
        res.status(403).json({ error: "Super Admin custom claim required for this operation." });
        return;
      }
      if (!requireSuperAdmin && !isAdm) {
        res.status(403).json({ error: "Administrator custom claim required." });
        return;
      }
      next();
    };
  }
  app.get("/api/health", (_req, res) => {
    const diag = deps.getDiagnostics();
    res.json({
      ok: true,
      service: "PrasaTek NetLab Admin & Assessment API",
      adminSdkConfigured: diag.configured,
      diagnosticCode: diag.code,
      diagnosticMessage: diag.message,
      projectId: diag.projectId || EXPECTED_FIREBASE_PROJECT_ID,
      runtime: deps.runtimeLabel
    });
  });
  app.post("/api/quiz/grade", verifyAuth, async (req, res) => {
    const ctx = deps.getContext();
    const uid = req.decodedToken.uid;
    const { quizId, answers } = req.body;
    if (!quizId || typeof quizId !== "string" || !answers || typeof answers !== "object") {
      res.status(400).json({ error: "Invalid quizId or answers payload." });
      return;
    }
    try {
      const [quizSnap, keySnap] = await Promise.all([
        ctx.db.collection("quizzes").doc(quizId).get(),
        ctx.db.collection("quizKeys").doc(quizId).get()
      ]);
      if (!quizSnap.exists || !keySnap.exists) {
        res.status(404).json({ error: "Managed quiz or answer key not found." });
        return;
      }
      const quizData = quizSnap.data();
      const isCallerAdmin = req.decodedToken.admin === true || req.decodedToken.superAdmin === true;
      if (quizData.published !== true && !isCallerAdmin) {
        res.status(403).json({ error: "This quiz is not currently published." });
        return;
      }
      const answerKeys = keySnap.data()?.answers || {};
      const questions = Array.isArray(quizData.questions) ? quizData.questions : [];
      let score = 0;
      let maxScore = 0;
      const perQuestion = {};
      for (const q of questions) {
        const key = answerKeys[q.id];
        if (!key) continue;
        const pts = Number(key.points || q.points || 10);
        maxScore += pts;
        const submittedVal = answers[q.id];
        let isCorrect = false;
        if (submittedVal !== void 0 && submittedVal !== "") {
          if (key.type === "mcq" || key.type === "true-false") {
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
          explanation: key.explanation || { en: "", si: "" }
        };
      }
      const percentage = maxScore > 0 ? Math.round(score / maxScore * 100) : 0;
      const passingScorePercent = Number(quizData.passingScorePercent || 70);
      const passed = percentage >= passingScorePercent;
      const resultId = `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const courseId = String(quizData.courseId || "custom");
      const lessonId = typeof quizData.lessonId === "string" && quizData.lessonId ? quizData.lessonId : void 0;
      await ctx.db.collection("users").doc(uid).collection("quizResults").doc(resultId).set({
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
        completedAt: FieldValue.serverTimestamp()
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
          completedAt: Date.now()
        },
        perQuestion
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Server quiz grading failed."
      });
    }
  });
  app.get(
    "/api/admin/users",
    verifyAuth,
    requireAdminClaim(false),
    async (req, res) => {
      const ctx = deps.getContext();
      const callerIsSuperAdmin = req.decodedToken?.superAdmin === true;
      try {
        const [authList, profileSnap] = await Promise.all([
          ctx.auth.listUsers(1e3),
          callerIsSuperAdmin ? ctx.db.collection("users").get() : ctx.db.collection("users").where("role", "==", "student").get()
        ]);
        const profilesByUid = /* @__PURE__ */ new Map();
        profileSnap.forEach((d) => profilesByUid.set(d.id, d.data()));
        const visibleAuthUsers = authList.users.filter((u) => {
          if (callerIsSuperAdmin) return true;
          const claims = u.customClaims || {};
          return claims.admin !== true && claims.superAdmin !== true;
        });
        const users = await Promise.all(
          visibleAuthUsers.map(async (u) => {
            const p = profilesByUid.get(u.uid) || {};
            const claims = u.customClaims || {};
            const isSuper = claims.superAdmin === true;
            const isAdm = claims.admin === true || isSuper;
            const prog = p.learningProgress || {};
            let projectCount = typeof p.projectCount === "number" ? p.projectCount : 0;
            if (typeof p.projectCount !== "number") {
              try {
                const countSnap = await ctx.db.collection("users").doc(u.uid).collection("projects").count().get();
                projectCount = countSnap.data().count;
              } catch {
                projectCount = 0;
              }
            }
            return {
              uid: u.uid,
              email: u.email || String(p.email || ""),
              displayName: u.displayName || String(p.displayName || u.email?.split("@")[0] || "Student"),
              role: isSuper ? "super_admin" : isAdm ? "admin" : "student",
              claims: {
                admin: isAdm,
                superAdmin: isSuper
              },
              disabled: Boolean(u.disabled || p.disabled),
              preferredLanguage: p.preferredLanguage === "si" ? "si" : "en",
              projectCount,
              completedLessonsCount: Array.isArray(prog.completedLessons) ? prog.completedLessons.length : 0,
              completedCoursesCount: Array.isArray(prog.completedCourses) ? prog.completedCourses.length : 0,
              totalPoints: typeof prog.totalPoints === "number" ? prog.totalPoints : 0,
              createdAt: u.metadata?.creationTime ? new Date(u.metadata.creationTime).getTime() : Date.now(),
              lastSignInTime: u.metadata?.lastSignInTime ? new Date(u.metadata.lastSignInTime).getTime() : void 0,
              learningProgress: prog
            };
          })
        );
        users.sort((a, b) => b.createdAt - a.createdAt);
        res.json({ users, scope: callerIsSuperAdmin ? "all" : "students" });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : "Failed to list users."
        });
      }
    }
  );
  app.post(
    "/api/admin/users/:uid/role",
    verifyAuth,
    requireAdminClaim(true),
    async (req, res) => {
      const ctx = deps.getContext();
      const actor = req.decodedToken;
      const targetUid = sanitizeUidParam(req.params.uid);
      const { role } = req.body;
      if (!targetUid || role !== "student" && role !== "admin" && role !== "super_admin") {
        res.status(400).json({ error: "Valid target uid and role (student|admin|super_admin) required." });
        return;
      }
      if (targetUid === actor.uid && role !== "super_admin") {
        res.status(400).json({
          error: "Super Admins cannot demote their own active Super Admin privileges here."
        });
        return;
      }
      try {
        const targetUser = await ctx.auth.getUser(targetUid);
        const existingClaims = targetUser.customClaims || {};
        const newClaims = role === "super_admin" ? { ...existingClaims, admin: true, superAdmin: true } : role === "admin" ? { ...existingClaims, admin: true, superAdmin: false } : { ...existingClaims, admin: false, superAdmin: false };
        await ctx.auth.setCustomUserClaims(targetUid, newClaims);
        await ctx.db.collection("users").doc(targetUid).set(
          {
            uid: targetUid,
            email: targetUser.email || "",
            role,
            updatedAt: FieldValue.serverTimestamp()
          },
          { merge: true }
        );
        const actionName = role === "student" ? "ADMINISTRATOR_REMOVED" : "ADMINISTRATOR_APPOINTED";
        await writeServerAuditLog(
          ctx,
          actor.uid,
          actor.email,
          actionName,
          `${targetUid} (${targetUser.email || "no-email"})`,
          `Assigned role: ${role} (admin=${newClaims.admin}, superAdmin=${newClaims.superAdmin})`
        );
        res.json({
          ok: true,
          uid: targetUid,
          role,
          claims: { admin: newClaims.admin, superAdmin: newClaims.superAdmin },
          message: "Custom claims updated. Target user must refresh their ID token (or sign in again) to receive updated privileges."
        });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : "Failed to update user role."
        });
      }
    }
  );
  app.post(
    "/api/admin/users/:uid/status",
    verifyAuth,
    requireAdminClaim(false),
    async (req, res) => {
      const ctx = deps.getContext();
      const actor = req.decodedToken;
      const targetUid = sanitizeUidParam(req.params.uid);
      const { disabled } = req.body;
      if (!targetUid || typeof disabled !== "boolean") {
        res.status(400).json({ error: "Valid target uid and boolean disabled required." });
        return;
      }
      if (targetUid === actor.uid) {
        res.status(400).json({ error: "Administrators cannot disable their own account." });
        return;
      }
      try {
        const targetUser = await ctx.auth.getUser(targetUid);
        const targetClaims = targetUser.customClaims || {};
        if ((targetClaims.admin === true || targetClaims.superAdmin === true) && actor.superAdmin !== true) {
          res.status(403).json({
            error: "Only Super Admins can disable or enable administrator accounts."
          });
          return;
        }
        await ctx.auth.updateUser(targetUid, { disabled });
        await ctx.db.collection("users").doc(targetUid).set(
          {
            uid: targetUid,
            disabled,
            updatedAt: FieldValue.serverTimestamp()
          },
          { merge: true }
        );
        await writeServerAuditLog(
          ctx,
          actor.uid,
          actor.email,
          disabled ? "USER_ACCOUNT_DISABLED" : "USER_ACCOUNT_ENABLED",
          `${targetUid} (${targetUser.email || "no-email"})`,
          `Account disabled=${disabled}`
        );
        res.json({ ok: true, uid: targetUid, disabled });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : "Failed to update account status."
        });
      }
    }
  );
  app.delete(
    "/api/admin/users/:uid",
    verifyAuth,
    requireAdminClaim(true),
    async (req, res) => {
      const ctx = deps.getContext();
      const actor = req.decodedToken;
      const targetUid = sanitizeUidParam(req.params.uid);
      if (!targetUid) {
        res.status(400).json({ error: "Target uid required." });
        return;
      }
      if (targetUid === actor.uid) {
        res.status(400).json({ error: "Super Admins cannot delete their own account." });
        return;
      }
      try {
        const targetUser = await ctx.auth.getUser(targetUid);
        await ctx.auth.deleteUser(targetUid);
        await ctx.db.recursiveDelete(ctx.db.collection("users").doc(targetUid));
        await writeServerAuditLog(
          ctx,
          actor.uid,
          actor.email,
          "USER_ACCOUNT_DELETED",
          `${targetUid} (${targetUser.email || "no-email"})`,
          "Deleted Firebase Auth user and Firestore user subtree"
        );
        res.json({ ok: true, uid: targetUid });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : "Failed to delete user account."
        });
      }
    }
  );
  app.post(
    "/api/admin/audit",
    verifyAuth,
    requireAdminClaim(false),
    async (req, res) => {
      const ctx = deps.getContext();
      const actor = req.decodedToken;
      const { action, target, details } = req.body;
      if (!action || !target) {
        res.status(400).json({ error: "action and target are required." });
        return;
      }
      await writeServerAuditLog(
        ctx,
        actor.uid,
        actor.email,
        String(action).slice(0, 80),
        String(target).slice(0, 160),
        details ? String(details).slice(0, 400) : ""
      );
      res.json({ ok: true });
    }
  );
  app.get(
    "/api/admin/audit-logs",
    verifyAuth,
    requireAdminClaim(true),
    async (_req, res) => {
      const ctx = deps.getContext();
      try {
        const snap = await ctx.db.collection("auditLogs").orderBy("timestamp", "desc").limit(200).get();
        const logs = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.timestamp?.toMillis ? data.timestamp.toMillis() : Date.now();
          return {
            id: d.id,
            actorUid: String(data.actorUid || ""),
            actorEmail: String(data.actorEmail || ""),
            action: String(data.action || ""),
            target: String(data.target || ""),
            details: String(data.details || ""),
            timestamp: ts
          };
        });
        res.json({ logs });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : "Failed to load audit logs."
        });
      }
    }
  );
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });
  return app;
}
export {
  createApiApp
};
