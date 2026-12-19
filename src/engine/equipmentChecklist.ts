import type { BilingualText } from '../types/academy';
import type { CctvTopologyState } from '../types/cctv';
import type { GuidedTrack } from './guidedSetupEngine';
import type { CctvGuidedTask } from '../data/cctvGuidedCatalog';

export interface EquipmentChecklistItem {
  id: string;
  item: BilingualText;
  quantity: string;
  purpose: BilingualText;
  compatibilityNote: BilingualText;
  required: boolean;
}

export interface EquipmentChecklistBundle {
  taskTitle: BilingualText;
  summary: BilingualText;
  cableGuidance: BilingualText;
  powerBudgetNote?: BilingualText;
  items: EquipmentChecklistItem[];
}

export function buildNetworkEquipmentChecklist(track: GuidedTrack): EquipmentChecklistBundle {
  const items: EquipmentChecklistItem[] = [];

  for (const spec of track.requiredDevices ?? []) {
    const purposeMap: Record<string, BilingualText> = {
      pc: {
        en: 'End-user workstation to test IP addressing, ping, web, SMB, FTP, and printing.',
        si: 'IP, Ping, Web, SMB, FTP සහ Print පරීක්ෂා කරන පරිගණකය.',
      },
      laptop: {
        en: 'Mobile client device supporting wired Ethernet and Wi-Fi links.',
        si: 'Ethernet සහ Wi-Fi යන දෙකම සඳහා සහය දෙන ජංගම පරිගණකය.',
      },
      'switch-l2': {
        en: 'Layer-2 switch interconnecting LAN hosts and isolating VLANs.',
        si: 'LAN උපාංග සම්බන්ධ කරන සහ VLAN වෙන් කරන Layer-2 Switch.',
      },
      'switch-l3': {
        en: 'Managed Layer-3 core switch supporting Inter-VLAN routing.',
        si: 'Inter-VLAN routing සඳහා Layer-3 Switch.',
      },
      router: {
        en: 'Layer-3 router forwarding packets between subnets, WAN links, and NAT.',
        si: 'උපජාල අතර සහ WAN/NAT හරහා දත්ත යොමු කරන Router.',
      },
      'wireless-router': {
        en: 'Combined Wi-Fi AP, LAN switch, and broadband gateway router.',
        si: 'Wi-Fi AP, Switch සහ Gateway එක්කර ඇති Wireless Router.',
      },
      'access-point': {
        en: 'Dedicated Wi-Fi Access Point broadcasting secured SSID.',
        si: 'ආරක්ෂිත Wi-Fi SSID විකාශනය කරන Access Point.',
      },
      server: {
        en: 'Enterprise server providing DHCP, DNS, HTTP/HTTPS, FTP, SMB, and Email.',
        si: 'DHCP, DNS, HTTP/HTTPS, FTP, SMB, Email සපයන Server.',
      },
      firewall: {
        en: 'Security appliance enforcing ACL permit/deny rules across zones.',
        si: 'ACL ආරක්ෂක නීති ක්‍රියාත්මක කරන Firewall.',
      },
      'network-printer': {
        en: 'Shared wired/Wi-Fi printer accepting network print queues.',
        si: 'ජාල මුද්‍රණ කටයුතු භාරගන්නා Network Printer.',
      },
      hub: {
        en: 'Legacy shared Layer-1 hub for collision-domain study.',
        si: 'Layer-1 Hub පුහුණු උපාංගය.',
      },
    };
    items.push({
      id: `req-${spec.type}-${spec.label.en}`,
      item: spec.label,
      quantity: `${spec.count}×`,
      purpose: purposeMap[spec.type] || {
        en: 'Required topology device for this guided lab.',
        si: 'මෙම කාර්යය සඳහා අවශ්‍ය ජාල උපාංගය.',
      },
      compatibilityNote: spec.suggestedIp
        ? { en: `Suggested IP: ${spec.suggestedIp}`, si: `යෝජිත IP: ${spec.suggestedIp}` }
        : { en: 'Verify free Ethernet/Wi-Fi port capacity.', si: 'ප්‍රමාණවත් Port ඇති බව තහවුරු කරන්න.' },
      required: true,
    });
  }

  if (track.requiredCables?.en) {
    items.push({
      id: 'cables',
      item: { en: 'Patch Cables & Media', si: 'කේබල් සහ සම්බන්ධක' },
      quantity: 'As needed',
      purpose: track.requiredCables,
      compatibilityNote: {
        en: 'Copper Cat6 runs should stay <= 100 m; use Fiber Optic for longer building backbones.',
        si: 'Cat6 තඹ කේබල් මීටර් 100ට අඩුවෙන් තබන්න; දිගු දුර සඳහා Fiber භාවිතා කරන්න.',
      },
      required: true,
    });
  }

  items.push({
    id: 'labeling',
    item: { en: 'Cable Labels & Port Map', si: 'කේබල් ලේබල් සහ සටහන්' },
    quantity: '1 set',
    purpose: {
      en: 'Recommended in real deployments to document IP addresses, VLANs, and switch ports.',
      si: 'සැබෑ ස්ථාපනයන්හිදී IP, VLAN සහ Port හඳුනාගැනීමට උපකාරී වේ.',
    },
    compatibilityNote: { en: 'Optional hardware planning aid.', si: 'අමතර සැලසුම් උපකාරකය.' },
    required: false,
  });

  return {
    taskTitle: track.name,
    summary: track.summary,
    cableGuidance: {
      en: 'Match Straight-Through (PC↔Switch, Switch↔Router), Crossover (Switch↔Switch, PC↔PC), or Fiber Optic (long-distance trunks). Keep Cat6 <= 100 m.',
      si: 'නිවැරදි කේබල් වර්ගය තෝරන්න (Straight-Through / Crossover / Fiber). Cat6 දිග 100 m ට අඩු කරන්න.',
    },
    items,
  };
}

export function buildCctvEquipmentChecklist(
  task: CctvGuidedTask,
  topology?: CctvTopologyState
): EquipmentChecklistBundle {
  const cams = topology?.devices.filter((d) => d.category === 'cameras') || [];
  const totalPoeWatts = cams
    .filter((c) => c.cameraConfig?.signalType === 'ip' && !c.cameraConfig.localPowerAdapter)
    .reduce((sum, c) => sum + (c.cameraConfig?.poeDrawWatts || 9), 0);

  const recommendedBudget = Math.max(60, Math.ceil((totalPoeWatts * 1.25) / 10) * 10);

  const items: EquipmentChecklistItem[] = [
    {
      id: 'cctv-devices',
      item: { en: 'Core CCTV Equipment', si: 'මූලික CCTV උපකරණ' },
      quantity: 'See spec',
      purpose: task.recommendedDevices,
      compatibilityNote: {
        en: 'Confirm cameras match recorder type (BNC Analog -> DVR/XVR, IP -> NVR/XVR).',
        si: 'කැමරා වර්ගය Recorder එකට ගැළපෙන බව තහවුරු කරන්න.',
      },
      required: true,
    },
    {
      id: 'cctv-cables',
      item: { en: 'Cables & Connectors', si: 'කේබල් සහ Connectors' },
      quantity: 'Per camera run',
      purpose: task.requiredCables,
      compatibilityNote: {
        en: 'Cat6 pure copper <= 100 m per IP/PoE run; RG59/RG6 coaxial + BNC for Analog runs.',
        si: 'IP/PoE සඳහා Cat6 (<= 100 m); Analog සඳහා RG59/RG6 BNC.',
      },
      required: true,
    },
    {
      id: 'cctv-power',
      item: { en: 'Power Supply / PoE Budget', si: 'බල සැපයුම / PoE Budget' },
      quantity: totalPoeWatts > 0 ? `${recommendedBudget}W+` : '12V DC / PoE',
      purpose: {
        en: 'Ensures every camera boots cleanly including night-vision IR LED peak draw.',
        si: 'IR රාත්‍රී දර්ශන අවස්ථාවලදීද කැමරා ස්ථාවරව ක්‍රියාත්මක කිරීමට.',
      },
      compatibilityNote: {
        en:
          totalPoeWatts > 0
            ? `Current canvas IP cameras need ~${totalPoeWatts}W. Size PoE switch >= ${recommendedBudget}W (25% headroom).`
            : 'Use regulated 12V DC adapters (1A–2A per analog/local camera) or size PoE with 25% headroom.',
        si:
          totalPoeWatts > 0
            ? `වර්තමාන IP කැමරා ~${totalPoeWatts}W ගනී. ${recommendedBudget}W+ PoE Switch එකක් තෝරන්න.`
            : 'PoE සඳහා 25% අමතර ධාරිතාවයක් තබන්න; Analog සඳහා 12V DC භාවිතා කරන්න.',
      },
      required: true,
    },
    {
      id: 'cctv-storage',
      item: { en: 'Surveillance-Grade HDD', si: 'Surveillance HDD' },
      quantity: '1× 1TB–8TB+',
      purpose: {
        en: 'Continuous 24/7 write-rated disk for DVR/NVR recording retention.',
        si: '24/7 අඛණ්ඩව වීඩියෝ පටිගත කිරීමට සුදුසු HDD.',
      },
      compatibilityNote: {
        en: 'Format inside the DVR/NVR before expecting recording to start.',
        si: 'පටිගත කිරීම ආරම්භ කිරීමට පෙර HDD Format කරන්න.',
      },
      required: true,
    },
    {
      id: 'cctv-display',
      item: { en: 'HDMI / VGA Display Monitor', si: 'HDMI / VGA මොනිටරය' },
      quantity: '1×',
      purpose: {
        en: 'Local live view, playback review, and recorder setup console.',
        si: 'දේශීයව කැමරා දර්ශන සහ සැකසුම් නැරඹීමට.',
      },
      compatibilityNote: {
        en: 'Confirm matching HDMI or VGA cable between recorder and monitor.',
        si: 'Recorder සහ Monitor අතර ගැළපෙන HDMI/VGA කේබලයක් යොදන්න.',
      },
      required: false,
    },
  ];

  return {
    taskTitle: task.name,
    summary: task.summary,
    cableGuidance: {
      en: 'Keep Cat6 PoE runs <= 100 m (solid pure copper, avoid CCA for PoE). Keep AC mains separated from analog coax to reduce interference.',
      si: 'Cat6 PoE දිග 100 m ට අඩුවෙන් තබන්න. AC විදුලි වයර්වලින් Coax කේබල් ඈත් කරන්න.',
    },
    powerBudgetNote: {
      en:
        totalPoeWatts > 0
          ? `Canvas PoE Load: ${totalPoeWatts}W active request · Recommended switch rating: >= ${recommendedBudget}W (with 25% safety margin).`
          : 'Always calculate peak IR-on + PTZ wattage and keep 20–25% PoE headroom.',
      si:
        totalPoeWatts > 0
          ? `වර්තමාන PoE බර: ${totalPoeWatts}W · නිර්දේශිත Switch ධාරිතාව: ${recommendedBudget}W+.`
          : 'රාත්‍රී IR සහ PTZ බලය ඇතුළුව 25% අමතර PoE ධාරිතාවක් තබන්න.',
    },
    items,
  };
}
