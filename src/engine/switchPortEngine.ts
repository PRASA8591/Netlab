import type {
  CctvConnection,
  CctvDevice,
  CctvPort,
} from '../types/cctv';
import type {
  NetworkConnection,
  NetworkDevice,
  NetworkInterface,
} from '../types/network';
import { generateCctvId } from '../models/cctvCatalog';
import { generateId, generateMacAddress } from '../models/deviceFactory';

export const SWITCH_PORT_PRESETS = [8, 12, 16, 24, 32, 48] as const;
export const MIN_SWITCH_PORTS = 4;
export const MAX_SWITCH_PORTS = 48;

export interface AffectedConnectionInfo {
  connectionId: string;
  portId: string;
  portName: string;
  portNumber: number;
  peerDeviceId: string;
  peerDeviceName: string;
  peerPortName: string;
}

export interface SwitchResizePlan {
  currentCount: number;
  targetCount: number;
  highestOccupiedPort: number;
  allowedWithoutDisconnect: boolean;
  requiresConfirmation: boolean;
  affectedConnections: AffectedConnectionInfo[];
  warningMessage?: string;
}

export interface NetworkSwitchPoeSummary {
  switchId: string;
  poeSupported: boolean;
  poeEnabled: boolean;
  budgetWatts: number;
  usedWatts: number;
  availableWatts: number;
  overloaded: boolean;
  perPort: Record<
    string,
    {
      capable: boolean;
      enabled: boolean;
      drawWatts: number;
      poeClass: '802.3af' | '802.3at' | '802.3bt' | 'none';
      peerName?: string;
      status: 'delivering' | 'disabled' | 'non-poe-peer' | 'unconnected' | 'not-supported' | 'overloaded';
    }
  >;
}

export function clampSwitchPortCount(count: number): number {
  if (!Number.isFinite(count)) return 8;
  return Math.max(MIN_SWITCH_PORTS, Math.min(MAX_SWITCH_PORTS, Math.round(count)));
}

/** Extract 1-based access port number from names like Fa0/1, PoE-3, Gi0/12 */
export function parseAccessPortNumber(name: string): number | null {
  const faMatch = /^Fa0\/(\d+)$/i.exec(name.trim());
  if (faMatch) return Number(faMatch[1]);
  const poeMatch = /^PoE-(\d+)$/i.exec(name.trim());
  if (poeMatch) return Number(poeMatch[1]);
  const giMatch = /^Gi0\/(\d+)$/i.exec(name.trim());
  if (giMatch) return Number(giMatch[1]);
  return null;
}

export function isNetworkAccessPort(iface: NetworkInterface): boolean {
  return /^Fa0\/\d+$/i.test(iface.name.trim());
}

export function getNetworkSwitchAccessPorts(device: NetworkDevice): NetworkInterface[] {
  return device.interfaces
    .filter(isNetworkAccessPort)
    .sort((a, b) => (parseAccessPortNumber(a.name) || 0) - (parseAccessPortNumber(b.name) || 0));
}

export function getNetworkSwitchUplinkPorts(device: NetworkDevice): NetworkInterface[] {
  return device.interfaces.filter((i) => !isNetworkAccessPort(i));
}

export function getNetworkSwitchPortCount(device: NetworkDevice): number {
  if (device.switchConfig?.portCount && device.switchConfig.portCount >= MIN_SWITCH_PORTS) {
    return device.switchConfig.portCount;
  }
  const access = getNetworkSwitchAccessPorts(device);
  return access.length || 8;
}

export function estimatePeerPoeDraw(peer: NetworkDevice): {
  needsPoe: boolean;
  watts: number;
  poeClass: '802.3af' | '802.3at' | '802.3bt' | 'none';
} {
  switch (peer.type) {
    case 'ip-phone':
      return { needsPoe: true, watts: 7, poeClass: '802.3af' };
    case 'access-point':
      return { needsPoe: true, watts: 15, poeClass: '802.3at' };
    default:
      return { needsPoe: false, watts: 0, poeClass: 'none' };
  }
}

export function evaluateNetworkSwitchPoe(
  device: NetworkDevice,
  allDevices: NetworkDevice[],
  connections: NetworkConnection[]
): NetworkSwitchPoeSummary {
  const poeSupported = Boolean(device.switchConfig?.poeEnabled !== undefined);
  const poeEnabled = Boolean(device.switchConfig?.poeEnabled);
  const budgetWatts = device.switchConfig?.poeBudgetWatts ?? (poeEnabled ? 120 : 0);
  const devMap = new Map(allDevices.map((d) => [d.id, d]));

  let usedWatts = 0;
  let overloaded = false;
  const perPort: NetworkSwitchPoeSummary['perPort'] = {};

  for (const iface of device.interfaces) {
    const capable = Boolean(iface.poeCapable);
    const portPoeOn = iface.poeEnabled !== false;

    if (!capable) {
      perPort[iface.id] = {
        capable: false,
        enabled: false,
        drawWatts: 0,
        poeClass: 'none',
        status: 'not-supported',
      };
      continue;
    }

    const conn = connections.find(
      (c) =>
        (c.sourceDeviceId === device.id && c.sourceInterfaceId === iface.id) ||
        (c.targetDeviceId === device.id && c.targetInterfaceId === iface.id)
    );
    if (!conn) {
      perPort[iface.id] = {
        capable: true,
        enabled: poeEnabled && portPoeOn,
        drawWatts: 0,
        poeClass: 'none',
        status: poeEnabled && portPoeOn ? 'unconnected' : 'disabled',
      };
      continue;
    }

    const peerId = conn.sourceDeviceId === device.id ? conn.targetDeviceId : conn.sourceDeviceId;
    const peer = devMap.get(peerId);
    if (!peer || !peer.powerOn || !device.powerOn || !iface.adminUp) {
      perPort[iface.id] = {
        capable: true,
        enabled: poeEnabled && portPoeOn,
        drawWatts: 0,
        poeClass: 'none',
        peerName: peer?.name,
        status: poeEnabled && portPoeOn ? 'unconnected' : 'disabled',
      };
      continue;
    }

    const customDraw = iface.poeDrawWatts ?? 0;
    const est = estimatePeerPoeDraw(peer);
    const effectiveDraw = customDraw > 0 ? customDraw : est.watts;

    if (!est.needsPoe && customDraw <= 0) {
      perPort[iface.id] = {
        capable: true,
        enabled: poeEnabled && portPoeOn,
        drawWatts: 0,
        poeClass: 'none',
        peerName: peer.name,
        status: poeEnabled && portPoeOn ? 'non-poe-peer' : 'disabled',
      };
      continue;
    }

    if (!poeEnabled || !portPoeOn) {
      perPort[iface.id] = {
        capable: true,
        enabled: false,
        drawWatts: 0,
        poeClass: est.poeClass,
        peerName: peer.name,
        status: 'disabled',
      };
      continue;
    }

    if (usedWatts + effectiveDraw <= budgetWatts) {
      usedWatts += effectiveDraw;
      perPort[iface.id] = {
        capable: true,
        enabled: true,
        drawWatts: effectiveDraw,
        poeClass: est.poeClass,
        peerName: peer.name,
        status: 'delivering',
      };
    } else {
      usedWatts += effectiveDraw;
      overloaded = true;
      perPort[iface.id] = {
        capable: true,
        enabled: true,
        drawWatts: effectiveDraw,
        poeClass: est.poeClass,
        peerName: peer.name,
        status: 'overloaded',
      };
    }
  }

  return {
    switchId: device.id,
    poeSupported,
    poeEnabled,
    budgetWatts,
    usedWatts,
    availableWatts: Math.max(0, budgetWatts - usedWatts),
    overloaded,
    perPort,
  };
}

export function planNetworkSwitchResize(
  device: NetworkDevice,
  requestedCount: number,
  allDevices: NetworkDevice[],
  connections: NetworkConnection[]
): SwitchResizePlan {
  const targetCount = clampSwitchPortCount(requestedCount);
  const accessPorts = getNetworkSwitchAccessPorts(device);
  const currentCount = accessPorts.length;
  const devMap = new Map(allDevices.map((d) => [d.id, d]));

  let highestOccupiedPort = 0;
  const affectedConnections: AffectedConnectionInfo[] = [];

  for (const iface of accessPorts) {
    const portNum = parseAccessPortNumber(iface.name) || 0;
    const conn = connections.find(
      (c) =>
        (c.sourceDeviceId === device.id && c.sourceInterfaceId === iface.id) ||
        (c.targetDeviceId === device.id && c.targetInterfaceId === iface.id)
    );
    if (!conn) continue;
    if (portNum > highestOccupiedPort) highestOccupiedPort = portNum;

    if (portNum > targetCount) {
      const isSrc = conn.sourceDeviceId === device.id;
      const peerId = isSrc ? conn.targetDeviceId : conn.sourceDeviceId;
      const peerIfId = isSrc ? conn.targetInterfaceId : conn.sourceInterfaceId;
      const peer = devMap.get(peerId);
      const peerIf = peer?.interfaces.find((p) => p.id === peerIfId);
      affectedConnections.push({
        connectionId: conn.id,
        portId: iface.id,
        portName: iface.name,
        portNumber: portNum,
        peerDeviceId: peerId,
        peerDeviceName: peer?.name || 'Unknown Device',
        peerPortName: peerIf?.name || 'Port',
      });
    }
  }

  const allowedWithoutDisconnect = targetCount >= highestOccupiedPort;
  const requiresConfirmation = affectedConnections.length > 0;
  const warningMessage = requiresConfirmation
    ? `Reducing ${device.name} to ${targetCount} ports would remove ${affectedConnections.length} active connection(s): ${affectedConnections
        .map((a) => `${a.portName} -> ${a.peerDeviceName} (${a.peerPortName})`)
        .join(', ')}.`
    : undefined;

  return {
    currentCount,
    targetCount,
    highestOccupiedPort,
    allowedWithoutDisconnect,
    requiresConfirmation,
    affectedConnections,
    warningMessage,
  };
}

export function applyNetworkSwitchResize(
  device: NetworkDevice,
  requestedCount: number,
  allDevices: NetworkDevice[],
  connections: NetworkConnection[],
  confirmRemoveConnections = false
): {
  ok: boolean;
  device: NetworkDevice;
  connections: NetworkConnection[];
  removedConnectionIds: string[];
  plan: SwitchResizePlan;
} {
  const plan = planNetworkSwitchResize(device, requestedCount, allDevices, connections);
  if (plan.requiresConfirmation && !confirmRemoveConnections) {
    return {
      ok: false,
      device,
      connections,
      removedConnectionIds: [],
      plan,
    };
  }

  const targetCount = plan.targetCount;
  const existingAccess = getNetworkSwitchAccessPorts(device);
  const uplinks = getNetworkSwitchUplinkPorts(device);
  const byNumber = new Map<number, NetworkInterface>();
  for (const iface of existingAccess) {
    const num = parseAccessPortNumber(iface.name);
    if (num !== null) byNumber.set(num, iface);
  }

  const poeDefaultOn = Boolean(device.switchConfig?.poeEnabled);
  const nextAccess: NetworkInterface[] = [];

  for (let i = 1; i <= targetCount; i += 1) {
    const existing = byNumber.get(i);
    if (existing) {
      nextAccess.push(existing);
    } else {
      nextAccess.push({
        id: generateId('if'),
        name: `Fa0/${i}`,
        medium: 'ethernet',
        macAddress: generateMacAddress(),
        ipAddress: '',
        subnetMask: '',
        adminUp: true,
        isL3: false,
        vlanMode: 'access',
        accessVlan: 1,
        trunkAllowedVlans: [1, 10, 20, 30],
        stpState: 'forwarding',
        speedMbps: 1000,
        duplex: 'auto',
        poeCapable: true,
        poeEnabled: poeDefaultOn,
        poeClass: 'none',
      });
    }
  }

  const removedIds = new Set(plan.affectedConnections.map((a) => a.connectionId));
  const nextConnections =
    removedIds.size > 0
      ? connections.filter((c) => !removedIds.has(c.id))
      : connections;

  const updatedDevice: NetworkDevice = {
    ...device,
    interfaces: [...nextAccess, ...uplinks],
    switchConfig: {
      portCount: targetCount,
      poeEnabled: device.switchConfig?.poeEnabled ?? false,
      poeBudgetWatts: device.switchConfig?.poeBudgetWatts ?? (poeDefaultOn ? 120 : 0),
      uplinkCount: uplinks.filter((u) => u.medium !== 'console').length,
    },
  };

  return {
    ok: true,
    device: updatedDevice,
    connections: nextConnections,
    removedConnectionIds: Array.from(removedIds),
    plan,
  };
}

// ===== CCTV Switch Dynamic Port Helpers =====

export function isCctvAccessPort(port: CctvPort, isPoeSwitch: boolean): boolean {
  if (isPoeSwitch) return /^PoE-\d+$/i.test(port.name.trim());
  return /^Gi0\/\d+$/i.test(port.name.trim());
}

export function getCctvSwitchAccessPorts(device: CctvDevice): CctvPort[] {
  const isPoe = Boolean(device.switchConfig?.isPoe);
  return device.ports
    .filter((p) => isCctvAccessPort(p, isPoe))
    .sort((a, b) => (parseAccessPortNumber(a.name) || 0) - (parseAccessPortNumber(b.name) || 0));
}

export function getCctvSwitchUplinkPorts(device: CctvDevice): CctvPort[] {
  const isPoe = Boolean(device.switchConfig?.isPoe);
  return device.ports.filter((p) => !isCctvAccessPort(p, isPoe));
}

export function planCctvSwitchResize(
  device: CctvDevice,
  requestedCount: number,
  allDevices: CctvDevice[],
  connections: CctvConnection[]
): SwitchResizePlan {
  const targetCount = clampSwitchPortCount(requestedCount);
  const accessPorts = getCctvSwitchAccessPorts(device);
  const currentCount = accessPorts.length;
  const devMap = new Map(allDevices.map((d) => [d.id, d]));

  let highestOccupiedPort = 0;
  const affectedConnections: AffectedConnectionInfo[] = [];

  for (const port of accessPorts) {
    const portNum = parseAccessPortNumber(port.name) || 0;
    const conn = connections.find(
      (c) =>
        (c.sourceDeviceId === device.id && c.sourcePortId === port.id) ||
        (c.targetDeviceId === device.id && c.targetPortId === port.id)
    );
    if (!conn) continue;
    if (portNum > highestOccupiedPort) highestOccupiedPort = portNum;

    if (portNum > targetCount) {
      const isSrc = conn.sourceDeviceId === device.id;
      const peerId = isSrc ? conn.targetDeviceId : conn.sourceDeviceId;
      const peerPortId = isSrc ? conn.targetPortId : conn.sourcePortId;
      const peer = devMap.get(peerId);
      const peerPort = peer?.ports.find((p) => p.id === peerPortId);
      affectedConnections.push({
        connectionId: conn.id,
        portId: port.id,
        portName: port.name,
        portNumber: portNum,
        peerDeviceId: peerId,
        peerDeviceName: peer?.name || 'Unknown Device',
        peerPortName: peerPort?.name || 'Port',
      });
    }
  }

  const allowedWithoutDisconnect = targetCount >= highestOccupiedPort;
  const requiresConfirmation = affectedConnections.length > 0;
  const warningMessage = requiresConfirmation
    ? `Reducing ${device.name} to ${targetCount} ports would disconnect ${affectedConnections.length} link(s): ${affectedConnections
        .map((a) => `${a.portName} -> ${a.peerDeviceName}`)
        .join(', ')}.`
    : undefined;

  return {
    currentCount,
    targetCount,
    highestOccupiedPort,
    allowedWithoutDisconnect,
    requiresConfirmation,
    affectedConnections,
    warningMessage,
  };
}

export function applyCctvSwitchResize(
  device: CctvDevice,
  requestedCount: number,
  allDevices: CctvDevice[],
  connections: CctvConnection[],
  confirmRemoveConnections = false
): {
  ok: boolean;
  device: CctvDevice;
  connections: CctvConnection[];
  removedConnectionIds: string[];
  plan: SwitchResizePlan;
} {
  const plan = planCctvSwitchResize(device, requestedCount, allDevices, connections);
  if (plan.requiresConfirmation && !confirmRemoveConnections) {
    return { ok: false, device, connections, removedConnectionIds: [], plan };
  }

  const targetCount = plan.targetCount;
  const isPoe = Boolean(device.switchConfig?.isPoe);
  const existingAccess = getCctvSwitchAccessPorts(device);
  const uplinks = getCctvSwitchUplinkPorts(device);
  const byNumber = new Map<number, CctvPort>();
  for (const p of existingAccess) {
    const n = parseAccessPortNumber(p.name);
    if (n !== null) byNumber.set(n, p);
  }

  const nextAccess: CctvPort[] = [];
  for (let i = 1; i <= targetCount; i += 1) {
    const existing = byNumber.get(i);
    if (existing) {
      nextAccess.push(existing);
    } else {
      nextAccess.push({
        id: generateCctvId('port'),
        name: isPoe ? `PoE-${i}` : `Gi0/${i}`,
        medium: isPoe ? 'ethernet-poe' : 'ethernet',
        poeCapable: isPoe,
        poeEnabled: isPoe,
        poeBudgetWatts: isPoe ? 30 : undefined,
        speedMbps: 1000,
        duplex: 'auto',
        vlanId: 1,
        adminUp: true,
      });
    }
  }

  const removedIds = new Set(plan.affectedConnections.map((a) => a.connectionId));
  const nextConnections =
    removedIds.size > 0
      ? connections.filter((c) => !removedIds.has(c.id))
      : connections;

  const updatedDevice: CctvDevice = {
    ...device,
    ports: [...nextAccess, ...uplinks],
    switchConfig: {
      isPoe,
      poeEnabled: isPoe ? device.switchConfig?.poeEnabled ?? true : false,
      poeBudgetWatts: device.switchConfig?.poeBudgetWatts ?? (isPoe ? 120 : 0),
      portCount: targetCount,
      uplinkCount: uplinks.length,
      vlanSupport: device.switchConfig?.vlanSupport ?? true,
    },
  };

  return {
    ok: true,
    device: updatedDevice,
    connections: nextConnections,
    removedConnectionIds: Array.from(removedIds),
    plan,
  };
}
