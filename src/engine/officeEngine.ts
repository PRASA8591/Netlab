import { evaluateCctvSystem } from './cctvEngine';
import { createCctvDevice } from '../models/cctvCatalog';
import { createDevice } from '../models/deviceFactory';
import type {
  OfficeCableScheduleRow,
  OfficeEquipmentPlacement,
  OfficeRoom,
  OfficeRoomType,
  VirtualOfficeProject,
} from '../types/itWorld';

export const OFFICE_ROOM_PRESETS: Array<{
  type: OfficeRoomType;
  label: string;
  defaultW: number;
  defaultH: number;
  color: string;
}> = [
  { type: 'reception', label: 'Reception', defaultW: 190, defaultH: 130, color: '#0ea5e9' },
  { type: 'accounts', label: 'Accounts Dept', defaultW: 180, defaultH: 140, color: '#6366f1' },
  { type: 'hr', label: 'HR Dept', defaultW: 170, defaultH: 130, color: '#8b5cf6' },
  { type: 'it', label: 'IT Department', defaultW: 190, defaultH: 140, color: '#06b6d4' },
  { type: 'manager', label: 'Manager Office', defaultW: 150, defaultH: 120, color: '#f59e0b' },
  { type: 'meeting', label: 'Meeting Room', defaultW: 190, defaultH: 140, color: '#10b981' },
  { type: 'server-room', label: 'Server Room', defaultW: 140, defaultH: 120, color: '#ef4444' },
  { type: 'cctv-control', label: 'CCTV Control Room', defaultW: 160, defaultH: 120, color: '#14b8a6' },
  { type: 'warehouse', label: 'Warehouse', defaultW: 260, defaultH: 170, color: '#64748b' },
  { type: 'entrance', label: 'Entrance', defaultW: 140, defaultH: 90, color: '#22c55e' },
  { type: 'parking', label: 'Parking Area', defaultW: 280, defaultH: 130, color: '#475569' },
];

export function createStarterOfficeProject(): VirtualOfficeProject {
  // Real integrated Network devices
  const router = createDevice('router', 100, 90, []);
  router.name = 'Edge-Router';
  router.interfaces[0].ipAddress = '192.168.10.1';
  router.interfaces[0].subnetMask = '255.255.255.0';

  const coreSw = createDevice('switch-l3', 250, 90, [router]);
  coreSw.name = 'Core-SW-L3';
  coreSw.vlans = [
    { id: 10, name: 'Office' },
    { id: 20, name: 'Servers' },
    { id: 50, name: 'CCTV' },
    { id: 99, name: 'Mgmt' },
  ];

  const pcRec = createDevice('pc', 140, 260, [router, coreSw]);
  pcRec.name = 'REC-PC1';
  pcRec.interfaces[0].ipAddress = '192.168.10.20';
  pcRec.interfaces[0].subnetMask = '255.255.255.0';
  pcRec.defaultGateway = '192.168.10.1';
  pcRec.dnsServer = '192.168.10.10';

  const pcAcc = createDevice('pc', 320, 260, [router, coreSw, pcRec]);
  pcAcc.name = 'ACC-PC1';
  pcAcc.interfaces[0].ipAddress = '192.168.10.21';
  pcAcc.interfaces[0].subnetMask = '255.255.255.0';
  pcAcc.defaultGateway = '192.168.10.1';
  pcAcc.dnsServer = '192.168.10.10';

  const srv = createDevice('server', 480, 90, [router, coreSw, pcRec, pcAcc]);
  srv.name = 'Office-SRV1';
  srv.interfaces[0].ipAddress = '192.168.10.10';
  srv.interfaces[0].subnetMask = '255.255.255.0';
  srv.defaultGateway = '192.168.10.1';

  const printer = createDevice('network-printer', 520, 260, [router, coreSw, pcRec, pcAcc, srv]);
  printer.name = 'Office-Printer';
  printer.interfaces[0].ipAddress = '192.168.10.30';
  printer.interfaces[0].subnetMask = '255.255.255.0';
  printer.defaultGateway = '192.168.10.1';

  const ap = createDevice('access-point', 640, 260, [router, coreSw, pcRec, pcAcc, srv, printer]);
  ap.name = 'Office-WiFi-AP';

  const netDevices = [router, coreSw, pcRec, pcAcc, srv, printer, ap];
  const netConns = [
    { id: 'nc1', sourceDeviceId: router.id, sourceInterfaceId: router.interfaces[0].id, targetDeviceId: coreSw.id, targetInterfaceId: coreSw.interfaces[0].id, cableType: 'straight-through' as const },
    { id: 'nc2', sourceDeviceId: coreSw.id, sourceInterfaceId: coreSw.interfaces[1].id, targetDeviceId: srv.id, targetInterfaceId: srv.interfaces[0].id, cableType: 'straight-through' as const },
    { id: 'nc3', sourceDeviceId: coreSw.id, sourceInterfaceId: coreSw.interfaces[2].id, targetDeviceId: pcRec.id, targetInterfaceId: pcRec.interfaces[0].id, cableType: 'straight-through' as const },
    { id: 'nc4', sourceDeviceId: coreSw.id, sourceInterfaceId: coreSw.interfaces[3].id, targetDeviceId: pcAcc.id, targetInterfaceId: pcAcc.interfaces[0].id, cableType: 'straight-through' as const },
    { id: 'nc5', sourceDeviceId: coreSw.id, sourceInterfaceId: coreSw.interfaces[4].id, targetDeviceId: printer.id, targetInterfaceId: printer.interfaces[0].id, cableType: 'straight-through' as const },
    { id: 'nc6', sourceDeviceId: coreSw.id, sourceInterfaceId: coreSw.interfaces[5].id, targetDeviceId: ap.id, targetInterfaceId: ap.interfaces[0].id, cableType: 'straight-through' as const },
  ];

  // Real integrated CCTV devices
  const poeSw = createCctvDevice('poe-switch', 600, 120, []);
  poeSw.name = 'CCTV-PoE-SW';
  const nvr = createCctvDevice('nvr', 600, 260, [poeSw]);
  nvr.name = 'HQ-NVR-16CH';
  nvr.recorderConfig!.ipAddress = '192.168.50.10';
  nvr.recorderConfig!.subnetMask = '255.255.255.0';
  const hdd = createCctvDevice('hdd-storage', 720, 260, [poeSw, nvr]);
  hdd.name = 'HDD-8TB-RAID1';
  hdd.storageConfig!.capacityTb = 8;
  hdd.storageConfig!.formatted = true;
  const mon = createCctvDevice('cctv-monitor', 720, 380, [poeSw, nvr, hdd]);
  mon.name = 'Control-Monitor';
  mon.monitorConfig!.activeRecorderId = nvr.id;

  const camEnt = createCctvDevice('ip-dome', 140, 420, [poeSw, nvr, hdd, mon]);
  camEnt.name = 'CAM-01-Entrance';
  camEnt.cameraConfig!.ipAddress = '192.168.50.101';
  const camAcc = createCctvDevice('ip-dome', 360, 190, [poeSw, nvr, hdd, mon, camEnt]);
  camAcc.name = 'CAM-02-Accounts';
  camAcc.cameraConfig!.ipAddress = '192.168.50.102';
  const camWh = createCctvDevice('ip-bullet', 780, 140, [poeSw, nvr, hdd, mon, camEnt, camAcc]);
  camWh.name = 'CAM-03-Warehouse';
  camWh.cameraConfig!.ipAddress = '192.168.50.103';
  const camPark = createCctvDevice('ptz-camera', 180, 500, [poeSw, nvr, hdd, mon, camEnt, camAcc, camWh]);
  camPark.name = 'CAM-04-Parking-PTZ';
  camPark.cameraConfig!.ipAddress = '192.168.50.104';

  nvr.recorderConfig!.registeredCameraIds = [camEnt.id, camAcc.id, camWh.id, camPark.id];

  const cctvDevices = [poeSw, nvr, hdd, mon, camEnt, camAcc, camWh, camPark];
  const cctvConns = [
    { id: 'cc1', sourceDeviceId: camEnt.id, sourcePortId: camEnt.ports[0].id, targetDeviceId: poeSw.id, targetPortId: poeSw.ports[0].id, cableType: 'ethernet-poe' as const },
    { id: 'cc2', sourceDeviceId: camAcc.id, sourcePortId: camAcc.ports[0].id, targetDeviceId: poeSw.id, targetPortId: poeSw.ports[1].id, cableType: 'ethernet-poe' as const },
    { id: 'cc3', sourceDeviceId: camWh.id, sourcePortId: camWh.ports[0].id, targetDeviceId: poeSw.id, targetPortId: poeSw.ports[2].id, cableType: 'ethernet-poe' as const },
    { id: 'cc4', sourceDeviceId: camPark.id, sourcePortId: camPark.ports[0].id, targetDeviceId: poeSw.id, targetPortId: poeSw.ports[3].id, cableType: 'ethernet-poe' as const },
    { id: 'cc5', sourceDeviceId: poeSw.id, sourcePortId: poeSw.ports[poeSw.ports.length - 1].id, targetDeviceId: nvr.id, targetPortId: nvr.ports[0].id, cableType: 'ethernet' as const },
    { id: 'cc6', sourceDeviceId: hdd.id, sourcePortId: hdd.ports[0].id, targetDeviceId: nvr.id, targetPortId: nvr.ports.find((p) => p.medium === 'sata')?.id || nvr.ports[0].id, cableType: 'sata-storage' as const },
    { id: 'cc7', sourceDeviceId: mon.id, sourcePortId: mon.ports[0].id, targetDeviceId: nvr.id, targetPortId: nvr.ports.find((p) => p.medium === 'hdmi-vga')?.id || nvr.ports[0].id, cableType: 'hdmi-vga' as const },
  ];

  const rooms: OfficeRoom[] = [
    {
      id: 'rm-entrance', name: 'Entrance', roomType: 'entrance', x: 40, y: 310, width: 180, height: 95, color: '#22c55e',
      openings: [{ id: 'op1', kind: 'door', wall: 'bottom', offsetRatio: 0.5, widthPx: 44 }],
    },
    {
      id: 'rm-reception', name: 'Reception', roomType: 'reception', x: 40, y: 170, width: 180, height: 140, color: '#0ea5e9',
      openings: [{ id: 'op2', kind: 'door', wall: 'bottom', offsetRatio: 0.5, widthPx: 40 }, { id: 'op3', kind: 'window', wall: 'left', offsetRatio: 0.5, widthPx: 48 }],
    },
    {
      id: 'rm-accounts', name: 'Accounts Dept', roomType: 'accounts', x: 220, y: 170, width: 200, height: 140, color: '#6366f1',
      openings: [{ id: 'op4', kind: 'door', wall: 'left', offsetRatio: 0.5, widthPx: 36 }],
    },
    {
      id: 'rm-meeting', name: 'Meeting Room', roomType: 'meeting', x: 220, y: 310, width: 200, height: 95, color: '#10b981',
      openings: [{ id: 'op5', kind: 'door', wall: 'top', offsetRatio: 0.5, widthPx: 36 }],
    },
    {
      id: 'rm-server', name: 'Server Room', roomType: 'server-room', x: 420, y: 40, width: 190, height: 130, color: '#ef4444',
      openings: [{ id: 'op6', kind: 'door', wall: 'bottom', offsetRatio: 0.5, widthPx: 34 }],
    },
    {
      id: 'rm-cctv-ctrl', name: 'CCTV Control Room', roomType: 'cctv-control', x: 420, y: 170, width: 190, height: 140, color: '#14b8a6',
      openings: [{ id: 'op7', kind: 'door', wall: 'top', offsetRatio: 0.5, widthPx: 34 }],
    },
    {
      id: 'rm-it', name: 'IT Department', roomType: 'it', x: 40, y: 40, width: 380, height: 130, color: '#06b6d4',
      openings: [{ id: 'op8', kind: 'door', wall: 'right', offsetRatio: 0.5, widthPx: 36 }, { id: 'op9', kind: 'window', wall: 'top', offsetRatio: 0.5, widthPx: 72 }],
    },
    {
      id: 'rm-warehouse', name: 'Warehouse', roomType: 'warehouse', x: 610, y: 40, width: 240, height: 365, color: '#64748b',
      openings: [{ id: 'op10', kind: 'door', wall: 'left', offsetRatio: 0.65, widthPx: 46 }],
    },
    {
      id: 'rm-parking', name: 'Parking Area', roomType: 'parking', x: 40, y: 405, width: 570, height: 125, color: '#475569',
      openings: [],
    },
  ];

  const equipment: OfficeEquipmentPlacement[] = [
    { id: 'eq-r1', kind: 'network', deviceRefId: router.id, label: router.name, deviceType: 'router', roomId: 'rm-server', x: 465, y: 95, vlanId: 99 },
    { id: 'eq-sw1', kind: 'network', deviceRefId: coreSw.id, label: coreSw.name, deviceType: 'switch-l3', roomId: 'rm-server', x: 525, y: 95, vlanId: 99 },
    { id: 'eq-srv1', kind: 'network', deviceRefId: srv.id, label: srv.name, deviceType: 'server', roomId: 'rm-server', x: 575, y: 95, vlanId: 20 },
    { id: 'eq-rec-pc', kind: 'network', deviceRefId: pcRec.id, label: pcRec.name, deviceType: 'pc', roomId: 'rm-reception', x: 130, y: 235, vlanId: 10 },
    { id: 'eq-acc-pc', kind: 'network', deviceRefId: pcAcc.id, label: pcAcc.name, deviceType: 'pc', roomId: 'rm-accounts', x: 315, y: 240, vlanId: 10 },
    { id: 'eq-prt', kind: 'network', deviceRefId: printer.id, label: printer.name, deviceType: 'network-printer', roomId: 'rm-accounts', x: 380, y: 240, vlanId: 10 },
    { id: 'eq-ap', kind: 'network', deviceRefId: ap.id, label: ap.name, deviceType: 'access-point', roomId: 'rm-it', x: 230, y: 105, vlanId: 10 },
    { id: 'eq-poe', kind: 'cctv', deviceRefId: poeSw.id, label: poeSw.name, deviceType: 'poe-switch', roomId: 'rm-server', x: 495, y: 140, vlanId: 50 },
    { id: 'eq-nvr', kind: 'cctv', deviceRefId: nvr.id, label: nvr.name, deviceType: 'nvr', roomId: 'rm-cctv-ctrl', x: 485, y: 230, vlanId: 50 },
    { id: 'eq-hdd', kind: 'cctv', deviceRefId: hdd.id, label: hdd.name, deviceType: 'hdd-storage', roomId: 'rm-cctv-ctrl', x: 545, y: 230, vlanId: 50 },
    { id: 'eq-mon', kind: 'cctv', deviceRefId: mon.id, label: mon.name, deviceType: 'cctv-monitor', roomId: 'rm-cctv-ctrl', x: 515, y: 280, vlanId: 50 },
    { id: 'eq-c1', kind: 'cctv', deviceRefId: camEnt.id, label: camEnt.name, deviceType: 'ip-dome', roomId: 'rm-entrance', x: 65, y: 335, vlanId: 50, cameraAngleDeg: 25, fovDeg: 88, rangeMeters: 9 },
    { id: 'eq-c2', kind: 'cctv', deviceRefId: camAcc.id, label: camAcc.name, deviceType: 'ip-dome', roomId: 'rm-accounts', x: 245, y: 190, vlanId: 50, cameraAngleDeg: 45, fovDeg: 85, rangeMeters: 10 },
    { id: 'eq-c3', kind: 'cctv', deviceRefId: camWh.id, label: camWh.name, deviceType: 'ip-bullet', roomId: 'rm-warehouse', x: 630, y: 70, vlanId: 50, cameraAngleDeg: 68, fovDeg: 72, rangeMeters: 18 },
    { id: 'eq-c4', kind: 'cctv', deviceRefId: camPark.id, label: camPark.name, deviceType: 'ptz-camera', roomId: 'rm-parking', x: 75, y: 465, vlanId: 50, cameraAngleDeg: 5, fovDeg: 95, rangeMeters: 22 },
  ];

  return {
    id: `office_${Date.now().toString(36)}`,
    name: 'PrasaTek HQ Integrated Office',
    description: 'Combined office LAN (VLAN 10/20/99) and IP CCTV (VLAN 50) infrastructure floor plan.',
    storageType: 'local',
    pixelsPerMeter: 20, // 20px = 1 meter
    rooms,
    equipment,
    networkTopology: { devices: netDevices, connections: netConns, groups: [] },
    cctvTopology: { systemMode: 'ip', devices: cctvDevices, connections: cctvConns },
    vlanPlan: [
      { id: 10, name: 'Office Staff', subnet: '192.168.10.0/24', gateway: '192.168.10.1', purpose: 'office' },
      { id: 20, name: 'Servers & Services', subnet: '192.168.20.0/24', gateway: '192.168.20.1', purpose: 'office' },
      { id: 50, name: 'IP CCTV Cameras & NVR', subnet: '192.168.50.0/24', gateway: '192.168.50.1', purpose: 'cctv' },
      { id: 99, name: 'Network Management', subnet: '192.168.99.0/24', gateway: '192.168.99.1', purpose: 'mgmt' },
    ],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

/** Computes realistic estimated cable run length (Manhattan route + 20% service slack) */
export function buildOfficeCableSchedule(project: VirtualOfficeProject): OfficeCableScheduleRow[] {
  const ppm = Math.max(5, project.pixelsPerMeter || 20);
  const eqByRef = new Map<string, OfficeEquipmentPlacement>();
  project.equipment.forEach((eq) => {
    if (eq.deviceRefId) eqByRef.set(eq.deviceRefId, eq);
  });

  const rows: OfficeCableScheduleRow[] = [];
  let idx = 1;

  const calcMeters = (a?: { x: number; y: number }, b?: { x: number; y: number }) => {
    if (!a || !b) return 5;
    const manhattanPx = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    return Math.max(2, Math.round((manhattanPx / ppm) * 1.2 + 3)); // +20% slack + 3m vertical drop
  };

  for (const c of project.networkTopology.connections) {
    const src = project.networkTopology.devices.find((d) => d.id === c.sourceDeviceId);
    const dst = project.networkTopology.devices.find((d) => d.id === c.targetDeviceId);
    if (!src || !dst) continue;
    const srcIf = src.interfaces.find((i) => i.id === c.sourceInterfaceId)?.name || 'eth0';
    const dstIf = dst.interfaces.find((i) => i.id === c.targetInterfaceId)?.name || 'eth0';
    rows.push({
      cableId: `NET-${String(idx).padStart(3, '0')}`,
      sourceName: src.name,
      sourcePort: srcIf,
      destinationName: dst.name,
      destinationPort: dstIf,
      cableType: c.cableType === 'fiber' ? 'OS2 Fiber' : 'Cat6 UTP',
      system: 'Network',
      estimatedLengthMeters: calcMeters(eqByRef.get(src.id) || src, eqByRef.get(dst.id) || dst),
      status: src.powerOn && dst.powerOn ? 'UP' : 'DOWN',
    });
    idx += 1;
  }

  let cIdx = 1;
  for (const c of project.cctvTopology.connections) {
    const src = project.cctvTopology.devices.find((d) => d.id === c.sourceDeviceId);
    const dst = project.cctvTopology.devices.find((d) => d.id === c.targetDeviceId);
    if (!src || !dst) continue;
    const srcP = src.ports.find((p) => p.id === c.sourcePortId)?.name || 'P1';
    const dstP = dst.ports.find((p) => p.id === c.targetPortId)?.name || 'P1';
    rows.push({
      cableId: `CCTV-${String(cIdx).padStart(3, '0')}`,
      sourceName: src.name,
      sourcePort: srcP,
      destinationName: dst.name,
      destinationPort: dstP,
      cableType:
        c.cableType === 'bnc'
          ? 'RG59+2C Coax'
          : c.cableType === 'hdmi-vga'
          ? 'HDMI'
          : c.cableType === 'sata-storage'
          ? 'SATA Internal'
          : 'Cat6 PoE',
      system: 'CCTV',
      estimatedLengthMeters: c.cableType === 'sata-storage' ? 0.5 : calcMeters(eqByRef.get(src.id) || src, eqByRef.get(dst.id) || dst),
      status: src.powerOn && dst.powerOn ? 'UP' : 'DOWN',
    });
    cIdx += 1;
  }

  return rows;
}

export function computeOfficePoeSummary(project: VirtualOfficeProject) {
  const diag = evaluateCctvSystem(project.cctvTopology);
  const switches = Object.entries(diag.switchPoeUsage).map(([swId, usage]) => {
    const sw = project.cctvTopology.devices.find((d) => d.id === swId);
    return {
      switchId: swId,
      switchName: sw?.name || swId,
      usedWatts: usage.usedWatts,
      budgetWatts: usage.budgetWatts,
      availableWatts: usage.availableWatts,
      overloaded: usage.overloaded,
      headroomPct: usage.budgetWatts > 0 ? Math.round((usage.availableWatts / usage.budgetWatts) * 100) : 0,
    };
  });
  return {
    switches,
    totalOnline: diag.onlineCount,
    totalRecording: diag.recordingCount,
    totalCameras: diag.totalCameras,
    anyOverloaded: switches.some((s) => s.overloaded),
  };
}

/** SVG wedge path helper for visual camera coverage cone on floor plan */
export function buildCameraFovPath(
  cx: number,
  cy: number,
  angleDeg: number,
  fovDeg: number,
  radiusPx: number
): string {
  const half = Math.max(10, Math.min(80, fovDeg / 2));
  const a1 = ((angleDeg - half) * Math.PI) / 180;
  const a2 = ((angleDeg + half) * Math.PI) / 180;
  const x1 = cx + Math.cos(a1) * radiusPx;
  const y1 = cy + Math.sin(a1) * radiusPx;
  const x2 = cx + Math.cos(a2) * radiusPx;
  const y2 = cy + Math.sin(a2) * radiusPx;
  const largeArc = fovDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${radiusPx} ${radiusPx} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
}
