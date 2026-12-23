import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Globe2,
  Lightbulb,
  MapPin,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type { LanguageCode } from '../../../types/academy';
import type { AppView } from '../../../types/itWorld';
import {
  GUIDE_CATEGORIES,
  OFFICE_GUIDE_PART_1,
  type OfficeGuideSection,
} from '../../../data/officeUserGuide';
import { OFFICE_GUIDE_PART_2 } from '../../../data/officeUserGuidePart2';
import {
  APP_GUIDE_MODULES,
  APP_GUIDE_PART_1,
  type AppGuideModuleId,
  type AppGuideSection,
} from '../../../data/appUserGuidePart1';
import { APP_GUIDE_PART_2 } from '../../../data/appUserGuidePart2';

export const OFFICE_USER_GUIDE_SECTIONS: OfficeGuideSection[] = [
  ...OFFICE_GUIDE_PART_1,
  ...OFFICE_GUIDE_PART_2,
];

export const APP_USER_GUIDE_SECTIONS: AppGuideSection[] = [
  ...APP_GUIDE_PART_1,
  ...APP_GUIDE_PART_2,
];

type GuideDiagramKind = NonNullable<AppGuideSection['diagram']> | NonNullable<OfficeGuideSection['diagram']>;

interface UnifiedGuideEntry {
  key: string;
  module: AppGuideModuleId;
  displayNum: string;
  title: { en: string; si: string };
  whatItDoes: { en: string; si: string };
  whyUseful: { en: string; si: string };
  whereToFind: { en: string; si: string };
  steps: { en: string[]; si: string[] };
  controls?: { en: string[]; si: string[] };
  example: { en: string; si: string };
  expectedResult?: { en: string; si: string };
  tips: { en: string[]; si: string[] };
  commonMistakes?: { en: string; si: string };
  diagram?: GuideDiagramKind;
  categoryLabel: { en: string; si: string };
  adminOnly?: boolean;
}

const ALL_ENTRIES: UnifiedGuideEntry[] = [
  ...APP_USER_GUIDE_SECTIONS.map((s) => ({
    key: `app:${s.id}`,
    module: s.module,
    displayNum: String(s.number).padStart(2, '0'),
    title: s.title,
    whatItDoes: s.whatItDoes,
    whyUseful: s.whyUseful,
    whereToFind: s.whereToFind,
    steps: s.steps,
    controls: s.controls,
    example: s.example,
    expectedResult: s.expectedResult,
    tips: s.tips,
    commonMistakes: s.commonMistakes,
    diagram: s.diagram,
    categoryLabel:
      APP_GUIDE_MODULES.find((m) => m.id === s.module)?.label || { en: s.module, si: s.module },
    adminOnly: s.adminOnly,
  })),
  ...OFFICE_USER_GUIDE_SECTIONS.map((s) => ({
    key: `office:${s.id}`,
    module: 'office-builder' as const,
    displayNum: `O${String(s.number).padStart(2, '0')}`,
    title: s.title,
    whatItDoes: s.whatItDoes,
    whyUseful: s.whyUseful,
    whereToFind: s.whereToFind,
    steps: s.steps,
    example: s.example,
    tips: s.tips,
    commonMistakes: s.commonMistakes,
    diagram: s.diagram,
    categoryLabel:
      GUIDE_CATEGORIES.find((c) => c.id === s.category)?.label || { en: 'Office Builder', si: 'Office Builder' },
  })),
];

interface OfficeHowToUseViewProps {
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  onOpenOfficeBuilder: () => void;
  onNavigate?: (view: AppView) => void;
}

const GuideDiagram: React.FC<{ kind: GuideDiagramKind; lang: LanguageCode }> = ({
  kind,
  lang,
}) => {
  if (kind === 'app-overview') {
    return (
      <svg viewBox="0 0 640 160" className="w-full max-w-2xl mx-auto rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-canvas)]">
        <rect x="220" y="12" width="200" height="32" rx="6" fill="#0284c7" />
        <text x="320" y="32" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">
          {lang === 'si' ? 'PrasaTek NetLab Dashboard (/)' : 'PrasaTek NetLab Dashboard (/)'}
        </text>
        <line x1="320" y1="44" x2="320" y2="66" stroke="#64748b" strokeWidth="2" />
        <line x1="70" y1="66" x2="570" y2="66" stroke="#64748b" strokeWidth="2" />
        {[
          { x: 16, w: 108, fill: '#0ea5e9', label: 'Network Sim' },
          { x: 136, w: 108, fill: '#14b8a6', label: 'CCTV Lab' },
          { x: 256, w: 128, fill: '#6366f1', label: 'IT World / Office' },
          { x: 396, w: 108, fill: '#10b981', label: 'Academy (15)' },
          { x: 516, w: 108, fill: '#f59e0b', label: 'Tools Center' },
        ].map((n) => (
          <g key={n.label}>
            <line x1={n.x + n.w / 2} y1="66" x2={n.x + n.w / 2} y2="82" stroke="#64748b" strokeWidth="1.5" />
            <rect x={n.x} y="82" width={n.w} height="34" rx="6" fill={n.fill} />
            <text x={n.x + n.w / 2} y="103" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">
              {n.label}
            </text>
          </g>
        ))}
        <text x="320" y="142" textAnchor="middle" fill="var(--nl-text-muted)" fontSize="9.5">
          {lang === 'si'
            ? 'Guest (localStorage) + Signed-In Cloud Sync (Firebase NetLab) + Bilingual EN | සිංහල'
            : 'Guest (localStorage) + Signed-In Cloud Sync (Firebase netlab-7c157) + Bilingual EN | සිංහල'}
        </text>
      </svg>
    );
  }
  if (kind === 'net-lab') {
    return (
      <svg viewBox="0 0 600 115" className="w-full max-w-xl mx-auto rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-canvas)]">
        <rect x="20" y="34" width="90" height="40" rx="6" fill="#0284c7" />
        <text x="65" y="58" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">PC / Host</text>
        <line x1="110" y1="54" x2="178" y2="54" stroke="#38bdf8" strokeWidth="2.5" />
        <rect x="178" y="34" width="96" height="40" rx="6" fill="#059669" />
        <text x="226" y="58" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">L2/L3 Switch</text>
        <line x1="274" y1="54" x2="342" y2="54" stroke="#818cf8" strokeWidth="2.5" />
        <rect x="342" y="34" width="90" height="40" rx="6" fill="#d97706" />
        <text x="387" y="58" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">Router / FW</text>
        <line x1="432" y1="54" x2="492" y2="54" stroke="#f59e0b" strokeWidth="2.5" />
        <rect x="492" y="34" width="88" height="40" rx="6" fill="#e11d48" />
        <text x="536" y="58" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">Server / WAN</text>
        <text x="300" y="98" textAnchor="middle" fill="var(--nl-text-muted)" fontSize="9">
          {lang === 'si' ? 'Ping • Traceroute • VLAN • DHCP • DNS • HTTP/HTTPS • FTP • SMB • ACL' : 'Ping • Traceroute • VLAN • DHCP • DNS • HTTP/HTTPS • FTP • SMB • ACL'}
        </text>
      </svg>
    );
  }
  if (kind === 'cctv-flow') {
    return (
      <svg viewBox="0 0 600 115" className="w-full max-w-xl mx-auto rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-canvas)]">
        <rect x="18" y="32" width="96" height="40" rx="6" fill="#0d9488" />
        <text x="66" y="56" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">IP / Analog Cam</text>
        <line x1="114" y1="52" x2="168" y2="52" stroke="#2dd4bf" strokeWidth="2.5" />
        <rect x="168" y="32" width="96" height="40" rx="6" fill="#0284c7" />
        <text x="216" y="56" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">PoE Switch</text>
        <line x1="264" y1="52" x2="318" y2="52" stroke="#38bdf8" strokeWidth="2.5" />
        <rect x="318" y="32" width="96" height="40" rx="6" fill="#4f46e5" />
        <text x="366" y="56" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">NVR / DVR / XVR</text>
        <line x1="414" y1="52" x2="466" y2="52" stroke="#f59e0b" strokeWidth="2.5" />
        <rect x="466" y="14" width="114" height="32" rx="6" fill="#334155" />
        <text x="523" y="34" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="700">Monitor (HDMI)</text>
        <rect x="466" y="58" width="114" height="32" rx="6" fill="#b45309" />
        <text x="523" y="78" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="700">HDD (SATA Formatted)</text>
        <line x1="414" y1="52" x2="466" y2="30" stroke="#94a3b8" strokeWidth="1.5" />
        <line x1="414" y1="52" x2="466" y2="74" stroke="#f59e0b" strokeWidth="1.5" />
      </svg>
    );
  }
  if (kind === 'otp-flow') {
    return (
      <svg viewBox="0 0 600 105" className="w-full max-w-xl mx-auto rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-canvas)]">
        {[
          { x: 16, fill: '#0284c7', t: '1. Submit Form' },
          { x: 164, fill: '#6366f1', t: '2. 6-Digit Email OTP' },
          { x: 312, fill: '#0d9488', t: '3. Verify OTP' },
          { x: 460, fill: '#059669', t: '4. Account Verified' },
        ].map((s, idx) => (
          <g key={s.t}>
            <rect x={s.x} y="30" width="124" height="38" rx="6" fill={s.fill} />
            <text x={s.x + 62} y="53" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="700">{s.t}</text>
            {idx < 3 && <line x1={s.x + 124} y1="49" x2={s.x + 148} y2="49" stroke="#64748b" strokeWidth="2" />}
          </g>
        ))}
        <text x="300" y="90" textAnchor="middle" fill="var(--nl-text-muted)" fontSize="9">
          {lang === 'si' ? '5 min TTL • Max 5 attempts • 60s resend cooldown • HMAC-SHA256 server-side' : '5 min TTL • Max 5 attempts • 60s resend cooldown • HMAC-SHA256 server-side'}
        </text>
      </svg>
    );
  }
  if (kind === 'hierarchy') {
    return (
      <svg viewBox="0 0 640 165" className="w-full max-w-2xl mx-auto rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-canvas)]">
        <rect x="230" y="14" width="180" height="32" rx="6" fill="#0284c7" />
        <text x="320" y="34" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">
          {lang === 'si' ? 'ගොඩනැගිල්ල (Building)' : 'Building (Project)'}
        </text>
        <line x1="320" y1="46" x2="320" y2="66" stroke="#64748b" strokeWidth="2" />
        <line x1="110" y1="66" x2="530" y2="66" stroke="#64748b" strokeWidth="2" />
        <rect x="35" y="76" width="150" height="30" rx="6" fill="#e11d48" />
        <text x="110" y="95" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">Central Server Room</text>
        <rect x="245" y="76" width="150" height="30" rx="6" fill="#4f46e5" />
        <text x="320" y="95" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">Floor 1 (IDF Closet)</text>
        <rect x="455" y="76" width="150" height="30" rx="6" fill="#059669" />
        <text x="530" y="95" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">Floor 2 (IDF Closet)</text>
        <line x1="320" y1="106" x2="320" y2="122" stroke="#64748b" strokeWidth="1.5" />
        <rect x="200" y="122" width="110" height="28" rx="5" fill="#0ea5e9" opacity="0.9" />
        <text x="255" y="140" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="600">Accounts • V20</text>
        <rect x="330" y="122" width="110" height="28" rx="5" fill="#8b5cf6" opacity="0.9" />
        <text x="385" y="140" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="600">HR Dept • V22</text>
      </svg>
    );
  }
  if (kind === 'fov') {
    return (
      <svg viewBox="0 0 420 150" className="w-full max-w-md mx-auto rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-canvas)]">
        <rect x="20" y="16" width="380" height="118" rx="6" fill="rgba(14,165,233,0.08)" stroke="#0ea5e9" strokeWidth="2" />
        <path d="M 38 34 L 220 26 A 190 190 0 0 1 135 130 Z" fill="rgba(20,184,166,0.22)" stroke="#2dd4bf" strokeWidth="1.2" />
        <circle cx="38" cy="34" r="9" fill="#0d9488" stroke="#fff" strokeWidth="1.5" />
        <text x="38" y="37" textAnchor="middle" fill="#fff" fontSize="7" fontWeight="700">CAM</text>
        <text x="120" y="88" fill="#2dd4bf" fontSize="10" fontWeight="700">FOV 85° (SIM)</text>
        <text x="325" y="80" textAnchor="middle" fill="#f59e0b" fontSize="10" fontWeight="700">
          {lang === 'si' ? 'Blind Spot ප්‍රදේශය' : 'Blind Spot Area'}
        </text>
      </svg>
    );
  }
  if (kind === 'cabling') {
    return (
      <svg viewBox="0 0 560 110" className="w-full max-w-xl mx-auto rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-canvas)]">
        <rect x="24" y="36" width="84" height="36" rx="6" fill="#0284c7" />
        <text x="66" y="58" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">ACC-PC1</text>
        <line x1="108" y1="54" x2="180" y2="54" stroke="#38bdf8" strokeWidth="2.5" />
        <text x="144" y="46" textAnchor="middle" fill="#38bdf8" fontSize="8">Cat6 UTP</text>
        <rect x="180" y="36" width="90" height="36" rx="6" fill="#0369a1" />
        <text x="225" y="58" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">ACC-SW (L2)</text>
        <line x1="270" y1="54" x2="342" y2="54" stroke="#818cf8" strokeWidth="2.5" />
        <text x="306" y="46" textAnchor="middle" fill="#818cf8" fontSize="8">Uplink</text>
        <rect x="342" y="36" width="90" height="36" rx="6" fill="#4f46e5" />
        <text x="387" y="58" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">FL1-DIST</text>
        <line x1="432" y1="54" x2="480" y2="54" stroke="#f59e0b" strokeWidth="3" />
        <text x="456" y="46" textAnchor="middle" fill="#f59e0b" fontSize="8">Fiber</text>
        <rect x="480" y="36" width="60" height="36" rx="6" fill="#e11d48" />
        <text x="510" y="58" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="700">CORE</text>
      </svg>
    );
  }
  if (kind === 'canvas') {
    return (
      <svg viewBox="0 0 560 150" className="w-full max-w-xl mx-auto rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-canvas)]">
        <defs>
          <pattern id="guide-grid-20" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="560" height="150" fill="url(#guide-grid-20)" />
        <rect x="30" y="20" width="210" height="110" rx="4" fill="rgba(14,165,233,0.10)" stroke="#0ea5e9" strokeWidth="2" />
        <rect x="115" y="17" width="38" height="6" fill="#f59e0b" />
        <text x="135" y="42" textAnchor="middle" fill="#0ea5e9" fontSize="9.5" fontWeight="700">
          {lang === 'si' ? 'Accounts කාමරය' : 'Accounts Room'}
        </text>
        <rect x="54" y="64" width="44" height="24" rx="4" fill="#0284c7" />
        <text x="76" y="79" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="700">PC-1</text>
        <rect x="160" y="64" width="50" height="24" rx="4" fill="#059669" />
        <text x="185" y="79" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="700">SW-L2</text>
        <line x1="98" y1="76" x2="160" y2="76" stroke="#38bdf8" strokeWidth="2" />
        <rect x="290" y="20" width="240" height="110" rx="4" fill="rgba(16,185,129,0.08)" stroke="#10b981" strokeWidth="2" />
        <rect x="287" y="60" width="6" height="30" fill="#38bdf8" />
        <text x="410" y="42" textAnchor="middle" fill="#10b981" fontSize="9.5" fontWeight="700">
          {lang === 'si' ? 'Reception / Door & Window' : 'Reception • Door & Window'}
        </text>
        <text x="410" y="80" textAnchor="middle" fill="var(--nl-text-muted)" fontSize="9">
          {lang === 'si' ? '20px Snap-to-Grid • Room Resize • Focus Filter' : '20px Snap-to-Grid • Room Resize • Focus Filter'}
        </text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 600 120" className="w-full max-w-xl mx-auto rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-canvas)]">
      <rect x="16" y="16" width="176" height="88" rx="8" fill="rgba(14,165,233,0.12)" stroke="#0ea5e9" strokeWidth="1.5" />
      <text x="104" y="36" textAnchor="middle" fill="#0ea5e9" fontSize="10" fontWeight="700">Centralized</text>
      <text x="104" y="58" textAnchor="middle" fill="var(--nl-text-secondary)" fontSize="9">Depts → Floor IDF → Core</text>
      <text x="104" y="76" textAnchor="middle" fill="var(--nl-text-muted)" fontSize="8.5">1 Central Server / NVR</text>
      <rect x="212" y="16" width="176" height="88" rx="8" fill="rgba(16,185,129,0.12)" stroke="#10b981" strokeWidth="1.5" />
      <text x="300" y="36" textAnchor="middle" fill="#10b981" fontSize="10" fontWeight="700">Distributed</text>
      <text x="300" y="58" textAnchor="middle" fill="var(--nl-text-secondary)" fontSize="9">Local Floor / Dept Gear</text>
      <text x="300" y="76" textAnchor="middle" fill="var(--nl-text-muted)" fontSize="8.5">High Fault Isolation</text>
      <rect x="408" y="16" width="176" height="88" rx="8" fill="rgba(139,92,246,0.12)" stroke="#8b5cf6" strokeWidth="1.5" />
      <text x="496" y="36" textAnchor="middle" fill="#8b5cf6" fontSize="10" fontWeight="700">Hybrid / Independent</text>
      <text x="496" y="58" textAnchor="middle" fill="var(--nl-text-secondary)" fontSize="9">Core + Local NVRs</text>
      <text x="496" y="76" textAnchor="middle" fill="var(--nl-text-muted)" fontSize="8.5">Mix as needed</text>
    </svg>
  );
};

export const OfficeHowToUseView: React.FC<OfficeHowToUseViewProps> = ({
  lang,
  onChangeLang,
  onOpenOfficeBuilder,
  onNavigate,
}) => {
  const [search, setSearch] = useState('');
  const [selectedModule, setSelectedModule] = useState<'all' | AppGuideModuleId>('all');
  const [activeKey, setActiveKey] = useState<string>(ALL_ENTRIES[0].key);
  const [openExtras, setOpenExtras] = useState<{ controls: boolean; tips: boolean; mistakes: boolean }>({
    controls: true,
    tips: true,
    mistakes: true,
  });
  const contentScrollRef = useRef<HTMLElement | null>(null);

  const isSi = lang === 'si';

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_ENTRIES.filter((entry) => {
      if (selectedModule !== 'all' && entry.module !== selectedModule) return false;
      if (!q) return true;
      return (
        entry.title.en.toLowerCase().includes(q) ||
        entry.title.si.toLowerCase().includes(q) ||
        entry.whatItDoes.en.toLowerCase().includes(q) ||
        entry.whatItDoes.si.toLowerCase().includes(q) ||
        entry.categoryLabel.en.toLowerCase().includes(q) ||
        entry.categoryLabel.si.toLowerCase().includes(q) ||
        entry.displayNum.toLowerCase().includes(q)
      );
    });
  }, [search, selectedModule]);

  const activeEntry =
    filteredEntries.find((e) => e.key === activeKey) ||
    filteredEntries[0] ||
    ALL_ENTRIES[0];

  const activeIndex = ALL_ENTRIES.findIndex((e) => e.key === activeEntry.key);
  const activeModuleMeta = APP_GUIDE_MODULES.find((m) => m.id === activeEntry.module);

  const selectEntry = (key: string) => {
    setActiveKey(key);
    contentScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[var(--nl-bg-app)] overflow-hidden">
      {/* Header Banner */}
      <header className="px-4 sm:px-6 py-3 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5 text-emerald-500" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold text-[var(--nl-text-primary)] truncate">
              {isSi
                ? 'PrasaTek NetLab — සම්පූර්ණ පරිශීලක මාර්ගෝපදේශය (User Guide)'
                : 'PrasaTek NetLab — Complete Application User Guide'}
            </h1>
            <p className="text-[11px] text-[var(--nl-text-secondary)] truncate">
              {isSi
                ? `මුළු කොටස් ${ALL_ENTRIES.length} (සියලුම මොඩියුල + Office Builder කොටස් 40) — සැමට විවෘතයි`
                : `${ALL_ENTRIES.length} complete bilingual sections (Every module + 40-part Office Builder) — open to every visitor`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="inline-flex items-center rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] p-0.5 text-xs"
            role="group"
            aria-label="Guide language switch"
          >
            <Globe2 className="w-3.5 h-3.5 text-sky-500 mx-1.5" />
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                lang === 'en' ? 'bg-sky-600 text-white' : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('si')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                lang === 'si' ? 'bg-sky-600 text-white' : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]'
              }`}
            >
              සිංහල
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenOfficeBuilder}
            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{isSi ? 'Virtual IT Office' : 'Virtual IT Office'}</span>
          </button>
        </div>
      </header>

      {/* Module Category Tabs */}
      <div className="px-3 sm:px-6 py-2 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)]/60 flex items-center gap-1.5 overflow-x-auto shrink-0">
        <button
          type="button"
          onClick={() => setSelectedModule('all')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap border transition-colors ${
            selectedModule === 'all'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)] border-[var(--nl-border)] hover:border-sky-500'
          }`}
        >
          {isSi ? `සියල්ල (${ALL_ENTRIES.length})` : `All (${ALL_ENTRIES.length})`}
        </button>
        {APP_GUIDE_MODULES.map((mod) => {
          const count = ALL_ENTRIES.filter((e) => e.module === mod.id).length;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => {
                setSelectedModule(mod.id);
                const first = ALL_ENTRIES.find((e) => e.module === mod.id);
                if (first) selectEntry(first.key);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap border transition-colors flex items-center gap-1 ${
                selectedModule === mod.id
                  ? 'bg-sky-600 text-white border-sky-500'
                  : 'bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)] border-[var(--nl-border)] hover:border-sky-500'
              }`}
            >
              {mod.adminOnly && <Shield className="w-3 h-3 text-amber-400" />}
              <span>{mod.label[lang]}</span>
              <span className="opacity-65 font-mono text-[10px]">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Main Split: TOC Sidebar + Content Area */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <aside className="lg:w-80 shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--nl-border)] bg-[var(--nl-bg-surface)] flex flex-col max-h-60 lg:max-h-full">
          <div className="p-3 border-b border-[var(--nl-border)] shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--nl-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isSi ? 'සියලුම මාතෘකා සොයන්න...' : 'Search entire guide...'}
                className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)] focus:outline-none focus:border-sky-500"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--nl-text-muted)]"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
            {filteredEntries.map((entry) => (
              <button
                key={entry.key}
                type="button"
                onClick={() => selectEntry(entry.key)}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-start gap-2 transition-colors ${
                  activeEntry.key === entry.key
                    ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 font-semibold border border-sky-500/35'
                    : 'text-[var(--nl-text-secondary)] hover:bg-[var(--nl-bg-surface-2)] border border-transparent'
                }`}
              >
                <span className="font-mono text-[10px] opacity-65 mt-0.5 shrink-0 w-7">
                  {entry.displayNum}
                </span>
                <span className="leading-snug flex-1">{entry.title[lang]}</span>
                {entry.adminOnly && <Shield className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" />}
              </button>
            ))}
            {filteredEntries.length === 0 && (
              <p className="p-3 text-center text-xs text-[var(--nl-text-muted)]">
                {isSi ? 'ගැලපෙන කොටස් හමු නොවීය.' : 'No sections match your search.'}
              </p>
            )}
          </div>
        </aside>

        {/* Active Guide Content */}
        <main ref={contentScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-8 relative">
          <article className="max-w-3xl mx-auto space-y-5">
            <div className="space-y-2 border-b border-[var(--nl-border)] pb-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-[10px] font-mono font-bold text-sky-500">
                    {activeEntry.displayNum} • {activeIndex + 1} / {ALL_ENTRIES.length}
                  </span>
                  <span className="text-[11px] text-[var(--nl-text-muted)]">
                    {activeEntry.categoryLabel[lang]}
                  </span>
                  {activeEntry.adminOnly && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-bold text-amber-500 flex items-center gap-1">
                      <Shield className="w-3 h-3" />
                      {isSi ? 'පරිපාලකයින්ට පමණි' : 'Admin Only'}
                    </span>
                  )}
                </div>
                {activeModuleMeta?.targetView && onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate(activeModuleMeta.targetView!)}
                    className="px-2.5 py-1 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-sky-500 text-[11px] font-semibold text-sky-500 flex items-center gap-1"
                  >
                    <span>{isSi ? 'මෙම කොටස විවෘත කරන්න' : `Open ${activeModuleMeta.label.en}`}</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--nl-text-primary)]">
                {activeEntry.title[lang]}
              </h2>
            </div>

            {activeEntry.diagram && (
              <div className="p-3 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                <GuideDiagram kind={activeEntry.diagram} lang={lang} />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <section className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-sky-500 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  {isSi ? 'මෙය කරන්නේ කුමක්ද?' : 'What It Does'}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--nl-text-primary)] leading-relaxed">
                  {activeEntry.whatItDoes[lang]}
                </p>
              </section>
              <section className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isSi ? 'මෙය ප්‍රයෝජනවත් වන්නේ ඇයි?' : 'Why It Is Useful'}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--nl-text-primary)] leading-relaxed">
                  {activeEntry.whyUseful[lang]}
                </p>
              </section>
            </div>

            <section className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-start gap-2.5 text-xs sm:text-sm">
              <MapPin className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-indigo-500 dark:text-indigo-300">
                  {isSi ? 'සොයාගත හැකි ස්ථානය: ' : 'Where to Find It: '}
                </strong>
                <span className="text-[var(--nl-text-primary)]">{activeEntry.whereToFind[lang]}</span>
              </div>
            </section>

            <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
              <h3 className="text-sm font-bold text-[var(--nl-text-primary)]">
                {isSi ? 'පියවරෙන් පියවර උපදෙස්' : 'Step-by-Step Instructions'}
              </h3>
              <ol className="space-y-2.5">
                {activeEntry.steps[lang].map((step, i) => (
                  <li key={i} className="flex items-start gap-3 text-xs sm:text-sm text-[var(--nl-text-primary)] leading-relaxed">
                    <span className="w-6 h-6 rounded-full bg-sky-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>

            {activeEntry.controls && activeEntry.controls[lang].length > 0 && (
              <section className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenExtras((p) => ({ ...p, controls: !p.controls }))}
                  className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-sky-500"
                >
                  <span className="flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    {isSi ? 'පවතින පාලන සහ බොත්තම්' : 'Available Controls & Options'}
                  </span>
                  {openExtras.controls ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
                {openExtras.controls && (
                  <ul className="px-6 pb-4 space-y-1.5 text-xs sm:text-sm text-[var(--nl-text-primary)] list-disc">
                    {activeEntry.controls[lang].map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            <section className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-teal-500">
                {isSi ? 'ප්‍රායෝගික උදාහරණය' : 'Practical Example'}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--nl-text-primary)] leading-relaxed">
                {activeEntry.example[lang]}
              </p>
              {activeEntry.expectedResult && (
                <div className="pt-2 border-t border-[var(--nl-border)]/70 text-xs sm:text-sm text-emerald-600 dark:text-emerald-400">
                  <strong>{isSi ? 'බලාපොරොත්තු වන ප්‍රතිඵලය: ' : 'Expected Result: '}</strong>
                  {activeEntry.expectedResult[lang]}
                </div>
              )}
            </section>

            <section className="rounded-xl bg-amber-500/10 border border-amber-500/30 overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenExtras((p) => ({ ...p, tips: !p.tips }))}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-amber-500"
              >
                <span className="flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                  {isSi ? 'වැදගත් උපදෙස් (Tips)' : 'Important Tips'}
                </span>
                {openExtras.tips ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
              {openExtras.tips && (
                <ul className="px-6 pb-4 space-y-1 text-xs sm:text-sm text-[var(--nl-text-primary)] list-disc">
                  {activeEntry.tips[lang].map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              )}
            </section>

            {activeEntry.commonMistakes && (
              <section className="rounded-xl bg-red-500/10 border border-red-500/30 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenExtras((p) => ({ ...p, mistakes: !p.mistakes }))}
                  className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-red-500 dark:text-red-400"
                >
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {isSi ? 'බහුලව සිදුවන වැරදි' : 'Common Mistakes'}
                  </span>
                  {openExtras.mistakes ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
                {openExtras.mistakes && (
                  <p className="px-4 pb-4 text-xs sm:text-sm text-[var(--nl-text-primary)] leading-relaxed">
                    {activeEntry.commonMistakes[lang]}
                  </p>
                )}
              </section>
            )}

            {/* Prev / Next / Back-to-Top Footer */}
            <div className="pt-4 border-t border-[var(--nl-border)] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={activeIndex <= 0}
                onClick={() => {
                  const prev = ALL_ENTRIES[activeIndex - 1];
                  if (prev) selectEntry(prev.key);
                }}
                className="px-3 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-xs font-semibold text-[var(--nl-text-primary)] disabled:opacity-40 flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {isSi ? 'පෙර කොටස' : 'Previous'}
              </button>

              <button
                type="button"
                onClick={() => contentScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-xs font-semibold text-[var(--nl-text-secondary)] hover:text-sky-500 flex items-center gap-1"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                {isSi ? 'ඉහළට' : 'Back to Top'}
              </button>

              <button
                type="button"
                disabled={activeIndex >= ALL_ENTRIES.length - 1}
                onClick={() => {
                  const next = ALL_ENTRIES[activeIndex + 1];
                  if (next) selectEntry(next.key);
                }}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold disabled:opacity-40"
              >
                {isSi ? 'ඊළඟ කොටස →' : 'Next Section →'}
              </button>
            </div>
          </article>
        </main>
      </div>
    </div>
  );
};
