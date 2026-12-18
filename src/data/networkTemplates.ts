import { createDevice, generateId } from '../models/deviceFactory';
import type { BilingualText } from '../types/academy';
import type { CableType, NetworkDevice, TopologyState } from '../types/network';

export interface NetworkTemplateSpec {
  id: string;
  number: number;
  category: 'beginner' | 'routing' | 'services' | 'wireless' | 'enterprise';
  title: BilingualText;
  description: BilingualText;
  devicesSummary: string;
  cablesSummary: string;
  ipPlan: string[];
  testSteps: BilingualText[];
  expectedResult: BilingualText;
  build: () => TopologyState;
}

function connect(
  src: NetworkDevice,
  srcIdx: number,
  dst: NetworkDevice,
  dstIdx: number,
  cableType: CableType
) {
  return {
    id: generateId('link'),
    sourceDeviceId: src.id,
    sourceInterfaceId: src.interfaces[srcIdx].id,
    targetDeviceId: dst.id,
    targetInterfaceId: dst.interfaces[dstIdx].id,
    cableType,
  };
}

export const NETWORK_TEMPLATES: NetworkTemplateSpec[] = [
  // 1. 2 PCs + Switch
  {
    id: 'tpl-2pc-switch',
    number: 1,
    category: 'beginner',
    title: {
      en: '1. 2 PCs + Switch (Basic LAN)',
      si: '1. PC 2ක් සහ Switch එකක් (මූලික LAN)',
    },
    description: {
      en: 'Starter local area network connecting PC-1 and PC-2 through a Layer 2 Switch on 192.168.1.0/24.',
      si: '192.168.1.0/24 ජාලයේ Layer 2 Switch එකක් හරහා PC-1 සහ PC-2 සම්බන්ධ කරන මූලික LAN ජාලය.',
    },
    devicesSummary: 'Switch-1 (L2 Switch), PC-1, PC-2',
    cablesSummary: 'Copper Straight-Through (PC-1 eth0 -> Fa0/1, PC-2 eth0 -> Fa0/2)',
    ipPlan: ['PC-1: 192.168.1.10 /24', 'PC-2: 192.168.1.11 /24'],
    testSteps: [
      {
        en: 'Use the Ping Test tool or PC-1 Command Prompt to run: ping 192.168.1.11',
        si: 'Ping Test මෙවලම හෝ PC-1 Command Prompt හරහා ping 192.168.1.11 ක්‍රියාත්මක කරන්න.',
      },
      {
        en: 'Run "show mac address-table" on Switch-1 to inspect learned MAC addresses.',
        si: 'Switch-1 මත ඉගෙනගත් MAC ලිපින බැලීමට "show mac address-table" යොදන්න.',
      },
    ],
    expectedResult: {
      en: 'ICMP Ping replies succeed immediately across Switch-1 with < 10ms RTT.',
      si: 'Switch-1 හරහා ICMP Ping පිළිතුරු සාර්ථකව ලැබේ.',
    },
    build: () => {
      const sw = createDevice('switch-l2', 360, 200, []);
      sw.name = 'Switch-1';
      const pc1 = createDevice('pc', 140, 200, [sw]);
      pc1.name = 'PC-1';
      pc1.interfaces[0].ipAddress = '192.168.1.10';
      pc1.interfaces[0].subnetMask = '255.255.255.0';

      const pc2 = createDevice('pc', 580, 200, [sw, pc1]);
      pc2.name = 'PC-2';
      pc2.interfaces[0].ipAddress = '192.168.1.11';
      pc2.interfaces[0].subnetMask = '255.255.255.0';

      return {
        devices: [sw, pc1, pc2],
        connections: [
          connect(pc1, 0, sw, 0, 'straight-through'),
          connect(pc2, 0, sw, 1, 'straight-through'),
        ],
        groups: [],
      };
    },
  },

  // 2. 4 PCs + Switch
  {
    id: 'tpl-4pc-switch',
    number: 2,
    category: 'beginner',
    title: {
      en: '2. 4 PCs + Switch (Classroom Star LAN)',
      si: '2. PC 4ක් සහ Switch (පන්ති කාමර LAN)',
    },
    description: {
      en: 'Four workstations connected to a central 2960 Switch sharing subnet 192.168.5.0/24.',
      si: '192.168.5.0/24 ජාලයේ Switch එකකට සම්බන්ධ කරන ලද පරිගණක 4ක Star ජාලය.',
    },
    devicesSummary: 'Switch-Lab, PC-1, PC-2, PC-3, PC-4',
    cablesSummary: '4x Copper Straight-Through links to Fa0/1–Fa0/4',
    ipPlan: [
      'PC-1: 192.168.5.10 /24',
      'PC-2: 192.168.5.11 /24',
      'PC-3: 192.168.5.12 /24',
      'PC-4: 192.168.5.13 /24',
    ],
    testSteps: [
      {
        en: 'Open Tools -> Topology & Routes -> Run All Pairwise Pings.',
        si: 'Tools -> Topology & Routes -> Run All Pairwise Pings ක්‍රියාත්මක කරන්න.',
      },
    ],
    expectedResult: {
      en: 'All 4 PCs communicate directly at Layer 2 with 100% reachability.',
      si: 'PC 4ම 100% සාර්ථකව එකිනෙකා සමඟ සන්නිවේදනය කරයි.',
    },
    build: () => {
      const sw = createDevice('switch-l2', 380, 210, []);
      sw.name = 'Switch-Lab';
      const coords = [
        [140, 100],
        [620, 100],
        [140, 320],
        [620, 320],
      ];
      const pcs = coords.map(([x, y], idx) => {
        const pc = createDevice('pc', x, y, [sw]);
        pc.name = `PC-${idx + 1}`;
        pc.interfaces[0].ipAddress = `192.168.5.${10 + idx}`;
        pc.interfaces[0].subnetMask = '255.255.255.0';
        return pc;
      });
      return {
        devices: [sw, ...pcs],
        connections: pcs.map((pc, idx) => connect(pc, 0, sw, idx, 'straight-through')),
        groups: [],
      };
    },
  },

  // 3. 2 Switches Connected
  {
    id: 'tpl-2-switches',
    number: 3,
    category: 'beginner',
    title: {
      en: '3. 2 Switches Connected (Extended LAN)',
      si: '3. Switch 2ක් සම්බන්ධ කිරීම',
    },
    description: {
      en: 'Two Layer 2 Switches uplinked with a Copper Crossover cable bridging two office rooms.',
      si: 'කාමර දෙකක ඇති Switch 2ක් Copper Crossover කේබලයක් මගින් සම්බන්ධ කිරීම.',
    },
    devicesSummary: 'Switch-A, Switch-B, PC-A1, PC-A2, PC-B1, PC-B2',
    cablesSummary: 'Crossover link between Switch-A Gig0/1 and Switch-B Gig0/1 + Straight-Through to PCs',
    ipPlan: [
      'PC-A1: 192.168.2.10 /24',
      'PC-A2: 192.168.2.11 /24',
      'PC-B1: 192.168.2.20 /24',
      'PC-B2: 192.168.2.21 /24',
    ],
    testSteps: [
      {
        en: 'Ping from PC-A1 (192.168.2.10) across the Crossover trunk to PC-B2 (192.168.2.21).',
        si: 'PC-A1 සිට Crossover සබැඳිය හරහා PC-B2 (192.168.2.21) වෙත Ping කරන්න.',
      },
    ],
    expectedResult: {
      en: 'Frames travel across both switches and both switches populate their MAC tables.',
      si: 'දත්ත Switch දෙකම හරහා ගමන් කර MAC වගු යාවත්කාලීන වේ.',
    },
    build: () => {
      const swA = createDevice('switch-l2', 240, 210, []);
      swA.name = 'Switch-A';
      const swB = createDevice('switch-l2', 520, 210, [swA]);
      swB.name = 'Switch-B';
      const pcA1 = createDevice('pc', 80, 110, [swA, swB]);
      pcA1.name = 'PC-A1';
      pcA1.interfaces[0].ipAddress = '192.168.2.10';
      const pcA2 = createDevice('pc', 80, 310, [swA, swB, pcA1]);
      pcA2.name = 'PC-A2';
      pcA2.interfaces[0].ipAddress = '192.168.2.11';
      const pcB1 = createDevice('pc', 680, 110, [swA, swB, pcA1, pcA2]);
      pcB1.name = 'PC-B1';
      pcB1.interfaces[0].ipAddress = '192.168.2.20';
      const pcB2 = createDevice('pc', 680, 310, [swA, swB, pcA1, pcA2, pcB1]);
      pcB2.name = 'PC-B2';
      pcB2.interfaces[0].ipAddress = '192.168.2.21';

      return {
        devices: [swA, swB, pcA1, pcA2, pcB1, pcB2],
        connections: [
          connect(swA, 6, swB, 6, 'crossover'),
          connect(pcA1, 0, swA, 0, 'straight-through'),
          connect(pcA2, 0, swA, 1, 'straight-through'),
          connect(pcB1, 0, swB, 0, 'straight-through'),
          connect(pcB2, 0, swB, 1, 'straight-through'),
        ],
        groups: [],
      };
    },
  },

  // 4. 2 LANs Connected via Router
  {
    id: 'tpl-2-lans-router',
    number: 4,
    category: 'routing',
    title: {
      en: '4. 2 LANs Connected via Router',
      si: '4. Router එකකින් සම්බන්ධ කළ LAN 2ක්',
    },
    description: {
      en: 'Inter-subnet communication between 192.168.10.0/24 and 192.168.20.0/24 via Default Gateways.',
      si: 'Default Gateway භාවිතයෙන් 192.168.10.0/24 සහ 192.168.20.0/24 ජාල 2 Router මගින් සම්බන්ධ කිරීම.',
    },
    devicesSummary: 'Router-1, Switch-LAN1, Switch-LAN2, PC-LAN1, PC-LAN2',
    cablesSummary: 'Copper Straight-Through links',
    ipPlan: [
      'Router Gig0/0: 192.168.10.1 /24 (GW for LAN 1)',
      'Router Gig0/1: 192.168.20.1 /24 (GW for LAN 2)',
      'PC-LAN1: 192.168.10.10 /24 GW 192.168.10.1',
      'PC-LAN2: 192.168.20.10 /24 GW 192.168.20.1',
    ],
    testSteps: [
      {
        en: 'Ping from PC-LAN1 to PC-LAN2 (192.168.20.10) and run tracert 192.168.20.10.',
        si: 'PC-LAN1 සිට 192.168.20.10 වෙත Ping සහ tracert 192.168.20.10 පරීක්ෂා කරන්න.',
      },
    ],
    expectedResult: {
      en: 'Packets route through Router-1 Gig0/0 -> Gig0/1 cleanly.',
      si: 'දත්ත පැකට් Router-1 හරහා වෙනත් Subnet එකට සාර්ථකව ගමන් කරයි.',
    },
    build: () => {
      const rtr = createDevice('router', 380, 120, []);
      rtr.name = 'Router-1';
      rtr.interfaces[0].ipAddress = '192.168.10.1';
      rtr.interfaces[1].ipAddress = '192.168.20.1';

      const sw1 = createDevice('switch-l2', 200, 250, [rtr]);
      sw1.name = 'Switch-LAN1';
      const sw2 = createDevice('switch-l2', 560, 250, [rtr, sw1]);
      sw2.name = 'Switch-LAN2';

      const pc1 = createDevice('pc', 140, 390, [rtr, sw1, sw2]);
      pc1.name = 'PC-LAN1';
      pc1.interfaces[0].ipAddress = '192.168.10.10';
      pc1.defaultGateway = '192.168.10.1';

      const pc2 = createDevice('pc', 620, 390, [rtr, sw1, sw2, pc1]);
      pc2.name = 'PC-LAN2';
      pc2.interfaces[0].ipAddress = '192.168.20.10';
      pc2.defaultGateway = '192.168.20.1';

      return {
        devices: [rtr, sw1, sw2, pc1, pc2],
        connections: [
          connect(rtr, 0, sw1, 0, 'straight-through'),
          connect(rtr, 1, sw2, 0, 'straight-through'),
          connect(pc1, 0, sw1, 1, 'straight-through'),
          connect(pc2, 0, sw2, 1, 'straight-through'),
        ],
        groups: [],
      };
    },
  },

  // 5. Router with Multiple Networks (3 Subnets + Static/OSPF)
  {
    id: 'tpl-router-multi-net',
    number: 5,
    category: 'routing',
    title: {
      en: '5. Multi-Router WAN & 3 Networks (OSPF)',
      si: '5. Router 2ක් සහ ජාල 3ක් (OSPF)',
    },
    description: {
      en: 'Branch A (192.168.10.0/24) and HQ (10.10.20.0/24) joined over WAN (172.16.0.0/30) using OSPF routing.',
      si: 'WAN සබැඳියක් හරහා OSPF භාවිතයෙන් ශාඛා කාර්යාල ජාල 2ක් සම්බන්ධ කිරීම.',
    },
    devicesSummary: 'Router-Branch, Router-HQ, Switch-Branch, Switch-HQ, PC-Branch, Server-HQ',
    cablesSummary: 'Serial DCE/DTE WAN link + Ethernet Straight-Through LAN links',
    ipPlan: [
      'WAN Link: 172.16.0.1/30 <-> 172.16.0.2/30',
      'Branch LAN: 192.168.10.0/24 (GW .1)',
      'HQ LAN: 10.10.20.0/24 (GW .1)',
    ],
    testSteps: [
      {
        en: 'Run "show ip route" on Router-Branch to verify OSPF learned routes, then ping 10.10.20.50 from PC-Branch.',
        si: 'Router-Branch හි "show ip route" බලා PC-Branch සිට 10.10.20.50 වෙත Ping කරන්න.',
      },
    ],
    expectedResult: {
      en: 'OSPF converges routes dynamically and PC-Branch reaches Server-HQ across the Serial WAN.',
      si: 'OSPF මගින් මාර්ග හඳුනාගෙන WAN හරහා සම්බන්ධතාවය සාර්ථක වේ.',
    },
    build: () => {
      const r1 = createDevice('router', 250, 140, []);
      r1.name = 'Router-Branch';
      r1.routingProtocol = 'ospf';
      r1.interfaces[0].ipAddress = '192.168.10.1';
      r1.interfaces[4].ipAddress = '172.16.0.1';
      r1.interfaces[4].subnetMask = '255.255.255.252';

      const r2 = createDevice('router', 530, 140, [r1]);
      r2.name = 'Router-HQ';
      r2.routingProtocol = 'ospf';
      r2.interfaces[0].ipAddress = '10.10.20.1';
      r2.interfaces[4].ipAddress = '172.16.0.2';
      r2.interfaces[4].subnetMask = '255.255.255.252';

      const sw1 = createDevice('switch-l2', 170, 290, [r1, r2]);
      sw1.name = 'Switch-Branch';
      const sw2 = createDevice('switch-l2', 610, 290, [r1, r2, sw1]);
      sw2.name = 'Switch-HQ';

      const pc = createDevice('pc', 170, 420, [r1, r2, sw1, sw2]);
      pc.name = 'PC-Branch';
      pc.interfaces[0].ipAddress = '192.168.10.15';
      pc.defaultGateway = '192.168.10.1';

      const srv = createDevice('server', 610, 420, [r1, r2, sw1, sw2, pc]);
      srv.name = 'Server-HQ';
      srv.interfaces[0].ipAddress = '10.10.20.50';
      srv.defaultGateway = '10.10.20.1';

      return {
        devices: [r1, r2, sw1, sw2, pc, srv],
        connections: [
          connect(r1, 4, r2, 4, 'serial'),
          connect(r1, 0, sw1, 0, 'straight-through'),
          connect(r2, 0, sw2, 0, 'straight-through'),
          connect(pc, 0, sw1, 1, 'straight-through'),
          connect(srv, 0, sw2, 1, 'straight-through'),
        ],
        groups: [],
      };
    },
  },

  // 6. DHCP Server Setup
  {
    id: 'tpl-dhcp-setup',
    number: 6,
    category: 'services',
    title: {
      en: '6. DHCP Server Setup (DORA Lease Lab)',
      si: '6. DHCP Server සැකසීම',
    },
    description: {
      en: 'Configure and test automatic IPv4 assignment from DHCP-Server to three DHCP client workstations.',
      si: 'DHCP-Server මගින් පරිගණක 3කට ස්වයංක්‍රීයව IP ලිපින ලබාදීමේ පරීක්ෂණාගාරය.',
    },
    devicesSummary: 'Switch-1, DHCP-Server (192.168.30.10), PC-1, PC-2, Laptop-1',
    cablesSummary: 'Copper Straight-Through links to Switch-1',
    ipPlan: [
      'DHCP-Server: 192.168.30.10 /24 (Pool: 192.168.30.100+)',
      'Clients start unconfigured — click "Request DHCP" in Desktop -> IP Configuration',
    ],
    testSteps: [
      {
        en: 'Open PC-1 -> Desktop -> IP Configuration and click "Request DHCP".',
        si: 'PC-1 -> Desktop -> IP Configuration හි "Request DHCP" ක්ලික් කරන්න.',
      },
      {
        en: 'Repeat on PC-2 and Laptop-1, then ping between the leased IPs.',
        si: 'PC-2 සහ Laptop-1 සඳහාද එය සිදු කර Ping පරීක්ෂා කරන්න.',
      },
    ],
    expectedResult: {
      en: 'Clients receive sequential leases (192.168.30.100, .101, .102) with gateway and DNS.',
      si: 'උපාංගවලට ස්වයංක්‍රීයව 192.168.30.100+ IP ලිපින ලැබේ.',
    },
    build: () => {
      const sw = createDevice('switch-l2', 370, 210, []);
      sw.name = 'Switch-DHCP';

      const srv = createDevice('server', 370, 80, [sw]);
      srv.name = 'DHCP-Server';
      srv.interfaces[0].ipAddress = '192.168.30.10';
      if (srv.serverServices) {
        srv.serverServices.dhcp.enabled = true;
        srv.serverServices.dhcp.pools = [
          {
            id: generateId('pool'),
            poolName: 'Office-DHCP',
            network: '192.168.30.0',
            subnetMask: '255.255.255.0',
            startIp: '192.168.30.100',
            defaultGateway: '192.168.30.1',
            dnsServer: '192.168.30.10',
            maxUsers: 50,
            leaseMinutes: 1440,
            leases: [],
          },
        ];
      }

      const pc1 = createDevice('pc', 160, 350, [sw, srv]);
      pc1.name = 'PC-1';
      pc1.interfaces[0].dhcpEnabled = true;

      const pc2 = createDevice('pc', 370, 370, [sw, srv, pc1]);
      pc2.name = 'PC-2';
      pc2.interfaces[0].dhcpEnabled = true;

      const lap = createDevice('laptop', 580, 350, [sw, srv, pc1, pc2]);
      lap.name = 'Laptop-1';
      lap.interfaces[0].dhcpEnabled = true;

      return {
        devices: [sw, srv, pc1, pc2, lap],
        connections: [
          connect(srv, 0, sw, 0, 'straight-through'),
          connect(pc1, 0, sw, 1, 'straight-through'),
          connect(pc2, 0, sw, 2, 'straight-through'),
          connect(lap, 0, sw, 3, 'straight-through'),
        ],
        groups: [],
      };
    },
  },

  // 7. DNS Server Setup
  {
    id: 'tpl-dns-setup',
    number: 7,
    category: 'services',
    title: {
      en: '7. DNS Server Setup (Domain Resolution)',
      si: '7. DNS Server සැකසීම (Domain විසඳුම)',
    },
    description: {
      en: 'Test A-record and CNAME DNS name resolution over UDP port 53.',
      si: 'UDP Port 53 හරහා Domain නාම IP ලිපින බවට හැරවීම පරීක්ෂා කිරීම.',
    },
    devicesSummary: 'Switch-1, DNS-Server, App-Server, PC-Client',
    cablesSummary: 'Copper Straight-Through links',
    ipPlan: [
      'DNS-Server: 192.168.40.53 /24 (records: portal.prasatek.local, mail.prasatek.local)',
      'App-Server: 192.168.40.80 /24',
      'PC-Client: 192.168.40.10 /24 (DNS 192.168.40.53)',
    ],
    testSteps: [
      {
        en: 'Open PC-Client Command Prompt and type: nslookup portal.prasatek.local',
        si: 'PC-Client Command Prompt තුළ nslookup portal.prasatek.local යොදන්න.',
      },
    ],
    expectedResult: {
      en: 'DNS-Server answers with 192.168.40.80.',
      si: 'DNS-Server මගින් 192.168.40.80 ලිපිනය නිවැරදිව ලබා දේ.',
    },
    build: () => {
      const sw = createDevice('switch-l2', 370, 210, []);
      sw.name = 'Switch-1';

      const dns = createDevice('server', 200, 100, [sw]);
      dns.name = 'DNS-Server';
      dns.interfaces[0].ipAddress = '192.168.40.53';
      if (dns.serverServices) {
        dns.serverServices.dns.enabled = true;
        dns.serverServices.dns.records = [
          { id: generateId('dns'), domain: 'portal.prasatek.local', type: 'A', value: '192.168.40.80' },
          { id: generateId('dns'), domain: 'www.prasatek.local', type: 'CNAME', value: 'portal.prasatek.local' },
        ];
      }

      const app = createDevice('server', 550, 100, [sw, dns]);
      app.name = 'App-Server';
      app.interfaces[0].ipAddress = '192.168.40.80';

      const pc = createDevice('pc', 370, 360, [sw, dns, app]);
      pc.name = 'PC-Client';
      pc.interfaces[0].ipAddress = '192.168.40.10';
      pc.dnsServer = '192.168.40.53';

      return {
        devices: [sw, dns, app, pc],
        connections: [
          connect(dns, 0, sw, 0, 'straight-through'),
          connect(app, 0, sw, 1, 'straight-through'),
          connect(pc, 0, sw, 2, 'straight-through'),
        ],
        groups: [],
      };
    },
  },

  // 8. Web Server Setup (HTTP & HTTPS)
  {
    id: 'tpl-web-server',
    number: 8,
    category: 'services',
    title: {
      en: '8. Web Server Setup (HTTP :80 & HTTPS :443)',
      si: '8. Web Server සැකසීම (HTTP සහ HTTPS)',
    },
    description: {
      en: 'Test DNS lookup and Web Browser requests over plain HTTP (80) and TLS-secured HTTPS (443).',
      si: 'Web Browser මගින් HTTP (80) සහ TLS ආරක්ෂිත HTTPS (443) වෙබ් අඩවි පරීක්ෂා කිරීම.',
    },
    devicesSummary: 'Switch-Web, Web-Server (HTTP+HTTPS+DNS), PC-Browser',
    cablesSummary: 'Copper Straight-Through links',
    ipPlan: [
      'Web-Server: 192.168.50.80 /24 (DNS + HTTP :80 + HTTPS :443)',
      'PC-Browser: 192.168.50.10 /24 (DNS 192.168.50.80)',
    ],
    testSteps: [
      {
        en: 'Open PC-Browser -> Desktop -> Web Browser and test https://intranet.prasatek.local and http://intranet.prasatek.local',
        si: 'PC-Browser -> Web Browser විවෘත කර https://intranet.prasatek.local සහ http://intranet.prasatek.local පරීක්ෂා කරන්න.',
      },
    ],
    expectedResult: {
      en: 'HTTPS returns 200 OK with TLS 1.3 Verified certificate status.',
      si: 'HTTPS මගින් TLS 1.3 සහතිකය සමඟ 200 OK ප්‍රතිචාරය ලැබේ.',
    },
    build: () => {
      const sw = createDevice('switch-l2', 360, 210, []);
      sw.name = 'Switch-Web';

      const srv = createDevice('server', 560, 140, [sw]);
      srv.name = 'Web-Server';
      srv.interfaces[0].ipAddress = '192.168.50.80';
      if (srv.serverServices) {
        srv.serverServices.http.enabled = true;
        srv.serverServices.http.httpsEnabled = true;
        srv.serverServices.dns.enabled = true;
        srv.serverServices.dns.records = [
          { id: generateId('dns'), domain: 'intranet.prasatek.local', type: 'A', value: '192.168.50.80' },
        ];
      }

      const pc = createDevice('pc', 160, 210, [sw, srv]);
      pc.name = 'PC-Browser';
      pc.interfaces[0].ipAddress = '192.168.50.10';
      pc.dnsServer = '192.168.50.80';

      return {
        devices: [sw, srv, pc],
        connections: [
          connect(srv, 0, sw, 0, 'straight-through'),
          connect(pc, 0, sw, 1, 'straight-through'),
        ],
        groups: [],
      };
    },
  },

  // 9. Wireless Network Setup
  {
    id: 'tpl-wireless-net',
    number: 9,
    category: 'wireless',
    title: {
      en: '9. Wireless Network Setup (WPA2 Wi-Fi)',
      si: '9. රැහැන් රහිත ජාල සැකසීම (WPA2 Wi-Fi)',
    },
    description: {
      en: '802.11 Access Point bridged into a wired LAN serving Laptops, Tablets, and Smartphones.',
      si: 'Access Point එකක් හරහා Laptop, Tablet සහ Smartphone රැහැන් රහිතව සම්බන්ධ කිරීම.',
    },
    devicesSummary: 'Switch-1, Server-1, AP-WiFi, Laptop-1, Smartphone-1, Tablet-1',
    cablesSummary: 'Wireless Links (WPA2 PrasaTek-WiFi) + Wired uplink to Switch-1',
    ipPlan: [
      'Server-1: 192.168.60.50 /24',
      'Laptop-1 wlan0: 192.168.60.20 /24',
      'Smartphone-1 wlan0: 192.168.60.21 /24',
      'Tablet-1 wlan0: 192.168.60.22 /24',
    ],
    testSteps: [
      {
        en: 'Ping Server-1 (192.168.60.50) from Smartphone-1, then test changing SSID on Laptop-1 to see WPA2 enforcement.',
        si: 'Smartphone-1 සිට Server-1 (192.168.60.50) වෙත Ping කරන්න.',
      },
    ],
    expectedResult: {
      en: 'All matching-SSID WPA2 wireless devices reach the wired Server cleanly.',
      si: 'සමාන SSID සහ WPA2 මුරපදය ඇති සියලු උපාංග Server වෙත සම්බන්ධ වේ.',
    },
    build: () => {
      const sw = createDevice('switch-l2', 260, 200, []);
      sw.name = 'Switch-1';
      const srv = createDevice('server', 100, 200, [sw]);
      srv.name = 'Server-1';
      srv.interfaces[0].ipAddress = '192.168.60.50';

      const ap = createDevice('access-point', 440, 200, [sw, srv]);
      ap.name = 'AP-WiFi';

      const lap = createDevice('laptop', 620, 100, [sw, srv, ap]);
      lap.name = 'Laptop-1';
      lap.interfaces[1].ipAddress = '192.168.60.20';
      lap.wirelessClient = { ssid: 'PrasaTek-WiFi', passphrase: 'netlab123', signalStrength: 95 };

      const phn = createDevice('smartphone', 640, 210, [sw, srv, ap, lap]);
      phn.name = 'Smartphone-1';
      phn.interfaces[0].ipAddress = '192.168.60.21';
      phn.wirelessClient = { ssid: 'PrasaTek-WiFi', passphrase: 'netlab123', signalStrength: 90 };

      const tab = createDevice('tablet', 620, 320, [sw, srv, ap, lap, phn]);
      tab.name = 'Tablet-1';
      tab.interfaces[0].ipAddress = '192.168.60.22';
      tab.wirelessClient = { ssid: 'PrasaTek-WiFi', passphrase: 'netlab123', signalStrength: 88 };

      return {
        devices: [sw, srv, ap, lap, phn, tab],
        connections: [
          connect(srv, 0, sw, 0, 'straight-through'),
          connect(ap, 0, sw, 1, 'straight-through'),
          connect(lap, 1, ap, 1, 'wireless'),
          connect(phn, 0, ap, 1, 'wireless'),
          connect(tab, 0, ap, 1, 'wireless'),
        ],
        groups: [],
      };
    },
  },

  // 10. Small Office Network
  {
    id: 'tpl-small-office',
    number: 10,
    category: 'enterprise',
    title: {
      en: '10. Small Office (SOHO) Network',
      si: '10. කුඩා කාර්යාල ජාලය (SOHO)',
    },
    description: {
      en: 'Complete small business topology with Router + Switch + Office PCs + Network Printer + Wi-Fi + Local File Server.',
      si: 'Router, Switch, පරිගණක, Network Printer, Wi-Fi සහ File Server සහිත සම්පූර්ණ කුඩා කාර්යාල ජාලය.',
    },
    devicesSummary: 'Edge-Router, Office-Switch, File-Server, NetPrinter, PC-1, PC-2, AP-Office, Laptop',
    cablesSummary: 'Copper Straight-Through + Wireless 802.11',
    ipPlan: [
      'Edge-Router Gig0/0: 192.168.100.1 /24',
      'File-Server: 192.168.100.10 /24',
      'NetPrinter: 192.168.100.20 /24',
      'PC-1 (.30), PC-2 (.31), Laptop (.35)',
    ],
    testSteps: [
      {
        en: 'Send a Print job from PC-1 to 192.168.100.20 and access File Sharing \\\\Public on 192.168.100.10.',
        si: 'PC-1 සිට 192.168.100.20 වෙත Print කර File Sharing පරීක්ෂා කරන්න.',
      },
    ],
    expectedResult: {
      en: 'Printing, Web, and SMB File Sharing succeed across wired and wireless clients.',
      si: 'Printing, Web සහ SMB File Sharing සාර්ථකව ක්‍රියාත්මක වේ.',
    },
    build: () => {
      const rtr = createDevice('router', 380, 70, []);
      rtr.name = 'Edge-Router';
      rtr.interfaces[0].ipAddress = '192.168.100.1';

      const sw = createDevice('switch-l2', 380, 210, [rtr]);
      sw.name = 'Office-Switch';

      const srv = createDevice('server', 140, 140, [rtr, sw]);
      srv.name = 'File-Server';
      srv.interfaces[0].ipAddress = '192.168.100.10';
      srv.defaultGateway = '192.168.100.1';

      const prn = createDevice('network-printer', 620, 140, [rtr, sw, srv]);
      prn.name = 'NetPrinter';
      prn.interfaces[0].ipAddress = '192.168.100.20';
      prn.defaultGateway = '192.168.100.1';

      const pc1 = createDevice('pc', 140, 350, [rtr, sw, srv, prn]);
      pc1.name = 'PC-Admin';
      pc1.interfaces[0].ipAddress = '192.168.100.30';
      pc1.defaultGateway = '192.168.100.1';
      pc1.dnsServer = '192.168.100.10';

      const pc2 = createDevice('pc', 320, 370, [rtr, sw, srv, prn, pc1]);
      pc2.name = 'PC-Accounts';
      pc2.interfaces[0].ipAddress = '192.168.100.31';
      pc2.defaultGateway = '192.168.100.1';
      pc2.dnsServer = '192.168.100.10';

      const ap = createDevice('access-point', 530, 330, [rtr, sw, srv, prn, pc1, pc2]);
      ap.name = 'AP-Office';

      const lap = createDevice('laptop', 700, 350, [rtr, sw, srv, prn, pc1, pc2, ap]);
      lap.name = 'Manager-Laptop';
      lap.interfaces[1].ipAddress = '192.168.100.35';
      lap.defaultGateway = '192.168.100.1';
      lap.wirelessClient = { ssid: 'PrasaTek-WiFi', passphrase: 'netlab123', signalStrength: 94 };

      return {
        devices: [rtr, sw, srv, prn, pc1, pc2, ap, lap],
        connections: [
          connect(rtr, 0, sw, 0, 'straight-through'),
          connect(srv, 0, sw, 1, 'straight-through'),
          connect(prn, 0, sw, 2, 'straight-through'),
          connect(pc1, 0, sw, 3, 'straight-through'),
          connect(pc2, 0, sw, 4, 'straight-through'),
          connect(ap, 0, sw, 5, 'straight-through'),
          connect(lap, 1, ap, 1, 'wireless'),
        ],
        groups: [],
      };
    },
  },

  // 11. Enterprise Network Topology (Core + Firewall + DMZ + Staff LAN)
  {
    id: 'tpl-enterprise-topo',
    number: 11,
    category: 'enterprise',
    title: {
      en: '11. Enterprise Core, Firewall & DMZ',
      si: '11. Enterprise Firewall සහ DMZ ජාලය',
    },
    description: {
      en: 'Segmented corporate design separating Internal Staff LAN (10.1.0.0/24) and Public DMZ Servers (10.2.0.0/24) behind a stateful Firewall.',
      si: 'Firewall එකක් මගින් කාර්ය මණ්ඩල LAN (10.1.0.0/24) සහ DMZ සේවාදායක ජාලය (10.2.0.0/24) වෙන් කරන ආයතනික ජාලය.',
    },
    devicesSummary: 'Corp-Firewall, Internet-GW, Switch-Staff, Switch-DMZ, Staff-PC, Web-DMZ, FTP-DMZ',
    cablesSummary: 'Ethernet & Fiber uplinks',
    ipPlan: [
      'Staff LAN: 10.1.0.0/24 (FW Inside 10.1.0.1)',
      'DMZ LAN: 10.2.0.0/24 (FW DMZ 10.2.0.1)',
      'WAN Outside: 203.0.113.2/30 <-> Internet-GW .1',
    ],
    testSteps: [
      {
        en: 'From Staff-PC (10.1.0.10), browse https://10.2.0.50 (Web-DMZ) and test FTP on 10.2.0.51.',
        si: 'Staff-PC සිට Web-DMZ (10.2.0.50) සහ FTP-DMZ (10.2.0.51) වෙත පිවිසෙන්න.',
      },
    ],
    expectedResult: {
      en: 'Segmented L3 routing isolates broadcast domains while allowing approved traffic across Corp-Firewall.',
      si: 'Corp-Firewall හරහා ආරක්ෂිතව DMZ සේවාවන් වෙත පිවිසේ.',
    },
    build: () => {
      const inet = createDevice('internet-cloud', 400, 60, []);
      inet.name = 'Internet-GW';
      inet.interfaces[0].ipAddress = '203.0.113.1';
      inet.interfaces[0].subnetMask = '255.255.255.252';

      const fw = createDevice('firewall', 400, 180, [inet]);
      fw.name = 'Corp-Firewall';
      fw.routingProtocol = 'ospf';
      fw.interfaces[0].ipAddress = '203.0.113.2';
      fw.interfaces[0].subnetMask = '255.255.255.252';
      fw.interfaces[1].ipAddress = '10.1.0.1';
      fw.interfaces[2].ipAddress = '10.2.0.1';

      const swStaff = createDevice('switch-l2', 200, 290, [inet, fw]);
      swStaff.name = 'Switch-Staff';
      const swDmz = createDevice('switch-l2', 600, 290, [inet, fw, swStaff]);
      swDmz.name = 'Switch-DMZ';

      const staffPc = createDevice('pc', 140, 420, [inet, fw, swStaff, swDmz]);
      staffPc.name = 'Staff-PC';
      staffPc.interfaces[0].ipAddress = '10.1.0.10';
      staffPc.defaultGateway = '10.1.0.1';

      const webDmz = createDevice('server', 520, 420, [inet, fw, swStaff, swDmz, staffPc]);
      webDmz.name = 'Web-DMZ';
      webDmz.interfaces[0].ipAddress = '10.2.0.50';
      webDmz.defaultGateway = '10.2.0.1';

      const ftpDmz = createDevice('server', 680, 420, [inet, fw, swStaff, swDmz, staffPc, webDmz]);
      ftpDmz.name = 'FTP-DMZ';
      ftpDmz.interfaces[0].ipAddress = '10.2.0.51';
      ftpDmz.defaultGateway = '10.2.0.1';

      return {
        devices: [inet, fw, swStaff, swDmz, staffPc, webDmz, ftpDmz],
        connections: [
          connect(inet, 0, fw, 0, 'straight-through'),
          connect(fw, 1, swStaff, 0, 'straight-through'),
          connect(fw, 2, swDmz, 0, 'straight-through'),
          connect(staffPc, 0, swStaff, 1, 'straight-through'),
          connect(webDmz, 0, swDmz, 1, 'straight-through'),
          connect(ftpDmz, 0, swDmz, 2, 'straight-through'),
        ],
        groups: [],
      };
    },
  },

  // 12. VLAN Configuration Lab
  {
    id: 'tpl-vlan-config',
    number: 12,
    category: 'enterprise',
    title: {
      en: '12. VLAN Isolation & Trunking Lab',
      si: '12. VLAN වෙන් කිරීම සහ Trunking',
    },
    description: {
      en: 'Demonstrates 802.1Q VLAN isolation: Engineering (VLAN 10) devices communicate across an 802.1Q trunk while Sales (VLAN 20) stays isolated at Layer 2.',
      si: 'VLAN 10 (Engineering) සහ VLAN 20 (Sales) 802.1Q Trunk එකක් හරහා වෙන් කර තැබීම.',
    },
    devicesSummary: 'Switch-Core1, Switch-Core2, Eng-1, Eng-2, Sales-1, Sales-2',
    cablesSummary: '802.1Q Trunk Crossover link + VLAN Access ports',
    ipPlan: [
      'VLAN 10 (Engineering): Eng-1 (192.168.10.11), Eng-2 (192.168.10.12)',
      'VLAN 20 (Sales): Sales-1 (192.168.10.21), Sales-2 (192.168.10.22)',
    ],
    testSteps: [
      {
        en: 'Ping Eng-2 from Eng-1 (succeeds). Then try pinging Sales-1 from Eng-1 (blocked by VLAN separation).',
        si: 'Eng-1 සිට Eng-2 වෙත Ping (සාර්ථකයි), Eng-1 සිට Sales-1 වෙත Ping (VLAN මගින් අවහිර වේ).',
      },
    ],
    expectedResult: {
      en: 'Same-VLAN hosts talk over the trunk; different-VLAN hosts are strictly isolated at L2.',
      si: 'එකම VLAN හි උපාංග සන්නිවේදනය කරන අතර වෙනස් VLAN වෙන් වේ.',
    },
    build: () => {
      const sw1 = createDevice('switch-l2', 260, 210, []);
      sw1.name = 'Switch-Core1';
      sw1.vlans = [
        { id: 1, name: 'default' },
        { id: 10, name: 'Engineering' },
        { id: 20, name: 'Sales' },
      ];
      sw1.interfaces[0].accessVlan = 10;
      sw1.interfaces[1].accessVlan = 20;
      sw1.interfaces[6].vlanMode = 'trunk';
      sw1.interfaces[6].trunkAllowedVlans = [1, 10, 20];

      const sw2 = createDevice('switch-l2', 520, 210, [sw1]);
      sw2.name = 'Switch-Core2';
      sw2.vlans = [
        { id: 1, name: 'default' },
        { id: 10, name: 'Engineering' },
        { id: 20, name: 'Sales' },
      ];
      sw2.interfaces[0].accessVlan = 10;
      sw2.interfaces[1].accessVlan = 20;
      sw2.interfaces[6].vlanMode = 'trunk';
      sw2.interfaces[6].trunkAllowedVlans = [1, 10, 20];

      const eng1 = createDevice('pc', 90, 110, [sw1, sw2]);
      eng1.name = 'Eng-1 (V10)';
      eng1.interfaces[0].ipAddress = '192.168.10.11';

      const sales1 = createDevice('pc', 90, 310, [sw1, sw2, eng1]);
      sales1.name = 'Sales-1 (V20)';
      sales1.interfaces[0].ipAddress = '192.168.10.21';

      const eng2 = createDevice('pc', 690, 110, [sw1, sw2, eng1, sales1]);
      eng2.name = 'Eng-2 (V10)';
      eng2.interfaces[0].ipAddress = '192.168.10.12';

      const sales2 = createDevice('pc', 690, 310, [sw1, sw2, eng1, sales1, eng2]);
      sales2.name = 'Sales-2 (V20)';
      sales2.interfaces[0].ipAddress = '192.168.10.22';

      return {
        devices: [sw1, sw2, eng1, sales1, eng2, sales2],
        connections: [
          connect(sw1, 6, sw2, 6, 'crossover'),
          connect(eng1, 0, sw1, 0, 'straight-through'),
          connect(sales1, 0, sw1, 1, 'straight-through'),
          connect(eng2, 0, sw2, 0, 'straight-through'),
          connect(sales2, 0, sw2, 1, 'straight-through'),
        ],
        groups: [],
      };
    },
  },

  // 13. Inter-VLAN Routing Setup
  {
    id: 'tpl-inter-vlan',
    number: 13,
    category: 'routing',
    title: {
      en: '13. Inter-VLAN Routing Setup',
      si: '13. Inter-VLAN Routing සැකසීම',
    },
    description: {
      en: 'Routes traffic between isolated VLAN 10 (192.168.10.0/24) and VLAN 20 (192.168.20.0/24) through Router gateway ports.',
      si: 'වෙන් කළ VLAN 10 සහ VLAN 20 ජාල අතර Router Gateway හරහා සන්නිවේදනය ඇති කිරීම.',
    },
    devicesSummary: 'Router-GW, Switch-VLAN, PC-VLAN10, PC-VLAN20',
    cablesSummary: 'Separate VLAN 10 & VLAN 20 access uplinks from Switch-VLAN to Router-GW',
    ipPlan: [
      'VLAN 10 GW (Router Gig0/0): 192.168.10.1 /24',
      'VLAN 20 GW (Router Gig0/1): 192.168.20.1 /24',
      'PC-VLAN10: 192.168.10.10 /24 -> GW .1',
      'PC-VLAN20: 192.168.20.10 /24 -> GW .1',
    ],
    testSteps: [
      {
        en: 'Ping from PC-VLAN10 to PC-VLAN20 (192.168.20.10) to verify Inter-VLAN L3 routing.',
        si: 'PC-VLAN10 සිට PC-VLAN20 (192.168.20.10) වෙත Ping කර Inter-VLAN routing තහවුරු කරන්න.',
      },
    ],
    expectedResult: {
      en: 'Switch enforces L2 VLAN separation while Router-GW routes packets between VLAN 10 and VLAN 20.',
      si: 'Switch මගින් VLAN වෙන් කර Router-GW හරහා VLAN 10 සහ 20 සම්බන්ධ වේ.',
    },
    build: () => {
      const rtr = createDevice('router', 380, 90, []);
      rtr.name = 'Router-GW';
      rtr.interfaces[0].ipAddress = '192.168.10.1';
      rtr.interfaces[1].ipAddress = '192.168.20.1';

      const sw = createDevice('switch-l2', 380, 230, [rtr]);
      sw.name = 'Switch-VLAN';
      sw.vlans = [
        { id: 1, name: 'default' },
        { id: 10, name: 'Users-V10' },
        { id: 20, name: 'Finance-V20' },
      ];
      sw.interfaces[0].accessVlan = 10; // Router Gig0/0
      sw.interfaces[1].accessVlan = 20; // Router Gig0/1
      sw.interfaces[2].accessVlan = 10; // PC1
      sw.interfaces[3].accessVlan = 20; // PC2

      const pc10 = createDevice('pc', 180, 380, [rtr, sw]);
      pc10.name = 'PC-VLAN10';
      pc10.interfaces[0].ipAddress = '192.168.10.10';
      pc10.defaultGateway = '192.168.10.1';

      const pc20 = createDevice('pc', 580, 380, [rtr, sw, pc10]);
      pc20.name = 'PC-VLAN20';
      pc20.interfaces[0].ipAddress = '192.168.20.10';
      pc20.defaultGateway = '192.168.20.1';

      return {
        devices: [rtr, sw, pc10, pc20],
        connections: [
          connect(rtr, 0, sw, 0, 'straight-through'),
          connect(rtr, 1, sw, 1, 'straight-through'),
          connect(pc10, 0, sw, 2, 'straight-through'),
          connect(pc20, 0, sw, 3, 'straight-through'),
        ],
        groups: [],
      };
    },
  },

  // 14. Basic Server-Client Setup
  {
    id: 'tpl-server-client',
    number: 14,
    category: 'services',
    title: {
      en: '14. Server-Client Services Lab (FTP, SMB, HTTP, Email)',
      si: '14. Server-Client සේවා පරීක්ෂණාගාරය',
    },
    description: {
      en: 'All-in-one Server-Client lab ready to test FTP upload/download, SMB shared folders, Web HTTPS, Email, and Print Queue.',
      si: 'FTP, SMB File Sharing, Web HTTPS, Email සහ Print සේවාවන් අත්හදා බැලීමට සූදානම් ජාලය.',
    },
    devicesSummary: 'Switch-Core, Corp-Server, NetPrinter, PC-Client',
    cablesSummary: 'Copper Straight-Through links',
    ipPlan: [
      'Corp-Server: 192.168.10.50 /24',
      'NetPrinter: 192.168.10.60 /24',
      'PC-Client: 192.168.10.10 /24 (DNS 192.168.10.50)',
    ],
    testSteps: [
      {
        en: 'Double-click PC-Client -> Desktop -> test File Sharing (192.168.10.50), FTP Client (admin/netlab), and Web Browser (https://intranet.prasatek.local).',
        si: 'PC-Client විවෘත කර File Sharing, FTP Client සහ Web Browser පරීක්ෂා කරන්න.',
      },
    ],
    expectedResult: {
      en: 'FTP transfers, SMB folder writes, Email delivery, and Print jobs all succeed with live packet animations.',
      si: 'FTP, SMB ගොනු හුවමාරු, Email සහ Print සියල්ල සජීවී පැකට් ගමනාගමනය සමඟ ක්‍රියාත්මක වේ.',
    },
    build: () => {
      const sw = createDevice('switch-l2', 370, 210, []);
      sw.name = 'Switch-Core';

      const srv = createDevice('server', 580, 120, [sw]);
      srv.name = 'Corp-Server';
      srv.interfaces[0].ipAddress = '192.168.10.50';

      const prn = createDevice('network-printer', 580, 320, [sw, srv]);
      prn.name = 'NetPrinter';
      prn.interfaces[0].ipAddress = '192.168.10.60';

      const pc = createDevice('pc', 160, 210, [sw, srv, prn]);
      pc.name = 'PC-Client';
      pc.interfaces[0].ipAddress = '192.168.10.10';
      pc.dnsServer = '192.168.10.50';

      return {
        devices: [sw, srv, prn, pc],
        connections: [
          connect(srv, 0, sw, 0, 'straight-through'),
          connect(prn, 0, sw, 1, 'straight-through'),
          connect(pc, 0, sw, 2, 'straight-through'),
        ],
        groups: [],
      };
    },
  },
];
