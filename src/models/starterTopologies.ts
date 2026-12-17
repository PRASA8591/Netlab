import type { TopologyState } from '../types/network';
import { createDevice, generateId } from './deviceFactory';

export interface StarterTemplate {
  id: string;
  name: string;
  description: string;
  build: () => TopologyState;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'blank',
    name: 'Blank Canvas',
    description: 'Start with an empty topology canvas and drag devices from the library.',
    build: () => ({
      devices: [],
      connections: [],
      groups: [],
    }),
  },
  {
    id: 'switch-lan',
    name: 'Enterprise LAN + Services',
    description:
      'PC-1, PC-2, Server-1 (DHCP/DNS/HTTP/FTP/Email), and Printer-1 on 192.168.10.0/24 via L2 Switch.',
    build: () => {
      const sw = createDevice('switch-l2', 420, 220, []);
      sw.name = 'Switch-1';

      const pc1 = createDevice('pc', 160, 110, [sw]);
      pc1.name = 'PC-1';
      pc1.interfaces[0].ipAddress = '192.168.10.10';
      pc1.interfaces[0].subnetMask = '255.255.255.0';
      pc1.dnsServer = '192.168.10.50';

      const pc2 = createDevice('pc', 160, 320, [sw, pc1]);
      pc2.name = 'PC-2';
      pc2.interfaces[0].ipAddress = '192.168.10.11';
      pc2.interfaces[0].subnetMask = '255.255.255.0';
      pc2.dnsServer = '192.168.10.50';

      const srv = createDevice('server', 680, 110, [sw, pc1, pc2]);
      srv.name = 'Server-1';
      srv.interfaces[0].ipAddress = '192.168.10.50';
      srv.interfaces[0].subnetMask = '255.255.255.0';
      if (srv.serverServices) {
        srv.serverServices.dhcp.enabled = true;
      }

      const prn = createDevice('network-printer', 680, 320, [sw, pc1, pc2, srv]);
      prn.name = 'NetPrinter-1';
      prn.interfaces[0].ipAddress = '192.168.10.60';
      prn.interfaces[0].subnetMask = '255.255.255.0';

      return {
        devices: [sw, pc1, pc2, srv, prn],
        connections: [
          {
            id: generateId('link'),
            sourceDeviceId: pc1.id,
            sourceInterfaceId: pc1.interfaces[0].id,
            targetDeviceId: sw.id,
            targetInterfaceId: sw.interfaces[0].id,
            cableType: 'straight-through',
          },
          {
            id: generateId('link'),
            sourceDeviceId: pc2.id,
            sourceInterfaceId: pc2.interfaces[0].id,
            targetDeviceId: sw.id,
            targetInterfaceId: sw.interfaces[1].id,
            cableType: 'straight-through',
          },
          {
            id: generateId('link'),
            sourceDeviceId: srv.id,
            sourceInterfaceId: srv.interfaces[0].id,
            targetDeviceId: sw.id,
            targetInterfaceId: sw.interfaces[2].id,
            cableType: 'straight-through',
          },
          {
            id: generateId('link'),
            sourceDeviceId: prn.id,
            sourceInterfaceId: prn.interfaces[0].id,
            targetDeviceId: sw.id,
            targetInterfaceId: sw.interfaces[3].id,
            cableType: 'straight-through',
          },
        ],
        groups: [],
      };
    },
  },
  {
    id: 'routed-subnets',
    name: 'Dual-Subnet Router & Wi-Fi Lab',
    description:
      'Wired LAN (192.168.1.0/24) and Server DMZ (10.0.2.0/24) connected across Router-1 with Wireless Access.',
    build: () => {
      const router = createDevice('router', 440, 150, []);
      router.name = 'Router-1';
      router.interfaces[0].ipAddress = '192.168.1.1';
      router.interfaces[0].subnetMask = '255.255.255.0';
      router.interfaces[1].ipAddress = '10.0.2.1';
      router.interfaces[1].subnetMask = '255.255.255.0';

      const sw1 = createDevice('switch-l2', 230, 250, [router]);
      sw1.name = 'Switch-LAN';

      const sw2 = createDevice('switch-l2', 650, 250, [router, sw1]);
      sw2.name = 'Switch-DMZ';

      const pc1 = createDevice('pc', 100, 380, [router, sw1, sw2]);
      pc1.name = 'PC-1';
      pc1.defaultGateway = '192.168.1.1';
      pc1.dnsServer = '10.0.2.100';
      pc1.interfaces[0].ipAddress = '192.168.1.10';
      pc1.interfaces[0].subnetMask = '255.255.255.0';

      const ap = createDevice('access-point', 260, 400, [router, sw1, sw2, pc1]);
      ap.name = 'AP-Office';

      const laptop = createDevice('laptop', 410, 400, [router, sw1, sw2, pc1, ap]);
      laptop.name = 'Laptop-1';
      laptop.defaultGateway = '192.168.1.1';
      laptop.dnsServer = '10.0.2.100';
      laptop.interfaces[1].ipAddress = '192.168.1.25';
      laptop.interfaces[1].subnetMask = '255.255.255.0';
      laptop.wirelessClient = {
        connectedApId: ap.id,
        ssid: ap.wirelessConfig?.ssid,
        passphrase: ap.wirelessConfig?.passphrase,
        signalStrength: 92,
      };

      const srv1 = createDevice('server', 770, 380, [router, sw1, sw2, pc1, ap, laptop]);
      srv1.name = 'Server-1';
      srv1.defaultGateway = '10.0.2.1';
      srv1.interfaces[0].ipAddress = '10.0.2.100';
      srv1.interfaces[0].subnetMask = '255.255.255.0';
      if (srv1.serverServices) {
        srv1.serverServices.dns.records = [
          {
            id: generateId('dns'),
            domain: 'intranet.prasatek.local',
            type: 'A',
            value: '10.0.2.100',
          },
        ];
      }

      return {
        devices: [router, sw1, sw2, pc1, ap, laptop, srv1],
        connections: [
          {
            id: generateId('link'),
            sourceDeviceId: router.id,
            sourceInterfaceId: router.interfaces[0].id,
            targetDeviceId: sw1.id,
            targetInterfaceId: sw1.interfaces[0].id,
            cableType: 'straight-through',
          },
          {
            id: generateId('link'),
            sourceDeviceId: router.id,
            sourceInterfaceId: router.interfaces[1].id,
            targetDeviceId: sw2.id,
            targetInterfaceId: sw2.interfaces[0].id,
            cableType: 'straight-through',
          },
          {
            id: generateId('link'),
            sourceDeviceId: pc1.id,
            sourceInterfaceId: pc1.interfaces[0].id,
            targetDeviceId: sw1.id,
            targetInterfaceId: sw1.interfaces[1].id,
            cableType: 'straight-through',
          },
          {
            id: generateId('link'),
            sourceDeviceId: ap.id,
            sourceInterfaceId: ap.interfaces[0].id,
            targetDeviceId: sw1.id,
            targetInterfaceId: sw1.interfaces[2].id,
            cableType: 'straight-through',
          },
          {
            id: generateId('link'),
            sourceDeviceId: laptop.id,
            sourceInterfaceId: laptop.interfaces[1].id,
            targetDeviceId: ap.id,
            targetInterfaceId: ap.interfaces[1].id,
            cableType: 'wireless',
          },
          {
            id: generateId('link'),
            sourceDeviceId: srv1.id,
            sourceInterfaceId: srv1.interfaces[0].id,
            targetDeviceId: sw2.id,
            targetInterfaceId: sw2.interfaces[1].id,
            cableType: 'straight-through',
          },
        ],
        groups: [],
      };
    },
  },
];
