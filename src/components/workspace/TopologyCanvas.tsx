import React, { useEffect, useRef, useState } from 'react';
import { recommendConnectionBetweenDevices } from '../../engine/cableAssistant';
import { evaluateConnectionStatus, validateCableConnection } from '../../engine/simulationEngine';
import { computeStpTopology } from '../../engine/stpEngine';
import type { LanguageCode } from '../../types/academy';
import type { OfficeSimulatorContext } from '../../types/itWorld';
import type {
  CableType,
  DeviceGroup,
  DeviceType,
  NetworkConnection,
  NetworkDevice,
  PacketHop,
  WorkspaceTool,
} from '../../types/network';
import { DeviceIcon } from '../DeviceIcon';
import { DepartmentFloorPlanLayer } from '../itworld/office/DepartmentFloorPlanLayer';

export interface ActivePacketAnimation {
  id: string;
  hops: PacketHop[];
  success: boolean;
}

interface TopologyCanvasProps {
  devices: NetworkDevice[];
  connections: NetworkConnection[];
  groups: DeviceGroup[];
  selectedDeviceIds: string[];
  selectedConnectionId: string | null;
  activeTool: WorkspaceTool;
  selectedCableType: CableType;
  panMode: boolean;
  gridSnap: boolean;
  zoom: number;
  pan: { x: number; y: number };
  activePacket: ActivePacketAnimation | null;
  forcedHopIndex?: number | null;
  highlightedDeviceId?: string | null;
  highlightedPortHint?: string | null;
  canPaste?: boolean;
  lang?: LanguageCode;
  officeFloorPlan?: OfficeSimulatorContext | null;
  showFloorPlanRulers?: boolean;
  onZoomChange: (nextZoom: number) => void;
  onPanChange: (nextPan: { x: number; y: number }) => void;
  onFitToScreen?: () => void;
  onToggleGridSnap?: () => void;
  onSelectDevices: (ids: string[]) => void;
  onSelectConnection: (id: string | null) => void;
  onDropNewDevice: (type: DeviceType, x: number, y: number) => void;
  onDoubleClickDevice: (deviceId: string) => void;
  onMoveDevicesLive: (updates: Array<{ id: string; x: number; y: number }>) => void;
  onCommitMoveDevices: (beforeDevices: NetworkDevice[]) => void;
  onCreateConnection: (
    srcDevId: string,
    srcIfId: string,
    dstDevId: string,
    dstIfId: string,
    cableType: CableType
  ) => void;
  onConnectionError: (reason: string) => void;
  onPingDevices: (srcDevId: string, dstDevId: string) => void;
  onRenameDevice?: (deviceId: string, nextName: string) => void;
  onToggleDevicePower?: (deviceId: string) => void;
  onDuplicateDevice?: (deviceId: string) => void;
  onCopyDevice?: (deviceId: string) => void;
  onPasteDevices?: () => void;
  onDeleteDevice?: (deviceId: string) => void;
  onStartConnectFromDevice?: (deviceId: string) => void;
}

const NODE_WIDTH = 112;
const NODE_HEIGHT = 76;
const GRID_SIZE = 20;

export const TopologyCanvas: React.FC<TopologyCanvasProps> = ({
  devices,
  connections,
  groups,
  selectedDeviceIds,
  selectedConnectionId,
  activeTool,
  selectedCableType,
  panMode,
  gridSnap,
  zoom,
  pan,
  activePacket,
  forcedHopIndex = null,
  highlightedDeviceId = null,
  highlightedPortHint = null,
  canPaste = false,
  lang = 'en',
  officeFloorPlan = null,
  showFloorPlanRulers = true,
  onZoomChange,
  onPanChange,
  onFitToScreen,
  onToggleGridSnap,
  onSelectDevices,
  onSelectConnection,
  onDropNewDevice,
  onDoubleClickDevice,
  onMoveDevicesLive,
  onCommitMoveDevices,
  onCreateConnection,
  onConnectionError,
  onPingDevices,
  onRenameDevice,
  onToggleDevicePower,
  onDuplicateDevice,
  onCopyDevice,
  onPasteDevices,
  onDeleteDevice,
  onStartConnectFromDevice,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [spacePressed, setSpacePressed] = useState(false);
  const [draggingPan, setDraggingPan] = useState<{
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  const [draggingNodes, setDraggingNodes] = useState<{
    startWorldX: number;
    startWorldY: number;
    initialPositions: Map<string, { x: number; y: number }>;
    snapshotBeforeDrag: NetworkDevice[];
    moved: boolean;
  } | null>(null);

  const [marquee, setMarquee] = useState<{
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
  } | null>(null);

  const [connectSource, setConnectSource] = useState<{
    deviceId: string;
    interfaceId: string;
  } | null>(null);
  const [portPicker, setPortPicker] = useState<{
    device: NetworkDevice;
    role: 'source' | 'target';
  } | null>(null);
  const [mouseWorldPos, setMouseWorldPos] = useState<{ x: number; y: number } | null>(null);

  const [pingSourceId, setPingSourceId] = useState<string | null>(null);
  const [hoveredDeviceId, setHoveredDeviceId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    deviceId: string | null;
  } | null>(null);
  const [renamingDeviceId, setRenamingDeviceId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [packetHopIndex, setPacketHopIndex] = useState(0);
  const [packetProgress, setPacketProgress] = useState(0);

  const stp = computeStpTopology(devices, connections);

  useEffect(() => {
    setConnectSource(null);
    setPortPicker(null);
    setPingSourceId(null);
    setContextMenu(null);
  }, [activeTool, selectedCableType]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
      ) {
        setSpacePressed(true);
      }
      if (e.key === 'Escape') {
        setConnectSource(null);
        setPortPicker(null);
        setPingSourceId(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    if (forcedHopIndex !== null && forcedHopIndex !== undefined) {
      setPacketHopIndex(forcedHopIndex);
      setPacketProgress(0.5);
      return;
    }
    if (!activePacket || activePacket.hops.length === 0) return;
    let frameId = 0;
    const startTime = performance.now();
    const msPerHop = 420;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const totalHops = activePacket.hops.length;
      const currentHop = Math.floor(elapsed / msPerHop);
      if (currentHop >= totalHops) {
        setPacketHopIndex(totalHops - 1);
        setPacketProgress(1);
        return;
      }
      setPacketHopIndex(currentHop);
      setPacketProgress((elapsed % msPerHop) / msPerHop);
      frameId = requestAnimationFrame(tick);
    };

    setPacketHopIndex(0);
    setPacketProgress(0);
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [activePacket, forcedHopIndex]);

  const screenToWorld = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const snap = (val: number) =>
    gridSnap ? Math.round(val / GRID_SIZE) * GRID_SIZE : Math.round(val);

  const getFreeInterfaces = (device: NetworkDevice) => {
    const usedIds = new Set<string>();
    for (const c of connections) {
      if (c.sourceDeviceId === device.id) usedIds.add(c.sourceInterfaceId);
      if (c.targetDeviceId === device.id) usedIds.add(c.targetInterfaceId);
    }
    return device.interfaces.filter((i) => !usedIds.has(i.id));
  };

  const tryFinishConnection = (targetDevice: NetworkDevice, targetInterfaceId: string) => {
    if (!connectSource) return;
    const srcDev = devices.find((d) => d.id === connectSource.deviceId);
    const srcIf = srcDev?.interfaces.find((i) => i.id === connectSource.interfaceId);
    const dstIf = targetDevice.interfaces.find((i) => i.id === targetInterfaceId);
    if (!srcDev || !srcIf || !dstIf) return;

    const validation = validateCableConnection(
      srcDev,
      srcIf,
      targetDevice,
      dstIf,
      selectedCableType,
      connections
    );
    if (!validation.valid) {
      onConnectionError(validation.reason || 'Incompatible port or cable.');
      setConnectSource(null);
      return;
    }

    onCreateConnection(
      srcDev.id,
      srcIf.id,
      targetDevice.id,
      dstIf.id,
      selectedCableType
    );
    setConnectSource(null);
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    setContextMenu(null);
    if (
      e.target !== containerRef.current &&
      (e.target as HTMLElement).dataset.canvasBg !== 'true'
    ) {
      return;
    }

    setPortPicker(null);

    if (e.button === 1 || panMode || spacePressed) {
      e.preventDefault();
      setDraggingPan({
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      });
      return;
    }

    if (e.button === 0) {
      onSelectConnection(null);
      if (!e.shiftKey) {
        onSelectDevices([]);
      }
      if (activeTool === 'select') {
        const world = screenToWorld(e.clientX, e.clientY);
        setMarquee({
          startX: world.x,
          startY: world.y,
          currentX: world.x,
          currentY: world.y,
        });
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const world = screenToWorld(e.clientX, e.clientY);
    setMouseWorldPos(world);

    if (draggingPan) {
      onPanChange({
        x: draggingPan.origPanX + (e.clientX - draggingPan.startX),
        y: draggingPan.origPanY + (e.clientY - draggingPan.startY),
      });
      return;
    }

    if (draggingNodes) {
      const dx = world.x - draggingNodes.startWorldX;
      const dy = world.y - draggingNodes.startWorldY;
      const updates: Array<{ id: string; x: number; y: number }> = [];
      draggingNodes.initialPositions.forEach((pos, id) => {
        updates.push({
          id,
          x: snap(pos.x + dx),
          y: snap(pos.y + dy),
        });
      });
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        setDraggingNodes((prev) => (prev ? { ...prev, moved: true } : null));
      }
      onMoveDevicesLive(updates);
      return;
    }

    if (marquee) {
      setMarquee((prev) => (prev ? { ...prev, currentX: world.x, currentY: world.y } : null));
    }
  };

  const handleMouseUp = () => {
    if (draggingPan) setDraggingPan(null);

    if (draggingNodes) {
      if (draggingNodes.moved) {
        onCommitMoveDevices(draggingNodes.snapshotBeforeDrag);
      }
      setDraggingNodes(null);
    }

    if (marquee) {
      const minX = Math.min(marquee.startX, marquee.currentX);
      const maxX = Math.max(marquee.startX, marquee.currentX);
      const minY = Math.min(marquee.startY, marquee.currentY);
      const maxY = Math.max(marquee.startY, marquee.currentY);

      if (maxX - minX > 6 || maxY - minY > 6) {
        const hitIds = devices
          .filter((d) => {
            const cx = d.x + NODE_WIDTH / 2;
            const cy = d.y + NODE_HEIGHT / 2;
            return cx >= minX && cx <= maxX && cy >= minY && cy <= maxY;
          })
          .map((d) => d.id);
        onSelectDevices(hitIds);
      }
      setMarquee(null);
    }
  };

  const handleDeviceMouseDown = (e: React.MouseEvent, device: NetworkDevice) => {
    e.stopPropagation();

    if (panMode || spacePressed || e.button === 1) {
      setDraggingPan({
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      });
      return;
    }

    if (activeTool === 'connect') {
      const freeIfs = getFreeInterfaces(device);
      if (freeIfs.length === 0) {
        onConnectionError(`${device.name} has no free ports remaining.`);
        return;
      }
      if (!connectSource) {
        if (freeIfs.length === 1) {
          setConnectSource({ deviceId: device.id, interfaceId: freeIfs[0].id });
        } else {
          setPortPicker({ device, role: 'source' });
        }
      } else {
        if (connectSource.deviceId === device.id) {
          setConnectSource(null);
          return;
        }
        if (freeIfs.length === 1) {
          tryFinishConnection(device, freeIfs[0].id);
        } else {
          setPortPicker({ device, role: 'target' });
        }
      }
      return;
    }

    if (activeTool === 'ping') {
      if (!pingSourceId) {
        setPingSourceId(device.id);
      } else if (pingSourceId === device.id) {
        setPingSourceId(null);
      } else {
        onPingDevices(pingSourceId, device.id);
        setPingSourceId(null);
      }
      return;
    }

    onSelectConnection(null);
    let nextSelected = selectedDeviceIds;
    if (e.shiftKey) {
      nextSelected = selectedDeviceIds.includes(device.id)
        ? selectedDeviceIds.filter((id) => id !== device.id)
        : [...selectedDeviceIds, device.id];
      onSelectDevices(nextSelected);
    } else if (!selectedDeviceIds.includes(device.id)) {
      nextSelected = [device.id];
      onSelectDevices(nextSelected);
    }

    const world = screenToWorld(e.clientX, e.clientY);
    const initialPositions = new Map<string, { x: number; y: number }>();
    for (const id of nextSelected) {
      const d = devices.find((item) => item.id === id);
      if (d) initialPositions.set(d.id, { x: d.x, y: d.y });
    }

    setDraggingNodes({
      startWorldX: world.x,
      startWorldY: world.y,
      initialPositions,
      snapshotBeforeDrag: JSON.parse(JSON.stringify(devices)),
      moved: false,
    });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const deviceType = e.dataTransfer.getData('application/netlab-device') as DeviceType;
    if (!deviceType) return;
    const world = screenToWorld(e.clientX, e.clientY);
    onDropNewDevice(deviceType, snap(world.x - NODE_WIDTH / 2), snap(world.y - NODE_HEIGHT / 2));
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    const nextZoom = Math.min(2, Math.max(0.4, Number((zoom + delta).toFixed(2))));
    onZoomChange(nextZoom);
  };

  const getDeviceCenter = (deviceId: string) => {
    const dev = devices.find((d) => d.id === deviceId);
    if (!dev) return { x: 0, y: 0 };
    return { x: dev.x + NODE_WIDTH / 2, y: dev.y + NODE_HEIGHT / 2 };
  };

  const getPrimaryIpLabel = (device: NetworkDevice) => {
    const firstIp = device.interfaces.find((i) => i.isL3 && i.ipAddress.trim());
    return firstIp ? firstIp.ipAddress : null;
  };

  let packetPos: { x: number; y: number; label: string } | null = null;
  if (activePacket && activePacket.hops.length > 0) {
    const hop = activePacket.hops[packetHopIndex];
    if (hop) {
      const from = getDeviceCenter(hop.fromDeviceId);
      const to = getDeviceCenter(hop.toDeviceId);
      packetPos = {
        x: from.x + (to.x - from.x) * packetProgress,
        y: from.y + (to.y - from.y) * packetProgress,
        label: hop.label,
      };
    }
  }

  const getCableStroke = (cableType: CableType, isUp: boolean, stpBlocked?: boolean) => {
    if (!isUp) return stpBlocked ? '#F59E0B' : '#EF4444';
    switch (cableType) {
      case 'fiber':
        return '#F59E0B';
      case 'serial':
        return '#F97316';
      case 'console':
        return '#06B6D4';
      case 'wireless':
        return '#38BDF8';
      default:
        return '#10B981';
    }
  };

  const connectHoverRec = (() => {
    if (activeTool !== 'connect' || !connectSource || !hoveredDeviceId || hoveredDeviceId === connectSource.deviceId) {
      return null;
    }
    const src = devices.find((d) => d.id === connectSource.deviceId);
    const dst = devices.find((d) => d.id === hoveredDeviceId);
    if (!src || !dst) return null;
    return recommendConnectionBetweenDevices(src, dst, connections);
  })();

  const contextDevice = contextMenu?.deviceId
    ? devices.find((d) => d.id === contextMenu.deviceId) || null
    : null;

  return (
    <div
      ref={containerRef}
      data-canvas-bg="true"
      onMouseDown={handleCanvasMouseDown}
      onContextMenu={(e) => {
        e.preventDefault();
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;
        setContextMenu({
          x: Math.min(rect.width - 190, Math.max(8, e.clientX - rect.left)),
          y: Math.min(rect.height - 230, Math.max(8, e.clientY - rect.top)),
          deviceId: null,
        });
      }}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={handleDrop}
      onWheel={handleWheel}
      className={`relative flex-1 overflow-hidden bg-[var(--nl-bg-canvas)] select-none ${
        panMode || spacePressed
          ? 'cursor-grab active:cursor-grabbing'
          : activeTool === 'connect' || activeTool === 'ping'
          ? 'cursor-crosshair'
          : 'cursor-default'
      }`}
      style={{
        backgroundImage: `radial-gradient(circle, rgba(148, 163, 184, 0.18) 1px, transparent 1px)`,
        backgroundSize: `${GRID_SIZE * zoom}px ${GRID_SIZE * zoom}px`,
        backgroundPosition: `${pan.x}px ${pan.y}px`,
      }}
    >
      {(activeTool === 'connect' || activeTool === 'ping') && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-md px-3.5 py-1.5 bg-[var(--nl-bg-surface)]/95 border border-[var(--nl-border)] rounded-lg text-xs shadow-lg pointer-events-none space-y-0.5">
          <div>
            {activeTool === 'connect'
              ? connectSource
                ? `Cable (${selectedCableType}): Select destination device`
                : `Cable (${selectedCableType}): Select source device`
              : pingSourceId
              ? 'Click target device to run ICMP Ping (Esc to cancel)'
              : 'Click source device to start ICMP Ping'}
          </div>
          {connectHoverRec && (
            <div
              className={`text-[11px] ${
                connectHoverRec.compatible ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {connectHoverRec.compatible
                ? `Assistant: Use ${connectHoverRec.cableLabel} — ${
                    lang === 'si' ? connectHoverRec.whySi : connectHoverRec.whyEn
                  }`
                : connectHoverRec.incompatibilityReason}
            </div>
          )}
        </div>
      )}

      <div
        data-canvas-bg="true"
        className="absolute inset-0 origin-top-left"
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

        {/* Device Groups Layer */}
        {groups.map((grp) => {
          const members = devices.filter((d) => d.groupId === grp.id);
          if (members.length === 0) return null;
          const minX = Math.min(...members.map((d) => d.x)) - 22;
          const minY = Math.min(...members.map((d) => d.y)) - 28;
          const maxX = Math.max(...members.map((d) => d.x + NODE_WIDTH)) + 22;
          const maxY = Math.max(...members.map((d) => d.y + NODE_HEIGHT)) + 22;
          return (
            <div
              key={grp.id}
              style={{
                left: minX,
                top: minY,
                width: maxX - minX,
                height: maxY - minY,
              }}
              className="absolute rounded-2xl border border-dashed border-sky-500/40 bg-sky-500/5 pointer-events-none"
            >
              <span className="px-2.5 py-1 text-[10px] font-semibold text-sky-400">
                {grp.name}
              </span>
            </div>
          );
        })}

        {/* SVG Wireless Rings, Connections & Packet Layer */}
        <svg
          data-canvas-bg="true"
          className="overflow-visible absolute top-0 left-0 w-1 h-1 pointer-events-none"
        >
          {/* Wireless Coverage Rings */}
          {devices
            .filter(
              (d) =>
                d.powerOn &&
                d.wirelessConfig?.enabled &&
                (d.type === 'access-point' || d.type === 'wireless-router')
            )
            .map((ap) => {
              const cx = ap.x + NODE_WIDTH / 2;
              const cy = ap.y + NODE_HEIGHT / 2;
              return (
                <g key={`wifi_${ap.id}`}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={130}
                    fill="rgba(56, 189, 248, 0.04)"
                    stroke="#38BDF8"
                    strokeOpacity={0.22}
                    strokeDasharray="4 4"
                  />
                  <text
                    x={cx}
                    y={cy - 136}
                    textAnchor="middle"
                    className="fill-sky-400/70 text-[10px] font-mono"
                  >
                    SSID: {ap.wirelessConfig?.ssid}
                  </text>
                </g>
              );
            })}

          {connections.map((conn) => {
            const src = getDeviceCenter(conn.sourceDeviceId);
            const dst = getDeviceCenter(conn.targetDeviceId);
            const status = evaluateConnectionStatus(conn, devices, stp);
            const isSelected = selectedConnectionId === conn.id;
            const strokeColor = isSelected
              ? '#38BDF8'
              : getCableStroke(conn.cableType, status.isUp, status.stpBlocked);

            const srcDev = devices.find((d) => d.id === conn.sourceDeviceId);
            const dstDev = devices.find((d) => d.id === conn.targetDeviceId);
            const srcIf = srcDev?.interfaces.find((i) => i.id === conn.sourceInterfaceId);
            const dstIf = dstDev?.interfaces.find((i) => i.id === conn.targetInterfaceId);

            const lx1 = src.x + (dst.x - src.x) * 0.28;
            const ly1 = src.y + (dst.y - src.y) * 0.28;
            const lx2 = src.x + (dst.x - src.x) * 0.72;
            const ly2 = src.y + (dst.y - src.y) * 0.72;

            return (
              <g key={conn.id} className="pointer-events-auto cursor-pointer">
                <line
                  x1={src.x}
                  y1={src.y}
                  x2={dst.x}
                  y2={dst.y}
                  stroke="transparent"
                  strokeWidth={16}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectDevices([]);
                    onSelectConnection(conn.id);
                  }}
                />
                <line
                  x1={src.x}
                  y1={src.y}
                  x2={dst.x}
                  y2={dst.y}
                  stroke={strokeColor}
                  strokeWidth={isSelected ? 3.2 : 2.2}
                  strokeOpacity={status.isUp ? 0.6 : 0.75}
                  strokeDasharray={
                    !status.isUp || conn.cableType === 'wireless' || conn.cableType === 'crossover'
                      ? '6 5'
                      : undefined
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectDevices([]);
                    onSelectConnection(conn.id);
                  }}
                />
                {status.isUp && (
                  <line
                    x1={src.x}
                    y1={src.y}
                    x2={dst.x}
                    y2={dst.y}
                    stroke={strokeColor}
                    strokeWidth={2}
                    strokeDasharray="4 8"
                    className="animate-link-flow pointer-events-none"
                  />
                )}
                {srcIf && (
                  <text
                    x={lx1}
                    y={ly1 - 5}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px] font-mono pointer-events-none"
                  >
                    {srcIf.name}
                  </text>
                )}
                {dstIf && (
                  <text
                    x={lx2}
                    y={ly2 - 5}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px] font-mono pointer-events-none"
                  >
                    {dstIf.name}
                  </text>
                )}
              </g>
            );
          })}

          {connectSource && mouseWorldPos && (
            <line
              x1={getDeviceCenter(connectSource.deviceId).x}
              y1={getDeviceCenter(connectSource.deviceId).y}
              x2={mouseWorldPos.x}
              y2={mouseWorldPos.y}
              stroke="#38BDF8"
              strokeWidth={2}
              strokeDasharray="5 5"
            />
          )}

          {packetPos && (
            <g>
              <circle
                cx={packetPos.x}
                cy={packetPos.y}
                r={7}
                fill={activePacket?.success ? '#38BDF8' : '#F59E0B'}
                stroke="#090D16"
                strokeWidth={2}
              />
              <text
                x={packetPos.x}
                y={packetPos.y - 12}
                textAnchor="middle"
                className="fill-sky-300 text-[10px] font-mono font-semibold"
              >
                {packetPos.label}
              </text>
            </g>
          )}
        </svg>

        {/* Device Nodes */}
        {devices.map((device) => {
          const isSelected = selectedDeviceIds.includes(device.id);
          const isConnectOrigin = connectSource?.deviceId === device.id;
          const isPingOrigin = pingSourceId === device.id;
          const isGuidedTarget = highlightedDeviceId === device.id;
          const primaryIp = getPrimaryIpLabel(device);

          return (
            <div
              key={device.id}
              onMouseDown={(e) => handleDeviceMouseDown(e, device)}
              onMouseEnter={() => setHoveredDeviceId(device.id)}
              onMouseLeave={() => setHoveredDeviceId(null)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSelectDevices([device.id]);
                onSelectConnection(null);
                const rect = containerRef.current?.getBoundingClientRect();
                if (!rect) return;
                setContextMenu({
                  x: Math.min(rect.width - 190, Math.max(8, e.clientX - rect.left)),
                  y: Math.min(rect.height - 260, Math.max(8, e.clientY - rect.top)),
                  deviceId: device.id,
                });
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onDoubleClickDevice(device.id);
              }}
              style={{
                left: device.x,
                top: device.y,
                width: NODE_WIDTH,
                minHeight: NODE_HEIGHT,
              }}
              className={`absolute flex flex-col items-center justify-center p-2 rounded-xl border transition-shadow cursor-pointer ${
                isGuidedTarget
                  ? 'bg-[var(--nl-bg-surface)] border-amber-400 ring-2 ring-amber-400/60 shadow-[0_0_24px_rgba(251,191,36,0.35)] animate-pulse'
                  : isSelected || isConnectOrigin || isPingOrigin
                  ? 'bg-[var(--nl-bg-surface)] border-sky-400 shadow-[0_0_0_2px_rgba(56,189,248,0.28)]'
                  : 'bg-[var(--nl-bg-surface)] border-[var(--nl-border)] hover:border-slate-500'
              } ${!device.powerOn ? 'opacity-55' : ''}`}
            >
              {isGuidedTarget && highlightedPortHint && (
                <span className="absolute -top-5 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-mono text-[9px] font-bold whitespace-nowrap shadow">
                  {highlightedPortHint}
                </span>
              )}
              <div
                className={`mb-1 ${
                  !device.powerOn
                    ? 'text-slate-500'
                    : device.type === 'router' || device.type === 'firewall'
                    ? 'text-sky-400'
                    : device.type === 'switch-l2' || device.type === 'switch-l3'
                    ? 'text-emerald-400'
                    : 'text-slate-200 dark:text-slate-200'
                }`}
              >
                <DeviceIcon type={device.type} className="w-7 h-7" />
              </div>
              {renamingDeviceId === device.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (renameDraft.trim() && onRenameDevice) {
                      onRenameDevice(device.id, renameDraft.trim());
                    }
                    setRenamingDeviceId(null);
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="w-full"
                >
                  <input
                    autoFocus
                    type="text"
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => {
                      if (renameDraft.trim() && onRenameDevice) {
                        onRenameDevice(device.id, renameDraft.trim());
                      }
                      setRenamingDeviceId(null);
                    }}
                    className="w-full px-1 py-0.5 bg-[var(--nl-bg-app)] border border-sky-500 rounded text-[11px] text-center font-semibold focus:outline-none"
                  />
                </form>
              ) : (
                <div className="text-[11px] font-semibold truncate max-w-full px-1">
                  {device.name}
                </div>
              )}
              <div className="text-[10px] font-mono text-slate-400 truncate max-w-full">
                {!device.powerOn
                  ? 'Powered Off'
                  : primaryIp || device.wirelessConfig?.ssid || device.model}
              </div>
            </div>
          );
        })}

        {/* Port Picker Popover */}
        {portPicker && (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              left: portPicker.device.x + NODE_WIDTH + 10,
              top: portPicker.device.y,
            }}
            className="absolute z-30 w-48 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-lg shadow-xl p-2 space-y-1"
          >
            <div className="text-[11px] font-semibold px-1.5 py-1 border-b border-[var(--nl-border)]">
              Select {portPicker.device.name} Port
            </div>
            <div className="max-h-48 overflow-y-auto space-y-0.5">
              {getFreeInterfaces(portPicker.device).map((iface) => (
                <button
                  key={iface.id}
                  type="button"
                  onClick={() => {
                    if (portPicker.role === 'source') {
                      setConnectSource({
                        deviceId: portPicker.device.id,
                        interfaceId: iface.id,
                      });
                    } else {
                      tryFinishConnection(portPicker.device, iface.id);
                    }
                    setPortPicker(null);
                  }}
                  className="w-full text-left px-2 py-1.5 rounded text-xs font-mono hover:bg-sky-600/20 hover:text-sky-400 flex items-center justify-between"
                >
                  <span>{iface.name}</span>
                  <span className="text-[10px] text-slate-400">{iface.medium}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {marquee && (
          <div
            className="absolute border border-sky-400 bg-sky-500/15 pointer-events-none"
            style={{
              left: Math.min(marquee.startX, marquee.currentX),
              top: Math.min(marquee.startY, marquee.currentY),
              width: Math.abs(marquee.currentX - marquee.startX),
              height: Math.abs(marquee.currentY - marquee.startY),
            }}
          />
        )}
      </div>

      {devices.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center max-w-sm px-6 py-5 bg-[var(--nl-bg-surface)]/85 border border-[var(--nl-border)] rounded-xl">
            <p className="text-sm font-medium">Topology Canvas Ready</p>
            <p className="text-xs text-slate-400 mt-1">
              Drag any device from the Device Library onto this canvas or click a device to
              place it.
            </p>
          </div>
        </div>
      )}

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="absolute z-40 w-48 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl py-1.5 text-xs"
        >
          {contextDevice ? (
            <>
              <div className="px-3 py-1 text-[10px] font-semibold text-slate-400 border-b border-[var(--nl-border)] truncate">
                {contextDevice.name}
              </div>
              <button
                type="button"
                onClick={() => {
                  onDoubleClickDevice(contextDevice.id);
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-sky-600/20 hover:text-sky-400"
              >
                Configure Device
              </button>
              {onRenameDevice && (
                <button
                  type="button"
                  onClick={() => {
                    setRenamingDeviceId(contextDevice.id);
                    setRenameDraft(contextDevice.name);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-600/20 hover:text-sky-400"
                >
                  Rename Device
                </button>
              )}
              {onStartConnectFromDevice && (
                <button
                  type="button"
                  onClick={() => {
                    onStartConnectFromDevice(contextDevice.id);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-600/20 hover:text-sky-400"
                >
                  Connect Cable
                </button>
              )}
              {onToggleDevicePower && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleDevicePower(contextDevice.id);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-600/20 hover:text-sky-400"
                >
                  {contextDevice.powerOn ? 'Power Off' : 'Power On'}
                </button>
              )}
              {onCopyDevice && (
                <button
                  type="button"
                  onClick={() => {
                    onCopyDevice(contextDevice.id);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-600/20 hover:text-sky-400"
                >
                  Copy
                </button>
              )}
              {onDuplicateDevice && (
                <button
                  type="button"
                  onClick={() => {
                    onDuplicateDevice(contextDevice.id);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-600/20 hover:text-sky-400"
                >
                  Duplicate
                </button>
              )}
              {onDeleteDevice && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteDevice(contextDevice.id);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 border-t border-[var(--nl-border)] mt-1 pt-1.5"
                >
                  Delete Device
                </button>
              )}
            </>
          ) : (
            <>
              {canPaste && onPasteDevices && (
                <button
                  type="button"
                  onClick={() => {
                    onPasteDevices();
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-600/20 hover:text-sky-400"
                >
                  Paste Device(s)
                </button>
              )}
              {onFitToScreen && (
                <button
                  type="button"
                  onClick={() => {
                    onFitToScreen();
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-600/20 hover:text-sky-400"
                >
                  Fit to Screen
                </button>
              )}
              {onToggleGridSnap && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleGridSnap();
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-sky-600/20 hover:text-sky-400"
                >
                  Grid Snap: {gridSnap ? 'On' : 'Off'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onZoomChange(1);
                  onPanChange({ x: 0, y: 0 });
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-sky-600/20 hover:text-sky-400"
              >
                Reset Zoom (100%)
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
