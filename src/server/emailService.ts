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
}

export type EmailSenderFn = (req: EmailSendRequest) => Promise<EmailSendResult>;

/**
 * Validates that the configured Apps Script endpoint is a strict HTTPS public host
 * to prevent accidental SSRF against internal/loopback/metadata endpoints.
 */
export function validateAppsScriptUrl(rawUrl: string): { ok: true; url: string } | { ok: false; message: string } {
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
    return { ok: false, message: 'GOOGLE_APPS_SCRIPT_URL must point to a public Google Apps Script Web App host.' };
  }
  if (host !== 'script.google.com' && host !== 'script.googleusercontent.com') {
    return {
      ok: false,
      message: 'GOOGLE_APPS_SCRIPT_URL must use a script.google.com Web App deployment URL.',
    };
  }
  return { ok: true, url: parsed.toString() };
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
} {
  const url = process.env.GOOGLE_APPS_SCRIPT_URL?.trim() || '';
  const secret = process.env.GOOGLE_APPS_SCRIPT_SHARED_SECRET?.trim() || '';
  const urlValid = Boolean(url && validateAppsScriptUrl(url).ok);
  return {
    configured: Boolean(urlValid && secret),
    hasUrl: Boolean(url),
    hasSharedSecret: Boolean(secret),
    urlValid,
  };
}

/**
 * Delivers an OTP email through the configured Google Apps Script Web App endpoint.
 * Never logs the OTP value, HTML body, or shared secret.
 */
export async function sendOtpEmailViaAppsScript(req: EmailSendRequest): Promise<EmailSendResult> {
  const rawUrl = process.env.GOOGLE_APPS_SCRIPT_URL?.trim() || '';
  const sharedSecret = process.env.GOOGLE_APPS_SCRIPT_SHARED_SECRET?.trim() || '';

  if (!rawUrl || !sharedSecret) {
    return {
      ok: false,
      code: 'email-service-unconfigured',
      message:
        'Email delivery service is not configured on the server. Set GOOGLE_APPS_SCRIPT_URL and GOOGLE_APPS_SCRIPT_SHARED_SECRET.',
    };
  }

  const urlCheck = validateAppsScriptUrl(rawUrl);
  if (!urlCheck.ok) {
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

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(urlCheck.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      // Google Apps Script Web Apps return a 302 redirect to script.googleusercontent.com on POST
      redirect: 'follow',
      signal: controller.signal,
      body: JSON.stringify({
        sharedSecret,
        to: req.to,
        purpose: req.purpose,
        subject: rendered.subject,
        htmlBody: rendered.htmlBody,
        textBody: rendered.textBody,
        senderName: NETLAB_SENDER_NAME,
        replyTo: NETLAB_SENDER_EMAIL,
      }),
    });

    const rawText = await response.text();
    let parsed: { ok?: boolean; status?: string; error?: string; code?: string } | null = null;
    try {
      parsed = JSON.parse(rawText) as { ok?: boolean; status?: string; error?: string; code?: string };
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      return {
        ok: false,
        code: 'email-delivery-failed',
        message: sanitizeDiagnosticMessage(
          parsed?.error || `Email delivery gateway returned HTTP ${response.status}.`
        ),
      };
    }

    if (!parsed || parsed.ok !== true) {
      return {
        ok: false,
        code: 'email-delivery-failed',
        message: sanitizeDiagnosticMessage(
          parsed?.error || 'Email delivery gateway did not confirm successful delivery.'
        ),
      };
    }

    return { ok: true, status: 'sent' };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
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
