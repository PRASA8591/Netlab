import type { CctvTopologyState } from './cctv';

export type ProjectType = 'network' | 'cctv';

export type DeviceCategory = 'end-devices' | 'network-devices' | 'infrastructure' | 'other';

export type DeviceType =
  | 'pc'
  | 'laptop'
  | 'server'
  | 'printer'
  | 'network-printer'
  | 'ip-phone'
  | 'tablet'
  | 'smartphone'
  | 'hub'
  | 'switch-l2'
  | 'switch-l3'
  | 'router'
  | 'wireless-router'
  | 'access-point'
  | 'firewall'
  | 'modem'
  | 'bridge'
  | 'repeater'
  | 'cloud'
  | 'internet-cloud'
  | 'generic-network'
  | 'custom-device';

export type InterfaceMedium = 'ethernet' | 'fiber' | 'serial' | 'console' | 'wireless';

export type CableType =
  | 'straight-through'
  | 'crossover'
  | 'fiber'
  | 'serial'
  | 'console'
  | 'wireless'
  | 'ethernet';

export interface NetworkInterface {
  id: string;
  name: string;
  medium: InterfaceMedium;
  macAddress: string;
  ipAddress: string;
  subnetMask: string;
  ipv6Address?: string;
  adminUp: boolean;
  isL3: boolean;
  dhcpEnabled?: boolean;
  vlanMode?: 'access' | 'trunk';
  accessVlan?: number;
  trunkAllowedVlans?: number[];
  stpState?: 'forwarding' | 'blocking';
  speedMbps?: 10 | 100 | 1000 | 10000;
  duplex?: 'auto' | 'full' | 'half';
  poeCapable?: boolean;
  poeEnabled?: boolean;
  poeDrawWatts?: number;
  poeClass?: '802.3af' | '802.3at' | '802.3bt' | 'none';
  description?: string;
  portSecurity?: {
    enabled: boolean;
    maxMacs: number;
    violation: 'protect' | 'restrict' | 'shutdown';
    allowedMacs: string[];
  };
}

export interface SwitchHardwareConfig {
  portCount: number;
  poeEnabled: boolean;
  poeBudgetWatts: number;
  uplinkCount: number;
}

export interface VpnTunnelConfig {
  id: string;
  name: string;
  peerIp: string;
  localSubnet: string;
  remoteSubnet: string;
  protocol: 'ipsec-ikev2' | 'wireguard' | 'ssl-vpn';
  enabled: boolean;
}

export interface DatabaseServiceConfig {
  enabled: boolean;
  engine: 'postgresql' | 'mysql' | 'mongodb';
  port: number;
  databases: Array<{
    name: string;
    tables: number;
    sizeMb: number;
    owner: string;
  }>;
  maxConnections: number;
}

export interface StaticRoute {
  id: string;
  destination: string;
  subnetMask: string;
  nextHop: string;
  metric?: number;
  protocol?: 'connected' | 'static' | 'rip' | 'ospf';
}

export interface VlanEntry {
  id: number;
  name: string;
}

export interface AclRule {
  id: string;
  type: 'standard' | 'extended';
  direction: 'in' | 'out';
  interfaceId?: string;
  action: 'permit' | 'deny';
  protocol: 'ip' | 'icmp' | 'tcp' | 'udp';
  srcIp: string;
  srcMask: string;
  dstIp?: string;
  dstMask?: string;
  dstPort?: number;
}

export interface NatConfig {
  enabled: boolean;
  insideInterfaceId?: string;
  outsideInterfaceId?: string;
}

export interface WirelessConfig {
  enabled: boolean;
  ssid: string;
  security: 'open' | 'wpa2';
  passphrase: string;
  channel: number;
}

export interface WirelessClientState {
  connectedApId?: string;
  ssid?: string;
  passphrase?: string;
  signalStrength?: number;
}

export interface DhcpLease {
  ipAddress: string;
  macAddress: string;
  hostname: string;
  expiresAt: number;
}

export interface DhcpPool {
  id: string;
  poolName: string;
  network: string;
  subnetMask: string;
  defaultGateway: string;
  dnsServer: string;
  startIp: string;
  maxUsers: number;
  leaseMinutes: number;
  leases: DhcpLease[];
}

export interface DnsRecord {
  id: string;
  domain: string;
  type: 'A' | 'CNAME';
  value: string;
}

export interface HttpSite {
  id: string;
  host: string;
  title: string;
  body: string;
}

export interface FtpUser {
  username: string;
  password: string;
}

export interface FtpFile {
  id: string;
  name: string;
  sizeKb: number;
  content: string;
}

export interface SharedFolder {
  id: string;
  name: string;
  permission: 'read' | 'read-write';
  files: FtpFile[];
}

export interface EmailAccount {
  email: string;
  password: string;
}

export interface EmailMessage {
  id: string;
  from: string;
  to: string;
  subject: string;
  body: string;
  timestamp: number;
}

export interface ServerServicesConfig {
  dhcp: {
    enabled: boolean;
    pools: DhcpPool[];
  };
  dns: {
    enabled: boolean;
    records: DnsRecord[];
  };
  http: {
    enabled: boolean;
    httpsEnabled?: boolean;
    port: number;
    httpsPort?: number;
    sites: HttpSite[];
  };
  ftp: {
    enabled: boolean;
    users: FtpUser[];
    files: FtpFile[];
  };
  fileShare?: {
    enabled: boolean;
    shares: SharedFolder[];
  };
  email: {
    enabled: boolean;
    domain: string;
    accounts: EmailAccount[];
    mailbox: EmailMessage[];
  };
  ntp: {
    enabled: boolean;
    stratum: number;
    offsetSeconds: number;
  };
  database?: DatabaseServiceConfig;
  logs?: Array<{
    id: string;
    timestamp: number;
    service: 'DHCP' | 'DNS' | 'HTTP' | 'HTTPS' | 'FTP' | 'SMB' | 'EMAIL' | 'DB' | 'SYSTEM';
    level: 'info' | 'warn' | 'error';
    message: string;
  }>;
}

export interface PrintJob {
  id: string;
  jobName: string;
  fromHost: string;
  pages: number;
  status: 'queued' | 'printing' | 'completed';
  submittedAt: number;
}

export interface PrinterConfig {
  status: 'ready' | 'printing' | 'offline';
  paperLevel: number;
  queue: PrintJob[];
}

export interface MacTableEntry {
  macAddress: string;
  interfaceId: string;
  interfaceName: string;
  vlanId?: number;
  learnedAt: number;
}

export interface ArpTableEntry {
  ipAddress: string;
  macAddress: string;
  interfaceId: string;
  learnedAt: number;
}

export interface NetworkDevice {
  id: string;
  type: DeviceType;
  category: DeviceCategory;
  name: string;
  model: string;
  x: number;
  y: number;
  powerOn: boolean;
  defaultGateway: string;
  dnsServer?: string;
  altDnsServer?: string;
  interfaces: NetworkInterface[];
  staticRoutes: StaticRoute[];
  routingProtocol?: 'static' | 'rip-v2' | 'ospf';
  vlans?: VlanEntry[];
  switchConfig?: SwitchHardwareConfig;
  acls?: AclRule[];
  natConfig?: NatConfig;
  vpnTunnels?: VpnTunnelConfig[];
  dmzEnabled?: boolean;
  wirelessConfig?: WirelessConfig;
  wirelessClient?: WirelessClientState;
  serverServices?: ServerServicesConfig;
  printerConfig?: PrinterConfig;
  macTable: MacTableEntry[];
  arpTable: ArpTableEntry[];
  localFiles?: FtpFile[];
  groupId?: string;
  notes?: string;
}

export interface DeviceGroup {
  id: string;
  name: string;
  color: string;
}

export interface NetworkConnection {
  id: string;
  sourceDeviceId: string;
  sourceInterfaceId: string;
  targetDeviceId: string;
  targetInterfaceId: string;
  cableType: CableType;
}

export interface TopologyState {
  devices: NetworkDevice[];
  connections: NetworkConnection[];
  groups?: DeviceGroup[];
}

export interface ProjectShareEntry {
  email: string;
  role: 'viewer' | 'editor';
}

export interface ProjectRevision {
  id: string;
  timestamp: number;
  summary: string;
  deviceCount: number;
  connectionCount: number;
}

export interface SimulationSettings {
  mode: SimulationMode;
  speed: number;
  gridSnap: boolean;
}

export interface NetLabProject {
  id: string;
  projectId?: string;
  projectType?: ProjectType;
  name: string;
  description: string;
  storageType: 'local' | 'cloud';
  ownerId?: string;
  ownerEmail?: string;
  shareAccess?: 'private' | 'view' | 'edit';
  sharedWith?: ProjectShareEntry[];
  revisions?: ProjectRevision[];
  createdAt: number;
  updatedAt: number;
  topology: TopologyState;
  cctvTopology?: CctvTopologyState;
  simulationSettings?: SimulationSettings;
  schemaVersion: number;
}

export type LogSeverity = 'info' | 'success' | 'warning' | 'error';

export interface SimulationLogEntry {
  id: string;
  timestamp: number;
  severity: LogSeverity;
  source: string;
  message: string;
  details?: string;
}

export type PacketProtocol =
  | 'ARP'
  | 'ICMP'
  | 'DHCP'
  | 'DNS'
  | 'HTTP'
  | 'HTTPS'
  | 'FTP'
  | 'SMB'
  | 'SMTP'
  | 'POP3'
  | 'NTP'
  | 'PRINT'
  | 'TCP'
  | 'UDP'
  | 'WIRELESS';

export interface PacketHop {
  id: string;
  stepNumber: number;
  fromDeviceId: string;
  fromDeviceName: string;
  toDeviceId: string;
  toDeviceName: string;
  connectionId: string;
  protocol: PacketProtocol;
  layer: 'L1' | 'L2' | 'L3' | 'L4' | 'L7';
  action: 'forward' | 'flood' | 'learn' | 'drop' | 'deliver' | 'reply' | 'nat';
  label: string;
  reason: string;
  srcIp?: string;
  dstIp?: string;
  srcMac?: string;
  dstMac?: string;
  vlanId?: number;
  ttl?: number;
  dstPort?: number;
}

export interface PingResult {
  success: boolean;
  sourceDeviceId: string;
  targetIp: string;
  targetDeviceId?: string;
  rttMs?: number;
  hops: PacketHop[];
  traceLines: string[];
  errorReason?: string;
  updatedDevices: NetworkDevice[];
}

export interface TracerouteHop {
  hopNumber: number;
  deviceId: string;
  deviceName: string;
  ipAddress: string;
  rttMs: number;
}

export interface TracerouteResult {
  success: boolean;
  hops: TracerouteHop[];
  packetHops: PacketHop[];
  traceLines: string[];
  errorReason?: string;
}

export type WorkspaceTool = 'select' | 'connect' | 'ping';
export type SimulationMode = 'realtime' | 'simulation';
