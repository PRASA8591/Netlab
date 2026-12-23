import React, { useMemo, useState } from 'react';
import {
  Activity,
  Cable,
  Camera,
  CheckCircle2,
  Link2,
  Network,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { CableType } from '../../../types/network';
import type { CctvCableType } from '../../../types/cctv';
import type { OfficeEquipmentPlacement, VirtualOfficeProject } from '../../../types/itWorld';
import { getPlacementScopeLabel, runOfficePingTest } from '../../../engine/officeBuildingEngine';
import { evaluateConnectionStatus } from '../../../engine/simulationEngine';
import { evaluateCctvSystem } from '../../../engine/cctvEngine';

interface OfficeTopologyViewProps {
  project: VirtualOfficeProject;
  selectedFloorId: string;
  selectedDepartmentId: string;
  onConnectNetwork: (srcId: string, dstId: string, cableType: CableType, srcPortId?: string, dstPortId?: string) => { ok: boolean; reason?: string };
  onConnectCctv: (srcId: string, dstId: string, cableType: CctvCableType, srcPortId?: string, dstPortId?: string) => { ok: boolean; reason?: string };
  onRequestDeleteConnection: (system: 'network' | 'cctv', connId: string, label: string) => void;
}

export const OfficeTopologyView: React.FC<OfficeTopologyViewProps> = ({
  project,
  selectedFloorId,
  selectedDepartmentId,
  onConnectNetwork,
  onConnectCctv,
  onRequestDeleteConnection,
}) => {
  const [scopeFilter, setScopeFilter] = useState<'building' | 'floor' | 'department'>('building');
  const [systemFilter, setSystemFilter] = useState<'all' | 'network' | 'cctv'>('all');

  const [connSystem, setConnSystem] = useState<'network' | 'cctv'>('network');
  const [srcId, setSrcId] = useState('');
  const [dstId, setDstId] = useState('');
  const [srcPortId, setSrcPortId] = useState('');
  const [dstPortId, setDstPortId] = useState('');
  const [netCableType, setNetCableType] = useState<CableType>('straight-through');
  const [cctvCableType, setCctvCableType] = useState<CctvCableType>('ethernet-poe');
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  // Live Ping Test state
  const [pingSrcId, setPingSrcId] = useState('');
  const [pingDstId, setPingDstId] = useState('');
  const [pingResult, setPingResult] = useState<{ ok: boolean; summary: string; trace: string[] } | null>(null);

  const scopedEquipment = useMemo(() => {
    return project.equipment.filter((eq) => {
      if (!eq.deviceRefId) return false;
      if (systemFilter !== 'all' && eq.kind !== systemFilter) return false;
      if (eq.kind === 'infra') return false;
      if (scopeFilter === 'department' && selectedDepartmentId) {
        return eq.departmentId === selectedDepartmentId;
      }
      if (scopeFilter === 'floor' && selectedFloorId) {
        return eq.floorId === selectedFloorId || eq.scope === 'server-room';
      }
      return true;
    });
  }, [project.equipment, scopeFilter, selectedDepartmentId, selectedFloorId, systemFilter]);

  const positionedNodes = useMemo(() => {
    // 4 logical horizontal tiers:
    // Tier 0: Server Room Core / Router / Firewall / NVR
    // Tier 1: Floor Distribution Switches & Floor PoE
    // Tier 2: Department Access Switches / APs
    // Tier 3: Endpoints / Cameras / Printers / Storage
    const tiers: OfficeEquipmentPlacement[][] = [[], [], [], []];
    scopedEquipment.forEach((eq) => {
      if (eq.scope === 'server-room') tiers[0].push(eq);
      else if (eq.scope === 'floor') tiers[1].push(eq);
      else if (['switch-l2', 'switch-l3', 'poe-switch', 'access-point', 'nvr', 'dvr'].includes(String(eq.deviceType))) tiers[2].push(eq);
      else tiers[3].push(eq);
    });

    const coords = new Map<string, { x: number; y: number; eq: OfficeEquipmentPlacement }>();
    const tierYs = [70, 180, 300, 420];
    tiers.forEach((row, ti) => {
      const gap = Math.max(76, 920 / Math.max(1, row.length + 1));
      row.forEach((eq, idx) => {
        const x = gap * (idx + 1);
        coords.set(eq.deviceRefId!, { x: Math.min(960, Math.max(40, x)), y: tierYs[ti], eq });
      });
    });
    return coords;
  }, [scopedEquipment]);

  const cctvDiag = useMemo(
    () => (project.cctvTopology.devices.length > 0 ? evaluateCctvSystem(project.cctvTopology) : null),
    [project.cctvTopology]
  );

  const visibleNetLinks = useMemo(() => {
    if (systemFilter === 'cctv') return [];
    return project.networkTopology.connections.filter(
      (c) => positionedNodes.has(c.sourceDeviceId) && positionedNodes.has(c.targetDeviceId)
    );
  }, [positionedNodes, project.networkTopology.connections, systemFilter]);

  const visibleCctvLinks = useMemo(() => {
    if (systemFilter === 'network') return [];
    return project.cctvTopology.connections.filter(
      (c) => positionedNodes.has(c.sourceDeviceId) && positionedNodes.has(c.targetDeviceId)
    );
  }, [positionedNodes, project.cctvTopology.connections, systemFilter]);

  const netOptions = project.equipment.filter((e) => e.kind === 'network' && e.deviceRefId);
  const cctvOptions = project.equipment.filter((e) => e.kind === 'cctv' && e.deviceRefId);
  const activeOptions = connSystem === 'network' ? netOptions : cctvOptions;

  const getFreePorts = (devRefId: string) => {
    if (!devRefId) return [];
    if (connSystem === 'network') {
      const dev = project.networkTopology.devices.find((d) => d.id === devRefId);
      if (!dev) return [];
      const busy = new Set(
        project.networkTopology.connections.flatMap((c) => [
          c.sourceDeviceId === dev.id ? c.sourceInterfaceId : '',
          c.targetDeviceId === dev.id ? c.targetInterfaceId : '',
        ])
      );
      return dev.interfaces.filter((i) => !busy.has(i.id)).map((i) => ({ id: i.id, name: `${i.name} (${i.medium})` }));
    }
    const cdev = project.cctvTopology.devices.find((d) => d.id === devRefId);
    if (!cdev) return [];
    const busy = new Set(
      project.cctvTopology.connections.flatMap((c) => [
        c.sourceDeviceId === cdev.id ? c.sourcePortId : '',
        c.targetDeviceId === cdev.id ? c.targetPortId : '',
      ])
    );
    return cdev.ports.filter((p) => !busy.has(p.id)).map((p) => ({ id: p.id, name: `${p.name} (${p.medium})` }));
  };

  const srcPorts = getFreePorts(srcId);
  const dstPorts = getFreePorts(dstId);

  const handleConnectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!srcId || !dstId) {
      setFeedback({ tone: 'error', text: 'Select both source and destination devices.' });
      return;
    }
    const res =
      connSystem === 'network'
        ? onConnectNetwork(srcId, dstId, netCableType, srcPortId || undefined, dstPortId || undefined)
        : onConnectCctv(srcId, dstId, cctvCableType, srcPortId || undefined, dstPortId || undefined);
    if (res.ok) {
      setFeedback({ tone: 'ok', text: `${connSystem.toUpperCase()} connection created and validated by simulator engine.` });
      setSrcId('');
      setDstId('');
      setSrcPortId('');
      setDstPortId('');
    } else {
      setFeedback({ tone: 'error', text: res.reason || 'Connection rejected by simulator validation.' });
    }
  };

  const pingCandidates = useMemo(
    () =>
      project.networkTopology.devices.filter((d) =>
        d.interfaces.some((i) => Boolean(i.ipAddress))
      ),
    [project.networkTopology.devices]
  );

  const handleRunPing = (e: React.FormEvent) => {
    e.preventDefault();
    const srcDev = pingCandidates.find((d) => d.id === pingSrcId);
    const dstDev = pingCandidates.find((d) => d.id === pingDstId);
    const targetIp = dstDev?.interfaces.find((i) => i.ipAddress)?.ipAddress;
    if (!srcDev || !targetIp) {
      setPingResult({ ok: false, summary: 'Select two devices with valid IPv4 addresses.', trace: [] });
      return;
    }
    const res = runOfficePingTest(project, srcDev.id, targetIp);
    setPingResult({
      ok: res.success,
      summary: res.success
        ? `Reply from ${targetIp} (${srcDev.name} → ${dstDev.name}) — ${res.hops.length} hop(s).`
        : res.errorReason || `Ping failed from ${srcDev.name} to ${targetIp}.`,
      trace: res.traceLines.slice(0, 8),
    });
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[var(--nl-bg-app)]">
      {/* Header Controls */}
      <div className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-[var(--nl-text-primary)] flex items-center gap-2">
            <Network className="w-4 h-4 text-indigo-400" />
            Network &amp; CCTV Infrastructure Topology
          </h2>
          <p className="text-xs text-[var(--nl-text-secondary)] mt-0.5">
            Live synchronized diagram linking Central Server Room → Floor Distribution → Department Switches → Endpoints &amp; CCTV.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] p-0.5">
            {(['building', 'floor', 'department'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScopeFilter(s)}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold capitalize ${
                  scopeFilter === s ? 'bg-indigo-600 text-white' : 'text-[var(--nl-text-muted)]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] p-0.5">
            {(['all', 'network', 'cctv'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSystemFilter(s)}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold capitalize ${
                  systemFilter === s ? 'bg-sky-600 text-white' : 'text-[var(--nl-text-muted)]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Layered SVG Topology Diagram */}
      <div className="rounded-xl bg-[var(--nl-bg-canvas)] border border-[var(--nl-border)] overflow-x-auto">
        <svg viewBox="0 0 1000 500" className="w-full min-w-[680px] h-[360px] sm:h-[420px]">
          {[
            { y: 70, label: 'SERVER ROOM CORE' },
            { y: 180, label: 'FLOOR DISTRIBUTION (IDF)' },
            { y: 300, label: 'DEPT ACCESS / AP / NVR' },
            { y: 420, label: 'ENDPOINTS / CAMERAS' },
          ].map((band) => (
            <g key={band.label}>
              <line x1="20" y1={band.y} x2="980" y2={band.y} stroke="rgba(148,163,184,0.12)" strokeDasharray="4 4" />
              <text x="16" y={band.y - 34} fontSize="9" fontWeight="700" fill="rgba(148,163,184,0.55)">
                {band.label}
              </text>
            </g>
          ))}

          {/* Network Links */}
          {visibleNetLinks.map((c) => {
            const a = positionedNodes.get(c.sourceDeviceId)!;
            const b = positionedNodes.get(c.targetDeviceId)!;
            const up = evaluateConnectionStatus(c, project.networkTopology.devices).isUp;
            return (
              <line
                key={c.id}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={up ? '#38bdf8' : '#ef4444'}
                strokeWidth={c.cableType === 'fiber' ? 2.5 : 1.6}
                opacity={0.75}
              />
            );
          })}

          {/* CCTV Links */}
          {visibleCctvLinks.map((c) => {
            const a = positionedNodes.get(c.sourceDeviceId)!;
            const b = positionedNodes.get(c.targetDeviceId)!;
            const up = Boolean(cctvDiag?.connectionStates[c.id]?.up);
            return (
              <line
                key={c.id}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={up ? '#2dd4bf' : '#ef4444'}
                strokeWidth={1.6}
                strokeDasharray="4 3"
                opacity={0.8}
              />
            );
          })}

          {/* Nodes */}
          {Array.from(positionedNodes.values()).map(({ x, y, eq }) => {
            const fill =
              eq.scope === 'server-room'
                ? '#e11d48'
                : eq.kind === 'cctv'
                ? '#0d9488'
                : eq.scope === 'floor'
                ? '#4f46e5'
                : '#0284c7';
            return (
              <g key={eq.id} transform={`translate(${x}, ${y})`}>
                <rect x={-32} y={-14} width={64} height={28} rx={6} fill={fill} stroke="#0f172a" strokeWidth={1.5} />
                <text textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="700" fill="#ffffff">
                  {eq.label.length > 12 ? `${eq.label.slice(0, 11)}…` : eq.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Connection Builder */}
      <form
        onSubmit={handleConnectSubmit}
        className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--nl-text-muted)] flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5 text-sky-400" />
            Connect Devices (Cross-Department, Cross-Floor, Backbone)
          </h3>
          <div className="flex rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] p-0.5">
            <button
              type="button"
              onClick={() => { setConnSystem('network'); setSrcId(''); setDstId(''); }}
              className={`px-2.5 py-1 rounded text-[10px] font-bold flex items-center gap-1 ${
                connSystem === 'network' ? 'bg-sky-600 text-white' : 'text-[var(--nl-text-muted)]'
              }`}
            >
              <Cable className="w-3 h-3" /> Network
            </button>
            <button
              type="button"
              onClick={() => { setConnSystem('cctv'); setSrcId(''); setDstId(''); }}
              className={`px-2.5 py-1 rounded text-[10px] font-bold flex items-center gap-1 ${
                connSystem === 'cctv' ? 'bg-teal-600 text-white' : 'text-[var(--nl-text-muted)]'
              }`}
            >
              <Camera className="w-3 h-3" /> CCTV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[var(--nl-text-muted)] mb-1">
              Source Device
            </label>
            <select
              value={srcId}
              onChange={(e) => { setSrcId(e.target.value); setSrcPortId(''); }}
              className="w-full px-2.5 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)]"
            >
              <option value="">Select source...</option>
              {activeOptions.map((eq) => (
                <option key={eq.id} value={eq.deviceRefId}>
                  {eq.label} ({getPlacementScopeLabel(project, eq)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[var(--nl-text-muted)] mb-1">
              Source Port
            </label>
            <select
              value={srcPortId}
              onChange={(e) => setSrcPortId(e.target.value)}
              disabled={!srcId}
              className="w-full px-2.5 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)] disabled:opacity-50"
            >
              <option value="">Auto-select</option>
              {srcPorts.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[var(--nl-text-muted)] mb-1">
              Destination Device
            </label>
            <select
              value={dstId}
              onChange={(e) => { setDstId(e.target.value); setDstPortId(''); }}
              className="w-full px-2.5 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)]"
            >
              <option value="">Select destination...</option>
              {activeOptions
                .filter((eq) => eq.deviceRefId !== srcId)
                .map((eq) => (
                  <option key={eq.id} value={eq.deviceRefId}>
                    {eq.label} ({getPlacementScopeLabel(project, eq)})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[var(--nl-text-muted)] mb-1">
              Dest Port
            </label>
            <select
              value={dstPortId}
              onChange={(e) => setDstPortId(e.target.value)}
              disabled={!dstId}
              className="w-full px-2.5 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)] disabled:opacity-50"
            >
              <option value="">Auto-select</option>
              {dstPorts.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[var(--nl-text-muted)] mb-1">
              Cable Type
            </label>
            {connSystem === 'network' ? (
              <select
                value={netCableType}
                onChange={(e) => setNetCableType(e.target.value as CableType)}
                className="w-full px-2.5 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)]"
              >
                <option value="straight-through">Cat6 Ethernet (Straight)</option>
                <option value="crossover">Cat6 Ethernet (Crossover)</option>
                <option value="fiber">OS2 Fiber Optic</option>
              </select>
            ) : (
              <select
                value={cctvCableType}
                onChange={(e) => setCctvCableType(e.target.value as CctvCableType)}
                className="w-full px-2.5 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)]"
              >
                <option value="ethernet-poe">Cat6 PoE (Power + Data)</option>
                <option value="ethernet">Cat6 Data / Uplink</option>
                <option value="sata-storage">SATA Storage</option>
                <option value="hdmi-vga">HDMI / VGA Monitor</option>
                <option value="bnc">RG59 Coax (BNC)</option>
              </select>
            )}
          </div>

          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
          >
            Connect Link
          </button>
        </div>

        {feedback && (
          <div
            className={`px-3 py-2 rounded-lg text-xs border ${
              feedback.tone === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-red-500/10 border-red-500/30 text-red-400'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </form>

      {/* Real Simulated Connectivity Test (ICMP Ping) */}
      <form
        onSubmit={handleRunPing}
        className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--nl-text-muted)] flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            Interactive Connectivity Test (Real Simulator Engine)
          </h3>
          <span className="text-[10px] font-mono text-amber-400">SIMULATED ICMP PING</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-end">
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[var(--nl-text-muted)] mb-1">
              From Device
            </label>
            <select
              value={pingSrcId}
              onChange={(e) => setPingSrcId(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)]"
            >
              <option value="">Select source host...</option>
              {pingCandidates.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.interfaces.find((i) => i.ipAddress)?.ipAddress})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-[var(--nl-text-muted)] mb-1">
              Target Device
            </label>
            <select
              value={pingDstId}
              onChange={(e) => setPingDstId(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)]"
            >
              <option value="">Select target host...</option>
              {pingCandidates.filter((d) => d.id !== pingSrcId).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.interfaces.find((i) => i.ipAddress)?.ipAddress})
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
          >
            Run Ping Test
          </button>
        </div>
        {pingResult && (
          <div
            className={`p-3 rounded-lg border text-xs space-y-1.5 ${
              pingResult.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-red-500/10 border-red-500/30 text-red-400'
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              {pingResult.ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              <span>{pingResult.summary}</span>
            </div>
            {pingResult.trace.length > 0 && (
              <pre className="text-[10px] font-mono text-[var(--nl-text-secondary)] whitespace-pre-wrap pt-1 border-t border-current/15">
                {pingResult.trace.join('\n')}
              </pre>
            )}
          </div>
        )}
      </form>

      {/* Active Links Table */}
      <div className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[var(--nl-border)] text-xs font-bold uppercase tracking-wider text-[var(--nl-text-muted)]">
          Visible Links ({visibleNetLinks.length + visibleCctvLinks.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[var(--nl-bg-surface-2)] text-[10px] uppercase tracking-wider text-[var(--nl-text-muted)]">
              <tr>
                <th className="px-3 py-2">System</th>
                <th className="px-3 py-2">Source</th>
                <th className="px-3 py-2">Destination</th>
                <th className="px-3 py-2">Cable</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--nl-border)]/60">
              {visibleNetLinks.map((c) => {
                const s = project.networkTopology.devices.find((d) => d.id === c.sourceDeviceId);
                const t = project.networkTopology.devices.find((d) => d.id === c.targetDeviceId);
                const up = evaluateConnectionStatus(c, project.networkTopology.devices).isUp;
                return (
                  <tr key={c.id} className="hover:bg-[var(--nl-bg-surface-2)]/50">
                    <td className="px-3 py-2 font-semibold text-sky-400">NET</td>
                    <td className="px-3 py-2 text-[var(--nl-text-primary)]">{s?.name || c.sourceDeviceId}</td>
                    <td className="px-3 py-2 text-[var(--nl-text-primary)]">{t?.name || c.targetDeviceId}</td>
                    <td className="px-3 py-2 font-mono text-[var(--nl-text-secondary)]">{c.cableType}</td>
                    <td className="px-3 py-2">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${up ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                        {up ? 'UP' : 'DOWN'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onRequestDeleteConnection('network', c.id, `${s?.name} ↔ ${t?.name}`)}
                        className="p-1 rounded hover:bg-red-500/15 text-[var(--nl-text-muted)] hover:text-red-400"
                        title="Disconnect link"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {visibleCctvLinks.map((c) => {
                const s = project.cctvTopology.devices.find((d) => d.id === c.sourceDeviceId);
                const t = project.cctvTopology.devices.find((d) => d.id === c.targetDeviceId);
                const up = Boolean(cctvDiag?.connectionStates[c.id]?.up);
                return (
                  <tr key={c.id} className="hover:bg-[var(--nl-bg-surface-2)]/50">
                    <td className="px-3 py-2 font-semibold text-teal-400">CCTV</td>
                    <td className="px-3 py-2 text-[var(--nl-text-primary)]">{s?.name || c.sourceDeviceId}</td>
                    <td className="px-3 py-2 text-[var(--nl-text-primary)]">{t?.name || c.targetDeviceId}</td>
                    <td className="px-3 py-2 font-mono text-[var(--nl-text-secondary)]">{c.cableType}</td>
                    <td className="px-3 py-2">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${up ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                        {up ? 'UP' : 'DOWN'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onRequestDeleteConnection('cctv', c.id, `${s?.name} ↔ ${t?.name}`)}
                        className="p-1 rounded hover:bg-red-500/15 text-[var(--nl-text-muted)] hover:text-red-400"
                        title="Disconnect link"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
