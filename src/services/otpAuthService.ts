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

async function postJson<T extends OtpApiBaseResponse>(
  path: string,
  body: Record<string, unknown>
): Promise<{ status: number; data: T }> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });
  } catch {
    return {
      status: 0,
      data: {
        ok: false,
        code: 'network-error',
        error: 'Unable to reach the authentication server. Check your internet connection and try again.',
      } as T,
    };
  }

  let parsed: T;
  try {
    parsed = (await response.json()) as T;
  } catch {
    return {
      status: response.status,
      data: {
        ok: false,
        code: 'invalid-response',
        error: 'Received an unexpected response from the authentication server.',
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
