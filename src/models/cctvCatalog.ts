import type { BilingualText } from '../types/academy';
import type {
  CctvCableType,
  CctvCategory,
  CctvConnection,
  CctvDevice,
  CctvDeviceType,
  CctvPort,
  CctvSystemMode,
  CctvTopologyState,
} from '../types/cctv';

export interface CctvCatalogItem {
  type: CctvDeviceType;
  category: CctvCategory;
  name: string;
  model: string;
  defaultPrefix: string;
  description: BilingualText;
}

export const CCTV_CATEGORIES: Array<{
  id: CctvCategory;
  label: BilingualText;
}> = [
  { id: 'cameras', label: { en: 'Cameras', si: 'කැමරා' } },
  { id: 'recorders', label: { en: 'Recorders (DVR / NVR)', si: 'රෙකෝඩර (DVR / NVR)' } },
  { id: 'network', label: { en: 'PoE & Network', si: 'PoE සහ ජාල උපාංග' } },
  { id: 'display', label: { en: 'Displays & Monitoring', si: 'දර්ශක තිර' } },
  { id: 'storage', label: { en: 'Storage Media', si: 'ගබඩා මාධ්‍ය' } },
];

export const CCTV_CATALOG: CctvCatalogItem[] = [
  // Cameras
  {
    type: 'analog-bullet',
    category: 'cameras',
    name: 'Analog Bullet Camera',
    model: 'PT-CAM-AB1080',
    defaultPrefix: 'CAM-AB',
    description: {
      en: 'Weatherproof BNC coaxial bullet camera (requires 12V adapter + DVR)',
      si: 'BNC Coaxial රැහැන් භාවිතා කරන Analog Bullet කැමරාව (12V බලය + DVR අවශ්‍ය වේ)',
    },
  },
  {
    type: 'analog-dome',
    category: 'cameras',
    name: 'Analog Dome Camera',
    model: 'PT-CAM-AD1080',
    defaultPrefix: 'CAM-AD',
    description: {
      en: 'Indoor ceiling BNC dome camera for retail, office & lobby zones',
      si: 'කාර්යාල සහ ගෘහස්ථ සිවිලිම් සඳහා Analog Dome කැමරාව',
    },
  },
  {
    type: 'ip-bullet',
    category: 'cameras',
    name: 'IP Bullet Camera',
    model: 'PT-IP-B4MP',
    defaultPrefix: 'CAM-IPB',
    description: {
      en: '4MP PoE outdoor IP camera (single Cat6 Ethernet carries video + PoE)',
      si: 'Cat6 PoE හරහා දත්ත සහ විදුලි බලය ගෙනයන 4MP IP Bullet කැමරාව',
    },
  },
  {
    type: 'ip-dome',
    category: 'cameras',
    name: 'IP Dome Camera',
    model: 'PT-IP-D4MP',
    defaultPrefix: 'CAM-IPD',
    description: {
      en: 'Vandal-resistant 4MP PoE IP dome camera with night vision',
      si: 'රාත්‍රී දර්ශනය සහිත 4MP PoE IP Dome කැමරාව',
    },
  },
  {
    type: 'ptz-camera',
    category: 'cameras',
    name: 'PTZ Camera',
    model: 'PT-PTZ-25X',
    defaultPrefix: 'CAM-PTZ',
    description: {
      en: 'High-power Pan-Tilt-Zoom motorized IP camera (24W PoE+ draw)',
      si: 'කැරකැවිය හැකි හා විශාලනය කළ හැකි PTZ IP කැමරාව (24W PoE+)',
    },
  },
  {
    type: 'indoor-camera',
    category: 'cameras',
    name: 'Indoor Camera',
    model: 'PT-IND-2K',
    defaultPrefix: 'CAM-IND',
    description: {
      en: 'Compact indoor IP PoE camera for corridors, reception & classrooms',
      si: 'ගෘහස්ථ කොරිඩෝ සහ පන්ති කාමර සඳහා කුඩා IP කැමරාව',
    },
  },
  {
    type: 'outdoor-camera',
    category: 'cameras',
    name: 'Outdoor Camera',
    model: 'PT-OUT-4K',
    defaultPrefix: 'CAM-OUT',
    description: {
      en: 'IP67 heavy-duty 4K perimeter camera with long-range IR illumination',
      si: 'එළිමහන් ආරක්ෂාව සඳහා IP67 4K ශක්තිමත් IP කැමරාව',
    },
  },

  // Recorders
  {
    type: 'dvr',
    category: 'recorders',
    name: 'DVR Recorder',
    model: 'PT-DVR-8CH',
    defaultPrefix: 'DVR',
    description: {
      en: '8-Channel Analog BNC Digital Video Recorder with HDMI & SATA storage',
      si: 'BNC කැමරා සම්බන්ධ කරන නාලිකා 8ක Analog DVR රෙකෝඩරය',
    },
  },
  {
    type: 'nvr',
    category: 'recorders',
    name: 'NVR Recorder',
    model: 'PT-NVR-16POE',
    defaultPrefix: 'NVR',
    description: {
      en: 'Network Video Recorder with LAN uplink + built-in 4 PoE ports (65W budget)',
      si: 'IP කැමරා සඳහා LAN හා PoE පෝට් සහිත Network Video Recorder (NVR)',
    },
  },
  {
    type: 'hybrid-dvr',
    category: 'recorders',
    name: 'Hybrid DVR (XVR)',
    model: 'PT-XVR-HYBRID',
    defaultPrefix: 'XVR',
    description: {
      en: 'Supports both Analog BNC coaxial cameras and Network IP cameras together',
      si: 'Analog BNC සහ IP කැමරා දෙවර්ගයම එකවර සම්බන්ධ කළ හැකි Hybrid XVR රෙකෝඩරය',
    },
  },

  // Network
  {
    type: 'poe-switch',
    category: 'network',
    name: 'PoE Switch',
    model: 'PT-SW-POE8',
    defaultPrefix: 'POE-SW',
    description: {
      en: '8-Port PoE+ Switch (60W total budget) + 2 Uplink ports to NVR/Router',
      si: 'IP කැමරාවලට දත්ත සහ විදුලි බලය සපයන PoE Switch (60W බල සීමාව)',
    },
  },
  {
    type: 'ethernet-switch',
    category: 'network',
    name: 'Ethernet Switch',
    model: 'PT-SW-L2-CCTV',
    defaultPrefix: 'ETH-SW',
    description: {
      en: 'Standard Gigabit Ethernet Switch (data only, cameras need 12V adapters)',
      si: 'දත්ත පමණක් ගෙනයන Gigabit Switch (කැමරාවලට 12V බලය අවශ්‍ය වේ)',
    },
  },
  {
    type: 'cctv-router',
    category: 'network',
    name: 'CCTV Router',
    model: 'PT-RTR-CCTV',
    defaultPrefix: 'CCTV-RTR',
    description: {
      en: 'Gateway router providing IP subnet routing, DHCP & remote viewing uplink',
      si: 'IP ජාලය, Gateway සහ දුරස්ථ නැරඹුම් සම්බන්ධතාවය සපයන රවුටරය',
    },
  },

  // Display
  {
    type: 'cctv-monitor',
    category: 'display',
    name: 'CCTV Monitor',
    model: 'PT-MON-24FHD',
    defaultPrefix: 'MON',
    description: {
      en: '24/7 Surveillance Display connected to DVR/NVR via HDMI/VGA',
      si: 'DVR/NVR වෙතින් සජීවී දර්ශන පෙන්වන HDMI/VGA ආරක්ෂක මොනිටරය',
    },
  },

  // Storage
  {
    type: 'hdd-storage',
    category: 'storage',
    name: 'Surveillance HDD',
    model: 'PT-HDD-4TB',
    defaultPrefix: 'HDD',
    description: {
      en: '4TB Surveillance-grade SATA Hard Drive (must connect via SATA & format)',
      si: 'පටිගත කිරීම් ගබඩා කරන 4TB SATA දෘඪ තැටිය (SATA සබැඳි හා Format අවශ්‍යයි)',
    },
  },
];

export const CCTV_CABLE_TYPES: Array<{
  id: CctvCableType;
  label: BilingualText;
  color: string;
  dashed?: boolean;
  hint: BilingualText;
}> = [
  {
    id: 'bnc',
    label: { en: 'BNC Coaxial Cable', si: 'BNC Coaxial රැහැන' },
    color: '#F59E0B',
    hint: {
      en: 'Carries analog video from Analog Camera BNC out to DVR / Hybrid DVR BNC in.',
      si: 'Analog කැමරා වලින් DVR/XVR වෙත වීඩියෝ සංඥා ගෙනයයි.',
    },
  },
  {
    id: 'ethernet-poe',
    label: { en: 'Cat6 Ethernet (PoE)', si: 'Cat6 Ethernet (PoE)' },
    color: '#06B6D4',
    hint: {
      en: 'Carries IP video data AND PoE electrical power on one Cat6 cable.',
      si: 'එක් Cat6 රැහැනකින් IP වීඩියෝ දත්ත සහ PoE විදුලි බලය දෙකම ගෙනයයි.',
    },
  },
  {
    id: 'ethernet',
    label: { en: 'Cat6 Ethernet (Data)', si: 'Cat6 Ethernet (දත්ත පමණයි)' },
    color: '#10B981',
    hint: {
      en: 'Standard Gigabit Ethernet link between switches, routers, and NVR uplink.',
      si: 'Switch, Router සහ NVR අතර සාමාන්‍ය ජාල දත්ත රැහැන.',
    },
  },
  {
    id: 'hdmi-vga',
    label: { en: 'HDMI / VGA Cable', si: 'HDMI / VGA රැහැන' },
    color: '#A855F7',
    hint: {
      en: 'Connects DVR / NVR / Hybrid DVR video output to CCTV Monitor.',
      si: 'DVR/NVR සිට CCTV මොනිටරයට වීඩියෝ ප්‍රතිදානය සම්බන්ධ කරයි.',
    },
  },
  {
    id: 'sata-storage',
    label: { en: 'SATA Storage Link', si: 'SATA ගබඩා රැහැන' },
    color: '#F97316',
    hint: {
      en: 'Connects Surveillance Hard Drive (HDD) to DVR / NVR SATA storage bay.',
      si: 'දෘඪ තැටිය (HDD) DVR/NVR රෙකෝඩරයේ SATA තොටට සම්බන්ධ කරයි.',
    },
  },
];

let cctvCounter = 1;
export function generateCctvId(prefix: string): string {
  cctvCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${cctvCounter.toString(36)}`;
}

function makePort(
  id: string,
  name: string,
  medium: CctvPort['medium'],
  poeCapable = false,
  poeBudgetWatts?: number
): CctvPort {
  return { id, name, medium, poeCapable, poeBudgetWatts, adminUp: true };
}

function nextCameraIp(existing: CctvDevice[]): string {
  const used = new Set(
    existing
      .map((d) => d.cameraConfig?.ipAddress || d.recorderConfig?.ipAddress || d.routerConfig?.lanIp)
      .filter(Boolean)
  );
  for (let host = 101; host <= 240; host++) {
    const candidate = `192.168.1.${host}`;
    if (!used.has(candidate)) return candidate;
  }
  return '192.168.1.250';
}

export function getCctvCatalogItem(type: CctvDeviceType): CctvCatalogItem {
  return CCTV_CATALOG.find((item) => item.type === type) || CCTV_CATALOG[0];
}

export function createCctvDevice(
  type: CctvDeviceType,
  x: number,
  y: number,
  existingDevices: CctvDevice[] = []
): CctvDevice {
  const item = getCctvCatalogItem(type);
  const count = existingDevices.filter((d) => d.type === type).length + 1;
  const name = `${item.defaultPrefix}-${count}`;

  const base: CctvDevice = {
    id: generateCctvId('cctvdev'),
    type,
    category: item.category,
    name,
    model: item.model,
    x,
    y,
    powerOn: true,
    ports: [],
  };

  if (type === 'analog-bullet' || type === 'analog-dome') {
    base.ports = [makePort(generateCctvId('port'), 'BNC-Out', 'bnc')];
    base.cameraConfig = {
      signalType: 'analog',
      resolution: '1080p',
      fps: 25,
      recordingEnabled: true,
      motionDetection: true,
      poeDrawWatts: 0,
      localPowerAdapter: true,
      ipAddress: '',
      subnetMask: '',
      defaultGateway: '',
      scenePreset: type === 'analog-bullet' ? 'entrance' : 'lobby',
      nightVision: true,
    };
    return base;
  }

  if (
    type === 'ip-bullet' ||
    type === 'ip-dome' ||
    type === 'ptz-camera' ||
    type === 'indoor-camera' ||
    type === 'outdoor-camera'
  ) {
    const draw =
      type === 'ptz-camera' ? 24 : type === 'outdoor-camera' ? 14 : 9;
    const preset: NonNullable<CctvDevice['cameraConfig']>['scenePreset'] =
      type === 'ptz-camera'
        ? 'perimeter'
        : type === 'outdoor-camera'
        ? 'parking'
        : type === 'indoor-camera'
        ? 'corridor'
        : type === 'ip-dome'
        ? 'lobby'
        : 'entrance';

    base.ports = [makePort(generateCctvId('port'), 'RJ45-PoE', 'ethernet-poe', true)];
    base.cameraConfig = {
      signalType: 'ip',
      resolution: type === 'outdoor-camera' ? '4K' : '4MP',
      fps: 25,
      recordingEnabled: true,
      motionDetection: true,
      poeDrawWatts: draw,
      localPowerAdapter: false,
      ipAddress: nextCameraIp(existingDevices),
      subnetMask: '255.255.255.0',
      defaultGateway: '192.168.1.1',
      scenePreset: preset,
      ptzPanDeg: type === 'ptz-camera' ? 0 : undefined,
      ptzZoom: type === 'ptz-camera' ? 1 : undefined,
      nightVision: true,
    };
    return base;
  }

  if (type === 'dvr') {
    base.ports = [
      ...Array.from({ length: 8 }, (_, idx) =>
        makePort(generateCctvId('port'), `BNC-${idx + 1}`, 'bnc')
      ),
      makePort(generateCctvId('port'), 'HDMI-Out', 'hdmi-vga'),
      makePort(generateCctvId('port'), 'SATA-1', 'sata'),
      makePort(generateCctvId('port'), 'LAN-1', 'ethernet'),
    ];
    base.recorderConfig = {
      recorderType: 'dvr',
      channels: 8,
      registeredCameraIds: [],
      ipAddress: '192.168.1.10',
      subnetMask: '255.255.255.0',
      defaultGateway: '192.168.1.1',
      builtInHddTb: 0,
      hddFormatted: false,
      recordingSchedule: 'continuous',
      poeBudgetWatts: 0,
    };
    return base;
  }

  if (type === 'nvr') {
    base.ports = [
      makePort(generateCctvId('port'), 'LAN-Uplink', 'ethernet'),
      ...Array.from({ length: 4 }, (_, idx) =>
        makePort(generateCctvId('port'), `PoE-${idx + 1}`, 'ethernet-poe', true, 25)
      ),
      makePort(generateCctvId('port'), 'HDMI-Out', 'hdmi-vga'),
      makePort(generateCctvId('port'), 'SATA-1', 'sata'),
    ];
    base.recorderConfig = {
      recorderType: 'nvr',
      channels: 16,
      registeredCameraIds: [],
      ipAddress: '192.168.1.10',
      subnetMask: '255.255.255.0',
      defaultGateway: '192.168.1.1',
      builtInHddTb: 0,
      hddFormatted: false,
      recordingSchedule: 'continuous',
      poeBudgetWatts: 65,
    };
    return base;
  }

  if (type === 'hybrid-dvr') {
    base.ports = [
      ...Array.from({ length: 4 }, (_, idx) =>
        makePort(generateCctvId('port'), `BNC-${idx + 1}`, 'bnc')
      ),
      makePort(generateCctvId('port'), 'LAN-IP', 'ethernet'),
      makePort(generateCctvId('port'), 'HDMI-Out', 'hdmi-vga'),
      makePort(generateCctvId('port'), 'SATA-1', 'sata'),
    ];
    base.recorderConfig = {
      recorderType: 'hybrid',
      channels: 8,
      registeredCameraIds: [],
      ipAddress: '192.168.1.10',
      subnetMask: '255.255.255.0',
      defaultGateway: '192.168.1.1',
      builtInHddTb: 0,
      hddFormatted: false,
      recordingSchedule: 'continuous',
      poeBudgetWatts: 0,
    };
    return base;
  }

  if (type === 'poe-switch') {
    base.ports = [
      ...Array.from({ length: 8 }, (_, idx) => ({
        ...makePort(generateCctvId('port'), `PoE-${idx + 1}`, 'ethernet-poe', true, 30),
        poeEnabled: true,
        speedMbps: 1000 as const,
        duplex: 'auto' as const,
        vlanId: 1,
      })),
      {
        ...makePort(generateCctvId('port'), 'Uplink-1', 'ethernet', false),
        poeEnabled: false,
        speedMbps: 1000 as const,
        duplex: 'full' as const,
        vlanId: 1,
      },
      {
        ...makePort(generateCctvId('port'), 'Uplink-2', 'ethernet', false),
        poeEnabled: false,
        speedMbps: 1000 as const,
        duplex: 'full' as const,
        vlanId: 1,
      },
    ];
    base.switchConfig = {
      isPoe: true,
      poeEnabled: true,
      poeBudgetWatts: 120,
      portCount: 8,
      uplinkCount: 2,
      vlanSupport: true,
    };
    return base;
  }

  if (type === 'ethernet-switch') {
    base.ports = Array.from({ length: 8 }, (_, idx) => ({
      ...makePort(generateCctvId('port'), `Gi0/${idx + 1}`, 'ethernet', false),
      poeEnabled: false,
      speedMbps: 1000 as const,
      duplex: 'auto' as const,
      vlanId: 1,
    }));
    base.switchConfig = {
      isPoe: false,
      poeEnabled: false,
      poeBudgetWatts: 0,
      portCount: 8,
      uplinkCount: 0,
      vlanSupport: true,
    };
    return base;
  }

  if (type === 'cctv-router') {
    base.ports = [
      makePort(generateCctvId('port'), 'LAN-1', 'ethernet'),
      makePort(generateCctvId('port'), 'LAN-2', 'ethernet'),
      makePort(generateCctvId('port'), 'WAN-Uplink', 'ethernet'),
    ];
    base.routerConfig = {
      lanIp: '192.168.1.1',
      subnetMask: '255.255.255.0',
      dhcpEnabled: true,
      remoteViewEnabled: true,
    };
    return base;
  }

  if (type === 'cctv-monitor') {
    base.ports = [makePort(generateCctvId('port'), 'HDMI-In', 'hdmi-vga')];
    base.monitorConfig = {
      layout: 4,
    };
    return base;
  }

  // hdd-storage
  base.ports = [makePort(generateCctvId('port'), 'SATA-Data', 'sata')];
  base.storageConfig = {
    capacityTb: 4,
    formatted: false,
    raidMode: 'single',
    health: 'healthy',
  };
  return base;
}

export interface CctvStarterTemplate {
  id: CctvSystemMode;
  name: BilingualText;
  description: BilingualText;
  build: () => CctvTopologyState;
}

function linkPorts(
  src: CctvDevice,
  srcMediums: CctvPort['medium'][],
  dst: CctvDevice,
  dstMediums: CctvPort['medium'][],
  cableType: CctvCableType,
  usedPorts: Set<string>
): CctvConnection | null {
  const sPort = src.ports.find(
    (p) => srcMediums.includes(p.medium) && !usedPorts.has(p.id)
  );
  const dPort = dst.ports.find(
    (p) => dstMediums.includes(p.medium) && !usedPorts.has(p.id)
  );
  if (!sPort || !dPort) return null;
  usedPorts.add(sPort.id);
  usedPorts.add(dPort.id);
  return {
    id: generateCctvId('cblink'),
    sourceDeviceId: src.id,
    sourcePortId: sPort.id,
    targetDeviceId: dst.id,
    targetPortId: dPort.id,
    cableType,
  };
}

export const CCTV_TEMPLATES: CctvStarterTemplate[] = [
  {
    id: 'analog',
    name: {
      en: 'Mode 1: Analog CCTV System (BNC + DVR)',
      si: 'ක්‍රමය 1: Analog CCTV පද්ධතිය (BNC + DVR)',
    },
    description: {
      en: 'Analog Bullet & Dome cameras wired via BNC coaxial cables directly to an 8-CH DVR, Surveillance HDD, and CCTV Monitor.',
      si: 'Analog Bullet සහ Dome කැමරා BNC රැහැන් හරහා DVR, SATA දෘඪ තැටිය සහ මොනිටරයට සම්බන්ධ කළ සම්පූර්ණ පද්ධතිය.',
    },
    build: () => {
      const devices: CctvDevice[] = [];
      const cam1 = createCctvDevice('analog-bullet', 120, 120, devices);
      cam1.name = 'CAM-Gate';
      devices.push(cam1);

      const cam2 = createCctvDevice('analog-dome', 120, 300, devices);
      cam2.name = 'CAM-Lobby';
      devices.push(cam2);

      const dvr = createCctvDevice('dvr', 430, 200, devices);
      dvr.name = 'DVR-Main';
      dvr.recorderConfig!.registeredCameraIds = [cam1.id, cam2.id];
      devices.push(dvr);

      const hdd = createCctvDevice('hdd-storage', 430, 380, devices);
      hdd.name = 'HDD-4TB';
      hdd.storageConfig!.formatted = true;
      devices.push(hdd);

      const mon = createCctvDevice('cctv-monitor', 720, 200, devices);
      mon.name = 'MON-Control';
      mon.monitorConfig!.activeRecorderId = dvr.id;
      devices.push(mon);

      const used = new Set<string>();
      const connections = [
        linkPorts(cam1, ['bnc'], dvr, ['bnc'], 'bnc', used),
        linkPorts(cam2, ['bnc'], dvr, ['bnc'], 'bnc', used),
        linkPorts(hdd, ['sata'], dvr, ['sata'], 'sata-storage', used),
        linkPorts(dvr, ['hdmi-vga'], mon, ['hdmi-vga'], 'hdmi-vga', used),
      ].filter(Boolean) as CctvConnection[];

      return { systemMode: 'analog', devices, connections };
    },
  },
  {
    id: 'ip',
    name: {
      en: 'Mode 2: IP CCTV System (PoE Switch + NVR)',
      si: 'ක්‍රමය 2: IP CCTV පද්ධතිය (PoE Switch + NVR)',
    },
    description: {
      en: 'IP Bullet, Dome & PTZ cameras powered by a PoE Switch, linked to a 16-CH NVR, CCTV Router, HDD, and Monitor.',
      si: 'IP කැමරා PoE Switch එකක් හරහා NVR, CCTV Router, දෘඪ තැටිය සහ මොනිටරයට සම්බන්ධ කළ නවීන IP CCTV සැකැස්ම.',
    },
    build: () => {
      const devices: CctvDevice[] = [];
      const cam1 = createCctvDevice('ip-bullet', 100, 100, devices);
      cam1.name = 'IP-FrontGate';
      cam1.cameraConfig!.ipAddress = '192.168.1.101';
      devices.push(cam1);

      const cam2 = createCctvDevice('ip-dome', 100, 230, devices);
      cam2.name = 'IP-Reception';
      cam2.cameraConfig!.ipAddress = '192.168.1.102';
      devices.push(cam2);

      const cam3 = createCctvDevice('ptz-camera', 100, 360, devices);
      cam3.name = 'PTZ-Yard';
      cam3.cameraConfig!.ipAddress = '192.168.1.103';
      devices.push(cam3);

      const poeSw = createCctvDevice('poe-switch', 340, 230, devices);
      poeSw.name = 'POE-SW-Core';
      devices.push(poeSw);

      const rtr = createCctvDevice('cctv-router', 340, 70, devices);
      rtr.name = 'CCTV-GW';
      devices.push(rtr);

      const nvr = createCctvDevice('nvr', 600, 230, devices);
      nvr.name = 'NVR-Main';
      nvr.recorderConfig!.ipAddress = '192.168.1.10';
      nvr.recorderConfig!.registeredCameraIds = [cam1.id, cam2.id, cam3.id];
      devices.push(nvr);

      const hdd = createCctvDevice('hdd-storage', 600, 390, devices);
      hdd.name = 'HDD-4TB';
      hdd.storageConfig!.formatted = true;
      devices.push(hdd);

      const mon = createCctvDevice('cctv-monitor', 830, 230, devices);
      mon.name = 'MON-Security';
      mon.monitorConfig!.activeRecorderId = nvr.id;
      devices.push(mon);

      const used = new Set<string>();
      const connections = [
        linkPorts(cam1, ['ethernet-poe'], poeSw, ['ethernet-poe'], 'ethernet-poe', used),
        linkPorts(cam2, ['ethernet-poe'], poeSw, ['ethernet-poe'], 'ethernet-poe', used),
        linkPorts(cam3, ['ethernet-poe'], poeSw, ['ethernet-poe'], 'ethernet-poe', used),
        linkPorts(poeSw, ['ethernet'], nvr, ['ethernet'], 'ethernet', used),
        linkPorts(poeSw, ['ethernet'], rtr, ['ethernet'], 'ethernet', used),
        linkPorts(hdd, ['sata'], nvr, ['sata'], 'sata-storage', used),
        linkPorts(nvr, ['hdmi-vga'], mon, ['hdmi-vga'], 'hdmi-vga', used),
      ].filter(Boolean) as CctvConnection[];

      return { systemMode: 'ip', devices, connections };
    },
  },
  {
    id: 'direct-poe',
    name: {
      en: 'Mode 3: Direct PoE NVR Setup',
      si: 'ක්‍රමය 3: සෘජු PoE NVR පද්ධතිය',
    },
    description: {
      en: 'Plug-and-play IP cameras plugged directly into the built-in PoE ports of the NVR with Monitor and SATA HDD.',
      si: 'වෙනම Switch එකක් නොමැතිව IP කැමරා සෘජුවම NVR හි ඇති PoE පෝට් වලට සම්බන්ධ කරන සැකැස්ම.',
    },
    build: () => {
      const devices: CctvDevice[] = [];
      const cam1 = createCctvDevice('outdoor-camera', 130, 120, devices);
      cam1.name = 'OUT-Parking';
      cam1.cameraConfig!.ipAddress = '192.168.1.101';
      devices.push(cam1);

      const cam2 = createCctvDevice('indoor-camera', 130, 300, devices);
      cam2.name = 'IND-Hallway';
      cam2.cameraConfig!.ipAddress = '192.168.1.102';
      devices.push(cam2);

      const nvr = createCctvDevice('nvr', 440, 210, devices);
      nvr.name = 'NVR-PoE';
      nvr.recorderConfig!.registeredCameraIds = [cam1.id, cam2.id];
      devices.push(nvr);

      const hdd = createCctvDevice('hdd-storage', 440, 390, devices);
      hdd.name = 'HDD-4TB';
      hdd.storageConfig!.formatted = true;
      devices.push(hdd);

      const mon = createCctvDevice('cctv-monitor', 720, 210, devices);
      mon.name = 'MON-Desk';
      mon.monitorConfig!.activeRecorderId = nvr.id;
      devices.push(mon);

      const used = new Set<string>();
      const connections = [
        linkPorts(cam1, ['ethernet-poe'], nvr, ['ethernet-poe'], 'ethernet-poe', used),
        linkPorts(cam2, ['ethernet-poe'], nvr, ['ethernet-poe'], 'ethernet-poe', used),
        linkPorts(hdd, ['sata'], nvr, ['sata'], 'sata-storage', used),
        linkPorts(nvr, ['hdmi-vga'], mon, ['hdmi-vga'], 'hdmi-vga', used),
      ].filter(Boolean) as CctvConnection[];

      return { systemMode: 'direct-poe', devices, connections };
    },
  },
  {
    id: 'hybrid',
    name: {
      en: 'Mode 4: Hybrid DVR (Analog + IP Together)',
      si: 'ක්‍රමය 4: Hybrid DVR පද්ධතිය (Analog + IP එකට)',
    },
    description: {
      en: 'Combines legacy Analog BNC cameras directly on Hybrid DVR with modern IP cameras through a PoE Switch.',
      si: 'පැරණි Analog BNC කැමරා සහ නවීන PoE IP කැමරා දෙවර්ගයම එකම Hybrid DVR රෙකෝඩරයක් යටතේ ක්‍රියාත්මක කිරීම.',
    },
    build: () => {
      const devices: CctvDevice[] = [];
      const aCam = createCctvDevice('analog-bullet', 120, 120, devices);
      aCam.name = 'BNC-Gate';
      devices.push(aCam);

      const ipCam = createCctvDevice('ip-dome', 120, 320, devices);
      ipCam.name = 'IP-Cashier';
      ipCam.cameraConfig!.ipAddress = '192.168.1.105';
      devices.push(ipCam);

      const poeSw = createCctvDevice('poe-switch', 340, 320, devices);
      poeSw.name = 'POE-SW-1';
      devices.push(poeSw);

      const xvr = createCctvDevice('hybrid-dvr', 580, 210, devices);
      xvr.name = 'XVR-Hybrid';
      xvr.recorderConfig!.ipAddress = '192.168.1.10';
      xvr.recorderConfig!.registeredCameraIds = [aCam.id, ipCam.id];
      devices.push(xvr);

      const hdd = createCctvDevice('hdd-storage', 580, 390, devices);
      hdd.name = 'HDD-4TB';
      hdd.storageConfig!.formatted = true;
      devices.push(hdd);

      const mon = createCctvDevice('cctv-monitor', 820, 210, devices);
      mon.name = 'MON-Master';
      mon.monitorConfig!.activeRecorderId = xvr.id;
      devices.push(mon);

      const used = new Set<string>();
      const connections = [
        linkPorts(aCam, ['bnc'], xvr, ['bnc'], 'bnc', used),
        linkPorts(ipCam, ['ethernet-poe'], poeSw, ['ethernet-poe'], 'ethernet-poe', used),
        linkPorts(poeSw, ['ethernet'], xvr, ['ethernet'], 'ethernet', used),
        linkPorts(hdd, ['sata'], xvr, ['sata'], 'sata-storage', used),
        linkPorts(xvr, ['hdmi-vga'], mon, ['hdmi-vga'], 'hdmi-vga', used),
      ].filter(Boolean) as CctvConnection[];

      return { systemMode: 'hybrid', devices, connections };
    },
  },
];
