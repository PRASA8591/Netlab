import type { TopologyState } from '../types/network';

export interface SecurityAuditFinding {
  id: string;
  severity: 'high' | 'medium' | 'low';
  deviceId: string;
  deviceName: string;
  issue: string;
  recommendation: string;
}

export interface SecurityAuditReport {
  securityScore: number;
  findings: SecurityAuditFinding[];
  checkedDevices: number;
}

export function runNetworkSecurityAudit(topology: TopologyState): SecurityAuditReport {
  const findings: SecurityAuditFinding[] = [];

  for (const d of topology.devices) {
    // 1. Open Wi-Fi / weak passphrase
    if (d.wirelessConfig?.enabled) {
      if (d.wirelessConfig.security === 'open') {
        findings.push({
          id: `sec_openwifi_${d.id}`,
          severity: 'high',
          deviceId: d.id,
          deviceName: d.name,
          issue: `Open (unencrypted) Wi-Fi SSID "${d.wirelessConfig.ssid}" allows unauthorized eavesdropping.`,
          recommendation: 'Switch wireless security mode to WPA2-PSK with a strong 12+ character passphrase.',
        });
      } else if ((d.wirelessConfig.passphrase || '').length < 10) {
        findings.push({
          id: `sec_weakpsk_${d.id}`,
          severity: 'medium',
          deviceId: d.id,
          deviceName: d.name,
          issue: `Short WPA2 passphrase on "${d.wirelessConfig.ssid}".`,
          recommendation: 'Use at least 12 characters mixing letters, digits, and symbols.',
        });
      }
    }

    // 2. Firewall with no ACLs configured
    if (d.type === 'firewall' && (!d.acls || d.acls.length === 0)) {
      findings.push({
        id: `sec_noacl_${d.id}`,
        severity: 'high',
        deviceId: d.id,
        deviceName: d.name,
        issue: `Firewall ${d.name} has zero inbound/outbound ACL rules configured.`,
        recommendation: 'Add explicit permit rules for required services and a default deny rule on Outside interface.',
      });
    }

    // 3. Default FTP credentials
    if (d.serverServices?.ftp.enabled) {
      const hasDefault = d.serverServices.ftp.users.some(
        (u) => u.username === 'admin' && u.password === 'netlab'
      );
      if (hasDefault) {
        findings.push({
          id: `sec_ftpdef_${d.id}`,
          severity: 'medium',
          deviceId: d.id,
          deviceName: d.name,
          issue: `FTP service on ${d.name} uses default lab credentials (admin / netlab).`,
          recommendation: 'Rotate the FTP password in Server Services before production deployment.',
        });
      }
    }

    // 4. Plain HTTP without HTTPS
    if (d.serverServices?.http.enabled && !d.serverServices.http.httpsEnabled) {
      findings.push({
        id: `sec_nohttps_${d.id}`,
        severity: 'medium',
        deviceId: d.id,
        deviceName: d.name,
        issue: `Web server ${d.name} serves HTTP (:80) without HTTPS/TLS (:443).`,
        recommendation: 'Enable HTTPS (TLS) in Server Services to protect traffic in transit.',
      });
    }

    // 5. Switch access ports without Port Security enabled
    if (d.type === 'switch-l2' || d.type === 'switch-l3') {
      const accessUp = d.interfaces.filter((i) => /^Fa0\/\d+$/i.test(i.name) && i.adminUp);
      const unsecured = accessUp.filter((i) => !i.portSecurity?.enabled);
      if (accessUp.length > 0 && unsecured.length === accessUp.length) {
        findings.push({
          id: `sec_portsec_${d.id}`,
          severity: 'low',
          deviceId: d.id,
          deviceName: d.name,
          issue: `None of ${accessUp.length} access ports on ${d.name} have Port Security enabled.`,
          recommendation: 'Enable Port Security (max MACs + restrict/shutdown) on edge ports in the Ports & PoE tab.',
        });
      }
    }
  }

  const penalty = findings.reduce(
    (sum, f) => sum + (f.severity === 'high' ? 18 : f.severity === 'medium' ? 10 : 4),
    0
  );

  return {
    securityScore: Math.max(0, 100 - penalty),
    findings,
    checkedDevices: topology.devices.length,
  };
}
