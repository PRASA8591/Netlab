import React from 'react';
import type { User } from 'firebase/auth';
import { LogOut, Moon, Sun, User as UserIcon, Wrench } from 'lucide-react';

interface NavbarProps {
  currentView: 'dashboard' | 'workspace';
  onNavigate: (view: 'dashboard' | 'workspace') => void;
  hasActiveProject: boolean;
  user: User | null;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenTools: () => void;
  onOpenProfile: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  hasActiveProject,
  user,
  theme,
  onToggleTheme,
  onOpenTools,
  onOpenProfile,
  onOpenAuth,
  onLogout,
}) => {
  return (
    <header className="h-14 shrink-0 bg-[var(--nl-bg-surface-2)] border-b border-[var(--nl-border)] px-4 sm:px-6 flex items-center justify-between gap-8">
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
        <span className="font-display text-base font-semibold tracking-tight">
          PrasaTek NetLab
        </span>
      </button>

      {/* Zone 2: Clean single-line navigation links */}
      <nav className="flex items-center gap-6 text-sm font-medium">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
            currentView === 'dashboard'
              ? 'border-sky-500 text-sky-400'
              : 'text-slate-400 hover:text-slate-200 border-transparent'
          }`}
        >
          Dashboard
        </button>
        {hasActiveProject && (
          <button
            type="button"
            onClick={() => onNavigate('workspace')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              currentView === 'workspace'
                ? 'border-sky-500 text-sky-400'
                : 'text-slate-400 hover:text-slate-200 border-transparent'
            }`}
          >
            Simulator
          </button>
        )}
        <button
          type="button"
          onClick={onOpenTools}
          className="py-1 flex items-center gap-1.5 text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap shrink-0 border-b-2 border-transparent"
        >
          <Wrench className="w-3.5 h-3.5" />
          <span>Tools</span>
        </button>
      </nav>

      {/* Zone 3: Theme & Account Actions */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
          aria-label="Toggle color theme"
          className="p-2 rounded-lg border border-[var(--nl-border)] text-slate-400 hover:text-sky-400 transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {user ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenProfile}
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-[var(--nl-border)] rounded-lg hover:border-sky-500 transition-colors max-w-[180px]"
            >
              <UserIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="truncate">{user.displayName || user.email}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--nl-border)] hover:bg-slate-800/40 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <UserIcon className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
};
