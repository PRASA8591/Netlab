import React, { useState } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  Play,
  Printer,
  ShieldCheck,
  Trophy,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { CAREER_JOBS } from '../../data/careerJobs';
import { validateChallengeState } from '../../data/challenges';
import type { LanguageCode } from '../../types/academy';
import type { CctvTopologyState } from '../../types/cctv';
import type { CareerJob, CareerJobProgress } from '../../types/itWorld';
import type { TopologyState } from '../../types/network';

interface CareerModeViewProps {
  lang: LanguageCode;
  progress: Record<string, CareerJobProgress>;
  activeNetworkTopology: TopologyState | null;
  activeCctvTopology: CctvTopologyState | null;
  hasSavedOfficeProject: boolean;
  onLaunchJob: (job: CareerJob) => void;
  onRecordJobProgress: (record: CareerJobProgress) => void;
}

export const CareerModeView: React.FC<CareerModeViewProps> = ({
  lang,
  progress,
  activeNetworkTopology,
  activeCctvTopology,
  hasSavedOfficeProject,
  onLaunchJob,
  onRecordJobProgress,
}) => {
  const [selectedId, setSelectedId] = useState<string>(CAREER_JOBS[0]?.id || '');
  const [validationState, setValidationState] = useState<{
    jobId: string;
    passed: boolean;
    message: string;
    details: string[];
  } | null>(null);
  const [reportJob, setReportJob] = useState<CareerJob | null>(null);

  const selected = CAREER_JOBS.find((j) => j.id === selectedId) || CAREER_JOBS[0];
  const completedJobs = Object.values(progress).filter((p) => p.status === 'completed').length;
  const totalXp = Object.values(progress).reduce((s, p) => s + (p.xpEarned || 0), 0);

  const handleValidateJob = (job: CareerJob) => {
    if (job.validatorId === 'job-office-reviewed') {
      const passed = hasSavedOfficeProject;
      const msg = passed
        ? 'Combined Virtual IT Office project verified! Ticket closed with report ready.'
        : 'Open Virtual IT Office Builder and save your floor plan project to complete this ticket.';
      setValidationState({
        jobId: job.id,
        passed,
        message: msg,
        details: passed
          ? ['Rooms & equipment layout saved', 'Cable schedule & PoE summary generated']
          : ['Missing saved Virtual IT Office project'],
      });
      if (passed) {
        onRecordJobProgress({
          jobId: job.id,
          status: 'completed',
          xpEarned: job.xpReward,
          completedAt: Date.now(),
          reportSummary: msg,
        });
      }
      return;
    }

    const res = validateChallengeState(
      job.validatorId,
      activeNetworkTopology,
      activeCctvTopology
    );
    setValidationState({ jobId: job.id, ...res });
    onRecordJobProgress({
      jobId: job.id,
      status: res.passed ? 'completed' : 'in-progress',
      xpEarned: res.passed ? job.xpReward : 0,
      completedAt: res.passed ? Date.now() : undefined,
      reportSummary: res.message,
    });
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--nl-bg-app)] text-[var(--nl-text-primary)] p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-[var(--nl-border)] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Briefcase className="w-6 h-6 text-indigo-500" />
              <h1 className="text-xl sm:text-2xl font-display font-semibold">
                {lang === 'si' ? 'IT Technician වෘත්තීය මාදිලිය' : 'IT Technician Career Mode'}
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[var(--nl-text-muted)] mt-1">
              {lang === 'si'
                ? 'සැබෑ පාරිභෝගික support tickets 7ක් විසඳා XP සහ අවසන් සේවා වාර්තා ලබා ගන්න.'
                : 'Take on realistic customer IT & CCTV field tickets, launch the live workspace, validate your fix, and export a client completion report.'}
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <div className="rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] px-3 py-1.5">
              Tickets Closed: <strong>{completedJobs}/{CAREER_JOBS.length}</strong>
            </div>
            <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-indigo-500" />
              <strong>{totalXp} XP</strong>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Job Ticket List */}
          <div className="lg:col-span-5 space-y-2.5">
            {CAREER_JOBS.map((job) => {
              const p = progress[job.id];
              const isSelected = selected?.id === job.id;
              return (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => setSelectedId(job.id)}
                  className={`w-full text-left rounded-xl border p-3.5 transition-all ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-500/5 ring-1 ring-indigo-500/40'
                      : 'border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-indigo-500/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-[10px] font-mono text-[var(--nl-text-muted)]">
                        <span className="font-bold text-indigo-500">{job.ticketNumber}</span>
                        <span>• {job.company}</span>
                        <span>• {job.xpReward} XP</span>
                      </div>
                      <h3 className="text-sm font-semibold mt-0.5">
                        {lang === 'si' ? job.title.si : job.title.en}
                      </h3>
                    </div>
                    {p?.status === 'completed' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    ) : p?.status === 'in-progress' ? (
                      <Wrench className="w-4 h-4 text-amber-500 shrink-0" />
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Ticket Details */}
          {selected && (
            <div className="lg:col-span-7 rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-5 space-y-4 h-fit">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[var(--nl-text-muted)]">
                    <span className="font-bold text-indigo-500">{selected.ticketNumber}</span>
                    <span>•</span>
                    <span>{selected.customerName} ({selected.company})</span>
                  </div>
                  <h2 className="text-lg font-display font-semibold mt-1">
                    {lang === 'si' ? selected.title.si : selected.title.en}
                  </h2>
                </div>
                <div className="flex items-center gap-1 text-xs text-[var(--nl-text-muted)]">
                  <Clock className="w-3.5 h-3.5" /> ~{selected.estimatedMinutes} min
                </div>
              </div>

              <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3.5 text-sm italic text-[var(--nl-text-primary)]">
                {lang === 'si' ? selected.customerRequest.si : selected.customerRequest.en}
              </div>

              <p className="text-sm text-[var(--nl-text-secondary)]">
                {lang === 'si' ? selected.description.si : selected.description.en}
              </p>

              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--nl-text-muted)]">
                  Equipment List
                </h3>
                <div className="flex flex-wrap gap-2">
                  {selected.requiredEquipment.map((eq) => (
                    <span
                      key={eq}
                      className="px-2.5 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-xs"
                    >
                      {eq}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--nl-text-muted)]">
                  Technician Checklist
                </h3>
                <ol className="space-y-1.5 text-xs sm:text-sm">
                  {selected.instructions.map((step, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] px-3 py-2"
                    >
                      <span className="font-mono text-indigo-500 font-bold">{i + 1}.</span>
                      <span>{lang === 'si' ? step.si : step.en}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => onLaunchJob(selected)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold"
                >
                  {selected.mode === 'office' ? (
                    <Building2 className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  Launch Job Lab
                </button>
                <button
                  type="button"
                  onClick={() => handleValidateJob(selected)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm font-semibold"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Validate &amp; Close Ticket
                </button>
                {progress[selected.id]?.status === 'completed' && (
                  <button
                    type="button"
                    onClick={() => setReportJob(selected)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-indigo-500 text-xs sm:text-sm font-semibold"
                  >
                    <FileText className="w-4 h-4" />
                    Final Job Report
                  </button>
                )}
              </div>

              {validationState && validationState.jobId === selected.id && (
                <div
                  className={`rounded-lg border p-3 text-xs space-y-1.5 ${
                    validationState.passed
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-rose-500/40 bg-rose-500/10'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {validationState.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-500" />
                    )}
                    {validationState.message}
                  </div>
                  {validationState.details.map((d, i) => (
                    <div key={i} className="font-mono text-[11px] opacity-90">
                      • {d}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Printable Final Job Report */}
      {reportJob && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-xl shadow-2xl max-w-2xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 print:hidden">
              <span className="font-semibold">Client Completion Report — {reportJob.ticketNumber}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setReportJob(null)}
                  className="p-1.5 rounded hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="space-y-3 text-sm">
              <h2 className="text-xl font-bold">PrasaTek NetLab — Field Service Completion Report</h2>
              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 border rounded p-3">
                <div><strong>Ticket:</strong> {reportJob.ticketNumber}</div>
                <div><strong>Customer:</strong> {reportJob.customerName}</div>
                <div><strong>Company:</strong> {reportJob.company}</div>
                <div><strong>Status:</strong> COMPLETED ({reportJob.xpReward} XP)</div>
              </div>
              <p className="text-xs text-slate-700">{reportJob.description.en}</p>
              <div className="text-xs">
                <strong>Summary:</strong>{' '}
                {progress[reportJob.id]?.reportSummary || 'All live validation checks passed.'}
              </div>
              <div className="text-[11px] text-slate-500 pt-2 border-t">
                Completed: {new Date(progress[reportJob.id]?.completedAt || Date.now()).toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
