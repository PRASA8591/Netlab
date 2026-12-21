import { createDevice, generateId } from '../models/deviceFactory';
import { applyNetworkSwitchResize } from './switchPortEngine';
import { computeStpTopology } from './stpEngine';
import { isValidIPv4, isValidSubnetMask } from './ipUtils';
import type { NetworkDevice, TopologyState } from '../types/network';

export type AutoNetworkPresetId =
  | 'small-office'
  | 'branch-wan'
  | 'campus-3tier'
  | 'dmz-security'
  | 'wifi-office';

export interface AutoNetworkPresetSpec {
  id: AutoNetworkPresetId;
  name: string;
  description: string;
  subnetSummary: string;
}

export const AUTO_NETWORK_PRESETS: AutoNetworkPresetSpec[] = [
  {
    id: 'small-office',
    name: 'Small Office LAN (24P Switch)',
    description: 'Router + 24-Port PoE Switch + 4 PCs + Network Printer + Enterprise Server on 192.168.10.0/24.',
    subnetSummary: '192.168.10.0/24 · GW .1 · Server .10',
  },
  {
    id: 'branch-wan',
    name: 'Dual-Branch Routed WAN',
    description: 'Two office routers linked via /30 point-to-point serial with static routes, switches & hosts.',
    subnetSummary: 'HQ 10.1.0.0/24 · BR 10.2.0.0/24 · WAN 172.16.0.0/30',
  },
  {
    id: 'campus-3tier',
    name: 'Campus Core / Distribution / Access',
    description: 'L3 Core Switch + Dual 24P Access Switches with VLAN 10/20 + Server Farm + Redundant Uplinks.',
    subnetSummary: 'VLAN10 10.10.10.0/24 · VLAN20 10.10.20.0/24',
  },
  {
    id: 'dmz-security',
    name: 'Firewall DMZ Segmentation Lab',
    description: 'Perimeter Firewall separating Outside WAN, Inside Staff LAN, and DMZ Web/DB Server.',
    subnetSummary: 'Outside 203.0.113.0/24 · Inside 192.168.1.0/24 · DMZ 172.16.10.0/24',
  },
  {
    id: 'wifi-office',
    name: 'Modern Hybrid Wi-Fi Office',
    description: 'Router + PoE Switch + Dual APs + Wireless Laptops/Tablets + Wired Workstations.',
    subnetSummary: '192.168.50.0/24 · Dual WPA2 APs (Ch 1 & 6)',
  },
];

function link(
  src: NetworkDevice,
  srcIfIdx: number,
  dst: NetworkDevice,
  dstIfIdx: number,
  cableType: 'straight-through' | 'crossover' | 'serial' | 'fiber' = 'straight-through'
) {
  return {
    id: generateId('link'),
    sourceDeviceId: src.id,
    sourceInterfaceId: src.interfaces[srcIfIdx].id,
    targetDeviceId: dst.id,
    targetInterfaceId: dst.interfaces[dstIfIdx].id,
    cableType,
  };
}

export function designAutoNetwork(preset: AutoNetworkPresetId): TopologyState {
  const devices: NetworkDevice[] = [];
  const connections = [];

  if (preset === 'small-office') {
    const rtr = createDevice('router', 420, 90, devices);
    rtr.name = 'Office-R1';
    rtr.interfaces[0].ipAddress = '192.168.10.1';
    rtr.interfaces[0].subnetMask = '255.255.255.0';
    devices.push(rtr);

    let sw = createDevice('switch-l2', 420, 230, devices);
    sw.name = 'SW-Office-24P';
    sw = applyNetworkSwitchResize(sw, 24, devices, []).device;
    sw.switchConfig!.poeEnabled = true;
    sw.switchConfig!.poeBudgetWatts = 240;
    devices.push(sw);
    connections.push(link(rtr, 0, sw, 0));

    for (let i = 0; i < 4; i++) {
      const pc = createDevice('pc', 130 + i * 165, 390, devices);
      pc.name = `Staff-PC${i + 1}`;
      pc.interfaces[0].ipAddress = `192.168.10.${20 + i}`;
      pc.interfaces[0].subnetMask = '255.255.255.0';
      pc.defaultGateway = '192.168.10.1';
      pc.dnsServer = '192.168.10.10';
      devices.push(pc);
      connections.push(link(pc, 0, sw, i + 1));
    }

    const srv = createDevice('server', 710, 230, devices);
    srv.name = 'Core-SRV1';
    srv.interfaces[0].ipAddress = '192.168.10.10';
    srv.interfaces[0].subnetMask = '255.255.255.0';
    srv.defaultGateway = '192.168.10.1';
    if (srv.serverServices) {
      srv.serverServices.dhcp.enabled = true;
      srv.serverServices.dhcp.pools[0].network = '192.168.10.0';
      srv.serverServices.dhcp.pools[0].dnsServer = '192.168.10.10';
      srv.serverServices.dns.records = [
        { id: generateId('dns'), domain: 'intranet.prasatek.local', type: 'A', value: '192.168.10.10' },
      ];
    }
    devices.push(srv);
    connections.push(link(srv, 0, sw, 5));

    const prt = createDevice('network-printer', 140, 230, devices);
    prt.name = 'Office-Printer';
    prt.interfaces[0].ipAddress = '192.168.10.55';
    prt.interfaces[0].subnetMask = '255.255.255.0';
    prt.defaultGateway = '192.168.10.1';
    devices.push(prt);
    connections.push(link(prt, 0, sw, 6));

    return { devices, connections, groups: [] };
  }

  if (preset === 'branch-wan') {
    const rHq = createDevice('router', 280, 140, devices);
    rHq.name = 'HQ-R1';
    rHq.interfaces[0].ipAddress = '10.1.0.1';
    rHq.interfaces[0].subnetMask = '255.255.255.0';
    rHq.interfaces[4].ipAddress = '172.16.0.1';
    rHq.interfaces[4].subnetMask = '255.255.255.252';
    rHq.staticRoutes = [
      { id: generateId('rt'), destination: '10.2.0.0', subnetMask: '255.255.255.0', nextHop: '172.16.0.2', metric: 1, protocol: 'static' },
    ];
    devices.push(rHq);

    const rBr = createDevice('router', 600, 140, devices);
    rBr.name = 'Branch-R2';
    rBr.interfaces[0].ipAddress = '10.2.0.1';
    rBr.interfaces[0].subnetMask = '255.255.255.0';
    rBr.interfaces[4].ipAddress = '172.16.0.2';
    rBr.interfaces[4].subnetMask = '255.255.255.252';
    rBr.staticRoutes = [
      { id: generateId('rt'), destination: '10.1.0.0', subnetMask: '255.255.255.0', nextHop: '172.16.0.1', metric: 1, protocol: 'static' },
    ];
    devices.push(rBr);
    connections.push(link(rHq, 4, rBr, 4, 'serial'));

    const swHq = createDevice('switch-l2', 220, 270, devices);
    swHq.name = 'HQ-SW1';
    devices.push(swHq);
    connections.push(link(rHq, 0, swHq, 0));

    const swBr = createDevice('switch-l2', 660, 270, devices);
    swBr.name = 'BR-SW1';
    devices.push(swBr);
    connections.push(link(rBr, 0, swBr, 0));

    const pcHq = createDevice('pc', 140, 400, devices);
    pcHq.name = 'HQ-PC1';
    pcHq.interfaces[0].ipAddress = '10.1.0.10';
    pcHq.interfaces[0].subnetMask = '255.255.255.0';
    pcHq.defaultGateway = '10.1.0.1';
    devices.push(pcHq);
    connections.push(link(pcHq, 0, swHq, 1));

    const srvHq = createDevice('server', 310, 400, devices);
    srvHq.name = 'HQ-SRV1';
    srvHq.interfaces[0].ipAddress = '10.1.0.50';
    srvHq.interfaces[0].subnetMask = '255.255.255.0';
    srvHq.defaultGateway = '10.1.0.1';
    devices.push(srvHq);
    connections.push(link(srvHq, 0, swHq, 2));

    const pcBr = createDevice('pc', 660, 400, devices);
    pcBr.name = 'BR-PC1';
    pcBr.interfaces[0].ipAddress = '10.2.0.10';
    pcBr.interfaces[0].subnetMask = '255.255.255.0';
    pcBr.defaultGateway = '10.2.0.1';
    devices.push(pcBr);
    connections.push(link(pcBr, 0, swBr, 1));

    return { devices, connections, groups: [] };
  }

  if (preset === 'campus-3tier') {
    let core = createDevice('switch-l3', 440, 110, devices);
    core.name = 'Core-L3-SW';
    core = applyNetworkSwitchResize(core, 24, devices, []).device;
    const g1 = core.interfaces.find((i) => i.name === 'Gig0/1');
    const g2 = core.interfaces.find((i) => i.name === 'Gig0/2');
    if (g1) { g1.ipAddress = '10.10.10.1'; g1.subnetMask = '255.255.255.0'; }
    if (g2) { g2.ipAddress = '10.10.20.1'; g2.subnetMask = '255.255.255.0'; }
    devices.push(core);

    let sw1 = createDevice('switch-l2', 240, 260, devices);
    sw1.name = 'Access-Eng-24P';
    sw1 = applyNetworkSwitchResize(sw1, 24, devices, []).device;
    sw1.interfaces[0].accessVlan = 10;
    sw1.interfaces[1].accessVlan = 10;
    devices.push(sw1);

    let sw2 = createDevice('switch-l2', 640, 260, devices);
    sw2.name = 'Access-Sales-24P';
    sw2 = applyNetworkSwitchResize(sw2, 24, devices, []).device;
    sw2.interfaces[0].accessVlan = 20;
    sw2.interfaces[1].accessVlan = 20;
    devices.push(sw2);

    const g1Idx = core.interfaces.findIndex((i) => i.name === 'Gig0/1');
    const g2Idx = core.interfaces.findIndex((i) => i.name === 'Gig0/2');
    connections.push(link(core, g1Idx, sw1, 0, 'crossover'));
    connections.push(link(core, g2Idx, sw2, 0, 'crossover'));

    const engPc = createDevice('pc', 180, 410, devices);
    engPc.name = 'Eng-PC1';
    engPc.interfaces[0].ipAddress = '10.10.10.10';
    engPc.interfaces[0].subnetMask = '255.255.255.0';
    engPc.defaultGateway = '10.10.10.1';
    devices.push(engPc);
    connections.push(link(engPc, 0, sw1, 1));

    const salesPc = createDevice('pc', 700, 410, devices);
    salesPc.name = 'Sales-PC1';
    salesPc.interfaces[0].ipAddress = '10.10.20.10';
    salesPc.interfaces[0].subnetMask = '255.255.255.0';
    salesPc.defaultGateway = '10.10.20.1';
    devices.push(salesPc);
    connections.push(link(salesPc, 0, sw2, 1));

    return { devices, connections, groups: [] };
  }

  if (preset === 'dmz-security') {
    const inet = createDevice('internet-cloud', 440, 60, devices);
    inet.name = 'Internet-ISP';
    inet.interfaces[0].ipAddress = '203.0.113.1';
    inet.interfaces[0].subnetMask = '255.255.255.0';
    devices.push(inet);

    const fw = createDevice('firewall', 440, 195, devices);
    fw.name = 'Edge-ASA-FW';
    fw.interfaces[0].ipAddress = '203.0.113.2';
    fw.interfaces[0].subnetMask = '255.255.255.0';
    fw.interfaces[1].ipAddress = '192.168.1.1';
    fw.interfaces[1].subnetMask = '255.255.255.0';
    fw.interfaces[2].ipAddress = '172.16.10.1';
    fw.interfaces[2].subnetMask = '255.255.255.0';
    fw.dmzEnabled = true;
    fw.acls = [
      {
        id: generateId('acl'),
        type: 'extended',
        direction: 'in',
        interfaceId: fw.interfaces[0].id,
        action: 'permit',
        protocol: 'tcp',
        srcIp: 'any',
        srcMask: '0.0.0.0',
        dstIp: '172.16.10.10',
        dstMask: '255.255.255.255',
        dstPort: 443,
      },
      {
        id: generateId('acl'),
        type: 'extended',
        direction: 'in',
        interfaceId: fw.interfaces[0].id,
        action: 'deny',
        protocol: 'ip',
        srcIp: 'any',
        srcMask: '0.0.0.0',
        dstIp: '192.168.1.0',
        dstMask: '255.255.255.0',
      },
    ];
    devices.push(fw);
    connections.push(link(inet, 0, fw, 0));

    const sw = createDevice('switch-l2', 230, 315, devices);
    sw.name = 'Inside-SW';
    devices.push(sw);
    connections.push(link(fw, 1, sw, 0));

    const pc = createDevice('pc', 150, 440, devices);
    pc.name = 'Inside-Admin';
    pc.interfaces[0].ipAddress = '192.168.1.20';
    pc.interfaces[0].subnetMask = '255.255.255.0';
    pc.defaultGateway = '192.168.1.1';
    devices.push(pc);
    connections.push(link(pc, 0, sw, 1));

    const dmzSrv = createDevice('server', 680, 315, devices);
    dmzSrv.name = 'DMZ-WebDB';
    dmzSrv.interfaces[0].ipAddress = '172.16.10.10';
    dmzSrv.interfaces[0].subnetMask = '255.255.255.0';
    dmzSrv.defaultGateway = '172.16.10.1';
    devices.push(dmzSrv);
    connections.push(link(fw, 2, dmzSrv, 0));

    return { devices, connections, groups: [] };
  }

  // wifi-office
  const rtr = createDevice('router', 440, 80, devices);
  rtr.name = 'WiFi-GW-R1';
  rtr.interfaces[0].ipAddress = '192.168.50.1';
  rtr.interfaces[0].subnetMask = '255.255.255.0';
  devices.push(rtr);

  let sw = createDevice('switch-l2', 440, 210, devices);
  sw.name = 'PoE-SW-16P';
  sw = applyNetworkSwitchResize(sw, 16, devices, []).device;
  sw.switchConfig!.poeEnabled = true;
  sw.switchConfig!.poeBudgetWatts = 240;
  devices.push(sw);
  connections.push(link(rtr, 0, sw, 0));

  const ap1 = createDevice('access-point', 240, 310, devices);
  ap1.name = 'AP-West';
  ap1.wirelessConfig = { enabled: true, ssid: 'PrasaTek-Office', security: 'wpa2', passphrase: 'StrongPassword#2026', channel: 1 };
  devices.push(ap1);
  connections.push(link(ap1, 0, sw, 1));

  const ap2 = createDevice('access-point', 640, 310, devices);
  ap2.name = 'AP-East';
  ap2.wirelessConfig = { enabled: true, ssid: 'PrasaTek-Office', security: 'wpa2', passphrase: 'StrongPassword#2026', channel: 6 };
  devices.push(ap2);
  connections.push(link(ap2, 0, sw, 2));

  const lap = createDevice('laptop', 150, 440, devices);
  lap.name = 'Laptop-W1';
  lap.wirelessClient = { connectedApId: ap1.id, ssid: 'PrasaTek-Office', passphrase: 'StrongPassword#2026', signalStrength: 92 };
  lap.interfaces[1].ipAddress = '192.168.50.101';
  lap.interfaces[1].subnetMask = '255.255.255.0';
  lap.defaultGateway = '192.168.50.1';
  devices.push(lap);

  const tab = createDevice('tablet', 720, 440, devices);
  tab.name = 'Tablet-E1';
  tab.wirelessClient = { connectedApId: ap2.id, ssid: 'PrasaTek-Office', passphrase: 'StrongPassword#2026', signalStrength: 88 };
  tab.interfaces[0].ipAddress = '192.168.50.102';
  tab.interfaces[0].subnetMask = '255.255.255.0';
  tab.defaultGateway = '192.168.50.1';
  devices.push(tab);

  return { devices, connections, groups: [] };
}

export interface NetworkDiscoveryItem {
  id: string;
  name: string;
  type: string;
  model: string;
  powerOn: boolean;
  primaryIp: string;
  subnetMask: string;
  connectedLinks: number;
  services: string[];
  vlans: number[];
  status: 'online' | 'isolated' | 'offline';
}

export function discoverNetworkTopology(topology: TopologyState): NetworkDiscoveryItem[] {
  return topology.devices.map((d) => {
    const l3 = d.interfaces.find((i) => i.isL3 && i.ipAddress);
    const connectedLinks = topology.connections.filter(
      (c) => c.sourceDeviceId === d.id || c.targetDeviceId === d.id
    ).length;
    const services: string[] = [];
    if (d.serverServices) {
      if (d.serverServices.dhcp.enabled) services.push('DHCP:67');
      if (d.serverServices.dns.enabled) services.push('DNS:53');
      if (d.serverServices.http.enabled) services.push('HTTP:80');
      if (d.serverServices.http.httpsEnabled) services.push('HTTPS:443');
      if (d.serverServices.ftp.enabled) services.push('FTP:21');
      if (d.serverServices.fileShare?.enabled) services.push('SMB:445');
      if (d.serverServices.email.enabled) services.push('SMTP:25');
      if (d.serverServices.database?.enabled) services.push(`DB:${d.serverServices.database.port}`);
    }
    const vlans = (d.vlans || []).map((v) => v.id);
    const status: NetworkDiscoveryItem['status'] = !d.powerOn
      ? 'offline'
      : connectedLinks === 0 && !d.wirelessClient?.ssid
      ? 'isolated'
      : 'online';

    return {
      id: d.id,
      name: d.name,
      type: d.type,
      model: d.model,
      powerOn: d.powerOn,
      primaryIp: l3?.ipAddress || '—',
      subnetMask: l3?.subnetMask || '—',
      connectedLinks,
      services,
      vlans,
      status,
    };
  });
}

export interface NetworkHealthReport {
  healthScore: number;
  onlineDevices: number;
  offlineDevices: number;
  activeLinks: number;
  downLinks: number;
  duplicateIpCount: number;
  stpBlockedLinks: number;
  avgLatencyMs: number;
  estimatedPacketLossPct: number;
  linkMetrics: Array<{
    connectionId: string;
    label: string;
    cableType: string;
    speedMbps: number;
    utilizationPct: number;
    status: 'up' | 'down' | 'blocking';
  }>;
}

export function computeNetworkHealthAndPerformance(topology: TopologyState): NetworkHealthReport {
  const devMap = new Map(topology.devices.map((d) => [d.id, d]));
  const stp = computeStpTopology(topology.devices, topology.connections);

  const onlineDevices = topology.devices.filter((d) => d.powerOn).length;
  const offlineDevices = topology.devices.length - onlineDevices;

  // Duplicate IPs
  const ipCounts = new Map<string, number>();
  for (const d of topology.devices) {
    if (!d.powerOn) continue;
    for (const iface of d.interfaces) {
      if (iface.isL3 && iface.ipAddress && isValidIPv4(iface.ipAddress) && isValidSubnetMask(iface.subnetMask)) {
        ipCounts.set(iface.ipAddress, (ipCounts.get(iface.ipAddress) || 0) + 1);
      }
    }
  }
  const duplicateIpCount = Array.from(ipCounts.values()).filter((c) => c > 1).length;

  let activeLinks = 0;
  let downLinks = 0;
  let stpBlockedLinks = 0;

  const linkMetrics = topology.connections.map((conn) => {
    const s = devMap.get(conn.sourceDeviceId);
    const t = devMap.get(conn.targetDeviceId);
    const sf = s?.interfaces.find((i) => i.id === conn.sourceInterfaceId);
    const tf = t?.interfaces.find((i) => i.id === conn.targetInterfaceId);
    const isBlocked = stp.blockedConnectionIds.has(conn.id);
    const isUp = Boolean(s?.powerOn && t?.powerOn && sf?.adminUp !== false && tf?.adminUp !== false);

    if (isBlocked) stpBlockedLinks += 1;
    if (isUp) activeLinks += 1;
    else downLinks += 1;

    const speedMbps =
      conn.cableType === 'fiber'
        ? 10000
        : conn.cableType === 'serial'
        ? 10
        : Math.min(sf?.speedMbps || 1000, tf?.speedMbps || 1000);
    const baseUtil = !isUp ? 0 : conn.cableType === 'serial' ? 28 : conn.cableType === 'fiber' ? 8 : 14;
    const utilizationPct = Math.min(95, baseUtil + (isBlocked ? 0 : Math.min(20, (s?.interfaces.length || 0) * 0.5)));

    return {
      connectionId: conn.id,
      label: `${s?.name || '?'} (${sf?.name || '?'}) ↔ ${t?.name || '?'} (${tf?.name || '?'})`,
      cableType: conn.cableType,
      speedMbps,
      utilizationPct: Math.round(utilizationPct),
      status: isBlocked ? ('blocking' as const) : isUp ? ('up' as const) : ('down' as const),
    };
  });

  const penalty =
    offlineDevices * 12 +
    downLinks * 10 +
    duplicateIpCount * 15 +
    (topology.devices.length === 0 ? 0 : 0);
  const healthScore = Math.max(0, Math.min(100, 100 - penalty));
  const avgLatencyMs = Math.round(1 + activeLinks * 0.6 + downLinks * 12 + (duplicateIpCount > 0 ? 25 : 0));
  const estimatedPacketLossPct =
    topology.connections.length === 0
      ? 0
      : Math.min(100, Math.round((downLinks / topology.connections.length) * 100 * 0.6 + duplicateIpCount * 10));

  return {
    healthScore,
    onlineDevices,
    offlineDevices,
    activeLinks,
    downLinks,
    duplicateIpCount,
    stpBlockedLinks,
    avgLatencyMs,
    estimatedPacketLossPct,
    linkMetrics,
  };
}

export function computeWifiCoverageEstimate(
  ap: NetworkDevice,
  client: NetworkDevice
): { distancePx: number; estimatedMeters: number; rssiDbm: number; quality: 'Excellent' | 'Good' | 'Fair' | 'Weak' | 'Out of Range' } {
  const dx = ap.x - client.x;
  const dy = ap.y - client.y;
  const distancePx = Math.round(Math.hypot(dx, dy));
  const estimatedMeters = Math.max(1, Math.round(distancePx / 12));
  const rssiDbm = Math.max(-95, Math.min(-30, Math.round(-35 - 22 * Math.log10(estimatedMeters))));
  const quality =
    rssiDbm >= -55
      ? 'Excellent'
      : rssiDbm >= -67
      ? 'Good'
      : rssiDbm >= -75
      ? 'Fair'
      : rssiDbm >= -84
      ? 'Weak'
      : 'Out of Range';
  return { distancePx, estimatedMeters, rssiDbm, quality };
}
