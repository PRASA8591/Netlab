import { buildLabTopology } from '../engine/labValidator';
import { NETWORK_TEMPLATES } from './networkTemplates';
import { CCTV_TEMPLATES } from '../models/cctvCatalog';
import type { CareerJob } from '../types/itWorld';

export const CAREER_JOBS: CareerJob[] = [
  {
    id: 'job-01-no-internet',
    ticketNumber: 'TK-1041',
    customerName: 'Kavinda Fernando',
    company: 'Lanka Books Pvt Ltd',
    difficulty: 'beginner',
    xpReward: 120,
    estimatedMinutes: 10,
    mode: 'network',
    title: { en: 'Desktop PC Has No Remote / Internet Access', si: 'Desktop PC එකේ Internet/Remote සම්බන්ධතාවය නැත' },
    customerRequest: {
      en: '“My PC shows connected to the office switch, but I cannot reach our cloud server on the remote subnet.”',
      si: '“මගේ PC එක switch එකට සම්බන්ධ වී ඇත, නමුත් remote server එකට යාමට නොහැක.”',
    },
    description: {
      en: 'Inspect the workstation IPv4 configuration, identify the missing routing parameter, restore connectivity, and verify ping.',
      si: 'Workstation IPv4 සැකසුම පරීක්ෂා කර අඩු parameter එක නිවැරදි කර ping තහවුරු කරන්න.',
    },
    requiredEquipment: ['Workstation PC', 'Layer 2 Switch', 'Branch Router'],
    instructions: [
      { en: 'Inspect LAN-Host IP, subnet mask, and default gateway.', si: 'LAN-Host IP, mask සහ gateway පරීක්ෂා කරන්න.' },
      { en: 'Configure the router LAN interface IP as the default gateway.', si: 'Router LAN IP එක gateway ලෙස සකසන්න.' },
      { en: 'Verify ping succeeds to Remote-Server and validate job.', si: 'Remote-Server වෙත ping කර validate කරන්න.' },
    ],
    validatorId: 'val-l3-ip-gateway',
    buildStarterNetwork: () => buildLabTopology('lab-l3-ip-gateway'),
  },
  {
    id: 'job-02-office-printer',
    ticketNumber: 'TK-1048',
    customerName: 'Nimali Perera',
    company: 'Colombo Tax Advisors',
    difficulty: 'beginner',
    xpReward: 140,
    estimatedMinutes: 12,
    mode: 'network',
    title: { en: 'Install & Configure New Network Printer', si: 'නව Network Printer එකක් සවි කර සකසන්න' },
    customerRequest: {
      en: '“We unboxed a new laser printer for the accounts desk. Please assign it an IP and confirm staff PCs can reach it.”',
      si: '“ගිණුම් අංශයට නව network printer එකක් ගෙන ආවා. එයට IP එකක් දී staff PC වලින් සම්බන්ධ කරන්න.”',
    },
    description: {
      en: 'Assign an office LAN static IPv4 address to the network printer and verify reachability from a workstation.',
      si: 'Network printer එකට office LAN IP ලිපිනයක් ලබාදී PC එකකින් සම්බන්ධතාවය තහවුරු කරන්න.',
    },
    requiredEquipment: ['Network Laser Printer', 'Cat6 Patch Lead', 'Switch Port'],
    instructions: [
      { en: 'Inspect the office subnet used by staff PCs.', si: 'Staff PC භාවිතා කරන subnet එක බලන්න.' },
      { en: 'Set an unused static IP on the printer.', si: 'Printer එකට භාවිත නොකළ static IP එකක් දෙන්න.' },
      { en: 'Validate end-to-end connectivity.', si: 'සම්බන්ධතාවය validate කරන්න.' },
    ],
    validatorId: 'ch-printer-ok',
    buildStarterNetwork: () => {
      const tpl = (NETWORK_TEMPLATES.find((t) => t.id === 'tpl-office-printer') || NETWORK_TEMPLATES[0]).build();
      const prt = tpl.devices.find((d) => d.type === 'printer' || d.type === 'network-printer');
      if (prt && prt.interfaces[0]) prt.interfaces[0].ipAddress = '';
      return tpl;
    },
  },
  {
    id: 'job-03-small-office-lan',
    ticketNumber: 'TK-1055',
    customerName: 'Roshan Jayawardena',
    company: 'Kandy Fresh Exports',
    difficulty: 'intermediate',
    xpReward: 180,
    estimatedMinutes: 15,
    mode: 'network',
    title: { en: 'Small Company DHCP & DNS Rollout', si: 'කුඩා ආයතනයක DHCP සහ DNS ස්ථාපනය' },
    customerRequest: {
      en: '“Our staff keep losing network settings. Please enable centralized DHCP and verify DNS resolution works.”',
      si: '“අපේ කාර්යාලයේ DHCP සක්‍රිය කර DNS නිවැරදිව ක්‍රියා කරන බව තහවුරු කරන්න.”',
    },
    description: {
      en: 'Bring the office DHCP server online and point client workstations to the proper DNS server address.',
      si: 'Office DHCP server සක්‍රිය කර workstation DNS ලිපිනය නිවැරදිව සකසන්න.',
    },
    requiredEquipment: ['DHCP/DNS Server', 'Managed Switch', 'Client PCs'],
    instructions: [
      { en: 'Enable DHCP service on the office server.', si: 'Office server හි DHCP සක්‍රිය කරන්න.' },
      { en: 'Configure the client DNS server address.', si: 'Client DNS IP ලිපිනය සකසන්න.' },
      { en: 'Run validation to close the ticket.', si: 'Validation කර ticket එක අවසන් කරන්න.' },
    ],
    validatorId: 'val-l7-dhcp-dns',
    buildStarterNetwork: () => buildLabTopology('lab-l7-dhcp-dns'),
  },
  {
    id: 'job-04-ip-cctv-install',
    ticketNumber: 'TK-1062',
    customerName: 'Ruwan Silva',
    company: 'Galle Auto Care',
    difficulty: 'intermediate',
    xpReward: 200,
    estimatedMinutes: 18,
    mode: 'cctv',
    title: { en: 'Commission IP CCTV System & NVR Storage', si: 'IP CCTV පද්ධතිය සහ NVR HDD සැකසුම' },
    customerRequest: {
      en: '“Cameras are mounted and wired to the PoE switch, but live view shows no active recordings on the NVR.”',
      si: '“කැමරා PoE switch එකට සම්බන්ධ කර ඇත, නමුත් NVR එකේ කිසිවක් පටිගත නොවේ.”',
    },
    description: {
      en: 'Inspect the CCTV pipeline, initialize/format the surveillance HDD, check PoE power budget, and confirm recording.',
      si: 'PoE budget සහ HDD තත්ත්වය පරීක්ෂා කර සියලු කැමරා Recording තත්ත්වයට ගන්න.',
    },
    requiredEquipment: ['PoE+ Switch', '4x IP Cameras', 'NVR', 'Surveillance HDD'],
    instructions: [
      { en: 'Check camera link and PoE switch budget.', si: 'Camera link සහ PoE budget පරීක්ෂා කරන්න.' },
      { en: 'Format the surveillance HDD inside the CCTV Lab.', si: 'CCTV Lab තුළ HDD එක format කරන්න.' },
      { en: 'Confirm all cameras report ONLINE & RECORDING.', si: 'සියලු කැමරා RECORDING බව තහවුරු කරන්න.' },
    ],
    validatorId: 'ch-cctv-all-recording',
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
    id: 'job-05-warehouse-plan',
    ticketNumber: 'TK-1070',
    customerName: 'Dilshan Wickrama',
    company: 'Apex Logistics Warehouse',
    difficulty: 'advanced',
    xpReward: 260,
    estimatedMinutes: 25,
    mode: 'office',
    title: { en: 'Warehouse Combined Network + CCTV Infrastructure Plan', si: 'ගබඩාවක Network + CCTV ඒකාබද්ධ සැලසුම' },
    customerRequest: {
      en: '“We need one master floor plan combining office LAN, VLANs, IP cameras, NVR, cable schedule, and PoE budget PDF.”',
      si: '“කාර්යාල LAN, VLAN, IP කැමරා, NVR, cable schedule සහ PoE budget ඇතුළත් සම්පූර්ණ සැලසුමක් අවශ්‍යයි.”',
    },
    description: {
      en: 'Open the Virtual IT Office Builder to inspect, adjust camera coverage, review cable schedule & PoE headroom, and export the project report.',
      si: 'Virtual IT Office Builder විවෘත කර කැමරා ආවරණය, cable schedule සහ PoE budget පරීක්ෂා කර PDF වාර්තාව සාදන්න.',
    },
    requiredEquipment: ['Core L3 Switch', 'PoE+ Switch', 'NVR + RAID HDD', 'IP Dome/Bullet/PTZ', 'Cat6 Drums'],
    instructions: [
      { en: 'Open Virtual IT Office Builder and review rooms & equipment.', si: 'Virtual IT Office Builder විවෘත කර කාමර හා උපකරණ බලන්න.' },
      { en: 'Check CCTV Camera Coverage view for blind spots.', si: 'CCTV Coverage view මඟින් blind spots පරීක්ෂා කරන්න.' },
      { en: 'Review the generated Cable Schedule and PoE Budget.', si: 'Cable Schedule සහ PoE Budget පරීක්ෂා කරන්න.' },
    ],
    validatorId: 'job-office-reviewed',
  },
  {
    id: 'job-06-vlan-separation',
    ticketNumber: 'TK-1079',
    customerName: 'Tharushi Gunasekara',
    company: 'Metro Medical Clinic',
    difficulty: 'advanced',
    xpReward: 220,
    estimatedMinutes: 18,
    mode: 'network',
    title: { en: 'Department VLAN Separation', si: 'දෙපාර්තමේන්තු VLAN වෙන් කිරීම' },
    customerRequest: {
      en: '“The new front-desk PC was plugged into the wrong switch VLAN and cannot reach department resources.”',
      si: '“අලුත් PC එක වැරදි VLAN එකක ඇති බැවින් දෙපාර්තමේන්තු සේවා ලබාගත නොහැක.”',
    },
    description: {
      en: 'Place the switch access port into the proper VLAN ID so traffic stays segmented cleanly.',
      si: 'Switch access port එක නිවැරදි VLAN ID එකට මාරු කරන්න.',
    },
    requiredEquipment: ['Managed L2 Switch', 'Workstations'],
    instructions: [
      { en: 'Review existing VLAN 10 assignment on Fa0/1.', si: 'Fa0/1 හි VLAN 10 සැකසුම බලන්න.' },
      { en: 'Update Fa0/2 to join VLAN 10.', si: 'Fa0/2 ද VLAN 10 වෙත යොමු කරන්න.' },
      { en: 'Validate segmentation.', si: 'Validation කරන්න.' },
    ],
    validatorId: 'val-l5-vlan',
    buildStarterNetwork: () => buildLabTopology('lab-l5-vlan'),
  },
  {
    id: 'job-07-firewall-audit',
    ticketNumber: 'TK-1088',
    customerName: 'Suresh Rajapaksa',
    company: 'FinCore Holdings',
    difficulty: 'professional',
    xpReward: 280,
    estimatedMinutes: 20,
    mode: 'network',
    title: { en: 'Security Troubleshooting & ACL Mitigation', si: 'ආරක්ෂක දෝෂ නිරාකරණය සහ ACL වාර්තාව' },
    customerRequest: {
      en: '“External ping sweeps are reaching our internal LAN. Apply a firewall ACL rule blocking external ICMP.”',
      si: '“බාහිර ICMP පරීක්ෂණ අභ්‍යන්තර ජාලයට එයි. Firewall ACL මඟින් එය අවහිර කරන්න.”',
    },
    description: {
      en: 'Configure an extended ACL denying inbound external ICMP traffic on the perimeter firewall and validate.',
      si: 'Perimeter firewall එකේ inbound external ICMP deny කරන ACL එකක් යොදන්න.',
    },
    requiredEquipment: ['Perimeter Firewall', 'Edge Router', 'Internal Subnet'],
    instructions: [
      { en: 'Inspect external and internal IP ranges.', si: 'බාහිර හා අභ්‍යන්තර IP පරාසයන් බලන්න.' },
      { en: 'Add an inbound extended ACL denying ICMP.', si: 'ICMP deny කරන extended ACL එකක් එක් කරන්න.' },
      { en: 'Validate firewall blocking succeeds.', si: 'Firewall blocking තහවුරු කරන්න.' },
    ],
    validatorId: 'val-l9-firewall-acl',
    buildStarterNetwork: () => buildLabTopology('lab-l9-firewall-acl'),
  },
];
