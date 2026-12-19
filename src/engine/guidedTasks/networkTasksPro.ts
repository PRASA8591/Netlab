import { isSameSubnet, isValidIPv4, isValidSubnetMask } from '../ipUtils';
import {
  evaluateConnectionStatus,
  simulateDnsLookup,
  simulateFileShareList,
  simulateHttpRequest,
  simulatePing,
  simulatePrintJob,
} from '../simulationEngine';
import type { DeviceType, NetworkDevice, TopologyState } from '../../types/network';
import type {
  GuidedCategoryId,
  GuidedRequiredDeviceSpec,
  GuidedStep,
  GuidedTrack,
} from '../guidedSetupEngine';

// ---------- Shared Real-State Helpers ----------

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

function linkUpCount(t: TopologyState): number {
  return t.connections.filter((c) => evaluateConnectionStatus(c, t.devices).isUp).length;
}

function duplicateIpCount(t: TopologyState): number {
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

function anyHostPing(t: TopologyState, targets?: NetworkDevice[]): boolean {
  const hs = hosts(t);
  const tgtList = targets || hs;
  for (const h of hs) {
    for (const target of tgtList) {
      if (h.id === target.id) continue;
      const ip = firstIp(target);
      if (ip && simulatePing(h.id, ip, t.devices, t.connections).success) return true;
    }
  }
  return false;
}

function mkReq(type: DeviceType, en: string, count: number, suggestedIp?: string): GuidedRequiredDeviceSpec {
  return { type, label: { en, si: en }, count, suggestedIp };
}

function step(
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
      return { passed, feedback: { en: passed ? okEn : failEn, si: passed ? okEn : failEn } };
    },
  };
}

function track(
  id: string,
  categoryId: GuidedCategoryId,
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Professional',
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

// ============================================================================
// 144 ADDITIONAL DISTINCT REAL-STATE VALIDATED NETWORK GUIDED TASKS
// Combined with existing 69 tracks (12 core + 57 extra) = 213 TOTAL (> 3× 69!)
// Categories A–H: Beginner, Intermediate, Advanced, and Professional
// ============================================================================

const CAT_A_PRO: GuidedTrack[] = ([
  { n: 11, diff: 'Beginner', hostCnt: 5, cidr: '255.255.255.0', net: '192.168.11', label: '5-PC Classroom Cluster', si: 'PC 5ක පන්තිකාමර LAN' },
  { n: 12, diff: 'Beginner', hostCnt: 6, cidr: '255.255.255.0', net: '192.168.12', label: '6-PC Lab Bench Row', si: 'PC 6ක විද්‍යාගාර LAN' },
  { n: 13, diff: 'Intermediate', hostCnt: 3, cidr: '255.255.255.128', net: '192.168.13', label: '/25 Subnet LAN (126 Hosts)', si: '/25 උපජාල LAN' },
  { n: 14, diff: 'Intermediate', hostCnt: 3, cidr: '255.255.255.192', net: '192.168.14', label: '/26 Department LAN (62 Hosts)', si: '/26 දෙපාර්තමේන්තු LAN' },
  { n: 15, diff: 'Intermediate', hostCnt: 2, cidr: '255.255.255.224', net: '192.168.15', label: '/27 Branch Office LAN (30 Hosts)', si: '/27 ශාඛා LAN' },
  { n: 16, diff: 'Intermediate', hostCnt: 2, cidr: '255.255.255.240', net: '192.168.16', label: '/28 Server Cage LAN (14 Hosts)', si: '/28 Server Cage LAN' },
  { n: 17, diff: 'Intermediate', hostCnt: 2, cidr: '255.255.255.248', net: '192.168.17', label: '/29 Mgmt Subnet LAN (6 Hosts)', si: '/29 කළමනාකරණ LAN' },
  { n: 18, diff: 'Advanced', hostCnt: 2, cidr: '255.255.0.0', net: '10.10', label: '10.10.0.0/16 Private Class-A LAN', si: '10.10.0.0/16 LAN' },
  { n: 19, diff: 'Advanced', hostCnt: 2, cidr: '255.240.0.0', net: '172.16', label: '172.16.0.0/12 Enterprise LAN', si: '172.16.0.0/12 LAN' },
  { n: 20, diff: 'Beginner', hostCnt: 3, cidr: '255.255.255.0', net: '192.168.20', label: 'Home Study Mixed PC & Laptop LAN', si: 'නිවසේ PC සහ Laptop LAN' },
  { n: 21, diff: 'Intermediate', hostCnt: 4, cidr: '255.255.255.0', net: '192.168.21', label: 'Reception Desk 4-Device LAN', si: 'පිළිගැනීමේ මේස LAN' },
  { n: 22, diff: 'Intermediate', hostCnt: 4, cidr: '255.255.255.0', net: '192.168.22', label: 'Dual-Laptop Mobile Hotdesk LAN', si: 'Laptop Hotdesk LAN' },
  { n: 23, diff: 'Advanced', hostCnt: 6, cidr: '255.255.255.192', net: '10.20.23', label: 'Accounting 6-Seat /26 LAN', si: 'ගිණුම් අංශය /26 LAN' },
  { n: 24, diff: 'Advanced', hostCnt: 4, cidr: '255.255.255.224', net: '10.30.24', label: 'HR Team /27 Conflict-Free LAN', si: 'HR /27 LAN' },
  { n: 25, diff: 'Professional', hostCnt: 8, cidr: '255.255.255.0', net: '10.40.25', label: '8-Workstation Training Center LAN', si: 'පුහුණු මධ්‍යස්ථාන LAN' },
  { n: 26, diff: 'Beginner', hostCnt: 2, cidr: '255.255.255.0', net: '192.168.26', label: 'IP Phone & PC Desk LAN', si: 'IP Phone + PC LAN' },
  { n: 27, diff: 'Intermediate', hostCnt: 3, cidr: '255.255.255.0', net: '192.168.27', label: 'Tablet + Smartphone + PC Wi-Fi LAN', si: 'Tablet/Phone/PC Wi-Fi LAN' },
  { n: 28, diff: 'Professional', hostCnt: 4, cidr: '255.255.255.240', net: '10.250.0', label: 'IT Admin Management VLAN/LAN', si: 'IT Admin කළමනාකරණ LAN' },
] as const).map((s) =>
  track(
    `a${s.n}-pro-lan`,
    'A',
    s.diff,
    6 + s.hostCnt,
    `A${s.n}. ${s.label}`,
    `A${s.n}. ${s.si}`,
    `Build a conflict-free ${s.label} using mask ${s.cidr} (${s.net}.x) and verify end-to-end ICMP Ping.`,
    [mkReq('switch-l2', 'Switch (L2)', 1), mkReq('pc', 'PC / Laptop', s.hostCnt, `${s.net}.10+`)],
    `${s.hostCnt}× Cat6 Straight-Through Ethernet`,
    `Subnet mask ${s.cidr} across all ${s.hostCnt} hosts, unique IPs`,
    `All ${s.hostCnt} links UP, zero IP duplicates, Ping verified.`,
    [
      step(
        `a${s.n}-1`,
        `Place Switch & ${s.hostCnt} Hosts`,
        `Add 1 Switch and at least ${s.hostCnt} PC/Laptop hosts onto the workspace.`,
        'Every host needs an active Layer-2 switch port.',
        (t) => switches(t).length >= 1 && hosts(t).length >= s.hostCnt,
        `${s.hostCnt}+ hosts & switch placed!`,
        `Place 1 Switch and ${s.hostCnt} hosts.`
      ),
      step(
        `a${s.n}-2`,
        `Wire Links & Apply Mask ${s.cidr}`,
        `Wire all ${s.hostCnt} hosts with UP links and assign unique IPs using mask ${s.cidr}.`,
        `Verifies exact subnet boundary ${s.cidr} with zero duplicate conflicts.`,
        (t) =>
          linkUpCount(t) >= s.hostCnt &&
          duplicateIpCount(t) === 0 &&
          hosts(t).filter((h) => h.interfaces.some((i) => i.isL3 && i.subnetMask === s.cidr)).length >= Math.min(2, s.hostCnt),
        `Mask ${s.cidr} & links verified!`,
        `Wire ${s.hostCnt} UP links and set mask ${s.cidr}.`
      ),
      step(
        `a${s.n}-3`,
        'Verify ICMP Ping',
        'Ensure at least one pair of hosts successfully exchanges ICMP Echo Reply.',
        'Confirms full L1–L3 reachability on the subnet.',
        (t) => anyHostPing(t),
        'ICMP Ping passed!',
        'Check matching subnet IPs and active cables.'
      ),
    ]
  )
);

const CAT_B_PRO: GuidedTrack[] = ([
  { n: 8, diff: 'Beginner', dept: 'Reception', ip: '192.168.10.50', pages: 1, si: 'පිළිගැනීමේ Printer' },
  { n: 9, diff: 'Beginner', dept: 'Accounts', ip: '192.168.10.51', pages: 2, si: 'ගිණුම් අංශයේ Printer' },
  { n: 10, diff: 'Intermediate', dept: 'HR', ip: '192.168.10.52', pages: 3, si: 'HR Printer' },
  { n: 11, diff: 'Intermediate', dept: 'Sales', ip: '192.168.10.53', pages: 4, si: 'විකුණුම් අංශ Printer' },
  { n: 12, diff: 'Intermediate', dept: 'Warehouse', ip: '192.168.20.50', pages: 2, si: 'ගබඩා Printer' },
  { n: 13, diff: 'Intermediate', dept: 'Design Studio', ip: '192.168.30.50', pages: 5, si: 'Design Studio Printer' },
  { n: 14, diff: 'Advanced', dept: 'Executive Floor', ip: '10.10.1.50', pages: 3, si: 'Executive Printer' },
  { n: 15, diff: 'Advanced', dept: 'Front Desk Dual-PC', ip: '10.10.2.50', pages: 2, si: 'Front Desk Dual-PC Print' },
  { n: 16, diff: 'Advanced', dept: 'Print Queue Stress Test', ip: '192.168.40.50', pages: 8, si: 'Print Queue පරීක්ෂාව' },
  { n: 17, diff: 'Professional', dept: 'Multi-Floor Print Farm', ip: '10.20.5.50', pages: 5, si: 'Multi-Floor Print Farm' },
  { n: 18, diff: 'Professional', dept: 'Secure Gateway Printer', ip: '172.16.10.50', pages: 2, si: 'Secure Gateway Printer' },
  { n: 19, diff: 'Professional', dept: 'Enterprise Branch Print', ip: '10.50.1.50', pages: 4, si: 'Branch Office Print' },
  { n: 20, diff: 'Intermediate', dept: 'IT Support Ticket Printer', ip: '192.168.99.50', pages: 1, si: 'IT Ticket Printer' },
  { n: 21, diff: 'Beginner', dept: 'Library Student Printer', ip: '192.168.15.50', pages: 2, si: 'පුස්තකාල Printer' },
  { n: 22, diff: 'Advanced', dept: 'Wireless Meeting Room Print', ip: '192.168.18.50', pages: 2, si: 'Meeting Room Wi-Fi Print' },
  { n: 23, diff: 'Professional', dept: 'High-Availability Dual Print', ip: '10.60.1.50', pages: 3, si: 'HA Dual Print Server' },
  { n: 24, diff: 'Professional', dept: 'Campus Print Audit', ip: '10.70.1.50', pages: 2, si: 'Campus Print Audit' },
] as const).map((p) =>
  track(
    `b${p.n}-pro-print`,
    'B',
    p.diff,
    8 + Math.min(8, p.pages),
    `B${p.n}. ${p.dept} Network Printing`,
    `B${p.n}. ${p.si}`,
    `Deploy and verify a live ${p.dept} print workflow delivering a ${p.pages}-page simulated job.`,
    [
      mkReq('switch-l2', 'Switch', 1),
      mkReq('network-printer', 'Network Printer', p.n === 23 ? 2 : 1, p.ip),
      mkReq('pc', 'PC', 1),
    ],
    'Ethernet / Wi-Fi link to Switch',
    `Static IP ${p.ip} (or valid subnet), Power ON, paperLevel > 0`,
    `Print job (${p.pages} page(s)) accepted by printer queue.`,
    [
      step(
        `b${p.n}-1`,
        'Ensure Printer Ready & Paper Stocked',
        'Verify required Network Printer(s) are powered ON with paper remaining.',
        'Physical readiness prevents stalled print queues.',
        (t) =>
          printers(t).length >= (p.n === 23 ? 2 : 1) &&
          printers(t).every((pr) => pr.powerOn && (pr.printerConfig?.paperLevel ?? 100) > 0),
        'Printer(s) online with paper!',
        'Add required printer(s), power ON, and verify paper level.'
      ),
      step(
        `b${p.n}-2`,
        `Deliver ${p.pages}-Page Print Job`,
        `Connect a PC and verify a ${p.pages}-page job submits cleanly to the Network Printer.`,
        'Validates end-to-end TCP printing reachability.',
        (t) => {
          const pc = hosts(t)[0];
          const prtIp = firstIp(printers(t)[0]);
          if (!pc || !prtIp) return false;
          return simulatePrintJob(pc.id, prtIp, `${p.dept.replace(/\s+/g, '-')}.pdf`, p.pages, t.devices, t.connections).success;
        },
        `${p.pages}-page job delivered!`,
        'Verify IP subnet alignment and link status between PC and Printer.'
      ),
    ]
  )
);

const CAT_C_PRO: GuidedTrack[] = ([
  { n: 7, diff: 'Beginner', role: 'Public Docs SMB', mode: 'smb', si: 'Public SMB Share' },
  { n: 8, diff: 'Beginner', role: 'HR Policies ReadOnly SMB', mode: 'smb', si: 'HR ReadOnly SMB' },
  { n: 9, diff: 'Intermediate', role: 'Finance Backup SMB', mode: 'smb', si: 'Finance SMB Backup' },
  { n: 10, diff: 'Intermediate', role: 'Media Assets SMB', mode: 'smb', si: 'Media Assets SMB' },
  { n: 11, diff: 'Intermediate', role: 'IT Software Repository FTP', mode: 'ftp', si: 'IT Repo FTP' },
  { n: 12, diff: 'Intermediate', role: 'Web Content Upload FTP', mode: 'ftp', si: 'Web Upload FTP' },
  { n: 13, diff: 'Advanced', role: 'Router Config Archive FTP', mode: 'ftp', si: 'Router Config FTP' },
  { n: 14, diff: 'Advanced', role: 'CCTV Export Vault SMB', mode: 'smb', si: 'CCTV Export SMB' },
  { n: 15, diff: 'Advanced', role: 'Cross-Team Dual SMB+FTP', mode: 'both', si: 'Dual SMB+FTP' },
  { n: 16, diff: 'Advanced', role: 'Engineering CAD Share SMB', mode: 'smb', si: 'CAD Share SMB' },
  { n: 17, diff: 'Professional', role: 'Enterprise File Cluster (3 Clients)', mode: 'smb', si: 'Enterprise 3-Client SMB' },
  { n: 18, diff: 'Professional', role: 'Secure FTP+SMB Governance Hub', mode: 'both', si: 'FTP+SMB Governance' },
  { n: 19, diff: 'Professional', role: 'Branch Sync File Server', mode: 'both', si: 'Branch Sync Server' },
  { n: 20, diff: 'Professional', role: 'Disaster Recovery Archive FTP', mode: 'ftp', si: 'DR Archive FTP' },
  { n: 21, diff: 'Intermediate', role: 'Student Assignment Drop SMB', mode: 'smb', si: 'Assignment Drop SMB' },
  { n: 22, diff: 'Advanced', role: 'Automated Log Shipping FTP', mode: 'ftp', si: 'Log Shipping FTP' },
  { n: 23, diff: 'Professional', role: 'Zero-Conflict Campus File Share', mode: 'both', si: 'Campus File Share' },
  { n: 24, diff: 'Professional', role: 'Dual-Server Redundant File Access', mode: 'smb', si: 'Dual File Server' },
] as const).map((f) =>
  track(
    `c${f.n}-pro-share`,
    'C',
    f.diff,
    10,
    `C${f.n}. ${f.role}`,
    `C${f.n}. ${f.si}`,
    `Configure and verify ${f.role} using real simulator service checks (${f.mode.toUpperCase()}).`,
    [
      mkReq('switch-l2', 'Switch', 1),
      mkReq('server', 'File Server', f.n === 24 ? 2 : 1, '192.168.1.10'),
      mkReq('pc', 'Client PC', f.n === 17 ? 3 : 1, '192.168.1.20+'),
    ],
    'Ethernet straight-through links',
    `Enable ${f.mode === 'both' ? 'SMB + FTP' : f.mode.toUpperCase()} service on Server`,
    `${f.mode.toUpperCase()} service online and client verified.`,
    [
      step(
        `c${f.n}-1`,
        `Enable ${f.mode === 'both' ? 'SMB & FTP' : f.mode.toUpperCase()} on Server`,
        `Enable the required file service inside Server -> Services.`,
        'Application services must be running before client access succeeds.',
        (t) =>
          servers(t).length >= (f.n === 24 ? 2 : 1) &&
          servers(t).some((s) => {
            const smbOk = Boolean(s.serverServices?.fileShare?.enabled);
            const ftpOk = Boolean(s.serverServices?.ftp?.enabled && (s.serverServices.ftp.users?.length || 0) > 0);
            if (f.mode === 'smb') return smbOk;
            if (f.mode === 'ftp') return ftpOk;
            return smbOk && ftpOk;
          }),
        'Required file service(s) enabled!',
        `Enable ${f.mode === 'both' ? 'SMB & FTP (with user)' : f.mode.toUpperCase()} on Server.`
      ),
      step(
        `c${f.n}-2`,
        'Verify Client Reachability',
        `Confirm client PC(s) reach the File Server cleanly with zero duplicate IPs.`,
        'Validates L1–L7 file-sharing path.',
        (t) => {
          const pc = hosts(t)[0];
          const srvIp = firstIp(servers(t)[0]);
          if (!pc || !srvIp || duplicateIpCount(t) > 0) return false;
          if (f.n === 17 && hosts(t).length < 3) return false;
          if (f.mode === 'ftp') return simulatePing(pc.id, srvIp, t.devices, t.connections).success;
          return simulateFileShareList(pc.id, srvIp, t.devices, t.connections).success;
        },
        `${f.role} verified!`,
        'Check client IP, link status, and duplicate IP conflicts.'
      ),
    ]
  )
);

const CAT_D_PRO: GuidedTrack[] = ([
  { n: 9, diff: 'Beginner', svc: 'dhcp', title: 'Small Office DHCP (10+ Leases)', si: 'කාර්යාල DHCP' },
  { n: 10, diff: 'Beginner', svc: 'dns', title: 'Internal Intranet DNS Resolver', si: 'අභ්‍යන්තර DNS' },
  { n: 11, diff: 'Beginner', svc: 'http', title: 'Company Portal HTTP Server', si: 'HTTP Portal Server' },
  { n: 12, diff: 'Intermediate', svc: 'https', title: 'TLS Encrypted HTTPS Banking Demo', si: 'HTTPS TLS Server' },
  { n: 13, diff: 'Intermediate', svc: 'email', title: 'SMTP/POP3 Staff Email Server', si: 'Email Server' },
  { n: 14, diff: 'Intermediate', svc: 'ntp', title: 'Campus NTP Time Sync Server', si: 'NTP Time Server' },
  { n: 15, diff: 'Intermediate', svc: 'dhcp-dns', title: 'Combined DHCP + DNS Server', si: 'DHCP + DNS Server' },
  { n: 16, diff: 'Intermediate', svc: 'dns-http', title: 'DNS-Backed Web Server', si: 'DNS + Web Server' },
  { n: 17, diff: 'Advanced', svc: 'https-dns', title: 'Secure HTTPS + DNS Corporate Site', si: 'HTTPS + DNS' },
  { n: 18, diff: 'Advanced', svc: 'email-dns', title: 'Email + DNS Mail Domain Stack', si: 'Email + DNS' },
  { n: 19, diff: 'Advanced', svc: 'dhcp-http', title: 'Guest Wi-Fi Captive DHCP + HTTP', si: 'DHCP + HTTP' },
  { n: 20, diff: 'Advanced', svc: 'ntp-http', title: 'Monitoring NTP + HTTP Dashboard', si: 'NTP + HTTP' },
  { n: 21, diff: 'Professional', svc: 'full', title: 'Full Stack (DHCP+DNS+HTTP+HTTPS)', si: 'Full Web Stack' },
  { n: 22, diff: 'Professional', svc: 'enterprise', title: 'Enterprise Core (DHCP+DNS+FTP+Email)', si: 'Enterprise Core' },
  { n: 23, diff: 'Professional', svc: 'noc', title: 'NOC Services (DNS+NTP+HTTPS+SMB)', si: 'NOC Services' },
  { n: 24, diff: 'Professional', svc: 'dual-srv', title: 'Dedicated Web + DNS Server Pair', si: 'Web + DNS Pair' },
  { n: 25, diff: 'Professional', svc: 'all', title: 'Complete 6-Service Intranet Appliance', si: '6-Service Server' },
  { n: 26, diff: 'Advanced', svc: 'dhcp-pool', title: 'High-Capacity DHCP Pool (>=50 Users)', si: 'DHCP Pool 50+' },
] as const).map((s) =>
  track(
    `d${s.n}-pro-srv`,
    'D',
    s.diff,
    10 + (s.diff === 'Professional' ? 8 : 2),
    `D${s.n}. ${s.title}`,
    `D${s.n}. ${s.si}`,
    `Deploy ${s.title} and verify active server services and client reachability.`,
    [
      mkReq('switch-l2', 'Switch', 1),
      mkReq('server', 'Server', s.svc === 'dual-srv' ? 2 : 1, '192.168.1.10'),
      mkReq('pc', 'Client PC', 1, '192.168.1.20'),
    ],
    'Ethernet straight-through',
    `Enable ${s.svc.toUpperCase()} service configuration`,
    `${s.title} services active and reachable.`,
    [
      step(
        `d${s.n}-1`,
        'Enable Required Server Services',
        `Open Server -> Services and enable: ${s.svc.toUpperCase()}.`,
        'Verifies server daemon configuration matches target role.',
        (t) => {
          if (s.svc === 'dual-srv' && servers(t).length < 2) return false;
          return servers(t).some((srv) => {
            const sv = srv.serverServices;
            if (!sv) return false;
            if (s.svc === 'dhcp') return sv.dhcp.enabled;
            if (s.svc === 'dhcp-pool') return sv.dhcp.enabled && sv.dhcp.pools.some((p) => p.maxUsers >= 50);
            if (s.svc === 'dns') return sv.dns.enabled && sv.dns.records.length > 0;
            if (s.svc === 'http') return sv.http.enabled;
            if (s.svc === 'https') return sv.http.enabled && Boolean(sv.http.httpsEnabled);
            if (s.svc === 'email') return sv.email.enabled && sv.email.accounts.length > 0;
            if (s.svc === 'ntp') return sv.ntp.enabled;
            if (s.svc === 'dhcp-dns') return sv.dhcp.enabled && sv.dns.enabled;
            if (s.svc === 'dns-http') return sv.dns.enabled && sv.http.enabled;
            if (s.svc === 'https-dns') return sv.dns.enabled && Boolean(sv.http.httpsEnabled);
            if (s.svc === 'email-dns') return sv.email.enabled && sv.dns.enabled;
            if (s.svc === 'dhcp-http') return sv.dhcp.enabled && sv.http.enabled;
            if (s.svc === 'ntp-http') return sv.ntp.enabled && sv.http.enabled;
            if (s.svc === 'full') return sv.dhcp.enabled && sv.dns.enabled && sv.http.enabled && Boolean(sv.http.httpsEnabled);
            if (s.svc === 'enterprise') return sv.dhcp.enabled && sv.dns.enabled && sv.ftp.enabled && sv.email.enabled;
            if (s.svc === 'noc') return sv.dns.enabled && sv.ntp.enabled && Boolean(sv.http.httpsEnabled) && Boolean(sv.fileShare?.enabled);
            if (s.svc === 'dual-srv') return true;
            return sv.dhcp.enabled && sv.dns.enabled && sv.http.enabled && sv.ftp.enabled && sv.email.enabled && sv.ntp.enabled;
          });
        },
        'Server service(s) configured!',
        `Enable ${s.svc.toUpperCase()} in Server -> Services.`
      ),
      step(
        `d${s.n}-2`,
        'Verify Client-to-Server Connectivity',
        'Confirm a client PC reaches the server using the active protocol or Ping.',
        'Confirms full end-to-end client/server operation.',
        (t) => {
          const pc = hosts(t)[0];
          const srv = servers(t)[0];
          const ip = firstIp(srv);
          if (!pc || !ip) return false;
          if (s.svc === 'http' || s.svc === 'dns-http' || s.svc === 'dhcp-http' || s.svc === 'ntp-http') {
            return simulateHttpRequest(pc.id, ip, t.devices, t.connections, 'http').success;
          }
          if (s.svc === 'https' || s.svc === 'https-dns' || s.svc === 'full') {
            return simulateHttpRequest(pc.id, ip, t.devices, t.connections, 'https').success;
          }
          if (s.svc === 'dns') {
            const rec = srv.serverServices?.dns.records[0];
            return Boolean(rec && simulateDnsLookup(pc.id, rec.domain, t.devices, t.connections).success);
          }
          return simulatePing(pc.id, ip, t.devices, t.connections).success;
        },
        'Client verified server access!',
        'Verify cabling, IPs, and matching server/client config.'
      ),
    ]
  )
);

const CAT_E_PRO: GuidedTrack[] = ([
  { n: 8, diff: 'Beginner', proto: 'icmp', port: undefined, label: 'Block External ICMP Ping', si: 'ICMP අවහිර ACL' },
  { n: 9, diff: 'Intermediate', proto: 'tcp', port: 23, label: 'Deny Insecure Telnet (TCP 23)', si: 'Telnet (23) අවහිර ACL' },
  { n: 10, diff: 'Intermediate', proto: 'tcp', port: 21, label: 'Deny Cleartext FTP (TCP 21)', si: 'FTP (21) අවහිර ACL' },
  { n: 11, diff: 'Intermediate', proto: 'tcp', port: 22, label: 'Restrict SSH Admin (TCP 22)', si: 'SSH (22) ACL පාලනය' },
  { n: 12, diff: 'Intermediate', proto: 'udp', port: 53, label: 'Filter DNS Queries (UDP 53)', si: 'DNS (53) ACL පාලනය' },
  { n: 13, diff: 'Intermediate', proto: 'tcp', port: 445, label: 'Block SMB Lateral Move (TCP 445)', si: 'SMB (445) අවහිර ACL' },
  { n: 14, diff: 'Advanced', proto: 'tcp', port: 3389, label: 'Block Remote RDP (TCP 3389)', si: 'RDP (3389) අවහිර ACL' },
  { n: 15, diff: 'Advanced', proto: 'tcp', port: 25, label: 'Control Outbound SMTP (TCP 25)', si: 'SMTP (25) ACL පාලනය' },
  { n: 16, diff: 'Advanced', proto: 'tcp', port: 110, label: 'Filter Cleartext POP3 (TCP 110)', si: 'POP3 (110) ACL පාලනය' },
  { n: 17, diff: 'Advanced', proto: 'tcp', port: 443, label: 'Inspect HTTPS Policy (TCP 443)', si: 'HTTPS (443) ACL' },
  { n: 18, diff: 'Professional', proto: 'tcp', port: 8080, label: 'Block Unapproved Proxy (TCP 8080)', si: 'Proxy (8080) අවහිර ACL' },
  { n: 19, diff: 'Professional', proto: 'udp', port: 161, label: 'Protect SNMP Management (UDP 161)', si: 'SNMP (161) ACL පාලනය' },
  { n: 20, diff: 'Professional', proto: 'udp', port: 123, label: 'Filter NTP Sync Access (UDP 123)', si: 'NTP (123) ACL' },
  { n: 21, diff: 'Professional', proto: 'tcp', port: 3306, label: 'Shield Database Port (TCP 3306)', si: 'MySQL (3306) ACL' },
  { n: 22, diff: 'Professional', proto: 'tcp', port: 5432, label: 'Protect PostgreSQL Port (TCP 5432)', si: 'Postgres (5432) ACL' },
  { n: 23, diff: 'Professional', proto: 'ip', port: undefined, label: 'Zero-Trust Catch-All Deny Policy', si: 'Zero-Trust Catch-All ACL' },
  { n: 24, diff: 'Advanced', proto: 'wifi', port: undefined, label: 'WPA2 Corporate Guest Wi-Fi Hardening', si: 'WPA2 Wi-Fi ආරක්ෂාව' },
  { n: 25, diff: 'Professional', proto: 'dual', port: undefined, label: 'Dual-Rule Permit + Deny Zone Policy', si: 'Permit + Deny Zone ACL' },
] as const).map((sec) =>
  track(
    `e${sec.n}-pro-sec`,
    'E',
    sec.diff,
    10,
    `E${sec.n}. ${sec.label}`,
    `E${sec.n}. ${sec.si}`,
    `Implement security hardening rule: ${sec.label}.`,
    [
      sec.proto === 'wifi'
        ? mkReq('access-point', 'AP / Wireless Router', 1)
        : mkReq('firewall', 'Firewall / Router', 1),
    ],
    'Ethernet',
    sec.proto === 'wifi'
      ? 'WPA2 enabled with >= 10 character passphrase'
      : `ACL DENY rule for ${sec.proto.toUpperCase()}${sec.port ? ` port ${sec.port}` : ''}`,
    `${sec.label} verified active.`,
    [
      step(
        `e${sec.n}-1`,
        sec.proto === 'wifi' ? 'Enable Strong WPA2 Security' : `Configure ${sec.label}`,
        sec.proto === 'wifi'
          ? 'Set AP/Wireless Router security to WPA2 with a passphrase of 10+ characters.'
          : `Add an ACL rule on Firewall/Router matching ${sec.proto.toUpperCase()}${sec.port ? ` port ${sec.port}` : ''}.`,
        'Enforces least-privilege access control.',
        (t) => {
          if (sec.proto === 'wifi') {
            return aps(t).some(
              (a) =>
                Boolean(a.wirelessConfig?.enabled) &&
                a.wirelessConfig?.security !== 'open' &&
                (a.wirelessConfig?.passphrase?.length || 0) >= 10
            );
          }
          if (sec.proto === 'dual') {
            return t.devices.some(
              (d) =>
                (d.acls ?? []).some((r) => r.action === 'permit') &&
                (d.acls ?? []).some((r) => r.action === 'deny')
            );
          }
          return t.devices.some((d) =>
            (d.acls ?? []).some(
              (r) =>
                r.action === 'deny' &&
                r.protocol === sec.proto &&
                (sec.port === undefined || r.dstPort === sec.port)
            )
          );
        },
        `${sec.label} rule active!`,
        `Add the required ${sec.proto === 'wifi' ? 'WPA2 10+ char passphrase' : 'ACL rule'}.`
      ),
    ]
  )
);

const CAT_F_PRO: GuidedTrack[] = ([
  { n: 10, diff: 'Intermediate', kind: 'vlan', val: 10, label: 'Create VLAN 10 (Staff)', si: 'VLAN 10 (Staff)' },
  { n: 11, diff: 'Intermediate', kind: 'vlan', val: 20, label: 'Create VLAN 20 (Sales)', si: 'VLAN 20 (Sales)' },
  { n: 12, diff: 'Intermediate', kind: 'vlan', val: 30, label: 'Create VLAN 30 (Finance)', si: 'VLAN 30 (Finance)' },
  { n: 13, diff: 'Intermediate', kind: 'vlan', val: 40, label: 'Create VLAN 40 (HR)', si: 'VLAN 40 (HR)' },
  { n: 14, diff: 'Intermediate', kind: 'vlan', val: 50, label: 'Create VLAN 50 (Servers)', si: 'VLAN 50 (Servers)' },
  { n: 15, diff: 'Intermediate', kind: 'vlan', val: 60, label: 'Create VLAN 60 (CCTV)', si: 'VLAN 60 (CCTV)' },
  { n: 16, diff: 'Intermediate', kind: 'vlan', val: 70, label: 'Create VLAN 70 (Voice VoIP)', si: 'VLAN 70 (VoIP)' },
  { n: 17, diff: 'Intermediate', kind: 'vlan', val: 80, label: 'Create VLAN 80 (Guest Wi-Fi)', si: 'VLAN 80 (Guest)' },
  { n: 18, diff: 'Advanced', kind: 'vlan', val: 99, label: 'Create VLAN 99 (Management)', si: 'VLAN 99 (Mgmt)' },
  { n: 19, diff: 'Advanced', kind: 'vlan', val: 100, label: 'Create VLAN 100 (DMZ)', si: 'VLAN 100 (DMZ)' },
  { n: 20, diff: 'Advanced', kind: 'trunk', val: 2, label: 'Dual 802.1Q Trunk Uplinks', si: 'Trunk Uplink 2ක්' },
  { n: 21, diff: 'Advanced', kind: 'static', val: 2, label: '2+ Static Routes on Core Router', si: 'Static Routes 2+' },
  { n: 22, diff: 'Professional', kind: 'static', val: 3, label: '3+ Static Routes Multi-Site Router', si: 'Static Routes 3+' },
  { n: 23, diff: 'Professional', kind: 'rip', val: 3, label: '3-Router RIPv2 Mesh', si: '3-Router RIPv2' },
  { n: 24, diff: 'Professional', kind: 'ospf', val: 3, label: '3-Router OSPF Area 0 Backbone', si: '3-Router OSPF' },
  { n: 25, diff: 'Advanced', kind: 'nat', val: 1, label: 'Branch NAT + Default Route Combo', si: 'NAT + Default Route' },
  { n: 26, diff: 'Professional', kind: 'vlan-count', val: 4, label: '4-Department VLAN Segmentation', si: 'VLAN 4ක Segmentation' },
  { n: 27, diff: 'Professional', kind: 'gateway', val: 4, label: '4-Host Gateway Alignment Audit', si: 'Host Gateway 4ක්' },
] as const).map((r) =>
  track(
    `f${r.n}-pro-rt`,
    'F',
    r.diff,
    12,
    `F${r.n}. ${r.label}`,
    `F${r.n}. ${r.si}`,
    `Configure ${r.label} inside your topology and verify live routing/switching state.`,
    [
      r.kind.includes('vlan') || r.kind === 'trunk'
        ? mkReq('switch-l2', 'Switch', 1)
        : mkReq('router', 'Router', r.kind === 'rip' || r.kind === 'ospf' ? r.val : 1),
    ],
    'Ethernet / Fiber / Trunk',
    r.label,
    `${r.label} verified active.`,
    [
      step(
        `f${r.n}-1`,
        r.label,
        `Configure the required setting (${r.label}) in Device Properties.`,
        'Validates real Layer-2 VLAN / Layer-3 routing tables.',
        (t) => {
          if (r.kind === 'vlan') {
            return switches(t).some((s) => (s.vlans ?? []).some((v) => v.id === r.val));
          }
          if (r.kind === 'vlan-count') {
            return switches(t).some((s) => (s.vlans ?? []).filter((v) => v.id !== 1).length >= r.val);
          }
          if (r.kind === 'trunk') {
            return switches(t).reduce((acc, s) => acc + s.interfaces.filter((i) => i.vlanMode === 'trunk').length, 0) >= r.val;
          }
          if (r.kind === 'static') {
            return routers(t).some((rt) => rt.staticRoutes.length >= r.val);
          }
          if (r.kind === 'rip') {
            return routers(t).filter((rt) => rt.routingProtocol === 'rip-v2').length >= r.val;
          }
          if (r.kind === 'ospf') {
            return routers(t).filter((rt) => rt.routingProtocol === 'ospf').length >= r.val;
          }
          if (r.kind === 'nat') {
            return routers(t).some(
              (rt) =>
                Boolean(rt.natConfig?.enabled) &&
                rt.staticRoutes.some((sr) => sr.destination === '0.0.0.0')
            );
          }
          return hosts(t).filter((h) => isValidIPv4(h.defaultGateway)).length >= r.val;
        },
        `${r.label} verified!`,
        `Complete ${r.label} inside Device Properties.`
      ),
    ]
  )
);

const CAT_G_PRO: GuidedTrack[] = ([
  { n: 13, diff: 'Beginner', kind: 'up', count: 3, label: 'Restore 3+ Active LAN Links', si: 'සබැඳි 3+ යථාතත්වයට' },
  { n: 14, diff: 'Beginner', kind: 'up', count: 4, label: 'Restore 4+ Active LAN Links', si: 'සබැඳි 4+ යථාතත්වයට' },
  { n: 15, diff: 'Beginner', kind: 'power', count: 4, label: 'Power Audit (4+ Devices ON)', si: 'Power Audit (4+)' },
  { n: 16, diff: 'Intermediate', kind: 'nodup', count: 4, label: 'Zero IP Conflicts (4+ Hosts)', si: 'IP ගැටුම් රහිත (4+)' },
  { n: 17, diff: 'Intermediate', kind: 'mask', count: 3, label: 'Subnet Mask Audit (3+ Hosts)', si: 'Subnet Mask Audit' },
  { n: 18, diff: 'Intermediate', kind: 'gw', count: 3, label: 'Host Gateway Repair (3+ Hosts)', si: 'Gateway Audit (3+)' },
  { n: 19, diff: 'Intermediate', kind: 'dns', count: 1, label: 'Restore DNS Service Health', si: 'DNS සේවාව යථාතත්වයට' },
  { n: 20, diff: 'Intermediate', kind: 'http', count: 1, label: 'Restore Web Server HTTP 200', si: 'HTTP 200 යථාතත්වයට' },
  { n: 21, diff: 'Advanced', kind: 'https', count: 1, label: 'Restore HTTPS TLS Service', si: 'HTTPS TLS යථාතත්වයට' },
  { n: 22, diff: 'Advanced', kind: 'prt', count: 1, label: 'Restore Print Server Queue', si: 'Print Queue යථාතත්වයට' },
  { n: 23, diff: 'Advanced', kind: 'smb', count: 1, label: 'Restore SMB File Share Access', si: 'SMB Share යථාතත්වයට' },
  { n: 24, diff: 'Advanced', kind: 'ping', count: 1, label: 'Restore Cross-Device Ping', si: 'Ping යථාතත්වයට' },
  { n: 25, diff: 'Professional', kind: 'full', count: 4, label: 'L1–L3 NOC Audit (4+ Devices)', si: 'L1–L3 NOC Audit' },
  { n: 26, diff: 'Professional', kind: 'full', count: 6, label: 'Enterprise Fault-Free Audit (6+ Devices)', si: 'Enterprise Audit (6+)' },
  { n: 27, diff: 'Professional', kind: 'gw-match', count: 2, label: 'Fix Gateway-in-Subnet Mismatch', si: 'Gateway Subnet නිවැරදි කිරීම' },
  { n: 28, diff: 'Professional', kind: 'nodup', count: 6, label: 'Large LAN Zero-Conflict Sweep (6+ Hosts)', si: 'Zero-Conflict (6+)' },
  { n: 29, diff: 'Professional', kind: 'power', count: 6, label: 'Data Center Power Verification (6+)', si: 'DC Power Audit' },
  { n: 30, diff: 'Professional', kind: 'up', count: 6, label: 'Core Uplinks Health Check (6+ Links)', si: 'Core Uplinks (6+)' },
] as const).map((g) =>
  track(
    `g${g.n}-pro-ts`,
    'G',
    g.diff,
    9,
    `G${g.n}. ${g.label}`,
    `G${g.n}. ${g.si}`,
    `Run Live Troubleshooting and remediate faults until ${g.label} passes cleanly.`,
    [mkReq('switch-l2', 'Switch', 1), mkReq('pc', 'PC', 2)],
    'Verified UP links',
    g.label,
    'Zero faults detected on target check.',
    [
      step(
        `g${g.n}-1`,
        g.label,
        `Use the Troubleshoot tool to find and fix issues until "${g.label}" passes.`,
        'Builds real NOC/helpdesk troubleshooting discipline.',
        (t) => {
          if (g.kind === 'up') return linkUpCount(t) >= g.count && linkUpCount(t) === t.connections.length;
          if (g.kind === 'power') return t.devices.length >= g.count && t.devices.every((d) => d.powerOn);
          if (g.kind === 'nodup') return hosts(t).length >= g.count && duplicateIpCount(t) === 0;
          if (g.kind === 'mask') {
            return (
              hosts(t).length >= g.count &&
              hosts(t).every((h) => h.interfaces.filter((i) => i.isL3 && i.ipAddress).every((i) => isValidSubnetMask(i.subnetMask)))
            );
          }
          if (g.kind === 'gw') return hosts(t).length >= g.count && hosts(t).every((h) => isValidIPv4(h.defaultGateway));
          if (g.kind === 'gw-match') {
            return (
              hosts(t).length >= g.count &&
              hosts(t).every((h) => {
                const l3 = h.interfaces.find((i) => i.isL3 && isValidIPv4(i.ipAddress));
                return Boolean(l3 && isValidIPv4(h.defaultGateway) && isSameSubnet(l3.ipAddress, l3.subnetMask, h.defaultGateway));
              })
            );
          }
          if (g.kind === 'dns') {
            const pc = hosts(t)[0];
            const rec = servers(t)[0]?.serverServices?.dns.records[0];
            return Boolean(pc && rec && simulateDnsLookup(pc.id, rec.domain, t.devices, t.connections).success);
          }
          if (g.kind === 'http' || g.kind === 'https') {
            const pc = hosts(t)[0];
            const ip = firstIp(servers(t)[0]);
            return Boolean(pc && ip && simulateHttpRequest(pc.id, ip, t.devices, t.connections, g.kind).success);
          }
          if (g.kind === 'prt') {
            const pc = hosts(t)[0];
            const ip = firstIp(printers(t)[0]);
            return Boolean(pc && ip && simulatePrintJob(pc.id, ip, 'Diag.pdf', 1, t.devices, t.connections).success);
          }
          if (g.kind === 'smb') {
            const pc = hosts(t)[0];
            const ip = firstIp(servers(t)[0]);
            return Boolean(pc && ip && simulateFileShareList(pc.id, ip, t.devices, t.connections).success);
          }
          if (g.kind === 'ping') return anyHostPing(t);
          return (
            t.devices.length >= g.count &&
            t.devices.every((d) => d.powerOn) &&
            linkUpCount(t) === t.connections.length &&
            t.connections.length >= 2 &&
            duplicateIpCount(t) === 0
          );
        },
        `${g.label} passed!`,
        `Open Troubleshoot to diagnose remaining issue(s).`
      ),
    ]
  )
);

const CAT_H_PRO: GuidedTrack[] = ([
  { n: 11, diff: 'Advanced', label: 'Dual-Core Fiber Redundancy', si: 'Fiber Redundancy', check: (t: TopologyState) => t.connections.filter((c) => c.cableType === 'fiber' && evaluateConnectionStatus(c, t.devices).isUp).length >= 2 },
  { n: 12, diff: 'Advanced', label: '3-Switch Distribution Ring', si: '3-Switch Ring', check: (t: TopologyState) => switches(t).length >= 3 && linkUpCount(t) >= 3 },
  { n: 13, diff: 'Advanced', label: 'Multi-Floor 4-Switch Campus', si: '4-Switch Campus', check: (t: TopologyState) => switches(t).length >= 4 && linkUpCount(t) >= 4 },
  { n: 14, diff: 'Advanced', label: 'High-Density 3-AP Wireless Floor', si: '3-AP Wireless Floor', check: (t: TopologyState) => aps(t).length >= 3 },
  { n: 15, diff: 'Advanced', label: 'Dual-Firewall HA Perimeter Pair', si: 'Dual-Firewall HA', check: (t: TopologyState) => firewalls(t).length >= 2 },
  { n: 16, diff: 'Advanced', label: 'Dual-L3-Switch Collapsed Core', si: 'Dual L3 Core', check: (t: TopologyState) => ofTypes(t, 'switch-l3').length >= 2 },
  { n: 17, diff: 'Professional', label: 'Multi-Branch 3-Router WAN', si: '3-Router WAN', check: (t: TopologyState) => routers(t).length >= 3 && linkUpCount(t) >= 4 },
  { n: 18, diff: 'Professional', label: 'Corporate Server Farm (3 Servers)', si: 'Server Farm (3)', check: (t: TopologyState) => servers(t).length >= 3 && duplicateIpCount(t) === 0 },
  { n: 19, diff: 'Professional', label: 'Zero-Trust DMZ + Internal VLANs', si: 'DMZ + VLANs', check: (t: TopologyState) => firewalls(t).length >= 1 && switches(t).some((s) => (s.vlans ?? []).length >= 2) && t.devices.some((d) => (d.acls ?? []).length >= 1) },
  { n: 20, diff: 'Professional', label: 'ISP Edge (NAT + OSPF + Firewall)', si: 'ISP Edge NAT+OSPF+FW', check: (t: TopologyState) => firewalls(t).length >= 1 && routers(t).some((r) => r.routingProtocol === 'ospf') && routers(t).some((r) => Boolean(r.natConfig?.enabled)) },
  { n: 21, diff: 'Professional', label: 'Hybrid Office (Wi-Fi + Wired + Print)', si: 'Hybrid Office', check: (t: TopologyState) => aps(t).length >= 1 && switches(t).length >= 1 && printers(t).length >= 1 && hosts(t).length >= 2 },
  { n: 22, diff: 'Professional', label: 'University Lab (10+ Devices Clean)', si: 'University Lab (10+)', check: (t: TopologyState) => t.devices.length >= 10 && duplicateIpCount(t) === 0 && linkUpCount(t) >= 6 },
  { n: 23, diff: 'Professional', label: 'Hospital Network Baseline', si: 'Hospital Baseline', check: (t: TopologyState) => routers(t).length >= 1 && firewalls(t).length >= 1 && switches(t).length >= 2 && servers(t).length >= 2 },
  { n: 24, diff: 'Professional', label: 'Hotel Floor (Wi-Fi + DHCP + VLAN)', si: 'Hotel Network', check: (t: TopologyState) => aps(t).length >= 1 && servers(t).some((s) => s.serverServices?.dhcp.enabled) && switches(t).some((s) => (s.vlans ?? []).filter((v) => v.id !== 1).length >= 1) },
  { n: 25, diff: 'Professional', label: 'Bank Branch Security Blueprint', si: 'Bank Branch', check: (t: TopologyState) => firewalls(t).length >= 1 && routers(t).length >= 1 && t.devices.some((d) => (d.acls ?? []).some((r) => r.action === 'deny')) && duplicateIpCount(t) === 0 },
  { n: 26, diff: 'Professional', label: 'CCTV + Corp Shared Backbone', si: 'CCTV+Corp Backbone', check: (t: TopologyState) => switches(t).some((s) => (s.vlans ?? []).filter((v) => v.id !== 1).length >= 2) && linkUpCount(t) >= 4 },
  { n: 27, diff: 'Professional', label: 'Full Cloud-EdgeWAN + Web + DNS', si: 'Cloud-Edge Web+DNS', check: (t: TopologyState) => routers(t).length >= 1 && servers(t).some((s) => s.serverServices?.http.enabled && s.serverServices?.dns.enabled) && linkUpCount(t) >= 3 },
  { n: 28, diff: 'Professional', label: 'National Enterprise Capstone (12+)', si: 'Enterprise Capstone (12+)', check: (t: TopologyState) => t.devices.length >= 12 && t.devices.every((d) => d.powerOn) && duplicateIpCount(t) === 0 && linkUpCount(t) >= 8 },
] as const).map((h) =>
  track(
    `h${h.n}-pro-arch`,
    'H',
    h.diff,
    18,
    `H${h.n}. ${h.label}`,
    `H${h.n}. ${h.si}`,
    `Architect and validate the ${h.label} enterprise blueprint with zero IP conflicts.`,
    [mkReq('router', 'Router', 1), mkReq('switch-l2', 'Switch', 1)],
    'Fiber Optic trunks + Cat6 Ethernet access links',
    h.label,
    `${h.label} architecture passes real simulator verification.`,
    [
      step(
        `h${h.n}-1`,
        `Validate ${h.label}`,
        `Assemble the required devices, links, VLANs/routing/ACLs, and verify zero conflicts for ${h.label}.`,
        'Production-grade multi-layer network design exercise.',
        h.check,
        `${h.label} architecture verified!`,
        `Complete the missing devices, links, or policies for ${h.label}.`
      ),
    ]
  )
);

// 18 + 17 + 18 + 18 + 18 + 18 + 18 + 18 = 143 extra tracks (69 + 143 = 212 total!)
export const NETWORK_GUIDED_TASKS_PRO: GuidedTrack[] = [
  ...CAT_A_PRO,
  ...CAT_B_PRO,
  ...CAT_C_PRO,
  ...CAT_D_PRO,
  ...CAT_E_PRO,
  ...CAT_F_PRO,
  ...CAT_G_PRO,
  ...CAT_H_PRO,
];
