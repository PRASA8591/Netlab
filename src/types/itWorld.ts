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
  | 'admin';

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

export interface OfficeRoom {
  id: string;
  name: string;
  roomType: OfficeRoomType;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  openings: OfficeOpening[];
}

export interface OfficeEquipmentPlacement {
  id: string;
  kind: 'network' | 'cctv' | 'infra';
  /** References device ID inside networkTopology or cctvTopology */
  deviceRefId?: string;
  label: string;
  deviceType: DeviceType | CctvDeviceType | 'patch-panel' | 'network-rack' | 'network-outlet';
  roomId?: string;
  x: number;
  y: number;
  vlanId?: number;
  /** Camera FOV planning properties (only used for CCTV cameras) */
  cameraAngleDeg?: number; // 0 = right, 90 = down, 180 = left, 270 = up
  fovDeg?: number; // 30 - 140
  rangeMeters?: number; // 4 - 45
}

export interface OfficeCableScheduleRow {
  cableId: string;
  sourceName: string;
  sourcePort: string;
  destinationName: string;
  destinationPort: string;
  cableType: string;
  system: 'Network' | 'CCTV' | 'Uplink';
  estimatedLengthMeters: number;
  status: string;
}

export interface VirtualOfficeProject {
  id: string;
  ownerId?: string;
  name: string;
  description: string;
  storageType: 'local' | 'cloud';
  /** Pixels per meter scale for realistic cable & camera distance calculation */
  pixelsPerMeter: number;
  rooms: OfficeRoom[];
  equipment: OfficeEquipmentPlacement[];
  networkTopology: TopologyState;
  cctvTopology: CctvTopologyState;
  vlanPlan: Array<{ id: number; name: string; subnet: string; gateway: string; purpose: 'office' | 'cctv' | 'mgmt' | 'guest' }>;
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
