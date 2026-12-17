import { createDevice, generateId } from '../models/deviceFactory';
import type {
  LabCheckDetail,
  LabValidationReport,
  LanguageCode,
} from '../types/academy';
import type {
  NetworkConnection,
  NetworkDevice,
  TopologyState,
} from '../types/network';
import { isSameSubnet, isValidIPv4, isValidSubnetMask } from './ipUtils';
import { computeAllRoutingTables } from './routingEngine';
import { simulateDnsLookup, simulatePing } from './simulationEngine';

function linkDevices(
  src: NetworkDevice,
  srcIfName: string,
  dst: NetworkDevice,
  dstIfName: string,
  cableType: NetworkConnection['cableType'] = 'straight-through'
): NetworkConnection | null {
  const sIf = src.interfaces.find((i) => i.name === srcIfName) || src.interfaces[0];
  const dIf = dst.interfaces.find((i) => i.name === dstIfName) || dst.interfaces[0];
  if (!sIf || !dIf) return null;
  return {
    id: generateId('link'),
    sourceDeviceId: src.id,
    sourceInterfaceId: sIf.id,
    targetDeviceId: dst.id,
    targetInterfaceId: dIf.id,
    cableType,
  };
}

function getPrimaryIp(dev: NetworkDevice): { ip: string; mask: string } {
  const iface = dev.interfaces.find((i) => i.isL3 && i.adminUp && isValidIPv4(i.ipAddress));
  return {
    ip: iface?.ipAddress || '',
    mask: iface?.subnetMask || '255.255.255.0',
  };
}

function finalizeReport(
  checks: LabCheckDetail[],
  lang: LanguageCode
): LabValidationReport {
  const passedCount = checks.filter((c) => c.passed).length;
  const total = checks.length || 1;
  const scorePercent = Math.round((passedCount / total) * 100);
  const passed = checks.length > 0 && passedCount === checks.length;
  const summary = passed
    ? lang === 'si'
      ? `සියලුම Lab පරීක්ෂණ (${passedCount}/${total}) සාර්ථකව සම්පූර්ණ විය.`
      : `All ${passedCount}/${total} real-time topology checks passed!`
    : lang === 'si'
    ? `පරීක්ෂණ ${passedCount}/${total} සමත් විය. ඉතිරි දෝෂ නිරාකරණය කර නැවත පරීක්ෂා කරන්න.`
    : `${passedCount}/${total} checks passed. Resolve remaining items in Simulator and verify again.`;
  return { passed, scorePercent, checks, summary };
}

// ---------- Starter Topologies for Academy Interactive Labs ----------

export function buildLabTopology(labId: string): TopologyState {
  const devices: NetworkDevice[] = [];
  const connections: NetworkConnection[] = [];

  if (labId === 'lab-l1-lan-ping') {
    const sw = createDevice('switch-l2', 360, 140, devices);
    sw.name = 'SW-Academy';
    devices.push(sw);
    const pc1 = createDevice('pc', 160, 290, devices);
    pc1.name = 'PC-1';
    pc1.interfaces[0].ipAddress = '192.168.10.10';
    pc1.interfaces[0].subnetMask = '255.255.255.0';
    devices.push(pc1);
    const pc2 = createDevice('pc', 560, 290, devices);
    pc2.name = 'PC-2';
    // Intentionally left unconfigured so student configures PC-2 and tests Ping
    pc2.interfaces[0].ipAddress = '';
    devices.push(pc2);
    const c1 = linkDevices(pc1, 'eth0', sw, 'Fa0/1');
    if (c1) connections.push(c1);
    return { devices, connections };
  }

  if (labId === 'lab-l2-server-port' || labId === 'lab-l7-dhcp-dns') {
    const sw = createDevice('switch-l2', 360, 180, devices);
    sw.name = 'SW-Services';
    devices.push(sw);

    const srv = createDevice('server', 360, 40, devices);
    srv.name = 'Net-Services-Srv';
    srv.interfaces[0].ipAddress = '192.168.20.10';
    srv.interfaces[0].subnetMask = '255.255.255.0';
    srv.defaultGateway = '192.168.20.1';
    if (srv.serverServices) {
      srv.serverServices.dhcp.enabled = false; // Student enables DHCP & DNS
      srv.serverServices.dns.enabled = true;
      srv.serverServices.dns.records = [
        { id: generateId('dns'), domain: 'academy.prasatek.local', type: 'A', value: '192.168.20.10' },
      ];
      srv.serverServices.http.enabled = true;
    }
    devices.push(srv);

    const pc1 = createDevice('pc', 180, 320, devices);
    pc1.name = 'Client-PC';
    pc1.interfaces[0].ipAddress = '192.168.20.50';
    pc1.interfaces[0].subnetMask = '255.255.255.0';
    pc1.dnsServer = ''; // Student sets DNS to 192.168.20.10
    devices.push(pc1);

    const c1 = linkDevices(srv, 'eth0', sw, 'Fa0/1');
    const c2 = linkDevices(pc1, 'eth0', sw, 'Fa0/2');
    if (c1) connections.push(c1);
    if (c2) connections.push(c2);
    return { devices, connections };
  }

  if (labId === 'lab-l3-ip-gateway') {
    const r1 = createDevice('router', 360, 80, devices);
    r1.name = 'R1-Gateway';
    r1.interfaces[0].ipAddress = '192.168.1.1';
    r1.interfaces[0].subnetMask = '255.255.255.0';
    r1.interfaces[1].ipAddress = '10.10.10.1';
    r1.interfaces[1].subnetMask = '255.255.255.0';
    devices.push(r1);

    const pc = createDevice('pc', 180, 260, devices);
    pc.name = 'LAN-Host';
    pc.interfaces[0].ipAddress = '192.168.1.25';
    pc.interfaces[0].subnetMask = '255.255.255.0';
    pc.defaultGateway = ''; // Student must set 192.168.1.1
    devices.push(pc);

    const srv = createDevice('server', 540, 260, devices);
    srv.name = 'Remote-Server';
    srv.interfaces[0].ipAddress = '10.10.10.50';
    srv.interfaces[0].subnetMask = '255.255.255.0';
    srv.defaultGateway = '10.10.10.1';
    devices.push(srv);

    const c1 = linkDevices(pc, 'eth0', r1, 'Gig0/0', 'crossover');
    const c2 = linkDevices(r1, 'Gig0/1', srv, 'eth0', 'crossover');
    if (c1) connections.push(c1);
    if (c2) connections.push(c2);
    return { devices, connections };
  }

  if (labId === 'lab-l4-subnetting') {
    const sw = createDevice('switch-l2', 360, 140, devices);
    sw.name = 'SW-Subnet26';
    devices.push(sw);

    const pcA = createDevice('pc', 180, 290, devices);
    pcA.name = 'HR-PC1';
    pcA.interfaces[0].ipAddress = '192.168.50.10';
    pcA.interfaces[0].subnetMask = '255.255.255.192'; // /26 (1..62)
    devices.push(pcA);

    const pcB = createDevice('pc', 540, 290, devices);
    pcB.name = 'HR-PC2';
    // Misconfigured out of /26 range (.80 belongs to second /26 subnet)
    pcB.interfaces[0].ipAddress = '192.168.50.80';
    pcB.interfaces[0].subnetMask = '255.255.255.192';
    devices.push(pcB);

    const c1 = linkDevices(pcA, 'eth0', sw, 'Fa0/1');
    const c2 = linkDevices(pcB, 'eth0', sw, 'Fa0/2');
    if (c1) connections.push(c1);
    if (c2) connections.push(c2);
    return { devices, connections };
  }

  if (labId === 'lab-l5-vlan') {
    const sw = createDevice('switch-l2', 360, 130, devices);
    sw.name = 'SW-Core-VLAN';
    sw.vlans = [
      { id: 1, name: 'default' },
      { id: 10, name: 'Engineering' },
      { id: 20, name: 'Sales' },
    ];
    sw.interfaces[0].accessVlan = 10;
    sw.interfaces[1].accessVlan = 20; // Mismatch by default; student aligns both to VLAN 10
    devices.push(sw);

    const pc1 = createDevice('pc', 170, 290, devices);
    pc1.name = 'Eng-1';
    pc1.interfaces[0].ipAddress = '172.16.10.11';
    pc1.interfaces[0].subnetMask = '255.255.255.0';
    devices.push(pc1);

    const pc2 = createDevice('pc', 550, 290, devices);
    pc2.name = 'Eng-2';
    pc2.interfaces[0].ipAddress = '172.16.10.12';
    pc2.interfaces[0].subnetMask = '255.255.255.0';
    devices.push(pc2);

    const c1 = linkDevices(pc1, 'eth0', sw, 'Fa0/1');
    const c2 = linkDevices(pc2, 'eth0', sw, 'Fa0/2');
    if (c1) connections.push(c1);
    if (c2) connections.push(c2);
    return { devices, connections };
  }

  if (labId === 'lab-l6-static-routing') {
    const r1 = createDevice('router', 220, 140, devices);
    r1.name = 'R1';
    r1.interfaces[0].ipAddress = '192.168.1.1';
    r1.interfaces[0].subnetMask = '255.255.255.0';
    r1.interfaces[1].ipAddress = '10.0.0.1';
    r1.interfaces[1].subnetMask = '255.255.255.252';
    r1.staticRoutes = []; // Missing static route to 192.168.2.0/24!
    devices.push(r1);

    const r2 = createDevice('router', 520, 140, devices);
    r2.name = 'R2';
    r2.interfaces[0].ipAddress = '192.168.2.1';
    r2.interfaces[0].subnetMask = '255.255.255.0';
    r2.interfaces[1].ipAddress = '10.0.0.2';
    r2.interfaces[1].subnetMask = '255.255.255.252';
    r2.staticRoutes = [
      {
        id: generateId('rt'),
        destination: '192.168.1.0',
        subnetMask: '255.255.255.0',
        nextHop: '10.0.0.1',
        metric: 1,
        protocol: 'static',
      },
    ];
    devices.push(r2);

    const pc1 = createDevice('pc', 120, 310, devices);
    pc1.name = 'HQ-PC';
    pc1.interfaces[0].ipAddress = '192.168.1.10';
    pc1.interfaces[0].subnetMask = '255.255.255.0';
    pc1.defaultGateway = '192.168.1.1';
    devices.push(pc1);

    const pc2 = createDevice('pc', 620, 310, devices);
    pc2.name = 'Branch-PC';
    pc2.interfaces[0].ipAddress = '192.168.2.10';
    pc2.interfaces[0].subnetMask = '255.255.255.0';
    pc2.defaultGateway = '192.168.2.1';
    devices.push(pc2);

    const c1 = linkDevices(pc1, 'eth0', r1, 'Gig0/0', 'crossover');
    const c2 = linkDevices(r1, 'Gig0/1', r2, 'Gig0/1', 'crossover');
    const c3 = linkDevices(r2, 'Gig0/0', pc2, 'eth0', 'crossover');
    if (c1) connections.push(c1);
    if (c2) connections.push(c2);
    if (c3) connections.push(c3);
    return { devices, connections };
  }

  if (labId === 'lab-l8-wireless') {
    const ap = createDevice('access-point', 360, 110, devices);
    ap.name = 'Corp-AP1';
    ap.wirelessConfig = {
      enabled: true,
      ssid: 'PrasaTek-Guest',
      security: 'open', // Student secures with WPA2
      passphrase: '',
      channel: 6,
    };
    devices.push(ap);

    const laptop = createDevice('laptop', 200, 290, devices);
    laptop.name = 'Student-Laptop';
    const wlan = laptop.interfaces.find((i) => i.medium === 'wireless') || laptop.interfaces[0];
    wlan.ipAddress = '192.168.30.15';
    wlan.subnetMask = '255.255.255.0';
    laptop.wirelessClient = {
      ssid: 'Wrong-SSID',
      passphrase: '',
    };
    devices.push(laptop);

    const srv = createDevice('server', 520, 290, devices);
    srv.name = 'Portal-Srv';
    srv.interfaces[0].ipAddress = '192.168.30.5';
    srv.interfaces[0].subnetMask = '255.255.255.0';
    devices.push(srv);

    const sw = createDevice('switch-l2', 440, 200, devices);
    sw.name = 'SW-WLAN';
    devices.push(sw);

    const c1 = linkDevices(ap, 'Eth0', sw, 'Fa0/1');
    const c2 = linkDevices(srv, 'eth0', sw, 'Fa0/2');
    const c3 = linkDevices(laptop, 'wlan0', ap, 'Radio0', 'wireless');
    if (c1) connections.push(c1);
    if (c2) connections.push(c2);
    if (c3) connections.push(c3);
    return { devices, connections };
  }

  if (labId === 'lab-l9-firewall-acl') {
    const fw = createDevice('firewall', 360, 140, devices);
    fw.name = 'Perimeter-FW';
    fw.interfaces[0].ipAddress = '203.0.113.1'; // Outside
    fw.interfaces[0].subnetMask = '255.255.255.0';
    fw.interfaces[1].ipAddress = '192.168.100.1'; // Inside
    fw.interfaces[1].subnetMask = '255.255.255.0';
    fw.acls = []; // Student adds ACL deny ICMP from 203.0.113.0/24 or permit policy
    devices.push(fw);

    const ext = createDevice('pc', 140, 140, devices);
    ext.name = 'External-Host';
    ext.interfaces[0].ipAddress = '203.0.113.50';
    ext.interfaces[0].subnetMask = '255.255.255.0';
    ext.defaultGateway = '203.0.113.1';
    devices.push(ext);

    const inside = createDevice('server', 580, 140, devices);
    inside.name = 'Finance-DB';
    inside.interfaces[0].ipAddress = '192.168.100.20';
    inside.interfaces[0].subnetMask = '255.255.255.0';
    inside.defaultGateway = '192.168.100.1';
    devices.push(inside);

    const c1 = linkDevices(ext, 'eth0', fw, 'Outside', 'crossover');
    const c2 = linkDevices(fw, 'Inside', inside, 'eth0', 'crossover');
    if (c1) connections.push(c1);
    if (c2) connections.push(c2);
    return { devices, connections };
  }

  // lab-l10-enterprise: Full Campus Mini-Design (Core L3 + Switch + Router + Server + PCs)
  const core = createDevice('router', 360, 80, devices);
  core.name = 'Core-R1';
  core.routingProtocol = 'ospf';
  core.interfaces[0].ipAddress = '10.10.1.1';
  core.interfaces[0].subnetMask = '255.255.255.0';
  core.interfaces[1].ipAddress = '10.20.1.1';
  core.interfaces[1].subnetMask = '255.255.255.0';
  devices.push(core);

  const sw1 = createDevice('switch-l2', 200, 210, devices);
  sw1.name = 'Access-SW1';
  devices.push(sw1);

  const sw2 = createDevice('switch-l2', 520, 210, devices);
  sw2.name = 'DataCenter-SW2';
  devices.push(sw2);

  const pc = createDevice('pc', 140, 340, devices);
  pc.name = 'Staff-WS1';
  pc.interfaces[0].ipAddress = '10.10.1.10';
  pc.interfaces[0].subnetMask = '255.255.255.0';
  pc.defaultGateway = '10.10.1.1';
  pc.dnsServer = ''; // Student sets DNS 10.20.1.10
  devices.push(pc);

  const srv = createDevice('server', 580, 340, devices);
  srv.name = 'Campus-DC1';
  srv.interfaces[0].ipAddress = '10.20.1.10';
  srv.interfaces[0].subnetMask = '255.255.255.0';
  srv.defaultGateway = '10.20.1.1';
  if (srv.serverServices) {
    srv.serverServices.dns.enabled = true;
    srv.serverServices.dns.records = [
      { id: generateId('dns'), domain: 'intranet.prasatek.com', type: 'A', value: '10.20.1.10' },
    ];
  }
  devices.push(srv);

  const c1 = linkDevices(core, 'Gig0/0', sw1, 'Gig0/1');
  const c2 = linkDevices(core, 'Gig0/1', sw2, 'Gig0/1');
  const c3 = linkDevices(pc, 'eth0', sw1, 'Fa0/1');
  const c4 = linkDevices(srv, 'eth0', sw2, 'Fa0/1');
  if (c1) connections.push(c1);
  if (c2) connections.push(c2);
  if (c3) connections.push(c3);
  if (c4) connections.push(c4);

  return { devices, connections };
}

// ---------- Real Topology Validation Engine ----------

export function validateLabTopology(
  validatorId: string,
  topology: TopologyState,
  lang: LanguageCode = 'en'
): LabValidationReport {
  const { devices, connections } = topology;
  const checks: LabCheckDetail[] = [];

  if (validatorId === 'val-l1-lan-ping') {
    const endHosts = devices.filter(
      (d) => d.category === 'end-devices' && d.powerOn
    );
    const hasSwitch = devices.some((d) => d.type === 'switch-l2' || d.type === 'switch-l3');
    checks.push({
      id: 'switch-present',
      label:
        lang === 'si'
          ? 'Layer 2 Switch එකක් තිබීම'
          : 'Topology contains at least one Switch',
      passed: hasSwitch,
    });

    const configuredHosts = endHosts.filter((h) => {
      const { ip, mask } = getPrimaryIp(h);
      return isValidIPv4(ip) && isValidSubnetMask(mask);
    });
    checks.push({
      id: 'two-ips',
      label:
        lang === 'si'
          ? 'අවම වශයෙන් උපාංග 2කට වලංගු IP ලිපින යොදා තිබීම'
          : 'At least 2 powered-on end devices have valid IPv4 addresses',
      passed: configuredHosts.length >= 2,
      actual: `${configuredHosts.length} configured`,
    });

    let pingPass = false;
    if (configuredHosts.length >= 2) {
      const src = configuredHosts[0];
      const dstIp = getPrimaryIp(configuredHosts[1]).ip;
      const res = simulatePing(src.id, dstIp, devices, connections);
      pingPass = res.success;
      checks.push({
        id: 'icmp-ping',
        label:
          lang === 'si'
            ? `${src.name} සිට ${dstIp} වෙත සාර්ථක Ping පරීක්ෂාව`
            : `Simulated ICMP Ping succeeds from ${src.name} to ${dstIp}`,
        passed: pingPass,
        actual: res.success ? `${res.rttMs} ms` : res.errorReason,
      });
    } else {
      checks.push({
        id: 'icmp-ping',
        label:
          lang === 'si'
            ? 'End devices අතර සාර්ථක Ping සම්බන්ධතාවය'
            : 'End-to-end simulated ICMP Ping passes',
        passed: false,
        actual: 'Requires 2 configured hosts',
      });
    }
    return finalizeReport(checks, lang);
  }

  if (validatorId === 'val-l2-services-dns' || validatorId === 'val-l7-dhcp-dns') {
    const srv = devices.find((d) => d.type === 'server');
    const pc = devices.find((d) => d.category === 'end-devices' && d.type !== 'server');
    const srvIp = srv ? getPrimaryIp(srv).ip : '';

    checks.push({
      id: 'server-dhcp-dns',
      label:
        lang === 'si'
          ? 'Server හි DHCP සහ DNS සේවා සක්‍රිය කර තිබීම'
          : 'Server has both DNS and DHCP services enabled',
      passed: Boolean(
        srv?.serverServices?.dns.enabled && srv?.serverServices?.dhcp.enabled
      ),
    });

    checks.push({
      id: 'client-dns-ptr',
      label:
        lang === 'si'
          ? 'Client උපාංගයේ DNS Server ලිපිනය නිවැරදිව යොදා තිබීම'
          : 'Client DNS server IP points to the active Server IP',
      passed: Boolean(pc && srvIp && pc.dnsServer === srvIp),
      actual: pc?.dnsServer || 'Unset',
    });

    const domain = srv?.serverServices?.dns.records[0]?.domain || 'academy.prasatek.local';
    const dnsRes =
      pc && srvIp
        ? simulateDnsLookup(pc.id, domain, devices, connections)
        : { success: false, resolvedIp: undefined, traceLines: ['Missing client or server'] };
    checks.push({
      id: 'dns-resolve',
      label:
        lang === 'si'
          ? `"${domain}" සඳහා සැබෑ DNS Resolution සාර්ථක වීම`
          : `Live DNS lookup resolves "${domain}" via UDP/53`,
      passed: dnsRes.success,
      actual: dnsRes.resolvedIp || 'Failed',
    });
    return finalizeReport(checks, lang);
  }

  if (validatorId === 'val-l3-ip-gateway') {
    const router = devices.find((d) => d.type === 'router' || d.type === 'switch-l3');
    const pc = devices.find((d) => d.type === 'pc' || d.type === 'laptop');
    const srv = devices.find((d) => d.type === 'server');

    const pcGwValid = Boolean(pc && isValidIPv4(pc.defaultGateway));
    checks.push({
      id: 'pc-gateway',
      label:
        lang === 'si'
          ? 'LAN Host හි Default Gateway නිවැරදිව සකසා තිබීම'
          : 'LAN Host has valid Default Gateway configured',
      passed: pcGwValid,
      actual: pc?.defaultGateway || 'None',
    });

    const sameGwSubnet = Boolean(
      pc &&
        router &&
        pcGwValid &&
        router.interfaces.some(
          (i) =>
            i.isL3 &&
            isValidIPv4(i.ipAddress) &&
            isSameSubnet(pc.defaultGateway, i.subnetMask || '255.255.255.0', i.ipAddress) &&
            i.ipAddress === pc.defaultGateway
        )
    );
    checks.push({
      id: 'gw-match',
      label:
        lang === 'si'
          ? 'Gateway IP ලිපිනය Router අතුරුමුහුණත සමඟ ගැලපීම'
          : 'Default Gateway matches directly connected Router interface IP',
      passed: sameGwSubnet,
    });

    const srvIp = srv ? getPrimaryIp(srv).ip : '';
    const ping =
      pc && srvIp ? simulatePing(pc.id, srvIp, devices, connections) : null;
    checks.push({
      id: 'cross-subnet-ping',
      label:
        lang === 'si'
          ? 'වෙනස් Subnet දෙක අතර Router හරහා Ping සාර්ථක වීම'
          : 'Cross-subnet ICMP Ping succeeds through Router',
      passed: Boolean(ping?.success),
      actual: ping?.success ? `${ping.rttMs} ms` : ping?.errorReason || 'No target',
    });
    return finalizeReport(checks, lang);
  }

  if (validatorId === 'val-l4-subnetting') {
    const hosts = devices.filter((d) => d.category === 'end-devices' && d.powerOn);
    const h1 = hosts[0];
    const h2 = hosts[1];
    const ip1 = h1 ? getPrimaryIp(h1) : { ip: '', mask: '' };
    const ip2 = h2 ? getPrimaryIp(h2) : { ip: '', mask: '' };

    const isSlash26 = ip1.mask === '255.255.255.192' && ip2.mask === '255.255.255.192';
    checks.push({
      id: 'mask-26',
      label:
        lang === 'si'
          ? 'උපාංග දෙකේම /26 (255.255.255.192) Subnet Mask භාවිතා කිරීම'
          : 'Both hosts use /26 subnet mask (255.255.255.192)',
      passed: isSlash26,
      actual: `${ip1.mask} / ${ip2.mask}`,
    });

    const sameSub =
      Boolean(h1 && h2) &&
      isValidIPv4(ip1.ip) &&
      isValidIPv4(ip2.ip) &&
      isSameSubnet(ip1.ip, '255.255.255.192', ip2.ip);
    checks.push({
      id: 'same-26-net',
      label:
        lang === 'si'
          ? 'උපාංග දෙකම එකම /26 Subnet පරාසය තුළ පැවතීම'
          : 'Both host IPs belong to the exact same /26 network block',
      passed: sameSub,
      actual: `${ip1.ip} & ${ip2.ip}`,
    });

    const ping = h1 && ip2.ip ? simulatePing(h1.id, ip2.ip, devices, connections) : null;
    checks.push({
      id: 'subnet-ping',
      label:
        lang === 'si'
          ? 'නිවැරදි Subnetting පසු Ping සම්බන්ධතාවය සාර්ථක වීම'
          : 'Simulated Ping succeeds after fixing subnet mismatch',
      passed: Boolean(ping?.success),
      actual: ping?.success ? `${ping.rttMs} ms` : ping?.errorReason,
    });
    return finalizeReport(checks, lang);
  }

  if (validatorId === 'val-l5-vlan') {
    const sw = devices.find((d) => d.type === 'switch-l2' || d.type === 'switch-l3');
    const hosts = devices.filter((d) => d.category === 'end-devices' && d.powerOn);
    const h1 = hosts[0];
    const h2 = hosts[1];

    const swConns = connections.filter(
      (c) => c.sourceDeviceId === sw?.id || c.targetDeviceId === sw?.id
    );
    const activeVlans = swConns
      .map((c) => {
        const portId = c.sourceDeviceId === sw?.id ? c.sourceInterfaceId : c.targetInterfaceId;
        return sw?.interfaces.find((i) => i.id === portId)?.accessVlan || 1;
      });
    const bothInVlan10 = activeVlans.length >= 2 && activeVlans.every((v) => v === 10);

    checks.push({
      id: 'vlan-10-ports',
      label:
        lang === 'si'
          ? 'Switch port දෙකම VLAN 10 සඳහා Access ලෙස සැකසීම'
          : 'Both host switch ports are assigned to Access VLAN 10',
      passed: bothInVlan10,
      actual: `Ports VLANs: ${activeVlans.join(', ') || 'None'}`,
    });

    const dstIp = h2 ? getPrimaryIp(h2).ip : '';
    const ping = h1 && dstIp ? simulatePing(h1.id, dstIp, devices, connections) : null;
    checks.push({
      id: 'vlan-ping',
      label:
        lang === 'si'
          ? 'එකම VLAN 10 තුළ පවතින උපාංග අතර Ping සාර්ථක වීම'
          : 'End-to-end Ping succeeds inside VLAN 10',
      passed: Boolean(ping?.success),
      actual: ping?.success ? `${ping.rttMs} ms` : ping?.errorReason,
    });
    return finalizeReport(checks, lang);
  }

  if (validatorId === 'val-l6-static-routing') {
    const r1 = devices.find((d) => d.name.includes('R1')) || devices.find((d) => d.type === 'router');
    const tables = computeAllRoutingTables(devices, connections);
    const r1Routes = r1 ? tables.get(r1.id) || [] : [];
    const hasRouteToRemote = r1Routes.some(
      (r) => r.destination === '192.168.2.0' || r.destination === '0.0.0.0'
    );

    checks.push({
      id: 'r1-static-route',
      label:
        lang === 'si'
          ? 'R1 හි 192.168.2.0/24 ජාලය සඳහා Static හෝ Dynamic Route පැවතීම'
          : 'R1 routing table contains path to 192.168.2.0/24',
      passed: hasRouteToRemote,
    });

    const hq = devices.find((d) => d.name.includes('HQ')) || devices.find((d) => d.type === 'pc');
    const branch =
      devices.find((d) => d.name.includes('Branch')) ||
      devices.filter((d) => d.category === 'end-devices')[1];
    const branchIp = branch ? getPrimaryIp(branch).ip : '192.168.2.10';
    const ping = hq ? simulatePing(hq.id, branchIp, devices, connections) : null;

    checks.push({
      id: 'multi-router-ping',
      label:
        lang === 'si'
          ? 'HQ-PC සිට Branch-PC (192.168.2.10) වෙත දෙපස Router හරහා Ping සාර්ථක වීම'
          : `Multi-hop Ping succeeds from ${hq?.name || 'HQ-PC'} to ${branchIp}`,
      passed: Boolean(ping?.success),
      actual: ping?.success ? `${ping.rttMs} ms (${ping.hops.length} hops)` : ping?.errorReason,
    });
    return finalizeReport(checks, lang);
  }

  if (validatorId === 'val-l8-wireless') {
    const ap = devices.find((d) => d.type === 'access-point' || d.type === 'wireless-router');
    const laptop = devices.find((d) => d.type === 'laptop' || d.type === 'tablet' || d.type === 'smartphone');
    const srv = devices.find((d) => d.type === 'server');

    const wpa2Configured = Boolean(
      ap?.wirelessConfig?.enabled &&
        ap.wirelessConfig.security === 'wpa2' &&
        (ap.wirelessConfig.passphrase || '').length >= 8
    );
    checks.push({
      id: 'ap-wpa2',
      label:
        lang === 'si'
          ? 'Access Point හි WPA2 ආරක්ෂණය (අක්ෂර 8+ මුරපදයක්) සක්‍රිය කිරීම'
          : 'Access Point uses WPA2 security with 8+ character passphrase',
      passed: wpa2Configured,
      actual: ap?.wirelessConfig?.security || 'none',
    });

    const clientMatched = Boolean(
      ap?.wirelessConfig?.ssid &&
        laptop?.wirelessClient?.ssid === ap.wirelessConfig.ssid &&
        laptop?.wirelessClient?.passphrase === ap.wirelessConfig.passphrase
    );
    checks.push({
      id: 'client-ssid-match',
      label:
        lang === 'si'
          ? 'Laptop හි SSID සහ WPA2 මුරපදය Access Point සමඟ ගැලපීම'
          : 'Wireless client SSID & passphrase match the Access Point',
      passed: clientMatched,
      actual: laptop?.wirelessClient?.ssid || 'Unmatched',
    });

    const srvIp = srv ? getPrimaryIp(srv).ip : '';
    const ping = laptop && srvIp ? simulatePing(laptop.id, srvIp, devices, connections) : null;
    checks.push({
      id: 'wlan-ping',
      label:
        lang === 'si'
          ? 'රැහැන් රහිත සම්බන්ධතාවය හරහා Portal Server වෙත Ping සාර්ථක වීම'
          : 'Wireless client successfully pings Portal Server across AP',
      passed: Boolean(ping?.success),
      actual: ping?.success ? `${ping.rttMs} ms` : ping?.errorReason,
    });
    return finalizeReport(checks, lang);
  }

  if (validatorId === 'val-l9-firewall-acl') {
    const fw = devices.find((d) => d.type === 'firewall');
    const ext = devices.find((d) => d.name.includes('External')) || devices.find((d) => d.type === 'pc');
    const inside = devices.find((d) => d.type === 'server');

    const hasDenyRule = Boolean(
      fw?.acls && fw.acls.some((rule) => rule.action === 'deny' && (rule.protocol === 'icmp' || rule.protocol === 'ip'))
    );
    checks.push({
      id: 'acl-rule-present',
      label:
        lang === 'si'
          ? 'Firewall හි බාහිර ICMP/IP ගමනාගමනය අවහිර කරන ACL නීතියක් එක් කිරීම'
          : 'Firewall has an ACL Deny rule filtering external ICMP/IP traffic',
      passed: hasDenyRule,
      actual: `${fw?.acls?.length || 0} ACL rules`,
    });

    const insideIp = inside ? getPrimaryIp(inside).ip : '';
    const blockedPing = ext && insideIp ? simulatePing(ext.id, insideIp, devices, connections) : null;
    checks.push({
      id: 'acl-enforced',
      label:
        lang === 'si'
          ? 'External-Host සිට Finance-DB වෙත Ping පරීක්ෂාව Firewall මගින් අවහිර වීම'
          : 'External ping to Finance-DB is actively blocked by Firewall ACL',
      passed: Boolean(blockedPing && !blockedPing.success && hasDenyRule),
      actual: blockedPing?.errorReason || (blockedPing?.success ? 'Allowed (Unsecured!)' : 'Blocked'),
    });
    return finalizeReport(checks, lang);
  }

  // val-l10-enterprise
  const pc = devices.find((d) => d.type === 'pc' || d.type === 'laptop');
  const srv = devices.find((d) => d.type === 'server');
  const srvIp = srv ? getPrimaryIp(srv).ip : '10.20.1.10';

  checks.push({
    id: 'ent-dns-cfg',
    label:
      lang === 'si'
        ? 'Staff-WS1 හි DNS Server IP ලිපිනය Campus-DC1 වෙත යොමු කර තිබීම'
        : 'Staff-WS1 DNS points to Campus-DC1',
    passed: Boolean(pc && srvIp && pc.dnsServer === srvIp),
    actual: pc?.dnsServer || 'Unset',
  });

  const ping = pc && srvIp ? simulatePing(pc.id, srvIp, devices, connections) : null;
  checks.push({
    id: 'ent-ping',
    label:
      lang === 'si'
        ? 'Access Layer සිට Core Router හරහා Data Center Server වෙත Ping සාර්ථක වීම'
        : 'End-to-end Enterprise Ping passes across Access & Core layers',
    passed: Boolean(ping?.success),
    actual: ping?.success ? `${ping.rttMs} ms` : ping?.errorReason,
  });

  const domain = srv?.serverServices?.dns.records[0]?.domain || 'intranet.prasatek.com';
  const dns = pc ? simulateDnsLookup(pc.id, domain, devices, connections) : null;
  checks.push({
    id: 'ent-dns-lookup',
    label:
      lang === 'si'
        ? `Enterprise DNS නාමය "${domain}" සාර්ථකව විසඳීම`
        : `Enterprise DNS resolves "${domain}" accurately`,
    passed: Boolean(dns?.success),
    actual: dns?.resolvedIp || 'Failed',
  });

  return finalizeReport(checks, lang);
}
