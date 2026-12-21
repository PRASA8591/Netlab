import type { BilingualText } from '../types/academy';
import type { NetworkDevice, TopologyState } from '../types/network';
import { isSameSubnet, isValidIPv4, isValidSubnetMask } from './ipUtils';
import { evaluateAcls, evaluateConnectionStatus, simulatePing } from './simulationEngine';
import { computeStpTopology } from './stpEngine';
import { evaluateNetworkSwitchPoe } from './switchPortEngine';

export type DiagnosticSeverity = 'critical' | 'warning' | 'info';

export interface DiagnosticFinding {
  id: string;
  layer: string;
  severity: DiagnosticSeverity;
  deviceId?: string;
  deviceName?: string;
  whatFailed: BilingualText;
  whereFailed: string;
  rootCause: BilingualText;
  howToVerify: BilingualText;
  correctiveAction: BilingualText;
  howToTestAgain: BilingualText;
}

export interface PairCheckStep {
  number: number;
  label: BilingualText;
  status: 'pass' | 'fail' | 'warn' | 'skipped';
  detail: BilingualText;
}

export interface NetworkPairDiagnosis {
  sourceDevice: NetworkDevice;
  targetDevice: NetworkDevice;
  reachable: boolean;
  steps: PairCheckStep[];
  summary: BilingualText;
  rootCause?: BilingualText;
  suggestedFix?: BilingualText;
  howToTestAgain: BilingualText;
}

export interface NetworkDiagnosisReport {
  timestamp: string;
  totalDevices: number;
  totalConnections: number;
  healthyLinks: number;
  findings: DiagnosticFinding[];
  status: 'healthy' | 'warning' | 'critical';
  simulatedNotice: BilingualText;
}

function firstValidL3Iface(d: NetworkDevice) {
  return d.interfaces.find((i) => i.isL3 && i.ipAddress && isValidIPv4(i.ipAddress));
}

function isEndOrL3(d: NetworkDevice): boolean {
  return (
    d.type !== 'switch-l2' &&
    d.type !== 'hub' &&
    d.type !== 'bridge' &&
    d.type !== 'repeater' &&
    d.type !== 'access-point'
  );
}

/**
 * Performs a 10-layer live diagnostic audit across the real simulator topology state.
 */
export function diagnoseNetworkTopology(topology: TopologyState): NetworkDiagnosisReport {
  const { devices, connections } = topology;
  const stp = computeStpTopology(devices, connections);
  const findings: DiagnosticFinding[] = [];
  let healthyLinks = 0;

  // 1. Powered-off devices
  for (const d of devices) {
    if (!d.powerOn) {
      findings.push({
        id: `pwr-${d.id}`,
        layer: 'L1 · Power',
        severity: 'warning',
        deviceId: d.id,
        deviceName: d.name,
        whatFailed: {
          en: `${d.name} is powered off`,
          si: `${d.name} උපාංගය අක්‍රිය කර ඇත (Power Off)`,
        },
        whereFailed: d.name,
        rootCause: {
          en: 'Device power switch is turned OFF, so all interfaces remain offline.',
          si: 'උපාංගයේ බල ස්විචය OFF කර ඇති බැවින් සියලුම Port අක්‍රිය වී ඇත.',
        },
        howToVerify: {
          en: `Open ${d.name} Properties and inspect the Power state indicator.`,
          si: `${d.name} හි Properties විවෘත කර Power තත්ත්වය පරීක්ෂා කරන්න.`,
        },
        correctiveAction: {
          en: `Turn Power ON for ${d.name}.`,
          si: `${d.name} සඳහා Power ON කරන්න.`,
        },
        howToTestAgain: {
          en: 'Verify attached cables turn green/UP and re-run Ping.',
          si: 'සම්බන්ධ කේබල් කොළ/UP වන බව පරීක්ෂා කර නැවත Ping කරන්න.',
        },
      });
    }
  }

  // 2. Physical links, port admin shutdown & STP blocks
  for (const c of connections) {
    const src = devices.find((d) => d.id === c.sourceDeviceId);
    const dst = devices.find((d) => d.id === c.targetDeviceId);
    const si = src?.interfaces.find((i) => i.id === c.sourceInterfaceId);
    const ti = dst?.interfaces.find((i) => i.id === c.targetInterfaceId);
    const status = evaluateConnectionStatus(c, devices, stp);

    if (status.isUp) {
      healthyLinks += 1;
      // Warn if console cable is used for data link
      if (c.cableType === 'console') {
        findings.push({
          id: `cable-console-${c.id}`,
          layer: 'L1 · Cable Type',
          severity: 'info',
          deviceId: src?.id,
          deviceName: src?.name,
          whatFailed: {
            en: 'Console cable does not carry IP traffic',
            si: 'Console කේබලය මඟින් IP දත්ත ගමන් නොකරයි',
          },
          whereFailed: `${src?.name || '?'} (${si?.name || '?'}) ↔ ${dst?.name || '?'} (${ti?.name || '?'})`,
          rootCause: {
            en: 'RS-232 console links are for management CLI access only.',
            si: 'Console සබැඳි CLI කළමනාකරණය සඳහා පමණක් භාවිතා වේ.',
          },
          howToVerify: {
            en: 'Check cable type badge on the link.',
            si: 'සබැඳියේ කේබල් වර්ගය පරීක්ෂා කරන්න.',
          },
          correctiveAction: {
            en: 'Replace with Straight-Through, Crossover, or Fiber cable if IP communication is intended.',
            si: 'IP සන්නිවේදනය අවශ්‍ය නම් Ethernet හෝ Fiber කේබලයක් භාවිතා කරන්න.',
          },
          howToTestAgain: {
            en: 'Re-run Diagnostics or Ping between devices.',
            si: 'නැවත දෝෂ පරීක්ෂාව හෝ Ping ක්‍රියාත්මක කරන්න.',
          },
        });
      }
      continue;
    }

    if (status.stpBlocked) {
      findings.push({
        id: `stp-${c.id}`,
        layer: 'L2 · STP',
        severity: 'info',
        deviceId: src?.id,
        deviceName: src?.name,
        whatFailed: {
          en: 'Link blocked by Spanning Tree Protocol (loop prevention)',
          si: 'Spanning Tree (STP) මඟින් ලූප් වැළැක්වීම සඳහා සබැඳිය අවහිර කර ඇත',
        },
        whereFailed: `${src?.name || '?'} (${si?.name || '?'}) ↔ ${dst?.name || '?'} (${ti?.name || '?'})`,
        rootCause: {
          en: 'Redundant switch loop detected; STP intentionally placed this port in Blocking state.',
          si: 'අතිරික්ත Switch ලූපයක් හඳුනාගත් නිසා STP මෙම Port එක Blocking තත්ත්වයේ තබා ඇත.',
        },
        howToVerify: {
          en: 'Check switch interface STP state in Properties or CLI `show spanning-tree`.',
          si: 'Properties හෝ CLI මඟින් STP තත්ත්වය බලන්න.',
        },
        correctiveAction: {
          en: 'No fix required unless you want a single direct path; remove the redundant link only if undesired.',
          si: 'අතිරික්ත සබැඳිය අනවශ්‍ය නම් පමණක් එය ඉවත් කරන්න.',
        },
        howToTestAgain: {
          en: 'Verify traffic flows via the alternate active forwarding link.',
          si: 'විකල්ප Forwarding සබැඳිය හරහා Ping ක්‍රියා කරන බව තහවුරු කරන්න.',
        },
      });
    } else {
      findings.push({
        id: `link-${c.id}`,
        layer: 'L1 · Port/Link',
        severity: 'critical',
        deviceId: src?.id,
        deviceName: src?.name,
        whatFailed: {
          en: `Link is DOWN between ${src?.name || '?'} and ${dst?.name || '?'}`,
          si: `${src?.name || '?'} සහ ${dst?.name || '?'} අතර සබැඳිය DOWN වී ඇත`,
        },
        whereFailed: `${src?.name || '?'} (${si?.name || '?'}) ↔ ${dst?.name || '?'} (${ti?.name || '?'})`,
        rootCause: {
          en: status.reason || 'An endpoint device is powered off or an interface is administratively shutdown.',
          si: status.reason || 'උපාංගයක් අක්‍රිය හෝ Interface එක Shutdown කර ඇත.',
        },
        howToVerify: {
          en: 'Check Power ON status and Interface Admin Up toggle on both ends.',
          si: 'දෙපසම Power ON සහ Interface Admin Up තත්ත්වය පරීක්ෂා කරන්න.',
        },
        correctiveAction: {
          en: 'Power on both devices and enable Admin Up (`no shutdown`) on both connected interfaces.',
          si: 'උපාංග දෙකම ON කර සම්බන්ධිත Port දෙකෙහි Admin Up සක්‍රිය කරන්න.',
        },
        howToTestAgain: {
          en: 'Confirm the link shows UP/Green, then re-run Ping.',
          si: 'සබැඳිය UP/කොළ වූ පසු නැවත Ping කරන්න.',
        },
      });
    }
  }

  // 3. Disconnected end devices
  for (const d of devices) {
    if (!isEndOrL3(d)) continue;
    const connected = connections.some(
      (c) => c.sourceDeviceId === d.id || c.targetDeviceId === d.id
    );
    if (!connected) {
      findings.push({
        id: `disc-${d.id}`,
        layer: 'L1 · Connectivity',
        severity: 'warning',
        deviceId: d.id,
        deviceName: d.name,
        whatFailed: {
          en: `${d.name} has no cable or wireless connection`,
          si: `${d.name} උපාංගය කිසිදු කේබලයකට හෝ Wi-Fi සබැඳියකට සම්බන්ධ නැත`,
        },
        whereFailed: d.name,
        rootCause: {
          en: 'Device is isolated on the canvas with zero attached links.',
          si: 'උපාංගයට කිසිදු සබැඳියක් සවි කර නොමැත.',
        },
        howToVerify: {
          en: `Inspect ${d.name} on the canvas for any attached cable line.`,
          si: `${d.name} වෙත සම්බන්ධ කේබලයක් ඇත්දැයි බලන්න.`,
        },
        correctiveAction: {
          en: `Use the Connect tool to wire ${d.name} to a Switch, Router, or Access Point.`,
          si: `Connect මෙවලම මඟින් ${d.name} Switch/Router/AP වෙත සම්බන්ධ කරන්න.`,
        },
        howToTestAgain: {
          en: 'Confirm the link turns UP and assign matching subnet IPv4.',
          si: 'සබැඳිය UP වූ පසු නිවැරදි IP සකසා පරීක්ෂා කරන්න.',
        },
      });
    }
  }

  // 4. Duplicate IPv4 conflicts
  const ipOwners = new Map<string, Array<{ device: NetworkDevice; ifaceName: string }>>();
  for (const d of devices) {
    if (!d.powerOn) continue;
    for (const iface of d.interfaces) {
      const ip = iface.ipAddress.trim();
      if (iface.isL3 && ip && isValidIPv4(ip)) {
        const list = ipOwners.get(ip) || [];
        list.push({ device: d, ifaceName: iface.name });
        ipOwners.set(ip, list);
      }
    }
  }
  ipOwners.forEach((owners, ip) => {
    if (owners.length > 1) {
      const label = owners.map((o) => `${o.device.name} (${o.ifaceName})`).join(', ');
      findings.push({
        id: `dup-${ip}`,
        layer: 'L3 · IPv4 Conflict',
        severity: 'critical',
        deviceId: owners[0].device.id,
        deviceName: owners[0].device.name,
        whatFailed: {
          en: `Duplicate IPv4 address detected: ${ip}`,
          si: `අනුපිටපත් IPv4 ලිපිනයක් හඳුනාගැණුනි: ${ip}`,
        },
        whereFailed: label,
        rootCause: {
          en: 'Multiple active interfaces share the exact same IPv4 address, causing ARP collisions and packet loss.',
          si: 'උපාංග කිහිපයක් එකම IPv4 ලිපිනය භාවිතා කරන බැවින් ARP ගැටුම් ඇතිවේ.',
        },
        howToVerify: {
          en: `Inspect IPv4 settings on: ${label}.`,
          si: `මෙම උපාංගවල IP සැකසුම් පරීක්ෂා කරන්න: ${label}.`,
        },
        correctiveAction: {
          en: `Assign a unique unused IPv4 address inside the same subnet to each device except one.`,
          si: `එක් උපාංගයක් පමණක් තබා අනෙක්වාට වෙනස් IPv4 ලිපිනයක් ලබා දෙන්න.`,
        },
        howToTestAgain: {
          en: 'Re-run Diagnostics to confirm zero duplicate IPs, then Ping both hosts.',
          si: 'නැවත දෝෂ පරීක්ෂාව සහ Ping ක්‍රියාත්මක කරන්න.',
        },
      });
    }
  });

  // 5. Invalid IP / Subnet Mask / Gateway mismatch
  for (const d of devices) {
    if (!d.powerOn || !isEndOrL3(d)) continue;
    for (const iface of d.interfaces) {
      if (!iface.isL3) continue;
      const ip = iface.ipAddress.trim();
      const mask = iface.subnetMask.trim();

      if (ip && !isValidIPv4(ip)) {
        findings.push({
          id: `badip-${d.id}-${iface.id}`,
          layer: 'L3 · IPv4 Format',
          severity: 'critical',
          deviceId: d.id,
          deviceName: d.name,
          whatFailed: {
            en: `Invalid IPv4 address "${ip}" on ${d.name}`,
            si: `${d.name} හි වැරදි IPv4 ලිපිනයක් "${ip}"`,
          },
          whereFailed: `${d.name} (${iface.name})`,
          rootCause: {
            en: 'Octets must be decimal values between 0 and 255 in dotted-quad format.',
            si: 'IPv4 ලිපිනය 0–255 අතර අගයන් 4කින් යුක්ත විය යුතුය.',
          },
          howToVerify: {
            en: `Open ${d.name} -> Configure -> Interfaces -> ${iface.name}.`,
            si: `${d.name} -> Configure -> Interfaces පරීක්ෂා කරන්න.`,
          },
          correctiveAction: {
            en: 'Enter a valid IPv4 address such as 192.168.1.10.',
            si: 'නිවැරදි IPv4 ලිපිනයක් ඇතුළත් කරන්න (උදා: 192.168.1.10).',
          },
          howToTestAgain: {
            en: 'Re-run Diagnostics and test Ping.',
            si: 'නැවත දෝෂ පරීක්ෂාව සහ Ping කරන්න.',
          },
        });
      }

      if (ip && isValidIPv4(ip) && !isValidSubnetMask(mask)) {
        findings.push({
          id: `badmask-${d.id}-${iface.id}`,
          layer: 'L3 · Subnet Mask',
          severity: 'critical',
          deviceId: d.id,
          deviceName: d.name,
          whatFailed: {
            en: `Invalid Subnet Mask "${mask || 'empty'}" on ${d.name}`,
            si: `${d.name} හි වැරදි Subnet Mask "${mask || 'හිස්'}"`,
          },
          whereFailed: `${d.name} (${iface.name})`,
          rootCause: {
            en: 'A non-contiguous or empty subnet mask prevents valid subnet boundary checks.',
            si: 'වැරදි හෝ හිස් Subnet Mask නිසා උපජාල ගණනය කළ නොහැක.',
          },
          howToVerify: {
            en: `Check Subnet Mask on ${d.name} (${iface.name}).`,
            si: `${d.name} (${iface.name}) හි Subnet Mask බලන්න.`,
          },
          correctiveAction: {
            en: 'Set a valid contiguous mask such as 255.255.255.0 (/24).',
            si: '255.255.255.0 වැනි නිවැරදි Mask එකක් ඇතුළත් කරන්න.',
          },
          howToTestAgain: {
            en: 'Verify Subnet Mask check passes and re-test Ping.',
            si: 'නැවත පරීක්ෂා කර Ping කරන්න.',
          },
        });
      }

      if (
        d.type !== 'router' &&
        d.type !== 'firewall' &&
        ip &&
        isValidIPv4(ip) &&
        isValidSubnetMask(mask) &&
        d.defaultGateway &&
        isValidIPv4(d.defaultGateway) &&
        !isSameSubnet(ip, mask, d.defaultGateway)
      ) {
        findings.push({
          id: `badgw-${d.id}`,
          layer: 'L3 · Gateway',
          severity: 'warning',
          deviceId: d.id,
          deviceName: d.name,
          whatFailed: {
            en: `Default Gateway ${d.defaultGateway} is outside ${d.name}'s subnet`,
            si: `${d.name} හි Default Gateway (${d.defaultGateway}) උපජාලයට අයත් නොවේ`,
          },
          whereFailed: `${d.name} (${ip}/${mask})`,
          rootCause: {
            en: 'A host can only forward off-subnet traffic to a gateway inside its own IP subnet.',
            si: 'Host එකකට වෙනත් උපජාලයකට දත්ත යැවීමට Gateway එක තමන්ගේම උපජාලයේ තිබිය යුතුය.',
          },
          howToVerify: {
            en: `Compare ${d.name} IP (${ip} / ${mask}) with Gateway (${d.defaultGateway}).`,
            si: `IP (${ip} / ${mask}) සහ Gateway (${d.defaultGateway}) සසඳන්න.`,
          },
          correctiveAction: {
            en: 'Change Default Gateway to match the connected Router interface IP in the same subnet.',
            si: 'එම උපජාලයේම පවතින Router Interface IP එක Default Gateway ලෙස යොදන්න.',
          },
          howToTestAgain: {
            en: 'Re-run Ping to a remote subnet host or server.',
            si: 'වෙනත් උපජාලයක උපාංගයකට Ping කර පරීක්ෂා කරන්න.',
          },
        });
      }
    }

    // 6. Firewall / ACL DENY rules notice
    const denyRules = (d.acls ?? []).filter((r) => r.action === 'deny');
    if (denyRules.length > 0) {
      findings.push({
        id: `acl-${d.id}`,
        layer: 'L4 · Firewall ACL',
        severity: 'info',
        deviceId: d.id,
        deviceName: d.name,
        whatFailed: {
          en: `${d.name} has ${denyRules.length} active ACL DENY rule(s)`,
          si: `${d.name} හි සක්‍රිය ACL DENY නීති ${denyRules.length}ක් ඇත`,
        },
        whereFailed: `${d.name} (Security ACLs)`,
        rootCause: {
          en: 'Explicit DENY rules will block matching ICMP/TCP/UDP traffic (evaluated top-to-bottom).',
          si: 'DENY නීති නිසා ගැළපෙන ICMP/TCP/UDP දත්ත ගමනාගමනය අවහිර විය හැක.',
        },
        howToVerify: {
          en: `Open ${d.name} -> Security ACLs and inspect rule priority order.`,
          si: `${d.name} -> Security ACLs විවෘත කර නීති අනුපිළිවෙළ බලන්න.`,
        },
        correctiveAction: {
          en: 'Keep PERMIT rules above catch-all DENY rules, or remove unintended DENY entries.',
          si: 'PERMIT නීති DENY නීතිවලට ඉහළින් තබන්න හෝ අනවශ්‍ය DENY නීති ඉවත් කරන්න.',
        },
        howToTestAgain: {
          en: 'Re-run Ping or HTTP test across the firewall.',
          si: 'Firewall හරහා Ping හෝ HTTP පරීක්ෂාව නැවත කරන්න.',
        },
      });
    }
  }

  // 7. Missing VLAN definitions for assigned accessVlans
  for (const sw of devices.filter((d) => d.type === 'switch-l2' || d.type === 'switch-l3')) {
    const defined = new Set([1, ...(sw.vlans ?? []).map((v) => v.id)]);
    const usedMissing = new Set<number>();
    for (const iface of sw.interfaces) {
      if (iface.accessVlan && !defined.has(iface.accessVlan)) {
        usedMissing.add(iface.accessVlan);
      }
    }
    if (usedMissing.size > 0) {
      const list = [...usedMissing].join(', ');
      findings.push({
        id: `vlan-${sw.id}`,
        layer: 'L2 · VLAN',
        severity: 'warning',
        deviceId: sw.id,
        deviceName: sw.name,
        whatFailed: {
          en: `Switch port assigned to undefined VLAN(s): ${list}`,
          si: `Switch Port එකක් සාදා නොමැති VLAN (${list}) වෙත පවරා ඇත`,
        },
        whereFailed: sw.name,
        rootCause: {
          en: 'Access VLAN IDs should exist in the switch VLAN database for clean trunking.',
          si: 'Access VLAN IDs ස්විචයේ VLAN ලැයිස්තුවේ පැවතිය යුතුය.',
        },
        howToVerify: {
          en: `Open ${sw.name} -> VLAN Database.`,
          si: `${sw.name} -> VLAN Database බලන්න.`,
        },
        correctiveAction: {
          en: `Create VLAN(s) ${list} in ${sw.name} or reassign ports to an existing VLAN.`,
          si: `${sw.name} හි VLAN ${list} සාදන්න.`,
        },
        howToTestAgain: {
          en: 'Verify inter-VLAN or same-VLAN Ping.',
          si: 'VLAN Ping පරීක්ෂාව නැවත කරන්න.',
        },
      });
    }
  }

  // Layer 11: PoE Switch Power Budget Check
  for (const sw of devices.filter((d) => (d.type === 'switch-l2' || d.type === 'switch-l3') && d.switchConfig?.poeEnabled)) {
    const poe = evaluateNetworkSwitchPoe(sw, devices, connections);
    if (poe.overloaded) {
      findings.push({
        id: `poe-overload-${sw.id}`,
        layer: 'PoE Power',
        severity: 'critical',
        deviceId: sw.id,
        deviceName: sw.name,
        whatFailed: {
          en: `PoE power budget exceeded on ${sw.name} (${poe.usedWatts}W / ${poe.budgetWatts}W).`,
          si: `${sw.name} හි PoE බල සීමාව ඉක්මවා ඇත (${poe.usedWatts}W / ${poe.budgetWatts}W).`,
        },
        whereFailed: `${sw.name} PoE Supply`,
        rootCause: {
          en: 'Attached PoE devices (APs / IP Phones) request more total watts than the configured switch PoE budget.',
          si: 'සම්බන්ධ කර ඇති PoE උපාංග ඉල්ලා ඇති බලය Switch හි උපරිම PoE Budget එකට වඩා වැඩිය.',
        },
        howToVerify: {
          en: `Open ${sw.name} -> Ports & PoE tab to inspect per-port wattage.`,
          si: `${sw.name} -> Ports & PoE ටැබය විවෘත කර පෝට් බල පරිභෝජනය බලන්න.`,
        },
        correctiveAction: {
          en: `Increase ${sw.name} PoE budget, disable PoE on unneeded ports, or add a second PoE switch.`,
          si: `${sw.name} හි PoE Budget වැඩි කරන්න හෝ අමතර PoE Switch එකක් එක් කරන්න.`,
        },
        howToTestAgain: {
          en: 'Re-Run Diagnosis and confirm PoE usage is <= 100% of budget.',
          si: 'නැවත පරීක්ෂා කර PoE භාවිතය සීමාව තුළ ඇති බව තහවුරු කරන්න.',
        },
      });
    }
  }

  const hasCritical = findings.some((f) => f.severity === 'critical');
  const hasWarning = findings.some((f) => f.severity === 'warning');

  return {
    timestamp: new Date().toISOString(),
    totalDevices: devices.length,
    totalConnections: connections.length,
    healthyLinks,
    findings,
    status: hasCritical ? 'critical' : hasWarning ? 'warning' : 'healthy',
    simulatedNotice: {
      en: 'Diagnostic results are computed from the simulated topology state and do not probe physical hardware.',
      si: 'මෙම ප්‍රතිඵල අනුකරණය කරන ලද ජාල තත්ත්වය මත ගණනය කර ඇත (භෞතික උපකරණ පරීක්ෂා නොකෙරේ).',
    },
  };
}

/**
 * Performs a 10-step pair diagnosis between any two devices explaining WHY communication passed or failed.
 */
export function diagnoseDevicePair(
  sourceId: string,
  targetId: string,
  topology: TopologyState
): NetworkPairDiagnosis | null {
  const src = topology.devices.find((d) => d.id === sourceId);
  const dst = topology.devices.find((d) => d.id === targetId);
  if (!src || !dst || src.id === dst.id) return null;

  const steps: PairCheckStep[] = [];
  const srcIface = firstValidL3Iface(src);
  const dstIface = firstValidL3Iface(dst);

  // 1. Power & Physical Connection
  const srcLinked = topology.connections.some(
    (c) => c.sourceDeviceId === src.id || c.targetDeviceId === src.id
  );
  const dstLinked = topology.connections.some(
    (c) => c.sourceDeviceId === dst.id || c.targetDeviceId === dst.id
  );
  const bothPowered = src.powerOn && dst.powerOn;
  steps.push({
    number: 1,
    label: { en: 'Power & Physical Connection', si: 'බලය සහ කේබල් සම්බන්ධතාව' },
    status: bothPowered && srcLinked && dstLinked ? 'pass' : 'fail',
    detail: !bothPowered
      ? {
          en: `${!src.powerOn ? src.name : dst.name} is powered OFF.`,
          si: `${!src.powerOn ? src.name : dst.name} අක්‍රිය කර ඇත.`,
        }
      : !srcLinked || !dstLinked
      ? {
          en: `${!srcLinked ? src.name : dst.name} has no cable or wireless link.`,
          si: `${!srcLinked ? src.name : dst.name} සම්බන්ධ කර නැත.`,
        }
      : {
          en: 'Both devices are powered ON and physically/wirelessly connected.',
          si: 'උපාංග දෙකම ON කර සම්බන්ධ කර ඇත.',
        },
  });

  // 2. Cable Compatibility & Port Admin Status
  const stp = computeStpTopology(topology.devices, topology.connections);
  const downLinks = topology.connections.filter(
    (c) =>
      (c.sourceDeviceId === src.id ||
        c.targetDeviceId === src.id ||
        c.sourceDeviceId === dst.id ||
        c.targetDeviceId === dst.id) &&
      !evaluateConnectionStatus(c, topology.devices, stp).isUp
  );
  steps.push({
    number: 2,
    label: { en: 'Cable & Port Status', si: 'කේබල් සහ Port තත්ත්වය' },
    status: downLinks.length === 0 ? 'pass' : 'fail',
    detail:
      downLinks.length === 0
        ? { en: 'All attached endpoint ports are UP.', si: 'සියලුම සම්බන්ධිත Port UP වේ.' }
        : {
            en: `${downLinks.length} attached link(s) are DOWN or STP-blocked.`,
            si: `සබැඳි ${downLinks.length}ක් DOWN හෝ STP මඟින් අවහිර කර ඇත.`,
          },
  });

  // 3. IPv4 Address Check
  steps.push({
    number: 3,
    label: { en: 'IPv4 Address Validity', si: 'IPv4 ලිපින වලංගුතාව' },
    status: srcIface && dstIface ? 'pass' : 'fail',
    detail:
      srcIface && dstIface
        ? {
            en: `${src.name}: ${srcIface.ipAddress} | ${dst.name}: ${dstIface.ipAddress}`,
            si: `${src.name}: ${srcIface.ipAddress} | ${dst.name}: ${dstIface.ipAddress}`,
          }
        : {
            en: `Missing valid IPv4 on ${!srcIface ? src.name : dst.name}.`,
            si: `${!srcIface ? src.name : dst.name} හි වලංගු IPv4 ලිපිනයක් නැත.`,
          },
  });

  // 4. Subnet Mask & Same-Subnet Check
  const sameNet =
    srcIface &&
    dstIface &&
    isValidSubnetMask(srcIface.subnetMask) &&
    isValidSubnetMask(dstIface.subnetMask)
      ? isSameSubnet(srcIface.ipAddress, srcIface.subnetMask, dstIface.ipAddress)
      : false;
  steps.push({
    number: 4,
    label: { en: 'Subnet Alignment', si: 'Subnet ගැළපීම' },
    status: !srcIface || !dstIface ? 'skipped' : sameNet ? 'pass' : 'warn',
    detail:
      !srcIface || !dstIface
        ? { en: 'Skipped — valid IPv4 required first.', si: 'IPv4 නොමැති බැවින් මඟහරින ලදී.' }
        : sameNet
        ? {
            en: `Same subnet (${srcIface.ipAddress}/${srcIface.subnetMask} ↔ ${dstIface.ipAddress}/${dstIface.subnetMask}).`,
            si: 'උපාංග දෙකම එකම උපජාලයේ පිහිටා ඇත.',
          }
        : {
            en: `Different subnets: ${src.name} (${srcIface.ipAddress}/${srcIface.subnetMask}) vs ${dst.name} (${dstIface.ipAddress}/${dstIface.subnetMask}). Requires a Router + valid Gateways.`,
            si: `වෙනස් උපජාල: ${srcIface.ipAddress} සහ ${dstIface.ipAddress}. Router සහ Gateway අවශ්‍යයි.`,
          },
  });

  // 5. Duplicate IP Check
  const dupHits =
    srcIface && dstIface && srcIface.ipAddress === dstIface.ipAddress
      ? true
      : topology.devices.some((d) =>
          d.id !== src.id &&
          d.powerOn &&
          d.interfaces.some((i) => i.isL3 && srcIface && i.ipAddress === srcIface.ipAddress)
        );
  steps.push({
    number: 5,
    label: { en: 'Duplicate IP Conflict', si: 'අනුපිටපත් IP ගැටුම්' },
    status: dupHits ? 'fail' : 'pass',
    detail: dupHits
      ? {
          en: `IP address conflict detected involving ${srcIface?.ipAddress || dstIface?.ipAddress}.`,
          si: 'අනුපිටපත් IP ගැටුමක් හඳුනාගැණුනි.',
        }
      : { en: 'No IP address conflict detected.', si: 'IP ගැටුමක් නොමැත.' },
  });

  // 6. Gateway Check (when different subnets)
  const needsGw = srcIface && dstIface && !sameNet;
  const gwOk = needsGw
    ? isValidIPv4(src.defaultGateway) &&
      isSameSubnet(srcIface!.ipAddress, srcIface!.subnetMask, src.defaultGateway)
    : true;
  steps.push({
    number: 6,
    label: { en: 'Default Gateway', si: 'Default Gateway' },
    status: !needsGw ? 'skipped' : gwOk ? 'pass' : 'fail',
    detail: !needsGw
      ? { en: 'Same subnet — gateway not required.', si: 'එකම උපජාලය — Gateway අනවශ්‍යයි.' }
      : gwOk
      ? {
          en: `${src.name} gateway ${src.defaultGateway} is valid for its subnet.`,
          si: `Gateway ${src.defaultGateway} නිවැරදියි.`,
        }
      : {
          en: `${src.name} lacks a valid Default Gateway inside ${srcIface!.ipAddress}/${srcIface!.subnetMask}.`,
          si: `${src.name} සඳහා නිවැරදි Default Gateway එකක් නොමැත.`,
        },
  });

  // 7. Firewall / ACL Check
  let aclBlocked = false;
  if (srcIface && dstIface) {
    for (const fw of topology.devices.filter((d) => (d.acls ?? []).length > 0)) {
      const ifaceIds = Array.from(
        new Set(['', ...fw.interfaces.map((i) => i.id)])
      );
      for (const ifaceId of ifaceIds) {
        const evalRes = evaluateAcls(fw, 'in', ifaceId, 'ICMP', srcIface.ipAddress, dstIface.ipAddress);
        if (!evalRes.permitted) {
          aclBlocked = true;
          break;
        }
      }
      if (aclBlocked) break;
    }
  }
  steps.push({
    number: 7,
    label: { en: 'Firewall / ACL Policy', si: 'Firewall / ACL නීති' },
    status: aclBlocked ? 'warn' : 'pass',
    detail: aclBlocked
      ? {
          en: 'A Firewall/Router ACL DENY rule may block ICMP between these IPs.',
          si: 'ACL DENY නීතියක් ICMP අවහිර කර තිබිය හැක.',
        }
      : { en: 'No matching ICMP DENY rule found.', si: 'අවහිර කරන ACL නීති නොමැත.' },
  });

  // 8. Real Simulated Ping Verification
  const ping = dstIface
    ? simulatePing(src.id, dstIface.ipAddress, topology.devices, topology.connections)
    : null;
  const reachable = Boolean(ping?.success);
  steps.push({
    number: 8,
    label: { en: 'Simulated ICMP Ping Test', si: 'අනුකරණය කළ ICMP Ping පරීක්ෂාව' },
    status: reachable ? 'pass' : 'fail',
    detail: reachable
      ? {
          en: `Reply from ${dstIface!.ipAddress} (RTT ${ping!.rttMs} ms).`,
          si: `${dstIface!.ipAddress} වෙතින් පිළිතුරක් ලැබුණි (RTT ${ping!.rttMs} ms).`,
        }
      : {
          en: ping?.errorReason || 'Destination unreachable.',
          si: ping?.errorReason || 'ගමනාන්තයට ළඟා විය නොහැක.',
        },
  });

  const firstFail = steps.find((s) => s.status === 'fail');

  return {
    sourceDevice: src,
    targetDevice: dst,
    reachable,
    steps,
    summary: reachable
      ? {
          en: `${src.name} and ${dst.name} can communicate successfully (simulated).`,
          si: `${src.name} සහ ${dst.name} අතර සන්නිවේදනය සාර්ථකයි (අනුකරණය කළ).`,
        }
      : {
          en: `${src.name} and ${dst.name} cannot communicate — failed at: ${firstFail?.label.en || 'Routing'}.`,
          si: `${src.name} සහ ${dst.name} අතර සන්නිවේදනය අසාර්ථකයි — දෝෂය: ${firstFail?.label.si || 'Routing'}.`,
        },
    rootCause: firstFail?.detail,
    suggestedFix: reachable
      ? undefined
      : !srcIface || !dstIface
      ? {
          en: 'Assign valid IPv4 addresses and subnet masks to both devices.',
          si: 'උපාංග දෙකටම වලංගු IPv4 ලිපින සහ Subnet Mask ලබා දෙන්න.',
        }
      : !sameNet && !gwOk
      ? {
          en: 'Configure both devices in the same subnet, OR add a Router and set matching Default Gateways.',
          si: 'එකම උපජාලයේ IP දෙන්න, නැතහොත් Router + Default Gateway සකසන්න.',
        }
      : {
          en: 'Fix the failed check highlighted above (cable link, port status, IP conflict, ACL, or static route), then test again.',
          si: 'ඉහත දෝෂය නිවැරදි කර නැවත Ping කරන්න.',
        },
    howToTestAgain: {
      en: `Click "Re-Run Diagnosis" or run \`ping ${dstIface?.ipAddress || '<target-ip>'}\` from ${src.name} Terminal.`,
      si: `"Re-Run Diagnosis" ඔබන්න හෝ ${src.name} Terminal මඟින් ping කරන්න.`,
    },
  };
}
