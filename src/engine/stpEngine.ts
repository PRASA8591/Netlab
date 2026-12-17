import type { NetworkConnection, NetworkDevice } from '../types/network';

export interface StpAnalysisResult {
  rootBridgeId: string | null;
  blockedConnectionIds: Set<string>;
  blockedInterfaceIds: Set<string>;
}

function isStpParticipant(dev: NetworkDevice): boolean {
  return (
    dev.powerOn &&
    (dev.type === 'switch-l2' || dev.type === 'switch-l3' || dev.type === 'bridge')
  );
}

function getBridgeId(dev: NetworkDevice): string {
  const firstMac = dev.interfaces[0]?.macAddress || 'FF:FF:FF:FF:FF:FF';
  return `32768.${firstMac}.${dev.id}`;
}

/**
 * Computes loop-free Spanning Tree Protocol (STP) topology across active switches/bridges.
 * Redundant links forming L2 cycles have one port placed into `blocking` state.
 */
export function computeStpTopology(
  devices: NetworkDevice[],
  connections: NetworkConnection[]
): StpAnalysisResult {
  const switches = devices.filter(isStpParticipant);
  if (switches.length <= 1) {
    return {
      rootBridgeId: switches[0]?.id || null,
      blockedConnectionIds: new Set(),
      blockedInterfaceIds: new Set(),
    };
  }

  const sorted = [...switches].sort((a, b) =>
    getBridgeId(a).localeCompare(getBridgeId(b))
  );
  const rootBridge = sorted[0];

  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let curr = x;
    while (parent.get(curr) !== curr) {
      curr = parent.get(curr) || curr;
    }
    return curr;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  for (const sw of switches) {
    parent.set(sw.id, sw.id);
  }

  const blockedConnectionIds = new Set<string>();
  const blockedInterfaceIds = new Set<string>();

  // Keep spanning tree edges among switches/bridges; mark cycle-closing links as blocking
  for (const conn of connections) {
    const src = devices.find((d) => d.id === conn.sourceDeviceId);
    const dst = devices.find((d) => d.id === conn.targetDeviceId);
    if (!src || !dst) continue;
    if (!isStpParticipant(src) || !isStpParticipant(dst)) continue;

    const srcIf = src.interfaces.find((i) => i.id === conn.sourceInterfaceId);
    const dstIf = dst.interfaces.find((i) => i.id === conn.targetInterfaceId);
    if (!srcIf?.adminUp || !dstIf?.adminUp) continue;

    if (find(src.id) === find(dst.id)) {
      blockedConnectionIds.add(conn.id);
      // Put higher Bridge ID side into blocking state
      if (getBridgeId(src) > getBridgeId(dst)) {
        blockedInterfaceIds.add(srcIf.id);
      } else {
        blockedInterfaceIds.add(dstIf.id);
      }
    } else {
      union(src.id, dst.id);
    }
  }

  return {
    rootBridgeId: rootBridge.id,
    blockedConnectionIds,
    blockedInterfaceIds,
  };
}
