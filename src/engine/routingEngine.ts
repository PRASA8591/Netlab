import type { NetworkConnection, NetworkDevice, StaticRoute } from '../types/network';
import {
  getNetworkAddress,
  isSameSubnet,
  isValidIPv4,
  isValidSubnetMask,
  maskToPrefixLength,
} from './ipUtils';

export interface EffectiveRouteEntry {
  protocol: 'C' | 'S' | 'R' | 'O';
  protocolLabel: string;
  destination: string;
  subnetMask: string;
  cidr: number;
  nextHop: string;
  outboundInterfaceId: string;
  outboundInterfaceName: string;
  metric: number;
}

export function isL3ForwardingDevice(dev: NetworkDevice): boolean {
  return (
    dev.powerOn &&
    (dev.type === 'router' ||
      dev.type === 'switch-l3' ||
      dev.type === 'firewall' ||
      dev.type === 'wireless-router' ||
      dev.type === 'internet-cloud' ||
      dev.type === 'cloud')
  );
}

/**
 * Computes converged routing tables across all L3 devices, supporting:
 * - Directly Connected (C)
 * - Static & Default Routes (S)
 * - Dynamic RIP v2 distance-vector convergence (R)
 * - Dynamic OSPF link-state metric convergence (O)
 */
export function computeAllRoutingTables(
  devices: NetworkDevice[],
  connections: NetworkConnection[]
): Map<string, EffectiveRouteEntry[]> {
  const tableMap = new Map<string, EffectiveRouteEntry[]>();

  // 1. Seed Connected + Static routes per L3 device
  for (const dev of devices) {
    if (!isL3ForwardingDevice(dev)) continue;

    const entries: EffectiveRouteEntry[] = [];

    for (const iface of dev.interfaces) {
      if (
        iface.isL3 &&
        iface.adminUp &&
        isValidIPv4(iface.ipAddress) &&
        isValidSubnetMask(iface.subnetMask)
      ) {
        const net = getNetworkAddress(iface.ipAddress, iface.subnetMask);
        entries.push({
          protocol: 'C',
          protocolLabel: 'Connected',
          destination: net,
          subnetMask: iface.subnetMask,
          cidr: maskToPrefixLength(iface.subnetMask),
          nextHop: '0.0.0.0',
          outboundInterfaceId: iface.id,
          outboundInterfaceName: iface.name,
          metric: 0,
        });
      }
    }

    for (const sr of dev.staticRoutes) {
      if (
        !isValidIPv4(sr.destination) ||
        !isValidSubnetMask(sr.subnetMask) ||
        !isValidIPv4(sr.nextHop)
      ) {
        continue;
      }
      const outIf = dev.interfaces.find(
        (i) =>
          i.isL3 &&
          i.adminUp &&
          isValidIPv4(i.ipAddress) &&
          isValidSubnetMask(i.subnetMask) &&
          isSameSubnet(i.ipAddress, i.subnetMask, sr.nextHop)
      );
      if (outIf) {
        entries.push({
          protocol: 'S',
          protocolLabel: 'Static',
          destination: getNetworkAddress(sr.destination, sr.subnetMask),
          subnetMask: sr.subnetMask,
          cidr: maskToPrefixLength(sr.subnetMask),
          nextHop: sr.nextHop,
          outboundInterfaceId: outIf.id,
          outboundInterfaceName: outIf.name,
          metric: sr.metric ?? 1,
        });
      }
    }

    tableMap.set(dev.id, entries);
  }

  // Build adjacency of directly connected L3 router neighbors (including through L2 switches/hubs)
  const getDirectL3Neighbors = (
    routerId: string
  ): Array<{
    neighbor: NetworkDevice;
    localIfId: string;
    localIfName: string;
    neighborIp: string;
  }> => {
    const router = devices.find((d) => d.id === routerId);
    if (!router) return [];
    const results: Array<{
      neighbor: NetworkDevice;
      localIfId: string;
      localIfName: string;
      neighborIp: string;
    }> = [];

    for (const iface of router.interfaces) {
      if (
        !iface.isL3 ||
        !iface.adminUp ||
        !isValidIPv4(iface.ipAddress) ||
        !isValidSubnetMask(iface.subnetMask)
      ) {
        continue;
      }

      // BFS through L2 devices on this interface's segment
      const visited = new Set<string>([router.id]);
      const queue: Array<{ devId: string }> = [];

      for (const c of connections) {
        const isSrc = c.sourceDeviceId === router.id && c.sourceInterfaceId === iface.id;
        const isDst = c.targetDeviceId === router.id && c.targetInterfaceId === iface.id;
        if (!isSrc && !isDst) continue;
        const peerId = isSrc ? c.targetDeviceId : c.sourceDeviceId;
        const peerIfId = isSrc ? c.targetInterfaceId : c.sourceInterfaceId;
        const peer = devices.find((d) => d.id === peerId);
        const peerIf = peer?.interfaces.find((i) => i.id === peerIfId);
        if (!peer || !peer.powerOn || !peerIf?.adminUp) continue;

        if (isL3ForwardingDevice(peer)) {
          if (
            peerIf.isL3 &&
            isValidIPv4(peerIf.ipAddress) &&
            isSameSubnet(iface.ipAddress, iface.subnetMask, peerIf.ipAddress)
          ) {
            results.push({
              neighbor: peer,
              localIfId: iface.id,
              localIfName: iface.name,
              neighborIp: peerIf.ipAddress,
            });
          }
        } else {
          queue.push({ devId: peer.id });
        }
      }

      while (queue.length > 0) {
        const { devId } = queue.shift()!;
        if (visited.has(devId)) continue;
        visited.add(devId);

        for (const c of connections) {
          if (c.sourceDeviceId !== devId && c.targetDeviceId !== devId) continue;
          const peerId = c.sourceDeviceId === devId ? c.targetDeviceId : c.sourceDeviceId;
          const peerIfId = c.sourceDeviceId === devId ? c.targetInterfaceId : c.sourceInterfaceId;
          if (visited.has(peerId)) continue;
          const peer = devices.find((d) => d.id === peerId);
          const peerIf = peer?.interfaces.find((i) => i.id === peerIfId);
          if (!peer || !peer.powerOn || !peerIf?.adminUp) continue;

          if (isL3ForwardingDevice(peer)) {
            if (
              peerIf.isL3 &&
              isValidIPv4(peerIf.ipAddress) &&
              isSameSubnet(iface.ipAddress, iface.subnetMask, peerIf.ipAddress)
            ) {
              results.push({
                neighbor: peer,
                localIfId: iface.id,
                localIfName: iface.name,
                neighborIp: peerIf.ipAddress,
              });
            }
          } else {
            queue.push({ devId: peer.id });
          }
        }
      }
    }
    return results;
  };

  // 2. Dynamic Routing Convergence (RIP v2 & OSPF)
  const maxIterations = Math.max(2, devices.length);
  for (let iter = 0; iter < maxIterations; iter += 1) {
    let changed = false;

    for (const dev of devices) {
      if (!isL3ForwardingDevice(dev)) continue;
      if (dev.routingProtocol !== 'rip-v2' && dev.routingProtocol !== 'ospf') continue;

      const myProtocol: 'R' | 'O' = dev.routingProtocol === 'rip-v2' ? 'R' : 'O';
      const myTable = tableMap.get(dev.id) || [];
      const neighbors = getDirectL3Neighbors(dev.id);

      for (const n of neighbors) {
        if (n.neighbor.routingProtocol !== dev.routingProtocol) continue;
        const neighborRoutes = tableMap.get(n.neighbor.id) || [];

        for (const nr of neighborRoutes) {
          const hopCost = dev.routingProtocol === 'rip-v2' ? 1 : 10;
          const newMetric = nr.metric + hopCost;
          if (dev.routingProtocol === 'rip-v2' && newMetric >= 16) continue;

          const existingIdx = myTable.findIndex(
            (r) => r.destination === nr.destination && r.subnetMask === nr.subnetMask
          );

          if (existingIdx === -1) {
            myTable.push({
              protocol: myProtocol,
              protocolLabel: dev.routingProtocol === 'rip-v2' ? 'RIP v2' : 'OSPF',
              destination: nr.destination,
              subnetMask: nr.subnetMask,
              cidr: nr.cidr,
              nextHop: n.neighborIp,
              outboundInterfaceId: n.localIfId,
              outboundInterfaceName: n.localIfName,
              metric: newMetric,
            });
            changed = true;
          } else {
            const existing = myTable[existingIdx];
            if (existing.protocol === myProtocol && newMetric < existing.metric) {
              myTable[existingIdx] = {
                ...existing,
                nextHop: n.neighborIp,
                outboundInterfaceId: n.localIfId,
                outboundInterfaceName: n.localIfName,
                metric: newMetric,
              };
              changed = true;
            }
          }
        }
      }
    }

    if (!changed) break;
  }

  return tableMap;
}
