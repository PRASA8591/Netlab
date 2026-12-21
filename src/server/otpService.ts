import crypto from 'node:crypto';
import type { OtpEmailPurpose } from './emailTemplates';

export const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_SENDS_PER_HOUR_EMAIL = 5;
export const OTP_MAX_SENDS_PER_HOUR_IP = 15;
export const ONE_HOUR_MS = 60 * 60 * 1000;
export const RESET_GRANT_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const REG_RETRY_TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes

export const COLLECTION_OTP_CHALLENGES = 'otpChallenges';
export const COLLECTION_OTP_RATE_LIMITS = 'otpRateLimits';
export const COLLECTION_RESET_GRANTS = 'passwordResetGrants';

export interface OtpChallengeRecord {
  purpose: OtpEmailPurpose;
  emailHash: string;
  emailNormalized: string;
  otpHash: string;
  expiresAtMs: number;
  createdAtMs: number;
  lastSentAtMs: number;
  attempts: number;
  maxAttempts: number;
  consumed: boolean;
  consumedAtMs?: number | null;
  pendingDisplayName?: string;
  pendingLanguage?: 'en' | 'si';
  retryTokenHash?: string | null;
  retryExpiresAtMs?: number | null;
  completedUid?: string | null;
  targetUid?: string | null;
}

export interface PasswordResetGrantRecord {
  emailHash: string;
  emailNormalized: string;
  uid: string;
  expiresAtMs: number;
  createdAtMs: number;
  used: boolean;
  usedAtMs?: number | null;
}

export interface RateLimitRecord {
  sends: number[];
  updatedAtMs: number;
}

export function normalizeEmailAddress(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase();
}

export function isValidEmailAddress(email: string): boolean {
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function isValidOtpCode(raw: unknown): raw is string {
  return typeof raw === 'string' && /^\d{6}$/.test(raw.trim());
}

export function validatePasswordStrength(password: unknown): { ok: true; value: string } | { ok: false; message: string } {
  const pwd = typeof password === 'string' ? password : '';
  if (pwd.length < 8) {
    return { ok: false, message: 'Password must be at least 8 characters long.' };
  }
  if (pwd.length > 128) {
    return { ok: false, message: 'Password must be 128 characters or fewer.' };
  }
  const hasLetter = /[A-Za-z]/.test(pwd);
  const hasNumber = /\d/.test(pwd);
  if (!hasLetter || !hasNumber) {
    return { ok: false, message: 'Password must include both letters and numbers.' };
  }
  return { ok: true, value: pwd };
}

export function getConfiguredOtpHashSecret(): string | null {
  const secret = process.env.OTP_HASH_SECRET?.trim() || '';
  if (secret.length < 16) {
    return null;
  }
  return secret;
}

/**
 * Generates a cryptographically secure 6-digit numeric OTP (100000–999999).
 */
export function generateSixDigitOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Generates a cryptographically secure opaque single-use token (256-bit hex).
 */
export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function hashEmailId(emailNormalized: string): string {
  return sha256Hex(`email:${emailNormalized}`);
}

export function challengeDocId(purpose: OtpEmailPurpose, emailNormalized: string): string {
  return sha256Hex(`${purpose}:${emailNormalized}`);
}

export function rateLimitEmailDocId(emailNormalized: string): string {
  return `em_${sha256Hex(emailNormalized).slice(0, 40)}`;
}

export function rateLimitIpDocId(ipAddress: string): string {
  return `ip_${sha256Hex(ipAddress || 'unknown').slice(0, 40)}`;
}

export function hashOtpValue(
  secret: string,
  purpose: OtpEmailPurpose,
  emailNormalized: string,
  otp: string
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${purpose}:${emailNormalized}:${otp.trim()}`, 'utf8')
    .digest('hex');
}

export function hashTokenValue(secret: string, purpose: string, token: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${purpose}:${token.trim()}`, 'utf8')
    .digest('hex');
}

export function timingSafeHexEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length || a.length === 0) return false;
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length || bufA.length === 0) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export function extractClientIp(headers: Record<string, string | string[] | undefined>, fallbackIp?: string): string {
  const fwd = headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  if (Array.isArray(fwd) && fwd[0]) {
    return String(fwd[0]).split(',')[0].trim().slice(0, 64);
  }
  return String(fallbackIp || 'unknown').trim().slice(0, 64);
}

/**
 * Computes pruned timestamps and checks resend cooldown + hourly cap.
 */
export function evaluateRateLimit(
  existingSends: unknown,
  nowMs: number,
  options: { maxPerHour: number; cooldownMs: number }
):
  | { allowed: true; nextSends: number[] }
  | { allowed: false; code: 'cooldown-active' | 'rate-limited'; retryAfterSeconds: number; message: string } {
  const arr = Array.isArray(existingSends)
    ? existingSends.filter((ts): ts is number => typeof ts === 'number' && Number.isFinite(ts) && nowMs - ts < ONE_HOUR_MS)
    : [];
  arr.sort((a, b) => a - b);

  if (options.cooldownMs > 0 && arr.length > 0) {
    const elapsed = nowMs - arr[arr.length - 1];
    if (elapsed < options.cooldownMs) {
      const waitSec = Math.max(1, Math.ceil((options.cooldownMs - elapsed) / 1000));
      return {
        allowed: false,
        code: 'cooldown-active',
        retryAfterSeconds: waitSec,
        message: `Please wait ${waitSec} seconds before requesting another verification code.`,
      };
    }
  }

  if (arr.length >= options.maxPerHour) {
    const oldest = arr[0];
    const waitSec = Math.max(1, Math.ceil((ONE_HOUR_MS - (nowMs - oldest)) / 1000));
    return {
      allowed: false,
      code: 'rate-limited',
      retryAfterSeconds: waitSec,
      message: 'Maximum verification code requests reached for this hour. Please try again later.',
    };
  }

  return { allowed: true, nextSends: [...arr, nowMs] };
}
