import React, { useMemo, useState } from 'react';
import {
  Building2,
  Camera,
  Globe2,
  Link2,
  Network,
  Server,
} from 'lucide-react';
import type { VirtualOfficeProject } from '../../../types/itWorld';
import { getAllOfficeConnections, getAllOfficeDevices } from '../../../engine/officeUnifiedEngine';

interface GlobalOfficeViewProps {
  project: VirtualOfficeProject;
  onOpenDepartment: (floorId: string, deptId: string) => void;
  onOpenServerRoom: () => void;
  onOpenConnectModal: () => void;
  onOpenConnectionManager: () => void;
}

export const GlobalOfficeView: React.FC<GlobalOfficeViewProps> = ({
  project,
  onOpenDepartment,
  onOpenServerRoom,
  onOpenConnectModal,
  onOpenConnectionManager,
}) => {
  const [showNetworkLinks, setShowNetworkLinks] = useState(true);
  const [showCctvLinks, setShowCctvLinks] = useState(true);
  const [showBridgeLinks, setShowBridgeLinks] = useState(true);

  const floors = project.floors || [];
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
      infra: list.filter((d) => d.kind === 'infra').length,
      connected: list.filter((d) => d.connectionStatus === 'connected').length,
    };
  };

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
              Complete multi-floor map showing Server Room, all departments, devices, and inter-department / inter-floor / cross-system connections.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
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
            Bridge Links
          </button>
          <button
            type="button"
            onClick={onOpenConnectModal}
            className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold flex items-center gap-1"
          >
            <Link2 className="w-3.5 h-3.5" /> Connect Devices
          </button>
        </div>
      </div>

      {/* Scrollable Building Stack */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Central Server Room Banner */}
        <button
          type="button"
          onClick={onOpenServerRoom}
          className="w-full text-left p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/15 transition-colors"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Server className="w-5 h-5 text-rose-400" />
              <div>
                <div className="text-sm font-bold text-[var(--nl-text-primary)]">
                  {project.serverRoom?.name || 'Central Server Room'}
                </div>
                <div className="text-[11px] text-[var(--nl-text-muted)]">
                  Core Network &amp; Central CCTV Infrastructure · {serverRoomDevices.length} device(s)
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {serverRoomDevices.slice(0, 6).map((d) => (
                <span
                  key={d.placementId}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                    d.kind === 'cctv'
                      ? 'bg-teal-500/15 border-teal-500/40 text-teal-300'
                      : d.kind === 'infra'
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  }`}
                >
                  {d.name}
                </span>
              ))}
              {serverRoomDevices.length > 6 && (
                <span className="px-2 py-0.5 rounded text-[10px] text-[var(--nl-text-muted)]">
                  +{serverRoomDevices.length - 6} more
                </span>
              )}
            </div>
          </div>
        </button>

        {/* Floor Stack (Top floor first like an architectural elevation) */}
        <div className="space-y-3">
          {[...floors].reverse().map((fl) => {
            const idfDevices = devicesByDept.get(`__floor_${fl.id}__`) || [];
            return (
              <div
                key={fl.id}
                className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] overflow-hidden"
              >
                <div className="px-4 py-2.5 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)]/70 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: fl.color }} />
                    <span className="text-xs font-bold text-[var(--nl-text-primary)]">{fl.name}</span>
                    <span className="text-[10px] font-mono text-[var(--nl-text-muted)]">
                      {fl.departments.length} dept(s)
                      {idfDevices.length > 0 ? ` · ${idfDevices.length} IDF device(s)` : ''}
                    </span>
                  </div>
                  {idfDevices.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap">
                      {idfDevices.map((d) => (
                        <span
                          key={d.placementId}
                          className="px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/35 text-[9px] font-mono text-indigo-300"
                        >
                          IDF: {d.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {fl.departments.map((dept) => {
                    const st = getDeptStats(dept.id);
                    const deptDevices = devicesByDept.get(dept.id) || [];
                    return (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => onOpenDepartment(fl.id, dept.id)}
                        className="text-left p-3 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-sky-500 transition-colors space-y-2"
                      >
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

                        <div className="flex items-center gap-2 text-[10px] font-mono">
                          <span className="flex items-center gap-1 text-sky-400">
                            <Network className="w-3 h-3" /> {st.net}
                          </span>
                          <span className="flex items-center gap-1 text-teal-400">
                            <Camera className="w-3 h-3" /> {st.cctv}
                          </span>
                          <span className="text-[var(--nl-text-muted)] ml-auto">
                            {st.connected}/{st.total} linked
                          </span>
                        </div>

                        {deptDevices.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1 border-t border-[var(--nl-border)]/50">
                            {deptDevices.slice(0, 5).map((d) => (
                              <span
                                key={d.placementId}
                                className={`px-1.5 py-0.5 rounded text-[9px] font-mono truncate max-w-[110px] ${
                                  d.kind === 'cctv'
                                    ? 'bg-teal-500/15 text-teal-300'
                                    : d.kind === 'infra'
                                    ? 'bg-amber-500/15 text-amber-300'
                                    : 'bg-sky-500/15 text-sky-300'
                                }`}
                              >
                                {d.name}
                              </span>
                            ))}
                            {deptDevices.length > 5 && (
                              <span className="text-[9px] text-[var(--nl-text-muted)] px-1">
                                +{deptDevices.length - 5}
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                  {fl.departments.length === 0 && (
                    <div className="col-span-full text-xs text-[var(--nl-text-muted)] italic py-2">
                      No departments created on this floor yet.
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Cross-Department, Cross-Floor & Cross-System Backbone Links */}
        <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--nl-border)] flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-[var(--nl-text-primary)]">
              Inter-Department, Inter-Floor &amp; Cross-System Connections ({interScopeLinks.length})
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
                No inter-department or inter-floor connections match the active filters.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
