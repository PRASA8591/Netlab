import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Bot,
  Building2,
  Camera,
  CheckCircle2,
  FilePlus2,
  HardDrive,
  Layers,
  Monitor,
  Network,
  Phone,
  Plus,
  Printer,
  Router,
  Server,
  ShieldCheck,
  Tv,
  Wifi,
  Wrench,
} from 'lucide-react';
import type {
  OfficeBuildingStats,
  OfficeMainView,
  OfficeValidationIssue,
  VirtualOfficeProject,
} from '../../../types/itWorld';
import { computeBuildingStats } from '../../../engine/officeBuildingEngine';

type DashboardFilter = 'building' | 'floor' | 'department' | 'network' | 'cctv';

interface OfficeOverviewDashboardProps {
  project: VirtualOfficeProject;
  stats: OfficeBuildingStats;
  issues: OfficeValidationIssue[];
  selectedFloorId: string;
  selectedDepartmentId: string;
  onOpenFloor: (floorId: string) => void;
  onOpenDepartment: (floorId: string, deptId: string) => void;
  onOpenServerRoom: () => void;
  onOpenTopology: () => void;
  onAddFloor: () => void;
  onNewBlankProject?: () => void;
  onNewFourFloorProject?: () => void;
  onOpenItWorldTab?: (view: OfficeMainView) => void;
  onJumpToIssue: (issue: OfficeValidationIssue) => void;
}

export const OfficeOverviewDashboard: React.FC<OfficeOverviewDashboardProps> = ({
  project,
  stats,
  issues,
  selectedFloorId,
  selectedDepartmentId,
  onOpenFloor,
  onOpenDepartment,
  onOpenServerRoom,
  onOpenTopology,
  onAddFloor,
  onNewBlankProject,
  onNewFourFloorProject,
  onOpenItWorldTab,
  onJumpToIssue,
}) => {
  const [filter, setFilter] = useState<DashboardFilter>('building');
  const [filterFloorId, setFilterFloorId] = useState<string>(selectedFloorId || project.floors?.[0]?.id || '');
  const [filterDeptId, setFilterDeptId] = useState<string>(selectedDepartmentId || '');

  const floors = project.floors || [];
  const allDepts = useMemo(() => floors.flatMap((f) => f.departments), [floors]);

  const scopedStats = useMemo(() => {
    if (filter === 'floor' && filterFloorId) {
      return computeBuildingStats(project, issues, { type: 'floor', floorId: filterFloorId });
    }
    if (filter === 'department' && filterDeptId) {
      return computeBuildingStats(project, issues, { type: 'department', departmentId: filterDeptId });
    }
    return stats;
  }, [filter, filterFloorId, filterDeptId, issues, project, stats]);

  const filteredIssues = useMemo(() => {
    return issues.filter((i) => {
      if (filter === 'floor' && filterFloorId) return i.floorId === filterFloorId;
      if (filter === 'department' && filterDeptId) return i.departmentId === filterDeptId;
      if (filter === 'network') return ['network', 'ip', 'vlan', 'uplink'].includes(i.system);
      if (filter === 'cctv') return ['cctv', 'poe'].includes(i.system);
      return true;
    });
  }, [filter, filterDeptId, filterFloorId, issues]);

  const kpiCards = useMemo(() => {
    const base = [
      { label: 'Floors', value: scopedStats.totalFloors, icon: Layers, tone: 'text-sky-400', show: filter === 'building' },
      { label: 'Departments', value: scopedStats.totalDepartments, icon: Building2, tone: 'text-indigo-400', show: filter === 'building' || filter === 'floor' },
      { label: 'Workstations', value: scopedStats.totalComputers, icon: Monitor, tone: 'text-sky-400', show: filter !== 'cctv' },
      { label: 'Printers', value: scopedStats.totalPrinters, icon: Printer, tone: 'text-slate-400', show: filter !== 'cctv' },
      { label: 'Switches', value: scopedStats.totalSwitches, icon: Network, tone: 'text-emerald-400', show: true },
      { label: 'Routers / FW', value: scopedStats.totalRouters, icon: Router, tone: 'text-amber-400', show: filter !== 'cctv' },
      { label: 'Access Points', value: scopedStats.totalAccessPoints, icon: Wifi, tone: 'text-cyan-400', show: filter !== 'cctv' },
      { label: 'Servers', value: scopedStats.totalServers, icon: Server, tone: 'text-rose-400', show: filter !== 'cctv' },
      { label: 'IP Phones', value: scopedStats.totalIpPhones, icon: Phone, tone: 'text-violet-400', show: filter !== 'cctv' },
      { label: 'Cameras (SIM)', value: scopedStats.totalCameras, icon: Camera, tone: 'text-teal-400', show: filter !== 'network' },
      { label: 'NVRs / DVRs', value: scopedStats.totalNvrs, icon: HardDrive, tone: 'text-teal-500', show: filter !== 'network' },
      { label: 'Active Links', value: `${scopedStats.activeConnections}/${scopedStats.totalConnections}`, icon: CheckCircle2, tone: 'text-emerald-400', show: true },
      { label: 'Disconnected', value: scopedStats.disconnectedDevices, icon: AlertTriangle, tone: scopedStats.disconnectedDevices > 0 ? 'text-amber-400' : 'text-emerald-400', show: true },
      { label: 'Errors', value: scopedStats.configurationErrors, icon: AlertCircle, tone: scopedStats.configurationErrors > 0 ? 'text-red-400' : 'text-emerald-400', show: true },
    ];
    return base.filter((c) => c.show);
  }, [filter, scopedStats]);

  const infraMode = project.infrastructureMode || 'centralized';

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[var(--nl-bg-app)]">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl p-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base sm:text-lg font-bold text-[var(--nl-text-primary)] truncate">
              {project.name}
            </h2>
            <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-[10px] font-semibold uppercase text-sky-400">
              {infraMode} Network
            </span>
            <span className="px-2 py-0.5 rounded bg-teal-500/15 border border-teal-500/30 text-[10px] font-semibold uppercase text-teal-400">
              {project.cctvArchitecture || 'centralized'} CCTV
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-400">
              SIMULATED
            </span>
          </div>
          <p className="text-xs text-[var(--nl-text-secondary)] mt-1">
            Click any floor, department, or the Central Server Room below to open its independent interactive workspace.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {onNewBlankProject && (
            <button
              type="button"
              onClick={onNewBlankProject}
              className="px-3 py-1.5 rounded-lg bg-[var(--nl-bg-app)] hover:border-sky-500 border border-[var(--nl-border)] text-xs font-semibold text-[var(--nl-text-primary)] flex items-center gap-1.5"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-sky-400" /> Start Blank
            </button>
          )}
          {onNewFourFloorProject && (
            <button
              type="button"
              onClick={onNewFourFloorProject}
              className="px-3 py-1.5 rounded-lg bg-[var(--nl-bg-app)] hover:border-indigo-500 border border-[var(--nl-border)] text-xs font-semibold text-[var(--nl-text-primary)] flex items-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5 text-indigo-400" /> 4F Template
            </button>
          )}
          <button
            type="button"
            onClick={onOpenServerRoom}
            className="px-3 py-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/40 text-xs font-semibold text-rose-400 flex items-center gap-1.5"
          >
            <Server className="w-3.5 h-3.5" /> Server Room
          </button>
          <button
            type="button"
            onClick={onOpenTopology}
            className="px-3 py-1.5 rounded-lg bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/40 text-xs font-semibold text-indigo-400 flex items-center gap-1.5"
          >
            <Network className="w-3.5 h-3.5" /> Topology
          </button>
          <button
            type="button"
            onClick={onAddFloor}
            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Add Floor
          </button>
        </div>
      </div>

      {/* Integrated IT World Live Suite */}
      {onOpenItWorldTab && (
        <section className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--nl-text-muted)]">
              Integrated Virtual IT World Live Labs (Uses This Building&apos;s Topology)
            </h3>
            <span className="text-[10px] text-emerald-400 font-medium">Live Synced</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {[
              { id: 'virtual-pc' as const, label: 'Virtual Windows PC', desc: 'CMD, Browser, SMB & Printer', icon: Monitor, accent: 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10' },
              { id: 'traffic' as const, label: 'Traffic Monitor', desc: 'ICMP / TCP / DNS / HTTP packets', icon: Activity, accent: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' },
              { id: 'ai-engineer' as const, label: 'AI Network Engineer', desc: 'Live building fault diagnostics', icon: Bot, accent: 'text-violet-400 border-violet-500/30 bg-violet-500/10' },
              { id: 'cctv-control' as const, label: 'CCTV Control Room', desc: '1/4/9/16 simulated cam wall', icon: Tv, accent: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10' },
              { id: 'it-tools' as const, label: 'IT Tools Center', desc: 'Subnet, VLSM, Storage & Rack', icon: Wrench, accent: 'text-teal-400 border-teal-500/30 bg-teal-500/10' },
            ].map((lab) => {
              const Icon = lab.icon;
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => onOpenItWorldTab(lab.id)}
                  className="text-left p-2.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-sky-500 transition-colors flex items-start gap-2.5"
                >
                  <div className={`w-7 h-7 rounded-md border flex items-center justify-center shrink-0 ${lab.accent}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[var(--nl-text-primary)] truncate">{lab.label}</div>
                    <div className="text-[10px] text-[var(--nl-text-muted)] truncate">{lab.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter Bar + KPI Grid */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 flex-wrap">
            {(['building', 'floor', 'department', 'network', 'cctv'] as DashboardFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize border transition-colors ${
                  filter === f
                    ? 'bg-sky-600 text-white border-sky-500'
                    : 'bg-[var(--nl-bg-surface)] text-[var(--nl-text-secondary)] border-[var(--nl-border)] hover:border-sky-500/50'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          {filter === 'floor' && (
            <select
              value={filterFloorId}
              onChange={(e) => setFilterFloorId(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)]"
            >
              {floors.map((fl) => (
                <option key={fl.id} value={fl.id}>{fl.name}</option>
              ))}
            </select>
          )}
          {filter === 'department' && (
            <select
              value={filterDeptId || allDepts[0]?.id || ''}
              onChange={(e) => setFilterDeptId(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)]"
            >
              {allDepts.map((d) => (
                <option key={d.id} value={d.id}>{d.name} (VLAN {d.vlanId})</option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7 gap-2.5">
          {kpiCards.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.label}
                className="p-3 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-center justify-between text-[var(--nl-text-muted)]">
                  <span className="text-[10px] font-medium uppercase tracking-wide truncate">{c.label}</span>
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${c.tone}`} />
                </div>
                <div className={`text-lg font-bold font-mono ${c.tone}`}>{c.value}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Multi-Floor Building Stack (Top floor first visually) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--nl-text-muted)] flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" /> Interactive Multi-Floor Elevation
          </h3>
          <span className="text-[11px] text-[var(--nl-text-muted)]">
            {stats.totalRooms} rooms across {floors.length} floors
          </span>
        </div>

        <div className="space-y-2.5">
          {floors.length === 0 && (
            <div className="p-8 rounded-xl bg-[var(--nl-bg-surface)] border border-dashed border-[var(--nl-border)] text-center space-y-3">
              <Building2 className="w-8 h-8 text-sky-400 mx-auto" />
              <div className="text-sm font-bold text-[var(--nl-text-primary)]">Empty Building Workspace</div>
              <p className="text-xs text-[var(--nl-text-secondary)] max-w-md mx-auto">
                Start from scratch by adding your first floor, or load the optional 4-floor corporate starter template.
              </p>
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={onAddFloor}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                >
                  + Add First Floor
                </button>
                {onNewFourFloorProject && (
                  <button
                    type="button"
                    onClick={onNewFourFloorProject}
                    className="px-3 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-xs font-semibold text-[var(--nl-text-primary)]"
                  >
                    Load 4-Floor Template
                  </button>
                )}
              </div>
            </div>
          )}
          {[...floors].reverse().map((floor) => {
            const floorEq = project.equipment.filter((e) => e.floorId === floor.id && e.scope !== 'server-room');
            const floorErrors = issues.filter((i) => i.floorId === floor.id && i.severity === 'critical').length;
            const floorWarns = issues.filter((i) => i.floorId === floor.id && i.severity === 'warning').length;
            const idfCount = floorEq.filter((e) => e.scope === 'floor').length;

            return (
              <div
                key={floor.id}
                className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] overflow-hidden"
                style={{ borderLeftWidth: 4, borderLeftColor: floor.color }}
              >
                <div className="px-4 py-2.5 border-b border-[var(--nl-border)]/70 flex flex-wrap items-center justify-between gap-2 bg-[var(--nl-bg-surface-2)]/50">
                  <button
                    type="button"
                    onClick={() => onOpenFloor(floor.id)}
                    className="flex items-center gap-2 text-left hover:text-sky-400 transition-colors"
                  >
                    <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[var(--nl-text-muted)]">
                      FL {floor.floorNumber}
                    </span>
                    <span className="text-sm font-bold text-[var(--nl-text-primary)]">{floor.name}</span>
                  </button>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-[var(--nl-text-muted)]">
                      {floor.departments.length} depts • {idfCount} IDF devices • {floorEq.length} total
                    </span>
                    {floorErrors > 0 ? (
                      <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-400 font-semibold">
                        {floorErrors} err
                      </span>
                    ) : floorWarns > 0 ? (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 font-semibold">
                        {floorWarns} warn
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-semibold">
                        Healthy
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenFloor(floor.id)}
                      className="px-2 py-0.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-sky-500 text-[10px] font-semibold text-[var(--nl-text-primary)]"
                    >
                      Open Floor
                    </button>
                  </div>
                </div>

                <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                  {floor.departments.map((dept) => {
                    const eq = project.equipment.filter((e) => e.scope === 'department' && e.departmentId === dept.id);
                    const pcs = eq.filter((e) => e.deviceType === 'pc' || e.deviceType === 'laptop').length;
                    const cams = eq.filter((e) => ['ip-dome', 'ip-bullet', 'ptz-camera', 'indoor-camera', 'outdoor-camera'].includes(String(e.deviceType))).length;
                    const dErr = issues.filter((i) => i.departmentId === dept.id && i.severity === 'critical').length;
                    const dWarn = issues.filter((i) => i.departmentId === dept.id && i.severity === 'warning').length;

                    return (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => onOpenDepartment(floor.id, dept.id)}
                        className="text-left p-3 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-sky-500/70 transition-all group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: dept.color }}
                            />
                            <span className="text-xs font-bold text-[var(--nl-text-primary)] group-hover:text-sky-400 truncate">
                              {dept.name}
                            </span>
                          </div>
                          {dErr > 0 ? (
                            <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                          ) : dWarn > 0 ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          )}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-[var(--nl-text-muted)]">
                          <span>VLAN {dept.vlanId}</span>
                          <span className="truncate ml-2">{dept.subnet}</span>
                        </div>
                        <div className="mt-2 pt-2 border-t border-[var(--nl-border)]/50 flex items-center justify-between text-[10px] text-[var(--nl-text-secondary)]">
                          <span>{pcs} PCs • {eq.length} dev</span>
                          <span>{cams} cams</span>
                        </div>
                      </button>
                    );
                  })}
                  {floor.departments.length === 0 && (
                    <div className="col-span-full py-3 text-center text-xs text-[var(--nl-text-muted)] italic">
                      No departments created on this floor yet. Open the floor to add departments.
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Split: Validation Issues + Architecture Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="lg:col-span-2 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--nl-border)] flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--nl-text-muted)] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              Live Validation &amp; Diagnostics ({filteredIssues.length})
            </h3>
            <span className="text-[10px] text-[var(--nl-text-muted)]">
              Click any finding to inspect
            </span>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-[var(--nl-border)]/60">
            {filteredIssues.length === 0 ? (
              <div className="p-6 text-center text-xs text-emerald-400 flex flex-col items-center gap-1.5">
                <CheckCircle2 className="w-6 h-6" />
                Zero configuration errors or warnings in the selected scope.
              </div>
            ) : (
              filteredIssues.map((issue) => (
                <button
                  key={issue.id}
                  type="button"
                  onClick={() => onJumpToIssue(issue)}
                  className="w-full text-left px-4 py-2.5 hover:bg-[var(--nl-bg-surface-2)] transition-colors flex items-start gap-3"
                >
                  {issue.severity === 'critical' ? (
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[var(--nl-text-primary)]">{issue.title}</span>
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[var(--nl-text-muted)]">
                        {issue.system}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--nl-text-secondary)] mt-0.5">{issue.message}</p>
                    <p className="text-[10px] text-sky-400 mt-0.5">Fix: {issue.suggestion}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--nl-text-muted)]">
            Centralized vs Distributed
          </h3>
          <div className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${infraMode === 'centralized' ? 'border-sky-500/60 bg-sky-500/10' : 'border-[var(--nl-border)] bg-[var(--nl-bg-app)]'}`}>
            <div className="font-bold text-[var(--nl-text-primary)] flex justify-between">
              <span>Centralized Core</span>
              {infraMode === 'centralized' && <span className="text-[9px] text-sky-400 uppercase">Active</span>}
            </div>
            <p className="text-[var(--nl-text-secondary)] leading-relaxed">
              One central server room with Core L3, firewall, AD/DNS &amp; central NVR. Simplest management, single point of failure without HA.
            </p>
          </div>
          <div className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${infraMode === 'distributed' ? 'border-sky-500/60 bg-sky-500/10' : 'border-[var(--nl-border)] bg-[var(--nl-bg-app)]'}`}>
            <div className="font-bold text-[var(--nl-text-primary)] flex justify-between">
              <span>Distributed Floor / Dept</span>
              {infraMode === 'distributed' && <span className="text-[9px] text-sky-400 uppercase">Active</span>}
            </div>
            <p className="text-[var(--nl-text-secondary)] leading-relaxed">
              Each floor/department runs local switches, routers, or NVRs. Higher fault isolation and lower riser cabling, more gear to maintain.
            </p>
          </div>
          <div className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${infraMode === 'hybrid' || infraMode === 'independent' ? 'border-sky-500/60 bg-sky-500/10' : 'border-[var(--nl-border)] bg-[var(--nl-bg-app)]'}`}>
            <div className="font-bold text-[var(--nl-text-primary)] flex justify-between">
              <span>Hybrid / Independent</span>
              {(infraMode === 'hybrid' || infraMode === 'independent') && <span className="text-[9px] text-sky-400 uppercase">Active</span>}
            </div>
            <p className="text-[var(--nl-text-secondary)] leading-relaxed">
              Combine central core services with isolated department LANs or standalone floor NVR recording (independent skips uplink warnings).
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
