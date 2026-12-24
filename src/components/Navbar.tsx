import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Camera,
  ChevronDown,
  Globe2,
  GraduationCap,
  LogOut,
  Monitor,
  Moon,
  Shield,
  Sun,
  Target,
  Trophy,
  Tv,
  User as UserIcon,
  Wrench,
} from 'lucide-react';
import { UI_TRANSLATIONS } from '../i18n/translations';
import type { LanguageCode } from '../types/academy';
import type { AppView } from '../types/itWorld';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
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

const IT_WORLD_VIEWS: AppView[] = [
  'office',
  'virtual-pc',
  'traffic',
  'ai-engineer',
  'cctv-control',
  'challenges',
  'career',
  'tools',
  'achievements',
];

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
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuCoords, setMenuCoords] = useState<{ top: number; left: number }>({ top: 56, left: 16 });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const isItWorldActive = IT_WORLD_VIEWS.includes(currentView);

  const toggleItWorldMenu = () => {
    if (!menuOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const menuWidth = 260;
      const clampedLeft = Math.max(
        12,
        Math.min(rect.left, window.innerWidth - menuWidth - 12)
      );
      setMenuCoords({ top: rect.bottom + 8, left: clampedLeft });
    }
    setMenuOpen((o) => !o);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const itWorldItems: Array<{
    view: AppView;
    label: string;
    desc: string;
    icon: React.FC<{ className?: string }>;
    accent: string;
  }> = [
    {
      view: 'office',
      label: lang === 'si' ? 'Virtual IT කාර්යාලය' : 'Virtual IT Office',
      desc: lang === 'si' ? 'Floor Plan + Network + CCTV' : 'Floor plan, VLAN, cables & PoE',
      icon: Building2,
      accent: 'text-sky-500',
    },
    {
      view: 'virtual-pc',
      label: lang === 'si' ? 'Virtual Windows PC' : 'Virtual Windows PC',
      desc: lang === 'si' ? 'Simulated CMD & Settings' : 'CMD, Browser, SMB & Printer',
      icon: Monitor,
      accent: 'text-indigo-500',
    },
    {
      view: 'traffic',
      label: lang === 'si' ? 'Traffic Monitor' : 'Traffic Monitor',
      desc: lang === 'si' ? 'සජීවී පැකට් ප්‍රවාහය' : 'Live ICMP/TCP/DNS/HTTP packets',
      icon: Activity,
      accent: 'text-emerald-500',
    },
    {
      view: 'ai-engineer',
      label: lang === 'si' ? 'AI Network Engineer' : 'AI Network Engineer',
      desc: lang === 'si' ? 'දෝෂ විශ්ලේෂණ සහකරු' : 'Live topology diagnostics chat',
      icon: Bot,
      accent: 'text-violet-500',
    },
    {
      view: 'cctv-control',
      label: lang === 'si' ? 'CCTV පාලන මැදිරිය' : 'CCTV Control Room',
      desc: lang === 'si' ? '1/4/9/16 කැමරා පුවරුව' : 'Multi-cam grid & NVR status',
      icon: Tv,
      accent: 'text-cyan-500',
    },
    {
      view: 'challenges',
      label: lang === 'si' ? 'Network Challenges' : 'Network Challenges',
      desc: lang === 'si' ? 'ප්‍රායෝගික අභියෝග 10' : '10 simulator-validated tasks',
      icon: Target,
      accent: 'text-amber-500',
    },
    {
      view: 'career',
      label: lang === 'si' ? 'IT Career Mode' : 'IT Career Mode',
      desc: lang === 'si' ? 'පාරිභෝගික Tickets 7' : '7 technician job tickets',
      icon: Briefcase,
      accent: 'text-blue-500',
    },
    {
      view: 'tools',
      label: lang === 'si' ? 'IT Tools Center' : 'IT Tools Center',
      desc: lang === 'si' ? 'Subnet, CCTV & Rack' : 'Full calculators & PDF reports',
      icon: Wrench,
      accent: 'text-teal-500',
    },
    {
      view: 'achievements',
      label: lang === 'si' ? 'Leaderboard & Badges' : 'Leaderboard & Badges',
      desc: lang === 'si' ? 'XP, Streaks & සහතික' : 'Rankings, badges & certificates',
      icon: Trophy,
      accent: 'text-orange-500',
    },
  ];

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
      <nav className="flex items-center gap-4 sm:gap-5 text-xs sm:text-sm font-medium overflow-x-auto">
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
          ref={triggerRef}
          type="button"
          onClick={toggleItWorldMenu}
          aria-expanded={menuOpen}
          className={`py-1 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
            isItWorldActive || menuOpen
              ? 'border-indigo-600 dark:border-indigo-400 text-indigo-700 dark:text-indigo-300 font-semibold'
              : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] border-transparent'
          }`}
        >
          <Building2 className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'si' ? 'IT World' : 'IT World'}</span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
        </button>

        <button
          type="button"
          onClick={onOpenTools}
          className="py-1 flex items-center gap-1.5 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] transition-colors whitespace-nowrap shrink-0 border-b-2 border-transparent"
        >
          <Wrench className="w-3.5 h-3.5 shrink-0" />
          <span>{t.tools}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('guide')}
          className={`py-1 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
            currentView === 'guide'
              ? 'border-emerald-600 dark:border-emerald-400 text-emerald-700 dark:text-emerald-400 font-semibold'
              : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] border-transparent'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'si' ? 'භාවිතා කරන ආකාරය' : 'How to Use'}</span>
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

      {/* Fixed-position IT World dropdown (avoids overflow-x-auto clipping) */}
      {menuOpen && (
        <div
          ref={menuRef}
          style={{ top: menuCoords.top, left: menuCoords.left }}
          className="fixed z-50 w-[260px] max-h-[80vh] overflow-y-auto rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] shadow-2xl p-1.5"
        >
          {itWorldItems.map((item) => {
            const Icon = item.icon;
            const active = currentView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate(item.view);
                }}
                className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                  active
                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'hover:bg-[var(--nl-bg-app)] text-[var(--nl-text-primary)]'
                }`}
              >
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${item.accent}`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{item.label}</div>
                  <div className="text-[11px] text-[var(--nl-text-muted)] truncate">{item.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Zone 3: Install App, Language Switcher, Theme & Account Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <PWAInstallButton />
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
