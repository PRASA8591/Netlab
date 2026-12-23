import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Building2,
  CheckCircle2,
  Globe2,
  Lightbulb,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { LanguageCode } from '../../../types/academy';
import {
  GUIDE_CATEGORIES,
  OFFICE_GUIDE_PART_1,
  type OfficeGuideSection,
} from '../../../data/officeUserGuide';
import { OFFICE_GUIDE_PART_2 } from '../../../data/officeUserGuidePart2';

export const OFFICE_USER_GUIDE_SECTIONS: OfficeGuideSection[] = [
  ...OFFICE_GUIDE_PART_1,
  ...OFFICE_GUIDE_PART_2,
];

interface OfficeHowToUseViewProps {
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  onOpenOfficeBuilder: () => void;
}

const GuideDiagram: React.FC<{ kind: NonNullable<OfficeGuideSection['diagram']>; lang: LanguageCode }> = ({
  kind,
  lang,
}) => {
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
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeId, setActiveId] = useState<string>(OFFICE_USER_GUIDE_SECTIONS[0].id);

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return OFFICE_USER_GUIDE_SECTIONS.filter((sec) => {
      if (selectedCategory !== 'all' && sec.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        sec.title.en.toLowerCase().includes(q) ||
        sec.title.si.toLowerCase().includes(q) ||
        sec.whatItDoes.en.toLowerCase().includes(q) ||
        sec.whatItDoes.si.toLowerCase().includes(q) ||
        String(sec.number).includes(q)
      );
    });
  }, [search, selectedCategory]);

  const activeSection =
    filteredSections.find((s) => s.id === activeId) ||
    filteredSections[0] ||
    OFFICE_USER_GUIDE_SECTIONS[0];

  const isSi = lang === 'si';

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[var(--nl-bg-app)] overflow-hidden">
      {/* Header Banner */}
      <header className="px-4 sm:px-6 py-3.5 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/35 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5 text-sky-500" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold text-[var(--nl-text-primary)] truncate">
              {isSi
                ? 'භාවිතා කරන ආකාරය — Virtual IT Office මාර්ගෝපදේශය'
                : 'How to Use — Virtual IT Office User Guide'}
            </h1>
            <p className="text-[11px] text-[var(--nl-text-secondary)] truncate">
              {isSi
                ? 'සම්පූර්ණ ද්විභාෂා (English | සිංහල) කොටස් 40ක පියවරෙන් පියවර මාර්ගෝපදේශය'
                : 'Complete 40-section bilingual step-by-step guide — open to every visitor'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Language Switch */}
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
            <span>{isSi ? 'Office Builder විවෘත කරන්න' : 'Open Office Builder'}</span>
          </button>
        </div>
      </header>

      {/* Main Split: TOC Sidebar + Content Area */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Table of Contents */}
        <aside className="lg:w-80 shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--nl-border)] bg-[var(--nl-bg-surface)] flex flex-col max-h-60 lg:max-h-full">
          <div className="p-3 space-y-2 border-b border-[var(--nl-border)] shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--nl-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isSi ? 'මාතෘකාව සොයන්න (1–40)...' : 'Search guide sections (1–40)...'}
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
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[11px] text-[var(--nl-text-primary)]"
            >
              <option value="all">{isSi ? 'සියලුම කොටස් (40)' : 'All Categories (40 sections)'}</option>
              {GUIDE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label[lang]}</option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
            {filteredSections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveId(sec.id)}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-start gap-2 transition-colors ${
                  activeSection.id === sec.id
                    ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 font-semibold border border-sky-500/35'
                    : 'text-[var(--nl-text-secondary)] hover:bg-[var(--nl-bg-surface-2)] border border-transparent'
                }`}
              >
                <span className="font-mono text-[10px] opacity-65 mt-0.5 shrink-0">
                  {String(sec.number).padStart(2, '0')}
                </span>
                <span className="leading-snug">{sec.title[lang]}</span>
              </button>
            ))}
            {filteredSections.length === 0 && (
              <p className="p-3 text-center text-xs text-[var(--nl-text-muted)]">
                {isSi ? 'ගැලපෙන කොටස් හමු නොවීය.' : 'No sections match your search.'}
              </p>
            )}
          </div>
        </aside>

        {/* Active Guide Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-8">
          <article className="max-w-3xl mx-auto space-y-6">
            <div className="space-y-2 border-b border-[var(--nl-border)] pb-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-[10px] font-mono font-bold text-sky-500">
                  {isSi ? `කොටස ${activeSection.number} / 40` : `Section ${activeSection.number} / 40`}
                </span>
                <span className="text-[11px] text-[var(--nl-text-muted)]">
                  {GUIDE_CATEGORIES.find((c) => c.id === activeSection.category)?.label[lang]}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--nl-text-primary)]">
                {activeSection.title[lang]}
              </h2>
            </div>

            {activeSection.diagram && (
              <div className="p-3 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                <GuideDiagram kind={activeSection.diagram} lang={lang} />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <section className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-sky-500 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  {isSi ? 'මෙය කරන්නේ කුමක්ද?' : 'What It Does'}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--nl-text-primary)] leading-relaxed">
                  {activeSection.whatItDoes[lang]}
                </p>
              </section>
              <section className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isSi ? 'මෙය ප්‍රයෝජනවත් වන්නේ ඇයි?' : 'Why It Is Useful'}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--nl-text-primary)] leading-relaxed">
                  {activeSection.whyUseful[lang]}
                </p>
              </section>
            </div>

            <section className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-start gap-2.5 text-xs sm:text-sm">
              <MapPin className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-indigo-500 dark:text-indigo-300">
                  {isSi ? 'සොයාගත හැකි ස්ථානය: ' : 'Where to Find It: '}
                </strong>
                <span className="text-[var(--nl-text-primary)]">{activeSection.whereToFind[lang]}</span>
              </div>
            </section>

            <section className="p-5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3">
              <h3 className="text-sm font-bold text-[var(--nl-text-primary)]">
                {isSi ? 'පියවරෙන් පියවර උපදෙස්' : 'Step-by-Step Instructions'}
              </h3>
              <ol className="space-y-2.5">
                {activeSection.steps[lang].map((step, i) => (
                  <li key={i} className="flex items-start gap-3 text-xs sm:text-sm text-[var(--nl-text-primary)] leading-relaxed">
                    <span className="w-6 h-6 rounded-full bg-sky-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-teal-500">
                {isSi ? 'ප්‍රායෝගික උදාහරණය' : 'Practical Example'}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--nl-text-primary)] leading-relaxed">
                {activeSection.example[lang]}
              </p>
            </section>

            <section className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5" />
                {isSi ? 'වැදගත් උපදෙස් (Tips)' : 'Important Tips'}
              </h3>
              <ul className="space-y-1 text-xs sm:text-sm text-[var(--nl-text-primary)] list-disc pl-5">
                {activeSection.tips[lang].map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </section>

            {activeSection.commonMistakes && (
              <section className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs sm:text-sm">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-red-500 dark:text-red-400">
                    {isSi ? 'බහුලව සිදුවන වැරදි: ' : 'Common Mistakes: '}
                  </strong>
                  <span className="text-[var(--nl-text-primary)]">{activeSection.commonMistakes[lang]}</span>
                </div>
              </section>
            )}

            {/* Prev / Next Navigation */}
            <div className="pt-4 border-t border-[var(--nl-border)] flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={activeSection.number <= 1}
                onClick={() => {
                  const prev = OFFICE_USER_GUIDE_SECTIONS.find((s) => s.number === activeSection.number - 1);
                  if (prev) setActiveId(prev.id);
                }}
                className="px-3 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-xs font-semibold text-[var(--nl-text-primary)] disabled:opacity-40 flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {isSi ? 'පෙර කොටස' : 'Previous'}
              </button>
              <button
                type="button"
                disabled={activeSection.number >= OFFICE_USER_GUIDE_SECTIONS.length}
                onClick={() => {
                  const next = OFFICE_USER_GUIDE_SECTIONS.find((s) => s.number === activeSection.number + 1);
                  if (next) setActiveId(next.id);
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
