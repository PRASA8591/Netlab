export type CctvCategory = 'cameras' | 'recorders' | 'network' | 'display' | 'storage';

export type CctvDeviceType =
  | 'analog-bullet'
  | 'analog-dome'
  | 'ip-bullet'
  | 'ip-dome'
  | 'ptz-camera'
  | 'indoor-camera'
  | 'outdoor-camera'
  | 'dvr'
  | 'nvr'
  | 'hybrid-dvr'
  | 'poe-switch'
  | 'ethernet-switch'
  | 'cctv-router'
  | 'cctv-monitor'
  | 'hdd-storage';

export type CctvCableType =
  | 'bnc'
  | 'ethernet-poe'
  | 'ethernet'
  | 'hdmi-vga'
  | 'sata-storage';

export type CctvPortMedium = 'bnc' | 'ethernet-poe' | 'ethernet' | 'hdmi-vga' | 'sata';

export type CctvSystemMode = 'analog' | 'ip' | 'direct-poe' | 'hybrid';

export interface CctvPort {
  id: string;
  name: string;
  medium: CctvPortMedium;
  poeCapable?: boolean;
  poeEnabled?: boolean;
  poeBudgetWatts?: number;
  speedMbps?: 10 | 100 | 1000 | 10000;
  duplex?: 'auto' | 'full' | 'half';
  vlanId?: number;
  adminUp: boolean;
}

export interface CctvCameraConfig {
  signalType: 'analog' | 'ip';
  resolution: '720p' | '1080p' | '4MP' | '4K';
  fps: 15 | 25 | 30;
  codec?: 'H.264' | 'H.265';
  bitrateKbps?: number;
  recordingEnabled: boolean;
  motionDetection: boolean;
  poeDrawWatts: number;
  localPowerAdapter: boolean;
  ipAddress: string;
  subnetMask: string;
  defaultGateway: string;
  username?: string;
  group?: string;
  fovDeg?: number;
  viewAngleDeg?: number;
  viewDistanceM?: number;
  scenePreset: 'entrance' | 'parking' | 'lobby' | 'warehouse' | 'corridor' | 'perimeter';
  ptzPanDeg?: number;
  ptzZoom?: number;
  nightVision?: boolean;
}

export interface CctvRecorderConfig {
  recorderType: 'dvr' | 'nvr' | 'hybrid';
  channels: number;
  registeredCameraIds: string[];
  ipAddress: string;
  subnetMask: string;
  defaultGateway: string;
  builtInHddTb: number;
  hddFormatted: boolean;
  recordingSchedule: 'continuous' | 'motion' | 'paused';
  poeBudgetWatts: number;
}

export interface CctvSwitchConfig {
  isPoe: boolean;
  poeEnabled?: boolean;
  poeBudgetWatts: number;
  portCount?: number;
  uplinkCount?: number;
  vlanSupport: boolean;
}

export interface CctvRouterConfig {
  lanIp: string;
  subnetMask: string;
  dhcpEnabled: boolean;
  remoteViewEnabled: boolean;
}

export interface CctvMonitorConfig {
  layout: 1 | 4 | 9 | 16;
  activeRecorderId?: string;
}

export interface CctvStorageConfig {
  capacityTb: number;
  formatted: boolean;
  raidMode: 'single' | 'raid1' | 'raid5';
  health: 'healthy' | 'warning' | 'offline';
}

export interface CctvDevice {
  id: string;
  type: CctvDeviceType;
  category: CctvCategory;
  name: string;
  model: string;
  x: number;
  y: number;
  powerOn: boolean;
  ports: CctvPort[];
  cameraConfig?: CctvCameraConfig;
  recorderConfig?: CctvRecorderConfig;
  switchConfig?: CctvSwitchConfig;
  routerConfig?: CctvRouterConfig;
  monitorConfig?: CctvMonitorConfig;
  storageConfig?: CctvStorageConfig;
  notes?: string;
}

export interface CctvConnection {
  id: string;
  sourceDeviceId: string;
  sourcePortId: string;
  targetDeviceId: string;
  targetPortId: string;
  cableType: CctvCableType;
}

export interface CctvTopologyState {
  systemMode: CctvSystemMode;
  devices: CctvDevice[];
  connections: CctvConnection[];
}

export interface CctvCameraDiagnostic {
  cameraId: string;
  cameraName: string;
  signalType: 'analog' | 'ip';
  online: boolean;
  powered: boolean;
  recording: boolean;
  recorderId?: string;
  recorderName?: string;
  powerSource: string;
  reason: string;
}

export interface CctvSystemDiagnostics {
  cameraDiagnostics: Record<string, CctvCameraDiagnostic>;
  recorderStorageTb: Record<string, { totalTb: number; formatted: boolean; activeHddCount: number }>;
  switchPoeUsage: Record<
    string,
    {
      usedWatts: number;
      budgetWatts: number;
      availableWatts: number;
      overloaded: boolean;
      poeEnabled: boolean;
      perPortWatts: Record<string, number>;
    }
  >;
  monitorSignals: Record<string, { hasSignal: boolean; recorderId?: string; recorderName?: string; reason: string }>;
  connectionStates: Record<string, { up: boolean; carryingPoe: boolean; reason: string }>;
  onlineCount: number;
  recordingCount: number;
  totalCameras: number;
}
