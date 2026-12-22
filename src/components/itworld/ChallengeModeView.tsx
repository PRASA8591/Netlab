import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Play,
  ShieldCheck,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import { NETWORK_CHALLENGES, validateChallengeState } from '../../data/challenges';
import type { LanguageCode } from '../../types/academy';
import type { CctvTopologyState } from '../../types/cctv';
import type {
  ChallengeCompletionRecord,
  ChallengeDifficulty,
  NetworkChallenge,
} from '../../types/itWorld';
import type { TopologyState } from '../../types/network';

interface ChallengeModeViewProps {
  lang: LanguageCode;
  results: Record<string, ChallengeCompletionRecord>;
  activeNetworkTopology: TopologyState | null;
  activeCctvTopology: CctvTopologyState | null;
  activeChallengeId: string | null;
  onLaunchChallenge: (challenge: NetworkChallenge) => void;
  onRecordResult: (record: ChallengeCompletionRecord) => void;
}

const DIFF_COLORS: Record<ChallengeDifficulty, string> = {
  beginner: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  intermediate: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
  advanced: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  professional: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30',
};

export const ChallengeModeView: React.FC<ChallengeModeViewProps> = ({
  lang,
  results,
  activeNetworkTopology,
  activeCctvTopology,
  activeChallengeId,
  onLaunchChallenge,
  onRecordResult,
}) => {
  const [filter, setFilter] = useState<'all' | ChallengeDifficulty>('all');
  const [selectedId, setSelectedId] = useState<string>(
    activeChallengeId || NETWORK_CHALLENGES[0]?.id || ''
  );
  const [hintsShown, setHintsShown] = useState<Record<string, number>>({});
  const [validationOutput, setValidationOutput] = useState<{
    challengeId: string;
    passed: boolean;
    message: string;
    details: string[];
  } | null>(null);

  const filtered = useMemo(
    () =>
      NETWORK_CHALLENGES.filter((c) => (filter === 'all' ? true : c.difficulty === filter)),
    [filter]
  );

  const selected =
    NETWORK_CHALLENGES.find((c) => c.id === selectedId) || filtered[0] || NETWORK_CHALLENGES[0];

  const completedCount = Object.values(results).filter((r) => r.completed).length;
  const totalPoints = Object.values(results).reduce(
    (sum, r) => sum + (r.completed ? r.score : 0),
    0
  );

  const handleValidate = (challenge: NetworkChallenge) => {
    const res = validateChallengeState(
      challenge.validatorId,
      activeNetworkTopology,
      activeCctvTopology
    );
    setValidationOutput({
      challengeId: challenge.id,
      ...res,
    });
    const usedHints = hintsShown[challenge.id] || 0;
    const adjustedScore = res.passed
      ? Math.max(Math.round(challenge.points * 0.5), challenge.points - usedHints * 10)
      : 0;
    onRecordResult({
      challengeId: challenge.id,
      completed: res.passed,
      score: adjustedScore,
      attempts: (results[challenge.id]?.attempts || 0) + 1,
      completedAt: res.passed ? Date.now() : results[challenge.id]?.completedAt || 0,
    });
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--nl-bg-app)] text-[var(--nl-text-primary)] p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-[var(--nl-border)] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Target className="w-6 h-6 text-sky-500" />
              <h1 className="text-xl sm:text-2xl font-display font-semibold">
                {lang === 'si' ? 'ජාල අභියෝග මාදිලිය (Challenges)' : 'Network Challenge Mode'}
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[var(--nl-text-muted)] mt-1">
              {lang === 'si'
                ? 'සැබෑ Simulator තුළ ගැටළු විසඳා validate කරන්න. පිළිතුරු කෙලින්ම පෙන්වන්නේ නැත; අවශ්‍ය විට පමණක් ඉඟි (hints) ලබා ගන්න.'
                : 'Solve real hands-on scenarios inside the Network or CCTV simulator. Progress is strictly validated against the live topology engine.'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] px-3 py-1.5 text-xs">
              <span className="text-[var(--nl-text-muted)]">Solved:</span>{' '}
              <strong>
                {completedCount}/{NETWORK_CHALLENGES.length}
              </strong>
            </div>
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <strong>{totalPoints} XP</strong>
            </div>
          </div>
        </div>

        {/* Difficulty Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(['all', 'beginner', 'intermediate', 'advanced', 'professional'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setFilter(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border whitespace-nowrap transition-colors ${
                filter === d
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-[var(--nl-bg-surface)] border-[var(--nl-border)] text-[var(--nl-text-secondary)] hover:border-sky-500'
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Challenge List */}
          <div className="lg:col-span-5 space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
            {filtered.map((ch) => {
              const rec = results[ch.id];
              const isSelected = selected?.id === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedId(ch.id)}
                  className={`w-full text-left rounded-xl border p-3.5 transition-all ${
                    isSelected
                      ? 'border-sky-500 bg-sky-500/5 ring-1 ring-sky-500/40'
                      : 'border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-sky-500/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold uppercase rounded border ${
                            DIFF_COLORS[ch.difficulty]
                          }`}
                        >
                          {ch.difficulty}
                        </span>
                        <span className="text-[10px] font-mono text-[var(--nl-text-muted)]">
                          {ch.points} XP · {ch.mode.toUpperCase()}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold">
                        {lang === 'si' ? ch.title.si : ch.title.en}
                      </h3>
                    </div>
                    {rec?.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[var(--nl-text-muted)] shrink-0" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Challenge Detail Panel */}
          {selected && (
            <div className="lg:col-span-7 rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-5 space-y-4 h-fit">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded border ${
                        DIFF_COLORS[selected.difficulty]
                      }`}
                    >
                      {selected.difficulty}
                    </span>
                    <span className="text-xs font-mono text-[var(--nl-text-muted)]">
                      {selected.points} XP max
                    </span>
                    {results[selected.id]?.completed && (
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30">
                        COMPLETED
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-display font-semibold">
                    {lang === 'si' ? selected.title.si : selected.title.en}
                  </h2>
                </div>
              </div>

              <p className="text-sm text-[var(--nl-text-secondary)]">
                {lang === 'si' ? selected.objective.si : selected.objective.en}
              </p>

              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--nl-text-muted)]">
                  {lang === 'si' ? 'අවශ්‍ය කාර්යයන්' : 'Required Tasks'}
                </h3>
                <ul className="space-y-1.5 text-sm">
                  {selected.tasks.map((task, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] px-3 py-2 text-xs sm:text-sm"
                    >
                      <span className="font-mono text-sky-500 font-bold">{idx + 1}.</span>
                      <span>{lang === 'si' ? task.si : task.en}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onLaunchChallenge(selected)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  <Play className="w-4 h-4" />
                  {selected.mode === 'cctv'
                    ? lang === 'si'
                      ? 'CCTV Lab හි විවෘත කරන්න'
                      : 'Open Challenge in CCTV Lab'
                    : lang === 'si'
                    ? 'Simulator හි විවෘත කරන්න'
                    : 'Open Challenge in Simulator'}
                </button>
                <button
                  type="button"
                  onClick={() => handleValidate(selected)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm font-semibold transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {lang === 'si' ? 'වත්මන් Topology පරීක්ෂා කරන්න' : 'Validate Live Topology'}
                </button>
              </div>

              {validationOutput && validationOutput.challengeId === selected.id && (
                <div
                  className={`rounded-lg border p-3.5 text-xs space-y-2 ${
                    validationOutput.passed
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-rose-500/40 bg-rose-500/10'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {validationOutput.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-500" />
                    )}
                    <span>{validationOutput.message}</span>
                  </div>
                  {validationOutput.details.length > 0 && (
                    <ul className="space-y-1 font-mono text-[11px] opacity-90">
                      {validationOutput.details.map((d, i) => (
                        <li key={i}>• {d}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Progressive Optional Hints */}
              <div className="pt-3 border-t border-[var(--nl-border)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--nl-text-muted)] flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5" />
                    {lang === 'si' ? 'විකල්ප ඉඟි (Hints)' : 'Progressive Hints'} (-10 XP per hint)
                  </span>
                  {(hintsShown[selected.id] || 0) < selected.hints.length && (
                    <button
                      type="button"
                      onClick={() =>
                        setHintsShown((prev) => ({
                          ...prev,
                          [selected.id]: (prev[selected.id] || 0) + 1,
                        }))
                      }
                      className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      Reveal Hint {(hintsShown[selected.id] || 0) + 1}/{selected.hints.length}
                    </button>
                  )}
                </div>
                {(hintsShown[selected.id] || 0) > 0 && (
                  <div className="space-y-1.5">
                    {selected.hints.slice(0, hintsShown[selected.id] || 0).map((h, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs"
                      >
                        <strong>Hint {i + 1}:</strong> {lang === 'si' ? h.si : h.en}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
