import { diagnoseNetworkTopology } from './networkTroubleshooter';
import { diagnoseCctvTopology } from './cctvTroubleshooter';
import { evaluateCctvSystem } from './cctvEngine';
import { simulatePing } from './simulationEngine';
import type { LanguageCode } from '../types/academy';
import type { CctvTopologyState } from '../types/cctv';
import type { TopologyState } from '../types/network';
import type { AiDiagnosisFinding } from '../types/itWorld';

export interface LiveEngineerSnapshot {
  networkDevicesCount: number;
  networkLinksCount: number;
  cctvDevicesCount: number;
  cctvOnlineCount: number;
  cctvRecordingCount: number;
  cctvTotalCameras: number;
  findings: AiDiagnosisFinding[];
  summaryText: string;
}

/**
 * Inspects the actual live Network & CCTV simulator state (never fabricated).
 * Clearly separates Detected Problems, Possible Causes, and Recommendations.
 */
export function inspectLiveSimulatorState(
  networkTopology: TopologyState | null | undefined,
  cctvTopology: CctvTopologyState | null | undefined,
  lang: LanguageCode = 'en'
): LiveEngineerSnapshot {
  const findings: AiDiagnosisFinding[] = [];
  const net = networkTopology || { devices: [], connections: [] };
  const cctv = cctvTopology || { systemMode: 'ip' as const, devices: [], connections: [] };

  // 1. Inspect Real Network Simulator State
  if (net.devices.length > 0) {
    const report = diagnoseNetworkTopology(net);
    for (const f of report.findings) {
      findings.push({
        id: `net-${f.id}`,
        severity: f.severity,
        system: 'network',
        detectedProblem: lang === 'si' ? f.whatFailed.si || f.whatFailed.en : f.whatFailed.en,
        possibleCauses: [lang === 'si' ? f.rootCause.si || f.rootCause.en : f.rootCause.en],
        recommendations: [lang === 'si' ? f.correctiveAction.si || f.correctiveAction.en : f.correctiveAction.en],
        deviceRef: f.deviceName || f.deviceId || f.whereFailed,
      });
    }

    // Check unreachable PC pairs (sampled up to 4 pairs for speed)
    const hosts = net.devices.filter(
      (d) => (d.type === 'pc' || d.type === 'laptop' || d.type === 'server') && d.interfaces[0]?.ipAddress
    );
    for (let i = 0; i < Math.min(hosts.length, 3); i += 1) {
      for (let j = i + 1; j < Math.min(hosts.length, 4); j += 1) {
        const src = hosts[i];
        const dst = hosts[j];
        const dstIp = dst.interfaces[0].ipAddress;
        const pingRes = simulatePing(src.id, dstIp, net.devices, net.connections);
        if (!pingRes.success) {
          findings.push({
            id: `ping-${src.id}-${dst.id}`,
            severity: 'warning',
            system: 'network',
            detectedProblem:
              lang === 'si'
                ? `${src.name} සිට ${dst.name} (${dstIp}) වෙත Ping අසාර්ථකයි`
                : `Ping failed from ${src.name} to ${dst.name} (${dstIp})`,
            possibleCauses: [
              pingRes.errorReason ||
                (lang === 'si' ? 'කේබල්, Gateway, VLAN හෝ Routing දෝෂයක්' : 'Missing link, gateway, VLAN mismatch, or route'),
            ],
            recommendations: [
              lang === 'si'
                ? 'Default gateway, subnet mask, switch VLAN mode සහ link cable පරීක්ෂා කරන්න.'
                : 'Verify default gateway, subnet mask, switch VLAN assignment, and active cable path.',
            ],
            deviceRef: `${src.name} → ${dst.name}`,
          });
        }
      }
    }
  }

  // 2. Inspect Real CCTV Simulator State
  let cctvOnline = 0;
  let cctvRec = 0;
  let cctvTotal = 0;
  if (cctv.devices.length > 0) {
    const evalDiag = evaluateCctvSystem(cctv);
    cctvOnline = evalDiag.onlineCount;
    cctvRec = evalDiag.recordingCount;
    cctvTotal = evalDiag.totalCameras;

    const cctvReport = diagnoseCctvTopology(cctv);
    for (const issue of cctvReport.systemIssues) {
      findings.push({
        id: `cctv-${issue.id}`,
        severity: issue.severity,
        system: 'cctv',
        detectedProblem: lang === 'si' ? issue.title.si || issue.title.en : issue.title.en,
        possibleCauses: [lang === 'si' ? issue.detail.si || issue.detail.en : issue.detail.en],
        recommendations: [lang === 'si' ? issue.fixAction.si || issue.fixAction.en : issue.fixAction.en],
        deviceRef: issue.deviceName || issue.deviceId,
      });
    }
  }

  const criticalCount = findings.filter((f) => f.severity === 'critical').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;

  const summaryText =
    net.devices.length === 0 && cctv.devices.length === 0
      ? lang === 'si'
        ? 'දැනට කිසිදු Network හෝ CCTV උපාංගයක් load වී නොමැත. Simulator, CCTV Lab, හෝ Virtual IT Office ව්‍යාපෘතියක් විවෘත කර නැවත අසන්න.'
        : 'No active Network or CCTV devices are loaded yet. Open a Simulator, CCTV Lab, or Virtual IT Office project so I can inspect live state.'
      : lang === 'si'
      ? `සජීවී පරීක්ෂාව සම්පූර්ණයි: Network උපාංග ${net.devices.length}, සබැඳි ${net.connections.length}, CCTV කැමරා ${cctvOnline}/${cctvTotal} Online (${cctvRec} Recording). Critical දෝෂ ${criticalCount}, Warning ${warningCount} හමුවිය.`
      : `Live scan complete: ${net.devices.length} network devices (${net.connections.length} links), ${cctvOnline}/${cctvTotal} CCTV cameras online (${cctvRec} recording). Found ${criticalCount} critical issue(s) and ${warningCount} warning(s).`;

  return {
    networkDevicesCount: net.devices.length,
    networkLinksCount: net.connections.length,
    cctvDevicesCount: cctv.devices.length,
    cctvOnlineCount: cctvOnline,
    cctvRecordingCount: cctvRec,
    cctvTotalCameras: cctvTotal,
    findings,
    summaryText,
  };
}

/**
 * Generates an honest, bilingual answer grounded strictly in the live simulator snapshot.
 */
export function buildDeterministicEngineerReply(
  question: string,
  snapshot: LiveEngineerSnapshot,
  networkTopology: TopologyState | null | undefined,
  cctvTopology: CctvTopologyState | null | undefined,
  lang: LanguageCode
): string {
  const q = question.toLowerCase();
  const net = networkTopology || { devices: [], connections: [] };
  const cctv = cctvTopology || { systemMode: 'ip' as const, devices: [], connections: [] };

  const lines: string[] = [];
  lines.push(snapshot.summaryText);

  if (q.includes('ip') || q.includes('address') || q.includes('subnet') || q.includes('gateway')) {
    const devSummary = net.devices
      .slice(0, 12)
      .map((d) => {
        const ip = d.interfaces[0]?.ipAddress || 'unassigned';
        const mask = d.interfaces[0]?.subnetMask || '-';
        return `• ${d.name} (${d.type}): IP=${ip}, Mask=${mask}, GW=${d.defaultGateway || '-'}`;
      })
      .join('\n');
    lines.push(
      lang === 'si'
        ? `\n**දැනට ඇති IP සැකසුම් (Live State):**\n${devSummary || 'උපාංග නොමැත.'}`
        : `\n**Current Live IP Configurations:**\n${devSummary || 'No devices loaded.'}`
    );
  }

  if (q.includes('vlan')) {
    const vlans = new Set<string>();
    net.devices.forEach((d) => {
      d.vlans?.forEach((v) => vlans.add(`VLAN ${v.id} (${v.name})`));
      d.interfaces.forEach((i) => {
        if (i.accessVlan && i.accessVlan > 1) vlans.add(`VLAN ${i.accessVlan} on ${d.name} ${i.name}`);
      });
    });
    lines.push(
      lang === 'si'
        ? `\n**VLAN සැකසුම්:**\n${vlans.size > 0 ? Array.from(vlans).map((v) => `• ${v}`).join('\n') : 'දැනට custom VLAN සකසා නොමැත (default VLAN 1).'}`
        : `\n**Detected VLAN Configuration:**\n${vlans.size > 0 ? Array.from(vlans).map((v) => `• ${v}`).join('\n') : 'No custom VLANs detected yet (all ports on default VLAN 1). Recommendation: isolate CCTV cameras onto VLAN 50 and Office PCs on VLAN 10.'}`
    );
  }

  if (q.includes('cctv') || q.includes('camera') || q.includes('nvr') || q.includes('poe')) {
    const camLines = cctv.devices
      .filter((d) => d.category === 'cameras')
      .slice(0, 12)
      .map((c) => `• ${c.name}: ${c.cameraConfig?.resolution || '1080p'} ${c.cameraConfig?.signalType || 'ip'}, IP=${c.cameraConfig?.ipAddress || '-'}, PoE=${c.cameraConfig?.poeDrawWatts || 0}W`);
    lines.push(
      lang === 'si'
        ? `\n**CCTV පද්ධති තත්ත්වය:**\n${camLines.length > 0 ? camLines.join('\n') : 'CCTV කැමරා load වී නොමැත.'}`
        : `\n**Live CCTV Camera Summary:**\n${camLines.length > 0 ? camLines.join('\n') : 'No CCTV cameras loaded.'}`
    );
  }

  if (q.includes('design') || q.includes('recommend') || q.includes('plan')) {
    lines.push(
      lang === 'si'
        ? `\n**නිර්දේශිත Office ජාල සැලසුම:**\n1. Gateway Router / Firewall (Internet WAN)\n2. Core L3/Managed Switch (VLAN 10 Office, VLAN 20 Servers, VLAN 50 CCTV, VLAN 99 Mgmt)\n3. Dedicated PoE+ Switch (20–25% headroom) CCTV කැමරා සඳහා\n4. Dual-NIC NVR + formatted Surveillance HDDs (RAID 1/5)`
        : `\n**Recommended Integrated Design:**\n1. Edge Router / Firewall connecting ISP WAN\n2. Core Managed Switch segmenting VLAN 10 (Office), VLAN 20 (Servers/Printers), VLAN 50 (CCTV), VLAN 99 (Management)\n3. Dedicated PoE+ Switch (keep 20–25% watt headroom above night IR peak)\n4. NVR with formatted surveillance HDDs + locked UPS-backed rack`
    );
  }

  if (snapshot.findings.length > 0) {
    lines.push(
      lang === 'si'
        ? `\n**හඳුනාගත් ගැටළු සහ විසඳුම් (${snapshot.findings.length}):**`
        : `\n**Detected Problems & Recommendations (${snapshot.findings.length}):**`
    );
    snapshot.findings.slice(0, 6).forEach((f, idx) => {
      lines.push(
        `${idx + 1}. [${f.severity.toUpperCase()} / ${f.system.toUpperCase()}] **${f.detectedProblem}**\n   - ${lang === 'si' ? 'හේතුව' : 'Cause'}: ${f.possibleCauses[0]}\n   - ${lang === 'si' ? 'නිර්දේශය' : 'Fix'}: ${f.recommendations[0]}`
      );
    });
  } else if (net.devices.length > 0 || cctv.devices.length > 0) {
    lines.push(
      lang === 'si'
        ? '\n✅ සක්‍රිය උපාංගවල බරපතල දෝෂ කිසිවක් හමු නොවීය.'
        : '\n✅ No critical misconfigurations detected across the active simulator devices.'
    );
  }

  lines.push(
    lang === 'si'
      ? '\n*(Live Simulator State Engine මඟින් සෘජුවම පරීක්ෂා කරන ලදී — ව්‍යාජ ප්‍රතිඵල නොවේ.)*'
      : '\n*(Analyzed directly from active simulator state — no simulated placeholder findings.)*'
  );

  return lines.join('\n');
}
