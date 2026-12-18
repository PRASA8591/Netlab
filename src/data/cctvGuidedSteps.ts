import type { BilingualText } from '../types/academy';
import type { CctvSystemDiagnostics, CctvTopologyState } from '../types/cctv';

export interface CctvGuidedStep {
  id: string;
  stepNumber: number;
  title: BilingualText;
  instruction: BilingualText;
  why: BilingualText;
  targetCategory?: 'cameras' | 'recorders' | 'network' | 'display' | 'storage' | 'preview';
  findTargetDeviceId?: (topology: CctvTopologyState) => string | undefined;
  validate: (
    topology: CctvTopologyState,
    diagnostics: CctvSystemDiagnostics,
    hasOpenedPreview: boolean
  ) => { passed: boolean; statusText: BilingualText };
}

export type CctvGuidedModeId =
  | 'basic-analog'
  | 'ip-cctv'
  | 'poe-cctv'
  | 'hybrid-cctv'
  | 'small-shop'
  | 'office-cctv'
  | 'custom-cctv';

export interface CctvGuidedModeTrack {
  id: CctvGuidedModeId;
  name: BilingualText;
  summary: BilingualText;
  recommendedDevices: BilingualText;
  steps: CctvGuidedStep[];
}

export const CCTV_GUIDED_STEPS: CctvGuidedStep[] = [
  {
    id: 'cctv-step-1-mode',
    stepNumber: 1,
    title: {
      en: 'Choose CCTV System Architecture',
      si: 'CCTV පද්ධති ආකෘතිය තෝරන්න',
    },
    instruction: {
      en: 'Select the CCTV System Mode in the top bar (Analog, IP + PoE Switch, Direct PoE NVR, or Hybrid DVR).',
      si: 'ඉහළ තීරුවෙන් CCTV පද්ධති ක්‍රමය (Analog, IP + PoE Switch, Direct PoE NVR, හෝ Hybrid DVR) තෝරන්න.',
    },
    why: {
      en: 'Analog systems use BNC coaxial cables and DVRs, whereas IP systems use Ethernet cables, PoE switches/NVRs, and IP addressing.',
      si: 'Analog පද්ධති BNC රැහැන් සහ DVR භාවිතා කරන අතර, IP පද්ධති Ethernet රැහැන්, PoE සහ IP ලිපින භාවිතා කරයි.',
    },
    validate: (topology) => ({
      passed: Boolean(topology.systemMode),
      statusText: {
        en: `Active mode: ${topology.systemMode.toUpperCase()}`,
        si: `තෝරාගත් ක්‍රමය: ${topology.systemMode.toUpperCase()}`,
      },
    }),
  },
  {
    id: 'cctv-step-2-cameras',
    stepNumber: 2,
    title: {
      en: 'Place Surveillance Cameras',
      si: 'ආරක්ෂක කැමරා කැන්වසයට එක් කරන්න',
    },
    instruction: {
      en: 'Add at least 2 cameras from the Cameras library (IP Bullet/Dome/PTZ for IP/Direct PoE, or Analog Bullet/Dome for Analog mode).',
      si: 'වම් පස කැමරා ලැයිස්තුවෙන් අවම වශයෙන් කැමරා 2ක් කැන්වසයට එක් කරන්න.',
    },
    why: {
      en: 'Matching camera signal type (Analog vs IP) to your recorder determines cable type, power method, and distance.',
      si: 'ඔබගේ රෙකෝඩරයට ගැළපෙන කැමරා වර්ගය තෝරාගැනීම නිවැරදි සම්බන්ධතාවය සඳහා අත්‍යවශ්‍ය වේ.',
    },
    targetCategory: 'cameras',
    validate: (topology) => {
      const cams = topology.devices.filter((d) => d.category === 'cameras');
      return {
        passed: cams.length >= 2,
        statusText: {
          en: `${cams.length} / 2 cameras placed`,
          si: `කැමරා ${cams.length} / 2ක් එක් කර ඇත`,
        },
      };
    },
  },
  {
    id: 'cctv-step-3-recorder',
    stepNumber: 3,
    title: {
      en: 'Add DVR, NVR, or Hybrid DVR',
      si: 'DVR, NVR, හෝ Hybrid DVR රෙකෝඩරයක් එක් කරන්න',
    },
    instruction: {
      en: 'Add the matching recorder from the Recorders category (DVR for Analog, NVR for IP, Hybrid XVR for both).',
      si: 'Recorders කාණ්ඩයෙන් ගැළපෙන රෙකෝඩරය (DVR / NVR / Hybrid XVR) කැන්වසයට එක් කරන්න.',
    },
    why: {
      en: 'The recorder receives video feeds from every camera, encodes video onto the hard disk, and outputs live views to the monitor.',
      si: 'සියලු කැමරා වල වීඩියෝ සංඥා ලබාගෙන දෘඪ තැටියේ ගබඩා කර මොනිටරයට ලබාදෙන්නේ රෙකෝඩරය මගිනි.',
    },
    targetCategory: 'recorders',
    validate: (topology) => {
      const recs = topology.devices.filter((d) => d.category === 'recorders');
      return {
        passed: recs.length >= 1,
        statusText: {
          en: recs.length >= 1 ? `Recorder ready: ${recs[0].name}` : 'No DVR/NVR added yet',
          si: recs.length >= 1 ? `රෙකෝඩරය සූදානම්: ${recs[0].name}` : 'තවම DVR/NVR එක් කර නැත',
        },
      };
    },
  },
  {
    id: 'cctv-step-4-infra',
    stepNumber: 4,
    title: {
      en: 'Add PoE Switch / Storage HDD / Monitor',
      si: 'PoE Switch, HDD සහ CCTV මොනිටරය එක් කරන්න',
    },
    instruction: {
      en: 'Ensure your design includes a Surveillance HDD (Storage), a CCTV Monitor (Display), and a PoE Switch if using IP mode.',
      si: 'Surveillance HDD ගබඩාවක්, CCTV මොනිටරයක් සහ IP ක්‍රමය සඳහා PoE Switch එකක් එක් කරන්න.',
    },
    why: {
      en: 'A PoE Switch powers IP cameras over Cat6 cable, the HDD stores video recordings, and the Monitor displays multi-camera grids.',
      si: 'PoE Switch මගින් IP කැමරාවලට විදුලි බලය ලබාදේ, HDD හි වීඩියෝ ගබඩා වේ, සහ මොනිටරයේ දර්ශන පෙනේ.',
    },
    targetCategory: 'storage',
    validate: (topology) => {
      const hasHdd = topology.devices.some((d) => d.type === 'hdd-storage');
      const hasMon = topology.devices.some((d) => d.type === 'cctv-monitor');
      const hasSwOrDirect =
        topology.systemMode !== 'ip' ||
        topology.devices.some((d) => d.type === 'poe-switch' || d.type === 'ethernet-switch');
      const passed = hasHdd && hasMon && hasSwOrDirect;
      return {
        passed,
        statusText: {
          en: `HDD: ${hasHdd ? 'Yes' : 'No'} · Monitor: ${hasMon ? 'Yes' : 'No'} · Network Switch: ${hasSwOrDirect ? 'OK' : 'Needed'}`,
          si: `HDD: ${hasHdd ? 'ඇත' : 'නැත'} · Monitor: ${hasMon ? 'ඇත' : 'නැත'} · Switch: ${hasSwOrDirect ? 'හරි' : 'අවශ්‍යයි'}`,
        },
      };
    },
  },
  {
    id: 'cctv-step-5-cables',
    stepNumber: 5,
    title: {
      en: 'Connect Cameras, HDD & Monitor Cables',
      si: 'කැමරා, HDD සහ මොනිටර රැහැන් සම්බන්ධ කරන්න',
    },
    instruction: {
      en: 'Wire cameras to the PoE Switch or DVR/NVR, connect the HDD via SATA Storage Link, and link Monitor via HDMI/VGA.',
      si: 'කැමරා Switch/DVR/NVR වෙතද, HDD එක SATA මගින්ද, මොනිටරය HDMI මගින්ද රැහැන්ගත කරන්න.',
    },
    why: {
      en: 'Each CCTV port accepts a specific physical medium (BNC for analog, RJ45/PoE for IP, SATA for storage, HDMI for video display).',
      si: 'එක් එක් CCTV තොට සඳහා නිවැරදි රැහැන් වර්ගය (BNC, Cat6 PoE, SATA, HDMI) භාවිතා කළ යුතුය.',
    },
    findTargetDeviceId: (topo) => topo.devices.find((d) => d.category === 'recorders')?.id,
    validate: (topology) => {
      const hasSata = topology.connections.some((c) => c.cableType === 'sata-storage');
      const hasHdmi = topology.connections.some((c) => c.cableType === 'hdmi-vga');
      const camLinks = topology.connections.filter(
        (c) =>
          c.cableType === 'bnc' ||
          c.cableType === 'ethernet-poe' ||
          c.cableType === 'ethernet'
      ).length;
      const passed = hasSata && hasHdmi && camLinks >= 2;
      return {
        passed,
        statusText: {
          en: `Camera/Net Links: ${camLinks} · SATA: ${hasSata ? 'Linked' : 'Missing'} · HDMI: ${hasHdmi ? 'Linked' : 'Missing'}`,
          si: `කැමරා/ජාල සබැඳි: ${camLinks} · SATA: ${hasSata ? 'හරි' : 'නැත'} · HDMI: ${hasHdmi ? 'හරි' : 'නැත'}`,
        },
      };
    },
  },
  {
    id: 'cctv-step-6-cam-ips',
    stepNumber: 6,
    title: {
      en: 'Verify Camera Power & IP Addresses',
      si: 'කැමරා බලය සහ IP ලිපින පරීක්ෂා කරන්න',
    },
    instruction: {
      en: 'Select each camera to ensure it has power (PoE within switch budget or 12V adapter) and IP cameras have unique same-subnet IPs.',
      si: 'සෑම කැමරාවක්ම තෝරා නිවැරදි විදුලි බලය (PoE හෝ 12V) සහ IP කැමරා සඳහා අද්විතීය IP ලිපින ඇති බව තහවුරු කරන්න.',
    },
    why: {
      en: 'Unpowered cameras or duplicate IP addresses prevent the NVR from discovering and streaming camera video.',
      si: 'බලය නොමැති වීම හෝ එකම IP ලිපිනය කැමරා දෙකකට ලබාදීම නිසා වීඩියෝ සංඥා අක්‍රිය වේ.',
    },
    findTargetDeviceId: (topo) => topo.devices.find((d) => d.category === 'cameras')?.id,
    validate: (topology, diagnostics) => {
      const cams = topology.devices.filter((d) => d.category === 'cameras');
      const allPowered =
        cams.length > 0 &&
        cams.every((c) => {
          const diag = diagnostics.cameraDiagnostics[c.id];
          if (!diag || !diag.powered) return false;
          if (c.cameraConfig?.signalType === 'ip') {
            return (
              !diag.reason.toLowerCase().includes('invalid ip') &&
              !diag.reason.toLowerCase().includes('duplicate ip')
            );
          }
          return true;
        });
      return {
        passed: allPowered,
        statusText: {
          en: allPowered
            ? 'All cameras powered with valid addresses'
            : 'Check unpowered camera or IP conflict in Properties',
          si: allPowered
            ? 'සියලුම කැමරා නිවැරදි බලය හා ලිපින සහිතයි'
            : 'බලය හෝ IP ගැටළුවක් Properties හි පරීක්ෂා කරන්න',
        },
      };
    },
  },
  {
    id: 'cctv-step-7-recorder-ip',
    stepNumber: 7,
    title: {
      en: 'Configure Recorder LAN IP',
      si: 'රෙකෝඩරයේ LAN IP සැකසුම පරීක්ෂා කරන්න',
    },
    instruction: {
      en: 'Select the DVR/NVR/Hybrid DVR and verify its IPv4 address (e.g., 192.168.1.10 / 255.255.255.0) matches the camera subnet.',
      si: 'DVR/NVR තෝරා එහි IPv4 ලිපිනය (උදා: 192.168.1.10) කැමරා ජාලයට ගැළපෙන බව තහවුරු කරන්න.',
    },
    why: {
      en: 'For IP and Hybrid CCTV systems, the NVR must share the local camera subnet to pull RTSP/ONVIF streams.',
      si: 'IP කැමරා වලින් දර්ශන ලබාගැනීමට NVR එක කැමරා ඇති එම උපජාලයේම (Subnet) තිබිය යුතුය.',
    },
    findTargetDeviceId: (topo) => topo.devices.find((d) => d.category === 'recorders')?.id,
    validate: (topology) => {
      const rec = topology.devices.find((d) => d.category === 'recorders');
      const ok = Boolean(rec?.recorderConfig?.ipAddress && rec.recorderConfig.subnetMask);
      return {
        passed: ok,
        statusText: {
          en: ok ? `Recorder IP: ${rec?.recorderConfig?.ipAddress}` : 'Configure Recorder IP',
          si: ok ? `රෙකෝඩර IP: ${rec?.recorderConfig?.ipAddress}` : 'රෙකෝඩර IP ලිපිනය සකසන්න',
        },
      };
    },
  },
  {
    id: 'cctv-step-8-pair-channels',
    stepNumber: 8,
    title: {
      en: 'Add / Pair Cameras to Recorder Channels',
      si: 'රෙකෝඩරයේ නාලිකා (Channels) වෙත කැමරා එක් කරන්න',
    },
    instruction: {
      en: 'Select the DVR/NVR and enable/pair at least 2 connected cameras under Registered Camera Channels.',
      si: 'DVR/NVR තෝරා Registered Camera Channels යටතේ අවම වශයෙන් කැමරා 2ක් සක්‍රිය (Pair) කරන්න.',
    },
    why: {
      en: 'On real NVRs and DVRs, cameras must be assigned to video channels (CH1, CH2, ...) before live view or recording begins.',
      si: 'සැබෑ DVR/NVR පද්ධතිවල කැමරා නාලිකා (CH1, CH2) වෙත ලියාපදිංචි කිරීමෙන් පසුව පමණක් දර්ශන පෙනේ.',
    },
    findTargetDeviceId: (topo) => topo.devices.find((d) => d.category === 'recorders')?.id,
    validate: (_topology, diagnostics) => ({
      passed: diagnostics.onlineCount >= 2,
      statusText: {
        en: `${diagnostics.onlineCount} / ${diagnostics.totalCameras} cameras Online on recorder`,
        si: `කැමරා ${diagnostics.onlineCount} / ${diagnostics.totalCameras} ක් රෙකෝඩරයේ Online ඇත`,
      },
    }),
  },
  {
    id: 'cctv-step-9-format-hdd',
    stepNumber: 9,
    title: {
      en: 'Format Surveillance Hard Drive (HDD)',
      si: 'Surveillance HDD දෘඪ තැටිය Format කරන්න',
    },
    instruction: {
      en: 'Select the Surveillance HDD device (or Recorder Storage panel) and click "Format HDD for Recording".',
      si: 'Surveillance HDD උපාංගය තෝරා "Format HDD for Recording" බොත්තම ඔබන්න.',
    },
    why: {
      en: 'New surveillance HDDs must be initialized and formatted for circular video overwrite before a DVR/NVR can record.',
      si: 'නව දෘඪ තැටියක් පටිගත කිරීම් සඳහා සූදානම් කිරීමට Format කිරීම අනිවාර්ය වේ.',
    },
    findTargetDeviceId: (topo) => topo.devices.find((d) => d.type === 'hdd-storage')?.id,
    validate: (topology, diagnostics) => {
      const recs = topology.devices.filter((d) => d.category === 'recorders');
      const ready = recs.some((r) => {
        const st = diagnostics.recorderStorageTb[r.id];
        return st && st.totalTb > 0 && st.formatted;
      });
      return {
        passed: ready,
        statusText: {
          en: ready ? 'HDD formatted and mounted' : 'HDD unformatted or not connected',
          si: ready ? 'HDD Format කර සම්බන්ධ කර ඇත' : 'HDD Format කර නැත හෝ සම්බන්ධ නැත',
        },
      };
    },
  },
  {
    id: 'cctv-step-10-preview',
    stepNumber: 10,
    title: {
      en: 'Verify Live Signal on CCTV Camera Preview',
      si: 'Camera Preview තුළ සජීවී දර්ශන පරීක්ෂා කරන්න',
    },
    instruction: {
      en: 'Click "Camera Preview (1/4/9/16)" in the top toolbar to inspect the multi-camera grid and confirm signal.',
      si: 'ඉහළ තීරුවේ ඇති "Camera Preview" බොත්තම ඔබා කැමරා ජාලයේ සජීවී දර්ශන පරීක්ෂා කරන්න.',
    },
    why: {
      en: 'Commissioning engineers always verify every channel on the monitor grid for signal loss, glare, or PTZ framing.',
      si: 'සෑම කැමරා නාලිකාවකම සජීවී සංඥා හා දර්ශන කෝණ පරීක්ෂා කිරීම ස්ථාපනයේ අත්‍යවශ්‍ය පියවරකි.',
    },
    targetCategory: 'preview',
    validate: (_topology, diagnostics, hasOpenedPreview) => ({
      passed: hasOpenedPreview && diagnostics.onlineCount > 0,
      statusText: {
        en: hasOpenedPreview
          ? `Preview inspected (${diagnostics.onlineCount} online)`
          : 'Open Camera Preview to confirm feeds',
        si: hasOpenedPreview
          ? `Preview පරීක්ෂා කළා (${diagnostics.onlineCount} online)`
          : 'දර්ශන පරීක්ෂා කිරීමට Camera Preview විවෘත කරන්න',
      },
    }),
  },
  {
    id: 'cctv-step-11-recording',
    stepNumber: 11,
    title: {
      en: 'Confirm Active Continuous / Motion Recording',
      si: 'පටිගත කිරීම (REC) සක්‍රිය බව තහවුරු කරන්න',
    },
    instruction: {
      en: 'Verify that at least 2 cameras show REC status active (Camera Recording Enabled + Recorder Schedule active + Formatted HDD).',
      si: 'අවම වශයෙන් කැමරා 2ක් සඳහා REC තත්ත්වය සක්‍රිය බව තහවුරු කරන්න.',
    },
    why: {
      en: 'CCTV installation is only complete once live viewing AND verified disk recording are simultaneously active.',
      si: 'සජීවී දර්ශනය සහ දෘඪ තැටියේ පටිගත වීම යන දෙකම සක්‍රිය වූ විට CCTV ස්ථාපනය සම්පූර්ණ වේ.',
    },
    validate: (_topology, diagnostics) => ({
      passed: diagnostics.recordingCount >= 2,
      statusText: {
        en: `${diagnostics.recordingCount} cameras actively recording`,
        si: `කැමරා ${diagnostics.recordingCount}ක් සක්‍රියව පටිගත වෙමින් පවතී`,
      },
    }),
  },
];

// ---------- 7-Mode Dynamic CCTV Guided Install Catalog ----------

function makeRecorderStep(
  id: string,
  stepNumber: number,
  requiredType: 'dvr' | 'nvr' | 'hybrid-dvr' | 'any',
  labelEn: string,
  labelSi: string
): CctvGuidedStep {
  return {
    id,
    stepNumber,
    title: { en: `Place ${labelEn}`, si: `${labelSi} එක් කරන්න` },
    instruction: {
      en: `Add a ${labelEn} from the Recorders (DVR / NVR) library onto the canvas.`,
      si: `Recorders කාණ්ඩයෙන් ${labelSi} එකක් කැන්වසයට එක් කරන්න.`,
    },
    why: {
      en: 'The recorder aggregates camera feeds, manages channels, writes to SATA storage, and outputs HDMI.',
      si: 'රෙකෝඩරය සියලු කැමරා සංඥා ලබාගෙන HDD හි පටිගත කර මොනිටරයට ලබා දේ.',
    },
    targetCategory: 'recorders',
    validate: (topology) => {
      const rec = topology.devices.find((d) =>
        requiredType === 'any' ? d.category === 'recorders' : d.type === requiredType
      );
      return {
        passed: Boolean(rec),
        statusText: {
          en: rec ? `Ready: ${rec.name}` : `Waiting for ${labelEn}`,
          si: rec ? `සූදානම්: ${rec.name}` : `${labelSi} එක් කරන්න`,
        },
      };
    },
  };
}

function renumberSteps(steps: CctvGuidedStep[]): CctvGuidedStep[] {
  return steps.map((s, i) => ({ ...s, stepNumber: i + 1 }));
}

export const CCTV_GUIDED_MODES: CctvGuidedModeTrack[] = [
  {
    id: 'basic-analog',
    name: { en: '1. Basic Analog CCTV System', si: '1. මූලික Analog CCTV පද්ධතිය' },
    summary: {
      en: 'Wire Analog Bullet/Dome cameras over BNC Coaxial cables to an 8-CH DVR, HDD & Monitor.',
      si: 'Analog කැමරා BNC රැහැන් හරහා DVR, HDD සහ මොනිටරයට සම්බන්ධ කරන්න.',
    },
    recommendedDevices: {
      en: '2× Analog Cameras + 1× DVR Recorder + 1× Surveillance HDD + 1× CCTV Monitor',
      si: 'Analog කැමරා 2 + DVR 1 + HDD 1 + මොනිටර 1',
    },
    steps: renumberSteps([
      CCTV_GUIDED_STEPS[0],
      {
        id: 'analog-cams',
        stepNumber: 2,
        title: { en: 'Place Analog BNC Cameras (2+)', si: 'Analog BNC කැමරා 2ක් තබන්න' },
        instruction: {
          en: 'Add 2 Analog Bullet or Analog Dome cameras from the Cameras category.',
          si: 'Cameras කාණ්ඩයෙන් Analog Bullet හෝ Analog Dome කැමරා 2ක් එක් කරන්න.',
        },
        why: {
          en: 'Analog HD cameras transmit uncompressed video over RG59 BNC coax cable and use 12V DC power.',
          si: 'Analog කැමරා BNC Coaxial රැහැන් හරහා වීඩියෝ සංඥා යවයි.',
        },
        targetCategory: 'cameras',
        validate: (topo) => {
          const ac = topo.devices.filter(
            (d) => d.category === 'cameras' && d.cameraConfig?.signalType === 'analog'
          );
          return {
            passed: ac.length >= 2,
            statusText: { en: `${ac.length} / 2 Analog cameras placed`, si: `Analog කැමරා ${ac.length}/2` },
          };
        },
      },
      makeRecorderStep('analog-dvr', 3, 'dvr', 'DVR Recorder', 'DVR රෙකෝඩරය'),
      CCTV_GUIDED_STEPS[3],
      {
        id: 'analog-cables',
        stepNumber: 5,
        title: { en: 'Wire BNC, SATA & HDMI Cables', si: 'BNC, SATA සහ HDMI රැහැන් සම්බන්ධ කරන්න' },
        instruction: {
          en: 'Connect Analog cameras -> DVR using BNC Coaxial Cable, HDD -> DVR via SATA, and DVR -> Monitor via HDMI/VGA.',
          si: 'කැමරා BNC මගින් DVR වෙත, HDD SATA මගින් DVR වෙත, සහ මොනිටරය HDMI මගින් සම්බන්ධ කරන්න.',
        },
        why: {
          en: 'Analog DVR ports only accept BNC connectors (not RJ45 PoE).',
          si: 'DVR වෙත Analog කැමරා සම්බන්ධ වන්නේ BNC තොට හරහා පමණි.',
        },
        findTargetDeviceId: (topo) => topo.devices.find((d) => d.type === 'dvr')?.id,
        validate: (topo) => {
          const bnc = topo.connections.filter((c) => c.cableType === 'bnc').length;
          const sata = topo.connections.some((c) => c.cableType === 'sata-storage');
          const hdmi = topo.connections.some((c) => c.cableType === 'hdmi-vga');
          return {
            passed: bnc >= 2 && sata && hdmi,
            statusText: {
              en: `BNC: ${bnc}/2 · SATA: ${sata ? 'OK' : 'Missing'} · HDMI: ${hdmi ? 'OK' : 'Missing'}`,
              si: `BNC: ${bnc}/2 · SATA: ${sata ? 'හරි' : 'නැත'} · HDMI: ${hdmi ? 'හරි' : 'නැත'}`,
            },
          };
        },
      },
      CCTV_GUIDED_STEPS[7],
      CCTV_GUIDED_STEPS[8],
      CCTV_GUIDED_STEPS[9],
      CCTV_GUIDED_STEPS[10],
    ]),
  },
  {
    id: 'ip-cctv',
    name: { en: '2. IP CCTV System (Switch + NVR)', si: '2. IP CCTV පද්ධතිය (PoE Switch + NVR)' },
    summary: {
      en: 'Full 11-step IP surveillance build with PoE Switch, Router, NVR, Surveillance HDD, and Monitor.',
      si: 'PoE Switch, NVR, HDD සහ මොනිටරය සමඟ සම්පූර්ණ IP CCTV පද්ධති සැකසීම.',
    },
    recommendedDevices: {
      en: '2+ IP Cameras + 1× PoE Switch + 1× NVR + 1× HDD + 1× CCTV Monitor',
      si: 'IP කැමරා 2+ · PoE Switch 1 · NVR 1 · HDD 1 · මොනිටර 1',
    },
    steps: CCTV_GUIDED_STEPS,
  },
  {
    id: 'poe-cctv',
    name: { en: '3. PoE CCTV System (Direct PoE NVR)', si: '3. සෘජු PoE NVR CCTV පද්ධතිය' },
    summary: {
      en: 'Plug IP cameras directly into built-in NVR PoE ports without an external switch, verifying PoE wattage budget.',
      si: 'වෙනම Switch නොමැතිව IP කැමරා සෘජුවම NVR හි PoE තොටට සම්බන්ධ කර PoE බල සීමාව පරීක්ෂා කරන්න.',
    },
    recommendedDevices: {
      en: '2× IP/Outdoor/Indoor Cameras + 1× NVR (Built-in PoE) + 1× HDD + 1× Monitor',
      si: 'IP කැමරා 2 + NVR 1 + HDD 1 + මොනිටර 1',
    },
    steps: renumberSteps([
      {
        id: 'dpoe-1-cams',
        stepNumber: 1,
        title: { en: 'Add IP Cameras (2+)', si: 'IP කැමරා 2ක් තබන්න' },
        instruction: {
          en: 'Place 2 IP cameras (IP Bullet, IP Dome, Indoor, or Outdoor 4K Camera) onto the canvas.',
          si: 'IP කැමරා 2ක් Canvas මත තබන්න.',
        },
        why: { en: 'Each IP camera draws 9W–24W PoE power directly over Cat6 Ethernet.', si: 'සෑම IP කැමරාවක්ම Cat6 රැහැන් හරහා 9W-24W PoE විදුලිය ලබා ගනී.' },
        targetCategory: 'cameras',
        validate: (topo) => {
          const ipc = topo.devices.filter((d) => d.category === 'cameras' && d.cameraConfig?.signalType === 'ip');
          return { passed: ipc.length >= 2, statusText: { en: `${ipc.length}/2 IP cameras`, si: `IP කැමරා ${ipc.length}/2` } };
        },
      },
      makeRecorderStep('dpoe-2-nvr', 2, 'nvr', 'NVR Recorder (Built-in PoE)', 'PoE NVR රෙකෝඩරය'),
      CCTV_GUIDED_STEPS[3],
      {
        id: 'dpoe-4-wire',
        stepNumber: 4,
        title: { en: 'Plug Cameras Directly into NVR PoE Ports', si: 'කැමරා සෘජුවම NVR PoE වෙත සම්බන්ධ කරන්න' },
        instruction: {
          en: 'Use Cat6 Ethernet (PoE) cable to wire each camera to NVR PoE-1 / PoE-2 ports, plus SATA HDD & HDMI Monitor.',
          si: 'Cat6 PoE මගින් කැමරා NVR PoE තොටටද, HDD SATA වෙතද, මොනිටරය HDMI වෙතද සම්බන්ධ කරන්න.',
        },
        why: { en: 'Built-in NVR PoE injectors auto-provision cameras on isolated PoE ports.', si: 'NVR හි ඇති PoE තොට කැමරාවලට දත්ත හා විදුලිය එකවර සපයයි.' },
        findTargetDeviceId: (topo) => topo.devices.find((d) => d.type === 'nvr')?.id,
        validate: (topo) => {
          const poeLinks = topo.connections.filter((c) => c.cableType === 'ethernet-poe').length;
          const sata = topo.connections.some((c) => c.cableType === 'sata-storage');
          const hdmi = topo.connections.some((c) => c.cableType === 'hdmi-vga');
          return {
            passed: poeLinks >= 2 && sata && hdmi,
            statusText: {
              en: `PoE Links: ${poeLinks}/2 · SATA: ${sata ? 'OK' : 'No'} · HDMI: ${hdmi ? 'OK' : 'No'}`,
              si: `PoE: ${poeLinks}/2 · SATA: ${sata ? 'හරි' : 'නැත'} · HDMI: ${hdmi ? 'හරි' : 'නැත'}`,
            },
          };
        },
      },
      CCTV_GUIDED_STEPS[5],
      CCTV_GUIDED_STEPS[7],
      CCTV_GUIDED_STEPS[8],
      CCTV_GUIDED_STEPS[10],
    ]),
  },
  {
    id: 'hybrid-cctv',
    name: { en: '4. Hybrid CCTV System (Analog + IP)', si: '4. Hybrid CCTV පද්ධතිය (Analog + IP)' },
    summary: {
      en: 'Combine legacy Analog BNC cameras and modern PoE IP cameras on one Hybrid DVR (XVR) system.',
      si: 'Analog BNC කැමරා සහ IP කැමරා එකම Hybrid XVR රෙකෝඩරයක් යටතේ ක්‍රියාත්මක කරන්න.',
    },
    recommendedDevices: {
      en: '1+ Analog Camera + 1+ IP Camera + 1× PoE Switch + 1× Hybrid DVR (XVR) + HDD + Monitor',
      si: 'Analog කැමරා 1 + IP කැමරා 1 + PoE Switch + Hybrid XVR + HDD + Monitor',
    },
    steps: renumberSteps([
      {
        id: 'hyb-1-cams',
        stepNumber: 1,
        title: { en: 'Place Both Analog and IP Cameras', si: 'Analog සහ IP කැමරා දෙවර්ගයම තබන්න' },
        instruction: {
          en: 'Add at least 1 Analog camera (Bullet/Dome) and at least 1 IP camera onto the canvas.',
          si: 'අවම වශයෙන් Analog කැමරා 1ක් සහ IP කැමරා 1ක් Canvas මත තබන්න.',
        },
        why: { en: 'Hybrid retrofits preserve existing coaxial wiring while upgrading key zones to 4MP/4K IP.', si: 'පැරණි Analog කේබල් ඉවත් නොකර නව IP කැමරාද එකතු කිරීමට Hybrid යොදා ගනී.' },
        targetCategory: 'cameras',
        validate: (topo) => {
          const a = topo.devices.filter((d) => d.category === 'cameras' && d.cameraConfig?.signalType === 'analog').length;
          const ip = topo.devices.filter((d) => d.category === 'cameras' && d.cameraConfig?.signalType === 'ip').length;
          return {
            passed: a >= 1 && ip >= 1,
            statusText: { en: `Analog: ${a}/1 · IP: ${ip}/1`, si: `Analog: ${a}/1 · IP: ${ip}/1` },
          };
        },
      },
      makeRecorderStep('hyb-2-xvr', 2, 'hybrid-dvr', 'Hybrid DVR (XVR)', 'Hybrid DVR (XVR)'),
      CCTV_GUIDED_STEPS[4],
      CCTV_GUIDED_STEPS[7],
      CCTV_GUIDED_STEPS[8],
      CCTV_GUIDED_STEPS[10],
    ]),
  },
  {
    id: 'small-shop',
    name: { en: '5. Small Shop CCTV Setup', si: '5. කුඩා වෙළඳසැල් CCTV පද්ධතිය' },
    summary: {
      en: 'Practical 2-to-3 camera retail counter, entrance & storeroom installation with continuous HDD loop recording.',
      si: 'වෙළඳසැල් දොරටුව සහ කවුන්ටරය ආවරණය වන කැමරා 2-3ක CCTV ස්ථාපනය.',
    },
    recommendedDevices: {
      en: '2–3 Cameras (Entrance + Indoor/Cashier) + DVR or NVR + 1× HDD + 1× Monitor',
      si: 'කැමරා 2–3 · DVR/NVR 1 · HDD 1 · මොනිටර 1',
    },
    steps: renumberSteps([
      CCTV_GUIDED_STEPS[1],
      makeRecorderStep('shop-rec', 2, 'any', 'DVR / NVR Recorder', 'DVR හෝ NVR රෙකෝඩරය'),
      CCTV_GUIDED_STEPS[3],
      CCTV_GUIDED_STEPS[4],
      CCTV_GUIDED_STEPS[7],
      CCTV_GUIDED_STEPS[8],
      CCTV_GUIDED_STEPS[9],
      CCTV_GUIDED_STEPS[10],
    ]),
  },
  {
    id: 'office-cctv',
    name: { en: '6. Office CCTV System (Router + PoE + NVR)', si: '6. කාර්යාල CCTV පද්ධතිය (Router + PoE + NVR)' },
    summary: {
      en: 'Multi-zone office surveillance with CCTV Router remote viewing gateway, PoE Switch, 3+ IP Cameras, NVR, and 4TB HDD.',
      si: 'CCTV Router, PoE Switch, IP කැමරා 3+, NVR සහ HDD සමඟ කාර්යාල ආරක්ෂක පද්ධතිය.',
    },
    recommendedDevices: {
      en: '3+ IP Cameras + PoE Switch + CCTV Router + NVR + HDD + Monitor',
      si: 'IP කැමරා 3+ · PoE Switch · CCTV Router · NVR · HDD · Monitor',
    },
    steps: renumberSteps([
      {
        id: 'off-1-cams',
        stepNumber: 1,
        title: { en: 'Place 3+ Office Cameras', si: 'කාර්යාල කැමරා 3ක් හෝ වැඩි ගණනක් තබන්න' },
        instruction: {
          en: 'Place at least 3 IP cameras covering Entrance, Lobby/Reception, and Corridor.',
          si: 'පිවිසුම, පිළිගැනීමේ කවුන්ටරය සහ කොරිඩෝව සඳහා IP කැමරා 3ක් එක් කරන්න.',
        },
        why: { en: 'Office deployments cover multiple blind spots across floors.', si: 'කාර්යාලයක සියලු ප්‍රධාන ප්‍රදේශ ආවරණය කිරීමට කැමරා 3+ අවශ්‍ය වේ.' },
        targetCategory: 'cameras',
        validate: (topo) => {
          const cams = topo.devices.filter((d) => d.category === 'cameras');
          return { passed: cams.length >= 3, statusText: { en: `${cams.length} / 3 cameras placed`, si: `කැමරා ${cams.length}/3` } };
        },
      },
      {
        id: 'off-2-net',
        stepNumber: 2,
        title: { en: 'Add PoE Switch & CCTV Router', si: 'PoE Switch සහ CCTV Router එක් කරන්න' },
        instruction: {
          en: 'Add a PoE Switch and a CCTV Router from PoE & Network to connect cameras, NVR, and remote viewing uplink.',
          si: 'PoE & Network වලින් PoE Switch 1ක් සහ CCTV Router 1ක් එක් කරන්න.',
        },
        why: { en: 'A CCTV Router provides DHCP and gateway routing for remote mobile/PC monitoring.', si: 'දුරස්ථව දර්ශන නැරඹීම සඳහා CCTV Router Gateway අවශ්‍ය වේ.' },
        targetCategory: 'network',
        validate: (topo) => {
          const hasSw = topo.devices.some((d) => d.type === 'poe-switch' || d.type === 'ethernet-switch');
          const hasRtr = topo.devices.some((d) => d.type === 'cctv-router');
          return {
            passed: hasSw && hasRtr,
            statusText: {
              en: `Switch: ${hasSw ? 'OK' : 'Missing'} · Router: ${hasRtr ? 'OK' : 'Missing'}`,
              si: `Switch: ${hasSw ? 'හරි' : 'නැත'} · Router: ${hasRtr ? 'හරි' : 'නැත'}`,
            },
          };
        },
      },
      makeRecorderStep('off-3-nvr', 3, 'nvr', 'NVR Recorder', 'NVR රෙකෝඩරය'),
      CCTV_GUIDED_STEPS[4],
      CCTV_GUIDED_STEPS[7],
      CCTV_GUIDED_STEPS[8],
      CCTV_GUIDED_STEPS[10],
    ]),
  },
  {
    id: 'custom-cctv',
    name: { en: '7. Custom CCTV System (Flexible Commissioning)', si: '7. අභිරුචි CCTV පද්ධතිය (Custom Commissioning)' },
    summary: {
      en: 'Adapts dynamically to whichever camera/recorder hardware you place on your own blank or custom canvas.',
      si: 'ඔබගේ අභිරුචි CCTV සැලැස්මට ගැළපෙන පරිදි පියවරෙන් පියවර පරීක්ෂා කිරීම.',
    },
    recommendedDevices: {
      en: '1+ Camera + Matching DVR/NVR/XVR + Surveillance HDD + CCTV Monitor',
      si: 'කැමරා 1+ · DVR/NVR/XVR · HDD · මොනිටර 1',
    },
    steps: [
      {
        id: 'cust-1-hardware',
        stepNumber: 1,
        title: { en: 'Place Your Custom Camera & Recorder', si: 'ඔබගේ කැමරා සහ රෙකෝඩරය තබන්න' },
        instruction: {
          en: 'Place at least 1 camera and 1 matching DVR, NVR, or Hybrid DVR for your custom design.',
          si: 'අවම වශයෙන් කැමරා 1ක් සහ DVR/NVR රෙකෝඩර 1ක් එක් කරන්න.',
        },
        why: { en: 'Every CCTV architecture starts with camera signal acquisition and a recorder.', si: 'සෑම CCTV පද්ධතියකම කැමරා සහ රෙකෝඩරයක් අනිවාර්ය වේ.' },
        targetCategory: 'cameras',
        validate: (topo) => {
          const cams = topo.devices.filter((d) => d.category === 'cameras').length;
          const recs = topo.devices.filter((d) => d.category === 'recorders').length;
          return {
            passed: cams >= 1 && recs >= 1,
            statusText: { en: `Cameras: ${cams} · Recorders: ${recs}`, si: `කැමරා: ${cams} · රෙකෝඩර: ${recs}` },
          };
        },
      },
      {
        id: 'cust-2-online',
        stepNumber: 2,
        title: { en: 'Wire, Power & Bring Camera(s) Online', si: 'රැහැන්ගත කර කැමරා Online කරන්න' },
        instruction: {
          en: 'Wire your cameras to the recorder, ensure power/PoE & matching subnets, and pair channels on the recorder.',
          si: 'රැහැන් සම්බන්ධ කර රෙකෝඩරයේ Channel වෙත කැමරා Pair කරන්න.',
        },
        why: { en: 'Confirms physical links, power budget, IP reachability, and NVR/DVR registration.', si: 'රැහැන්, බලය සහ Channel සම්බන්ධතාවය තහවුරු කරයි.' },
        validate: (_topo, diag) => ({
          passed: diag.onlineCount >= 1,
          statusText: {
            en: `${diag.onlineCount} / ${diag.totalCameras} cameras Online`,
            si: `කැමරා ${diag.onlineCount}/${diag.totalCameras} Online`,
          },
        }),
      },
      {
        id: 'cust-3-rec-preview',
        stepNumber: 3,
        title: { en: 'Attach Formatted HDD, Monitor & Verify Recording', si: 'HDD Format කර පටිගත වීම තහවුරු කරන්න' },
        instruction: {
          en: 'Attach and format a Surveillance HDD (SATA), connect HDMI Monitor, and open Camera Preview to confirm recording.',
          si: 'HDD SATA මගින් සම්බන්ධ කර Format කර Camera Preview හි පටිගත වීම පරීක්ෂා කරන්න.',
        },
        why: { en: 'Completes final commissioning checklist for any custom site deployment.', si: 'සම්පූර්ණ CCTV පද්ධති ස්ථාපන පරීක්ෂාව අවසන් කරයි.' },
        targetCategory: 'preview',
        validate: (_topo, diag) => ({
          passed: diag.recordingCount >= 1,
          statusText: {
            en: `${diag.recordingCount} camera(s) actively recording`,
            si: `කැමරා ${diag.recordingCount}ක් පටිගත වෙමින් පවතී`,
          },
        }),
      },
    ],
  },
];
