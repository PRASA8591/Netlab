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
            return !diag.reason.toLowerCase().includes('invalid ip') &&
              !diag.reason.toLowerCase().includes('duplicate ip');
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
    validate: (topology, diagnostics) => {
      return {
        passed: diagnostics.onlineCount >= 2,
        statusText: {
          en: `${diagnostics.onlineCount} / ${diagnostics.totalCameras} cameras Online on recorder`,
          si: `කැමරා ${diagnostics.onlineCount} / ${diagnostics.totalCameras} ක් රෙකෝඩරයේ Online ඇත`,
        },
      };
    },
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
