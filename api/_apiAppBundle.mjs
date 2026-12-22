// Generated from src/server/apiApp.ts via scripts/buildApiBundle.mjs — do not edit manually.

// src/server/apiApp.ts
import crypto2 from "node:crypto";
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
function sanitizeDiagnosticMessage(rawMessage) {
  return String(rawMessage || "").replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[redacted-key]").replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.iam\.gserviceaccount\.com/g, "[redacted-service-account]").replace(/AIza[0-9A-Za-z_-]{20,}/g, "[redacted-api-key]").slice(0, 240);
}
function normalizePrivateKey(rawKey) {
  let key = String(rawKey || "").trim();
  for (let i = 0; i < 3; i += 1) {
    if (key.includes("\\n")) {
      key = key.replace(/\\n/g, "\n");
    }
  }
  key = key.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  return key;
}
function parseFlexibleJson(rawInput) {
  let candidate = String(rawInput || "").replace(/^\uFEFF/, "").trim();
  if (!candidate) {
    return { ok: false, reason: "Empty value." };
  }
  const unwrapQuotes = (s) => {
    let out = s.trim();
    if ((out.startsWith("'") && out.endsWith("'") || out.startsWith('"') && out.endsWith('"') || out.startsWith("\u201C") && out.endsWith("\u201D")) && out.length >= 2) {
      out = out.slice(1, -1).trim();
    }
    return out;
  };
  candidate = unwrapQuotes(candidate);
  const tryParse = (str) => {
    try {
      let parsed2 = JSON.parse(str);
      if (typeof parsed2 === "string") {
        const inner = parsed2.trim();
        if (inner.startsWith("{") && inner.endsWith("}")) {
          parsed2 = JSON.parse(inner);
        }
      }
      return parsed2;
    } catch {
      return void 0;
    }
  };
  let parsed = tryParse(candidate);
  if (parsed !== void 0) return { ok: true, value: parsed };
  if (candidate.startsWith("{") && /[\r\n]/.test(candidate)) {
    const fixedNewlines = candidate.replace(/\r\n/g, "\\n").replace(/\r/g, "\\n").replace(/\n/g, "\\n");
    parsed = tryParse(fixedNewlines);
    if (parsed !== void 0) return { ok: true, value: parsed };
    const keyFixed = candidate.replace(
      /("private_key"\s*:\s*")([\s\S]*?)(")/,
      (_m, p1, body, p3) => `${p1}${body.replace(/\r\n/g, "\\n").replace(/\r/g, "\\n").replace(/\n/g, "\\n")}${p3}`
    );
    parsed = tryParse(keyFixed);
    if (parsed !== void 0) return { ok: true, value: parsed };
  }
  if (candidate.includes('\\"type\\"') || candidate.includes('\\"project_id\\"')) {
    const unescaped = candidate.replace(/\\"/g, '"').replace(/\\\\n/g, "\\n");
    parsed = tryParse(unescaped);
    if (parsed !== void 0) return { ok: true, value: parsed };
  }
  if (!candidate.startsWith("{") && /^[A-Za-z0-9+/=\s_-]+$/.test(candidate) && candidate.length > 60) {
    try {
      const normalizedB64 = candidate.replace(/-/g, "+").replace(/_/g, "/").replace(/\s+/g, "");
      const decoded = Buffer.from(normalizedB64, "base64").toString("utf8").replace(/^\uFEFF/, "").trim();
      if (decoded.startsWith("{")) {
        parsed = tryParse(decoded);
        if (parsed !== void 0) return { ok: true, value: parsed };
      }
    } catch {
    }
  }
  return {
    ok: false,
    reason: "FIREBASE_SERVICE_ACCOUNT_JSON could not be parsed as valid JSON (or Base64-encoded JSON). Check quotes and private_key newline escaping."
  };
}
function parseAndValidateServiceAccountJson(rawInput) {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) {
    return {
      ok: false,
      code: "missing-env",
      message: "FIREBASE_SERVICE_ACCOUNT_JSON is empty or not set."
    };
  }
  const parsedResult = parseFlexibleJson(trimmed);
  if (!parsedResult.ok) {
    return {
      ok: false,
      code: "invalid-json",
      message: parsedResult.reason
    };
  }
  const parsed = parsedResult.value;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      ok: false,
      code: "invalid-service-account",
      message: "Service account JSON must be a JSON object."
    };
  }
  const obj = parsed;
  const type = typeof obj.type === "string" ? obj.type.trim() : "";
  const projectId = typeof obj.project_id === "string" ? obj.project_id.trim() : typeof obj.projectId === "string" ? obj.projectId.trim() : "";
  const clientEmail = typeof obj.client_email === "string" ? obj.client_email.trim() : typeof obj.clientEmail === "string" ? obj.clientEmail.trim() : "";
  const rawPrivateKey = typeof obj.private_key === "string" ? obj.private_key : typeof obj.privateKey === "string" ? obj.privateKey : "";
  const privateKey = normalizePrivateKey(rawPrivateKey);
  if (type && type !== "service_account") {
    return {
      ok: false,
      code: "invalid-service-account",
      message: `Unexpected credential type "${sanitizeDiagnosticMessage(type)}" (expected "service_account").`
    };
  }
  if (!projectId || !clientEmail || !clientEmail.includes("@") || !privateKey) {
    return {
      ok: false,
      code: "invalid-service-account",
      message: "Service account JSON is missing required fields (project_id, client_email, or private_key)."
    };
  }
  if (!privateKey.includes("BEGIN PRIVATE KEY") && !privateKey.includes("BEGIN RSA PRIVATE KEY")) {
    return {
      ok: false,
      code: "invalid-private-key",
      message: "Service account private_key is malformed (missing PEM BEGIN/END PRIVATE KEY header). Ensure \\n escapes are preserved."
    };
  }
  if (!privateKey.includes("END PRIVATE KEY") && !privateKey.includes("END RSA PRIVATE KEY")) {
    return {
      ok: false,
      code: "invalid-private-key",
      message: "Service account private_key appears truncated (missing PEM END PRIVATE KEY footer)."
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
function getEnvCredentialSignature() {
  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() || "";
  if (inlineJson) {
    return {
      source: "inline-json",
      signature: `inline:${inlineJson.length}:${inlineJson.slice(0, 12)}:${inlineJson.slice(-12)}`
    };
  }
  const filePath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim() || process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim() || "";
  if (filePath) {
    return {
      source: "file-path",
      signature: `file:${filePath}`
    };
  }
  return { source: "none", signature: "none" };
}
function loadServiceAccountFromEnv() {
  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (inlineJson) {
    const result = parseAndValidateServiceAccountJson(inlineJson);
    if (!result.ok) {
      console.error(`[PrasaTek Admin SDK] Configuration error (${result.code}): ${result.message}`);
    }
    return { result, source: "inline-json" };
  }
  const candidatePath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim() || process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (candidatePath) {
    const resolved = path.resolve(candidatePath);
    if (!fs.existsSync(resolved)) {
      const msg = "Configured service account file path does not exist on server.";
      console.error(`[PrasaTek Admin SDK] ${msg}`);
      return {
        result: { ok: false, code: "missing-env", message: msg },
        source: "file-path"
      };
    }
    try {
      const raw = fs.readFileSync(resolved, "utf8");
      const result = parseAndValidateServiceAccountJson(raw);
      if (!result.ok) {
        console.error(
          `[PrasaTek Admin SDK] Service account file validation error (${result.code}): ${result.message}`
        );
      }
      return { result, source: "file-path" };
    } catch {
      const msg = "Failed to read server service account file.";
      console.error(`[PrasaTek Admin SDK] ${msg}`);
      return {
        result: { ok: false, code: "invalid-json", message: msg },
        source: "file-path"
      };
    }
  }
  return {
    result: {
      ok: false,
      code: "missing-env",
      message: "Server environment variable FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_SERVICE_ACCOUNT_PATH) is not set in this deployment environment."
    },
    source: "none"
  };
}
var cachedContext = null;
var lastAttemptSignature = "";
var cachedDiagnostic = {
  configured: false,
  credentialsConfigured: false,
  credentialSource: "none",
  code: "missing-env",
  message: "Firebase Admin SDK has not been initialized yet.",
  projectId: EXPECTED_FIREBASE_PROJECT_ID
};
function getFirebaseAdminContext() {
  const { source, signature } = getEnvCredentialSignature();
  if (cachedContext && signature === lastAttemptSignature) {
    return cachedContext;
  }
  lastAttemptSignature = signature;
  try {
    if (getApps().length > 0) {
      const existingApp = getApp();
      const existingProjectId = existingApp.options.projectId || EXPECTED_FIREBASE_PROJECT_ID;
      if (existingProjectId !== EXPECTED_FIREBASE_PROJECT_ID) {
        cachedDiagnostic = {
          configured: false,
          credentialsConfigured: source !== "none",
          credentialSource: source,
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
        projectId: existingProjectId,
        credentialSource: source
      };
      cachedDiagnostic = {
        configured: true,
        credentialsConfigured: source !== "none",
        credentialSource: source,
        code: "ready",
        message: "Firebase Admin SDK initialized (singleton reused).",
        projectId: existingProjectId
      };
      return cachedContext;
    }
    const { result: validation, source: loadedSource } = loadServiceAccountFromEnv();
    if (!validation.ok) {
      cachedDiagnostic = {
        configured: false,
        credentialsConfigured: loadedSource !== "none",
        credentialSource: loadedSource,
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
      projectId: EXPECTED_FIREBASE_PROJECT_ID,
      credentialSource: loadedSource
    };
    cachedDiagnostic = {
      configured: true,
      credentialsConfigured: true,
      credentialSource: loadedSource,
      code: "ready",
      message: "Firebase Admin SDK initialized cleanly.",
      projectId: EXPECTED_FIREBASE_PROJECT_ID
    };
    return cachedContext;
  } catch (err) {
    const safeMsg = sanitizeDiagnosticMessage(
      err instanceof Error ? err.message : "Firebase Admin SDK initialization failed."
    );
    console.error("[PrasaTek Admin SDK] Initialization failed:", safeMsg);
    cachedDiagnostic = {
      configured: false,
      credentialsConfigured: source !== "none",
      credentialSource: source,
      code: "init-failed",
      message: `Firebase Admin SDK failed to initialize: ${safeMsg}`,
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
async function probeAdminSdkHealth(ctx, diag, runtimeLabel) {
  const environment = process.env.VERCEL_ENV || process.env.NODE_ENV || "unknown";
  const nodeVersion = process.version;
  if (!ctx) {
    return {
      status: diag.code === "missing-env" ? "unconfigured" : "init-failed",
      ok: true,
      service: "PrasaTek NetLab Admin & Assessment API",
      adminSdkInitialized: false,
      adminSdkConfigured: false,
      credentialsConfigured: diag.credentialsConfigured,
      credentialSource: diag.credentialSource,
      authVerificationAvailable: false,
      firestoreAvailable: false,
      diagnosticCode: diag.code,
      diagnosticMessage: diag.message,
      projectId: diag.projectId || EXPECTED_FIREBASE_PROJECT_ID,
      environment,
      runtime: runtimeLabel,
      nodeVersion
    };
  }
  let authOk = false;
  let firestoreOk = false;
  let authErr = "";
  let fsErr = "";
  const withTimeout = async (promise, ms, label) => {
    let timer;
    try {
      return await Promise.race([
        promise,
        new Promise((_resolve, reject) => {
          timer = setTimeout(() => reject(new Error(`${label} probe timed out after ${ms}ms`)), ms);
        })
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  await Promise.all([
    withTimeout(ctx.auth.listUsers(1), 5e3, "Auth").then(() => {
      authOk = true;
    }).catch((err) => {
      authErr = sanitizeDiagnosticMessage(err instanceof Error ? err.message : "Auth check failed.");
    }),
    withTimeout(ctx.db.collection("system").doc("settings").get(), 5e3, "Firestore").then(() => {
      firestoreOk = true;
    }).catch((err) => {
      fsErr = sanitizeDiagnosticMessage(
        err instanceof Error ? err.message : "Firestore check failed."
      );
    })
  ]);
  let code = "ready";
  let status = "ok";
  let message = "Firebase Admin SDK connected and verified with Auth & Firestore.";
  if (!authOk && !firestoreOk) {
    code = "auth-verification-failed";
    status = "degraded";
    message = `Admin SDK initialized, but Auth (${authErr}) and Firestore (${fsErr}) probes failed.`;
  } else if (!authOk) {
    code = "auth-verification-failed";
    status = "degraded";
    message = `Admin SDK initialized, but Auth probe failed: ${authErr}`;
  } else if (!firestoreOk) {
    code = "firestore-unreachable";
    status = "degraded";
    message = `Admin SDK initialized, but Firestore probe failed: ${fsErr}`;
  }
  return {
    status,
    ok: true,
    service: "PrasaTek NetLab Admin & Assessment API",
    adminSdkInitialized: true,
    adminSdkConfigured: authOk && firestoreOk,
    credentialsConfigured: true,
    credentialSource: ctx.credentialSource || diag.credentialSource,
    authVerificationAvailable: authOk,
    firestoreAvailable: firestoreOk,
    diagnosticCode: code,
    diagnosticMessage: message,
    projectId: ctx.projectId || EXPECTED_FIREBASE_PROJECT_ID,
    environment,
    runtime: runtimeLabel,
    nodeVersion
  };
}

// src/server/emailTemplates.ts
var NETLAB_SENDER_NAME = "PrasaTek NetLab";
var NETLAB_SENDER_EMAIL = "prasateksystemsolutions8591@gmail.com";
function escapeHtml(raw) {
  return String(raw || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function buildOtpEmail(params) {
  const { purpose, otp, recipientName, expiresInMinutes = 5, lang = "en" } = params;
  const safeOtp = escapeHtml(otp);
  const spacedOtp = safeOtp.split("").join(" ");
  const safeName = escapeHtml((recipientName || "").trim() || "Network Learner");
  const isRegister = purpose === "register";
  const subject = isRegister ? "Verify Your PrasaTek NetLab Account" : "Reset Your PrasaTek NetLab Password";
  const heading = isRegister ? lang === "si" ? "\u0D94\u0DB6\u0D9C\u0DDA PrasaTek NetLab \u0D9C\u0DD2\u0DAB\u0DD4\u0DB8 \u0DC3\u0DAD\u0DCA\u200D\u0DBA\u0DCF\u0DB4\u0DB1\u0DBA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1" : "Verify Your Email Address" : lang === "si" ? "\u0D94\u0DB6\u0D9C\u0DDA PrasaTek NetLab \u0DB8\u0DD4\u0DBB\u0DB4\u0DAF\u0DBA \u0DB1\u0DD0\u0DC0\u0DAD \u0DC3\u0D9A\u0DC3\u0DB1\u0DCA\u0DB1" : "Password Reset Verification";
  const intro = isRegister ? lang === "si" ? `\u0D86\u0DBA\u0DD4\u0DB6\u0DDD\u0DC0\u0DB1\u0DCA ${safeName}, PrasaTek NetLab \u0DC4\u0DD2 \u0DBD\u0DD2\u0DBA\u0DCF\u0DB4\u0DAF\u0DD2\u0D82\u0DA0\u0DD2 \u0DC0\u0DD3\u0DB8\u0DA7 \u0DC3\u0DCA\u0DAD\u0DD6\u0DAD\u0DD2\u0DBA\u0DD2. \u0D94\u0DB6\u0D9C\u0DDA \u0D9C\u0DD2\u0DAB\u0DD4\u0DB8 \u0DC3\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 \u0DC3\u0DB3\u0DC4\u0DCF \u0DB4\u0DC4\u0DAD \u0D89\u0DBD\u0D9A\u0DCA\u0D9A\u0DB8\u0DCA 6 \u0D9A \u0DC3\u0DAD\u0DCA\u200D\u0DBA\u0DCF\u0DB4\u0DB1 \u0D9A\u0DDA\u0DAD\u0DBA \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.` : `Hello ${safeName}, thank you for registering with PrasaTek NetLab. Enter the 6-digit verification code below to verify your email address and activate your student account.` : lang === "si" ? `\u0D86\u0DBA\u0DD4\u0DB6\u0DDD\u0DC0\u0DB1\u0DCA ${safeName}, \u0D94\u0DB6\u0D9C\u0DDA PrasaTek NetLab \u0D9C\u0DD2\u0DAB\u0DD4\u0DB8\u0DDA \u0DB8\u0DD4\u0DBB\u0DB4\u0DAF\u0DBA \u0DB1\u0DD0\u0DC0\u0DAD \u0DC3\u0DD0\u0D9A\u0DC3\u0DD3\u0DB8 \u0DC3\u0DB3\u0DC4\u0DCF \u0D89\u0DBD\u0DCA\u0DBD\u0DD3\u0DB8\u0D9A\u0DCA \u0D85\u0DB4\u0DA7 \u0DBD\u0DD0\u0DB6\u0DD3 \u0D87\u0DAD. \u0D89\u0DAF\u0DD2\u0DBB\u0DD2\u0DBA\u0DA7 \u0DBA\u0DCF\u0DB8\u0DA7 \u0DB4\u0DC4\u0DAD \u0D89\u0DBD\u0D9A\u0DCA\u0D9A\u0DB8\u0DCA 6 \u0D9A \u0D9A\u0DDA\u0DAD\u0DBA \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD\u0DCF \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.` : `Hello ${safeName}, we received a request to reset the password for your PrasaTek NetLab account. Enter the 6-digit verification code below to continue.`;
  const expiryNotice = lang === "si" ? `\u0DB8\u0DD9\u0DB8 \u0D9A\u0DDA\u0DAD\u0DBA \u0DB8\u0DD2\u0DB1\u0DD2\u0DAD\u0DCA\u0DAD\u0DD4 ${expiresInMinutes} \u0D9A\u0DD2\u0DB1\u0DCA \u0D9A\u0DBD\u0DCA \u0D89\u0D9A\u0DD4\u0DAD\u0DCA \u0DC0\u0DDA. \u0D91\u0D9A\u0DCA \u0DC0\u0DBB\u0D9A\u0DCA \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD\u0DCF \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.` : `This code expires in ${expiresInMinutes} minutes and can only be used once.`;
  const securityWarning = lang === "si" ? "\u0D86\u0DBB\u0D9A\u0DCA\u0DC2\u0D9A \u0D85\u0DC0\u0DC0\u0DCF\u0DAF\u0DBA: \u0DB8\u0DD9\u0DB8 \u0D9A\u0DDA\u0DAD\u0DBA \u0D9A\u0DD2\u0DC3\u0DD2\u0DC0\u0DD9\u0D9A\u0DD4 \u0DC3\u0DB8\u0D9F \u0DB6\u0DD9\u0DAF\u0DCF \u0DB1\u0DDC\u0D9C\u0DB1\u0DCA\u0DB1. PrasaTek System Solutions \u0D9A\u0DD2\u0DC3\u0DD2 \u0DC0\u0DD2\u0DA7\u0DD9\u0D9A \u0DAF\u0DD4\u0DBB\u0D9A\u0DAE\u0DB1\u0DBA\u0DD9\u0DB1\u0DCA \u0DC4\u0DDD \u0DB4\u0DAB\u0DD2\u0DC0\u0DD2\u0DA9\u0DBA\u0D9A\u0DD2\u0DB1\u0DCA \u0D94\u0DB6\u0D9C\u0DDA OTP \u0D9A\u0DDA\u0DAD\u0DBA \u0D89\u0DBD\u0DCA\u0DBD\u0DCF \u0DB1\u0DDC\u0DC3\u0DD2\u0DA7\u0DD3. \u0D94\u0DB6 \u0DB8\u0DD9\u0DB8 \u0D89\u0DBD\u0DCA\u0DBD\u0DD3\u0DB8 \u0DC3\u0DD2\u0DAF\u0DD4 \u0DB1\u0DDC\u0D9A\u0DC5\u0DDA \u0DB1\u0DB8\u0DCA, \u0DB8\u0DD9\u0DB8 \u0D8A\u0DB8\u0DDA\u0DBD\u0DCA \u0DB4\u0DAB\u0DD2\u0DC0\u0DD2\u0DA9\u0DBA \u0DB1\u0DDC\u0DC3\u0DBD\u0D9A\u0DCF \u0DC4\u0DBB\u0DD2\u0DB1\u0DCA\u0DB1." : "Security Warning: Never share this code with anyone. PrasaTek System Solutions will never ask for your verification code. If you did not request this email, you can safely ignore it \u2014 your account remains secure.";
  const actionLabel = isRegister ? "ACCOUNT VERIFICATION CODE" : "PASSWORD RESET CODE";
  const textBody = [
    "PrasaTek NetLab \u2014 PrasaTek System Solutions",
    "==========================================",
    "",
    isRegister ? "Verify Your PrasaTek NetLab Account" : "Reset Your PrasaTek NetLab Password",
    "",
    isRegister ? `Hello ${recipientName?.trim() || "Network Learner"},` : `Hello ${recipientName?.trim() || "Network Learner"},`,
    "",
    isRegister ? "Enter the 6-digit verification code below to verify your email and finish creating your account:" : "Enter the 6-digit verification code below to verify your request and reset your password:",
    "",
    `    ${otp}`,
    "",
    `Expiration: This code expires in ${expiresInMinutes} minutes and is valid for one-time use only.`,
    "",
    "Security Warning: Never share this verification code with anyone. If you did not request this, please ignore this message.",
    "",
    "---",
    "PrasaTek NetLab | https://netlab.prasatek.lk",
    `Sent by ${NETLAB_SENDER_NAME} (${NETLAB_SENDER_EMAIL})`
  ].join("\n");
  const htmlBody = `<!DOCTYPE html>
<html lang="${lang === "si" ? "si" : "en"}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#0f172a;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;background-color:#1e293b;border:1px solid #334155;border-radius:16px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:28px 32px 20px 32px;background-color:#0b1220;border-bottom:1px solid #334155;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td>
                    <span style="display:inline-block;padding:6px 12px;border-radius:8px;background-color:#0284c7;color:#ffffff;font-weight:700;font-size:14px;letter-spacing:0.5px;">PrasaTek NetLab</span>
                    <div style="margin-top:8px;font-size:12px;color:#94a3b8;letter-spacing:0.3px;">PrasaTek System Solutions &bull; Network &amp; CCTV Simulation Platform</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;font-weight:700;color:#f8fafc;">${heading}</h1>
              <p style="margin:0 0 24px 0;font-size:14px;line-height:1.65;color:#cbd5e1;">${intro}</p>

              <!-- OTP Box -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 20px 0;">
                <tr>
                  <td align="center" style="background-color:#0f172a;border:2px solid #0ea5e9;border-radius:12px;padding:22px 16px;">
                    <div style="font-size:11px;font-weight:600;letter-spacing:1.8px;color:#38bdf8;margin-bottom:10px;">${actionLabel}</div>
                    <div style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:36px;font-weight:800;letter-spacing:8px;color:#f8fafc;line-height:1.1;">${spacedOtp}</div>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 20px 0;font-size:13px;line-height:1.5;color:#7dd3fc;text-align:center;font-weight:600;">
                &#9201; ${escapeHtml(expiryNotice)}
              </p>

              <!-- Security Warning -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td style="background-color:#172033;border-left:4px solid #f59e0b;border-radius:6px;padding:14px 16px;">
                    <p style="margin:0;font-size:12px;line-height:1.55;color:#fde68a;">${escapeHtml(securityWarning)}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 32px;background-color:#0b1220;border-top:1px solid #334155;font-size:11px;line-height:1.6;color:#64748b;text-align:center;">
              <div>Sent automatically by <strong style="color:#94a3b8;">${NETLAB_SENDER_NAME}</strong> (${NETLAB_SENDER_EMAIL})</div>
              <div style="margin-top:4px;">
                <a href="https://netlab.prasatek.lk" style="color:#38bdf8;text-decoration:none;">https://netlab.prasatek.lk</a>
                &nbsp;&bull;&nbsp; &copy; ${(/* @__PURE__ */ new Date()).getUTCFullYear()} PrasaTek System Solutions
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  return {
    subject,
    htmlBody,
    textBody,
    senderName: NETLAB_SENDER_NAME,
    senderEmail: NETLAB_SENDER_EMAIL
  };
}

// src/server/emailService.ts
function validateAppsScriptUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) {
    return { ok: false, message: "GOOGLE_APPS_SCRIPT_URL is not configured." };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, message: "GOOGLE_APPS_SCRIPT_URL is not a valid URL." };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, message: "GOOGLE_APPS_SCRIPT_URL must use HTTPS." };
  }
  const host = parsed.hostname.toLowerCase();
  const isPrivateHost = host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "0.0.0.0" || host === "169.254.169.254" || host.startsWith("10.") || host.startsWith("192.168.") || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);
  if (isPrivateHost) {
    return {
      ok: false,
      message: "GOOGLE_APPS_SCRIPT_URL must point to a public Google Apps Script Web App host."
    };
  }
  if (host !== "script.google.com" && host !== "script.googleusercontent.com") {
    return {
      ok: false,
      message: "GOOGLE_APPS_SCRIPT_URL must use a script.google.com Web App deployment URL."
    };
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, "");
  if (cleanPath.endsWith("/dev")) {
    return {
      ok: false,
      message: "GOOGLE_APPS_SCRIPT_URL ends with /dev. Use the deployed Web App URL ending with /exec."
    };
  }
  if (host === "script.google.com" && !cleanPath.endsWith("/exec")) {
    return {
      ok: false,
      message: "GOOGLE_APPS_SCRIPT_URL must be the deployed Web App URL ending with /exec."
    };
  }
  return { ok: true, url: parsed.toString(), endsWithExec: cleanPath.endsWith("/exec") };
}
function buildAppsScriptPayload(params) {
  return {
    secret: params.secret,
    to: params.to,
    subject: params.subject,
    htmlBody: params.htmlBody,
    textBody: params.textBody,
    purpose: params.purpose,
    senderName: NETLAB_SENDER_NAME,
    replyTo: NETLAB_SENDER_EMAIL
  };
}
function parseAppsScriptResponse(httpStatus, rawText) {
  const trimmed = String(rawText || "").trim();
  if (trimmed.startsWith("<")) {
    return {
      ok: false,
      code: "email-delivery-failed",
      httpStatus,
      message: 'Email gateway returned HTML instead of JSON. Confirm Apps Script Web App is deployed with "Who has access: Anyone" and the URL ends with /exec.'
    };
  }
  let parsed = null;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    parsed = null;
  }
  if (httpStatus < 200 || httpStatus >= 300) {
    const errText = typeof parsed?.error === "string" ? parsed.error : typeof parsed?.message === "string" ? parsed.message : `Email delivery gateway returned HTTP ${httpStatus}.`;
    return {
      ok: false,
      code: "email-delivery-failed",
      httpStatus,
      message: sanitizeDiagnosticMessage(errText)
    };
  }
  const confirmed = parsed !== null && (parsed.ok === true || parsed.success === true || parsed.status === "sent" || parsed.status === "success");
  if (!confirmed) {
    const errText = typeof parsed?.error === "string" ? parsed.error : typeof parsed?.message === "string" ? parsed.message : "Email delivery gateway did not confirm successful delivery.";
    return {
      ok: false,
      code: "email-delivery-failed",
      httpStatus,
      message: sanitizeDiagnosticMessage(errText)
    };
  }
  return { ok: true, status: "sent", httpStatus };
}
function getEmailServiceDiagnostics() {
  const url = process.env.GOOGLE_APPS_SCRIPT_URL?.trim() || "";
  const secret = process.env.GOOGLE_APPS_SCRIPT_SHARED_SECRET?.trim() || "";
  const check = validateAppsScriptUrl(url);
  return {
    configured: Boolean(check.ok && secret),
    hasUrl: Boolean(url),
    hasSharedSecret: Boolean(secret),
    urlValid: check.ok,
    urlEndsWithExec: check.ok ? check.endsWithExec : false
  };
}
async function sendOtpEmailViaAppsScript(req) {
  const rid = req.requestId || "no-rid";
  const rawUrl = process.env.GOOGLE_APPS_SCRIPT_URL?.trim() || "";
  const sharedSecret = process.env.GOOGLE_APPS_SCRIPT_SHARED_SECRET?.trim() || "";
  if (!rawUrl || !sharedSecret) {
    console.error(`[OTP:${rid}] email-service-unconfigured (hasUrl=${Boolean(rawUrl)}, hasSecret=${Boolean(sharedSecret)})`);
    return {
      ok: false,
      code: "email-service-unconfigured",
      message: "Email delivery service is not configured on the server. Set GOOGLE_APPS_SCRIPT_URL and GOOGLE_APPS_SCRIPT_SHARED_SECRET."
    };
  }
  const urlCheck = validateAppsScriptUrl(rawUrl);
  if (!urlCheck.ok) {
    console.error(`[OTP:${rid}] invalid-email-endpoint: ${urlCheck.message}`);
    return {
      ok: false,
      code: "invalid-email-endpoint",
      message: urlCheck.message
    };
  }
  const rendered = buildOtpEmail({
    purpose: req.purpose,
    otp: req.otp,
    recipientName: req.recipientName,
    expiresInMinutes: req.expiresInMinutes ?? 5,
    lang: req.lang ?? "en"
  });
  const payload = buildAppsScriptPayload({
    secret: sharedSecret,
    to: req.to,
    purpose: req.purpose,
    subject: rendered.subject,
    htmlBody: rendered.htmlBody,
    textBody: rendered.textBody
  });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15e3);
  console.log(`[OTP:${rid}] Stage 5: Apps Script request started (purpose=${req.purpose}, endsWithExec=${urlCheck.endsWithExec})`);
  try {
    const response = await fetch(urlCheck.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      // Google Apps Script Web Apps return 302 -> script.googleusercontent.com/macros/echo
      redirect: "follow",
      signal: controller.signal,
      body: JSON.stringify(payload)
    });
    const rawText = await response.text();
    console.log(`[OTP:${rid}] Stage 6: Apps Script response received (httpStatus=${response.status}, isHtml=${rawText.trimStart().startsWith("<")}, bytes=${rawText.length})`);
    const result = parseAppsScriptResponse(response.status, rawText);
    if (result.ok) {
      console.log(`[OTP:${rid}] Stage 7: Email delivery request accepted`);
    } else {
      console.error(`[OTP:${rid}] Stage 7 FAILED: code=${result.code}, msg=${result.message}`);
    }
    return result;
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    console.error(`[OTP:${rid}] Stage 6 FAILED: ${isAbort ? "timeout-15s" : sanitizeDiagnosticMessage(err instanceof Error ? err.message : "fetch-error")}`);
    return {
      ok: false,
      code: "apps-script-unreachable",
      message: isAbort ? "Email delivery service timed out. Please try again in a moment." : "Could not reach the email delivery service. Please try again later."
    };
  } finally {
    clearTimeout(timeout);
  }
}

// src/server/otpService.ts
import crypto from "node:crypto";
var OTP_TTL_MS = 5 * 60 * 1e3;
var OTP_RESEND_COOLDOWN_MS = 60 * 1e3;
var OTP_MAX_ATTEMPTS = 5;
var OTP_MAX_SENDS_PER_HOUR_EMAIL = 5;
var OTP_MAX_SENDS_PER_HOUR_IP = 15;
var ONE_HOUR_MS = 60 * 60 * 1e3;
var RESET_GRANT_TTL_MS = 10 * 60 * 1e3;
var REG_RETRY_TOKEN_TTL_MS = 10 * 60 * 1e3;
var COLLECTION_OTP_CHALLENGES = "otpChallenges";
var COLLECTION_OTP_RATE_LIMITS = "otpRateLimits";
var COLLECTION_RESET_GRANTS = "passwordResetGrants";
function normalizeEmailAddress(raw) {
  return String(raw ?? "").trim().toLowerCase();
}
function isValidEmailAddress(email) {
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
function isValidOtpCode(raw) {
  return typeof raw === "string" && /^\d{6}$/.test(raw.trim());
}
function validatePasswordStrength(password) {
  const pwd = typeof password === "string" ? password : "";
  if (pwd.length < 8) {
    return { ok: false, message: "Password must be at least 8 characters long." };
  }
  if (pwd.length > 128) {
    return { ok: false, message: "Password must be 128 characters or fewer." };
  }
  const hasLetter = /[A-Za-z]/.test(pwd);
  const hasNumber = /\d/.test(pwd);
  if (!hasLetter || !hasNumber) {
    return { ok: false, message: "Password must include both letters and numbers." };
  }
  return { ok: true, value: pwd };
}
function getConfiguredOtpHashSecret() {
  const secret = process.env.OTP_HASH_SECRET?.trim() || "";
  if (secret.length < 16) {
    return null;
  }
  return secret;
}
function generateSixDigitOtp() {
  return crypto.randomInt(1e5, 1e6).toString();
}
function generateOpaqueToken() {
  return crypto.randomBytes(32).toString("hex");
}
function sha256Hex(input) {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}
function hashEmailId(emailNormalized) {
  return sha256Hex(`email:${emailNormalized}`);
}
function challengeDocId(purpose, emailNormalized) {
  return sha256Hex(`${purpose}:${emailNormalized}`);
}
function rateLimitEmailDocId(emailNormalized) {
  return `em_${sha256Hex(emailNormalized).slice(0, 40)}`;
}
function rateLimitIpDocId(ipAddress) {
  return `ip_${sha256Hex(ipAddress || "unknown").slice(0, 40)}`;
}
function hashOtpValue(secret, purpose, emailNormalized, otp) {
  return crypto.createHmac("sha256", secret).update(`${purpose}:${emailNormalized}:${otp.trim()}`, "utf8").digest("hex");
}
function hashTokenValue(secret, purpose, token) {
  return crypto.createHmac("sha256", secret).update(`${purpose}:${token.trim()}`, "utf8").digest("hex");
}
function timingSafeHexEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length || a.length === 0) return false;
  try {
    const bufA = Buffer.from(a, "hex");
    const bufB = Buffer.from(b, "hex");
    if (bufA.length !== bufB.length || bufA.length === 0) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}
function extractClientIp(headers, fallbackIp) {
  const fwd = headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim().slice(0, 64);
  }
  if (Array.isArray(fwd) && fwd[0]) {
    return String(fwd[0]).split(",")[0].trim().slice(0, 64);
  }
  return String(fallbackIp || "unknown").trim().slice(0, 64);
}
function evaluateRateLimit(existingSends, nowMs, options) {
  const arr = Array.isArray(existingSends) ? existingSends.filter((ts) => typeof ts === "number" && Number.isFinite(ts) && nowMs - ts < ONE_HOUR_MS) : [];
  arr.sort((a, b) => a - b);
  if (options.cooldownMs > 0 && arr.length > 0) {
    const elapsed = nowMs - arr[arr.length - 1];
    if (elapsed < options.cooldownMs) {
      const waitSec = Math.max(1, Math.ceil((options.cooldownMs - elapsed) / 1e3));
      return {
        allowed: false,
        code: "cooldown-active",
        retryAfterSeconds: waitSec,
        message: `Please wait ${waitSec} seconds before requesting another verification code.`
      };
    }
  }
  if (arr.length >= options.maxPerHour) {
    const oldest = arr[0];
    const waitSec = Math.max(1, Math.ceil((ONE_HOUR_MS - (nowMs - oldest)) / 1e3));
    return {
      allowed: false,
      code: "rate-limited",
      retryAfterSeconds: waitSec,
      message: "Maximum verification code requests reached for this hour. Please try again later."
    };
  }
  return { allowed: true, nextSends: [...arr, nowMs] };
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
    runtimeLabel: customDeps?.runtimeLabel || (process.env.VERCEL ? "vercel-serverless" : "node-express"),
    emailSender: customDeps?.emailSender || sendOtpEmailViaAppsScript,
    getOtpSecret: customDeps?.getOtpSecret || getConfiguredOtpHashSecret,
    now: customDeps?.now || (() => Date.now())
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
    const emailDiag = getEmailServiceDiagnostics();
    const otpSecretConfigured = Boolean(deps.getOtpSecret?.());
    res.json({
      ok: true,
      status: diag.configured ? "ok" : diag.code === "missing-env" ? "unconfigured" : "init-failed",
      service: "PrasaTek NetLab Admin & Assessment API",
      adminSdkInitialized: diag.configured,
      adminSdkConfigured: diag.configured,
      credentialsConfigured: diag.credentialsConfigured ?? diag.configured,
      credentialSource: diag.credentialSource ?? (diag.configured ? "inline-json" : "none"),
      emailOtpConfigured: Boolean(diag.configured && emailDiag.configured && otpSecretConfigured),
      emailGatewayConfigured: emailDiag.configured,
      appsScriptUrlValid: emailDiag.urlValid,
      appsScriptUrlEndsWithExec: emailDiag.urlEndsWithExec,
      otpSecretConfigured,
      diagnosticCode: diag.code,
      diagnosticMessage: diag.message,
      projectId: diag.projectId || EXPECTED_FIREBASE_PROJECT_ID,
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "unknown",
      runtime: deps.runtimeLabel,
      nodeVersion: process.version
    });
  });
  app.get("/api/admin/health", async (_req, res) => {
    try {
      const ctx = deps.getContext();
      const diag = deps.getDiagnostics();
      const report = await probeAdminSdkHealth(
        ctx,
        diag,
        deps.runtimeLabel || (process.env.VERCEL ? "vercel-serverless" : "node-express")
      );
      res.status(200).json(report);
    } catch (err) {
      res.status(200).json({
        status: "init-failed",
        ok: true,
        service: "PrasaTek NetLab Admin & Assessment API",
        adminSdkInitialized: false,
        adminSdkConfigured: false,
        credentialsConfigured: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()),
        credentialSource: process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() ? "inline-json" : "none",
        authVerificationAvailable: false,
        firestoreAvailable: false,
        diagnosticCode: "init-failed",
        diagnosticMessage: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : "Admin health probe failed."
        ),
        projectId: EXPECTED_FIREBASE_PROJECT_ID,
        environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "unknown",
        runtime: deps.runtimeLabel || "node-express",
        nodeVersion: process.version
      });
    }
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
  function requireOtpBackend(res) {
    const ctx = deps.getContext();
    if (!ctx) {
      const diag = deps.getDiagnostics();
      res.status(503).json({
        ok: false,
        code: "admin-sdk-unconfigured",
        error: "Server authentication service is not configured. Please ensure FIREBASE_SERVICE_ACCOUNT_JSON is set.",
        diagnosticCode: diag.code
      });
      return null;
    }
    const secret = deps.getOtpSecret?.() || null;
    if (!secret) {
      res.status(503).json({
        ok: false,
        code: "otp-secret-unconfigured",
        error: "Verification code security secret is not configured on the server. Set OTP_HASH_SECRET (16+ characters)."
      });
      return null;
    }
    return { ctx, secret };
  }
  function isUserNotFoundError(err) {
    if (!err || typeof err !== "object") return false;
    const code = String(err.code || "");
    return code === "auth/user-not-found";
  }
  function isEmailAlreadyExistsError(err) {
    if (!err || typeof err !== "object") return false;
    const code = String(err.code || "");
    return code === "auth/email-already-exists";
  }
  function newRequestId() {
    return crypto2.randomBytes(4).toString("hex");
  }
  async function withServerTimeout(promise, ms, label) {
    let timer;
    try {
      return await Promise.race([
        promise,
        new Promise((_resolve, reject) => {
          timer = setTimeout(() => {
            reject(Object.assign(new Error(`${label} timed out after ${ms}ms.`), { code: "server-timeout" }));
          }, ms);
        })
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  async function reserveRateLimits(ctx, emailNormalized, clientIp, nowMs) {
    const emailRef = ctx.db.collection(COLLECTION_OTP_RATE_LIMITS).doc(rateLimitEmailDocId(emailNormalized));
    const ipRef = ctx.db.collection(COLLECTION_OTP_RATE_LIMITS).doc(rateLimitIpDocId(clientIp));
    const result = await ctx.db.runTransaction(async (tx) => {
      const [emailSnap, ipSnap] = await Promise.all([tx.get(emailRef), tx.get(ipRef)]);
      const emailCheck = evaluateRateLimit(emailSnap.exists ? emailSnap.data()?.sends : [], nowMs, {
        maxPerHour: OTP_MAX_SENDS_PER_HOUR_EMAIL,
        cooldownMs: OTP_RESEND_COOLDOWN_MS
      });
      if (!emailCheck.allowed) {
        return emailCheck;
      }
      const ipCheck = evaluateRateLimit(ipSnap.exists ? ipSnap.data()?.sends : [], nowMs, {
        maxPerHour: OTP_MAX_SENDS_PER_HOUR_IP,
        cooldownMs: 0
      });
      if (!ipCheck.allowed) {
        return ipCheck;
      }
      tx.set(emailRef, { sends: emailCheck.nextSends, updatedAtMs: nowMs });
      tx.set(ipRef, { sends: ipCheck.nextSends, updatedAtMs: nowMs });
      return { allowed: true };
    });
    if (!result.allowed) {
      return {
        ok: false,
        code: result.code,
        retryAfterSeconds: result.retryAfterSeconds,
        message: result.message
      };
    }
    return { ok: true, emailRef, ipRef };
  }
  async function rollbackEmailRateLimitTimestamp(ctx, emailRef, timestampToRemove) {
    try {
      await ctx.db.runTransaction(async (tx) => {
        const snap = await tx.get(emailRef);
        if (!snap.exists) return;
        const sends = Array.isArray(snap.data()?.sends) ? snap.data().sends.filter((ts) => ts !== timestampToRemove) : [];
        tx.set(emailRef, { sends, updatedAtMs: Date.now() });
      });
    } catch {
    }
  }
  async function issueAndDeliverOtp(params) {
    const nowMs = deps.now();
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
      skipEmailDelivery
    } = params;
    const rl = await withServerTimeout(
      reserveRateLimits(ctx, emailNormalized, clientIp, nowMs),
      8e3,
      "Rate-limit check"
    );
    if (!rl.ok) {
      console.warn(`[OTP:${requestId}] Rate limit blocked (purpose=${purpose}, code=${rl.code})`);
      return {
        ok: false,
        status: 429,
        code: rl.code,
        message: rl.message,
        retryAfterSeconds: rl.retryAfterSeconds
      };
    }
    if (skipEmailDelivery) {
      console.log(`[OTP:${requestId}] Skipping delivery (enumeration-safe no-op, purpose=${purpose})`);
      return {
        ok: true,
        expiresInSeconds: Math.floor(OTP_TTL_MS / 1e3),
        cooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1e3)
      };
    }
    const otp = generateSixDigitOtp();
    console.log(`[OTP:${requestId}] Stage 3: OTP generated (purpose=${purpose})`);
    const otpHash = hashOtpValue(secret, purpose, emailNormalized, otp);
    const challengeRef = ctx.db.collection(COLLECTION_OTP_CHALLENGES).doc(challengeDocId(purpose, emailNormalized));
    const record = {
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
      pendingDisplayName: purpose === "register" ? (displayName || "").trim().slice(0, 120) : "",
      pendingLanguage: lang,
      retryTokenHash: null,
      retryExpiresAtMs: null,
      completedUid: null,
      targetUid: targetUid || null
    };
    await withServerTimeout(challengeRef.set(record), 8e3, "OTP storage write");
    console.log(`[OTP:${requestId}] Stage 4: OTP hash stored (purpose=${purpose})`);
    const sendRes = await deps.emailSender({
      to: emailNormalized,
      purpose,
      otp,
      recipientName: displayName,
      expiresInMinutes: Math.floor(OTP_TTL_MS / 6e4),
      lang,
      requestId
    });
    if (!sendRes.ok) {
      await Promise.all([
        challengeRef.delete().catch(() => void 0),
        rollbackEmailRateLimitTimestamp(ctx, rl.emailRef, nowMs)
      ]);
      const status = sendRes.code === "email-service-unconfigured" || sendRes.code === "invalid-email-endpoint" ? 503 : 502;
      return {
        ok: false,
        status,
        code: sendRes.code || "email-delivery-failed",
        message: sendRes.message || "Failed to deliver verification email."
      };
    }
    return {
      ok: true,
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1e3),
      cooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1e3)
    };
  }
  app.post("/api/auth/register/request-otp", async (req, res) => {
    const requestId = newRequestId();
    res.setHeader("X-Request-Id", requestId);
    console.log(`[OTP:${requestId}] Stage 1: Registration OTP request received`);
    const backend = requireOtpBackend(res);
    if (!backend) {
      console.error(`[OTP:${requestId}] Stage 8: Final response returned (status=503, backend unconfigured)`);
      return;
    }
    const { ctx, secret } = backend;
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const fullName = String(body.displayName ?? body.fullName ?? "").trim().slice(0, 120);
      const emailNormalized = normalizeEmailAddress(body.email);
      const password = body.password;
      const confirmPassword = body.confirmPassword;
      const lang = body.lang === "si" ? "si" : "en";
      if (!fullName || fullName.length < 2) {
        console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=400, invalid-name)`);
        res.status(400).json({ ok: false, code: "invalid-name", error: "Full name is required.", requestId });
        return;
      }
      if (!isValidEmailAddress(emailNormalized)) {
        console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=400, invalid-email)`);
        res.status(400).json({ ok: false, code: "invalid-email", error: "Please enter a valid email address.", requestId });
        return;
      }
      const pwdCheck = validatePasswordStrength(password);
      if (!pwdCheck.ok) {
        console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=400, weak-password)`);
        res.status(400).json({ ok: false, code: "weak-password", error: pwdCheck.message, requestId });
        return;
      }
      if (confirmPassword !== void 0 && password !== confirmPassword) {
        console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=400, password-mismatch)`);
        res.status(400).json({ ok: false, code: "password-mismatch", error: "Passwords do not match.", requestId });
        return;
      }
      console.log(`[OTP:${requestId}] Stage 2: Input validation passed`);
      try {
        const settingsSnap = await withServerTimeout(
          ctx.db.collection("system").doc("settings").get(),
          6e3,
          "Settings check"
        );
        if (settingsSnap.exists && settingsSnap.data()?.allowNewRegistrations === false) {
          console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=403, registrations-paused)`);
          res.status(403).json({
            ok: false,
            code: "registrations-paused",
            error: "New user registrations are currently paused by the administrator.",
            requestId
          });
          return;
        }
      } catch {
      }
      try {
        await withServerTimeout(
          ctx.auth.getUserByEmail(emailNormalized),
          8e3,
          "Auth account lookup"
        );
        console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=409, email-already-registered)`);
        res.status(409).json({
          ok: false,
          code: "email-already-registered",
          error: "An account with this email already exists. Please sign in or reset your password.",
          requestId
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
        purpose: "register",
        emailNormalized,
        displayName: fullName,
        lang,
        clientIp,
        requestId
      });
      if (!issued.ok) {
        console.error(`[OTP:${requestId}] Stage 8: Final response returned (status=${issued.status}, code=${issued.code})`);
        res.status(issued.status).json({
          ok: false,
          code: issued.code,
          error: issued.message,
          retryAfterSeconds: issued.retryAfterSeconds,
          requestId
        });
        return;
      }
      console.log(`[OTP:${requestId}] Stage 8: Final response returned (status=200, ok=true)`);
      res.status(200).json({
        ok: true,
        email: emailNormalized,
        expiresInSeconds: issued.expiresInSeconds,
        cooldownSeconds: issued.cooldownSeconds,
        message: "A 6-digit verification code has been sent to your email address.",
        requestId
      });
    } catch (err) {
      const isTimeout = err && typeof err === "object" && err.code === "server-timeout";
      const status = isTimeout ? 504 : 500;
      const safeErr = isTimeout ? "Server temporarily unavailable. Please try again." : sanitizeDiagnosticMessage(err instanceof Error ? err.message : "Unable to send verification code.");
      console.error(`[OTP:${requestId}] Stage 8: Final response returned (status=${status}, err=${safeErr})`);
      res.status(status).json({
        ok: false,
        code: isTimeout ? "server-timeout" : "server-error",
        error: safeErr,
        requestId
      });
    }
  });
  app.post("/api/auth/register/verify-otp", async (req, res) => {
    const backend = requireOtpBackend(res);
    if (!backend) return;
    const { ctx, secret } = backend;
    const nowMs = deps.now();
    try {
      const body = req.body || {};
      const emailNormalized = normalizeEmailAddress(body.email);
      const otp = typeof body.otp === "string" ? body.otp.trim() : "";
      const retryToken = typeof body.retryToken === "string" ? body.retryToken.trim() : "";
      const displayName = String(body.displayName ?? body.fullName ?? "").trim().slice(0, 120);
      const password = body.password;
      const lang = body.lang === "si" ? "si" : "en";
      if (!isValidEmailAddress(emailNormalized)) {
        res.status(400).json({ ok: false, code: "invalid-email", error: "Invalid email address." });
        return;
      }
      if (!retryToken && !isValidOtpCode(otp)) {
        res.status(400).json({ ok: false, code: "invalid-otp-format", error: "Enter a valid 6-digit verification code." });
        return;
      }
      const pwdCheck = validatePasswordStrength(password);
      if (!pwdCheck.ok) {
        res.status(400).json({ ok: false, code: "weak-password", error: pwdCheck.message });
        return;
      }
      const challengeRef = ctx.db.collection(COLLECTION_OTP_CHALLENGES).doc(challengeDocId("register", emailNormalized));
      let activeRetryToken = retryToken;
      let resolvedDisplayName = displayName;
      let resolvedLang = lang;
      const txResult = await ctx.db.runTransaction(async (tx) => {
        const snap = await tx.get(challengeRef);
        if (!snap.exists) {
          return { ok: false, status: 400, code: "otp-not-found", error: "No active verification code found. Please request a new code." };
        }
        const data = snap.data();
        if (data.completedUid) {
          return { ok: false, status: 409, code: "already-completed", error: "This verification has already been completed. Please sign in." };
        }
        if (retryToken) {
          const expectedHash = data.retryTokenHash || "";
          const providedHash = hashTokenValue(secret, "register-retry", `${emailNormalized}:${retryToken}`);
          if (!expectedHash || !data.retryExpiresAtMs || nowMs > data.retryExpiresAtMs || !timingSafeHexEqual(expectedHash, providedHash)) {
            return {
              ok: false,
              status: 400,
              code: "invalid-retry-token",
              error: "Verification retry session expired. Please request a new verification code."
            };
          }
          resolvedDisplayName = resolvedDisplayName || data.pendingDisplayName || emailNormalized.split("@")[0];
          resolvedLang = data.pendingLanguage === "si" ? "si" : lang;
          return { ok: true };
        }
        if (data.consumed) {
          return { ok: false, status: 400, code: "otp-already-used", error: "This verification code has already been used. Please request a new code." };
        }
        if (nowMs > data.expiresAtMs) {
          return { ok: false, status: 400, code: "otp-expired", error: "Verification code has expired. Please request a new code." };
        }
        if ((data.attempts || 0) >= (data.maxAttempts || OTP_MAX_ATTEMPTS)) {
          return { ok: false, status: 429, code: "otp-locked", error: "Too many incorrect attempts. Please request a new verification code." };
        }
        const candidateHash = hashOtpValue(secret, "register", emailNormalized, otp);
        if (!timingSafeHexEqual(data.otpHash, candidateHash)) {
          const nextAttempts = (data.attempts || 0) + 1;
          const locked = nextAttempts >= (data.maxAttempts || OTP_MAX_ATTEMPTS);
          tx.update(challengeRef, {
            attempts: nextAttempts,
            consumed: locked,
            consumedAtMs: locked ? nowMs : null
          });
          return {
            ok: false,
            status: 400,
            code: locked ? "otp-locked" : "invalid-otp",
            error: locked ? "Too many incorrect attempts. Please request a new verification code." : `Incorrect verification code. ${Math.max(0, (data.maxAttempts || OTP_MAX_ATTEMPTS) - nextAttempts)} attempts remaining.`,
            remainingAttempts: Math.max(0, (data.maxAttempts || OTP_MAX_ATTEMPTS) - nextAttempts)
          };
        }
        activeRetryToken = generateOpaqueToken();
        const retryHash = hashTokenValue(secret, "register-retry", `${emailNormalized}:${activeRetryToken}`);
        resolvedDisplayName = resolvedDisplayName || data.pendingDisplayName || emailNormalized.split("@")[0];
        resolvedLang = data.pendingLanguage === "si" ? "si" : lang;
        tx.update(challengeRef, {
          consumed: true,
          consumedAtMs: nowMs,
          retryTokenHash: retryHash,
          retryExpiresAtMs: nowMs + REG_RETRY_TOKEN_TTL_MS
        });
        return { ok: true };
      });
      if (!txResult.ok) {
        res.status(txResult.status).json({
          ok: false,
          code: txResult.code,
          error: txResult.error,
          ..."remainingAttempts" in txResult ? { remainingAttempts: txResult.remainingAttempts } : {}
        });
        return;
      }
      let createdUid = "";
      try {
        const userRecord = await ctx.auth.createUser({
          email: emailNormalized,
          password: pwdCheck.value,
          displayName: resolvedDisplayName || emailNormalized.split("@")[0],
          emailVerified: true,
          disabled: false
        });
        createdUid = userRecord.uid;
      } catch (err) {
        if (isEmailAlreadyExistsError(err)) {
          await challengeRef.update({ retryTokenHash: null, retryExpiresAtMs: null }).catch(() => void 0);
          res.status(409).json({
            ok: false,
            code: "email-already-registered",
            error: "An account with this email already exists. Please sign in or reset your password."
          });
          return;
        }
        res.status(503).json({
          ok: false,
          code: "account-creation-failed",
          retryToken: activeRetryToken,
          error: "Your email was verified, but account creation failed temporarily. Please click Retry to finish creating your account."
        });
        return;
      }
      await ctx.auth.setCustomUserClaims(createdUid, { admin: false, superAdmin: false }).catch(() => void 0);
      const nowIso = new Date(nowMs).toISOString();
      await ctx.db.collection("users").doc(createdUid).set({
        uid: createdUid,
        email: emailNormalized,
        displayName: resolvedDisplayName || emailNormalized.split("@")[0],
        role: "student",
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
          achievements: []
        },
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        lastLoginAt: FieldValue.serverTimestamp()
      });
      await challengeRef.update({
        completedUid: createdUid,
        retryTokenHash: null,
        retryExpiresAtMs: null
      }).catch(() => void 0);
      await writeServerAuditLog(
        ctx,
        createdUid,
        emailNormalized,
        "USER_REGISTERED_OTP",
        `${createdUid} (${emailNormalized})`,
        "Account created after email OTP verification with default student role."
      );
      res.status(201).json({
        ok: true,
        uid: createdUid,
        email: emailNormalized,
        displayName: resolvedDisplayName || emailNormalized.split("@")[0],
        role: "student",
        emailVerified: true,
        message: "Email verified and account created successfully."
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        code: "server-error",
        error: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : "Unable to complete verification."
        )
      });
    }
  });
  app.post("/api/auth/password/request-otp", async (req, res) => {
    const backend = requireOtpBackend(res);
    if (!backend) return;
    const { ctx, secret } = backend;
    try {
      const body = req.body || {};
      const emailNormalized = normalizeEmailAddress(body.email);
      const lang = body.lang === "si" ? "si" : "en";
      if (!isValidEmailAddress(emailNormalized)) {
        res.status(400).json({ ok: false, code: "invalid-email", error: "Please enter a valid email address." });
        return;
      }
      let targetUid = null;
      let targetName;
      let accountExists = false;
      try {
        const userRecord = await ctx.auth.getUserByEmail(emailNormalized);
        if (!userRecord.disabled) {
          targetUid = userRecord.uid;
          targetName = userRecord.displayName || void 0;
          accountExists = true;
        }
      } catch (err) {
        if (!isUserNotFoundError(err)) {
          throw err;
        }
      }
      const requestId = newRequestId();
      res.setHeader("X-Request-Id", requestId);
      console.log(`[OTP:${requestId}] Stage 1: Password reset OTP request received`);
      const clientIp = extractClientIp(req.headers, req.ip);
      const issued = await issueAndDeliverOtp({
        ctx,
        secret,
        purpose: "password_reset",
        emailNormalized,
        displayName: targetName,
        lang,
        clientIp,
        requestId,
        targetUid,
        skipEmailDelivery: !accountExists
      });
      if (!issued.ok) {
        res.status(issued.status).json({
          ok: false,
          code: issued.code,
          error: issued.message,
          retryAfterSeconds: issued.retryAfterSeconds
        });
        return;
      }
      res.status(200).json({
        ok: true,
        expiresInSeconds: issued.expiresInSeconds,
        cooldownSeconds: issued.cooldownSeconds,
        message: "If an active account matches that email address, a 6-digit password reset code has been sent."
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        code: "server-error",
        error: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : "Unable to process password reset request."
        )
      });
    }
  });
  app.post("/api/auth/password/verify-otp", async (req, res) => {
    const backend = requireOtpBackend(res);
    if (!backend) return;
    const { ctx, secret } = backend;
    const nowMs = deps.now();
    try {
      const body = req.body || {};
      const emailNormalized = normalizeEmailAddress(body.email);
      const otp = typeof body.otp === "string" ? body.otp.trim() : "";
      if (!isValidEmailAddress(emailNormalized) || !isValidOtpCode(otp)) {
        res.status(400).json({ ok: false, code: "invalid-otp", error: "Enter a valid email and 6-digit verification code." });
        return;
      }
      const challengeRef = ctx.db.collection(COLLECTION_OTP_CHALLENGES).doc(challengeDocId("password_reset", emailNormalized));
      const resetToken = generateOpaqueToken();
      const grantId = sha256Hex(hashTokenValue(secret, "password-reset-grant", resetToken));
      const grantRef = ctx.db.collection(COLLECTION_RESET_GRANTS).doc(grantId);
      const txResult = await ctx.db.runTransaction(async (tx) => {
        const snap = await tx.get(challengeRef);
        if (!snap.exists) {
          return { ok: false, status: 400, code: "invalid-otp", error: "Invalid or expired verification code." };
        }
        const data = snap.data();
        if (data.consumed) {
          return { ok: false, status: 400, code: "otp-already-used", error: "This verification code has already been used. Please request a new code." };
        }
        if (nowMs > data.expiresAtMs) {
          return { ok: false, status: 400, code: "otp-expired", error: "Verification code has expired. Please request a new code." };
        }
        if ((data.attempts || 0) >= (data.maxAttempts || OTP_MAX_ATTEMPTS)) {
          return { ok: false, status: 429, code: "otp-locked", error: "Too many incorrect attempts. Please request a new verification code." };
        }
        const candidateHash = hashOtpValue(secret, "password_reset", emailNormalized, otp);
        if (!timingSafeHexEqual(data.otpHash, candidateHash)) {
          const nextAttempts = (data.attempts || 0) + 1;
          const locked = nextAttempts >= (data.maxAttempts || OTP_MAX_ATTEMPTS);
          tx.update(challengeRef, {
            attempts: nextAttempts,
            consumed: locked,
            consumedAtMs: locked ? nowMs : null
          });
          return {
            ok: false,
            status: 400,
            code: locked ? "otp-locked" : "invalid-otp",
            error: locked ? "Too many incorrect attempts. Please request a new verification code." : `Incorrect verification code. ${Math.max(0, (data.maxAttempts || OTP_MAX_ATTEMPTS) - nextAttempts)} attempts remaining.`,
            remainingAttempts: Math.max(0, (data.maxAttempts || OTP_MAX_ATTEMPTS) - nextAttempts)
          };
        }
        if (!data.targetUid) {
          return { ok: false, status: 400, code: "invalid-otp", error: "Invalid or expired verification code." };
        }
        const grantRecord = {
          emailHash: hashEmailId(emailNormalized),
          emailNormalized,
          uid: data.targetUid,
          expiresAtMs: nowMs + RESET_GRANT_TTL_MS,
          createdAtMs: nowMs,
          used: false,
          usedAtMs: null
        };
        tx.update(challengeRef, { consumed: true, consumedAtMs: nowMs });
        tx.set(grantRef, grantRecord);
        return { ok: true };
      });
      if (!txResult.ok) {
        res.status(txResult.status).json({
          ok: false,
          code: txResult.code,
          error: txResult.error,
          ..."remainingAttempts" in txResult ? { remainingAttempts: txResult.remainingAttempts } : {}
        });
        return;
      }
      res.status(200).json({
        ok: true,
        resetToken,
        expiresInSeconds: Math.floor(RESET_GRANT_TTL_MS / 1e3),
        message: "Verification code confirmed. You may now set a new password."
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        code: "server-error",
        error: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : "Unable to verify reset code."
        )
      });
    }
  });
  app.post("/api/auth/password/reset", async (req, res) => {
    const backend = requireOtpBackend(res);
    if (!backend) return;
    const { ctx, secret } = backend;
    const nowMs = deps.now();
    try {
      const body = req.body || {};
      const emailNormalized = normalizeEmailAddress(body.email);
      const resetToken = typeof body.resetToken === "string" ? body.resetToken.trim() : "";
      const newPassword = body.newPassword;
      const confirmPassword = body.confirmPassword;
      if (!isValidEmailAddress(emailNormalized) || !resetToken) {
        res.status(400).json({ ok: false, code: "invalid-reset-grant", error: "Invalid or missing password reset authorization." });
        return;
      }
      const pwdCheck = validatePasswordStrength(newPassword);
      if (!pwdCheck.ok) {
        res.status(400).json({ ok: false, code: "weak-password", error: pwdCheck.message });
        return;
      }
      if (confirmPassword !== void 0 && newPassword !== confirmPassword) {
        res.status(400).json({ ok: false, code: "password-mismatch", error: "Passwords do not match." });
        return;
      }
      const grantId = sha256Hex(hashTokenValue(secret, "password-reset-grant", resetToken));
      const grantRef = ctx.db.collection(COLLECTION_RESET_GRANTS).doc(grantId);
      const grantTx = await ctx.db.runTransaction(async (tx) => {
        const snap = await tx.get(grantRef);
        if (!snap.exists) {
          return { ok: false, status: 400, code: "invalid-reset-grant", error: "Password reset session is invalid or has expired." };
        }
        const grant = snap.data();
        if (grant.used) {
          return { ok: false, status: 400, code: "reset-grant-used", error: "This password reset authorization has already been used." };
        }
        if (nowMs > grant.expiresAtMs) {
          return { ok: false, status: 400, code: "reset-grant-expired", error: "Password reset session has expired. Please request a new code." };
        }
        if (grant.emailNormalized !== emailNormalized || !grant.uid) {
          return { ok: false, status: 403, code: "email-mismatch", error: "Reset authorization does not match this email address." };
        }
        tx.update(grantRef, { used: true, usedAtMs: nowMs });
        return { ok: true, uid: grant.uid };
      });
      if (!grantTx.ok) {
        res.status(grantTx.status).json({
          ok: false,
          code: grantTx.code,
          error: grantTx.error
        });
        return;
      }
      try {
        await ctx.auth.updateUser(grantTx.uid, { password: pwdCheck.value });
        if (typeof ctx.auth.revokeRefreshTokens === "function") {
          await ctx.auth.revokeRefreshTokens(grantTx.uid).catch(() => void 0);
        }
      } catch (err) {
        await grantRef.update({ used: false, usedAtMs: null }).catch(() => void 0);
        throw err;
      }
      await writeServerAuditLog(
        ctx,
        grantTx.uid,
        emailNormalized,
        "PASSWORD_RESET_OTP",
        `${grantTx.uid} (${emailNormalized})`,
        "Password updated securely via email OTP verification and active tokens revoked."
      );
      res.status(200).json({
        ok: true,
        message: "Your password has been reset successfully. Please sign in with your new password."
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        code: "server-error",
        error: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : "Unable to update password."
        )
      });
    }
  });
  app.post("/api/auth/otp/resend", async (req, res) => {
    const backend = requireOtpBackend(res);
    if (!backend) return;
    const { ctx, secret } = backend;
    try {
      const body = req.body || {};
      const emailNormalized = normalizeEmailAddress(body.email);
      const purposeRaw = String(body.purpose || "");
      const purpose = purposeRaw === "register" || purposeRaw === "password_reset" ? purposeRaw : null;
      const lang = body.lang === "si" ? "si" : "en";
      const displayNameInput = String(body.displayName ?? body.fullName ?? "").trim().slice(0, 120);
      if (!purpose || !isValidEmailAddress(emailNormalized)) {
        res.status(400).json({ ok: false, code: "bad-request", error: "Valid email and purpose (register|password_reset) are required." });
        return;
      }
      const clientIp = extractClientIp(req.headers, req.ip);
      if (purpose === "register") {
        try {
          await ctx.auth.getUserByEmail(emailNormalized);
          res.status(409).json({
            ok: false,
            code: "email-already-registered",
            error: "An account with this email already exists. Please sign in or reset your password."
          });
          return;
        } catch (err) {
          if (!isUserNotFoundError(err)) throw err;
        }
        const existingSnap = await ctx.db.collection(COLLECTION_OTP_CHALLENGES).doc(challengeDocId("register", emailNormalized)).get();
        const storedName = existingSnap.exists ? String(existingSnap.data().pendingDisplayName || "") : "";
        const requestId2 = newRequestId();
        res.setHeader("X-Request-Id", requestId2);
        console.log(`[OTP:${requestId2}] Stage 1: Resend register OTP request received`);
        const issued2 = await issueAndDeliverOtp({
          ctx,
          secret,
          purpose: "register",
          emailNormalized,
          displayName: displayNameInput || storedName || void 0,
          lang,
          clientIp,
          requestId: requestId2
        });
        if (!issued2.ok) {
          res.status(issued2.status).json({
            ok: false,
            code: issued2.code,
            error: issued2.message,
            retryAfterSeconds: issued2.retryAfterSeconds
          });
          return;
        }
        res.status(200).json({
          ok: true,
          expiresInSeconds: issued2.expiresInSeconds,
          cooldownSeconds: issued2.cooldownSeconds,
          message: "A new 6-digit verification code has been sent to your email address."
        });
        return;
      }
      let targetUid = null;
      let targetName;
      let accountExists = false;
      try {
        const userRecord = await ctx.auth.getUserByEmail(emailNormalized);
        if (!userRecord.disabled) {
          targetUid = userRecord.uid;
          targetName = userRecord.displayName || void 0;
          accountExists = true;
        }
      } catch (err) {
        if (!isUserNotFoundError(err)) throw err;
      }
      const requestId = newRequestId();
      res.setHeader("X-Request-Id", requestId);
      console.log(`[OTP:${requestId}] Stage 1: Resend password_reset OTP request received`);
      const issued = await issueAndDeliverOtp({
        ctx,
        secret,
        purpose: "password_reset",
        emailNormalized,
        displayName: targetName,
        lang,
        clientIp,
        requestId,
        targetUid,
        skipEmailDelivery: !accountExists
      });
      if (!issued.ok) {
        res.status(issued.status).json({
          ok: false,
          code: issued.code,
          error: issued.message,
          retryAfterSeconds: issued.retryAfterSeconds
        });
        return;
      }
      res.status(200).json({
        ok: true,
        expiresInSeconds: issued.expiresInSeconds,
        cooldownSeconds: issued.cooldownSeconds,
        message: "If an active account matches that email address, a new 6-digit code has been sent."
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        code: "server-error",
        error: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : "Unable to resend verification code."
        )
      });
    }
  });
  app.post("/api/ai/engineer", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      const question = String(req.body?.question || "").trim().slice(0, 1500);
      const lang = req.body?.lang === "si" ? "si" : "en";
      const snapshotSummary = String(req.body?.snapshotSummary || "").slice(0, 6e3);
      if (!question) {
        res.status(400).json({ ok: false, error: "Question is required." });
        return;
      }
      if (!apiKey) {
        res.status(200).json({
          ok: true,
          mode: "live-engine",
          reply: null,
          note: "GEMINI_API_KEY is not configured in this environment; using live deterministic simulator diagnostics."
        });
        return;
      }
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } }
      });
      const systemInstruction = lang === "si" ? "\u0D94\u0DB6 PrasaTek NetLab AI Network Engineer \u0DC0\u0DDA. \u0D94\u0DB6\u0DA7 \u0DBD\u0DB6\u0DCF \u0DAF\u0DD3 \u0D87\u0DAD\u0DD2 REAL LIVE SIMULATOR STATE \u0DAF\u0DAD\u0DCA\u0DAD \u0DB8\u0DAD \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA \u0DB4\u0DAF\u0DB1\u0DB8\u0DCA\u0DC0 \u0DC3\u0DD2\u0D82\u0DC4\u0DBD \u0DC3\u0DC4 \u0DAD\u0DCF\u0D9A\u0DCA\u0DC2\u0DAB\u0DD2\u0D9A \u0D89\u0D82\u0D9C\u0DCA\u200D\u0DBB\u0DD3\u0DC3\u0DD2 \u0DB4\u0DAF \u0DBA\u0DDC\u0DAF\u0DCF\u0D9C\u0DD9\u0DB1 \u0DB4\u0DD0\u0DC4\u0DD0\u0DAF\u0DD2\u0DBD\u0DD2\u0DC0 \u0DB4\u0DD2\u0DC5\u0DD2\u0DAD\u0DD4\u0DBB\u0DD4 \u0DAF\u0DD9\u0DB1\u0DCA\u0DB1. \u0DC3\u0DD0\u0DB8\u0DC0\u0DD2\u0DA7\u0DB8 Detected Problems, Possible Causes, \u0DC3\u0DC4 Recommendations \u0DC0\u0DD9\u0DB1 \u0DC0\u0DD9\u0DB1\u0DB8 \u0DAF\u0D9A\u0DCA\u0DC0\u0DB1\u0DCA\u0DB1. \u0D9A\u0DD2\u0DC3\u0DD2\u0DAF\u0DD4 \u0DC0\u0DCA\u200D\u0DBA\u0DCF\u0DA2 ping/IP \u0DB4\u0DCA\u200D\u0DBB\u0DAD\u0DD2\u0DB5\u0DBD\u0DBA\u0D9A\u0DCA \u0DB1\u0DD2\u0DBB\u0DCA\u0DB8\u0DCF\u0DAB\u0DBA \u0DB1\u0DDC\u0D9A\u0DBB\u0DB1\u0DCA\u0DB1." : "You are PrasaTek NetLab AI Network Engineer. Base every factual claim strictly on the supplied REAL LIVE SIMULATOR STATE. Never fabricate ping results, IPs, or hardware readings that are not in the snapshot. Clearly separate: (1) Detected Problems, (2) Possible Causes, and (3) Recommendations. Be concise, practical, and beginner-friendly.";
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction: systemInstruction,
        input: `LIVE SIMULATOR STATE:
${snapshotSummary || "No active devices loaded."}

USER QUESTION:
${question}`
      });
      let replyText = "";
      const interactionRecord = interaction;
      const outList = Array.isArray(interactionRecord?.outputs) ? interactionRecord.outputs : Array.isArray(interactionRecord?.output) ? interactionRecord.output : [];
      for (const out of outList) {
        if (out && out.type === "text" && typeof out.text === "string") {
          replyText += out.text;
        }
      }
      res.status(200).json({
        ok: true,
        mode: replyText ? "gemini-api" : "live-engine",
        reply: replyText || null
      });
    } catch (err) {
      res.status(200).json({
        ok: true,
        mode: "live-engine",
        reply: null,
        note: sanitizeDiagnosticMessage(
          err instanceof Error ? err.message : "AI service unavailable; using live simulator diagnostics."
        )
      });
    }
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });
  return app;
}
export {
  createApiApp
};
