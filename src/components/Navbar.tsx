import React from 'react';
import type { User } from 'firebase/auth';
import {
  Camera,
  Globe2,
  GraduationCap,
  LogOut,
  Moon,
  Shield,
  Sun,
  User as UserIcon,
  Wrench,
} from 'lucide-react';
import { UI_TRANSLATIONS } from '../i18n/translations';
import type { LanguageCode } from '../types/academy';

interface NavbarProps {
  currentView: 'dashboard' | 'academy' | 'workspace' | 'cctv' | 'admin';
  onNavigate: (view: 'dashboard' | 'academy' | 'workspace' | 'cctv' | 'admin') => void;
  hasActiveProject: boolean;
  activeProjectIsCctv?: boolean;
  user: User | null;
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
  lang: LanguageCode;
  onToggleLang: (lang: LanguageCode) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenTools: () => void;
  onOpenAdmin?: () => void;
  onOpenProfile: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  hasActiveProject,
  activeProjectIsCctv = false,
  user,
  isAdmin = false,
  isSuperAdmin = false,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  onOpenTools,
  onOpenAdmin,
  onOpenProfile,
  onOpenAuth,
  onLogout,
}) => {
  const t = UI_TRANSLATIONS[lang].nav;

  return (
    <header className="h-14 shrink-0 bg-[var(--nl-bg-surface-2)] border-b border-[var(--nl-border)] px-3 sm:px-6 flex items-center justify-between gap-4">
      {/* Zone 1: Brand wordmark + official logo */}
      <button
        type="button"
        onClick={() => onNavigate('dashboard')}
        className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-md"
      >
        <img
          src="/assets/aistudio/logo_fafb7d08.png"
          alt="PrasaTek NetLab"
          className="w-7 h-7 object-contain shrink-0"
        />
        <span className="font-display text-sm sm:text-base font-semibold tracking-tight text-[var(--nl-text-primary)]">
          PrasaTek NetLab
        </span>
      </button>

      {/* Zone 2: Clean single-line navigation links */}
      <nav className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium overflow-x-auto">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
            currentView === 'dashboard'
              ? 'border-sky-600 dark:border-sky-400 text-sky-700 dark:text-sky-400 font-semibold'
              : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] border-transparent'
          }`}
        >
          {t.dashboard}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('academy')}
          className={`py-1 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
            currentView === 'academy'
              ? 'border-sky-600 dark:border-sky-400 text-sky-700 dark:text-sky-400 font-semibold'
              : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] border-transparent'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5 shrink-0" />
          <span>{t.academy}</span>
        </button>

        {hasActiveProject && !activeProjectIsCctv && (
          <button
            type="button"
            onClick={() => onNavigate('workspace')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              currentView === 'workspace'
                ? 'border-sky-600 dark:border-sky-400 text-sky-700 dark:text-sky-400 font-semibold'
                : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] border-transparent'
            }`}
          >
            {t.simulator}
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigate('cctv')}
          className={`py-1 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
            currentView === 'cctv'
              ? 'border-cyan-600 dark:border-cyan-400 text-cyan-700 dark:text-cyan-400 font-semibold'
              : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] border-transparent'
          }`}
        >
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span>{t.cctvLab}</span>
        </button>

        <button
          type="button"
          onClick={onOpenTools}
          className="py-1 flex items-center gap-1.5 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] transition-colors whitespace-nowrap shrink-0 border-b-2 border-transparent"
        >
          <Wrench className="w-3.5 h-3.5 shrink-0" />
          <span>{t.tools}</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => (onOpenAdmin ? onOpenAdmin() : onNavigate('admin'))}
            className={`py-1 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
              currentView === 'admin'
                ? 'border-amber-600 dark:border-amber-400 text-amber-700 dark:text-amber-400 font-semibold'
                : 'border-transparent text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300'
            }`}
          >
            <Shield className="w-3.5 h-3.5 shrink-0" />
            <span>{isSuperAdmin ? 'Super Admin' : t.admin}</span>
          </button>
        )}
      </nav>

      {/* Zone 3: Language Switcher, Theme & Account Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div
          className="inline-flex items-center rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] p-0.5 text-[11px]"
          role="group"
          aria-label="Language toggle"
        >
          <Globe2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 mx-1 hidden sm:inline" />
          <button
            type="button"
            onClick={() => onToggleLang('en')}
            className={`px-1.5 py-0.5 rounded font-semibold transition-colors ${
              lang === 'en'
                ? 'bg-sky-600 text-white'
                : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onToggleLang('si')}
            className={`px-1.5 py-0.5 rounded font-semibold transition-colors ${
              lang === 'si'
                ? 'bg-sky-600 text-white'
                : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]'
            }`}
          >
            සිං
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
          aria-label="Toggle color theme"
          className="p-2 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-[var(--nl-text-secondary)] hover:text-sky-600 dark:hover:text-sky-400 hover:border-sky-500 transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {user ? (
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onOpenProfile}
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] rounded-lg hover:border-sky-500 transition-colors max-w-[160px] text-[var(--nl-text-primary)]"
            >
              <UserIcon className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="truncate">{user.displayName || user.email}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              title={t.signOut}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0 text-[var(--nl-text-primary)]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.signOut}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 dark:hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <UserIcon className="w-3.5 h-3.5" />
            <span className="hidden xs:inline sm:inline">{t.signIn}</span>
          </button>
        )}
      </div>
    </header>
  );
};
