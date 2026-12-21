import type { CctvTopologyState } from '../types/cctv';
import type { NetworkConnection, NetworkDevice, TopologyState } from '../types/network';
import { evaluateAcls } from './simulationEngine';

export interface CctvStorageCalcInput {
  cameraCount: number;
  resolution: '720p' | '1080p' | '4MP' | '4K';
  fps: 15 | 25 | 30;
  codec: 'H.264' | 'H.265';
  retentionDays: number;
  motionPercent: number; // 10–100 (100 = 24/7 continuous)
  raidMode: 'single' | 'raid1' | 'raid5';
  customBitrateKbps?: number;
}

export interface CctvStorageCalcResult {
  perCameraMbps: number;
  totalBandwidthMbps: number;
  dailyGb: number;
  usableTbRequired: number;
  rawTbRecommended: number;
  estimatedDaysOn4Tb: number;
}

export function estimateDefaultBitrateKbps(
  resolution: CctvStorageCalcInput['resolution'],
  fps: number,
  codec: 'H.264' | 'H.265'
): number {
  const baseH264: Record<string, number> = {
    '720p': 1536,
    '1080p': 3072,
    '4MP': 5120,
    '4K': 10240,
  };
  const fpsFactor = fps / 25;
  const codecFactor = codec === 'H.265' ? 0.62 : 1;
  return Math.round((baseH264[resolution] || 4096) * fpsFactor * codecFactor);
}

export function calculateCctvStorageAndBandwidth(
  input: CctvStorageCalcInput
): CctvStorageCalcResult {
  const count = Math.max(0, Math.round(input.cameraCount));
  const kbps =
    input.customBitrateKbps && input.customBitrateKbps > 0
      ? input.customBitrateKbps
      : estimateDefaultBitrateKbps(input.resolution, input.fps, input.codec);
  const duty = Math.max(0.1, Math.min(1, input.motionPercent / 100));

  const perCameraMbps = Number((kbps / 1000).toFixed(2));
  const totalBandwidthMbps = Number((perCameraMbps * count).toFixed(2));
  // 1 Mbps for 1 day = 10.8 GB (86400s / 8 bits / 1000)
  const dailyGb = Number((totalBandwidthMbps * 10.8 * duty).toFixed(2));
  const usableTbRequired = Number(((dailyGb * Math.max(1, input.retentionDays)) / 1000).toFixed(2));
  const raidFactor = input.raidMode === 'raid1' ? 2 : input.raidMode === 'raid5' ? 1.33 : 1;
  const rawTbRecommended = Number((usableTbRequired * raidFactor).toFixed(2));
  const estimatedDaysOn4Tb =
    dailyGb > 0 ? Math.floor((4000 / raidFactor) / dailyGb) : 0;

  return {
    perCameraMbps,
    totalBandwidthMbps,
    dailyGb,
    usableTbRequired,
    rawTbRecommended,
    estimatedDaysOn4Tb,
  };
}

export function calculateCctvFromTopology(
  topology: CctvTopologyState,
  retentionDays = 30,
  motionPercent = 100,
  raidMode: 'single' | 'raid1' | 'raid5' = 'single'
): CctvStorageCalcResult & { totalPoeWatts: number } {
  const cams = topology.devices.filter((d) => d.category === 'cameras');
  let totalKbps = 0;
  let totalPoeWatts = 0;

  for (const cam of cams) {
    const cfg = cam.cameraConfig;
    if (!cfg) continue;
    const kbps =
      cfg.bitrateKbps ||
      estimateDefaultBitrateKbps(cfg.resolution, cfg.fps, cfg.codec || 'H.265');
    totalKbps += kbps;
    if (cfg.signalType === 'ip' && !cfg.localPowerAdapter) {
      totalPoeWatts += cfg.poeDrawWatts || 9;
    }
  }

  const totalBandwidthMbps = Number((totalKbps / 1000).toFixed(2));
  const perCameraMbps = cams.length > 0 ? Number((totalBandwidthMbps / cams.length).toFixed(2)) : 0;
  const duty = Math.max(0.1, Math.min(1, motionPercent / 100));
  const dailyGb = Number((totalBandwidthMbps * 10.8 * duty).toFixed(2));
  const usableTbRequired = Number(((dailyGb * Math.max(1, retentionDays)) / 1000).toFixed(2));
  const raidFactor = raidMode === 'raid1' ? 2 : raidMode === 'raid5' ? 1.33 : 1;
  const rawTbRecommended = Number((usableTbRequired * raidFactor).toFixed(2));
  const estimatedDaysOn4Tb = dailyGb > 0 ? Math.floor((4000 / raidFactor) / dailyGb) : 0;

  return {
    perCameraMbps,
    totalBandwidthMbps,
    dailyGb,
    usableTbRequired,
    rawTbRecommended,
    estimatedDaysOn4Tb,
    totalPoeWatts,
  };
}

export function calculateCableAttenuation(
  cableType: 'cat5e' | 'cat6' | 'cat6a' | 'fiber-om3' | 'fiber-os2' | 'rg59' | 'rg6',
  lengthM: number
): {
  withinSpec: boolean;
  maxMeters: number;
  recommendedAction: string;
  poeVoltageDropPct: number;
} {
  const limits: Record<typeof cableType, number> = {
    cat5e: 100,
    cat6: 100,
    cat6a: 100,
    'fiber-om3': 300,
    'fiber-os2': 10000,
    rg59: 200,
    rg6: 300,
  };
  const maxMeters = limits[cableType];
  const withinSpec = lengthM <= maxMeters;
  const isCopperEth = cableType.startsWith('cat');
  const poeVoltageDropPct = isCopperEth ? Number(((lengthM / 100) * 14).toFixed(1)) : 0;

  return {
    withinSpec,
    maxMeters,
    poeVoltageDropPct,
    recommendedAction: withinSpec
      ? isCopperEth && lengthM > 85
        ? 'Within 100m IEEE limit, but close to maximum — verify Cat6 certification and PoE voltage drop.'
        : `Within specification (${lengthM}m / ${maxMeters}m max).`
      : `Exceeds ${maxMeters}m maximum! Add an intermediate switch/repeater or switch to Fiber Optic uplink.`,
  };
}

export interface CableLabelEntry {
  labelId: string;
  source: string;
  target: string;
  cable: string;
  zone: 'Network' | 'CCTV';
}

export function generateCableLabels(
  netTopo?: TopologyState | null,
  cctvTopo?: CctvTopologyState | null
): CableLabelEntry[] {
  const labels: CableLabelEntry[] = [];
  if (netTopo) {
    const dMap = new Map(netTopo.devices.map((d) => [d.id, d]));
    netTopo.connections.forEach((c, idx) => {
      const s = dMap.get(c.sourceDeviceId);
      const t = dMap.get(c.targetDeviceId);
      const sf = s?.interfaces.find((i) => i.id === c.sourceInterfaceId);
      const tf = t?.interfaces.find((i) => i.id === c.targetInterfaceId);
      labels.push({
        labelId: `NET-${String(idx + 1).padStart(3, '0')}`,
        source: `${s?.name || '?'} [${sf?.name || '?'}]`,
        target: `${t?.name || '?'} [${tf?.name || '?'}]`,
        cable: c.cableType,
        zone: 'Network',
      });
    });
  }
  if (cctvTopo) {
    const dMap = new Map(cctvTopo.devices.map((d) => [d.id, d]));
    cctvTopo.connections.forEach((c, idx) => {
      const s = dMap.get(c.sourceDeviceId);
      const t = dMap.get(c.targetDeviceId);
      const sf = s?.ports.find((p) => p.id === c.sourcePortId);
      const tf = t?.ports.find((p) => p.id === c.targetPortId);
      labels.push({
        labelId: `CAM-${String(idx + 1).padStart(3, '0')}`,
        source: `${s?.name || '?'} [${sf?.name || '?'}]`,
        target: `${t?.name || '?'} [${tf?.name || '?'}]`,
        cable: c.cableType,
        zone: 'CCTV',
      });
    });
  }
  return labels;
}

export interface BomLineItem {
  sku: string;
  item: string;
  qty: number;
  unitUsd: number;
  subtotalUsd: number;
  category: string;
}

export function generateBomAndCostEstimate(
  netTopo?: TopologyState | null,
  cctvTopo?: CctvTopologyState | null
): { items: BomLineItem[]; totalUsd: number } {
  const counts = new Map<string, { item: string; qty: number; unitUsd: number; category: string }>();
  const unitCosts: Record<string, number> = {
    pc: 650,
    laptop: 920,
    server: 2400,
    printer: 180,
    'network-printer': 420,
    'ip-phone': 140,
    tablet: 380,
    smartphone: 480,
    hub: 45,
    'switch-l2': 280,
    'switch-l3': 890,
    router: 520,
    'wireless-router': 145,
    'access-point': 160,
    firewall: 760,
    modem: 95,
    bridge: 80,
    repeater: 55,
    'analog-bullet': 42,
    'analog-dome': 38,
    'ip-bullet': 88,
    'ip-dome': 82,
    'ptz-camera': 320,
    'indoor-camera': 68,
    'outdoor-camera': 155,
    dvr: 165,
    nvr: 290,
    'hybrid-dvr': 240,
    'poe-switch': 195,
    'ethernet-switch': 95,
    'cctv-router': 110,
    'cctv-monitor': 190,
    'hdd-storage': 125,
  };

  const addItem = (sku: string, item: string, unitUsd: number, category: string, qty = 1) => {
    const existing = counts.get(sku);
    if (existing) existing.qty += qty;
    else counts.set(sku, { item, qty, unitUsd, category });
  };

  if (netTopo) {
    for (const d of netTopo.devices) {
      if (d.type === 'cloud' || d.type === 'internet-cloud') continue;
      const baseCost = unitCosts[d.type] ?? 120;
      const portScale = d.switchConfig?.portCount
        ? d.switchConfig.portCount >= 48
          ? 2.4
          : d.switchConfig.portCount >= 24
          ? 1.6
          : 1
        : 1;
      addItem(
        d.model + (d.switchConfig?.portCount ? `-${d.switchConfig.portCount}P` : ''),
        `${d.type.toUpperCase()} (${d.model}${d.switchConfig?.portCount ? ` ${d.switchConfig.portCount}P` : ''})`,
        Math.round(baseCost * portScale),
        'Network Hardware'
      );
    }
    if (netTopo.connections.length > 0) {
      addItem('CBL-NET-RUN', 'Structured Cable Run (avg 25m terminated)', 28, 'Cabling', netTopo.connections.length);
    }
  }

  if (cctvTopo) {
    for (const d of cctvTopo.devices) {
      const baseCost = unitCosts[d.type] ?? 100;
      const portScale = d.switchConfig?.portCount && d.switchConfig.portCount >= 24 ? 1.8 : 1;
      addItem(
        d.model + (d.switchConfig?.portCount ? `-${d.switchConfig.portCount}P` : ''),
        `${d.type.toUpperCase()} (${d.model}${d.switchConfig?.portCount ? ` ${d.switchConfig.portCount}P` : ''})`,
        Math.round(baseCost * portScale),
        'CCTV Hardware'
      );
    }
    if (cctvTopo.connections.length > 0) {
      addItem('CBL-CCTV-RUN', 'CCTV Cable Run (Cat6/Coax/HDMI/SATA)', 24, 'Cabling', cctvTopo.connections.length);
    }
  }

  const items: BomLineItem[] = Array.from(counts.entries()).map(([sku, val]) => ({
    sku,
    item: val.item,
    qty: val.qty,
    unitUsd: val.unitUsd,
    subtotalUsd: val.qty * val.unitUsd,
    category: val.category,
  }));
  const totalUsd = items.reduce((sum, i) => sum + i.subtotalUsd, 0);
  return { items, totalUsd };
}

export interface RackUnitSlot {
  unit: number;
  label: string;
  heightU: number;
  deviceType: string;
  ports?: number;
}

export function buildRackLayout(
  netTopo?: TopologyState | null,
  cctvTopo?: CctvTopologyState | null
): RackUnitSlot[] {
  const slots: RackUnitSlot[] = [];
  let u = 1;
  if (netTopo) {
    for (const d of netTopo.devices) {
      if (['router', 'switch-l2', 'switch-l3', 'firewall', 'server'].includes(d.type)) {
        const h = d.type === 'server' ? 2 : 1;
        slots.push({ unit: u, label: `${d.name} (${d.model})`, heightU: h, deviceType: d.type, ports: d.switchConfig?.portCount });
        u += h;
      }
    }
  }
  if (cctvTopo) {
    for (const d of cctvTopo.devices) {
      if (['nvr', 'dvr', 'hybrid-dvr', 'poe-switch', 'ethernet-switch', 'cctv-router'].includes(d.type)) {
        slots.push({ unit: u, label: `${d.name} (${d.model})`, heightU: 1, deviceType: d.type, ports: d.switchConfig?.portCount });
        u += 1;
      }
    }
  }
  return slots;
}

export function simulatePortCheck(
  sourceDeviceId: string,
  targetIp: string,
  port: number,
  devices: NetworkDevice[],
  _connections: NetworkConnection[]
): { open: boolean; serviceName: string; detail: string } {
  const serviceMap: Record<number, string> = {
    21: 'FTP',
    22: 'SSH',
    25: 'SMTP',
    53: 'DNS',
    67: 'DHCP',
    80: 'HTTP',
    110: 'POP3',
    123: 'NTP',
    443: 'HTTPS',
    445: 'SMB',
    5432: 'PostgreSQL',
    3306: 'MySQL',
    9100: 'Print (RAW)',
  };
  const serviceName = serviceMap[port] || `TCP/${port}`;
  const src = devices.find((d) => d.id === sourceDeviceId);
  const srcIp = src?.interfaces.find((i) => i.isL3 && i.ipAddress)?.ipAddress || '0.0.0.0';
  const target = devices.find((d) => d.interfaces.some((i) => i.ipAddress === targetIp));

  if (!target || !target.powerOn) {
    return { open: false, serviceName, detail: `No powered host found with IP ${targetIp}.` };
  }

  for (const fw of devices.filter((d) => (d.acls || []).length > 0)) {
    const ids = Array.from(new Set(['', ...fw.interfaces.map((i) => i.id)]));
    for (const id of ids) {
      const evalRes = evaluateAcls(fw, 'in', id, 'TCP', srcIp, targetIp, port);
      if (!evalRes.permitted) {
        return { open: false, serviceName, detail: `Blocked by ACL rule on ${fw.name} (${serviceName} port ${port}).` };
      }
    }
  }

  const s = target.serverServices;
  if (port === 80 && s?.http.enabled) return { open: true, serviceName, detail: `HTTP server active on ${target.name}:80` };
  if (port === 443 && s?.http.httpsEnabled) return { open: true, serviceName, detail: `HTTPS/TLS active on ${target.name}:443` };
  if (port === 21 && s?.ftp.enabled) return { open: true, serviceName, detail: `FTP server active on ${target.name}:21` };
  if (port === 445 && s?.fileShare?.enabled) return { open: true, serviceName, detail: `SMB file sharing active on ${target.name}:445` };
  if (port === 53 && s?.dns.enabled) return { open: true, serviceName, detail: `DNS resolver active on ${target.name}:53` };
  if (port === 25 && s?.email.enabled) return { open: true, serviceName, detail: `SMTP active on ${target.name}:25` };
  if ((port === 5432 || port === 3306) && s?.database?.enabled) {
    return { open: true, serviceName, detail: `Database (${s.database.engine}) listening on ${target.name}:${s.database.port}` };
  }
  if (port === 9100 && target.printerConfig && target.printerConfig.status !== 'offline') {
    return { open: true, serviceName, detail: `Print server ready on ${target.name}:9100` };
  }

  return { open: false, serviceName, detail: `Port ${port} (${serviceName}) is closed or service disabled on ${target.name}.` };
}
