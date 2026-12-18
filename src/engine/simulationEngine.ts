import { CABLE_TYPES } from '../models/deviceCatalog';
import { generateId } from '../models/deviceFactory';
import type {
  AclRule,
  CableType,
  FtpFile,
  NetworkConnection,
  NetworkDevice,
  NetworkInterface,
  PacketHop,
  PacketProtocol,
  PingResult,
  PrintJob,
  SharedFolder,
  TracerouteHop,
  TracerouteResult,
} from '../types/network';
import {
  intToIp,
  ipMatchesNetwork,
  ipToInt,
  isSameSubnet,
  isValidIPv4,
  isValidSubnetMask,
  maskToPrefixLength,
} from './ipUtils';
import {
  computeAllRoutingTables,
  isL3ForwardingDevice,
  type EffectiveRouteEntry,
} from './routingEngine';
import { computeStpTopology, type StpAnalysisResult } from './stpEngine';

export interface LinkStatus {
  connectionId: string;
  isUp: boolean;
  stpBlocked?: boolean;
  reason?: string;
}

export function validateCableConnection(
  srcDev: NetworkDevice,
  srcIf: NetworkInterface,
  dstDev: NetworkDevice,
  dstIf: NetworkInterface,
  cableType: CableType,
  existingConnections: NetworkConnection[]
): { valid: boolean; reason?: string } {
  if (srcDev.id === dstDev.id) {
    return { valid: false, reason: 'Cannot connect a device to itself.' };
  }

  const isOccupied = (devId: string, ifId: string) =>
    existingConnections.some(
      (c) =>
        (c.sourceDeviceId === devId && c.sourceInterfaceId === ifId) ||
        (c.targetDeviceId === devId && c.targetInterfaceId === ifId)
    );

  if (isOccupied(srcDev.id, srcIf.id)) {
    return { valid: false, reason: `${srcDev.name} ${srcIf.name} is already connected.` };
  }
  if (isOccupied(dstDev.id, dstIf.id)) {
    return { valid: false, reason: `${dstDev.name} ${dstIf.name} is already connected.` };
  }

  if (cableType === 'console') {
    if (srcIf.medium !== 'console' && dstIf.medium !== 'console') {
      return {
        valid: false,
        reason: 'Console cable requires at least one Console (RS-232) port.',
      };
    }
    return { valid: true };
  }

  if (cableType === 'wireless') {
    if (srcIf.medium !== 'wireless' || dstIf.medium !== 'wireless') {
      return {
        valid: false,
        reason: 'Wireless association requires Wireless interfaces on both ends.',
      };
    }
    const hasAp =
      srcDev.type === 'access-point' ||
      srcDev.type === 'wireless-router' ||
      dstDev.type === 'access-point' ||
      dstDev.type === 'wireless-router';
    if (!hasAp) {
      return {
        valid: false,
        reason: 'Wireless link requires an Access Point or Wireless Router.',
      };
    }
    return { valid: true };
  }

  const spec = CABLE_TYPES.find((c) => c.id === cableType);
  if (spec) {
    if (!spec.allowedMedia.includes(srcIf.medium) || !spec.allowedMedia.includes(dstIf.medium)) {
      return {
        valid: false,
        reason: `${spec.label} cannot connect ${srcIf.medium} (${srcIf.name}) to ${dstIf.medium} (${dstIf.name}).`,
      };
    }
  } else if (srcIf.medium !== dstIf.medium) {
    return {
      valid: false,
      reason: `Incompatible interface media: ${srcIf.medium} vs ${dstIf.medium}.`,
    };
  }

  return { valid: true };
}

export function evaluateConnectionStatus(
  conn: NetworkConnection,
  devices: NetworkDevice[],
  stp?: StpAnalysisResult
): LinkStatus {
  const srcDev = devices.find((d) => d.id === conn.sourceDeviceId);
  const dstDev = devices.find((d) => d.id === conn.targetDeviceId);
  if (!srcDev || !dstDev) {
    return { connectionId: conn.id, isUp: false, reason: 'Endpoint device missing' };
  }
  if (!srcDev.powerOn || !dstDev.powerOn) {
    return {
      connectionId: conn.id,
      isUp: false,
      reason: !srcDev.powerOn ? `${srcDev.name} is powered off` : `${dstDev.name} is powered off`,
    };
  }

  const srcIf = srcDev.interfaces.find((i) => i.id === conn.sourceInterfaceId);
  const dstIf = dstDev.interfaces.find((i) => i.id === conn.targetInterfaceId);
  if (!srcIf || !dstIf) {
    return { connectionId: conn.id, isUp: false, reason: 'Interface missing' };
  }
  if (!srcIf.adminUp || !dstIf.adminUp) {
    return {
      connectionId: conn.id,
      isUp: false,
      reason: !srcIf.adminUp
        ? `${srcDev.name} ${srcIf.name} is administratively down`
        : `${dstDev.name} ${dstIf.name} is administratively down`,
    };
  }

  if (conn.cableType === 'console') {
    return { connectionId: conn.id, isUp: true };
  }

  if (conn.cableType === 'wireless') {
    const ap =
      srcDev.type === 'access-point' || srcDev.type === 'wireless-router' ? srcDev : dstDev;
    const client = ap.id === srcDev.id ? dstDev : srcDev;
    if (!ap.wirelessConfig?.enabled) {
      return { connectionId: conn.id, isUp: false, reason: `${ap.name} radio is disabled` };
    }
    if (
      client.wirelessClient?.ssid &&
      client.wirelessClient.ssid !== ap.wirelessConfig.ssid
    ) {
      return {
        connectionId: conn.id,
        isUp: false,
        reason: `SSID mismatch (${client.wirelessClient.ssid} vs ${ap.wirelessConfig.ssid})`,
      };
    }
    if (
      ap.wirelessConfig.security === 'wpa2' &&
      client.wirelessClient?.passphrase !== undefined &&
      client.wirelessClient.passphrase !== ap.wirelessConfig.passphrase
    ) {
      return {
        connectionId: conn.id,
        isUp: false,
        reason: `WPA2 authentication failed on ${ap.wirelessConfig.ssid}`,
      };
    }
    return { connectionId: conn.id, isUp: true };
  }

  if (stp && stp.blockedConnectionIds.has(conn.id)) {
    return {
      connectionId: conn.id,
      isUp: false,
      stpBlocked: true,
      reason: 'Port blocked by Spanning Tree Protocol (STP) to prevent L2 loop',
    };
  }

  return { connectionId: conn.id, isUp: true };
}

function isL2TransparentDevice(dev: NetworkDevice): boolean {
  return (
    dev.type === 'switch-l2' ||
    dev.type === 'hub' ||
    dev.type === 'bridge' ||
    dev.type === 'repeater' ||
    dev.type === 'modem' ||
    dev.type === 'access-point' ||
    dev.type === 'generic-network'
  );
}

function isVlanAwareSwitch(dev: NetworkDevice): boolean {
  return dev.type === 'switch-l2' || dev.type === 'switch-l3';
}

function canSwitchForwardVlan(
  sw: NetworkDevice,
  inIf: NetworkInterface,
  outIf: NetworkInterface,
  vlanId: number
): boolean {
  if (!isVlanAwareSwitch(sw)) return true;

  const inAllowed =
    inIf.vlanMode === 'trunk'
      ? (inIf.trunkAllowedVlans || [1]).includes(vlanId)
      : (inIf.accessVlan || 1) === vlanId;

  const outAllowed =
    outIf.vlanMode === 'trunk'
      ? (outIf.trunkAllowedVlans || [1]).includes(vlanId)
      : (outIf.accessVlan || 1) === vlanId;

  return inAllowed && outAllowed;
}

interface NeighborEdge {
  connection: NetworkConnection;
  localInterface: NetworkInterface;
  remoteDevice: NetworkDevice;
  remoteInterface: NetworkInterface;
}

function getActiveNeighbors(
  deviceId: string,
  devices: NetworkDevice[],
  connections: NetworkConnection[],
  stp: StpAnalysisResult
): NeighborEdge[] {
  const dev = devices.find((d) => d.id === deviceId);
  if (!dev || !dev.powerOn) return [];

  const edges: NeighborEdge[] = [];
  for (const conn of connections) {
    if (conn.cableType === 'console') continue;
    const status = evaluateConnectionStatus(conn, devices, stp);
    if (!status.isUp) continue;

    if (conn.sourceDeviceId === deviceId) {
      const localInterface = dev.interfaces.find((i) => i.id === conn.sourceInterfaceId);
      const remoteDevice = devices.find((d) => d.id === conn.targetDeviceId);
      const remoteInterface = remoteDevice?.interfaces.find(
        (i) => i.id === conn.targetInterfaceId
      );
      if (localInterface && remoteDevice && remoteInterface) {
        edges.push({ connection: conn, localInterface, remoteDevice, remoteInterface });
      }
    } else if (conn.targetDeviceId === deviceId) {
      const localInterface = dev.interfaces.find((i) => i.id === conn.targetInterfaceId);
      const remoteDevice = devices.find((d) => d.id === conn.sourceDeviceId);
      const remoteInterface = remoteDevice?.interfaces.find(
        (i) => i.id === conn.sourceInterfaceId
      );
      if (localInterface && remoteDevice && remoteInterface) {
        edges.push({ connection: conn, localInterface, remoteDevice, remoteInterface });
      }
    }
  }
  return edges;
}

function upsertMacEntry(
  device: NetworkDevice,
  macAddress: string,
  interfaceId: string,
  interfaceName: string,
  vlanId = 1
) {
  const now = Date.now();
  const existing = device.macTable.find(
    (e) => e.macAddress === macAddress && (e.vlanId || 1) === vlanId
  );
  if (existing) {
    existing.interfaceId = interfaceId;
    existing.interfaceName = interfaceName;
    existing.learnedAt = now;
  } else {
    device.macTable.push({
      macAddress,
      interfaceId,
      interfaceName,
      vlanId,
      learnedAt: now,
    });
  }
}

function upsertArpEntry(
  device: NetworkDevice,
  ipAddress: string,
  macAddress: string,
  interfaceId: string
) {
  const now = Date.now();
  const existing = device.arpTable.find((e) => e.ipAddress === ipAddress);
  if (existing) {
    existing.macAddress = macAddress;
    existing.interfaceId = interfaceId;
    existing.learnedAt = now;
  } else {
    device.arpTable.push({
      ipAddress,
      macAddress,
      interfaceId,
      learnedAt: now,
    });
  }
}

export function evaluateAcls(
  device: NetworkDevice,
  direction: 'in' | 'out',
  interfaceId: string,
  protocol: PacketProtocol,
  srcIp: string,
  dstIp: string,
  dstPort?: number
): { permitted: boolean; deniedByRule?: AclRule; matchedRule?: AclRule; matchedIndex?: number } {
  const rules = (device.acls || []).filter(
    (r) =>
      r.direction === direction &&
      (!r.interfaceId || r.interfaceId === interfaceId)
  );
  if (rules.length === 0) return { permitted: true };

  const normalizedProto =
    protocol === 'HTTP' ||
    protocol === 'HTTPS' ||
    protocol === 'FTP' ||
    protocol === 'SMB' ||
    protocol === 'SMTP' ||
    protocol === 'POP3' ||
    protocol === 'PRINT'
      ? 'tcp'
      : protocol === 'DNS' || protocol === 'DHCP' || protocol === 'NTP'
      ? 'udp'
      : protocol === 'ICMP'
      ? 'icmp'
      : 'ip';

  for (let i = 0; i < rules.length; i += 1) {
    const rule = rules[i];
    if (rule.protocol !== 'ip' && rule.protocol !== normalizedProto) continue;

    const srcMatches =
      rule.srcIp === 'any' ||
      rule.srcIp === '0.0.0.0' ||
      ipMatchesNetwork(srcIp, rule.srcIp, rule.srcMask || '255.255.255.255');
    if (!srcMatches) continue;

    if (rule.type === 'extended') {
      const dstMatches =
        !rule.dstIp ||
        rule.dstIp === 'any' ||
        rule.dstIp === '0.0.0.0' ||
        ipMatchesNetwork(dstIp, rule.dstIp, rule.dstMask || '255.255.255.255');
      if (!dstMatches) continue;
      if (rule.dstPort && dstPort && rule.dstPort !== dstPort) continue;
    }

    return {
      permitted: rule.action === 'permit',
      deniedByRule: rule.action === 'deny' ? rule : undefined,
      matchedRule: rule,
      matchedIndex: i,
    };
  }

  return { permitted: true };
}

function makeHop(
  stepNumber: number,
  fromDev: NetworkDevice,
  toDev: NetworkDevice,
  connectionId: string,
  protocol: PacketProtocol,
  layer: PacketHop['layer'],
  action: PacketHop['action'],
  label: string,
  reason: string,
  extra: Partial<PacketHop> = {}
): PacketHop {
  return {
    id: generateId('hop'),
    stepNumber,
    fromDeviceId: fromDev.id,
    fromDeviceName: fromDev.name,
    toDeviceId: toDev.id,
    toDeviceName: toDev.name,
    connectionId,
    protocol,
    layer,
    action,
    label,
    reason,
    ...extra,
  };
}

interface L2Resolution {
  found: boolean;
  targetDevice?: NetworkDevice;
  targetInterface?: NetworkInterface;
  hops: PacketHop[];
  vlanId: number;
}

function resolveL2Segment(
  startDevice: NetworkDevice,
  startInterface: NetworkInterface,
  targetIp: string,
  devices: NetworkDevice[],
  connections: NetworkConnection[],
  stp: StpAnalysisResult,
  traceLines: string[],
  stepCounter: { val: number }
): L2Resolution {
  const visitedL2 = new Set<string>([startDevice.id]);
  const queue: Array<{
    device: NetworkDevice;
    viaInterface: NetworkInterface;
    vlanId: number;
    pathHops: PacketHop[];
  }> = [];

  const firstEdges = getActiveNeighbors(startDevice.id, devices, connections, stp).filter(
    (e) => e.localInterface.id === startInterface.id
  );

  for (const edge of firstEdges) {
    const initialVlan =
      isVlanAwareSwitch(edge.remoteDevice) && edge.remoteInterface.vlanMode !== 'trunk'
        ? edge.remoteInterface.accessVlan || 1
        : 1;

    if (isVlanAwareSwitch(edge.remoteDevice) || edge.remoteDevice.type === 'bridge') {
      upsertMacEntry(
        edge.remoteDevice,
        startInterface.macAddress,
        edge.remoteInterface.id,
        edge.remoteInterface.name,
        initialVlan
      );
    }

    stepCounter.val += 1;
    queue.push({
      device: edge.remoteDevice,
      viaInterface: edge.remoteInterface,
      vlanId: initialVlan,
      pathHops: [
        makeHop(
          stepCounter.val,
          startDevice,
          edge.remoteDevice,
          edge.connection.id,
          'ARP',
          'L2',
          'flood',
          `ARP Who has ${targetIp}?`,
          `Broadcast ARP Request from ${startDevice.name} (${startInterface.name})`,
          {
            srcIp: startInterface.ipAddress,
            dstIp: targetIp,
            srcMac: startInterface.macAddress,
            dstMac: 'FF:FF:FF:FF:FF:FF',
            vlanId: initialVlan,
          }
        ),
      ],
    });
  }

  while (queue.length > 0) {
    const current = queue.shift()!;
    const { device, viaInterface, vlanId, pathHops } = current;

    // Wireless Router bridges LAN switch ports + WLAN0 onto LAN-GW
    const isWirelessRouterBridge =
      device.type === 'wireless-router' && !viaInterface.isL3;

    if (!isL2TransparentDevice(device) && !isWirelessRouterBridge) {
      const matchingIf =
        viaInterface.isL3 &&
        viaInterface.adminUp &&
        viaInterface.ipAddress.trim() === targetIp.trim()
          ? viaInterface
          : !isL3ForwardingDevice(device)
          ? device.interfaces.find(
              (i) => i.isL3 && i.adminUp && i.ipAddress.trim() === targetIp.trim()
            )
          : undefined;

      if (matchingIf) {
        upsertArpEntry(startDevice, targetIp, matchingIf.macAddress, startInterface.id);
        if (isValidIPv4(startInterface.ipAddress)) {
          upsertArpEntry(device, startInterface.ipAddress, startInterface.macAddress, matchingIf.id);
        }

        traceLines.push(
          `ARP: ${device.name} (${matchingIf.name}) replied ${targetIp} is at ${matchingIf.macAddress} (VLAN ${vlanId})`
        );

        return {
          found: true,
          targetDevice: device,
          targetInterface: matchingIf,
          hops: pathHops,
          vlanId,
        };
      }

      // L3 device does not flood L2 ARP broadcasts across routed ports
      continue;
    }

    // Check if Wireless Router's own LAN-GW owns targetIp
    if (device.type === 'wireless-router') {
      const lanGw = device.interfaces.find(
        (i) => i.isL3 && i.adminUp && i.ipAddress.trim() === targetIp.trim()
      );
      if (lanGw) {
        upsertArpEntry(startDevice, targetIp, lanGw.macAddress, startInterface.id);
        traceLines.push(
          `ARP: ${device.name} (${lanGw.name}) replied ${targetIp} is at ${lanGw.macAddress}`
        );
        return {
          found: true,
          targetDevice: device,
          targetInterface: lanGw,
          hops: pathHops,
          vlanId,
        };
      }
    }

    if (visitedL2.has(device.id)) continue;
    visitedL2.add(device.id);

    const neighbors = getActiveNeighbors(device.id, devices, connections, stp);
    for (const edge of neighbors) {
      if (edge.localInterface.id === viaInterface.id) continue;
      if (visitedL2.has(edge.remoteDevice.id)) continue;
      // Wireless router WAN port is routed, not bridged to LAN
      if (device.type === 'wireless-router' && edge.localInterface.name === 'WAN') continue;

      if (!canSwitchForwardVlan(device, viaInterface, edge.localInterface, vlanId)) {
        continue;
      }

      let nextVlan = vlanId;
      if (
        isVlanAwareSwitch(edge.remoteDevice) &&
        edge.remoteInterface.vlanMode !== 'trunk'
      ) {
        nextVlan = edge.remoteInterface.accessVlan || 1;
        if (nextVlan !== vlanId && viaInterface.vlanMode === 'trunk') {
          continue;
        }
      }

      if (isVlanAwareSwitch(edge.remoteDevice) || edge.remoteDevice.type === 'bridge') {
        upsertMacEntry(
          edge.remoteDevice,
          startInterface.macAddress,
          edge.remoteInterface.id,
          edge.remoteInterface.name,
          nextVlan
        );
      }

      stepCounter.val += 1;
      queue.push({
        device: edge.remoteDevice,
        viaInterface: edge.remoteInterface,
        vlanId: nextVlan,
        pathHops: [
          ...pathHops,
          makeHop(
            stepCounter.val,
            device,
            edge.remoteDevice,
            edge.connection.id,
            'ARP',
            'L2',
            'flood',
            `VLAN ${vlanId} Forward`,
            `${device.name} forwarded frame on ${edge.localInterface.name} (VLAN ${vlanId})`,
            {
              srcIp: startInterface.ipAddress,
              dstIp: targetIp,
              srcMac: startInterface.macAddress,
              dstMac: 'FF:FF:FF:FF:FF:FF',
              vlanId,
            }
          ),
        ],
      });
    }
  }

  return { found: false, hops: [], vlanId: 1 };
}

function selectRouteFromTable(
  entries: EffectiveRouteEntry[],
  targetIp: string
): EffectiveRouteEntry | undefined {
  const matches = entries
    .filter((r) => ipMatchesNetwork(targetIp, r.destination, r.subnetMask))
    .sort((a, b) => {
      if (b.cidr !== a.cidr) return b.cidr - a.cidr;
      return a.metric - b.metric;
    });
  return matches[0];
}

export interface PacketDeliveryOptions {
  protocol?: PacketProtocol;
  dstPort?: number;
  initialTtl?: number;
}

export interface PacketDeliveryResult {
  success: boolean;
  sourceDeviceId: string;
  targetDevice?: NetworkDevice;
  targetInterface?: NetworkInterface;
  hops: PacketHop[];
  traceLines: string[];
  errorReason?: string;
  updatedDevices: NetworkDevice[];
  ttlReachedByHop?: TracerouteHop[];
}

export function simulatePacketDelivery(
  sourceDeviceId: string,
  targetIpRaw: string,
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[],
  options: PacketDeliveryOptions = {}
): PacketDeliveryResult {
  const protocol: PacketProtocol = options.protocol || 'ICMP';
  const dstPort = options.dstPort;
  const maxTtl = options.initialTtl ?? 16;

  const devices: NetworkDevice[] = JSON.parse(JSON.stringify(rawDevices));
  const targetIp = targetIpRaw.trim();
  const traceLines: string[] = [];
  const hops: PacketHop[] = [];
  const stepCounter = { val: 0 };

  const source = devices.find((d) => d.id === sourceDeviceId);
  if (!source) {
    return {
      success: false,
      sourceDeviceId,
      hops: [],
      traceLines: ['Error: Source device not found.'],
      errorReason: 'Source device not found',
      updatedDevices: devices,
    };
  }
  if (!source.powerOn) {
    return {
      success: false,
      sourceDeviceId,
      hops: [],
      traceLines: [`Error: ${source.name} is powered off.`],
      errorReason: 'Source device is powered off',
      updatedDevices: devices,
    };
  }
  if (isL2TransparentDevice(source)) {
    return {
      success: false,
      sourceDeviceId,
      hops: [],
      traceLines: [`Error: ${source.name} is a Layer 2 device and cannot originate L3 packets.`],
      errorReason: 'Layer 2 devices cannot originate Layer 3 packets',
      updatedDevices: devices,
    };
  }
  if (!isValidIPv4(targetIp)) {
    return {
      success: false,
      sourceDeviceId,
      hops: [],
      traceLines: [`Error: "${targetIp}" is not a valid IPv4 address.`],
      errorReason: 'Invalid IPv4 destination address',
      updatedDevices: devices,
    };
  }

  // Self loopback check
  const selfIf = source.interfaces.find(
    (i) => i.isL3 && i.adminUp && i.ipAddress.trim() === targetIp
  );
  if (selfIf || targetIp === '127.0.0.1') {
    traceLines.push(`${protocol}: Local loopback delivery on ${source.name} (${targetIp})`);
    return {
      success: true,
      sourceDeviceId,
      targetDevice: source,
      targetInterface: selfIf,
      hops: [],
      traceLines,
      updatedDevices: devices,
    };
  }

  const configuredL3Ifs = source.interfaces.filter(
    (i) => i.isL3 && i.adminUp && isValidIPv4(i.ipAddress) && isValidSubnetMask(i.subnetMask)
  );
  if (configuredL3Ifs.length === 0) {
    traceLines.push(`Failure: ${source.name} has no active interface with a valid IPv4 address.`);
    return {
      success: false,
      sourceDeviceId,
      hops: [],
      traceLines,
      errorReason: 'No configured IPv4 interface on source device',
      updatedDevices: devices,
    };
  }

  const stp = computeStpTopology(devices, connections);
  const routingTables = computeAllRoutingTables(devices, connections);

  let currentDevice = source;
  let currentSrcIp = configuredL3Ifs[0].ipAddress;
  let ttl = maxTtl;
  const visitedRouters = new Set<string>();
  const routerHopsSeen: TracerouteHop[] = [];

  while (ttl > 0) {
    ttl -= 1;

    let outIf: NetworkInterface | undefined;
    let nextHopIp = targetIp;

    if (isL3ForwardingDevice(currentDevice)) {
      if (visitedRouters.has(currentDevice.id)) {
        traceLines.push(`Failure: Routing loop detected at ${currentDevice.name}.`);
        return {
          success: false,
          sourceDeviceId,
          hops,
          traceLines,
          errorReason: 'Routing loop detected (TTL expired)',
          updatedDevices: devices,
          ttlReachedByHop: routerHopsSeen,
        };
      }
      visitedRouters.add(currentDevice.id);

      const ownedIf = currentDevice.interfaces.find(
        (i) => i.isL3 && i.adminUp && i.ipAddress.trim() === targetIp
      );
      if (ownedIf) {
        return {
          success: true,
          sourceDeviceId,
          targetDevice: currentDevice,
          targetInterface: ownedIf,
          hops,
          traceLines,
          updatedDevices: devices,
          ttlReachedByHop: routerHopsSeen,
        };
      }

      const table = routingTables.get(currentDevice.id) || [];
      const route = selectRouteFromTable(table, targetIp);
      if (!route) {
        traceLines.push(`Failure: ${currentDevice.name} has no route to ${targetIp}.`);
        return {
          success: false,
          sourceDeviceId,
          hops,
          traceLines,
          errorReason: `No route to ${targetIp} on ${currentDevice.name}`,
          updatedDevices: devices,
          ttlReachedByHop: routerHopsSeen,
        };
      }

      outIf = currentDevice.interfaces.find((i) => i.id === route.outboundInterfaceId);
      nextHopIp = route.nextHop === '0.0.0.0' ? targetIp : route.nextHop;

      if (!outIf) {
        return {
          success: false,
          sourceDeviceId,
          hops,
          traceLines,
          errorReason: `Outbound interface missing on ${currentDevice.name}`,
          updatedDevices: devices,
        };
      }

      // NAT / PAT translation if enabled on outbound outside interface
      if (
        currentDevice.natConfig?.enabled &&
        currentDevice.natConfig.outsideInterfaceId === outIf.id &&
        isValidIPv4(outIf.ipAddress)
      ) {
        traceLines.push(
          `NAT: ${currentDevice.name} translated ${currentSrcIp} -> ${outIf.ipAddress}`
        );
        currentSrcIp = outIf.ipAddress;
      }

      // Egress ACL check
      const egressAcl = evaluateAcls(
        currentDevice,
        'out',
        outIf.id,
        protocol,
        currentSrcIp,
        targetIp,
        dstPort
      );
      if (!egressAcl.permitted) {
        traceLines.push(
          `Security Drop: ${currentDevice.name} outbound ACL denied ${protocol} ${currentSrcIp} -> ${targetIp}`
        );
        return {
          success: false,
          sourceDeviceId,
          hops,
          traceLines,
          errorReason: `Blocked by outbound ACL/Firewall on ${currentDevice.name}`,
          updatedDevices: devices,
        };
      }

      traceLines.push(
        `Route: ${currentDevice.name} (${route.protocolLabel}) -> ${outIf.name} (next-hop ${nextHopIp})`
      );
    } else {
      const directIf = configuredL3Ifs.find((i) =>
        isSameSubnet(i.ipAddress, i.subnetMask, targetIp)
      );
      if (directIf) {
        outIf = directIf;
        nextHopIp = targetIp;
        currentSrcIp = directIf.ipAddress;
      } else {
        const gw = currentDevice.defaultGateway.trim();
        if (!isValidIPv4(gw)) {
          traceLines.push(
            `Failure: ${targetIp} is remote and ${currentDevice.name} has no Default Gateway.`
          );
          return {
            success: false,
            sourceDeviceId,
            hops,
            traceLines,
            errorReason: 'No Default Gateway configured for remote subnet',
            updatedDevices: devices,
          };
        }
        const gwIf = configuredL3Ifs.find((i) =>
          isSameSubnet(i.ipAddress, i.subnetMask, gw)
        );
        if (!gwIf) {
          traceLines.push(
            `Failure: Default Gateway ${gw} is not reachable on any local subnet.`
          );
          return {
            success: false,
            sourceDeviceId,
            hops,
            traceLines,
            errorReason: `Default Gateway ${gw} unreachable from local subnet`,
            updatedDevices: devices,
          };
        }
        outIf = gwIf;
        nextHopIp = gw;
        currentSrcIp = gwIf.ipAddress;
      }
    }

    const activeEdges = getActiveNeighbors(currentDevice.id, devices, connections, stp).filter(
      (e) => e.localInterface.id === outIf!.id
    );
    if (activeEdges.length === 0) {
      traceLines.push(`Failure: ${currentDevice.name} ${outIf.name} has no active link.`);
      return {
        success: false,
        sourceDeviceId,
        hops,
        traceLines,
        errorReason: `Link down on ${currentDevice.name} ${outIf.name}`,
        updatedDevices: devices,
      };
    }

    const l2 = resolveL2Segment(
      currentDevice,
      outIf,
      nextHopIp,
      devices,
      connections,
      stp,
      traceLines,
      stepCounter
    );

    if (!l2.found || !l2.targetDevice || !l2.targetInterface) {
      traceLines.push(
        `Failure: ARP Request timed out for ${nextHopIp} via ${currentDevice.name} ${outIf.name}.`
      );
      return {
        success: false,
        sourceDeviceId,
        hops: [...hops, ...l2.hops],
        traceLines,
        errorReason: `Request timed out (ARP unresolved for ${nextHopIp})`,
        updatedDevices: devices,
      };
    }

    // Add L3 forwarding hops along the resolved L2 segment
    for (const h of l2.hops) {
      stepCounter.val += 1;
      hops.push({
        ...h,
        id: generateId('hop'),
        stepNumber: stepCounter.val,
        protocol,
        layer: 'L3',
        action: 'forward',
        label: `${protocol} -> ${targetIp}`,
        reason: `Forwarding ${protocol} packet (TTL=${ttl})`,
        srcIp: currentSrcIp,
        dstIp: targetIp,
        dstPort,
        ttl,
      });
    }

    const arrived = l2.targetDevice;
    const arrivedIf = l2.targetInterface;

    // Ingress ACL check on L3 device
    if (isL3ForwardingDevice(arrived)) {
      const ingressAcl = evaluateAcls(
        arrived,
        'in',
        arrivedIf.id,
        protocol,
        currentSrcIp,
        targetIp,
        dstPort
      );
      if (!ingressAcl.permitted) {
        traceLines.push(
          `Security Drop: ${arrived.name} inbound ACL denied ${protocol} ${currentSrcIp} -> ${targetIp}`
        );
        return {
          success: false,
          sourceDeviceId,
          hops,
          traceLines,
          errorReason: `Blocked by inbound ACL/Firewall on ${arrived.name}`,
          updatedDevices: devices,
        };
      }
    }

    if (
      nextHopIp === targetIp &&
      arrived.interfaces.some((i) => i.isL3 && i.adminUp && i.ipAddress.trim() === targetIp)
    ) {
      return {
        success: true,
        sourceDeviceId,
        targetDevice: arrived,
        targetInterface: arrivedIf,
        hops,
        traceLines,
        updatedDevices: devices,
        ttlReachedByHop: routerHopsSeen,
      };
    }

    if (!isL3ForwardingDevice(arrived)) {
      traceLines.push(
        `Failure: Next-hop ${nextHopIp} (${arrived.name}) is not a Layer 3 forwarding device.`
      );
      return {
        success: false,
        sourceDeviceId,
        hops,
        traceLines,
        errorReason: `${arrived.name} cannot route traffic`,
        updatedDevices: devices,
      };
    }

    routerHopsSeen.push({
      hopNumber: routerHopsSeen.length + 1,
      deviceId: arrived.id,
      deviceName: arrived.name,
      ipAddress: arrivedIf.ipAddress || nextHopIp,
      rttMs: Math.max(1, hops.length * 2),
    });

    if (ttl === 0) {
      traceLines.push(`TTL Exceeded at ${arrived.name} (${arrivedIf.ipAddress})`);
      return {
        success: false,
        sourceDeviceId,
        hops,
        traceLines,
        errorReason: 'TTL expired in transit',
        updatedDevices: devices,
        ttlReachedByHop: routerHopsSeen,
      };
    }

    currentDevice = arrived;
  }

  return {
    success: false,
    sourceDeviceId,
    hops,
    traceLines,
    errorReason: 'TTL expired in transit',
    updatedDevices: devices,
    ttlReachedByHop: routerHopsSeen,
  };
}

export function simulatePing(
  sourceDeviceId: string,
  targetIpRaw: string,
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[]
): PingResult {
  const forward = simulatePacketDelivery(sourceDeviceId, targetIpRaw, rawDevices, connections, {
    protocol: 'ICMP',
  });

  if (!forward.success || !forward.targetDevice) {
    return {
      success: false,
      sourceDeviceId,
      targetIp: targetIpRaw.trim(),
      hops: forward.hops,
      traceLines: [`Pinging ${targetIpRaw.trim()}...`, ...forward.traceLines],
      errorReason: forward.errorReason,
      updatedDevices: forward.updatedDevices,
    };
  }

  const source = forward.updatedDevices.find((d) => d.id === sourceDeviceId);
  const srcIp =
    source?.interfaces.find((i) => i.isL3 && i.adminUp && isValidIPv4(i.ipAddress))?.ipAddress ||
    '';

  // Skip return check if loopback
  if (forward.targetDevice.id === sourceDeviceId) {
    return {
      success: true,
      sourceDeviceId,
      targetIp: targetIpRaw.trim(),
      targetDeviceId: sourceDeviceId,
      rttMs: 1,
      hops: [],
      traceLines: forward.traceLines,
      updatedDevices: forward.updatedDevices,
    };
  }

  // Verify real return path unless NAT translated source IP
  const natApplied = forward.traceLines.some((l) => l.startsWith('NAT:'));
  let allHops = [...forward.hops];
  let finalDevices = forward.updatedDevices;

  if (!natApplied && srcIp) {
    const reverse = simulatePacketDelivery(
      forward.targetDevice.id,
      srcIp,
      forward.updatedDevices,
      connections,
      { protocol: 'ICMP' }
    );
    if (!reverse.success) {
      return {
        success: false,
        sourceDeviceId,
        targetIp: targetIpRaw.trim(),
        targetDeviceId: forward.targetDevice.id,
        hops: forward.hops,
        traceLines: [
          `Pinging ${targetIpRaw.trim()}...`,
          ...forward.traceLines,
          `ICMP Reply failed from ${forward.targetDevice.name}: ${reverse.errorReason}`,
        ],
        errorReason: `Reply failed: ${reverse.errorReason}`,
        updatedDevices: reverse.updatedDevices,
      };
    }
    finalDevices = reverse.updatedDevices;
    allHops = [
      ...forward.hops,
      ...reverse.hops.map((h, idx) => ({
        ...h,
        stepNumber: forward.hops.length + idx + 1,
        action: 'reply' as const,
        label: `ICMP Reply -> ${srcIp}`,
      })),
    ];
  }

  const rttMs = Math.max(1, Math.round(allHops.length * 1.5));
  return {
    success: true,
    sourceDeviceId,
    targetIp: targetIpRaw.trim(),
    targetDeviceId: forward.targetDevice.id,
    rttMs,
    hops: allHops,
    traceLines: [
      `Pinging ${targetIpRaw.trim()} with 32 bytes of data:`,
      ...forward.traceLines,
      `Reply from ${targetIpRaw.trim()} (${forward.targetDevice.name}): bytes=32 time=${rttMs}ms TTL=64`,
    ],
    updatedDevices: finalDevices,
  };
}

export function simulateTraceroute(
  sourceDeviceId: string,
  targetIpRaw: string,
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[]
): TracerouteResult {
  const full = simulatePing(sourceDeviceId, targetIpRaw, rawDevices, connections);
  const traceLines: string[] = [`Tracing route to ${targetIpRaw.trim()} over a maximum of 16 hops:`];
  const hops: TracerouteHop[] = [];

  const forwardOnly = simulatePacketDelivery(
    sourceDeviceId,
    targetIpRaw,
    rawDevices,
    connections,
    { protocol: 'ICMP' }
  );

  for (const rHop of forwardOnly.ttlReachedByHop || []) {
    hops.push(rHop);
    traceLines.push(
      `  ${String(rHop.hopNumber).padStart(2)}    ${rHop.rttMs} ms    ${rHop.ipAddress} (${rHop.deviceName})`
    );
  }

  if (full.success && forwardOnly.targetDevice) {
    const finalHop: TracerouteHop = {
      hopNumber: hops.length + 1,
      deviceId: forwardOnly.targetDevice.id,
      deviceName: forwardOnly.targetDevice.name,
      ipAddress: targetIpRaw.trim(),
      rttMs: full.rttMs || 2,
    };
    hops.push(finalHop);
    traceLines.push(
      `  ${String(finalHop.hopNumber).padStart(2)}    ${finalHop.rttMs} ms    ${finalHop.ipAddress} (${finalHop.deviceName})`
    );
    traceLines.push('Trace complete.');
    return { success: true, hops, packetHops: full.hops, traceLines };
  }

  traceLines.push(`  *     Request timed out (${full.errorReason || 'Unreachable'})`);
  return {
    success: false,
    hops,
    packetHops: full.hops,
    traceLines,
    errorReason: full.errorReason,
  };
}

/**
 * Simulates DHCP Discover/Offer/Request/ACK across the client's L2 broadcast domain.
 */
export function simulateDhcpRequest(
  clientId: string,
  interfaceId: string,
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[]
): {
  success: boolean;
  message: string;
  assignedIp?: string;
  subnetMask?: string;
  gateway?: string;
  dns?: string;
  updatedDevices: NetworkDevice[];
  hops: PacketHop[];
} {
  const devices: NetworkDevice[] = JSON.parse(JSON.stringify(rawDevices));
  const stp = computeStpTopology(devices, connections);
  const client = devices.find((d) => d.id === clientId);
  const clientIf = client?.interfaces.find((i) => i.id === interfaceId);

  if (!client || !clientIf || !client.powerOn || !clientIf.adminUp) {
    return {
      success: false,
      message: 'Client device or interface is down.',
      updatedDevices: devices,
      hops: [],
    };
  }

  // BFS across L2 segment to locate an active DHCP server / wireless router
  const visited = new Set<string>([client.id]);
  const queue: Array<{ dev: NetworkDevice; viaIf: NetworkInterface; hops: PacketHop[] }> = [];
  let step = 0;

  for (const edge of getActiveNeighbors(client.id, devices, connections, stp)) {
    if (edge.localInterface.id !== clientIf.id) continue;
    step += 1;
    queue.push({
      dev: edge.remoteDevice,
      viaIf: edge.remoteInterface,
      hops: [
        makeHop(
          step,
          client,
          edge.remoteDevice,
          edge.connection.id,
          'DHCP',
          'L4',
          'flood',
          'DHCP Discover',
          `${client.name} broadcast DHCP Discover`
        ),
      ],
    });
  }

  let dhcpHost: NetworkDevice | undefined;
  let dhcpHops: PacketHop[] = [];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.dev.serverServices?.dhcp.enabled && curr.dev.serverServices.dhcp.pools.length > 0) {
      dhcpHost = curr.dev;
      dhcpHops = curr.hops;
      break;
    }

    if (!isL2TransparentDevice(curr.dev) && curr.dev.type !== 'wireless-router') {
      continue;
    }
    if (visited.has(curr.dev.id)) continue;
    visited.add(curr.dev.id);

    for (const edge of getActiveNeighbors(curr.dev.id, devices, connections, stp)) {
      if (edge.localInterface.id === curr.viaIf.id || visited.has(edge.remoteDevice.id)) continue;
      step += 1;
      queue.push({
        dev: edge.remoteDevice,
        viaIf: edge.remoteInterface,
        hops: [
          ...curr.hops,
          makeHop(
            step,
            curr.dev,
            edge.remoteDevice,
            edge.connection.id,
            'DHCP',
            'L4',
            'flood',
            'DHCP Discover',
            `${curr.dev.name} relayed DHCP broadcast`
          ),
        ],
      });
    }
  }

  if (!dhcpHost || !dhcpHost.serverServices) {
    return {
      success: false,
      message: 'DHCP Failed: No active DHCP Server reachable in broadcast domain.',
      updatedDevices: devices,
      hops: [],
    };
  }

  // Pick a pool matching DHCP host's local subnet or first available pool
  const hostIfIp =
    dhcpHost.interfaces.find((i) => i.isL3 && i.adminUp && isValidIPv4(i.ipAddress))
      ?.ipAddress || '';

  const pool =
    dhcpHost.serverServices.dhcp.pools.find(
      (p) => hostIfIp && isSameSubnet(p.network, p.subnetMask, hostIfIp)
    ) || dhcpHost.serverServices.dhcp.pools[0];

  if (!pool || !isValidIPv4(pool.startIp)) {
    return {
      success: false,
      message: `DHCP Failed: ${dhcpHost.name} has no valid DHCP pool configured.`,
      updatedDevices: devices,
      hops: [],
    };
  }

  // Reuse existing lease for MAC or allocate next available IP
  let assignedIp = pool.leases.find((l) => l.macAddress === clientIf.macAddress)?.ipAddress;
  if (!assignedIp) {
    const startInt = ipToInt(pool.startIp);
    const usedIps = new Set([
      ...pool.leases.map((l) => l.ipAddress),
      ...devices.flatMap((d) => d.interfaces.map((i) => i.ipAddress.trim())),
    ]);
    for (let offset = 0; offset < pool.maxUsers; offset += 1) {
      const candidate = intToIp((startInt + offset) >>> 0);
      if (!usedIps.has(candidate) && isSameSubnet(pool.network, pool.subnetMask, candidate)) {
        assignedIp = candidate;
        break;
      }
    }
  }

  if (!assignedIp) {
    return {
      success: false,
      message: `DHCP Failed: Pool "${pool.poolName}" on ${dhcpHost.name} is exhausted.`,
      updatedDevices: devices,
      hops: dhcpHops,
    };
  }

  pool.leases = [
    ...pool.leases.filter((l) => l.macAddress !== clientIf.macAddress),
    {
      ipAddress: assignedIp,
      macAddress: clientIf.macAddress,
      hostname: client.name,
      expiresAt: Date.now() + pool.leaseMinutes * 60_000,
    },
  ];

  clientIf.dhcpEnabled = true;
  clientIf.ipAddress = assignedIp;
  clientIf.subnetMask = pool.subnetMask;
  client.defaultGateway = pool.defaultGateway;
  client.dnsServer = pool.dnsServer;

  return {
    success: true,
    message: `DHCP Bound: ${assignedIp} / ${pool.subnetMask} (GW ${pool.defaultGateway || 'None'}, DNS ${pool.dnsServer || 'None'}) from ${dhcpHost.name}`,
    assignedIp,
    subnetMask: pool.subnetMask,
    gateway: pool.defaultGateway,
    dns: pool.dnsServer,
    updatedDevices: devices,
    hops: dhcpHops,
  };
}

export function simulateDnsLookup(
  clientId: string,
  domainRaw: string,
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[]
): {
  success: boolean;
  resolvedIp?: string;
  dnsServerIp?: string;
  traceLines: string[];
  hops: PacketHop[];
} {
  const domain = domainRaw.trim().toLowerCase();
  if (isValidIPv4(domain)) {
    return {
      success: true,
      resolvedIp: domain,
      traceLines: [`${domain} is already an IPv4 address.`],
      hops: [],
    };
  }

  const client = rawDevices.find((d) => d.id === clientId);
  const dnsIp = client?.dnsServer?.trim() || client?.altDnsServer?.trim() || '';
  if (!isValidIPv4(dnsIp)) {
    return {
      success: false,
      traceLines: ['DNS Error: No Preferred DNS Server IP configured on client.'],
      hops: [],
    };
  }

  const delivery = simulatePacketDelivery(clientId, dnsIp, rawDevices, connections, {
    protocol: 'DNS',
    dstPort: 53,
  });

  if (!delivery.success || !delivery.targetDevice) {
    return {
      success: false,
      dnsServerIp: dnsIp,
      traceLines: [`DNS Request to ${dnsIp} failed: ${delivery.errorReason}`],
      hops: delivery.hops,
    };
  }

  const dnsService = delivery.targetDevice.serverServices?.dns;
  if (!dnsService?.enabled) {
    return {
      success: false,
      dnsServerIp: dnsIp,
      traceLines: [`DNS Error: ${delivery.targetDevice.name} DNS service is disabled.`],
      hops: delivery.hops,
    };
  }

  let currentName = domain;
  for (let depth = 0; depth < 5; depth += 1) {
    const rec = dnsService.records.find((r) => r.domain.toLowerCase() === currentName);
    if (!rec) break;
    if (rec.type === 'A' && isValidIPv4(rec.value)) {
      return {
        success: true,
        resolvedIp: rec.value,
        dnsServerIp: dnsIp,
        traceLines: [
          `Server:  ${delivery.targetDevice.name}`,
          `Address: ${dnsIp}`,
          `Name:    ${domain}`,
          `Address: ${rec.value}`,
        ],
        hops: delivery.hops,
      };
    }
    if (rec.type === 'CNAME') {
      currentName = rec.value.toLowerCase();
    }
  }

  return {
    success: false,
    dnsServerIp: dnsIp,
    traceLines: [`*** ${delivery.targetDevice.name} can't find ${domain}: Non-existent domain`],
    hops: delivery.hops,
  };
}

export function simulateHttpRequest(
  clientId: string,
  urlOrHost: string,
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[],
  preferredProtocol?: 'http' | 'https'
): {
  success: boolean;
  protocol?: 'http' | 'https';
  statusCode?: number;
  port?: number;
  tlsInfo?: string;
  title?: string;
  body?: string;
  resolvedIp?: string;
  serverName?: string;
  error?: string;
  hops: PacketHop[];
} {
  const rawInput = urlOrHost.trim();
  const useHttps =
    preferredProtocol === 'https' || /^https:\/\//i.test(rawInput);
  const scheme: 'http' | 'https' = useHttps ? 'https' : 'http';

  const withoutScheme = rawInput.replace(/^https?:\/\//i, '');
  const hostPortPart = withoutScheme.split('/')[0];
  const [hostPart, portPart] = hostPortPart.split(':');
  const cleaned = (hostPart || '').trim();
  const requestedPort = portPart ? Number(portPart) : undefined;

  if (!cleaned) {
    return { success: false, protocol: scheme, error: 'Enter a hostname or IPv4 address.', hops: [] };
  }

  let targetIp = cleaned;
  let dnsHops: PacketHop[] = [];

  if (!isValidIPv4(cleaned)) {
    const dns = simulateDnsLookup(clientId, cleaned, rawDevices, connections);
    if (!dns.success || !dns.resolvedIp) {
      return {
        success: false,
        protocol: scheme,
        error: dns.traceLines.join(' '),
        hops: dns.hops,
      };
    }
    targetIp = dns.resolvedIp;
    dnsHops = dns.hops;
  }

  const targetPort = requestedPort || (useHttps ? 443 : 80);
  const httpDelivery = simulatePacketDelivery(clientId, targetIp, rawDevices, connections, {
    protocol: useHttps ? 'HTTPS' : 'HTTP',
    dstPort: targetPort,
  });

  const combinedHops = [...dnsHops, ...httpDelivery.hops];
  if (!httpDelivery.success || !httpDelivery.targetDevice) {
    return {
      success: false,
      protocol: scheme,
      port: targetPort,
      resolvedIp: targetIp,
      error: `${scheme.toUpperCase()} Connection Failed: ${httpDelivery.errorReason}`,
      hops: combinedHops,
    };
  }

  const httpSvc = httpDelivery.targetDevice.serverServices?.http;
  const configuredPort = useHttps ? httpSvc?.httpsPort || 443 : httpSvc?.port || 80;
  if (
    !httpSvc ||
    (!useHttps && !httpSvc.enabled) ||
    (useHttps && httpSvc.httpsEnabled === false)
  ) {
    return {
      success: false,
      protocol: scheme,
      statusCode: 503,
      port: targetPort,
      resolvedIp: targetIp,
      serverName: httpDelivery.targetDevice.name,
      error: `Connection refused (503): ${scheme.toUpperCase()} Service on ${httpDelivery.targetDevice.name} is disabled.`,
      hops: combinedHops,
    };
  }

  if (requestedPort && requestedPort !== configuredPort) {
    return {
      success: false,
      protocol: scheme,
      statusCode: 404,
      port: targetPort,
      resolvedIp: targetIp,
      serverName: httpDelivery.targetDevice.name,
      error: `Connection refused on port ${requestedPort}: Server listens on TCP/${configuredPort}.`,
      hops: combinedHops,
    };
  }

  const site =
    httpSvc.sites.find((s) => s.host.toLowerCase() === cleaned.toLowerCase()) ||
    httpSvc.sites[0];

  return {
    success: true,
    protocol: scheme,
    statusCode: 200,
    port: configuredPort,
    tlsInfo: useHttps
      ? `TLS 1.3 Verified · CN=${cleaned} · Issued by PrasaTek Simulated Root CA`
      : undefined,
    resolvedIp: targetIp,
    serverName: httpDelivery.targetDevice.name,
    title: site?.title || `${httpDelivery.targetDevice.name} Web Server`,
    body:
      site?.body ||
      `200 OK — Served via PrasaTek NetLab ${scheme.toUpperCase()} Simulation.`,
    hops: combinedHops,
  };
}

function resolveTargetHostIp(
  clientId: string,
  hostOrIp: string,
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[]
): { ok: boolean; ip?: string; error?: string; dnsHops: PacketHop[] } {
  const cleaned = hostOrIp.trim();
  if (!cleaned) {
    return { ok: false, error: 'Enter a server IPv4 address or hostname.', dnsHops: [] };
  }
  if (isValidIPv4(cleaned)) {
    return { ok: true, ip: cleaned, dnsHops: [] };
  }
  const dns = simulateDnsLookup(clientId, cleaned, rawDevices, connections);
  if (!dns.success || !dns.resolvedIp) {
    return { ok: false, error: dns.traceLines.join(' '), dnsHops: dns.hops };
  }
  return { ok: true, ip: dns.resolvedIp, dnsHops: dns.hops };
}

export function simulateFtpConnect(
  clientId: string,
  serverIpOrHost: string,
  username: string,
  password: string,
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[]
): {
  success: boolean;
  message: string;
  serverName?: string;
  resolvedIp?: string;
  files: FtpFile[];
  hops: PacketHop[];
} {
  const targetRes = resolveTargetHostIp(clientId, serverIpOrHost, rawDevices, connections);
  if (!targetRes.ok || !targetRes.ip) {
    return {
      success: false,
      message: `FTP Failed: ${targetRes.error}`,
      files: [],
      hops: targetRes.dnsHops,
    };
  }

  const delivery = simulatePacketDelivery(clientId, targetRes.ip, rawDevices, connections, {
    protocol: 'FTP',
    dstPort: 21,
  });
  const hops = [...targetRes.dnsHops, ...delivery.hops];

  if (!delivery.success || !delivery.targetDevice) {
    return {
      success: false,
      resolvedIp: targetRes.ip,
      message: `FTP Failed: ${delivery.errorReason}`,
      files: [],
      hops,
    };
  }

  const ftpSvc = delivery.targetDevice.serverServices?.ftp;
  if (!ftpSvc?.enabled) {
    return {
      success: false,
      resolvedIp: targetRes.ip,
      serverName: delivery.targetDevice.name,
      message: `FTP Refused (421): Service disabled on ${delivery.targetDevice.name}.`,
      files: [],
      hops,
    };
  }

  const authOk = ftpSvc.users.some(
    (u) => u.username === username.trim() && u.password === password
  );
  if (!authOk) {
    return {
      success: false,
      resolvedIp: targetRes.ip,
      serverName: delivery.targetDevice.name,
      message: '530 Login incorrect. Check FTP username and password.',
      files: [],
      hops,
    };
  }

  return {
    success: true,
    resolvedIp: targetRes.ip,
    serverName: delivery.targetDevice.name,
    files: [...ftpSvc.files],
    message: `230 Logged in to ${delivery.targetDevice.name} (${ftpSvc.files.length} file(s) listed).`,
    hops,
  };
}

export function simulateFtpUpload(
  clientId: string,
  serverIpOrHost: string,
  username: string,
  password: string,
  file: { name: string; content: string; sizeKb?: number },
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[]
): {
  success: boolean;
  message: string;
  files: FtpFile[];
  updatedDevices: NetworkDevice[];
  hops: PacketHop[];
} {
  const conn = simulateFtpConnect(
    clientId,
    serverIpOrHost,
    username,
    password,
    rawDevices,
    connections
  );
  if (!conn.success || !conn.resolvedIp) {
    return {
      success: false,
      message: conn.message,
      files: [],
      updatedDevices: JSON.parse(JSON.stringify(rawDevices)),
      hops: conn.hops,
    };
  }

  const fileName = file.name.trim();
  if (!fileName) {
    return {
      success: false,
      message: '553 Upload Failed: Specify a valid filename.',
      files: conn.files,
      updatedDevices: JSON.parse(JSON.stringify(rawDevices)),
      hops: conn.hops,
    };
  }

  const updatedDevices: NetworkDevice[] = JSON.parse(JSON.stringify(rawDevices));
  const server = updatedDevices.find((d) =>
    d.interfaces.some((i) => i.isL3 && i.ipAddress.trim() === conn.resolvedIp)
  );
  const ftpSvc = server?.serverServices?.ftp;
  if (!server || !ftpSvc) {
    return {
      success: false,
      message: '451 Requested action aborted: FTP storage unavailable.',
      files: conn.files,
      updatedDevices,
      hops: conn.hops,
    };
  }

  const sizeKb = Math.max(1, file.sizeKb ?? Math.ceil(file.content.length / 64) + 1);
  const uploaded: FtpFile = {
    id: generateId('ftpfile'),
    name: fileName,
    sizeKb,
    content: file.content || `Uploaded via FTP from client at ${new Date().toISOString()}`,
  };
  ftpSvc.files = [uploaded, ...ftpSvc.files.filter((f) => f.name !== fileName)];

  return {
    success: true,
    message: `226 STOR "${fileName}" (${sizeKb} KB) uploaded to ${server.name}.`,
    files: [...ftpSvc.files],
    updatedDevices,
    hops: conn.hops,
  };
}

export function simulateFtpDownload(
  clientId: string,
  serverIpOrHost: string,
  username: string,
  password: string,
  fileName: string,
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[]
): {
  success: boolean;
  message: string;
  file?: FtpFile;
  updatedDevices: NetworkDevice[];
  hops: PacketHop[];
} {
  const conn = simulateFtpConnect(
    clientId,
    serverIpOrHost,
    username,
    password,
    rawDevices,
    connections
  );
  if (!conn.success || !conn.resolvedIp) {
    return {
      success: false,
      message: conn.message,
      updatedDevices: JSON.parse(JSON.stringify(rawDevices)),
      hops: conn.hops,
    };
  }

  const targetFile = conn.files.find((f) => f.name === fileName);
  if (!targetFile) {
    return {
      success: false,
      message: `550 Failed to open file "${fileName}": No such file on FTP server.`,
      updatedDevices: JSON.parse(JSON.stringify(rawDevices)),
      hops: conn.hops,
    };
  }

  const updatedDevices: NetworkDevice[] = JSON.parse(JSON.stringify(rawDevices));
  const client = updatedDevices.find((d) => d.id === clientId);
  if (client) {
    const localCopy: FtpFile = { ...targetFile, id: generateId('lfile') };
    client.localFiles = [
      localCopy,
      ...(client.localFiles || []).filter((f) => f.name !== targetFile.name),
    ];
  }

  return {
    success: true,
    message: `226 RETR "${targetFile.name}" (${targetFile.sizeKb} KB) downloaded to ${client?.name || 'client'}.`,
    file: targetFile,
    updatedDevices,
    hops: conn.hops,
  };
}

export function simulateFileShareList(
  clientId: string,
  serverIpOrHost: string,
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[]
): {
  success: boolean;
  message: string;
  serverName?: string;
  resolvedIp?: string;
  shares: SharedFolder[];
  hops: PacketHop[];
} {
  const targetRes = resolveTargetHostIp(clientId, serverIpOrHost, rawDevices, connections);
  if (!targetRes.ok || !targetRes.ip) {
    return {
      success: false,
      message: `SMB Error: ${targetRes.error}`,
      shares: [],
      hops: targetRes.dnsHops,
    };
  }

  const delivery = simulatePacketDelivery(clientId, targetRes.ip, rawDevices, connections, {
    protocol: 'SMB',
    dstPort: 445,
  });
  const hops = [...targetRes.dnsHops, ...delivery.hops];

  if (!delivery.success || !delivery.targetDevice) {
    return {
      success: false,
      resolvedIp: targetRes.ip,
      message: `Network Path Unreachable: ${delivery.errorReason}`,
      shares: [],
      hops,
    };
  }

  const fsSvc = delivery.targetDevice.serverServices?.fileShare;
  if (!fsSvc?.enabled) {
    return {
      success: false,
      resolvedIp: targetRes.ip,
      serverName: delivery.targetDevice.name,
      message: `SMB Connection Refused: File Sharing is disabled on ${delivery.targetDevice.name}.`,
      shares: [],
      hops,
    };
  }

  return {
    success: true,
    resolvedIp: targetRes.ip,
    serverName: delivery.targetDevice.name,
    shares: JSON.parse(JSON.stringify(fsSvc.shares)),
    message: `Connected to \\\\${delivery.targetDevice.name} (${targetRes.ip}) · ${fsSvc.shares.length} shared folder(s).`,
    hops,
  };
}

export function simulateFileShareUpload(
  clientId: string,
  serverIpOrHost: string,
  shareName: string,
  file: { name: string; content: string; sizeKb?: number },
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[]
): {
  success: boolean;
  message: string;
  shares: SharedFolder[];
  updatedDevices: NetworkDevice[];
  hops: PacketHop[];
} {
  const list = simulateFileShareList(clientId, serverIpOrHost, rawDevices, connections);
  if (!list.success || !list.resolvedIp) {
    return {
      success: false,
      message: list.message,
      shares: [],
      updatedDevices: JSON.parse(JSON.stringify(rawDevices)),
      hops: list.hops,
    };
  }

  const updatedDevices: NetworkDevice[] = JSON.parse(JSON.stringify(rawDevices));
  const server = updatedDevices.find((d) =>
    d.interfaces.some((i) => i.isL3 && i.ipAddress.trim() === list.resolvedIp)
  );
  const share = server?.serverServices?.fileShare?.shares.find(
    (s) => s.name.toLowerCase() === shareName.trim().toLowerCase()
  );

  if (!server || !share) {
    return {
      success: false,
      message: `Share "\\\\${server?.name || serverIpOrHost}\\${shareName}" not found.`,
      shares: list.shares,
      updatedDevices,
      hops: list.hops,
    };
  }

  if (share.permission === 'read') {
    return {
      success: false,
      message: `Access Denied (0x80070005): Share "${share.name}" is Read-Only.`,
      shares: server.serverServices!.fileShare!.shares,
      updatedDevices,
      hops: list.hops,
    };
  }

  const fileName = file.name.trim();
  if (!fileName) {
    return {
      success: false,
      message: 'Invalid filename.',
      shares: server.serverServices!.fileShare!.shares,
      updatedDevices,
      hops: list.hops,
    };
  }

  const sizeKb = Math.max(1, file.sizeKb ?? Math.ceil(file.content.length / 64) + 1);
  const newFile: FtpFile = {
    id: generateId('smbfile'),
    name: fileName,
    sizeKb,
    content: file.content || `Uploaded to \\\\${server.name}\\${share.name}`,
  };
  share.files = [newFile, ...share.files.filter((f) => f.name !== fileName)];

  return {
    success: true,
    message: `Uploaded "${fileName}" (${sizeKb} KB) to \\\\${server.name}\\${share.name}.`,
    shares: JSON.parse(JSON.stringify(server.serverServices!.fileShare!.shares)),
    updatedDevices,
    hops: list.hops,
  };
}

export function simulateFileShareDownload(
  clientId: string,
  serverIpOrHost: string,
  shareName: string,
  fileName: string,
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[]
): {
  success: boolean;
  message: string;
  file?: FtpFile;
  updatedDevices: NetworkDevice[];
  hops: PacketHop[];
} {
  const list = simulateFileShareList(clientId, serverIpOrHost, rawDevices, connections);
  if (!list.success || !list.resolvedIp) {
    return {
      success: false,
      message: list.message,
      updatedDevices: JSON.parse(JSON.stringify(rawDevices)),
      hops: list.hops,
    };
  }

  const share = list.shares.find(
    (s) => s.name.toLowerCase() === shareName.trim().toLowerCase()
  );
  const targetFile = share?.files.find((f) => f.name === fileName);
  if (!share || !targetFile) {
    return {
      success: false,
      message: `File "${fileName}" not found in \\\\${list.serverName}\\${shareName}.`,
      updatedDevices: JSON.parse(JSON.stringify(rawDevices)),
      hops: list.hops,
    };
  }

  const updatedDevices: NetworkDevice[] = JSON.parse(JSON.stringify(rawDevices));
  const client = updatedDevices.find((d) => d.id === clientId);
  if (client) {
    client.localFiles = [
      { ...targetFile, id: generateId('lfile') },
      ...(client.localFiles || []).filter((f) => f.name !== targetFile.name),
    ];
  }

  return {
    success: true,
    message: `Downloaded "${targetFile.name}" (${targetFile.sizeKb} KB) from \\\\${list.serverName}\\${share.name} to ${client?.name || 'client'}.`,
    file: targetFile,
    updatedDevices,
    hops: list.hops,
  };
}

export function simulatePrintJob(
  clientId: string,
  printerIp: string,
  jobName: string,
  pages: number,
  rawDevices: NetworkDevice[],
  connections: NetworkConnection[]
): {
  success: boolean;
  message: string;
  updatedDevices: NetworkDevice[];
  hops: PacketHop[];
} {
  const delivery = simulatePacketDelivery(clientId, printerIp, rawDevices, connections, {
    protocol: 'PRINT',
    dstPort: 9100,
  });

  if (!delivery.success || !delivery.targetDevice) {
    return {
      success: false,
      message: `Print Failed: ${delivery.errorReason}`,
      updatedDevices: delivery.updatedDevices,
      hops: delivery.hops,
    };
  }

  const target = delivery.targetDevice;
  if (target.type !== 'printer' && target.type !== 'network-printer') {
    return {
      success: false,
      message: `Print Failed: ${target.name} (${printerIp}) is not a printer.`,
      updatedDevices: delivery.updatedDevices,
      hops: delivery.hops,
    };
  }

  if (!target.printerConfig || target.printerConfig.status === 'offline') {
    return {
      success: false,
      message: `Print Failed: ${target.name} is offline.`,
      updatedDevices: delivery.updatedDevices,
      hops: delivery.hops,
    };
  }

  const client = delivery.updatedDevices.find((d) => d.id === clientId);
  const job: PrintJob = {
    id: generateId('job'),
    jobName: jobName.trim() || 'Network Document.pdf',
    fromHost: client?.name || 'Client',
    pages: Math.max(1, pages),
    status: 'completed',
    submittedAt: Date.now(),
  };

  target.printerConfig.queue.unshift(job);
  target.printerConfig.paperLevel = Math.max(0, target.printerConfig.paperLevel - job.pages);

  return {
    success: true,
    message: `Print Job "${job.jobName}" (${job.pages}p) delivered to ${target.name} (${printerIp}).`,
    updatedDevices: delivery.updatedDevices,
    hops: delivery.hops,
  };
}
