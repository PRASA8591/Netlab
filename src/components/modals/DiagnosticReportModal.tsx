import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Download,
  FileJson,
  FileText,
  Printer,
  AlertTriangle,
} from 'lucide-react';
import { diagnoseCctvTopology } from '../../engine/cctvTroubleshooter';
import { diagnoseNetworkTopology } from '../../engine/networkTroubleshooter';
import type { LanguageCode } from '../../types/academy';
import type { CctvTopologyState } from '../../types/cctv';
import type { NetLabProject, TopologyState } from '../../types/network';
import { ResponsiveModal } from '../common/ResponsiveModal';

interface DiagnosticReportModalProps {
  isOpen: boolean;
  mode: 'network' | 'cctv';
  project: NetLabProject;
  lang: LanguageCode;
  networkTopology?: TopologyState;
  cctvTopology?: CctvTopologyState;
  activeTaskTitle?: string;
  activeTaskProgress?: string;
  onClose: () => void;
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const DiagnosticReportModal: React.FC<DiagnosticReportModalProps> = ({
  isOpen,
  mode,
  project,
  networkTopology,
  cctvTopology,
  activeTaskTitle,
  activeTaskProgress,
  onClose,
}) => {
  const reportData = useMemo(() => {
    if (!isOpen) return null;
    if (mode === 'network' && networkTopology) {
      return { kind: 'network' as const, diag: diagnoseNetworkTopology(networkTopology) };
    }
    if (mode === 'cctv' && cctvTopology) {
      return { kind: 'cctv' as const, diag: diagnoseCctvTopology(cctvTopology) };
    }
    return null;
  }, [isOpen, mode, networkTopology, cctvTopology]);

  if (!reportData) return null;

  const generatedAt = new Date().toLocaleString();
  const safeFile = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'netlab-report';

  const buildMarkdown = (): string => {
    const lines: string[] = [
      `# PrasaTek NetLab — ${mode === 'cctv' ? 'CCTV' : 'Network'} Diagnostic & Installation Report`,
      `**Project:** ${project.name}`,
      `**Installation Type:** ${mode === 'cctv' ? 'CCTV Surveillance Simulation' : 'Computer Network Simulation'}`,
      `**Generated:** ${generatedAt}`,
    ];
    if (activeTaskTitle) lines.push(`**Guided Task:** ${activeTaskTitle} (${activeTaskProgress || ''})`);
    lines.push(
      '',
      `> **Simulated Verification Notice:** Results reflect the simulated canvas state only and do not probe physical hardware.`,
      ''
    );

    if (reportData.kind === 'network' && networkTopology) {
      lines.push(`## Overall Status: ${reportData.diag.status.toUpperCase()}`);
      lines.push(`- Devices: ${networkTopology.devices.length} | Links UP: ${reportData.diag.healthyLinks}/${networkTopology.connections.length}`);
      lines.push('', '## Devices Used', '| Name | Type | Power | IPv4 | Mask | Gateway |', '|---|---|---|---|---|---|');
      for (const d of networkTopology.devices) {
        const l3 = d.interfaces.find((i) => i.isL3 && i.ipAddress);
        lines.push(`| ${d.name} | ${d.type} | ${d.powerOn ? 'ON' : 'OFF'} | ${l3?.ipAddress || '—'} | ${l3?.subnetMask || '—'} | ${d.defaultGateway || '—'} |`);
      }
      lines.push('', '## Connections', '| Source | Target | Cable |', '|---|---|---|');
      for (const c of networkTopology.connections) {
        const s = networkTopology.devices.find((d) => d.id === c.sourceDeviceId)?.name || '?';
        const t = networkTopology.devices.find((d) => d.id === c.targetDeviceId)?.name || '?';
        lines.push(`| ${s} | ${t} | ${c.cableType} |`);
      }
      lines.push('', '## Detected Issues & Recommended Solutions');
      if (reportData.diag.findings.length === 0) {
        lines.push('- None detected — topology health nominal.');
      } else {
        for (const f of reportData.diag.findings) {
          lines.push(`- **[${f.severity.toUpperCase()}] ${f.whatFailed.en}** (${f.whereFailed}) — *Fix:* ${f.correctiveAction.en}`);
        }
      }
    } else if (reportData.kind === 'cctv' && cctvTopology) {
      lines.push(`## Overall Status: ${reportData.diag.status.toUpperCase()}`);
      lines.push(`- Cameras Online: ${reportData.diag.onlineCount}/${reportData.diag.totalCameras} | Recording: ${reportData.diag.recordingCount}/${reportData.diag.totalCameras}`);
      lines.push('', '## CCTV Devices', '| Name | Type | Power | IP / Storage |', '|---|---|---|---|');
      for (const d of cctvTopology.devices) {
        const detail = d.cameraConfig?.ipAddress || d.recorderConfig?.ipAddress || (d.storageConfig ? `${d.storageConfig.capacityTb} TB (${d.storageConfig.formatted ? 'Formatted' : 'Unformatted'})` : '—');
        lines.push(`| ${d.name} | ${d.type} | ${d.powerOn ? 'ON' : 'OFF'} | ${detail} |`);
      }
      lines.push('', '## Camera Diagnostic Results');
      for (const cam of reportData.diag.cameraCards) {
        lines.push(`- **${cam.cameraName}** (${cam.signalType.toUpperCase()}) — ${cam.recording ? 'ONLINE & RECORDING' : cam.online ? 'ONLINE (NOT RECORDING)' : 'OFFLINE'} | *Action:* ${cam.suggestedAction.en}`);
      }
    }
    return lines.join('\n');
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      title={`${mode === 'cctv' ? 'CCTV' : 'Network'} Installation & Diagnostic Report`}
      subtitle={`${project.name} · Generated ${generatedAt}`}
      icon={<FileText className="w-5 h-5 text-sky-600 dark:text-sky-400" />}
    >
      <div className="p-4 space-y-4 text-xs overflow-y-auto">
        {/* Export Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-2">
            {reportData.diag.status === 'healthy' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                System Healthy (Simulated)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                Status: {reportData.diag.status.toUpperCase()}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => triggerDownload(`${safeFile}-report.md`, buildMarkdown(), 'text/markdown')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border)] hover:border-sky-500 font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Markdown</span>
            </button>
            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  `${safeFile}-report.json`,
                  JSON.stringify(
                    {
                      project: project.name,
                      mode,
                      generatedAt,
                      activeTaskTitle,
                      activeTaskProgress,
                      report: reportData.diag,
                    },
                    null,
                    2
                  ),
                  'application/json'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border)] hover:border-sky-500 font-medium"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        {/* Summary Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="p-2.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border)]">
            <div className="text-[10px] text-[var(--text-muted)] uppercase">Project</div>
            <div className="font-semibold text-[var(--text-primary)]">{project.name}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border)]">
            <div className="text-[10px] text-[var(--text-muted)] uppercase">Installation Type</div>
            <div className="font-semibold text-[var(--text-primary)]">
              {mode === 'cctv' ? 'CCTV Surveillance' : 'Network Infrastructure'}
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border)]">
            <div className="text-[10px] text-[var(--text-muted)] uppercase">Active Guided Task</div>
            <div className="font-semibold text-[var(--text-primary)] truncate">
              {activeTaskTitle ? `${activeTaskTitle} (${activeTaskProgress || 'active'})` : 'Freeform Lab'}
            </div>
          </div>
        </div>

        {/* Body Content */}
        {reportData.kind === 'network' && networkTopology && (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[var(--surface-secondary)] text-[var(--text-muted)]">
                  <tr>
                    <th className="p-2 border-b border-[var(--border)]">Device</th>
                    <th className="p-2 border-b border-[var(--border)]">Type</th>
                    <th className="p-2 border-b border-[var(--border)]">Power</th>
                    <th className="p-2 border-b border-[var(--border)]">IPv4 / Mask</th>
                    <th className="p-2 border-b border-[var(--border)]">Gateway</th>
                  </tr>
                </thead>
                <tbody>
                  {networkTopology.devices.map((d) => {
                    const l3 = d.interfaces.find((i) => i.isL3 && i.ipAddress);
                    return (
                      <tr key={d.id} className="border-b border-[var(--border)] last:border-0">
                        <td className="p-2 font-semibold text-[var(--text-primary)]">{d.name}</td>
                        <td className="p-2 font-mono">{d.type}</td>
                        <td className="p-2">{d.powerOn ? 'ON' : 'OFF'}</td>
                        <td className="p-2 font-mono">{l3 ? `${l3.ipAddress} / ${l3.subnetMask}` : '—'}</td>
                        <td className="p-2 font-mono">{d.defaultGateway || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-3 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border)] space-y-1.5">
              <div className="font-semibold text-[var(--text-primary)]">
                Detected Findings ({reportData.diag.findings.length})
              </div>
              {reportData.diag.findings.length === 0 ? (
                <div className="text-emerald-700 dark:text-emerald-400">Zero faults detected.</div>
              ) : (
                reportData.diag.findings.map((f) => (
                  <div key={f.id} className="text-[11px] text-[var(--text-secondary)]">
                    • <strong>[{f.severity.toUpperCase()}] {f.whatFailed.en}</strong> — Fix: {f.correctiveAction.en}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {reportData.kind === 'cctv' && cctvTopology && (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[var(--surface-secondary)] text-[var(--text-muted)]">
                  <tr>
                    <th className="p-2 border-b border-[var(--border)]">Camera</th>
                    <th className="p-2 border-b border-[var(--border)]">Signal</th>
                    <th className="p-2 border-b border-[var(--border)]">Power</th>
                    <th className="p-2 border-b border-[var(--border)]">Status</th>
                    <th className="p-2 border-b border-[var(--border)]">Next Action</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.diag.cameraCards.map((c) => (
                    <tr key={c.cameraId} className="border-b border-[var(--border)] last:border-0">
                      <td className="p-2 font-semibold text-[var(--text-primary)]">{c.cameraName}</td>
                      <td className="p-2 uppercase font-mono">{c.signalType}</td>
                      <td className="p-2">{c.powerSource}</td>
                      <td className="p-2 font-semibold">{c.recording ? 'REC' : c.online ? 'LIVE' : 'OFFLINE'}</td>
                      <td className="p-2 text-[var(--text-secondary)]">{c.suggestedAction.en}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <p className="text-[10px] text-[var(--text-muted)] italic">
          PrasaTek NetLab Simulation Disclaimer: All test results, signal checks, and diagnostics in this report are computed from simulated topologies and do not certify physical hardware installations.
        </p>
      </div>
    </ResponsiveModal>
  );
};
