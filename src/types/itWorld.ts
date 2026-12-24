import type { CctvDevice, CctvDeviceType, CctvTopologyState } from './cctv';
import type { DeviceType, NetworkDevice, TopologyState } from './network';

export type AppView =
  | 'dashboard'
  | 'academy'
  | 'workspace'
  | 'cctv'
  | 'office'
  | 'virtual-pc'
  | 'traffic'
  | 'ai-engineer'
  | 'challenges'
  | 'tools'
  | 'career'
  | 'achievements'
  | 'cctv-control'
  | 'guide'
  | 'admin'
  | 'not-found';

export type OfficeRoomType =
  | 'reception'
  | 'accounts'
  | 'hr'
  | 'it'
  | 'manager'
  | 'meeting'
  | 'server-room'
  | 'cctv-control'
  | 'warehouse'
  | 'entrance'
  | 'parking'
  | 'custom';

export interface OfficeOpening {
  id: string;
  kind: 'door' | 'window';
  wall: 'top' | 'bottom' | 'left' | 'right';
  offsetRatio: number; // 0.1 - 0.9 along wall
  widthPx: number;
}

export type OfficeInfrastructureMode =
  | 'centralized'
  | 'distributed'
  | 'hybrid'
  | 'independent';

export type OfficeCctvArchitecture =
  | 'centralized'
  | 'floor-nvr'
  | 'department-nvr'
  | 'hybrid';

export type OfficePlacementScope = 'department' | 'floor' | 'server-room';

export type OfficeMeasurementUnit = 'm' | 'ft';

export type OfficeDepartmentSubView = 'layout' | 'network' | 'cctv';

export type OfficeSaveScope = 'full' | 'metadata' | 'layout' | 'network' | 'cctv' | 'equipment' | 'connections';

export interface OfficeSimulatorContext {
  officeProjectId: string;
  officeProjectName: string;
  floorId: string;
  floorName: string;
  departmentId: string;
  departmentName: string;
  departmentCode: string;
  vlanId: number;
  subnet: string;
  gateway: string;
  workspaceType: 'network' | 'cctv';
  department: OfficeDepartment;
  pixelsPerMeter: number;
}

export interface OfficeWallOpening {
  id: string;
  kind: 'door' | 'window';
  /** Normalized 0.08..0.92 along the wall from (x1,y1) to (x2,y2) */
  offsetRatio: number;
  widthMeters: number;
}

export interface OfficeWall {
  id: string;
  /** Endpoints in shared department pixel coordinates (origin = department top-left 0,0) */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thicknessMeters?: number;
  kind: 'partition' | 'exterior' | 'glass';
  label?: string;
  openings: OfficeWallOpening[];
}

export type OfficeMainView =
  | 'overview'
  | 'global-office'
  | 'floor-view'
  | 'department'
  | 'integrated-simulator'
  | 'topology'
  | 'connections'
  | 'inventory'
  | 'server-room'
  | 'virtual-pc'
  | 'traffic'
  | 'ai-engineer'
  | 'cctv-control'
  | 'it-tools';

export type OfficeStructuralLinkKind = 'inter-department' | 'inter-floor' | 'server-room-uplink';
export type OfficeStructuralEndpointType = 'department' | 'floor' | 'server-room';

/**
 * Building-level infrastructure relationship between departments, floors, and the server room.
 * Strictly separate from simulated device-to-device connections — does NOT grant network reachability.
 */
export interface OfficeStructuralLink {
  id: string;
  label?: string;
  linkKind: OfficeStructuralLinkKind;
  medium: 'fiber' | 'ethernet' | 'wireless-bridge' | 'conduit';
  sourceType: OfficeStructuralEndpointType;
  sourceFloorId?: string;
  sourceDepartmentId?: string;
  targetType: OfficeStructuralEndpointType;
  targetFloorId?: string;
  targetDepartmentId?: string;
  status: 'planned' | 'provisioned' | 'disabled';
  notes?: string;
  createdAt: number;
}

export interface OfficeCrossSystemLink {
  id: string;
  sourceKind: 'network' | 'cctv';
  sourceDeviceId: string;
  sourcePortId: string;
  targetKind: 'network' | 'cctv';
  targetDeviceId: string;
  targetPortId: string;
  cableType: 'ethernet' | 'ethernet-poe' | 'fiber';
  label?: string;
  purpose?: 'network' | 'cctv' | 'uplink' | 'backbone';
  createdAt: number;
}

export interface OfficeDeviceRef {
  kind: 'network' | 'cctv';
  deviceId: string;
  portId?: string;
}

export interface OfficeUnifiedDeviceRecord {
  placementId: string;
  deviceRefId?: string;
  kind: OfficeEquipmentKind;
  name: string;
  deviceType: string;
  category: string;
  floorId?: string;
  floorName: string;
  departmentId?: string;
  departmentName: string;
  scope: OfficePlacementScope;
  ipAddress: string;
  macAddress: string;
  vlanId?: number;
  powerOn: boolean;
  connectionCount: number;
  connectionStatus: 'connected' | 'disconnected' | 'infra';
  configStatus: 'configured' | 'partial' | 'unconfigured';
  x: number;
  y: number;
}

export type OfficeConnectionScope = 'same-room' | 'same-dept' | 'cross-dept' | 'cross-floor' | 'server-room';

export interface OfficeUnifiedConnectionRecord {
  id: string;
  system: 'network' | 'cctv' | 'cross-system';
  sourceKind: 'network' | 'cctv';
  sourceDeviceId: string;
  sourceName: string;
  sourceType: string;
  sourcePortId: string;
  sourcePortName: string;
  sourceFloorId?: string;
  sourceFloorName: string;
  sourceDepartmentId?: string;
  sourceDepartmentName: string;
  targetKind: 'network' | 'cctv';
  targetDeviceId: string;
  targetName: string;
  targetType: string;
  targetPortId: string;
  targetPortName: string;
  targetFloorId?: string;
  targetFloorName: string;
  targetDepartmentId?: string;
  targetDepartmentName: string;
  cableType: string;
  connectionScope: OfficeConnectionScope;
  isUp: boolean;
  statusLabel: 'active' | 'down';
  reason?: string;
  label?: string;
  estimatedLengthMeters: number;
}

export interface OfficeCameraDiscoveryEntry {
  cameraId: string;
  name: string;
  type: string;
  ipAddress: string;
  floorId?: string;
  floorName: string;
  departmentId?: string;
  departmentName: string;
  powerOn: boolean;
  reachable: boolean;
  assignedToThisNvr: boolean;
  assignedToOtherNvrName?: string;
  pathNames: string[];
  hopCount: number;
  reason: string;
}

export interface OfficeCameraDiscoveryResult {
  nvrId: string;
  nvrName: string;
  channels: number;
  assignedCount: number;
  reachable: OfficeCameraDiscoveryEntry[];
  unreachable: OfficeCameraDiscoveryEntry[];
}

export type OfficeEquipmentKind = 'network' | 'cctv' | 'infra';

export type OfficeInfraDeviceType =
  | 'patch-panel'
  | 'network-rack'
  | 'network-cabinet'
  | 'fiber-termination-box'
  | 'network-outlet'
  | 'fiber-outlet'
  | 'ups'
  | 'storage-array'
  | 'control-workstation';

export interface OfficeRoom {
  id: string;
  name: string;
  roomType: OfficeRoomType;
  floorId?: string;
  departmentId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  openings: OfficeOpening[];
}

export interface OfficeEquipmentPlacement {
  id: string;
  kind: OfficeEquipmentKind;
  /** References device ID inside networkTopology or cctvTopology */
  deviceRefId?: string;
  label: string;
  deviceType: DeviceType | CctvDeviceType | OfficeInfraDeviceType;
  scope?: OfficePlacementScope;
  floorId?: string;
  departmentId?: string;
  roomId?: string;
  x: number;
  y: number;
  rotationDeg?: number;
  vlanId?: number;
  notes?: string;
  /** Camera FOV planning properties (only used for CCTV cameras) */
  cameraAngleDeg?: number; // 0 = right, 90 = down, 180 = left, 270 = up
  fovDeg?: number; // 30 - 140
  rangeMeters?: number; // 4 - 45
}

export interface OfficeDepartment {
  id: string;
  floorId: string;
  name: string;
  code: string;
  type: OfficeRoomType;
  color: string;
  order: number;
  /** Independent department floor-plan position inside its parent floor overview */
  zoneX: number;
  zoneY: number;
  zoneWidth: number;
  zoneHeight: number;
  /** Shared physical department dimensions (single coordinate reference for Layout, Network & CCTV) */
  widthMeters?: number;
  heightMeters?: number;
  measurementUnit?: OfficeMeasurementUnit;
  /** Independent department interior walls & openings in shared department coordinates */
  walls?: OfficeWall[];
  /** Independent department network/CCTV plan */
  vlanId: number;
  subnet: string;
  gateway: string;
  dnsServer?: string;
  cctvVlanId?: number;
  cctvArchitecture?: OfficeCctvArchitecture;
  description?: string;
  /** Independent department interior rooms */
  rooms: OfficeRoom[];
}

export interface OfficeFloor {
  id: string;
  floorNumber: number; // 0 = Ground, 1 = First, etc.
  name: string;
  color: string;
  order: number;
  description?: string;
  /** Optional physical floor dimensions in meters */
  widthMeters?: number;
  heightMeters?: number;
  /** Floor-level shared distribution room metadata */
  idfRoomName?: string;
  departments: OfficeDepartment[];
}

export interface OfficeServerRoom {
  id: string;
  name: string;
  floorId: string;
  description: string;
  infrastructureMode: OfficeInfrastructureMode;
  cctvArchitecture: OfficeCctvArchitecture;
  rooms: OfficeRoom[];
}

export interface OfficeCableScheduleRow {
  cableId: string;
  sourceName: string;
  sourcePort: string;
  sourceScope?: string;
  destinationName: string;
  destinationPort: string;
  destinationScope?: string;
  cableType: string;
  speedLabel?: string;
  vlanLabel?: string;
  system: 'Network' | 'CCTV' | 'Uplink' | 'Backbone';
  estimatedLengthMeters: number;
  status: string;
}

export interface OfficeValidationIssue {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  system: 'network' | 'cctv' | 'uplink' | 'ip' | 'vlan' | 'poe' | 'placement';
  title: string;
  message: string;
  suggestion: string;
  floorId?: string;
  departmentId?: string;
  deviceRefId?: string;
}

export interface OfficeBuildingStats {
  totalFloors: number;
  totalDepartments: number;
  totalRooms: number;
  totalComputers: number;
  totalPrinters: number;
  totalSwitches: number;
  totalRouters: number;
  totalAccessPoints: number;
  totalServers: number;
  totalIpPhones: number;
  totalCameras: number;
  totalNvrs: number;
  totalInfraUnits: number;
  activeConnections: number;
  totalConnections: number;
  disconnectedDevices: number;
  configurationErrors: number;
  configurationWarnings: number;
}

export interface OfficeReportConfig {
  type:
    | 'complete-building'
    | 'floor'
    | 'department'
    | 'network'
    | 'cctv'
    | 'inventory'
    | 'ip-addressing'
    | 'vlan'
    | 'cables'
    | 'installation';
  floorId?: string;
  departmentId?: string;
}

export interface VirtualOfficeProject {
  id: string;
  ownerId?: string;
  name: string;
  description: string;
  storageType: 'local' | 'cloud';
  schemaVersion?: number;
  /** Pixels per meter scale for realistic cable & camera distance calculation */
  pixelsPerMeter: number;
  infrastructureMode?: OfficeInfrastructureMode;
  cctvArchitecture?: OfficeCctvArchitecture;
  /** Multi-floor hierarchy (v2); optional on legacy v1 docs so normalizeOfficeProject migrates cleanly */
  floors?: OfficeFloor[];
  serverRoom?: OfficeServerRoom;
  /** Legacy top-level rooms kept synchronized for backward compatibility */
  rooms: OfficeRoom[];
  equipment: OfficeEquipmentPlacement[];
  networkTopology: TopologyState;
  cctvTopology: CctvTopologyState;
  /** Persistent cross-system links bridging CCTV PoE/NVR/IP-Camera ↔ Network switches/routers/core */
  crossSystemLinks?: OfficeCrossSystemLink[];
  /** Building-level structural relationships (separate from actual device-to-device connections) */
  structuralLinks?: OfficeStructuralLink[];
  vlanPlan: Array<{
    id: number;
    name: string;
    subnet: string;
    gateway: string;
    purpose: 'office' | 'cctv' | 'mgmt' | 'guest';
    departmentId?: string;
  }>;
  /** Monotonic revision counter for safe optimistic concurrency & conflict detection */
  version?: number;
  lastSavedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export type OfficeViewMode = 'floorplan' | 'network' | 'cctv-coverage' | 'combined';

export interface AiDiagnosisFinding {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  system: 'network' | 'cctv' | 'office';
  detectedProblem: string;
  possibleCauses: string[];
  recommendations: string[];
  deviceRef?: string;
}

export interface AiEngineerMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  source?: 'live-engine' | 'gemini-api';
  findings?: AiDiagnosisFinding[];
}

export type ChallengeDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'professional';

export interface NetworkChallenge {
  id: string;
  title: { en: string; si: string };
  difficulty: ChallengeDifficulty;
  category: 'network' | 'cctv' | 'integrated';
  points: number;
  objective: { en: string; si: string };
  tasks: Array<{ en: string; si: string }>;
  hints: Array<{ en: string; si: string }>;
  validatorId: string;
  mode: 'network' | 'cctv';
  buildStarterNetwork?: () => TopologyState;
  buildStarterCctv?: () => CctvTopologyState;
}

export interface ChallengeCompletionRecord {
  challengeId: string;
  completed: boolean;
  score: number;
  attempts: number;
  completedAt: number;
}

export interface CareerJob {
  id: string;
  ticketNumber: string;
  customerName: string;
  company: string;
  difficulty: ChallengeDifficulty;
  xpReward: number;
  estimatedMinutes: number;
  mode: 'network' | 'cctv' | 'office';
  title: { en: string; si: string };
  customerRequest: { en: string; si: string };
  description: { en: string; si: string };
  requiredEquipment: string[];
  instructions: Array<{ en: string; si: string }>;
  validatorId: string;
  buildStarterNetwork?: () => TopologyState;
  buildStarterCctv?: () => CctvTopologyState;
}

export interface CareerJobProgress {
  jobId: string;
  status: 'not-started' | 'in-progress' | 'completed';
  xpEarned: number;
  completedAt?: number;
  reportSummary?: string;
}

export interface PublicLeaderboardEntry {
  uid: string;
  displayName: string;
  totalXp: number;
  weeklyXp: number;
  completedLessons: number;
  completedChallenges: number;
  completedJobs: number;
  streakDays: number;
  badgeCount: number;
  updatedAt: number;
}

export interface AchievementBadgeDef {
  id: string;
  title: { en: string; si: string };
  description: { en: string; si: string };
  icon: string;
  xpBonus: number;
  check: (stats: StudentAchievementStats) => boolean;
}

export interface StudentAchievementStats {
  completedLessons: number;
  completedCourses: number;
  completedLabs: number;
  completedChallenges: number;
  completedJobs: number;
  savedOfficeProjects: number;
  totalPoints: number;
  streakDays: number;
}

export interface TrafficPacketEvent {
  id: string;
  timestamp: number;
  protocol: 'ICMP' | 'TCP' | 'UDP' | 'DNS' | 'HTTP' | 'DHCP' | 'ARP' | 'FTP' | 'SMB';
  sourceDeviceId: string;
  sourceDeviceName: string;
  sourceIp: string;
  destinationDeviceId: string;
  destinationDeviceName: string;
  destinationIp: string;
  status: 'delivered' | 'dropped' | 'replied';
  latencyMs: number;
  packetLossSimulated: boolean;
  summary: string;
  hops: Array<{
    stepNumber: number;
    fromDeviceName: string;
    toDeviceName: string;
    layer: string;
    action: string;
    reason: string;
    ttl?: number;
  }>;
}

export type SharedDeviceLookup = {
  networkDevices: NetworkDevice[];
  cctvDevices: CctvDevice[];
};
