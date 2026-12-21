import type { LanguageCode } from '../types/academy';

export interface OtpApiBaseResponse {
  ok: boolean;
  code?: string;
  error?: string;
  message?: string;
  expiresInSeconds?: number;
  cooldownSeconds?: number;
  retryAfterSeconds?: number;
  remainingAttempts?: number;
}

export interface RegisterVerifyResponse extends OtpApiBaseResponse {
  uid?: string;
  email?: string;
  displayName?: string;
  role?: 'student';
  emailVerified?: boolean;
  retryToken?: string;
}

export interface PasswordVerifyOtpResponse extends OtpApiBaseResponse {
  resetToken?: string;
}

const CLIENT_REQUEST_TIMEOUT_MS = 20000;

async function postJson<T extends OtpApiBaseResponse>(
  path: string,
  body: Record<string, unknown>,
  timeoutMs: number = CLIENT_REQUEST_TIMEOUT_MS
): Promise<{ status: number; data: T }> {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      status: isAbort ? 504 : 0,
      data: {
        ok: false,
        code: isAbort ? 'request-timeout' : 'network-error',
        error: isAbort
          ? 'Server request timed out. Please try again.'
          : 'Unable to reach the authentication server. Check your internet connection and try again.',
      } as T,
    };
  } finally {
    globalThis.clearTimeout(timeoutId);
  }

  let rawText = '';
  try {
    rawText = await response.text();
  } catch {
    return {
      status: response.status,
      data: {
        ok: false,
        code: 'invalid-response',
        error: 'Server temporarily unavailable. Please try again.',
      } as T,
    };
  }

  let parsed: T | null = null;
  if (rawText.trim()) {
    try {
      parsed = JSON.parse(rawText) as T;
    } catch {
      parsed = null;
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    const msg =
      response.status === 502 || response.status === 503 || response.status === 504
        ? 'Server temporarily unavailable. Please try again.'
        : 'Received an unexpected response from the authentication server. Please try again.';
    return {
      status: response.status,
      data: {
        ok: false,
        code: response.status >= 500 ? 'server-unavailable' : 'invalid-response',
        error: msg,
      } as T,
    };
  }

  // Ensure non-2xx responses never look like success
  if (!response.ok && parsed.ok !== false) {
    return {
      status: response.status,
      data: {
        ...parsed,
        ok: false,
        error: parsed.error || 'Request failed. Please try again.',
      } as T,
    };
  }

  return { status: response.status, data: parsed };
}

export async function requestRegistrationOtp(params: {
  displayName: string;
  email: string;
  password: string;
  confirmPassword: string;
  lang: LanguageCode;
}): Promise<{ status: number; data: OtpApiBaseResponse }> {
  return postJson<OtpApiBaseResponse>('/api/auth/register/request-otp', params);
}

export async function verifyRegistrationOtp(params: {
  email: string;
  otp?: string;
  retryToken?: string;
  displayName: string;
  password: string;
  lang: LanguageCode;
}): Promise<{ status: number; data: RegisterVerifyResponse }> {
  return postJson<RegisterVerifyResponse>('/api/auth/register/verify-otp', params);
}

export async function requestPasswordResetOtp(params: {
  email: string;
  lang: LanguageCode;
}): Promise<{ status: number; data: OtpApiBaseResponse }> {
  return postJson<OtpApiBaseResponse>('/api/auth/password/request-otp', params);
}

export async function verifyPasswordResetOtp(params: {
  email: string;
  otp: string;
}): Promise<{ status: number; data: PasswordVerifyOtpResponse }> {
  return postJson<PasswordVerifyOtpResponse>('/api/auth/password/verify-otp', params);
}

export async function completePasswordReset(params: {
  email: string;
  resetToken: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ status: number; data: OtpApiBaseResponse }> {
  return postJson<OtpApiBaseResponse>('/api/auth/password/reset', params);
}

export async function resendOtpCode(params: {
  email: string;
  purpose: 'register' | 'password_reset';
  displayName?: string;
  lang: LanguageCode;
}): Promise<{ status: number; data: OtpApiBaseResponse }> {
  return postJson<OtpApiBaseResponse>('/api/auth/otp/resend', params);
}

export function validateNewPasswordClient(password: string, lang: LanguageCode): string | null {
  if (password.length < 8) {
    return lang === 'si'
      ? 'මුරපදය අවම වශයෙන් අක්ෂර 8ක් විය යුතුය.'
      : 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return lang === 'si'
      ? 'මුරපදයේ අකුරු සහ ඉලක්කම් යන දෙකම තිබිය යුතුය.'
      : 'Password must include both letters and numbers.';
  }
  return null;
}

export function formatOtpCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
