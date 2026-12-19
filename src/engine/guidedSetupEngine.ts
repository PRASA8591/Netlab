import { isSameSubnet, isValidIPv4, isValidSubnetMask } from './ipUtils';
import {
  evaluateAcls,
  evaluateConnectionStatus,
  simulateDnsLookup,
  simulateFileShareList,
  simulateFtpConnect,
  simulateHttpRequest,
  simulatePing,
  simulatePrintJob,
} from './simulationEngine';
import type { BilingualText } from '../types/academy';
import type { DeviceType, NetworkDevice, TopologyState } from '../types/network';
import type { DesktopAppId } from '../components/modals/DeviceConfigModal';
import { NETWORK_GUIDED_TASKS_EXTRA } from './guidedTasks/networkTasksExtra';
import { NETWORK_GUIDED_TASKS_PRO } from './guidedTasks/networkTasksPro';

export interface GuidedStepValidationResult {
  passed: boolean;
  feedback: BilingualText;
}

export interface GuidedStep {
  id: string;
  title: BilingualText;
  instruction: BilingualText;
  why: BilingualText;
  portHint?: string;
  autoOpenModal?: {
    deviceMatcher: (dev: NetworkDevice) => boolean;
    tab?: string;
    desktopApp?: DesktopAppId;
  };
  findTargetDevice?: (topology: TopologyState) => NetworkDevice | undefined;
  validate: (topology: TopologyState) => GuidedStepValidationResult;
}

export type GuidedCategoryId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';

export interface GuidedCategoryMeta {
  id: GuidedCategoryId;
  label: BilingualText;
  description: BilingualText;
}

export interface GuidedRequiredDeviceSpec {
  type: DeviceType;
  label: BilingualText;
  count: number;
  suggestedIp?: string;
}

export interface GuidedTrack {
  id: string;
  categoryId?: GuidedCategoryId;
  difficulty?: 'Beginner' | 'Intermediate' | 'Advanced' | 'Professional';
  estimatedMinutes?: number;
  name: BilingualText;
  summary: BilingualText;
  requiredDevices?: GuidedRequiredDeviceSpec[];
  requiredCables?: BilingualText;
  requiredConfig?: BilingualText;
  expectedResult?: BilingualText;
  buildPracticeStarter?: () => TopologyState;
  steps: GuidedStep[];
}

export const GUIDED_CATEGORIES: GuidedCategoryMeta[] = [
  {
    id: 'A',
    label: { en: 'A. Basic Networking', si: 'A. මූලික ජාලකරණය' },
    description: {
      en: 'Single LANs, switches, hubs, and verified IPv4 ping connectivity.',
      si: 'Switch, Hub සහ IPv4 Ping සමඟ මූලික LAN ජාල ගොඩනැඟීම.',
    },
  },
  {
    id: 'B',
    label: { en: 'B. Printer Networking', si: 'B. මුද්‍රණ යන්ත්‍ර ජාලකරණය' },
    description: {
      en: 'Wired & wireless network printers, paper/queue controls, and print jobs.',
      si: 'Wired සහ Wireless Network Printer සම්බන්ධ කර මුද්‍රණ කටයුතු සිදු කිරීම.',
    },
  },
  {
    id: 'C',
    label: { en: 'C. File Sharing (SMB / FTP)', si: 'C. ගොනු හුවමාරුව (SMB / FTP)' },
    description: {
      en: 'Shared network folders with read/write permissions and FTP file transfers.',
      si: 'SMB File Share සහ FTP සේවාදායක මඟින් ගොනු හුවමාරු කිරීම.',
    },
  },
  {
    id: 'D',
    label: { en: 'D. Server Config', si: 'D. සේවාදායක වින්‍යාසය' },
    description: {
      en: 'DHCP automatic IP leases, DNS domain resolution, HTTP/HTTPS, and Email servers.',
      si: 'DHCP, DNS, Web (HTTP/HTTPS) සහ Email සේවාදායක සැකසීම.',
    },
  },
  {
    id: 'E',
    label: { en: 'E. Firewall & Security', si: 'E. ෆයර්වෝල් සහ ආරක්ෂාව' },
    description: {
      en: 'Inbound/outbound ACL rules, port filtering, rule order priority, and DMZ access.',
      si: 'Firewall ACL නීති, Port පෙරහන් සහ නීති ප්‍රමුඛතාවය පරීක්ෂා කිරීම.',
    },
  },
  {
    id: 'F',
    label: { en: 'F. Routing & IP Config', si: 'F. රවුටින් සහ IP වින්‍යාසය' },
    description: {
      en: 'Multi-subnet routers, static & RIPv2 routes, and Inter-VLAN trunking.',
      si: 'බහු Subnet Router, Static/RIPv2 මාර්ග සහ VLAN Trunk සැකසීම.',
    },
  },
  {
    id: 'G',
    label: { en: 'G. Network Troubleshooting', si: 'G. ජාල දෝෂ නිරාකරණය' },
    description: {
      en: 'Diagnose & fix duplicate IPs, shutdown links, wrong cables, and missing gateways.',
      si: 'IP ගැටුම්, Shutdown Port, වැරදි කේබල් සහ Gateway දෝෂ හඳුනාගෙන නිවැරදි කිරීම.',
    },
  },
  {
    id: 'H',
    label: { en: 'H. Advanced Networking', si: 'H. උසස් ජාලකරණය' },
    description: {
      en: 'Fiber backbones, OSPF convergence, NAT overload, and full branch office builds.',
      si: 'Fiber Backbone, OSPF, NAT සහ සම්පූර්ණ ආයතනික ජාල ගොඩනැඟීම.',
    },
  },
];

// ---------- Shared Topology Inspection Helpers ----------

function getAllConnectedDevices(topology: TopologyState, deviceId: string): boolean {
  return topology.connections.some(
    (c) => c.sourceDeviceId === deviceId || c.targetDeviceId === deviceId
  );
}

function getPcs(topology: TopologyState): NetworkDevice[] {
  return topology.devices.filter((d) => d.type === 'pc' || d.type === 'laptop');
}

function getSwitches(topology: TopologyState): NetworkDevice[] {
  return topology.devices.filter((d) => d.type === 'switch-l2' || d.type === 'switch-l3');
}

function getRouters(topology: TopologyState): NetworkDevice[] {
  return topology.devices.filter((d) => d.type === 'router' || d.type === 'wireless-router');
}

function getServers(topology: TopologyState): NetworkDevice[] {
  return topology.devices.filter((d) => d.type === 'server');
}

function getPrinters(topology: TopologyState): NetworkDevice[] {
  return topology.devices.filter((d) => d.type === 'printer' || d.type === 'network-printer');
}

function getFirewalls(topology: TopologyState): NetworkDevice[] {
  return topology.devices.filter((d) => d.type === 'firewall' || d.type === 'router');
}

function firstValidIp(dev?: NetworkDevice): string {
  return (
    dev?.interfaces.find((i) => i.isL3 && i.adminUp && isValidIPv4(i.ipAddress))?.ipAddress.trim() ||
    ''
  );
}

function hasLinkBetween(topo: TopologyState, aId: string, bId: string): boolean {
  return topo.connections.some(
    (c) =>
      (c.sourceDeviceId === aId && c.targetDeviceId === bId) ||
      (c.targetDeviceId === aId && c.sourceDeviceId === bId)
  );
}

function findDuplicateIps(topo: TopologyState): Array<{ ip: string; devices: string[] }> {
  const map = new Map<string, string[]>();
  for (const dev of topo.devices) {
    for (const iface of dev.interfaces) {
      const ip = iface.ipAddress.trim();
      if (iface.isL3 && iface.adminUp && isValidIPv4(ip)) {
        const list = map.get(ip) || [];
        list.push(`${dev.name} (${iface.name})`);
        map.set(ip, list);
      }
    }
  }
  const dupes: Array<{ ip: string; devices: string[] }> = [];
  for (const [ip, devs] of map.entries()) {
    if (devs.length > 1) dupes.push({ ip, devices: devs });
  }
  return dupes;
}

function countDownLinks(topo: TopologyState): string[] {
  const issues: string[] = [];
  for (const c of topo.connections) {
    const st = evaluateConnectionStatus(c, topo.devices);
    if (!st.isUp && st.reason) issues.push(st.reason);
  }
  return issues;
}

export function checkRequiredDevicesStatus(
  track: GuidedTrack,
  topology: TopologyState
): Array<{
  spec: GuidedRequiredDeviceSpec;
  placed: number;
  satisfied: boolean;
}> {
  const specs = track.requiredDevices || [];
  return specs.map((spec) => {
    const placed = topology.devices.filter((d) => {
      if (spec.type === 'pc') return d.type === 'pc' || d.type === 'laptop';
      if (spec.type === 'switch-l2') return d.type === 'switch-l2' || d.type === 'switch-l3';
      if (spec.type === 'printer') return d.type === 'printer' || d.type === 'network-printer';
      return d.type === spec.type;
    }).length;
    return { spec, placed, satisfied: placed >= spec.count };
  });
}

// ---------- Track 1 (Preserved 12-Step Beginner Track) + Category A-H Dynamic Catalog ----------

const TRACK_BEGINNER_LAN: GuidedTrack = {
  id: 'beginner-lan',
  categoryId: 'A',
  difficulty: 'Beginner',
  estimatedMinutes: 8,
  name: {
    en: 'Track 1: Build Your First LAN (2 PCs + Switch)',
    si: 'පළමු පියවර: PC 2ක් සහ Switch LAN ජාලය සෑදීම',
  },
  summary: {
    en: '12 beginner-friendly guided steps from an empty canvas to verified Ping communication.',
    si: 'හිස් පුවරුවක සිට සාර්ථක Ping පරීක්ෂාවක් දක්වා ආධුනික පියවර 12ක මඟපෙන්වීම.',
  },
  requiredDevices: [
    { type: 'switch-l2', label: { en: 'Layer 2 Switch', si: 'Layer 2 Switch' }, count: 1 },
    { type: 'pc', label: { en: 'PC Workstation', si: 'PC පරිගණක' }, count: 2, suggestedIp: '192.168.1.10 - .11' },
  ],
  requiredCables: {
    en: '2× Copper Straight-Through Ethernet patch cables (eth0 -> Fa0/1, eth0 -> Fa0/2)',
    si: 'Copper Straight-Through Ethernet කේබල් 2ක්',
  },
  requiredConfig: {
    en: 'PC-1: 192.168.1.10/24 · PC-2: 192.168.1.11/24 (same subnet)',
    si: 'PC-1: 192.168.1.10/24 · PC-2: 192.168.1.11/24',
  },
  expectedResult: {
    en: 'Both links green/active and Ping PC-1 -> PC-2 returns Echo Reply.',
    si: 'සබැඳි කොළ පැහැයෙන් සක්‍රිය වී PC-1 සිට PC-2 වෙත Ping සාර්ථක වීම.',
  },
  steps: [
    {
      id: 'step-welcome',
      title: { en: 'Prepare Workspace', si: 'වැඩබිම සූදානම් කිරීම' },
      instruction: {
        en: 'You are in Guided Network Setup Mode. We will build a working 2-PC + Switch network step by step. Click Next when ready.',
        si: 'ඔබ මඟපෙන්වන ජාල සැකසුම් ප්‍රකාරයේ සිටී. අපි පියවරෙන් පියවර PC 2ක් සහ Switch ජාලයක් ගොඩනඟමු. ඉදිරියට යාමට Next ක්ලික් කරන්න.',
      },
      why: {
        en: 'Building a small Switch + 2 PCs LAN is the foundation of every office and enterprise network.',
        si: 'Switch එකක් සහ පරිගණක 2ක් සම්බන්ධ කිරීම සෑම කාර්යාල ජාලයකම මූලික පදනමයි.',
      },
      validate: () => ({
        passed: true,
        feedback: { en: 'Workspace ready!', si: 'වැඩබිම සූදානම්!' },
      }),
    },
    {
      id: 'step-add-switch',
      title: { en: 'Place a Layer 2 Switch', si: 'Layer 2 Switch එකක් එක් කරන්න' },
      instruction: {
        en: 'In the left Device Library under "Network Devices", drag or click "Layer 2 Switch" to add Switch-1 onto the canvas.',
        si: 'වම්පස ඇති "Network Devices" යටතේ "Layer 2 Switch" ක්ලික් කර හෝ ඇද දමා Switch එකක් එක් කරන්න.',
      },
      why: {
        en: 'A Switch connects multiple wired devices together and forwards Ethernet frames using MAC addresses.',
        si: 'Switch එකක් මගින් උපාංග කිහිපයක් එකට සම්බන්ධ කර MAC ලිපින අනුව දත්ත යවයි.',
      },
      portHint: 'Target: Add L2 Switch',
      validate: (topo) => {
        const sw = getSwitches(topo);
        return sw.length >= 1
          ? { passed: true, feedback: { en: `Detected ${sw[0].name} on canvas.`, si: `${sw[0].name} හඳුනා ගන්නා ලදී.` } }
          : {
              passed: false,
              feedback: {
                en: 'Add at least 1 Layer 2 Switch from the left sidebar to continue.',
                si: 'ඉදිරියට යාමට වම්පසින් Layer 2 Switch එකක් එක් කරන්න.',
              },
            };
      },
    },
    {
      id: 'step-add-pc1',
      title: { en: 'Add First Workstation (PC 1)', si: 'පළමු පරිගණකය (PC 1) එක් කරන්න' },
      instruction: {
        en: 'Under "End Devices", drag or click "PC Workstation" to add your first PC onto the left side of the Switch.',
        si: '"End Devices" යටතේ "PC Workstation" ක්ලික් කර Switch එකේ වම්පසට පළමු පරිගණකය එක් කරන්න.',
      },
      why: {
        en: 'End devices (PCs, Laptops) originate and receive user network traffic.',
        si: 'PC හෝ Laptop වැනි End Devices මගින් ජාල දත්ත නිර්මාණය කර ලබා ගනී.',
      },
      validate: (topo) => {
        const pcs = getPcs(topo);
        return pcs.length >= 1
          ? { passed: true, feedback: { en: `First host ready: ${pcs[0].name}.`, si: `පළමු උපාංගය සූදානම්: ${pcs[0].name}.` } }
          : {
              passed: false,
              feedback: { en: 'Add 1 PC Workstation from End Devices.', si: 'End Devices වලින් PC 1ක් එක් කරන්න.' },
            };
      },
    },
    {
      id: 'step-add-pc2',
      title: { en: 'Add Second Workstation (PC 2)', si: 'දෙවන පරිගණකය (PC 2) එක් කරන්න' },
      instruction: {
        en: 'Add a second "PC Workstation" on the right side of your Switch so we have two hosts to test.',
        si: 'පරීක්ෂා කිරීම සඳහා Switch එකේ දකුණුපසට දෙවන "PC Workstation" එකක් එක් කරන්න.',
      },
      why: {
        en: 'Communication always requires at least two endpoints on the network.',
        si: 'සන්නිවේදනයක් සඳහා අවම වශයෙන් ජාල උපාංග 2ක් අවශ්‍ය වේ.',
      },
      validate: (topo) => {
        const pcs = getPcs(topo);
        return pcs.length >= 2
          ? { passed: true, feedback: { en: `Found ${pcs[0].name} and ${pcs[1].name}.`, si: `${pcs[0].name} සහ ${pcs[1].name} හඳුනා ගන්නා ලදී.` } }
          : {
              passed: false,
              feedback: {
                en: `Need 2 PC/Laptop workstations (currently ${pcs.length}).`,
                si: `PC/Laptop 2ක් අවශ්‍යයි (දැනට ඇත්තේ ${pcs.length}කි).`,
              },
            };
      },
    },
    {
      id: 'step-power-check',
      title: { en: 'Verify All Devices Are Powered On', si: 'සියලු උපාංග ක්‍රියාත්මක බව තහවුරු කරන්න' },
      instruction: {
        en: 'Ensure the Switch and both PCs are Powered On (full brightness, not dimmed).',
        si: 'Switch එක සහ PC දෙකම Powered On (ක්‍රියාත්මක) තත්ත්වයේ ඇති බව තහවුරු කරන්න.',
      },
      why: {
        en: 'An unpowered network interface drops all Layer 1 electrical signals and keeps links down.',
        si: 'විදුලිය නොමැති උපාංගයක සම්බන්ධතා අක්‍රිය වේ.',
      },
      validate: (topo) => {
        const sw = getSwitches(topo)[0];
        const pcs = getPcs(topo);
        if (!sw || pcs.length < 2) {
          return { passed: false, feedback: { en: 'Place Switch and 2 PCs first.', si: 'පළමුව Switch සහ PC 2 එක් කරන්න.' } };
        }
        const off = [sw, pcs[0], pcs[1]].find((d) => !d.powerOn);
        return off
          ? { passed: false, feedback: { en: `${off.name} is powered off — turn it on in Properties.`, si: `${off.name} ක්‍රියා විරහිතයි — Properties හි On කරන්න.` } }
          : { passed: true, feedback: { en: 'All 3 devices are powered on.', si: 'උපාංග 3ම ක්‍රියාත්මකයි.' } };
      },
    },
    {
      id: 'step-cable-pc1',
      title: { en: 'Connect PC 1 to Switch', si: 'PC 1 Switch එකට සම්බන්ධ කරන්න' },
      instruction: {
        en: 'Select the "Connect" tool and "Copper Straight-Through" cable. Click PC 1 (eth0), then click the Switch (Fa0/1).',
        si: '"Connect" සහ "Copper Straight-Through" තෝරා, PC 1 (eth0) සිට Switch (Fa0/1) වෙත ක්ලික් කර සම්බන්ධ කරන්න.',
      },
      why: {
        en: 'Connecting unlike devices (PC to Switch) uses a Copper Straight-Through Ethernet patch cable.',
        si: 'PC එකක් Switch එකකට සම්බන්ධ කිරීමට Copper Straight-Through කේබලය භාවිතා වේ.',
      },
      portHint: 'Connect eth0 -> Switch Fa0/1',
      findTargetDevice: (topo) => getPcs(topo)[0],
      validate: (topo) => {
        const pc1 = getPcs(topo)[0];
        const sw = getSwitches(topo)[0];
        if (!pc1 || !sw) return { passed: false, feedback: { en: 'Missing PC 1 or Switch.', si: 'PC 1 හෝ Switch නොමැත.' } };
        const linked = hasLinkBetween(topo, pc1.id, sw.id);
        return linked
          ? { passed: true, feedback: { en: `${pc1.name} is linked to ${sw.name}.`, si: `${pc1.name} සම්බන්ධ විය.` } }
          : {
              passed: false,
              feedback: {
                en: `Connect ${pc1.name} to ${sw.name} using Copper Straight-Through cable.`,
                si: `${pc1.name} සහ ${sw.name} කේබලයකින් සම්බන්ධ කරන්න.`,
              },
            };
      },
    },
    {
      id: 'step-cable-pc2',
      title: { en: 'Connect PC 2 to Switch', si: 'PC 2 Switch එකට සම්බන්ධ කරන්න' },
      instruction: {
        en: 'Keep the "Connect" tool selected. Click PC 2 (eth0), then click the Switch (Fa0/2) so the link turns green.',
        si: '"Connect" මෙවලමෙන් PC 2 (eth0) සිට Switch (Fa0/2) වෙත සම්බන්ධ කරන්න (කොළ පැහැති සබැඳියක් දිස්වේ).',
      },
      why: {
        en: 'Each PC needs its own dedicated Switch port so frames can be switched without collisions.',
        si: 'සෑම PC එකකටම වෙනම Switch Port එකක් තිබීමෙන් ගැටුම් (Collisions) වළකී.',
      },
      portHint: 'Connect eth0 -> Switch Fa0/2',
      findTargetDevice: (topo) => getPcs(topo)[1],
      validate: (topo) => {
        const pc2 = getPcs(topo)[1];
        const sw = getSwitches(topo)[0];
        if (!pc2 || !sw) return { passed: false, feedback: { en: 'Missing PC 2 or Switch.', si: 'PC 2 හෝ Switch නොමැත.' } };
        const linked = hasLinkBetween(topo, pc2.id, sw.id);
        return linked
          ? { passed: true, feedback: { en: `${pc2.name} is linked to ${sw.name}.`, si: `${pc2.name} සම්බන්ධ විය.` } }
          : {
              passed: false,
              feedback: {
                en: `Connect ${pc2.name} to ${sw.name} to light up the second link.`,
                si: `${pc2.name} සහ ${sw.name} සම්බන්ධ කරන්න.`,
              },
            };
      },
    },
    {
      id: 'step-ip-pc1',
      title: { en: 'Assign IPv4 Address to PC 1', si: 'PC 1 සඳහා IP ලිපිනය යොදන්න' },
      instruction: {
        en: 'Double-click PC 1 -> IP Configuration (or click Open PC IP below) and set eth0 IPv4 = 192.168.1.10 and Mask = 255.255.255.0.',
        si: 'PC 1 මත double-click කර IPv4 = 192.168.1.10 සහ Subnet Mask = 255.255.255.0 ලබා දෙන්න.',
      },
      why: {
        en: 'Without a valid IPv4 address and Subnet Mask, the computer cannot send Layer 3 IP packets.',
        si: 'වලංගු IPv4 ලිපිනයක් සහ Subnet Mask එකක් නොමැතිව IP දත්ත යැවිය නොහැක.',
      },
      portHint: 'Set IP: 192.168.1.10',
      findTargetDevice: (topo) => getPcs(topo)[0],
      autoOpenModal: {
        deviceMatcher: (d) => d.type === 'pc' || d.type === 'laptop',
        tab: 'desktop',
        desktopApp: 'ip',
      },
      validate: (topo) => {
        const pc1 = getPcs(topo)[0];
        const iface = pc1?.interfaces.find((i) => i.isL3 && i.ipAddress.trim());
        if (!pc1 || !iface || !isValidIPv4(iface.ipAddress) || !isValidSubnetMask(iface.subnetMask)) {
          return {
            passed: false,
            feedback: {
              en: `Assign a valid IPv4 (e.g. 192.168.1.10) & Mask (255.255.255.0) to ${pc1?.name || 'PC 1'}.`,
              si: `${pc1?.name || 'PC 1'} සඳහා වලංගු IPv4 (උදා: 192.168.1.10) සහ Mask යොදන්න.`,
            },
          };
        }
        return {
          passed: true,
          feedback: {
            en: `${pc1.name} configured with ${iface.ipAddress} (${iface.subnetMask}).`,
            si: `${pc1.name} සඳහා ${iface.ipAddress} යොදා ඇත.`,
          },
        };
      },
    },
    {
      id: 'step-ip-pc2',
      title: { en: 'Assign Same-Subnet IP to PC 2', si: 'PC 2 සඳහා එකම ජාලයේ IP යොදන්න' },
      instruction: {
        en: 'Double-click PC 2 -> IP Configuration and give it a unique IP in the same subnet as PC 1 (for example 192.168.1.11 / 255.255.255.0).',
        si: 'PC 2 සඳහා PC 1 හි Subnet එකටම අයත් වෙනත් IP එකක් (උදා: 192.168.1.11 / 255.255.255.0) යොදන්න.',
      },
      why: {
        en: 'Hosts on the same Switch without a Router must share the same Subnet Network ID and never duplicate IP addresses.',
        si: 'Router එකක් නොමැති විට එකම Switch එකේ ඇති උපාංග එකම Subnet එකේ වෙනස් IP ලිපින දැරිය යුතුය.',
      },
      portHint: 'Set IP: 192.168.1.11',
      findTargetDevice: (topo) => getPcs(topo)[1],
      autoOpenModal: {
        deviceMatcher: (d) => d.type === 'pc' || d.type === 'laptop',
        tab: 'desktop',
        desktopApp: 'ip',
      },
      validate: (topo) => {
        const pcs = getPcs(topo);
        const pc1 = pcs[0];
        const pc2 = pcs[1];
        const if1 = pc1?.interfaces.find((i) => i.isL3 && isValidIPv4(i.ipAddress));
        const if2 = pc2?.interfaces.find((i) => i.isL3 && isValidIPv4(i.ipAddress));
        if (!if1 || !if2) {
          return {
            passed: false,
            feedback: { en: 'Configure a valid IPv4 address on PC 2.', si: 'PC 2 සඳහා වලංගු IPv4 ලිපිනයක් යොදන්න.' },
          };
        }
        if (if1.ipAddress.trim() === if2.ipAddress.trim()) {
          return {
            passed: false,
            feedback: { en: 'Duplicate IP conflict! PC 2 IP must differ from PC 1.', si: 'IP ගැටුමක්! PC 1 සහ PC 2 IP වෙනස් විය යුතුය.' },
          };
        }
        if (!isSameSubnet(if1.ipAddress, if1.subnetMask, if2.ipAddress)) {
          return {
            passed: false,
            feedback: {
              en: `Wrong subnet! ${if2.ipAddress} is not in the same subnet as ${if1.ipAddress}.`,
              si: `වැරදි Subnet! ${if2.ipAddress} සහ ${if1.ipAddress} එකම ජාලයේ නොවේ.`,
            },
          };
        }
        return {
          passed: true,
          feedback: {
            en: `Both PCs share the same subnet (${if1.ipAddress} & ${if2.ipAddress}).`,
            si: `PC 2කම එකම Subnet එකේ ඇත (${if1.ipAddress} සහ ${if2.ipAddress}).`,
          },
        };
      },
    },
    {
      id: 'step-switch-ports-up',
      title: { en: 'Verify Switch Links Are Active', si: 'Switch සබැඳි සක්‍රිය බව පරීක්ෂා කරන්න' },
      instruction: {
        en: 'Check the canvas links: ensure both cables are solid/animated green and neither PC interface is Shutdown.',
        si: 'Canvas හි කේබල් දෙකම කොළ පැහැයෙන් ක්‍රියාත්මක බව තහවුරු කරන්න.',
      },
      why: {
        en: 'If any port is administratively shut down, ARP and ICMP frames cannot cross the link.',
        si: 'Port එකක් Shutdown නම් ARP හෝ ICMP දත්ත ගමන් කළ නොහැක.',
      },
      findTargetDevice: (topo) => getSwitches(topo)[0],
      validate: (topo) => {
        const pcs = getPcs(topo);
        const allPcsUp = pcs.slice(0, 2).every((p) => {
          const l3 = p.interfaces.find((i) => i.isL3 && isValidIPv4(i.ipAddress));
          return Boolean(p.powerOn && l3?.adminUp && getAllConnectedDevices(topo, p.id));
        });
        return allPcsUp
          ? { passed: true, feedback: { en: 'Physical & Data Link layers verified Up.', si: 'භෞතික සහ සබැඳි ස්ථර සක්‍රියයි.' } }
          : {
              passed: false,
              feedback: { en: 'One or more host ports/links are down or unplugged.', si: 'උපාංග Port හෝ කේබලයක් අක්‍රියයි.' },
            };
      },
    },
    {
      id: 'step-ping-test',
      title: { en: 'Test Live ICMP Ping', si: 'ICMP Ping පරීක්ෂාව සිදු කරන්න' },
      instruction: {
        en: 'Click "Ping Test" in the toolbar, click PC 1, then click PC 2 — OR click Next to verify live simulated Ping between PC 1 and PC 2.',
        si: 'Toolbar හි "Ping Test" ක්ලික් කර PC 1 සිට PC 2 වෙත Ping කරන්න.',
      },
      why: {
        en: 'Ping sends an ICMP Echo Request and waits for an Echo Reply to prove end-to-end L2 ARP and L3 IP connectivity.',
        si: 'Ping මගින් ARP සහ IP සම්බන්ධතාවය දෙපසටම නිවැරදිව වැඩ කරන බව තහවුරු කරයි.',
      },
      findTargetDevice: (topo) => getPcs(topo)[0],
      validate: (topo) => {
        const pcs = getPcs(topo);
        const pc1 = pcs[0];
        const pc2 = pcs[1];
        const ip2 = firstValidIp(pc2);
        if (!pc1 || !pc2 || !ip2) {
          return { passed: false, feedback: { en: 'Finish configuring both PCs first.', si: 'පළමුව PC 2ම වින්‍යාස කරන්න.' } };
        }
        const ping = simulatePing(pc1.id, ip2, topo.devices, topo.connections);
        return ping.success
          ? {
              passed: true,
              feedback: {
                en: `Ping ${pc1.name} -> ${ip2} succeeded (${ping.rttMs}ms)!`,
                si: `Ping ${pc1.name} -> ${ip2} සාර්ථකයි (${ping.rttMs}ms)!`,
              },
            }
          : {
              passed: false,
              feedback: {
                en: `Ping check failed: ${ping.errorReason}`,
                si: `Ping අසාර්ථකයි: ${ping.errorReason}`,
              },
            };
      },
    },
    {
      id: 'step-complete',
      title: { en: 'Setup Complete!', si: 'ජාල සැකසීම සම්පූර්ණයි!' },
      instruction: {
        en: 'Congratulations! You built, wired, IP-configured, and verified your LAN. Try adding a Server or Switch to Router next, or save your project!',
        si: 'සුබ පැතුම්! ඔබ සාර්ථකව LAN ජාලය ගොඩනඟා පරීක්ෂා කළා. ඔබේ ව්‍යාපෘතිය Save කරන්න!',
      },
      why: {
        en: 'You now understand Layer 1 cabling, Layer 2 switching, Layer 3 IP subnetting, and ICMP verification.',
        si: 'ඔබ දැන් කේබල් සම්බන්ධතා, Switching, IP ලිපින යෙදීම සහ Ping පරීක්ෂාව ප්‍රායෝගිකව ඉගෙන ගත්තා.',
      },
      validate: () => ({
        passed: true,
        feedback: { en: 'Track completed!', si: 'පුහුණුව සම්පූර්ණයි!' },
      }),
    },
  ],
};

// ---------- Additional Tasks across Categories A–H ----------

const TRACK_TWO_SWITCHES: GuidedTrack = {
  id: 'two-switches-uplink',
  categoryId: 'A',
  difficulty: 'Beginner',
  estimatedMinutes: 10,
  name: {
    en: 'Multi-Switch Department LAN (2 Switches + 2+ PCs)',
    si: 'Switch 2කින් යුත් කාර්යාල LAN ජාලය',
  },
  summary: {
    en: 'Interconnect two Layer 2 Switches across rooms using Ethernet Crossover/Straight uplink and verify cross-switch Ping.',
    si: 'Layer 2 Switch 2ක් එකිනෙකට සම්බන්ධ කර දෙපස ඇති PC අතර Ping සම්බන්ධතාවය තහවුරු කරන්න.',
  },
  requiredDevices: [
    { type: 'switch-l2', label: { en: 'Layer 2 Switch', si: 'Layer 2 Switch' }, count: 2 },
    { type: 'pc', label: { en: 'PC Workstation', si: 'PC පරිගණක' }, count: 2, suggestedIp: '192.168.10.11 - .12' },
  ],
  requiredCables: {
    en: 'Copper Straight-Through (PC->Switch) & Copper Crossover (Switch<->Switch)',
    si: 'Straight-Through (PC->Switch) සහ Crossover (Switch<->Switch)',
  },
  requiredConfig: {
    en: 'Both PCs on 192.168.10.0/24; each connected to a different Switch; both Switches linked.',
    si: 'PC 2ම 192.168.10.0/24 ජාලයේ තබා Switch දෙක සම්බන්ධ කරන්න.',
  },
  expectedResult: {
    en: 'End-to-end Ping crosses both switches via MAC learning.',
    si: 'Switch දෙක හරහා Ping සාර්ථකව සිදුවේ.',
  },
  steps: [
    {
      id: 'msw-1-devices',
      title: { en: 'Place 2 Switches and 2 PCs', si: 'Switch 2ක් සහ PC 2ක් එක් කරන්න' },
      instruction: {
        en: 'Place at least 2 Layer 2 Switches and 2 PC/Laptops on the canvas.',
        si: 'Canvas මත Layer 2 Switch 2ක් සහ PC/Laptop 2ක් තබන්න.',
      },
      why: {
        en: 'Growing offices link separate floor/room switches together to expand port capacity.',
        si: 'විශාල ගොඩනැගිලිවල කාමර අතර Switch සම්බන්ධ කර ජාලය පුළුල් කරයි.',
      },
      validate: (topo) => {
        const sw = getSwitches(topo);
        const pcs = getPcs(topo);
        return sw.length >= 2 && pcs.length >= 2
          ? { passed: true, feedback: { en: `Ready: ${sw.length} Switches, ${pcs.length} PCs.`, si: `Switch ${sw.length} සහ PC ${pcs.length} සූදානම්.` } }
          : { passed: false, feedback: { en: `Need 2 Switches (have ${sw.length}) and 2 PCs (have ${pcs.length}).`, si: `Switch 2 (${sw.length}) සහ PC 2 (${pcs.length}) අවශ්‍යයි.` } };
      },
    },
    {
      id: 'msw-2-link-switches',
      title: { en: 'Uplink Switch-1 to Switch-2', si: 'Switch 1 සහ Switch 2 සම්බන්ධ කරන්න' },
      instruction: {
        en: 'Use Copper Crossover (or Gigabit Ethernet) cable to link Switch-1 to Switch-2.',
        si: 'Switch-1 සහ Switch-2 Crossover කේබලයකින් සම්බන්ධ කරන්න.',
      },
      why: {
        en: 'Connecting two like Layer 2 switches traditionally uses a Crossover uplink or Auto-MDI-X port.',
        si: 'Switch දෙකක් එකට සම්බන්ධ කිරීමට Crossover Uplink කේබලය යොදා ගනී.',
      },
      findTargetDevice: (topo) => getSwitches(topo)[0],
      validate: (topo) => {
        const sw = getSwitches(topo);
        if (sw.length < 2) return { passed: false, feedback: { en: 'Add 2 Switches first.', si: 'Switch 2ක් එක් කරන්න.' } };
        const linked = hasLinkBetween(topo, sw[0].id, sw[1].id);
        return linked
          ? { passed: true, feedback: { en: `${sw[0].name} <-> ${sw[1].name} uplink connected.`, si: 'Switch දෙක සම්බන්ධයි.' } }
          : { passed: false, feedback: { en: `Link ${sw[0].name} and ${sw[1].name} together.`, si: `${sw[0].name} සහ ${sw[1].name} සම්බන්ධ කරන්න.` } };
      },
    },
    {
      id: 'msw-3-wire-hosts',
      title: { en: 'Connect PC-1 to Switch-1 & PC-2 to Switch-2', si: 'PC 2 Switch 2කට සම්බන්ධ කරන්න' },
      instruction: {
        en: 'Connect PC-1 to Switch-1 and PC-2 to Switch-2, then assign unique IPs in the same subnet (e.g. 192.168.10.11 and 192.168.10.12).',
        si: 'PC-1 Switch-1 වෙතත් PC-2 Switch-2 වෙතත් සම්බන්ධ කර එකම Subnet IP ලබා දෙන්න.',
      },
      why: {
        en: 'Spanning two switches keeps both hosts inside one Layer 2 broadcast domain.',
        si: 'Switch දෙකක් හරහා වුවද PC දෙකම එකම Layer 2 ජාලයක ක්‍රියා කරයි.',
      },
      autoOpenModal: { deviceMatcher: (d) => d.type === 'pc' || d.type === 'laptop', tab: 'desktop', desktopApp: 'ip' },
      findTargetDevice: (topo) => getPcs(topo)[0],
      validate: (topo) => {
        const pcs = getPcs(topo);
        if (pcs.length < 2) return { passed: false, feedback: { en: 'Need 2 PCs.', si: 'PC 2ක් අවශ්‍යයි.' } };
        const ip1 = firstValidIp(pcs[0]);
        const ip2 = firstValidIp(pcs[1]);
        if (!ip1 || !ip2) return { passed: false, feedback: { en: 'Assign valid IPv4 addresses to both PCs.', si: 'PC 2කටම වලංගු IP යොදන්න.' } };
        const ping = simulatePing(pcs[0].id, ip2, topo.devices, topo.connections);
        return ping.success
          ? { passed: true, feedback: { en: `Cross-switch Ping (${ip1} -> ${ip2}) passed in ${ping.rttMs}ms!`, si: `Switch හරහා Ping (${ping.rttMs}ms) සාර්ථකයි!` } }
          : { passed: false, feedback: { en: `Not reachable yet: ${ping.errorReason}`, si: `තවම සම්බන්ධ නැත: ${ping.errorReason}` } };
      },
    },
  ],
};

// Category B: Printer Networking
const TRACK_WIRED_PRINTER: GuidedTrack = {
  id: 'wired-network-printer',
  categoryId: 'B',
  difficulty: 'Beginner',
  estimatedMinutes: 10,
  name: {
    en: 'Wired Office Network Printer Setup (PC + Switch + Printer)',
    si: 'රැහැන්ගත කාර්යාල මුද්‍රණ යන්ත්‍ර ජාලය (Printer Setup)',
  },
  summary: {
    en: 'Wire a Network Printer into an Ethernet Switch, configure static IPv4 & paper tray, and submit a verified TCP/9100 print job.',
    si: 'Network Printer එකක් Switch එකට සම්බන්ධ කර IP ලිපිනය යොදා PC එකකින් Print Job එකක් යවන්න.',
  },
  requiredDevices: [
    { type: 'pc', label: { en: 'PC Workstation', si: 'PC පරිගණක' }, count: 1, suggestedIp: '192.168.1.20' },
    { type: 'switch-l2', label: { en: 'Layer 2 Switch', si: 'Layer 2 Switch' }, count: 1 },
    { type: 'network-printer', label: { en: 'Network / WiFi Printer', si: 'Network Printer' }, count: 1, suggestedIp: '192.168.1.55' },
  ],
  requiredCables: {
    en: '2× Copper Straight-Through cables (PC->Switch and Printer->Switch)',
    si: 'Copper Straight-Through කේබල් 2ක් (PC->Switch සහ Printer->Switch)',
  },
  requiredConfig: {
    en: 'PC & Printer in same IPv4 subnet (e.g., 192.168.1.20 & 192.168.1.55/24), Printer status = Ready',
    si: 'PC සහ Printer එකම IPv4 ජාලයේ තබා Printer තත්ත්වය Ready කරන්න',
  },
  expectedResult: {
    en: 'PC detects Printer in Print Client and submits a completed print job into Printer queue.',
    si: 'PC හි Print Client මඟින් යවන Print Job එක සාර්ථකව Printer Queue එකට ලැබීම.',
  },
  steps: [
    {
      id: 'prt-1-devices',
      title: { en: 'Place PC, Switch, and Printer', si: 'PC, Switch සහ Printer එක් කරන්න' },
      instruction: {
        en: 'Add 1 PC/Laptop, 1 Layer 2 Switch, and 1 Printer (Wired or Network Printer) onto the canvas.',
        si: 'Canvas මත PC 1ක්, Switch 1ක් සහ Printer 1ක් තබන්න.',
      },
      why: {
        en: 'Dedicated network printers connect directly to the Switch just like computers so every team member can print.',
        si: 'ජාල මුද්‍රණ යන්ත්‍ර Switch එකට සම්බන්ධ කිරීමෙන් ජාලයේ සියලු පරිගණකවලට මුද්‍රණය කළ හැක.',
      },
      validate: (topo) => {
        const pcs = getPcs(topo);
        const sw = getSwitches(topo);
        const prt = getPrinters(topo);
        return pcs.length >= 1 && sw.length >= 1 && prt.length >= 1
          ? { passed: true, feedback: { en: `Found ${pcs[0].name}, ${sw[0].name}, and ${prt[0].name}.`, si: 'අවශ්‍ය උපාංග 3ම හඳුනා ගන්නා ලදී.' } }
          : { passed: false, feedback: { en: 'Place at least 1 PC, 1 Switch, and 1 Printer.', si: 'PC, Switch සහ Printer 1 බැගින් එක් කරන්න.' } };
      },
    },
    {
      id: 'prt-2-cables',
      title: { en: 'Cable Both PC and Printer to Switch', si: 'PC සහ Printer Switch එකට සම්බන්ධ කරන්න' },
      instruction: {
        en: 'Connect PC (eth0) and Printer (eth0) to the Switch using Copper Straight-Through Ethernet cables.',
        si: 'PC (eth0) සහ Printer (eth0) Straight-Through කේබල් මඟින් Switch එකට සම්බන්ධ කරන්න.',
      },
      why: {
        en: 'Raw TCP/9100 and IPP printing require active Layer 2 Ethernet paths between client and printer.',
        si: 'TCP/9100 මුද්‍රණ සේවාව සඳහා PC හා Printer අතර සක්‍රිය Ethernet සබැඳියක් තිබිය යුතුය.',
      },
      findTargetDevice: (topo) => getPrinters(topo)[0],
      validate: (topo) => {
        const pc = getPcs(topo)[0];
        const sw = getSwitches(topo)[0];
        const prt = getPrinters(topo)[0];
        if (!pc || !sw || !prt) return { passed: false, feedback: { en: 'Place required devices first.', si: 'පළමුව උපාංග එක් කරන්න.' } };
        const ok = hasLinkBetween(topo, pc.id, sw.id) && hasLinkBetween(topo, prt.id, sw.id);
        return ok
          ? { passed: true, feedback: { en: 'PC and Printer are both cabled to the Switch.', si: 'PC සහ Printer දෙකම Switch එකට සම්බන්ධයි.' } }
          : { passed: false, feedback: { en: 'Ensure both PC and Printer are linked to the Switch.', si: 'PC සහ Printer දෙකම Switch එකට සම්බන්ධ කරන්න.' } };
      },
    },
    {
      id: 'prt-3-ips',
      title: { en: 'Configure Same-Subnet IPv4 on PC & Printer', si: 'PC සහ Printer හි IP ලිපින සකසන්න' },
      instruction: {
        en: 'Open Printer -> Printer Manager (or IP Configuration) and set static IPv4 (e.g. 192.168.1.55/24). Set PC to same subnet (192.168.1.20/24).',
        si: 'Printer සහ PC සඳහා එකම ජාලයේ ස්ථිර IP ලිපින (උදා: 192.168.1.55 සහ 192.168.1.20) යොදන්න.',
      },
      why: {
        en: 'Printers use static IPv4 addresses so workstations do not lose the printer port binding after reboots.',
        si: 'ස්ථිර IP ලිපිනයක් යෙදීමෙන් පරිගණක නැවත පණගැන්වූ පසුවත් Printer සම්බන්ධතාවය නොනැසී පවතී.',
      },
      findTargetDevice: (topo) => getPrinters(topo)[0],
      autoOpenModal: { deviceMatcher: (d) => d.type === 'printer' || d.type === 'network-printer', tab: 'printer' },
      validate: (topo) => {
        const pc = getPcs(topo)[0];
        const prt = getPrinters(topo)[0];
        const ipPc = firstValidIp(pc);
        const ipPrt = firstValidIp(prt);
        if (!ipPc || !ipPrt) return { passed: false, feedback: { en: 'Assign valid IPv4 addresses to both PC and Printer.', si: 'PC සහ Printer දෙකටම වලංගු IP ලබා දෙන්න.' } };
        if (ipPc === ipPrt) return { passed: false, feedback: { en: 'Duplicate IP detected between PC and Printer!', si: 'PC සහ Printer IP සමාන විය නොහැක!' } };
        if (!isSameSubnet(ipPc, '255.255.255.0', ipPrt)) {
          return { passed: false, feedback: { en: `Subnet mismatch: ${ipPc} vs ${ipPrt}. Place both in same subnet.`, si: `වැරදි Subnet: ${ipPc} සහ ${ipPrt}.` } };
        }
        return { passed: true, feedback: { en: `PC (${ipPc}) and Printer (${ipPrt}) share the same subnet.`, si: `PC (${ipPc}) සහ Printer (${ipPrt}) සූදානම්.` } };
      },
    },
    {
      id: 'prt-4-send-job',
      title: { en: 'Send Test Print Job via Port 9100', si: 'මුද්‍රණ කාර්යයක් (Print Job) යවා පරීක්ෂා කරන්න' },
      instruction: {
        en: 'Open PC -> Desktop -> Network Print Client, select the detected Printer, and send a Print Job (or click Next to run live print simulation).',
        si: 'PC -> Desktop -> Network Print Client විවෘත කර Printer තෝරා Print Job එකක් යවන්න.',
      },
      why: {
        en: 'Submitting a print job verifies Layer 1–4 connectivity AND TCP/9100 spooling.',
        si: 'Print Job එකක් යැවීමෙන් ජාල සම්බන්ධතාවය සහ Printer Spooler ක්‍රියාකාරීත්වය තහවුරු වේ.',
      },
      findTargetDevice: (topo) => getPcs(topo)[0],
      autoOpenModal: { deviceMatcher: (d) => d.type === 'pc' || d.type === 'laptop', tab: 'desktop', desktopApp: 'print' },
      validate: (topo) => {
        const pc = getPcs(topo)[0];
        const prt = getPrinters(topo)[0];
        const ipPrt = firstValidIp(prt);
        if (!pc || !prt || !ipPrt) return { passed: false, feedback: { en: 'Missing configured PC or Printer.', si: 'PC හෝ Printer වින්‍යාස කර නැත.' } };
        if (prt.printerConfig?.status === 'offline') return { passed: false, feedback: { en: `${prt.name} is Offline. Switch status to Ready.`, si: `${prt.name} Offline තත්ත්වයේ ඇත.` } };
        const res = simulatePrintJob(pc.id, ipPrt, 'Guided-Test-Page.pdf', 1, topo.devices, topo.connections);
        return res.success
          ? { passed: true, feedback: { en: `Print delivery verified: ${res.message}`, si: `මුද්‍රණ පරීක්ෂාව සාර්ථකයි: ${ipPrt}` } }
          : { passed: false, feedback: { en: res.message, si: res.message } };
      },
    },
  ],
};

const TRACK_WIRELESS_PRINTER: GuidedTrack = {
  id: 'wireless-network-printer',
  categoryId: 'B',
  difficulty: 'Intermediate',
  estimatedMinutes: 10,
  name: {
    en: 'Wireless Office Printer & Laptop Printing (WiFi Router)',
    si: 'WiFi Network Printer සහ Laptop මුද්‍රණ පද්ධතිය',
  },
  summary: {
    en: 'Associate a WiFi Network Printer and a Laptop to a Wireless Router using matching SSID/WPA2 passphrase and print wirelessly.',
    si: 'WiFi Printer සහ Laptop එක Wireless Router එකට සම්බන්ධ කර රැහැන් රහිතව මුද්‍රණය කරන්න.',
  },
  requiredDevices: [
    { type: 'wireless-router', label: { en: 'Wireless Router', si: 'Wireless Router' }, count: 1, suggestedIp: '192.168.50.1' },
    { type: 'laptop', label: { en: 'Laptop / PC', si: 'Laptop පරිගණකය' }, count: 1, suggestedIp: '192.168.50.20' },
    { type: 'network-printer', label: { en: 'Network / WiFi Printer', si: 'WiFi Printer' }, count: 1, suggestedIp: '192.168.50.55' },
  ],
  requiredCables: {
    en: 'Wireless WiFi association links from Laptop & Printer to Wireless Router',
    si: 'Laptop සහ Printer සිට Wireless Router වෙත WiFi සබැඳි',
  },
  requiredConfig: {
    en: 'Same SSID/WPA2 passphrase on Laptop, Printer & Wireless Router + 192.168.50.0/24 IPv4s',
    si: 'එකම SSID/WPA2 සහ 192.168.50.x IP ලිපින',
  },
  expectedResult: {
    en: 'Wireless Print Job succeeds over WiFi without Ethernet cables.',
    si: 'WiFi හරහා සාර්ථකව Print Job එක යැවේ.',
  },
  steps: [
    {
      id: 'wprt-1-devices',
      title: { en: 'Place Wireless Router, Laptop, & Network Printer', si: 'Wireless Router, Laptop සහ Printer තබන්න' },
      instruction: {
        en: 'Place a Wireless Router, a Laptop (or PC), and a "Network / WiFi Printer" on the canvas.',
        si: 'Wireless Router 1ක්, Laptop 1ක් සහ Network/WiFi Printer 1ක් තබන්න.',
      },
      why: {
        en: 'WiFi-enabled network printers include a wlan0 radio alongside eth0.',
        si: 'WiFi Network Printer තුළ රැහැන් රහිත wlan0 අතුරුමුහුණතක් අඩංගු වේ.',
      },
      validate: (topo) => {
        const wr = topo.devices.find((d) => d.type === 'wireless-router' || d.type === 'access-point');
        const host = getPcs(topo)[0];
        const nprt = topo.devices.find((d) => d.type === 'network-printer');
        return wr && host && nprt
          ? { passed: true, feedback: { en: `Wireless printer lab devices ready (${wr.name}, ${host.name}, ${nprt.name}).`, si: 'WiFi Printer උපාංග සූදානම්.' } }
          : { passed: false, feedback: { en: 'Place Wireless Router, Laptop/PC, and Network/WiFi Printer.', si: 'Wireless Router, Laptop සහ Network/WiFi Printer එක් කරන්න.' } };
      },
    },
    {
      id: 'wprt-2-wifi-links',
      title: { en: 'Associate Laptop & Printer to WiFi Radio', si: 'Laptop සහ Printer WiFi වෙත සම්බන්ධ කරන්න' },
      instruction: {
        en: 'Select Cable Medium "Wireless (WiFi)" and connect Laptop (wlan0) -> Wireless Router (WLAN0) and Printer (wlan0) -> Wireless Router.',
        si: '"Wireless (WiFi)" තෝරා Laptop (wlan0) සහ Printer (wlan0) Wireless Router එකට සම්බන්ධ කරන්න.',
      },
      why: {
        en: 'Both wireless clients authenticate via SSID & WPA2 passphrase to join the wireless LAN.',
        si: 'WiFi උපාංග ජාලයට එක්වීමට SSID සහ WPA2 මුරපදය ගැළපිය යුතුය.',
      },
      findTargetDevice: (topo) => topo.devices.find((d) => d.type === 'wireless-router'),
      validate: (topo) => {
        const wr = topo.devices.find((d) => d.type === 'wireless-router' || d.type === 'access-point');
        const host = getPcs(topo)[0];
        const nprt = topo.devices.find((d) => d.type === 'network-printer');
        if (!wr || !host || !nprt) return { passed: false, feedback: { en: 'Add missing devices.', si: 'අඩු උපාංග එක් කරන්න.' } };
        const l1 = topo.connections.find(
          (c) => (c.sourceDeviceId === host.id && c.targetDeviceId === wr.id) || (c.targetDeviceId === host.id && c.sourceDeviceId === wr.id)
        );
        const l2 = topo.connections.find(
          (c) => (c.sourceDeviceId === nprt.id && c.targetDeviceId === wr.id) || (c.targetDeviceId === nprt.id && c.sourceDeviceId === wr.id)
        );
        if (!l1 || !l2) return { passed: false, feedback: { en: 'Connect both Laptop and Network Printer to the Wireless Router.', si: 'Laptop සහ Printer දෙකම Wireless Router එකට සම්බන්ධ කරන්න.' } };
        const st1 = evaluateConnectionStatus(l1, topo.devices);
        const st2 = evaluateConnectionStatus(l2, topo.devices);
        if (!st1.isUp || !st2.isUp) {
          return { passed: false, feedback: { en: `WiFi association error: ${!st1.isUp ? st1.reason : st2.reason}`, si: `WiFi දෝෂය: ${!st1.isUp ? st1.reason : st2.reason}` } };
        }
        return { passed: true, feedback: { en: 'Both Laptop and Printer associated over WiFi!', si: 'Laptop සහ Printer WiFi හරහා සම්බන්ධයි!' } };
      },
    },
    {
      id: 'wprt-3-print',
      title: { en: 'Configure IPs & Print Wirelessly', si: 'IP ලබා දී රැහැන් රහිතව මුද්‍රණය කරන්න' },
      instruction: {
        en: 'Assign same-subnet IPs (e.g. Laptop wlan0 = 192.168.50.20, Printer wlan0 = 192.168.50.55) and verify wireless Print Job succeeds.',
        si: 'Laptop wlan0 = 192.168.50.20 සහ Printer wlan0 = 192.168.50.55 ලබා දී Print Job එක තහවුරු කරන්න.',
      },
      why: {
        en: 'Wireless printers bridge onto the router LAN subnet so wired and WiFi hosts can print seamlessly.',
        si: 'WiFi Printer එකම LAN උපජාලයේ ඇති විට සියලු උපාංගවලට මුද්‍රණය කළ හැක.',
      },
      findTargetDevice: (topo) => topo.devices.find((d) => d.type === 'network-printer'),
      autoOpenModal: { deviceMatcher: (d) => d.type === 'network-printer', tab: 'printer' },
      validate: (topo) => {
        const host = getPcs(topo)[0];
        const nprt = topo.devices.find((d) => d.type === 'network-printer');
        const ipPrt = firstValidIp(nprt);
        if (!host || !nprt || !ipPrt) return { passed: false, feedback: { en: 'Set valid IPs on Laptop wlan0 and Printer wlan0.', si: 'Laptop සහ Printer wlan0 IP යොදන්න.' } };
        const res = simulatePrintJob(host.id, ipPrt, 'Wireless-Invoice.pdf', 2, topo.devices, topo.connections);
        return res.success
          ? { passed: true, feedback: { en: res.message, si: `WiFi මුද්‍රණය සාර්ථකයි: ${ipPrt}` } }
          : { passed: false, feedback: { en: res.message, si: res.message } };
      },
    },
  ],
};

// Category C: File Sharing (SMB + FTP)
const TRACK_SMB_FILE_SHARING: GuidedTrack = {
  id: 'smb-file-sharing',
  categoryId: 'C',
  difficulty: 'Beginner',
  estimatedMinutes: 10,
  name: {
    en: 'Enterprise File Sharing (SMB Shared Folders & Permissions)',
    si: 'ආයතනික ගොනු හුවමාරුව (SMB File Share)',
  },
  summary: {
    en: 'Build a LAN with a File Server, verify Read-Write vs Read-Only SMB shares, and browse/upload files from a PC.',
    si: 'Server එකක SMB Shared Folders සකසා PC එකකින් Read/Write අවසර පරීක්ෂා කරන්න.',
  },
  requiredDevices: [
    { type: 'pc', label: { en: 'PC Workstation', si: 'PC පරිගණක' }, count: 1, suggestedIp: '192.168.10.20' },
    { type: 'switch-l2', label: { en: 'Layer 2 Switch', si: 'Layer 2 Switch' }, count: 1 },
    { type: 'server', label: { en: 'Server (SMB/445)', si: 'Server' }, count: 1, suggestedIp: '192.168.10.50' },
  ],
  requiredCables: {
    en: '2× Copper Straight-Through Ethernet cables',
    si: 'Straight-Through Ethernet කේබල් 2ක්',
  },
  requiredConfig: {
    en: 'PC & Server in same subnet; Server SMB File Sharing enabled (Public + IT-ReadOnly).',
    si: 'PC සහ Server එකම ජාලයේ තබා SMB File Sharing සක්‍රිය කරන්න.',
  },
  expectedResult: {
    en: 'PC lists server SMB shares on TCP/445 and reads/uploads shared documents.',
    si: 'PC මඟින් Server හි Shared Folders වෙත ප්‍රවේශ වේ.',
  },
  steps: [
    {
      id: 'smb-1-devices',
      title: { en: 'Place PC, Switch, and Server', si: 'PC, Switch සහ Server තබන්න' },
      instruction: {
        en: 'Add 1 PC Workstation, 1 Layer 2 Switch, and 1 Enterprise Server onto the canvas.',
        si: 'Canvas මත PC 1ක්, Switch 1ක් සහ Server 1ක් තබන්න.',
      },
      why: { en: 'Centralized servers host SMB shared drives (TCP/445) for teams.', si: 'මධ්‍යගත සේවාදායක කණ්ඩායම් ගොනු ගබඩා කරයි.' },
      validate: (topo) => {
        const ok = getPcs(topo).length >= 1 && getSwitches(topo).length >= 1 && getServers(topo).length >= 1;
        return ok
          ? { passed: true, feedback: { en: 'PC, Switch, and Server present.', si: 'PC, Switch සහ Server සූදානම්.' } }
          : { passed: false, feedback: { en: 'Need 1 PC, 1 Switch, and 1 Server.', si: 'PC, Switch සහ Server 1 බැගින් එක් කරන්න.' } };
      },
    },
    {
      id: 'smb-2-wire-ip',
      title: { en: 'Wire Devices & Set Same-Subnet IPs', si: 'රැහැන් සම්බන්ධ කර IP සකසන්න' },
      instruction: {
        en: 'Connect PC and Server to the Switch. Set PC IP = 192.168.10.20/24 and Server IP = 192.168.10.50/24.',
        si: 'PC සහ Server Switch එකට සම්බන්ධ කර IP (192.168.10.20 සහ 192.168.10.50) යොදන්න.',
      },
      why: { en: 'SMB clients reach file shares over IP/TCP port 445.', si: 'SMB ගොනු හුවමාරුව TCP 445 හරහා IP මගින් සිදුවේ.' },
      findTargetDevice: (topo) => getServers(topo)[0],
      autoOpenModal: { deviceMatcher: (d) => d.type === 'server', tab: 'interfaces' },
      validate: (topo) => {
        const pc = getPcs(topo)[0];
        const srv = getServers(topo)[0];
        const ip1 = firstValidIp(pc);
        const ip2 = firstValidIp(srv);
        if (!pc || !srv || !ip1 || !ip2) return { passed: false, feedback: { en: 'Configure valid IPv4s on PC and Server.', si: 'PC සහ Server හි IP ලිපින සකසන්න.' } };
        const ping = simulatePing(pc.id, ip2, topo.devices, topo.connections);
        return ping.success
          ? { passed: true, feedback: { en: `Reachable (${ip1} <-> ${ip2}).`, si: `ජාල සම්බන්ධතාවය තහවුරුයි (${ip2}).` } }
          : { passed: false, feedback: { en: `Cannot reach Server: ${ping.errorReason}`, si: `Server සම්බන්ධ නැත: ${ping.errorReason}` } };
      },
    },
    {
      id: 'smb-3-verify-share',
      title: { en: 'Verify Live SMB File Shares', si: 'SMB Shared Folders පරීක්ෂා කරන්න' },
      instruction: {
        en: 'Confirm File Sharing is enabled in Server -> Services -> SMB File Sharing, then open PC -> Shared Files (SMB) to browse \\\\Server.',
        si: 'Server -> Services හි File Sharing සක්‍රිය බව තහවුරු කර PC -> Shared Files (SMB) වෙතින් පිවිසෙන්න.',
      },
      why: { en: 'SMB enforces folder-level Read-Only vs Read-Write ACLs.', si: 'SMB මඟින් Read-Only සහ Read-Write අවසර පාලනය කරයි.' },
      findTargetDevice: (topo) => getPcs(topo)[0],
      autoOpenModal: { deviceMatcher: (d) => d.type === 'pc' || d.type === 'laptop', tab: 'desktop', desktopApp: 'fileshare' },
      validate: (topo) => {
        const pc = getPcs(topo)[0];
        const srv = getServers(topo)[0];
        const srvIp = firstValidIp(srv);
        if (!pc || !srv || !srvIp) return { passed: false, feedback: { en: 'Server IP missing.', si: 'Server IP නොමැත.' } };
        const smb = simulateFileShareList(pc.id, srvIp, topo.devices, topo.connections);
        return smb.success
          ? { passed: true, feedback: { en: smb.message, si: `SMB සාර්ථකයි: ${smb.shares.length} Shared folders.` } }
          : { passed: false, feedback: { en: smb.message, si: smb.message } };
      },
    },
  ],
};

const TRACK_FTP_SERVER: GuidedTrack = {
  id: 'ftp-file-transfer',
  categoryId: 'C',
  difficulty: 'Intermediate',
  estimatedMinutes: 10,
  name: {
    en: 'FTP File Server Backup & Authentication (TCP/21)',
    si: 'FTP සේවාදායකය සහ ගොනු Backup කිරීම (TCP/21)',
  },
  summary: {
    en: 'Verify FTP authentication on an Enterprise Server and test simulated FTP client login from a workstation.',
    si: 'Server එකේ FTP සේවාව සකසා PC එකකින් Username/Password යොදා ගොනු හුවමාරු කරන්න.',
  },
  requiredDevices: [
    { type: 'pc', label: { en: 'PC Workstation', si: 'PC පරිගණක' }, count: 1, suggestedIp: '192.168.10.21' },
    { type: 'switch-l2', label: { en: 'Layer 2 Switch', si: 'Layer 2 Switch' }, count: 1 },
    { type: 'server', label: { en: 'FTP Server', si: 'FTP Server' }, count: 1, suggestedIp: '192.168.10.50' },
  ],
  requiredCables: { en: '2× Copper Straight-Through Ethernet cables', si: 'Straight-Through Ethernet කේබල් 2ක්' },
  requiredConfig: { en: 'PC & Server in same subnet; FTP Service Enabled (user: admin / pass: netlab)', si: 'FTP සේවාව Enabled (admin/netlab)' },
  expectedResult: { en: 'Authenticated FTP 230 login succeeds over TCP/21.', si: 'TCP/21 හරහා FTP පිවිසුම සාර්ථක වේ.' },
  steps: [
    {
      id: 'ftp-1-setup',
      title: { en: 'Build PC + Switch + Server Topology', si: 'PC + Switch + Server ජාලය සාදන්න' },
      instruction: {
        en: 'Place PC, Switch, and Server, connect both to the Switch, and assign valid IPs in 192.168.10.0/24.',
        si: 'PC, Switch සහ Server තබා සම්බන්ධ කර 192.168.10.x IP ලිපින ලබා දෙන්න.',
      },
      why: { en: 'FTP transfers router/switch backups over TCP port 21.', si: 'FTP මඟින් වින්‍යාස ගොනු TCP 21 ඔස්සේ හුවමාරු කරයි.' },
      validate: (topo) => {
        const pc = getPcs(topo)[0];
        const srv = getServers(topo)[0];
        const srvIp = firstValidIp(srv);
        if (!pc || !srv || !srvIp) return { passed: false, feedback: { en: 'Add & configure PC, Switch, and Server.', si: 'PC, Switch සහ Server වින්‍යාස කරන්න.' } };
        const ping = simulatePing(pc.id, srvIp, topo.devices, topo.connections);
        return ping.success
          ? { passed: true, feedback: { en: `Network reachable to FTP host ${srvIp}.`, si: `FTP Server (${srvIp}) වෙත සම්බන්ධතාවය හරි.` } }
          : { passed: false, feedback: { en: `Ping failed: ${ping.errorReason}`, si: `Ping අසාර්ථකයි: ${ping.errorReason}` } };
      },
    },
    {
      id: 'ftp-2-login',
      title: { en: 'Verify FTP TCP/21 Login', si: 'FTP TCP/21 පිවිසුම තහවුරු කරන්න' },
      instruction: {
        en: 'Open PC -> Desktop -> FTP Client, enter Server IP, Username (admin) and Password (netlab) and verify login.',
        si: 'PC -> Desktop -> FTP Client විවෘත කර admin / netlab මගින් Server IP වෙත පිවිසෙන්න.',
      },
      why: { en: 'FTP checks user credentials and TCP/21 reachability before transferring files.', si: 'FTP ගොනු හුවමාරුවට පෙර පරිශීලක නාමය හා මුරපදය තහවුරු කරයි.' },
      findTargetDevice: (topo) => getPcs(topo)[0],
      autoOpenModal: { deviceMatcher: (d) => d.type === 'pc' || d.type === 'laptop', tab: 'desktop', desktopApp: 'ftp' },
      validate: (topo) => {
        const pc = getPcs(topo)[0];
        const srv = getServers(topo)[0];
        const srvIp = firstValidIp(srv);
        if (!pc || !srv || !srvIp) return { passed: false, feedback: { en: 'Configure PC & Server first.', si: 'පළමුව PC සහ Server සකසන්න.' } };
        const creds = srv.serverServices?.ftp.users[0] || { username: 'admin', password: 'netlab' };
        const res = simulateFtpConnect(pc.id, srvIp, creds.username, creds.password, topo.devices, topo.connections);
        return res.success
          ? { passed: true, feedback: { en: res.message, si: `FTP සාර්ථකයි: ${res.files.length} ගොනු ඇත.` } }
          : { passed: false, feedback: { en: res.message, si: res.message } };
      },
    },
  ],
};

// Category D: Server Config (DHCP + DNS/HTTPS)
const TRACK_DHCP_SERVER: GuidedTrack = {
  id: 'dhcp-server-config',
  categoryId: 'D',
  difficulty: 'Intermediate',
  estimatedMinutes: 12,
  name: {
    en: 'DHCP Dynamic IP Server Configuration',
    si: 'DHCP ස්වයංක්‍රීය IP සේවාදායක වින්‍යාසය',
  },
  summary: {
    en: 'Enable DHCP Server Pool on an Enterprise Server and obtain automatic IPv4 + Gateway + DNS leases on client PCs.',
    si: 'Server එකේ DHCP Pool සක්‍රිය කර PC වෙත ස්වයංක්‍රීයව IP ලිපින ලබාගන්න.',
  },
  requiredDevices: [
    { type: 'server', label: { en: 'DHCP Server', si: 'DHCP Server' }, count: 1, suggestedIp: '192.168.10.50' },
    { type: 'switch-l2', label: { en: 'Layer 2 Switch', si: 'Layer 2 Switch' }, count: 1 },
    { type: 'pc', label: { en: 'Client PC', si: 'Client PC' }, count: 2, suggestedIp: 'DHCP Auto' },
  ],
  requiredCables: { en: '3× Copper Straight-Through Ethernet cables', si: 'Straight-Through Ethernet කේබල් 3ක්' },
  requiredConfig: { en: 'Server IP 192.168.10.50/24; DHCP Service Enabled with matching pool.', si: 'Server IP 192.168.10.50/24 සහ DHCP Enabled.' },
  expectedResult: { en: 'PCs receive dynamic DHCP IPv4 leases from the server pool.', si: 'PC වලට DHCP මඟින් IP ලිපින ස්වයංක්‍රීයව ලැබේ.' },
  steps: [
    {
      id: 'dhcp-1-place',
      title: { en: 'Place Server, Switch & 2 Client PCs', si: 'Server, Switch සහ PC 2ක් තබන්න' },
      instruction: {
        en: 'Place 1 Server, 1 Switch, and 2 PCs on the canvas and connect all three to the Switch.',
        si: 'Server 1ක්, Switch 1ක් සහ PC 2ක් තබා Switch එකට සම්බන්ධ කරන්න.',
      },
      why: { en: 'DHCP uses Layer 2 UDP/67–68 broadcasts across the Switch to assign client IPs.', si: 'DHCP Switch හරහා Broadcast මඟින් IP ලිපින බෙදා දෙයි.' },
      validate: (topo) => {
        const srv = getServers(topo)[0];
        const sw = getSwitches(topo)[0];
        const pcs = getPcs(topo);
        if (!srv || !sw || pcs.length < 2) return { passed: false, feedback: { en: 'Need Server, Switch, and 2 PCs.', si: 'Server, Switch සහ PC 2ක් අවශ්‍යයි.' } };
        const linked = hasLinkBetween(topo, srv.id, sw.id) && hasLinkBetween(topo, pcs[0].id, sw.id) && hasLinkBetween(topo, pcs[1].id, sw.id);
        return linked
          ? { passed: true, feedback: { en: 'All 3 endpoints connected to Switch.', si: 'උපාංග සියල්ල Switch එකට සම්බන්ධයි.' } }
          : { passed: false, feedback: { en: 'Wire Server and both PCs to the Switch.', si: 'Server සහ PC 2 Switch එකට සම්බන්ධ කරන්න.' } };
      },
    },
    {
      id: 'dhcp-2-enable',
      title: { en: 'Enable DHCP Pool on Server (192.168.10.50)', si: 'Server හි DHCP Pool සක්‍රිය කරන්න' },
      instruction: {
        en: 'Open Server -> Interfaces (set eth0 = 192.168.10.50 / 255.255.255.0) and Services -> DHCP -> turn DHCP Server Enabled = ON.',
        si: 'Server eth0 = 192.168.10.50 ලබා දී Services -> DHCP සක්‍රිය (ON) කරන්න.',
      },
      why: { en: 'A DHCP Server must hold a static IP in the subnet it serves.', si: 'DHCP සේවාදායකයට ස්ථිර IP ලිපිනයක් තිබිය යුතුය.' },
      findTargetDevice: (topo) => getServers(topo)[0],
      autoOpenModal: { deviceMatcher: (d) => d.type === 'server', tab: 'services' },
      validate: (topo) => {
        const srv = getServers(topo)[0];
        const srvIp = firstValidIp(srv);
        if (!srv || !srvIp) return { passed: false, feedback: { en: 'Set static IPv4 on Server.', si: 'Server IP ලිපිනය යොදන්න.' } };
        if (!srv.serverServices?.dhcp.enabled) return { passed: false, feedback: { en: 'Enable DHCP Service on Server (Services tab).', si: 'Server Services හි DHCP සක්‍රිය කරන්න.' } };
        return { passed: true, feedback: { en: `DHCP enabled on ${srv.name} (${srvIp}).`, si: `${srv.name} (${srvIp}) මත DHCP සක්‍රියයි.` } };
      },
    },
    {
      id: 'dhcp-3-lease',
      title: { en: 'Request DHCP Lease on Both PCs', si: 'PC දෙකට DHCP මඟින් IP ලබා ගන්න' },
      instruction: {
        en: 'Open PC-1 & PC-2 -> IP Configuration -> click "Obtain IP Automatically (DHCP)" and verify both PCs can Ping the Server.',
        si: 'PC-1 සහ PC-2 -> IP Configuration හි "DHCP" ක්ලික් කර IP ලබාගෙන Server Ping කරන්න.',
      },
      why: { en: 'DORA (Discover, Offer, Request, Acknowledge) dynamically configures IP, Mask, Gateway, and DNS.', si: 'DORA ක්‍රියාවලියෙන් IP, Mask, Gateway සහ DNS ස්වයංක්‍රීයව ලැබේ.' },
      findTargetDevice: (topo) => getPcs(topo)[0],
      autoOpenModal: { deviceMatcher: (d) => d.type === 'pc' || d.type === 'laptop', tab: 'desktop', desktopApp: 'ip' },
      validate: (topo) => {
        const srv = getServers(topo)[0];
        const srvIp = firstValidIp(srv);
        const pcs = getPcs(topo);
        if (!srv || !srvIp || pcs.length < 2) return { passed: false, feedback: { en: 'Setup Server and 2 PCs.', si: 'Server සහ PC 2 සකසන්න.' } };
        const p1 = simulatePing(pcs[0].id, srvIp, topo.devices, topo.connections);
        const p2 = simulatePing(pcs[1].id, srvIp, topo.devices, topo.connections);
        return p1.success && p2.success
          ? { passed: true, feedback: { en: 'Both DHCP clients leased valid IPs and reach the Server!', si: 'PC දෙකම DHCP IP ලබාගෙන Server සමඟ සම්බන්ධ විය!' } }
          : { passed: false, feedback: { en: `Run "Obtain IP Automatically (DHCP)" on both PCs (${p1.errorReason || p2.errorReason}).`, si: 'PC 2කේම DHCP බොත්තම ඔබා IP ලබා ගන්න.' } };
      },
    },
  ],
};

const TRACK_DNS_WEB_SERVER: GuidedTrack = {
  id: 'dns-http-web-server',
  categoryId: 'D',
  difficulty: 'Intermediate',
  estimatedMinutes: 12,
  name: {
    en: 'DNS + HTTP/HTTPS Web Server Setup',
    si: 'DNS සහ Web Server (HTTP/HTTPS) වින්‍යාසය',
  },
  summary: {
    en: 'Host an internal intranet website on HTTP/HTTPS (:80/:443), map its A-record in DNS, and load it by domain name from a PC.',
    si: 'DNS A-Record සහ HTTP/HTTPS Web Server සකසා PC Web Browser මඟින් වෙබ් අඩවිය විවෘත කරන්න.',
  },
  requiredDevices: [
    { type: 'pc', label: { en: 'Client PC', si: 'Client PC' }, count: 1, suggestedIp: '192.168.10.20' },
    { type: 'switch-l2', label: { en: 'Layer 2 Switch', si: 'Layer 2 Switch' }, count: 1 },
    { type: 'server', label: { en: 'DNS & Web Server', si: 'DNS & Web Server' }, count: 1, suggestedIp: '192.168.10.50' },
  ],
  requiredCables: { en: '2× Copper Straight-Through Ethernet cables', si: 'Straight-Through Ethernet කේබල් 2ක්' },
  requiredConfig: { en: 'PC Preferred DNS = 192.168.10.50; Server DNS A-Record points to 192.168.10.50; HTTP/HTTPS On.', si: 'PC DNS = 192.168.10.50 සහ Server DNS/HTTP ON.' },
  expectedResult: { en: 'nslookup resolves domain and HTTPS (:443) returns 200 OK.', si: 'Domain නාමයෙන් HTTPS 200 OK පිටුව පෙන්වයි.' },
  steps: [
    {
      id: 'web-1-wire',
      title: { en: 'Wire PC & Web Server to Switch', si: 'PC සහ Web Server Switch එකට සම්බන්ධ කරන්න' },
      instruction: {
        en: 'Place PC, Switch, and Server, wire them, and set PC = 192.168.10.20/24 (DNS = 192.168.10.50) & Server = 192.168.10.50/24.',
        si: 'PC (192.168.10.20, DNS 192.168.10.50) සහ Server (192.168.10.50) Switch එකට සම්බන්ධ කරන්න.',
      },
      why: { en: 'Workstations must know the DNS Server IP to translate domain names before opening HTTP/HTTPS connections.', si: 'වෙබ් නාමයන් IP බවට පෙරළීමට PC හි DNS Server IP සකස් කළ යුතුය.' },
      findTargetDevice: (topo) => getPcs(topo)[0],
      autoOpenModal: { deviceMatcher: (d) => d.type === 'pc' || d.type === 'laptop', tab: 'desktop', desktopApp: 'ip' },
      validate: (topo) => {
        const pc = getPcs(topo)[0];
        const srv = getServers(topo)[0];
        const srvIp = firstValidIp(srv);
        if (!pc || !srv || !srvIp) return { passed: false, feedback: { en: 'Place and assign IPs to PC & Server.', si: 'PC සහ Server IP සකසන්න.' } };
        if (!pc.dnsServer || !isValidIPv4(pc.dnsServer)) return { passed: false, feedback: { en: `Set Preferred DNS on ${pc.name} to ${srvIp}.`, si: `${pc.name} හි DNS ලිපිනය ${srvIp} ලෙස සකසන්න.` } };
        return { passed: true, feedback: { en: `PC DNS configured (${pc.dnsServer}).`, si: `PC DNS සූදානම් (${pc.dnsServer}).` } };
      },
    },
    {
      id: 'web-2-browse',
      title: { en: 'Verify DNS Lookup & HTTPS Web Load', si: 'DNS සහ HTTPS වෙබ් පිවිසුම තහවුරු කරන්න' },
      instruction: {
        en: 'Ensure Server DNS A-record & HTTP/HTTPS are enabled, then open PC -> Web Browser -> https://intranet.prasatek.local.',
        si: 'PC -> Web Browser හි https://intranet.prasatek.local පරීක්ෂා කරන්න.',
      },
      why: { en: 'Verifies UDP/53 DNS resolution followed by TCP/443 TLS HTTPS request end-to-end.', si: 'UDP/53 DNS සහ TCP/443 HTTPS ක්‍රියාවලිය තහවුරු වේ.' },
      findTargetDevice: (topo) => getPcs(topo)[0],
      autoOpenModal: { deviceMatcher: (d) => d.type === 'pc' || d.type === 'laptop', tab: 'desktop', desktopApp: 'browser' },
      validate: (topo) => {
        const pc = getPcs(topo)[0];
        const srv = getServers(topo)[0];
        const domain = srv?.serverServices?.dns.records[0]?.domain || 'intranet.prasatek.local';
        if (!pc || !srv) return { passed: false, feedback: { en: 'Missing PC or Server.', si: 'PC හෝ Server නොමැත.' } };
        const dns = simulateDnsLookup(pc.id, domain, topo.devices, topo.connections);
        if (!dns.success) return { passed: false, feedback: { en: `DNS failed: ${dns.traceLines.join(' ')}`, si: `DNS අසාර්ථකයි: ${dns.traceLines.join(' ')}` } };
        const https = simulateHttpRequest(pc.id, `https://${domain}`, topo.devices, topo.connections, 'https');
        return https.success
          ? { passed: true, feedback: { en: `HTTPS 200 OK loaded "${domain}" (${https.resolvedIp})!`, si: `HTTPS 200 OK: "${domain}" සාර්ථකයි!` } }
          : { passed: false, feedback: { en: https.error || 'HTTPS request failed.', si: https.error || 'HTTPS අසාර්ථකයි.' } };
      },
    },
  ],
};

// Category E: Firewall & Security
const TRACK_FIREWALL_ACL: GuidedTrack = {
  id: 'firewall-icmp-acl',
  categoryId: 'E',
  difficulty: 'Intermediate',
  estimatedMinutes: 12,
  name: {
    en: 'Firewall Inbound ACL Protection & Rule Priority',
    si: 'Firewall ACL ආරක්ෂණ නීති සහ ප්‍රමුඛතාවය',
  },
  summary: {
    en: 'Place a Router/Firewall between two subnets, verify connectivity, then apply an ACL rule denying unauthorized ICMP/HTTP traffic.',
    si: 'Firewall/Router හරහා ජාල 2ක් සම්බන්ධ කර ACL නීතියක් මඟින් ICMP හෝ HTTP ගමනාගමනය අවහිර කර පරීක්ෂා කරන්න.',
  },
  requiredDevices: [
    { type: 'pc', label: { en: 'Inside & Outside PCs', si: 'ඇතුළත හා පිටත PC' }, count: 2, suggestedIp: '10.0.1.10 & 10.0.2.10' },
    { type: 'firewall', label: { en: 'Firewall / Router', si: 'Firewall / Router' }, count: 1, suggestedIp: '10.0.1.1 & 10.0.2.1' },
  ],
  requiredCables: { en: 'Copper Crossover or Switch Ethernet links on Inside & Outside', si: 'Inside සහ Outside ජාල සම්බන්ධතා' },
  requiredConfig: { en: 'PC-1 (10.0.1.10, GW 10.0.1.1) <-> Firewall <-> PC-2 (10.0.2.10, GW 10.0.2.1) + Deny ACL Rule', si: 'PC-1 <-> Firewall <-> PC-2 සහ Deny ACL නීතිය' },
  expectedResult: { en: 'ICMP traffic matches the configured Firewall ACL rule and drops blocked packets.', si: 'Firewall ACL නීතිය අනුව පැකට් පෙරහන් වේ.' },
  steps: [
    {
      id: 'fw-1-topo',
      title: { en: 'Place Firewall/Router & 2 Segment Hosts', si: 'Firewall/Router සහ PC 2ක් තබන්න' },
      instruction: {
        en: 'Place a Firewall (or Router) and 2 PCs: PC-1 (10.0.1.10/24, GW 10.0.1.1) on Inside (10.0.1.1/24) and PC-2 (10.0.2.10/24, GW 10.0.2.1) on Outside (10.0.2.1/24).',
        si: 'Firewall/Router 1ක් සහ PC 2ක් තබා Inside (10.0.1.x) සහ Outside (10.0.2.x) ලෙස සම්බන්ධ කරන්න.',
      },
      why: { en: 'Firewalls filter packets crossing security zones (Inside -> Outside -> DMZ).', si: 'Firewall මඟින් ආරක්ෂක කලාප අතර ගමන් කරන පැකට් පරීක්ෂා කරයි.' },
      findTargetDevice: (topo) => getFirewalls(topo)[0],
      validate: (topo) => {
        const fw = getFirewalls(topo)[0];
        const pcs = getPcs(topo);
        if (!fw || pcs.length < 2) return { passed: false, feedback: { en: 'Place 1 Firewall/Router and 2 PCs.', si: 'Firewall/Router 1ක් සහ PC 2ක් තබන්න.' } };
        const ip1 = firstValidIp(pcs[0]);
        const ip2 = firstValidIp(pcs[1]);
        if (!ip1 || !ip2) return { passed: false, feedback: { en: 'Assign IPv4 & Gateway to both PCs.', si: 'PC 2කටම IP සහ Gateway ලබා දෙන්න.' } };
        return { passed: true, feedback: { en: `Zone hosts ready (${ip1} and ${ip2}).`, si: `උපාංග සූදානම් (${ip1}, ${ip2}).` } };
      },
    },
    {
      id: 'fw-2-acl-rule',
      title: { en: 'Add a Firewall Security Rule (Deny Rule)', si: 'Firewall ACL Deny නීතියක් එක් කරන්න' },
      instruction: {
        en: 'Open Firewall -> Security / ACLs -> add at least 1 DENY rule (e.g. Inbound DENY ICMP from any -> any), then verify with ACL Rule Order Tester.',
        si: 'Firewall -> Security / ACLs තුළ DENY නීතියක් (උදා: DENY ICMP any -> any) එක් කරන්න.',
      },
      why: { en: 'Ordered top-down ACLs decide Permit/Deny on every routed packet in real firewalls.', si: 'Firewall ACL නීති ඉහළ සිට පහළට අනුපිළිවෙලින් පරීක්ෂා කරනු ලැබේ.' },
      findTargetDevice: (topo) => getFirewalls(topo)[0],
      autoOpenModal: { deviceMatcher: (d) => d.type === 'firewall' || d.type === 'router', tab: 'security' },
      validate: (topo) => {
        const fw = getFirewalls(topo)[0];
        if (!fw) return { passed: false, feedback: { en: 'Firewall missing.', si: 'Firewall නොමැත.' } };
        const denyRules = (fw.acls || []).filter((r) => r.action === 'deny');
        if (denyRules.length === 0) {
          return { passed: false, feedback: { en: `Add at least one DENY rule in ${fw.name} -> Security / ACLs.`, si: `${fw.name} -> Security තුළ DENY නීතියක් එක් කරන්න.` } };
        }
        const firstDeny = denyRules[0];
        const testEval = evaluateAcls(
          fw,
          firstDeny.direction,
          firstDeny.interfaceId || fw.interfaces[0]?.id || '',
          firstDeny.protocol === 'icmp' ? 'ICMP' : firstDeny.protocol === 'udp' ? 'DNS' : 'HTTP',
          firstDeny.srcIp === 'any' || firstDeny.srcIp === '0.0.0.0' ? '10.0.1.10' : firstDeny.srcIp,
          !firstDeny.dstIp || firstDeny.dstIp === 'any' || firstDeny.dstIp === '0.0.0.0' ? '10.0.2.10' : firstDeny.dstIp,
          firstDeny.dstPort || 80
        );
        return !testEval.permitted
          ? { passed: true, feedback: { en: `Firewall rule #${(testEval.matchedIndex ?? 0) + 1} verified blocking matching traffic!`, si: 'Firewall ACL නීතිය සාර්ථකව ක්‍රියාත්මකයි!' } }
          : { passed: false, feedback: { en: 'A higher-priority PERMIT rule overrides your DENY rule — use Move Up in Security tab.', si: 'ඉහළින් ඇති PERMIT නීතිය නිසා DENY ක්‍රියා නොකරයි.' } };
      },
    },
  ],
};

// Category F: Routing & IP Config
const TRACK_MULTI_SUBNET_ROUTER: GuidedTrack = {
  id: 'two-subnets-single-router',
  categoryId: 'F',
  difficulty: 'Intermediate',
  estimatedMinutes: 14,
  name: {
    en: 'Route Between Two Subnets (Single Router)',
    si: 'Router එකක් හරහා ජාල දෙකක් සම්බන්ධ කිරීම',
  },
  summary: {
    en: 'Connect Subnet A (192.168.1.0/24) and Subnet B (192.168.2.0/24) across a Layer 3 Router with proper Default Gateways.',
    si: '192.168.1.0/24 සහ 192.168.2.0/24 උපජාල දෙක Router එකක් හරහා සම්බන්ධ කරන්න.',
  },
  requiredDevices: [
    { type: 'router', label: { en: 'Enterprise Router', si: 'Router' }, count: 1, suggestedIp: '192.168.1.1 & 192.168.2.1' },
    { type: 'switch-l2', label: { en: 'Layer 2 Switch', si: 'Switch' }, count: 2 },
    { type: 'pc', label: { en: 'Subnet PCs', si: 'PC පරිගණක' }, count: 2, suggestedIp: '192.168.1.10 & 192.168.2.10' },
  ],
  requiredCables: { en: '4× Copper Straight-Through Ethernet cables', si: 'Straight-Through කේබල් 4ක්' },
  requiredConfig: { en: 'Router Gig0/0=192.168.1.1, Gig0/1=192.168.2.1; PCs set matching Default Gateways.', si: 'Router Gig0/0, Gig0/1 සහ PC Default Gateways.' },
  expectedResult: { en: 'Cross-subnet Ping (192.168.1.10 -> 192.168.2.10) succeeds through the Router.', si: 'ජාල දෙක අතර Ping සාර්ථකව සිදුවේ.' },
  steps: [
    {
      id: 'rt-1-devices',
      title: { en: 'Place Router, 2 Switches, & 2 PCs', si: 'Router 1, Switch 2 සහ PC 2 තබන්න' },
      instruction: {
        en: 'Place 1 Router, 2 Switches, and 2 PCs (one on each side) and wire PC-1->Switch-1->Router(Gig0/0) and PC-2->Switch-2->Router(Gig0/1).',
        si: 'Router 1, Switch 2 සහ PC 2ක් තබා දෙපස ජාල ලෙස සම්බන්ධ කරන්න.',
      },
      why: { en: 'Each Router interface separates an independent Layer 3 broadcast domain.', si: 'සෑම Router Port එකක්ම වෙනම ජාලයක් (Subnet) නියෝජනය කරයි.' },
      findTargetDevice: (topo) => getRouters(topo)[0],
      validate: (topo) => {
        const r = getRouters(topo)[0];
        const sw = getSwitches(topo);
        const pcs = getPcs(topo);
        if (!r || sw.length < 2 || pcs.length < 2) {
          return { passed: false, feedback: { en: 'Need 1 Router, 2 Switches, and 2 PCs.', si: 'Router 1, Switch 2 සහ PC 2ක් අවශ්‍යයි.' } };
        }
        const links = topo.connections.filter((c) => c.sourceDeviceId === r.id || c.targetDeviceId === r.id);
        return links.length >= 2
          ? { passed: true, feedback: { en: `${r.name} wired to both LAN segments.`, si: 'ජාල දෙකම Router එකට සම්බන්ධයි.' } }
          : { passed: false, feedback: { en: `Connect ${r.name} to both Switch-1 and Switch-2.`, si: `${r.name} Switch දෙකටම සම්බන්ධ කරන්න.` } };
      },
    },
    {
      id: 'rt-2-interfaces',
      title: { en: 'Assign Router Interfaces & Host Gateways', si: 'Router Port සහ PC Gateway IP සකසන්න' },
      instruction: {
        en: 'Set Router Gig0/0 = 192.168.1.1/24 & Gig0/1 = 192.168.2.1/24. Set PC-1 = 192.168.1.10 (GW 192.168.1.1) and PC-2 = 192.168.2.10 (GW 192.168.2.1).',
        si: 'Router IP (192.168.1.1 / 192.168.2.1) සහ PC IP/Gateway සකසන්න.',
      },
      why: { en: 'Hosts send off-subnet packets to their Default Gateway MAC address.', si: 'වෙනත් ජාලයකට දත්ත යැවීමේදී පරිගණක Default Gateway වෙත යවයි.' },
      findTargetDevice: (topo) => getRouters(topo)[0],
      autoOpenModal: { deviceMatcher: (d) => d.type === 'router', tab: 'interfaces' },
      validate: (topo) => {
        const pcs = getPcs(topo);
        const r = getRouters(topo)[0];
        if (!r || pcs.length < 2) return { passed: false, feedback: { en: 'Missing devices.', si: 'උපාංග අඩුයි.' } };
        const ip1 = firstValidIp(pcs[0]);
        const ip2 = firstValidIp(pcs[1]);
        if (!ip1 || !ip2) return { passed: false, feedback: { en: 'Configure IPs on both PCs.', si: 'PC 2කේම IP සකසන්න.' } };
        const ping = simulatePing(pcs[0].id, ip2, topo.devices, topo.connections);
        return ping.success
          ? { passed: true, feedback: { en: `Routed Ping ${ip1} -> ${ip2} succeeded (${ping.rttMs}ms)!`, si: `Router හරහා Ping (${ping.rttMs}ms) සාර්ථකයි!` } }
          : { passed: false, feedback: { en: `Routing check failed: ${ping.errorReason}`, si: `දෝෂය: ${ping.errorReason}` } };
      },
    },
  ],
};

// Category G: Network Troubleshooting (With optional broken practice starter)
const TRACK_TROUBLESHOOT_IP: GuidedTrack = {
  id: 'troubleshoot-duplicate-ip-subnet',
  categoryId: 'G',
  difficulty: 'Intermediate',
  estimatedMinutes: 8,
  name: {
    en: 'Fix Duplicate IP & Subnet Mismatch Fault',
    si: 'IP ගැටුමක් සහ වැරදි Subnet දෝෂයක් නිවැරදි කිරීම',
  },
  summary: {
    en: 'Identify duplicate IP addresses, mismatched subnet masks, or down interfaces on your topology and restore full Ping.',
    si: 'ජාලයේ ඇති Duplicate IP සහ Subnet වැරදි හඳුනාගෙන Ping සම්බන්ධතාවය යථා තත්ත්වයට පත් කරන්න.',
  },
  requiredDevices: [
    { type: 'switch-l2', label: { en: 'Layer 2 Switch', si: 'Layer 2 Switch' }, count: 1 },
    { type: 'pc', label: { en: 'Workstations', si: 'PC පරිගණක' }, count: 2, suggestedIp: '192.168.1.10 & 192.168.1.11' },
  ],
  requiredCables: { en: '2× Copper Straight-Through cables', si: 'Straight-Through කේබල් 2ක්' },
  requiredConfig: { en: 'Zero duplicate IPs, zero down links, all hosts in same subnet.', si: 'IP ගැටුම් නොමැති එකම Subnet වින්‍යාසය.' },
  expectedResult: { en: 'Topology health check passes 100% and Ping succeeds.', si: 'සියලු ජාල දෝෂ නිරාකරණය වී Ping සාර්ථක වේ.' },
  steps: [
    {
      id: 'ts-1-scan',
      title: { en: 'Eliminate All Duplicate IPv4 Conflicts', si: 'Duplicate IP ගැටුම් ඉවත් කරන්න' },
      instruction: {
        en: 'Inspect every host/router IPv4 address on the canvas and ensure no two active interfaces share the same IP.',
        si: 'Canvas හි කිසිදු උපාංග 2ක් එකම IP ලිපිනයක් භාවිතා නොකරන බව තහවුරු කරන්න.',
      },
      why: { en: 'Duplicate IP addresses cause ARP poisoning/flapping and break unicast delivery.', si: 'එකම IP ලිපිනය උපාංග දෙකකට දීමෙන් ARP ගැටුම් ඇතිවී දත්ත ගමනාගමනය බිඳ වැටේ.' },
      findTargetDevice: (topo) => {
        const dupes = findDuplicateIps(topo);
        if (dupes.length === 0) return getPcs(topo)[0];
        return topo.devices.find((d) => d.interfaces.some((i) => i.ipAddress.trim() === dupes[0].ip));
      },
      autoOpenModal: { deviceMatcher: (d) => d.type === 'pc' || d.type === 'laptop', tab: 'desktop', desktopApp: 'ip' },
      validate: (topo) => {
        const dupes = findDuplicateIps(topo);
        if (dupes.length > 0) {
          return {
            passed: false,
            feedback: {
              en: `Duplicate IP ${dupes[0].ip} found on: ${dupes[0].devices.join(' & ')}`,
              si: `IP ගැටුම: ${dupes[0].ip} (${dupes[0].devices.join(' & ')})`,
            },
          };
        }
        return { passed: true, feedback: { en: 'No duplicate IP conflicts found.', si: 'Duplicate IP ගැටුම් නොමැත.' } };
      },
    },
    {
      id: 'ts-2-links',
      title: { en: 'Restore Any Down / Shutdown Links', si: 'අක්‍රිය සබැඳි (Down Links) සක්‍රිය කරන්න' },
      instruction: {
        en: 'Verify every device is Powered On and no cable port is administratively Shutdown.',
        si: 'සියලු උපාංග Powered On කර Shutdown වී ඇති Port සක්‍රිය කරන්න.',
      },
      why: { en: 'A single powered-off device or shutdown interface isolates an entire segment.', si: 'Port එකක් හෝ උපාංගයක් Shutdown වී තිබීමෙන් සම්පූර්ණ ජාල කොටසක් අක්‍රිය වේ.' },
      validate: (topo) => {
        const issues = countDownLinks(topo);
        if (issues.length > 0) {
          return { passed: false, feedback: { en: `Down link: ${issues[0]}`, si: `අක්‍රිය සබැඳිය: ${issues[0]}` } };
        }
        return topo.connections.length > 0
          ? { passed: true, feedback: { en: 'All wired/wireless links are Up!', si: 'සියලු කේබල් සබැඳි සක්‍රියයි!' } }
          : { passed: false, feedback: { en: 'No cables connected on canvas yet.', si: 'තවම කේබල් සම්බන්ධ කර නැත.' } };
      },
    },
    {
      id: 'ts-3-ping',
      title: { en: 'Verify End-to-End Ping Recovery', si: 'අවසන් Ping පරීක්ෂාව තහවුරු කරන්න' },
      instruction: {
        en: 'Ensure PC 1 and PC 2 share a valid subnet/gateway path and verify simulated Ping succeeds.',
        si: 'PC 1 සහ PC 2 අතර සාර්ථක Ping පරීක්ෂාව තහවුරු කරන්න.',
      },
      why: { en: 'Always conclude troubleshooting with a live ICMP test after applying fixes.', si: 'දෝෂ නිවැරදි කිරීමෙන් පසු සැමවිටම Ping මගින් තහවුරු කරන්න.' },
      findTargetDevice: (topo) => getPcs(topo)[0],
      validate: (topo) => {
        const pcs = getPcs(topo);
        if (pcs.length < 2) return { passed: false, feedback: { en: 'Need at least 2 PCs.', si: 'PC 2ක් අවශ්‍යයි.' } };
        const ip2 = firstValidIp(pcs[1]);
        if (!ip2) return { passed: false, feedback: { en: `Set a valid IPv4 on ${pcs[1].name}.`, si: `${pcs[1].name} IP සකසන්න.` } };
        const ping = simulatePing(pcs[0].id, ip2, topo.devices, topo.connections);
        return ping.success
          ? { passed: true, feedback: { en: `Troubleshoot complete! Ping ${pcs[0].name} -> ${ip2} OK (${ping.rttMs}ms).`, si: `දෝෂ නිරාකරණය සම්පූර්ණයි! Ping සාර්ථකයි.` } }
          : { passed: false, feedback: { en: `Still failing: ${ping.errorReason}`, si: `තවම අසාර්ථකයි: ${ping.errorReason}` } };
      },
    },
  ],
};

// Category H: Advanced Networking
const TRACK_BRANCH_ENTERPRISE: GuidedTrack = {
  id: 'advanced-enterprise-branch',
  categoryId: 'H',
  difficulty: 'Advanced',
  estimatedMinutes: 18,
  name: {
    en: 'Full Enterprise Office (Router + Firewall + Server + Switch + PC + Printer)',
    si: 'සම්පූර්ණ ආයතනික ජාලය (Router + Firewall + Server + Switch + Printer)',
  },
  summary: {
    en: 'Architect a multi-tier office network combining routed services (DNS/HTTP/DHCP), firewall security, and shared network printing.',
    si: 'Router, Firewall, Server, Switch සහ Network Printer එකට එක්කර සම්පූර්ණ ආයතනික ජාලයක් සාදන්න.',
  },
  requiredDevices: [
    { type: 'router', label: { en: 'Core Router', si: 'Core Router' }, count: 1, suggestedIp: '192.168.10.1' },
    { type: 'switch-l2', label: { en: 'Distribution Switch', si: 'Switch' }, count: 1 },
    { type: 'server', label: { en: 'App/DNS/DHCP Server', si: 'Server' }, count: 1, suggestedIp: '192.168.10.50' },
    { type: 'pc', label: { en: 'Employee PCs', si: 'PC පරිගණක' }, count: 2, suggestedIp: '192.168.10.20 - .21' },
    { type: 'network-printer', label: { en: 'Office Printer', si: 'Office Printer' }, count: 1, suggestedIp: '192.168.10.55' },
  ],
  requiredCables: { en: 'Ethernet Straight-Through & Fiber/Crossover trunks', si: 'Ethernet සහ Fiber සබැඳි' },
  requiredConfig: { en: 'All endpoints reach Server HTTP & Printer Print Queue cleanly.', si: 'සියලු උපාංග Server සහ Printer වෙත සම්බන්ධ වීම.' },
  expectedResult: { en: 'PC reaches Server (Ping + HTTP) and submits Print Job to Printer.', si: 'HTTP සහ Print යන දෙකම සාර්ථක වීම.' },
  steps: [
    {
      id: 'ent-1-build',
      title: { en: 'Assemble Core Topology Devices', si: 'ප්‍රධාන ජාල උපාංග සියල්ල එක් කරන්න' },
      instruction: {
        en: 'Ensure your canvas contains at least 1 Router, 1 Switch, 1 Server, 1 Printer, and 2 PCs.',
        si: 'Router 1, Switch 1, Server 1, Printer 1 සහ PC 2ක් Canvas මත තබන්න.',
      },
      why: { en: 'Enterprise campuses separate core routing, distribution switching, servers, printers, and user desks.', si: 'ආයතනික ජාලයක Routing, Switching, Servers සහ මුද්‍රණ යන්ත්‍ර වෙන්ව සංවිධානය වේ.' },
      validate: (topo) => {
        const missing = checkRequiredDevicesStatus(TRACK_BRANCH_ENTERPRISE, topo).filter((x) => !x.satisfied);
        if (missing.length > 0) {
          const desc = missing.map((m) => `${m.spec.label.en} (${m.placed}/${m.spec.count})`).join(', ');
          return { passed: false, feedback: { en: `Missing: ${desc}`, si: `අඩු උපාංග: ${desc}` } };
        }
        return { passed: true, feedback: { en: 'All enterprise devices placed!', si: 'සියලු උපාංග සූදානම්!' } };
      },
    },
    {
      id: 'ent-2-services-verify',
      title: { en: 'Verify Server HTTP & Network Printing', si: 'Server Web සහ Printer සේවා තහවුරු කරන්න' },
      instruction: {
        en: 'Configure valid subnet IPs across PC, Server, and Printer, then verify both HTTP/200 to Server and Print Job delivery to Printer.',
        si: 'PC, Server සහ Printer හි IP ලබා දී HTTP සහ Print සේවා සාර්ථක බව තහවුරු කරන්න.',
      },
      why: { en: 'Full production readiness verifies every user-facing application service, not only ICMP Ping.', si: 'සැබෑ ජාල පරීක්ෂාවකදී Ping පමණක් නොව Web සහ Print සේවාද තහවුරු කරයි.' },
      findTargetDevice: (topo) => getPcs(topo)[0],
      validate: (topo) => {
        const pc = getPcs(topo)[0];
        const srv = getServers(topo)[0];
        const prt = getPrinters(topo)[0];
        const srvIp = firstValidIp(srv);
        const prtIp = firstValidIp(prt);
        if (!pc || !srvIp || !prtIp) return { passed: false, feedback: { en: 'Configure valid IPs on PC, Server, and Printer.', si: 'PC, Server සහ Printer IP සකසන්න.' } };
        const httpRes = simulateHttpRequest(pc.id, srvIp, topo.devices, topo.connections, 'http');
        if (!httpRes.success) return { passed: false, feedback: { en: `Web Server unreachable: ${httpRes.error}`, si: `Web Server දෝෂය: ${httpRes.error}` } };
        const prtRes = simulatePrintJob(pc.id, prtIp, 'Enterprise-Report.pdf', 1, topo.devices, topo.connections);
        return prtRes.success
          ? { passed: true, feedback: { en: `Enterprise verified: HTTP 200 (${srvIp}) & Print Ready (${prtIp})!`, si: 'ආයතනික ජාල පරීක්ෂාව 100% සාර්ථකයි!' } }
          : { passed: false, feedback: { en: `Print check failed: ${prtRes.message}`, si: prtRes.message } };
      },
    },
  ],
};

export const GUIDED_NETWORK_TRACKS: GuidedTrack[] = [
  TRACK_BEGINNER_LAN,
  TRACK_TWO_SWITCHES,
  TRACK_WIRED_PRINTER,
  TRACK_WIRELESS_PRINTER,
  TRACK_SMB_FILE_SHARING,
  TRACK_FTP_SERVER,
  TRACK_DHCP_SERVER,
  TRACK_DNS_WEB_SERVER,
  TRACK_FIREWALL_ACL,
  TRACK_MULTI_SUBNET_ROUTER,
  TRACK_TROUBLESHOOT_IP,
  TRACK_BRANCH_ENTERPRISE,
  ...NETWORK_GUIDED_TASKS_EXTRA,
  ...NETWORK_GUIDED_TASKS_PRO,
];

export function getGuidedTracksByCategory(categoryId: GuidedCategoryId): GuidedTrack[] {
  return GUIDED_NETWORK_TRACKS.filter((t) => (t.categoryId || 'A') === categoryId);
}
