import type { BilingualText } from '../types/academy';
import type { CctvSystemDiagnostics, CctvTopologyState } from '../types/cctv';
import { evaluateCctvSystem } from './cctvEngine';
import { isSameSubnet, isValidIPv4, isValidSubnetMask } from './ipUtils';

export type CctvCheckStatus = 'pass' | 'fail' | 'warn' | 'not-verified';

export interface CctvPipelineCheck {
  step: number;
  label: BilingualText;
  status: CctvCheckStatus;
  detail: BilingualText;
}

export interface CctvCameraTroubleshootCard {
  cameraId: string;
  cameraName: string;
  signalType: 'analog' | 'ip';
  online: boolean;
  recording: boolean;
  powerSource: string;
  checks: CctvPipelineCheck[];
  primaryIssue?: BilingualText;
  suggestedAction: BilingualText;
  howToVerify: BilingualText;
}

export interface CctvSystemIssue {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  deviceId?: string;
  deviceName?: string;
  title: BilingualText;
  detail: BilingualText;
  fixAction: BilingualText;
}

export interface CctvDiagnosisReport {
  timestamp: string;
  totalCameras: number;
  onlineCount: number;
  recordingCount: number;
  cameraCards: CctvCameraTroubleshootCard[];
  systemIssues: CctvSystemIssue[];
  status: 'healthy' | 'warning' | 'critical';
  diagnostics: CctvSystemDiagnostics;
  simulatedNotice: BilingualText;
}

export function diagnoseCctvTopology(topology: CctvTopologyState): CctvDiagnosisReport {
  const diagnostics = evaluateCctvSystem(topology);
  const devMap = new Map(topology.devices.map((d) => [d.id, d]));
  const cameras = topology.devices.filter((d) => d.category === 'cameras');
  const recorders = topology.devices.filter((d) => d.category === 'recorders');
  const monitors = topology.devices.filter((d) => d.type === 'cctv-monitor');
  const routers = topology.devices.filter((d) => d.type === 'cctv-router');

  const systemIssues: CctvSystemIssue[] = [];

  // PoE Budget overloads
  for (const [swId, usage] of Object.entries(diagnostics.switchPoeUsage)) {
    const dev = devMap.get(swId);
    if (!dev) continue;
    if (usage.overloaded) {
      systemIssues.push({
        id: `poe-ovl-${swId}`,
        severity: 'critical',
        deviceId: swId,
        deviceName: dev.name,
        title: {
          en: `PoE Power Budget Exceeded on ${dev.name}`,
          si: `${dev.name} හි PoE බල සීමාව ඉක්මවා ඇත`,
        },
        detail: {
          en: `Cameras request ${usage.usedWatts}W but ${dev.name} supplies max ${usage.budgetWatts}W.`,
          si: `කැමරා ${usage.usedWatts}W ඉල්ලා ඇති නමුත් උපරිම සැපයුම ${usage.budgetWatts}W වේ.`,
        },
        fixAction: {
          en: 'Increase PoE budget, move high-wattage PTZ cameras to a 12V DC adapter, or add a second PoE Switch.',
          si: 'PoE Budget වැඩි කරන්න, PTZ කැමරා 12V Adapter වෙත මාරු කරන්න, හෝ තවත් PoE Switch එකක් එක් කරන්න.',
        },
      });
    } else if (!usage.poeEnabled && dev.type === 'poe-switch') {
      systemIssues.push({
        id: `poe-off-${swId}`,
        severity: 'warning',
        deviceId: swId,
        deviceName: dev.name,
        title: {
          en: `Global PoE Disabled on ${dev.name}`,
          si: `${dev.name} හි PoE සැපයුම අක්‍රිය කර ඇත`,
        },
        detail: {
          en: 'Master PoE switch toggle is OFF; PoE-powered IP cameras will not receive power.',
          si: 'PoE සැපයුම OFF බැවින් IP කැමරාවලට විදුලි බලය නොලැබේ.',
        },
        fixAction: {
          en: `Select ${dev.name} and enable PoE Power in the properties panel.`,
          si: `${dev.name} තෝරා PoE Power ON කරන්න.`,
        },
      });
    }
  }

  // Monitor signal issues
  for (const mon of monitors) {
    const sig = diagnostics.monitorSignals[mon.id];
    if (!sig?.hasSignal) {
      systemIssues.push({
        id: `mon-${mon.id}`,
        severity: 'warning',
        deviceId: mon.id,
        deviceName: mon.name,
        title: {
          en: `Monitor ${mon.name} has No Video Signal`,
          si: `${mon.name} මොනිටරයට වීඩියෝ සංඥා නැත`,
        },
        detail: {
          en: sig?.reason || 'No HDMI/VGA cable linked to a powered recorder.',
          si: sig?.reason || 'DVR/NVR වෙත HDMI/VGA කේබලයක් සම්බන්ධ කර නැත.',
        },
        fixAction: {
          en: 'Connect HDMI/VGA cable from a powered DVR/NVR/Hybrid DVR to the Monitor.',
          si: 'DVR/NVR සිට මොනිටරයට HDMI/VGA කේබලයක් සම්බන්ධ කරන්න.',
        },
      });
    }
  }

  // Recorder storage issues
  for (const rec of recorders) {
    const st = diagnostics.recorderStorageTb[rec.id];
    if (!rec.powerOn) {
      systemIssues.push({
        id: `rec-off-${rec.id}`,
        severity: 'critical',
        deviceId: rec.id,
        deviceName: rec.name,
        title: { en: `${rec.name} is Powered Off`, si: `${rec.name} අක්‍රිය කර ඇත` },
        detail: {
          en: 'Recorder must be ON to receive camera feeds and record video.',
          si: 'කැමරා සංඥා ලබා ගැනීමට සහ පටිගත කිරීමට Recorder ON විය යුතුය.',
        },
        fixAction: { en: `Power ON ${rec.name}.`, si: `${rec.name} Power ON කරන්න.` },
      });
    } else if (!st || st.totalTb === 0) {
      systemIssues.push({
        id: `rec-nohdd-${rec.id}`,
        severity: 'warning',
        deviceId: rec.id,
        deviceName: rec.name,
        title: {
          en: `No Surveillance HDD Attached to ${rec.name}`,
          si: `${rec.name} වෙත HDD සවි කර නැත`,
        },
        detail: {
          en: 'Live preview works, but footage cannot be recorded without storage.',
          si: 'Live Preview පෙනුණත් HDD නොමැතිව පටිගත කළ නොහැක.',
        },
        fixAction: {
          en: `Attach a Surveillance HDD to ${rec.name} via SATA cable and format it.`,
          si: `SATA කේබලයකින් Surveillance HDD එකක් ${rec.name} වෙත සම්බන්ධ කර Format කරන්න.`,
        },
      });
    } else if (!st.formatted) {
      systemIssues.push({
        id: `rec-unfmt-${rec.id}`,
        severity: 'warning',
        deviceId: rec.id,
        deviceName: rec.name,
        title: {
          en: `Storage HDD on ${rec.name} is Unformatted`,
          si: `${rec.name} හි HDD Format කර නැත`,
        },
        detail: {
          en: `${st.totalTb} TB storage detected, but recording is blocked until formatted.`,
          si: `${st.totalTb} TB ගබඩාව හඳුනාගත් නමුත් Format කරන තුරු පටිගත නොවේ.`,
        },
        fixAction: {
          en: 'Select the HDD (or Recorder) in Inspector and click Format HDD.',
          si: 'Inspector හි Format HDD ක්ලික් කරන්න.',
        },
      });
    }
  }

  // Router remote view check
  for (const r of routers) {
    if (!r.routerConfig?.remoteViewEnabled) {
      systemIssues.push({
        id: `rtr-remote-${r.id}`,
        severity: 'info',
        deviceId: r.id,
        deviceName: r.name,
        title: {
          en: `Remote Viewing Disabled on ${r.name}`,
          si: `${r.name} හි Remote Viewing අක්‍රිය කර ඇත`,
        },
        detail: {
          en: 'Local LAN viewing works; mobile/WAN remote access requires enabling Remote View on the CCTV Router.',
          si: 'දුරස්ථව නැරඹීමට CCTV Router හි Remote Viewing සක්‍රිය කළ යුතුය.',
        },
        fixAction: {
          en: `Open ${r.name} Inspector and enable Remote Viewing (simulated P2P/Port Forwarding).`,
          si: `${r.name} Inspector විවෘත කර Remote Viewing සක්‍රිය කරන්න.`,
        },
      });
    }
  }

  // Build 6-point diagnostic pipeline card for every camera
  const cameraCards: CctvCameraTroubleshootCard[] = cameras.map((cam) => {
    const cfg = cam.cameraConfig!;
    const d = diagnostics.cameraDiagnostics[cam.id];
    const isAnalog = cfg.signalType === 'analog';
    const hasCable = topology.connections.some((c) => {
      const rightType = isAnalog
        ? c.cableType === 'bnc'
        : c.cableType === 'ethernet' || c.cableType === 'ethernet-poe';
      return rightType && (c.sourceDeviceId === cam.id || c.targetDeviceId === cam.id);
    });

    const ipValid = isAnalog ? true : isValidIPv4(cfg.ipAddress) && isValidSubnetMask(cfg.subnetMask);

    // Check pairing on any recorder
    const pairedRec = recorders.find((r) =>
      r.recorderConfig?.registeredCameraIds.includes(cam.id)
    );

    // Subnet check against paired or first recorder
    const refRec = pairedRec || recorders.find((r) => r.type !== 'dvr');
    const subnetOk = isAnalog
      ? true
      : refRec && ipValid && isValidIPv4(refRec.recorderConfig?.ipAddress || '')
      ? isSameSubnet(cfg.ipAddress, cfg.subnetMask, refRec.recorderConfig!.ipAddress)
      : false;

    const checks: CctvPipelineCheck[] = [
      {
        step: 1,
        label: { en: 'Physical Connection', si: 'කේබල් සම්බන්ධතාව' },
        status: hasCable ? 'pass' : 'fail',
        detail: hasCable
          ? {
              en: isAnalog ? 'BNC coaxial cable attached.' : 'Cat6 Ethernet / PoE cable attached.',
              si: isAnalog ? 'BNC Coaxial කේබලය සම්බන්ධයි.' : 'Cat6 Ethernet / PoE කේබලය සම්බන්ධයි.',
            }
          : {
              en: isAnalog ? 'Missing BNC coaxial cable to DVR.' : 'Missing Cat6 Ethernet/PoE cable.',
              si: isAnalog ? 'BNC කේබලය සම්බන්ධ කර නැත.' : 'Cat6 Ethernet/PoE කේබලය සම්බන්ධ කර නැත.',
            },
      },
      {
        step: 2,
        label: { en: 'Power / PoE', si: 'බලය / PoE' },
        status: d?.powered ? 'pass' : 'fail',
        detail: d?.powered
          ? { en: `Powered via ${d.powerSource}.`, si: `බලය සැපයේ (${d.powerSource}).` }
          : {
              en: isAnalog
                ? 'Enable 12V DC local power adapter and Power ON.'
                : 'Connect to PoE Switch/NVR within wattage budget OR enable 12V local adapter.',
              si: isAnalog
                ? '12V DC Adapter සක්‍රිය කරන්න.'
                : 'PoE සැපයුමක් සම්බන්ධ කරන්න හෝ 12V Adapter සක්‍රිය කරන්න.',
            },
      },
      {
        step: 3,
        label: {
          en: isAnalog ? 'Analog Signal (No IP needed)' : 'IP & Subnet Configuration',
          si: isAnalog ? 'Analog සංඥාව (IP අනවශ්‍යයි)' : 'IP සහ Subnet වින්‍යාසය',
        },
        status: isAnalog
          ? 'pass'
          : !ipValid
          ? 'fail'
          : refRec && !subnetOk
          ? 'fail'
          : 'pass',
        detail: isAnalog
          ? { en: 'Analog cameras transmit baseband video over BNC.', si: 'Analog කැමරා BNC මඟින් සංඥා යවයි.' }
          : !ipValid
          ? {
              en: `Invalid camera IPv4 (${cfg.ipAddress || 'empty'}) or subnet mask.`,
              si: 'වැරදි කැමරා IPv4 ලිපිනයක් හෝ Subnet Mask එකක්.',
            }
          : refRec && !subnetOk
          ? {
              en: `Subnet mismatch: Camera (${cfg.ipAddress}) vs ${refRec.name} (${refRec.recorderConfig?.ipAddress}).`,
              si: `Subnet නොගැළපීම: ${cfg.ipAddress} vs ${refRec.recorderConfig?.ipAddress}.`,
            }
          : {
              en: `Camera IP ${cfg.ipAddress} / ${cfg.subnetMask} valid.`,
              si: `IP ${cfg.ipAddress} නිවැරදියි.`,
            },
      },
      {
        step: 4,
        label: { en: 'Recorder Reachability', si: 'Recorder වෙත ළඟා වීම' },
        status: !hasCable || !d?.powered ? 'not-verified' : d.online || Boolean(d.recorderId) ? 'pass' : 'fail',
        detail:
          !hasCable || !d?.powered
            ? { en: 'Fix physical cable and power first.', si: 'පළමුව කේබලය සහ බලය නිවැරදි කරන්න.' }
            : d.online || d.recorderId
            ? { en: `Path reached ${d.recorderName || 'recorder'}.`, si: `${d.recorderName || 'Recorder'} වෙත ළඟා විය.` }
            : { en: d.reason, si: d.reason },
      },
      {
        step: 5,
        label: { en: 'DVR/NVR Channel Registration', si: 'DVR/NVR නාලිකා ලියාපදිංචිය' },
        status: !d?.powered || !hasCable ? 'not-verified' : pairedRec ? 'pass' : 'fail',
        detail:
          !d?.powered || !hasCable
            ? { en: 'Not verified until link & power pass.', si: 'කේබල් සහ බලය නිවැරදි වන තුරු පරීක්ෂා කළ නොහැක.' }
            : pairedRec
            ? { en: `Registered on ${pairedRec.name}.`, si: `${pairedRec.name} හි ලියාපදිංචි කර ඇත.` }
            : {
                en: 'Camera is NOT registered on any DVR/NVR channel. Open Recorder -> Add Camera.',
                si: 'කැමරාව DVR/NVR හි Add Camera කර නැත.',
              },
      },
      {
        step: 6,
        label: { en: 'Storage & Recording', si: 'ගබඩාව සහ පටිගත කිරීම' },
        status: !d?.online ? 'not-verified' : d.recording ? 'pass' : 'warn',
        detail: !d?.online
          ? { en: 'Camera offline — recording cannot run.', si: 'කැමරාව Offline නිසා පටිගත නොවේ.' }
          : d.recording
          ? { en: 'Actively recording to formatted HDD.', si: 'Format කළ HDD වෙත පටිගත වේ.' }
          : { en: d.reason, si: d.reason },
      },
    ];

    const firstFail = checks.find((c) => c.status === 'fail');

    return {
      cameraId: cam.id,
      cameraName: cam.name,
      signalType: cfg.signalType,
      online: Boolean(d?.online),
      recording: Boolean(d?.recording),
      powerSource: d?.powerSource || 'None',
      checks,
      primaryIssue: d?.recording
        ? undefined
        : { en: d?.reason || 'Offline', si: d?.reason || 'Offline' },
      suggestedAction: d?.recording
        ? { en: 'No action needed — camera is online and recording.', si: 'ගැටළුවක් නැත — කැමරාව පටිගත වේ.' }
        : firstFail?.detail || { en: d?.reason || 'Inspect camera & recorder.', si: d?.reason || 'පරීක්ෂා කරන්න.' },
      howToVerify: {
        en: 'Open Preview Wall to verify video feed status after applying the fix.',
        si: 'නිවැරදි කළ පසු Preview Wall විවෘත කර පරීක්ෂා කරන්න.',
      },
    };
  });

  const hasCrit =
    systemIssues.some((i) => i.severity === 'critical') ||
    cameraCards.some((c) => !c.online);
  const hasWarn =
    systemIssues.some((i) => i.severity === 'warning') ||
    cameraCards.some((c) => c.online && !c.recording);

  return {
    timestamp: new Date().toISOString(),
    totalCameras: diagnostics.totalCameras,
    onlineCount: diagnostics.onlineCount,
    recordingCount: diagnostics.recordingCount,
    cameraCards,
    systemIssues,
    status: hasCrit ? 'critical' : hasWarn ? 'warning' : 'healthy',
    diagnostics,
    simulatedNotice: {
      en: 'Simulated CCTV verification only — does not connect to or test real physical cameras or NVRs.',
      si: 'මෙය අනුකරණය කළ CCTV පරීක්ෂාවක් පමණි — සැබෑ භෞතික කැමරා පරීක්ෂා නොකෙරේ.',
    },
  };
}
