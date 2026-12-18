import { isSameSubnet, isValidIPv4, isValidSubnetMask } from './ipUtils';
import { simulatePing } from './simulationEngine';
import type { BilingualText } from '../types/academy';
import type { NetworkDevice, TopologyState } from '../types/network';
import type { DesktopAppId } from '../components/modals/DeviceConfigModal';

export interface GuidedStepValidationResult {
  passed: boolean;
  feedback: BilingualText;
}

export interface GuidedStep {
  id: string;
  title: BilingualText;
  instruction: BilingualText;
  why: BilingualText;
  portHint?: string;
  autoOpenModal?: {
    deviceMatcher: (dev: NetworkDevice) => boolean;
    tab?: string;
    desktopApp?: DesktopAppId;
  };
  findTargetDevice?: (topology: TopologyState) => NetworkDevice | undefined;
  validate: (topology: TopologyState) => GuidedStepValidationResult;
}

export interface GuidedTrack {
  id: string;
  name: BilingualText;
  summary: BilingualText;
  steps: GuidedStep[];
}

function getAllConnectedDevices(topology: TopologyState, deviceId: string): boolean {
  return topology.connections.some(
    (c) => c.sourceDeviceId === deviceId || c.targetDeviceId === deviceId
  );
}

function getPcs(topology: TopologyState): NetworkDevice[] {
  return topology.devices.filter((d) => d.type === 'pc' || d.type === 'laptop');
}

function getSwitches(topology: TopologyState): NetworkDevice[] {
  return topology.devices.filter((d) => d.type === 'switch-l2' || d.type === 'switch-l3');
}

export const GUIDED_NETWORK_TRACKS: GuidedTrack[] = [
  {
    id: 'beginner-lan',
    name: {
      en: 'Track 1: Build Your First LAN (2 PCs + Switch)',
      si: 'පළමු පියවර: PC 2ක් සහ Switch LAN ජාලය සෑදීම',
    },
    summary: {
      en: '12 beginner-friendly guided steps from an empty canvas to verified Ping communication.',
      si: 'හිස් පුවරුවක සිට සාර්ථක Ping පරීක්ෂාවක් දක්වා ආධුනික පියවර 12ක මඟපෙන්වීම.',
    },
    steps: [
      {
        id: 'step-welcome',
        title: { en: 'Prepare Workspace', si: 'වැඩබිම සූදානම් කිරීම' },
        instruction: {
          en: 'You are in Guided Network Setup Mode. We will build a working 2-PC + Switch network step by step. Click Next when ready.',
          si: 'ඔබ මඟපෙන්වන ජාල සැකසුම් ප්‍රකාරයේ සිටී. අපි පියවරෙන් පියවර PC 2ක් සහ Switch ජාලයක් ගොඩනඟමු. ඉදිරියට යාමට Next ක්ලික් කරන්න.',
        },
        why: {
          en: 'Building a small Switch + 2 PCs LAN is the foundation of every office and enterprise network.',
          si: 'Switch එකක් සහ පරිගණක 2ක් සම්බන්ධ කිරීම සෑම කාර්යාල ජාලයකම මූලික පදනමයි.',
        },
        validate: () => ({
          passed: true,
          feedback: { en: 'Workspace ready!', si: 'වැඩබිම සූදානම්!' },
        }),
      },
      {
        id: 'step-add-switch',
        title: { en: 'Place a Layer 2 Switch', si: 'Layer 2 Switch එකක් එක් කරන්න' },
        instruction: {
          en: 'In the left Device Library under "Network Devices", drag or click "Layer 2 Switch" to add Switch-1 onto the canvas.',
          si: 'වම්පස ඇති "Network Devices" යටතේ "Layer 2 Switch" ක්ලික් කර හෝ ඇද දමා Switch එකක් එක් කරන්න.',
        },
        why: {
          en: 'A Switch connects multiple wired devices together and forwards Ethernet frames using MAC addresses.',
          si: 'Switch එකක් මගින් උපාංග කිහිපයක් එකට සම්බන්ධ කර MAC ලිපින අනුව දත්ත යවයි.',
        },
        portHint: 'Target: Add L2 Switch',
        validate: (topo) => {
          const sw = getSwitches(topo);
          return sw.length >= 1
            ? { passed: true, feedback: { en: `Detected ${sw[0].name} on canvas.`, si: `${sw[0].name} හඳුනා ගන්නා ලදී.` } }
            : {
                passed: false,
                feedback: {
                  en: 'Add at least 1 Layer 2 Switch from the left sidebar to continue.',
                  si: 'ඉදිරියට යාමට වම්පසින් Layer 2 Switch එකක් එක් කරන්න.',
                },
              };
        },
      },
      {
        id: 'step-add-pc1',
        title: { en: 'Add First Workstation (PC 1)', si: 'පළමු පරිගණකය (PC 1) එක් කරන්න' },
        instruction: {
          en: 'Under "End Devices", drag or click "PC Workstation" to add your first PC onto the left side of the Switch.',
          si: '"End Devices" යටතේ "PC Workstation" ක්ලික් කර Switch එකේ වම්පසට පළමු පරිගණකය එක් කරන්න.',
        },
        why: {
          en: 'End devices (PCs, Laptops) originate and receive user network traffic.',
          si: 'PC හෝ Laptop වැනි End Devices මගින් ජාල දත්ත නිර්මාණය කර ලබා ගනී.',
        },
        validate: (topo) => {
          const pcs = getPcs(topo);
          return pcs.length >= 1
            ? { passed: true, feedback: { en: `First host ready: ${pcs[0].name}.`, si: `පළමු උපාංගය සූදානම්: ${pcs[0].name}.` } }
            : {
                passed: false,
                feedback: { en: 'Add 1 PC Workstation from End Devices.', si: 'End Devices වලින් PC 1ක් එක් කරන්න.' },
              };
        },
      },
      {
        id: 'step-add-pc2',
        title: { en: 'Add Second Workstation (PC 2)', si: 'දෙවන පරිගණකය (PC 2) එක් කරන්න' },
        instruction: {
          en: 'Add a second "PC Workstation" on the right side of your Switch so we have two hosts to test.',
          si: 'පරීක්ෂා කිරීම සඳහා Switch එකේ දකුණුපසට දෙවන "PC Workstation" එකක් එක් කරන්න.',
        },
        why: {
          en: 'Communication always requires at least two endpoints on the network.',
          si: 'සන්නිවේදනයක් සඳහා අවම වශයෙන් ජාල උපාංග 2ක් අවශ්‍ය වේ.',
        },
        validate: (topo) => {
          const pcs = getPcs(topo);
          return pcs.length >= 2
            ? { passed: true, feedback: { en: `Found ${pcs[0].name} and ${pcs[1].name}.`, si: `${pcs[0].name} සහ ${pcs[1].name} හඳුනා ගන්නා ලදී.` } }
            : {
                passed: false,
                feedback: {
                  en: `Need 2 PC/Laptop workstations (currently ${pcs.length}).`,
                  si: `PC/Laptop 2ක් අවශ්‍යයි (දැනට ඇත්තේ ${pcs.length}කි).`,
                },
              };
        },
      },
      {
        id: 'step-power-check',
        title: { en: 'Verify All Devices Are Powered On', si: 'සියලු උපාංග ක්‍රියාත්මක බව තහවුරු කරන්න' },
        instruction: {
          en: 'Ensure the Switch and both PCs are Powered On (full brightness, not dimmed).',
          si: 'Switch එක සහ PC දෙකම Powered On (ක්‍රියාත්මක) තත්ත්වයේ ඇති බව තහවුරු කරන්න.',
        },
        why: {
          en: 'An unpowered network interface drops all Layer 1 electrical signals and keeps links down.',
          si: 'විදුලිය නොමැති උපාංගයක සම්බන්ධතා අක්‍රිය වේ.',
        },
        validate: (topo) => {
          const sw = getSwitches(topo)[0];
          const pcs = getPcs(topo);
          if (!sw || pcs.length < 2) {
            return { passed: false, feedback: { en: 'Place Switch and 2 PCs first.', si: 'පළමුව Switch සහ PC 2 එක් කරන්න.' } };
          }
          const off = [sw, pcs[0], pcs[1]].find((d) => !d.powerOn);
          return off
            ? { passed: false, feedback: { en: `${off.name} is powered off — turn it on in Properties.`, si: `${off.name} ක්‍රියා විරහිතයි — Properties හි On කරන්න.` } }
            : { passed: true, feedback: { en: 'All 3 devices are powered on.', si: 'උපාංග 3ම ක්‍රියාත්මකයි.' } };
        },
      },
      {
        id: 'step-cable-pc1',
        title: { en: 'Connect PC 1 to Switch', si: 'PC 1 Switch එකට සම්බන්ධ කරන්න' },
        instruction: {
          en: 'Select the "Connect" tool and "Copper Straight-Through" cable. Click PC 1 (eth0), then click the Switch (Fa0/1).',
          si: '"Connect" සහ "Copper Straight-Through" තෝරා, PC 1 (eth0) සිට Switch (Fa0/1) වෙත ක්ලික් කර සම්බන්ධ කරන්න.',
        },
        why: {
          en: 'Connecting unlike devices (PC to Switch) uses a Copper Straight-Through Ethernet patch cable.',
          si: 'PC එකක් Switch එකකට සම්බන්ධ කිරීමට Copper Straight-Through කේබලය භාවිතා වේ.',
        },
        portHint: 'Connect eth0 -> Switch Fa0/1',
        findTargetDevice: (topo) => getPcs(topo)[0],
        validate: (topo) => {
          const pc1 = getPcs(topo)[0];
          const sw = getSwitches(topo)[0];
          if (!pc1 || !sw) return { passed: false, feedback: { en: 'Missing PC 1 or Switch.', si: 'PC 1 හෝ Switch නොමැත.' } };
          const linked = topo.connections.some(
            (c) =>
              (c.sourceDeviceId === pc1.id && c.targetDeviceId === sw.id) ||
              (c.targetDeviceId === pc1.id && c.sourceDeviceId === sw.id)
          );
          return linked
            ? { passed: true, feedback: { en: `${pc1.name} is linked to ${sw.name}.`, si: `${pc1.name} සම්බන්ධ විය.` } }
            : {
                passed: false,
                feedback: {
                  en: `Connect ${pc1.name} to ${sw.name} using Copper Straight-Through cable.`,
                  si: `${pc1.name} සහ ${sw.name} කේබලයකින් සම්බන්ධ කරන්න.`,
                },
              };
        },
      },
      {
        id: 'step-cable-pc2',
        title: { en: 'Connect PC 2 to Switch', si: 'PC 2 Switch එකට සම්බන්ධ කරන්න' },
        instruction: {
          en: 'Keep the "Connect" tool selected. Click PC 2 (eth0), then click the Switch (Fa0/2) so the link turns green.',
          si: '"Connect" මෙවලමෙන් PC 2 (eth0) සිට Switch (Fa0/2) වෙත සම්බන්ධ කරන්න (කොළ පැහැති සබැඳියක් දිස්වේ).',
        },
        why: {
          en: 'Each PC needs its own dedicated Switch port so frames can be switched without collisions.',
          si: 'සෑම PC එකකටම වෙනම Switch Port එකක් තිබීමෙන් ගැටුම් (Collisions) වළකී.',
        },
        portHint: 'Connect eth0 -> Switch Fa0/2',
        findTargetDevice: (topo) => getPcs(topo)[1],
        validate: (topo) => {
          const pc2 = getPcs(topo)[1];
          const sw = getSwitches(topo)[0];
          if (!pc2 || !sw) return { passed: false, feedback: { en: 'Missing PC 2 or Switch.', si: 'PC 2 හෝ Switch නොමැත.' } };
          const linked = topo.connections.some(
            (c) =>
              (c.sourceDeviceId === pc2.id && c.targetDeviceId === sw.id) ||
              (c.targetDeviceId === pc2.id && c.sourceDeviceId === sw.id)
          );
          return linked
            ? { passed: true, feedback: { en: `${pc2.name} is linked to ${sw.name}.`, si: `${pc2.name} සම්බන්ධ විය.` } }
            : {
                passed: false,
                feedback: {
                  en: `Connect ${pc2.name} to ${sw.name} to light up the second link.`,
                  si: `${pc2.name} සහ ${sw.name} සම්බන්ධ කරන්න.`,
                },
              };
        },
      },
      {
        id: 'step-ip-pc1',
        title: { en: 'Assign IPv4 Address to PC 1', si: 'PC 1 සඳහා IP ලිපිනය යොදන්න' },
        instruction: {
          en: 'Double-click PC 1 -> IP Configuration (or click Open IP Settings below) and set eth0 IPv4 = 192.168.1.10 and Mask = 255.255.255.0.',
          si: 'PC 1 මත double-click කර IPv4 = 192.168.1.10 සහ Subnet Mask = 255.255.255.0 ලබා දෙන්න.',
        },
        why: {
          en: 'Without a valid IPv4 address and Subnet Mask, the computer cannot send Layer 3 IP packets.',
          si: 'වලංගු IPv4 ලිපිනයක් සහ Subnet Mask එකක් නොමැතිව IP දත්ත යැවිය නොහැක.',
        },
        portHint: 'Set IP: 192.168.1.10',
        findTargetDevice: (topo) => getPcs(topo)[0],
        autoOpenModal: {
          deviceMatcher: (d) => d.type === 'pc' || d.type === 'laptop',
          tab: 'desktop',
          desktopApp: 'ip',
        },
        validate: (topo) => {
          const pc1 = getPcs(topo)[0];
          const iface = pc1?.interfaces.find((i) => i.isL3 && i.ipAddress.trim());
          if (!pc1 || !iface || !isValidIPv4(iface.ipAddress) || !isValidSubnetMask(iface.subnetMask)) {
            return {
              passed: false,
              feedback: {
                en: `Assign a valid IPv4 (e.g. 192.168.1.10) & Mask (255.255.255.0) to ${pc1?.name || 'PC 1'}.`,
                si: `${pc1?.name || 'PC 1'} සඳහා වලංගු IPv4 (උදා: 192.168.1.10) සහ Mask යොදන්න.`,
              },
            };
          }
          return {
            passed: true,
            feedback: {
              en: `${pc1.name} configured with ${iface.ipAddress} (${iface.subnetMask}).`,
              si: `${pc1.name} සඳහා ${iface.ipAddress} යොදා ඇත.`,
            },
          };
        },
      },
      {
        id: 'step-ip-pc2',
        title: { en: 'Assign Same-Subnet IP to PC 2', si: 'PC 2 සඳහා එකම ජාලයේ IP යොදන්න' },
        instruction: {
          en: 'Double-click PC 2 -> IP Configuration and give it a unique IP in the same subnet as PC 1 (for example 192.168.1.11 / 255.255.255.0).',
          si: 'PC 2 සඳහා PC 1 හි Subnet එකටම අයත් වෙනත් IP එකක් (උදා: 192.168.1.11 / 255.255.255.0) යොදන්න.',
        },
        why: {
          en: 'Hosts on the same Switch without a Router must share the same Subnet Network ID and never duplicate IP addresses.',
          si: 'Router එකක් නොමැති විට එකම Switch එකේ ඇති උපාංග එකම Subnet එකේ වෙනස් IP ලිපින දැරිය යුතුය.',
        },
        portHint: 'Set IP: 192.168.1.11',
        findTargetDevice: (topo) => getPcs(topo)[1],
        autoOpenModal: {
          deviceMatcher: (d) => d.type === 'pc' || d.type === 'laptop',
          tab: 'desktop',
          desktopApp: 'ip',
        },
        validate: (topo) => {
          const pcs = getPcs(topo);
          const pc1 = pcs[0];
          const pc2 = pcs[1];
          const if1 = pc1?.interfaces.find((i) => i.isL3 && isValidIPv4(i.ipAddress));
          const if2 = pc2?.interfaces.find((i) => i.isL3 && isValidIPv4(i.ipAddress));
          if (!if1 || !if2) {
            return {
              passed: false,
              feedback: { en: 'Configure a valid IPv4 address on PC 2.', si: 'PC 2 සඳහා වලංගු IPv4 ලිපිනයක් යොදන්න.' },
            };
          }
          if (if1.ipAddress.trim() === if2.ipAddress.trim()) {
            return {
              passed: false,
              feedback: { en: 'Duplicate IP conflict! PC 2 IP must differ from PC 1.', si: 'IP ගැටුමක්! PC 1 සහ PC 2 IP වෙනස් විය යුතුය.' },
            };
          }
          if (!isSameSubnet(if1.ipAddress, if1.subnetMask, if2.ipAddress)) {
            return {
              passed: false,
              feedback: {
                en: `Wrong subnet! ${if2.ipAddress} is not in the same subnet as ${if1.ipAddress}.`,
                si: `වැරදි Subnet! ${if2.ipAddress} සහ ${if1.ipAddress} එකම ජාලයේ නොවේ.`,
              },
            };
          }
          return {
            passed: true,
            feedback: {
              en: `Both PCs share the same subnet (${if1.ipAddress} & ${if2.ipAddress}).`,
              si: `PC 2කම එකම Subnet එකේ ඇත (${if1.ipAddress} සහ ${if2.ipAddress}).`,
            },
          };
        },
      },
      {
        id: 'step-switch-ports-up',
        title: { en: 'Verify Switch Links Are Active', si: 'Switch සබැඳි සක්‍රිය බව පරීක්ෂා කරන්න' },
        instruction: {
          en: 'Check the canvas links: ensure both cables are solid/animated green and neither PC interface is Shutdown.',
          si: 'Canvas හි කේබල් දෙකම කොළ පැහැයෙන් ක්‍රියාත්මක බව තහවුරු කරන්න.',
        },
        why: {
          en: 'If any port is administratively shut down, ARP and ICMP frames cannot cross the link.',
          si: 'Port එකක් Shutdown නම් ARP හෝ ICMP දත්ත ගමන් කළ නොහැක.',
        },
        findTargetDevice: (topo) => getSwitches(topo)[0],
        validate: (topo) => {
          const pcs = getPcs(topo);
          const allPcsUp = pcs.slice(0, 2).every((p) => {
            const l3 = p.interfaces.find((i) => i.isL3 && isValidIPv4(i.ipAddress));
            return Boolean(p.powerOn && l3?.adminUp && getAllConnectedDevices(topo, p.id));
          });
          return allPcsUp
            ? { passed: true, feedback: { en: 'Physical & Data Link layers verified Up.', si: 'භෞතික සහ සබැඳි ස්ථර සක්‍රියයි.' } }
            : {
                passed: false,
                feedback: { en: 'One or more host ports/links are down or unplugged.', si: 'උපාංග Port හෝ කේබලයක් අක්‍රියයි.' },
              };
        },
      },
      {
        id: 'step-ping-test',
        title: { en: 'Test Live ICMP Ping', si: 'ICMP Ping පරීක්ෂාව සිදු කරන්න' },
        instruction: {
          en: 'Click "Ping Test" in the toolbar, click PC 1, then click PC 2 — OR click Next to verify live simulated Ping between PC 1 and PC 2.',
          si: 'Toolbar හි "Ping Test" ක්ලික් කර PC 1 සිට PC 2 වෙත Ping කරන්න.',
        },
        why: {
          en: 'Ping sends an ICMP Echo Request and waits for an Echo Reply to prove end-to-end L2 ARP and L3 IP connectivity.',
          si: 'Ping මගින් ARP සහ IP සම්බන්ධතාවය දෙපසටම නිවැරදිව වැඩ කරන බව තහවුරු කරයි.',
        },
        findTargetDevice: (topo) => getPcs(topo)[0],
        validate: (topo) => {
          const pcs = getPcs(topo);
          const pc1 = pcs[0];
          const pc2 = pcs[1];
          const ip2 = pc2?.interfaces.find((i) => i.isL3 && isValidIPv4(i.ipAddress))?.ipAddress;
          if (!pc1 || !pc2 || !ip2) {
            return { passed: false, feedback: { en: 'Finish configuring both PCs first.', si: 'පළමුව PC 2ම වින්‍යාස කරන්න.' } };
          }
          const ping = simulatePing(pc1.id, ip2, topo.devices, topo.connections);
          return ping.success
            ? {
                passed: true,
                feedback: {
                  en: `Ping ${pc1.name} -> ${ip2} succeeded (${ping.rttMs}ms)!`,
                  si: `Ping ${pc1.name} -> ${ip2} සාර්ථකයි (${ping.rttMs}ms)!`,
                },
              }
            : {
                passed: false,
                feedback: {
                  en: `Ping check failed: ${ping.errorReason}`,
                  si: `Ping අසාර්ථකයි: ${ping.errorReason}`,
                },
              };
        },
      },
      {
        id: 'step-complete',
        title: { en: 'Setup Complete!', si: 'ජාල සැකසීම සම්පූර්ණයි!' },
        instruction: {
          en: 'Congratulations! You built, wired, IP-configured, and verified your LAN. Try adding a Server or Switch to Router next, or save your project!',
          si: 'සුබ පැතුම්! ඔබ සාර්ථකව LAN ජාලය ගොඩනඟා පරීක්ෂා කළා. ඔබේ ව්‍යාපෘතිය Save කරන්න!',
        },
        why: {
          en: 'You now understand Layer 1 cabling, Layer 2 switching, Layer 3 IP subnetting, and ICMP verification.',
          si: 'ඔබ දැන් කේබල් සම්බන්ධතා, Switching, IP ලිපින යෙදීම සහ Ping පරීක්ෂාව ප්‍රායෝගිකව ඉගෙන ගත්තා.',
        },
        validate: () => ({
          passed: true,
          feedback: { en: 'Track completed!', si: 'පුහුණුව සම්පූර්ණයි!' },
        }),
      },
    ],
  },
];
