import React, { useMemo, useState } from 'react';
import {
  Cable,
  ExternalLink,
  Link2,
  Plus,
  Search,
  Unlink,
} from 'lucide-react';
import type {
  OfficeConnectionScope,
  OfficeUnifiedConnectionRecord,
  VirtualOfficeProject,
} from '../../../types/itWorld';
import { getAllOfficeConnections } from '../../../engine/officeUnifiedEngine';

interface UnifiedConnectionManagerViewProps {
  project: VirtualOfficeProject;
  onOpenConnectModal: () => void;
  onRequestDisconnect: (connId: string, system: 'network' | 'cctv' | 'cross-system', label: string) => void;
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
  onRequestDisconnect,
  onJumpToDevice,
}) => {
  const [search, setSearch] = useState('');
  const [systemFilter, setSystemFilter] = useState<'all' | 'network' | 'cctv' | 'cross-system'>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | OfficeConnectionScope>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'down'>('all');
  const [selectedConn, setSelectedConn] = useState<OfficeUnifiedConnectionRecord | null>(null);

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
      total: allConnections.length,
      network: allConnections.filter((c) => c.system === 'network').length,
      cctv: allConnections.filter((c) => c.system === 'cctv').length,
      bridge: allConnections.filter((c) => c.system === 'cross-system').length,
      crossFloor: allConnections.filter((c) => c.connectionScope === 'cross-floor').length,
      down: allConnections.filter((c) => !c.isUp).length,
    };
  }, [allConnections]);

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[var(--nl-bg-app)]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <Cable className="w-5 h-5 text-sky-400" />
          <div>
            <h2 className="text-sm font-bold text-[var(--nl-text-primary)]">
              Global Connection Manager
            </h2>
            <p className="text-[11px] text-[var(--nl-text-muted)]">
              Project-wide view of all Network, CCTV, Cross-Department, Cross-Floor &amp; Cross-System Bridge links.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenConnectModal}
          className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> New Connection
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="px-4 py-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 shrink-0">
        {[
          { label: 'Total Links', val: summary.total, cls: 'text-[var(--nl-text-primary)]' },
          { label: 'Network Links', val: summary.network, cls: 'text-sky-400' },
          { label: 'CCTV Links', val: summary.cctv, cls: 'text-teal-400' },
          { label: 'Bridge Links', val: summary.bridge, cls: 'text-purple-400' },
          { label: 'Cross-Floor', val: summary.crossFloor, cls: 'text-amber-400' },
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

      {/* Filter Toolbar */}
      <div className="px-4 pb-3 flex flex-wrap items-center gap-2 shrink-0">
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

      {/* Connections Table */}
      <div className="flex-1 overflow-auto px-4 pb-4">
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
                    <Link2 className="w-5 h-5 mx-auto mb-1 opacity-50" />
                    No connections match your current filter. Click &ldquo;New Connection&rdquo; to link any compatible devices across departments or floors.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Selected Link Detail Bar */}
        {selectedConn && (
          <div className="mt-3 p-3 rounded-xl border border-sky-500/35 bg-sky-500/10 text-xs flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-bold text-[var(--nl-text-primary)]">
                {selectedConn.label || `${selectedConn.sourceName} ↔ ${selectedConn.targetName}`}
              </div>
              <div className="text-[11px] text-[var(--nl-text-secondary)]">
                {selectedConn.sourceFloorName} / {selectedConn.sourceDepartmentName} ({selectedConn.sourcePortName}) →{' '}
                {selectedConn.targetFloorName} / {selectedConn.targetDepartmentName} ({selectedConn.targetPortName}) ·{' '}
                {selectedConn.reason || selectedConn.statusLabel}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedConn(null)}
              className="text-[10px] underline text-[var(--nl-text-muted)]"
            >
              Close details
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
