import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Camera,
  CheckCircle2,
  Download,
  FileText,
  Layers,
  Network,
  Plus,
  Printer,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildCameraFovPath,
  buildOfficeCableSchedule,
  computeOfficePoeSummary,
  OFFICE_ROOM_PRESETS,
} from '../../engine/officeEngine';
import type { LanguageCode } from '../../types/academy';
import type {
  OfficeEquipmentPlacement,
  OfficeRoom,
  OfficeRoomType,
  OfficeViewMode,
  VirtualOfficeProject,
} from '../../types/itWorld';

interface VirtualOfficeBuilderViewProps {
  lang: LanguageCode;
  project: VirtualOfficeProject;
  savedProjects: VirtualOfficeProject[];
  onSaveProject: (proj: VirtualOfficeProject) => Promise<void> | void;
  onSelectProject: (proj: VirtualOfficeProject) => void;
  onNewProject: () => void;
  onUpdateProject: (proj: VirtualOfficeProject) => void;
  onOpenNetworkSimulator: () => void;
  onOpenCctvLab: () => void;
  onOpenControlRoom: () => void;
}

export const VirtualOfficeBuilderView: React.FC<VirtualOfficeBuilderViewProps> = ({
  lang,
  project,
  savedProjects,
  onSaveProject,
  onSelectProject,
  onNewProject,
  onUpdateProject,
  onOpenNetworkSimulator,
  onOpenCctvLab,
  onOpenControlRoom,
}) => {
  const [viewMode, setViewMode] = useState<OfficeViewMode>('combined');
  const [panelTab, setPanelTab] = useState<'inspector' | 'ip' | 'cables' | 'poe'>('inspector');
  const [selectedRoomId, setSelectedRoomId] = useState<string>(project.rooms[0]?.id || '');
  const [selectedEqId, setSelectedEqId] = useState<string>('');
  const [newRoomType, setNewRoomType] = useState<OfficeRoomType>('hr');
  const [saveMsg, setSaveMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const selectedRoom = project.rooms.find((r) => r.id === selectedRoomId);
  const selectedEq = project.equipment.find((e) => e.id === selectedEqId);

  const cableSchedule = useMemo(() => buildOfficeCableSchedule(project), [project]);
  const poeSummary = useMemo(() => computeOfficePoeSummary(project), [project]);

  const totalCableMeters = useMemo(
    () => Math.round(cableSchedule.reduce((a, b) => a + b.estimatedLengthMeters, 0)),
    [cableSchedule]
  );

  const handleSave = async () => {
    setSaving(true);
    setSaveMsg('');
    try {
      await onSaveProject({ ...project, updatedAt: Date.now() });
      setSaveMsg('Saved!');
      setTimeout(() => setSaveMsg(''), 2500);
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const addRoom = () => {
    const preset = OFFICE_ROOM_PRESETS.find((p) => p.type === newRoomType) || OFFICE_ROOM_PRESETS[0];
    const room: OfficeRoom = {
      id: `rm_${Date.now().toString(36)}`,
      name: preset.label,
      roomType: preset.type,
      x: 60 + (project.rooms.length % 4) * 35,
      y: 60 + (project.rooms.length % 4) * 30,
      width: preset.defaultW,
      height: preset.defaultH,
      color: preset.color,
      openings: [{ id: `op_${Date.now()}`, kind: 'door', wall: 'bottom', offsetRatio: 0.5, widthPx: 38 }],
    };
    onUpdateProject({ ...project, rooms: [...project.rooms, room] });
    setSelectedRoomId(room.id);
    setSelectedEqId('');
  };

  const updateRoom = (patch: Partial<OfficeRoom>) => {
    if (!selectedRoom) return;
    onUpdateProject({
      ...project,
      rooms: project.rooms.map((r) => (r.id === selectedRoom.id ? { ...r, ...patch } : r)),
    });
  };

  const removeRoom = () => {
    if (!selectedRoom) return;
    onUpdateProject({
      ...project,
      rooms: project.rooms.filter((r) => r.id !== selectedRoom.id),
    });
    setSelectedRoomId('');
  };

  const addOpening = (kind: 'door' | 'window') => {
    if (!selectedRoom) return;
    const nextWall: 'top' | 'bottom' | 'left' | 'right' =
      selectedRoom.openings.length % 2 === 0 ? 'top' : 'right';
    updateRoom({
      openings: [
        ...selectedRoom.openings,
        { id: `op_${Date.now().toString(36)}`, kind, wall: nextWall, offsetRatio: 0.5, widthPx: kind === 'door' ? 38 : 54 },
      ],
    });
  };

  const updateEquipment = (patch: Partial<OfficeEquipmentPlacement>) => {
    if (!selectedEq) return;
    onUpdateProject({
      ...project,
      equipment: project.equipment.map((e) => (e.id === selectedEq.id ? { ...e, ...patch } : e)),
    });
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.office.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const eqByRef = useMemo(() => {
    const m = new Map<string, OfficeEquipmentPlacement>();
    project.equipment.forEach((e) => {
      if (e.deviceRefId) m.set(e.deviceRefId, e);
    });
    return m;
  }, [project.equipment]);

  const showNetworkLinks = viewMode === 'network' || viewMode === 'combined';
  const showCameraCones = viewMode === 'cctv-coverage' || viewMode === 'combined';

  const camerasOnPlan = project.equipment.filter(
    (e) => e.kind === 'cctv' && typeof e.cameraAngleDeg === 'number'
  );

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[var(--nl-bg-app)]">
      {/* Top Toolbar */}
      <header className="px-4 py-2.5 bg-[var(--nl-bg-surface-2)] border-b border-[var(--nl-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Building2 className="w-4 h-4 text-sky-500 shrink-0" />
          <input
            value={project.name}
            onChange={(e) => onUpdateProject({ ...project, name: e.target.value })}
            className="font-bold text-sm bg-transparent border border-transparent hover:border-[var(--nl-border)] focus:border-sky-500 rounded px-1.5 py-0.5 text-[var(--nl-text-primary)] max-w-[240px]"
          />
          {savedProjects.length > 1 && (
            <select
              value={project.id}
              onChange={(e) => {
                const found = savedProjects.find((p) => p.id === e.target.value);
                if (found) onSelectProject(found);
              }}
              className="px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[11px]"
            >
              {savedProjects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* 4 Required View Modes */}
          {(
            [
              { id: 'floorplan' as const, label: 'Floor Plan' },
              { id: 'network' as const, label: 'Network' },
              { id: 'cctv-coverage' as const, label: 'CCTV Coverage' },
              { id: 'combined' as const, label: 'Combined' },
            ]
          ).map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setViewMode(v.id)}
              className={`px-2.5 py-1.5 rounded-md font-medium border transition-colors ${
                viewMode === v.id
                  ? 'bg-sky-600 text-white border-sky-500'
                  : 'bg-[var(--nl-bg-surface)] text-[var(--nl-text-secondary)] border-[var(--nl-border)] hover:border-sky-500'
              }`}
            >
              {v.label}
            </button>
          ))}

          <button type="button" onClick={onNewProject} className="px-2.5 py-1.5 rounded-md border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-sky-500">
            New
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : saveMsg || 'Save'}
          </button>
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
          >
            <FileText className="w-3.5 h-3.5" />
            PDF Report
          </button>
          <button type="button" onClick={exportJson} className="p-1.5 rounded-md border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-sky-500" title="Export JSON">
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Floor Plan SVG Canvas */}
        <div className="flex-1 overflow-auto p-4 bg-[var(--nl-bg-canvas)] relative">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/10 text-sky-500 border border-sky-500/30">
                <Network className="w-3 h-3" /> {project.networkTopology.devices.length} Network
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/30">
                <Camera className="w-3 h-3" /> {poeSummary.totalOnline}/{poeSummary.totalCameras} CCTV Online
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--nl-bg-surface)] text-[var(--nl-text-muted)] border border-[var(--nl-border)]">
                <Layers className="w-3 h-3" /> Scale: {project.pixelsPerMeter}px = 1m · {totalCableMeters}m total cable
              </span>
              {poeSummary.anyOverloaded && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/15 text-red-500 border border-red-500/30 font-semibold">
                  <AlertTriangle className="w-3 h-3" /> PoE Overload!
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={onOpenNetworkSimulator} className="px-2 py-1 rounded border border-sky-500/40 text-sky-500 hover:bg-sky-500/10">Open Network Sim</button>
              <button type="button" onClick={onOpenCctvLab} className="px-2 py-1 rounded border border-emerald-500/40 text-emerald-500 hover:bg-emerald-500/10">Open CCTV Lab</button>
              <button type="button" onClick={onOpenControlRoom} className="px-2 py-1 rounded border border-cyan-500/40 text-cyan-500 hover:bg-cyan-500/10">Control Room</button>
            </div>
          </div>

          <svg
            viewBox="0 0 900 570"
            className="w-full max-w-[960px] rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] shadow-inner"
          >
            {/* Subtle Blueprint Grid */}
            <defs>
              <pattern id="officeGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeOpacity="0.06" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="900" height="570" fill="url(#officeGrid)" />

            {/* Rooms */}
            {project.rooms.map((room) => {
              const selected = room.id === selectedRoomId && !selectedEqId;
              return (
                <g
                  key={room.id}
                  onClick={() => {
                    setSelectedRoomId(room.id);
                    setSelectedEqId('');
                    setPanelTab('inspector');
                  }}
                  className="cursor-pointer"
                >
                  <rect
                    x={room.x}
                    y={room.y}
                    width={room.width}
                    height={room.height}
                    rx={6}
                    fill={room.color}
                    fillOpacity={selected ? 0.16 : 0.08}
                    stroke={selected ? '#38bdf8' : room.color}
                    strokeWidth={selected ? 2.8 : 1.6}
                  />
                  <text
                    x={room.x + 10}
                    y={room.y + 18}
                    fill="currentColor"
                    fillOpacity={0.85}
                    fontSize={11}
                    fontWeight={600}
                  >
                    {room.name}
                  </text>
                  <text
                    x={room.x + 10}
                    y={room.y + 31}
                    fill="currentColor"
                    fillOpacity={0.45}
                    fontSize={9}
                  >
                    {(room.width / project.pixelsPerMeter).toFixed(1)}m × {(room.height / project.pixelsPerMeter).toFixed(1)}m
                  </text>
                  {/* Doors & Windows */}
                  {room.openings.map((op) => {
                    let ox = room.x + room.width * op.offsetRatio - op.widthPx / 2;
                    let oy = room.y;
                    let ow = op.widthPx;
                    let oh = 5;
                    if (op.wall === 'bottom') oy = room.y + room.height - 2;
                    if (op.wall === 'left') {
                      ox = room.x - 2;
                      oy = room.y + room.height * op.offsetRatio - op.widthPx / 2;
                      ow = 5;
                      oh = op.widthPx;
                    }
                    if (op.wall === 'right') {
                      ox = room.x + room.width - 2;
                      oy = room.y + room.height * op.offsetRatio - op.widthPx / 2;
                      ow = 5;
                      oh = op.widthPx;
                    }
                    return (
                      <rect
                        key={op.id}
                        x={ox}
                        y={oy}
                        width={ow}
                        height={oh}
                        fill={op.kind === 'door' ? '#f59e0b' : '#38bdf8'}
                        rx={1}
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* Camera FOV Coverage Cones */}
            {showCameraCones &&
              camerasOnPlan.map((cam) => {
                const path = buildCameraFovPath(
                  cam.x,
                  cam.y,
                  cam.cameraAngleDeg || 0,
                  cam.fovDeg || 80,
                  (cam.rangeMeters || 10) * project.pixelsPerMeter
                );
                return (
                  <path
                    key={`fov-${cam.id}`}
                    d={path}
                    fill="#10b981"
                    fillOpacity={selectedEqId === cam.id ? 0.30 : 0.14}
                    stroke="#10b981"
                    strokeOpacity={0.5}
                    strokeDasharray="4 3"
                    pointerEvents="none"
                  />
                );
              })}

            {/* Integrated Network Links */}
            {showNetworkLinks &&
              project.networkTopology.connections.map((c) => {
                const s = eqByRef.get(c.sourceDeviceId);
                const t = eqByRef.get(c.targetDeviceId);
                if (!s || !t) return null;
                return (
                  <line
                    key={c.id}
                    x1={s.x}
                    y1={s.y}
                    x2={t.x}
                    y2={t.y}
                    stroke="#0ea5e9"
                    strokeWidth={2}
                    strokeOpacity={0.75}
                  />
                );
              })}

            {/* Integrated CCTV Links */}
            {showCameraCones &&
              project.cctvTopology.connections.map((c) => {
                const s = eqByRef.get(c.sourceDeviceId);
                const t = eqByRef.get(c.targetDeviceId);
                if (!s || !t) return null;
                return (
                  <line
                    key={c.id}
                    x1={s.x}
                    y1={s.y}
                    x2={t.x}
                    y2={t.y}
                    stroke="#10b981"
                    strokeWidth={1.6}
                    strokeDasharray="5 3"
                    strokeOpacity={0.8}
                  />
                );
              })}

            {/* Equipment Nodes */}
            {project.equipment.map((eq) => {
              const isSelected = eq.id === selectedEqId;
              const isCctv = eq.kind === 'cctv';
              if (viewMode === 'network' && isCctv && !eq.label.includes('PoE')) return null;
              if (viewMode === 'cctv-coverage' && eq.kind === 'network') return null;
              return (
                <g
                  key={eq.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedEqId(eq.id);
                    setPanelTab('inspector');
                  }}
                  className="cursor-pointer"
                >
                  <circle
                    cx={eq.x}
                    cy={eq.y}
                    r={isSelected ? 15 : 12}
                    fill={isCctv ? '#059669' : '#0284c7'}
                    stroke={isSelected ? '#fbbf24' : '#ffffff'}
                    strokeWidth={isSelected ? 3 : 1.5}
                  />
                  <text
                    x={eq.x}
                    y={eq.y + 3}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize={8}
                    fontWeight={700}
                  >
                    {isCctv ? (eq.deviceType.includes('cam') || eq.deviceType.includes('ptz') ? 'CAM' : 'CCTV') : eq.deviceType.slice(0, 3).toUpperCase()}
                  </text>
                  <text
                    x={eq.x}
                    y={eq.y + 24}
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize={9}
                    fontWeight={600}
                  >
                    {eq.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right Side Inspector / IP / Cable Schedule / PoE */}
        <aside className="w-full lg:w-96 border-t lg:border-t-0 lg:border-l border-[var(--nl-border)] bg-[var(--nl-bg-surface)] flex flex-col max-h-[45vh] lg:max-h-none">
          <div className="grid grid-cols-4 border-b border-[var(--nl-border)] text-[11px] font-semibold">
            {(
              [
                { id: 'inspector' as const, label: 'Edit' },
                { id: 'ip' as const, label: 'IP / VLAN' },
                { id: 'cables' as const, label: 'Cables' },
                { id: 'poe' as const, label: 'PoE' },
              ]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setPanelTab(t.id)}
                className={`py-2.5 border-b-2 transition-colors ${
                  panelTab === t.id
                    ? 'border-sky-500 text-sky-500 bg-sky-500/5'
                    : 'border-transparent text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {panelTab === 'inspector' && (
              <>
                {/* Add Room */}
                <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2">
                  <div className="font-semibold text-[var(--nl-text-primary)]">Add Office Room</div>
                  <div className="flex gap-2">
                    <select
                      value={newRoomType}
                      onChange={(e) => setNewRoomType(e.target.value as OfficeRoomType)}
                      className="flex-1 px-2 py-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]"
                    >
                      {OFFICE_ROOM_PRESETS.map((p) => (
                        <option key={p.type} value={p.type}>{p.label}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addRoom}
                      className="px-2.5 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                </div>

                {/* Edit Selected Equipment */}
                {selectedEq && (
                  <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-sky-500/40 space-y-2.5">
                    <div className="font-bold text-sky-500">Equipment: {selectedEq.label}</div>
                    <label className="block space-y-1">
                      <span className="text-[var(--nl-text-muted)]">Label</span>
                      <input
                        value={selectedEq.label}
                        onChange={(e) => updateEquipment({ label: e.target.value })}
                        className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-1">
                        <span className="text-[var(--nl-text-muted)]">X Position</span>
                        <input type="number" value={selectedEq.x} onChange={(e) => updateEquipment({ x: Number(e.target.value) })} className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono" />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[var(--nl-text-muted)]">Y Position</span>
                        <input type="number" value={selectedEq.y} onChange={(e) => updateEquipment({ y: Number(e.target.value) })} className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono" />
                      </label>
                    </div>
                    {typeof selectedEq.cameraAngleDeg === 'number' && (
                      <div className="space-y-2 pt-2 border-t border-[var(--nl-border)]">
                        <div className="font-semibold text-emerald-500">Camera Coverage Cone</div>
                        <label className="block">
                          Direction: {selectedEq.cameraAngleDeg}°
                          <input type="range" min={0} max={359} value={selectedEq.cameraAngleDeg} onChange={(e) => updateEquipment({ cameraAngleDeg: Number(e.target.value) })} className="w-full" />
                        </label>
                        <label className="block">
                          FOV Angle: {selectedEq.fovDeg || 80}°
                          <input type="range" min={30} max={135} value={selectedEq.fovDeg || 80} onChange={(e) => updateEquipment({ fovDeg: Number(e.target.value) })} className="w-full" />
                        </label>
                        <label className="block">
                          Range: {selectedEq.rangeMeters || 10}m
                          <input type="range" min={4} max={35} value={selectedEq.rangeMeters || 10} onChange={(e) => updateEquipment({ rangeMeters: Number(e.target.value) })} className="w-full" />
                        </label>
                      </div>
                    )}
                  </div>
                )}

                {/* Edit Selected Room */}
                {selectedRoom && !selectedEq && (
                  <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--nl-text-primary)]">Room Properties</span>
                      <button type="button" onClick={removeRoom} className="text-red-500 hover:underline inline-flex items-center gap-1">
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                    <label className="block space-y-1">
                      <span className="text-[var(--nl-text-muted)]">Room Name</span>
                      <input value={selectedRoom.name} onChange={(e) => updateRoom({ name: e.target.value })} className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]" />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-1">
                        <span className="text-[var(--nl-text-muted)]">X</span>
                        <input type="number" value={selectedRoom.x} onChange={(e) => updateRoom({ x: Number(e.target.value) })} className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono" />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[var(--nl-text-muted)]">Y</span>
                        <input type="number" value={selectedRoom.y} onChange={(e) => updateRoom({ y: Number(e.target.value) })} className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono" />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[var(--nl-text-muted)]">Width (px)</span>
                        <input type="number" min={70} value={selectedRoom.width} onChange={(e) => updateRoom({ width: Math.max(70, Number(e.target.value)) })} className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono" />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[var(--nl-text-muted)]">Height (px)</span>
                        <input type="number" min={60} value={selectedRoom.height} onChange={(e) => updateRoom({ height: Math.max(60, Number(e.target.value)) })} className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono" />
                      </label>
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button type="button" onClick={() => addOpening('door')} className="flex-1 py-1 rounded border border-amber-500/40 text-amber-500 hover:bg-amber-500/10">+ Door</button>
                      <button type="button" onClick={() => addOpening('window')} className="flex-1 py-1 rounded border border-sky-500/40 text-sky-500 hover:bg-sky-500/10">+ Window</button>
                    </div>
                  </div>
                )}

                <div className="text-[11px] text-[var(--nl-text-muted)]">
                  Tip: Click any room or equipment circle on the floor plan to adjust coordinates, size, doors/windows, or camera FOV cones.
                </div>
              </>
            )}

            {panelTab === 'ip' && (
              <div className="space-y-3">
                <div className="font-bold text-[var(--nl-text-primary)]">VLAN Segmentation Plan</div>
                {project.vlanPlan.map((v) => (
                  <div key={v.id} className="p-2.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] flex justify-between items-center">
                    <div>
                      <div className="font-semibold text-sky-500 font-mono">VLAN {v.id} · {v.name}</div>
                      <div className="text-[11px] font-mono text-[var(--nl-text-muted)]">{v.subnet} · GW {v.gateway}</div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] uppercase text-[10px]">{v.purpose}</span>
                  </div>
                ))}
                <div className="font-bold text-[var(--nl-text-primary)] pt-2">Assigned Device IPs</div>
                <div className="space-y-1.5 font-mono text-[11px]">
                  {project.networkTopology.devices.map((d) => (
                    <div key={d.id} className="flex justify-between p-2 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                      <span>{d.name}</span>
                      <span className="text-sky-500">{d.interfaces[0]?.ipAddress || 'DHCP/Unset'}</span>
                    </div>
                  ))}
                  {project.cctvTopology.devices
                    .filter((d) => d.cameraConfig || d.recorderConfig)
                    .map((d) => (
                      <div key={d.id} className="flex justify-between p-2 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                        <span>{d.name}</span>
                        <span className="text-emerald-500">{d.cameraConfig?.ipAddress || d.recorderConfig?.ipAddress || '-'}</span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {panelTab === 'cables' && (
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-[var(--nl-text-primary)]">Cable Schedule ({cableSchedule.length})</span>
                  <span className="font-mono text-sky-500">{totalCableMeters}m Total</span>
                </div>
                <div className="space-y-1.5">
                  {cableSchedule.map((row) => (
                    <div key={row.cableId} className="p-2.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-0.5">
                      <div className="flex justify-between font-mono font-semibold">
                        <span className={row.system === 'CCTV' ? 'text-emerald-500' : 'text-sky-500'}>{row.cableId}</span>
                        <span>~{row.estimatedLengthMeters}m · {row.cableType}</span>
                      </div>
                      <div className="text-[11px] text-[var(--nl-text-muted)]">
                        {row.sourceName}:{row.sourcePort} → {row.destinationName}:{row.destinationPort}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {panelTab === 'poe' && (
              <div className="space-y-3">
                <div className="font-bold text-[var(--nl-text-primary)]">PoE Power Budget Analysis</div>
                {poeSummary.switches.map((sw) => (
                  <div
                    key={sw.switchId}
                    className={`p-3 rounded-lg border space-y-2 ${
                      sw.overloaded ? 'bg-red-500/10 border-red-500/40' : 'bg-[var(--nl-bg-app)] border-[var(--nl-border)]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span>{sw.switchName}</span>
                      <span className={sw.overloaded ? 'text-red-500' : 'text-emerald-500'}>
                        {sw.usedWatts}W / {sw.budgetWatts}W
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--nl-bg-surface)] overflow-hidden">
                      <div
                        className={`h-full ${sw.overloaded ? 'bg-red-500' : 'bg-emerald-500'}`}
                        style={{ width: `${Math.min(100, Math.round((sw.usedWatts / Math.max(1, sw.budgetWatts)) * 100))}%` }}
                      />
                    </div>
                    <div className="text-[11px] flex items-center gap-1.5">
                      {sw.overloaded ? (
                        <><AlertTriangle className="w-3.5 h-3.5 text-red-500" /> <span className="text-red-500">Overloaded! Upgrade PoE switch or add local 12V adapters.</span></>
                      ) : (
                        <><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> <span className="text-[var(--nl-text-muted)]">{sw.headroomPct}% headroom remaining ({sw.availableWatts}W free).</span></>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Printable PDF Report Overlay (uses window.print(), zero window.open blockers) */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between border-b pb-4">
              <div>
                <h2 className="text-xl font-bold">{project.name} — Infrastructure Report</h2>
                <p className="text-xs text-slate-500">
                  Generated by PrasaTek NetLab Virtual IT Office Builder · {new Date().toLocaleString()}
                </p>
              </div>
              <div className="flex gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-sky-600 text-white text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                </button>
                <button type="button" onClick={() => setReportOpen(false)} className="p-1.5 rounded border border-slate-300">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded border"><strong>Rooms:</strong> {project.rooms.length}</div>
              <div className="p-3 rounded border"><strong>Network Devs:</strong> {project.networkTopology.devices.length}</div>
              <div className="p-3 rounded border"><strong>CCTV Cameras:</strong> {poeSummary.totalCameras}</div>
              <div className="p-3 rounded border"><strong>Est. Cable:</strong> {totalCableMeters} m</div>
            </div>

            <section className="space-y-2">
              <h3 className="text-sm font-bold border-b pb-1">1. VLAN &amp; IP Allocation Plan</h3>
              <table className="w-full text-xs border-collapse border">
                <thead className="bg-slate-100"><tr><th className="border p-1.5 text-left">VLAN</th><th className="border p-1.5 text-left">Name</th><th className="border p-1.5 text-left">Subnet</th><th className="border p-1.5 text-left">Gateway</th></tr></thead>
                <tbody>
                  {project.vlanPlan.map((v) => (
                    <tr key={v.id}><td className="border p-1.5 font-mono">{v.id}</td><td className="border p-1.5">{v.name}</td><td className="border p-1.5 font-mono">{v.subnet}</td><td className="border p-1.5 font-mono">{v.gateway}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-bold border-b pb-1">2. Cable Schedule</h3>
              <table className="w-full text-xs border-collapse border">
                <thead className="bg-slate-100"><tr><th className="border p-1.5 text-left">ID</th><th className="border p-1.5 text-left">Source</th><th className="border p-1.5 text-left">Destination</th><th className="border p-1.5 text-left">Type</th><th className="border p-1.5 text-left">Length</th></tr></thead>
                <tbody>
                  {cableSchedule.map((r) => (
                    <tr key={r.cableId}><td className="border p-1.5 font-mono">{r.cableId}</td><td className="border p-1.5">{r.sourceName}:{r.sourcePort}</td><td className="border p-1.5">{r.destinationName}:{r.destinationPort}</td><td className="border p-1.5">{r.cableType}</td><td className="border p-1.5 font-mono">{r.estimatedLengthMeters}m</td></tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-bold border-b pb-1">3. PoE Power Calculations</h3>
              {poeSummary.switches.map((sw) => (
                <div key={sw.switchId} className="text-xs border p-2 rounded">
                  <strong>{sw.switchName}:</strong> {sw.usedWatts}W / {sw.budgetWatts}W ({sw.overloaded ? 'OVERLOADED' : `${sw.headroomPct}% headroom`})
                </div>
              ))}
            </section>

            <div className="text-[11px] text-slate-500 pt-2 border-t">
              {lang === 'si' ? 'PrasaTek System Solutions · netlab.prasatek.lk' : 'PrasaTek System Solutions · Integrated Network & CCTV Report · netlab.prasatek.lk'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
