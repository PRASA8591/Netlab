import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  X,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  ArrowLeft,
  RefreshCw,
  ShieldCheck,
  KeyRound,
} from 'lucide-react';
import { UI_TRANSLATIONS } from '../i18n/translations';
import { formatAuthError, loginWithEmail } from '../services/authService';
import {
  completePasswordReset,
  formatOtpCountdown,
  requestPasswordResetOtp,
  requestRegistrationOtp,
  resendOtpCode,
  validateNewPasswordClient,
  verifyPasswordResetOtp,
  verifyRegistrationOtp,
} from '../services/otpAuthService';
import { OtpInput } from './OtpInput';
import type { AuthClaims, LanguageCode, UserProfile } from '../types/academy';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register' | 'reset';
  initialEmail?: string;
  allowRegistrations?: boolean;
  lang: LanguageCode;
  onClose: () => void;
  onSuccess: (user: User, profile: UserProfile, claims: AuthClaims) => void;
}

type AuthStep =
  | 'form'
  | 'register-otp'
  | 'reset-otp'
  | 'reset-new-password';

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  initialEmail = '',
  allowRegistrations = true,
  lang,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [step, setStep] = useState<AuthStep>('form');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // OTP state held strictly in React memory (never persisted to localStorage/sessionStorage)
  const [otpCode, setOtpCode] = useState('');
  const [regRetryToken, setRegRetryToken] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Countdown timers (seconds)
  const [expiresSeconds, setExpiresSeconds] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const t = UI_TRANSLATIONS[lang].auth;

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setStep('form');
      if (initialEmail) setEmail(initialEmail);
      setOtpCode('');
      setRegRetryToken(null);
      setResetToken(null);
      setNewPassword('');
      setConfirmNewPassword('');
      setExpiresSeconds(0);
      setCooldownSeconds(0);
      setLoading(false);
      setResending(false);
      setError(null);
      setSuccessMsg(null);
    }
  }, [isOpen, initialMode, initialEmail]);

  // Live countdown ticker for OTP expiration & resend cooldown
  useEffect(() => {
    if (!isOpen || (step !== 'register-otp' && step !== 'reset-otp')) return;
    if (expiresSeconds <= 0 && cooldownSeconds <= 0) return;

    const timer = window.setInterval(() => {
      setExpiresSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setCooldownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, step, expiresSeconds, cooldownSeconds]);

  if (!isOpen) return null;

  const resetTransientState = (nextMode: 'login' | 'register' | 'reset') => {
    setMode(nextMode);
    setStep('form');
    setOtpCode('');
    setRegRetryToken(null);
    setResetToken(null);
    setNewPassword('');
    setConfirmNewPassword('');
    setExpiresSeconds(0);
    setCooldownSeconds(0);
    setLoading(false);
    setResending(false);
    setError(null);
    setSuccessMsg(null);
  };

  const handlePrimaryFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError(t.emailRequired);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError(t.invalidEmail);
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        if (!password) {
          setError(t.passwordRequired);
          setLoading(false);
          return;
        }
        const result = await loginWithEmail(cleanEmail, password, lang);
        onSuccess(result.user, result.profile, result.claims);
        onClose();
        return;
      }

      if (mode === 'register') {
        if (!allowRegistrations) {
          setError(
            lang === 'si'
              ? 'නව ගිණුම් ලියාපදිංචිය දැනට පරිපාලක විසින් තාවකාලිකව අත්හිටුවා ඇත.'
              : 'New user registrations are currently paused by the Super Administrator.'
          );
          setLoading(false);
          return;
        }
        if (displayName.trim().length < 2) {
          setError(t.fullNameRequired);
          setLoading(false);
          return;
        }
        const pwdError = validateNewPasswordClient(password, lang);
        if (pwdError) {
          setError(pwdError);
          setLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          setError(t.passwordMismatch);
          setLoading(false);
          return;
        }

        const { data } = await requestRegistrationOtp({
          displayName: displayName.trim(),
          email: cleanEmail,
          password,
          confirmPassword,
          lang,
        });

        if (!data.ok) {
          setError(data.error || 'Could not send verification code.');
          setLoading(false);
          return;
        }

        setEmail(cleanEmail);
        setOtpCode('');
        setRegRetryToken(null);
        setExpiresSeconds(data.expiresInSeconds ?? 300);
        setCooldownSeconds(data.cooldownSeconds ?? 60);
        setStep('register-otp');
        setSuccessMsg(
          lang === 'si'
            ? 'ඔබගේ ඊමේල් ලිපිනයට ඉලක්කම් 6 ක සත්‍යාපන කේතයක් යවන ලදී.'
            : 'A 6-digit verification code has been sent to your email address.'
        );
        return;
      }

      // Forgot Password — Step 1: Request OTP (enumeration-safe)
      const { data } = await requestPasswordResetOtp({
        email: cleanEmail,
        lang,
      });

      if (!data.ok) {
        setError(data.error || 'Could not process password reset request.');
        setLoading(false);
        return;
      }

      setEmail(cleanEmail);
      setOtpCode('');
      setResetToken(null);
      setExpiresSeconds(data.expiresInSeconds ?? 300);
      setCooldownSeconds(data.cooldownSeconds ?? 60);
      setStep('reset-otp');
      setSuccessMsg(t.resetSuccess);
    } catch (err) {
      setError(formatAuthError(err, lang));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyRegistrationOtp = async (overrideCode?: string) => {
    const code = (overrideCode ?? otpCode).replace(/\D/g, '');
    setError(null);
    setSuccessMsg(null);

    if (!regRetryToken && code.length !== 6) {
      setError(t.otpIncomplete);
      return;
    }

    setLoading(true);
    try {
      const { data } = await verifyRegistrationOtp({
        email: email.trim().toLowerCase(),
        otp: regRetryToken ? undefined : code,
        retryToken: regRetryToken || undefined,
        displayName: displayName.trim(),
        password,
        lang,
      });

      if (!data.ok) {
        if (data.retryToken) {
          setRegRetryToken(data.retryToken);
        }
        setError(data.error || 'Verification failed. Please try again.');
        setLoading(false);
        return;
      }

      // Account verified & created via Admin SDK -> sign in normally to obtain Firebase ID token
      setSuccessMsg(t.emailVerifiedCreating);
      setRegRetryToken(null);
      setOtpCode('');
      const loginResult = await loginWithEmail(email.trim().toLowerCase(), password, lang);
      onSuccess(loginResult.user, loginResult.profile, loginResult.claims);
      onClose();
    } catch (err) {
      setError(formatAuthError(err, lang));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyResetOtp = async (overrideCode?: string) => {
    const code = (overrideCode ?? otpCode).replace(/\D/g, '');
    setError(null);
    setSuccessMsg(null);

    if (code.length !== 6) {
      setError(t.otpIncomplete);
      return;
    }

    setLoading(true);
    try {
      const { data } = await verifyPasswordResetOtp({
        email: email.trim().toLowerCase(),
        otp: code,
      });

      if (!data.ok || !data.resetToken) {
        setError(data.error || 'Invalid or expired verification code.');
        setLoading(false);
        return;
      }

      setResetToken(data.resetToken);
      setOtpCode('');
      setNewPassword('');
      setConfirmNewPassword('');
      setStep('reset-new-password');
      setSuccessMsg(
        lang === 'si'
          ? 'කේතය සත්‍යාපනය විය. දැන් ඔබගේ නව මුරපදය ඇතුළත් කරන්න.'
          : 'Code verified. Please enter your new password below.'
      );
    } catch (err) {
      setError(formatAuthError(err, lang));
    } finally {
      setLoading(false);
    }
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!resetToken) {
      setError(t.otpExpired);
      setStep('form');
      return;
    }

    const pwdError = validateNewPasswordClient(newPassword, lang);
    if (pwdError) {
      setError(pwdError);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError(t.passwordMismatch);
      return;
    }

    setLoading(true);
    try {
      const { data } = await completePasswordReset({
        email: email.trim().toLowerCase(),
        resetToken,
        newPassword,
        confirmPassword: confirmNewPassword,
      });

      if (!data.ok) {
        setError(data.error || 'Could not update password. Please try again.');
        setLoading(false);
        return;
      }

      setResetToken(null);
      setPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setMode('login');
      setStep('form');
      setSuccessMsg(t.resetCompleted);
    } catch (err) {
      setError(formatAuthError(err, lang));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldownSeconds > 0 || resending) return;
    setError(null);
    setSuccessMsg(null);
    setResending(true);

    try {
      const purpose = step === 'register-otp' ? 'register' : 'password_reset';
      const { data } = await resendOtpCode({
        email: email.trim().toLowerCase(),
        purpose,
        displayName: purpose === 'register' ? displayName.trim() : undefined,
        lang,
      });

      if (!data.ok) {
        if (typeof data.retryAfterSeconds === 'number') {
          setCooldownSeconds(data.retryAfterSeconds);
        }
        setError(data.error || 'Could not resend verification code.');
        return;
      }

      setOtpCode('');
      setRegRetryToken(null);
      setExpiresSeconds(data.expiresInSeconds ?? 300);
      setCooldownSeconds(data.cooldownSeconds ?? 60);
      setSuccessMsg(
        lang === 'si'
          ? 'නව ඉලක්කම් 6 ක සත්‍යාපන කේතයක් යවන ලදී.'
          : 'A new 6-digit verification code has been sent.'
      );
    } catch (err) {
      setError(formatAuthError(err, lang));
    } finally {
      setResending(false);
    }
  };

  const isOtpStep = step === 'register-otp' || step === 'reset-otp';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--nl-border)]">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/logo_fafb7d08.png"
              alt="PrasaTek NetLab logo"
              className="w-7 h-7 object-contain"
            />
            <h2 id="auth-modal-title" className="text-base font-semibold">
              {isOtpStep
                ? t.otpSentTitle
                : step === 'reset-new-password'
                ? t.newPasswordTitle
                : mode === 'login'
                ? t.signInTitle
                : mode === 'register'
                ? t.registerTitle
                : t.resetTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-[var(--nl-text-primary)] rounded-lg hover:bg-slate-800/30 transition-colors"
            aria-label="Close authentication modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {step === 'form' && (
            <div className="flex p-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg mb-5">
              <button
                type="button"
                onClick={() => resetTransientState('login')}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-[var(--nl-text-primary)]'
                }`}
              >
                {t.signInTab}
              </button>
              <button
                type="button"
                onClick={() => resetTransientState('register')}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-[var(--nl-text-primary)]'
                }`}
              >
                {t.registerTab}
              </button>
              <button
                type="button"
                onClick={() => resetTransientState('reset')}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === 'reset'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-[var(--nl-text-primary)]'
                }`}
              >
                {t.resetTab}
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800/60 text-xs text-red-800 dark:text-red-200">
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Primary Login / Register / Forgot Password Email Form */}
          {step === 'form' && (
            <form onSubmit={handlePrimaryFormSubmit} noValidate className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    {t.fullName}
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Engineer Name"
                    autoComplete="name"
                    className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  {t.email}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@prasatek.lk"
                  autoComplete="email"
                  className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
                />
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-400">
                      {t.password}
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => resetTransientState('reset')}
                        className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline"
                      >
                        {t.forgotPasswordLink}
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? t.passwordHint : 'Enter your password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
                  />
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    {t.confirmPassword}
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                aria-busy={loading}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-sky-600 hover:bg-sky-500 disabled:bg-sky-600/75 disabled:text-white disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
                <span>
                  {loading
                    ? mode === 'login'
                      ? t.signingIn
                      : t.sendingCode
                    : mode === 'login'
                    ? t.signInBtn
                    : mode === 'register'
                    ? t.registerBtn
                    : t.resetBtn}
                </span>
              </button>
            </form>
          )}

          {/* OTP Verification Step (Registration & Password Reset) */}
          {isOtpStep && (
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center gap-2">
                <div className="w-11 h-11 rounded-full bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-500">
                  <Mail className="w-5 h-5" />
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {t.otpSentSub}{' '}
                  <span className="font-semibold text-[var(--nl-text-primary)] break-all">
                    {email}
                  </span>
                </p>
              </div>

              {!regRetryToken && (
                <OtpInput
                  value={otpCode}
                  onChange={setOtpCode}
                  disabled={loading}
                  hasError={Boolean(error)}
                  onComplete={(code) => {
                    if (step === 'register-otp') {
                      void handleVerifyRegistrationOtp(code);
                    } else {
                      void handleVerifyResetOtp(code);
                    }
                  }}
                />
              )}

              <div className="text-center text-xs font-mono">
                {expiresSeconds > 0 ? (
                  <span className="text-sky-600 dark:text-sky-400">
                    {t.otpExpiresIn} {formatOtpCountdown(expiresSeconds)}
                  </span>
                ) : (
                  <span className="text-amber-600 dark:text-amber-400">{t.otpExpired}</span>
                )}
              </div>

              <button
                type="button"
                disabled={loading || (!regRetryToken && otpCode.length !== 6)}
                aria-busy={loading}
                onClick={() => {
                  if (loading) return;
                  if (step === 'register-otp') {
                    void handleVerifyRegistrationOtp();
                  } else {
                    void handleVerifyResetOtp();
                  }
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-sky-600 hover:bg-sky-500 disabled:bg-sky-600/60 disabled:text-white disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {loading
                    ? t.verifyingCode
                    : regRetryToken
                    ? t.retryCreateBtn
                    : t.verifyBtn}
                </span>
              </button>

              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('form');
                    setOtpCode('');
                    setRegRetryToken(null);
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-[var(--nl-text-primary)] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t.changeEmail}</span>
                </button>

                <button
                  type="button"
                  disabled={cooldownSeconds > 0 || resending || loading}
                  onClick={() => void handleResend()}
                  className="inline-flex items-center gap-1.5 text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50 disabled:no-underline font-medium"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                  <span>
                    {cooldownSeconds > 0
                      ? `${t.resendIn} ${cooldownSeconds}s`
                      : t.resendCode}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* New Password Step (after Reset OTP Verified) */}
          {step === 'reset-new-password' && (
            <form onSubmit={handleCompletePasswordReset} className="space-y-4">
              <div className="flex items-center gap-2.5 p-3 rounded-lg bg-sky-500/10 border border-sky-500/30 text-xs text-sky-700 dark:text-sky-200">
                <KeyRound className="w-4 h-4 shrink-0" />
                <span className="truncate">{email}</span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  {t.newPasswordLabel}
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t.passwordHint}
                  autoComplete="new-password"
                  className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  {t.confirmNewPasswordLabel}
                </label>
                <input
                  type="password"
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                aria-busy={loading}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-sky-600 hover:bg-sky-500 disabled:bg-sky-600/75 disabled:text-white disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
                <span>{loading ? t.updatingPassword : t.updatePasswordBtn}</span>
              </button>
            </form>
          )}

          <div className="mt-4 pt-4 border-t border-[var(--nl-border)] flex items-center justify-between text-xs text-slate-400">
            <span>{t.guestPrompt}</span>
            <button
              type="button"
              onClick={onClose}
              className="text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300 font-medium whitespace-nowrap"
            >
              {t.continueGuest}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
