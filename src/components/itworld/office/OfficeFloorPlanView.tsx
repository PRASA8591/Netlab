import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Copy,
  FolderPlus,
  Monitor,
  Network,
  Plus,
  Server,
  Trash2,
} from 'lucide-react';
import type {
  OfficeDepartment,
  OfficeFloor,
  OfficeValidationIssue,
  VirtualOfficeProject,
} from '../../../types/itWorld';
import {
  DEPT_PIXELS_PER_METER,
  DEPT_TEMPLATES,
  formatDeptMeasure,
  getDepartmentBoundaryPx,
} from '../../../engine/officeBuildingEngine';
import type { DeviceType } from '../../../types/network';
import type { CctvDeviceType } from '../../../types/cctv';
import type { OfficeDepartmentSubView } from '../../../types/itWorld';

interface OfficeFloorPlanViewProps {
  project: VirtualOfficeProject;
  floor: OfficeFloor;
  issues: OfficeValidationIssue[];
  onOpenDepartment: (deptId: string, subView?: OfficeDepartmentSubView) => void;
  onAddDepartment: (opts: { name: string; code?: string; type?: OfficeDepartment['type']; color?: string }) => void;
  onDuplicateDepartment: (deptId: string) => void;
  onRequestDeleteDepartment: (dept: OfficeDepartment) => void;
  onAddFloorDevice: (kind: 'network' | 'cctv', type: DeviceType | CctvDeviceType) => void;
  onSelectPlacement: (placementId: string) => void;
  onOpenTopology: () => void;
  onJumpToIssue: (issue: OfficeValidationIssue) => void;
}

export const OfficeFloorPlanView: React.FC<OfficeFloorPlanViewProps> = ({
  project,
  floor,
  issues,
  onOpenDepartment,
  onAddDepartment,
  onDuplicateDepartment,
  onRequestDeleteDepartment,
  onAddFloorDevice,
  onSelectPlacement,
  onOpenTopology,
  onJumpToIssue,
}) => {
  const [showAddDept, setShowAddDept] = useState(false);
  const [tplIdx, setTplIdx] = useState(0);
  const [deptName, setDeptName] = useState('');

  const floorIssues = issues.filter((i) => i.floorId === floor.id);
  const idfDevices = project.equipment.filter((e) => e.scope === 'floor' && e.floorId === floor.id);

  // Check if any floor IDF network device connects to server room
  const srNetIds = new Set(
    project.equipment
      .filter((e) => e.scope === 'server-room' && e.kind === 'network' && e.deviceRefId)
      .map((e) => e.deviceRefId!)
  );
  const idfNetIds = new Set(
    idfDevices.filter((e) => e.kind === 'network' && e.deviceRefId).map((e) => e.deviceRefId!)
  );
  const hasCoreUplink = project.networkTopology.connections.some(
    (c) =>
      (idfNetIds.has(c.sourceDeviceId) && srNetIds.has(c.targetDeviceId)) ||
      (idfNetIds.has(c.targetDeviceId) && srNetIds.has(c.sourceDeviceId))
  );

  const handleCreateDept = (e: React.FormEvent) => {
    e.preventDefault();
    const tpl = DEPT_TEMPLATES[tplIdx];
    onAddDepartment({
      name: deptName.trim() || tpl.label,
      code: deptName.trim() ? undefined : tpl.code,
      type: tpl.type,
      color: tpl.color,
    });
    setDeptName('');
    setShowAddDept(false);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[var(--nl-bg-app)]">
      {/* Floor Header */}
      <div
        className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] p-4 flex flex-wrap items-center justify-between gap-3"
        style={{ borderLeftWidth: 4, borderLeftColor: floor.color }}
      >
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[10px] font-mono text-[var(--nl-text-muted)]">
              Floor {floor.floorNumber}
            </span>
            <h2 className="text-base sm:text-lg font-bold text-[var(--nl-text-primary)]">{floor.name}</h2>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 ${
                hasCoreUplink
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
              }`}
            >
              {hasCoreUplink ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
              {hasCoreUplink ? 'Uplinked to Server Room' : 'No Server Room Uplink'}
            </span>
          </div>
          <p className="text-xs text-[var(--nl-text-secondary)] mt-1">
            Each department card below is an independent workspace with its own rooms, VLAN, devices, and CCTV layout.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenTopology}
            className="px-3 py-1.5 rounded-lg bg-[var(--nl-bg-surface-2)] hover:border-sky-500 border border-[var(--nl-border)] text-xs font-semibold text-[var(--nl-text-primary)] flex items-center gap-1.5"
          >
            <Network className="w-3.5 h-3.5 text-indigo-400" /> Floor Links
          </button>
          <button
            type="button"
            onClick={() => setShowAddDept((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <FolderPlus className="w-3.5 h-3.5" /> Add Department
          </button>
        </div>
      </div>

      {showAddDept && (
        <form
          onSubmit={handleCreateDept}
          className="rounded-xl bg-[var(--nl-bg-surface)] border border-sky-500/50 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--nl-text-muted)] mb-1">
              Template
            </label>
            <select
              value={tplIdx}
              onChange={(e) => {
                const i = Number(e.target.value);
                setTplIdx(i);
                setDeptName(DEPT_TEMPLATES[i]?.label || '');
              }}
              className="w-full px-2.5 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)]"
            >
              {DEPT_TEMPLATES.map((tpl, i) => (
                <option key={tpl.code} value={i}>
                  {tpl.label} (VLAN {tpl.defaultVlan})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--nl-text-muted)] mb-1">
              Department Name
            </label>
            <input
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              placeholder="e.g. Accounts Department"
              className="w-full px-2.5 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)] focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddDept(false)}
              className="px-3 py-2 rounded-lg border border-[var(--nl-border)] text-xs text-[var(--nl-text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white"
            >
              Create Department
            </button>
          </div>
        </form>
      )}

      {/* Department Layout Grid */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--nl-text-muted)]">
          Departments on {floor.name} ({floor.departments.length})
        </h3>
        {floor.departments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-8 text-center text-xs text-[var(--nl-text-muted)]">
            No departments on this floor yet. Click &ldquo;Add Department&rdquo; to create an independent workspace.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {floor.departments.map((dept) => {
              const eq = project.equipment.filter((e) => e.scope === 'department' && e.departmentId === dept.id);
              const netCount = eq.filter((e) => e.kind === 'network').length;
              const camCount = eq.filter((e) => ['ip-dome', 'ip-bullet', 'ptz-camera', 'indoor-camera', 'outdoor-camera'].includes(String(e.deviceType))).length;
              const deptIssues = floorIssues.filter((i) => i.departmentId === dept.id);
              const errs = deptIssues.filter((i) => i.severity === 'critical').length;
              const warns = deptIssues.filter((i) => i.severity === 'warning').length;

              return (
                <div
                  key={dept.id}
                  className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] overflow-hidden flex flex-col"
                  style={{ borderTopWidth: 3, borderTopColor: dept.color }}
                >
                  <div className="p-4 flex-1 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[var(--nl-text-muted)]">
                            {dept.code}
                          </span>
                          <h4 className="text-sm font-bold text-[var(--nl-text-primary)] truncate">
                            {dept.name}
                          </h4>
                        </div>
                        <div className="text-[11px] font-mono text-[var(--nl-text-muted)] mt-1">
                          VLAN {dept.vlanId} • {dept.subnet} • GW {dept.gateway}
                        </div>
                      </div>
                      {errs > 0 ? (
                        <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-400 text-[10px] font-semibold shrink-0">
                          {errs} err
                        </span>
                      ) : warns > 0 ? (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-semibold shrink-0">
                          {warns} warn
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10px] font-semibold shrink-0">
                          OK
                        </span>
                      )}
                    </div>

                    {/* Mini Shared Floor-Plan Preview (same dimensions, walls & rooms) */}
                    {(() => {
                      const b = getDepartmentBoundaryPx(dept, DEPT_PIXELS_PER_METER);
                      const deptWalls = dept.walls || [];
                      return (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-mono text-[var(--nl-text-muted)]">
                            <span>
                              Boundary: {formatDeptMeasure(b.widthMeters, b.unit)} × {formatDeptMeasure(b.heightMeters, b.unit)}
                            </span>
                            <span>{deptWalls.length} walls</span>
                          </div>
                          <div className="relative h-24 rounded-lg bg-[var(--nl-bg-app)] border border-sky-500/40 overflow-hidden">
                            <svg viewBox={`-16 -16 ${b.widthPx + 32} ${b.heightPx + 32}`} className="w-full h-full">
                              <rect
                                x={0}
                                y={0}
                                width={b.widthPx}
                                height={b.heightPx}
                                fill="rgba(15,23,42,0.22)"
                                stroke="#38bdf8"
                                strokeWidth={6}
                              />
                              {dept.rooms.map((rm) => (
                                <rect
                                  key={rm.id}
                                  x={rm.x}
                                  y={rm.y}
                                  width={rm.width}
                                  height={rm.height}
                                  rx={4}
                                  fill={`${rm.color}22`}
                                  stroke={rm.color}
                                  strokeWidth={4}
                                />
                              ))}
                              {deptWalls.map((w) => (
                                <line
                                  key={w.id}
                                  x1={w.x1}
                                  y1={w.y1}
                                  x2={w.x2}
                                  y2={w.y2}
                                  stroke={w.kind === 'glass' ? '#38bdf8' : '#cbd5e1'}
                                  strokeWidth={8}
                                />
                              ))}
                              {eq.map((item) => (
                                <circle
                                  key={item.id}
                                  cx={item.x}
                                  cy={item.y}
                                  r={14}
                                  fill={item.kind === 'cctv' ? '#14b8a6' : item.kind === 'network' ? '#0ea5e9' : '#f59e0b'}
                                />
                              ))}
                            </svg>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                      <div className="p-1.5 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]/70">
                        <div className="font-mono font-bold text-xs text-[var(--nl-text-primary)]">{dept.rooms.length}</div>
                        <div className="text-[var(--nl-text-muted)]">Rooms</div>
                      </div>
                      <div className="p-1.5 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]/70">
                        <div className="font-mono font-bold text-xs text-sky-400 flex items-center justify-center gap-1">
                          <Monitor className="w-3 h-3" /> {netCount}
                        </div>
                        <div className="text-[var(--nl-text-muted)]">Network</div>
                      </div>
                      <div className="p-1.5 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]/70">
                        <div className="font-mono font-bold text-xs text-teal-400 flex items-center justify-center gap-1">
                          <Camera className="w-3 h-3" /> {camCount}
                        </div>
                        <div className="text-[var(--nl-text-muted)]">Cameras</div>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 py-2.5 border-t border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)]/50 flex items-center justify-between gap-2">
                    <div className="flex-1 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenDepartment(dept.id, 'layout')}
                        className="flex-1 px-2 py-1.5 rounded-lg bg-amber-600/90 hover:bg-amber-500 text-white text-[11px] font-semibold"
                      >
                        Layout
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDepartment(dept.id, 'network')}
                        className="flex-1 px-2 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold"
                      >
                        Network
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDepartment(dept.id, 'cctv')}
                        className="flex-1 px-2 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-semibold"
                      >
                        CCTV
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDuplicateDepartment(dept.id)}
                      title="Duplicate Department"
                      className="p-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-sky-500 text-[var(--nl-text-secondary)]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteDepartment(dept)}
                      title="Delete Department"
                      className="p-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-red-500 hover:text-red-400 text-[var(--nl-text-secondary)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Floor Distribution Closet (IDF) */}
      <section className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--nl-text-muted)] flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-indigo-400" />
              {floor.idfRoomName || `${floor.name} Distribution Closet (IDF)`}
            </h3>
            <p className="text-[11px] text-[var(--nl-text-secondary)] mt-0.5">
              Shared floor-level distribution switches, PoE switches, or floor NVRs aggregating this floor&apos;s departments.
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => onAddFloorDevice('network', 'switch-l3')}
              className="px-2 py-1 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-sky-500 text-[10px] font-semibold text-[var(--nl-text-primary)] flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Dist SW (L3)
            </button>
            <button
              type="button"
              onClick={() => onAddFloorDevice('cctv', 'poe-switch')}
              className="px-2 py-1 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-teal-500 text-[10px] font-semibold text-[var(--nl-text-primary)] flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> PoE Switch
            </button>
            <button
              type="button"
              onClick={() => onAddFloorDevice('cctv', 'nvr')}
              className="px-2 py-1 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-teal-500 text-[10px] font-semibold text-[var(--nl-text-primary)] flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Floor NVR
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {idfDevices.length === 0 ? (
            <div className="col-span-full py-4 text-center text-xs text-[var(--nl-text-muted)] italic">
              No floor distribution devices placed yet. Add a Dist SW (L3) or PoE Switch above.
            </div>
          ) : (
            idfDevices.map((eq) => (
              <button
                key={eq.id}
                type="button"
                onClick={() => onSelectPlacement(eq.id)}
                className="text-left p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-sky-500 transition-colors"
              >
                <div className="text-xs font-bold text-[var(--nl-text-primary)] truncate">{eq.label}</div>
                <div className="text-[10px] font-mono text-[var(--nl-text-muted)] uppercase mt-0.5">
                  {eq.kind} • {String(eq.deviceType)}
                </div>
              </button>
            ))
          )}
        </div>
      </section>

      {/* Floor Validation Issues */}
      {floorIssues.length > 0 && (
        <section className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--nl-border)] text-xs font-bold uppercase tracking-wider text-[var(--nl-text-muted)]">
            Issues on {floor.name} ({floorIssues.length})
          </div>
          <div className="divide-y divide-[var(--nl-border)]/60">
            {floorIssues.slice(0, 8).map((issue) => (
              <button
                key={issue.id}
                type="button"
                onClick={() => onJumpToIssue(issue)}
                className="w-full text-left px-4 py-2 hover:bg-[var(--nl-bg-surface-2)] flex items-start gap-2.5 text-xs"
              >
                {issue.severity === 'critical' ? (
                  <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--nl-text-primary)]">{issue.title}</div>
                  <div className="text-[11px] text-[var(--nl-text-secondary)]">{issue.message}</div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
