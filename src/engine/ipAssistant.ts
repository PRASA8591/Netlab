import type { NetworkConnection, NetworkDevice, NetworkInterface } from '../types/network';
import {
  calculateSubnetDetails,
  isSameSubnet,
  isValidIPv4,
  isValidSubnetMask,
  type SubnetDetails,
} from './ipUtils';

export interface IpDiagnostic {
  id: string;
  severity: 'ok' | 'warning' | 'error';
  messageEn: string;
  messageSi: string;
  whyEn: string;
  whySi: string;
}

export interface IpAnalysisReport {
  hasIp: boolean;
  validIp: boolean;
  validMask: boolean;
  validGateway: boolean;
  validDns: boolean;
  validIpv6: boolean;
  subnet: SubnetDetails | null;
  duplicateOwners: string[];
  gatewayInSubnet: boolean;
  wrongSubnetPeers: string[];
  diagnostics: IpDiagnostic[];
  overallStatus: 'valid' | 'warning' | 'error' | 'empty';
}

/**
 * Validates standard full, compressed (::), optional prefix (/64) IPv6 notation.
 */
export function isValidIPv6(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;

  const [addrPart, prefixPart] = trimmed.split('/');
  if (trimmed.includes('/') && (!prefixPart || !/^\d{1,3}$/.test(prefixPart))) {
    return false;
  }
  if (prefixPart !== undefined) {
    const p = Number(prefixPart);
    if (p < 0 || p > 128) return false;
  }

  // Strip optional zone id (%eth0)
  const ipOnly = addrPart.split('%')[0];
  if (!ipOnly.includes(':')) return false;

  const doubleColonMatches = ipOnly.match(/::/g);
  if (doubleColonMatches && doubleColonMatches.length > 1) return false;

  if (doubleColonMatches) {
    const [left, right] = ipOnly.split('::');
    const leftGroups = left ? left.split(':') : [];
    const rightGroups = right ? right.split(':') : [];
    if (leftGroups.length + rightGroups.length > 7) return false;
    return [...leftGroups, ...rightGroups].every((g) => /^[0-9a-fA-F]{1,4}$/.test(g));
  }

  const groups = ipOnly.split(':');
  if (groups.length !== 8) return false;
  return groups.every((g) => /^[0-9a-fA-F]{1,4}$/.test(g));
}

function getConnectedL2PeerHosts(
  device: NetworkDevice,
  allDevices: NetworkDevice[],
  connections: NetworkConnection[]
): NetworkDevice[] {
  const l2Types = new Set(['switch-l2', 'hub', 'bridge', 'repeater', 'access-point', 'generic-network']);
  const visited = new Set<string>([device.id]);
  const queue = [device.id];
  const l3Peers: NetworkDevice[] = [];

  while (queue.length > 0) {
    const currId = queue.shift()!;
    for (const c of connections) {
      const peerId =
        c.sourceDeviceId === currId
          ? c.targetDeviceId
          : c.targetDeviceId === currId
          ? c.sourceDeviceId
          : null;
      if (!peerId || visited.has(peerId)) continue;
      visited.add(peerId);
      const peerDev = allDevices.find((d) => d.id === peerId);
      if (!peerDev) continue;
      if (l2Types.has(peerDev.type)) {
        queue.push(peerDev.id);
      } else {
        l3Peers.push(peerDev);
      }
    }
  }
  return l3Peers;
}

export function analyzeInterfaceIpConfig(
  device: NetworkDevice,
  iface: NetworkInterface,
  allDevices: NetworkDevice[],
  connections: NetworkConnection[]
): IpAnalysisReport {
  const ip = iface.ipAddress.trim();
  const mask = iface.subnetMask.trim();
  const gw = device.defaultGateway.trim();
  const dns = (device.dnsServer || '').trim();
  const ipv6 = (iface.ipv6Address || '').trim();

  const hasIp = ip.length > 0;
  const validIp = hasIp ? isValidIPv4(ip) : true;
  const validMask = mask.length > 0 ? isValidSubnetMask(mask) : !hasIp;
  const validGateway = !gw || isValidIPv4(gw);
  const validDns = !dns || isValidIPv4(dns);
  const validIpv6 = !ipv6 || isValidIPv6(ipv6);

  let subnet: SubnetDetails | null = null;
  if (hasIp && validIp && mask && validMask) {
    try {
      subnet = calculateSubnetDetails(ip, mask);
    } catch {
      subnet = null;
    }
  }

  const duplicateOwners: string[] = [];
  if (hasIp && validIp) {
    for (const dev of allDevices) {
      for (const otherIf of dev.interfaces) {
        if (dev.id === device.id && otherIf.id === iface.id) continue;
        if (otherIf.ipAddress.trim() === ip) {
          duplicateOwners.push(`${dev.name} (${otherIf.name})`);
        }
      }
    }
  }

  const gatewayInSubnet =
    !gw || !validGateway || !hasIp || !validIp || !validMask
      ? true
      : isSameSubnet(ip, mask, gw);

  const wrongSubnetPeers: string[] = [];
  if (hasIp && validIp && validMask && mask) {
    const l2Peers = getConnectedL2PeerHosts(device, allDevices, connections);
    for (const peer of l2Peers) {
      for (const pIf of peer.interfaces) {
        if (!pIf.isL3 || !isValidIPv4(pIf.ipAddress) || !isValidSubnetMask(pIf.subnetMask)) continue;
        if (!isSameSubnet(ip, mask, pIf.ipAddress)) {
          wrongSubnetPeers.push(`${peer.name} (${pIf.ipAddress})`);
        }
      }
    }
  }

  const diagnostics: IpDiagnostic[] = [];

  if (hasIp && !validIp) {
    diagnostics.push({
      id: 'invalid-ip',
      severity: 'error',
      messageEn: `"${ip}" is not a valid IPv4 address (4 octets, 0–255).`,
      messageSi: `"${ip}" වලංගු IPv4 ලිපිනයක් නොවේ (කොටස් 4ක්, 0–255).`,
      whyEn: 'Every IPv4 address requires 4 decimal numbers separated by dots (example: 192.168.1.10).',
      whySi: 'සෑම IPv4 ලිපිනයකම තිතෙන් වෙන් වූ සංඛ්‍යා 4ක් තිබිය යුතුය (උදා: 192.168.1.10).',
    });
  }

  if ((hasIp || mask) && !validMask) {
    diagnostics.push({
      id: 'invalid-mask',
      severity: 'error',
      messageEn: `"${mask || 'Empty'}" is not a valid contiguous subnet mask.`,
      messageSi: `"${mask || 'හිස්'}" වලංගු Subnet Mask එකක් නොවේ.`,
      whyEn: 'A subnet mask splits the IP into Network and Host portions (common value: 255.255.255.0).',
      whySi: 'Subnet Mask මගින් ජාල කොටස සහ උපාංග කොටස වෙන් කරයි (බහුලව: 255.255.255.0).',
    });
  }

  if (subnet && (ip === subnet.networkAddress || ip === subnet.broadcastAddress) && subnet.cidr < 31) {
    diagnostics.push({
      id: 'reserved-host-ip',
      severity: 'error',
      messageEn:
        ip === subnet.networkAddress
          ? `${ip} is the reserved Network ID address, not a usable host IP.`
          : `${ip} is the reserved Broadcast address, not a usable host IP.`,
      messageSi:
        ip === subnet.networkAddress
          ? `${ip} යනු ජාල ID ලිපිනයයි; උපාංගයකට යෙදිය නොහැක.`
          : `${ip} යනු Broadcast ලිපිනයයි; උපාංගයකට යෙදිය නොහැක.`,
      whyEn: `Use an address between ${subnet.firstUsableHost} and ${subnet.lastUsableHost}.`,
      whySi: `${subnet.firstUsableHost} සහ ${subnet.lastUsableHost} අතර ලිපිනයක් භාවිතා කරන්න.`,
    });
  }

  if (duplicateOwners.length > 0) {
    diagnostics.push({
      id: 'duplicate-ip',
      severity: 'error',
      messageEn: `IP Conflict: ${ip} is already assigned to ${duplicateOwners.join(', ')}.`,
      messageSi: `IP ගැටුමක්: ${ip} දැනටමත් ${duplicateOwners.join(', ')} වෙත යොදා ඇත.`,
      whyEn: 'Two interfaces in the same network cannot share the same IPv4 address.',
      whySi: 'එකම ජාලයේ උපාංග දෙකකට එකම IP ලිපිනය තිබිය නොහැක.',
    });
  }

  if (gw && !validGateway) {
    diagnostics.push({
      id: 'invalid-gateway',
      severity: 'error',
      messageEn: `Default Gateway "${gw}" is not a valid IPv4 address.`,
      messageSi: `Default Gateway "${gw}" වලංගු IPv4 ලිපිනයක් නොවේ.`,
      whyEn: 'The Default Gateway points to your router interface (e.g. 192.168.1.1).',
      whySi: 'Default Gateway මගින් ඔබගේ Router අතුරුමුහුණත පෙන්වයි (උදා: 192.168.1.1).',
    });
  } else if (gw && validGateway && !gatewayInSubnet) {
    diagnostics.push({
      id: 'gateway-wrong-subnet',
      severity: 'warning',
      messageEn: `Default Gateway ${gw} is NOT in the ${subnet?.networkAddress}/${subnet?.cidr} subnet.`,
      messageSi: `Default Gateway ${gw} මෙම ${subnet?.networkAddress}/${subnet?.cidr} ජාලයේ නොමැත.`,
      whyEn: 'A host can only reach a Default Gateway located inside its own local IPv4 subnet.',
      whySi: 'උපාංගයකට සම්බන්ධ විය හැක්කේ තමන් සිටින Subnet එක තුළම ඇති Gateway එකකට පමණි.',
    });
  }

  if (dns && !validDns) {
    diagnostics.push({
      id: 'invalid-dns',
      severity: 'error',
      messageEn: `DNS Server "${dns}" is not a valid IPv4 address.`,
      messageSi: `DNS සේවාදායක ලිපිනය "${dns}" වලංගු නොවේ.`,
      whyEn: 'DNS translates hostnames into IP addresses.',
      whySi: 'DNS මගින් Domain නාම IP ලිපින බවට පරිවර්තනය කරයි.',
    });
  }

  if (ipv6 && !validIpv6) {
    diagnostics.push({
      id: 'invalid-ipv6',
      severity: 'error',
      messageEn: `IPv6 "${ipv6}" is invalid (example: 2001:db8:1::10/64).`,
      messageSi: `IPv6 "${ipv6}" වලංගු නොවේ (උදා: 2001:db8:1::10/64).`,
      whyEn: 'IPv6 uses 8 hexadecimal groups or "::" shorthand with optional /prefix.',
      whySi: 'IPv6 සඳහා Hexadecimal කොටස් 8ක් හෝ "::" කෙටි යෙදුම භාවිතා වේ.',
    });
  }

  if (wrongSubnetPeers.length > 0) {
    diagnostics.push({
      id: 'peer-wrong-subnet',
      severity: 'warning',
      messageEn: `Directly switched peer(s) in different subnet: ${wrongSubnetPeers.slice(0, 3).join(', ')}.`,
      messageSi: `එකම Switch හරහා වෙනස් Subnet එකක ඇති උපාංග: ${wrongSubnetPeers.slice(0, 3).join(', ')}.`,
      whyEn: 'Devices on the same Switch/LAN need matching subnet addresses unless a Router separates them.',
      whySi: 'Router එකක් නොමැතිව එකම Switch එකේ ඇති උපාංග එකම Subnet එකේ තිබිය යුතුය.',
    });
  }

  const hasError = diagnostics.some((d) => d.severity === 'error');
  const hasWarn = diagnostics.some((d) => d.severity === 'warning');

  if (!hasIp && diagnostics.length === 0) {
    return {
      hasIp,
      validIp,
      validMask,
      validGateway,
      validDns,
      validIpv6,
      subnet,
      duplicateOwners,
      gatewayInSubnet,
      wrongSubnetPeers,
      diagnostics,
      overallStatus: 'empty',
    };
  }

  if (!hasError && !hasWarn && subnet) {
    diagnostics.push({
      id: 'ip-ok',
      severity: 'ok',
      messageEn: `Valid host IP in ${subnet.networkAddress}/${subnet.cidr} (${subnet.usableHosts} usable hosts).`,
      messageSi: `${subnet.networkAddress}/${subnet.cidr} ජාලයේ වලංගු IP ලිපිනයකි (${subnet.usableHosts} උපාංග සඳහා).`,
      whyEn: `Usable range: ${subnet.firstUsableHost} – ${subnet.lastUsableHost}, Broadcast: ${subnet.broadcastAddress}.`,
      whySi: `භාවිතා කළ හැකි පරාසය: ${subnet.firstUsableHost} – ${subnet.lastUsableHost}, Broadcast: ${subnet.broadcastAddress}.`,
    });
  }

  return {
    hasIp,
    validIp,
    validMask,
    validGateway,
    validDns,
    validIpv6,
    subnet,
    duplicateOwners,
    gatewayInSubnet,
    wrongSubnetPeers,
    diagnostics,
    overallStatus: hasError ? 'error' : hasWarn ? 'warning' : 'valid',
  };
}
