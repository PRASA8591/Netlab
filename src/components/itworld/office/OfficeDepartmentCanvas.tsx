import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cable,
  Camera,
  Eye,
  EyeOff,
  Grid3x3,
  Maximize2,
  Move,
  Plus,
  RotateCw,
  Server,
  Square,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  OfficeDepartment,
  OfficeEquipmentKind,
  OfficeEquipmentPlacement,
  OfficeInfraDeviceType,
  OfficeRoom,
  VirtualOfficeProject,
} from '../../../types/itWorld';
import type { CctvDeviceType } from '../../../types/cctv';
import type { DeviceType } from '../../../types/network';
import {
  OFFICE_DEVICE_LIBRARY,
  detectCameraCoverageIssues,
  type OfficeLibraryPaletteItem,
} from '../../../engine/officeBuildingEngine';
import { buildCameraFovPath } from '../../../engine/officeEngine';
import { evaluateConnectionStatus } from '../../../engine/simulationEngine';
import { evaluateCctvSystem } from '../../../engine/cctvEngine';

interface OfficeDepartmentCanvasProps {
  project: VirtualOfficeProject;
  mode: 'department' | 'server-room';
  department?: OfficeDepartment;
  rooms: OfficeRoom[];
  equipment: OfficeEquipmentPlacement[];
  selectedPlacementId: string | null;
  selectedRoomId: string | null;
  onSelectPlacement: (id: string | null) => void;
  onSelectRoom: (id: string | null) => void;
  onMovePlacement: (id: string, x: number, y: number) => void;
  onMoveRoom: (id: string, x: number, y: number) => void;
  onResizeRoom?: (id: string, width: number, height: number) => void;
  onAddDevice: (kind: OfficeEquipmentKind, type: DeviceType | CctvDeviceType | OfficeInfraDeviceType, x: number, y: number, label?: string) => void;
  onAddRoom: (name: string) => void;
  onConnectDevices: (kind: 'network' | 'cctv', srcRefId: string, dstRefId: string) => { ok: boolean; reason?: string };
  onRotatePlacement: (id: string) => void;
}

const NODE_COLORS: Record<OfficeEquipmentKind, { fill: string; stroke: string; badge: string }> = {
  network: { fill: '#0ea5e9', stroke: '#38bdf8', badge: 'NET' },
  cctv: { fill: '#14b8a6', stroke: '#2dd4bf', badge: 'CCTV' },
  infra: { fill: '#f59e0b', stroke: '#fbbf24', badge: 'INF' },
};

function getShortLabel(type: string): string {
  const map: Record<string, string> = {
    pc: 'PC',
    laptop: 'LAP',
    'network-printer': 'PRT',
    printer: 'PRT',
    'ip-phone': 'IP',
    'switch-l2': 'SW2',
    'switch-l3': 'SW3',
    router: 'RTR',
    firewall: 'FW',
    'access-point': 'AP',
    server: 'SRV',
    'ip-dome': 'DOM',
    'ip-bullet': 'BUL',
    'ptz-camera': 'PTZ',
    'indoor-camera': 'IND',
    'outdoor-camera': 'OUT',
    'poe-switch': 'PoE',
    nvr: 'NVR',
    dvr: 'DVR',
    'hdd-storage': 'HDD',
    'cctv-monitor': 'MON',
    'network-rack': 'RCK',
    'patch-panel': 'PPL',
    ups: 'UPS',
    'network-outlet': 'OUT',
    'storage-array': 'NAS',
  };
  return map[type] || type.slice(0, 3).toUpperCase();
}

export const OfficeDepartmentCanvas: React.FC<OfficeDepartmentCanvasProps> = ({
  project,
  mode,
  department,
  rooms,
  equipment,
  selectedPlacementId,
  selectedRoomId,
  onSelectPlacement,
  onSelectRoom,
  onMovePlacement,
  onMoveRoom,
  onResizeRoom,
  onAddDevice,
  onAddRoom,
  onConnectDevices,
  onRotatePlacement,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [paletteTab, setPaletteTab] = useState<OfficeLibraryPaletteItem['category'] | 'room'>('end-user');
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showFov, setShowFov] = useState(true);
  const [showLinks, setShowLinks] = useState(true);
  const [cableMode, setCableMode] = useState<'off' | 'network' | 'cctv'>('off');
  const [cableSourceId, setCableSourceId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ tone: 'error' | 'ok' | 'info'; text: string } | null>(null);
  const [newRoomName, setNewRoomName] = useState('');
  const [focusRoomId, setFocusRoomId] = useState<string>('all');

  const focusedRoom = useMemo(
    () => (focusRoomId !== 'all' ? rooms.find((r) => r.id === focusRoomId) || null : null),
    [focusRoomId, rooms]
  );

  const isEqInRoom = (eq: OfficeEquipmentPlacement, rm: OfficeRoom) =>
    eq.x >= rm.x && eq.x <= rm.x + rm.width && eq.y >= rm.y && eq.y <= rm.y + rm.height;

  const dragRef = useRef<{
    type: 'device' | 'room' | 'resize-room' | 'pan';
    id?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const snap = (v: number) => (snapToGrid ? Math.round(v / 20) * 20 : Math.round(v));

  const ppm = project.pixelsPerMeter || 20;

  const coverage = useMemo(
    () => detectCameraCoverageIssues(rooms, equipment, ppm),
    [rooms, equipment, ppm]
  );

  const cctvDiag = useMemo(
    () => (project.cctvTopology.devices.length > 0 ? evaluateCctvSystem(project.cctvTopology) : null),
    [project.cctvTopology]
  );

  const eqByRef = useMemo(() => {
    const m = new Map<string, OfficeEquipmentPlacement>();
    equipment.forEach((e) => {
      if (e.deviceRefId) m.set(e.deviceRefId, e);
    });
    return m;
  }, [equipment]);

  const toSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scaleX = 900 / rect.width;
    const scaleY = 500 / rect.height;
    return {
      x: (clientX - rect.left) * scaleX / zoom - pan.x,
      y: (clientY - rect.top) * scaleY / zoom - pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    if (d.type === 'pan') {
      const dx = (e.clientX - d.startX) / zoom;
      const dy = (e.clientY - d.startY) / zoom;
      setPan({ x: d.origX + dx, y: d.origY + dy });
      return;
    }
    const cur = toSvgCoords(e.clientX, e.clientY);
    if (d.type === 'resize-room' && d.id && onResizeRoom) {
      const nw = Math.max(80, Math.min(760, snap(d.origX + (cur.x - d.startX))));
      const nh = Math.max(60, Math.min(440, snap(d.origY + (cur.y - d.startY))));
      onResizeRoom(d.id, nw, nh);
      return;
    }
    const nx = Math.max(20, Math.min(860, snap(d.origX + (cur.x - d.startX))));
    const ny = Math.max(20, Math.min(460, snap(d.origY + (cur.y - d.startY))));
    if (d.type === 'device' && d.id) {
      onMovePlacement(d.id, nx, ny);
    } else if (d.type === 'room' && d.id) {
      onMoveRoom(d.id, nx, ny);
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleDeviceClick = (eq: OfficeEquipmentPlacement, e: React.MouseEvent) => {
    e.stopPropagation();
    if (cableMode !== 'off') {
      if (eq.kind !== cableMode || !eq.deviceRefId) {
        setBanner({ tone: 'error', text: `Cable mode is ${cableMode.toUpperCase()}. Select a ${cableMode.toUpperCase()} device.` });
        return;
      }
      if (!cableSourceId) {
        setCableSourceId(eq.deviceRefId);
        setBanner({ tone: 'info', text: `Source selected: ${eq.label}. Now click the destination ${cableMode.toUpperCase()} device.` });
      } else if (cableSourceId === eq.deviceRefId) {
        setCableSourceId(null);
        setBanner(null);
      } else {
        const res = onConnectDevices(cableMode, cableSourceId, eq.deviceRefId);
        if (res.ok) {
          setBanner({ tone: 'ok', text: `Connected successfully via validated ${cableMode.toUpperCase()} link.` });
        } else {
          setBanner({ tone: 'error', text: res.reason || 'Connection validation failed.' });
        }
        setCableSourceId(null);
      }
      return;
    }
    onSelectPlacement(eq.id);
    onSelectRoom(null);
  };

  // Visible intra-scope links
  const netLinks = useMemo(
    () =>
      project.networkTopology.connections
        .map((c) => {
          const s = eqByRef.get(c.sourceDeviceId);
          const t = eqByRef.get(c.targetDeviceId);
          if (!s || !t) return null;
          const status = evaluateConnectionStatus(c, project.networkTopology.devices);
          return { id: c.id, s, t, isUp: status.isUp, cableType: c.cableType };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [eqByRef, project.networkTopology.connections, project.networkTopology.devices]
  );

  const cctvLinks = useMemo(
    () =>
      project.cctvTopology.connections
        .map((c) => {
          const s = eqByRef.get(c.sourceDeviceId);
          const t = eqByRef.get(c.targetDeviceId);
          if (!s || !t) return null;
          const isUp = Boolean(cctvDiag?.connectionStates[c.id]?.up);
          return { id: c.id, s, t, isUp, cableType: c.cableType };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [cctvDiag, eqByRef, project.cctvTopology.connections]
  );

  // Count devices that have external uplinks (to floor dist / server room)
  const externalLinkCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of project.networkTopology.connections) {
      const sIn = eqByRef.has(c.sourceDeviceId);
      const tIn = eqByRef.has(c.targetDeviceId);
      if (sIn && !tIn) counts[c.sourceDeviceId] = (counts[c.sourceDeviceId] || 0) + 1;
      if (tIn && !sIn) counts[c.targetDeviceId] = (counts[c.targetDeviceId] || 0) + 1;
    }
    for (const c of project.cctvTopology.connections) {
      const sIn = eqByRef.has(c.sourceDeviceId);
      const tIn = eqByRef.has(c.targetDeviceId);
      if (sIn && !tIn) counts[c.sourceDeviceId] = (counts[c.sourceDeviceId] || 0) + 1;
      if (tIn && !sIn) counts[c.targetDeviceId] = (counts[c.targetDeviceId] || 0) + 1;
    }
    return counts;
  }, [eqByRef, project.cctvTopology.connections, project.networkTopology.connections]);

  const handleQuickAdd = (item: OfficeLibraryPaletteItem, customX?: number, customY?: number) => {
    const baseRoom = rooms[0];
    const x = customX ?? (baseRoom ? baseRoom.x + 80 : 180) + (equipment.length % 6) * 65;
    const y = customY ?? (baseRoom ? baseRoom.y + 80 : 150) + Math.floor((equipment.length % 18) / 6) * 65;
    onAddDevice(item.kind, item.type, snap(Math.min(840, Math.max(30, x))), snap(Math.min(440, Math.max(30, y))), item.defaultLabel);
    setBanner({ tone: 'ok', text: `Placed ${item.label} inside ${mode === 'server-room' ? 'Central Server Room' : department?.name || 'Department'}.` });
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--nl-bg-app)] overflow-hidden">
      {/* Workspace Header & Toolbar */}
      <div className="px-3 py-2 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {mode === 'server-room' ? (
            <Server className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: department?.color || '#0ea5e9' }}
            />
          )}
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-bold text-[var(--nl-text-primary)] truncate">
              {mode === 'server-room' ? project.serverRoom?.name || 'Central Server Room' : department?.name}
            </h2>
            <div className="text-[10px] font-mono text-[var(--nl-text-muted)] truncate">
              {mode === 'server-room'
                ? `${project.infrastructureMode || 'centralized'} Core • ${project.cctvArchitecture || 'centralized'} CCTV`
                : `VLAN ${department?.vlanId} • ${department?.subnet} • GW ${department?.gateway}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              const next = cableMode === 'network' ? 'off' : 'network';
              setCableMode(next);
              setCableSourceId(null);
              setBanner(next === 'network' ? { tone: 'info', text: 'Network Cable Mode: click source then destination network device.' } : null);
            }}
            className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 border ${
              cableMode === 'network'
                ? 'bg-sky-600 text-white border-sky-500'
                : 'bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)] border-[var(--nl-border)] hover:border-sky-500'
            }`}
          >
            <Cable className="w-3 h-3" /> Link Net
          </button>
          <button
            type="button"
            onClick={() => {
              const next = cableMode === 'cctv' ? 'off' : 'cctv';
              setCableMode(next);
              setCableSourceId(null);
              setBanner(next === 'cctv' ? { tone: 'info', text: 'CCTV Cable Mode: click camera/PoE/NVR source then destination.' } : null);
            }}
            className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 border ${
              cableMode === 'cctv'
                ? 'bg-teal-600 text-white border-teal-500'
                : 'bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)] border-[var(--nl-border)] hover:border-teal-500'
            }`}
          >
            <Camera className="w-3 h-3" /> Link CCTV
          </button>
          <button
            type="button"
            onClick={() => setShowFov((v) => !v)}
            title="Toggle Camera FOV cones"
            className="px-2 py-1 rounded text-[11px] border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)] hover:border-teal-500 flex items-center gap-1"
          >
            {showFov ? <Eye className="w-3 h-3 text-teal-400" /> : <EyeOff className="w-3 h-3" />} FOV
          </button>
          <button
            type="button"
            onClick={() => setSnapToGrid((v) => !v)}
            title="Toggle 20px Snap-to-Grid"
            className={`px-2 py-1 rounded text-[11px] border flex items-center gap-1 ${
              snapToGrid
                ? 'bg-sky-500/15 border-sky-500/50 text-sky-400 font-semibold'
                : 'border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)]'
            }`}
          >
            <Grid3x3 className="w-3 h-3" /> Snap
          </button>
          <button
            type="button"
            onClick={() => setShowLinks((v) => !v)}
            title="Toggle Link Lines"
            className="px-2 py-1 rounded text-[11px] border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)] hover:border-sky-500"
          >
            Links
          </button>
          {rooms.length > 0 && (
            <select
              value={focusedRoom ? focusRoomId : 'all'}
              onChange={(e) => {
                setFocusRoomId(e.target.value);
                if (e.target.value !== 'all') onSelectRoom(e.target.value);
              }}
              aria-label="Room-wise view focus"
              title="Focus a single room inside this workspace"
              className="px-2 py-1 rounded text-[11px] border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[var(--nl-text-primary)] max-w-[140px]"
            >
              <option value="all">All Rooms ({rooms.length})</option>
              {rooms.map((rm) => (
                <option key={rm.id} value={rm.id}>
                  Room: {rm.name}
                </option>
              ))}
            </select>
          )}
          {selectedPlacementId && (
            <button
              type="button"
              onClick={() => onRotatePlacement(selectedPlacementId)}
              title="Rotate selected device / camera"
              className="p-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-sky-500 text-[var(--nl-text-secondary)]"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="flex items-center border border-[var(--nl-border)] rounded bg-[var(--nl-bg-app)] overflow-hidden">
            <button type="button" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))} className="p-1 hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-secondary)]" title="Zoom out">
              <ZoomOut className="w-3 h-3" />
            </button>
            <span className="px-1.5 text-[10px] font-mono text-[var(--nl-text-muted)]">{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom((z) => Math.min(2, +(z + 0.15).toFixed(2)))} className="p-1 hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-secondary)]" title="Zoom in">
              <ZoomIn className="w-3 h-3" />
            </button>
            <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="p-1 hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-secondary)]" title="Reset view">
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Categorized Drag-and-Drop Device & Room Library */}
      <div className="px-3 py-1.5 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)]/60 flex items-center gap-2 overflow-x-auto shrink-0">
        <div className="flex items-center rounded-md border border-[var(--nl-border)] bg-[var(--nl-bg-app)] p-0.5 shrink-0">
          {(
            [
              ['end-user', 'End User'],
              ['network', 'Network'],
              ['server', 'Servers'],
              ['infra', 'Infra'],
              ['cameras', 'Cameras'],
              ['recording', 'Recording'],
              ['cctv-net', 'CCTV Net'],
              ['cctv-other', 'Other'],
              ['room', 'Room'],
            ] as Array<[typeof paletteTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPaletteTab(id)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase whitespace-nowrap ${
                paletteTab === id
                  ? 'bg-sky-600 text-white'
                  : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-nowrap">
          {paletteTab !== 'room' &&
            OFFICE_DEVICE_LIBRARY.filter((it) => it.category === paletteTab).map((item) => (
              <button
                key={item.id}
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/netlab-office-item', JSON.stringify(item));
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                onClick={() => handleQuickAdd(item)}
                title={`Click or drag ${item.label} onto canvas`}
                className="px-2 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-sky-500 text-[10px] font-medium text-[var(--nl-text-primary)] whitespace-nowrap flex items-center gap-1 cursor-grab active:cursor-grabbing"
              >
                <Plus
                  className={`w-2.5 h-2.5 ${
                    item.kind === 'cctv' ? 'text-teal-400' : item.kind === 'infra' ? 'text-amber-400' : 'text-sky-400'
                  }`}
                />
                {item.label}
              </button>
            ))}
          {paletteTab === 'room' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newRoomName.trim()) return;
                onAddRoom(newRoomName.trim());
                setNewRoomName('');
              }}
              className="flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <input
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder="Room name (e.g. Manager Office)"
                className="px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[11px] text-[var(--nl-text-primary)] w-52"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-semibold"
              >
                Add Room
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Status / Error Banner */}
      {banner && (
        <div
          className={`px-3 py-1.5 text-[11px] flex items-center justify-between gap-2 shrink-0 border-b ${
            banner.tone === 'error'
              ? 'bg-red-500/15 border-red-500/30 text-red-400'
              : banner.tone === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
              : 'bg-sky-500/15 border-sky-500/30 text-sky-400'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-[10px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Interactive SVG Canvas */}
      <div
        className="flex-1 relative overflow-hidden bg-[var(--nl-bg-canvas)]"
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={(e) => {
          e.preventDefault();
          const raw = e.dataTransfer.getData('application/netlab-office-item');
          if (!raw) return;
          try {
            const item = JSON.parse(raw) as OfficeLibraryPaletteItem;
            const pt = toSvgCoords(e.clientX, e.clientY);
            handleQuickAdd(item, pt.x, pt.y);
          } catch {
            // ignore malformed drag payloads
          }
        }}
      >
        <svg
          ref={svgRef}
          viewBox="0 0 900 500"
          className="w-full h-full select-none touch-none"
          style={{ cursor: cableMode !== 'off' ? 'crosshair' : 'grab' }}
          onPointerDown={(e) => {
            if (e.target === svgRef.current) {
              onSelectPlacement(null);
              onSelectRoom(null);
              dragRef.current = {
                type: 'pan',
                startX: e.clientX,
                startY: e.clientY,
                origX: pan.x,
                origY: pan.y,
              };
            }
          }}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <defs>
            <pattern id="dept-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />
            </pattern>
          </defs>

          <g transform={`scale(${zoom}) translate(${pan.x}, ${pan.y})`}>
            <rect x="-400" y="-400" width="1800" height="1400" fill="url(#dept-grid)" />

            {/* Rooms Layer */}
            {rooms.map((rm) => {
              const isSelected = rm.id === selectedRoomId;
              const isUncovered = coverage.uncoveredRooms.some((u) => u.id === rm.id);
              const isDimmed = Boolean(focusedRoom && focusedRoom.id !== rm.id);
              return (
                <g
                  key={rm.id}
                  opacity={isDimmed ? 0.25 : 1}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const pt = toSvgCoords(e.clientX, e.clientY);
                    dragRef.current = {
                      type: 'room',
                      id: rm.id,
                      startX: pt.x,
                      startY: pt.y,
                      origX: rm.x,
                      origY: rm.y,
                    };
                    onSelectRoom(rm.id);
                    onSelectPlacement(null);
                  }}
                  style={{ cursor: 'move' }}
                >
                  <rect
                    x={rm.x}
                    y={rm.y}
                    width={rm.width}
                    height={rm.height}
                    rx={6}
                    fill={`${rm.color}18`}
                    stroke={isSelected ? '#38bdf8' : rm.color}
                    strokeWidth={isSelected ? 3 : 2}
                    strokeDasharray={isUncovered && showFov ? '6 3' : undefined}
                  />
                  {/* Openings (Doors / Windows) */}
                  {rm.openings.map((op) => {
                    const isHoriz = op.wall === 'top' || op.wall === 'bottom';
                    const ox =
                      op.wall === 'left'
                        ? rm.x
                        : op.wall === 'right'
                        ? rm.x + rm.width
                        : rm.x + rm.width * op.offsetRatio;
                    const oy =
                      op.wall === 'top'
                        ? rm.y
                        : op.wall === 'bottom'
                        ? rm.y + rm.height
                        : rm.y + rm.height * op.offsetRatio;
                    return (
                      <rect
                        key={op.id}
                        x={isHoriz ? ox - op.widthPx / 2 : ox - 3}
                        y={isHoriz ? oy - 3 : oy - op.widthPx / 2}
                        width={isHoriz ? op.widthPx : 6}
                        height={isHoriz ? 6 : op.widthPx}
                        fill={op.kind === 'door' ? '#f59e0b' : '#38bdf8'}
                        rx={2}
                      />
                    );
                  })}
                  <text
                    x={rm.x + 10}
                    y={rm.y + 18}
                    fontSize="11"
                    fontWeight="700"
                    fill={rm.color}
                  >
                    {rm.name}
                  </text>
                  {isUncovered && showFov && (
                    <text
                      x={rm.x + rm.width - 8}
                      y={rm.y + 16}
                      fontSize="9"
                      textAnchor="end"
                      fill="#f59e0b"
                    >
                      Blind Spot
                    </text>
                  )}
                  {isSelected && onResizeRoom && (
                    <rect
                      x={rm.x + rm.width - 8}
                      y={rm.y + rm.height - 8}
                      width={12}
                      height={12}
                      rx={2}
                      fill="#38bdf8"
                      stroke="#0f172a"
                      strokeWidth={1.5}
                      style={{ cursor: 'nwse-resize' }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const pt = toSvgCoords(e.clientX, e.clientY);
                        dragRef.current = {
                          type: 'resize-room',
                          id: rm.id,
                          startX: pt.x,
                          startY: pt.y,
                          origX: rm.width,
                          origY: rm.height,
                        };
                      }}
                    />
                  )}
                </g>
              );
            })}

            {/* Camera FOV Cones Layer */}
            {showFov &&
              equipment
                .filter((e) => e.kind === 'cctv' && typeof e.cameraAngleDeg === 'number')
                .map((cam) => {
                  const radPx = (cam.rangeMeters || 10) * ppm;
                  const d = buildCameraFovPath(cam.x, cam.y, cam.cameraAngleDeg || 0, cam.fovDeg || 82, radPx);
                  return (
                    <path
                      key={`fov-${cam.id}`}
                      d={d}
                      fill="rgba(20,184,166,0.16)"
                      stroke="rgba(45,212,191,0.55)"
                      strokeWidth="1"
                      pointerEvents="none"
                    />
                  );
                })}

            {/* Links Layer */}
            {showLinks &&
              netLinks.map((lk) => (
                <line
                  key={lk.id}
                  x1={lk.s.x}
                  y1={lk.s.y}
                  x2={lk.t.x}
                  y2={lk.t.y}
                  stroke={lk.isUp ? '#38bdf8' : '#ef4444'}
                  strokeWidth={lk.cableType === 'fiber' ? 3 : 2}
                  strokeDasharray={lk.cableType === 'wireless' ? '4 4' : undefined}
                  opacity={0.8}
                  pointerEvents="none"
                />
              ))}
            {showLinks &&
              cctvLinks.map((lk) => (
                <line
                  key={lk.id}
                  x1={lk.s.x}
                  y1={lk.s.y}
                  x2={lk.t.x}
                  y2={lk.t.y}
                  stroke={lk.isUp ? '#2dd4bf' : '#ef4444'}
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  opacity={0.85}
                  pointerEvents="none"
                />
              ))}

            {/* Equipment Nodes Layer */}
            {equipment.map((eq) => {
              const palette = NODE_COLORS[eq.kind];
              const isSelected = eq.id === selectedPlacementId;
              const isCableSrc = eq.deviceRefId && eq.deviceRefId === cableSourceId;
              const extCount = eq.deviceRefId ? externalLinkCounts[eq.deviceRefId] || 0 : 0;
              const camDiag = eq.kind === 'cctv' && eq.deviceRefId ? cctvDiag?.cameraDiagnostics[eq.deviceRefId] : undefined;
              const isOfflineCam = camDiag && !camDiag.online;
              const isEqDimmed = Boolean(focusedRoom && !isEqInRoom(eq, focusedRoom));

              return (
                <g
                  key={eq.id}
                  opacity={isEqDimmed ? 0.25 : 1}
                  transform={`translate(${eq.x}, ${eq.y})`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (cableMode !== 'off') return;
                    const pt = toSvgCoords(e.clientX, e.clientY);
                    dragRef.current = {
                      type: 'device',
                      id: eq.id,
                      startX: pt.x,
                      startY: pt.y,
                      origX: eq.x,
                      origY: eq.y,
                    };
                  }}
                  onClick={(e) => handleDeviceClick(eq, e)}
                  style={{ cursor: cableMode !== 'off' ? 'crosshair' : 'pointer' }}
                >
                  {(isSelected || isCableSrc) && (
                    <circle r={24} fill="none" stroke={isCableSrc ? '#f59e0b' : '#38bdf8'} strokeWidth={2.5} strokeDasharray="4 2" />
                  )}
                  <circle
                    r={18}
                    fill={isOfflineCam ? '#7f1d1d' : palette.fill}
                    stroke={isOfflineCam ? '#ef4444' : palette.stroke}
                    strokeWidth={2}
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="9"
                    fontWeight="800"
                    fill="#ffffff"
                    pointerEvents="none"
                  >
                    {getShortLabel(String(eq.deviceType))}
                  </text>
                  {/* External uplink badge */}
                  {extCount > 0 && (
                    <g transform="translate(14, -14)">
                      <circle r={7} fill="#6366f1" stroke="#0f172a" strokeWidth={1.5} />
                      <text textAnchor="middle" dominantBaseline="central" fontSize="7" fontWeight="700" fill="#fff">
                        ↑{extCount}
                      </text>
                    </g>
                  )}
                  <text
                    y={29}
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="600"
                    fill="var(--nl-text-primary, #e2e8f0)"
                    pointerEvents="none"
                  >
                    {eq.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Bottom Legend Overlay */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="px-2.5 py-1 rounded-lg bg-[var(--nl-bg-surface)]/90 border border-[var(--nl-border)] text-[10px] text-[var(--nl-text-secondary)] flex items-center gap-3 backdrop-blur-xs">
            <span className="flex items-center gap-1"><Move className="w-3 h-3" /> Drag rooms/devices</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500" /> Network</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-teal-500" /> CCTV (SIM)</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> Infra</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-indigo-500" /> ↑ Uplink</span>
          </div>

          {(coverage.overlappingPairs.length > 0 || coverage.uncoveredRooms.length > 0) && (
            <div className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-[10px] text-amber-300 flex items-center gap-1.5 backdrop-blur-xs">
              <AlertTriangle className="w-3 h-3" />
              {coverage.overlappingPairs.length} overlaps • {coverage.uncoveredRooms.length} blind spots
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
