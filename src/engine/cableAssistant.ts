import type { CableType, NetworkConnection, NetworkDevice, NetworkInterface } from '../types/network';
import { validateCableConnection } from './simulationEngine';

export interface CableRecommendation {
  compatible: boolean;
  recommendedCable: CableType;
  cableLabel: string;
  compatiblePairs: Array<{
    sourceIf: NetworkInterface;
    targetIf: NetworkInterface;
  }>;
  whyEn: string;
  whySi: string;
  incompatibilityReason?: string;
}

const LIKE_END_TYPES = new Set([
  'pc',
  'laptop',
  'server',
  'printer',
  'network-printer',
  'ip-phone',
  'router',
  'wireless-router',
  'firewall',
  'custom-device',
]);

const SWITCH_OR_HUB_TYPES = new Set(['switch-l2', 'switch-l3', 'hub', 'bridge', 'access-point']);

function getFreeInterfaces(dev: NetworkDevice, connections: NetworkConnection[]): NetworkInterface[] {
  const used = new Set<string>();
  for (const c of connections) {
    if (c.sourceDeviceId === dev.id) used.add(c.sourceInterfaceId);
    if (c.targetDeviceId === dev.id) used.add(c.targetInterfaceId);
  }
  return dev.interfaces.filter((i) => !used.has(i.id));
}

export function recommendConnectionBetweenDevices(
  srcDev: NetworkDevice,
  dstDev: NetworkDevice,
  connections: NetworkConnection[]
): CableRecommendation {
  if (srcDev.id === dstDev.id) {
    return {
      compatible: false,
      recommendedCable: 'straight-through',
      cableLabel: 'None',
      compatiblePairs: [],
      whyEn: 'Select two different devices to create a network link.',
      whySi: 'සම්බන්ධතාවක් සෑදීමට වෙනස් උපාංග දෙකක් තෝරන්න.',
      incompatibilityReason: 'Cannot connect a device to itself.',
    };
  }

  const srcFree = getFreeInterfaces(srcDev, connections);
  const dstFree = getFreeInterfaces(dstDev, connections);

  if (srcFree.length === 0 || dstFree.length === 0) {
    const emptyDev = srcFree.length === 0 ? srcDev.name : dstDev.name;
    return {
      compatible: false,
      recommendedCable: 'straight-through',
      cableLabel: 'No Free Ports',
      compatiblePairs: [],
      whyEn: `${emptyDev} has no available ports left. Disconnect an unused cable first.`,
      whySi: `${emptyDev} හි හිස් Ports නොමැත. පළමුව අනවශ්‍ය කේබලයක් ඉවත් කරන්න.`,
      incompatibilityReason: `${emptyDev} has 0 free interfaces.`,
    };
  }

  // Order candidate cable types intelligently by device pair
  const hasWifiHost =
    srcDev.type === 'access-point' ||
    srcDev.type === 'wireless-router' ||
    dstDev.type === 'access-point' ||
    dstDev.type === 'wireless-router';
  const isWirelessClient = (t: string) =>
    t === 'smartphone' || t === 'tablet' || t === 'laptop' || t === 'pc' || t === 'network-printer';

  const candidates: Array<{
    cable: CableType;
    label: string;
    whyEn: string;
    whySi: string;
  }> = [];

  if (hasWifiHost && (isWirelessClient(srcDev.type) || isWirelessClient(dstDev.type))) {
    const bothHaveEthernet =
      srcFree.some((i) => i.medium === 'ethernet') && dstFree.some((i) => i.medium === 'ethernet');
    const clientIsWifiOnly =
      srcDev.type === 'smartphone' ||
      srcDev.type === 'tablet' ||
      dstDev.type === 'smartphone' ||
      dstDev.type === 'tablet';
    if (clientIsWifiOnly || !bothHaveEthernet) {
      candidates.push({
        cable: 'wireless',
        label: 'Wireless Link (802.11)',
        whyEn: 'Wireless devices associate over Wi-Fi (matching SSID and WPA2 passphrase) to an Access Point or Wi-Fi Router.',
        whySi: 'රැහැන් රහිත උපාංග Access Point හෝ Wi-Fi Router වෙත සමාන SSID සහ WPA2 මුරපදය හරහා සම්බන්ධ වේ.',
      });
    }
  }

  if (
    (LIKE_END_TYPES.has(srcDev.type) && LIKE_END_TYPES.has(dstDev.type)) ||
    (SWITCH_OR_HUB_TYPES.has(srcDev.type) && SWITCH_OR_HUB_TYPES.has(dstDev.type))
  ) {
    candidates.push({
      cable: 'crossover',
      label: 'Copper Crossover',
      whyEn: 'Connecting two similar devices (Switch-to-Switch, Router-to-Router, or PC-to-PC) traditionally uses a Copper Crossover cable so TX and RX pins align.',
      whySi: 'එකම වර්ගයේ උපාංග දෙකක් (Switch-Switch, Router-Router, PC-PC) සම්බන්ධ කිරීමට Copper Crossover කේබලය භාවිතා වේ.',
    });
    candidates.push({
      cable: 'straight-through',
      label: 'Copper Straight-Through',
      whyEn: 'Standard Ethernet copper patch link (Auto-MDIX compatible).',
      whySi: 'සාමාන්‍ය Ethernet කේබලය.',
    });
  } else {
    candidates.push({
      cable: 'straight-through',
      label: 'Copper Straight-Through',
      whyEn: 'Connecting unlike devices (PC/Server/Router to a Switch or Hub) uses a Copper Straight-Through Ethernet patch cable.',
      whySi: 'වෙනස් වර්ගයේ උපාංග (PC/Server/Router සිට Switch/Hub වෙත) සම්බන්ධ කිරීමට Copper Straight-Through කේබලය භාවිතා වේ.',
    });
    candidates.push({
      cable: 'crossover',
      label: 'Copper Crossover',
      whyEn: 'Alternative copper Ethernet link between direct peer interfaces.',
      whySi: 'විකල්ප Copper Ethernet සම්බන්ධතාවය.',
    });
  }

  candidates.push(
    {
      cable: 'fiber',
      label: 'Fiber Optic',
      whyEn: 'Fiber Optic connects optical SFP/Fiber uplinks for high bandwidth and long-distance trunks.',
      whySi: 'දිගු දුර සහ වේගවත් සම්බන්ධතා සඳහා Fiber Optic කේබලය භාවිතා වේ.',
    },
    {
      cable: 'serial',
      label: 'Serial DCE/DTE',
      whyEn: 'Serial cables link point-to-point WAN Router Serial ports or WAN Cloud interfaces.',
      whySi: 'Router අතර WAN Serial සම්බන්ධතා සඳහා Serial කේබලය භාවිතා වේ.',
    },
    {
      cable: 'wireless',
      label: 'Wireless Link (802.11)',
      whyEn: '802.11 RF association between wireless adapter and Access Point / Wireless Router.',
      whySi: 'Access Point හෝ Wi-Fi Router වෙත රැහැන් රහිත සම්බන්ධතාවය.',
    },
    {
      cable: 'console',
      label: 'Console (RS-232)',
      whyEn: 'Console cable provides out-of-band CLI terminal access to a Router or Switch console port.',
      whySi: 'Router හෝ Switch හි Console Port වෙත CLI පිවිසුම සඳහා Console කේබලය භාවිතා වේ.',
    }
  );

  for (const cand of candidates) {
    const pairs: Array<{ sourceIf: NetworkInterface; targetIf: NetworkInterface }> = [];
    for (const sIf of srcFree) {
      for (const dIf of dstFree) {
        const check = validateCableConnection(
          srcDev,
          sIf,
          dstDev,
          dIf,
          cand.cable,
          connections
        );
        if (check.valid) {
          pairs.push({ sourceIf: sIf, targetIf: dIf });
        }
      }
    }
    if (pairs.length > 0) {
      return {
        compatible: true,
        recommendedCable: cand.cable,
        cableLabel: cand.label,
        compatiblePairs: pairs,
        whyEn: cand.whyEn,
        whySi: cand.whySi,
      };
    }
  }

  return {
    compatible: false,
    recommendedCable: 'straight-through',
    cableLabel: 'Incompatible Media',
    compatiblePairs: [],
    whyEn: `No free ports on ${srcDev.name} (${srcFree.map((i) => i.medium).join(', ')}) match ${dstDev.name} (${dstFree.map((i) => i.medium).join(', ')}).`,
    whySi: `${srcDev.name} හි හිස් Ports සහ ${dstDev.name} හි හිස් Ports අතර ගැළපෙන මාධ්‍යයක් නොමැත.`,
    incompatibilityReason: 'Incompatible interface media between selected devices.',
  };
}
