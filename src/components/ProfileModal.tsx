import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { X, CheckCircle2, AlertCircle, Loader2, KeyRound } from 'lucide-react';
import {
  formatAuthError,
  sendPasswordReset,
  updateUserDisplayName,
} from '../services/authService';

interface ProfileModalProps {
  isOpen: boolean;
  user: User | null;
  cloudCount: number;
  guestCount: number;
  onClose: () => void;
  onUpdated: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  user,
  cloudCount,
  guestCount,
  onClose,
  onUpdated,
}) => {
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !user) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setError(null);
    try {
      await updateUserDisplayName(displayName);
      setMsg('Profile updated.');
      onUpdated();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSendReset = async () => {
    if (!user.email) return;
    setMsg(null);
    setError(null);
    try {
      await sendPasswordReset(user.email);
      setMsg(`Password reset email sent to ${user.email}.`);
    } catch (err) {
      setError(formatAuthError(err));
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
          <h2 className="text-base font-semibold">User Profile & Account</h2>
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
              <div className="text-slate-400">Cloud Projects</div>
              <div className="text-lg font-semibold font-mono tabular-nums mt-0.5">
                {cloudCount}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Local Guest Projects</div>
              <div className="text-lg font-semibold font-mono tabular-nums mt-0.5">
                {guestCount}
              </div>
            </div>
          </div>

          {msg && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{msg}</span>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-950/40 border border-red-800/60 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Account Email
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
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Network Engineer"
                className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-sm focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleSendReset}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[var(--nl-border)] hover:bg-slate-800/40 rounded-lg transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Reset Password</span>
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium rounded-lg transition-colors"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Profile</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
