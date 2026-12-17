import type { CableType, DeviceCategory, DeviceType, InterfaceMedium } from '../types/network';

export interface DeviceCatalogItem {
  type: DeviceType;
  label: string;
  shortLabel: string;
  model: string;
  category: DeviceCategory;
  categoryLabel: string;
  description: string;
  defaultPortCount: number;
}

export const DEVICE_CATALOG: DeviceCatalogItem[] = [
  // END DEVICES
  {
    type: 'pc',
    label: 'PC Workstation',
    shortLabel: 'PC',
    model: 'PT-PC-2400',
    category: 'end-devices',
    categoryLabel: 'End Devices',
    description: 'Desktop workstation with FastEthernet + optional Wi-Fi, IP Config, CLI, Browser, Email & FTP.',
    defaultPortCount: 2,
  },
  {
    type: 'laptop',
    label: 'Laptop',
    shortLabel: 'Laptop',
    model: 'PT-LAP-1600',
    category: 'end-devices',
    categoryLabel: 'End Devices',
    description: 'Portable workstation with wired Ethernet and 802.11 wireless NIC.',
    defaultPortCount: 2,
  },
  {
    type: 'server',
    label: 'Enterprise Server',
    shortLabel: 'Server',
    model: 'PT-SRV-E500',
    category: 'end-devices',
    categoryLabel: 'End Devices',
    description: 'Multi-service server hosting DHCP, DNS, HTTP, FTP, SMTP/POP3, and NTP.',
    defaultPortCount: 3,
  },
  {
    type: 'printer',
    label: 'Printer',
    shortLabel: 'Printer',
    model: 'PT-PRN-310',
    category: 'end-devices',
    categoryLabel: 'End Devices',
    description: 'Ethernet printer with static/DHCP IPv4 and live print queue.',
    defaultPortCount: 1,
  },
  {
    type: 'network-printer',
    label: 'Network Printer',
    shortLabel: 'Net Printer',
    model: 'PT-NPRN-800',
    category: 'end-devices',
    categoryLabel: 'End Devices',
    description: 'High-speed workgroup network printer with Gigabit Ethernet and wireless uplink.',
    defaultPortCount: 2,
  },
  {
    type: 'ip-phone',
    label: 'IP Phone',
    shortLabel: 'IP Phone',
    model: 'PT-VOIP-7960',
    category: 'end-devices',
    categoryLabel: 'End Devices',
    description: 'VoIP desktop handset with Ethernet switch pass-through and DHCP voice config.',
    defaultPortCount: 2,
  },
  {
    type: 'tablet',
    label: 'Tablet',
    shortLabel: 'Tablet',
    model: 'PT-TAB-11',
    category: 'end-devices',
    categoryLabel: 'End Devices',
    description: 'Wireless tablet with 802.11 Wi-Fi, Browser, and Ping diagnostics.',
    defaultPortCount: 1,
  },
  {
    type: 'smartphone',
    label: 'Smartphone',
    shortLabel: 'Smartphone',
    model: 'PT-PHN-5G',
    category: 'end-devices',
    categoryLabel: 'End Devices',
    description: 'Mobile wireless client with DHCP, DNS, Web Browser, and Email client.',
    defaultPortCount: 1,
  },

  // NETWORK DEVICES
  {
    type: 'hub',
    label: 'Ethernet Hub',
    shortLabel: 'Hub',
    model: 'PT-HUB-8P',
    category: 'network-devices',
    categoryLabel: 'Network Devices',
    description: 'Layer 1 multi-port repeater flooding all frames across every active port.',
    defaultPortCount: 6,
  },
  {
    type: 'switch-l2',
    label: 'Layer 2 Switch',
    shortLabel: 'L2 Switch',
    model: 'PT-SW-2960',
    category: 'network-devices',
    categoryLabel: 'Network Devices',
    description: 'Managed 8-port switch with MAC learning, 802.1Q VLANs, Trunking, STP & IOS CLI.',
    defaultPortCount: 8,
  },
  {
    type: 'switch-l3',
    label: 'Layer 3 Switch',
    shortLabel: 'L3 Switch',
    model: 'PT-SW-3560',
    category: 'network-devices',
    categoryLabel: 'Network Devices',
    description: 'Multilayer switch combining L2 VLAN switching with L3 routed uplinks & IOS CLI.',
    defaultPortCount: 8,
  },
  {
    type: 'router',
    label: 'Router',
    shortLabel: 'Router',
    model: 'PT-RTR-2911',
    category: 'network-devices',
    categoryLabel: 'Network Devices',
    description: 'Enterprise router with Gigabit, Fiber, Serial, Console ports, RIPv2/OSPF, NAT, ACLs & IOS CLI.',
    defaultPortCount: 6,
  },
  {
    type: 'wireless-router',
    label: 'Wireless Router',
    shortLabel: 'Wi-Fi Router',
    model: 'PT-WRT-300N',
    category: 'network-devices',
    categoryLabel: 'Network Devices',
    description: 'SOHO wireless gateway with WAN/LAN routing, built-in DHCP server, NAT, and WPA2 SSID.',
    defaultPortCount: 6,
  },
  {
    type: 'access-point',
    label: 'Access Point',
    shortLabel: 'Access Point',
    model: 'PT-AP-1240',
    category: 'network-devices',
    categoryLabel: 'Network Devices',
    description: '802.11 wireless bridge connecting wireless clients onto wired LAN segments.',
    defaultPortCount: 2,
  },
  {
    type: 'firewall',
    label: 'Firewall',
    shortLabel: 'Firewall',
    model: 'PT-ASA-5506',
    category: 'network-devices',
    categoryLabel: 'Network Devices',
    description: 'Security appliance enforcing Standard/Extended ACLs, port filters, and NAT policies.',
    defaultPortCount: 4,
  },
  {
    type: 'modem',
    label: 'Broadband Modem',
    shortLabel: 'Modem',
    model: 'PT-MOD-DOCSIS',
    category: 'network-devices',
    categoryLabel: 'Network Devices',
    description: 'Layer 1/2 transparent WAN bridge connecting local Ethernet to ISP serial/fiber.',
    defaultPortCount: 2,
  },
  {
    type: 'bridge',
    label: 'Network Bridge',
    shortLabel: 'Bridge',
    model: 'PT-BRG-2P',
    category: 'network-devices',
    categoryLabel: 'Network Devices',
    description: '2-port Layer 2 learning bridge separating collision domains.',
    defaultPortCount: 2,
  },
  {
    type: 'repeater',
    label: 'Signal Repeater',
    shortLabel: 'Repeater',
    model: 'PT-RPT-L1',
    category: 'network-devices',
    categoryLabel: 'Network Devices',
    description: 'Layer 1 signal regenerator extending copper/fiber span.',
    defaultPortCount: 2,
  },

  // NETWORK INFRASTRUCTURE
  {
    type: 'cloud',
    label: 'WAN Cloud',
    shortLabel: 'Cloud',
    model: 'PT-CLD-WAN',
    category: 'infrastructure',
    categoryLabel: 'Network Infrastructure',
    description: 'Multi-port WAN transit cloud bridging remote serial/fiber/Ethernet links.',
    defaultPortCount: 4,
  },
  {
    type: 'internet-cloud',
    label: 'Internet Cloud',
    shortLabel: 'Internet',
    model: 'PT-INET-GW',
    category: 'infrastructure',
    categoryLabel: 'Network Infrastructure',
    description: 'Simulated public Internet edge router/cloud node with loopback reachability.',
    defaultPortCount: 4,
  },
  {
    type: 'generic-network',
    label: 'Generic Network',
    shortLabel: 'Generic Net',
    model: 'PT-GEN-NET',
    category: 'infrastructure',
    categoryLabel: 'Network Infrastructure',
    description: 'General-purpose multi-port Layer 2/3 network segment.',
    defaultPortCount: 4,
  },
  {
    type: 'custom-device',
    label: 'Custom Device',
    shortLabel: 'Custom',
    model: 'PT-CUST-01',
    category: 'infrastructure',
    categoryLabel: 'Network Infrastructure',
    description: 'Configurable generic L3/L2 host with Ethernet, Fiber, and Serial interfaces.',
    defaultPortCount: 4,
  },
];

export const DEVICE_CATEGORIES: { id: DeviceCategory; label: string }[] = [
  { id: 'end-devices', label: 'End Devices' },
  { id: 'network-devices', label: 'Network Devices' },
  { id: 'infrastructure', label: 'Network Infrastructure' },
];

export const CABLE_TYPES: {
  id: CableType;
  label: string;
  description: string;
  allowedMedia: InterfaceMedium[];
}[] = [
  {
    id: 'straight-through',
    label: 'Copper Straight-Through',
    description: 'Standard Ethernet patch cable (PC/Router to Switch/Hub).',
    allowedMedia: ['ethernet'],
  },
  {
    id: 'crossover',
    label: 'Copper Crossover',
    description: 'Ethernet crossover (Switch-to-Switch, PC-to-PC, Router-to-Router).',
    allowedMedia: ['ethernet'],
  },
  {
    id: 'fiber',
    label: 'Fiber Optic',
    description: 'High-speed optical uplink between Fiber interfaces.',
    allowedMedia: ['fiber'],
  },
  {
    id: 'serial',
    label: 'Serial DCE/DTE',
    description: 'Point-to-point WAN serial link between Routers/Modems/Cloud.',
    allowedMedia: ['serial'],
  },
  {
    id: 'console',
    label: 'Console (RS-232)',
    description: 'Out-of-band management link to Router/Switch Console port.',
    allowedMedia: ['console', 'ethernet'],
  },
  {
    id: 'wireless',
    label: 'Wireless Link',
    description: '802.11 RF association between Wireless Client and AP/Wi-Fi Router.',
    allowedMedia: ['wireless'],
  },
];

export function getCatalogItem(type: DeviceType): DeviceCatalogItem {
  return DEVICE_CATALOG.find((item) => item.type === type) || DEVICE_CATALOG[0];
}
