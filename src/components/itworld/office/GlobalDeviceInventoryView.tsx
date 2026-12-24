import React, { useMemo, useState } from 'react';
import { Database, ExternalLink, Search } from 'lucide-react';
import type { OfficeUnifiedDeviceRecord, VirtualOfficeProject } from '../../../types/itWorld';
import { getAllOfficeDevices } from '../../../engine/officeUnifiedEngine';

interface GlobalDeviceInventoryViewProps {
  project: VirtualOfficeProject;
  onSelectDevice: (record: OfficeUnifiedDeviceRecord) => void;
}

export const GlobalDeviceInventoryView: React.FC<GlobalDeviceInventoryViewProps> = ({
  project,
  onSelectDevice,
}) => {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'network' | 'cctv' | 'infra'>('all');
  const [floorFilter, setFloorFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'connected' | 'disconnected'>('all');

  const allDevices = useMemo(() => getAllOfficeDevices(project), [project]);
  const floors = project.floors || [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allDevices.filter((d) => {
      if (kindFilter !== 'all' && d.kind !== kindFilter) return false;
      if (floorFilter !== 'all' && d.floorId !== floorFilter) return false;
      if (statusFilter !== 'all' && d.connectionStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.deviceType.toLowerCase().includes(q) ||
        d.floorName.toLowerCase().includes(q) ||
        d.departmentName.toLowerCase().includes(q) ||
        d.ipAddress.toLowerCase().includes(q) ||
        d.macAddress.toLowerCase().includes(q)
      );
    });
  }, [allDevices, floorFilter, kindFilter, search, statusFilter]);

  const counts = useMemo(
    () => ({
      total: allDevices.length,
      network: allDevices.filter((d) => d.kind === 'network').length,
      cctv: allDevices.filter((d) => d.kind === 'cctv').length,
      infra: allDevices.filter((d) => d.kind === 'infra').length,
      connected: allDevices.filter((d) => d.connectionStatus === 'connected').length,
      disconnected: allDevices.filter((d) => d.connectionStatus === 'disconnected').length,
    }),
    [allDevices]
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[var(--nl-bg-app)]">
      <div className="px-4 py-3 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-indigo-400" />
          <div>
            <h2 className="text-sm font-bold text-[var(--nl-text-primary)]">
              Global Device Inventory
            </h2>
            <p className="text-[11px] text-[var(--nl-text-muted)]">
              Single source of truth for every device in this building. Click any row to jump directly to its workspace &amp; configuration.
            </p>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="px-4 py-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 shrink-0">
        {[
          { label: 'Total Devices', val: counts.total, cls: 'text-[var(--nl-text-primary)]' },
          { label: 'Network', val: counts.network, cls: 'text-sky-400' },
          { label: 'CCTV', val: counts.cctv, cls: 'text-teal-400' },
          { label: 'Infrastructure', val: counts.infra, cls: 'text-amber-400' },
          { label: 'Connected', val: counts.connected, cls: 'text-emerald-400' },
          { label: 'Disconnected', val: counts.disconnected, cls: counts.disconnected > 0 ? 'text-amber-400' : 'text-emerald-400' },
        ].map((k) => (
          <div key={k.label} className="px-3 py-2 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)]">
            <div className="text-[10px] uppercase text-[var(--nl-text-muted)]">{k.label}</div>
            <div className={`text-lg font-mono font-bold ${k.cls}`}>{k.val}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="px-4 pb-3 flex flex-wrap items-center gap-2 shrink-0">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-[var(--nl-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, type, floor, department, IP, MAC..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)]"
          />
        </div>
        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}
          className="px-2.5 py-1.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs"
        >
          <option value="all">All Systems</option>
          <option value="network">Network</option>
          <option value="cctv">CCTV</option>
          <option value="infra">Infrastructure</option>
        </select>
        <select
          value={floorFilter}
          onChange={(e) => setFloorFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs"
        >
          <option value="all">All Floors</option>
          {floors.map((fl) => (
            <option key={fl.id} value={fl.id}>
              {fl.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="px-2.5 py-1.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs"
        >
          <option value="all">All Connection States</option>
          <option value="connected">Connected</option>
          <option value="disconnected">Disconnected</option>
        </select>
      </div>

      {/* Inventory Table */}
      <div className="flex-1 overflow-auto px-4 pb-4">
        <div className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[860px]">
            <thead className="bg-[var(--nl-bg-surface-2)] border-b border-[var(--nl-border)] text-[10px] uppercase text-[var(--nl-text-muted)]">
              <tr>
                <th className="px-3 py-2">Device Name</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Floor / Department</th>
                <th className="px-3 py-2">IP Address</th>
                <th className="px-3 py-2">MAC</th>
                <th className="px-3 py-2">Links</th>
                <th className="px-3 py-2">Config</th>
                <th className="px-3 py-2 text-right">Locate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--nl-border)]/60">
              {filtered.map((d) => (
                <tr
                  key={d.placementId}
                  onClick={() => onSelectDevice(d)}
                  className="hover:bg-[var(--nl-bg-surface-2)]/60 cursor-pointer transition-colors"
                >
                  <td className="px-3 py-2 font-semibold text-[var(--nl-text-primary)]">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          !d.powerOn
                            ? 'bg-red-500'
                            : d.kind === 'cctv'
                            ? 'bg-teal-400'
                            : d.kind === 'infra'
                            ? 'bg-amber-400'
                            : 'bg-sky-400'
                        }`}
                      />
                      <span className="truncate">{d.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-[11px] text-[var(--nl-text-secondary)]">
                    <span className="uppercase text-[9px] font-bold px-1.5 py-0.5 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                      {d.deviceType}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-[11px] text-[var(--nl-text-secondary)]">
                    <div>{d.floorName}</div>
                    <div className="text-[10px] text-[var(--nl-text-muted)]">{d.departmentName}</div>
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-[var(--nl-text-primary)]">
                    {d.ipAddress || '—'}
                  </td>
                  <td className="px-3 py-2 font-mono text-[10px] text-[var(--nl-text-muted)]">
                    {d.macAddress || '—'}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                        d.connectionStatus === 'connected'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : d.connectionStatus === 'disconnected'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-500/20 text-slate-300'
                      }`}
                    >
                      {d.connectionStatus === 'infra' ? 'Infra' : `${d.connectionCount} link(s)`}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                        d.configStatus === 'configured'
                          ? 'bg-sky-500/20 text-sky-300'
                          : d.configStatus === 'partial'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-500/20 text-slate-300'
                      }`}
                    >
                      {d.configStatus}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectDevice(d);
                      }}
                      className="px-2 py-1 rounded bg-sky-600/20 border border-sky-500/35 hover:bg-sky-600/35 text-sky-300 text-[10px] font-semibold inline-flex items-center gap-1"
                    >
                      Open <ExternalLink className="w-2.5 h-2.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-[var(--nl-text-muted)]">
                    No devices match your current search or filter.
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
