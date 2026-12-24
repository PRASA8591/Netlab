import React, { useMemo, useState } from 'react';
import {
  Building2,
  Camera,
  GitBranch,
  Globe2,
  Info,
  Link2,
  Network,
  Play,
  Server,
  Trash2,
} from 'lucide-react';
import type { OfficeStructuralLink, VirtualOfficeProject } from '../../../types/itWorld';
import {
  getAllOfficeConnections,
  getAllOfficeDevices,
  resolveStructuralEndpointLabel,
} from '../../../engine/officeUnifiedEngine';

interface GlobalOfficeViewProps {
  project: VirtualOfficeProject;
  onOpenDepartment: (floorId: string, deptId: string) => void;
  onOpenIntegratedSimulator: (floorId?: string, deptId?: string) => void;
  onOpenServerRoom: () => void;
  onOpenStructuralConnect: () => void;
  onOpenConnectModal: () => void;
  onOpenConnectionManager: () => void;
  onRequestRemoveStructuralLink: (link: OfficeStructuralLink, label: string) => void;
}

export const GlobalOfficeView: React.FC<GlobalOfficeViewProps> = ({
  project,
  onOpenDepartment,
  onOpenIntegratedSimulator,
  onOpenServerRoom,
  onOpenStructuralConnect,
  onOpenConnectModal,
  onOpenConnectionManager,
  onRequestRemoveStructuralLink,
}) => {
  const [showStructural, setShowStructural] = useState(true);
  const [showNetworkLinks, setShowNetworkLinks] = useState(true);
  const [showCctvLinks, setShowCctvLinks] = useState(true);
  const [showBridgeLinks, setShowBridgeLinks] = useState(true);
  const [selectedStructuralId, setSelectedStructuralId] = useState<string | null>(null);

  const floors = project.floors || [];
  const structuralLinks = project.structuralLinks || [];
  const allDevices = useMemo(() => getAllOfficeDevices(project), [project]);
  const allConnections = useMemo(() => getAllOfficeConnections(project), [project]);

  const interScopeLinks = useMemo(
    () =>
      allConnections.filter((c) => {
        if (c.system === 'network' && !showNetworkLinks) return false;
        if (c.system === 'cctv' && !showCctvLinks) return false;
        if (c.system === 'cross-system' && !showBridgeLinks) return false;
        return c.connectionScope !== 'same-dept';
      }),
    [allConnections, showBridgeLinks, showCctvLinks, showNetworkLinks]
  );

  const devicesByDept = useMemo(() => {
    const map = new Map<string, typeof allDevices>();
    for (const d of allDevices) {
      const key = d.scope === 'server-room' ? '__server-room__' : d.departmentId || `__floor_${d.floorId}__`;
      const arr = map.get(key) || [];
      arr.push(d);
      map.set(key, arr);
    }
    return map;
  }, [allDevices]);

  const serverRoomDevices = devicesByDept.get('__server-room__') || [];

  const getDeptStats = (deptId: string) => {
    const list = devicesByDept.get(deptId) || [];
    return {
      total: list.length,
      net: list.filter((d) => d.kind === 'network').length,
      cctv: list.filter((d) => d.kind === 'cctv').length,
      connected: list.filter((d) => d.connectionStatus === 'connected').length,
    };
  };

  const countStructuralForDept = (deptId: string) =>
    structuralLinks.filter(
      (lk) => lk.sourceDepartmentId === deptId || lk.targetDepartmentId === deptId
    ).length;

  const selectedStructural =
    structuralLinks.find((lk) => lk.id === selectedStructuralId) || null;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[var(--nl-bg-app)]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <Globe2 className="w-5 h-5 text-sky-400" />
          <div>
            <h2 className="text-sm font-bold text-[var(--nl-text-primary)]">
              Global Office Architecture View
            </h2>
            <p className="text-[11px] text-[var(--nl-text-muted)]">
              Multi-floor overview with Builder structural connections and simulated device links.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setShowStructural((v) => !v)}
            className={`px-2 py-1 rounded text-[10px] font-bold border ${
              showStructural
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                : 'border-[var(--nl-border)] text-[var(--nl-text-muted)]'
            }`}
          >
            Structural ({structuralLinks.length})
          </button>
          <button
            type="button"
            onClick={() => setShowNetworkLinks((v) => !v)}
            className={`px-2 py-1 rounded text-[10px] font-bold border ${
              showNetworkLinks
                ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                : 'border-[var(--nl-border)] text-[var(--nl-text-muted)]'
            }`}
          >
            Network
          </button>
          <button
            type="button"
            onClick={() => setShowCctvLinks((v) => !v)}
            className={`px-2 py-1 rounded text-[10px] font-bold border ${
              showCctvLinks
                ? 'bg-teal-500/20 border-teal-500/50 text-teal-300'
                : 'border-[var(--nl-border)] text-[var(--nl-text-muted)]'
            }`}
          >
            CCTV
          </button>
          <button
            type="button"
            onClick={() => setShowBridgeLinks((v) => !v)}
            className={`px-2 py-1 rounded text-[10px] font-bold border ${
              showBridgeLinks
                ? 'bg-purple-500/20 border-purple-500/50 text-purple-300'
                : 'border-[var(--nl-border)] text-[var(--nl-text-muted)]'
            }`}
          >
            Bridge
          </button>
          <button
            type="button"
            onClick={onOpenStructuralConnect}
            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center gap-1"
          >
            <GitBranch className="w-3.5 h-3.5" /> Connect Depts / Floors
          </button>
          <button
            type="button"
            onClick={onOpenConnectModal}
            className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold flex items-center gap-1"
          >
            <Link2 className="w-3.5 h-3.5" /> Link Devices
          </button>
        </div>
      </div>

      {/* Scrollable Building Stack */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Central Server Room Banner */}
        <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={onOpenServerRoom} className="text-left flex items-center gap-2 min-w-0">
            <Server className="w-5 h-5 text-rose-400 shrink-0" />
            <div>
              <div className="text-sm font-bold text-[var(--nl-text-primary)]">
                {project.serverRoom?.name || 'Central Server Room'}
              </div>
              <div className="text-[11px] text-[var(--nl-text-muted)]">
                Core Network &amp; Central CCTV Infrastructure · {serverRoomDevices.length} device(s)
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onOpenIntegratedSimulator(undefined, undefined)}
            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold flex items-center gap-1.5"
          >
            <Play className="w-3 h-3" /> Open Integrated Simulator
          </button>
        </div>

        {/* Visual Structural Connection Lines (Builder-level relationships) */}
        {showStructural && (
          <div className="rounded-xl border border-emerald-500/35 bg-[var(--nl-bg-surface)] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[var(--nl-border)] flex flex-wrap items-center justify-between gap-2 bg-emerald-500/5">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold text-[var(--nl-text-primary)]">
                  Structural Building Connections ({structuralLinks.length})
                </span>
              </div>
              <span className="text-[10px] text-[var(--nl-text-muted)] flex items-center gap-1">
                <Info className="w-3 h-3 text-emerald-400" />
                Infrastructure relationships only — simulated device paths verified inside Integrated Simulator
              </span>
            </div>

            {structuralLinks.length === 0 ? (
              <div className="p-4 text-center text-xs text-[var(--nl-text-muted)]">
                No department or floor connections defined yet. Click{' '}
                <button
                  type="button"
                  onClick={onOpenStructuralConnect}
                  className="text-emerald-400 font-semibold underline"
                >
                  Connect Depts / Floors
                </button>{' '}
                to draw an inter-department, inter-floor, or server room connection.
              </div>
            ) : (
              <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {structuralLinks.map((lk) => {
                  const src = resolveStructuralEndpointLabel(project, {
                    type: lk.sourceType,
                    floorId: lk.sourceFloorId,
                    departmentId: lk.sourceDepartmentId,
                  });
                  const dst = resolveStructuralEndpointLabel(project, {
                    type: lk.targetType,
                    floorId: lk.targetFloorId,
                    departmentId: lk.targetDepartmentId,
                  });
                  const isSelected = selectedStructuralId === lk.id;
                  const kindLabel =
                    lk.linkKind === 'server-room-uplink'
                      ? 'Server Room Uplink'
                      : lk.linkKind === 'inter-floor'
                      ? 'Inter-Floor Connection'
                      : 'Inter-Department Connection';
                  const strokeColor =
                    lk.status === 'disabled'
                      ? '#64748b'
                      : lk.status === 'planned'
                      ? '#f59e0b'
                      : '#10b981';

                  return (
                    <button
                      key={lk.id}
                      type="button"
                      onClick={() => setSelectedStructuralId(isSelected ? null : lk.id)}
                      className={`text-left p-3 rounded-xl border transition-colors ${
                        isSelected
                          ? 'border-emerald-400 bg-emerald-500/10'
                          : 'border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-emerald-500/60'
                      }`}
                    >
                      <div className="flex flex-col items-center text-center gap-1">
                        <div className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                          <div className="text-[11px] font-bold text-[var(--nl-text-primary)] truncate">
                            {src.departmentName}
                          </div>
                          <div className="text-[9px] text-[var(--nl-text-muted)]">{src.floorName}</div>
                        </div>

                        <svg viewBox="0 0 220 34" className="w-full h-8 overflow-visible" aria-hidden="true">
                          <line
                            x1="110"
                            y1="0"
                            x2="110"
                            y2="34"
                            stroke={strokeColor}
                            strokeWidth="2.5"
                            strokeDasharray={lk.status === 'planned' ? '5 4' : undefined}
                          />
                          <circle cx="110" cy="3" r="3" fill={strokeColor} />
                          <circle cx="110" cy="31" r="3" fill={strokeColor} />
                          <rect x="34" y="7" width="152" height="20" rx="5" fill="#0f172a" stroke={strokeColor} strokeWidth="1" />
                          <text
                            x="110"
                            y="20"
                            textAnchor="middle"
                            fontSize="8.5"
                            fontWeight="700"
                            fill={strokeColor}
                          >
                            {kindLabel}
                          </text>
                        </svg>

                        <div className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                          <div className="text-[11px] font-bold text-[var(--nl-text-primary)] truncate">
                            {dst.departmentName}
                          </div>
                          <div className="text-[9px] text-[var(--nl-text-muted)]">{dst.floorName}</div>
                        </div>
                      </div>

                      <div className="mt-2 pt-2 border-t border-[var(--nl-border)]/60 flex items-center justify-between text-[9px] font-mono uppercase">
                        <span className="text-[var(--nl-text-muted)]">{lk.medium}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded font-bold ${
                            lk.status === 'provisioned'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : lk.status === 'planned'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-slate-500/20 text-slate-300'
                          }`}
                        >
                          {lk.status}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedStructural && (() => {
              const src = resolveStructuralEndpointLabel(project, {
                type: selectedStructural.sourceType,
                floorId: selectedStructural.sourceFloorId,
                departmentId: selectedStructural.sourceDepartmentId,
              });
              const dst = resolveStructuralEndpointLabel(project, {
                type: selectedStructural.targetType,
                floorId: selectedStructural.targetFloorId,
                departmentId: selectedStructural.targetDepartmentId,
              });
              return (
                <div className="px-4 py-3 border-t border-[var(--nl-border)] bg-[var(--nl-bg-app)] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-bold text-[var(--nl-text-primary)]">
                      {src.floorName} / {src.departmentName} ↔ {dst.floorName} / {dst.departmentName}
                    </div>
                    <div className="text-[11px] text-[var(--nl-text-muted)]">
                      Type: <span className="font-mono">{selectedStructural.linkKind}</span> · Medium:{' '}
                      <span className="font-mono">{selectedStructural.medium}</span> · Status:{' '}
                      <span className="font-mono uppercase">{selectedStructural.status}</span>
                      {selectedStructural.notes ? ` · ${selectedStructural.notes}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onRequestRemoveStructuralLink(
                        selectedStructural,
                        `${src.departmentName} ↔ ${dst.departmentName}`
                      );
                      setSelectedStructuralId(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-400 text-[11px] font-semibold flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove Connection
                  </button>
                </div>
              );
            })()}
          </div>
        )}

        {/* Floor Stack (Top floor first like an architectural elevation) */}
        <div className="space-y-2">
          {[...floors].reverse().map((fl, idx, arr) => {
            const idfDevices = devicesByDept.get(`__floor_${fl.id}__`) || [];
            const nextFl = arr[idx + 1];
            const floorToFloorLinks = nextFl
              ? structuralLinks.filter(
                  (lk) =>
                    (lk.sourceFloorId === fl.id && lk.targetFloorId === nextFl.id) ||
                    (lk.sourceFloorId === nextFl.id && lk.targetFloorId === fl.id)
                )
              : [];

            return (
              <React.Fragment key={fl.id}>
                <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)]/70 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: fl.color }} />
                      <span className="text-xs font-bold text-[var(--nl-text-primary)]">{fl.name}</span>
                      <span className="text-[10px] font-mono text-[var(--nl-text-muted)]">
                        {fl.departments.length} dept(s)
                        {idfDevices.length > 0 ? ` · ${idfDevices.length} IDF device(s)` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                    {fl.departments.map((dept) => {
                      const st = getDeptStats(dept.id);
                      const structCount = countStructuralForDept(dept.id);
                      return (
                        <div
                          key={dept.id}
                          className="p-3 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] space-y-2 flex flex-col justify-between"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: dept.color }}
                                  />
                                  <span className="text-xs font-bold text-[var(--nl-text-primary)] truncate">
                                    {dept.name}
                                  </span>
                                </div>
                                <div className="text-[10px] font-mono text-[var(--nl-text-muted)]">
                                  VLAN {dept.vlanId} · {dept.widthMeters ?? 20}m × {dept.heightMeters ?? 15}m
                                </div>
                              </div>
                              <Building2 className="w-3.5 h-3.5 text-[var(--nl-text-muted)] shrink-0" />
                            </div>

                            <div className="flex items-center gap-2 text-[10px] font-mono flex-wrap">
                              <span className="flex items-center gap-1 text-sky-400">
                                <Network className="w-3 h-3" /> {st.net}
                              </span>
                              <span className="flex items-center gap-1 text-teal-400">
                                <Camera className="w-3 h-3" /> {st.cctv}
                              </span>
                              {structCount > 0 && (
                                <span className="flex items-center gap-1 text-emerald-400">
                                  <GitBranch className="w-3 h-3" /> {structCount}
                                </span>
                              )}
                              <span className="text-[var(--nl-text-muted)] ml-auto">
                                {st.connected}/{st.total} linked
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 pt-2 border-t border-[var(--nl-border)]/60">
                            <button
                              type="button"
                              onClick={() => onOpenDepartment(fl.id, dept.id)}
                              className="flex-1 px-2 py-1 rounded border border-[var(--nl-border)] hover:border-amber-500 text-[10px] font-semibold text-[var(--nl-text-primary)]"
                            >
                              Layout
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenIntegratedSimulator(fl.id, dept.id)}
                              className="flex-1 px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-semibold flex items-center justify-center gap-1"
                            >
                              <Play className="w-2.5 h-2.5" /> Simulator
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {fl.departments.length === 0 && (
                      <div className="col-span-full text-xs text-[var(--nl-text-muted)] italic py-2">
                        No departments created on this floor yet.
                      </div>
                    )}
                  </div>
                </div>

                {/* Vertical Inter-Floor Connector */}
                {nextFl && floorToFloorLinks.length > 0 && showStructural && (
                  <div className="flex items-center justify-center py-1">
                    <div className="flex flex-col items-center">
                      <div className="w-0.5 h-3 bg-emerald-500" />
                      <span className="px-2.5 py-0.5 rounded-full border border-emerald-500/50 bg-emerald-500/10 text-emerald-300 text-[10px] font-mono font-bold">
                        {floorToFloorLinks.length} Inter-Floor Structural Link(s): {fl.name} ↔ {nextFl.name}
                      </span>
                      <div className="w-0.5 h-3 bg-emerald-500" />
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Cross-Department, Cross-Floor & Cross-System Simulated Device Links */}
        <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--nl-border)] flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-[var(--nl-text-primary)]">
              Simulated Device-to-Device Inter-Department &amp; Cross-Floor Links ({interScopeLinks.length})
            </div>
            <button
              type="button"
              onClick={onOpenConnectionManager}
              className="text-[11px] font-semibold text-sky-400 hover:underline"
            >
              Open Connection Manager →
            </button>
          </div>
          <div className="p-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {interScopeLinks.map((lk) => (
              <div
                key={`${lk.system}-${lk.id}`}
                className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${
                  lk.system === 'cross-system'
                    ? 'border-purple-500/40 bg-purple-500/10'
                    : lk.system === 'cctv'
                    ? 'border-teal-500/40 bg-teal-500/10'
                    : 'border-sky-500/40 bg-sky-500/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--nl-text-primary)] truncate">
                    {lk.sourceName} ↔ {lk.targetName}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                      lk.isUp ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                    }`}
                  >
                    {lk.isUp ? 'UP' : 'DOWN'}
                  </span>
                </div>
                <div className="text-[10px] text-[var(--nl-text-muted)]">
                  {lk.sourceFloorName} ({lk.sourceDepartmentName}) → {lk.targetFloorName} ({lk.targetDepartmentName})
                </div>
                <div className="text-[9px] font-mono uppercase opacity-80">
                  {lk.system === 'cross-system' ? 'BRIDGE' : lk.system} · {lk.connectionScope} · {lk.cableType}
                </div>
              </div>
            ))}
            {interScopeLinks.length === 0 && (
              <div className="col-span-full text-xs text-[var(--nl-text-muted)] py-3 text-center">
                No simulated cross-department or cross-floor device links match the active filters.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
