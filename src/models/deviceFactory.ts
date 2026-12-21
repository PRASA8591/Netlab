import type {
  DeviceType,
  NetworkDevice,
  NetworkInterface,
  PrinterConfig,
  ServerServicesConfig,
} from '../types/network';
import { getCatalogItem } from './deviceCatalog';

let idCounter = 1;

export function generateId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function generateMacAddress(): string {
  const octets = ['00', '1A', '2B'];
  for (let i = 0; i < 3; i += 1) {
    const byte = Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
    octets.push(byte);
  }
  return octets.join(':');
}

function makeIf(
  name: string,
  medium: NetworkInterface['medium'],
  isL3: boolean,
  subnetMask = '255.255.255.0'
): NetworkInterface {
  return {
    id: generateId('if'),
    name,
    medium,
    macAddress: generateMacAddress(),
    ipAddress: '',
    subnetMask: isL3 ? subnetMask : '',
    adminUp: true,
    isL3,
    vlanMode: isL3 ? undefined : 'access',
    accessVlan: isL3 ? undefined : 1,
    trunkAllowedVlans: isL3 ? undefined : [1, 10, 20, 30],
    stpState: 'forwarding',
  };
}

function createInterfacesForType(type: DeviceType): NetworkInterface[] {
  switch (type) {
    case 'pc':
    case 'laptop':
    case 'network-printer':
      return [makeIf('eth0', 'ethernet', true), makeIf('wlan0', 'wireless', true)];
    case 'ip-phone':
      return [makeIf('eth0', 'ethernet', true), makeIf('pc-port', 'ethernet', false)];
    case 'printer':
      return [makeIf('eth0', 'ethernet', true)];
    case 'tablet':
    case 'smartphone':
      return [makeIf('wlan0', 'wireless', true)];
    case 'server':
      return [
        makeIf('eth0', 'ethernet', true),
        makeIf('eth1', 'ethernet', true),
        makeIf('sfp0', 'fiber', true),
      ];
    case 'router':
      return [
        makeIf('Gig0/0', 'ethernet', true),
        makeIf('Gig0/1', 'ethernet', true),
        makeIf('Gig0/2', 'ethernet', true),
        makeIf('Sfp0/0', 'fiber', true),
        makeIf('Ser0/0/0', 'serial', true),
        makeIf('Con0', 'console', false, ''),
      ];
    case 'wireless-router':
      return [
        makeIf('WAN', 'ethernet', true),
        makeIf('LAN1', 'ethernet', false, ''),
        makeIf('LAN2', 'ethernet', false, ''),
        makeIf('LAN3', 'ethernet', false, ''),
        makeIf('LAN4', 'ethernet', false, ''),
        makeIf('WLAN0', 'wireless', false, ''),
      ];
    case 'access-point':
      return [makeIf('Eth0', 'ethernet', false, ''), makeIf('Radio0', 'wireless', false, '')];
    case 'firewall':
      return [
        makeIf('Outside', 'ethernet', true),
        makeIf('Inside', 'ethernet', true),
        makeIf('DMZ', 'ethernet', true),
        makeIf('Sfp0', 'fiber', true),
      ];
    case 'switch-l2':
      return [
        ...Array.from({ length: 8 }, (_, i) => ({
          ...makeIf(`Fa0/${i + 1}`, 'ethernet', false, ''),
          speedMbps: 1000 as const,
          duplex: 'auto' as const,
          poeCapable: true,
          poeEnabled: false,
          poeClass: 'none' as const,
        })),
        {
          ...makeIf('Gig0/1', 'ethernet', false, ''),
          speedMbps: 1000 as const,
          duplex: 'full' as const,
          poeCapable: false,
        },
        {
          ...makeIf('Sfp0/1', 'fiber', false, ''),
          speedMbps: 10000 as const,
          duplex: 'full' as const,
          poeCapable: false,
        },
        {
          ...makeIf('Con0', 'console', false, ''),
          poeCapable: false,
        },
      ];
    case 'switch-l3':
      return [
        ...Array.from({ length: 8 }, (_, i) => ({
          ...makeIf(`Fa0/${i + 1}`, 'ethernet', false, ''),
          speedMbps: 1000 as const,
          duplex: 'auto' as const,
          poeCapable: true,
          poeEnabled: false,
          poeClass: 'none' as const,
        })),
        {
          ...makeIf('Gig0/1', 'ethernet', true),
          speedMbps: 1000 as const,
          duplex: 'full' as const,
          poeCapable: false,
        },
        {
          ...makeIf('Gig0/2', 'ethernet', true),
          speedMbps: 1000 as const,
          duplex: 'full' as const,
          poeCapable: false,
        },
        {
          ...makeIf('Sfp0/1', 'fiber', true),
          speedMbps: 10000 as const,
          duplex: 'full' as const,
          poeCapable: false,
        },
      ];
    case 'hub':
      return Array.from({ length: 6 }, (_, i) => makeIf(`Port${i + 1}`, 'ethernet', false, ''));
    case 'bridge':
    case 'repeater':
      return [makeIf('Port1', 'ethernet', false, ''), makeIf('Port2', 'ethernet', false, '')];
    case 'modem':
      return [makeIf('Eth0', 'ethernet', false, ''), makeIf('Coax/Ser0', 'serial', false, '')];
    case 'cloud':
    case 'internet-cloud':
      return [
        makeIf('Eth0', 'ethernet', true),
        makeIf('Sfp0', 'fiber', true),
        makeIf('Ser0', 'serial', true),
        makeIf('Ser1', 'serial', true),
      ];
    case 'generic-network':
    case 'custom-device':
      return [
        makeIf('eth0', 'ethernet', true),
        makeIf('eth1', 'ethernet', true),
        makeIf('sfp0', 'fiber', true),
        makeIf('ser0', 'serial', true),
      ];
  }
}

export function createDefaultServerServices(): ServerServicesConfig {
  return {
    dhcp: {
      enabled: false,
      pools: [
        {
          id: generateId('pool'),
          poolName: 'LAN_Pool_1',
          network: '192.168.10.0',
          subnetMask: '255.255.255.0',
          defaultGateway: '192.168.10.1',
          dnsServer: '192.168.10.50',
          startIp: '192.168.10.100',
          maxUsers: 50,
          leaseMinutes: 1440,
          leases: [],
        },
      ],
    },
    dns: {
      enabled: true,
      records: [
        {
          id: generateId('dns'),
          domain: 'intranet.prasatek.local',
          type: 'A',
          value: '192.168.10.50',
        },
      ],
    },
    http: {
      enabled: true,
      httpsEnabled: true,
      port: 80,
      httpsPort: 443,
      sites: [
        {
          id: generateId('site'),
          host: 'intranet.prasatek.local',
          title: 'PrasaTek Enterprise Intranet',
          body: 'Welcome to the simulated enterprise web server hosted inside PrasaTek NetLab. HTTP (TCP/80) and HTTPS (TCP/443) requests are resolved via DNS and routed over simulated IPv4.',
        },
      ],
    },
    ftp: {
      enabled: true,
      users: [{ username: 'admin', password: 'netlab' }],
      files: [
        {
          id: generateId('file'),
          name: 'network-policy.txt',
          sizeKb: 14,
          content: 'PrasaTek System Solutions — Standard Network Security Baseline v1.0',
        },
        {
          id: generateId('file'),
          name: 'switch-config-backup.cfg',
          sizeKb: 8,
          content: 'hostname Switch-1\nvlan 10\n name Engineering\nvlan 20\n name Operations',
        },
      ],
    },
    fileShare: {
      enabled: true,
      shares: [
        {
          id: generateId('share'),
          name: 'Public',
          permission: 'read-write',
          files: [
            {
              id: generateId('file'),
              name: 'welcome-readme.txt',
              sizeKb: 4,
              content: 'Welcome to the PrasaTek Shared Network Drive (SMB/445).',
            },
            {
              id: generateId('file'),
              name: 'ip-addressing-plan.csv',
              sizeKb: 12,
              content: 'Subnet,Gateway,Department\n192.168.10.0/24,192.168.10.1,LAN',
            },
          ],
        },
        {
          id: generateId('share'),
          name: 'IT-ReadOnly',
          permission: 'read',
          files: [
            {
              id: generateId('file'),
              name: 'vlan-standard.txt',
              sizeKb: 6,
              content: 'VLAN 10: Staff | VLAN 20: Guest | VLAN 99: Management',
            },
          ],
        },
      ],
    },
    email: {
      enabled: true,
      domain: 'prasatek.local',
      accounts: [
        { email: 'admin@prasatek.local', password: 'pass' },
        { email: 'netops@prasatek.local', password: 'pass' },
      ],
      mailbox: [
        {
          id: generateId('mail'),
          from: 'netops@prasatek.local',
          to: 'admin@prasatek.local',
          subject: 'Welcome to PrasaTek Mail Service',
          body: 'SMTP and POP3 simulation are active on this Enterprise Server.',
          timestamp: Date.now(),
        },
      ],
    },
    ntp: {
      enabled: true,
      stratum: 2,
      offsetSeconds: 0,
    },
    database: {
      enabled: true,
      engine: 'postgresql',
      port: 5432,
      maxConnections: 100,
      databases: [
        { name: 'netlab_inventory', tables: 12, sizeMb: 128, owner: 'admin' },
        { name: 'audit_archive', tables: 5, sizeMb: 64, owner: 'netops' },
      ],
    },
    logs: [
      {
        id: generateId('log'),
        timestamp: Date.now(),
        service: 'SYSTEM',
        level: 'info',
        message: 'Enterprise Server services initialized (HTTP/HTTPS, DNS, FTP, SMB, Email, DB).',
      },
    ],
  };
}

export function createDefaultPrinterConfig(): PrinterConfig {
  return {
    status: 'ready',
    paperLevel: 100,
    queue: [],
  };
}

export function getNextDeviceName(type: DeviceType, existingDevices: NetworkDevice[]): string {
  const catalog = getCatalogItem(type);
  const base = catalog.shortLabel.replace(/\s+/g, '');
  let index = 1;
  const existingNames = new Set(existingDevices.map((d) => d.name.toLowerCase()));
  while (existingNames.has(`${base}-${index}`.toLowerCase())) {
    index += 1;
  }
  return `${base}-${index}`;
}

export function createDevice(
  type: DeviceType,
  x: number,
  y: number,
  existingDevices: NetworkDevice[] = []
): NetworkDevice {
  const catalog = getCatalogItem(type);
  const device: NetworkDevice = {
    id: generateId('dev'),
    type,
    category: catalog.category,
    name: getNextDeviceName(type, existingDevices),
    model: catalog.model,
    x: Math.round(x),
    y: Math.round(y),
    powerOn: true,
    defaultGateway: '',
    dnsServer: '',
    altDnsServer: '',
    interfaces: createInterfacesForType(type),
    staticRoutes: [],
    routingProtocol: type === 'router' || type === 'switch-l3' ? 'static' : undefined,
    macTable: [],
    arpTable: [],
  };

  if (type === 'switch-l2' || type === 'switch-l3') {
    device.vlans = [
      { id: 1, name: 'default' },
      { id: 10, name: 'Engineering' },
      { id: 20, name: 'Sales' },
    ];
    device.switchConfig = {
      portCount: 8,
      poeEnabled: false,
      poeBudgetWatts: 120,
      uplinkCount: type === 'switch-l3' ? 3 : 2,
    };
  }

  if (type === 'router' || type === 'firewall' || type === 'wireless-router') {
    device.acls = [];
    device.natConfig = { enabled: false };
  }

  if (type === 'wireless-router' || type === 'access-point') {
    device.wirelessConfig = {
      enabled: true,
      ssid: type === 'wireless-router' ? 'PrasaTek-WiFi' : 'PrasaTek-Corp-AP',
      security: 'wpa2',
      passphrase: 'netlab123',
      channel: 6,
    };
    if (type === 'wireless-router') {
      // LAN Gateway IP on WAN/LAN virtual bridge
      device.interfaces[0].ipAddress = '';
      device.interfaces[1].isL3 = false;
      device.serverServices = {
        ...createDefaultServerServices(),
        dhcp: {
          enabled: true,
          pools: [
            {
              id: generateId('pool'),
              poolName: 'WLAN_Pool',
              network: '192.168.50.0',
              subnetMask: '255.255.255.0',
              defaultGateway: '192.168.50.1',
              dnsServer: '192.168.50.1',
              startIp: '192.168.50.100',
              maxUsers: 50,
              leaseMinutes: 1440,
              leases: [],
            },
          ],
        },
      };
      // Give LAN1/WLAN gateway IP on a dedicated virtual L3 management/LAN port
      const lanGw = makeIf('LAN-GW', 'ethernet', true);
      lanGw.ipAddress = '192.168.50.1';
      lanGw.subnetMask = '255.255.255.0';
      device.interfaces.splice(1, 0, lanGw);
    }
  }

  if (
    type === 'tablet' ||
    type === 'smartphone' ||
    type === 'laptop' ||
    type === 'pc' ||
    type === 'network-printer'
  ) {
    device.wirelessClient = {};
    if (type !== 'network-printer') {
      device.localFiles = [
        {
          id: generateId('lfile'),
          name: 'lab-notes.txt',
          sizeKb: 3,
          content: `Local workstation file created on ${device.name}.`,
        },
        {
          id: generateId('lfile'),
          name: 'router-draft.cfg',
          sizeKb: 5,
          content:
            'interface GigabitEthernet0/0\n ip address 192.168.1.1 255.255.255.0\n no shutdown',
        },
      ];
    }
  }

  if (type === 'server') {
    device.serverServices = createDefaultServerServices();
  }

  if (type === 'printer' || type === 'network-printer') {
    device.printerConfig = createDefaultPrinterConfig();
  }

  return device;
}
