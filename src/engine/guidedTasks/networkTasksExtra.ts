import { isSameSubnet, isValidIPv4, isValidSubnetMask } from '../ipUtils';
import {
  evaluateConnectionStatus,
  simulateDnsLookup,
  simulateFileShareList,
  simulateFtpConnect,
  simulateHttpRequest,
  simulatePing,
  simulatePrintJob,
} from '../simulationEngine';
import type {
  DeviceType,
  NetworkDevice,
  TopologyState,
} from '../../types/network';
import type {
  GuidedCategoryId,
  GuidedRequiredDeviceSpec,
  GuidedStep,
  GuidedTrack,
} from '../guidedSetupEngine';

// ---------- Compact Shared Helpers ----------

const hosts = (t: TopologyState) =>
  t.devices.filter((d) => d.type === 'pc' || d.type === 'laptop');
const switches = (t: TopologyState) =>
  t.devices.filter((d) => d.type === 'switch-l2' || d.type === 'switch-l3');
const routers = (t: TopologyState) =>
  t.devices.filter((d) => d.type === 'router' || d.type === 'wireless-router');
const servers = (t: TopologyState) => t.devices.filter((d) => d.type === 'server');
const printers = (t: TopologyState) =>
  t.devices.filter((d) => d.type === 'printer' || d.type === 'network-printer');
const firewalls = (t: TopologyState) => t.devices.filter((d) => d.type === 'firewall');
const aps = (t: TopologyState) =>
  t.devices.filter((d) => d.type === 'access-point' || d.type === 'wireless-router');
const ofTypes = (t: TopologyState, ...types: DeviceType[]) =>
  t.devices.filter((d) => types.includes(d.type));

function firstIp(d?: NetworkDevice): string | null {
  if (!d) return null;
  const hit = d.interfaces.find(
    (i) => i.isL3 && i.ipAddress && isValidIPv4(i.ipAddress) && isValidSubnetMask(i.subnetMask)
  );
  return hit ? hit.ipAddress : null;
}

function countDuplicateIps(t: TopologyState): number {
  const seen = new Set<string>();
  let dupes = 0;
  for (const d of t.devices) {
    if (!d.powerOn) continue;
    for (const iface of d.interfaces) {
      if (iface.isL3 && iface.ipAddress && isValidIPv4(iface.ipAddress)) {
        if (seen.has(iface.ipAddress)) dupes += 1;
        seen.add(iface.ipAddress);
      }
    }
  }
  return dupes;
}

function linkUpCount(t: TopologyState): number {
  return t.connections.filter((c) => evaluateConnectionStatus(c, t.devices).isUp).length;
}

function hasPing(t: TopologyState, a?: NetworkDevice, b?: NetworkDevice): boolean {
  const ipB = firstIp(b);
  if (!a || !ipB) return false;
  return simulatePing(a.id, ipB, t.devices, t.connections).success;
}

function anyHostPingTo(t: TopologyState, targets: NetworkDevice[]): boolean {
  const hs = hosts(t);
  for (const h of hs) {
    for (const tgt of targets) {
      if (h.id === tgt.id) continue;
      if (hasPing(t, h, tgt)) return true;
    }
  }
  return false;
}

function mkReq(
  type: DeviceType,
  labelEn: string,
  count: number,
  suggestedIp?: string
): GuidedRequiredDeviceSpec {
  return { type, label: { en: labelEn, si: labelEn }, count, suggestedIp };
}

function mkStep(
  id: string,
  titleEn: string,
  instEn: string,
  whyEn: string,
  check: (t: TopologyState) => boolean,
  okEn: string,
  failEn: string,
  titleSi?: string
): GuidedStep {
  return {
    id,
    title: { en: titleEn, si: titleSi || titleEn },
    instruction: { en: instEn, si: instEn },
    why: { en: whyEn, si: whyEn },
    validate: (t) => {
      const passed = check(t);
      return {
        passed,
        feedback: { en: passed ? okEn : failEn, si: passed ? okEn : failEn },
      };
    },
  };
}

function mkTrack(
  id: string,
  categoryId: GuidedCategoryId,
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced',
  estimatedMinutes: number,
  nameEn: string,
  nameSi: string,
  summaryEn: string,
  requiredDevices: GuidedRequiredDeviceSpec[],
  cablesEn: string,
  configEn: string,
  expectedEn: string,
  steps: GuidedStep[]
): GuidedTrack {
  return {
    id,
    categoryId,
    difficulty,
    estimatedMinutes,
    name: { en: nameEn, si: nameSi },
    summary: { en: summaryEn, si: summaryEn },
    requiredDevices,
    requiredCables: { en: cablesEn, si: cablesEn },
    requiredConfig: { en: configEn, si: configEn },
    expectedResult: { en: expectedEn, si: expectedEn },
    steps,
  };
}

// ================================================================
// 57 ADDITIONAL REAL-STATE NETWORK GUIDED TASKS
// Combined with existing 12 tracks -> 69 Total Across A–H:
//   A: 10 | B: 7 | C: 6 | D: 8 | E: 7 | F: 9 | G: 12 | H: 10
// ================================================================

export const NETWORK_GUIDED_TASKS_EXTRA: GuidedTrack[] = [
  // -------------------- A. Basic Networking (+8 -> 10 total) --------------------
  mkTrack(
    'a3-pc-to-pc-cross', 'A', 'Beginner', 6,
    'A3. Direct PC-to-PC Crossover Link', 'A3. PC-to-PC සෘජු Crossover සබැඳිය',
    'Connect two PCs directly with a Copper Crossover cable and verify ICMP Ping.',
    [mkReq('pc', 'PC', 2, '192.168.1.10 / .11')],
    '1× Copper Crossover Cable', 'Same /24 IPv4 subnet on both PCs',
    'PC1 successfully pings PC2 directly without a switch.',
    [
      mkStep('a3-1', 'Place 2 PCs', 'Add 2 PCs to the workspace canvas.', 'Point-to-point links test peer NICs directly.',
        (t) => ofTypes(t, 'pc').length >= 2, '2+ PCs placed', 'Add 2 PCs'),
      mkStep('a3-2', 'Cable PC-to-PC & Verify Ping', 'Connect the two PCs with Ethernet Crossover cable, assign same-subnet IPs, and confirm Ping.', 'Direct connections verify IPv4 stack without switches.',
        (t) => t.connections.length >= 1 && anyHostPingTo(t, hosts(t)), 'Direct Ping succeeded!', 'Connect PCs and match subnet IPs'),
    ]
  ),
  mkTrack(
    'a4-hub-lan', 'A', 'Beginner', 7,
    'A4. Legacy Ethernet Hub Star LAN', 'A4. Ethernet Hub LAN ජාලය',
    'Wire 3 hosts into an Ethernet Hub to learn shared collision-domain networking.',
    [mkReq('hub', 'Ethernet Hub', 1), mkReq('pc', 'PC', 3, '192.168.2.10-.12')],
    '3× Straight-Through Ethernet', 'Same /24 subnet on all 3 PCs',
    'All 3 hosts reach each other across the hub.',
    [
      mkStep('a4-1', 'Place Hub & 3 Hosts', 'Add 1 Ethernet Hub and 3 PCs/Laptops.', 'Hubs repeat frames out every port.',
        (t) => ofTypes(t, 'hub').length >= 1 && hosts(t).length >= 3, 'Hub & 3 hosts ready', 'Add 1 Hub and 3 hosts'),
      mkStep('a4-2', 'Connect Links & Verify Ping', 'Cable all hosts to the Hub and confirm Ping succeeds.', 'Shared hubs still need valid IPv4.',
        (t) => linkUpCount(t) >= 3 && anyHostPingTo(t, hosts(t)), 'Hub LAN reachable!', 'Wire 3 links & verify same subnet'),
    ]
  ),
  mkTrack(
    'a5-laptop-wifi-basic', 'A', 'Beginner', 8,
    'A5. Basic Wi-Fi Access Point LAN', 'A5. මූලික Wi-Fi AP ජාලය',
    'Connect a Laptop to an Access Point or Wireless Router using Wireless links.',
    [mkReq('access-point', 'Access Point / Wi-Fi Router', 1), mkReq('laptop', 'Laptop', 1)],
    'Wireless Link', 'Enable SSID on AP/Router & assign IP',
    'Wireless laptop link is UP.',
    [
      mkStep('a5-1', 'Place AP/Wi-Fi Router & Laptop', 'Add an Access Point or Wireless Router and a Laptop.', 'Wi-Fi connects mobile clients without cables.',
        (t) => aps(t).length >= 1 && hosts(t).length >= 1, 'Wireless devices ready', 'Add AP/Wi-Fi Router & Laptop'),
      mkStep('a5-2', 'Link via Wireless', 'Connect the Laptop to the AP/Wireless Router using a Wireless link.', 'Verifies wireless medium pairing.',
        (t) => t.connections.some((c) => c.cableType === 'wireless' && evaluateConnectionStatus(c, t.devices).isUp), 'Wireless link UP!', 'Connect using Wireless link'),
    ]
  ),
  mkTrack(
    'a6-four-host-office', 'A', 'Beginner', 9,
    'A6. 4-PC Small Office Switch LAN', 'A6. PC 4ක කාර්යාල Switch LAN',
    'Build a 4-workstation star topology on one Layer-2 Switch with unique IPs.',
    [mkReq('switch-l2', 'Switch (L2)', 1), mkReq('pc', 'PC / Laptop', 4, '192.168.10.10-.13')],
    '4× Straight-Through Ethernet', 'Unique IPs, same /24 subnet',
    '4 active links, zero IP conflicts, Ping passes.',
    [
      mkStep('a6-1', 'Place Switch & 4 Hosts', 'Place 1 L2 Switch and 4 PCs/Laptops.', 'Typical small-office desk cluster.',
        (t) => switches(t).length >= 1 && hosts(t).length >= 4, 'Devices ready', 'Need 1 Switch & 4 hosts'),
      mkStep('a6-2', 'Verify 4 Up Links & Ping', 'Wire all 4 hosts, set unique /24 IPs, and confirm Ping succeeds.', 'Validates full star topology.',
        (t) => linkUpCount(t) >= 4 && countDuplicateIps(t) === 0 && anyHostPingTo(t, hosts(t)), '4-host LAN verified!', 'Wire 4 links & ensure unique IPs'),
    ]
  ),
  mkTrack(
    'a7-mixed-laptop-pc', 'A', 'Beginner', 7,
    'A7. Mixed Desktop & Laptop Switch LAN', 'A7. PC සහ Laptop මිශ්‍ර LAN ජාලය',
    'Connect both PCs and Laptops to a Switch and verify cross-device ICMP Ping.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('pc', 'PC', 1), mkReq('laptop', 'Laptop', 1)],
    '2× Ethernet Straight-Through', 'Matching subnet IPv4',
    'Laptop successfully pings PC.',
    [
      mkStep('a7-1', 'Place PC, Laptop & Switch', 'Place at least 1 PC, 1 Laptop, and 1 Switch.', 'Mixed fleets share the same Layer-2 switch.',
        (t) => ofTypes(t, 'pc').length >= 1 && ofTypes(t, 'laptop').length >= 1 && switches(t).length >= 1, 'Mixed devices placed', 'Add PC, Laptop & Switch'),
      mkStep('a7-2', 'Verify PC <-> Laptop Ping', 'Cable both to the Switch and confirm Ping succeeds.', 'Tests NIC interoperability.',
        (t) => hasPing(t, ofTypes(t, 'pc')[0], ofTypes(t, 'laptop')[0]), 'PC <-> Laptop Ping OK!', 'Wire both and match IP subnet'),
    ]
  ),
  mkTrack(
    'a8-pc-to-server-lan', 'A', 'Beginner', 7,
    'A8. Connect Workstation to Local Server', 'A8. PC සිට Server වෙත LAN සබැඳිය',
    'Place a PC, Switch, and Server on one LAN and verify IPv4 reachability.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('pc', 'PC', 1, '192.168.1.20'), mkReq('server', 'Server', 1, '192.168.1.10')],
    '2× Ethernet Straight-Through', 'Same subnet on PC & Server',
    'PC pings Server cleanly.',
    [
      mkStep('a8-1', 'Add PC, Switch & Server', 'Add 1 PC, 1 Switch, and 1 Server.', 'Core client-server foundation.',
        (t) => hosts(t).length >= 1 && switches(t).length >= 1 && servers(t).length >= 1, 'Client-server gear ready', 'Add PC, Switch & Server'),
      mkStep('a8-2', 'Verify Ping to Server', 'Wire both to Switch and verify PC pings Server.', 'Layer-3 reachability is required for every server app.',
        (t) => anyHostPingTo(t, servers(t)), 'Server reachable via Ping!', 'Check links and subnet IPs'),
    ]
  ),
  mkTrack(
    'a9-subnet-mask-check', 'A', 'Beginner', 8,
    'A9. Subnet Mask Matching Lab (/24 vs /16)', 'A9. Subnet Mask ගැළපීමේ පුහුණුව',
    'Configure 2 PCs with matching non-default subnet masks (e.g. 255.255.0.0) and verify Ping.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('pc', 'PC', 2)],
    '2× Ethernet Straight-Through', 'Identical valid subnet masks',
    'PCs ping successfully with matching masks.',
    [
      mkStep('a9-1', 'Verify Matching Subnet Masks', 'Configure 2 connected PCs with identical valid masks (e.g. /24 or /16) in the same subnet.', 'Mismatched masks cause asymmetric routing drops.',
        (t) => {
          const hs = hosts(t);
          if (hs.length < 2) return false;
          const a = hs[0].interfaces.find((i) => i.isL3 && isValidIPv4(i.ipAddress));
          const b = hs[1].interfaces.find((i) => i.isL3 && isValidIPv4(i.ipAddress));
          if (!a || !b) return false;
          return a.subnetMask === b.subnetMask && isSameSubnet(a.ipAddress, a.subnetMask, b.ipAddress) && hasPing(t, hs[0], hs[1]);
        }, 'Matching masks & Ping OK!', 'Match subnet masks and verify Ping'),
    ]
  ),
  mkTrack(
    'a10-power-cycle-check', 'A', 'Beginner', 6,
    'A10. Link Status & Power Verification', 'A10. බලය සහ සබැඳි තත්ත්ව පරීක්ෂාව',
    'Build a 3-device LAN and verify all devices are powered ON with every link UP.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('pc', 'PC', 2)],
    '2× Ethernet Straight-Through', 'Power ON + Admin Up',
    'Zero powered-off devices or down cables.',
    [
      mkStep('a10-1', 'All Devices Powered & Links UP', 'Ensure at least 3 devices are placed, powered ON, and at least 2 cables report UP.', 'Confirms physical layer health before L3 testing.',
        (t) => t.devices.length >= 3 && t.devices.every((d) => d.powerOn) && linkUpCount(t) >= 2 && linkUpCount(t) === t.connections.length,
        'All devices ON & all links UP!', 'Power on all devices and bring links up'),
    ]
  ),

  // -------------------- B. Printer Networking (+5 -> 7 total) --------------------
  mkTrack(
    'b3-shared-multi-pc-print', 'B', 'Beginner', 10,
    'B3. Shared Office Printer (2 PCs Printing)', 'B3. PC 2ක් එකම Printer බෙදාගැනීම',
    'Configure 2 workstations to send print jobs to one shared network printer.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('network-printer', 'Network Printer', 1, '192.168.1.50'), mkReq('pc', 'PC', 2)],
    '3× Ethernet Straight-Through', 'Same subnet across PCs & Printer',
    'Both PCs deliver print jobs to the printer.',
    [
      mkStep('b3-1', 'Place Switch, Printer & 2 PCs', 'Add 1 Switch, 1 Printer, and 2 PCs.', 'Shared office printing cuts hardware cost.',
        (t) => switches(t).length >= 1 && printers(t).length >= 1 && hosts(t).length >= 2, 'Devices ready', 'Need Switch, Printer & 2 PCs'),
      mkStep('b3-2', 'Verify Print from Both PCs', 'Wire and IP all devices so both PC1 and PC2 can print to the Printer.', 'Validates multi-client queue access.',
        (t) => {
          const hs = hosts(t);
          const prtIp = firstIp(printers(t)[0]);
          if (hs.length < 2 || !prtIp) return false;
          return (
            simulatePrintJob(hs[0].id, prtIp, 'Doc-A.pdf', 1, t.devices, t.connections).success &&
            simulatePrintJob(hs[1].id, prtIp, 'Doc-B.pdf', 1, t.devices, t.connections).success
          );
        }, 'Both PCs printed successfully!', 'Verify links, IPs & printer paper'),
    ]
  ),
  mkTrack(
    'b4-printer-ip-check', 'B', 'Beginner', 7,
    'B4. Static IPv4 Assignment on Printer', 'B4. Printer සඳහා ස්ථිතික IP සැකසීම',
    'Assign a static IPv4 address & gateway to a Network Printer so users never lose it.',
    [mkReq('network-printer', 'Network Printer', 1, '192.168.1.55')],
    'Optional Ethernet link', 'Valid IPv4 + Default Gateway',
    'Printer holds valid static IPv4 & gateway.',
    [
      mkStep('b4-1', 'Set Valid IPv4 & Gateway on Printer', 'Open Printer Config and assign a valid IPv4 address, mask, and default gateway.', 'Printers should always use static or reserved IPs.',
        (t) => printers(t).some((p) => Boolean(firstIp(p) && isValidIPv4(p.defaultGateway))),
        'Static IP & Gateway set!', 'Configure valid IPv4 & gateway on Printer'),
    ]
  ),
  mkTrack(
    'b5-printer-paper-refill', 'B', 'Beginner', 6,
    'B5. Printer Paper & Online Readiness', 'B5. Printer කඩදාසි සහ Online තත්ත්වය',
    'Verify a network printer is powered on, online, and stocked with paper.',
    [mkReq('network-printer', 'Network Printer', 1)],
    'None', 'Power ON + paperLevel > 0',
    'Printer ready for incoming jobs.',
    [
      mkStep('b5-1', 'Printer Online with Paper Stock', 'Ensure a printer is powered ON with paper count greater than zero.', 'Out-of-paper halts the entire office queue.',
        (t) => printers(t).some((p) => p.powerOn && (p.printerConfig?.paperLevel ?? 100) > 0),
        'Printer online & loaded with paper!', 'Power ON printer & refill paper'),
    ]
  ),
  mkTrack(
    'b6-dual-printers', 'B', 'Intermediate', 11,
    'B6. Dual-Department Network Printers', 'B6. දෙපාර්තමේන්තු Printer 2ක පද්ධතිය',
    'Deploy 2 separate network printers on a LAN and verify unique IP addressing.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('network-printer', 'Network Printer', 2), mkReq('pc', 'PC', 1)],
    '3× Ethernet', 'Unique IP per printer',
    'PC can print to both printers.',
    [
      mkStep('b6-1', 'Place 2 Printers & Verify Print to Both', 'Wire 2 printers and 1 PC with unique IPs, then confirm print jobs succeed on both.', 'Supports Sales vs Accounts print queues.',
        (t) => {
          const pc = hosts(t)[0];
          const ps = printers(t);
          if (!pc || ps.length < 2) return false;
          const ip1 = firstIp(ps[0]);
          const ip2 = firstIp(ps[1]);
          if (!ip1 || !ip2 || ip1 === ip2) return false;
          return (
            simulatePrintJob(pc.id, ip1, 'Sales.pdf', 1, t.devices, t.connections).success &&
            simulatePrintJob(pc.id, ip2, 'Finance.pdf', 1, t.devices, t.connections).success
          );
        }, 'Both department printers ready!', 'Check unique IPs & links on both printers'),
    ]
  ),
  mkTrack(
    'b7-routed-remote-print', 'B', 'Intermediate', 13,
    'B7. Cross-Subnet Routed Printing', 'B7. වෙනත් උපජාලයකට Routed Printing',
    'Print from a PC in Subnet A across a Router to a Network Printer in Subnet B.',
    [mkReq('router', 'Router', 1), mkReq('pc', 'PC', 1), mkReq('network-printer', 'Network Printer', 1)],
    'Ethernet links', 'Default gateways on PC & Printer',
    'Print job succeeds across the router.',
    [
      mkStep('b7-1', 'Print Across Router', 'Place PC and Printer on different subnets behind a Router and confirm routed print job succeeds.', 'Validates remote branch printing.',
        (t) => {
          const pc = hosts(t)[0];
          const prt = printers(t)[0];
          const pcIp = firstIp(pc);
          const prtIp = firstIp(prt);
          if (!pc || !prt || !pcIp || !prtIp || routers(t).length === 0) return false;
          return simulatePrintJob(pc.id, prtIp, 'RemoteJob.pdf', 1, t.devices, t.connections).success;
        }, 'Routed print job succeeded!', 'Configure Router interfaces & gateways'),
    ]
  ),

  // -------------------- C. File Sharing (+4 -> 6 total) --------------------
  mkTrack(
    'c3-smb-routed', 'C', 'Intermediate', 11,
    'C3. Cross-Subnet SMB File Share Access', 'C3. උපජාල හරහා SMB ගොනු හුවමාරුව',
    'Access shared folders on a File Server located behind a Router on another subnet.',
    [mkReq('router', 'Router', 1), mkReq('pc', 'PC', 1), mkReq('server', 'File Server', 1)],
    'Ethernet', 'SMB enabled + valid gateways',
    'Client lists SMB shares across router.',
    [
      mkStep('c3-1', 'Verify Routed SMB Access', 'Enable File Sharing on the Server and verify the PC can list shares.', 'Proves Layer-3 + SMB service reachability.',
        (t) => {
          const pc = hosts(t)[0];
          const srvIp = firstIp(servers(t)[0]);
          if (!pc || !srvIp) return false;
          return simulateFileShareList(pc.id, srvIp, t.devices, t.connections).success;
        }, 'SMB shares listed successfully!', 'Enable File Share & check connectivity'),
    ]
  ),
  mkTrack(
    'c4-ftp-custom-server', 'C', 'Beginner', 9,
    'C4. FTP Server Enable & Connectivity', 'C4. FTP Server සක්‍රිය කර සම්බන්ධ වීම',
    'Enable FTP service on a Server and verify a client workstation can authenticate.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('server', 'FTP Server', 1), mkReq('pc', 'PC', 1)],
    '2× Ethernet', 'FTP enabled with account',
    'FTP login simulation passes.',
    [
      mkStep('c4-1', 'Verify FTP Login', 'Enable FTP on Server and ensure a PC can connect via FTP.', 'Tests TCP port 21 service availability.',
        (t) => {
          const pc = hosts(t)[0];
          const srv = servers(t)[0];
          const srvIp = firstIp(srv);
          const user = srv?.serverServices?.ftp?.users?.[0];
          if (!pc || !srvIp || !user) return false;
          return simulateFtpConnect(pc.id, srvIp, user.username, user.password, t.devices, t.connections).success;
        }, 'FTP connection succeeded!', 'Enable FTP & configure user account'),
    ]
  ),
  mkTrack(
    'c5-dual-smb-ftp', 'C', 'Intermediate', 12,
    'C5. Dual SMB + FTP File Server', 'C5. SMB සහ FTP සේවා දෙකම සැකසීම',
    'Configure a single File Server offering both SMB shared folders and FTP access.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('server', 'Server', 1), mkReq('pc', 'PC', 1)],
    '2× Ethernet', 'Both SMB & FTP ON',
    'PC accesses both SMB shares and FTP.',
    [
      mkStep('c5-1', 'Enable Both SMB & FTP', 'Turn on both File Share and FTP services on the Server.', 'Unified servers simplify backup workflows.',
        (t) => servers(t).some((s) => Boolean(s.serverServices?.fileShare?.enabled && s.serverServices?.ftp?.enabled)),
        'Both SMB & FTP enabled!', 'Enable both File Share and FTP'),
      mkStep('c5-2', 'Verify Reachability', 'Ensure a PC can list SMB shares on the server.', 'Confirms end-to-end access.',
        (t) => {
          const pc = hosts(t)[0];
          const srvIp = firstIp(servers(t)[0]);
          return Boolean(pc && srvIp && simulateFileShareList(pc.id, srvIp, t.devices, t.connections).success);
        }, 'File server verified!', 'Check links & IPs'),
    ]
  ),
  mkTrack(
    'c6-multi-client-share', 'C', 'Intermediate', 11,
    'C6. Team File Sharing (2+ Clients)', 'C6. කණ්ඩායම් ගොනු හුවමාරුව (PC 2+)',
    'Provide shared SMB access simultaneously to 2 client workstations.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('server', 'Server', 1), mkReq('pc', 'PC', 2)],
    '3× Ethernet', 'SMB enabled + same subnet',
    'Both clients list SMB shares.',
    [
      mkStep('c6-1', 'Verify 2 Clients Access SMB', 'Ensure PC1 and PC2 can both list shares from the File Server.', 'Validates multi-user team collaboration.',
        (t) => {
          const hs = hosts(t);
          const srvIp = firstIp(servers(t)[0]);
          if (hs.length < 2 || !srvIp) return false;
          return (
            simulateFileShareList(hs[0].id, srvIp, t.devices, t.connections).success &&
            simulateFileShareList(hs[1].id, srvIp, t.devices, t.connections).success
          );
        }, 'Both team PCs connected to SMB!', 'Check links, IPs & SMB service'),
    ]
  ),

  // -------------------- D. Server Configuration (+6 -> 8 total) --------------------
  mkTrack(
    'd3-http-web-only', 'D', 'Beginner', 8,
    'D3. Intranet Web Server (HTTP)', 'D3. අභ්‍යන්තර Web Server (HTTP)',
    'Enable HTTP on a Server and confirm a PC receives HTTP 200 OK.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('server', 'Web Server', 1), mkReq('pc', 'PC', 1)],
    '2× Ethernet', 'HTTP enabled',
    'PC loads HTTP page successfully.',
    [
      mkStep('d3-1', 'Verify HTTP 200 Response', 'Enable HTTP service on Server and verify PC can load it.', 'Verifies TCP port 80 web delivery.',
        (t) => {
          const pc = hosts(t)[0];
          const srvIp = firstIp(servers(t)[0]);
          return Boolean(pc && srvIp && simulateHttpRequest(pc.id, srvIp, t.devices, t.connections, 'http').success);
        }, 'HTTP 200 OK!', 'Enable HTTP & verify IP connectivity'),
    ]
  ),
  mkTrack(
    'd4-https-secure-web', 'D', 'Intermediate', 9,
    'D4. Secure Web Server (HTTPS)', 'D4. ආරක්ෂිත Web Server (HTTPS)',
    'Enable HTTPS on your Web Server and confirm TLS/HTTPS access from a client PC.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('server', 'Web Server', 1), mkReq('pc', 'PC', 1)],
    '2× Ethernet', 'HTTPS enabled',
    'PC loads HTTPS page cleanly.',
    [
      mkStep('d4-1', 'Verify HTTPS Access', 'Enable HTTPS inside Server -> HTTP/HTTPS service and confirm PC reaches it.', 'Protects web traffic in transit.',
        (t) => {
          const pc = hosts(t)[0];
          const srvIp = firstIp(servers(t)[0]);
          return Boolean(pc && srvIp && simulateHttpRequest(pc.id, srvIp, t.devices, t.connections, 'https').success);
        }, 'HTTPS verified!', 'Enable HTTPS on Web Server'),
    ]
  ),
  mkTrack(
    'd5-dns-custom-record', 'D', 'Intermediate', 9,
    'D5. DNS Custom Domain Record', 'D5. අභිරුචි DNS වාර්තාවක් සැකසීම',
    'Enable DNS on a Server, add at least one A record, and resolve it from a PC.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('server', 'DNS Server', 1), mkReq('pc', 'PC', 1)],
    '2× Ethernet', 'DNS enabled + A record + PC DNS IP',
    'PC resolves domain name to IPv4.',
    [
      mkStep('d5-1', 'Resolve DNS Record', 'Enable DNS on Server with a record and configure PC Preferred DNS to the Server IP.', 'DNS translates names into IPv4 addresses.',
        (t) => {
          const pc = hosts(t)[0];
          const srv = servers(t)[0];
          const rec = srv?.serverServices?.dns?.records?.[0];
          if (!pc || !rec) return false;
          return simulateDnsLookup(pc.id, rec.domain, t.devices, t.connections).success;
        }, 'DNS lookup succeeded!', 'Enable DNS, add record & set PC DNS'),
    ]
  ),
  mkTrack(
    'd6-email-server', 'D', 'Intermediate', 10,
    'D6. Corporate Email Server Setup', 'D6. ආයතනික Email Server සැකසීම',
    'Enable Email service (SMTP/POP3) with a domain and at least 1 mailbox account.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('server', 'Email Server', 1)],
    'Ethernet', 'Email enabled + mailbox',
    'Email server online with active account.',
    [
      mkStep('d6-1', 'Enable Email & Create Account', 'Turn on Email Service and verify at least 1 account exists.', 'Supports internal mail delivery.',
        (t) => servers(t).some((s) => Boolean(s.serverServices?.email?.enabled && (s.serverServices?.email?.accounts?.length || 0) >= 1)),
        'Email server configured!', 'Enable Email & add account'),
    ]
  ),
  mkTrack(
    'd7-dhcp-pool-check', 'D', 'Beginner', 8,
    'D7. Configure DHCP Pool Range', 'D7. DHCP Pool පරාසය සැකසීම',
    'Configure a DHCP server with enabled status, start IP, and max users >= 10.',
    [mkReq('server', 'DHCP Server', 1)],
    'Optional', 'DHCP ON + valid pool',
    'DHCP pool ready for clients.',
    [
      mkStep('d7-1', 'Verify DHCP Pool', 'Enable DHCP on Server with a valid start IP and maxUsers >= 10.', 'Automates workstation IP provisioning.',
        (t) => servers(t).some((s) => Boolean(s.serverServices?.dhcp?.enabled && s.serverServices.dhcp.pools.some((p) => isValidIPv4(p.startIp) && p.maxUsers >= 10))),
        'DHCP pool configured!', 'Enable DHCP with >=10 addresses'),
    ]
  ),
  mkTrack(
    'd8-all-in-one-server', 'D', 'Advanced', 14,
    'D8. All-in-One Intranet Server', 'D8. සියල්ල-එකම Intranet Server',
    'Enable DHCP, DNS, and HTTP simultaneously on one Server and verify HTTP from a PC.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('server', 'Server', 1), mkReq('pc', 'PC', 1)],
    '2× Ethernet', 'DHCP + DNS + HTTP ON',
    'Multi-service server online & reachable.',
    [
      mkStep('d8-1', 'Enable DHCP, DNS & HTTP', 'Turn on DHCP, DNS, and HTTP on the Server.', 'Common small-office consolidated server.',
        (t) => servers(t).some((s) => Boolean(s.serverServices?.dhcp?.enabled && s.serverServices?.dns?.enabled && s.serverServices?.http?.enabled)),
        'DHCP + DNS + HTTP active!', 'Enable DHCP, DNS & HTTP'),
      mkStep('d8-2', 'Verify HTTP From PC', 'Ensure PC reaches HTTP server.', 'End-to-end validation.',
        (t) => {
          const pc = hosts(t)[0];
          const srvIp = firstIp(servers(t)[0]);
          return Boolean(pc && srvIp && simulateHttpRequest(pc.id, srvIp, t.devices, t.connections, 'http').success);
        }, 'Intranet HTTP 200 OK!', 'Check IP connectivity to Server'),
    ]
  ),

  // -------------------- E. Firewall & Security (+6 -> 7 total) --------------------
  mkTrack(
    'e2-firewall-placement', 'E', 'Beginner', 7,
    'E2. Place & Wire Hardware Firewall', 'E2. Firewall ස්ථානගත කර සම්බන්ධ කිරීම',
    'Insert a Firewall device inline between a LAN switch and an upstream router or host.',
    [mkReq('firewall', 'Firewall', 1), mkReq('switch-l2', 'Switch', 1)],
    '2× Ethernet', 'Interfaces Admin Up',
    'Firewall connected with active links.',
    [
      mkStep('e2-1', 'Place Firewall & Connect 2 Links', 'Add a Firewall and wire at least 2 UP links.', 'Firewalls inspect traffic crossing zone boundaries.',
        (t) => firewalls(t).length >= 1 && t.connections.filter((c) => {
          const fw = firewalls(t)[0];
          return (c.sourceDeviceId === fw?.id || c.targetDeviceId === fw?.id) && evaluateConnectionStatus(c, t.devices).isUp;
        }).length >= 2, 'Firewall wired inline!', 'Wire 2 UP links to Firewall'),
    ]
  ),
  mkTrack(
    'e3-acl-deny-rule', 'E', 'Intermediate', 9,
    'E3. Create an ACL DENY Rule', 'E3. ACL DENY නීතියක් සෑදීම',
    'Add at least one explicit DENY ACL rule on a Firewall or Router.',
    [mkReq('firewall', 'Firewall / Router', 1)],
    'Optional', '1+ ACL deny rule',
    'Device has active DENY security policy.',
    [
      mkStep('e3-1', 'Add DENY ACL Rule', 'Open Firewall/Router Security ACLs and add a DENY rule.', 'Explicit deny blocks unauthorized traffic.',
        (t) => t.devices.some((d) => (d.acls ?? []).some((r) => r.action === 'deny')),
        'DENY ACL rule active!', 'Add a DENY rule in Security ACLs'),
    ]
  ),
  mkTrack(
    'e4-acl-permit-before-deny', 'E', 'Intermediate', 10,
    'E4. ACL Rule Priority (Permit Before Deny)', 'E4. ACL ප්‍රමුඛතාවය (Permit > Deny)',
    'Configure both a PERMIT rule and a DENY rule ordered with explicit permit before catch-all deny.',
    [mkReq('firewall', 'Firewall / Router', 1)],
    'Optional', 'Permit + Deny ordered',
    'ACL list demonstrates proper top-down ordering.',
    [
      mkStep('e4-1', 'Create Permit & Deny Rules', 'Ensure a Firewall/Router contains at least 1 PERMIT and 1 DENY rule.', 'ACLs evaluate top-to-bottom on first match.',
        (t) => t.devices.some((d) => (d.acls ?? []).some((r) => r.action === 'permit') && (d.acls ?? []).some((r) => r.action === 'deny')),
        'Permit & Deny ACLs configured!', 'Add both a permit and a deny ACL rule'),
    ]
  ),
  mkTrack(
    'e5-block-http-acl', 'E', 'Intermediate', 10,
    'E5. Block HTTP Traffic With ACL', 'E5. ACL මගින් HTTP අවහිර කිරීම',
    'Add an ACL rule targeting TCP port 80 (HTTP) or IP with action DENY.',
    [mkReq('firewall', 'Firewall / Router', 1)],
    'Optional', 'DENY TCP port 80 (HTTP)',
    'HTTP block policy configured.',
    [
      mkStep('e5-1', 'Deny HTTP Traffic (TCP 80)', 'Create an ACL rule denying TCP port 80 traffic.', 'Blocks insecure cleartext web traffic.',
        (t) => t.devices.some((d) => (d.acls ?? []).some((r) => r.action === 'deny' && r.protocol === 'tcp' && (!r.dstPort || r.dstPort === 80))),
        'HTTP DENY rule active!', 'Add DENY TCP rule on port 80'),
    ]
  ),
  mkTrack(
    'e6-wifi-wpa2-security', 'E', 'Beginner', 7,
    'E6. Secure Wi-Fi With WPA2/WPA3 Key', 'E6. WPA2/WPA3 මගින් Wi-Fi ආරක්ෂා කිරීම',
    'Configure a strong wireless passphrase (>= 8 chars) on an AP or Wireless Router.',
    [mkReq('wireless-router', 'Wireless Router / AP', 1)],
    'None', 'Passphrase >= 8 chars',
    'Wireless network encrypted.',
    [
      mkStep('e6-1', 'Enable Strong Wi-Fi Security', 'Set security to WPA2 with a passphrase of at least 8 characters.', 'Open Wi-Fi exposes local traffic to eavesdropping.',
        (t) => aps(t).some((a) => Boolean(a.wirelessConfig?.enabled && a.wirelessConfig.security !== 'open' && (a.wirelessConfig.passphrase?.length || 0) >= 8)),
        'Wi-Fi secured with WPA2!', 'Enable encryption & 8+ char passphrase'),
    ]
  ),
  mkTrack(
    'e7-firewall-nat-edge', 'E', 'Advanced', 12,
    'E7. Edge Security (Firewall + NAT)', 'E7. Edge ආරක්ෂාව (Firewall + NAT)',
    'Combine an enabled Firewall ACL rule with NAT enabled on your edge Router.',
    [mkReq('firewall', 'Firewall', 1), mkReq('router', 'Router', 1)],
    'Ethernet', 'ACL rule + NAT ON',
    'Edge security & NAT active together.',
    [
      mkStep('e7-1', 'Enable ACL & NAT', 'Ensure at least 1 ACL rule exists and NAT is enabled on a Router.', 'Combines packet filtering with address hiding.',
        (t) => t.devices.some((d) => (d.acls ?? []).length > 0) && routers(t).some((r) => Boolean(r.natConfig?.enabled)),
        'Firewall ACL + NAT active!', 'Add ACL rule & enable NAT on Router'),
    ]
  ),

  // -------------------- F. Routing & IP Configuration (+8 -> 9 total) --------------------
  mkTrack(
    'f2-two-router-static', 'F', 'Intermediate', 14,
    'F2. Two-Router Static Route Lab', 'F2. Router 2ක Static Route පුහුණුව',
    'Connect 2 Routers and configure at least 1 valid static route on each.',
    [mkReq('router', 'Router', 2)],
    'Ethernet / Serial WAN', 'Static route on both routers',
    'Both routers contain static routing entries.',
    [
      mkStep('f2-1', 'Configure Static Routes on 2 Routers', 'Place 2 Routers and add at least 1 static route to each routing table.', 'Static routes enable deterministic WAN paths.',
        (t) => routers(t).filter((r) => r.staticRoutes.length >= 1).length >= 2,
        'Static routes on both routers!', 'Add static route to both routers'),
    ]
  ),
  mkTrack(
    'f3-default-route', 'F', 'Intermediate', 10,
    'F3. Configure Default Route (0.0.0.0/0)', 'F3. Default Route (0.0.0.0/0) සැකසීම',
    'Add a default static route pointing unknown traffic to an upstream next-hop.',
    [mkReq('router', 'Router', 1)],
    'Optional', '0.0.0.0 / 0.0.0.0 route',
    'Router holds a default gateway-of-last-resort.',
    [
      mkStep('f3-1', 'Add 0.0.0.0/0 Route', 'Add static route with destination 0.0.0.0 and mask 0.0.0.0.', 'Forwards Internet-bound packets upstream.',
        (t) => routers(t).some((r) => r.staticRoutes.some((sr) => sr.destination === '0.0.0.0' && sr.subnetMask === '0.0.0.0')),
        'Default route configured!', 'Add 0.0.0.0 / 0.0.0.0 static route'),
    ]
  ),
  mkTrack(
    'f4-rip-dynamic', 'F', 'Intermediate', 12,
    'F4. Enable RIPv2 Dynamic Routing', 'F4. RIPv2 Dynamic Routing සක්‍රිය කිරීම',
    'Enable RIP routing protocol on 2 connected Routers.',
    [mkReq('router', 'Router', 2)],
    'Ethernet / Serial', 'RIP enabled on both',
    'Dynamic RIPv2 enabled across 2 routers.',
    [
      mkStep('f4-1', 'Enable RIP on 2 Routers', 'Open Router Routing tab and set protocol to RIPv2 on both routers.', 'Dynamic protocols adapt automatically to link changes.',
        (t) => routers(t).filter((r) => r.routingProtocol === 'rip-v2').length >= 2,
        'RIPv2 active on 2 routers!', 'Enable RIPv2 on 2 routers'),
    ]
  ),
  mkTrack(
    'f5-ospf-area0', 'F', 'Advanced', 14,
    'F5. Enable OSPF Area 0 Routing', 'F5. OSPF Area 0 සක්‍රිය කිරීම',
    'Enable OSPF on 2 enterprise routers to build link-state neighbor adjacencies.',
    [mkReq('router', 'Router', 2)],
    'Fiber / Ethernet', 'OSPF enabled on both',
    'OSPF enabled across 2 routers.',
    [
      mkStep('f5-1', 'Enable OSPF on 2 Routers', 'Set Routing Protocol to OSPF on 2 routers.', 'OSPF scales cleanly in large enterprise campuses.',
        (t) => routers(t).filter((r) => r.routingProtocol === 'ospf').length >= 2,
        'OSPF active on 2 routers!', 'Enable OSPF on 2 routers'),
    ]
  ),
  mkTrack(
    'f6-vlan-creation', 'F', 'Intermediate', 11,
    'F6. Create Custom Switch VLANs (10 & 20)', 'F6. Switch VLAN 10 සහ 20 සෑදීම',
    'Define VLAN 10 and VLAN 20 on a managed Layer-2/3 Switch.',
    [mkReq('switch-l2', 'Switch', 1)],
    'Optional', 'Add VLAN 10 & 20',
    'Switch segments traffic into custom VLANs.',
    [
      mkStep('f6-1', 'Create 2+ Custom VLANs', 'Add VLAN 10 (e.g. Staff) and VLAN 20 (e.g. Guest) on a Switch.', 'VLANs split one switch into isolated broadcast domains.',
        (t) => switches(t).some((s) => (s.vlans ?? []).filter((v) => v.id !== 1).length >= 2),
        'Custom VLANs created!', 'Create 2+ non-default VLANs'),
    ]
  ),
  mkTrack(
    'f7-switch-trunk', 'F', 'Intermediate', 12,
    'F7. Configure 802.1Q Trunk Port', 'F7. 802.1Q Trunk Port වින්‍යාසය',
    'Set an inter-switch or router uplink interface to mode "trunk".',
    [mkReq('switch-l2', 'Switch', 2)],
    '1× Crossover / Fiber', 'vlanMode = trunk',
    'Trunk port carries multiple VLANs across link.',
    [
      mkStep('f7-1', 'Set Port Mode to Trunk', 'Select a switch interface and set VLAN Mode to "trunk".', 'Trunks tag frames using IEEE 802.1Q.',
        (t) => switches(t).some((s) => s.interfaces.some((i) => i.vlanMode === 'trunk')),
        '802.1Q Trunk port active!', 'Set a switch port to trunk mode'),
    ]
  ),
  mkTrack(
    'f8-nat-overload', 'F', 'Intermediate', 10,
    'F8. Enable NAT / PAT Overload', 'F8. NAT / PAT Overload සක්‍රිය කිරීම',
    'Enable NAT on your edge Router to translate private RFC1918 LAN IPs to public WAN.',
    [mkReq('router', 'Router', 1)],
    'Optional', 'NAT Enabled',
    'Edge router performs Network Address Translation.',
    [
      mkStep('f8-1', 'Enable NAT on Router', 'Open Router NAT panel and turn NAT Enabled ON.', 'Conserves IPv4 addresses across branch sites.',
        (t) => routers(t).some((r) => Boolean(r.natConfig?.enabled)),
        'NAT enabled!', 'Turn ON NAT on Router'),
    ]
  ),
  mkTrack(
    'f9-gateway-check', 'F', 'Beginner', 8,
    'F9. Verify Default Gateways on Hosts', 'F9. PC Default Gateway පරීක්ෂාව',
    'Configure every host on your LAN with a valid IPv4 default gateway matching a Router interface.',
    [mkReq('router', 'Router', 1), mkReq('pc', 'PC', 2)],
    'Ethernet', 'Valid defaultGateway on PCs',
    'Hosts ready for off-subnet routing.',
    [
      mkStep('f9-1', 'Set Valid Gateways on 2+ Hosts', 'Assign valid IPv4 default gateways to at least 2 PCs/Laptops.', 'Missing gateways break all cross-subnet traffic.',
        (t) => hosts(t).filter((h) => isValidIPv4(h.defaultGateway)).length >= 2,
        '2+ hosts have valid gateways!', 'Set Default Gateway on 2 hosts'),
    ]
  ),

  // -------------------- G. Troubleshooting (+11 -> 12 total) --------------------
  mkTrack(
    'g2-fix-power-off', 'G', 'Beginner', 6,
    'G2. Restore Powered-Off Network Devices', 'G2. අක්‍රිය උපාංග Power ON කිරීම',
    'Inspect the topology and confirm every placed device is powered ON.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('pc', 'PC', 2)],
    'Ethernet', 'All powerOn = true',
    'Zero powered-off devices remain.',
    [
      mkStep('g2-1', 'Ensure Every Device Is Powered ON', 'Check every device on canvas and power on any that are off.', 'Physical power is Layer-1 step #1.',
        (t) => t.devices.length >= 2 && t.devices.every((d) => d.powerOn),
        'All devices powered ON!', 'Turn ON remaining offline device'),
    ]
  ),
  mkTrack(
    'g3-fix-admin-shutdown', 'G', 'Beginner', 7,
    'G3. Re-enable Shutdown Interfaces', 'G3. Shutdown වූ Port නැවත Up කිරීම',
    'Find any cable that is down due to admin shutdown and re-enable its interface.',
    [mkReq('switch-l2', 'Switch', 1)],
    'Ethernet', 'adminUp = true on connected ports',
    'All connected cables report UP.',
    [
      mkStep('g3-1', 'All Connections Report UP', 'Bring up any shutdown ports until every link on canvas is green/UP.', 'A single shutdown port breaks the whole path.',
        (t) => t.connections.length >= 1 && linkUpCount(t) === t.connections.length,
        'All links UP!', 'Re-enable shutdown interface'),
    ]
  ),
  mkTrack(
    'g4-fix-duplicate-ip', 'G', 'Beginner', 7,
    'G4. Eliminate Duplicate IPv4 Conflict', 'G4. අනුපිටපත් IP ගැටුමක් විසඳීම',
    'Scan your topology and verify zero duplicate IPv4 addresses exist.',
    [mkReq('pc', 'PC', 2)],
    'Optional', 'Unique IPs',
    'Zero IP conflicts across the network.',
    [
      mkStep('g4-1', 'Zero Duplicate IPs', 'Assign distinct IPv4 addresses to every powered device.', 'Duplicate IPs corrupt ARP tables.',
        (t) => hosts(t).length >= 2 && countDuplicateIps(t) === 0,
        'Zero IP conflicts!', 'Change duplicate IP address'),
    ]
  ),
  mkTrack(
    'g5-fix-bad-mask', 'G', 'Intermediate', 8,
    'G5. Fix Invalid Subnet Mask', 'G5. වැරදි Subnet Mask නිවැරදි කිරීම',
    'Verify every configured L3 interface uses a valid contiguous IPv4 subnet mask.',
    [mkReq('pc', 'PC', 2)],
    'Optional', 'Valid mask (e.g. 255.255.255.0)',
    'All L3 interfaces have valid subnet masks.',
    [
      mkStep('g5-1', 'All Subnet Masks Valid', 'Check Properties -> Interfaces for any invalid mask.', 'Non-contiguous masks break subnet boundary math.',
        (t) => t.devices.length >= 1 && t.devices.every((d) =>
          d.interfaces.filter((i) => i.isL3 && i.ipAddress).every((i) => isValidSubnetMask(i.subnetMask))
        ), 'All subnet masks valid!', 'Fix invalid subnet mask'),
    ]
  ),
  mkTrack(
    'g6-fix-missing-gateway', 'G', 'Beginner', 8,
    'G6. Fix Missing Default Gateway', 'G6. අඩු Default Gateway නිවැරදි කිරීම',
    'Repair hosts missing their default gateway so they can route beyond their local LAN.',
    [mkReq('pc', 'PC', 1)],
    'Optional', 'Valid defaultGateway',
    'Host has valid IPv4 default gateway.',
    [
      mkStep('g6-1', 'Restore Host Default Gateway', 'Set a valid IPv4 Default Gateway on every PC/Laptop.', 'Without a gateway, off-subnet packets drop immediately.',
        (t) => hosts(t).length >= 1 && hosts(t).every((h) => isValidIPv4(h.defaultGateway)),
        'All host gateways valid!', 'Set default gateway on host'),
    ]
  ),
  mkTrack(
    'g7-fix-dns-server', 'G', 'Intermediate', 9,
    'G7. Fix Unreachable DNS Lookup', 'G7. අක්‍රිය DNS සෙවුම නිවැරදි කිරීම',
    'Diagnose PC DNS settings & Server DNS service until lookup resolves.',
    [mkReq('pc', 'PC', 1), mkReq('server', 'DNS Server', 1)],
    'Ethernet', 'DNS ON + matching PC DNS IP',
    'PC resolves domain name.',
    [
      mkStep('g7-1', 'Restore DNS Resolution', 'Ensure Server DNS is enabled with a record and PC Preferred DNS matches.', 'Users report "Internet down" when DNS breaks.',
        (t) => {
          const pc = hosts(t)[0];
          const rec = servers(t)[0]?.serverServices?.dns?.records?.[0];
          return Boolean(pc && rec && simulateDnsLookup(pc.id, rec.domain, t.devices, t.connections).success);
        }, 'DNS lookup restored!', 'Check Server DNS & PC DNS IP'),
    ]
  ),
  mkTrack(
    'g8-fix-http-service', 'G', 'Beginner', 8,
    'G8. Fix Web Server Unavailable (HTTP)', 'G8. Web Server දෝෂය නිවැරදි කිරීම',
    'Diagnose why a client PC cannot load the intranet HTTP server and restore HTTP 200.',
    [mkReq('pc', 'PC', 1), mkReq('server', 'Web Server', 1)],
    'Ethernet', 'HTTP ON + reachable IP',
    'PC gets HTTP 200 OK.',
    [
      mkStep('g8-1', 'Restore HTTP Access', 'Enable HTTP on the server and fix any link/IP issue blocking the PC.', 'Checks L1-L3 AND L7 service status.',
        (t) => {
          const pc = hosts(t)[0];
          const srvIp = firstIp(servers(t)[0]);
          return Boolean(pc && srvIp && simulateHttpRequest(pc.id, srvIp, t.devices, t.connections, 'http').success);
        }, 'HTTP 200 restored!', 'Enable HTTP & fix connectivity'),
    ]
  ),
  mkTrack(
    'g9-fix-printer-offline', 'G', 'Beginner', 8,
    'G9. Fix Network Printer Offline Fault', 'G9. Printer Offline දෝෂය විසඳීම',
    'Restore power, cable, paper, and IP settings so a PC print job succeeds.',
    [mkReq('pc', 'PC', 1), mkReq('network-printer', 'Printer', 1)],
    'Ethernet / Wi-Fi', 'Power ON + paper + IP',
    'Print job delivers cleanly.',
    [
      mkStep('g9-1', 'Restore Print Delivery', 'Fix power, link, paper, or IP mismatch until print job succeeds.', 'Real helpdesk ticket scenario.',
        (t) => {
          const pc = hosts(t)[0];
          const prtIp = firstIp(printers(t)[0]);
          return Boolean(pc && prtIp && simulatePrintJob(pc.id, prtIp, 'Test.pdf', 1, t.devices, t.connections).success);
        }, 'Printer job delivered!', 'Check printer power, paper & IP'),
    ]
  ),
  mkTrack(
    'g10-fix-smb-share', 'G', 'Intermediate', 9,
    'G10. Fix "Cannot Access Shared Folder"', 'G10. Shared Folder දෝෂය විසඳීම',
    'Troubleshoot SMB service status, cabling, and IP reachability until shares list cleanly.',
    [mkReq('pc', 'PC', 1), mkReq('server', 'File Server', 1)],
    'Ethernet', 'File Share ON',
    'SMB share listing succeeds.',
    [
      mkStep('g10-1', 'Restore SMB Share Access', 'Fix SMB service or network path until client lists shares.', 'Common office support issue.',
        (t) => {
          const pc = hosts(t)[0];
          const srvIp = firstIp(servers(t)[0]);
          return Boolean(pc && srvIp && simulateFileShareList(pc.id, srvIp, t.devices, t.connections).success);
        }, 'SMB shares restored!', 'Enable SMB & verify IP path'),
    ]
  ),
  mkTrack(
    'g11-fix-ping-full', 'G', 'Beginner', 8,
    'G11. End-to-End Ping Troubleshooting', 'G11. Ping දෝෂ නිරාකරණය',
    'Resolve any L1/L2/L3 issue blocking two hosts from pinging each other.',
    [mkReq('pc', 'PC', 2)],
    'Ethernet', 'Valid links + matching subnet',
    'Successful ICMP echo reply.',
    [
      mkStep('g11-1', 'Restore Host-to-Host Ping', 'Fix links, IPs, masks, or gateways until Ping succeeds.', 'Validates full OSI diagnostic skill.',
        (t) => anyHostPingTo(t, hosts(t)),
        'Ping succeeded!', 'Fix links or IP mismatch'),
    ]
  ),
  mkTrack(
    'g12-full-health-audit', 'G', 'Advanced', 14,
    'G12. Complete Network Health Audit', 'G12. සම්පූර්ණ ජාල සෞඛ්‍ය විගණනය',
    'Verify all devices ON, all cables UP, zero duplicate IPs, and valid subnet masks.',
    [mkReq('switch-l2', 'Switch', 1), mkReq('pc', 'PC', 2)],
    'Valid links', 'Clean L1–L3 state',
    'Zero faults across the whole canvas.',
    [
      mkStep('g12-1', 'Pass Full L1–L3 Health Check', 'Ensure all devices ON, all links UP, zero duplicate IPs, and valid Ping.', 'Final commissioning sign-off.',
        (t) =>
          t.devices.length >= 3 &&
          t.devices.every((d) => d.powerOn) &&
          t.connections.length >= 2 &&
          linkUpCount(t) === t.connections.length &&
          countDuplicateIps(t) === 0 &&
          anyHostPingTo(t, hosts(t)),
        '100% network health audit passed!', 'Fix power, links, or IP conflicts'),
    ]
  ),

  // -------------------- H. Advanced Networking (+9 -> 10 total) --------------------
  mkTrack(
    'h2-fiber-backbone', 'H', 'Intermediate', 12,
    'H2. High-Speed Fiber Optic Backbone', 'H2. Fiber Optic Backbone සබැඳිය',
    'Interconnect 2 switches or routers using a high-speed Fiber Optic trunk cable.',
    [mkReq('switch-l2', 'Switch', 2)],
    '1× Fiber Optic Cable', 'Admin Up on fiber ports',
    'Fiber trunk link UP.',
    [
      mkStep('h2-1', 'Wire Fiber Optic Link', 'Connect 2 switches/routers with a Fiber Optic cable.', 'Fiber spans kilometers without EMI.',
        (t) => t.connections.some((c) => c.cableType === 'fiber' && evaluateConnectionStatus(c, t.devices).isUp),
        'Fiber optic backbone UP!', 'Connect using Fiber Optic cable'),
    ]
  ),
  mkTrack(
    'h3-three-tier-core', 'H', 'Advanced', 16,
    'H3. Core-Distribution-Access Hierarchy', 'H3. 3-Tier Enterprise ජාල ආකෘතිය',
    'Build a 3-tier enterprise layout containing at least 1 Router, 1 L3 Switch, and 2 L2 Switches.',
    [mkReq('router', 'Core Router', 1), mkReq('switch-l3', 'L3 Switch', 1), mkReq('switch-l2', 'L2 Switch', 2)],
    'Fiber / Ethernet Trunks', 'All links UP',
    'Enterprise 3-tier hardware assembled & linked.',
    [
      mkStep('h3-1', 'Assemble 3-Tier Devices', 'Place 1 Router, 1 L3 Switch, and 2 L2 Switches with 3+ UP links.', 'Standard scalable campus architecture.',
        (t) => routers(t).length >= 1 && ofTypes(t, 'switch-l3').length >= 1 && ofTypes(t, 'switch-l2').length >= 2 && linkUpCount(t) >= 3,
        '3-tier enterprise core ready!', 'Add Router, L3 Sw, 2 L2 Sw & wire links'),
    ]
  ),
  mkTrack(
    'h4-l3-switch-routing', 'H', 'Advanced', 14,
    'H4. Layer-3 Switch Inter-VLAN Routing', 'H4. L3 Switch Inter-VLAN Routing',
    'Deploy a Layer-3 Switch with 2+ custom VLANs for wire-speed internal routing.',
    [mkReq('switch-l3', 'L3 Switch', 1)],
    'Ethernet / Trunk', '2+ custom VLANs',
    'L3 switch segmented into multiple VLANs.',
    [
      mkStep('h4-1', 'Configure L3 Switch VLANs', 'Place an L3 Switch and create at least 2 custom VLANs.', 'Offloads internal routing from WAN router.',
        (t) => ofTypes(t, 'switch-l3').some((s) => (s.vlans ?? []).filter((v) => v.id !== 1).length >= 2),
        'L3 Switch VLANs configured!', 'Create 2+ custom VLANs on L3 Switch'),
    ]
  ),
  mkTrack(
    'h5-redundant-switch-ring', 'H', 'Advanced', 15,
    'H5. Redundant Switch Loop (STP Lab)', 'H5. අතිරික්ත Switch Ring (STP පුහුණුව)',
    'Connect 3 switches in a triangle to observe Spanning Tree Protocol (STP) loop protection.',
    [mkReq('switch-l2', 'Switch', 3)],
    '3× Crossover / Fiber', 'Closed triangle',
    '3 switches linked redundantly.',
    [
      mkStep('h5-1', 'Wire 3-Switch Triangle', 'Connect 3 switches with at least 3 inter-switch links.', 'STP automatically blocks one port to prevent loops.',
        (t) => {
          const swIds = new Set(switches(t).map((s) => s.id));
          const swLinks = t.connections.filter((c) => swIds.has(c.sourceDeviceId) && swIds.has(c.targetDeviceId)).length;
          return switches(t).length >= 3 && swLinks >= 3;
        }, 'Redundant STP ring built!', 'Connect 3 switches in a triangle'),
    ]
  ),
  mkTrack(
    'h6-multi-wan-branch', 'H', 'Advanced', 16,
    'H6. Dual-Branch WAN Topology', 'H6. ද්විත්ව ශාඛා WAN ජාලය',
    'Connect 2 branch routers via WAN links with at least 1 PC behind each branch.',
    [mkReq('router', 'Branch Router', 2), mkReq('pc', 'PC', 2)],
    'WAN + LAN links', 'Routing entries + gateways',
    'Multi-branch WAN topology online.',
    [
      mkStep('h6-1', 'Build 2-Branch Topology', 'Place 2 Routers & 2 PCs with at least 3 active UP links.', 'Mirrors HQ-to-Branch enterprise VPN/WAN.',
        (t) => routers(t).length >= 2 && hosts(t).length >= 2 && linkUpCount(t) >= 3,
        'Dual-branch WAN ready!', 'Add 2 Routers, 2 PCs & 3+ links'),
    ]
  ),
  mkTrack(
    'h7-wireless-enterprise', 'H', 'Intermediate', 12,
    'H7. Multi-AP Enterprise Wireless', 'H7. බහු-AP ආයතනික Wi-Fi ජාලය',
    'Deploy 2 secured Access Points/Wi-Fi Routers for seamless floor coverage.',
    [mkReq('access-point', 'Access Point', 2)],
    'Ethernet uplinks', 'WPA2/WPA3 enabled on both',
    'Both APs secured & active.',
    [
      mkStep('h7-1', 'Secure 2 APs', 'Place 2 APs/Wireless Routers and enable non-open security on both.', 'Supports roaming across office wings.',
        (t) => aps(t).filter((a) => Boolean(a.wirelessConfig?.enabled && a.wirelessConfig.security !== 'open')).length >= 2,
        '2 secured APs online!', 'Enable WPA2/WPA3 on 2 APs'),
    ]
  ),
  mkTrack(
    'h8-dmz-server-zone', 'H', 'Advanced', 16,
    'H8. DMZ Web Zone Behind Firewall', 'H8. Firewall පිටුපස DMZ Web කලාපය',
    'Combine a Firewall (with ACL), Router, and public-facing HTTP Server.',
    [mkReq('firewall', 'Firewall', 1), mkReq('router', 'Router', 1), mkReq('server', 'Web Server', 1)],
    'Ethernet', 'HTTP ON + ACL rule',
    'DMZ architecture established.',
    [
      mkStep('h8-1', 'Build DMZ Triad', 'Place Firewall, Router, and Server with HTTP ON and 1+ ACL rule.', 'Isolates public web apps from internal LAN.',
        (t) => firewalls(t).length >= 1 && routers(t).length >= 1 && servers(t).some((s) => Boolean(s.serverServices?.http?.enabled)) && t.devices.some((d) => (d.acls ?? []).length > 0),
        'DMZ Web Zone active!', 'Add Firewall ACL, Router & HTTP Server'),
    ]
  ),
  mkTrack(
    'h9-ospf-nat-edge', 'H', 'Advanced', 15,
    'H9. Enterprise Edge (OSPF + NAT + ACL)', 'H9. Enterprise Edge (OSPF + NAT + ACL)',
    'Enable OSPF, NAT, and ACL filtering together on your enterprise routing edge.',
    [mkReq('router', 'Router', 2)],
    'WAN + LAN', 'OSPF + NAT + ACL',
    'Full enterprise edge policies active.',
    [
      mkStep('h9-1', 'Configure OSPF, NAT & ACL', 'Enable OSPF on a Router, NAT on a Router, and add at least 1 ACL rule.', 'Production ISP-edge baseline.',
        (t) => routers(t).some((r) => r.routingProtocol === 'ospf') && routers(t).some((r) => Boolean(r.natConfig?.enabled)) && t.devices.some((d) => (d.acls ?? []).length > 0),
        'OSPF + NAT + ACL active!', 'Enable OSPF, NAT & add ACL rule'),
    ]
  ),
  mkTrack(
    'h10-campus-capstone', 'H', 'Advanced', 25,
    'H10. Complete Campus Network Capstone', 'H10. සම්පූර්ණ Campus ජාල අවසන් ව්‍යාපෘතිය',
    'Design a 7+ device campus network: Router, Switch, Server, Printer, 2+ PCs, Firewall — zero conflicts.',
    [mkReq('router', 'Router', 1), mkReq('firewall', 'Firewall', 1), mkReq('switch-l2', 'Switch', 1), mkReq('server', 'Server', 1), mkReq('network-printer', 'Printer', 1), mkReq('pc', 'PC', 2)],
    'Ethernet + Fiber', 'Zero IP conflicts + services UP',
    'Enterprise capstone passes end-to-end verification.',
    [
      mkStep('h10-1', 'Place 7+ Campus Devices & Zero Conflicts', 'Ensure Router, Firewall, Switch, Server, Printer & 2 PCs are placed with zero duplicate IPs.', 'Real-world network architect challenge.',
        (t) => routers(t).length >= 1 && firewalls(t).length >= 1 && switches(t).length >= 1 && servers(t).length >= 1 && printers(t).length >= 1 && hosts(t).length >= 2 && countDuplicateIps(t) === 0,
        'All campus devices ready & conflict-free!', 'Add missing devices or fix duplicate IP'),
      mkStep('h10-2', 'Verify HTTP & Print Services', 'Confirm a PC reaches Server HTTP and submits a Print Job.', 'Proves application services are live.',
        (t) => {
          const pc = hosts(t)[0];
          const srvIp = firstIp(servers(t)[0]);
          const prtIp = firstIp(printers(t)[0]);
          if (!pc || !srvIp || !prtIp) return false;
          return (
            simulateHttpRequest(pc.id, srvIp, t.devices, t.connections, 'http').success &&
            simulatePrintJob(pc.id, prtIp, 'Capstone.pdf', 1, t.devices, t.connections).success
          );
        }, 'Campus Capstone 100% verified!', 'Verify HTTP and Print connectivity'),
    ]
  ),
];
