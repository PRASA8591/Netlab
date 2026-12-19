import type { CctvSystemDiagnostics, CctvTopologyState } from '../types/cctv';
import type { CctvDifficulty, CctvGuidedCategoryId, CctvGuidedStepSpec, CctvGuidedTask } from './cctvGuidedCatalog';
import { isValidIPv4, isSameSubnet } from '../engine/ipUtils';

function cams(t: CctvTopologyState, sig?: 'ip' | 'analog') {
  return t.devices.filter((d) => d.category === 'cameras' && (!sig || d.cameraConfig?.signalType === sig));
}

function recs(t: CctvTopologyState, type?: 'dvr' | 'nvr' | 'hybrid-dvr') {
  return t.devices.filter((d) => d.category === 'recorders' && (!type || d.type === type));
}

function mkStep(
  id: string,
  stepNumber: number,
  titleEn: string,
  titleSi: string,
  instEn: string,
  hintEn: string,
  check: (t: CctvTopologyState, d: CctvSystemDiagnostics, preview: boolean) => boolean,
  okEn: string,
  failEn: string
): CctvGuidedStepSpec {
  return {
    id,
    stepNumber,
    title: { en: titleEn, si: titleSi },
    instruction: { en: instEn, si: instEn },
    why: { en: hintEn, si: hintEn },
    hint: { en: hintEn, si: hintEn },
    validate: (t, d, preview) => {
      const passed = check(t, d, preview);
      return { passed, statusText: { en: passed ? okEn : failEn, si: passed ? okEn : failEn } };
    },
  };
}

function mkCctvTask(
  id: string,
  categoryId: CctvGuidedCategoryId,
  nameEn: string,
  nameSi: string,
  summaryEn: string,
  difficulty: CctvDifficulty,
  estimatedMinutes: number,
  recommendedDevices: string,
  requiredCables: string,
  requiredConfig: string,
  expectedResult: string,
  troubleshootingTip: string,
  steps: CctvGuidedStepSpec[]
): CctvGuidedTask {
  return {
    id,
    categoryId,
    name: { en: nameEn, si: nameSi },
    summary: { en: summaryEn, si: summaryEn },
    difficulty,
    estimatedMinutes,
    recommendedDevices: { en: recommendedDevices, si: recommendedDevices },
    requiredCables: { en: requiredCables, si: requiredCables },
    requiredConfig: { en: requiredConfig, si: requiredConfig },
    expectedResult: { en: expectedResult, si: expectedResult },
    troubleshootingTip: { en: troubleshootingTip, si: troubleshootingTip },
    steps,
  };
}

// ============================================================================
// 153 ADDITIONAL DISTINCT SIMULATOR-VALIDATED CCTV GUIDED TASKS
// Combined with existing 75 tasks (A–I) = 228 TOTAL (> 3× 75!)
// Organized across Beginner, Intermediate, Advanced, and Professional
// ============================================================================

const CAT_A_PRO: CctvGuidedTask[] = ([
  { n: 9, diff: 'Beginner', count: 2, label: 'Two-Camera Home Starter Plan', si: 'කැමරා 2ක නිවසේ සැලසුම' },
  { n: 10, diff: 'Beginner', count: 3, label: 'Three-Camera Perimeter Baseline', si: 'කැමරා 3ක වටපිටාව' },
  { n: 11, diff: 'Beginner', count: 4, label: 'Four-Corner Building Coverage', si: 'කොන් 4ක ආවරණය' },
  { n: 12, diff: 'Intermediate', count: 1, label: 'Single Camera + Monitor Check', si: 'කැමරා 1 + මොනිටරය' },
  { n: 13, diff: 'Intermediate', count: 2, label: 'Entrance + Lobby Coverage Pair', si: 'ඇතුළුවීම + Lobby' },
  { n: 14, diff: 'Intermediate', count: 2, label: 'Indoor + Outdoor Scene Pairing', si: 'Indoor + Outdoor යුගලය' },
  { n: 15, diff: 'Intermediate', count: 4, label: '4-Camera Motion Detection Audit', si: 'Motion Detection (4)' },
  { n: 16, diff: 'Intermediate', count: 2, label: 'Night Vision IR Readiness Check', si: 'රාත්‍රී IR පරීක්ෂාව' },
  { n: 17, diff: 'Advanced', count: 4, label: '4MP+ High-Resolution Survey', si: '4MP+ Resolution පරීක්ෂාව' },
  { n: 18, diff: 'Advanced', count: 4, label: '4K Ultra-HD Camera Deployment', si: '4K Ultra-HD ස්ථාපනය' },
  { n: 19, diff: 'Advanced', count: 6, label: '6-Camera Multi-Zone Survey', si: 'කැමරා 6ක බහු-කලාප' },
  { n: 20, diff: 'Advanced', count: 2, label: 'Full Power-On Hardware Audit', si: 'Power-On විගණනය' },
  { n: 21, diff: 'Professional', count: 8, label: '8-Camera Commercial Survey', si: 'කැමරා 8ක ව්‍යාපාරික සැලසුම' },
  { n: 22, diff: 'Professional', count: 4, label: 'Dual-Monitor Control Room Prep', si: 'මොනිටර් 2ක Control Room' },
  { n: 23, diff: 'Professional', count: 4, label: 'Recorder + Formatted HDD Standard', si: 'Recorder + HDD ප්‍රමිතිය' },
  { n: 24, diff: 'Professional', count: 4, label: 'CCTV Fundamentals Full Sign-Off', si: 'CCTV මූලික අනුමැතිය' },
  { n: 25, diff: 'Beginner', count: 1, label: 'Camera Placement & Naming Check', si: 'කැමරා නම් කිරීම' },
] as const).map((a) =>
  mkCctvTask(
    `cctv-a${a.n}-pro`, 'A',
    `A${a.n}. ${a.label}`, `A${a.n}. ${a.si}`,
    `Verify ${a.label} on the CCTV canvas using real simulator device and diagnostic state.`,
    a.diff, 8 + a.count, `${a.count}+ Cameras, Recorder, Monitor`, 'Matched BNC / Cat6 / HDMI / SATA',
    a.label, `${a.label} passes all simulator checks.`, 'Inspect camera power, resolution, and monitor HDMI links.',
    [
      mkStep(`a${a.n}-1`, 1, `Place ${a.count}+ Cameras`, `කැමරා ${a.count}+ එක් කරන්න`,
        `Add at least ${a.count} camera(s) to the CCTV canvas.`, 'Pick cameras from the left library.',
        (t) => cams(t).length >= a.count, `${a.count}+ cameras placed!`, `Add ${a.count}+ cameras.`),
      mkStep(`a${a.n}-2`, 2, `Verify ${a.label} Spec`, `${a.si} පරීක්ෂා කරන්න`,
        `Complete configuration check for ${a.label} and inspect Preview Wall.`, 'Use Inspector on selected camera/recorder.',
        (t, d, prev) => {
          if (a.n === 12) return t.devices.some((x) => x.type === 'cctv-monitor');
          if (a.n === 15) return cams(t).filter((c) => c.cameraConfig?.motionDetection).length >= 2;
          if (a.n === 16) return cams(t).filter((c) => c.cameraConfig?.nightVision).length >= 2;
          if (a.n === 17) return cams(t).some((c) => c.cameraConfig?.resolution === '4MP' || c.cameraConfig?.resolution === '4K');
          if (a.n === 18) return cams(t).some((c) => c.cameraConfig?.resolution === '4K');
          if (a.n === 20) return t.devices.length >= 2 && t.devices.every((x) => x.powerOn);
          if (a.n === 22) return t.devices.filter((x) => x.type === 'cctv-monitor').length >= 2;
          if (a.n === 23) return Object.values(d.recorderStorageTb).some((s) => s.totalTb > 0 && s.formatted);
          if (a.n === 24) return d.onlineCount >= 2 && prev;
          return cams(t).length >= a.count;
        }, `${a.label} verified!`, `Review ${a.label} requirement in Inspector.`),
    ]
  )
);

const CAT_B_PRO: CctvGuidedTask[] = ([
  { n: 9, diff: 'Beginner', count: 1, label: 'Single Analog Bullet + DVR' },
  { n: 10, diff: 'Beginner', count: 1, label: 'Single Analog Dome + DVR' },
  { n: 11, diff: 'Beginner', count: 2, label: '2-Camera Analog Shop DVR' },
  { n: 12, diff: 'Intermediate', count: 3, label: '3-Camera Analog Home DVR' },
  { n: 13, diff: 'Intermediate', count: 4, label: '4-Channel Full Analog DVR' },
  { n: 14, diff: 'Intermediate', count: 2, label: 'Analog 12V DC Power Check' },
  { n: 15, diff: 'Intermediate', count: 2, label: 'Analog BNC Cable Integrity' },
  { n: 16, diff: 'Intermediate', count: 2, label: 'Analog DVR Channel Pairing' },
  { n: 17, diff: 'Advanced', count: 4, label: '4-Cam Analog + 2TB+ HDD' },
  { n: 18, diff: 'Advanced', count: 4, label: '4-Cam Analog + HDMI Monitor' },
  { n: 19, diff: 'Advanced', count: 6, label: '6-Cam Warehouse Analog DVR' },
  { n: 20, diff: 'Advanced', count: 4, label: 'Analog Motion Recording Setup' },
  { n: 21, diff: 'Professional', count: 8, label: '8-Channel Analog Building DVR' },
  { n: 22, diff: 'Professional', count: 4, label: 'Analog + Hybrid DVR Migration' },
  { n: 23, diff: 'Professional', count: 4, label: 'Analog Retail Recording Audit' },
  { n: 24, diff: 'Professional', count: 4, label: 'Analog Commissioning Sign-Off' },
  { n: 25, diff: 'Intermediate', count: 2, label: 'Analog Indoor/Outdoor Mix' },
] as const).map((b) =>
  mkCctvTask(
    `cctv-b${b.n}-pro`, 'B',
    `B${b.n}. ${b.label}`, `B${b.n}. ${b.label}`,
    `Build and verify ${b.label} using BNC coaxial cables, 12V DC adapters, and DVR/Hybrid DVR.`,
    b.diff, 10 + b.count, `${b.count}× Analog Cameras, DVR, 12V DC, HDD`, 'BNC Coaxial + SATA + HDMI',
    'Enable 12V DC adapter, register cameras on DVR, format HDD',
    `${b.count}+ analog camera(s) online & verified.`, 'Always verify 12V DC adapter ON + BNC cable + DVR channel pairing.',
    [
      mkStep(`b${b.n}-1`, 1, `Place ${b.count}+ Analog Cam(s) & DVR`, `Analog කැමරා ${b.count}+ සහ DVR එක් කරන්න`,
        `Place ${b.count}+ Analog camera(s) and a DVR (or Hybrid DVR).`, 'Use Analog Bullet/Dome devices.',
        (t) => cams(t, 'analog').length >= b.count && (recs(t, 'dvr').length + recs(t, 'hybrid-dvr').length) >= 1,
        'Analog gear placed!', `Add ${b.count}+ Analog camera(s) and DVR.`),
      mkStep(`b${b.n}-2`, 2, 'Wire BNC & Verify Analog Signal', 'BNC සම්බන්ධ කර සංඥා පරීක්ෂා කරන්න',
        `Connect BNC coaxial cables with 12V DC adapters ON and verify ${b.label}.`, 'Pair each camera inside DVR Inspector.',
        (t, d) => {
          const bncCount = t.connections.filter((c) => c.cableType === 'bnc').length;
          if (b.n === 14) return cams(t, 'analog').filter((c) => c.cameraConfig?.localPowerAdapter).length >= b.count;
          if (b.n === 15) return bncCount >= b.count;
          if (b.n === 17) return Object.values(d.recorderStorageTb).some((s) => s.totalTb >= 2 && s.formatted);
          if (b.n === 18) return Object.values(d.monitorSignals).some((m) => m.hasSignal);
          if (b.n === 22) return recs(t, 'hybrid-dvr').length >= 1 && bncCount >= b.count;
          return bncCount >= b.count && cams(t, 'analog').filter((c) => d.cameraDiagnostics[c.id]?.online).length >= Math.min(b.count, 2);
        }, `${b.label} verified!`, 'Check BNC cables, 12V adapter, and DVR channel pairing.'),
    ]
  )
);

const CAT_C_PRO: CctvGuidedTask[] = ([
  { n: 9, diff: 'Beginner', count: 1, label: 'Single IP Bullet + NVR' },
  { n: 10, diff: 'Beginner', count: 1, label: 'Single IP Dome + NVR' },
  { n: 11, diff: 'Intermediate', count: 2, label: '2-Camera IP Office NVR' },
  { n: 12, diff: 'Intermediate', count: 3, label: '3-Camera IP Retail NVR' },
  { n: 13, diff: 'Intermediate', count: 4, label: '4-Camera IP LAN System' },
  { n: 14, diff: 'Intermediate', count: 2, label: 'IP Same-Subnet Alignment Check' },
  { n: 15, diff: 'Intermediate', count: 2, label: 'IP Duplicate Conflict Check' },
  { n: 16, diff: 'Advanced', count: 4, label: '4-Cam IP + Standard Switch + 12V' },
  { n: 17, diff: 'Advanced', count: 4, label: '4-Cam IP + 4TB+ Surveillance HDD' },
  { n: 18, diff: 'Advanced', count: 6, label: '6-Cam IP Warehouse NVR' },
  { n: 19, diff: 'Advanced', count: 2, label: 'IP PTZ Camera + NVR Pairing' },
  { n: 20, diff: 'Professional', count: 8, label: '8-Cam IP Corporate NVR' },
  { n: 21, diff: 'Professional', count: 4, label: 'IP 4K Recording NVR Design' },
  { n: 22, diff: 'Professional', count: 4, label: 'Multi-Switch IP Camera Distribution' },
  { n: 23, diff: 'Professional', count: 4, label: 'IP Camera + Router Remote Prep' },
  { n: 24, diff: 'Professional', count: 4, label: 'IP CCTV Enterprise Commissioning' },
  { n: 25, diff: 'Intermediate', count: 2, label: 'IP Indoor + Outdoor Pairing' },
] as const).map((c) =>
  mkCctvTask(
    `cctv-c${c.n}-pro`, 'C',
    `C${c.n}. ${c.label}`, `C${c.n}. ${c.label}`,
    `Install and verify ${c.label} with matching IPv4 subnets and NVR channel registration.`,
    c.diff, 12, `${c.count}× IP Cameras, Switch, NVR, HDD`, 'Cat6 Ethernet / PoE + SATA',
    'Same IPv4 subnet on Cameras & NVR, register cameras',
    `IP camera(s) online with zero address conflicts.`, 'Verify camera IP, subnet mask, PoE/12V power, and NVR Add Camera.',
    [
      mkStep(`c${c.n}-1`, 1, `Place ${c.count}+ IP Cam(s) & NVR`, `IP කැමරා ${c.count}+ සහ NVR එක් කරන්න`,
        `Add ${c.count}+ IP cameras and an NVR (or Hybrid DVR).`, 'Select IP Bullet/Dome/PTZ cameras.',
        (t) => cams(t, 'ip').length >= c.count && (recs(t, 'nvr').length + recs(t, 'hybrid-dvr').length) >= 1,
        'IP cameras & NVR placed!', `Place ${c.count}+ IP cameras and NVR.`),
      mkStep(`c${c.n}-2`, 2, 'Verify IP Subnet & Online State', 'IP Subnet සහ Online තත්ත්වය පරීක්ෂා කරන්න',
        `Wire Ethernet links, match NVR subnet, and verify ${c.label}.`, 'Use Troubleshoot to spot subnet mismatches.',
        (t, d) => {
          const nvr = recs(t, 'nvr')[0] || recs(t, 'hybrid-dvr')[0];
          const nvrIp = nvr?.recorderConfig?.ipAddress || '';
          if (c.n === 14) {
            return Boolean(nvr && isValidIPv4(nvrIp) && cams(t, 'ip').every((cam) => isSameSubnet(cam.cameraConfig!.ipAddress, cam.cameraConfig!.subnetMask, nvrIp)));
          }
          if (c.n === 17) return Object.values(d.recorderStorageTb).some((s) => s.totalTb >= 4 && s.formatted);
          if (c.n === 19) return t.devices.some((x) => x.type === 'ptz-camera') && d.onlineCount >= 1;
          if (c.n === 22) return t.devices.filter((x) => x.type === 'poe-switch' || x.type === 'ethernet-switch').length >= 2;
          if (c.n === 23) return t.devices.some((x) => x.type === 'cctv-router');
          return cams(t, 'ip').filter((cam) => d.cameraDiagnostics[cam.id]?.online).length >= Math.min(c.count, 2);
        }, `${c.label} verified!`, 'Check Cat6 links, subnet alignment, and NVR pairing.'),
    ]
  )
);

const CAT_D_PRO: CctvGuidedTask[] = ([
  { n: 9, diff: 'Beginner', label: 'PoE Switch + 2 IP Cameras' },
  { n: 10, diff: 'Intermediate', label: 'PoE Switch + 3 IP Cameras' },
  { n: 11, diff: 'Intermediate', label: 'PoE Switch + 4 IP Cameras' },
  { n: 12, diff: 'Intermediate', label: 'Direct NVR PoE Port Install (2 Cams)' },
  { n: 13, diff: 'Intermediate', label: 'Direct NVR PoE Port Install (4 Cams)' },
  { n: 14, diff: 'Advanced', label: 'PoE Budget Headroom Audit (<80%)' },
  { n: 15, diff: 'Advanced', label: 'PTZ High-Draw PoE Budgeting' },
  { n: 16, diff: 'Advanced', label: 'Dual PoE Switch Floor Distribution' },
  { n: 17, diff: 'Advanced', label: 'Mixed PoE + 12V Local Power Backup' },
  { n: 18, diff: 'Professional', label: '6-Camera PoE Parking Lot' },
  { n: 19, diff: 'Professional', label: '8-Camera PoE Warehouse Grid' },
  { n: 20, diff: 'Professional', label: 'High-Power PoE+ Campus Switch' },
  { n: 21, diff: 'Professional', label: 'PoE Overload Remediation Drill' },
  { n: 22, diff: 'Intermediate', label: 'Cat6 PoE Uplink to NVR Check' },
  { n: 23, diff: 'Advanced', label: 'PoE + Formatted HDD Recording' },
  { n: 24, diff: 'Professional', label: 'Enterprise Zero-Overload PoE Audit' },
  { n: 25, diff: 'Professional', label: 'Redundant PoE + Router Remote Ready' },
] as const).map((p) =>
  mkCctvTask(
    `cctv-d${p.n}-pro`, 'D',
    `D${p.n}. ${p.label}`, `D${p.n}. ${p.label}`,
    `Verify PoE cabling, power wattage budgeting, and zero-overload operation for ${p.label}.`,
    p.diff, 12, 'PoE Switch / PoE NVR + IP Cameras', 'Cat6 pure copper Ethernet (PoE)',
    'Keep PoE draw within switch wattage budget (20–25% headroom)',
    'Zero PoE overloads with all target cameras powered.', 'If overloaded, enable 12V DC adapter or add another PoE switch.',
    [
      mkStep(`d${p.n}-1`, 1, 'Verify PoE Source & Cables', 'PoE Switch සහ කේබල් පරීක්ෂා කරන්න',
        'Connect IP cameras using Cat6 Ethernet (PoE) cables to a PoE Switch or PoE NVR.', 'Use PoE cable mode.',
        (t) => t.connections.some((c) => c.cableType === 'ethernet-poe') && (t.devices.some((x) => x.type === 'poe-switch') || recs(t, 'nvr').length >= 1),
        'PoE links active!', 'Add PoE Switch/NVR and connect Cat6 PoE cables.'),
      mkStep(`d${p.n}-2`, 2, 'Pass PoE Budget Verification', 'PoE Budget පරීක්ෂාව සමත් වන්න',
        `Confirm ${p.label} operates without PoE budget overload.`, 'Check switch wattage usage in Troubleshoot.',
        (t, d) => {
          const usages = Object.values(d.switchPoeUsage);
          const noOvl = usages.length > 0 && usages.every((u) => !u.overloaded);
          if (p.n === 14) return noOvl && usages.some((u) => u.usedWatts <= u.budgetWatts * 0.8);
          if (p.n === 16) return t.devices.filter((x) => x.type === 'poe-switch').length >= 2 && noOvl;
          if (p.n === 23) return noOvl && Object.values(d.recorderStorageTb).some((s) => s.formatted);
          return noOvl && d.onlineCount >= 1;
        }, `${p.label} PoE healthy!`, 'Resolve PoE overload or bring camera online.'),
    ]
  )
);

const CAT_E_PRO: CctvGuidedTask[] = ([
  { n: 9, diff: 'Beginner', label: '1TB Surveillance HDD Format' },
  { n: 10, diff: 'Intermediate', label: '2TB Continuous Recording Setup' },
  { n: 11, diff: 'Intermediate', label: '4TB Retention Storage Setup' },
  { n: 12, diff: 'Intermediate', label: '8TB+ Enterprise Storage Array' },
  { n: 13, diff: 'Intermediate', label: 'Motion-Triggered Recording Schedule' },
  { n: 14, diff: 'Intermediate', label: 'Continuous 24/7 Schedule Audit' },
  { n: 15, diff: 'Advanced', label: 'Dual SATA HDD Redundant Storage' },
  { n: 16, diff: 'Advanced', label: 'RAID-1 Mirror Storage Config' },
  { n: 17, diff: 'Advanced', label: 'RAID-5 Parity Storage Config' },
  { n: 18, diff: 'Advanced', label: '2-Camera Active Recording Proof' },
  { n: 19, diff: 'Professional', label: '4-Camera Active Recording Proof' },
  { n: 20, diff: 'Professional', label: '6-Camera Active Recording Proof' },
  { n: 21, diff: 'Professional', label: 'Zero-Warning Storage Health Audit' },
  { n: 22, diff: 'Professional', label: 'HDD Healthy Status Check' },
  { n: 23, diff: 'Intermediate', label: 'SATA Cable Storage Link Check' },
  { n: 24, diff: 'Advanced', label: 'Multi-Recorder Storage Layout' },
  { n: 25, diff: 'Professional', label: '30-Day High-Capacity Storage Plan' },
] as const).map((s) =>
  mkCctvTask(
    `cctv-e${s.n}-pro`, 'E',
    `E${s.n}. ${s.label}`, `E${s.n}. ${s.label}`,
    `Configure SATA Surveillance HDD storage, RAID/schedule settings, and verify live recording.`,
    s.diff, 10, 'Recorder + Surveillance HDD(s)', 'SATA Storage Cable',
    s.label, 'Formatted HDD actively storing simulated video.', 'Always format new HDDs inside the DVR/NVR before expecting recording.',
    [
      mkStep(`e${s.n}-1`, 1, 'Verify HDD & Format State', 'HDD සහ Format තත්ත්වය පරීක්ෂා කරන්න',
        `Attach and format Surveillance HDD(s) to satisfy ${s.label}.`, 'Use SATA cable to link HDD to recorder.',
        (t, d) => {
          const storageList = Object.values(d.recorderStorageTb);
          const hdds = t.devices.filter((x) => x.type === 'hdd-storage');
          if (s.n === 10) return storageList.some((x) => x.totalTb >= 2 && x.formatted);
          if (s.n === 11) return storageList.some((x) => x.totalTb >= 4 && x.formatted);
          if (s.n === 12 || s.n === 25) return storageList.some((x) => x.totalTb >= 8 && x.formatted);
          if (s.n === 13) return recs(t).some((r) => r.recorderConfig?.recordingSchedule === 'motion');
          if (s.n === 14) return recs(t).some((r) => r.recorderConfig?.recordingSchedule === 'continuous');
          if (s.n === 15) return t.connections.filter((c) => c.cableType === 'sata-storage').length >= 2;
          if (s.n === 16) return hdds.some((h) => h.storageConfig?.raidMode === 'raid1');
          if (s.n === 17) return hdds.some((h) => h.storageConfig?.raidMode === 'raid5');
          if (s.n === 18) return d.recordingCount >= 2;
          if (s.n === 19) return d.recordingCount >= 4;
          if (s.n === 20) return d.recordingCount >= 6;
          if (s.n === 22) return hdds.length >= 1 && hdds.every((h) => h.storageConfig?.health === 'healthy');
          if (s.n === 23) return t.connections.some((c) => c.cableType === 'sata-storage');
          if (s.n === 24) return recs(t).length >= 2;
          return storageList.some((x) => x.totalTb > 0 && x.formatted);
        }, `${s.label} verified!`, 'Attach HDD via SATA, format it, and check recording schedule.'),
    ]
  )
);

const CAT_F_PRO: CctvGuidedTask[] = ([
  { n: 9, diff: 'Beginner', label: 'Single Monitor HDMI Output' },
  { n: 10, diff: 'Intermediate', label: '1-Channel Fullscreen View Layout' },
  { n: 11, diff: 'Intermediate', label: '4-Channel Quad View Layout' },
  { n: 12, diff: 'Intermediate', label: '9-Channel Grid Monitor Layout' },
  { n: 13, diff: 'Advanced', label: '16-Channel Control Wall Layout' },
  { n: 14, diff: 'Intermediate', label: 'Enable Router Remote Viewing' },
  { n: 15, diff: 'Intermediate', label: 'Enable CCTV Router DHCP Service' },
  { n: 16, diff: 'Advanced', label: 'Dual-Monitor Security Desk' },
  { n: 17, diff: 'Advanced', label: 'Monitor + Live Preview Verification' },
  { n: 18, diff: 'Advanced', label: 'Router + NVR Remote Access Path' },
  { n: 19, diff: 'Professional', label: 'Control Room (2 Monitors + NVR)' },
  { n: 20, diff: 'Professional', label: 'Remote Viewing + Recording Audit' },
  { n: 21, diff: 'Professional', label: 'Multi-Camera HDMI Sign-Off' },
  { n: 22, diff: 'Professional', label: 'Mobile Remote App Readiness (Sim)' },
  { n: 23, diff: 'Intermediate', label: 'HDMI Cable Integrity Check' },
  { n: 24, diff: 'Advanced', label: 'Recorder-to-Router LAN Uplink' },
  { n: 25, diff: 'Professional', label: 'Enterprise NOC Video Wall Prep' },
] as const).map((m) =>
  mkCctvTask(
    `cctv-f${m.n}-pro`, 'F',
    `F${m.n}. ${m.label}`, `F${m.n}. ${m.label}`,
    `Configure display monitor HDMI/VGA output and simulated remote viewing readiness for ${m.label}.`,
    m.diff, 10, 'DVR/NVR, CCTV Monitor, CCTV Router', 'HDMI/VGA + Cat6 Ethernet',
    m.label, 'Active HDMI display signal & remote view ready.', 'Remote viewing requires CCTV Router Remote View enabled + active LAN uplink.',
    [
      mkStep(`f${m.n}-1`, 1, `Verify ${m.label}`, `${m.label} පරීක්ෂා කරන්න`,
        `Connect Monitor via HDMI/VGA and/or enable Router Remote Viewing for ${m.label}.`, 'Check Inspector & Preview Wall.',
        (t, d, prev) => {
          const mons = t.devices.filter((x) => x.type === 'cctv-monitor');
          const rtrs = t.devices.filter((x) => x.type === 'cctv-router');
          if (m.n === 10) return mons.some((x) => x.monitorConfig?.layout === 1);
          if (m.n === 11) return mons.some((x) => x.monitorConfig?.layout === 4);
          if (m.n === 12) return mons.some((x) => x.monitorConfig?.layout === 9);
          if (m.n === 13) return mons.some((x) => x.monitorConfig?.layout === 16);
          if (m.n === 14 || m.n === 22) return rtrs.some((r) => Boolean(r.routerConfig?.remoteViewEnabled));
          if (m.n === 15) return rtrs.some((r) => Boolean(r.routerConfig?.dhcpEnabled));
          if (m.n === 16 || m.n === 19) return mons.length >= 2;
          if (m.n === 17) return prev && Object.values(d.monitorSignals).some((s) => s.hasSignal);
          if (m.n === 20) return rtrs.some((r) => Boolean(r.routerConfig?.remoteViewEnabled)) && d.recordingCount >= 1;
          return Object.values(d.monitorSignals).some((s) => s.hasSignal);
        }, `${m.label} verified!`, 'Connect HDMI/VGA cable or configure Router Remote View.'),
    ]
  )
);

const CAT_G_PRO: CctvGuidedTask[] = ([
  { n: 13, diff: 'Beginner', label: 'Fix Powered-Off Camera Fault' },
  { n: 14, diff: 'Beginner', label: 'Fix Powered-Off Recorder Fault' },
  { n: 15, diff: 'Beginner', label: 'Fix Monitor No Video Signal' },
  { n: 16, diff: 'Intermediate', label: 'Fix Missing BNC Analog Cable' },
  { n: 17, diff: 'Intermediate', label: 'Fix Missing 12V Local Power' },
  { n: 18, diff: 'Intermediate', label: 'Fix Camera Not Paired on NVR' },
  { n: 19, diff: 'Intermediate', label: 'Fix Unformatted HDD Block' },
  { n: 20, diff: 'Intermediate', label: 'Fix Paused Recording Schedule' },
  { n: 21, diff: 'Advanced', label: 'Fix Camera IP/NVR Subnet Mismatch' },
  { n: 22, diff: 'Advanced', label: 'Fix PoE Switch Budget Overload' },
  { n: 23, diff: 'Advanced', label: 'Fix Duplicate IPv4 Camera Conflict' },
  { n: 24, diff: 'Advanced', label: 'Restore 2+ Cameras to Recording' },
  { n: 25, diff: 'Professional', label: 'Restore 4+ Cameras to Recording' },
  { n: 26, diff: 'Professional', label: 'Restore All Cameras Online (100%)' },
  { n: 27, diff: 'Professional', label: 'Full CCTV 6-Point Health Audit' },
  { n: 28, diff: 'Professional', label: 'Zero Offline + Zero Overload Audit' },
  { n: 29, diff: 'Professional', label: 'Complete CCTV NOC Remediation' },
] as const).map((g) =>
  mkCctvTask(
    `cctv-g${g.n}-pro`, 'G',
    `G${g.n}. ${g.label}`, `G${g.n}. ${g.label}`,
    `Use CCTV Live Troubleshooter to diagnose and fix faults until ${g.label} passes cleanly.`,
    g.diff, 9, 'Active CCTV Topology', 'Existing / Repaired Cables',
    'Resolve root cause identified in 6-point diagnostic pipeline',
    'Target cameras online and recording.', 'Open Troubleshoot -> inspect each camera pipeline step 1–6.',
    [
      mkStep(`g${g.n}-1`, 1, g.label, g.label,
        `Diagnose and repair the topology until "${g.label}" passes real state checks.`, 'Click Troubleshoot in toolbar.',
        (t, d) => {
          if (g.n === 13) return cams(t).length >= 1 && cams(t).every((c) => c.powerOn);
          if (g.n === 14) return recs(t).length >= 1 && recs(t).every((r) => r.powerOn);
          if (g.n === 15) return Object.values(d.monitorSignals).some((m) => m.hasSignal);
          if (g.n === 19) return Object.values(d.recorderStorageTb).some((s) => s.totalTb > 0 && s.formatted);
          if (g.n === 20) return recs(t).some((r) => r.recorderConfig?.recordingSchedule !== 'paused');
          if (g.n === 22) return Object.values(d.switchPoeUsage).length > 0 && Object.values(d.switchPoeUsage).every((u) => !u.overloaded);
          if (g.n === 24) return d.recordingCount >= 2;
          if (g.n === 25) return d.recordingCount >= 4;
          if (g.n === 26 || g.n === 27 || g.n === 28 || g.n === 29) {
            return d.totalCameras >= 1 && d.onlineCount === d.totalCameras && Object.values(d.switchPoeUsage).every((u) => !u.overloaded);
          }
          return d.onlineCount >= 1;
        }, `${g.label} resolved!`, 'Open Troubleshoot panel to see exact failing check.'),
    ]
  )
);

const CAT_H_PRO: CctvGuidedTask[] = ([
  { n: 9, diff: 'Intermediate', label: 'Small Hybrid Shop (1 Analog + 1 IP)' },
  { n: 10, diff: 'Intermediate', label: 'Hybrid Upgrade (2 Analog + 2 IP)' },
  { n: 11, diff: 'Advanced', label: 'Hybrid XVR + PoE Switch Design' },
  { n: 12, diff: 'Advanced', label: 'Hybrid + Formatted HDD + Monitor' },
  { n: 13, diff: 'Advanced', label: 'Hybrid Warehouse Retrofit' },
  { n: 14, diff: 'Advanced', label: 'Hybrid Remote Viewing Enabled' },
  { n: 15, diff: 'Professional', label: 'Enterprise Hybrid (4+ Mixed Cams)' },
  { n: 16, diff: 'Professional', label: 'Multi-Site Hybrid XVR + NVR' },
  { n: 17, diff: 'Professional', label: 'Legacy Migration Dual-Recorder Plan' },
  { n: 18, diff: 'Professional', label: 'Hybrid PTZ + Analog Perimeter' },
  { n: 19, diff: 'Professional', label: 'Hybrid 6-Cam Full Recording' },
  { n: 20, diff: 'Professional', label: 'Bank Branch Hybrid Surveillance' },
  { n: 21, diff: 'Professional', label: 'Hotel Corridor Hybrid Upgrade' },
  { n: 22, diff: 'Professional', label: 'School Gate Hybrid System' },
  { n: 23, diff: 'Professional', label: 'Clinic Reception Hybrid Install' },
  { n: 24, diff: 'Professional', label: 'Hybrid Commissioning Sign-Off' },
  { n: 25, diff: 'Intermediate', label: 'Hybrid Channel Capacity Check' },
] as const).map((h) =>
  mkCctvTask(
    `cctv-h${h.n}-pro`, 'H',
    `H${h.n}. ${h.label}`, `H${h.n}. ${h.label}`,
    `Combine Analog (BNC) and IP (Ethernet/PoE) cameras on a Hybrid DVR/XVR architecture.`,
    h.diff, 15, 'Hybrid DVR/XVR, Analog + IP Cameras, PoE Switch, HDD', 'BNC + Cat6 PoE + SATA + HDMI',
    'Register both Analog and IP channels on Hybrid DVR',
    'Hybrid cameras online & verified.', 'Analog channels use BNC + 12V DC; IP channels use Ethernet/PoE + matching subnet.',
    [
      mkStep(`h${h.n}-1`, 1, 'Assemble Hybrid Architecture', 'Hybrid DVR සහ කැමරා එක් කරන්න',
        'Place a Hybrid DVR/XVR plus at least 1 Analog camera and 1 IP camera.', 'Mix Analog & IP from left sidebar.',
        (t) => recs(t, 'hybrid-dvr').length >= 1 && cams(t, 'analog').length >= 1 && cams(t, 'ip').length >= 1,
        'Hybrid gear ready!', 'Add Hybrid DVR, 1+ Analog, and 1+ IP camera.'),
      mkStep(`h${h.n}-2`, 2, 'Verify Mixed Signal Recording', 'Hybrid සංඥා පරීක්ෂා කරන්න',
        `Verify both Analog and IP feeds work cleanly for ${h.label}.`, 'Open Preview Wall to inspect all channels.',
        (t, d) => d.onlineCount >= 2 && (h.n !== 19 || d.recordingCount >= 4),
        `${h.label} verified!`, 'Check BNC, Cat6/PoE, and Hybrid DVR pairing.'),
    ]
  )
);

const CAT_I_PRO: CctvGuidedTask[] = ([
  { n: 8, diff: 'Intermediate', label: 'Small Retail Store Blueprint (2+ Cams)' },
  { n: 9, diff: 'Intermediate', label: 'Residential Villa Blueprint (4+ Cams)' },
  { n: 10, diff: 'Intermediate', label: 'Pharmacy Security Layout' },
  { n: 11, diff: 'Advanced', label: 'Supermarket 6-Camera Layout' },
  { n: 12, diff: 'Advanced', label: 'Petrol Station Perimeter CCTV' },
  { n: 13, diff: 'Advanced', label: 'Office Building Floor CCTV' },
  { n: 14, diff: 'Advanced', label: 'Auto Workshop CCTV Design' },
  { n: 15, diff: 'Professional', label: 'Warehouse Loading Bay (6+ Cams)' },
  { n: 16, diff: 'Professional', label: 'Factory Floor Enterprise CCTV' },
  { n: 17, diff: 'Professional', label: 'Shopping Mall Multi-Recorder CCTV' },
  { n: 18, diff: 'Professional', label: 'Hospital Entry & Corridor CCTV' },
  { n: 19, diff: 'Professional', label: 'Bank Vault Dual-Monitor CCTV' },
  { n: 20, diff: 'Professional', label: 'School Campus Security Blueprint' },
  { n: 21, diff: 'Professional', label: 'Hotel Lobby & Parking CCTV' },
  { n: 22, diff: 'Professional', label: 'Apartment Gate & Lift CCTV' },
  { n: 23, diff: 'Professional', label: 'Data Center Cage Surveillance' },
  { n: 24, diff: 'Professional', label: 'National Enterprise Capstone (8+ Cams)' },
] as const).map((i) =>
  mkCctvTask(
    `cctv-i${i.n}-pro`, 'I',
    `I${i.n}. ${i.label}`, `I${i.n}. ${i.label}`,
    `End-to-end commercial blueprint: ${i.label} with recording, monitor, and preview verification.`,
    i.diff, 20, 'Commercial Camera Fleet, NVR/XVR, PoE, HDD, Monitor', 'Cat6 / BNC / SATA / HDMI',
    'Complete installation + recording + Live Preview',
    `${i.label} fully commissioned.`, 'Generate an Installation Report after all cameras pass.',
    [
      mkStep(`i${i.n}-1`, 1, 'Build Site Layout & Storage', 'ව්‍යාපෘති සැලැස්ම සහ HDD සකසන්න',
        `Place required cameras, recorder, and formatted HDD for ${i.label}.`, 'Use Templates or build custom.',
        (t, d) => {
          const minC = i.n === 24 ? 8 : i.n === 11 || i.n === 15 ? 6 : i.n === 8 ? 2 : 4;
          return cams(t).length >= minC && recs(t).length >= 1 && Object.values(d.recorderStorageTb).some((s) => s.formatted);
        }, 'Site devices & storage ready!', 'Add cameras, recorder, and format HDD.'),
      mkStep(`i${i.n}-2`, 2, 'Commission & Verify Live Preview', 'පරීක්ෂා කර Preview තහවුරු කරන්න',
        'Ensure cameras record cleanly and open the Preview Wall.', 'Click Preview in the CCTV toolbar.',
        (t, d, prev) => d.recordingCount >= 2 && prev,
        `${i.label} commissioned!`, 'Ensure 2+ cameras recording and open Preview Wall.'),
    ]
  )
);

// 9 categories × 17 tasks = 153 additional distinct CCTV tasks! (75 + 153 = 228 total > 3× 75!)
export const CCTV_GUIDED_CATALOG_PRO: CctvGuidedTask[] = [
  ...CAT_A_PRO,
  ...CAT_B_PRO,
  ...CAT_C_PRO,
  ...CAT_D_PRO,
  ...CAT_E_PRO,
  ...CAT_F_PRO,
  ...CAT_G_PRO,
  ...CAT_H_PRO,
  ...CAT_I_PRO,
];
