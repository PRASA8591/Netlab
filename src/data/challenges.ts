import { buildLabTopology, validateLabTopology } from '../engine/labValidator';
import { evaluateCctvSystem } from '../engine/cctvEngine';
import { NETWORK_TEMPLATES } from './networkTemplates';
import { CCTV_TEMPLATES } from '../models/cctvCatalog';
import { simulatePing } from '../engine/simulationEngine';
import type { CctvTopologyState } from '../types/cctv';
import type { TopologyState } from '../types/network';
import type { NetworkChallenge } from '../types/itWorld';

export const NETWORK_CHALLENGES: NetworkChallenge[] = [
  {
    id: 'ch-connect-two-pcs',
    title: { en: 'Connect Two Computers on a LAN', si: 'පරිගණක දෙකක් LAN එකක සම්බන්ධ කරන්න' },
    difficulty: 'beginner',
    category: 'network',
    points: 50,
    objective: {
      en: 'Wire PC-2 to the switch and configure its IPv4 address so PC-1 and PC-2 can ping each other.',
      si: 'PC-2 switch එකට සම්බන්ධ කර PC-1 සහ PC-2 අතර ping සාර්ථක වන ලෙස IP ලිපිනය සකසන්න.',
    },
    tasks: [
      { en: 'Connect PC-2 to an available switch port', si: 'PC-2 හිස් switch port එකකට සම්බන්ධ කරන්න' },
      { en: 'Assign an IPv4 address in the same subnet as PC-1', si: 'PC-1 ඇති subnet එකටම ගැළපෙන IPv4 ලිපිනයක් දෙන්න' },
      { en: 'Verify ICMP ping succeeds between PC-1 and PC-2', si: 'PC-1 සහ PC-2 අතර Ping සාර්ථක බව තහවුරු කරන්න' },
    ],
    hints: [
      { en: 'Check PC-1’s IP address and subnet mask first.', si: 'පළමුව PC-1 හි IP ලිපිනය සහ subnet mask පරීක්ෂා කරන්න.' },
      { en: 'Both PCs must be cabled to SW-Academy before ping can succeed.', si: 'Ping සාර්ථක වීමට PC දෙකම SW-Academy වෙත සම්බන්ධ වී තිබිය යුතුය.' },
    ],
    validatorId: 'val-l1-lan-ping',
    mode: 'network',
    buildStarterNetwork: () => buildLabTopology('lab-l1-lan-ping'),
  },
  {
    id: 'ch-fix-bad-ip',
    title: { en: 'Fix Incorrect Subnet / IP Configuration', si: 'වැරදි IP සහ Subnet සැකසුමක් නිවැරදි කරන්න' },
    difficulty: 'beginner',
    category: 'network',
    points: 75,
    objective: {
      en: 'Two HR PCs sit on a /26 network but cannot communicate. Find and fix the addressing mistake.',
      si: '/26 ජාලයක ඇති HR PC දෙකක් සම්බන්ධ නොවේ. වැරදි IP සැකසුම සොයා නිවැරදි කරන්න.',
    },
    tasks: [
      { en: 'Compare the subnet mask and usable host range of both HR PCs', si: 'HR PC දෙකේම subnet mask සහ host range සසඳන්න' },
      { en: 'Correct the misconfigured PC address into the valid /26 block', si: 'වැරදි PC IP එක නිවැරදි /26 පරාසයට වෙනස් කරන්න' },
    ],
    hints: [
      { en: 'A /26 mask (255.255.255.192) splits networks in blocks of 64 addresses.', si: '/26 mask එකක් (255.255.255.192) IP කොටස් 64කට බෙදයි.' },
      { en: 'Usable hosts in 192.168.50.0/26 run from .1 through .62.', si: '192.168.50.0/26 හි වලංගු hosts .1 සිට .62 දක්වා වේ.' },
    ],
    validatorId: 'val-l4-subnetting',
    mode: 'network',
    buildStarterNetwork: () => buildLabTopology('lab-l4-subnetting'),
  },
  {
    id: 'ch-default-gateway',
    title: { en: 'Restore Remote Connectivity (Gateway)', si: 'Default Gateway සකසා දුරස්ථ සම්බන්ධතාවය ලබා දෙන්න' },
    difficulty: 'beginner',
    category: 'network',
    points: 75,
    objective: {
      en: 'LAN-Host can reach its local switch but fails to reach Remote-Server across the router.',
      si: 'LAN-Host හට local switch පෙනුනත් router හරහා Remote-Server වෙත සම්බන්ධ විය නොහැක.',
    },
    tasks: [
      { en: 'Identify the router LAN interface IP address', si: 'Router LAN interface IP ලිපිනය හඳුනා ගන්න' },
      { en: 'Set the missing Default Gateway on LAN-Host', si: 'LAN-Host හි අඩු Default Gateway එක සකසන්න' },
    ],
    hints: [
      { en: 'Remote subnets require packets to be sent to your local router interface.', si: 'වෙනත් subnet වෙත යාමට local router interface IP එක gateway ලෙස අවශ්‍ය වේ.' },
    ],
    validatorId: 'val-l3-ip-gateway',
    mode: 'network',
    buildStarterNetwork: () => buildLabTopology('lab-l3-ip-gateway'),
  },
  {
    id: 'ch-configure-printer',
    title: { en: 'Deploy a Shared Network Printer', si: 'හවුල් Network Printer එකක් සකසන්න' },
    difficulty: 'beginner',
    category: 'network',
    points: 80,
    objective: {
      en: 'Bring a network printer online on the office subnet so workstations can reach and print to it.',
      si: 'කාර්යාල පරිගණකවලට මුද්‍රණය කළ හැකි ලෙස network printer එකක් සම්බන්ධ කර IP සකසන්න.',
    },
    tasks: [
      { en: 'Verify the printer is powered on and linked to the switch', si: 'Printer එක power on කර switch එකට සම්බන්ධ කර ඇති බව බලන්න' },
      { en: 'Ensure the printer IP matches the office LAN subnet', si: 'Printer IP එක කාර්යාල LAN subnet එකට ගැළපෙන බව තහවුරු කරන්න' },
    ],
    hints: [
      { en: 'Check the workstation IP subnet and verify printer cable link status.', si: 'Workstation subnet එක සහ printer cable link එක පරීක්ෂා කරන්න.' },
    ],
    validatorId: 'ch-printer-ok',
    mode: 'network',
    buildStarterNetwork: () => {
      const tpl = NETWORK_TEMPLATES.find((t) => t.id === 'tpl-office-printer') || NETWORK_TEMPLATES[0];
      const topo = tpl.build();
      const prt = topo.devices.find((d) => d.type === 'printer' || d.type === 'network-printer');
      if (prt && prt.interfaces[0]) prt.interfaces[0].ipAddress = '';
      return topo;
    },
  },
  {
    id: 'ch-dhcp-dns',
    title: { en: 'Configure DHCP & DNS Services', si: 'DHCP සහ DNS සේවා සකසන්න' },
    difficulty: 'intermediate',
    category: 'network',
    points: 100,
    objective: {
      en: 'Enable the DHCP server service and configure the client PC to resolve internal hostnames via DNS.',
      si: 'DHCP server සේවාව සක්‍රිය කර client PC හි DNS සේවාදායක ලිපිනය නිවැරදිව සකසන්න.',
    },
    tasks: [
      { en: 'Enable the DHCP service on the office server', si: 'Server එකේ DHCP සේවාව enable කරන්න' },
      { en: 'Point the client workstation DNS server to the DNS/DHCP server IP', si: 'Client PC හි DNS IP ලිපිනය server IP වෙත යොමු කරන්න' },
    ],
    hints: [
      { en: 'Open the Server configuration panel → Services tab → DHCP.', si: 'Server panel → Services tab → DHCP වෙත යන්න.' },
    ],
    validatorId: 'val-l7-dhcp-dns',
    mode: 'network',
    buildStarterNetwork: () => buildLabTopology('lab-l7-dhcp-dns'),
  },
  {
    id: 'ch-vlan-seg',
    title: { en: 'Create & Assign VLAN Segmentation', si: 'VLAN වෙන් කිරීම (Segmentation) සකසන්න' },
    difficulty: 'intermediate',
    category: 'network',
    points: 120,
    objective: {
      en: 'Assign the isolated switch port into the correct department VLAN so traffic segments properly.',
      si: 'නිවැරදි දෙපාර්තමේන්තු VLAN එකට switch port එක එක් කර ජාලය වෙන් කරන්න.',
    },
    tasks: [
      { en: 'Inspect which VLAN ID is configured on the primary department port', si: 'ප්‍රධාන දෙපාර්තමේන්තු port එකේ VLAN ID එක පරීක්ෂා කරන්න' },
      { en: 'Place the second workstation port into the matching VLAN', si: 'දෙවන workstation port එකද එම VLAN එකටම දමන්න' },
    ],
    hints: [
      { en: 'Access ports in the same department share the same numeric VLAN ID.', si: 'එකම දෙපාර්තමේන්තුවේ access ports සමාන VLAN ID එකක් භාවිතා කරයි.' },
    ],
    validatorId: 'val-l5-vlan',
    mode: 'network',
    buildStarterNetwork: () => buildLabTopology('lab-l5-vlan'),
  },
  {
    id: 'ch-static-routing',
    title: { en: 'Configure Inter-Branch Static Routing', si: 'ශාඛා අතර Static Routing සකසන්න' },
    difficulty: 'advanced',
    category: 'network',
    points: 150,
    objective: {
      en: 'Add the missing static route on Router R1 so branch LAN traffic can reach the remote office network.',
      si: 'දුරස්ථ කාර්යාල ජාලයට ළඟා වීමට Router R1 හි අඩු static route එක එක් කරන්න.',
    },
    tasks: [
      { en: 'Determine the destination network and next-hop router IP', si: 'ගමනාන්ත ජාලය සහ next-hop IP ලිපිනය හඳුනා ගන්න' },
      { en: 'Install the static route entry on R1', si: 'R1 මත static route එක සකසන්න' },
    ],
    hints: [
      { en: 'R1 needs to know which neighbor IP reaches the 192.168.2.0/24 network.', si: '192.168.2.0/24 ජාලයට යාමට ඊළඟ router IP එක කුමක්දැයි පරීක්ෂා කරන්න.' },
    ],
    validatorId: 'val-l6-static-routing',
    mode: 'network',
    buildStarterNetwork: () => buildLabTopology('lab-l6-static-routing'),
  },
  {
    id: 'ch-firewall-acl',
    title: { en: 'Harden Perimeter with Firewall ACL', si: 'Firewall ACL මඟින් ජාලය ආරක්ෂා කරන්න' },
    difficulty: 'advanced',
    category: 'network',
    points: 160,
    objective: {
      en: 'Block external ICMP ping probes targeting the internal subnet while preserving authorized traffic.',
      si: 'අභ්‍යන්තර ජාලයට එන බාහිර ICMP ping අවහිර කරන firewall rule එකක් එක් කරන්න.',
    },
    tasks: [
      { en: 'Open the Firewall device ACL rules panel', si: 'Firewall ACL rules panel එක විවෘත කරන්න' },
      { en: 'Add an inbound rule denying external ICMP traffic to the internal LAN', si: 'බාහිර ICMP traffic deny කරන inbound rule එකක් එක් කරන්න' },
    ],
    hints: [
      { en: 'Extended ACLs match protocol (ICMP), source subnet, and destination subnet.', si: 'Extended ACL මඟින් protocol, source සහ destination subnet match කළ හැක.' },
    ],
    validatorId: 'val-l9-firewall-acl',
    mode: 'network',
    buildStarterNetwork: () => buildLabTopology('lab-l9-firewall-acl'),
  },
  {
    id: 'ch-cctv-connect-nvr',
    title: { en: 'Connect & Record IP Cameras on NVR', si: 'IP කැමරා NVR වෙත සම්බන්ධ කර පටිගත කරන්න' },
    difficulty: 'intermediate',
    category: 'cctv',
    points: 130,
    objective: {
      en: 'Bring every IP camera online and actively recording by resolving the storage fault.',
      si: 'Storage දෝෂය විසඳා සියලු IP කැමරා Online සහ Recording තත්ත්වයට ගන්න.',
    },
    tasks: [
      { en: 'Verify all cameras are powered through the PoE switch', si: 'සියලු කැමරා PoE switch මඟින් බලගැන්වී ඇති බව බලන්න' },
      { en: 'Format/initialize the surveillance HDD connected to the NVR', si: 'NVR හි HDD එක format/initialize කරන්න' },
      { en: 'Confirm all cameras report Recording status', si: 'සියලු කැමරා Recording තත්ත්වයේ ඇති බව තහවුරු කරන්න' },
    ],
    hints: [
      { en: 'Online cameras will not record if the attached HDD is unformatted.', si: 'HDD format කර නැතිනම් කැමරා Online වුවත් Recording නොවේ.' },
    ],
    validatorId: 'ch-cctv-all-recording',
    mode: 'cctv',
    buildStarterCctv: () => {
      const tpl = CCTV_TEMPLATES.find((t) => t.id === 'ip')!.build();
      tpl.devices.forEach((d) => {
        if (d.storageConfig) d.storageConfig.formatted = false;
        if (d.recorderConfig) d.recorderConfig.hddFormatted = false;
      });
      return tpl;
    },
  },
  {
    id: 'ch-enterprise-capstone',
    title: { en: 'Troubleshoot Enterprise Campus DNS', si: 'Enterprise Campus DNS දෝෂය විසඳන්න' },
    difficulty: 'professional',
    category: 'integrated',
    points: 200,
    objective: {
      en: 'Diagnose why Staff-WS1 fails enterprise domain lookups and restore DNS pointing to the campus DC.',
      si: 'Staff-WS1 හි domain resolution දෝෂය සොයා campus DC DNS වෙත නිවැරදිව යොමු කරන්න.',
    },
    tasks: [
      { en: 'Inspect Staff-WS1 DNS configuration and Campus-DC1 IP', si: 'Staff-WS1 DNS සහ Campus-DC1 IP පරීක්ෂා කරන්න' },
      { en: 'Restore DNS reachability so validation passes', si: 'DNS සැකසුම නිවැරදි කර validation pass කරන්න' },
    ],
    hints: [
      { en: 'Check the server IP address hosted inside the Campus Server Zone.', si: 'Campus Server Zone හි ඇති server IP ලිපිනය පරීක්ෂා කරන්න.' },
    ],
    validatorId: 'val-l10-enterprise',
    mode: 'network',
    buildStarterNetwork: () => buildLabTopology('lab-l10-enterprise'),
  },
];

export function validateChallengeState(
  validatorId: string,
  networkTopology?: TopologyState | null,
  cctvTopology?: CctvTopologyState | null
): { passed: boolean; message: string; details: string[] } {
  if (validatorId === 'ch-printer-ok') {
    const net = networkTopology || { devices: [], connections: [] };
    const prt = net.devices.find((d) => d.type === 'printer' || d.type === 'network-printer');
    const pc = net.devices.find((d) => d.type === 'pc' || d.type === 'laptop');
    if (!prt) return { passed: false, message: 'No printer found in topology.', details: ['Add or keep a network printer device.'] };
    if (!prt.powerOn) return { passed: false, message: 'Printer is powered off.', details: ['Turn on the network printer power switch.'] };
    const prtIp = prt.interfaces[0]?.ipAddress || '';
    if (!prtIp) return { passed: false, message: 'Printer has no IPv4 address assigned.', details: ['Open the printer config and assign an IP on the office LAN subnet.'] };
    if (!pc) return { passed: false, message: 'No workstation found to test reachability.', details: ['Keep at least one PC in the topology.'] };
    const ping = simulatePing(pc.id, prtIp, net.devices, net.connections);
    return {
      passed: ping.success,
      message: ping.success ? 'Printer is online and reachable from the workstation!' : `Workstation cannot reach printer (${prtIp}): ${ping.errorReason || 'unreachable'}`,
      details: ping.traceLines.slice(0, 4),
    };
  }

  if (validatorId === 'ch-cctv-all-recording') {
    const cctv = cctvTopology || { systemMode: 'ip' as const, devices: [], connections: [] };
    const diag = evaluateCctvSystem(cctv);
    const passed = diag.totalCameras > 0 && diag.onlineCount === diag.totalCameras && diag.recordingCount === diag.totalCameras;
    const details = Object.values(diag.cameraDiagnostics).map(
      (c) => `${c.cameraName}: ${c.online ? 'ONLINE' : 'OFFLINE'} / ${c.recording ? 'RECORDING' : 'NOT RECORDING'} (${c.reason})`
    );
    return {
      passed,
      message: passed
        ? `All ${diag.totalCameras} cameras are online and actively recording!`
        : `${diag.onlineCount}/${diag.totalCameras} online, ${diag.recordingCount}/${diag.totalCameras} recording.`,
      details,
    };
  }

  const net = networkTopology || { devices: [], connections: [] };
  const report = validateLabTopology(validatorId, net, 'en');
  return {
    passed: report.passed,
    message: report.passed ? 'All challenge validation checks passed!' : report.summary,
    details: report.checks.map((c) => `${c.passed ? 'PASS' : 'FAIL'}: ${c.label}`),
  };
}
