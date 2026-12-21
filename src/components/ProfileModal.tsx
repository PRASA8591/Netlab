import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { X, CheckCircle2, AlertCircle, Loader2, KeyRound } from 'lucide-react';
import { UI_TRANSLATIONS } from '../i18n/translations';
import {
  formatAuthError,
  updateUserDisplayName,
} from '../services/authService';
import { requestPasswordResetOtp } from '../services/otpAuthService';
import type { LanguageCode, UserProfile } from '../types/academy';

interface ProfileModalProps {
  isOpen: boolean;
  user: User | null;
  userProfile: UserProfile | null;
  lang: LanguageCode;
  cloudCount: number;
  guestCount: number;
  onChangeLang: (lang: LanguageCode) => void;
  onClose: () => void;
  onUpdated: (displayName: string, preferredLanguage: LanguageCode) => void;
  onOpenPasswordReset?: (email: string) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  user,
  userProfile,
  lang,
  cloudCount,
  guestCount,
  onChangeLang,
  onClose,
  onUpdated,
  onOpenPasswordReset,
}) => {
  const [displayName, setDisplayName] = useState(
    userProfile?.displayName || user?.displayName || ''
  );
  const [prefLang, setPrefLang] = useState<LanguageCode>(
    userProfile?.preferredLanguage || lang
  );
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const t = UI_TRANSLATIONS[lang].profile;

  useEffect(() => {
    if (isOpen && user) {
      setDisplayName(userProfile?.displayName || user.displayName || '');
      setPrefLang(userProfile?.preferredLanguage || lang);
      setMsg(null);
      setError(null);
    }
  }, [isOpen, user, userProfile, lang]);

  if (!isOpen || !user) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setError(null);
    try {
      await updateUserDisplayName(displayName, prefLang);
      onChangeLang(prefLang);
      setMsg(t.updatedMsg);
      onUpdated(displayName.trim(), prefLang);
    } catch (err) {
      setError(formatAuthError(err, lang));
    } finally {
      setSaving(false);
    }
  };

  const handleSendReset = async () => {
    if (!user.email) return;
    if (onOpenPasswordReset) {
      onClose();
      onOpenPasswordReset(user.email);
      return;
    }
    setMsg(null);
    setError(null);
    try {
      const { data } = await requestPasswordResetOtp({ email: user.email, lang });
      if (!data.ok) {
        setError(data.error || 'Could not send reset code.');
        return;
      }
      setMsg(data.message || `If an account matches ${user.email}, a 6-digit reset code has been sent.`);
    } catch (err) {
      setError(formatAuthError(err, lang));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--nl-border)]">
          <h2 className="text-base font-semibold">{t.title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-lg"
            aria-label="Close profile"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm">
          <div className="grid grid-cols-2 gap-3 p-3.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs">
            <div>
              <div className="text-slate-400">{t.cloudProjects}</div>
              <div className="text-lg font-semibold font-mono tabular-nums mt-0.5">
                {cloudCount}
              </div>
            </div>
            <div>
              <div className="text-slate-400">{t.guestProjects}</div>
              <div className="text-lg font-semibold font-mono tabular-nums mt-0.5">
                {guestCount}
              </div>
            </div>
          </div>

          {msg && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{msg}</span>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800/60 text-xs text-red-800 dark:text-red-200">
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  {t.accountEmail}
                </label>
                <input
                  type="text"
                  disabled
                  value={user.email || ''}
                  className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  {t.roleLabel}
                </label>
                <input
                  type="text"
                  disabled
                  value={(userProfile?.role || 'student').toUpperCase()}
                  className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs font-mono text-sky-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                {t.displayName}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Network Engineer"
                className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                {t.preferredLang}
              </label>
              <select
                value={prefLang}
                onChange={(e) => setPrefLang(e.target.value as LanguageCode)}
                className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
              >
                <option value="en">English (EN)</option>
                <option value="si">සිංහල (Sinhala)</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleSendReset}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[var(--nl-border)] hover:bg-slate-800/40 rounded-lg transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{t.resetPassword}</span>
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium rounded-lg transition-colors"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{t.saveProfile}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
