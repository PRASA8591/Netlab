import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  HardDrive,
  Monitor,
  Power,
  Radio,
  ShieldAlert,
  Video,
  Wrench,
  Zap,
} from 'lucide-react';
import { evaluateCctvSystem } from '../../engine/cctvEngine';
import { calculateCctvFromTopology } from '../../engine/proToolsEngine';
import type { LanguageCode } from '../../types/academy';
import type { CctvTopologyState } from '../../types/cctv';

interface CctvControlRoomViewProps {
  lang: LanguageCode;
  topology: CctvTopologyState;
  sourceLabel: string;
  onUpdateTopology: (next: CctvTopologyState) => void;
  onOpenCctvLab: () => void;
}

const SCENE_GRADIENTS: Record<string, string> = {
  entrance: 'from-slate-800 via-sky-950/90 to-slate-900',
  parking: 'from-zinc-900 via-slate-800 to-zinc-950',
  lobby: 'from-slate-900 via-cyan-950/80 to-slate-900',
  warehouse: 'from-neutral-900 via-amber-950/40 to-neutral-950',
  corridor: 'from-slate-950 via-indigo-950/60 to-slate-900',
  perimeter: 'from-emerald-950/50 via-slate-900 to-slate-950',
};

export const CctvControlRoomView: React.FC<CctvControlRoomViewProps> = ({
  lang,
  topology,
  sourceLabel,
  onUpdateTopology,
  onOpenCctvLab,
}) => {
  const [gridLayout, setGridLayout] = useState<1 | 4 | 9 | 16>(4);
  const [selectedCamId, setSelectedCamId] = useState<string>('');
  const [selectedRecorderId, setSelectedRecorderId] = useState<string>('');
  const [retentionDays, setRetentionDays] = useState<number>(30);

  const diagnostics = useMemo(() => evaluateCctvSystem(topology), [topology]);
  const storageStats = useMemo(
    () => calculateCctvFromTopology(topology, retentionDays, 100, 'single'),
    [topology, retentionDays]
  );

  const cameras = useMemo(
    () => topology.devices.filter((d) => d.category === 'cameras'),
    [topology.devices]
  );
  const recorders = useMemo(
    () => topology.devices.filter((d) => d.category === 'recorders'),
    [topology.devices]
  );
  const poeSwitches = useMemo(
    () => topology.devices.filter((d) => d.type === 'poe-switch' || d.switchConfig?.isPoe),
    [topology.devices]
  );

  const activeRecorder =
    recorders.find((r) => r.id === selectedRecorderId) || recorders[0] || null;
  const activeCam = cameras.find((c) => c.id === selectedCamId) || cameras[0] || null;

  const visibleSlots = cameras.slice(0, gridLayout);
  const emptySlotCount = Math.max(0, gridLayout - visibleSlots.length);

  const overloadedSwitches = poeSwitches.filter(
    (sw) => diagnostics.switchPoeUsage[sw.id]?.overloaded
  );
  const offlineCameras = cameras.filter((c) => !diagnostics.cameraDiagnostics[c.id]?.online);
  const unformattedRecorders = recorders.filter(
    (r) => !diagnostics.recorderStorageTb[r.id]?.formatted
  );

  const toggleCameraPower = (camId: string) => {
    const next: CctvTopologyState = {
      ...topology,
      devices: topology.devices.map((d) =>
        d.id === camId ? { ...d, powerOn: !d.powerOn } : d
      ),
    };
    onUpdateTopology(next);
  };

  const updateCameraField = (
    camId: string,
    patch: Partial<NonNullable<CctvTopologyState['devices'][number]['cameraConfig']>>
  ) => {
    const next: CctvTopologyState = {
      ...topology,
      devices: topology.devices.map((d) =>
        d.id === camId && d.cameraConfig
          ? { ...d, cameraConfig: { ...d.cameraConfig, ...patch } }
          : d
      ),
    };
    onUpdateTopology(next);
  };

  const updateRecorderSchedule = (
    recId: string,
    schedule: 'continuous' | 'motion' | 'paused'
  ) => {
    const next: CctvTopologyState = {
      ...topology,
      devices: topology.devices.map((d) =>
        d.id === recId && d.recorderConfig
          ? { ...d, recorderConfig: { ...d.recorderConfig, recordingSchedule: schedule } }
          : d
      ),
    };
    onUpdateTopology(next);
  };

  const toggleRecorderHddFormat = (recId: string) => {
    const next: CctvTopologyState = {
      ...topology,
      devices: topology.devices.map((d) => {
        if (d.id === recId && d.recorderConfig) {
          return {
            ...d,
            recorderConfig: {
              ...d.recorderConfig,
              hddFormatted: !d.recorderConfig.hddFormatted,
            },
          };
        }
        return d;
      }),
    };
    onUpdateTopology(next);
  };

  const toggleRegisterCameraOnRecorder = (recId: string, camId: string) => {
    const next: CctvTopologyState = {
      ...topology,
      devices: topology.devices.map((d) => {
        if (d.id !== recId || !d.recorderConfig) return d;
        const exists = d.recorderConfig.registeredCameraIds.includes(camId);
        return {
          ...d,
          recorderConfig: {
            ...d.recorderConfig,
            registeredCameraIds: exists
              ? d.recorderConfig.registeredCameraIds.filter((id) => id !== camId)
              : [...d.recorderConfig.registeredCameraIds, camId],
          },
        };
      }),
    };
    onUpdateTopology(next);
  };

  const gridColsClass =
    gridLayout === 1
      ? 'grid-cols-1'
      : gridLayout === 4
      ? 'grid-cols-1 sm:grid-cols-2'
      : gridLayout === 9
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4';

  const totalStorageTb = activeRecorder
    ? diagnostics.recorderStorageTb[activeRecorder.id]?.totalTb ||
      activeRecorder.recorderConfig?.builtInHddTb ||
      0
    : 0;
  const usedPct =
    totalStorageTb > 0
      ? Math.min(100, Math.round((storageStats.usableTbRequired / totalStorageTb) * 100))
      : 0;

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--nl-bg-app)] text-[var(--nl-text-primary)] p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-[var(--nl-border)] pb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Monitor className="w-6 h-6 text-cyan-500" />
              <h1 className="text-xl sm:text-2xl font-display font-semibold">
                {lang === 'si' ? 'CCTV නිරීක්ෂණ පාලන මැදිරිය' : 'CCTV Surveillance Control Room'}
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40 rounded">
                SIMULATED FEED
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--nl-text-muted)] mt-1">
              {lang === 'si'
                ? `සක්‍රිය මූලාශ්‍රය: ${sourceLabel}. සියලු කැමරා තත්ත්වයන්, PoE බලය සහ පටිගත කිරීම සැබෑ CCTV Engine මඟින් ගණනය කෙරේ.`
                : `Live source: ${sourceLabel}. Camera status, PoE power warnings, NVR registration, and HDD usage are evaluated by the live CCTV engine.`}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-1 text-xs font-semibold">
              {([1, 4, 9, 16] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGridLayout(g)}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    gridLayout === g
                      ? 'bg-cyan-600 text-white'
                      : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]'
                  }`}
                >
                  {g}-Cam
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onOpenCctvLab}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-700 text-white transition-colors"
            >
              <Wrench className="w-3.5 h-3.5" />
              {lang === 'si' ? 'CCTV Lab විවෘත කරන්න' : 'Open CCTV Lab'}
            </button>
          </div>
        </div>

        {/* Status Summary KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-3.5">
            <div className="flex items-center justify-between text-xs text-[var(--nl-text-muted)]">
              <span>{lang === 'si' ? 'Online කැමරා' : 'Cameras Online'}</span>
              <Camera className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold mt-1">
              {diagnostics.onlineCount} / {diagnostics.totalCameras}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-3.5">
            <div className="flex items-center justify-between text-xs text-[var(--nl-text-muted)]">
              <span>{lang === 'si' ? 'පටිගත වෙමින්' : 'Actively Recording'}</span>
              <Radio className="w-4 h-4 text-rose-500" />
            </div>
            <div className="text-2xl font-bold mt-1">
              {diagnostics.recordingCount} / {diagnostics.totalCameras}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-3.5">
            <div className="flex items-center justify-between text-xs text-[var(--nl-text-muted)]">
              <span>{lang === 'si' ? 'PoE අවශ්‍යතාවය' : 'PoE Load'}</span>
              <Zap className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-2xl font-bold mt-1">{storageStats.totalPoeWatts} W</div>
          </div>

          <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-3.5">
            <div className="flex items-center justify-between text-xs text-[var(--nl-text-muted)]">
              <span>{lang === 'si' ? 'මුළු Bandwidth' : 'Total Bitrate'}</span>
              <Video className="w-4 h-4 text-sky-500" />
            </div>
            <div className="text-2xl font-bold mt-1">{storageStats.totalBandwidthMbps} Mbps</div>
          </div>
        </div>

        {/* Active Alerts */}
        {(overloadedSwitches.length > 0 ||
          offlineCameras.length > 0 ||
          unformattedRecorders.length > 0) && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
              <ShieldAlert className="w-4 h-4" />
              {lang === 'si' ? 'සක්‍රිය පද්ධති අනතුරු ඇඟවීම්' : 'Active Surveillance Alerts'}
            </div>
            {offlineCameras.length > 0 && (
              <p className="text-xs text-[var(--nl-text-secondary)]">
                • {offlineCameras.length} camera(s) offline:{' '}
                {offlineCameras.map((c) => c.name).join(', ')}
              </p>
            )}
            {overloadedSwitches.length > 0 && (
              <p className="text-xs text-[var(--nl-text-secondary)]">
                • PoE switch overload detected on:{' '}
                {overloadedSwitches.map((s) => s.name).join(', ')}
              </p>
            )}
            {unformattedRecorders.length > 0 && (
              <p className="text-xs text-[var(--nl-text-secondary)]">
                • Unformatted HDD detected on:{' '}
                {unformattedRecorders.map((r) => r.name).join(', ')} — cameras will not record until
                formatted.
              </p>
            )}
          </div>
        )}

        {/* Main Grid + NVR/Camera Control Sidebar */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Multi-Camera Wall */}
          <div className="xl:col-span-8 space-y-3">
            <div className={`grid ${gridColsClass} gap-3`}>
              {visibleSlots.map((cam, idx) => {
                const diag = diagnostics.cameraDiagnostics[cam.id];
                const isSelected = activeCam?.id === cam.id;
                const scene = cam.cameraConfig?.scenePreset || 'entrance';
                const gradient = SCENE_GRADIENTS[scene] || SCENE_GRADIENTS.entrance;
                return (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => setSelectedCamId(cam.id)}
                    className={`relative aspect-video rounded-xl overflow-hidden border text-left transition-all ${
                      isSelected
                        ? 'border-cyan-400 ring-2 ring-cyan-500/40'
                        : 'border-[var(--nl-border)] hover:border-cyan-500/60'
                    }`}
                  >
                    {diag?.online ? (
                      <div
                        className={`w-full h-full bg-gradient-to-br ${gradient} p-3 flex flex-col justify-between text-white`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-mono opacity-80">
                              CH{String(idx + 1).padStart(2, '0')} · {cam.cameraConfig?.resolution || '1080p'} ·{' '}
                              {cam.cameraConfig?.fps || 25}fps
                            </div>
                            <div className="text-xs font-semibold">{cam.name}</div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {diag.recording && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-600/90 text-[9px] font-bold tracking-wide">
                                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                REC
                              </span>
                            )}
                            <span className="px-1.5 py-0.5 rounded bg-black/50 text-[9px] font-mono uppercase">
                              SIMULATED
                            </span>
                          </div>
                        </div>

                        {/* Simulated FOV reticle */}
                        <div className="flex items-center justify-center opacity-25 pointer-events-none">
                          <div className="w-12 h-12 rounded-full border border-dashed border-cyan-300 flex items-center justify-center">
                            <Camera className="w-5 h-5 text-cyan-200" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-mono opacity-85">
                          <span>
                            {cam.cameraConfig?.signalType.toUpperCase()} ·{' '}
                            {cam.cameraConfig?.ipAddress || 'Analog'}
                          </span>
                          <span className="capitalize">{scene}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="w-full h-full bg-slate-950 text-slate-300 p-3 flex flex-col items-center justify-center text-center gap-1.5">
                        <AlertTriangle className="w-6 h-6 text-rose-500" />
                        <div className="text-xs font-semibold">{cam.name} — NO SIGNAL</div>
                        <div className="text-[10px] text-slate-400 max-w-[90%] truncate">
                          {diag?.reason || 'Camera offline or unpowered'}
                        </div>
                      </div>
                    )}
                  </button>
                );
              })}

              {Array.from({ length: emptySlotCount }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  className="aspect-video rounded-xl border border-dashed border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)]/60 flex flex-col items-center justify-center text-xs text-[var(--nl-text-muted)]"
                >
                  <Video className="w-5 h-5 opacity-40 mb-1" />
                  <span>CH{String(visibleSlots.length + idx + 1).padStart(2, '0')} · Empty</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Control Column: Camera & NVR/DVR Manager */}
          <div className="xl:col-span-4 space-y-4">
            {/* Selected Camera Controls */}
            <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <Camera className="w-4 h-4 text-cyan-500" />
                  {lang === 'si' ? 'කැමරා පාලනය' : 'Selected Camera Control'}
                </h2>
                {activeCam && (
                  <button
                    type="button"
                    onClick={() => toggleCameraPower(activeCam.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                      activeCam.powerOn
                        ? 'bg-emerald-600/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-600/20 text-rose-600 dark:text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    <Power className="w-3 h-3" />
                    {activeCam.powerOn ? 'ON' : 'OFF'}
                  </button>
                )}
              </div>

              {activeCam && activeCam.cameraConfig ? (
                <div className="space-y-2.5 text-xs">
                  <div className="font-semibold text-[var(--nl-text-primary)]">
                    {activeCam.name}{' '}
                    <span className="font-normal text-[var(--nl-text-muted)]">
                      ({activeCam.model})
                    </span>
                  </div>
                  <div className="rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] p-2.5 space-y-1">
                    <div className="flex justify-between">
                      <span className="text-[var(--nl-text-muted)]">Status</span>
                      <span
                        className={
                          diagnostics.cameraDiagnostics[activeCam.id]?.online
                            ? 'text-emerald-500 font-semibold'
                            : 'text-rose-500 font-semibold'
                        }
                      >
                        {diagnostics.cameraDiagnostics[activeCam.id]?.online ? 'ONLINE' : 'OFFLINE'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--nl-text-muted)]">Power Source</span>
                      <span>{diagnostics.cameraDiagnostics[activeCam.id]?.powerSource || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--nl-text-muted)]">Reason</span>
                      <span className="text-right max-w-[60%] truncate">
                        {diagnostics.cameraDiagnostics[activeCam.id]?.reason}
                      </span>
                    </div>
                  </div>

                  {activeCam.cameraConfig.signalType === 'ip' && (
                    <label className="block space-y-1">
                      <span className="text-[var(--nl-text-muted)]">Camera IPv4 Address</span>
                      <input
                        type="text"
                        value={activeCam.cameraConfig.ipAddress}
                        onChange={(e) =>
                          updateCameraField(activeCam.id, { ipAddress: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] font-mono text-xs"
                      />
                    </label>
                  )}

                  <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer">
                    <span className="text-[var(--nl-text-secondary)]">Recording Enabled</span>
                    <input
                      type="checkbox"
                      checked={activeCam.cameraConfig.recordingEnabled}
                      onChange={(e) =>
                        updateCameraField(activeCam.id, { recordingEnabled: e.target.checked })
                      }
                      className="rounded border-[var(--nl-border)] accent-cyan-600"
                    />
                  </label>
                </div>
              ) : (
                <p className="text-xs text-[var(--nl-text-muted)]">
                  No cameras available in this CCTV topology.
                </p>
              )}
            </div>

            {/* NVR / DVR Recorder Management */}
            <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-sky-500" />
                  {lang === 'si' ? 'NVR / DVR සහ Storage' : 'NVR / DVR & Storage'}
                </h2>
                {recorders.length > 1 && (
                  <select
                    value={activeRecorder?.id || ''}
                    onChange={(e) => setSelectedRecorderId(e.target.value)}
                    className="text-xs px-2 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                  >
                    {recorders.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {activeRecorder && activeRecorder.recorderConfig ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{activeRecorder.name}</span>
                    <button
                      type="button"
                      onClick={() => toggleRecorderHddFormat(activeRecorder.id)}
                      className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                        diagnostics.recorderStorageTb[activeRecorder.id]?.formatted
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                          : 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {diagnostics.recorderStorageTb[activeRecorder.id]?.formatted ? (
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> HDD Formatted
                        </span>
                      ) : (
                        'Format HDD'
                      )}
                    </button>
                  </div>

                  {/* Schedule Selector */}
                  <div className="space-y-1">
                    <span className="text-[var(--nl-text-muted)]">Recording Schedule</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['continuous', 'motion', 'paused'] as const).map((sched) => (
                        <button
                          key={sched}
                          type="button"
                          onClick={() => updateRecorderSchedule(activeRecorder.id, sched)}
                          className={`py-1.5 rounded border text-[11px] font-semibold capitalize transition-colors ${
                            activeRecorder.recorderConfig?.recordingSchedule === sched
                              ? 'bg-sky-600 border-sky-600 text-white'
                              : 'border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)]'
                          }`}
                        >
                          {sched}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Storage Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--nl-text-muted)]">
                        Est. Usage ({retentionDays}d retention)
                      </span>
                      <span className="font-mono font-semibold">
                        {storageStats.usableTbRequired} / {totalStorageTb} TB
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[var(--nl-bg-app)] border border-[var(--nl-border)] overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          usedPct > 90
                            ? 'bg-rose-500'
                            : usedPct > 70
                            ? 'bg-amber-500'
                            : 'bg-cyan-500'
                        }`}
                        style={{ width: `${usedPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--nl-text-muted)]">
                        Daily: {storageStats.dailyGb} GB/day
                      </span>
                      <input
                        type="range"
                        min={7}
                        max={90}
                        value={retentionDays}
                        onChange={(e) => setRetentionDays(Number(e.target.value))}
                        className="w-28 accent-cyan-500"
                        aria-label="Retention days"
                      />
                    </div>
                  </div>

                  {/* Camera Registration */}
                  <div className="space-y-1.5 pt-2 border-t border-[var(--nl-border)]">
                    <span className="text-[var(--nl-text-muted)]">Registered Cameras</span>
                    <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                      {cameras.map((cam) => {
                        const registered =
                          activeRecorder.recorderConfig!.registeredCameraIds.includes(cam.id);
                        return (
                          <label
                            key={cam.id}
                            className="flex items-center justify-between px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] cursor-pointer"
                          >
                            <span className="truncate">{cam.name}</span>
                            <input
                              type="checkbox"
                              checked={registered}
                              onChange={() =>
                                toggleRegisterCameraOnRecorder(activeRecorder.id, cam.id)
                              }
                              className="accent-cyan-600"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[var(--nl-text-muted)]">
                  No NVR/DVR recorder found in this topology.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
