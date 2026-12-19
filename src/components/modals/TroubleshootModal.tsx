import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
  RefreshCw,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  diagnoseDevicePair,
  diagnoseNetworkTopology,
  type NetworkDiagnosisReport,
} from '../../engine/networkTroubleshooter';
import {
  diagnoseCctvTopology,
  type CctvDiagnosisReport,
} from '../../engine/cctvTroubleshooter';
import type { LanguageCode } from '../../types/academy';
import type { CctvTopologyState } from '../../types/cctv';
import type { TopologyState } from '../../types/network';
import { ResponsiveModal } from '../common/ResponsiveModal';

interface TroubleshootModalProps {
  isOpen: boolean;
  mode: 'network' | 'cctv';
  lang: LanguageCode;
  networkTopology?: TopologyState;
  cctvTopology?: CctvTopologyState;
  onClose: () => void;
  onInspectDevice?: (deviceId: string) => void;
}

export const TroubleshootModal: React.FC<TroubleshootModalProps> = ({
  isOpen,
  mode,
  lang,
  networkTopology,
  cctvTopology,
  onClose,
  onInspectDevice,
}) => {
  const [refreshTick, setRefreshTick] = useState(0);
  const [pairSrcId, setPairSrcId] = useState<string>('');
  const [pairDstId, setPairDstId] = useState<string>('');

  const netReport: NetworkDiagnosisReport | null = useMemo(() => {
    if (!isOpen || mode !== 'network' || !networkTopology) return null;
    void refreshTick;
    return diagnoseNetworkTopology(networkTopology);
  }, [isOpen, mode, networkTopology, refreshTick]);

  const cctvReport: CctvDiagnosisReport | null = useMemo(() => {
    if (!isOpen || mode !== 'cctv' || !cctvTopology) return null;
    void refreshTick;
    return diagnoseCctvTopology(cctvTopology);
  }, [isOpen, mode, cctvTopology, refreshTick]);

  const netDevices = useMemo(
    () =>
      networkTopology?.devices.filter(
        (d) =>
          d.type !== 'switch-l2' &&
          d.type !== 'hub' &&
          d.type !== 'bridge' &&
          d.type !== 'repeater'
      ) || [],
    [networkTopology]
  );

  const effectiveSrc = pairSrcId || netDevices[0]?.id || '';
  const effectiveDst = pairDstId || netDevices[1]?.id || '';

  const pairDiagnosis = useMemo(() => {
    if (!isOpen || mode !== 'network' || !networkTopology || !effectiveSrc || !effectiveDst || effectiveSrc === effectiveDst) {
      return null;
    }
    void refreshTick;
    return diagnoseDevicePair(effectiveSrc, effectiveDst, networkTopology);
  }, [isOpen, mode, networkTopology, effectiveSrc, effectiveDst, refreshTick]);

  const statusTone = (status?: 'healthy' | 'warning' | 'critical') =>
    status === 'healthy'
      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-300'
      : status === 'warning'
      ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-300'
      : 'bg-red-50 dark:bg-red-500/15 border-red-300 dark:border-red-500/40 text-red-900 dark:text-red-300';

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-5xl"
      title={
        mode === 'network'
          ? lang === 'si'
            ? 'ජාල දෝෂ නිරාකරණ එන්ජිම (Live Troubleshooter)'
            : 'Network Live Troubleshooting Engine'
          : lang === 'si'
          ? 'CCTV දෝෂ නිරාකරණ එන්ජිම (Live Troubleshooter)'
          : 'CCTV Live Troubleshooting Engine'
      }
      subtitle={
        mode === 'network'
          ? lang === 'si'
            ? 'L1–L4 සම්බන්ධතා, IP, Subnet, Duplicate, Gateway, VLAN සහ ACL පරීක්ෂාව.'
            : '10-layer live diagnosis across Power, Links, Ports, IPv4, Subnets, Duplicates, Gateways, VLANs & ACLs.'
          : lang === 'si'
          ? 'සෑම කැමරාවක්ම පියවර 6කින් පරීක්ෂා කර නිවැරදි විසඳුම පෙන්වයි.'
          : '6-point diagnostic pipeline for every camera, PoE switch, recorder, HDD & HDMI monitor.'
      }
      icon={<Wrench className="w-5 h-5 text-amber-600 dark:text-amber-400" />}
    >
      <div className="p-4 space-y-4 text-xs overflow-y-auto">
        {/* Top Summary + Re-Run + Simulated Notice */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-500/10 border border-sky-300 dark:border-sky-500/35 text-sky-900 dark:text-sky-300 text-[11px]">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>
              {mode === 'network'
                ? lang === 'si'
                  ? netReport?.simulatedNotice.si
                  : netReport?.simulatedNotice.en
                : lang === 'si'
                ? cctvReport?.simulatedNotice.si
                : cctvReport?.simulatedNotice.en}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{lang === 'si' ? 'නැවත පරීක්ෂා කරන්න' : 'Re-Run Diagnosis'}</span>
          </button>
        </div>

        {/* ================= NETWORK MODE ================= */}
        {mode === 'network' && netReport && (
          <div className="space-y-4">
            <div className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${statusTone(netReport.status)}`}>
              <div className="flex items-center gap-2 font-semibold">
                {netReport.status === 'healthy' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                <span>
                  {netReport.status === 'healthy'
                    ? lang === 'si'
                      ? 'ජාල තත්ත්වය සෞඛ්‍ය සම්පන්නයි'
                      : 'Topology Healthy — Zero Critical Issues'
                    : lang === 'si'
                    ? `ගැටළු ${netReport.findings.length}ක් හඳුනාගැණුනි`
                    : `${netReport.findings.length} Finding(s) Detected`}
                </span>
              </div>
              <div className="font-mono text-[11px]">
                Devices: {netReport.totalDevices} · Links UP: {netReport.healthyLinks}/{netReport.totalConnections}
              </div>
            </div>

            {/* Interactive Pair Diagnosis */}
            {netDevices.length >= 2 && (
              <div className="p-3.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border)] space-y-3">
                <div className="font-semibold text-[var(--text-primary)] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {lang === 'si'
                      ? 'උපාංග 2ක් අතර සන්නිවේදන පරීක්ෂාව (Pair Fix Guide)'
                      : 'Device-to-Device Connectivity Fix Guide'}
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <select
                      aria-label="Source device"
                      value={effectiveSrc}
                      onChange={(e) => setPairSrcId(e.target.value)}
                      className="px-2 py-1 rounded-md bg-[var(--background)] border border-[var(--border)] text-[var(--text-primary)]"
                    >
                      {netDevices.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <select
                      aria-label="Target device"
                      value={effectiveDst}
                      onChange={(e) => setPairDstId(e.target.value)}
                      className="px-2 py-1 rounded-md bg-[var(--background)] border border-[var(--border)] text-[var(--text-primary)]"
                    >
                      {netDevices.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {pairDiagnosis && (
                  <div className="space-y-2.5">
                    <div
                      className={`p-2.5 rounded-lg border font-medium ${
                        pairDiagnosis.reachable
                          ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-300'
                          : 'bg-red-50 dark:bg-red-500/10 border-red-300 dark:border-red-500/35 text-red-900 dark:text-red-300'
                      }`}
                    >
                      {lang === 'si' ? pairDiagnosis.summary.si : pairDiagnosis.summary.en}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                      {pairDiagnosis.steps.map((st) => (
                        <div
                          key={st.number}
                          className="p-2 rounded-lg bg-[var(--background)] border border-[var(--border)] flex items-start gap-2"
                        >
                          {st.status === 'pass' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          ) : st.status === 'fail' ? (
                            <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--text-primary)]">
                              {st.number}. {lang === 'si' ? st.label.si : st.label.en}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              {lang === 'si' ? st.detail.si : st.detail.en}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {pairDiagnosis.suggestedFix && (
                      <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/35 text-amber-950 dark:text-amber-200">
                        <span className="font-semibold">Suggested Correction: </span>
                        {lang === 'si' ? pairDiagnosis.suggestedFix.si : pairDiagnosis.suggestedFix.en}
                        <div className="text-[11px] mt-1 opacity-90">
                          <strong>Verify Again:</strong>{' '}
                          {lang === 'si' ? pairDiagnosis.howToTestAgain.si : pairDiagnosis.howToTestAgain.en}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* All Topology Findings */}
            <div className="space-y-2">
              <div className="font-semibold text-[var(--text-primary)]">
                {lang === 'si' ? 'සියලුම හඳුනාගත් ගැටළු' : 'Detected Topology Issues'}
              </div>
              {netReport.findings.length === 0 ? (
                <div className="p-6 text-center rounded-xl border border-dashed border-[var(--border)] text-[var(--text-muted)]">
                  No faults detected across power, cables, ports, IPv4, masks, duplicates, gateways, VLANs, or ACLs.
                </div>
              ) : (
                netReport.findings.map((f) => (
                  <div
                    key={f.id}
                    className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                        {f.severity === 'critical' ? (
                          <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400" />
                        ) : f.severity === 'warning' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <Info className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                        )}
                        <span>{lang === 'si' ? f.whatFailed.si : f.whatFailed.en}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[var(--surface-secondary)] border border-[var(--border)] font-mono text-[10px]">
                          {f.layer}
                        </span>
                        {f.deviceId && onInspectDevice && (
                          <button
                            type="button"
                            onClick={() => {
                              onInspectDevice(f.deviceId!);
                              onClose();
                            }}
                            className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold text-[10px]"
                          >
                            Inspect {f.deviceName || 'Device'}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                      <div><strong>Where:</strong> {f.whereFailed}</div>
                      <div><strong>Root Cause:</strong> {lang === 'si' ? f.rootCause.si : f.rootCause.en}</div>
                      <div><strong>How to Verify:</strong> {lang === 'si' ? f.howToVerify.si : f.howToVerify.en}</div>
                      <div><strong>Corrective Action:</strong> {lang === 'si' ? f.correctiveAction.si : f.correctiveAction.en}</div>
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      <strong>Test Again:</strong> {lang === 'si' ? f.howToTestAgain.si : f.howToTestAgain.en}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ================= CCTV MODE ================= */}
        {mode === 'cctv' && cctvReport && (
          <div className="space-y-4">
            <div className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${statusTone(cctvReport.status)}`}>
              <div className="flex items-center gap-2 font-semibold">
                {cctvReport.status === 'healthy' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                <span>
                  {cctvReport.status === 'healthy'
                    ? 'All Cameras Online & Recording (Simulated)'
                    : `${cctvReport.systemIssues.length} System Issue(s) · ${cctvReport.totalCameras - cctvReport.onlineCount} Camera(s) Offline`}
                </span>
              </div>
              <div className="font-mono text-[11px]">
                Online: {cctvReport.onlineCount}/{cctvReport.totalCameras} · Recording: {cctvReport.recordingCount}/{cctvReport.totalCameras}
              </div>
            </div>

            {/* System-level Issues */}
            {cctvReport.systemIssues.length > 0 && (
              <div className="space-y-2">
                <div className="font-semibold text-[var(--text-primary)]">System-Level Alerts (PoE / Storage / Monitor / Router)</div>
                {cctvReport.systemIssues.map((iss) => (
                  <div key={iss.id} className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {lang === 'si' ? iss.title.si : iss.title.en}
                      </span>
                      {iss.deviceId && onInspectDevice && (
                        <button
                          type="button"
                          onClick={() => {
                            onInspectDevice(iss.deviceId!);
                            onClose();
                          }}
                          className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold text-[10px]"
                        >
                          Inspect {iss.deviceName}
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {lang === 'si' ? iss.detail.si : iss.detail.en}
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      <strong>Fix:</strong> {lang === 'si' ? iss.fixAction.si : iss.fixAction.en}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Per-Camera 6-Point Pipeline Cards */}
            <div className="space-y-2.5">
              <div className="font-semibold text-[var(--text-primary)]">Per-Camera 6-Point Pipeline Diagnostics</div>
              {cctvReport.cameraCards.length === 0 ? (
                <div className="p-6 text-center rounded-xl border border-dashed border-[var(--border)] text-[var(--text-muted)]">
                  No CCTV cameras placed yet. Add Analog or IP cameras to run live diagnostics.
                </div>
              ) : (
                cctvReport.cameraCards.map((cam) => (
                  <div key={cam.cameraId} className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[var(--text-primary)]">{cam.cameraName}</span>
                        <span className="px-1.5 py-0.5 rounded bg-[var(--surface-secondary)] border border-[var(--border)] font-mono text-[10px] uppercase">
                          {cam.signalType}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                            cam.recording
                              ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300'
                              : cam.online
                              ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300'
                              : 'bg-red-100 dark:bg-red-500/20 text-red-900 dark:text-red-300'
                          }`}
                        >
                          {cam.recording ? 'ONLINE · REC' : cam.online ? 'ONLINE · NO REC' : 'OFFLINE'}
                        </span>
                      </div>
                      {onInspectDevice && (
                        <button
                          type="button"
                          onClick={() => {
                            onInspectDevice(cam.cameraId);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold text-[10px]"
                        >
                          Inspect Camera
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                      {cam.checks.map((ck) => (
                        <div
                          key={ck.step}
                          className="p-2 rounded-lg bg-[var(--background)] border border-[var(--border)] flex items-start gap-1.5"
                        >
                          {ck.status === 'pass' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          ) : ck.status === 'fail' ? (
                            <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-[11px] text-[var(--text-primary)]">
                              {ck.step}. {lang === 'si' ? ck.label.si : ck.label.en}
                            </div>
                            <div className="text-[10px] text-[var(--text-muted)]">
                              {lang === 'si' ? ck.detail.si : ck.detail.en}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="text-[11px] text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 rounded-lg px-2.5 py-1.5">
                      <strong>Suggested Next Action:</strong>{' '}
                      {lang === 'si' ? cam.suggestedAction.si : cam.suggestedAction.en}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </ResponsiveModal>
  );
};
