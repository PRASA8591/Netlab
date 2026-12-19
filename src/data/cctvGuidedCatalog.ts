import { isSameSubnet, isValidIPv4, isValidSubnetMask } from '../engine/ipUtils';
import type { BilingualText } from '../types/academy';
import type {
  CctvCableType,
  CctvCategory,
  CctvDevice,
  CctvDeviceType,
  CctvSystemDiagnostics,
  CctvSystemMode,
  CctvTopologyState,
} from '../types/cctv';

import { CCTV_GUIDED_CATALOG_PRO } from './cctvGuidedPro';

export type CctvGuidedCategoryId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I';
export type CctvDifficulty = 'Beginner' | 'Intermediate' | 'Advanced' | 'Professional';

export interface CctvGuidedCategorySpec {
  id: CctvGuidedCategoryId;
  label: BilingualText;
  description: BilingualText;
}

export interface CctvGuidedStepSpec {
  id: string;
  stepNumber: number;
  title: BilingualText;
  instruction: BilingualText;
  why: BilingualText;
  hint?: BilingualText;
  troubleshootingTip?: BilingualText;
  targetCategory?: CctvCategory | 'preview';
  findTargetDeviceId?: (topology: CctvTopologyState) => string | undefined;
  validate: (
    topology: CctvTopologyState,
    diagnostics: CctvSystemDiagnostics,
    hasOpenedPreview: boolean
  ) => { passed: boolean; statusText: BilingualText };
}

export interface CctvGuidedTask {
  id: string;
  categoryId: CctvGuidedCategoryId;
  name: BilingualText;
  summary: BilingualText;
  difficulty: CctvDifficulty;
  estimatedMinutes: number;
  recommendedDevices: BilingualText;
  requiredCables: BilingualText;
  requiredConfig: BilingualText;
  expectedResult: BilingualText;
  troubleshootingTip: BilingualText;
  steps: CctvGuidedStepSpec[];
}

export const CCTV_GUIDED_CATEGORIES: CctvGuidedCategorySpec[] = [
  {
    id: 'A',
    label: { en: 'A. CCTV Fundamentals', si: 'A. CCTV මූලික කරුණු' },
    description: {
      en: 'Core CCTV hardware roles, system modes, display connections, and camera previews.',
      si: 'මූලික CCTV උපාංග, පද්ධති ක්‍රම, මොනිටර සබැඳි සහ කැමරා පරීක්ෂාව.',
    },
  },
  {
    id: 'B',
    label: { en: 'B. Analog CCTV Installation', si: 'B. Analog CCTV ස්ථාපනය' },
    description: {
      en: 'BNC coaxial wiring, 12V DC adapters, DVR channel pairing, and recording.',
      si: 'BNC Coaxial රැහැන්, 12V DC බලය, DVR නාලිකා සහ පටිගත කිරීම.',
    },
  },
  {
    id: 'C',
    label: { en: 'C. IP CCTV Installation', si: 'C. IP CCTV ස්ථාපනය' },
    description: {
      en: 'IP Bullet/Dome/PTZ cameras, Ethernet wiring, switches, NVR pairing, and addressing.',
      si: 'IP කැමරා, Cat6 රැහැන්, Switch, NVR සම්බන්ධතා සහ IP ලිපින.',
    },
  },
  {
    id: 'D',
    label: { en: 'D. PoE CCTV Systems', si: 'D. PoE CCTV පද්ධති' },
    description: {
      en: 'PoE power budgets, direct NVR PoE ports, PTZ PoE+ wattage, and non-PoE fallback.',
      si: 'PoE බල සීමා, සෘජු NVR PoE, PTZ PoE+ සහ 12V අනුපූරක සැකසුම්.',
    },
  },
  {
    id: 'E',
    label: { en: 'E. DVR & NVR Configuration', si: 'E. DVR සහ NVR වින්‍යාසය' },
    description: {
      en: 'HDD sizing, formatting, recording schedules, motion detection, and multi-grid views.',
      si: 'HDD ධාරිතාව, Format කිරීම, පටිගත කාලසටහන් සහ Motion Detection.',
    },
  },
  {
    id: 'F',
    label: { en: 'F. CCTV Network Configuration', si: 'F. CCTV ජාල වින්‍යාසය' },
    description: {
      en: 'IPv4 subnets, CCTV routers, static IP plans, remote view gateway, and uplink wiring.',
      si: 'IPv4 උපජාල, CCTV Router, දුරස්ථ නැරඹුම් සහ ජාල Uplink.',
    },
  },
  {
    id: 'G',
    label: { en: 'G. CCTV Troubleshooting', si: 'G. CCTV දෝෂ නිරාකරණය' },
    description: {
      en: 'Diagnose offline cameras, PoE overload, IP conflicts, unformatted HDD, and HDMI loss.',
      si: 'අක්‍රිය කැමරා, PoE අධි බර, IP ගැටුම්, HDD සහ HDMI දෝෂ විසඳීම.',
    },
  },
  {
    id: 'H',
    label: { en: 'H. CCTV Business Installations', si: 'H. ව්‍යාපාරික CCTV ස්ථාපන' },
    description: {
      en: 'Real-world shop, office, warehouse, parking, lobby, and perimeter deployments.',
      si: 'වෙළඳසැල්, කාර්යාල, ගබඩා, රථගාල් සහ ආරක්ෂක පද්ධති.',
    },
  },
  {
    id: 'I',
    label: { en: 'I. CCTV Advanced Practice', si: 'I. උසස් CCTV පුහුණුව' },
    description: {
      en: 'Hybrid XVR migrations, 16-grid monitoring, multi-switch topologies, and full audits.',
      si: 'Hybrid XVR, 16-Grid මොනිටර, බහු-Switch සහ සම්පූර්ණ විගණන.',
    },
  },
];

// ---------- Validation Helpers ----------

const camsOf = (t: CctvTopologyState) => t.devices.filter((d) => d.category === 'cameras');
const ipCamsOf = (t: CctvTopologyState) =>
  camsOf(t).filter((d) => d.cameraConfig?.signalType === 'ip');
const analogCamsOf = (t: CctvTopologyState) =>
  camsOf(t).filter((d) => d.cameraConfig?.signalType === 'analog');
const recsOf = (t: CctvTopologyState) => t.devices.filter((d) => d.category === 'recorders');
const byType = (t: CctvTopologyState, ...types: CctvDeviceType[]) =>
  t.devices.filter((d) => types.includes(d.type));
const cableCount = (t: CctvTopologyState, ...cables: CctvCableType[]) =>
  t.connections.filter((c) => cables.includes(c.cableType)).length;

function countDuplicateIps(t: CctvTopologyState): number {
  const seen = new Set<string>();
  let dupes = 0;
  for (const d of t.devices) {
    if (!d.powerOn) continue;
    const ip =
      d.cameraConfig?.signalType === 'ip'
        ? d.cameraConfig.ipAddress?.trim()
        : d.recorderConfig?.ipAddress?.trim() || d.routerConfig?.lanIp?.trim();
    if (!ip) continue;
    if (seen.has(ip)) dupes += 1;
    seen.add(ip);
  }
  return dupes;
}

function hasFormattedHddOnRecorder(
  t: CctvTopologyState,
  diag: CctvSystemDiagnostics,
  minTb = 1
): boolean {
  return recsOf(t).some((r) => {
    const st = diag.recorderStorageTb[r.id];
    return Boolean(st && st.totalTb >= minTb && st.formatted);
  });
}

function renum(steps: Omit<CctvGuidedStepSpec, 'stepNumber'>[]): CctvGuidedStepSpec[] {
  return steps.map((s, i) => ({ ...s, stepNumber: i + 1 }));
}

function sMode(id: string, target: CctvSystemMode | 'any'): Omit<CctvGuidedStepSpec, 'stepNumber'> {
  return {
    id,
    title: {
      en: target === 'any' ? 'Verify CCTV System Mode' : `Set System Mode to ${target.toUpperCase()}`,
      si: target === 'any' ? 'CCTV පද්ධති ක්‍රමය පරීක්ෂා කරන්න' : `පද්ධති ක්‍රමය ${target.toUpperCase()} ලෙස තෝරන්න`,
    },
    instruction: {
      en:
        target === 'any'
          ? 'Select any CCTV System Mode from the toolbar dropdown (Analog, IP, Direct PoE, or Hybrid).'
          : `Switch the CCTV System Mode dropdown in the toolbar to "${target}".`,
      si:
        target === 'any'
          ? 'ඉහළ තීරුවෙන් CCTV පද්ධති ක්‍රමයක් තෝරන්න.'
          : `ඉහළ තීරුවේ පද්ධති ක්‍රමය "${target}" ලෙස තෝරන්න.`,
    },
    why: {
      en: 'System mode establishes the expected cabling, recorder type, and commissioning workflow.',
      si: 'පද්ධති ක්‍රමය මගින් නිවැරදි රැහැන් හා රෙකෝඩර වර්ගය තීරණය වේ.',
    },
    hint: {
      en: 'Look at the System Mode selector in the second row of the CCTV toolbar.',
      si: 'CCTV මෙවලම් තීරුවේ දෙවන පේළියේ System Mode තෝරනය බලන්න.',
    },
    validate: (t) => ({
      passed: target === 'any' ? Boolean(t.systemMode) : t.systemMode === target,
      statusText: {
        en: `Active mode: ${t.systemMode.toUpperCase()}`,
        si: `සක්‍රිය ක්‍රමය: ${t.systemMode.toUpperCase()}`,
      },
    }),
  };
}

function sPlaceCams(
  id: string,
  minCount: number,
  filter: 'any' | 'analog' | 'ip' | CctvDeviceType[],
  labelEn: string,
  labelSi: string
): Omit<CctvGuidedStepSpec, 'stepNumber'> {
  return {
    id,
    title: { en: `Place ${minCount}+ ${labelEn}`, si: `${labelSi} ${minCount}+ ක් තබන්න` },
    instruction: {
      en: `Open the CCTV Device Library and place at least ${minCount} ${labelEn} onto the canvas.`,
      si: `CCTV උපාංග පුස්තකාලයෙන් අවම වශයෙන් ${labelSi} ${minCount}ක් Canvas මත තබන්න.`,
    },
    why: {
      en: 'Proper camera placement covers required entry points, corridors, or perimeter zones.',
      si: 'නිවැරදි කැමරා ස්ථානගත කිරීමෙන් අන්ධ ලප (Blind spots) නැති වේ.',
    },
    targetCategory: 'cameras',
    validate: (t) => {
      const list =
        filter === 'any'
          ? camsOf(t)
          : filter === 'analog'
          ? analogCamsOf(t)
          : filter === 'ip'
          ? ipCamsOf(t)
          : byType(t, ...filter);
      return {
        passed: list.length >= minCount,
        statusText: {
          en: `${list.length} / ${minCount} placed`,
          si: `${list.length} / ${minCount} තබා ඇත`,
        },
      };
    },
  };
}

function sPlaceType(
  id: string,
  types: CctvDeviceType[],
  minCount: number,
  category: CctvCategory,
  labelEn: string,
  labelSi: string
): Omit<CctvGuidedStepSpec, 'stepNumber'> {
  return {
    id,
    title: { en: `Add ${labelEn}`, si: `${labelSi} එක් කරන්න` },
    instruction: {
      en: `From the "${category}" section of the Device Library, place at least ${minCount} ${labelEn}.`,
      si: `උපාංග පුස්තකාලයේ "${category}" කොටසෙන් ${labelSi} ${minCount}ක් එක් කරන්න.`,
    },
    why: {
      en: `${labelEn} is an essential building block for this CCTV architecture.`,
      si: `මෙම CCTV පද්ධතිය සඳහා ${labelSi} අත්‍යවශ්‍ය වේ.`,
    },
    targetCategory: category,
    validate: (t) => {
      const n = byType(t, ...types).length;
      return {
        passed: n >= minCount,
        statusText: { en: `${n} / ${minCount} ${labelEn}`, si: `${n} / ${minCount} ${labelSi}` },
      };
    },
  };
}

function sCable(
  id: string,
  cables: CctvCableType[],
  minLinks: number,
  labelEn: string,
  labelSi: string
): Omit<CctvGuidedStepSpec, 'stepNumber'> {
  return {
    id,
    title: { en: `Connect ${labelEn} (${minLinks}+)`, si: `${labelSi} සම්බන්ධ කරන්න (${minLinks}+)` },
    instruction: {
      en: `Switch to the Connect tool, select ${labelEn}, and wire at least ${minLinks} valid link(s).`,
      si: `Connect මෙවලම තෝරා ${labelSi} මගින් අවම වශයෙන් සබැඳි ${minLinks}ක් සාදන්න.`,
    },
    why: {
      en: `Matching ports require ${labelEn} for reliable signal, power, storage, or display transfer.`,
      si: `නිවැරදි සංඥා සම්ප්‍රේෂණය සඳහා ${labelSi} අවශ්‍ය වේ.`,
    },
    hint: {
      en: 'Click source device, pick a compatible free port, then click the destination device.',
      si: 'පළමු උපාංගය ක්ලික් කර තොට තෝරා, දෙවන උපාංගය ක්ලික් කරන්න.',
    },
    validate: (t) => {
      const count = cableCount(t, ...cables);
      return {
        passed: count >= minLinks,
        statusText: { en: `${count} / ${minLinks} link(s) wired`, si: `සබැඳි ${count} / ${minLinks}` },
      };
    },
  };
}

function sOnline(id: string, minOnline: number): Omit<CctvGuidedStepSpec, 'stepNumber'> {
  return {
    id,
    title: {
      en: `Bring ${minOnline}+ Camera(s) Online`,
      si: `කැමරා ${minOnline}+ ක් Online කරන්න`,
    },
    instruction: {
      en: `Ensure at least ${minOnline} camera(s) are powered, wired to compatible ports, on the same subnet (for IP), and registered on the DVR/NVR.`,
      si: `අවම වශයෙන් කැමරා ${minOnline}ක් බලය, රැහැන්, IP සහ රෙකෝඩර Channel වෙත සම්බන්ධ කර Online කරන්න.`,
    },
    why: {
      en: 'A camera reports Online only when physical link, power, IP validity, and recorder registration all succeed.',
      si: 'රැහැන්, බලය, IP සහ රෙකෝඩර Channel නිවැරදි වූ විට පමණක් කැමරාව Online වේ.',
    },
    troubleshootingTip: {
      en: 'Select any offline camera to read the exact diagnostic reason inside Properties.',
      si: 'අක්‍රිය කැමරාවක් තෝරා Properties තුළ දෝෂ හේතුව කියවන්න.',
    },
    findTargetDeviceId: (t) => recsOf(t)[0]?.id,
    validate: (_t, diag) => ({
      passed: diag.onlineCount >= minOnline,
      statusText: {
        en: `${diag.onlineCount} / ${minOnline} cameras online`,
        si: `කැමරා ${diag.onlineCount} / ${minOnline} Online`,
      },
    }),
  };
}

function sRecording(id: string, minRec: number): Omit<CctvGuidedStepSpec, 'stepNumber'> {
  return {
    id,
    title: {
      en: `Verify ${minRec}+ Camera(s) Recording`,
      si: `කැමරා ${minRec}+ ක පටිගත වීම තහවුරු කරන්න`,
    },
    instruction: {
      en: `Connect & format a Surveillance HDD via SATA, enable recording on the camera(s), and ensure the recorder schedule is not paused.`,
      si: `HDD SATA මගින් සම්බන්ධ කර Format කර, කැමරා සහ රෙකෝඩර පටිගත කිරීම සක්‍රිය කරන්න.`,
    },
    why: {
      en: 'Live viewing without recording leaves zero evidence during an incident.',
      si: 'සජීවී දර්ශන තිබුණද HDD පටිගත කිරීම නොමැතිව ආරක්ෂක වාර්තා නොලැබේ.',
    },
    validate: (_t, diag) => ({
      passed: diag.recordingCount >= minRec,
      statusText: {
        en: `${diag.recordingCount} / ${minRec} recording`,
        si: `${diag.recordingCount} / ${minRec} පටිගත වේ`,
      },
    }),
  };
}

function sHddFormat(id: string, minTb = 1): Omit<CctvGuidedStepSpec, 'stepNumber'> {
  return {
    id,
    title: {
      en: `Attach & Format ${minTb}TB+ Surveillance HDD`,
      si: `${minTb}TB+ Surveillance HDD සම්බන්ධ කර Format කරන්න`,
    },
    instruction: {
      en: `Connect a Surveillance HDD (>= ${minTb}TB) to the DVR/NVR via SATA Storage Link and click "Format HDD for Recording".`,
      si: `${minTb}TB හෝ වැඩි HDD එකක් SATA මගින් සම්බන්ධ කර Format කරන්න.`,
    },
    why: {
      en: 'Recorders cannot write video streams until a SATA HDD is formatted for circular overwrite.',
      si: 'Format නොකළ දෘඪ තැටියක වීඩියෝ පටිගත කළ නොහැක.',
    },
    targetCategory: 'storage',
    findTargetDeviceId: (t) => byType(t, 'hdd-storage')[0]?.id,
    validate: (t, diag) => ({
      passed: hasFormattedHddOnRecorder(t, diag, minTb),
      statusText: {
        en: hasFormattedHddOnRecorder(t, diag, minTb)
          ? `Formatted ${minTb}TB+ HDD mounted`
          : `Need formatted ${minTb}TB+ HDD wired via SATA`,
        si: hasFormattedHddOnRecorder(t, diag, minTb)
          ? `Format කළ ${minTb}TB+ HDD සූදානම්`
          : `${minTb}TB+ HDD SATA මගින් සම්බන්ධ කර Format කරන්න`,
      },
    }),
  };
}

function sMonitorHdmi(id: string): Omit<CctvGuidedStepSpec, 'stepNumber'> {
  return {
    id,
    title: { en: 'Verify HDMI Display Signal', si: 'HDMI මොනිටර සංඥාව තහවුරු කරන්න' },
    instruction: {
      en: 'Connect the DVR/NVR HDMI port to the CCTV Monitor using an HDMI / VGA cable and power both on.',
      si: 'DVR/NVR සිට CCTV මොනිටරයට HDMI / VGA රැහැන සම්බන්ධ කර දෙකම සක්‍රිය කරන්න.',
    },
    why: {
      en: 'Dedicated local monitors allow guards and staff to inspect cameras without a PC.',
      si: 'පරිගණකයක් නොමැතිව සජීවී දර්ශන බැලීමට HDMI මොනිටරය අවශ්‍ය වේ.',
    },
    targetCategory: 'display',
    findTargetDeviceId: (t) => byType(t, 'cctv-monitor')[0]?.id,
    validate: (_t, diag) => {
      const ok = Object.values(diag.monitorSignals).some((m) => m.hasSignal);
      return {
        passed: ok,
        statusText: {
          en: ok ? 'HDMI Signal Active' : 'No HDMI signal detected',
          si: ok ? 'HDMI සංඥාව සක්‍රියයි' : 'HDMI සංඥාවක් නොමැත',
        },
      };
    },
  };
}

function sPreview(id: string): Omit<CctvGuidedStepSpec, 'stepNumber'> {
  return {
    id,
    title: { en: 'Inspect Camera Preview Grid', si: 'Camera Preview ජාලය පරීක්ෂා කරන්න' },
    instruction: {
      en: 'Click "Camera Preview" in the top toolbar and confirm at least 1 camera shows a live feed.',
      si: 'ඉහළ තීරුවේ "Camera Preview" ඔබා සජීවී දර්ශන පරීක්ෂා කරන්න.',
    },
    why: {
      en: 'Visual inspection validates framing, scene preset, night vision, and active recording badges.',
      si: 'දර්ශන කෝණ, රාත්‍රී දර්ශනය සහ REC ලාංඡන තහවුරු කරගත හැක.',
    },
    targetCategory: 'preview',
    validate: (_t, diag, previewed) => ({
      passed: previewed && diag.onlineCount > 0,
      statusText: {
        en: previewed
          ? `Preview opened (${diag.onlineCount} online)`
          : 'Open Camera Preview from toolbar',
        si: previewed ? `Preview විවෘත කළා` : 'Camera Preview විවෘත කරන්න',
      },
    }),
  };
}

function sCustom(
  id: string,
  titleEn: string,
  titleSi: string,
  instEn: string,
  instSi: string,
  whyEn: string,
  whySi: string,
  check: (t: CctvTopologyState, d: CctvSystemDiagnostics, p: boolean) => boolean,
  okEn: string,
  failEn: string,
  targetCategory?: CctvCategory | 'preview',
  findTargetDeviceId?: (t: CctvTopologyState) => string | undefined
): Omit<CctvGuidedStepSpec, 'stepNumber'> {
  return {
    id,
    title: { en: titleEn, si: titleSi },
    instruction: { en: instEn, si: instSi },
    why: { en: whyEn, si: whySi },
    targetCategory,
    findTargetDeviceId,
    validate: (t, d, p) => {
      const passed = check(t, d, p);
      return {
        passed,
        statusText: { en: passed ? okEn : failEn, si: passed ? okEn : failEn },
      };
    },
  };
}

function mkTask(
  id: string,
  categoryId: CctvGuidedCategoryId,
  nameEn: string,
  nameSi: string,
  summaryEn: string,
  difficulty: CctvDifficulty,
  estimatedMinutes: number,
  devicesEn: string,
  cablesEn: string,
  configEn: string,
  expectedEn: string,
  tipEn: string,
  steps: Omit<CctvGuidedStepSpec, 'stepNumber'>[]
): CctvGuidedTask {
  return {
    id,
    categoryId,
    name: { en: nameEn, si: nameSi },
    summary: { en: summaryEn, si: summaryEn },
    difficulty,
    estimatedMinutes,
    recommendedDevices: { en: devicesEn, si: devicesEn },
    requiredCables: { en: cablesEn, si: cablesEn },
    requiredConfig: { en: configEn, si: configEn },
    expectedResult: { en: expectedEn, si: expectedEn },
    troubleshootingTip: { en: tipEn, si: tipEn },
    steps: renum(steps),
  };
}

// ============================================================
// 75 DISTINCT CCTV GUIDED TASKS ACROSS 9 CATEGORIES (A–I)
// ============================================================

export const CCTV_GUIDED_CATALOG: CctvGuidedTask[] = [
  // -------------------- A. CCTV Fundamentals (8) --------------------
  mkTask(
    'cctv-a1-first-camera', 'A',
    'A1. First Surveillance Camera Placement', 'A1. පළමු ආරක්ෂක කැමරාව තැබීම',
    'Learn the device library by placing, renaming, and inspecting your first CCTV camera.',
    'Beginner', 5, '1× Camera (any)', 'None required', 'Rename camera & check power',
    'Camera appears on canvas powered ON.', 'Click a device once to inspect it in Properties.',
    [
      sMode('a1-1', 'any'),
      sPlaceCams('a1-2', 1, 'any', 'CCTV Camera', 'CCTV කැමරාව'),
      sCustom('a1-3', 'Verify Camera Power On', 'කැමරා බලය පරීක්ෂා කරන්න',
        'Select your camera and ensure Power is ON inside Properties.',
        'කැමරාව තෝරා Properties හි බලය ON බව තහවුරු කරන්න.',
        'Unpowered cameras cannot transmit video.', 'බලය නොමැති කැමරා අක්‍රියයි.',
        (t) => camsOf(t).some((c) => c.powerOn), 'Camera powered ON', 'Turn camera Power ON', 'cameras'),
    ]
  ),
  mkTask(
    'cctv-a2-system-modes', 'A',
    'A2. Understanding CCTV Architectures', 'A2. CCTV පද්ධති ආකෘති අවබෝධය',
    'Compare Analog, IP, Direct PoE, and Hybrid modes by adding matching recorder hardware.',
    'Beginner', 6, '1× Recorder (DVR/NVR/XVR) + 1× Camera', 'Matching cable', 'Pick system mode',
    'Architecture mode matches recorder type.', 'Use DVR for BNC analog and NVR for IP cameras.',
    [
      sMode('a2-1', 'any'),
      sPlaceType('a2-2', ['dvr', 'nvr', 'hybrid-dvr'], 1, 'recorders', 'DVR / NVR / XVR Recorder', 'රෙකෝඩරය'),
      sPlaceCams('a2-3', 1, 'any', 'CCTV Camera', 'CCTV කැමරාව'),
    ]
  ),
  mkTask(
    'cctv-a3-monitor-hdmi', 'A',
    'A3. Connect a CCTV Monitor via HDMI', 'A3. HDMI හරහා මොනිටරය සම්බන්ධ කිරීම',
    'Wire a DVR or NVR video output to a dedicated 24/7 CCTV monitor.',
    'Beginner', 5, '1× Recorder + 1× CCTV Monitor', '1× HDMI / VGA cable', 'Power ON both devices',
    'Monitor shows HDMI OK signal.', 'Ensure both recorder and monitor are powered on.',
    [
      sPlaceType('a3-1', ['dvr', 'nvr', 'hybrid-dvr'], 1, 'recorders', 'Recorder', 'රෙකෝඩරය'),
      sPlaceType('a3-2', ['cctv-monitor'], 1, 'display', 'CCTV Monitor', 'CCTV මොනිටරය'),
      sMonitorHdmi('a3-3'),
    ]
  ),
  mkTask(
    'cctv-a4-hdd-basics', 'A',
    'A4. Attach & Format a Surveillance HDD', 'A4. Surveillance HDD සම්බන්ධ කර Format කිරීම',
    'Mount a SATA hard disk into a recorder and initialize it for video storage.',
    'Beginner', 5, '1× Recorder + 1× Surveillance HDD', '1× SATA Storage Link', 'Format HDD',
    'Recorder reports HDD formatted & mounted.', 'Click Format HDD in the HDD Properties panel.',
    [
      sPlaceType('a4-1', ['dvr', 'nvr', 'hybrid-dvr'], 1, 'recorders', 'Recorder', 'රෙකෝඩරය'),
      sPlaceType('a4-2', ['hdd-storage'], 1, 'storage', 'Surveillance HDD', 'Surveillance HDD'),
      sCable('a4-3', ['sata-storage'], 1, 'SATA Storage Link', 'SATA රැහැන'),
      sHddFormat('a4-4', 1),
    ]
  ),
  mkTask(
    'cctv-a5-scene-presets', 'A',
    'A5. Configure Camera Location Presets', 'A5. කැමරා ස්ථාන දර්ශන සැකසීම',
    'Assign entrance, parking, or lobby scene presets and inspect them in Live Preview.',
    'Beginner', 6, '2× Cameras', 'Optional', 'Assign different scene presets',
    'Cameras represent distinct site zones.', 'Change Location Scene Preset inside Camera Properties.',
    [
      sPlaceCams('a5-1', 2, 'any', 'Cameras', 'කැමරා'),
      sCustom('a5-2', 'Use 2 Distinct Scene Presets', 'වෙනස් දර්ශන 2ක් තෝරන්න',
        'Select your cameras and assign at least 2 different Location Scene Presets (e.g. Entrance & Parking).',
        'කැමරා දෙකට වෙනස් Location Scene Presets 2ක් තෝරන්න.',
        'Proper labeling helps operators identify zones instantly.', 'කලාප හඳුනාගැනීම පහසු කරයි.',
        (t) => new Set(camsOf(t).map((c) => c.cameraConfig?.scenePreset)).size >= 2,
        'Multiple zones configured', 'Pick distinct scene presets on 2 cameras', 'cameras'),
    ]
  ),
  mkTask(
    'cctv-a6-night-vision', 'A',
    'A6. Enable IR Night Vision Cameras', 'A6. IR රාත්‍රී දර්ශනය සක්‍රිය කිරීම',
    'Configure outdoor/indoor cameras with IR LED night vision enabled for low-light security.',
    'Beginner', 5, '1× Outdoor Camera or Bullet Camera', 'None required', 'Check Night Vision (IR LED)',
    'Night Vision toggle active on camera.', 'Inspect the IR checkbox under Camera Properties.',
    [
      sPlaceCams('a6-1', 1, 'any', 'Camera', 'කැමරාව'),
      sCustom('a6-2', 'Enable Night Vision (IR)', 'රාත්‍රී දර්ශනය (IR) සක්‍රිය කරන්න',
        'Enable the "Night Vision (IR LED)" checkbox on at least one camera.',
        'අවම වශයෙන් කැමරා 1ක Night Vision සක්‍රිය කරන්න.',
        'IR illumination enables visibility in zero-lux darkness.', 'අඳුරේ පැහැදිලි දර්ශන ලබා ගනී.',
        (t) => camsOf(t).some((c) => Boolean(c.cameraConfig?.nightVision)),
        'IR Night Vision active', 'Enable Night Vision checkbox', 'cameras'),
    ]
  ),
  mkTask(
    'cctv-a7-resolution-fps', 'A',
    'A7. Select Camera Resolution & FPS', 'A7. කැමරා විභේදනය සහ FPS සැකසීම',
    'Configure a high-definition 1080p/4MP/4K stream at 25 or 30 FPS.',
    'Beginner', 5, '1× Camera', 'None', 'Set 4MP/4K & 25/30 FPS',
    'Camera configured for crisp high-framerate video.', 'Higher resolution consumes more HDD storage.',
    [
      sPlaceCams('a7-1', 1, 'any', 'Camera', 'කැමරාව'),
      sCustom('a7-2', 'Set 4MP or 4K at 25+ FPS', '4MP හෝ 4K @ 25+ FPS සකසන්න',
        'Open Camera Properties and pick 4MP or 4K resolution with 25 or 30 FPS.',
        'කැමරා Properties හි 4MP/4K සහ 25/30 FPS තෝරන්න.',
        'Higher resolution captures faces and license plates clearly.', 'මුහුණු සහ අංක තහඩු පැහැදිලිව පෙනේ.',
        (t) =>
          camsOf(t).some(
            (c) =>
              (c.cameraConfig?.resolution === '4MP' || c.cameraConfig?.resolution === '4K') &&
              (c.cameraConfig?.fps || 0) >= 25
          ),
        'HD high-FPS configured', 'Select 4MP/4K & 25/30 FPS', 'cameras'),
    ]
  ),
  mkTask(
    'cctv-a8-preview-tour', 'A',
    'A8. First Live Preview Verification', 'A8. පළමු සජීවී Preview පරීක්ෂාව',
    'Build a single working camera link and verify it live on the Camera Preview wall.',
    'Beginner', 8, '1× Camera + 1× Recorder', 'BNC or Cat6 PoE', 'Pair camera & open Preview',
    'Camera displays LIVE feed inside Preview Modal.', 'Check that camera is paired inside recorder channels.',
    [
      sPlaceCams('a8-1', 1, 'any', 'Camera', 'කැමරාව'),
      sPlaceType('a8-2', ['dvr', 'nvr', 'hybrid-dvr'], 1, 'recorders', 'Recorder', 'රෙකෝඩරය'),
      sOnline('a8-3', 1),
      sPreview('a8-4'),
    ]
  ),

  // -------------------- B. Analog CCTV Installation (8) --------------------
  mkTask(
    'cctv-b1-single-analog', 'B',
    'B1. Single Analog Bullet Camera + DVR', 'B1. තනි Analog Bullet කැමරාව + DVR',
    'Wire one Analog Bullet camera to an 8-CH DVR using BNC coaxial cable.',
    'Beginner', 8, '1× Analog Bullet + 1× DVR', '1× BNC Coax', '12V adapter ON + pair CH',
    'Analog camera ONLINE on DVR.', 'Enable 12V DC Local Power Adapter on the camera.',
    [
      sMode('b1-1', 'analog'),
      sPlaceCams('b1-2', 1, ['analog-bullet'], 'Analog Bullet Camera', 'Analog Bullet කැමරාව'),
      sPlaceType('b1-3', ['dvr'], 1, 'recorders', 'DVR Recorder', 'DVR රෙකෝඩරය'),
      sCable('b1-4', ['bnc'], 1, 'BNC Coaxial Cable', 'BNC රැහැන'),
      sOnline('b1-5', 1),
    ]
  ),
  mkTask(
    'cctv-b2-two-analog', 'B',
    'B2. Dual Analog Camera Home Setup', 'B2. නිවසට Analog කැමරා 2ක පද්ධතිය',
    'Install 1 Analog Bullet (outdoor) and 1 Analog Dome (indoor) connected to a DVR.',
    'Beginner', 10, '1× Analog Bullet + 1× Analog Dome + DVR + HDD + Monitor', '2× BNC, 1× SATA, 1× HDMI',
    'Pair both channels + format HDD', 'Both cameras online and recording.', 'DVR only accepts BNC analog feeds.',
    [
      sMode('b2-1', 'analog'),
      sPlaceCams('b2-2', 1, ['analog-bullet'], 'Analog Bullet Camera', 'Analog Bullet කැමරාව'),
      sPlaceCams('b2-3', 1, ['analog-dome'], 'Analog Dome Camera', 'Analog Dome කැමරාව'),
      sPlaceType('b2-4', ['dvr'], 1, 'recorders', 'DVR Recorder', 'DVR රෙකෝඩරය'),
      sCable('b2-5', ['bnc'], 2, 'BNC Coaxial Cable', 'BNC රැහැන්'),
      sHddFormat('b2-6', 1),
      sRecording('b2-7', 2),
    ]
  ),
  mkTask(
    'cctv-b3-analog-4cam', 'B',
    'B3. 4-Camera Analog Surveillance Kit', 'B3. කැමරා 4ක Analog CCTV කට්ටලය',
    'Deploy a complete 4-channel analog kit with HDD loop recording and HDMI monitor.',
    'Intermediate', 14, '4× Analog Cameras + DVR + HDD + Monitor', '4× BNC, SATA, HDMI',
    'Pair 4 channels + format HDD', '4 cameras recording + HDMI active.', 'Check all 4 cameras have 12V DC adapter ON.',
    [
      sMode('b3-1', 'analog'),
      sPlaceCams('b3-2', 4, 'analog', 'Analog Cameras', 'Analog කැමරා'),
      sPlaceType('b3-3', ['dvr'], 1, 'recorders', 'DVR Recorder', 'DVR රෙකෝඩරය'),
      sCable('b3-4', ['bnc'], 4, 'BNC Coaxial Cable', 'BNC රැහැන්'),
      sMonitorHdmi('b3-5'),
      sHddFormat('b3-6', 2),
      sRecording('b3-7', 4),
    ]
  ),
  mkTask(
    'cctv-b4-analog-12v', 'B',
    'B4. Analog 12V DC Power Check', 'B4. Analog 12V DC බල පරීක්ෂාව',
    'Verify that every analog camera has local 12V DC power enabled because BNC carries no power.',
    'Beginner', 7, '2× Analog Cameras + DVR', '2× BNC', 'Enable 12V DC Local Adapter',
    'All analog cameras report powered = true.', 'BNC coax carries video only—always verify 12V power.',
    [
      sPlaceCams('b4-1', 2, 'analog', 'Analog Cameras', 'Analog කැමරා'),
      sCustom('b4-2', 'Enable 12V Adapter on All Analog Cameras', 'සියලු Analog කැමරාවල 12V බලය සක්‍රිය කරන්න',
        'Select each analog camera and enable "12V DC Local Power Adapter".',
        'සෑම Analog කැමරාවකම 12V DC බලය සක්‍රිය කරන්න.',
        'Coax BNC does not provide PoE power.', 'BNC හරහා විදුලි බලය නොලැබේ.',
        (t) => {
          const list = analogCamsOf(t);
          return list.length >= 2 && list.every((c) => Boolean(c.cameraConfig?.localPowerAdapter));
        },
        'All analog cameras have 12V DC', 'Enable 12V adapter on every analog camera', 'cameras'),
    ]
  ),
  mkTask(
    'cctv-b5-analog-dvr-pair', 'B',
    'B5. Pair Analog Cameras to DVR Channels', 'B5. Analog කැමරා DVR නාලිකා වෙත යුගල කිරීම',
    'Register connected analog cameras inside DVR Registered Camera Channels.',
    'Beginner', 8, '2× Analog Cameras + DVR', '2× BNC', 'Check channel checkboxes on DVR',
    'DVR has 2+ registered analog channels.', 'Open DVR Properties -> Registered Camera Channels.',
    [
      sPlaceCams('b5-1', 2, 'analog', 'Analog Cameras', 'Analog කැමරා'),
      sPlaceType('b5-2', ['dvr'], 1, 'recorders', 'DVR Recorder', 'DVR රෙකෝඩරය'),
      sCable('b5-3', ['bnc'], 2, 'BNC Coaxial Cable', 'BNC රැහැන්'),
      sOnline('b5-4', 2),
    ]
  ),
  mkTask(
    'cctv-b6-analog-motion', 'B',
    'B6. Analog Motion-Triggered Recording', 'B6. Analog Motion-Triggered පටිගත කිරීම',
    'Switch the DVR to Motion schedule and enable Motion Detection on analog cameras to save HDD space.',
    'Intermediate', 9, '2× Analog Cameras + DVR + HDD', '2× BNC, SATA', 'DVR schedule = motion',
    'Motion recording saves storage during idle hours.', 'Toggle Motion Detection Alerts in camera properties.',
    [
      sPlaceType('b6-1', ['dvr'], 1, 'recorders', 'DVR Recorder', 'DVR රෙකෝඩරය'),
      sCustom('b6-2', 'Set DVR Schedule to Motion', 'DVR කාලසටහන Motion ලෙස සකසන්න',
        'Select DVR and change Recording Schedule to "Motion-Triggered Recording".',
        'DVR තෝරා Recording Schedule "motion" ලෙස සකසන්න.',
        'Motion recording extends HDD retention days dramatically.', 'HDD ධාරිතාව ඉතිරි කරයි.',
        (t) => byType(t, 'dvr').some((d) => d.recorderConfig?.recordingSchedule === 'motion'),
        'DVR set to Motion schedule', 'Set DVR schedule to Motion', 'recorders'),
      sCustom('b6-3', 'Enable Motion Detection on 2+ Cameras', 'කැමරා 2+ ක Motion Detection සක්‍රිය කරන්න',
        'Check "Motion Detection Alerts" on at least 2 cameras.',
        'කැමරා 2+ ක Motion Detection සක්‍රිය කරන්න.',
        'Triggers DVR recording only when movement occurs.', 'චලනයක් ඇති විට පමණක් පටිගත වේ.',
        (t) => camsOf(t).filter((c) => c.cameraConfig?.motionDetection).length >= 2,
        'Motion alerts active on 2+ cameras', 'Enable Motion Detection on 2 cameras', 'cameras'),
    ]
  ),
  mkTask(
    'cctv-b7-analog-monitor-wall', 'B',
    'B7. Analog DVR + Monitor Preview Wall', 'B7. Analog DVR + මොනිටර පරීක්ෂාව',
    'Complete an analog DVR monitoring wall with live HDMI output and open Preview.',
    'Beginner', 9, '2× Analog Cameras + DVR + Monitor', '2× BNC, HDMI', 'Live HDMI + Preview',
    'Both HDMI monitor and Camera Preview show signal.', 'Set monitor layout to 4-camera grid (2x2).',
    [
      sPlaceCams('b7-1', 2, 'analog', 'Analog Cameras', 'Analog කැමරා'),
      sPlaceType('b7-2', ['dvr'], 1, 'recorders', 'DVR', 'DVR'),
      sCable('b7-3', ['bnc'], 2, 'BNC Coaxial Cable', 'BNC රැහැන්'),
      sMonitorHdmi('b7-4'),
      sOnline('b7-5', 2),
      sPreview('b7-6'),
    ]
  ),
  mkTask(
    'cctv-b8-analog-6cam', 'B',
    'B8. 6-Camera Analog Perimeter Kit', 'B8. කැමරා 6ක Analog වටපිටා පද්ධතිය',
    'Scale up an analog DVR to 6 cameras with a 4TB surveillance HDD and continuous recording.',
    'Advanced', 18, '6× Analog Cameras + DVR + 4TB HDD + Monitor', '6× BNC, SATA, HDMI',
    '6 channels registered + 4TB HDD formatted', 'All 6 analog feeds recording.', 'Use DVR-8CH which supports up to 8 BNC ports.',
    [
      sMode('b8-1', 'analog'),
      sPlaceCams('b8-2', 6, 'analog', 'Analog Cameras', 'Analog කැමරා'),
      sPlaceType('b8-3', ['dvr'], 1, 'recorders', 'DVR Recorder', 'DVR'),
      sCable('b8-4', ['bnc'], 6, 'BNC Coaxial Cable', 'BNC රැහැන්'),
      sHddFormat('b8-5', 4),
      sRecording('b8-6', 6),
    ]
  ),

  // -------------------- C. IP CCTV Installation (8) --------------------
  mkTask(
    'cctv-c1-single-ip', 'C',
    'C1. First IP Camera via PoE Switch + NVR', 'C1. PoE Switch + NVR සමඟ පළමු IP කැමරාව',
    'Connect one IP Bullet camera through a PoE Switch to an NVR.',
    'Beginner', 10, '1× IP Bullet + PoE Switch + NVR', '2× Cat6 (PoE / Data)',
    'Unique IP same subnet + pair channel', 'IP camera ONLINE on NVR.', 'Ensure camera IP shares subnet with NVR.',
    [
      sMode('c1-1', 'ip'),
      sPlaceCams('c1-2', 1, ['ip-bullet'], 'IP Bullet Camera', 'IP Bullet කැමරාව'),
      sPlaceType('c1-3', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sPlaceType('c1-4', ['nvr'], 1, 'recorders', 'NVR Recorder', 'NVR'),
      sCable('c1-5', ['ethernet-poe', 'ethernet'], 2, 'Cat6 Ethernet', 'Cat6 Ethernet'),
      sOnline('c1-6', 1),
    ]
  ),
  mkTask(
    'cctv-c2-dual-ip', 'C',
    'C2. Dual IP Bullet & Dome System', 'C2. IP Bullet සහ Dome කැමරා 2ක පද්ධතිය',
    'Install 1 IP Bullet and 1 IP Dome camera onto a PoE Switch and NVR with HDD recording.',
    'Beginner', 12, 'IP Bullet + IP Dome + PoE Switch + NVR + HDD + Monitor', 'Cat6 PoE, SATA, HDMI',
    'Pair channels + format HDD', 'Both IP cameras online & recording.', 'Check unique IPv4 on each camera.',
    [
      sMode('c2-1', 'ip'),
      sPlaceCams('c2-2', 1, ['ip-bullet'], 'IP Bullet', 'IP Bullet'),
      sPlaceCams('c2-3', 1, ['ip-dome'], 'IP Dome', 'IP Dome'),
      sPlaceType('c2-4', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sPlaceType('c2-5', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sHddFormat('c2-6', 2),
      sRecording('c2-7', 2),
    ]
  ),
  mkTask(
    'cctv-c3-ptz-setup', 'C',
    'C3. PTZ Motorized IP Camera Setup', 'C3. PTZ IP කැමරා ස්ථාපනය',
    'Place a high-power PTZ camera, wire via PoE+, and adjust Pan Angle & Optical Zoom.',
    'Intermediate', 12, '1× PTZ Camera + PoE Switch + NVR', 'Cat6 PoE',
    'Adjust PTZ Pan/Zoom + power online', 'PTZ camera online with custom Pan/Zoom.', 'PTZ cameras draw 24W PoE+ — watch the switch budget!',
    [
      sPlaceCams('c3-1', 1, ['ptz-camera'], 'PTZ Camera', 'PTZ කැමරාව'),
      sPlaceType('c3-2', ['poe-switch', 'nvr'], 1, 'network', 'PoE Switch or NVR', 'PoE Switch හෝ NVR'),
      sCustom('c3-3', 'Adjust PTZ Pan or Zoom', 'PTZ Pan හෝ Zoom සකසන්න',
        'Select the PTZ camera and adjust Pan Angle (non-zero) or Optical Zoom (>1x).',
        'PTZ කැමරාව තෝරා Pan හෝ Zoom වෙනස් කරන්න.',
        'Confirms PTZ telemetry controls are tuned for the site.', 'PTZ දර්ශන කෝණය සකසයි.',
        (t) =>
          byType(t, 'ptz-camera').some(
            (c) => (c.cameraConfig?.ptzPanDeg || 0) !== 0 || (c.cameraConfig?.ptzZoom || 1) > 1
          ),
        'PTZ angle/zoom adjusted', 'Adjust PTZ slider in Properties', 'cameras'),
      sOnline('c3-4', 1),
    ]
  ),
  mkTask(
    'cctv-c4-indoor-outdoor-ip', 'C',
    'C4. Indoor + Outdoor 4K IP Pair', 'C4. Indoor සහ Outdoor 4K IP කැමරා',
    'Combine an Indoor 2K camera and Outdoor 4K weatherproof camera on an NVR.',
    'Intermediate', 12, '1× Indoor + 1× Outdoor + PoE Switch + NVR', 'Cat6 PoE',
    '4K resolution on Outdoor cam', 'Both indoor and outdoor feeds online.', 'Verify PoE budget accommodates 4K IR draw.',
    [
      sPlaceCams('c4-1', 1, ['indoor-camera'], 'Indoor Camera', 'Indoor කැමරාව'),
      sPlaceCams('c4-2', 1, ['outdoor-camera'], 'Outdoor 4K Camera', 'Outdoor 4K කැමරාව'),
      sPlaceType('c4-3', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sOnline('c4-4', 2),
    ]
  ),
  mkTask(
    'cctv-c5-ip-4cam-lan', 'C',
    'C5. 4-Camera IP Surveillance LAN', 'C5. කැමරා 4ක IP CCTV ජාලය',
    'Connect 4 IP cameras to a PoE Switch, uplink to NVR, add HDD + Monitor, and verify recording.',
    'Intermediate', 15, '4× IP Cameras + PoE Switch + NVR + HDD + Monitor', '5× Cat6, SATA, HDMI',
    'Unique IPs + pair 4 channels', 'All 4 IP cameras online & recording.', 'Check switch PoE wattage >= total camera draw.',
    [
      sMode('c5-1', 'ip'),
      sPlaceCams('c5-2', 4, 'ip', 'IP Cameras', 'IP කැමරා'),
      sPlaceType('c5-3', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sPlaceType('c5-4', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sHddFormat('c5-5', 4),
      sMonitorHdmi('c5-6'),
      sRecording('c5-7', 4),
    ]
  ),
  mkTask(
    'cctv-c6-non-poe-switch', 'C',
    'C6. IP Cameras on Non-PoE Ethernet Switch', 'C6. Non-PoE Switch මත IP කැමරා',
    'Power IP cameras using 12V DC local adapters when deploying with a standard Ethernet Switch.',
    'Intermediate', 11, '2× IP Cameras + Ethernet Switch + NVR', '3× Cat6 Ethernet',
    '12V DC adapter ON for each camera', 'Both cameras online via data-only switch.', 'Standard switches supply zero PoE watts.',
    [
      sPlaceCams('c6-1', 2, 'ip', 'IP Cameras', 'IP කැමරා'),
      sPlaceType('c6-2', ['ethernet-switch'], 1, 'network', 'Ethernet Switch (Non-PoE)', 'Ethernet Switch'),
      sPlaceType('c6-3', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sCustom('c6-4', 'Enable 12V Local Power on IP Cameras', 'IP කැමරාවල 12V බලය සක්‍රිය කරන්න',
        'Enable "12V DC Local Power Adapter" on at least 2 IP cameras.',
        'IP කැමරා 2ක 12V DC Local Power Adapter සක්‍රිය කරන්න.',
        'Non-PoE switches do not power cameras over Ethernet.', 'Non-PoE Switch විදුලිය ලබා නොදේ.',
        (t) => ipCamsOf(t).filter((c) => c.cameraConfig?.localPowerAdapter).length >= 2,
        '12V DC enabled on 2+ IP cameras', 'Enable 12V local adapter', 'cameras'),
      sOnline('c6-5', 2),
    ]
  ),
  mkTask(
    'cctv-c7-ip-unique-plan', 'C',
    'C7. IP Camera Static Addressing Plan', 'C7. IP කැමරා ස්ථිතික IP සැලැස්ම',
    'Verify 3 IP cameras have unique, valid IPv4 addresses on the same subnet as the NVR.',
    'Intermediate', 10, '3× IP Cameras + NVR', 'Optional', 'No duplicate IPs, matching subnet',
    'Zero IP conflicts and matching subnet.', 'Read red IP warnings directly in Camera Properties.',
    [
      sPlaceCams('c7-1', 3, 'ip', 'IP Cameras', 'IP කැමරා'),
      sPlaceType('c7-2', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sCustom('c7-3', 'Verify Unique Same-Subnet IPs', 'අද්විතීය එකම උපජාල IP තහවුරු කරන්න',
        'Ensure all IP cameras and NVR have valid, unique IPv4 addresses in the same subnet.',
        'සියලු IP කැමරා සහ NVR එකම උපජාලයේ අද්විතීය IPv4 ලිපින දරන බව තහවුරු කරන්න.',
        'Duplicate or mismatched subnets block RTSP/ONVIF streams.', 'IP ගැටුම් වීඩියෝ අවහිර කරයි.',
        (t) => {
          const nvr = byType(t, 'nvr')[0];
          const cams = ipCamsOf(t);
          if (!nvr?.recorderConfig?.ipAddress || cams.length < 3) return false;
          if (countDuplicateIps(t) > 0) return false;
          return cams.every((c) => {
            const ip = c.cameraConfig?.ipAddress || '';
            const mask = c.cameraConfig?.subnetMask || '';
            return (
              isValidIPv4(ip) &&
              isValidSubnetMask(mask) &&
              isSameSubnet(ip, mask, nvr.recorderConfig!.ipAddress)
            );
          });
        },
        'All IPs valid, unique & same subnet', 'Fix duplicate or mismatched IP', 'cameras'),
    ]
  ),
  mkTask(
    'cctv-c8-ip-preview-audit', 'C',
    'C8. Full IP System Commissioning Check', 'C8. සම්පූර්ණ IP පද්ධති පරීක්ෂාව',
    'Verify 3 IP cameras online, HDMI active, formatted HDD, recording, and Preview inspected.',
    'Intermediate', 14, '3× IP Cameras + PoE Switch + NVR + HDD + Monitor', 'Cat6 PoE, SATA, HDMI',
    'Pair + format + preview', 'Full end-to-end IP commissioning pass.', 'Review System Overview in Properties.',
    [
      sPlaceCams('c8-1', 3, 'ip', 'IP Cameras', 'IP කැමරා'),
      sPlaceType('c8-2', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sMonitorHdmi('c8-3'),
      sHddFormat('c8-4', 2),
      sRecording('c8-5', 3),
      sPreview('c8-6'),
    ]
  ),

  // -------------------- D. PoE CCTV Systems (8) --------------------
  mkTask(
    'cctv-d1-direct-poe-2', 'D',
    'D1. Direct PoE NVR (2 Cameras)', 'D1. සෘජු PoE NVR (කැමරා 2)',
    'Plug 2 IP cameras directly into the built-in PoE ports on an NVR without a switch.',
    'Beginner', 10, '2× IP Cameras + 1× NVR', '2× Cat6 PoE', 'Mode: direct-poe',
    'Both cameras powered and online via NVR PoE ports.', 'Select NVR PoE-1 / PoE-2 ports when cabling.',
    [
      sMode('d1-1', 'direct-poe'),
      sPlaceCams('d1-2', 2, 'ip', 'IP Cameras', 'IP කැමරා'),
      sPlaceType('d1-3', ['nvr'], 1, 'recorders', 'NVR (Built-in PoE)', 'PoE NVR'),
      sCable('d1-4', ['ethernet-poe'], 2, 'Cat6 Ethernet (PoE)', 'Cat6 PoE'),
      sOnline('d1-5', 2),
    ]
  ),
  mkTask(
    'cctv-d2-direct-poe-4', 'D',
    'D2. Direct PoE NVR (4 Cameras Full)', 'D2. සෘජු PoE NVR (කැමරා 4)',
    'Populate all 4 built-in NVR PoE ports and verify wattage stays within 65W budget.',
    'Intermediate', 14, '4× IP Cameras + NVR + HDD + Monitor', '4× Cat6 PoE, SATA, HDMI',
    'All 4 PoE ports online', 'No PoE overload & 4 cameras recording.', 'PTZ cameras draw 24W each—check total watts.',
    [
      sMode('d2-1', 'direct-poe'),
      sPlaceCams('d2-2', 4, 'ip', 'IP Cameras', 'IP කැමරා'),
      sPlaceType('d2-3', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sCable('d2-4', ['ethernet-poe'], 4, 'Cat6 PoE', 'Cat6 PoE'),
      sCustom('d2-5', 'Verify NVR PoE Not Overloaded', 'NVR PoE අධි බර නොවන බව තහවුරු කරන්න',
        'Ensure built-in NVR PoE load does not exceed its wattage budget.',
        'NVR PoE භාවිතය උපරිම බල සීමාව නොඉක්මවන බව තහවුරු කරන්න.',
        'Overloaded PoE drops excess cameras offline.', 'PoE අධි බර කැමරා අක්‍රිය කරයි.',
        (t, d) => {
          const nvr = byType(t, 'nvr')[0];
          const p = nvr ? d.switchPoeUsage[nvr.id] : undefined;
          return Boolean(p && p.usedWatts > 0 && !p.overloaded);
        },
        'PoE load within budget', 'Reduce PTZ load or add 12V adapter', 'recorders'),
      sRecording('d2-6', 4),
    ]
  ),
  mkTask(
    'cctv-d3-poe-switch-budget', 'D',
    'D3. Size a PoE+ Switch Budget (120W+)', 'D3. PoE+ Switch බල සීමාව (120W+) සැකසීම',
    'Upgrade a PoE Switch wattage budget to 120W or 240W to safely handle multiple PTZ cameras.',
    'Intermediate', 9, '1× PoE Switch + 2× PTZ Cameras', '2× Cat6 PoE', 'Switch PoE Budget >= 120W',
    'PoE switch comfortably powers high-wattage PTZ cameras.', 'Open PoE Switch Properties -> Budget dropdown.',
    [
      sPlaceType('d3-1', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sPlaceCams('d3-2', 2, ['ptz-camera'], 'PTZ Cameras', 'PTZ කැමරා'),
      sCustom('d3-3', 'Raise Switch PoE Budget to 120W+', 'PoE බල සීමාව 120W+ කරන්න',
        'Select the PoE Switch and raise its PoE Budget to 120W or 240W.',
        'PoE Switch තෝරා බල සීමාව 120W හෝ 240W කරන්න.',
        'Two 24W PTZs + future expansion require PoE+ headroom.', 'PTZ කැමරා සඳහා වැඩි PoE බලයක් අවශ්‍යයි.',
        (t) => byType(t, 'poe-switch').some((s) => (s.switchConfig?.poeBudgetWatts || 0) >= 120),
        'Switch budget >= 120W', 'Select 120W or 240W on PoE Switch', 'network'),
    ]
  ),
  mkTask(
    'cctv-d4-poe-ptz-plus', 'D',
    'D4. High-Power PTZ Over PoE+ Switch', 'D4. PoE+ Switch මගින් PTZ බලය',
    'Run 2 PTZ cameras plus 2 IP Dome cameras on a single PoE+ Switch with NVR uplink.',
    'Intermediate', 14, '2× PTZ + 2× IP Dome + PoE Switch + NVR', '5× Cat6 PoE/Data', '120W+ budget',
    'Zero PoE overload; all 4 cameras online.', 'Watch the PoE progress bar on the switch.',
    [
      sPlaceCams('d4-1', 2, ['ptz-camera'], 'PTZ Cameras', 'PTZ කැමරා'),
      sPlaceCams('d4-2', 2, ['ip-dome'], 'IP Dome Cameras', 'IP Dome කැමරා'),
      sPlaceType('d4-3', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sPlaceType('d4-4', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sOnline('d4-5', 4),
    ]
  ),
  mkTask(
    'cctv-d5-poe-enterprise-240', 'D',
    'D5. 240W Enterprise PoE++ Switch', 'D5. 240W Enterprise PoE++ Switch',
    'Configure an enterprise 240W PoE++ switch ready for heavy 4K & PTZ campus deployments.',
    'Advanced', 10, '1× PoE Switch + 3× Outdoor/PTZ', '3× Cat6 PoE', 'Budget = 240W',
    'Switch configured at 240W PoE++.', 'High PoE budgets prevent brownouts when IR LEDs kick in.',
    [
      sPlaceType('d5-1', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sCustom('d5-2', 'Configure 240W PoE++ Budget', '240W PoE++ සකසන්න',
        'Set Switch PoE Budget to 240W (Enterprise CCTV PoE++).',
        'Switch PoE බල සීමාව 240W ලෙස තෝරන්න.',
        'IR night mode spikes camera power draw simultaneously.', 'රාත්‍රී IR බලය වැඩි වේ.',
        (t) => byType(t, 'poe-switch').some((s) => (s.switchConfig?.poeBudgetWatts || 0) >= 240),
        '240W PoE++ configured', 'Select 240W on PoE Switch', 'network'),
    ]
  ),
  mkTask(
    'cctv-d6-poe-hybrid-fallback', 'D',
    'D6. Local 12V Fallback on Light PoE Switch', 'D6. කුඩා PoE Switch මත 12V බල අනුපූරකය',
    'Keep cameras running on a 30W Light PoE switch by enabling 12V local adapters on extra cameras.',
    'Intermediate', 12, '3× IP/PTZ + 30W PoE Switch + NVR', '3× Cat6 PoE', '30W budget + 12V fallback',
    'Cameras online despite tight PoE budget.', 'Use 12V adapters to offload high-draw PTZ cameras.',
    [
      sPlaceType('d6-1', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sPlaceCams('d6-2', 3, 'ip', 'IP/PTZ Cameras', 'IP/PTZ කැමරා'),
      sCustom('d6-3', 'Enable 12V Adapter on 1+ Camera', 'කැමරා 1ක 12V බලය සක්‍රිය කරන්න',
        'Enable "12V DC Local Power Adapter" on at least one camera to offload PoE.',
        'PoE භාරය අඩු කිරීමට අවම වශයෙන් කැමරා 1ක 12V බලය සක්‍රිය කරන්න.',
        'External power injectors/adapters keep tight PoE switches stable.', 'PoE බර සමබර කරයි.',
        (t) => ipCamsOf(t).some((c) => c.cameraConfig?.localPowerAdapter),
        '12V offload active', 'Enable 12V adapter on a camera', 'cameras'),
      sOnline('d6-4', 3),
    ]
  ),
  mkTask(
    'cctv-d7-poe-uplink-nvr', 'D',
    'D7. PoE Switch Uplink to NVR LAN', 'D7. PoE Switch සිට NVR LAN සබැඳිය',
    'Connect a PoE Switch uplink to an NVR using standard Cat6 data Ethernet.',
    'Beginner', 8, '1× PoE Switch + 1× NVR', '1× Cat6 Data', 'Wire uplink port',
    'Active Ethernet link carrying camera streams to NVR.', 'Use non-PoE Ethernet cable for switch-to-NVR uplink.',
    [
      sPlaceType('d7-1', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sPlaceType('d7-2', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sCable('d7-3', ['ethernet', 'ethernet-poe'], 1, 'Cat6 Ethernet Uplink', 'Cat6 Uplink'),
    ]
  ),
  mkTask(
    'cctv-d8-poe-full-audit', 'D',
    'D8. PoE Link & Power Verification', 'D8. PoE සබැඳි හා බල විගණනය',
    'Build a 3-camera PoE system and confirm zero overloaded switches and all feeds recording.',
    'Intermediate', 14, '3× IP Cameras + PoE Switch + NVR + HDD', 'Cat6 PoE, SATA', 'Healthy PoE & REC',
    'All PoE usage healthy, 3 cameras recording.', 'Check green/cyan PoE usage badges directly on canvas.',
    [
      sPlaceCams('d8-1', 3, 'ip', 'IP Cameras', 'IP කැමරා'),
      sPlaceType('d8-2', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sPlaceType('d8-3', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sHddFormat('d8-4', 2),
      sRecording('d8-5', 3),
    ]
  ),

  // -------------------- E. DVR & NVR Configuration (8) --------------------
  mkTask(
    'cctv-e1-hdd-4tb', 'E',
    'E1. Install & Format 4TB Surveillance HDD', 'E1. 4TB Surveillance HDD සැකසීම',
    'Select a 4TB (~30 days) HDD, attach via SATA to DVR/NVR, and format it.',
    'Beginner', 6, '1× Recorder + 1× 4TB HDD', '1× SATA Storage Link', 'Set 4TB + Format',
    'Recorder detects 4TB formatted HDD.', 'Change Capacity dropdown inside HDD Properties.',
    [
      sPlaceType('e1-1', ['dvr', 'nvr', 'hybrid-dvr'], 1, 'recorders', 'Recorder', 'රෙකෝඩරය'),
      sPlaceType('e1-2', ['hdd-storage'], 1, 'storage', 'Surveillance HDD', 'HDD'),
      sHddFormat('e1-3', 4),
    ]
  ),
  mkTask(
    'cctv-e2-hdd-8tb', 'E',
    'E2. Long-Retention 8TB Enterprise HDD', 'E2. දීර්ඝ ගබඩා 8TB HDD සැකසීම',
    'Upgrade recorder storage to 8TB (~60 days) for compliance-grade video retention.',
    'Intermediate', 7, '1× NVR + 1× 8TB HDD', '1× SATA', 'Capacity 8TB + Format',
    '8TB formatted storage mounted on NVR.', 'Use 8TB for 4K multi-camera archives.',
    [
      sPlaceType('e2-1', ['nvr', 'dvr', 'hybrid-dvr'], 1, 'recorders', 'Recorder', 'රෙකෝඩරය'),
      sHddFormat('e2-2', 8),
    ]
  ),
  mkTask(
    'cctv-e3-continuous-rec', 'E',
    'E3. 24/7 Continuous Recording Schedule', 'E3. 24/7 අඛණ්ඩ පටිගත කාලසටහන',
    'Ensure the recorder is on 24/7 Continuous mode with active recording enabled.',
    'Beginner', 8, '2× Cameras + Recorder + HDD', 'SATA + Camera links', 'Schedule = continuous',
    '2+ cameras continuously recording.', 'Check recorder schedule is not set to Paused.',
    [
      sCustom('e3-1', 'Set Schedule to 24/7 Continuous', '24/7 අඛණ්ඩ කාලසටහන සකසන්න',
        'Select DVR/NVR and set Recording Schedule to "24/7 Continuous Recording".',
        'රෙකෝඩරයේ කාලසටහන continuous ලෙස සකසන්න.',
        'Critical zones like cash registers need uninterrupted video.', 'විශේෂ කලාප සඳහා 24/7 පටිගත කිරීම අවශ්‍යයි.',
        (t) => recsOf(t).some((r) => r.recorderConfig?.recordingSchedule === 'continuous'),
        'Continuous recording active', 'Set schedule to continuous', 'recorders'),
      sRecording('e3-2', 2),
    ]
  ),
  mkTask(
    'cctv-e4-motion-rec', 'E',
    'E4. Motion-Only Recording Schedule', 'E4. Motion-Only පටිගත කාලසටහන',
    'Configure a recorder for Motion-Triggered Recording to double storage retention.',
    'Beginner', 8, '1× Recorder + 1× Camera + HDD', 'SATA + Camera link', 'Schedule = motion',
    'Recorder schedule set to Motion-Triggered.', 'Also enable Motion Detection on the camera.',
    [
      sCustom('e4-1', 'Switch Recorder to Motion Schedule', 'Motion කාලසටහනට මාරු වන්න',
        'Select DVR/NVR and pick "Motion-Triggered Recording".',
        'DVR/NVR තෝරා Motion-Triggered Recording තෝරන්න.',
        'Avoids wasting HDD space recording empty rooms overnight.', 'HDD ඉඩ ඉතිරි කරයි.',
        (t) => recsOf(t).some((r) => r.recorderConfig?.recordingSchedule === 'motion'),
        'Motion schedule configured', 'Pick Motion schedule', 'recorders'),
    ]
  ),
  mkTask(
    'cctv-e5-pair-4ch', 'E',
    'E5. Register 4 Channels on Recorder', 'E5. රෙකෝඩරයේ නාලිකා 4ක් ලියාපදිංචි කරන්න',
    'Pair 4 compatible cameras to CH1–CH4 inside Recorder Properties.',
    'Intermediate', 12, '4× Cameras + Recorder', '4× Camera cables', 'Check 4 channel boxes',
    '4 cameras registered and online.', 'Make sure camera signal type matches recorder.',
    [
      sPlaceCams('e5-1', 4, 'any', 'Cameras', 'කැමරා'),
      sPlaceType('e5-2', ['dvr', 'nvr', 'hybrid-dvr'], 1, 'recorders', 'Recorder', 'රෙකෝඩරය'),
      sOnline('e5-3', 4),
    ]
  ),
  mkTask(
    'cctv-e6-monitor-9grid', 'E',
    'E6. Configure 9-Camera (3×3) Split Grid', 'E6. 9-Camera (3×3) මොනිටර පිරිසැලසුම',
    'Configure the CCTV Monitor default layout to 9-Camera Grid (3×3) for control room walls.',
    'Beginner', 6, '1× CCTV Monitor + Recorder', '1× HDMI', 'Layout = 9',
    'Monitor configured for 3×3 split screen.', 'Select CCTV Monitor -> Default Split-Screen Layout.',
    [
      sPlaceType('e6-1', ['cctv-monitor'], 1, 'display', 'CCTV Monitor', 'CCTV මොනිටරය'),
      sCustom('e6-2', 'Set Monitor Layout to 9-Grid (3×3)', 'මොනිටර පිරිසැලසුම 9-Grid කරන්න',
        'Select the CCTV Monitor and choose "9-Camera Grid (3x3)".',
        'CCTV මොනිටරය තෝරා 9-Camera Grid තෝරන්න.',
        'Balances visibility and camera count in control rooms.', 'කැමරා 9ක් එකවර නැරඹීමට.',
        (t) => byType(t, 'cctv-monitor').some((m) => m.monitorConfig?.layout === 9),
        'Monitor set to 9-Grid', 'Select 9-Camera Grid on monitor', 'display'),
    ]
  ),
  mkTask(
    'cctv-e7-monitor-16grid', 'E',
    'E7. Configure 16-Camera (4×4) Wall Grid', 'E7. 16-Camera (4×4) මොනිටර පිරිසැලසුම',
    'Configure a CCTV Monitor to display a full 16-camera matrix grid.',
    'Intermediate', 6, '1× CCTV Monitor', '1× HDMI', 'Layout = 16',
    'Monitor set to 4×4 matrix.', 'Ideal for multi-floor offices and warehouses.',
    [
      sPlaceType('e7-1', ['cctv-monitor'], 1, 'display', 'CCTV Monitor', 'CCTV මොනිටරය'),
      sCustom('e7-2', 'Set Monitor Layout to 16-Grid', '16-Grid පිරිසැලසුම තෝරන්න',
        'Change Default Split-Screen Layout to "16-Camera Grid (4x4)".',
        'Default Split-Screen Layout "16-Camera Grid" ලෙස තෝරන්න.',
        'Enables full campus view from a single HDMI screen.', 'එක තිරයක කැමරා 16ක් පෙන්වයි.',
        (t) => byType(t, 'cctv-monitor').some((m) => m.monitorConfig?.layout === 16),
        '16-Grid matrix ready', 'Pick 16-Camera Grid', 'display'),
    ]
  ),
  mkTask(
    'cctv-e8-dual-hdd', 'E',
    'E8. Dual Surveillance HDD Redundancy', 'E8. ද්විත්ව HDD ගබඩා පද්ධතිය',
    'Attach 2 separate formatted Surveillance HDDs to a recorder via SATA for expanded capacity.',
    'Advanced', 11, '1× NVR + 2× Surveillance HDD', '2× SATA links', 'Format both HDDs',
    'Both HDDs formatted & attached to recorder.', 'Keep both drives healthy and formatted.',
    [
      sPlaceType('e8-1', ['nvr', 'dvr', 'hybrid-dvr'], 1, 'recorders', 'Recorder', 'රෙකෝඩරය'),
      sPlaceType('e8-2', ['hdd-storage'], 2, 'storage', 'Surveillance HDDs', 'HDD දෘඪ තැටි'),
      sCable('e8-3', ['sata-storage'], 2, 'SATA Storage Links', 'SATA රැහැන්'),
      sCustom('e8-4', 'Format Both HDDs', 'HDD දෙකම Format කරන්න',
        'Ensure at least 2 HDDs are marked FORMATTED.',
        'HDD 2ක් Format කර ඇති බව තහවුරු කරන්න.',
        'Provides high-capacity retention or RAID failover.', 'වැඩි ආරක්ෂාවක් සහ ගබඩා ඉඩක්.',
        (t) => byType(t, 'hdd-storage').filter((h) => h.storageConfig?.formatted).length >= 2,
        '2 HDDs formatted', 'Format both HDD devices', 'storage'),
    ]
  ),

  // -------------------- F. CCTV Network Configuration (8) --------------------
  mkTask(
    'cctv-f1-cctv-router', 'F',
    'F1. Add CCTV Gateway Router', 'F1. CCTV Gateway රවුටරය එක් කිරීම',
    'Place a CCTV Router and connect it via Cat6 Ethernet to your PoE Switch or NVR.',
    'Beginner', 8, '1× CCTV Router + PoE Switch or NVR', '1× Cat6 Data', 'Verify Router LAN IP',
    'Router uplink connected.', 'Check Router LAN IP matches the NVR subnet.',
    [
      sPlaceType('f1-1', ['cctv-router'], 1, 'network', 'CCTV Router', 'CCTV රවුටරය'),
      sPlaceType('f1-2', ['poe-switch', 'nvr', 'ethernet-switch'], 1, 'network', 'Switch or NVR', 'Switch හෝ NVR'),
      sCable('f1-3', ['ethernet', 'ethernet-poe'], 1, 'Cat6 Ethernet', 'Cat6 Ethernet'),
    ]
  ),
  mkTask(
    'cctv-f2-remote-view', 'F',
    'F2. Enable Mobile / Remote P2P Viewing', 'F2. දුරස්ථ ජංගම නැරඹුම සක්‍රිය කිරීම',
    'Enable Remote Mobile / P2P Viewing on the CCTV Router connected to the NVR.',
    'Beginner', 7, '1× CCTV Router + NVR', '1× Cat6', 'Check Remote View toggle',
    'Remote viewing enabled on gateway router.', 'Keep NVR on the same subnet as Router LAN IP.',
    [
      sPlaceType('f2-1', ['cctv-router'], 1, 'network', 'CCTV Router', 'CCTV රවුටරය'),
      sCustom('f2-2', 'Enable Remote Mobile / P2P Viewing', 'Remote Mobile Viewing සක්‍රිය කරන්න',
        'Select CCTV Router and enable "Remote Mobile / P2P Viewing".',
        'CCTV Router තෝරා Remote Mobile / P2P Viewing සක්‍රිය කරන්න.',
        'Allows authorized managers to view live feeds remotely.', 'දුරස්ථව සජීවී දර්ශන නැරඹීමට.',
        (t) => byType(t, 'cctv-router').some((r) => Boolean(r.routerConfig?.remoteViewEnabled)),
        'Remote viewing enabled', 'Check Remote Viewing on CCTV Router', 'network'),
    ]
  ),
  mkTask(
    'cctv-f3-nvr-custom-ip', 'F',
    'F3. Configure Custom NVR Subnet', 'F3. අභිරුචි NVR උපජාලය සැකසීම',
    'Move an NVR and 2 IP cameras onto a dedicated valid IPv4 subnet (e.g., 10.20.1.0/24).',
    'Intermediate', 12, '1× NVR + 2× IP Cameras', '2× Cat6 PoE', 'Consistent custom subnet',
    'NVR and cameras share custom subnet with zero conflicts.', 'Match first 3 octets for /24 masks.',
    [
      sPlaceType('f3-1', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sPlaceCams('f3-2', 2, 'ip', 'IP Cameras', 'IP කැමරා'),
      sCustom('f3-3', 'Align Custom IPv4 Subnet', 'IPv4 උපජාලය ගැළපෙන්න සකසන්න',
        'Ensure NVR and 2+ IP cameras share a valid IPv4 subnet without duplicates.',
        'NVR සහ IP කැමරා එකම වලංගු IPv4 උපජාලයක තබන්න.',
        'Dedicated camera subnets isolate surveillance traffic from office PCs.', 'ජාල ආරක්ෂාව වැඩි කරයි.',
        (t) => {
          const nvr = byType(t, 'nvr')[0];
          const cams = ipCamsOf(t);
          if (!nvr?.recorderConfig?.ipAddress || cams.length < 2 || countDuplicateIps(t) > 0)
            return false;
          return cams.every((c) =>
            isSameSubnet(
              c.cameraConfig!.ipAddress,
              c.cameraConfig!.subnetMask,
              nvr.recorderConfig!.ipAddress
            )
          );
        },
        'Custom subnet aligned', 'Fix subnet mismatch or duplicate IP', 'recorders'),
    ]
  ),
  mkTask(
    'cctv-f4-router-nvr-subnet', 'F',
    'F4. Align CCTV Router LAN IP with NVR', 'F4. Router LAN IP සහ NVR ගැළපීම',
    'Ensure CCTV Router LAN IP sits on the exact same subnet as the NVR recorder.',
    'Intermediate', 10, '1× CCTV Router + 1× NVR', '1× Cat6', 'Same subnet LAN IP',
    'Router and NVR communicate on same LAN.', 'Example: Router 192.168.1.1, NVR 192.168.1.10.',
    [
      sPlaceType('f4-1', ['cctv-router'], 1, 'network', 'CCTV Router', 'CCTV රවුටරය'),
      sPlaceType('f4-2', ['nvr', 'dvr', 'hybrid-dvr'], 1, 'recorders', 'Recorder', 'රෙකෝඩරය'),
      sCustom('f4-3', 'Verify Router & Recorder Same Subnet', 'Router සහ රෙකෝඩරය එකම උපජාලයේ තබන්න',
        'Configure Router LAN IP and Recorder IP on the same /24 subnet.',
        'Router LAN IP සහ රෙකෝඩර IP එකම උපජාලයක සකසන්න.',
        'NVR requires a local gateway to push mobile alerts.', 'දුරස්ථ දැනුම්දීම් යැවීමට අවශ්‍යයි.',
        (t) => {
          const rtr = byType(t, 'cctv-router')[0];
          const rec = recsOf(t)[0];
          if (!rtr?.routerConfig?.lanIp || !rec?.recorderConfig?.ipAddress) return false;
          return isSameSubnet(
            rtr.routerConfig.lanIp,
            rtr.routerConfig.subnetMask,
            rec.recorderConfig.ipAddress
          );
        },
        'Router & Recorder subnet match', 'Update Router or Recorder IP', 'network'),
    ]
  ),
  mkTask(
    'cctv-f5-deduplicate-ips', 'F',
    'F5. Eliminate IPv4 Address Conflicts', 'F5. IPv4 ලිපින ගැටුම් ඉවත් කිරීම',
    'Ensure every powered IP camera, recorder, and router has a unique IPv4 address.',
    'Beginner', 8, '3+ IP devices', 'Optional', 'Unique IP per device',
    'Zero duplicate IP addresses on canvas.', 'No two devices may share the same IP.',
    [
      sCustom('f5-1', 'Ensure 3+ IP Devices With Unique IPs', 'අද්විතීය IP සහිත උපාංග 3+',
        'Place at least 3 IP devices (cameras, NVR, router) and confirm zero duplicate IPs.',
        'IP උපාංග 3+ ක් තබා අනුපිටපත් IP නොමැති බව තහවුරු කරන්න.',
        'Duplicate IPs cause intermittent dropouts and video freeze.', 'දර්ශන කැඩී යාමට හේතු වේ.',
        (t) => {
          const count =
            ipCamsOf(t).length + recsOf(t).length + byType(t, 'cctv-router').length;
          return count >= 3 && countDuplicateIps(t) === 0;
        },
        'Zero IP conflicts detected', 'Assign unique IP to each device', 'cameras'),
    ]
  ),
  mkTask(
    'cctv-f6-uplink-daisy', 'F',
    'F6. Switch-to-Switch CCTV Uplink', 'F6. Switch-to-Switch CCTV Uplink',
    'Cascade 2 PoE Switches via Cat6 Ethernet to extend camera reach across wings.',
    'Intermediate', 12, '2× PoE Switches + 2× IP Cameras + NVR', '4× Cat6', 'Cascade uplink',
    'Switches interconnected with NVR uplink.', 'Keep uplink ports non-PoE where possible.',
    [
      sPlaceType('f6-1', ['poe-switch'], 2, 'network', 'PoE Switches', 'PoE Switches'),
      sPlaceType('f6-2', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sCable('f6-3', ['ethernet', 'ethernet-poe'], 2, 'Cat6 Uplink Links', 'Cat6 Uplink'),
    ]
  ),
  mkTask(
    'cctv-f7-router-poe-nvr', 'F',
    'F7. Complete CCTV Network Core', 'F7. සම්පූර්ණ CCTV ජාල මධ්‍යස්ථානය',
    'Build the full network triad: CCTV Router + PoE Switch + NVR linked with Ethernet.',
    'Intermediate', 11, 'Router + PoE Switch + NVR', '2× Cat6', 'Same subnet & remote ON',
    'Complete CCTV network core ready for cameras.', 'Connect Router -> PoE Switch -> NVR.',
    [
      sPlaceType('f7-1', ['cctv-router'], 1, 'network', 'CCTV Router', 'CCTV රවුටරය'),
      sPlaceType('f7-2', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sPlaceType('f7-3', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sCable('f7-4', ['ethernet', 'ethernet-poe'], 2, 'Cat6 Links', 'Cat6 සබැඳි'),
    ]
  ),
  mkTask(
    'cctv-f8-full-ip-net', 'F',
    'F8. Managed Remote-Ready IP Surveillance', 'F8. දුරස්ථව නැරඹිය හැකි IP CCTV',
    'Wire Router (Remote ON) + PoE Switch + 2 IP Cameras + NVR + HDD + Monitor.',
    'Advanced', 16, 'Router + PoE Switch + 2 IP Cams + NVR + HDD + Monitor', 'Cat6, SATA, HDMI',
    'Remote View ON + recording', 'Cameras online, recording & remote-ready.', 'Verify zero subnet mismatches.',
    [
      sPlaceType('f8-1', ['cctv-router'], 1, 'network', 'CCTV Router', 'CCTV රවුටරය'),
      sPlaceType('f8-2', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sPlaceCams('f8-3', 2, 'ip', 'IP Cameras', 'IP කැමරා'),
      sRecording('f8-4', 2),
      sMonitorHdmi('f8-5'),
    ]
  ),

  // -------------------- G. CCTV Troubleshooting (12) --------------------
  mkTask(
    'cctv-g1-offline-power', 'G',
    'G1. Fix Offline Camera (Power Off)', 'G1. අක්‍රිය කැමරාවක් (බලය Off) පිළිසකර කිරීම',
    'Diagnose and restore cameras that are offline because power or 12V adapters are off.',
    'Beginner', 7, '1+ Camera + Recorder', 'Matching cable', 'Turn Power ON',
    'Camera changes from OFFLINE to ONLINE.', 'Check Power icon and 12V DC adapter checkbox.',
    [
      sOnline('g1-1', 1),
    ]
  ),
  mkTask(
    'cctv-g2-bnc-vs-ip', 'G',
    'G2. Fix Wrong Cable / Port Type', 'G2. වැරදි රැහැන් වර්ගය නිවැරදි කිරීම',
    'Ensure Analog cameras use BNC->DVR and IP cameras use Cat6->PoE Switch/NVR.',
    'Beginner', 8, 'Camera + matching recorder', 'Correct cable', 'Replace incompatible link',
    'All cameras online with valid physical links.', 'DVRs take BNC; NVRs take Ethernet/PoE.',
    [
      sCustom('g2-1', 'All Connections Up', 'සියලු සබැඳි සක්‍රිය කරන්න',
        'Verify at least 1 camera cable connection is UP with no link errors.',
        'අවම වශයෙන් කැමරා සබැඳි 1ක් UP බව තහවුරු කරන්න.',
        'Cabling mismatches are the #1 field installation fault.', 'වැරදි රැහැන් සංඥා නවත්වයි.',
        (_t, d) => Object.values(d.connectionStates).some((s) => s.up),
        'Physical link UP', 'Connect compatible port & cable'),
    ]
  ),
  mkTask(
    'cctv-g3-ip-conflict', 'G',
    'G3. Resolve Duplicate IP Conflict', 'G3. IP ගැටුමක් විසඳීම',
    'Inspect IP camera properties and eliminate duplicate IPv4 addresses across the topology.',
    'Intermediate', 9, '2+ IP Cameras + NVR', 'Cat6', 'Unique IPs',
    'Zero duplicate IP warnings.', 'Red warning box in Properties names conflicting devices.',
    [
      sCustom('g3-1', 'Zero Duplicate IP Addresses', 'අනුපිටපත් IP නැති කරන්න',
        'Ensure all powered IP cameras, NVR, and router have distinct IPv4 addresses.',
        'සියලු IP උපාංග වලට වෙනස් IP ලිපින ලබා දෙන්න.',
        'Two devices with one IP knock each other offline.', 'IP ගැටුම සංඥා අඩාල කරයි.',
        (t) => countDuplicateIps(t) === 0 && ipCamsOf(t).length >= 1,
        'No IP conflicts', 'Change conflicting IP in Properties', 'cameras'),
    ]
  ),
  mkTask(
    'cctv-g4-subnet-mismatch', 'G',
    'G4. Resolve Camera-to-NVR Subnet Mismatch', 'G4. කැමරා-NVR උපජාල ගැටලුව විසඳීම',
    'Bring mismatched IP cameras back into the same IPv4 subnet as the NVR.',
    'Intermediate', 9, '1+ IP Camera + NVR', 'Cat6', 'Match NVR subnet',
    'All IP cameras match NVR subnet.', 'Compare camera IP and NVR IP first 3 octets.',
    [
      sCustom('g4-1', 'Match Camera & NVR Subnets', 'කැමරා සහ NVR උපජාල ගළපන්න',
        'Ensure every IP camera shares the same subnet as the NVR.',
        'සෑම IP කැමරාවක්ම NVR එකේ උපජාලයට ගළපන්න.',
        'Layer-2 cameras cannot reach an NVR on a different subnet without routing.', 'උපජාල වෙනස් නම් සම්බන්ධ නොවේ.',
        (t) => {
          const nvr = byType(t, 'nvr', 'hybrid-dvr')[0];
          const cams = ipCamsOf(t);
          if (!nvr?.recorderConfig?.ipAddress || cams.length === 0) return false;
          return cams.every((c) =>
            isSameSubnet(
              c.cameraConfig!.ipAddress,
              c.cameraConfig!.subnetMask,
              nvr.recorderConfig!.ipAddress
            )
          );
        },
        'Subnets aligned', 'Fix camera IP to match NVR', 'cameras'),
    ]
  ),
  mkTask(
    'cctv-g5-poe-overload', 'G',
    'G5. Fix PoE Switch Wattage Overload', 'G5. PoE Switch බල අධි බර විසඳීම',
    'Resolve PoE overload by upgrading switch budget or enabling 12V local adapters.',
    'Intermediate', 10, 'PoE Switch + IP/PTZ Cameras', 'Cat6 PoE', 'No overloaded switch',
    'All PoE switches under wattage limit.', 'Watch switch badge turn cyan instead of red.',
    [
      sCustom('g5-1', 'Zero Overloaded PoE Switches/NVRs', 'PoE අධි බර ඉවත් කරන්න',
        'Ensure no PoE Switch or NVR reports PoE overload.',
        'කිසිදු PoE Switch හෝ NVR එකක් අධි බර නොවන බව තහවුරු කරන්න.',
        'Overload cuts power to lowest-priority camera ports.', 'අධි බර නිසා කැමරා අක්‍රිය වේ.',
        (_t, d) =>
          Object.values(d.switchPoeUsage).length > 0 &&
          Object.values(d.switchPoeUsage).every((u) => !u.overloaded),
        'PoE budgets healthy', 'Raise switch watts or enable 12V', 'network'),
    ]
  ),
  mkTask(
    'cctv-g6-unformatted-hdd', 'G',
    'G6. Fix "HDD Not Recording" Fault', 'G6. HDD පටිගත නොවන දෝෂය විසඳීම',
    'Attach via SATA and initialize an unformatted Surveillance HDD so recording starts.',
    'Beginner', 7, 'Recorder + HDD', '1× SATA', 'Format HDD',
    'HDD changes from RAW to FORMATTED.', 'Select HDD and press Format HDD for Recording.',
    [
      sHddFormat('g6-1', 1),
    ]
  ),
  mkTask(
    'cctv-g7-no-hdmi', 'G',
    'G7. Restore "No HDMI Signal" Monitor', 'G7. "No HDMI Signal" දෝෂය විසඳීම',
    'Diagnose and restore video display signal on an offline CCTV Monitor.',
    'Beginner', 6, 'Recorder + Monitor', '1× HDMI / VGA', 'Power ON & link HDMI',
    'Monitor badge changes from NO SIG to HDMI OK.', 'Verify both ends are powered on.',
    [
      sMonitorHdmi('g7-1'),
    ]
  ),
  mkTask(
    'cctv-g8-unpaired-channel', 'G',
    'G8. Fix Unregistered Recorder Channel', 'G8. ලියාපදිංචි නොකළ Channel දෝෂය',
    'Register an already-wired camera inside the DVR/NVR Registered Camera Channels list.',
    'Beginner', 7, 'Camera + Recorder', 'Camera cable', 'Check channel checkbox',
    'Wired camera moves from OFFLINE to ONLINE.', 'Wiring alone does not register IP cameras on NVRs.',
    [
      sOnline('g8-1', 1),
    ]
  ),
  mkTask(
    'cctv-g9-schedule-paused', 'G',
    'G9. Fix Paused Recorder Schedule', 'G9. නැවැත්වූ පටිගත කාලසටහන නිවැරදි කිරීම',
    'Resume a paused DVR/NVR recording schedule so active cameras resume recording.',
    'Beginner', 6, 'Recorder + HDD + Camera', 'SATA + Camera link', 'Schedule != paused',
    'At least 1 camera actively recording (REC).', 'Check Recorder -> Recording Schedule dropdown.',
    [
      sRecording('g9-1', 1),
    ]
  ),
  mkTask(
    'cctv-g10-non-poe-fault', 'G',
    'G10. Fix IP Camera on Non-PoE Switch', 'G10. Non-PoE Switch කැමරා බල දෝෂය',
    'Recover IP cameras stuck offline on a standard Ethernet switch by enabling 12V DC.',
    'Intermediate', 8, 'IP Camera + Ethernet Switch + NVR', 'Cat6 Data', 'Enable 12V DC adapter',
    'Camera powers up and registers online.', 'Non-PoE switches pass data only.',
    [
      sOnline('g10-1', 1),
    ]
  ),
  mkTask(
    'cctv-g11-preview-check', 'G',
    'G11. Diagnose Offline Feed in Preview Wall', 'G11. Preview තුළ අක්‍රිය කැමරා හඳුනාගැනීම',
    'Open Camera Preview, inspect any offline signal warnings, and confirm at least 2 live feeds.',
    'Intermediate', 10, '2+ Cameras + Recorder', 'Valid links', 'Open Preview & fix',
    '2+ live feeds confirmed inside Preview modal.', 'Click "Inspect & Fix Camera" directly from offline tiles.',
    [
      sOnline('g11-1', 2),
      sPreview('g11-2'),
    ]
  ),
  mkTask(
    'cctv-g12-full-triage', 'G',
    'G12. Full System Fault Triage Audit', 'G12. සම්පූර්ණ CCTV දෝෂ පරීක්ෂාව',
    'Confirm zero IP conflicts, zero PoE overloads, active HDMI, formatted HDD, and recording.',
    'Advanced', 15, 'Full CCTV Topology', 'All cables valid', 'All diagnostics green',
    '100% healthy CCTV deployment.', 'Verify Camera Preview & System Overview both pass.',
    [
      sCustom('g12-1', 'Zero IP Conflicts', 'IP ගැටුම් නොමැත',
        'Confirm zero duplicate IP addresses across the topology.', 'අනුපිටපත් IP නොමැති බව තහවුරු කරන්න.',
        'Conflicting IPs destabilize NVR streams.', 'IP ගැටුම් ඉවත් කරන්න.',
        (t) => countDuplicateIps(t) === 0, 'Zero IP conflicts', 'Fix duplicate IP'),
      sHddFormat('g12-2', 1),
      sMonitorHdmi('g12-3'),
      sRecording('g12-4', 2),
    ]
  ),

  // -------------------- H. CCTV Business Installations (8) --------------------
  mkTask(
    'cctv-h1-retail-shop', 'H',
    'H1. Small Retail Shop (2–3 Cameras)', 'H1. කුඩා වෙළඳසැල (කැමරා 2–3)',
    'Protect entrance, cashier counter, and stockroom with continuous HDD recording.',
    'Beginner', 12, '2–3 Cameras + DVR/NVR + HDD + Monitor', 'BNC or Cat6, SATA, HDMI',
    'Continuous recording + monitor', 'Shop fully covered and recording.', 'Place dome camera over cashier counter.',
    [
      sPlaceCams('h1-1', 2, 'any', 'Shop Cameras', 'වෙළඳසැල් කැමරා'),
      sPlaceType('h1-2', ['dvr', 'nvr', 'hybrid-dvr'], 1, 'recorders', 'Recorder', 'රෙකෝඩරය'),
      sHddFormat('h1-3', 1),
      sMonitorHdmi('h1-4'),
      sRecording('h1-5', 2),
    ]
  ),
  mkTask(
    'cctv-h2-office-floor', 'H',
    'H2. Modern Office Floor (IP + PoE)', 'H2. කාර්යාල මහල (IP + PoE)',
    'Deploy 3 IP cameras with CCTV Router, PoE Switch, NVR, 4TB HDD, and Monitor.',
    'Intermediate', 16, '3 IP Cams + Router + PoE Sw + NVR + HDD + Monitor', 'Cat6, SATA, HDMI',
    'Remote viewing ON + recording', 'Office online, recording & remote-ready.', 'Use Lobby & Corridor scene presets.',
    [
      sPlaceCams('h2-1', 3, 'ip', 'Office IP Cameras', 'කාර්යාල IP කැමරා'),
      sPlaceType('h2-2', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sPlaceType('h2-3', ['cctv-router'], 1, 'network', 'CCTV Router', 'CCTV රවුටරය'),
      sHddFormat('h2-4', 4),
      sRecording('h2-5', 3),
    ]
  ),
  mkTask(
    'cctv-h3-warehouse-bay', 'H',
    'H3. Warehouse Loading Bay (4K + PTZ)', 'H3. ගබඩා ප්‍රදේශය (4K + PTZ)',
    'Combine Outdoor 4K cameras and a PTZ camera with 120W+ PoE+ and 8TB storage.',
    'Advanced', 18, '2 Outdoor 4K + 1 PTZ + PoE Sw + NVR + 8TB HDD', 'Cat6 PoE, SATA, HDMI',
    '120W+ PoE + 8TB HDD', 'All warehouse zones recording.', 'Watch PTZ wattage carefully.',
    [
      sPlaceCams('h3-1', 2, ['outdoor-camera'], 'Outdoor 4K Cameras', 'Outdoor 4K කැමරා'),
      sPlaceCams('h3-2', 1, ['ptz-camera'], 'PTZ Camera', 'PTZ කැමරාව'),
      sPlaceType('h3-3', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sHddFormat('h3-4', 4),
      sRecording('h3-5', 3),
    ]
  ),
  mkTask(
    'cctv-h4-parking-lot', 'H',
    'H4. Car Park Surveillance (Night Vision)', 'H4. රථගාල ආරක්ෂාව (රාත්‍රී දර්ශනය)',
    'Monitor parking lanes with IR night-vision cameras and a PTZ gate scanner.',
    'Intermediate', 14, '2+ Cameras (IR ON) + PTZ + NVR + HDD', 'Cat6 PoE, SATA',
    'IR ON + Motion alerts', 'Night-ready parking surveillance active.', 'Assign "parking" scene preset.',
    [
      sPlaceCams('h4-1', 2, 'any', 'Parking Cameras', 'රථගාල කැමරා'),
      sCustom('h4-2', 'Enable Night Vision on 2+ Cameras', 'කැමරා 2ක IR සක්‍රිය කරන්න',
        'Enable IR Night Vision on at least 2 cameras.', 'කැමරා 2ක Night Vision සක්‍රිය කරන්න.',
        'Car parks have low lighting overnight.', 'රාත්‍රියේ පැහැදිලි දර්ශන සඳහා.',
        (t) => camsOf(t).filter((c) => c.cameraConfig?.nightVision).length >= 2,
        '2+ IR cameras active', 'Enable Night Vision on 2 cameras', 'cameras'),
      sRecording('h4-3', 2),
    ]
  ),
  mkTask(
    'cctv-h5-clinic-lobby', 'H',
    'H5. Clinic / Pharmacy Lobby CCTV', 'H5. සායන / ෆාමසි ලොබි CCTV',
    'Install discreet Indoor/Dome cameras with continuous recording and monitor display.',
    'Beginner', 11, '2 Dome/Indoor + Recorder + HDD + Monitor', 'BNC/Cat6, SATA, HDMI',
    'Lobby scene preset + HDMI', 'Lobby feeds recording and visible on HDMI.', 'Dome cameras blend into ceilings.',
    [
      sPlaceCams('h5-1', 2, ['analog-dome', 'ip-dome', 'indoor-camera'], 'Dome/Indoor Cameras', 'ගෘහස්ථ කැමරා'),
      sMonitorHdmi('h5-2'),
      sRecording('h5-3', 2),
    ]
  ),
  mkTask(
    'cctv-h6-school-corridor', 'H',
    'H6. School Corridor & Gate Monitoring', 'H6. පාසල් කොරිඩෝ සහ දොරටු CCTV',
    'Deploy 4 cameras covering gates and corridors with a 9-grid monitor wall.',
    'Intermediate', 15, '4 Cameras + Recorder + HDD + Monitor', '4× links, SATA, HDMI',
    '4 cameras recording + 9-grid', 'Full school wing monitored.', 'Protect both main gate and corridors.',
    [
      sPlaceCams('h6-1', 4, 'any', 'School Cameras', 'පාසල් කැමරා'),
      sHddFormat('h6-2', 2),
      sRecording('h6-3', 4),
      sPreview('h6-4'),
    ]
  ),
  mkTask(
    'cctv-h7-restaurant-kitchen', 'H',
    'H7. Restaurant Dining & Cashier Setup', 'H7. ආපනශාලා සහ කවුන්ටර CCTV',
    'Build a 3-camera restaurant system with Hybrid or IP recorder and remote owner view.',
    'Intermediate', 13, '3 Cameras + Router + Recorder + HDD', 'Links, SATA',
    'Remote View ON + recording', 'Owner can monitor live feeds remotely.', 'Enable Remote View on CCTV Router.',
    [
      sPlaceCams('h7-1', 3, 'any', 'Restaurant Cameras', 'ආපනශාලා කැමරා'),
      sPlaceType('h7-2', ['cctv-router'], 1, 'network', 'CCTV Router', 'CCTV රවුටරය'),
      sRecording('h7-3', 3),
    ]
  ),
  mkTask(
    'cctv-h8-perimeter-fence', 'H',
    'H8. Industrial Perimeter Fence Security', 'H8. කර්මාන්තශාලා වටපිටා ආරක්ෂාව',
    'Protect an outer fence using Outdoor 4K cameras with motion detection and 4TB+ HDD.',
    'Intermediate', 14, '3 Outdoor/Bullet Cameras + NVR/DVR + 4TB HDD', 'Cat6/BNC, SATA',
    'Motion alerts + 4TB HDD', 'Perimeter recording & alerting active.', 'Enable Motion Detection on perimeter cameras.',
    [
      sPlaceCams('h8-1', 3, ['outdoor-camera', 'ip-bullet', 'analog-bullet'], 'Perimeter Cameras', 'වටපිටා කැමරා'),
      sHddFormat('h8-2', 4),
      sRecording('h8-3', 3),
    ]
  ),

  // -------------------- I. CCTV Advanced Practice (7) --------------------
  mkTask(
    'cctv-i1-hybrid-xvr', 'I',
    'I1. Hybrid XVR (Analog + IP Together)', 'I1. Hybrid XVR (Analog + IP එකට)',
    'Combine legacy BNC analog cameras and new PoE IP cameras on one Hybrid DVR (XVR).',
    'Intermediate', 15, '1+ Analog + 1+ IP + PoE Sw + Hybrid XVR + HDD + Monitor', 'BNC, Cat6, SATA, HDMI',
    'Hybrid mode + pair both types', 'Mixed analog & IP feeds both recording.', 'Hybrid XVR preserves old coax investments.',
    [
      sMode('i1-1', 'hybrid'),
      sPlaceCams('i1-2', 1, 'analog', 'Analog Camera', 'Analog කැමරාව'),
      sPlaceCams('i1-3', 1, 'ip', 'IP Camera', 'IP කැමරාව'),
      sPlaceType('i1-4', ['hybrid-dvr'], 1, 'recorders', 'Hybrid DVR (XVR)', 'Hybrid XVR'),
      sRecording('i1-5', 2),
    ]
  ),
  mkTask(
    'cctv-i2-hybrid-upgrade', 'I',
    'I2. Legacy Analog to Hybrid Upgrade', 'I2. පැරණි Analog පද්ධතිය Hybrid කිරීම',
    'Run 2 Analog BNC cameras alongside 2 modern IP 4K cameras on a single Hybrid XVR.',
    'Advanced', 18, '2 Analog + 2 IP + PoE Sw + XVR + 4TB HDD + Monitor', '2× BNC, 3× Cat6, SATA, HDMI',
    'Pair all 4 channels', '4 mixed feeds online & recording.', 'Great for phased site modernization.',
    [
      sPlaceCams('i2-1', 2, 'analog', 'Analog Cameras', 'Analog කැමරා'),
      sPlaceCams('i2-2', 2, 'ip', 'IP Cameras', 'IP කැමරා'),
      sPlaceType('i2-3', ['hybrid-dvr'], 1, 'recorders', 'Hybrid XVR', 'Hybrid XVR'),
      sHddFormat('i2-4', 4),
      sRecording('i2-5', 4),
    ]
  ),
  mkTask(
    'cctv-i3-multi-switch-campus', 'I',
    'I3. Multi-Switch Campus CCTV Backbone', 'I3. බහු-Switch Campus CCTV ජාලය',
    'Deploy 2 PoE Switches supporting 4+ IP cameras feeding a central NVR + Router.',
    'Advanced', 20, '4+ IP Cams + 2 PoE Sw + Router + NVR + HDD', '6+ Cat6, SATA',
    'Clean uplinks + zero conflicts', 'Campus backbone online & recording.', 'Ensure each switch stays under PoE budget.',
    [
      sPlaceType('i3-1', ['poe-switch'], 2, 'network', 'PoE Switches', 'PoE Switches'),
      sPlaceCams('i3-2', 4, 'ip', 'IP Cameras', 'IP කැමරා'),
      sPlaceType('i3-3', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sRecording('i3-4', 4),
    ]
  ),
  mkTask(
    'cctv-i4-dual-recorder', 'I',
    'I4. Dual-Recorder Redundant Control Room', 'I4. ද්විත්ව රෙකෝඩර පාලන මැදිරිය',
    'Operate both a DVR (for analog) and NVR (for IP) side-by-side with dedicated storage.',
    'Advanced', 18, '1 DVR + 1 NVR + 2+ Cameras + 2 HDDs', 'BNC, Cat6, 2× SATA',
    'Both recorders formatted', 'Independent analog & IP recording tiers.', 'Ideal for high-availability sites.',
    [
      sPlaceType('i4-1', ['dvr'], 1, 'recorders', 'DVR', 'DVR'),
      sPlaceType('i4-2', ['nvr'], 1, 'recorders', 'NVR', 'NVR'),
      sPlaceType('i4-3', ['hdd-storage'], 2, 'storage', 'HDDs', 'HDD දෘඪ තැටි'),
      sOnline('i4-4', 2),
    ]
  ),
  mkTask(
    'cctv-i5-ptz-fleet', 'I',
    'I5. High-Power PTZ Guard Fleet', 'I5. බහු-PTZ ආරක්ෂක පද්ධතිය',
    'Power 3 PTZ cameras safely on a 240W PoE++ switch with zero overload.',
    'Advanced', 16, '3 PTZ + 240W PoE Switch + NVR + HDD', '4× Cat6 PoE, SATA',
    '240W budget + zero overload', 'All 3 PTZ cameras online & recording.', 'Standard 60W switch will overload on 3 PTZs!',
    [
      sPlaceCams('i5-1', 3, ['ptz-camera'], 'PTZ Cameras', 'PTZ කැමරා'),
      sPlaceType('i5-2', ['poe-switch'], 1, 'network', 'PoE Switch', 'PoE Switch'),
      sCustom('i5-3', 'Zero PoE Overload', 'PoE අධි බර නැති බව තහවුරු කරන්න',
        'Ensure all PoE switches report zero overload.', 'PoE අධි බර නොමැති බව තහවුරු කරන්න.',
        'PTZ motors surge power during pan/tilt.', 'PTZ චලනයේදී වැඩි බලයක් ගනී.',
        (_t, d) => Object.values(d.switchPoeUsage).every((u) => !u.overloaded),
        'PoE budgets safe', 'Upgrade PoE budget to 120W/240W', 'network'),
      sRecording('i5-4', 3),
    ]
  ),
  mkTask(
    'cctv-i6-full-6cam-ip', 'I',
    'I6. 6-Camera Enterprise IP + 8TB + 16-Grid', 'I6. කැමරා 6ක Enterprise IP + 8TB + 16-Grid',
    'Complete enterprise IP build: 6 cameras, PoE+ switch, Router, NVR, 8TB HDD, 16-grid HDMI.',
    'Advanced', 25, '6 IP Cams + PoE Sw + Router + NVR + 8TB HDD + Monitor', 'Cat6, SATA, HDMI',
    '8TB HDD + 16-Grid + REC', '6 live feeds recording with 16-grid wall.', 'Inspect all 6 feeds in Preview Wall.',
    [
      sPlaceCams('i6-1', 6, 'ip', 'IP Cameras', 'IP කැමරා'),
      sHddFormat('i6-2', 8),
      sMonitorHdmi('i6-3'),
      sRecording('i6-4', 6),
      sPreview('i6-5'),
    ]
  ),
  mkTask(
    'cctv-i7-custom-capstone', 'I',
    'I7. Custom CCTV Architect Capstone', 'I7. අභිරුචි CCTV අවසන් ව්‍යාපෘතිය',
    'Design any compliant surveillance system from scratch: 3+ cameras, recording, HDMI & Preview.',
    'Advanced', 20, 'Custom (3+ Cameras, Recorder, HDD, Monitor)', 'Valid cables', 'Full commissioning',
    'All checks passed cleanly.', 'Use any blend of analog, IP, PTZ, and Hybrid gear.',
    [
      sPlaceCams('i7-1', 3, 'any', 'Cameras', 'කැමරා'),
      sPlaceType('i7-2', ['dvr', 'nvr', 'hybrid-dvr'], 1, 'recorders', 'Recorder', 'රෙකෝඩරය'),
      sHddFormat('i7-3', 2),
      sMonitorHdmi('i7-4'),
      sRecording('i7-5', 3),
      sPreview('i7-6'),
    ]
  ),
  ...CCTV_GUIDED_CATALOG_PRO,
];

export function getCctvTasksByCategory(categoryId: CctvGuidedCategoryId): CctvGuidedTask[] {
  return CCTV_GUIDED_CATALOG.filter((t) => t.categoryId === categoryId);
}
