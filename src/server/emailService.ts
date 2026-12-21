import {
  buildOtpEmail,
  NETLAB_SENDER_EMAIL,
  NETLAB_SENDER_NAME,
  type OtpEmailPurpose,
} from './emailTemplates';
import { sanitizeDiagnosticMessage } from './firebaseAdmin';

export interface EmailSendRequest {
  to: string;
  purpose: OtpEmailPurpose;
  otp: string;
  recipientName?: string;
  expiresInMinutes?: number;
  lang?: 'en' | 'si';
  requestId?: string;
}

export interface EmailSendResult {
  ok: boolean;
  status?: 'sent';
  code?:
    | 'email-service-unconfigured'
    | 'invalid-email-endpoint'
    | 'apps-script-unreachable'
    | 'email-delivery-failed';
  message?: string;
  httpStatus?: number;
}

export type EmailSenderFn = (req: EmailSendRequest) => Promise<EmailSendResult>;

export interface AppsScriptPayload {
  secret: string;
  to: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  purpose: OtpEmailPurpose;
  senderName: string;
  replyTo: string;
}

/**
 * Validates that the configured Apps Script endpoint is a strict HTTPS public
 * Google Apps Script Web App `/exec` URL (prevents SSRF and catches `/dev` typos).
 */
export function validateAppsScriptUrl(
  rawUrl: string
): { ok: true; url: string; endsWithExec: boolean } | { ok: false; message: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, message: 'GOOGLE_APPS_SCRIPT_URL is not configured.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, message: 'GOOGLE_APPS_SCRIPT_URL is not a valid URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, message: 'GOOGLE_APPS_SCRIPT_URL must use HTTPS.' };
  }
  const host = parsed.hostname.toLowerCase();
  const isPrivateHost =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host === '169.254.169.254' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);
  if (isPrivateHost) {
    return {
      ok: false,
      message: 'GOOGLE_APPS_SCRIPT_URL must point to a public Google Apps Script Web App host.',
    };
  }
  if (host !== 'script.google.com' && host !== 'script.googleusercontent.com') {
    return {
      ok: false,
      message: 'GOOGLE_APPS_SCRIPT_URL must use a script.google.com Web App deployment URL.',
    };
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  if (cleanPath.endsWith('/dev')) {
    return {
      ok: false,
      message:
        'GOOGLE_APPS_SCRIPT_URL ends with /dev. Use the deployed Web App URL ending with /exec.',
    };
  }
  if (host === 'script.google.com' && !cleanPath.endsWith('/exec')) {
    return {
      ok: false,
      message:
        'GOOGLE_APPS_SCRIPT_URL must be the deployed Web App URL ending with /exec.',
    };
  }
  return { ok: true, url: parsed.toString(), endsWithExec: cleanPath.endsWith('/exec') };
}

/**
 * Builds the exact JSON payload expected by the deployed Google Apps Script Web App.
 * Uses `secret` as the primary authentication field name.
 */
export function buildAppsScriptPayload(params: {
  secret: string;
  to: string;
  purpose: OtpEmailPurpose;
  subject: string;
  htmlBody: string;
  textBody: string;
}): AppsScriptPayload {
  return {
    secret: params.secret,
    to: params.to,
    subject: params.subject,
    htmlBody: params.htmlBody,
    textBody: params.textBody,
    purpose: params.purpose,
    senderName: NETLAB_SENDER_NAME,
    replyTo: NETLAB_SENDER_EMAIL,
  };
}

/**
 * Parses Apps Script HTTP response safely and requires explicit confirmation
 * (`ok: true`, `success: true`, `status: 'sent'`, or `status: 'success'`).
 * Never exposes secrets or raw HTML dumps.
 */
export function parseAppsScriptResponse(httpStatus: number, rawText: string): EmailSendResult {
  const trimmed = String(rawText || '').trim();

  if (trimmed.startsWith('<')) {
    return {
      ok: false,
      code: 'email-delivery-failed',
      httpStatus,
      message:
        'Email gateway returned HTML instead of JSON. Confirm Apps Script Web App is deployed with "Who has access: Anyone" and the URL ends with /exec.',
    };
  }

  let parsed: {
    ok?: unknown;
    success?: unknown;
    status?: unknown;
    error?: unknown;
    message?: unknown;
  } | null = null;
  try {
    parsed = JSON.parse(trimmed) as {
      ok?: unknown;
      success?: unknown;
      status?: unknown;
      error?: unknown;
      message?: unknown;
    };
  } catch {
    parsed = null;
  }

  if (httpStatus < 200 || httpStatus >= 300) {
    const errText =
      typeof parsed?.error === 'string'
        ? parsed.error
        : typeof parsed?.message === 'string'
        ? parsed.message
        : `Email delivery gateway returned HTTP ${httpStatus}.`;
    return {
      ok: false,
      code: 'email-delivery-failed',
      httpStatus,
      message: sanitizeDiagnosticMessage(errText),
    };
  }

  const confirmed =
    parsed !== null &&
    (parsed.ok === true ||
      parsed.success === true ||
      parsed.status === 'sent' ||
      parsed.status === 'success');

  if (!confirmed) {
    const errText =
      typeof parsed?.error === 'string'
        ? parsed.error
        : typeof parsed?.message === 'string'
        ? parsed.message
        : 'Email delivery gateway did not confirm successful delivery.';
    return {
      ok: false,
      code: 'email-delivery-failed',
      httpStatus,
      message: sanitizeDiagnosticMessage(errText),
    };
  }

  return { ok: true, status: 'sent', httpStatus };
}

export function isEmailServiceConfigured(): boolean {
  const url = process.env.GOOGLE_APPS_SCRIPT_URL?.trim() || '';
  const secret = process.env.GOOGLE_APPS_SCRIPT_SHARED_SECRET?.trim() || '';
  return Boolean(url && secret && validateAppsScriptUrl(url).ok);
}

export function getEmailServiceDiagnostics(): {
  configured: boolean;
  hasUrl: boolean;
  hasSharedSecret: boolean;
  urlValid: boolean;
  urlEndsWithExec: boolean;
} {
  const url = process.env.GOOGLE_APPS_SCRIPT_URL?.trim() || '';
  const secret = process.env.GOOGLE_APPS_SCRIPT_SHARED_SECRET?.trim() || '';
  const check = validateAppsScriptUrl(url);
  return {
    configured: Boolean(check.ok && secret),
    hasUrl: Boolean(url),
    hasSharedSecret: Boolean(secret),
    urlValid: check.ok,
    urlEndsWithExec: check.ok ? check.endsWithExec : false,
  };
}

/**
 * Delivers an OTP email through the configured Google Apps Script Web App endpoint.
 * Strictly follows Google 302 redirects and never logs OTP values, HTML bodies, or secrets.
 */
export async function sendOtpEmailViaAppsScript(req: EmailSendRequest): Promise<EmailSendResult> {
  const rid = req.requestId || 'no-rid';
  const rawUrl = process.env.GOOGLE_APPS_SCRIPT_URL?.trim() || '';
  const sharedSecret = process.env.GOOGLE_APPS_SCRIPT_SHARED_SECRET?.trim() || '';

  if (!rawUrl || !sharedSecret) {
    console.error(`[OTP:${rid}] email-service-unconfigured (hasUrl=${Boolean(rawUrl)}, hasSecret=${Boolean(sharedSecret)})`);
    return {
      ok: false,
      code: 'email-service-unconfigured',
      message:
        'Email delivery service is not configured on the server. Set GOOGLE_APPS_SCRIPT_URL and GOOGLE_APPS_SCRIPT_SHARED_SECRET.',
    };
  }

  const urlCheck = validateAppsScriptUrl(rawUrl);
  if (!urlCheck.ok) {
    console.error(`[OTP:${rid}] invalid-email-endpoint: ${urlCheck.message}`);
    return {
      ok: false,
      code: 'invalid-email-endpoint',
      message: urlCheck.message,
    };
  }

  const rendered = buildOtpEmail({
    purpose: req.purpose,
    otp: req.otp,
    recipientName: req.recipientName,
    expiresInMinutes: req.expiresInMinutes ?? 5,
    lang: req.lang ?? 'en',
  });

  const payload = buildAppsScriptPayload({
    secret: sharedSecret,
    to: req.to,
    purpose: req.purpose,
    subject: rendered.subject,
    htmlBody: rendered.htmlBody,
    textBody: rendered.textBody,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  console.log(`[OTP:${rid}] Stage 5: Apps Script request started (purpose=${req.purpose}, endsWithExec=${urlCheck.endsWithExec})`);

  try {
    const response = await fetch(urlCheck.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      // Google Apps Script Web Apps return 302 -> script.googleusercontent.com/macros/echo
      redirect: 'follow',
      signal: controller.signal,
      body: JSON.stringify(payload),
    });

    const rawText = await response.text();
    console.log(`[OTP:${rid}] Stage 6: Apps Script response received (httpStatus=${response.status}, isHtml=${rawText.trimStart().startsWith('<')}, bytes=${rawText.length})`);

    const result = parseAppsScriptResponse(response.status, rawText);
    if (result.ok) {
      console.log(`[OTP:${rid}] Stage 7: Email delivery request accepted`);
    } else {
      console.error(`[OTP:${rid}] Stage 7 FAILED: code=${result.code}, msg=${result.message}`);
    }
    return result;
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    console.error(`[OTP:${rid}] Stage 6 FAILED: ${isAbort ? 'timeout-15s' : sanitizeDiagnosticMessage(err instanceof Error ? err.message : 'fetch-error')}`);
    return {
      ok: false,
      code: 'apps-script-unreachable',
      message: isAbort
        ? 'Email delivery service timed out. Please try again in a moment.'
        : 'Could not reach the email delivery service. Please try again later.',
    };
  } finally {
    clearTimeout(timeout);
  }
}
