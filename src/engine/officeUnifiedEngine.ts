import { evaluateConnectionStatus, validateCableConnection } from './simulationEngine';
import { evaluateCctvSystem, validateCctvConnection } from './cctvEngine';
import {
  OFFICE_DEVICE_LIBRARY,
  findDepartmentById,
  normalizeOfficeProject,
  type OfficeLibraryPaletteItem,
} from './officeBuildingEngine';
import type {
  OfficeCameraDiscoveryEntry,
  OfficeCameraDiscoveryResult,
  OfficeConnectionScope,
  OfficeCrossSystemLink,
  OfficeDeviceRef,
  OfficeStructuralEndpointType,
  OfficeStructuralLink,
  OfficeStructuralLinkKind,
  OfficeUnifiedConnectionRecord,
  OfficeUnifiedDeviceRecord,
  VirtualOfficeProject,
} from '../types/itWorld';
import type { CableType } from '../types/network';
import type { CctvCableType, CctvDevice } from '../types/cctv';

const uid = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export interface UnifiedDeviceCategoryDef {
  id:
    | 'computers'
    | 'servers'
    | 'network-devices'
    | 'switches'
    | 'routers-firewalls'
    | 'wireless'
    | 'printers'
    | 'cctv-cameras'
    | 'nvr-dvr'
    | 'poe-devices';
  label: string;
  system: 'network' | 'cctv' | 'infra' | 'mixed';
  items: OfficeLibraryPaletteItem[];
}

/**
 * Exactly the 10 unified device categories for the Virtual Office Builder sidebar,
 * backed directly by the real OFFICE_DEVICE_LIBRARY factories (zero duplicates).
 */
export const UNIFIED_DEVICE_CATEGORIES: UnifiedDeviceCategoryDef[] = [
  {
    id: 'computers',
    label: 'Computers',
    system: 'network',
    items: OFFICE_DEVICE_LIBRARY.filter((it) =>
      ['eu-pc', 'eu-lap', 'eu-ws', 'eu-voip', 'coth-ws'].includes(it.id)
    ),
  },
  {
    id: 'servers',
    label: 'Servers',
    system: 'network',
    items: OFFICE_DEVICE_LIBRARY.filter((it) => it.category === 'server' || it.id === 'inf-nas'),
  },
  {
    id: 'network-devices',
    label: 'Network Devices',
    system: 'mixed',
    items: OFFICE_DEVICE_LIBRARY.filter((it) =>
      ['net-mod', 'inf-rck', 'inf-cab', 'inf-ppl', 'inf-ftb', 'inf-ups', 'inf-eth', 'inf-fib', 'coth-mon', 'rec-hdd'].includes(it.id)
    ),
  },
  {
    id: 'switches',
    label: 'Switches',
    system: 'mixed',
    items: OFFICE_DEVICE_LIBRARY.filter((it) =>
      ['net-sw2', 'net-swu', 'net-sw3', 'cnet-sw'].includes(it.id)
    ),
  },
  {
    id: 'routers-firewalls',
    label: 'Routers & Firewalls',
    system: 'mixed',
    items: OFFICE_DEVICE_LIBRARY.filter((it) =>
      ['net-rtr', 'net-fw', 'cnet-rtr'].includes(it.id)
    ),
  },
  {
    id: 'wireless',
    label: 'Wireless Devices',
    system: 'network',
    items: OFFICE_DEVICE_LIBRARY.filter((it) =>
      ['net-ap', 'net-wrtr', 'net-brg'].includes(it.id)
    ),
  },
  {
    id: 'printers',
    label: 'Printers',
    system: 'network',
    items: OFFICE_DEVICE_LIBRARY.filter((it) => it.id === 'eu-prt'),
  },
  {
    id: 'cctv-cameras',
    label: 'CCTV Cameras',
    system: 'cctv',
    items: OFFICE_DEVICE_LIBRARY.filter((it) => it.category === 'cameras'),
  },
  {
    id: 'nvr-dvr',
    label: 'NVR / DVR',
    system: 'cctv',
    items: OFFICE_DEVICE_LIBRARY.filter((it) => ['rec-nvr', 'rec-dvr', 'rec-hyb'].includes(it.id)),
  },
  {
    id: 'poe-devices',
    label: 'PoE Devices',
    system: 'cctv',
    items: OFFICE_DEVICE_LIBRARY.filter((it) => ['cnet-poe', 'coth-ups', 'coth-rck'].includes(it.id)),
  },
];

export interface OfficePortOption {
  id: string;
  name: string;
  medium: string;
  occupied: boolean;
  poeCapable?: boolean;
  adminUp: boolean;
}

function getOccupiedPortSets(project: VirtualOfficeProject) {
  const occupiedNet = new Map<string, Set<string>>();
  const occupiedCctv = new Map<string, Set<string>>();

  const markNet = (devId: string, portId: string) => {
    let s = occupiedNet.get(devId);
    if (!s) {
      s = new Set();
      occupiedNet.set(devId, s);
    }
    s.add(portId);
  };
  const markCctv = (devId: string, portId: string) => {
    let s = occupiedCctv.get(devId);
    if (!s) {
      s = new Set();
      occupiedCctv.set(devId, s);
    }
    s.add(portId);
  };

  for (const c of project.networkTopology.connections) {
    markNet(c.sourceDeviceId, c.sourceInterfaceId);
    markNet(c.targetDeviceId, c.targetInterfaceId);
  }
  for (const c of project.cctvTopology.connections) {
    markCctv(c.sourceDeviceId, c.sourcePortId);
    markCctv(c.targetDeviceId, c.targetPortId);
  }
  for (const lk of project.crossSystemLinks || []) {
    if (lk.sourceKind === 'network') markNet(lk.sourceDeviceId, lk.sourcePortId);
    else markCctv(lk.sourceDeviceId, lk.sourcePortId);
    if (lk.targetKind === 'network') markNet(lk.targetDeviceId, lk.targetPortId);
    else markCctv(lk.targetDeviceId, lk.targetPortId);
  }

  return { occupiedNet, occupiedCctv };
}

export function getOfficeDevicePortOptions(
  project: VirtualOfficeProject,
  kind: 'network' | 'cctv',
  deviceId: string
): OfficePortOption[] {
  const norm = normalizeOfficeProject(project);
  const { occupiedNet, occupiedCctv } = getOccupiedPortSets(norm);
  if (kind === 'network') {
    const dev = norm.networkTopology.devices.find((d) => d.id === deviceId);
    if (!dev) return [];
    const occ = occupiedNet.get(deviceId) || new Set<string>();
    return dev.interfaces.map((iface) => ({
      id: iface.id,
      name: iface.name,
      medium: iface.medium,
      occupied: occ.has(iface.id),
      adminUp: iface.adminUp !== false,
    }));
  }
  const cdev = norm.cctvTopology.devices.find((d) => d.id === deviceId);
  if (!cdev) return [];
  const occ = occupiedCctv.get(deviceId) || new Set<string>();
  return cdev.ports.map((p) => ({
    id: p.id,
    name: p.name,
    medium: p.medium,
    occupied: occ.has(p.id),
    poeCapable: p.poeCapable,
    adminUp: p.adminUp !== false,
  }));
}

function getLocationLabels(
  project: VirtualOfficeProject,
  scope?: string,
  floorId?: string,
  departmentId?: string
): { floorName: string; departmentName: string } {
  if (scope === 'server-room') {
    const srFloor = (project.floors || []).find((f) => f.id === project.serverRoom?.floorId);
    return {
      floorName: srFloor?.name || 'Central Core',
      departmentName: project.serverRoom?.name || 'Central Server Room',
    };
  }
  if (scope === 'floor') {
    const fl = (project.floors || []).find((f) => f.id === floorId);
    return {
      floorName: fl?.name || 'Floor',
      departmentName: fl?.idfRoomName || 'Floor IDF Distribution',
    };
  }
  const match = findDepartmentById(project, departmentId);
  if (match) {
    return {
      floorName: match.floor.name,
      departmentName: match.department.name,
    };
  }
  const fl = (project.floors || []).find((f) => f.id === floorId);
  return {
    floorName: fl?.name || 'Building',
    departmentName: 'Unassigned',
  };
}

function computeConnectionScope(
  srcScope?: string,
  srcFloorId?: string,
  srcDeptId?: string,
  dstScope?: string,
  dstFloorId?: string,
  dstDeptId?: string
): OfficeConnectionScope {
  if (srcScope === 'server-room' || dstScope === 'server-room') return 'server-room';
  if (srcFloorId && dstFloorId && srcFloorId !== dstFloorId) return 'cross-floor';
  if (srcDeptId && dstDeptId && srcDeptId === dstDeptId) return 'same-dept';
  return 'cross-dept';
}

function estimateCableMeters(
  project: VirtualOfficeProject,
  a?: { x: number; y: number; scope?: string; floorId?: string; departmentId?: string },
  b?: { x: number; y: number; scope?: string; floorId?: string; departmentId?: string }
): number {
  if (!a || !b) return 10;
  const ppm = Math.max(5, project.pixelsPerMeter || 20);
  const sameDept = a.scope === 'department' && b.scope === 'department' && a.departmentId === b.departmentId;
  const sameFloor = a.floorId && b.floorId && a.floorId === b.floorId;
  const riserBonus = sameDept ? 3 : sameFloor ? 12 : 28;
  const manhattan = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  return Math.max(2, Math.round((manhattan / ppm) * 1.2 + riserBonus));
}

/**
 * Single-source-of-truth project-wide inventory of every placed device (zero duplication).
 */
export function getAllOfficeDevices(project: VirtualOfficeProject): OfficeUnifiedDeviceRecord[] {
  const norm = normalizeOfficeProject(project);
  const netById = new Map(norm.networkTopology.devices.map((d) => [d.id, d]));
  const cctvById = new Map(norm.cctvTopology.devices.map((d) => [d.id, d]));

  const connCounts = new Map<string, number>();
  const bump = (kind: 'network' | 'cctv', id: string) => {
    const k = `${kind}:${id}`;
    connCounts.set(k, (connCounts.get(k) || 0) + 1);
  };
  for (const c of norm.networkTopology.connections) {
    bump('network', c.sourceDeviceId);
    bump('network', c.targetDeviceId);
  }
  for (const c of norm.cctvTopology.connections) {
    bump('cctv', c.sourceDeviceId);
    bump('cctv', c.targetDeviceId);
  }
  for (const lk of norm.crossSystemLinks || []) {
    bump(lk.sourceKind, lk.sourceDeviceId);
    bump(lk.targetKind, lk.targetDeviceId);
  }

  return norm.equipment.map((eq) => {
    const loc = getLocationLabels(norm, eq.scope, eq.floorId, eq.departmentId);
    const scope = eq.scope || (eq.departmentId ? 'department' : 'server-room');
    if (eq.kind === 'network' && eq.deviceRefId) {
      const dev = netById.get(eq.deviceRefId);
      const firstIp = dev?.interfaces.find((i) => i.ipAddress)?.ipAddress || '';
      const firstMac = dev?.interfaces[0]?.macAddress || '';
      const count = connCounts.get(`network:${eq.deviceRefId}`) || 0;
      const isEndHost = ['pc', 'laptop', 'printer', 'network-printer', 'server', 'ip-phone'].includes(
        String(eq.deviceType)
      );
      const hasConfig = isEndHost ? Boolean(firstIp && dev?.defaultGateway) : Boolean(firstIp || count > 0);
      const partialConfig = isEndHost ? Boolean(firstIp || dev?.defaultGateway) : Boolean(dev?.powerOn);
      return {
        placementId: eq.id,
        deviceRefId: eq.deviceRefId,
        kind: eq.kind,
        name: dev?.name || eq.label,
        deviceType: String(eq.deviceType),
        category: dev?.category || 'network',
        floorId: eq.floorId,
        floorName: loc.floorName,
        departmentId: eq.departmentId,
        departmentName: loc.departmentName,
        scope,
        ipAddress: firstIp,
        macAddress: firstMac,
        vlanId: eq.vlanId,
        powerOn: dev ? dev.powerOn : true,
        connectionCount: count,
        connectionStatus: count > 0 ? 'connected' : 'disconnected',
        configStatus: hasConfig ? 'configured' : partialConfig ? 'partial' : 'unconfigured',
        x: eq.x,
        y: eq.y,
      };
    }

    if (eq.kind === 'cctv' && eq.deviceRefId) {
      const cdev = cctvById.get(eq.deviceRefId);
      const ip =
        cdev?.cameraConfig?.ipAddress ||
        cdev?.recorderConfig?.ipAddress ||
        cdev?.routerConfig?.lanIp ||
        '';
      const count = connCounts.get(`cctv:${eq.deviceRefId}`) || 0;
      const isIpItem = Boolean(
        cdev?.cameraConfig?.signalType === 'ip' || cdev?.recorderConfig || cdev?.routerConfig
      );
      const hasConfig = isIpItem ? Boolean(ip) : Boolean(cdev?.powerOn);
      return {
        placementId: eq.id,
        deviceRefId: eq.deviceRefId,
        kind: eq.kind,
        name: cdev?.name || eq.label,
        deviceType: String(eq.deviceType),
        category: cdev?.category || 'cctv',
        floorId: eq.floorId,
        floorName: loc.floorName,
        departmentId: eq.departmentId,
        departmentName: loc.departmentName,
        scope,
        ipAddress: ip,
        macAddress: '',
        vlanId: eq.vlanId ?? 50,
        powerOn: cdev ? cdev.powerOn : true,
        connectionCount: count,
        connectionStatus: count > 0 ? 'connected' : 'disconnected',
        configStatus: hasConfig ? 'configured' : count > 0 ? 'partial' : 'unconfigured',
        x: eq.x,
        y: eq.y,
      };
    }

    return {
      placementId: eq.id,
      deviceRefId: eq.deviceRefId,
      kind: eq.kind,
      name: eq.label,
      deviceType: String(eq.deviceType),
      category: 'infrastructure',
      floorId: eq.floorId,
      floorName: loc.floorName,
      departmentId: eq.departmentId,
      departmentName: loc.departmentName,
      scope,
      ipAddress: '',
      macAddress: '',
      vlanId: eq.vlanId,
      powerOn: true,
      connectionCount: 0,
      connectionStatus: 'infra',
      configStatus: 'configured',
      x: eq.x,
      y: eq.y,
    };
  });
}

/**
 * Returns every connection across the building (Network + CCTV + Cross-System Bridge Links).
 */
export function getAllOfficeConnections(project: VirtualOfficeProject): OfficeUnifiedConnectionRecord[] {
  const norm = normalizeOfficeProject(project);
  const netById = new Map(norm.networkTopology.devices.map((d) => [d.id, d]));
  const cctvById = new Map(norm.cctvTopology.devices.map((d) => [d.id, d]));
  const eqByKey = new Map<string, (typeof norm.equipment)[number]>();
  for (const eq of norm.equipment) {
    if (eq.deviceRefId) eqByKey.set(`${eq.kind}:${eq.deviceRefId}`, eq);
  }
  const cctvDiag = norm.cctvTopology.devices.length > 0 ? evaluateCctvSystem(norm.cctvTopology) : null;

  const rows: OfficeUnifiedConnectionRecord[] = [];

  for (const c of norm.networkTopology.connections) {
    const src = netById.get(c.sourceDeviceId);
    const dst = netById.get(c.targetDeviceId);
    if (!src || !dst) continue;
    const sEq = eqByKey.get(`network:${src.id}`);
    const dEq = eqByKey.get(`network:${dst.id}`);
    const sLoc = getLocationLabels(norm, sEq?.scope, sEq?.floorId, sEq?.departmentId);
    const dLoc = getLocationLabels(norm, dEq?.scope, dEq?.floorId, dEq?.departmentId);
    const sPort = src.interfaces.find((i) => i.id === c.sourceInterfaceId);
    const dPort = dst.interfaces.find((i) => i.id === c.targetInterfaceId);
    const status = evaluateConnectionStatus(c, norm.networkTopology.devices);
    rows.push({
      id: c.id,
      system: 'network',
      sourceKind: 'network',
      sourceDeviceId: src.id,
      sourceName: src.name,
      sourceType: src.type,
      sourcePortId: c.sourceInterfaceId,
      sourcePortName: sPort?.name || 'eth',
      sourceFloorId: sEq?.floorId,
      sourceFloorName: sLoc.floorName,
      sourceDepartmentId: sEq?.departmentId,
      sourceDepartmentName: sLoc.departmentName,
      targetKind: 'network',
      targetDeviceId: dst.id,
      targetName: dst.name,
      targetType: dst.type,
      targetPortId: c.targetInterfaceId,
      targetPortName: dPort?.name || 'eth',
      targetFloorId: dEq?.floorId,
      targetFloorName: dLoc.floorName,
      targetDepartmentId: dEq?.departmentId,
      targetDepartmentName: dLoc.departmentName,
      cableType: c.cableType,
      connectionScope: computeConnectionScope(
        sEq?.scope,
        sEq?.floorId,
        sEq?.departmentId,
        dEq?.scope,
        dEq?.floorId,
        dEq?.departmentId
      ),
      isUp: status.isUp,
      statusLabel: status.isUp ? 'active' : 'down',
      reason: status.reason,
      estimatedLengthMeters: estimateCableMeters(norm, sEq, dEq),
    });
  }

  for (const c of norm.cctvTopology.connections) {
    const src = cctvById.get(c.sourceDeviceId);
    const dst = cctvById.get(c.targetDeviceId);
    if (!src || !dst) continue;
    const sEq = eqByKey.get(`cctv:${src.id}`);
    const dEq = eqByKey.get(`cctv:${dst.id}`);
    const sLoc = getLocationLabels(norm, sEq?.scope, sEq?.floorId, sEq?.departmentId);
    const dLoc = getLocationLabels(norm, dEq?.scope, dEq?.floorId, dEq?.departmentId);
    const sPort = src.ports.find((p) => p.id === c.sourcePortId);
    const dPort = dst.ports.find((p) => p.id === c.targetPortId);
    const st = cctvDiag?.connectionStates[c.id];
    const isUp = Boolean(st?.up);
    rows.push({
      id: c.id,
      system: 'cctv',
      sourceKind: 'cctv',
      sourceDeviceId: src.id,
      sourceName: src.name,
      sourceType: src.type,
      sourcePortId: c.sourcePortId,
      sourcePortName: sPort?.name || 'P',
      sourceFloorId: sEq?.floorId,
      sourceFloorName: sLoc.floorName,
      sourceDepartmentId: sEq?.departmentId,
      sourceDepartmentName: sLoc.departmentName,
      targetKind: 'cctv',
      targetDeviceId: dst.id,
      targetName: dst.name,
      targetType: dst.type,
      targetPortId: c.targetPortId,
      targetPortName: dPort?.name || 'P',
      targetFloorId: dEq?.floorId,
      targetFloorName: dLoc.floorName,
      targetDepartmentId: dEq?.departmentId,
      targetDepartmentName: dLoc.departmentName,
      cableType: c.cableType,
      connectionScope: computeConnectionScope(
        sEq?.scope,
        sEq?.floorId,
        sEq?.departmentId,
        dEq?.scope,
        dEq?.floorId,
        dEq?.departmentId
      ),
      isUp,
      statusLabel: isUp ? 'active' : 'down',
      reason: st?.reason,
      estimatedLengthMeters: c.cableType === 'sata-storage' ? 0.5 : estimateCableMeters(norm, sEq, dEq),
    });
  }

  for (const lk of norm.crossSystemLinks || []) {
    const sName =
      lk.sourceKind === 'network'
        ? netById.get(lk.sourceDeviceId)?.name
        : cctvById.get(lk.sourceDeviceId)?.name;
    const tName =
      lk.targetKind === 'network'
        ? netById.get(lk.targetDeviceId)?.name
        : cctvById.get(lk.targetDeviceId)?.name;
    if (!sName || !tName) continue;

    const sType =
      lk.sourceKind === 'network'
        ? netById.get(lk.sourceDeviceId)?.type || 'network'
        : cctvById.get(lk.sourceDeviceId)?.type || 'cctv';
    const tType =
      lk.targetKind === 'network'
        ? netById.get(lk.targetDeviceId)?.type || 'network'
        : cctvById.get(lk.targetDeviceId)?.type || 'cctv';

    const sPower =
      lk.sourceKind === 'network'
        ? netById.get(lk.sourceDeviceId)?.powerOn !== false
        : cctvById.get(lk.sourceDeviceId)?.powerOn !== false;
    const tPower =
      lk.targetKind === 'network'
        ? netById.get(lk.targetDeviceId)?.powerOn !== false
        : cctvById.get(lk.targetDeviceId)?.powerOn !== false;

    const sPortObj =
      lk.sourceKind === 'network'
        ? netById.get(lk.sourceDeviceId)?.interfaces.find((i) => i.id === lk.sourcePortId)
        : cctvById.get(lk.sourceDeviceId)?.ports.find((p) => p.id === lk.sourcePortId);
    const tPortObj =
      lk.targetKind === 'network'
        ? netById.get(lk.targetDeviceId)?.interfaces.find((i) => i.id === lk.targetPortId)
        : cctvById.get(lk.targetDeviceId)?.ports.find((p) => p.id === lk.targetPortId);

    const sEq = eqByKey.get(`${lk.sourceKind}:${lk.sourceDeviceId}`);
    const tEq = eqByKey.get(`${lk.targetKind}:${lk.targetDeviceId}`);
    const sLoc = getLocationLabels(norm, sEq?.scope, sEq?.floorId, sEq?.departmentId);
    const dLoc = getLocationLabels(norm, tEq?.scope, tEq?.floorId, tEq?.departmentId);

    const portsUp = sPortObj?.adminUp !== false && tPortObj?.adminUp !== false;
    const isUp = sPower && tPower && portsUp;

    rows.push({
      id: lk.id,
      system: 'cross-system',
      sourceKind: lk.sourceKind,
      sourceDeviceId: lk.sourceDeviceId,
      sourceName: sName,
      sourceType: sType,
      sourcePortId: lk.sourcePortId,
      sourcePortName: sPortObj?.name || 'Port',
      sourceFloorId: sEq?.floorId,
      sourceFloorName: sLoc.floorName,
      sourceDepartmentId: sEq?.departmentId,
      sourceDepartmentName: sLoc.departmentName,
      targetKind: lk.targetKind,
      targetDeviceId: lk.targetDeviceId,
      targetName: tName,
      targetType: tType,
      targetPortId: lk.targetPortId,
      targetPortName: tPortObj?.name || 'Port',
      targetFloorId: tEq?.floorId,
      targetFloorName: dLoc.floorName,
      targetDepartmentId: tEq?.departmentId,
      targetDepartmentName: dLoc.departmentName,
      cableType: lk.cableType,
      connectionScope: computeConnectionScope(
        sEq?.scope,
        sEq?.floorId,
        sEq?.departmentId,
        tEq?.scope,
        tEq?.floorId,
        tEq?.departmentId
      ),
      isUp,
      statusLabel: isUp ? 'active' : 'down',
      reason: !sPower
        ? `${sName} is powered off`
        : !tPower
        ? `${tName} is powered off`
        : !portsUp
        ? 'One or both ports are administratively down'
        : 'Cross-system Ethernet/Fiber bridge active',
      label: lk.label,
      estimatedLengthMeters: estimateCableMeters(norm, sEq, tEq),
    });
  }

  return rows;
}

function isIpEthernetCctvMedium(medium: string): boolean {
  return medium === 'ethernet' || medium === 'ethernet-poe';
}

function isBridgeableNetworkMedium(medium: string): boolean {
  return medium === 'ethernet' || medium === 'fiber';
}

/**
 * Connects ANY two compatible real devices anywhere in the building:
 * - Same-system Network ↔ Network (delegates to validateCableConnection)
 * - Same-system CCTV ↔ CCTV (delegates to validateCctvConnection)
 * - Cross-system CCTV ↔ Network (validates real Ethernet/Fiber/PoE port compatibility!)
 */
export function connectAnyOfficeDevices(
  project: VirtualOfficeProject,
  src: OfficeDeviceRef,
  dst: OfficeDeviceRef,
  opts?: {
    cableType?: string;
    label?: string;
    purpose?: OfficeCrossSystemLink['purpose'];
  }
): {
  ok: boolean;
  reason?: string;
  system?: 'network' | 'cctv' | 'cross-system';
  connectionId?: string;
  project: VirtualOfficeProject;
} {
  const norm = normalizeOfficeProject(project);
  if (src.kind === dst.kind && src.deviceId === dst.deviceId) {
    return { ok: false, reason: 'Cannot connect a device to itself.', project: norm };
  }

  const { occupiedNet, occupiedCctv } = getOccupiedPortSets(norm);

  // Case 1: Network ↔ Network
  if (src.kind === 'network' && dst.kind === 'network') {
    const sDev = norm.networkTopology.devices.find((d) => d.id === src.deviceId);
    const dDev = norm.networkTopology.devices.find((d) => d.id === dst.deviceId);
    if (!sDev || !dDev) {
      return { ok: false, reason: 'One or both network devices were not found.', project: norm };
    }
    const cable = (opts?.cableType as CableType) || 'straight-through';
    const sOcc = occupiedNet.get(sDev.id) || new Set<string>();
    const dOcc = occupiedNet.get(dDev.id) || new Set<string>();
    const prefMedia =
      cable === 'fiber' ? ['fiber'] : cable === 'wireless' ? ['wireless'] : ['ethernet', 'fiber'];
    const pickNetIf = (dev: typeof sDev, portId: string | undefined, occ: Set<string>) => {
      if (portId) return dev.interfaces.find((i) => i.id === portId) || null;
      for (const m of prefMedia) {
        const hit = dev.interfaces.find((i) => i.medium === m && !occ.has(i.id));
        if (hit) return hit;
      }
      return dev.interfaces.find((i) => !occ.has(i.id)) || null;
    };
    const sIf = pickNetIf(sDev, src.portId, sOcc);
    const dIf = pickNetIf(dDev, dst.portId, dOcc);
    if (!sIf) return { ok: false, reason: `No free compatible interface on ${sDev.name}.`, project: norm };
    if (!dIf) return { ok: false, reason: `No free compatible interface on ${dDev.name}.`, project: norm };
    if (sOcc.has(sIf.id)) return { ok: false, reason: `${sDev.name} ${sIf.name} is already connected.`, project: norm };
    if (dOcc.has(dIf.id)) return { ok: false, reason: `${dDev.name} ${dIf.name} is already connected.`, project: norm };

    const check = validateCableConnection(sDev, sIf, dDev, dIf, cable, norm.networkTopology.connections);
    if (!check.valid) return { ok: false, reason: check.reason, project: norm };

    const id = uid('nc');
    return {
      ok: true,
      system: 'network',
      connectionId: id,
      project: {
        ...norm,
        networkTopology: {
          ...norm.networkTopology,
          connections: [
            ...norm.networkTopology.connections,
            {
              id,
              sourceDeviceId: sDev.id,
              sourceInterfaceId: sIf.id,
              targetDeviceId: dDev.id,
              targetInterfaceId: dIf.id,
              cableType: cable,
            },
          ],
        },
        updatedAt: Date.now(),
      },
    };
  }

  // Case 2: CCTV ↔ CCTV
  if (src.kind === 'cctv' && dst.kind === 'cctv') {
    const sDev = norm.cctvTopology.devices.find((d) => d.id === src.deviceId);
    const dDev = norm.cctvTopology.devices.find((d) => d.id === dst.deviceId);
    if (!sDev || !dDev) {
      return { ok: false, reason: 'One or both CCTV devices were not found.', project: norm };
    }
    const sOcc = occupiedCctv.get(sDev.id) || new Set<string>();
    const dOcc = occupiedCctv.get(dDev.id) || new Set<string>();

    // Smart default cable type based on real device types
    let cable: CctvCableType = (opts?.cableType as CctvCableType) || 'ethernet-poe';
    if (!opts?.cableType) {
      if (sDev.type === 'hdd-storage' || dDev.type === 'hdd-storage') cable = 'sata-storage';
      else if (sDev.type === 'cctv-monitor' || dDev.type === 'cctv-monitor') cable = 'hdmi-vga';
      else if (sDev.cameraConfig?.signalType === 'analog' || dDev.cameraConfig?.signalType === 'analog') {
        cable = 'bnc';
      } else if (
        sDev.type === 'poe-switch' ||
        dDev.type === 'poe-switch' ||
        sDev.cameraConfig?.signalType === 'ip' ||
        dDev.cameraConfig?.signalType === 'ip'
      ) {
        cable = 'ethernet-poe';
      } else {
        cable = 'ethernet';
      }
    }

    const prefMedia: Array<CctvDevice['ports'][number]['medium']> =
      cable === 'sata-storage'
        ? ['sata']
        : cable === 'hdmi-vga'
        ? ['hdmi-vga']
        : cable === 'bnc'
        ? ['bnc']
        : cable === 'ethernet-poe'
        ? ['ethernet-poe', 'ethernet']
        : ['ethernet', 'ethernet-poe'];

    const pickCctvPort = (dev: CctvDevice, portId: string | undefined, occ: Set<string>) => {
      if (portId) return dev.ports.find((p) => p.id === portId) || null;
      for (const m of prefMedia) {
        const hit = dev.ports.find((p) => p.medium === m && !occ.has(p.id));
        if (hit) return hit;
      }
      return dev.ports.find((p) => !occ.has(p.id)) || null;
    };

    const sP = pickCctvPort(sDev, src.portId, sOcc);
    const dP = pickCctvPort(dDev, dst.portId, dOcc);
    if (!sP) return { ok: false, reason: `No free compatible port on ${sDev.name}.`, project: norm };
    if (!dP) return { ok: false, reason: `No free compatible port on ${dDev.name}.`, project: norm };
    if (sOcc.has(sP.id)) return { ok: false, reason: `${sDev.name} ${sP.name} is already connected.`, project: norm };
    if (dOcc.has(dP.id)) return { ok: false, reason: `${dDev.name} ${dP.name} is already connected.`, project: norm };

    const check = validateCctvConnection(sDev, sP, dDev, dP, cable, norm.cctvTopology.connections);
    if (!check.valid) return { ok: false, reason: check.reason, project: norm };

    const id = uid('cc');
    // Auto-register camera on recorder if directly attached
    let nextDevices = norm.cctvTopology.devices;
    const cam = sDev.category === 'cameras' ? sDev : dDev.category === 'cameras' ? dDev : null;
    const rec = sDev.category === 'recorders' ? sDev : dDev.category === 'recorders' ? dDev : null;
    if (cam && rec && rec.recorderConfig && !rec.recorderConfig.registeredCameraIds.includes(cam.id)) {
      if (rec.recorderConfig.registeredCameraIds.length < rec.recorderConfig.channels) {
        nextDevices = nextDevices.map((d) =>
          d.id === rec.id && d.recorderConfig
            ? {
                ...d,
                recorderConfig: {
                  ...d.recorderConfig,
                  registeredCameraIds: [...d.recorderConfig.registeredCameraIds, cam.id],
                },
              }
            : d
        );
      }
    }

    return {
      ok: true,
      system: 'cctv',
      connectionId: id,
      project: {
        ...norm,
        cctvTopology: {
          ...norm.cctvTopology,
          devices: nextDevices,
          connections: [
            ...norm.cctvTopology.connections,
            {
              id,
              sourceDeviceId: sDev.id,
              sourcePortId: sP.id,
              targetDeviceId: dDev.id,
              targetPortId: dP.id,
              cableType: cable,
            },
          ],
        },
        updatedAt: Date.now(),
      },
    };
  }

  // Case 3: Cross-system bridge (CCTV ↔ Network)
  const netRef = src.kind === 'network' ? src : dst;
  const cctvRef = src.kind === 'cctv' ? src : dst;
  const netDev = norm.networkTopology.devices.find((d) => d.id === netRef.deviceId);
  const cctvDev = norm.cctvTopology.devices.find((d) => d.id === cctvRef.deviceId);
  if (!netDev || !cctvDev) {
    return { ok: false, reason: 'One or both devices were not found.', project: norm };
  }

  // Validate hardware compatibility (no fake BNC/HDMI/HDD-to-Ethernet links!)
  const netCapableTypes = new Set([
    'switch-l2',
    'switch-l3',
    'router',
    'wireless-router',
    'firewall',
    'bridge',
    'modem',
    'server',
    'pc',
    'laptop',
  ]);
  if (!netCapableTypes.has(netDev.type)) {
    return {
      ok: false,
      reason: `${netDev.name} (${netDev.type}) cannot bridge CCTV infrastructure.`,
      project: norm,
    };
  }
  if (cctvDev.type === 'hdd-storage' || cctvDev.type === 'cctv-monitor') {
    return {
      ok: false,
      reason: `${cctvDev.name} (${cctvDev.type}) uses ${cctvDev.type === 'hdd-storage' ? 'SATA' : 'HDMI/VGA'} and cannot connect to an Ethernet network switch.`,
      project: norm,
    };
  }
  if (cctvDev.cameraConfig?.signalType === 'analog') {
    return {
      ok: false,
      reason: `Analog camera "${cctvDev.name}" uses BNC coax and must connect to a DVR/Hybrid DVR, not an Ethernet network switch.`,
      project: norm,
    };
  }

  const netOcc = occupiedNet.get(netDev.id) || new Set<string>();
  const cctvOcc = occupiedCctv.get(cctvDev.id) || new Set<string>();

  const netPort = netRef.portId
    ? netDev.interfaces.find((i) => i.id === netRef.portId)
    : netDev.interfaces.find((i) => isBridgeableNetworkMedium(i.medium) && !netOcc.has(i.id));
  if (!netPort) {
    return { ok: false, reason: `No free Ethernet/Fiber interface available on ${netDev.name}.`, project: norm };
  }
  if (!isBridgeableNetworkMedium(netPort.medium)) {
    return { ok: false, reason: `${netDev.name} ${netPort.name} (${netPort.medium}) is not compatible with CCTV Ethernet uplink.`, project: norm };
  }
  if (netOcc.has(netPort.id)) {
    return { ok: false, reason: `${netDev.name} ${netPort.name} is already connected.`, project: norm };
  }

  // Prefer non-PoE uplink Ethernet port on PoE switches first, then PoE-capable Ethernet
  const cctvPort = cctvRef.portId
    ? cctvDev.ports.find((p) => p.id === cctvRef.portId)
    : cctvDev.ports.find((p) => p.medium === 'ethernet' && !cctvOcc.has(p.id)) ||
      cctvDev.ports.find((p) => p.medium === 'ethernet-poe' && !cctvOcc.has(p.id));
  if (!cctvPort) {
    return { ok: false, reason: `No free Ethernet/PoE port available on ${cctvDev.name}.`, project: norm };
  }
  if (!isIpEthernetCctvMedium(cctvPort.medium)) {
    return { ok: false, reason: `${cctvDev.name} ${cctvPort.name} (${cctvPort.medium}) is not Ethernet compatible.`, project: norm };
  }
  if (cctvOcc.has(cctvPort.id)) {
    return { ok: false, reason: `${cctvDev.name} ${cctvPort.name} is already connected.`, project: norm };
  }

  const resolvedCable: OfficeCrossSystemLink['cableType'] =
    opts?.cableType === 'fiber'
      ? 'fiber'
      : opts?.cableType === 'ethernet-poe'
      ? 'ethernet-poe'
      : 'ethernet';

  const id = uid('brg');
  const link: OfficeCrossSystemLink = {
    id,
    sourceKind: src.kind,
    sourceDeviceId: src.deviceId,
    sourcePortId: src.kind === 'network' ? netPort.id : cctvPort.id,
    targetKind: dst.kind,
    targetDeviceId: dst.deviceId,
    targetPortId: dst.kind === 'network' ? netPort.id : cctvPort.id,
    cableType: resolvedCable,
    label: opts?.label || `${src.kind === 'network' ? netDev.name : cctvDev.name} ↔ ${dst.kind === 'network' ? netDev.name : cctvDev.name}`,
    purpose: opts?.purpose || 'uplink',
    createdAt: Date.now(),
  };

  return {
    ok: true,
    system: 'cross-system',
    connectionId: id,
    project: {
      ...norm,
      crossSystemLinks: [...(norm.crossSystemLinks || []), link],
      updatedAt: Date.now(),
    },
  };
}

/**
 * Removes any connection from Network, CCTV, or Cross-System bridge links.
 */
export function disconnectAnyOfficeConnection(
  project: VirtualOfficeProject,
  connectionId: string,
  system: 'network' | 'cctv' | 'cross-system'
): VirtualOfficeProject {
  const norm = normalizeOfficeProject(project);
  if (system === 'network') {
    return {
      ...norm,
      networkTopology: {
        ...norm.networkTopology,
        connections: norm.networkTopology.connections.filter((c) => c.id !== connectionId),
      },
      updatedAt: Date.now(),
    };
  }
  if (system === 'cctv') {
    return {
      ...norm,
      cctvTopology: {
        ...norm.cctvTopology,
        connections: norm.cctvTopology.connections.filter((c) => c.id !== connectionId),
      },
      updatedAt: Date.now(),
    };
  }
  return {
    ...norm,
    crossSystemLinks: (norm.crossSystemLinks || []).filter((lk) => lk.id !== connectionId),
    updatedAt: Date.now(),
  };
}

/**
 * Returns true if a device can forward Layer-2/Layer-3 IP traffic between ports.
 */
function canTransitTraffic(kind: 'network' | 'cctv', devType: string): boolean {
  if (kind === 'network') {
    return ['switch-l2', 'switch-l3', 'router', 'wireless-router', 'firewall', 'bridge', 'access-point', 'modem'].includes(devType);
  }
  return ['poe-switch', 'ethernet-switch', 'cctv-router'].includes(devType);
}

/**
 * Performs REAL Breadth-First Search graph traversal from an NVR/Hybrid-DVR across:
 *   - networkTopology.connections
 *   - cctvTopology.connections
 *   - crossSystemLinks (e.g., IT NVR ↔ IT Switch ↔ Security PoE Switch ↔ Security IP Cameras)
 * Respects powerOn state & port adminUp state on every hop.
 * Disconnecting ANY link or powering off ANY intermediate switch immediately breaks reachability!
 */
export function discoverReachableCamerasForNvr(
  project: VirtualOfficeProject,
  nvrDeviceId: string
): OfficeCameraDiscoveryResult | null {
  const norm = normalizeOfficeProject(project);
  const nvr = norm.cctvTopology.devices.find((d) => d.id === nvrDeviceId);
  if (!nvr || !nvr.recorderConfig) return null;

  const netById = new Map(norm.networkTopology.devices.map((d) => [d.id, d]));
  const cctvById = new Map(norm.cctvTopology.devices.map((d) => [d.id, d]));
  const eqByCctvId = new Map(
    norm.equipment.filter((e) => e.kind === 'cctv' && e.deviceRefId).map((e) => [e.deviceRefId!, e])
  );

  // Build adjacency list of active physical/logical links
  const adj = new Map<string, string[]>();
  const addEdge = (a: string, b: string) => {
    let la = adj.get(a);
    if (!la) {
      la = [];
      adj.set(a, la);
    }
    la.push(b);
    let lb = adj.get(b);
    if (!lb) {
      lb = [];
      adj.set(b, lb);
    }
    lb.push(a);
  };

  for (const c of norm.networkTopology.connections) {
    const s = netById.get(c.sourceDeviceId);
    const t = netById.get(c.targetDeviceId);
    if (!s || !t || !s.powerOn || !t.powerOn) continue;
    const sIf = s.interfaces.find((i) => i.id === c.sourceInterfaceId);
    const tIf = t.interfaces.find((i) => i.id === c.targetInterfaceId);
    if (sIf?.adminUp === false || tIf?.adminUp === false) continue;
    addEdge(`network:${s.id}`, `network:${t.id}`);
  }

  for (const c of norm.cctvTopology.connections) {
    if (c.cableType === 'sata-storage' || c.cableType === 'hdmi-vga') continue;
    const s = cctvById.get(c.sourceDeviceId);
    const t = cctvById.get(c.targetDeviceId);
    if (!s || !t || !s.powerOn || !t.powerOn) continue;
    const sP = s.ports.find((p) => p.id === c.sourcePortId);
    const tP = t.ports.find((p) => p.id === c.targetPortId);
    if (sP?.adminUp === false || tP?.adminUp === false) continue;
    // Analog BNC only reaches directly connected DVR/Hybrid (no Ethernet transit)
    if (c.cableType === 'bnc') {
      if (s.id === nvr.id || t.id === nvr.id) {
        addEdge(`cctv:${s.id}`, `cctv:${t.id}`);
      }
      continue;
    }
    addEdge(`cctv:${s.id}`, `cctv:${t.id}`);
  }

  for (const lk of norm.crossSystemLinks || []) {
    const sDev =
      lk.sourceKind === 'network' ? netById.get(lk.sourceDeviceId) : cctvById.get(lk.sourceDeviceId);
    const tDev =
      lk.targetKind === 'network' ? netById.get(lk.targetDeviceId) : cctvById.get(lk.targetDeviceId);
    if (!sDev || !tDev || !sDev.powerOn || !tDev.powerOn) continue;
    const sP =
      lk.sourceKind === 'network'
        ? netById.get(lk.sourceDeviceId)?.interfaces.find((i) => i.id === lk.sourcePortId)
        : cctvById.get(lk.sourceDeviceId)?.ports.find((p) => p.id === lk.sourcePortId);
    const tP =
      lk.targetKind === 'network'
        ? netById.get(lk.targetDeviceId)?.interfaces.find((i) => i.id === lk.targetPortId)
        : cctvById.get(lk.targetDeviceId)?.ports.find((p) => p.id === lk.targetPortId);
    if (sP?.adminUp === false || tP?.adminUp === false) continue;
    addEdge(`${lk.sourceKind}:${sDev.id}`, `${lk.targetKind}:${tDev.id}`);
  }

  // BFS from the NVR node — only traverse transit switches/PoE/routers/firewalls
  const startKey = `cctv:${nvr.id}`;
  const parent = new Map<string, string | null>();
  if (nvr.powerOn) {
    parent.set(startKey, null);
    const queue: string[] = [startKey];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const [curKind, curId] = cur.split(':') as ['network' | 'cctv', string];
      // Do not forward past another endpoint (camera / PC / printer / NVR)
      if (cur !== startKey) {
        const curType =
          curKind === 'network' ? netById.get(curId)?.type || '' : cctvById.get(curId)?.type || '';
        if (!canTransitTraffic(curKind, curType)) continue;
      }
      for (const nxt of adj.get(cur) || []) {
        if (!parent.has(nxt)) {
          parent.set(nxt, cur);
          queue.push(nxt);
        }
      }
    }
  }

  const getNodeName = (key: string) => {
    const [k, id] = key.split(':') as ['network' | 'cctv', string];
    return k === 'network' ? netById.get(id)?.name || id : cctvById.get(id)?.name || id;
  };

  const reconstructPath = (endKey: string): string[] => {
    const path: string[] = [];
    let cur: string | null | undefined = endKey;
    while (cur) {
      path.unshift(getNodeName(cur));
      cur = parent.get(cur);
    }
    return path;
  };

  // Map camera IDs already registered on OTHER recorders
  const otherNvrOwner = new Map<string, string>();
  for (const d of norm.cctvTopology.devices) {
    if (d.id !== nvr.id && d.recorderConfig) {
      for (const cid of d.recorderConfig.registeredCameraIds) {
        otherNvrOwner.set(cid, d.name);
      }
    }
  }

  const registeredSet = new Set(nvr.recorderConfig.registeredCameraIds);
  const reachable: OfficeCameraDiscoveryEntry[] = [];
  const unreachable: OfficeCameraDiscoveryEntry[] = [];

  for (const cam of norm.cctvTopology.devices) {
    if (cam.category !== 'cameras') continue;
    const eq = eqByCctvId.get(cam.id);
    const loc = getLocationLabels(norm, eq?.scope, eq?.floorId, eq?.departmentId);
    const camKey = `cctv:${cam.id}`;
    const isAnalog = cam.cameraConfig?.signalType === 'analog';
    const compatibleRecorder =
      nvr.recorderConfig.recorderType === 'hybrid'
        ? true
        : nvr.recorderConfig.recorderType === 'dvr'
        ? isAnalog
        : !isAnalog;
    const hasPath = parent.has(camKey);
    const isReachable = nvr.powerOn && cam.powerOn && compatibleRecorder && hasPath;

    let reason = 'Reachable across active network path';
    if (!nvr.powerOn) reason = `${nvr.name} is powered off`;
    else if (!cam.powerOn) reason = 'Camera is powered off';
    else if (!compatibleRecorder) {
      reason = isAnalog
        ? 'Analog camera cannot be discovered by an IP NVR'
        : 'IP camera requires an NVR or Hybrid recorder';
    } else if (!hasPath) {
      reason = 'No active connected path between this camera and recorder';
    }

    const pathNames = hasPath ? reconstructPath(camKey) : [];
    const entry: OfficeCameraDiscoveryEntry = {
      cameraId: cam.id,
      name: cam.name,
      type: cam.type,
      ipAddress: cam.cameraConfig?.ipAddress || '—',
      floorId: eq?.floorId,
      floorName: loc.floorName,
      departmentId: eq?.departmentId,
      departmentName: loc.departmentName,
      powerOn: cam.powerOn,
      reachable: isReachable,
      assignedToThisNvr: registeredSet.has(cam.id),
      assignedToOtherNvrName: otherNvrOwner.get(cam.id),
      pathNames,
      hopCount: pathNames.length > 0 ? pathNames.length - 1 : 0,
      reason,
    };

    if (isReachable) reachable.push(entry);
    else unreachable.push(entry);
  }

  return {
    nvrId: nvr.id,
    nvrName: nvr.name,
    channels: nvr.recorderConfig.channels,
    assignedCount: nvr.recorderConfig.registeredCameraIds.length,
    reachable,
    unreachable,
  };
}

/**
 * Adds a camera to an NVR ONLY if it is genuinely reachable through connected switches/links
 * and the NVR has remaining channel capacity.
 */
export function assignCameraToNvr(
  project: VirtualOfficeProject,
  nvrDeviceId: string,
  cameraId: string
): { ok: boolean; reason?: string; project: VirtualOfficeProject } {
  const norm = normalizeOfficeProject(project);
  const discovery = discoverReachableCamerasForNvr(norm, nvrDeviceId);
  if (!discovery) return { ok: false, reason: 'Recorder not found.', project: norm };

  const nvr = norm.cctvTopology.devices.find((d) => d.id === nvrDeviceId);
  if (!nvr?.recorderConfig) return { ok: false, reason: 'Recorder configuration missing.', project: norm };
  const hit = discovery.reachable.find((c) => c.cameraId === cameraId);
  if (!hit) {
    const miss = discovery.unreachable.find((c) => c.cameraId === cameraId);
    return {
      ok: false,
      reason: miss?.reason || 'Camera is not reachable from this NVR.',
      project: norm,
    };
  }
  if (nvr.recorderConfig.registeredCameraIds.includes(cameraId)) {
    return { ok: true, project: norm };
  }
  if (nvr.recorderConfig.registeredCameraIds.length >= nvr.recorderConfig.channels) {
    return {
      ok: false,
      reason: `${nvr.name} channel capacity (${nvr.recorderConfig.channels}) is full.`,
      project: norm,
    };
  }

  return {
    ok: true,
    project: {
      ...norm,
      cctvTopology: {
        ...norm.cctvTopology,
        devices: norm.cctvTopology.devices.map((d) =>
          d.id === nvrDeviceId && d.recorderConfig
            ? {
                ...d,
                recorderConfig: {
                  ...d.recorderConfig,
                  registeredCameraIds: [...d.recorderConfig.registeredCameraIds, cameraId],
                },
              }
            : d
        ),
      },
      updatedAt: Date.now(),
    },
  };
}

export function removeCameraFromNvr(
  project: VirtualOfficeProject,
  nvrDeviceId: string,
  cameraId: string
): VirtualOfficeProject {
  const norm = normalizeOfficeProject(project);
  return {
    ...norm,
    cctvTopology: {
      ...norm.cctvTopology,
      devices: norm.cctvTopology.devices.map((d) =>
        d.id === nvrDeviceId && d.recorderConfig
          ? {
              ...d,
              recorderConfig: {
                ...d.recorderConfig,
                registeredCameraIds: d.recorderConfig.registeredCameraIds.filter((id) => id !== cameraId),
              },
            }
          : d
      ),
    },
    updatedAt: Date.now(),
  };
}

/**
 * Returns live per-camera NVR reachability across the entire office (including cross-dept links).
 */
export function getCameraNvrStatusMap(
  project: VirtualOfficeProject
): Map<string, { nvrId: string; nvrName: string; reachable: boolean; pathNames: string[]; reason: string }> {
  const norm = normalizeOfficeProject(project);
  const result = new Map<
    string,
    { nvrId: string; nvrName: string; reachable: boolean; pathNames: string[]; reason: string }
  >();
  for (const dev of norm.cctvTopology.devices) {
    if (!dev.recorderConfig || dev.recorderConfig.registeredCameraIds.length === 0) continue;
    const disc = discoverReachableCamerasForNvr(norm, dev.id);
    if (!disc) continue;
    for (const cid of dev.recorderConfig.registeredCameraIds) {
      const r = disc.reachable.find((c) => c.cameraId === cid);
      const u = disc.unreachable.find((c) => c.cameraId === cid);
      if (r) {
        result.set(cid, {
          nvrId: dev.id,
          nvrName: dev.name,
          reachable: true,
          pathNames: r.pathNames,
          reason: r.reason,
        });
      } else {
        result.set(cid, {
          nvrId: dev.id,
          nvrName: dev.name,
          reachable: false,
          pathNames: [],
          reason: u?.reason || 'Link disconnected or unreachable',
        });
      }
    }
  }
  return result;
}

// ─── Structural Office Relationships (Builder-Level — separate from Device Links) ───

export interface StructuralEndpointSpec {
  type: OfficeStructuralEndpointType;
  floorId?: string;
  departmentId?: string;
}

function sameStructuralEndpoint(a: StructuralEndpointSpec, b: StructuralEndpointSpec): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'server-room') return true;
  if (a.type === 'floor') return a.floorId === b.floorId;
  return a.departmentId === b.departmentId;
}

function deriveStructuralLinkKind(
  src: StructuralEndpointSpec,
  dst: StructuralEndpointSpec
): OfficeStructuralLinkKind {
  if (src.type === 'server-room' || dst.type === 'server-room') return 'server-room-uplink';
  if (src.type === 'floor' && dst.type === 'floor') return 'inter-floor';
  if (src.floorId && dst.floorId && src.floorId !== dst.floorId) return 'inter-floor';
  return 'inter-department';
}

export function resolveStructuralEndpointLabel(
  project: VirtualOfficeProject,
  spec: StructuralEndpointSpec
): { title: string; floorName: string; departmentName: string } {
  if (spec.type === 'server-room') {
    const name = project.serverRoom?.name || 'Central Server Room';
    return { title: name, floorName: 'Core', departmentName: name };
  }
  const fl = (project.floors || []).find((f) => f.id === spec.floorId);
  if (spec.type === 'floor') {
    return {
      title: fl?.name || 'Floor',
      floorName: fl?.name || 'Floor',
      departmentName: 'Floor Backbone / IDF',
    };
  }
  const found = findDepartmentById(project, spec.departmentId);
  const floorName = found?.floor.name || fl?.name || 'Floor';
  const departmentName = found?.department.name || 'Department';
  return {
    title: `${departmentName} (${floorName})`,
    floorName,
    departmentName,
  };
}

export function addStructuralLink(
  project: VirtualOfficeProject,
  source: StructuralEndpointSpec,
  target: StructuralEndpointSpec,
  opts?: {
    medium?: OfficeStructuralLink['medium'];
    status?: OfficeStructuralLink['status'];
    label?: string;
    notes?: string;
  }
): { ok: boolean; reason?: string; link?: OfficeStructuralLink; project: VirtualOfficeProject } {
  const norm = normalizeOfficeProject(project);
  if (sameStructuralEndpoint(source, target)) {
    return { ok: false, reason: 'Cannot connect a location to itself.', project: norm };
  }
  const existing = norm.structuralLinks || [];
  const dup = existing.some(
    (lk) =>
      (sameStructuralEndpoint(
        { type: lk.sourceType, floorId: lk.sourceFloorId, departmentId: lk.sourceDepartmentId },
        source
      ) &&
        sameStructuralEndpoint(
          { type: lk.targetType, floorId: lk.targetFloorId, departmentId: lk.targetDepartmentId },
          target
        )) ||
      (sameStructuralEndpoint(
        { type: lk.sourceType, floorId: lk.sourceFloorId, departmentId: lk.sourceDepartmentId },
        target
      ) &&
        sameStructuralEndpoint(
          { type: lk.targetType, floorId: lk.targetFloorId, departmentId: lk.targetDepartmentId },
          source
        ))
  );
  if (dup) {
    return {
      ok: false,
      reason: 'A structural connection between these two locations already exists.',
      project: norm,
    };
  }
  const link: OfficeStructuralLink = {
    id: uid('str'),
    label: opts?.label?.trim() || undefined,
    linkKind: deriveStructuralLinkKind(source, target),
    medium: opts?.medium || 'fiber',
    sourceType: source.type,
    sourceFloorId: source.floorId,
    sourceDepartmentId: source.departmentId,
    targetType: target.type,
    targetFloorId: target.floorId,
    targetDepartmentId: target.departmentId,
    status: opts?.status || 'provisioned',
    notes: opts?.notes?.trim() || undefined,
    createdAt: Date.now(),
  };
  return {
    ok: true,
    link,
    project: {
      ...norm,
      structuralLinks: [...existing, link],
      updatedAt: Date.now(),
    },
  };
}

export function updateStructuralLinkStatus(
  project: VirtualOfficeProject,
  linkId: string,
  status: OfficeStructuralLink['status']
): VirtualOfficeProject {
  const norm = normalizeOfficeProject(project);
  return {
    ...norm,
    structuralLinks: (norm.structuralLinks || []).map((lk) =>
      lk.id === linkId ? { ...lk, status } : lk
    ),
    updatedAt: Date.now(),
  };
}

export function removeStructuralLink(
  project: VirtualOfficeProject,
  linkId: string
): VirtualOfficeProject {
  const norm = normalizeOfficeProject(project);
  return {
    ...norm,
    structuralLinks: (norm.structuralLinks || []).filter((lk) => lk.id !== linkId),
    updatedAt: Date.now(),
  };
}
