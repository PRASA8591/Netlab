import React, { useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  FilePlus2,
  FolderOpen,
  Layers,
  Pencil,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import { CCTV_TEMPLATES } from '../../models/cctvCatalog';
import type { LanguageCode } from '../../types/academy';
import type { CctvSystemMode } from '../../types/cctv';
import type { NetLabProject } from '../../types/network';

interface CctvStartupScreenProps {
  lang: LanguageCode;
  isAuthenticated: boolean;
  cloudProjects: NetLabProject[];
  guestProjects: NetLabProject[];
  lastCctvProject?: NetLabProject | null;
  onResumeProject: (project: NetLabProject) => void;
  onOpenSampleTemplate: (templateId: CctvSystemMode) => Promise<void>;
  onCreateBlankProject: (name: string, systemMode: CctvSystemMode) => Promise<void>;
  onOpenSavedProject: (project: NetLabProject) => void;
  onRenameProject: (project: NetLabProject, newName: string) => Promise<void>;
  onDuplicateProject: (project: NetLabProject) => Promise<void>;
  onDeleteProject: (project: NetLabProject) => Promise<void>;
  onBackToDashboard: () => void;
}

export const CctvStartupScreen: React.FC<CctvStartupScreenProps> = ({
  lang,
  isAuthenticated,
  cloudProjects,
  guestProjects,
  lastCctvProject,
  onResumeProject,
  onOpenSampleTemplate,
  onCreateBlankProject,
  onOpenSavedProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onBackToDashboard,
}) => {
  const [blankName, setBlankName] = useState('My Blank CCTV Project');
  const [blankMode, setBlankMode] = useState<CctvSystemMode>('ip');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const savedCctvProjects = [
    ...(isAuthenticated ? cloudProjects : []),
    ...guestProjects,
  ].filter((p) => p.projectType === 'cctv');

  const handleCreateBlank = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusyId('create-blank');
    try {
      await onCreateBlankProject(blankName.trim() || 'Untitled CCTV Project', blankMode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create blank CCTV project.');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenSample = async (templateId: CctvSystemMode) => {
    setErrorMsg(null);
    setBusyId(`sample-${templateId}`);
    try {
      await onOpenSampleTemplate(templateId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to open sample CCTV project.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--nl-bg-app)] px-4 sm:px-8 py-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--nl-border)] pb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shrink-0">
              <Camera className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--nl-text-primary)]">
                {lang === 'si' ? 'PrasaTek CCTV Lab — ආරම්භක පිටුව' : 'PrasaTek CCTV Lab — Startup'}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--nl-text-muted)]">
                {lang === 'si'
                  ? 'නියැදි ව්‍යාපෘතියක් විවෘත කරන්න, හිස් ව්‍යාපෘතියක් අරඹන්න, හෝ ඔබ සුරැකි CCTV ව්‍යාපෘති තෝරන්න.'
                  : 'Choose how to begin: open a Sample CCTV Project, create a completely blank canvas, or load your saved projects.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {lastCctvProject && (
              <button
                type="button"
                onClick={() => onResumeProject(lastCctvProject)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-600/15 border border-cyan-600/40 dark:border-cyan-500/40 text-cyan-800 dark:text-cyan-300 hover:bg-cyan-600/25 text-xs font-semibold"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Resume "{lastCctvProject.name}"</span>
              </button>
            )}
            <button
              type="button"
              onClick={onBackToDashboard}
              className="px-3.5 py-2 rounded-lg border border-[var(--nl-border)] hover:border-sky-500 text-xs font-medium text-[var(--nl-text-primary)]"
            >
              {lang === 'si' ? 'ප්‍රධාන පුවරුවට' : 'Back to Dashboard'}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-700/60 text-xs text-red-800 dark:text-red-200 flex items-center justify-between">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="text-red-700 dark:text-red-300 hover:text-red-950 dark:hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 3 Primary Startup Options */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {/* Option 1: Open Existing Sample Project */}
          <div className="rounded-2xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-sky-400 font-semibold">
                    Option 1
                  </div>
                  <h2 className="text-sm font-bold text-[var(--nl-text-primary)]">
                    {lang === 'si' ? 'නියැදි ව්‍යාපෘතියක් විවෘත කරන්න' : 'Open Existing Sample Project'}
                  </h2>
                </div>
              </div>
              <p className="text-xs text-[var(--nl-text-muted)] leading-relaxed">
                {lang === 'si'
                  ? 'පූර්ව-සැකසූ Analog, IP PoE Switch, Direct PoE NVR, හෝ Hybrid DVR නියැදි සැලැස්මක් පරීක්ෂා කරන්න.'
                  : 'Explore a ready-made sample architecture (labeled clearly as Sample) to inspect wiring, PoE budgets, and recording.'}
              </p>

              <div className="space-y-2 pt-1">
                {CCTV_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => handleOpenSample(tpl.id)}
                    className="w-full text-left p-2.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-sky-500 transition-colors disabled:opacity-60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--nl-text-primary)]">
                        {lang === 'si' ? tpl.name.si : tpl.name.en}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400 shrink-0">
                        Sample
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--nl-text-muted)] mt-1 line-clamp-2">
                      {lang === 'si' ? tpl.description.si : tpl.description.en}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Option 2: Create Blank Project */}
          <form
            onSubmit={handleCreateBlank}
            className="rounded-2xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <FilePlus2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-semibold">
                    Option 2
                  </div>
                  <h2 className="text-sm font-bold text-[var(--nl-text-primary)]">
                    {lang === 'si' ? 'හිස් CCTV ව්‍යාපෘතියක් සාදන්න' : 'Create Blank Project'}
                  </h2>
                </div>
              </div>
              <p className="text-xs text-[var(--nl-text-muted)] leading-relaxed">
                {lang === 'si'
                  ? 'කිසිදු උපාංගයක් හෝ රැහැනක් නොමැති 100% හිස් පුවරුවකින් ඔබේම CCTV පද්ධතිය ගොඩනඟන්න.'
                  : 'Start with a 100% empty CCTV canvas (0 devices, 0 cables) and design your own topology from scratch.'}
              </p>

              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--nl-text-secondary)] mb-1">
                    {lang === 'si' ? 'ව්‍යාපෘති නාමය' : 'Project Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={blankName}
                    onChange={(e) => setBlankName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs focus:outline-none focus:border-emerald-500"
                    placeholder="e.g. Storefront CCTV Design"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[var(--nl-text-secondary)] mb-1">
                    {lang === 'si' ? 'ආරම්භක පද්ධති ක්‍රමය' : 'Initial System Mode'}
                  </label>
                  <select
                    value={blankMode}
                    onChange={(e) => setBlankMode(e.target.value as CctvSystemMode)}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs focus:outline-none focus:border-emerald-500"
                  >
                    <option value="ip">IP CCTV (PoE Switch + NVR)</option>
                    <option value="analog">Analog CCTV (BNC + DVR)</option>
                    <option value="direct-poe">Direct PoE NVR Setup</option>
                    <option value="hybrid">Hybrid DVR (Analog + IP)</option>
                  </select>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/25 text-[11px] text-emerald-900 dark:text-emerald-300">
                  Opens an empty canvas cleanly. You can turn on 9-category <strong>CCTV GUIDED MODE</strong> inside the workspace whenever needed.
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={busyId !== null}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>
                {busyId === 'create-blank'
                  ? 'Creating Blank Canvas...'
                  : lang === 'si'
                  ? 'හිස් ව්‍යාපෘතිය අරඹන්න'
                  : 'Create Blank CCTV Project'}
              </span>
            </button>
          </form>

          {/* Option 3: Open My Saved Projects */}
          <div className="rounded-2xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3 flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-cyan-500/15 text-cyan-400 flex items-center justify-center shrink-0">
                    <FolderOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-semibold">
                      Option 3
                    </div>
                    <h2 className="text-sm font-bold text-[var(--nl-text-primary)]">
                      {lang === 'si' ? 'මගේ සුරැකි ව්‍යාපෘති' : 'Open My Saved Projects'}
                    </h2>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-[var(--nl-text-muted)]">
                  {savedCctvProjects.length} saved
                </span>
              </div>

              <p className="text-xs text-[var(--nl-text-muted)] leading-relaxed">
                {isAuthenticated
                  ? 'Your Cloud Firestore & Guest CCTV designs. Open, rename, duplicate, or delete cleanly.'
                  : 'Saved locally in Guest Storage. Sign in to sync CCTV designs to Cloud Firestore.'}
              </p>

              <div className="flex-1 max-h-80 overflow-y-auto space-y-2 pr-1">
                {savedCctvProjects.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[var(--nl-text-muted)] border border-dashed border-[var(--nl-border)] rounded-xl">
                    {lang === 'si'
                      ? 'තවම සුරැකි CCTV ව්‍යාපෘති නොමැත. Option 1 හෝ Option 2 තෝරන්න.'
                      : 'No saved CCTV projects yet. Create a Blank Project or open a Sample.'}
                  </div>
                ) : (
                  savedCctvProjects.map((proj) => {
                    const devCount = proj.cctvTopology?.devices.length || 0;
                    const linkCount = proj.cctvTopology?.connections.length || 0;
                    const isRenaming = renamingId === proj.id;
                    const isDeleting = confirmDeleteId === proj.id;

                    return (
                      <div
                        key={proj.id}
                        className="p-3 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            {isRenaming ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  autoFocus
                                  value={renameDraft}
                                  onChange={(e) => setRenameDraft(e.target.value)}
                                  onKeyDown={async (e) => {
                                    if (e.key === 'Enter' && renameDraft.trim()) {
                                      await onRenameProject(proj, renameDraft.trim());
                                      setRenamingId(null);
                                    } else if (e.key === 'Escape') {
                                      setRenamingId(null);
                                    }
                                  }}
                                  className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-sky-500 text-xs focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (renameDraft.trim()) {
                                      await onRenameProject(proj, renameDraft.trim());
                                    }
                                    setRenamingId(null);
                                  }}
                                  className="p-1 text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="text-xs font-semibold text-[var(--nl-text-primary)] truncate">
                                {proj.name}
                              </div>
                            )}
                            <div className="text-[10px] font-mono text-[var(--nl-text-muted)] mt-0.5">
                              {proj.storageType === 'cloud' ? 'Cloud' : 'Local'} · {devCount} devices ·{' '}
                              {linkCount} cables
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onOpenSavedProject(proj)}
                            className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-semibold shrink-0"
                          >
                            Open
                          </button>
                        </div>

                        {isDeleting ? (
                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--nl-border)] text-[11px]">
                            <span className="text-red-700 dark:text-red-300 font-medium">Delete permanently?</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteProject(proj);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-0.5 rounded border border-[var(--nl-border)] text-[var(--nl-text-muted)]"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 pt-1 border-t border-[var(--nl-border)] text-[11px] text-[var(--nl-text-muted)]">
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(proj.id);
                                setRenameDraft(proj.name);
                              }}
                              className="inline-flex items-center gap-1 hover:text-sky-400"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Rename</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicateProject(proj)}
                              className="inline-flex items-center gap-1 hover:text-sky-400"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Duplicate</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(proj.id)}
                              className="inline-flex items-center gap-1 hover:text-red-400 ml-auto"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
