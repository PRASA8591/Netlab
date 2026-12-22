import React, { useMemo, useState } from 'react';
import {
  Building2,
  Camera,
  FileText,
  Network,
  Plus,
  Printer,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  calculateSubnetDetails,
  calculateVlsm,
  lookupMacVendor,
  type VlsmRequirement,
} from '../../engine/ipUtils';
import {
  buildRackLayout,
  calculateCableAttenuation,
  calculateCctvStorageAndBandwidth,
  generateBomAndCostEstimate,
  generateCableLabels,
} from '../../engine/proToolsEngine';
import type { LanguageCode } from '../../types/academy';
import type { CctvTopologyState } from '../../types/cctv';
import type { TopologyState } from '../../types/network';

interface ItToolsCenterViewProps {
  lang: LanguageCode;
  networkTopology: TopologyState | null;
  cctvTopology: CctvTopologyState | null;
  sourceLabel: string;
}

const COMMON_PORTS = [
  { port: 20, proto: 'TCP', service: 'FTP Data', desc: 'File Transfer Protocol data channel' },
  { port: 21, proto: 'TCP', service: 'FTP Control', desc: 'File Transfer Protocol commands' },
  { port: 22, proto: 'TCP', service: 'SSH / SFTP', desc: 'Encrypted remote shell & file transfer' },
  { port: 25, proto: 'TCP', service: 'SMTP', desc: 'Outgoing email relay' },
  { port: 53, proto: 'TCP/UDP', service: 'DNS', desc: 'Domain Name System resolution' },
  { port: 67, proto: 'UDP', service: 'DHCP Server', desc: 'Dynamic IP assignment' },
  { port: 80, proto: 'TCP', service: 'HTTP', desc: 'Unencrypted web traffic' },
  { port: 123, proto: 'UDP', service: 'NTP', desc: 'Clock synchronization' },
  { port: 161, proto: 'UDP', service: 'SNMP', desc: 'Network device monitoring' },
  { port: 443, proto: 'TCP', service: 'HTTPS', desc: 'TLS encrypted web traffic' },
  { port: 445, proto: 'TCP', service: 'SMB', desc: 'Windows file & printer sharing' },
  { port: 554, proto: 'TCP/UDP', service: 'RTSP', desc: 'IP CCTV live video streaming' },
  { port: 3389, proto: 'TCP', service: 'RDP', desc: 'Windows Remote Desktop' },
  { port: 9100, proto: 'TCP', service: 'RAW Print', desc: 'Direct network printer stream' },
];

function expandIpv6(raw: string): { valid: boolean; expanded?: string; note: string } {
  const input = raw.trim().toLowerCase();
  if (!input || !input.includes(':')) {
    return { valid: false, note: 'Enter an IPv6 address containing colons (e.g. 2001:db8::1).' };
  }
  const halves = input.split('::');
  if (halves.length > 2) {
    return { valid: false, note: 'Only one "::" zero-compression marker is valid.' };
  }
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - (left.length + right.length);
  if ((halves.length === 2 && missing < 0) || (halves.length === 1 && left.length !== 8)) {
    return { valid: false, note: 'IPv6 address must represent exactly 8 hextets.' };
  }
  const full =
    halves.length === 2 ? [...left, ...Array(missing).fill('0'), ...right] : left;
  if (!full.every((h) => /^[0-9a-f]{1,4}$/.test(h))) {
    return { valid: false, note: 'Each hextet must contain 1–4 hexadecimal digits.' };
  }
  const expanded = full.map((h) => h.padStart(4, '0')).join(':');
  const note = expanded.startsWith('fe80:')
    ? 'Link-Local Unicast (FE80::/10)'
    : expanded.startsWith('fc') || expanded.startsWith('fd')
    ? 'Unique Local Address (FC00::/7)'
    : expanded.startsWith('2001:0db8')
    ? 'Documentation Prefix (RFC 3849)'
    : expanded.startsWith('ff')
    ? 'Multicast Address (FF00::/8)'
    : expanded === '0000:0000:0000:0000:0000:0000:0000:0001'
    ? 'Loopback Address (::1)'
    : 'Global Unicast / Standard IPv6';
  return { valid: true, expanded, note };
}

export const ItToolsCenterView: React.FC<ItToolsCenterViewProps> = ({
  lang,
  networkTopology,
  cctvTopology,
  sourceLabel,
}) => {
  const [tab, setTab] = useState<'network' | 'cctv' | 'infra'>('network');
  const [printOpen, setPrintOpen] = useState(false);

  // Network Tools State
  const [subIp, setSubIp] = useState('192.168.10.25');
  const [subMask, setSubMask] = useState('/24');
  const [vlsmBase, setVlsmBase] = useState('192.168.50.0');
  const [vlsmMask, setVlsmMask] = useState('/24');
  const [vlsmReqs, setVlsmReqs] = useState<VlsmRequirement[]>([
    { name: 'Staff LAN', hostsNeeded: 50 },
    { name: 'CCTV VLAN', hostsNeeded: 20 },
    { name: 'Management', hostsNeeded: 10 },
  ]);
  const [ipv6Input, setIpv6Input] = useState('2001:db8:85a3::8a2e:370:7334');
  const [macInput, setMacInput] = useState('F0:9F:C2:12:34:56');
  const [portQuery, setPortQuery] = useState('');
  const [bwSizeMb, setBwSizeMb] = useState(1000);
  const [bwSpeedMbps, setBwSpeedMbps] = useState(100);

  // CCTV Tools State
  const [camCount, setCamCount] = useState(8);
  const [camRes, setCamRes] = useState<'720p' | '1080p' | '4MP' | '4K'>('4MP');
  const [camFps, setCamFps] = useState<15 | 25 | 30>(25);
  const [camCodec, setCamCodec] = useState<'H.264' | 'H.265'>('H.265');
  const [retentionDays, setRetentionDays] = useState(30);
  const [motionPct, setMotionPct] = useState(100);
  const [raidMode, setRaidMode] = useState<'single' | 'raid1' | 'raid5'>('single');
  const [wattsPerCam, setWattsPerCam] = useState(12);
  const [poeBudgetW, setPoeBudgetW] = useState(120);
  const [fovAngle, setFovAngle] = useState(90);
  const [fovRangeM, setFovRangeM] = useState(18);

  // Infrastructure Tools State
  const [cableType, setCableType] = useState<
    'cat5e' | 'cat6' | 'cat6a' | 'fiber-om3' | 'fiber-os2' | 'rg59' | 'rg6'
  >('cat6');
  const [cableRunM, setCableRunM] = useState(65);
  const [cableDropCount, setCableDropCount] = useState(12);

  const subnetResult = useMemo(() => {
    try {
      return { ok: true as const, data: calculateSubnetDetails(subIp, subMask) };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  }, [subIp, subMask]);

  const vlsmResult = useMemo(() => {
    try {
      return { ok: true as const, rows: calculateVlsm(vlsmBase, vlsmMask, vlsmReqs) };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  }, [vlsmBase, vlsmMask, vlsmReqs]);

  const ipv6Result = useMemo(() => expandIpv6(ipv6Input), [ipv6Input]);

  const macResult = useMemo(() => {
    try {
      return { ok: true as const, data: lookupMacVendor(macInput) };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  }, [macInput]);

  const filteredPorts = useMemo(
    () =>
      COMMON_PORTS.filter(
        (p) =>
          !portQuery.trim() ||
          String(p.port).includes(portQuery) ||
          p.service.toLowerCase().includes(portQuery.toLowerCase()) ||
          p.desc.toLowerCase().includes(portQuery.toLowerCase())
      ),
    [portQuery]
  );

  const cctvCalc = useMemo(
    () =>
      calculateCctvStorageAndBandwidth({
        cameraCount: camCount,
        resolution: camRes,
        fps: camFps,
        codec: camCodec,
        retentionDays,
        motionPercent: motionPct,
        raidMode,
      }),
    [camCount, camRes, camFps, camCodec, retentionDays, motionPct, raidMode]
  );

  const attenuation = useMemo(
    () => calculateCableAttenuation(cableType, cableRunM),
    [cableType, cableRunM]
  );

  const bom = useMemo(
    () => generateBomAndCostEstimate(networkTopology, cctvTopology),
    [networkTopology, cctvTopology]
  );
  const rackSlots = useMemo(
    () => buildRackLayout(networkTopology, cctvTopology),
    [networkTopology, cctvTopology]
  );
  const cableLabels = useMemo(
    () => generateCableLabels(networkTopology, cctvTopology),
    [networkTopology, cctvTopology]
  );

  const ipamRows = useMemo(() => {
    const rows: Array<{ device: string; iface: string; ip: string; mask: string; vlan: string; source: string }> = [];
    (networkTopology?.devices || []).forEach((d) => {
      d.interfaces.forEach((iface) => {
        if (iface.ipAddress) {
          rows.push({
            device: d.name,
            iface: iface.name,
            ip: iface.ipAddress,
            mask: iface.subnetMask || '255.255.255.0',
            vlan: iface.accessVlan ? `VLAN ${iface.accessVlan}` : 'Default',
            source: 'Network',
          });
        }
      });
    });
    (cctvTopology?.devices || []).forEach((d) => {
      if (d.cameraConfig?.signalType === 'ip' && d.cameraConfig.ipAddress) {
        rows.push({
          device: d.name,
          iface: 'LAN/PoE',
          ip: d.cameraConfig.ipAddress,
          mask: d.cameraConfig.subnetMask || '255.255.255.0',
          vlan: 'CCTV',
          source: 'CCTV',
        });
      }
      if (d.recorderConfig?.ipAddress) {
        rows.push({
          device: d.name,
          iface: 'Mgmt',
          ip: d.recorderConfig.ipAddress,
          mask: d.recorderConfig.subnetMask || '255.255.255.0',
          vlan: 'CCTV',
          source: 'CCTV',
        });
      }
    });
    return rows;
  }, [networkTopology, cctvTopology]);

  const transferSeconds = bwSpeedMbps > 0 ? (bwSizeMb * 8) / bwSpeedMbps : 0;
  const totalPoeWatts = camCount * wattsPerCam;
  const poeHeadroom = poeBudgetW - totalPoeWatts;
  const fovHalfRad = ((fovAngle / 2) * Math.PI) / 180;
  const coverageWidthM = Number((2 * fovRangeM * Math.tan(Math.min(fovHalfRad, 1.3))).toFixed(1));
  const totalCableMetersWithSlack = Math.ceil(cableRunM * cableDropCount * 1.2);
  const drumsNeeded = Math.ceil(totalCableMetersWithSlack / 305);

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--nl-bg-app)] text-[var(--nl-text-primary)] p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-[var(--nl-border)] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Wrench className="w-6 h-6 text-sky-500" />
              <h1 className="text-xl sm:text-2xl font-display font-semibold">
                {lang === 'si' ? 'වෘත්තීය IT මෙවලම් මධ්‍යස්ථානය' : 'Professional IT Tools Center'}
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[var(--nl-text-muted)] mt-1">
              {lang === 'si'
                ? `Subnet, VLSM, CCTV Storage, PoE, Rack සහ IPAM මෙවලම් · මූලාශ්‍රය: ${sourceLabel}`
                : `Unified calculators & infrastructure documentation hub · Active topology source: ${sourceLabel}`}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setPrintOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-sky-500 text-xs font-semibold transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              {lang === 'si' ? 'PDF වාර්තාව මුද්‍රණය' : 'Printable PDF Report'}
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: 'network', label: lang === 'si' ? 'Network මෙවලම්' : 'Network Tools', icon: Network },
              { id: 'cctv', label: lang === 'si' ? 'CCTV මෙවලම්' : 'CCTV Tools', icon: Camera },
              {
                id: 'infra',
                label: lang === 'si' ? 'යටිතල පහසුකම් & වාර්තා' : 'Infrastructure Tools',
                icon: Building2,
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold border whitespace-nowrap transition-colors ${
                  tab === t.id
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-[var(--nl-bg-surface)] text-[var(--nl-text-secondary)] border-[var(--nl-border)] hover:border-sky-500'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* NETWORK TOOLS */}
        {tab === 'network' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Subnet & CIDR */}
            <section className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-3">
              <h2 className="text-sm font-semibold">IPv4 Subnet &amp; CIDR Calculator</h2>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="space-y-1">
                  <span className="text-[var(--nl-text-muted)]">IPv4 Address</span>
                  <input
                    value={subIp}
                    onChange={(e) => setSubIp(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--nl-text-muted)]">CIDR or Mask</span>
                  <input
                    value={subMask}
                    onChange={(e) => setSubMask(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] font-mono"
                  />
                </label>
              </div>
              {subnetResult.ok ? (
                <div className="grid grid-cols-2 gap-2 text-xs rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] p-3 font-mono">
                  <div>
                    <span className="text-[var(--nl-text-muted)] block font-sans">Network</span>
                    {subnetResult.data.networkAddress}/{subnetResult.data.cidr}
                  </div>
                  <div>
                    <span className="text-[var(--nl-text-muted)] block font-sans">Broadcast</span>
                    {subnetResult.data.broadcastAddress}
                  </div>
                  <div>
                    <span className="text-[var(--nl-text-muted)] block font-sans">Usable Range</span>
                    {subnetResult.data.firstUsableHost} – {subnetResult.data.lastUsableHost}
                  </div>
                  <div>
                    <span className="text-[var(--nl-text-muted)] block font-sans">Usable Hosts</span>
                    {subnetResult.data.usableHosts.toLocaleString()} ({subnetResult.data.ipClass})
                  </div>
                  <div>
                    <span className="text-[var(--nl-text-muted)] block font-sans">Subnet Mask</span>
                    {subnetResult.data.mask}
                  </div>
                  <div>
                    <span className="text-[var(--nl-text-muted)] block font-sans">Wildcard</span>
                    {subnetResult.data.wildcardMask}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-rose-500">{subnetResult.error}</p>
              )}
            </section>

            {/* VLSM Calculator */}
            <section className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">VLSM Planner</h2>
                <button
                  type="button"
                  onClick={() =>
                    setVlsmReqs((prev) => [...prev, { name: `Dept ${prev.length + 1}`, hostsNeeded: 12 }])
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded border border-[var(--nl-border)] hover:border-sky-500"
                >
                  <Plus className="w-3 h-3" /> Add Subnet
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <input
                  value={vlsmBase}
                  onChange={(e) => setVlsmBase(e.target.value)}
                  className="px-2.5 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] font-mono"
                  placeholder="Base Network"
                />
                <input
                  value={vlsmMask}
                  onChange={(e) => setVlsmMask(e.target.value)}
                  className="px-2.5 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] font-mono"
                  placeholder="/24"
                />
              </div>
              <div className="space-y-1.5 text-xs">
                {vlsmReqs.map((r, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      value={r.name}
                      onChange={(e) =>
                        setVlsmReqs((prev) =>
                          prev.map((x, idx) => (idx === i ? { ...x, name: e.target.value } : x))
                        )
                      }
                      className="flex-1 px-2 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                    />
                    <input
                      type="number"
                      min={1}
                      value={r.hostsNeeded}
                      onChange={(e) =>
                        setVlsmReqs((prev) =>
                          prev.map((x, idx) =>
                            idx === i ? { ...x, hostsNeeded: Math.max(1, Number(e.target.value)) } : x
                          )
                        )
                      }
                      className="w-20 px-2 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setVlsmReqs((prev) => prev.filter((_, idx) => idx !== i))}
                      className="p-1 text-rose-500 hover:bg-rose-500/10 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              {vlsmResult.ok ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] font-mono">
                    <thead className="text-[var(--nl-text-muted)] border-b border-[var(--nl-border)]">
                      <tr>
                        <th className="text-left py-1">Name</th>
                        <th className="text-left py-1">Network</th>
                        <th className="text-left py-1">Hosts</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vlsmResult.rows.map((row) => (
                        <tr key={row.name + row.networkAddress} className="border-b border-[var(--nl-border)]/50">
                          <td className="py-1 font-sans">{row.name}</td>
                          <td className="py-1">
                            {row.networkAddress}/{row.cidr}
                          </td>
                          <td className="py-1">{row.allocatedHosts}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-rose-500">{vlsmResult.error}</p>
              )}
            </section>

            {/* IPv6 + MAC OUI */}
            <section className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-4">
              <div className="space-y-2">
                <h2 className="text-sm font-semibold">IPv6 Validator &amp; Expander</h2>
                <input
                  value={ipv6Input}
                  onChange={(e) => setIpv6Input(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] font-mono text-xs"
                />
                <div
                  className={`p-2.5 rounded border text-xs ${
                    ipv6Result.valid
                      ? 'border-emerald-500/30 bg-emerald-500/10'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-500'
                  }`}
                >
                  {ipv6Result.valid ? (
                    <>
                      <div className="font-mono break-all">{ipv6Result.expanded}</div>
                      <div className="text-[11px] text-[var(--nl-text-muted)] mt-1">
                        {ipv6Result.note}
                      </div>
                    </>
                  ) : (
                    ipv6Result.note
                  )}
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-[var(--nl-border)]">
                <h2 className="text-sm font-semibold">MAC Address / OUI Lookup</h2>
                <input
                  value={macInput}
                  onChange={(e) => setMacInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] font-mono text-xs"
                />
                {macResult.ok ? (
                  <div className="text-xs rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] p-2.5 space-y-0.5">
                    <div>
                      <span className="text-[var(--nl-text-muted)]">Vendor:</span>{' '}
                      <strong>{macResult.data.vendor}</strong>
                    </div>
                    <div className="font-mono">
                      OUI: {macResult.data.oui} · {macResult.data.unicastType}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-rose-500">{macResult.error}</p>
                )}
              </div>
            </section>

            {/* Bandwidth & Ports */}
            <section className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-4">
              <div className="space-y-2">
                <h2 className="text-sm font-semibold">Bandwidth / Transfer Time Calculator</h2>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-[var(--nl-text-muted)]">File Size (MB)</span>
                    <input
                      type="number"
                      min={1}
                      value={bwSizeMb}
                      onChange={(e) => setBwSizeMb(Math.max(1, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[var(--nl-text-muted)]">Link Speed (Mbps)</span>
                    <input
                      type="number"
                      min={1}
                      value={bwSpeedMbps}
                      onChange={(e) => setBwSpeedMbps(Math.max(1, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--nl-text-muted)]/30 bg-[var(--nl-bg-app)] font-mono"
                    />
                  </label>
                </div>
                <div className="text-xs rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] p-2.5">
                  Theoretical transfer time:{' '}
                  <strong>
                    {transferSeconds >= 60
                      ? `${Math.floor(transferSeconds / 60)}m ${Math.round(transferSeconds % 60)}s`
                      : `${transferSeconds.toFixed(1)} sec`}
                  </strong>{' '}
                  <span className="text-[var(--nl-text-muted)]">(before protocol overhead)</span>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-[var(--nl-border)]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">TCP/UDP Port Reference</h2>
                  <input
                    value={portQuery}
                    onChange={(e) => setPortQuery(e.target.value)}
                    placeholder="Filter port..."
                    className="px-2 py-1 text-xs rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] w-32"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto">
                  <table className="w-full text-[11px]">
                    <tbody>
                      {filteredPorts.map((p) => (
                        <tr key={p.port} className="border-b border-[var(--nl-border)]/50">
                          <td className="py-1 font-mono font-semibold w-12">{p.port}</td>
                          <td className="py-1 text-sky-500 w-16">{p.proto}</td>
                          <td className="py-1 font-medium">{p.service}</td>
                          <td className="py-1 text-[var(--nl-text-muted)] hidden sm:table-cell">
                            {p.desc}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* CCTV TOOLS */}
        {tab === 'cctv' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-3">
              <h2 className="text-sm font-semibold">CCTV Storage, Duration &amp; HDD Planner</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <label className="space-y-1">
                  <span className="text-[var(--nl-text-muted)]">Cameras</span>
                  <input
                    type="number"
                    min={1}
                    max={128}
                    value={camCount}
                    onChange={(e) => setCamCount(Math.max(1, Number(e.target.value)))}
                    className="w-full px-2 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--nl-text-muted)]">Resolution</span>
                  <select
                    value={camRes}
                    onChange={(e) => setCamRes(e.target.value as typeof camRes)}
                    className="w-full px-2 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                  >
                    <option value="720p">720p</option>
                    <option value="1080p">1080p</option>
                    <option value="4MP">4MP</option>
                    <option value="4K">4K</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--nl-text-muted)]">Codec</span>
                  <select
                    value={camCodec}
                    onChange={(e) => setCamCodec(e.target.value as typeof camCodec)}
                    className="w-full px-2 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                  >
                    <option value="H.265">H.265</option>
                    <option value="H.264">H.264</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--nl-text-muted)]">FPS</span>
                  <select
                    value={camFps}
                    onChange={(e) => setCamFps(Number(e.target.value) as typeof camFps)}
                    className="w-full px-2 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                  >
                    <option value={15}>15 fps</option>
                    <option value={25}>25 fps</option>
                    <option value={30}>30 fps</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--nl-text-muted)]">Retention (Days)</span>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={retentionDays}
                    onChange={(e) => setRetentionDays(Math.max(1, Number(e.target.value)))}
                    className="w-full px-2 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--nl-text-muted)]">RAID Mode</span>
                  <select
                    value={raidMode}
                    onChange={(e) => setRaidMode(e.target.value as typeof raidMode)}
                    className="w-full px-2 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                  >
                    <option value="single">Single Disk</option>
                    <option value="raid1">RAID 1 (Mirror)</option>
                    <option value="raid5">RAID 5 (Parity)</option>
                  </select>
                </label>
              </div>
              <label className="block text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[var(--nl-text-muted)]">Recording Duty Cycle (Motion %)</span>
                  <span className="font-mono">{motionPct}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={motionPct}
                  onChange={(e) => setMotionPct(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] p-3 font-mono">
                <div>
                  <span className="font-sans text-[var(--nl-text-muted)] block">Per Camera</span>
                  {cctvCalc.perCameraMbps} Mbps
                </div>
                <div>
                  <span className="font-sans text-[var(--nl-text-muted)] block">Total Bitrate</span>
                  {cctvCalc.totalBandwidthMbps} Mbps
                </div>
                <div>
                  <span className="font-sans text-[var(--nl-text-muted)] block">Daily Storage</span>
                  {cctvCalc.dailyGb} GB
                </div>
                <div>
                  <span className="font-sans text-[var(--nl-text-muted)] block">Usable Needed</span>
                  {cctvCalc.usableTbRequired} TB
                </div>
                <div>
                  <span className="font-sans text-[var(--nl-text-muted)] block">Raw Recommended</span>
                  {cctvCalc.rawTbRecommended} TB
                </div>
                <div>
                  <span className="font-sans text-[var(--nl-text-muted)] block">4TB HDD Days</span>
                  {cctvCalc.estimatedDaysOn4Tb} days
                </div>
              </div>
            </section>

            {/* PoE Power & Camera Coverage */}
            <section className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-4">
              <div className="space-y-2">
                <h2 className="text-sm font-semibold">PoE Power Budget Calculator</h2>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-[var(--nl-text-muted)]">Avg Watts / Camera</span>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={wattsPerCam}
                      onChange={(e) => setWattsPerCam(Math.max(1, Number(e.target.value)))}
                      className="w-full px-2 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[var(--nl-text-muted)]">Switch PoE Budget (W)</span>
                    <input
                      type="number"
                      min={15}
                      max={1000}
                      value={poeBudgetW}
                      onChange={(e) => setPoeBudgetW(Math.max(15, Number(e.target.value)))}
                      className="w-full px-2 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                    />
                  </label>
                </div>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span>
                      Load: <strong>{totalPoeWatts} W</strong> / {poeBudgetW} W
                    </span>
                    <span className={poeHeadroom >= 0 ? 'text-emerald-500 font-semibold' : 'text-rose-500 font-semibold'}>
                      {poeHeadroom >= 0 ? `${poeHeadroom} W headroom` : `${Math.abs(poeHeadroom)} W OVERLOAD`}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[var(--nl-bg-app)] overflow-hidden border border-[var(--nl-border)]">
                    <div
                      className={`h-full ${poeHeadroom < 0 ? 'bg-rose-500' : totalPoeWatts / poeBudgetW > 0.8 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                      style={{ width: `${Math.min(100, (totalPoeWatts / Math.max(1, poeBudgetW)) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-[var(--nl-border)]">
                <h2 className="text-sm font-semibold">Camera Coverage Estimator</h2>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-[var(--nl-text-muted)]">Horizontal FOV (°)</span>
                    <input
                      type="number"
                      min={20}
                      max={140}
                      value={fovAngle}
                      onChange={(e) => setFovAngle(Math.max(20, Math.min(140, Number(e.target.value))))}
                      className="w-full px-2 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[var(--nl-text-muted)]">Target Distance (m)</span>
                    <input
                      type="number"
                      min={2}
                      max={100}
                      value={fovRangeM}
                      onChange={(e) => setFovRangeM(Math.max(2, Number(e.target.value)))}
                      className="w-full px-2 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                    />
                  </label>
                </div>
                <div className="text-xs rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] p-2.5">
                  Approximate horizontal scene width at {fovRangeM}m: <strong>{coverageWidthM} meters</strong>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* INFRASTRUCTURE TOOLS */}
        {tab === 'infra' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Cable Length & Attenuation */}
            <section className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-3">
              <h2 className="text-sm font-semibold">Cable Length &amp; Drum Estimator</h2>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <label className="space-y-1">
                  <span className="text-[var(--nl-text-muted)]">Cable Type</span>
                  <select
                    value={cableType}
                    onChange={(e) => setCableType(e.target.value as typeof cableType)}
                    className="w-full px-2 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                  >
                    <option value="cat5e">Cat5e</option>
                    <option value="cat6">Cat6</option>
                    <option value="cat6a">Cat6A</option>
                    <option value="fiber-om3">Fiber OM3</option>
                    <option value="fiber-os2">Fiber OS2</option>
                    <option value="rg59">RG59 Coax</option>
                    <option value="rg6">RG6 Coax</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--nl-text-muted)]">Avg Run (m)</span>
                  <input
                    type="number"
                    min={1}
                    value={cableRunM}
                    onChange={(e) => setCableRunM(Math.max(1, Number(e.target.value)))}
                    className="w-full px-2 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[var(--nl-text-muted)]">Drops</span>
                  <input
                    type="number"
                    min={1}
                    value={cableDropCount}
                    onChange={(e) => setCableDropCount(Math.max(1, Number(e.target.value)))}
                    className="w-full px-2 py-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]"
                  />
                </label>
              </div>
              <div
                className={`p-3 rounded-lg border text-xs space-y-1 ${
                  attenuation.withinSpec
                    ? 'border-emerald-500/30 bg-emerald-500/10'
                    : 'border-rose-500/30 bg-rose-500/10'
                }`}
              >
                <div>{attenuation.recommendedAction}</div>
                <div className="font-mono text-[11px] text-[var(--nl-text-secondary)]">
                  PoE Voltage Drop Est: {attenuation.poeVoltageDropPct}% · Total w/ 20% slack:{' '}
                  <strong>{totalCableMetersWithSlack} m</strong> ({drumsNeeded} × 305m box)
                </div>
              </div>
            </section>

            {/* Rack Layout */}
            <section className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-3">
              <h2 className="text-sm font-semibold">19&quot; Rack Layout Elevation ({rackSlots.reduce((s, r) => s + r.heightU, 0)}U used)</h2>
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {rackSlots.length > 0 ? (
                  rackSlots.map((slot) => (
                    <div
                      key={slot.unit + slot.label}
                      className="flex items-center justify-between px-3 py-2 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-xs font-mono"
                    >
                      <span className="text-sky-500 font-bold">
                        U{String(slot.unit).padStart(2, '0')} ({slot.heightU}U)
                      </span>
                      <span className="font-sans truncate mx-2">{slot.label}</span>
                      <span className="text-[var(--nl-text-muted)] uppercase text-[10px]">
                        {slot.deviceType}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[var(--nl-text-muted)]">
                    No rack-mountable devices in current topology.
                  </p>
                )}
              </div>
            </section>

            {/* IPAM Table */}
            <section className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-3">
              <h2 className="text-sm font-semibold">Live IPAM Table ({ipamRows.length} addresses)</h2>
              <div className="max-h-60 overflow-y-auto overflow-x-auto">
                <table className="w-full text-[11px] font-mono">
                  <thead className="text-[var(--nl-text-muted)] border-b border-[var(--nl-border)]">
                    <tr>
                      <th className="text-left py-1">Device</th>
                      <th className="text-left py-1">IP Address</th>
                      <th className="text-left py-1">Zone</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ipamRows.map((row, idx) => (
                      <tr key={idx} className="border-b border-[var(--nl-border)]/50">
                        <td className="py-1 font-sans">{row.device}</td>
                        <td className="py-1">{row.ip}</td>
                        <td className="py-1">{row.vlan}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Equipment Inventory & BOM */}
            <section className="rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Equipment Inventory &amp; Estimate</h2>
                <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  Est. ${bom.totalUsd.toLocaleString()}
                </span>
              </div>
              <div className="max-h-60 overflow-y-auto overflow-x-auto">
                <table className="w-full text-[11px]">
                  <thead className="text-[var(--nl-text-muted)] border-b border-[var(--nl-border)]">
                    <tr>
                      <th className="text-left py-1">Item</th>
                      <th className="text-right py-1">Qty</th>
                      <th className="text-right py-1">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bom.items.map((item) => (
                      <tr key={item.sku} className="border-b border-[var(--nl-border)]/50">
                        <td className="py-1">{item.item}</td>
                        <td className="py-1 text-right font-mono">{item.qty}</td>
                        <td className="py-1 text-right font-mono">${item.subtotalUsd.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Printable Report Overlay */}
      {printOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-xl shadow-2xl max-w-4xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3 print:hidden">
              <div className="flex items-center gap-2 font-semibold">
                <FileText className="w-5 h-5 text-sky-600" />
                PrasaTek NetLab — IT Tools Documentation Report
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPrintOpen(false)}
                  className="p-1.5 rounded hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <h2 className="text-lg font-bold">PrasaTek NetLab — Infrastructure &amp; Cable Report</h2>
                <p className="text-slate-600">
                  Source Topology: {sourceLabel} · Generated: {new Date().toLocaleString()}
                </p>
              </div>

              <div>
                <h3 className="font-bold border-b pb-1 mb-2">IPAM Allocation ({ipamRows.length} entries)</h3>
                <table className="w-full text-[11px] font-mono">
                  <thead>
                    <tr className="text-left border-b">
                      <th className="py-1">Device</th>
                      <th className="py-1">Interface</th>
                      <th className="py-1">IP Address</th>
                      <th className="py-1">Mask</th>
                      <th className="py-1">Zone</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ipamRows.map((r, i) => (
                      <tr key={i} className="border-b border-slate-200">
                        <td className="py-1 font-sans">{r.device}</td>
                        <td className="py-1">{r.iface}</td>
                        <td className="py-1">{r.ip}</td>
                        <td className="py-1">{r.mask}</td>
                        <td className="py-1">{r.vlan}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <h3 className="font-bold border-b pb-1 mb-2">Cable Labels ({cableLabels.length})</h3>
                <table className="w-full text-[11px] font-mono">
                  <thead>
                    <tr className="text-left border-b">
                      <th className="py-1">ID</th>
                      <th className="py-1">Source</th>
                      <th className="py-1">Destination</th>
                      <th className="py-1">Cable</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cableLabels.slice(0, 40).map((c) => (
                      <tr key={c.labelId} className="border-b border-slate-200">
                        <td className="py-1 font-bold">{c.labelId}</td>
                        <td className="py-1">{c.source}</td>
                        <td className="py-1">{c.target}</td>
                        <td className="py-1">{c.cable}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-between pt-2 border-t font-semibold">
                <span>Estimated Hardware Total (Reference USD)</span>
                <span>${bom.totalUsd.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
