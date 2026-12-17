export function isValidIPv4(ip: string): boolean {
  if (!ip) return false;
  const trimmed = ip.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    if (part.length > 1 && part.startsWith('0')) return false;
    const num = Number(part);
    return num >= 0 && num <= 255;
  });
}

export function ipToInt(ip: string): number {
  const parts = ip.trim().split('.').map(Number);
  return (
    (((parts[0] << 24) >>> 0) +
      ((parts[1] << 16) >>> 0) +
      ((parts[2] << 8) >>> 0) +
      (parts[3] >>> 0)) >>>
    0
  );
}

export function intToIp(num: number): string {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255,
  ].join('.');
}

export function isValidSubnetMask(mask: string): boolean {
  if (!isValidIPv4(mask)) return false;
  const intMask = ipToInt(mask);
  if (intMask === 0) return true;
  const inverted = (~intMask) >>> 0;
  return (inverted & (inverted + 1)) === 0;
}

export function maskToPrefixLength(mask: string): number {
  if (!isValidSubnetMask(mask)) return 0;
  let intMask = ipToInt(mask);
  let count = 0;
  while (intMask !== 0) {
    count += intMask & 1;
    intMask >>>= 1;
  }
  return count;
}

export function prefixLengthToMask(prefix: number): string {
  const clamped = Math.max(0, Math.min(32, Math.floor(prefix)));
  if (clamped === 0) return '0.0.0.0';
  const maskInt = (0xffffffff << (32 - clamped)) >>> 0;
  return intToIp(maskInt);
}

export function getNetworkAddress(ip: string, mask: string): string {
  const ipInt = ipToInt(ip);
  const maskInt = ipToInt(mask);
  return intToIp((ipInt & maskInt) >>> 0);
}

export function getBroadcastAddress(ip: string, mask: string): string {
  const ipInt = ipToInt(ip);
  const maskInt = ipToInt(mask);
  return intToIp(((ipInt & maskInt) | (~maskInt >>> 0)) >>> 0);
}

export function isSameSubnet(ipA: string, maskA: string, ipB: string): boolean {
  if (!isValidIPv4(ipA) || !isValidSubnetMask(maskA) || !isValidIPv4(ipB)) {
    return false;
  }
  const maskInt = ipToInt(maskA);
  return ((ipToInt(ipA) & maskInt) >>> 0) === ((ipToInt(ipB) & maskInt) >>> 0);
}

export function ipMatchesNetwork(ip: string, networkIp: string, mask: string): boolean {
  if (!isValidIPv4(ip) || !isValidIPv4(networkIp) || !isValidSubnetMask(mask)) {
    return false;
  }
  const maskInt = ipToInt(mask);
  return ((ipToInt(ip) & maskInt) >>> 0) === ((ipToInt(networkIp) & maskInt) >>> 0);
}

export interface SubnetDetails {
  ip: string;
  mask: string;
  cidr: number;
  networkAddress: string;
  broadcastAddress: string;
  firstUsableHost: string;
  lastUsableHost: string;
  totalAddresses: number;
  usableHosts: number;
  wildcardMask: string;
  ipClass: string;
}

export function calculateSubnetDetails(ip: string, maskOrCidr: string): SubnetDetails {
  const trimmedIp = ip.trim();
  if (!isValidIPv4(trimmedIp)) {
    throw new Error('Invalid IPv4 address.');
  }

  let mask = maskOrCidr.trim();
  if (mask.startsWith('/')) {
    const cidrNum = Number(mask.slice(1));
    if (!Number.isInteger(cidrNum) || cidrNum < 0 || cidrNum > 32) {
      throw new Error('CIDR prefix must be between /0 and /32.');
    }
    mask = prefixLengthToMask(cidrNum);
  } else if (/^\d{1,2}$/.test(mask)) {
    const cidrNum = Number(mask);
    if (cidrNum < 0 || cidrNum > 32) {
      throw new Error('CIDR prefix must be between 0 and 32.');
    }
    mask = prefixLengthToMask(cidrNum);
  }

  if (!isValidSubnetMask(mask)) {
    throw new Error('Invalid subnet mask.');
  }

  const cidr = maskToPrefixLength(mask);
  const ipInt = ipToInt(trimmedIp);
  const maskInt = ipToInt(mask);
  const netInt = (ipInt & maskInt) >>> 0;
  const bcastInt = (netInt | (~maskInt >>> 0)) >>> 0;
  const totalAddresses = Math.pow(2, 32 - cidr);
  const usableHosts = cidr >= 31 ? (cidr === 32 ? 1 : 2) : Math.max(0, totalAddresses - 2);
  const firstUsable = cidr >= 31 ? netInt : netInt + 1;
  const lastUsable = cidr >= 31 ? bcastInt : bcastInt - 1;
  const wildcardInt = (~maskInt) >>> 0;

  const firstOctet = (ipInt >>> 24) & 255;
  const ipClass =
    firstOctet < 128
      ? 'Class A'
      : firstOctet < 192
      ? 'Class B'
      : firstOctet < 224
      ? 'Class C'
      : firstOctet < 240
      ? 'Class D (Multicast)'
      : 'Class E (Experimental)';

  return {
    ip: trimmedIp,
    mask,
    cidr,
    networkAddress: intToIp(netInt),
    broadcastAddress: intToIp(bcastInt),
    firstUsableHost: intToIp(firstUsable >>> 0),
    lastUsableHost: intToIp(lastUsable >>> 0),
    totalAddresses,
    usableHosts,
    wildcardMask: intToIp(wildcardInt),
    ipClass,
  };
}

export interface VlsmRequirement {
  name: string;
  hostsNeeded: number;
}

export interface VlsmAllocation {
  name: string;
  hostsNeeded: number;
  allocatedHosts: number;
  cidr: number;
  mask: string;
  networkAddress: string;
  firstHost: string;
  lastHost: string;
  broadcastAddress: string;
}

export function calculateVlsm(
  baseNetworkIp: string,
  baseMaskOrCidr: string,
  requirements: VlsmRequirement[]
): VlsmAllocation[] {
  const base = calculateSubnetDetails(baseNetworkIp, baseMaskOrCidr);
  const baseStart = ipToInt(base.networkAddress);
  const baseEnd = ipToInt(base.broadcastAddress);

  const sorted = [...requirements]
    .filter((r) => r.hostsNeeded > 0)
    .sort((a, b) => b.hostsNeeded - a.hostsNeeded);

  const allocations: VlsmAllocation[] = [];
  let cursor = baseStart;

  for (const req of sorted) {
    let hostBits = 2;
    while (Math.pow(2, hostBits) - 2 < req.hostsNeeded && hostBits <= 30) {
      hostBits += 1;
    }
    const blockSize = Math.pow(2, hostBits);
    const cidr = 32 - hostBits;
    if (cursor + blockSize - 1 > baseEnd) {
      throw new Error(
        `Insufficient address space in ${base.networkAddress}/${base.cidr} to allocate "${req.name}" (${req.hostsNeeded} hosts).`
      );
    }

    const netInt = cursor >>> 0;
    const bcastInt = (cursor + blockSize - 1) >>> 0;
    allocations.push({
      name: req.name,
      hostsNeeded: req.hostsNeeded,
      allocatedHosts: blockSize - 2,
      cidr,
      mask: prefixLengthToMask(cidr),
      networkAddress: intToIp(netInt),
      firstHost: intToIp((netInt + 1) >>> 0),
      lastHost: intToIp((bcastInt - 1) >>> 0),
      broadcastAddress: intToIp(bcastInt),
    });

    cursor += blockSize;
  }

  return allocations;
}

export function lookupMacVendor(mac: string): {
  normalized: string;
  oui: string;
  vendor: string;
  unicastType: string;
} {
  const cleaned = mac.replace(/[^a-fA-F0-9]/g, '').toUpperCase();
  if (cleaned.length < 6) {
    throw new Error('Enter at least 6 hexadecimal characters (OUI prefix).');
  }
  const padded = cleaned.slice(0, 12).padEnd(12, '0');
  const pairs = padded.match(/.{1,2}/g) || [];
  const oui = pairs.slice(0, 3).join(':');
  const firstByte = parseInt(pairs[0] || '00', 16);
  const isMulticast = (firstByte & 1) === 1;
  const isLocal = (firstByte & 2) === 2;

  const OUI_DB: Record<string, string> = {
    '00:1A:2B': 'PrasaTek System Solutions (Simulated NIC)',
    '00:0C:29': 'VMware Virtual NIC',
    '00:50:56': 'VMware ESX Virtual Adapter',
    '00:1B:21': 'Intel Corporate',
    '00:00:0C': 'Cisco Systems, Inc.',
    '00:1E:13': 'Cisco Systems, Inc.',
    '3C:5A:B4': 'Google, Inc.',
    'B8:27:EB': 'Raspberry Pi Foundation',
    'F0:9F:C2': 'Ubiquiti Networks',
    'D8:50:E6': 'ASUSTek Computer Inc.',
    '00:15:5D': 'Microsoft Hyper-V',
  };

  return {
    normalized: pairs.join(':'),
    oui,
    vendor:
      OUI_DB[oui] ||
      (isLocal ? 'Locally Administered (LAA)' : 'Unregistered IEEE OUI Prefix'),
    unicastType: isMulticast ? 'Multicast / Broadcast' : 'Unicast',
  };
}
