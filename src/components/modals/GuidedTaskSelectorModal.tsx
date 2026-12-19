import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Compass,
  Cpu,
  ListChecks,
  Play,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  checkRequiredDevicesStatus,
  GUIDED_CATEGORIES,
  GUIDED_NETWORK_TRACKS,
  type GuidedCategoryId,
  type GuidedTrack,
} from '../../engine/guidedSetupEngine';
import type { LanguageCode } from '../../types/academy';
import type { DeviceType, TopologyState } from '../../types/network';
import { ResponsiveModal } from '../common/ResponsiveModal';

interface GuidedTaskSelectorModalProps {
  isOpen: boolean;
  topology: TopologyState;
  lang: LanguageCode;
  activeTrackId?: string;
  onClose: () => void;
  onStartTask: (track: GuidedTrack) => void;
  onPlaceRequiredDevice: (type: DeviceType) => void;
}

export const GuidedTaskSelectorModal: React.FC<GuidedTaskSelectorModalProps> = ({
  isOpen,
  topology,
  lang,
  activeTrackId,
  onClose,
  onStartTask,
  onPlaceRequiredDevice,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<GuidedCategoryId>('A');
  const [difficultyFilter, setDifficultyFilter] = useState<
    'all' | 'Beginner' | 'Intermediate' | 'Advanced' | 'Professional'
  >('all');
  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    activeTrackId || GUIDED_NETWORK_TRACKS[0].id
  );
  const [search, setSearch] = useState('');
  const [showRequiredPreview, setShowRequiredPreview] = useState(false);

  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GUIDED_NETWORK_TRACKS.filter((t) => {
      if (!q && (t.categoryId || 'A') !== selectedCategory) return false;
      if (difficultyFilter !== 'all' && (t.difficulty || 'Beginner') !== difficultyFilter)
        return false;
      if (!q) return true;
      return (
        t.name.en.toLowerCase().includes(q) ||
        t.name.si.toLowerCase().includes(q) ||
        t.summary.en.toLowerCase().includes(q) ||
        (t.categoryId || '').toLowerCase() === q
      );
    });
  }, [selectedCategory, difficultyFilter, search]);

  const selectedTrack: GuidedTrack = useMemo(
    () =>
      GUIDED_NETWORK_TRACKS.find((t) => t.id === selectedTrackId) ||
      filteredTracks[0] ||
      GUIDED_NETWORK_TRACKS[0],
    [selectedTrackId, filteredTracks]
  );

  const deviceStatus = useMemo(
    () => checkRequiredDevicesStatus(selectedTrack, topology),
    [selectedTrack, topology]
  );

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-5xl"
      title={
        lang === 'si'
          ? `ජාල මඟපෙන්වන ක්‍රමය (කාණ්ඩ A–H · කාර්යයන් ${GUIDED_NETWORK_TRACKS.length})`
          : `Network Guided Mode (Categories A–H · ${GUIDED_NETWORK_TRACKS.length} Tasks)`
      }
      subtitle={
        lang === 'si'
          ? 'වර්ගය (A–H) සහ කාර්යය තෝරන්න — ඔබේ දැනට පවතින Canvas ව්‍යුහය මැකී නොයයි.'
          : 'Choose a category (A–H) and guided task. Starting Guided Mode preserves your existing canvas.'
      }
      icon={<Compass className="w-5 h-5 text-sky-600 dark:text-sky-400" />}
    >
      <div className="flex flex-col h-full min-h-[60dvh] text-xs">
        {/* Search & Difficulty Filters */}
        <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--surface-secondary)] flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[180px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'si'
                  ? 'කාර්යයන් සොයන්න...'
                  : `Search ${GUIDED_NETWORK_TRACKS.length} guided tasks...`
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

        {/* Body: Categories A-H + Task List + Detail Briefing */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Categories Sidebar (A–H) */}
          <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[var(--border)] p-2.5 overflow-y-auto space-y-1 bg-[var(--surface-secondary)]/50 max-h-48 lg:max-h-none">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] px-2 pb-1">
              {lang === 'si' ? 'වර්ග (A–H)' : 'Categories (A–H)'}
            </div>
            {GUIDED_CATEGORIES.map((cat) => {
              const count = GUIDED_NETWORK_TRACKS.filter(
                (t) => (t.categoryId || 'A') === cat.id
              ).length;
              const active = !search.trim() && selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSelectedCategory(cat.id);
                    const first = GUIDED_NETWORK_TRACKS.find(
                      (t) => (t.categoryId || 'A') === cat.id
                    );
                    if (first) setSelectedTrackId(first.id);
                    setShowRequiredPreview(false);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-sky-50 dark:bg-sky-600/15 border-sky-400 dark:border-sky-500/60 text-sky-900 dark:text-sky-300 font-semibold'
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

          {/* Tasks Column */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[var(--border)] p-2.5 overflow-y-auto space-y-1.5 max-h-60 lg:max-h-none">
            {filteredTracks.length === 0 ? (
              <div className="p-4 text-center text-[var(--text-muted)] border border-dashed border-[var(--border)] rounded-xl">
                No tasks match your current filters.
              </div>
            ) : (
              filteredTracks.map((tpl) => {
                const isSelected = selectedTrack.id === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setSelectedTrackId(tpl.id);
                      setShowRequiredPreview(false);
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border transition-colors space-y-1 ${
                      isSelected
                        ? 'bg-sky-50 dark:bg-sky-600/15 border-sky-500 text-[var(--text-primary)]'
                        : 'bg-[var(--background)] border-[var(--border)] hover:border-sky-500/40'
                    }`}
                  >
                    <div className="font-semibold text-xs text-[var(--text-primary)]">
                      {lang === 'si' ? tpl.name.si : tpl.name.en}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 leading-relaxed">
                      {lang === 'si' ? tpl.summary.si : tpl.summary.en}
                    </p>
                    <div className="flex items-center gap-2 text-[10px] font-mono text-sky-700 dark:text-sky-400">
                      <span>{tpl.difficulty || 'Beginner'}</span>
                      <span>·</span>
                      <span>{tpl.steps.length} steps</span>
                      {tpl.estimatedMinutes && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" />~{tpl.estimatedMinutes}m
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right: Selected Task Briefing & Required Devices */}
          <div className="lg:col-span-5 p-4 overflow-y-auto flex flex-col justify-between gap-4 bg-[var(--background)]/40">
            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-mono text-sky-700 dark:text-sky-400 font-semibold">
                  Category {selectedTrack.categoryId || 'A'} ·{' '}
                  {selectedTrack.difficulty || 'Beginner'} · {selectedTrack.steps.length}{' '}
                  Interactive Steps
                </div>
                <h3 className="text-sm font-bold text-[var(--text-primary)] mt-1">
                  {lang === 'si' ? selectedTrack.name.si : selectedTrack.name.en}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  {lang === 'si' ? selectedTrack.summary.si : selectedTrack.summary.en}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    <span>{lang === 'si' ? 'අවශ්‍ය උපාංග' : 'Required Devices'}</span>
                  </span>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    {deviceStatus.filter((s) => s.satisfied).length} / {deviceStatus.length} ready
                  </span>
                </div>

                {deviceStatus.length === 0 ? (
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Uses devices listed inside Step 1 instructions.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {deviceStatus.map(({ spec, placed, satisfied }) => (
                      <div
                        key={`${spec.type}-${spec.label.en}`}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)]"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                            {satisfied ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            ) : (
                              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                            )}
                            <span className="truncate">
                              {spec.count}× {lang === 'si' ? spec.label.si : spec.label.en}
                            </span>
                          </div>
                          {spec.suggestedIp && showRequiredPreview && (
                            <div className="text-[10px] font-mono text-sky-700 dark:text-sky-400 pl-5">
                              Suggested IP: {spec.suggestedIp}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-[10px] font-mono ${
                              satisfied
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {placed}/{spec.count}
                          </span>
                          {showRequiredPreview && !satisfied && (
                            <button
                              type="button"
                              onClick={() => onPlaceRequiredDevice(spec.type)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-600/25 border border-sky-300 dark:border-sky-500/40 text-sky-900 dark:text-sky-300 hover:bg-sky-100 text-[10px] font-semibold"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Place</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedTrack.requiredCables && (
                <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] space-y-1">
                  <div className="font-semibold text-[var(--text-primary)]">
                    {lang === 'si' ? 'අවශ්‍ය කේබල්' : 'Required Cables'}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {lang === 'si'
                      ? selectedTrack.requiredCables.si
                      : selectedTrack.requiredCables.en}
                  </div>
                </div>
              )}

              {selectedTrack.requiredConfig && (
                <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] space-y-1">
                  <div className="font-semibold text-[var(--text-primary)]">
                    {lang === 'si' ? 'වින්‍යාස සාරාංශය' : 'Required Configuration'}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {lang === 'si'
                      ? selectedTrack.requiredConfig.si
                      : selectedTrack.requiredConfig.en}
                  </div>
                </div>
              )}

              {selectedTrack.expectedResult && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/30 space-y-1">
                  <div className="font-semibold text-emerald-900 dark:text-emerald-300 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'si' ? 'අපේක්ෂිත ප්‍රතිඵලය' : 'Expected Verification Result'}
                    </span>
                  </div>
                  <div className="text-[11px] text-emerald-800 dark:text-emerald-200">
                    {lang === 'si'
                      ? selectedTrack.expectedResult.si
                      : selectedTrack.expectedResult.en}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Action Buttons */}
            <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRequiredPreview((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                  showRequiredPreview
                    ? 'bg-amber-100 dark:bg-amber-500/20 border-amber-400 dark:border-amber-500/60 text-amber-950 dark:text-amber-300'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-primary)] hover:border-sky-500'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                <span>
                  {lang === 'si' ? 'පළමුව අවශ්‍ය උපාංග පෙන්වන්න' : 'Show Required Devices First'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onStartTask(selectedTrack)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow"
              >
                <Play className="w-3.5 h-3.5" />
                <span>
                  {lang === 'si' ? 'මඟපෙන්වන සැකසීම අරඹන්න' : 'Start Guided Setup'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </ResponsiveModal>
  );
};
