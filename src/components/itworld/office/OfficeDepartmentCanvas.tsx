import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cable,
  Camera,
  Eye,
  EyeOff,
  Grid3x3,
  Layers,
  Maximize2,
  Move,
  Network,
  Plus,
  RotateCw,
  Ruler,
  Server,
  Square,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  OfficeDepartment,
  OfficeDepartmentSubView,
  OfficeEquipmentKind,
  OfficeEquipmentPlacement,
  OfficeInfraDeviceType,
  OfficeRoom,
  OfficeWall,
  VirtualOfficeProject,
} from '../../../types/itWorld';
import type { CctvDeviceType } from '../../../types/cctv';
import type { DeviceType } from '../../../types/network';
import {
  DEPT_PIXELS_PER_METER,
  OFFICE_DEVICE_LIBRARY,
  detectCameraCoverageIssues,
  findOutOfBoundsObjects,
  formatDeptArea,
  formatDeptMeasure,
  getDepartmentBoundaryPx,
  type OfficeLibraryPaletteItem,
} from '../../../engine/officeBuildingEngine';
import { buildCameraFovPath } from '../../../engine/officeEngine';
import { evaluateConnectionStatus } from '../../../engine/simulationEngine';
import { evaluateCctvSystem } from '../../../engine/cctvEngine';

interface OfficeDepartmentCanvasProps {
  project: VirtualOfficeProject;
  mode: 'department' | 'server-room';
  deptSubView?: OfficeDepartmentSubView;
  onChangeDeptSubView?: (subView: OfficeDepartmentSubView) => void;
  department?: OfficeDepartment;
  rooms: OfficeRoom[];
  equipment: OfficeEquipmentPlacement[];
  selectedPlacementId: string | null;
  selectedRoomId: string | null;
  selectedWallId?: string | null;
  onSelectPlacement: (id: string | null) => void;
  onSelectRoom: (id: string | null) => void;
  onSelectWall?: (id: string | null) => void;
  onMovePlacement: (id: string, x: number, y: number) => void;
  onMoveRoom: (id: string, x: number, y: number) => void;
  onResizeRoom?: (id: string, width: number, height: number) => void;
  onAddDevice: (
    kind: OfficeEquipmentKind,
    type: DeviceType | CctvDeviceType | OfficeInfraDeviceType,
    x: number,
    y: number,
    label?: string
  ) => void;
  onAddRoom: (name: string) => void;
  onAddWall?: (wall: Omit<OfficeWall, 'id' | 'openings'>) => void;
  onUpdateWall?: (wallId: string, patch: Partial<OfficeWall>) => void;
  onDeleteWall?: (wallId: string) => void;
  onRequestResizeDepartment?: (widthMeters: number, heightMeters: number) => void;
  onConnectDevices: (
    kind: 'network' | 'cctv',
    srcRefId: string,
    dstRefId: string
  ) => { ok: boolean; reason?: string };
  onRotatePlacement: (id: string) => void;
  /** Shows Network, CCTV & cross-system links simultaneously on the shared floor plan */
  unifiedMode?: boolean;
  /** When true (Office Builder layout view), only Walls & Rooms can be edited — devices are added via the Integrated Simulator */
  layoutOnly?: boolean;
  onOpenIntegratedSimulator?: () => void;
  onOpenCrossConnect?: () => void;
}

const NODE_COLORS: Record<OfficeEquipmentKind, { fill: string; stroke: string; badge: string }> = {
  network: { fill: '#0ea5e9', stroke: '#38bdf8', badge: 'NET' },
  cctv: { fill: '#14b8a6', stroke: '#2dd4bf', badge: 'CCTV' },
  infra: { fill: '#f59e0b', stroke: '#fbbf24', badge: 'INF' },
};

const RULER_PAD_X = 52;
const RULER_PAD_Y = 48;
const CANVAS_PAD_RIGHT = 64;
const CANVAS_PAD_BOTTOM = 64;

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
  deptSubView = 'layout',
  onChangeDeptSubView,
  department,
  rooms,
  equipment,
  selectedPlacementId,
  selectedRoomId,
  selectedWallId = null,
  onSelectPlacement,
  onSelectRoom,
  onSelectWall,
  onMovePlacement,
  onMoveRoom,
  onResizeRoom,
  onAddDevice,
  onAddRoom,
  onAddWall,
  onUpdateWall,
  onDeleteWall,
  onRequestResizeDepartment,
  onConnectDevices,
  onRotatePlacement,
  unifiedMode = true,
  layoutOnly = false,
  onOpenIntegratedSimulator,
  onOpenCrossConnect,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [paletteTab, setPaletteTab] = useState<OfficeLibraryPaletteItem['category'] | 'room' | 'wall'>(
    deptSubView === 'cctv' ? 'cameras' : deptSubView === 'network' ? 'network' : 'wall'
  );
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showFov, setShowFov] = useState(true);
  const [showLinks, setShowLinks] = useState(true);
  const [showRulers, setShowRulers] = useState(true);
  const [cableMode, setCableMode] = useState<'off' | 'network' | 'cctv'>('off');
  const [cableSourceId, setCableSourceId] = useState<string | null>(null);
  const [wallDrawMode, setWallDrawMode] = useState(false);
  const [wallKind, setWallKind] = useState<OfficeWall['kind']>('partition');
  const [wallDraftStart, setWallDraftStart] = useState<{ x: number; y: number } | null>(null);
  const [wallDraftEnd, setWallDraftEnd] = useState<{ x: number; y: number } | null>(null);
  const [deptResizePreview, setDeptResizePreview] = useState<{ wPx: number; hPx: number } | null>(null);
  const [banner, setBanner] = useState<{ tone: 'error' | 'ok' | 'info'; text: string } | null>(null);
  const [newRoomName, setNewRoomName] = useState('');
  const [focusRoomId, setFocusRoomId] = useState<string>('all');

  // Switch palette tab sensibly when user toggles Layout / Network / CCTV sub-view
  useEffect(() => {
    if (deptSubView === 'cctv') {
      setPaletteTab((cur) =>
        ['cameras', 'recording', 'cctv-net', 'cctv-other'].includes(cur) ? cur : 'cameras'
      );
      setWallDrawMode(false);
      setWallDraftStart(null);
      setWallDraftEnd(null);
    } else if (deptSubView === 'network') {
      setPaletteTab((cur) =>
        ['end-user', 'network', 'server', 'infra'].includes(cur) ? cur : 'end-user'
      );
      setWallDrawMode(false);
      setWallDraftStart(null);
      setWallDraftEnd(null);
    } else if (deptSubView === 'layout') {
      setCableMode('off');
      setCableSourceId(null);
    }
  }, [deptSubView]);

  useEffect(() => {
    if (layoutOnly) {
      setCableMode('off');
      setCableSourceId(null);
      setPaletteTab((cur) => (cur === 'wall' || cur === 'room' ? cur : 'wall'));
    }
  }, [layoutOnly]);

  const ppm = DEPT_PIXELS_PER_METER;
  const boundary = useMemo(
    () =>
      mode === 'server-room'
        ? {
            widthMeters: 18,
            heightMeters: 12,
            widthPx: 18 * ppm,
            heightPx: 12 * ppm,
            unit: (department?.measurementUnit || 'm') as 'm' | 'ft',
            ppm,
          }
        : getDepartmentBoundaryPx(department, ppm),
    [department, mode, ppm]
  );

  const walls = useMemo(() => (mode === 'department' ? department?.walls || [] : []), [department?.walls, mode]);

  const viewBoxW = RULER_PAD_X + boundary.widthPx + CANVAS_PAD_RIGHT;
  const viewBoxH = RULER_PAD_Y + boundary.heightPx + CANVAS_PAD_BOTTOM;

  const outOfBounds = useMemo(
    () =>
      mode === 'department' && department
        ? findOutOfBoundsObjects(department, project.equipment, ppm)
        : null,
    [department, mode, ppm, project.equipment]
  );

  const focusedRoom = useMemo(
    () => (focusRoomId !== 'all' ? rooms.find((r) => r.id === focusRoomId) || null : null),
    [focusRoomId, rooms]
  );

  const isEqInRoom = (eq: OfficeEquipmentPlacement, rm: OfficeRoom) =>
    eq.x >= rm.x && eq.x <= rm.x + rm.width && eq.y >= rm.y && eq.y <= rm.y + rm.height;

  const dragRef = useRef<{
    type: 'device' | 'room' | 'resize-room' | 'pan' | 'wall-move' | 'wall-p1' | 'wall-p2' | 'resize-dept';
    id?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origX2?: number;
    origY2?: number;
  } | null>(null);

  const snap = (v: number) => (snapToGrid ? Math.round(v / 20) * 20 : Math.round(v));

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

  /** Converts client pointer coordinates to shared department pixel coordinates (origin = dept top-left 0,0) */
  const toDeptCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(rect.width / viewBoxW, rect.height / viewBoxH);
    const offsetX = (rect.width - viewBoxW * scale) / 2;
    const offsetY = (rect.height - viewBoxH * scale) / 2;
    const svgX = (clientX - rect.left - offsetX) / scale;
    const svgY = (clientY - rect.top - offsetY) / scale;
    return {
      x: svgX / zoom - pan.x - RULER_PAD_X,
      y: svgY / zoom - pan.y - RULER_PAD_Y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (wallDrawMode && wallDraftStart) {
      const pt = toDeptCoords(e.clientX, e.clientY);
      let ex = snap(pt.x);
      let ey = snap(pt.y);
      if (e.shiftKey) {
        if (Math.abs(ex - wallDraftStart.x) >= Math.abs(ey - wallDraftStart.y)) {
          ey = wallDraftStart.y;
        } else {
          ex = wallDraftStart.x;
        }
      }
      setWallDraftEnd({ x: ex, y: ey });
      return;
    }
    if (!d) return;

    if (d.type === 'pan') {
      const dx = (e.clientX - d.startX) / zoom;
      const dy = (e.clientY - d.startY) / zoom;
      setPan({ x: d.origX + dx, y: d.origY + dy });
      return;
    }

    const cur = toDeptCoords(e.clientX, e.clientY);
    if (d.type === 'resize-dept') {
      const nw = Math.max(4 * ppm, Math.min(120 * ppm, snap(d.origX + (cur.x - d.startX))));
      const nh = Math.max(4 * ppm, Math.min(100 * ppm, snap(d.origY + (cur.y - d.startY))));
      setDeptResizePreview({ wPx: nw, hPx: nh });
      return;
    }

    if (d.type === 'resize-room' && d.id && onResizeRoom) {
      const nw = Math.max(80, Math.min(boundary.widthPx, snap(d.origX + (cur.x - d.startX))));
      const nh = Math.max(60, Math.min(boundary.heightPx, snap(d.origY + (cur.y - d.startY))));
      onResizeRoom(d.id, nw, nh);
      return;
    }

    if (d.type === 'wall-move' && d.id && onUpdateWall && typeof d.origX2 === 'number' && typeof d.origY2 === 'number') {
      const dx = snap(cur.x - d.startX);
      const dy = snap(cur.y - d.startY);
      onUpdateWall(d.id, {
        x1: d.origX + dx,
        y1: d.origY + dy,
        x2: d.origX2 + dx,
        y2: d.origY2 + dy,
      });
      return;
    }

    if (d.type === 'wall-p1' && d.id && onUpdateWall) {
      onUpdateWall(d.id, { x1: snap(cur.x), y1: snap(cur.y) });
      return;
    }

    if (d.type === 'wall-p2' && d.id && onUpdateWall) {
      onUpdateWall(d.id, { x2: snap(cur.x), y2: snap(cur.y) });
      return;
    }

    const nx = Math.max(0, Math.min(boundary.widthPx, snap(d.origX + (cur.x - d.startX))));
    const ny = Math.max(0, Math.min(boundary.heightPx, snap(d.origY + (cur.y - d.startY))));
    if (d.type === 'device' && d.id) {
      onMovePlacement(d.id, nx, ny);
    } else if (d.type === 'room' && d.id) {
      onMoveRoom(d.id, Math.max(0, nx), Math.max(0, ny));
    }
  };

  const handlePointerUp = () => {
    const d = dragRef.current;
    if (d?.type === 'resize-dept' && deptResizePreview && onRequestResizeDepartment) {
      const wM = +(deptResizePreview.wPx / ppm).toFixed(1);
      const hM = +(deptResizePreview.hPx / ppm).toFixed(1);
      onRequestResizeDepartment(wM, hM);
      setDeptResizePreview(null);
    }
    dragRef.current = null;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if (wallDrawMode && onAddWall) {
      const pt = toDeptCoords(e.clientX, e.clientY);
      const sx = snap(Math.max(0, Math.min(boundary.widthPx, pt.x)));
      const sy = snap(Math.max(0, Math.min(boundary.heightPx, pt.y)));
      if (!wallDraftStart) {
        setWallDraftStart({ x: sx, y: sy });
        setWallDraftEnd({ x: sx, y: sy });
      } else {
        let ex = sx;
        let ey = sy;
        if (e.shiftKey) {
          if (Math.abs(ex - wallDraftStart.x) >= Math.abs(ey - wallDraftStart.y)) ey = wallDraftStart.y;
          else ex = wallDraftStart.x;
        }
        const len = Math.hypot(ex - wallDraftStart.x, ey - wallDraftStart.y);
        if (len >= 16) {
          onAddWall({
            x1: wallDraftStart.x,
            y1: wallDraftStart.y,
            x2: ex,
            y2: ey,
            thicknessMeters: wallKind === 'exterior' ? 0.25 : 0.15,
            kind: wallKind,
            label: wallKind === 'glass' ? 'Glass Wall' : wallKind === 'exterior' ? 'Outer Wall' : 'Partition',
          });
          setBanner({
            tone: 'ok',
            text: `Added ${wallKind} wall (${formatDeptMeasure(len / ppm, boundary.unit)}). Visible across Layout, Network & CCTV.`,
          });
        }
        setWallDraftStart(null);
        setWallDraftEnd(null);
      }
      return;
    }

    onSelectPlacement(null);
    onSelectRoom(null);
    onSelectWall?.(null);
    dragRef.current = {
      type: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handleDeviceClick = (eq: OfficeEquipmentPlacement, e: React.MouseEvent) => {
    e.stopPropagation();
    if (wallDrawMode) return;
    if (cableMode !== 'off') {
      if (eq.kind !== cableMode || !eq.deviceRefId) {
        setBanner({
          tone: 'error',
          text: `Cable mode is ${cableMode.toUpperCase()}. Select a ${cableMode.toUpperCase()} device.`,
        });
        return;
      }
      if (!cableSourceId) {
        setCableSourceId(eq.deviceRefId);
        setBanner({
          tone: 'info',
          text: `Source selected: ${eq.label}. Now click the destination ${cableMode.toUpperCase()} device.`,
        });
      } else if (cableSourceId === eq.deviceRefId) {
        setCableSourceId(null);
        setBanner(null);
      } else {
        const res = onConnectDevices(cableMode, cableSourceId, eq.deviceRefId);
        if (res.ok) {
          setBanner({
            tone: 'ok',
            text: `Connected successfully via validated ${cableMode.toUpperCase()} link.`,
          });
        } else {
          setBanner({ tone: 'error', text: res.reason || 'Connection validation failed.' });
        }
        setCableSourceId(null);
      }
      return;
    }
    onSelectPlacement(eq.id);
    onSelectRoom(null);
    onSelectWall?.(null);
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

  const bridgeLinks = useMemo(
    () =>
      (project.crossSystemLinks || [])
        .map((lk) => {
          const s = eqByRef.get(lk.sourceDeviceId);
          const t = eqByRef.get(lk.targetDeviceId);
          if (!s || !t) return null;
          const sPow =
            lk.sourceKind === 'network'
              ? project.networkTopology.devices.find((d) => d.id === lk.sourceDeviceId)?.powerOn !== false
              : project.cctvTopology.devices.find((d) => d.id === lk.sourceDeviceId)?.powerOn !== false;
          const tPow =
            lk.targetKind === 'network'
              ? project.networkTopology.devices.find((d) => d.id === lk.targetDeviceId)?.powerOn !== false
              : project.cctvTopology.devices.find((d) => d.id === lk.targetDeviceId)?.powerOn !== false;
          return { id: lk.id, s, t, isUp: sPow && tPow, cableType: lk.cableType };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [eqByRef, project.cctvTopology.devices, project.crossSystemLinks, project.networkTopology.devices]
  );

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
    for (const lk of project.crossSystemLinks || []) {
      const sIn = eqByRef.has(lk.sourceDeviceId);
      const tIn = eqByRef.has(lk.targetDeviceId);
      if (sIn && !tIn) counts[lk.sourceDeviceId] = (counts[lk.sourceDeviceId] || 0) + 1;
      if (tIn && !sIn) counts[lk.targetDeviceId] = (counts[lk.targetDeviceId] || 0) + 1;
    }
    return counts;
  }, [eqByRef, project.cctvTopology.connections, project.crossSystemLinks, project.networkTopology.connections]);

  const handleQuickAdd = (item: OfficeLibraryPaletteItem, customX?: number, customY?: number) => {
    const baseRoom = rooms[0];
    const rawX = customX ?? (baseRoom ? baseRoom.x + 80 : 120) + (equipment.length % 6) * 70;
    const rawY = customY ?? (baseRoom ? baseRoom.y + 80 : 120) + Math.floor((equipment.length % 18) / 6) * 70;
    const clampedX = snap(Math.min(boundary.widthPx - 20, Math.max(20, rawX)));
    const clampedY = snap(Math.min(boundary.heightPx - 20, Math.max(20, rawY)));
    onAddDevice(item.kind, item.type, clampedX, clampedY, item.defaultLabel);
    setBanner({
      tone: 'ok',
      text: `Placed ${item.label} at (${(clampedX / ppm).toFixed(1)}m, ${(clampedY / ppm).toFixed(1)}m) — shared across all views.`,
    });
  };

  // Ruler ticks (every 2m or 5m depending on size)
  const tickStepM = boundary.widthMeters > 40 ? 5 : boundary.widthMeters > 20 ? 2 : 1;
  const xTicks = useMemo(() => {
    const out: number[] = [];
    for (let m = 0; m <= boundary.widthMeters; m += tickStepM) out.push(m);
    if (out[out.length - 1] !== boundary.widthMeters) out.push(boundary.widthMeters);
    return out;
  }, [boundary.widthMeters, tickStepM]);

  const yStepM = boundary.heightMeters > 30 ? 5 : boundary.heightMeters > 16 ? 2 : 1;
  const yTicks = useMemo(() => {
    const out: number[] = [];
    for (let m = 0; m <= boundary.heightMeters; m += yStepM) out.push(m);
    if (out[out.length - 1] !== boundary.heightMeters) out.push(boundary.heightMeters);
    return out;
  }, [boundary.heightMeters, yStepM]);

  const dispW = deptResizePreview ? deptResizePreview.wPx : boundary.widthPx;
  const dispH = deptResizePreview ? deptResizePreview.hPx : boundary.heightPx;
  const dispWM = dispW / ppm;
  const dispHM = dispH / ppm;

  const isLayoutMode = !unifiedMode && mode === 'department' && deptSubView === 'layout';
  const isNetworkFocus = !unifiedMode && mode === 'department' && deptSubView === 'network';
  const isCctvFocus = !unifiedMode && mode === 'department' && deptSubView === 'cctv';

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--nl-bg-app)] overflow-hidden">
      {/* Workspace Header & Sub-View Switcher */}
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
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xs sm:text-sm font-bold text-[var(--nl-text-primary)] truncate">
                {mode === 'server-room' ? project.serverRoom?.name || 'Central Server Room' : department?.name}
              </h2>
              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-[10px] font-mono font-bold text-sky-400 whitespace-nowrap">
                {formatDeptMeasure(boundary.widthMeters, boundary.unit)} × {formatDeptMeasure(boundary.heightMeters, boundary.unit)} ({formatDeptArea(boundary.widthMeters, boundary.heightMeters, boundary.unit)})
              </span>
            </div>
            <div className="text-[10px] font-mono text-[var(--nl-text-muted)] truncate">
              {mode === 'server-room'
                ? `${project.infrastructureMode || 'centralized'} Core • ${project.cctvArchitecture || 'centralized'} CCTV`
                : `VLAN ${department?.vlanId} • ${department?.subnet} • GW ${department?.gateway} • ${walls.length} walls • ${rooms.length} rooms`}
            </div>
          </div>
        </div>

        {/* Department Layout | Network | CCTV Shared Sub-View Tabs (hidden in unified & layoutOnly modes) */}
        {!unifiedMode && !layoutOnly && mode === 'department' && onChangeDeptSubView && (
          <div className="flex items-center gap-0.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] p-0.5 shrink-0">
            {(
              [
                { id: 'layout', label: 'Layout', icon: Layers, activeCls: 'bg-amber-600 text-white' },
                { id: 'network', label: 'Network', icon: Network, activeCls: 'bg-sky-600 text-white' },
                { id: 'cctv', label: 'CCTV', icon: Camera, activeCls: 'bg-teal-600 text-white' },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeDeptSubView(t.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold flex items-center gap-1 transition-colors ${
                    deptSubView === t.id
                      ? t.activeCls
                      : 'text-[var(--nl-text-secondary)] hover:text-[var(--nl-text-primary)]'
                  }`}
                >
                  <Icon className="w-3 h-3" /> {t.label}
                </button>
              );
            })}
          </div>
        )}
        {layoutOnly && onOpenIntegratedSimulator && (
          <button
            type="button"
            onClick={onOpenIntegratedSimulator}
            className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold flex items-center gap-1.5 shrink-0"
          >
            <Network className="w-3.5 h-3.5" /> Open Integrated Simulator
          </button>
        )}

        {/* Canvas Controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {mode === 'department' && onAddWall && (
            <button
              type="button"
              onClick={() => {
                const next = !wallDrawMode;
                setWallDrawMode(next);
                setWallDraftStart(null);
                setWallDraftEnd(null);
                if (next) {
                  setCableMode('off');
                  setCableSourceId(null);
                  setBanner({
                    tone: 'info',
                    text: 'Wall Tool: Click start & end points inside the department boundary (hold Shift for straight H/V wall).',
                  });
                } else {
                  setBanner(null);
                }
              }}
              className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 border ${
                wallDrawMode
                  ? 'bg-amber-600 text-white border-amber-500'
                  : 'bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)] border-[var(--nl-border)] hover:border-amber-500'
              }`}
            >
              <Ruler className="w-3 h-3" /> Draw Wall
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const next = cableMode === 'network' ? 'off' : 'network';
              setCableMode(next);
              setCableSourceId(null);
              setWallDrawMode(false);
              setBanner(
                next === 'network'
                  ? { tone: 'info', text: 'Network Cable Mode: click source then destination network device.' }
                  : null
              );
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
              setWallDrawMode(false);
              setBanner(
                next === 'cctv'
                  ? { tone: 'info', text: 'CCTV Cable Mode: click camera/PoE/NVR source then destination.' }
                  : null
              );
            }}
            className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 border ${
              cableMode === 'cctv'
                ? 'bg-teal-600 text-white border-teal-500'
                : 'bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)] border-[var(--nl-border)] hover:border-teal-500'
            }`}
          >
            <Camera className="w-3 h-3" /> Link CCTV
          </button>
          {onOpenCrossConnect && (
            <button
              type="button"
              onClick={onOpenCrossConnect}
              title="Connect any compatible devices across departments, floors, or CCTV ↔ Network"
              className="px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 border border-purple-500/50 bg-purple-500/15 text-purple-300 hover:bg-purple-500/25"
            >
              <Cable className="w-3 h-3" /> Cross-Link
            </button>
          )}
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
            onClick={() => setShowRulers((v) => !v)}
            title="Toggle Measurement Rulers"
            className={`px-2 py-1 rounded text-[11px] border flex items-center gap-1 ${
              showRulers
                ? 'bg-amber-500/15 border-amber-500/50 text-amber-400 font-semibold'
                : 'border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[var(--nl-text-secondary)]'
            }`}
          >
            <Ruler className="w-3 h-3" /> Rulers
          </button>
          <button
            type="button"
            onClick={() => setSnapToGrid((v) => !v)}
            title="Toggle 0.5m (20px) Snap-to-Grid"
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
              className="px-2 py-1 rounded text-[11px] border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[var(--nl-text-primary)] max-w-[130px]"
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
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.45, +(z - 0.15).toFixed(2)))}
              className="p-1 hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-secondary)]"
              title="Zoom out"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <span className="px-1.5 text-[10px] font-mono text-[var(--nl-text-muted)]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
              className="p-1 hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-secondary)]"
              title="Zoom in"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="p-1 hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-secondary)]"
              title="Fit to department boundary"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Categorized Drag-and-Drop Layout Toolbar (Builder shows Walls & Room only; Simulator handles devices) */}
      <div className="px-3 py-1.5 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)]/60 flex items-center gap-2 overflow-x-auto shrink-0">
        <div className="flex items-center rounded-md border border-[var(--nl-border)] bg-[var(--nl-bg-app)] p-0.5 shrink-0">
          {(layoutOnly
            ? ([
                ['wall', 'Walls'],
                ['room', 'Room'],
              ] as Array<[typeof paletteTab, string]>)
            : ([
                ['wall', 'Walls'],
                ['room', 'Room'],
                ['end-user', 'End User'],
                ['network', 'Network'],
                ['server', 'Servers'],
                ['infra', 'Infra'],
                ['cameras', 'Cameras'],
                ['recording', 'Recording'],
                ['cctv-net', 'CCTV Net'],
                ['cctv-other', 'Other'],
              ] as Array<[typeof paletteTab, string]>)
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

        {layoutOnly && paletteTab !== 'wall' && paletteTab !== 'room' && (
          <span className="text-[11px] text-[var(--nl-text-muted)] whitespace-nowrap">
            Use <strong>Walls</strong> or <strong>Room</strong> here — add Network &amp; CCTV devices inside the{' '}
            <button
              type="button"
              onClick={onOpenIntegratedSimulator}
              className="text-sky-400 font-semibold underline"
            >
              Integrated Simulator
            </button>
            .
          </span>
        )}

        <div className="flex items-center gap-1.5 flex-nowrap">
          {paletteTab === 'wall' && (
            <div className="flex items-center gap-1.5">
              {(['partition', 'exterior', 'glass'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setWallKind(k);
                    setWallDrawMode(true);
                    setWallDraftStart(null);
                    setWallDraftEnd(null);
                    setBanner({
                      tone: 'info',
                      text: `Drawing ${k} wall — click start & end point inside the ${formatDeptMeasure(boundary.widthMeters, boundary.unit)} × ${formatDeptMeasure(boundary.heightMeters, boundary.unit)} boundary.`,
                    });
                  }}
                  className={`px-2.5 py-1 rounded border text-[10px] font-semibold capitalize whitespace-nowrap ${
                    wallDrawMode && wallKind === k
                      ? 'bg-amber-600 text-white border-amber-500'
                      : 'border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-[var(--nl-text-primary)] hover:border-amber-500'
                  }`}
                >
                  + {k} Wall
                </button>
              ))}
              {selectedWallId && onDeleteWall && (
                <button
                  type="button"
                  onClick={() => onDeleteWall(selectedWallId)}
                  className="px-2 py-1 rounded border border-red-500/50 bg-red-500/10 text-red-400 text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap"
                >
                  <Trash2 className="w-3 h-3" /> Delete Selected Wall
                </button>
              )}
            </div>
          )}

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

          {paletteTab !== 'room' &&
            paletteTab !== 'wall' &&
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
                    item.kind === 'cctv'
                      ? 'text-teal-400'
                      : item.kind === 'infra'
                      ? 'text-amber-400'
                      : 'text-sky-400'
                  }`}
                />
                {item.label}
              </button>
            ))}
        </div>
      </div>

      {/* Out-of-bounds warning banner (never deletes objects!) */}
      {outOfBounds && outOfBounds.totalCount > 0 && (
        <div className="px-3 py-1.5 bg-amber-500/15 border-b border-amber-500/40 text-amber-300 text-[11px] flex items-center gap-2 shrink-0">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            <strong>Boundary Warning:</strong>{' '}
            {outOfBounds.rooms.length} room(s), {outOfBounds.walls.length} wall(s), and{' '}
            {outOfBounds.devices.length} device(s) sit outside the{' '}
            {formatDeptMeasure(boundary.widthMeters, boundary.unit)} ×{' '}
            {formatDeptMeasure(boundary.heightMeters, boundary.unit)} boundary. Nothing was deleted — enlarge the department or reposition them inside.
          </span>
        </div>
      )}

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

      {/* Main Interactive Shared-Coordinate SVG Floor Plan Canvas */}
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
            const pt = toDeptCoords(e.clientX, e.clientY);
            handleQuickAdd(item, pt.x, pt.y);
          } catch {
            // ignore malformed drag payloads
          }
        }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${viewBoxW} ${viewBoxH}`}
          className="w-full h-full select-none touch-none"
          style={{ cursor: wallDrawMode || cableMode !== 'off' ? 'crosshair' : 'grab' }}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <defs>
            <pattern id="dept-minor-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148,163,184,0.11)" strokeWidth="0.6" />
            </pattern>
            <pattern id="dept-major-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <rect width="40" height="40" fill="url(#dept-minor-grid)" />
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="0.9" />
            </pattern>
          </defs>

          <g transform={`scale(${zoom}) translate(${pan.x}, ${pan.y})`}>
            {/* Shared Department Origin Frame (0,0 = top-left inside department boundary) */}
            <g transform={`translate(${RULER_PAD_X}, ${RULER_PAD_Y})`}>
              {/* Workspace outer background */}
              <rect
                x={-RULER_PAD_X}
                y={-RULER_PAD_Y}
                width={viewBoxW + 800}
                height={viewBoxH + 800}
                fill="transparent"
              />

              {/* Department Floor Slab Fill + 1m/0.5m Grid */}
              <rect
                x={0}
                y={0}
                width={dispW}
                height={dispH}
                fill="rgba(15,23,42,0.28)"
              />
              <rect x={0} y={0} width={dispW} height={dispH} fill="url(#dept-major-grid)" />

              {/* Top & Left Measurement Rulers */}
              {showRulers && (
                <g pointerEvents="none">
                  {/* Top horizontal width arrow + ticks */}
                  <line x1={0} y1={-22} x2={dispW} y2={-22} stroke="#38bdf8" strokeWidth={1.2} />
                  <polygon points={`0,-22 7,-25 7,-19`} fill="#38bdf8" />
                  <polygon points={`${dispW},-22 ${dispW - 7},-25 ${dispW - 7},-19`} fill="#38bdf8" />
                  <rect
                    x={dispW / 2 - 58}
                    y={-34}
                    width={116}
                    height={18}
                    rx={4}
                    fill="#0f172a"
                    stroke="#38bdf8"
                    strokeWidth={1}
                  />
                  <text
                    x={dispW / 2}
                    y={-22}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10"
                    fontWeight="700"
                    fill="#38bdf8"
                    fontFamily="monospace"
                  >
                    {formatDeptMeasure(dispWM, boundary.unit)}
                  </text>
                  {xTicks.map((m) => (
                    <g key={`xt-${m}`} transform={`translate(${m * ppm}, 0)`}>
                      <line y1={-6} y2={0} stroke="rgba(148,163,184,0.7)" strokeWidth={1} />
                      <text y={-8} textAnchor="middle" fontSize="8" fill="rgba(148,163,184,0.85)" fontFamily="monospace">
                        {boundary.unit === 'ft' ? `${Math.round(m * 3.28084)}'` : `${m}m`}
                      </text>
                    </g>
                  ))}

                  {/* Left vertical height arrow + ticks */}
                  <line x1={-26} y1={0} x2={-26} y2={dispH} stroke="#38bdf8" strokeWidth={1.2} />
                  <polygon points={`-26,0 -29,7 -23,7`} fill="#38bdf8" />
                  <polygon points={`-26,${dispH} -29,${dispH - 7} -23,${dispH - 7}`} fill="#38bdf8" />
                  <text
                    x={-36}
                    y={dispH / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10"
                    fontWeight="700"
                    fill="#38bdf8"
                    fontFamily="monospace"
                    transform={`rotate(-90 -36 ${dispH / 2})`}
                  >
                    {formatDeptMeasure(dispHM, boundary.unit)}
                  </text>
                  {yTicks.map((m) => (
                    <g key={`yt-${m}`} transform={`translate(0, ${m * ppm})`}>
                      <line x1={-6} x2={0} stroke="rgba(148,163,184,0.7)" strokeWidth={1} />
                      <text
                        x={-8}
                        y={2}
                        textAnchor="end"
                        fontSize="8"
                        fill="rgba(148,163,184,0.85)"
                        fontFamily="monospace"
                      >
                        {boundary.unit === 'ft' ? `${Math.round(m * 3.28084)}'` : `${m}m`}
                      </text>
                    </g>
                  ))}
                </g>
              )}

              {/* Rooms Layer (Always visible across Layout, Network & CCTV) */}
              {rooms.map((rm) => {
                const isSelected = rm.id === selectedRoomId;
                const isUncovered = coverage.uncoveredRooms.some((u) => u.id === rm.id);
                const isOutside = Boolean(outOfBounds?.rooms.some((r) => r.id === rm.id));
                const isDimmed = Boolean(focusedRoom && focusedRoom.id !== rm.id);
                return (
                  <g
                    key={rm.id}
                    opacity={isDimmed ? 0.2 : isLayoutMode ? 1 : 0.72}
                    onPointerDown={(e) => {
                      if (wallDrawMode) return;
                      e.stopPropagation();
                      const pt = toDeptCoords(e.clientX, e.clientY);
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
                      onSelectWall?.(null);
                    }}
                    style={{ cursor: wallDrawMode ? 'crosshair' : 'move' }}
                  >
                    <rect
                      x={rm.x}
                      y={rm.y}
                      width={rm.width}
                      height={rm.height}
                      rx={4}
                      fill={`${rm.color}${isLayoutMode ? '22' : '10'}`}
                      stroke={isOutside ? '#ef4444' : isSelected ? '#38bdf8' : rm.color}
                      strokeWidth={isSelected ? 3 : isOutside ? 2.5 : 1.8}
                      strokeDasharray={isOutside ? '6 3' : isUncovered && showFov && isCctvFocus ? '6 3' : undefined}
                    />
                    {/* Room Openings (Doors / Windows) */}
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
                    <text x={rm.x + 10} y={rm.y + 18} fontSize="11" fontWeight="700" fill={rm.color}>
                      {rm.name}
                    </text>
                    <text
                      x={rm.x + 10}
                      y={rm.y + 31}
                      fontSize="8.5"
                      fontFamily="monospace"
                      fill="rgba(148,163,184,0.85)"
                    >
                      {formatDeptMeasure(rm.width / ppm, boundary.unit)} × {formatDeptMeasure(rm.height / ppm, boundary.unit)}
                    </text>
                    {isOutside && (
                      <text x={rm.x + rm.width - 8} y={rm.y + 16} fontSize="9" textAnchor="end" fill="#ef4444" fontWeight="700">
                        Out of Bounds
                      </text>
                    )}
                    {!isOutside && isUncovered && showFov && (isCctvFocus || isLayoutMode) && (
                      <text x={rm.x + rm.width - 8} y={rm.y + 16} fontSize="9" textAnchor="end" fill="#f59e0b">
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
                          const pt = toDeptCoords(e.clientX, e.clientY);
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

              {/* Interactive Shared Interior Walls Layer (Visible in Layout, Network & CCTV) */}
              {walls.map((w) => {
                const isSelected = w.id === selectedWallId;
                const lenPx = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
                const strokeColor =
                  w.kind === 'glass' ? '#38bdf8' : w.kind === 'exterior' ? '#e2e8f0' : '#94a3b8';
                const strokeW = Math.max(4, Math.round((w.thicknessMeters || 0.15) * ppm));
                const midX = (w.x1 + w.x2) / 2;
                const midY = (w.y1 + w.y2) / 2;
                const ux = lenPx > 0 ? (w.x2 - w.x1) / lenPx : 1;
                const uy = lenPx > 0 ? (w.y2 - w.y1) / lenPx : 0;
                return (
                  <g
                    key={w.id}
                    opacity={isLayoutMode ? 1 : 0.78}
                    style={{ cursor: wallDrawMode ? 'crosshair' : 'move' }}
                    onPointerDown={(e) => {
                      if (wallDrawMode) return;
                      e.stopPropagation();
                      const pt = toDeptCoords(e.clientX, e.clientY);
                      onSelectWall?.(w.id);
                      onSelectRoom(null);
                      onSelectPlacement(null);
                      dragRef.current = {
                        type: 'wall-move',
                        id: w.id,
                        startX: pt.x,
                        startY: pt.y,
                        origX: w.x1,
                        origY: w.y1,
                        origX2: w.x2,
                        origY2: w.y2,
                      };
                    }}
                  >
                    {/* Wide hit target */}
                    <line
                      x1={w.x1}
                      y1={w.y1}
                      x2={w.x2}
                      y2={w.y2}
                      stroke="transparent"
                      strokeWidth={Math.max(14, strokeW + 8)}
                      strokeLinecap="round"
                    />
                    <line
                      x1={w.x1}
                      y1={w.y1}
                      x2={w.x2}
                      y2={w.y2}
                      stroke={isSelected ? '#f59e0b' : strokeColor}
                      strokeWidth={strokeW}
                      strokeLinecap="square"
                      strokeDasharray={w.kind === 'glass' ? '8 4' : undefined}
                    />
                    {/* Openings on Wall */}
                    {w.openings.map((op) => {
                      const ox = w.x1 + (w.x2 - w.x1) * op.offsetRatio;
                      const oy = w.y1 + (w.y2 - w.y1) * op.offsetRatio;
                      const half = (op.widthMeters * ppm) / 2;
                      return (
                        <line
                          key={op.id}
                          x1={ox - ux * half}
                          y1={oy - uy * half}
                          x2={ox + ux * half}
                          y2={oy + uy * half}
                          stroke={op.kind === 'door' ? '#f59e0b' : '#0ea5e9'}
                          strokeWidth={strokeW + 2}
                        />
                      );
                    })}
                    {(isSelected || isLayoutMode) && lenPx >= 40 && (
                      <text
                        x={midX}
                        y={midY - 8}
                        textAnchor="middle"
                        fontSize="8.5"
                        fontFamily="monospace"
                        fill={isSelected ? '#fbbf24' : 'rgba(226,232,240,0.85)'}
                        pointerEvents="none"
                      >
                        {w.label ? `${w.label} · ` : ''}{formatDeptMeasure(lenPx / ppm, boundary.unit)}
                      </text>
                    )}
                    {isSelected && onUpdateWall && (
                      <>
                        <circle
                          cx={w.x1}
                          cy={w.y1}
                          r={6}
                          fill="#f59e0b"
                          stroke="#0f172a"
                          strokeWidth={1.5}
                          style={{ cursor: 'pointer' }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            dragRef.current = { type: 'wall-p1', id: w.id, startX: w.x1, startY: w.y1, origX: w.x1, origY: w.y1 };
                          }}
                        />
                        <circle
                          cx={w.x2}
                          cy={w.y2}
                          r={6}
                          fill="#f59e0b"
                          stroke="#0f172a"
                          strokeWidth={1.5}
                          style={{ cursor: 'pointer' }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            dragRef.current = { type: 'wall-p2', id: w.id, startX: w.x2, startY: w.y2, origX: w.x2, origY: w.y2 };
                          }}
                        />
                      </>
                    )}
                  </g>
                );
              })}

              {/* Live Wall Drawing Preview */}
              {wallDrawMode && wallDraftStart && wallDraftEnd && (
                <g pointerEvents="none">
                  <line
                    x1={wallDraftStart.x}
                    y1={wallDraftStart.y}
                    x2={wallDraftEnd.x}
                    y2={wallDraftEnd.y}
                    stroke="#f59e0b"
                    strokeWidth={6}
                    strokeDasharray="6 4"
                  />
                  <text
                    x={(wallDraftStart.x + wallDraftEnd.x) / 2}
                    y={(wallDraftStart.y + wallDraftEnd.y) / 2 - 12}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="monospace"
                    fill="#fbbf24"
                  >
                    {formatDeptMeasure(
                      Math.hypot(wallDraftEnd.x - wallDraftStart.x, wallDraftEnd.y - wallDraftStart.y) / ppm,
                      boundary.unit
                    )}
                  </text>
                </g>
              )}

              {/* Camera FOV Cones Layer */}
              {showFov &&
                !isNetworkFocus &&
                equipment
                  .filter((e) => e.kind === 'cctv' && typeof e.cameraAngleDeg === 'number')
                  .map((cam) => {
                    const radPx = (cam.rangeMeters || 10) * ppm;
                    const d = buildCameraFovPath(
                      cam.x,
                      cam.y,
                      cam.cameraAngleDeg || 0,
                      cam.fovDeg || 82,
                      radPx
                    );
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
                !isCctvFocus &&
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
                    opacity={isLayoutMode ? 0.35 : 0.9}
                    pointerEvents="none"
                  />
                ))}
              {showLinks &&
                !isNetworkFocus &&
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
                    opacity={isLayoutMode ? 0.35 : 0.9}
                    pointerEvents="none"
                  />
                ))}
              {showLinks &&
                bridgeLinks.map((lk) => (
                  <line
                    key={`brg-${lk.id}`}
                    x1={lk.s.x}
                    y1={lk.s.y}
                    x2={lk.t.x}
                    y2={lk.t.y}
                    stroke={lk.isUp ? '#a855f7' : '#ef4444'}
                    strokeWidth={lk.cableType === 'fiber' ? 3 : 2.4}
                    strokeDasharray="7 3"
                    opacity={0.95}
                    pointerEvents="none"
                  />
                ))}

              {/* Outer Shared Department Boundary Frame (Always clearly drawn on top of grids) */}
              <rect
                x={0}
                y={0}
                width={dispW}
                height={dispH}
                fill="none"
                stroke={deptResizePreview ? '#f59e0b' : '#38bdf8'}
                strokeWidth={3.5}
                pointerEvents="none"
              />
              {/* Boundary Corner Markers */}
              {[
                [0, 0],
                [dispW, 0],
                [0, dispH],
              ].map(([cx, cy], idx) => (
                <rect
                  key={`corner-${idx}`}
                  x={cx - 4}
                  y={cy - 4}
                  width={8}
                  height={8}
                  fill="#38bdf8"
                  pointerEvents="none"
                />
              ))}
              {/* Bottom-Right Department Resize Handle */}
              {mode === 'department' && onRequestResizeDepartment ? (
                <g
                  style={{ cursor: 'nwse-resize' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const pt = toDeptCoords(e.clientX, e.clientY);
                    dragRef.current = {
                      type: 'resize-dept',
                      startX: pt.x,
                      startY: pt.y,
                      origX: boundary.widthPx,
                      origY: boundary.heightPx,
                    };
                  }}
                >
                  <rect
                    x={dispW - 9}
                    y={dispH - 9}
                    width={18}
                    height={18}
                    rx={3}
                    fill="#38bdf8"
                    stroke="#0f172a"
                    strokeWidth={2}
                  />
                  <line x1={dispW - 4} y1={dispH + 4} x2={dispW + 4} y2={dispH - 4} stroke="#0f172a" strokeWidth={1.5} />
                </g>
              ) : (
                <rect x={dispW - 4} y={dispH - 4} width={8} height={8} fill="#38bdf8" pointerEvents="none" />
              )}

              {/* Equipment Nodes Layer */}
              {equipment.map((eq) => {
                const palette = NODE_COLORS[eq.kind];
                const isSelected = eq.id === selectedPlacementId;
                const isCableSrc = eq.deviceRefId && eq.deviceRefId === cableSourceId;
                const extCount = eq.deviceRefId ? externalLinkCounts[eq.deviceRefId] || 0 : 0;
                const camDiag =
                  eq.kind === 'cctv' && eq.deviceRefId
                    ? cctvDiag?.cameraDiagnostics[eq.deviceRefId]
                    : undefined;
                const isOfflineCam = camDiag && !camDiag.online;
                const isOutOfBounds = Boolean(outOfBounds?.devices.some((d) => d.id === eq.id));
                const isEqDimmed =
                  Boolean(focusedRoom && !isEqInRoom(eq, focusedRoom)) ||
                  (isNetworkFocus && eq.kind === 'cctv') ||
                  (isCctvFocus && eq.kind === 'network') ||
                  (isLayoutMode && !isSelected);

                return (
                  <g
                    key={eq.id}
                    opacity={isEqDimmed ? (isLayoutMode ? 0.65 : 0.25) : 1}
                    transform={`translate(${eq.x}, ${eq.y})`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (cableMode !== 'off' || wallDrawMode) return;
                      const pt = toDeptCoords(e.clientX, e.clientY);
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
                    style={{ cursor: cableMode !== 'off' || wallDrawMode ? 'crosshair' : 'pointer' }}
                  >
                    {isOutOfBounds && (
                      <circle r={26} fill="none" stroke="#ef4444" strokeWidth={2} strokeDasharray="3 2" />
                    )}
                    {(isSelected || isCableSrc) && (
                      <circle
                        r={24}
                        fill="none"
                        stroke={isCableSrc ? '#f59e0b' : '#38bdf8'}
                        strokeWidth={2.5}
                        strokeDasharray="4 2"
                      />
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
          </g>
        </svg>

        {/* Bottom Legend Overlay */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="px-2.5 py-1 rounded-lg bg-[var(--nl-bg-surface)]/90 border border-[var(--nl-border)] text-[10px] text-[var(--nl-text-secondary)] flex items-center gap-3 backdrop-blur-xs">
            <span className="flex items-center gap-1">
              <Move className="w-3 h-3" /> Shared origin (0,0) · {formatDeptMeasure(boundary.widthMeters, boundary.unit)} × {formatDeptMeasure(boundary.heightMeters, boundary.unit)}
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-1 bg-slate-400 inline-block" /> Wall
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-1 bg-amber-500 inline-block" /> Door
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-1 bg-sky-400 inline-block" /> Window
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-500" /> Network
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-teal-500" /> CCTV (SIM)
            </span>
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
