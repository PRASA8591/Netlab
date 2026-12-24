import React, { useMemo, useState } from 'react';
import {
  Cable,
  ExternalLink,
  GitBranch,
  Info,
  Link2,
  Plus,
  Search,
  Trash2,
  Unlink,
} from 'lucide-react';
import type {
  OfficeConnectionScope,
  OfficeStructuralLink,
  OfficeUnifiedConnectionRecord,
  VirtualOfficeProject,
} from '../../../types/itWorld';
import {
  getAllOfficeConnections,
  resolveStructuralEndpointLabel,
} from '../../../engine/officeUnifiedEngine';

interface UnifiedConnectionManagerViewProps {
  project: VirtualOfficeProject;
  onOpenConnectModal: () => void;
  onOpenStructuralConnect: () => void;
  onRequestDisconnect: (connId: string, system: 'network' | 'cctv' | 'cross-system', label: string) => void;
  onRequestRemoveStructuralLink: (link: OfficeStructuralLink, label: string) => void;
  onJumpToDevice: (kind: 'network' | 'cctv', deviceId: string, floorId?: string, departmentId?: string) => void;
}

const SCOPE_LABELS: Record<OfficeConnectionScope, { label: string; cls: string }> = {
  'same-room': { label: 'Same Room', cls: 'bg-slate-500/20 text-slate-300' },
  'same-dept': { label: 'Same Dept', cls: 'bg-sky-500/15 text-sky-300' },
  'cross-dept': { label: 'Cross-Dept', cls: 'bg-amber-500/20 text-amber-300' },
  'cross-floor': { label: 'Cross-Floor', cls: 'bg-purple-500/20 text-purple-300' },
  'server-room': { label: 'Server Room', cls: 'bg-rose-500/20 text-rose-300' },
};

export const UnifiedConnectionManagerView: React.FC<UnifiedConnectionManagerViewProps> = ({
  project,
  onOpenConnectModal,
  onOpenStructuralConnect,
  onRequestDisconnect,
  onRequestRemoveStructuralLink,
  onJumpToDevice,
}) => {
  const [search, setSearch] = useState('');
  const [systemFilter, setSystemFilter] = useState<'all' | 'network' | 'cctv' | 'cross-system'>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | OfficeConnectionScope>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'down'>('all');
  const [selectedConn, setSelectedConn] = useState<OfficeUnifiedConnectionRecord | null>(null);

  const structuralLinks = project.structuralLinks || [];
  const allConnections = useMemo(() => getAllOfficeConnections(project), [project]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allConnections.filter((c) => {
      if (systemFilter !== 'all' && c.system !== systemFilter) return false;
      if (scopeFilter !== 'all' && c.connectionScope !== scopeFilter) return false;
      if (statusFilter !== 'all' && c.statusLabel !== statusFilter) return false;
      if (!q) return true;
      return (
        c.sourceName.toLowerCase().includes(q) ||
        c.targetName.toLowerCase().includes(q) ||
        c.sourceDepartmentName.toLowerCase().includes(q) ||
        c.targetDepartmentName.toLowerCase().includes(q) ||
        c.sourceFloorName.toLowerCase().includes(q) ||
        c.targetFloorName.toLowerCase().includes(q) ||
        c.cableType.toLowerCase().includes(q) ||
        (c.label || '').toLowerCase().includes(q)
      );
    });
  }, [allConnections, scopeFilter, search, statusFilter, systemFilter]);

  const summary = useMemo(() => {
    return {
      structural: structuralLinks.length,
      total: allConnections.length,
      network: allConnections.filter((c) => c.system === 'network').length,
      cctv: allConnections.filter((c) => c.system === 'cctv').length,
      bridge: allConnections.filter((c) => c.system === 'cross-system').length,
      down: allConnections.filter((c) => !c.isUp).length,
    };
  }, [allConnections, structuralLinks.length]);

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-y-auto bg-[var(--nl-bg-app)]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <Cable className="w-5 h-5 text-sky-400" />
          <div>
            <h2 className="text-sm font-bold text-[var(--nl-text-primary)]">
              Office Connections Manager
            </h2>
            <p className="text-[11px] text-[var(--nl-text-muted)]">
              Manage Structural Building Relationships separately from Simulated Device-to-Device Links.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onOpenStructuralConnect}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <GitBranch className="w-3.5 h-3.5" /> Connect Depts / Floors
          </button>
          <button
            type="button"
            onClick={onOpenConnectModal}
            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Link Devices
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="px-4 py-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 shrink-0">
        {[
          { label: 'Structural Links', val: summary.structural, cls: 'text-emerald-400' },
          { label: 'Device Links', val: summary.total, cls: 'text-[var(--nl-text-primary)]' },
          { label: 'Network Links', val: summary.network, cls: 'text-sky-400' },
          { label: 'CCTV Links', val: summary.cctv, cls: 'text-teal-400' },
          { label: 'Bridge Links', val: summary.bridge, cls: 'text-purple-400' },
          { label: 'Down Links', val: summary.down, cls: summary.down > 0 ? 'text-red-400' : 'text-emerald-400' },
        ].map((k) => (
          <div
            key={k.label}
            className="px-3 py-2 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)]"
          >
            <div className="text-[10px] uppercase text-[var(--nl-text-muted)]">{k.label}</div>
            <div className={`text-lg font-mono font-bold ${k.cls}`}>{k.val}</div>
          </div>
        ))}
      </div>

      {/* Section A: Structural Building Connections */}
      <div className="px-4 pb-4 space-y-2">
        <div className="rounded-xl border border-emerald-500/35 bg-[var(--nl-bg-surface)] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--nl-border)] bg-emerald-500/5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--nl-text-primary)]">
              <GitBranch className="w-4 h-4 text-emerald-400" />
              Structural Office Connections ({structuralLinks.length})
            </div>
            <span className="text-[10px] text-[var(--nl-text-muted)] flex items-center gap-1">
              <Info className="w-3 h-3 text-emerald-400" />
              Does NOT create automatic device connectivity
            </span>
          </div>
          {structuralLinks.length === 0 ? (
            <div className="p-4 text-xs text-[var(--nl-text-muted)] text-center">
              No structural department or floor connections defined yet. Click &ldquo;Connect Depts / Floors&rdquo; above.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[680px]">
                <thead className="bg-[var(--nl-bg-surface-2)] border-b border-[var(--nl-border)] text-[10px] uppercase text-[var(--nl-text-muted)]">
                  <tr>
                    <th className="px-3 py-2">Source Location</th>
                    <th className="px-3 py-2">Destination Location</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Medium</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--nl-border)]/60">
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
                    return (
                      <tr key={lk.id} className="hover:bg-[var(--nl-bg-surface-2)]/40">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[var(--nl-text-primary)]">{src.departmentName}</div>
                          <div className="text-[10px] text-[var(--nl-text-muted)]">{src.floorName}</div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[var(--nl-text-primary)]">{dst.departmentName}</div>
                          <div className="text-[10px] text-[var(--nl-text-muted)]">{dst.floorName}</div>
                        </td>
                        <td className="px-3 py-2 font-mono text-[10px] text-emerald-300">{lk.linkKind}</td>
                        <td className="px-3 py-2 font-mono text-[10px] text-[var(--nl-text-secondary)]">{lk.medium}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                              lk.status === 'provisioned'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : lk.status === 'planned'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-slate-500/20 text-slate-300'
                            }`}
                          >
                            {lk.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onRequestRemoveStructuralLink(lk, `${src.departmentName} ↔ ${dst.departmentName}`)
                            }
                            className="px-2 py-1 rounded bg-red-500/15 hover:bg-red-500/25 text-red-400 text-[10px] font-semibold inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" /> Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Section B: Simulated Device-to-Device Connections */}
      <div className="px-4 pb-2 flex flex-wrap items-center gap-2 shrink-0">
        <div className="text-xs font-bold text-[var(--nl-text-primary)] mr-2">
          Simulated Device Links ({filtered.length})
        </div>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[var(--nl-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search source, destination, floor, department, cable..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)]"
          />
        </div>
        <select
          value={systemFilter}
          onChange={(e) => setSystemFilter(e.target.value as typeof systemFilter)}
          className="px-2.5 py-1.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs"
        >
          <option value="all">All Systems</option>
          <option value="network">Network</option>
          <option value="cctv">CCTV</option>
          <option value="cross-system">Cross-System Bridge</option>
        </select>
        <select
          value={scopeFilter}
          onChange={(e) => setScopeFilter(e.target.value as typeof scopeFilter)}
          className="px-2.5 py-1.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs"
        >
          <option value="all">All Scopes</option>
          <option value="same-dept">Same Dept</option>
          <option value="cross-dept">Cross-Dept</option>
          <option value="cross-floor">Cross-Floor</option>
          <option value="server-room">Server Room</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="px-2.5 py-1.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs"
        >
          <option value="all">All Status</option>
          <option value="active">Active (UP)</option>
          <option value="down">Down</option>
        </select>
      </div>

      <div className="px-4 pb-4">
        <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[820px]">
            <thead className="bg-[var(--nl-bg-surface-2)] border-b border-[var(--nl-border)] text-[10px] uppercase text-[var(--nl-text-muted)]">
              <tr>
                <th className="px-3 py-2">Source Device</th>
                <th className="px-3 py-2">Destination Device</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Scope</th>
                <th className="px-3 py-2">Cable / Est.</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--nl-border)]/60">
              {filtered.map((c) => {
                const sc = SCOPE_LABELS[c.connectionScope];
                return (
                  <tr
                    key={`${c.system}-${c.id}`}
                    onClick={() => setSelectedConn(c)}
                    className={`cursor-pointer transition-colors ${
                      selectedConn?.id === c.id ? 'bg-sky-500/10' : 'hover:bg-[var(--nl-bg-surface-2)]/50'
                    }`}
                  >
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onJumpToDevice(c.sourceKind, c.sourceDeviceId, c.sourceFloorId, c.sourceDepartmentId);
                        }}
                        className="font-semibold text-[var(--nl-text-primary)] hover:text-sky-400 flex items-center gap-1"
                      >
                        {c.sourceName}
                        <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                      </button>
                      <div className="text-[10px] text-[var(--nl-text-muted)]">
                        {c.sourceFloorName} → {c.sourceDepartmentName} · <span className="font-mono">{c.sourcePortName}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onJumpToDevice(c.targetKind, c.targetDeviceId, c.targetFloorId, c.targetDepartmentId);
                        }}
                        className="font-semibold text-[var(--nl-text-primary)] hover:text-sky-400 flex items-center gap-1"
                      >
                        {c.targetName}
                        <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                      </button>
                      <div className="text-[10px] text-[var(--nl-text-muted)]">
                        {c.targetFloorName} → {c.targetDepartmentName} · <span className="font-mono">{c.targetPortName}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                          c.system === 'cross-system'
                            ? 'bg-purple-500/20 text-purple-300'
                            : c.system === 'cctv'
                            ? 'bg-teal-500/20 text-teal-300'
                            : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {c.system === 'cross-system' ? 'BRIDGE' : c.system}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${sc.cls}`}>
                        {sc.label}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[10px] text-[var(--nl-text-secondary)]">
                      {c.cableType} · {c.estimatedLengthMeters}m
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                          c.isUp ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                        }`}
                      >
                        {c.isUp ? 'UP' : 'DOWN'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRequestDisconnect(c.id, c.system, `${c.sourceName} ↔ ${c.targetName}`);
                        }}
                        className="px-2 py-1 rounded bg-red-500/15 hover:bg-red-500/25 text-red-400 text-[10px] font-semibold inline-flex items-center gap-1"
                      >
                        <Unlink className="w-3 h-3" /> Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-[var(--nl-text-muted)]">
                    <Link2 className="w-5 h-5 mx-auto mb-1 opacity-40" />
                    No simulated device connections match your filters. Open the Integrated Simulator or click &ldquo;Link Devices&rdquo;.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
