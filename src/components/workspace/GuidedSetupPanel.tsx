import React from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Lightbulb,
  Pause,
  Play,
  Sliders,
  Square,
  AlertTriangle,
  ClipboardList,
  FileText,
  Wrench,
} from 'lucide-react';
import type { GuidedStep, GuidedTrack } from '../../engine/guidedSetupEngine';
import type { LanguageCode } from '../../types/academy';
import type { TopologyState } from '../../types/network';

interface GuidedSetupPanelProps {
  track: GuidedTrack;
  stepIndex: number;
  paused: boolean;
  topology: TopologyState;
  lang: LanguageCode;
  blockedMessage?: string | null;
  onPrev: () => void;
  onNext: () => void;
  onTogglePause: () => void;
  onStop: () => void;
  onSwitchTask?: () => void;
  onRestart?: () => void;
  onOpenTargetModal?: (step: GuidedStep) => void;
  onOpenChecklist?: () => void;
  onOpenTroubleshoot?: () => void;
  onOpenReport?: () => void;
}

export const GuidedSetupPanel: React.FC<GuidedSetupPanelProps> = ({
  track,
  stepIndex,
  paused,
  topology,
  lang,
  blockedMessage,
  onPrev,
  onNext,
  onTogglePause,
  onStop,
  onSwitchTask,
  onRestart,
  onOpenTargetModal,
  onOpenChecklist,
  onOpenTroubleshoot,
  onOpenReport,
}) => {
  const step = track.steps[stepIndex];
  if (!step) return null;

  const total = track.steps.length;
  const completedCount = track.steps.filter((s) => s.validate(topology).passed).length;
  const remainingCount = Math.max(0, total - completedCount);
  const validation = step.validate(topology);
  const progressPct = Math.round((completedCount / total) * 100);
  const targetDevice = step.findTargetDevice ? step.findTargetDevice(topology) : undefined;

  return (
    <div className="shrink-0 bg-[var(--nl-bg-surface)] border-b border-sky-500/40 px-4 py-3 text-xs space-y-2.5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="font-semibold text-[var(--nl-text-primary)] truncate">
            {lang === 'si' ? track.name.si : track.name.en}
          </span>
          <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-400 font-mono text-[11px] font-semibold">
            {lang === 'si' ? `පියවර ${stepIndex + 1} / ${total}` : `Step ${stepIndex + 1} / ${total}`}
          </span>
          <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 font-mono text-[10px]">
            {completedCount} done · {remainingCount} left ({progressPct}%)
          </span>
          {paused && (
            <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 text-[11px] font-medium">
              {lang === 'si' ? 'නතර කර ඇත' : 'Paused'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          {step.autoOpenModal && targetDevice && onOpenTargetModal && (
            <button
              type="button"
              onClick={() => onOpenTargetModal(step)}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-50 dark:bg-sky-600/20 border border-sky-300 dark:border-sky-500/40 text-sky-900 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-600/30 rounded-md font-medium"
            >
              <Sliders className="w-3 h-3" />
              <span>{lang === 'si' ? `${targetDevice.name} සකසන්න` : `Configure ${targetDevice.name}`}</span>
            </button>
          )}
          {onOpenChecklist && (
            <button
              type="button"
              onClick={onOpenChecklist}
              className="inline-flex items-center gap-1 px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-emerald-500 rounded-md"
              title="Equipment & Shopping Checklist"
            >
              <ClipboardList className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">Checklist</span>
            </button>
          )}
          {onOpenTroubleshoot && (
            <button
              type="button"
              onClick={onOpenTroubleshoot}
              className="inline-flex items-center gap-1 px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-amber-500 rounded-md"
              title="Open Live Troubleshooter"
            >
              <Wrench className="w-3 h-3 text-amber-600 dark:text-amber-400" />
              <span className="hidden sm:inline">Diagnose</span>
            </button>
          )}
          {onOpenReport && (
            <button
              type="button"
              onClick={onOpenReport}
              className="inline-flex items-center gap-1 px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-sky-500 rounded-md"
              title="Generate Installation Report"
            >
              <FileText className="w-3 h-3 text-sky-600 dark:text-sky-400" />
              <span className="hidden sm:inline">Report</span>
            </button>
          )}
          {onSwitchTask && (
            <button
              type="button"
              onClick={onSwitchTask}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-sky-500 rounded-md"
            >
              <span>{lang === 'si' ? 'වෙනත් කාර්යයක්' : 'Switch Task'}</span>
            </button>
          )}
          {onRestart && stepIndex > 0 && (
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-sky-500 rounded-md"
            >
              <span>{lang === 'si' ? 'මුල සිට' : 'Restart'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onPrev}
            disabled={stepIndex === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-sky-500 disabled:opacity-40 rounded-md"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>{lang === 'si' ? 'පෙර' : 'Prev'}</span>
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-amber-500 rounded-md"
          >
            {paused ? <Play className="w-3 h-3 text-emerald-400" /> : <Pause className="w-3 h-3 text-amber-400" />}
            <span>{paused ? (lang === 'si' ? 'නැවත' : 'Resume') : (lang === 'si' ? 'විරාමය' : 'Pause')}</span>
          </button>
          <button
            type="button"
            onClick={onNext}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-md font-semibold text-white transition-colors ${
              validation.passed
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-sky-600/70 hover:bg-sky-600'
            }`}
          >
            <span>
              {stepIndex + 1 === total
                ? lang === 'si'
                  ? 'අවසන් කරන්න'
                  : 'Finish'
                : validation.passed
                ? lang === 'si'
                  ? 'ඊළඟ'
                  : 'Next'
                : lang === 'si'
                ? 'මඟහරින්න'
                : 'Skip'}
            </span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onStop}
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800/50 text-red-800 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-md"
            title="Stop Guided Mode"
          >
            <Square className="w-3 h-3" />
            <span>{lang === 'si' ? 'නවත්වන්න' : 'Stop'}</span>
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-1.5 bg-[var(--nl-bg-app)] rounded-full overflow-hidden">
        <div
          className="h-full bg-sky-500 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Step Body */}
      {!paused && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-start">
          <div className="lg:col-span-2 space-y-1">
            <div className="font-semibold text-sm text-[var(--nl-text-primary)]">
              {lang === 'si' ? step.title.si : step.title.en}
            </div>
            <p className="text-[var(--nl-text-secondary)] leading-relaxed">
              {lang === 'si' ? step.instruction.si : step.instruction.en}
            </p>
            <div
              className={`inline-flex items-center gap-1.5 mt-1 px-2.5 py-1 rounded border text-[11px] ${
                validation.passed
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-400'
                  : 'bg-amber-50 dark:bg-amber-500/10 border-amber-300 dark:border-amber-500/35 text-amber-900 dark:text-amber-300'
              }`}
            >
              {validation.passed ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {blockedMessage && !validation.passed
                  ? blockedMessage
                  : lang === 'si'
                  ? validation.feedback.si
                  : validation.feedback.en}
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] flex items-start gap-2">
            <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              <span className="font-semibold text-amber-900 dark:text-amber-300 block">
                {lang === 'si' ? 'මෙය අවශ්‍ය ඇයි? (WHY)' : 'Why this step matters:'}
              </span>
              <span className="text-[var(--nl-text-muted)]">
                {lang === 'si' ? step.why.si : step.why.en}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
