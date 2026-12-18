import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Cpu,
  ListChecks,
  Play,
  Plus,
  Search,
  Sparkles,
  X,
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
  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    activeTrackId || GUIDED_NETWORK_TRACKS[0].id
  );
  const [search, setSearch] = useState('');
  const [showRequiredPreview, setShowRequiredPreview] = useState(false);

  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return GUIDED_NETWORK_TRACKS.filter(
        (t) => (t.categoryId || 'A') === selectedCategory
      );
    }
    return GUIDED_NETWORK_TRACKS.filter(
      (t) =>
        t.name.en.toLowerCase().includes(q) ||
        t.name.si.toLowerCase().includes(q) ||
        t.summary.en.toLowerCase().includes(q) ||
        (t.categoryId || '').toLowerCase() === q
    );
  }, [selectedCategory, search]);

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

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Select Guided Network Setup Task"
    >
      <div className="w-full max-w-5xl max-h-[90vh] bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-xs">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[var(--nl-border)] flex flex-wrap items-center justify-between gap-3 bg-[var(--nl-bg-surface-2)]">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[var(--nl-text-primary)]">
                {lang === 'si'
                  ? 'ඔබ සැකසීමට හෝ පරීක්ෂා කිරීමට කැමති ජාලය කුමක්ද?'
                  : 'What do you want to configure, test, or troubleshoot?'}
              </h2>
              <p className="text-[11px] text-[var(--nl-text-muted)]">
                {lang === 'si'
                  ? 'වර්ගය (A–H) සහ කාර්යය තෝරන්න — ඔබේ දැනට පවතින Canvas ව්‍යුහය මැකී නොයයි.'
                  : 'Choose a category (A–H) and guided task. Starting Guided Mode preserves your existing canvas.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'si' ? 'කාර්යයන් සොයන්න...' : 'Search guided tasks...'}
                className="pl-8 pr-3 py-1.5 w-48 sm:w-56 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs focus:outline-none focus:border-sky-500"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Guided Task Selector"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body: Categories A-H + Task List + Detail Briefing */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Categories Sidebar (A–H) */}
          <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[var(--nl-border)] p-3 overflow-y-auto space-y-1 bg-[var(--nl-bg-app)]/50">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--nl-text-muted)] px-2 pb-1">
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
                  className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-sky-600/15 border-sky-500/60 text-sky-300 font-semibold'
                      : 'border-transparent text-[var(--nl-text-secondary)] hover:bg-[var(--nl-bg-surface)]'
                  }`}
                >
                  <span className="truncate">{lang === 'si' ? cat.label.si : cat.label.en}</span>
                  <span className="text-[10px] font-mono text-[var(--nl-text-muted)] shrink-0">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Tasks Column */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[var(--nl-border)] p-3 overflow-y-auto space-y-2">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--nl-text-muted)] px-1">
              {search.trim()
                ? `Matching Tasks (${filteredTracks.length})`
                : lang === 'si'
                ? 'ලබාගත හැකි පුහුණු කාර්යයන්'
                : 'Select Guided Task'}
            </div>
            {filteredTracks.length === 0 ? (
              <div className="p-4 text-center text-[var(--nl-text-muted)] border border-dashed border-[var(--nl-border)] rounded-xl">
                No tasks match "{search}".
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
                    className={`w-full text-left p-3 rounded-xl border transition-colors space-y-1.5 ${
                      isSelected
                        ? 'bg-sky-600/15 border-sky-500 text-[var(--nl-text-primary)]'
                        : 'bg-[var(--nl-bg-app)] border-[var(--nl-border)] hover:border-sky-500/40'
                    }`}
                  >
                    <div className="font-semibold text-xs text-[var(--nl-text-primary)]">
                      {lang === 'si' ? tpl.name.si : tpl.name.en}
                    </div>
                    <p className="text-[11px] text-[var(--nl-text-muted)] line-clamp-2 leading-relaxed">
                      {lang === 'si' ? tpl.summary.si : tpl.summary.en}
                    </p>
                    <div className="flex items-center gap-3 text-[10px] font-mono text-sky-400">
                      <span>{tpl.difficulty || 'Beginner'}</span>
                      <span>·</span>
                      <span>{tpl.steps.length} steps</span>
                      {tpl.estimatedMinutes && (
                        <>
                          <span>·</span>
                          <span>~{tpl.estimatedMinutes} min</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right: Selected Task Briefing & Required Devices */}
          <div className="lg:col-span-5 p-4 overflow-y-auto flex flex-col justify-between gap-4 bg-[var(--nl-bg-app)]/30">
            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-mono text-sky-400 font-semibold">
                  Category {selectedTrack.categoryId || 'A'} · {selectedTrack.difficulty || 'Beginner'} ·{' '}
                  {selectedTrack.steps.length} Interactive Steps
                </div>
                <h3 className="text-sm font-bold text-[var(--nl-text-primary)] mt-1">
                  {lang === 'si' ? selectedTrack.name.si : selectedTrack.name.en}
                </h3>
                <p className="text-xs text-[var(--nl-text-secondary)] mt-1 leading-relaxed">
                  {lang === 'si' ? selectedTrack.summary.si : selectedTrack.summary.en}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--nl-text-primary)] flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-sky-400" />
                    <span>{lang === 'si' ? 'අවශ්‍ය උපාංග' : 'Required Devices'}</span>
                  </span>
                  <span className="text-[11px] font-mono text-[var(--nl-text-muted)]">
                    {deviceStatus.filter((s) => s.satisfied).length} / {deviceStatus.length} ready on canvas
                  </span>
                </div>

                {deviceStatus.length === 0 ? (
                  <div className="text-[11px] text-[var(--nl-text-muted)]">
                    Uses devices listed inside Step 1 instructions.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {deviceStatus.map(({ spec, placed, satisfied }) => (
                      <div
                        key={`${spec.type}-${spec.label.en}`}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--nl-text-primary)] flex items-center gap-1.5">
                            {satisfied ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                            )}
                            <span className="truncate">
                              {spec.count}× {lang === 'si' ? spec.label.si : spec.label.en}
                            </span>
                          </div>
                          {spec.suggestedIp && showRequiredPreview && (
                            <div className="text-[10px] font-mono text-sky-400 pl-5">
                              Suggested IP: {spec.suggestedIp}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-[10px] font-mono ${
                              satisfied ? 'text-emerald-400' : 'text-amber-300'
                            }`}
                          >
                            {placed}/{spec.count}
                          </span>
                          {showRequiredPreview && !satisfied && (
                            <button
                              type="button"
                              onClick={() => onPlaceRequiredDevice(spec.type)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-600/25 border border-sky-500/40 text-sky-300 hover:bg-sky-600/40 text-[10px] font-semibold"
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
                <div className="p-2.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-1">
                  <div className="font-semibold text-[var(--nl-text-primary)]">
                    {lang === 'si' ? 'අවශ්‍ය කේබල්' : 'Required Cables'}
                  </div>
                  <div className="text-[11px] text-[var(--nl-text-muted)]">
                    {lang === 'si' ? selectedTrack.requiredCables.si : selectedTrack.requiredCables.en}
                  </div>
                </div>
              )}

              {selectedTrack.requiredConfig && (
                <div className="p-2.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-1">
                  <div className="font-semibold text-[var(--nl-text-primary)]">
                    {lang === 'si' ? 'වින්‍යාස සාරාංශය' : 'Required Configuration'}
                  </div>
                  <div className="text-[11px] text-[var(--nl-text-muted)]">
                    {lang === 'si' ? selectedTrack.requiredConfig.si : selectedTrack.requiredConfig.en}
                  </div>
                </div>
              )}

              {selectedTrack.expectedResult && (
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 space-y-1">
                  <div className="font-semibold text-emerald-300 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{lang === 'si' ? 'අපේක්ෂිත ප්‍රතිඵලය' : 'Expected Verification Result'}</span>
                  </div>
                  <div className="text-[11px] text-emerald-200/90">
                    {lang === 'si' ? selectedTrack.expectedResult.si : selectedTrack.expectedResult.en}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Action Buttons */}
            <div className="pt-3 border-t border-[var(--nl-border)] flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRequiredPreview((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                  showRequiredPreview
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                    : 'bg-[var(--nl-bg-surface)] border-[var(--nl-border)] text-[var(--nl-text-primary)] hover:border-sky-500'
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
    </div>
  );
};
