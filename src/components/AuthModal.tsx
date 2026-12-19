import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { X, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { UI_TRANSLATIONS } from '../i18n/translations';
import {
  formatAuthError,
  loginWithEmail,
  registerWithEmail,
  sendPasswordReset,
} from '../services/authService';
import type { AuthClaims, LanguageCode, UserProfile } from '../types/academy';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register' | 'reset';
  allowRegistrations?: boolean;
  lang: LanguageCode;
  onClose: () => void;
  onSuccess: (user: User, profile: UserProfile, claims: AuthClaims) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  allowRegistrations = true,
  lang,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const t = UI_TRANSLATIONS[lang].auth;

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setSuccessMsg(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!email.trim()) {
      setError(t.emailRequired);
      return;
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        await sendPasswordReset(email);
        setSuccessMsg(t.resetSuccess);
        setLoading(false);
        return;
      }

      if (!password) {
        setError(t.passwordRequired);
        setLoading(false);
        return;
      }

      if (mode === 'login') {
        const result = await loginWithEmail(email, password, lang);
        onSuccess(result.user, result.profile, result.claims);
        onClose();
      } else {
        if (!allowRegistrations) {
          setError(
            lang === 'si'
              ? 'නව ගිණුම් ලියාපදිංචිය දැනට පරිපාලක විසින් තාවකාලිකව අත්හිටුවා ඇත.'
              : 'New user registrations are currently paused by the Super Administrator.'
          );
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          setError(t.passwordTooShort);
          setLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          setError(t.passwordMismatch);
          setLoading(false);
          return;
        }
        const result = await registerWithEmail(email, password, displayName, lang);
        onSuccess(result.user, result.profile, result.claims);
        onClose();
      }
    } catch (err) {
      setError(formatAuthError(err, lang));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--nl-border)]">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/logo_fafb7d08.png"
              alt="PrasaTek NetLab logo"
              className="w-7 h-7 object-contain"
            />
            <h2 id="auth-modal-title" className="text-base font-semibold">
              {mode === 'login'
                ? t.signInTitle
                : mode === 'register'
                ? t.registerTitle
                : t.resetTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-lg hover:bg-slate-800/40 transition-colors"
            aria-label="Close authentication modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          <div className="flex p-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.signInTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.registerTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'reset'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.resetTab}
            </button>
          </div>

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

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  {t.fullName}
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Engineer Name"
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
                placeholder="you@prasatek.com"
                className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  {t.password}
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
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
                  className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {mode === 'login'
                  ? t.signInBtn
                  : mode === 'register'
                  ? t.registerBtn
                  : t.resetBtn}
              </span>
            </button>
          </form>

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
