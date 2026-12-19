import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  GraduationCap,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  CCTV_GUIDED_CATALOG,
  CCTV_GUIDED_CATEGORIES,
  type CctvDifficulty,
  type CctvGuidedCategoryId,
  type CctvGuidedTask,
} from '../../data/cctvGuidedCatalog';
import type { LanguageCode } from '../../types/academy';
import { ResponsiveModal } from '../common/ResponsiveModal';

interface CctvGuidedTaskModalProps {
  isOpen: boolean;
  lang: LanguageCode;
  activeTaskId?: string;
  onClose: () => void;
  onStartTask: (task: CctvGuidedTask) => void;
}

export const CctvGuidedTaskModal: React.FC<CctvGuidedTaskModalProps> = ({
  isOpen,
  lang,
  activeTaskId,
  onClose,
  onStartTask,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<CctvGuidedCategoryId>('A');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | CctvDifficulty>('all');
  const [search, setSearch] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string>(
    activeTaskId || CCTV_GUIDED_CATALOG[0].id
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CCTV_GUIDED_CATALOG.filter((t) => {
      if (!q && t.categoryId !== selectedCategory) return false;
      if (difficultyFilter !== 'all' && t.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      return (
        t.name.en.toLowerCase().includes(q) ||
        t.name.si.toLowerCase().includes(q) ||
        t.summary.en.toLowerCase().includes(q) ||
        t.categoryId.toLowerCase() === q
      );
    });
  }, [selectedCategory, difficultyFilter, search]);

  const selectedTask = useMemo(
    () =>
      CCTV_GUIDED_CATALOG.find((t) => t.id === selectedTaskId) ||
      filteredTasks[0] ||
      CCTV_GUIDED_CATALOG[0],
    [selectedTaskId, filteredTasks]
  );

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-5xl"
      title={
        lang === 'si'
          ? `CCTV මඟපෙන්වන ක්‍රමය (කාණ්ඩ A–I · කාර්යයන් ${CCTV_GUIDED_CATALOG.length})`
          : `CCTV Guided Mode (Categories A–I · ${CCTV_GUIDED_CATALOG.length} Tasks)`
      }
      subtitle={
        lang === 'si'
          ? 'වර්ගය හෝ අපහසුතාව අනුව කාර්යයක් තෝරන්න — ඔබේ Canvas සැලැස්ම මැකී නොයයි.'
          : 'Choose any guided CCTV installation or troubleshooting task. Starting never overwrites your canvas.'
      }
      icon={<GraduationCap className="w-5 h-5 text-amber-600 dark:text-amber-400" />}
    >
      <div className="flex flex-col h-full min-h-[60dvh] text-xs">
        {/* Search & Difficulty Filter Bar */}
        <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--surface-secondary)] flex flex-wrap items-center gap-2 justify-between">
          <div className="relative flex-1 min-w-[180px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'si'
                  ? 'CCTV කාර්යයන් සොයන්න...'
                  : `Search ${CCTV_GUIDED_CATALOG.length} CCTV guided tasks...`
              }
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {(['all', 'Beginner', 'Intermediate', 'Advanced', 'Professional'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setDifficultyFilter(level)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                  difficultyFilter === level
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-[var(--background)] border-[var(--border)] text-[var(--text-secondary)] hover:border-sky-500'
                }`}
              >
                {level === 'all' ? 'All Levels' : level}
              </button>
            ))}
          </div>
        </div>

        {/* 3-Column Responsive Explorer */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
          {/* Categories A-I */}
          <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[var(--border)] p-2.5 overflow-y-auto space-y-1 bg-[var(--surface-secondary)]/50 max-h-48 lg:max-h-none">
            {CCTV_GUIDED_CATEGORIES.map((cat) => {
              const count = CCTV_GUIDED_CATALOG.filter((t) => t.categoryId === cat.id).length;
              const active = !search.trim() && selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSelectedCategory(cat.id);
                    const first = CCTV_GUIDED_CATALOG.find((t) => t.categoryId === cat.id);
                    if (first) setSelectedTaskId(first.id);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-amber-100 dark:bg-amber-500/20 border-amber-400 dark:border-amber-500/60 text-amber-950 dark:text-amber-200 font-semibold'
                      : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface)]'
                  }`}
                >
                  <span className="truncate">{lang === 'si' ? cat.label.si : cat.label.en}</span>
                  <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Task List */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[var(--border)] p-2.5 overflow-y-auto space-y-1.5 max-h-60 lg:max-h-none">
            {filteredTasks.length === 0 ? (
              <div className="p-4 text-center text-[var(--text-muted)] border border-dashed border-[var(--border)] rounded-xl">
                No tasks match your current filters.
              </div>
            ) : (
              filteredTasks.map((task) => {
                const isSelected = selectedTask.id === task.id;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => setSelectedTaskId(task.id)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-colors space-y-1 ${
                      isSelected
                        ? 'bg-sky-50 dark:bg-sky-600/15 border-sky-500 text-[var(--text-primary)]'
                        : 'bg-[var(--background)] border-[var(--border)] hover:border-sky-500/50'
                    }`}
                  >
                    <div className="font-semibold text-xs text-[var(--text-primary)]">
                      {lang === 'si' ? task.name.si : task.name.en}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] line-clamp-2">
                      {lang === 'si' ? task.summary.si : task.summary.en}
                    </p>
                    <div className="flex items-center gap-2 text-[10px] font-mono text-sky-700 dark:text-sky-400">
                      <span>{task.difficulty}</span>
                      <span>·</span>
                      <span>{task.steps.length} steps</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5" />
                        ~{task.estimatedMinutes}m
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Task Briefing */}
          <div className="lg:col-span-5 p-4 overflow-y-auto flex flex-col justify-between gap-4 bg-[var(--background)]/40">
            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-mono font-semibold text-amber-800 dark:text-amber-400">
                  Category {selectedTask.categoryId} · {selectedTask.difficulty} · ~
                  {selectedTask.estimatedMinutes} min · {selectedTask.steps.length} steps
                </div>
                <h3 className="text-sm font-bold text-[var(--text-primary)] mt-1">
                  {lang === 'si' ? selectedTask.name.si : selectedTask.name.en}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  {lang === 'si' ? selectedTask.summary.si : selectedTask.summary.en}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                  <div className="font-semibold text-[var(--text-primary)]">Required Devices</div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {selectedTask.recommendedDevices.en}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                  <div className="font-semibold text-[var(--text-primary)]">Required Cables</div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {selectedTask.requiredCables.en}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                  <div className="font-semibold text-[var(--text-primary)]">
                    Configuration Summary
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {selectedTask.requiredConfig.en}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/35">
                  <div className="font-semibold text-emerald-900 dark:text-emerald-300 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Expected Result</span>
                  </div>
                  <div className="text-[11px] text-emerald-800 dark:text-emerald-200 mt-0.5">
                    {selectedTask.expectedResult.en}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/35">
                  <div className="font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Troubleshooting Tip</span>
                  </div>
                  <div className="text-[11px] text-amber-800 dark:text-amber-200 mt-0.5">
                    {selectedTask.troubleshootingTip.en}
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] space-y-1">
                <div className="font-semibold text-[var(--text-primary)]">Step Checklist</div>
                <ol className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                  {selectedTask.steps.map((st) => (
                    <li key={st.id} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3 h-3 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                      <span>
                        {st.stepNumber}. {lang === 'si' ? st.title.si : st.title.en}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-[var(--border)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onStartTask(selectedTask)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow"
              >
                <Play className="w-3.5 h-3.5" />
                <span>
                  {lang === 'si' ? 'මඟපෙන්වන ස්ථාපනය අරඹන්න' : 'Start Guided Task'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </ResponsiveModal>
  );
};
