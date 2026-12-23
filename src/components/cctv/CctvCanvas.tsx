import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Cable,
  Copy,
  Files,
  Maximize2,
  Pencil,
  Power,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { CCTV_CABLE_TYPES } from '../../models/cctvCatalog';
import { getSuggestedCctvCable, validateCctvConnection } from '../../engine/cctvEngine';
import { buildCameraFovPath } from '../../engine/officeEngine';
import type { LanguageCode } from '../../types/academy';
import type { OfficeSimulatorContext } from '../../types/itWorld';
import type {
  CctvCableType,
  CctvConnection,
  CctvDevice,
  CctvDeviceType,
  CctvPort,
  CctvSystemDiagnostics,
} from '../../types/cctv';
import { DepartmentFloorPlanLayer } from '../itworld/office/DepartmentFloorPlanLayer';
import { CctvDeviceIcon } from './CctvDeviceIcon';

export type CctvTool = 'select' | 'pan' | 'connect';

interface CctvCanvasProps {
  devices: CctvDevice[];
  connections: CctvConnection[];
  diagnostics: CctvSystemDiagnostics;
  selectedDeviceId: string | null;
  activeTool: CctvTool;
  activeCableType: CctvCableType;
  gridSnap: boolean;
  zoom: number;
  pan: { x: number; y: number };
  readOnly?: boolean;
  lang?: LanguageCode;
  highlightedDeviceId?: string | null;
  canPaste?: boolean;
  officeFloorPlan?: OfficeSimulatorContext | null;
  showFloorPlanRulers?: boolean;
  showFovOverlay?: boolean;
  onZoomChange: (zoom: number) => void;
  onPanChange: (pan: { x: number; y: number }) => void;
  onFitToScreen: () => void;
  onToggleGridSnap: () => void;
  onSelectDevice: (id: string | null) => void;
  onMoveDevice: (id: string, x: number, y: number) => void;
  onMoveCommit: () => void;
  onRenameDevice: (id: string, name: string) => void;
  onTogglePower: (id: string) => void;
  onCopyDevice: (id: string) => void;
  onDuplicateDevice: (id: string) => void;
  onPasteAt: (x: number, y: number) => void;
  onDeleteDevice: (id: string) => void;
  onDropNewDevice: (type: CctvDeviceType, x: number, y: number) => void;
  onConnectPorts: (
    srcDevId: string,
    srcPortId: string,
    dstDevId: string,
    dstPortId: string,
    cableType: CctvCableType
  ) => void;
  onDeleteConnection: (connectionId: string) => void;
  onValidationError: (msg: string) => void;
  onSwitchToConnect: () => void;
}

const NODE_W = 132;
const NODE_H = 88;
const GRID = 20;

export const CctvCanvas: React.FC<CctvCanvasProps> = ({
  devices,
  connections,
  diagnostics,
  selectedDeviceId,
  activeTool,
  activeCableType,
  gridSnap,
  zoom,
  pan,
  readOnly = false,
  lang = 'en',
  highlightedDeviceId = null,
  canPaste = false,
  officeFloorPlan = null,
  showFloorPlanRulers = true,
  showFovOverlay = true,
  onZoomChange,
  onPanChange,
  onFitToScreen,
  onToggleGridSnap,
  onSelectDevice,
  onMoveDevice,
  onMoveCommit,
  onRenameDevice,
  onTogglePower,
  onCopyDevice,
  onDuplicateDevice,
  onPasteAt,
  onDeleteDevice,
  onDropNewDevice,
  onConnectPorts,
  onDeleteConnection,
  onValidationError,
  onSwitchToConnect,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [draggingDevice, setDraggingDevice] = useState<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const [panning, setPanning] = useState<{
    startClientX: number;
    startClientY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  const [pendingConnectSrc, setPendingConnectSrc] = useState<{
    device: CctvDevice;
    port: CctvPort;
  } | null>(null);
  const [portPicker, setPortPicker] = useState<{
    device: CctvDevice;
    x: number;
    y: number;
  } | null>(null);

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    worldX: number;
    worldY: number;
    device: CctvDevice | null;
  } | null>(null);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const usedPortIds = useMemo(() => {
    const s = new Set<string>();
    for (const c of connections) {
      s.add(c.sourcePortId);
      s.add(c.targetPortId);
    }
    return s;
  }, [connections]);

  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
        setPortPicker(null);
        setPendingConnectSrc(null);
      }
    };
    window.addEventListener('click', closeMenu);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (activeTool !== 'connect') {
      setPendingConnectSrc(null);
      setPortPicker(null);
    }
  }, [activeTool]);

  const toWorld = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 100, y: 100 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const snap = (v: number) => (gridSnap ? Math.round(v / GRID) * GRID : Math.round(v));

  const handleMouseMove = (e: React.MouseEvent) => {
    if (draggingDevice) {
      const dx = (e.clientX - draggingDevice.startX) / zoom;
      const dy = (e.clientY - draggingDevice.startY) / zoom;
      const moved = Math.abs(dx) > 2 || Math.abs(dy) > 2;
      onMoveDevice(
        draggingDevice.id,
        snap(draggingDevice.origX + dx),
        snap(draggingDevice.origY + dy)
      );
      if (moved && !draggingDevice.moved) {
        setDraggingDevice({ ...draggingDevice, moved: true });
      }
      return;
    }
    if (panning) {
      onPanChange({
        x: panning.origPanX + (e.clientX - panning.startClientX),
        y: panning.origPanY + (e.clientY - panning.startClientY),
      });
    }
  };

  const handleMouseUp = () => {
    if (draggingDevice) {
      if (draggingDevice.moved) onMoveCommit();
      setDraggingDevice(null);
    }
    if (panning) setPanning(null);
  };

  const handleChoosePort = (device: CctvDevice, port: CctvPort) => {
    setPortPicker(null);
    if (!pendingConnectSrc) {
      setPendingConnectSrc({ device, port });
      return;
    }
    const suggested =
      getSuggestedCctvCable(pendingConnectSrc.port, port) || activeCableType;
    const cableToUse =
      validateCctvConnection(
        pendingConnectSrc.device,
        pendingConnectSrc.port,
        device,
        port,
        activeCableType,
        connections
      ).valid
        ? activeCableType
        : suggested;

    const check = validateCctvConnection(
      pendingConnectSrc.device,
      pendingConnectSrc.port,
      device,
      port,
      cableToUse,
      connections
    );
    if (!check.valid) {
      onValidationError(check.reason || 'Incompatible CCTV ports');
      setPendingConnectSrc(null);
      return;
    }
    onConnectPorts(
      pendingConnectSrc.device.id,
      pendingConnectSrc.port.id,
      device.id,
      port.id,
      cableToUse
    );
    setPendingConnectSrc(null);
  };

  const getCableColor = (type: CctvCableType) =>
    CCTV_CABLE_TYPES.find((c) => c.id === type)?.color || '#10B981';

  return (
    <div
      ref={containerRef}
      className={`relative flex-1 overflow-hidden bg-[var(--nl-canvas-bg)] select-none ${
        activeTool === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
      }`}
      onMouseDown={(e) => {
        if (e.button === 1 || activeTool === 'pan') {
          setPortPicker(null);
          setPanning({
            startClientX: e.clientX,
            startClientY: e.clientY,
            origPanX: pan.x,
            origPanY: pan.y,
          });
          return;
        }
        if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasBg === 'true') {
          onSelectDevice(null);
          setPortPicker(null);
          setContextMenu(null);
          setPendingConnectSrc(null);
        }
      }}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onContextMenu={(e) => {
        e.preventDefault();
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;
        const w = toWorld(e.clientX, e.clientY);
        setContextMenu({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          worldX: snap(w.x),
          worldY: snap(w.y),
          device: null,
        });
      }}
      onDragOver={(e) => {
        if (readOnly) return;
        if (e.dataTransfer.types.includes('application/x-netlab-cctv-device')) {
          e.preventDefault();
        }
      }}
      onDrop={(e) => {
        if (readOnly) return;
        const type = e.dataTransfer.getData('application/x-netlab-cctv-device') as CctvDeviceType;
        if (!type) return;
        e.preventDefault();
        const w = toWorld(e.clientX, e.clientY);
        onDropNewDevice(type, snap(w.x - NODE_W / 2), snap(w.y - NODE_H / 2));
      }}
      onWheel={(e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const delta = e.deltaY > 0 ? -0.1 : 0.1;
          onZoomChange(Math.min(1.8, Math.max(0.45, Number((zoom + delta).toFixed(2)))));
        }
      }}
    >
      {/* Subtle Blueprint Dot/Grid Layer */}
      <div
        data-canvas-bg="true"
        className="absolute inset-0 pointer-events-auto"
        style={{
          backgroundImage:
            'radial-gradient(circle, rgba(148,163,184,0.2) 1px, transparent 1px)',
          backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      />

      {/* Connect banner */}
      {activeTool === 'connect' && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[92%] px-3.5 py-1.5 rounded-lg bg-[var(--nl-bg-surface)]/95 border border-sky-500/50 text-xs text-sky-900 dark:text-sky-200 shadow-lg flex items-center gap-2.5 flex-wrap"
        >
          <Cable className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>
            {pendingConnectSrc
              ? `Connecting from ${pendingConnectSrc.device.name} (${pendingConnectSrc.port.name}) — click destination device`
              : lang === 'si'
              ? 'රැහැන් සම්බන්ධ කිරීමට පළමු උපාංගය ක්ලික් කරන්න'
              : 'Click source CCTV device, choose a port, then click destination device'}
          </span>
          {pendingConnectSrc && (
            <button
              type="button"
              onClick={() => {
                setPendingConnectSrc(null);
                setPortPicker(null);
              }}
              className="px-2 py-0.5 rounded bg-amber-100 dark:bg-slate-800 hover:bg-amber-200 dark:hover:bg-slate-700 text-[11px] text-amber-900 dark:text-amber-300 font-medium"
            >
              Cancel (Esc)
            </button>
          )}
        </div>
      )}

      {/* World Transform Layer */}
      <div
        className="absolute top-0 left-0 origin-top-left pointer-events-none"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        {/* Optional Virtual Office Builder Department Floor Plan Layer (NEVER shown in standalone mode) */}
        {officeFloorPlan && (
          <DepartmentFloorPlanLayer
            context={officeFloorPlan}
            showRulers={showFloorPlanRulers}
          />
        )}

        {/* Camera FOV Coverage Cones (rendered ONLY when integrated with a department floor plan) */}
        {officeFloorPlan && showFovOverlay && (
          <svg
            className="overflow-visible pointer-events-none"
            width="1"
            height="1"
            style={{ position: 'absolute', left: 0, top: 0 }}
            aria-hidden="true"
          >
            {devices
              .filter((d) => d.category === 'cameras' && d.cameraConfig)
              .map((cam) => {
                const cfg = cam.cameraConfig!;
                const cx = cam.x + NODE_W / 2;
                const cy = cam.y + NODE_H / 2;
                const angleDeg = cfg.viewAngleDeg ?? cfg.ptzPanDeg ?? 35;
                const fovDeg = cfg.fovDeg ?? (cam.type === 'ptz-camera' ? 95 : 82);
                const rangeM =
                  cfg.viewDistanceM ??
                  (cam.type === 'outdoor-camera' || cam.type === 'ptz-camera' ? 18 : 11);
                const radiusPx = Math.max(48, Math.round(rangeM * officeFloorPlan.pixelsPerMeter * 0.65));
                const diag = diagnostics.cameraDiagnostics[cam.id];
                const isRec = Boolean(diag?.recording);
                const isOn = Boolean(diag?.online);
                const coneFill = isRec
                  ? 'rgba(20, 184, 166, 0.22)'
                  : isOn
                  ? 'rgba(56, 189, 248, 0.16)'
                  : 'rgba(245, 158, 11, 0.12)';
                const coneStroke = isRec ? '#14b8a6' : isOn ? '#38bdf8' : '#f59e0b';
                const rad = (angleDeg * Math.PI) / 180;
                return (
                  <g key={`fov-${cam.id}`}>
                    <path
                      d={buildCameraFovPath(cx, cy, angleDeg, fovDeg, radiusPx)}
                      fill={coneFill}
                      stroke={coneStroke}
                      strokeWidth={1.2}
                      strokeOpacity={0.7}
                      strokeDasharray={isOn ? undefined : '4 3'}
                    />
                    <line
                      x1={cx}
                      y1={cy}
                      x2={cx + Math.cos(rad) * radiusPx}
                      y2={cy + Math.sin(rad) * radiusPx}
                      stroke={coneStroke}
                      strokeWidth={1}
                      strokeOpacity={0.45}
                      strokeDasharray="3 3"
                    />
                  </g>
                );
              })}
          </svg>
        )}

        {/* SVG Connections */}
        <svg className="overflow-visible pointer-events-auto" width="1" height="1">
          {connections.map((conn) => {
            const src = devices.find((d) => d.id === conn.sourceDeviceId);
            const dst = devices.find((d) => d.id === conn.targetDeviceId);
            if (!src || !dst) return null;
            const x1 = src.x + NODE_W / 2;
            const y1 = src.y + NODE_H / 2;
            const x2 = dst.x + NODE_W / 2;
            const y2 = dst.y + NODE_H / 2;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            const st = diagnostics.connectionStates[conn.id];
            const color = getCableColor(conn.cableType);
            const isDown = st && !st.up;

            return (
              <g
                key={conn.id}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!readOnly && e.altKey) onDeleteConnection(conn.id);
                }}
              >
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isDown ? '#64748B' : color}
                  strokeWidth={conn.cableType === 'ethernet-poe' ? 3 : 2.3}
                  strokeDasharray={isDown ? '5 4' : undefined}
                />
                <rect
                  x={mx - 26}
                  y={my - 9}
                  width="52"
                  height="16"
                  rx="4"
                  fill="#0B1220"
                  stroke={isDown ? '#475569' : color}
                  strokeWidth="1"
                />
                <text
                  x={mx}
                  y={my + 2}
                  textAnchor="middle"
                  fill="#E2E8F0"
                  fontSize="8.5"
                  fontFamily="monospace"
                >
                  {conn.cableType === 'ethernet-poe'
                    ? 'PoE'
                    : conn.cableType === 'hdmi-vga'
                    ? 'HDMI'
                    : conn.cableType === 'sata-storage'
                    ? 'SATA'
                    : conn.cableType.toUpperCase()}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Device Nodes */}
        {devices.map((dev) => {
          const isSelected = selectedDeviceId === dev.id;
          const isHighlighted = highlightedDeviceId === dev.id;
          const camDiag = diagnostics.cameraDiagnostics[dev.id];
          const poe = diagnostics.switchPoeUsage[dev.id];
          const monSig = diagnostics.monitorSignals[dev.id];

          const isConnectSource = pendingConnectSrc?.device.id === dev.id;
          const hasCompatiblePort =
            Boolean(pendingConnectSrc && pendingConnectSrc.device.id !== dev.id) &&
            dev.ports.some((p) => {
              if (usedPortIds.has(p.id) || !pendingConnectSrc) return false;
              const sug = getSuggestedCctvCable(pendingConnectSrc.port, p);
              return Boolean(sug && validateCctvConnection(pendingConnectSrc.device, pendingConnectSrc.port, dev, p, sug, connections).valid);
            });

          return (
            <div
              key={dev.id}
              style={{ left: dev.x, top: dev.y, width: NODE_W, height: NODE_H }}
              onClick={(e) => {
                e.stopPropagation();
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                if (activeTool === 'pan' || e.button !== 0) return;
                onSelectDevice(dev.id);
                setContextMenu(null);
                if (activeTool === 'connect' && !readOnly) {
                  const freePorts = dev.ports.filter((p) => !usedPortIds.has(p.id));
                  if (freePorts.length === 0) {
                    onValidationError(`${dev.name} has no free ports available to connect.`);
                    setPortPicker(null);
                    return;
                  }
                  if (!pendingConnectSrc) {
                    if (freePorts.length === 1) {
                      handleChoosePort(dev, freePorts[0]);
                      return;
                    }
                    const rect = containerRef.current?.getBoundingClientRect();
                    if (rect) {
                      setPortPicker({
                        device: dev,
                        x: e.clientX - rect.left,
                        y: e.clientY - rect.top,
                      });
                    }
                    return;
                  }
                  // Selecting destination device while pendingConnectSrc is active
                  if (dev.id === pendingConnectSrc.device.id) {
                    setPendingConnectSrc(null);
                    setPortPicker(null);
                    return;
                  }
                  const compatibleFree = freePorts.filter((p) => {
                    const sug = getSuggestedCctvCable(pendingConnectSrc.port, p);
                    return Boolean(sug && validateCctvConnection(pendingConnectSrc.device, pendingConnectSrc.port, dev, p, sug, connections).valid);
                  });
                  if (compatibleFree.length === 0) {
                    onValidationError(
                      `${dev.name} has no compatible free port for ${pendingConnectSrc.device.name} (${pendingConnectSrc.port.name}: ${pendingConnectSrc.port.medium}). Check cable medium or free ports.`
                    );
                    setPendingConnectSrc(null);
                    setPortPicker(null);
                    return;
                  }
                  if (compatibleFree.length === 1) {
                    handleChoosePort(dev, compatibleFree[0]);
                    return;
                  }
                  const rect = containerRef.current?.getBoundingClientRect();
                  if (rect) {
                    setPortPicker({
                      device: dev,
                      x: e.clientX - rect.left,
                      y: e.clientY - rect.top,
                    });
                  }
                  return;
                }
                if (!readOnly) {
                  setDraggingDevice({
                    id: dev.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: dev.x,
                    origY: dev.y,
                    moved: false,
                  });
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSelectDevice(dev.id);
                setPortPicker(null);
                const rect = containerRef.current?.getBoundingClientRect();
                if (!rect) return;
                const w = toWorld(e.clientX, e.clientY);
                setContextMenu({
                  x: e.clientX - rect.left,
                  y: e.clientY - rect.top,
                  worldX: snap(w.x),
                  worldY: snap(w.y),
                  device: dev,
                });
              }}
              className={`pointer-events-auto absolute rounded-xl border p-2 flex flex-col justify-between transition-shadow ${
                isConnectSource
                  ? 'border-emerald-500 bg-emerald-50/95 dark:bg-slate-900/95 shadow-[0_0_0_2px_rgba(16,185,129,0.5)]'
                  : hasCompatiblePort
                  ? 'border-cyan-500 bg-cyan-50/95 dark:bg-slate-900/95 shadow-[0_0_0_2px_rgba(34,211,238,0.45)]'
                  : isSelected
                  ? 'border-sky-500 bg-sky-50/95 dark:bg-slate-900/95 shadow-[0_0_0_2px_rgba(56,189,248,0.35)]'
                  : 'border-[var(--nl-border)] bg-[var(--nl-bg-surface)]/95 hover:border-sky-500/60 shadow-md'
              } ${!dev.powerOn ? 'opacity-55' : ''}`}
            >
              {isHighlighted && (
                <div className="absolute -inset-1.5 rounded-2xl border-2 border-amber-400 animate-pulse pointer-events-none" />
              )}

              <div className="flex items-start justify-between gap-1.5">
                <div className="w-8 h-8 rounded-lg bg-[var(--nl-bg-app)] dark:bg-slate-950/70 border border-[var(--nl-border)] flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
                  <CctvDeviceIcon type={dev.type} className="w-4 h-4" />
                </div>

                {/* Live Status Badge */}
                {camDiag ? (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${
                      camDiag.recording
                        ? 'bg-red-500/20 text-red-400 border border-red-500/50'
                        : camDiag.online
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                        : 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40'
                    }`}
                  >
                    {camDiag.recording ? '● REC' : camDiag.online ? 'ONLINE' : 'OFFLINE'}
                  </span>
                ) : poe ? (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold ${
                      poe.overloaded
                        ? 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 border border-red-300 dark:border-red-500/40'
                        : 'bg-cyan-100 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-500/40'
                    }`}
                  >
                    {poe.usedWatts}/{poe.budgetWatts}W
                  </span>
                ) : monSig ? (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold ${
                      monSig.hasSignal
                        ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-400'
                        : 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {monSig.hasSignal ? 'HDMI OK' : 'NO SIG'}
                  </span>
                ) : dev.storageConfig ? (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold ${
                      dev.storageConfig.formatted
                        ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-400'
                        : 'bg-orange-100 dark:bg-orange-500/20 text-orange-800 dark:text-orange-300'
                    }`}
                  >
                    {dev.storageConfig.capacityTb}TB {dev.storageConfig.formatted ? 'OK' : 'RAW'}
                  </span>
                ) : (
                  <span
                    className={`w-2 h-2 rounded-full mt-1 ${
                      dev.powerOn ? 'bg-emerald-400' : 'bg-slate-600'
                    }`}
                  />
                )}
              </div>

              <div className="min-w-0">
                {renamingId === dev.id ? (
                  <input
                    type="text"
                    autoFocus
                    value={renameDraft}
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (renameDraft.trim()) onRenameDevice(dev.id, renameDraft.trim());
                        setRenamingId(null);
                      } else if (e.key === 'Escape') {
                        setRenamingId(null);
                      }
                    }}
                    onBlur={() => {
                      if (renameDraft.trim()) onRenameDevice(dev.id, renameDraft.trim());
                      setRenamingId(null);
                    }}
                    className="w-full px-1 py-0.5 bg-[var(--nl-bg-app)] border border-sky-500 rounded text-[11px] font-semibold text-[var(--nl-text-primary)] focus:outline-none"
                  />
                ) : (
                  <div className="text-[11px] font-semibold text-[var(--nl-text-primary)] truncate">
                    {dev.name}
                  </div>
                )}
                <div className="text-[10px] font-mono text-[var(--nl-text-muted)] truncate">
                  {dev.cameraConfig?.signalType === 'ip'
                    ? dev.cameraConfig.ipAddress
                    : dev.recorderConfig?.ipAddress || dev.routerConfig?.lanIp || dev.model}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Port Selector Popup when Connecting */}
      {portPicker && (
        <div
          style={{
            left: Math.max(8, Math.min(portPicker.x + 8, (containerRef.current?.clientWidth || 600) - 250)),
            top: Math.max(8, Math.min(portPicker.y + 8, (containerRef.current?.clientHeight || 400) - 240)),
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="absolute z-30 w-60 bg-[var(--nl-bg-surface)] border border-sky-500/60 rounded-xl shadow-2xl p-2 text-xs space-y-1 max-h-64 overflow-y-auto"
        >
          <div className="px-2 py-1 text-[11px] font-semibold text-sky-400 border-b border-[var(--nl-border)] flex items-center justify-between gap-2">
            <span className="truncate">
              {pendingConnectSrc ? `Connect to — ${portPicker.device.name}` : `Source Port — ${portPicker.device.name}`}
            </span>
            <button
              type="button"
              onClick={() => setPortPicker(null)}
              className="text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] px-1"
              aria-label="Close port selector"
            >
              ×
            </button>
          </div>
          {portPicker.device.ports.map((p) => {
            const conn = connections.find(
              (c) => c.sourcePortId === p.id || c.targetPortId === p.id
            );
            const busy = Boolean(conn);
            const peerId = conn
              ? conn.sourcePortId === p.id
                ? conn.targetDeviceId
                : conn.sourceDeviceId
              : null;
            const peerName = peerId ? devices.find((d) => d.id === peerId)?.name : null;
            const compatWithPending =
              !busy &&
              pendingConnectSrc &&
              Boolean(getSuggestedCctvCable(pendingConnectSrc.port, p));
            const disabled = busy || Boolean(pendingConnectSrc && !compatWithPending);

            return (
              <button
                key={p.id}
                type="button"
                disabled={disabled}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  handleChoosePort(portPicker.device, p);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-left transition-colors ${
                  compatWithPending
                    ? 'hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-400/50 dark:border-emerald-500/30'
                    : 'hover:bg-sky-500/15 disabled:opacity-45'
                }`}
              >
                <span className="font-mono font-medium truncate">{p.name}</span>
                <span className="text-[10px] text-[var(--nl-text-muted)] shrink-0">
                  {busy
                    ? peerName
                      ? `Used (${peerName})`
                      : 'In Use'
                    : compatWithPending
                    ? 'Compatible'
                    : pendingConnectSrc
                    ? `Incompatible (${p.medium})`
                    : p.medium}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Right-click Context Menu */}
      {contextMenu && (
        <div
          style={{
            left: Math.min(contextMenu.x, (containerRef.current?.clientWidth || 600) - 200),
            top: Math.min(contextMenu.y, (containerRef.current?.clientHeight || 400) - 240),
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="absolute z-40 w-48 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl py-1.5 text-xs"
        >
          {contextMenu.device ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onSelectDevice(contextMenu.device!.id);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-sky-500/10 text-left"
              >
                <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
                <span>Inspect / Configure</span>
              </button>
              {!readOnly && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(contextMenu.device!.id);
                      setRenameDraft(contextMenu.device!.name);
                      setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-sky-500/10 text-left"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Rename Device</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToConnect();
                      onSelectDevice(contextMenu.device!.id);
                      setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-sky-500/10 text-left"
                  >
                    <Cable className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Connect Cable</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTogglePower(contextMenu.device!.id);
                      setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-sky-500/10 text-left"
                  >
                    <Power className="w-3.5 h-3.5 text-amber-400" />
                    <span>{contextMenu.device.powerOn ? 'Power Off' : 'Power On'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCopyDevice(contextMenu.device!.id);
                      setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-sky-500/10 text-left"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Device</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDuplicateDevice(contextMenu.device!.id);
                      setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-sky-500/10 text-left"
                  >
                    <Files className="w-3.5 h-3.5" />
                    <span>Duplicate Device</span>
                  </button>
                  <div className="my-1 border-t border-[var(--nl-border)]" />
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteDevice(contextMenu.device!.id);
                      setContextMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-red-500/15 text-red-400 text-left"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Device</span>
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              {canPaste && !readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    onPasteAt(contextMenu.worldX, contextMenu.worldY);
                    setContextMenu(null);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-sky-500/10 text-left"
                >
                  <Copy className="w-3.5 h-3.5 text-sky-400" />
                  <span>Paste Device Here</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onFitToScreen();
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-sky-500/10 text-left"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Fit to Screen</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleGridSnap();
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-sky-500/10 text-left"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Grid Snap: {gridSnap ? 'ON' : 'OFF'}</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
