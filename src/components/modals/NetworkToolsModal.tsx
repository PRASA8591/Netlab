import React, { useMemo, useState } from 'react';
import {
  X,
  Calculator,
  Network,
  FileText,
  Download,
  Play,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  Plus,
  Trash2,
  Search,
} from 'lucide-react';
import { ALL_LESSONS } from '../../data/curriculum';
import {
  calculateSubnetDetails,
  calculateVlsm,
  isValidIPv4,
  lookupMacVendor,
  type VlsmRequirement,
} from '../../engine/ipUtils';
import { computeAllRoutingTables } from '../../engine/routingEngine';
import {
  analyzeTopology,
  generateNetworkDocumentation,
  runConnectivityMatrixCheck,
  type ConnectivityMatrixRow,
} from '../../engine/topologyAnalyzer';
import type { LanguageCode } from '../../types/academy';
import type { NetLabProject } from '../../types/network';

interface NetworkToolsModalProps {
  isOpen: boolean;
  project: NetLabProject | null;
  lang?: LanguageCode;
  onClose: () => void;
}

type ToolTab =
  | 'subnet'
  | 'vlsm'
  | 'dhcp'
  | 'converter'
  | 'planner'
  | 'protocols'
  | 'glossary'
  | 'mac'
  | 'analyzer'
  | 'docs';

const PROTOCOL_REFERENCE = [
  { name: 'FTP (Data / Ctrl)', transport: 'TCP', port: '20, 21', purposeEn: 'Unencrypted file transfer', purposeSi: 'සාමාන්‍ය ගොනු හුවමාරුව' },
  { name: 'SSH / SFTP', transport: 'TCP', port: '22', purposeEn: 'Encrypted remote CLI & file transfer', purposeSi: 'ආරක්ෂිත දුරස්ථ CLI සහ ගොනු' },
  { name: 'Telnet', transport: 'TCP', port: '23', purposeEn: 'Legacy plaintext remote CLI (Insecure)', purposeSi: 'පැරණි අනාරක්ෂිත දුරස්ථ CLI' },
  { name: 'SMTP', transport: 'TCP', port: '25 / 587', purposeEn: 'Outgoing email transmission', purposeSi: 'ඊමේල් පණිවිඩ යැවීම' },
  { name: 'DNS', transport: 'UDP / TCP', port: '53', purposeEn: 'Domain name to IP resolution', purposeSi: 'Domain නාම IP බවට හැරවීම' },
  { name: 'DHCP', transport: 'UDP', port: '67, 68', purposeEn: 'Dynamic IPv4 host configuration', purposeSi: 'ස්වයංක්‍රීය IP ලබාදීම (DORA)' },
  { name: 'TFTP', transport: 'UDP', port: '69', purposeEn: 'Lightweight LAN firmware/PXE transfer', purposeSi: 'සරල LAN ගොනු මාරුව' },
  { name: 'HTTP', transport: 'TCP', port: '80', purposeEn: 'Unencrypted web traffic', purposeSi: 'සාමාන්‍ය වෙබ් සන්නිවේදනය' },
  { name: 'POP3', transport: 'TCP', port: '110 / 995', purposeEn: 'Download mailbox messages', purposeSi: 'ඊමේල් බාගත කිරීම' },
  { name: 'NTP', transport: 'UDP', port: '123', purposeEn: 'Network clock synchronization', purposeSi: 'ඔරලෝසු වේලාව සමමුහුර්ත කිරීම' },
  { name: 'IMAP', transport: 'TCP', port: '143 / 993', purposeEn: 'Multi-device synced mailbox access', purposeSi: 'බහු-උපාංග ඊමේල් සමමුහුර්ත කිරීම' },
  { name: 'SNMP', transport: 'UDP', port: '161, 162', purposeEn: 'Device telemetry polling & traps', purposeSi: 'ජාල උපාංග නිරීක්ෂණය' },
  { name: 'HTTPS', transport: 'TCP', port: '443', purposeEn: 'TLS-encrypted web traffic', purposeSi: 'TLS ආරක්ෂිත වෙබ් සන්නිවේදනය' },
  { name: 'Syslog', transport: 'UDP', port: '514', purposeEn: 'Centralized event logging', purposeSi: 'මධ්‍යම දෝෂ හා සිදුවීම් ලොග්' },
  { name: 'RDP', transport: 'TCP', port: '3389', purposeEn: 'Remote Desktop Protocol', purposeSi: 'දුරස්ථ පරිගණක තිර පාලනය' },
];

export const NetworkToolsModal: React.FC<NetworkToolsModalProps> = ({
  isOpen,
  project,
  lang = 'en',
  onClose,
}) => {
  const [tab, setTab] = useState<ToolTab>('subnet');

  // Subnet calculator state
  const [subIp, setSubIp] = useState('192.168.10.42');
  const [subMask, setSubMask] = useState('255.255.255.0');

  // VLSM state
  const [vlsmBase, setVlsmBase] = useState('192.168.0.0');
  const [vlsmMask, setVlsmMask] = useState('/22');
  const [vlsmReqs, setVlsmReqs] = useState<VlsmRequirement[]>([
    { name: 'Engineering LAN', hostsNeeded: 120 },
    { name: 'Sales & Support', hostsNeeded: 50 },
    { name: 'Server DMZ', hostsNeeded: 24 },
    { name: 'WAN P2P Link', hostsNeeded: 2 },
  ]);

  // DHCP Pool calculator state
  const [dhcpNet, setDhcpNet] = useState('10.10.0.0');
  const [dhcpMask, setDhcpMask] = useState('255.255.255.0');
  const [dhcpReserved, setDhcpReserved] = useState(20);

  // Number Converter state (Binary / Decimal / Hex / IPv4 Binary)
  const [convDecimal, setConvDecimal] = useState('192');
  const [convIp, setConvIp] = useState('192.168.10.25');

  // IP Address Planner state
  const [plannerBase, setPlannerBase] = useState('10.20.0.0');
  const [plannerBaseMask, setPlannerBaseMask] = useState('/21');
  const [plannerVlans, setPlannerVlans] = useState([
    { vlan: 10, name: 'Management', hosts: 28 },
    { vlan: 20, name: 'Workstations', hosts: 240 },
    { vlan: 30, name: 'Voice IP Phones', hosts: 110 },
    { vlan: 99, name: 'Guest Wi-Fi', hosts: 60 },
  ]);

  // Glossary Search state
  const [glossaryQuery, setGlossaryQuery] = useState('');

  // MAC Lookup state
  const [macInput, setMacInput] = useState('00:1A:2B:4F:8C:10');

  // Connectivity Matrix state
  const [matrixRows, setMatrixRows] = useState<ConnectivityMatrixRow[] | null>(null);

  const subnetResult = useMemo(() => {
    try {
      return { data: calculateSubnetDetails(subIp, subMask), error: null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Invalid input' };
    }
  }, [subIp, subMask]);

  const vlsmResult = useMemo(() => {
    try {
      return { data: calculateVlsm(vlsmBase, vlsmMask, vlsmReqs), error: null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'VLSM error' };
    }
  }, [vlsmBase, vlsmMask, vlsmReqs]);

  const plannerResult = useMemo(() => {
    try {
      const reqs: VlsmRequirement[] = plannerVlans.map((v) => ({
        name: `VLAN ${v.vlan} (${v.name})`,
        hostsNeeded: v.hosts,
      }));
      return { data: calculateVlsm(plannerBase, plannerBaseMask, reqs), error: null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Planner error' };
    }
  }, [plannerBase, plannerBaseMask, plannerVlans]);

  const dhcpPoolResult = useMemo(() => {
    try {
      const det = calculateSubnetDetails(dhcpNet, dhcpMask);
      const poolSize = Math.max(0, det.usableHosts - dhcpReserved);
      return { data: { ...det, poolSize }, error: null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Invalid DHCP network' };
    }
  }, [dhcpNet, dhcpMask, dhcpReserved]);

  const glossaryItems = useMemo(() => {
    const map = new Map<string, { term: string; en: string; si: string; lessonTitle: string }>();
    for (const lesson of ALL_LESSONS) {
      for (const kt of lesson.keyTerms) {
        if (!map.has(kt.term.toLowerCase())) {
          map.set(kt.term.toLowerCase(), {
            term: kt.term,
            en: kt.definition.en,
            si: kt.definition.si,
            lessonTitle: lang === 'si' ? lesson.title.si : lesson.title.en,
          });
        }
      }
    }
    const all = Array.from(map.values()).sort((a, b) => a.term.localeCompare(b.term));
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (g) =>
        g.term.toLowerCase().includes(q) ||
        g.en.toLowerCase().includes(q) ||
        g.si.toLowerCase().includes(q)
    );
  }, [glossaryQuery, lang]);

  const macResult = useMemo(() => {
    try {
      return { data: lookupMacVendor(macInput), error: null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Invalid MAC' };
    }
  }, [macInput]);

  const issues = useMemo(() => {
    if (!project) return [];
    return analyzeTopology(project.topology.devices, project.topology.connections);
  }, [project]);

  const routingTables = useMemo(() => {
    if (!project) return new Map();
    return computeAllRoutingTables(project.topology.devices, project.topology.connections);
  }, [project]);

  const docsMarkdown = useMemo(() => {
    if (!project) return '';
    return generateNetworkDocumentation(project);
  }, [project]);

  if (!isOpen) return null;

  const downloadDocs = () => {
    if (!docsMarkdown) return;
    const blob = new Blob([docsMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(project?.name || 'netlab').toLowerCase().replace(/\s+/g, '-')}-docs.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const parsedDec = Math.max(0, Math.min(255, Number.parseInt(convDecimal || '0', 10) || 0));
  const convIpOctets = isValidIPv4(convIp)
    ? convIp.split('.').map((o) => Number.parseInt(o, 10))
    : null;

  const tabs: Array<{ id: ToolTab; label: string }> = [
    { id: 'subnet', label: 'Subnet & CIDR' },
    { id: 'vlsm', label: 'VLSM' },
    { id: 'planner', label: 'IP Planner' },
    { id: 'converter', label: 'Binary / Hex' },
    { id: 'protocols', label: 'Ports & Protocols' },
    { id: 'glossary', label: 'Glossary (EN/සිං)' },
    { id: 'dhcp', label: 'DHCP Pool' },
    { id: 'mac', label: 'MAC Lookup' },
    { id: 'analyzer', label: 'Topology & Routes' },
    { id: 'docs', label: 'Documentation' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-5xl max-h-[88vh] bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--nl-border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-[var(--nl-text-primary)]">
              {lang === 'si' ? 'PrasaTek ජාල ඉංජිනේරු මෙවලම්' : 'Network Engineering Toolbox'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] rounded-lg"
            aria-label="Close network tools"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-nav */}
        <div className="px-5 py-2 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] flex items-center gap-1.5 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-sky-600 text-white'
                  : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] hover:bg-[var(--nl-bg-app)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6 text-xs space-y-5">
          {tab === 'subnet' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">IPv4 Address</label>
                  <input
                    type="text"
                    value={subIp}
                    onChange={(e) => setSubIp(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono text-sm focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Subnet Mask or CIDR (/24)</label>
                  <input
                    type="text"
                    value={subMask}
                    onChange={(e) => setSubMask(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono text-sm focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              {subnetResult.error ? (
                <p className="text-red-400">{subnetResult.error}</p>
              ) : (
                subnetResult.data && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {[
                      ['Network Address', `${subnetResult.data.networkAddress}/${subnetResult.data.cidr}`],
                      ['Subnet Mask', subnetResult.data.mask],
                      ['Wildcard Mask', subnetResult.data.wildcardMask],
                      ['Broadcast Address', subnetResult.data.broadcastAddress],
                      ['First Usable Host', subnetResult.data.firstUsableHost],
                      ['Last Usable Host', subnetResult.data.lastUsableHost],
                      ['Usable Hosts', subnetResult.data.usableHosts.toLocaleString()],
                      ['Total Addresses', subnetResult.data.totalAddresses.toLocaleString()],
                      ['IPv4 Class', subnetResult.data.ipClass],
                    ].map(([label, val]) => (
                      <div
                        key={label}
                        className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg"
                      >
                        <div className="text-[11px] text-[var(--nl-text-muted)]">{label}</div>
                        <div className="font-mono text-sm font-semibold mt-0.5 tabular-nums text-[var(--nl-text-primary)]">
                          {val}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>
          )}

          {tab === 'vlsm' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Base Network IP</label>
                  <input
                    type="text"
                    value={vlsmBase}
                    onChange={(e) => setVlsmBase(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Base Mask or CIDR</label>
                  <input
                    type="text"
                    value={vlsmMask}
                    onChange={(e) => setVlsmMask(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Subnet Host Requirements</span>
                  <button
                    type="button"
                    onClick={() =>
                      setVlsmReqs((r) => [...r, { name: `Subnet ${r.length + 1}`, hostsNeeded: 10 }])
                    }
                    className="flex items-center gap-1 px-2.5 py-1 bg-sky-600 text-white rounded-md"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Subnet</span>
                  </button>
                </div>
                {vlsmReqs.map((req, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={req.name}
                      onChange={(e) =>
                        setVlsmReqs((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                        )
                      }
                      className="flex-1 px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                    />
                    <input
                      type="number"
                      min={1}
                      value={req.hostsNeeded}
                      onChange={(e) =>
                        setVlsmReqs((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, hostsNeeded: Number(e.target.value) } : item
                          )
                        )
                      }
                      className="w-28 px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setVlsmReqs((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-[var(--nl-text-muted)] hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {vlsmResult.error ? (
                <p className="text-red-400">{vlsmResult.error}</p>
              ) : (
                <div className="overflow-x-auto border border-[var(--nl-border)] rounded-lg">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[var(--nl-bg-app)] border-b border-[var(--nl-border)] text-[var(--nl-text-muted)]">
                      <tr>
                        <th className="p-2.5">Subnet</th>
                        <th className="p-2.5">Needed / Cap</th>
                        <th className="p-2.5">Network / CIDR</th>
                        <th className="p-2.5">Mask</th>
                        <th className="p-2.5">Usable Range</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--nl-border)] font-mono">
                      {vlsmResult.data?.map((row) => (
                        <tr key={row.networkAddress}>
                          <td className="p-2.5 font-sans font-medium">{row.name}</td>
                          <td className="p-2.5">
                            {row.hostsNeeded} / {row.allocatedHosts}
                          </td>
                          <td className="p-2.5 text-sky-400">
                            {row.networkAddress}/{row.cidr}
                          </td>
                          <td className="p-2.5">{row.mask}</td>
                          <td className="p-2.5">
                            {row.firstHost} – {row.lastHost}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'planner' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Enterprise Supernet Block</label>
                  <input
                    type="text"
                    value={plannerBase}
                    onChange={(e) => setPlannerBase(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Supernet Prefix (/16 – /24)</label>
                  <input
                    type="text"
                    value={plannerBaseMask}
                    onChange={(e) => setPlannerBaseMask(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="font-semibold">VLAN & Gateway IPAM Plan</span>
                <button
                  type="button"
                  onClick={() =>
                    setPlannerVlans((prev) => [
                      ...prev,
                      { vlan: 40 + prev.length * 10, name: `Dept-${prev.length + 1}`, hosts: 30 },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-600 text-white rounded-md"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add VLAN</span>
                </button>
              </div>

              <div className="space-y-2">
                {plannerVlans.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={4094}
                      value={row.vlan}
                      onChange={(e) =>
                        setPlannerVlans((p) =>
                          p.map((x, i) => (i === idx ? { ...x, vlan: Number(e.target.value) } : x))
                        )
                      }
                      className="w-20 px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                    />
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) =>
                        setPlannerVlans((p) =>
                          p.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                        )
                      }
                      className="flex-1 px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                    />
                    <input
                      type="number"
                      min={2}
                      value={row.hosts}
                      onChange={(e) =>
                        setPlannerVlans((p) =>
                          p.map((x, i) => (i === idx ? { ...x, hosts: Number(e.target.value) } : x))
                        )
                      }
                      className="w-28 px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setPlannerVlans((p) => p.filter((_, i) => i !== idx))}
                      className="p-1.5 text-[var(--nl-text-muted)] hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {plannerResult.error ? (
                <p className="text-red-400">{plannerResult.error}</p>
              ) : (
                <div className="overflow-x-auto border border-[var(--nl-border)] rounded-lg">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[var(--nl-bg-app)] border-b border-[var(--nl-border)] text-[var(--nl-text-muted)]">
                      <tr>
                        <th className="p-2.5">Segment</th>
                        <th className="p-2.5">Subnet / Mask</th>
                        <th className="p-2.5">Gateway (1st Host)</th>
                        <th className="p-2.5">Host Usable Pool</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--nl-border)] font-mono">
                      {plannerResult.data?.map((r) => (
                        <tr key={r.networkAddress}>
                          <td className="p-2.5 font-sans font-medium">{r.name}</td>
                          <td className="p-2.5 text-sky-400">
                            {r.networkAddress}/{r.cidr}
                          </td>
                          <td className="p-2.5 text-emerald-400">{r.firstHost}</td>
                          <td className="p-2.5">
                            {r.firstHost} – {r.lastHost} ({r.allocatedHosts} hosts)
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'converter' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-3">
                <h3 className="font-semibold text-[var(--nl-text-primary)]">
                  8-Bit Byte Converter (Decimal / Binary / Hexadecimal)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-[var(--nl-text-muted)] mb-1">Decimal (0–255)</label>
                    <input
                      type="number"
                      min={0}
                      max={255}
                      value={parsedDec}
                      onChange={(e) => setConvDecimal(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-lg font-mono text-sm"
                    />
                  </div>
                  <div className="p-2.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                    <div className="text-[11px] text-[var(--nl-text-muted)]">8-Bit Binary</div>
                    <div className="font-mono text-sm font-semibold text-sky-400">
                      {parsedDec.toString(2).padStart(8, '0')}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                    <div className="text-[11px] text-[var(--nl-text-muted)]">Hexadecimal</div>
                    <div className="font-mono text-sm font-semibold text-emerald-400">
                      0x{parsedDec.toString(16).toUpperCase().padStart(2, '0')}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-3">
                <h3 className="font-semibold text-[var(--nl-text-primary)]">
                  Full 32-Bit IPv4 to Binary / Hex Inspector
                </h3>
                <input
                  type="text"
                  value={convIp}
                  onChange={(e) => setConvIp(e.target.value)}
                  className="w-full sm:w-72 px-3 py-2 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-lg font-mono text-sm"
                />
                {convIpOctets ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {convIpOctets.map((oct, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono"
                      >
                        <div className="text-[11px] text-[var(--nl-text-muted)]">Octet {idx + 1}: {oct}</div>
                        <div className="text-sm text-sky-400 mt-1">{oct.toString(2).padStart(8, '0')}</div>
                        <div className="text-xs text-emerald-400">0x{oct.toString(16).toUpperCase().padStart(2, '0')}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-red-400">Enter a valid dotted IPv4 address (e.g., 192.168.10.25).</p>
                )}
              </div>
            </div>
          )}

          {tab === 'protocols' && (
            <div className="border border-[var(--nl-border)] rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[var(--nl-bg-app)] border-b border-[var(--nl-border)] text-[var(--nl-text-muted)]">
                  <tr>
                    <th className="p-3">Protocol</th>
                    <th className="p-3">Transport</th>
                    <th className="p-3">Port(s)</th>
                    <th className="p-3">Function</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--nl-border)]">
                  {PROTOCOL_REFERENCE.map((p) => (
                    <tr key={p.name}>
                      <td className="p-3 font-semibold text-sky-500">{p.name}</td>
                      <td className="p-3 font-mono">{p.transport}</td>
                      <td className="p-3 font-mono font-semibold">{p.port}</td>
                      <td className="p-3 text-[var(--nl-text-secondary)]">
                        {lang === 'si' ? p.purposeSi : p.purposeEn}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'glossary' && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--nl-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={glossaryQuery}
                  onChange={(e) => setGlossaryQuery(e.target.value)}
                  placeholder={
                    lang === 'si'
                      ? 'පද හෝ අර්ථ දැක්වීම් සොයන්න (VLAN, OSPF, Subnet, ACL...)'
                      : 'Search networking glossary terms in English or Sinhala...'
                  }
                  className="w-full pl-9 pr-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {glossaryItems.map((g) => (
                  <div
                    key={g.term}
                    className="p-3.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-1"
                  >
                    <div className="font-mono font-bold text-sky-500 text-xs">{g.term}</div>
                    <p className="text-[var(--nl-text-primary)]">{g.en}</p>
                    <p className="text-[var(--nl-text-secondary)]">{g.si}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'dhcp' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Pool Network</label>
                  <input
                    type="text"
                    value={dhcpNet}
                    onChange={(e) => setDhcpNet(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Subnet Mask</label>
                  <input
                    type="text"
                    value={dhcpMask}
                    onChange={(e) => setDhcpMask(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[var(--nl-text-muted)] mb-1">Static / Excluded IPs</label>
                  <input
                    type="number"
                    min={0}
                    value={dhcpReserved}
                    onChange={(e) => setDhcpReserved(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono"
                  />
                </div>
              </div>
              {dhcpPoolResult.error ? (
                <p className="text-red-400">{dhcpPoolResult.error}</p>
              ) : (
                dhcpPoolResult.data && (
                  <div className="p-4 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-2 font-mono">
                    <div>
                      Subnet Range: {dhcpPoolResult.data.firstUsableHost} –{' '}
                      {dhcpPoolResult.data.lastUsableHost}
                    </div>
                    <div>Total Usable Host IPs: {dhcpPoolResult.data.usableHosts}</div>
                    <div className="text-emerald-400 font-semibold">
                      Available Dynamic DHCP Pool Size: {dhcpPoolResult.data.poolSize} leases
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {tab === 'mac' && (
            <div className="space-y-4">
              <div>
                <label className="block text-[var(--nl-text-muted)] mb-1">MAC Address or OUI Prefix</label>
                <input
                  type="text"
                  value={macInput}
                  onChange={(e) => setMacInput(e.target.value)}
                  placeholder="00:1A:2B:4F:8C:10"
                  className="w-full px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono text-sm"
                />
              </div>
              {macResult.error ? (
                <p className="text-red-400">{macResult.error}</p>
              ) : (
                macResult.data && (
                  <div className="grid grid-cols-2 gap-3 font-mono">
                    <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg">
                      <div className="text-[var(--nl-text-muted)] font-sans text-[11px]">Normalized MAC</div>
                      <div className="mt-1">{macResult.data.normalized}</div>
                    </div>
                    <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg">
                      <div className="text-[var(--nl-text-muted)] font-sans text-[11px]">OUI Prefix</div>
                      <div className="mt-1">{macResult.data.oui}</div>
                    </div>
                    <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg">
                      <div className="text-[var(--nl-text-muted)] font-sans text-[11px]">Vendor / Registry</div>
                      <div className="mt-1 font-sans">{macResult.data.vendor}</div>
                    </div>
                    <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg">
                      <div className="text-[var(--nl-text-muted)] font-sans text-[11px]">Addressing Type</div>
                      <div className="mt-1 font-sans">{macResult.data.unicastType}</div>
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {tab === 'analyzer' && (
            <div className="space-y-5">
              {!project ? (
                <p className="text-[var(--nl-text-muted)]">Open a project to analyze its live topology.</p>
              ) : (
                <>
                  <div className="space-y-2">
                    <h3 className="font-semibold flex items-center gap-2">
                      <Network className="w-4 h-4 text-sky-400" />
                      <span>Topology Diagnostics ({project.name})</span>
                    </h3>
                    <div className="space-y-2">
                      {issues.map((issue, idx) => (
                        <div
                          key={idx}
                          className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg flex items-start gap-2.5"
                        >
                          {issue.severity === 'error' ? (
                            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                          ) : issue.severity === 'warning' ? (
                            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          ) : (
                            <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="font-medium">{issue.title}</div>
                            <div className="text-[var(--nl-text-muted)] mt-0.5">{issue.detail}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-semibold">Global Routing Table Viewer</h3>
                    {Array.from(routingTables.entries()).length === 0 ? (
                      <p className="text-[var(--nl-text-muted)]">No Layer 3 routers/firewalls in topology.</p>
                    ) : (
                      Array.from(routingTables.entries()).map(([devId, routes]) => {
                        const dev = project.topology.devices.find((d) => d.id === devId);
                        return (
                          <div
                            key={devId}
                            className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-1.5"
                          >
                            <div className="font-semibold text-sky-400">
                              {dev?.name} ({dev?.routingProtocol?.toUpperCase() || 'STATIC'})
                            </div>
                            {routes.map((r: any, idx: number) => (
                              <div key={idx} className="font-mono text-[11px] text-[var(--nl-text-secondary)]">
                                {r.protocol} {r.destination}/{r.cidr} →{' '}
                                {r.nextHop === '0.0.0.0' ? 'Directly Connected' : r.nextHop} via{' '}
                                {r.outboundInterfaceName} (metric {r.metric})
                              </div>
                            ))}
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold">End-to-End Connectivity Checker</h3>
                      <button
                        type="button"
                        onClick={() =>
                          setMatrixRows(
                            runConnectivityMatrixCheck(
                              project.topology.devices,
                              project.topology.connections
                            )
                          )
                        }
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-lg"
                      >
                        <Play className="w-3 h-3" />
                        <span>Run All Pairwise Pings</span>
                      </button>
                    </div>
                    {matrixRows && (
                      <div className="border border-[var(--nl-border)] rounded-lg overflow-hidden">
                        {matrixRows.length === 0 ? (
                          <p className="p-3 text-[var(--nl-text-muted)]">
                            Need at least 2 powered-on devices with IPv4 addresses configured.
                          </p>
                        ) : (
                          <table className="w-full text-left border-collapse">
                            <thead className="bg-[var(--nl-bg-app)] border-b border-[var(--nl-border)] text-[var(--nl-text-muted)]">
                              <tr>
                                <th className="p-2.5">Source</th>
                                <th className="p-2.5">Destination</th>
                                <th className="p-2.5">Result</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--nl-border)]">
                              {matrixRows.map((row, i) => (
                                <tr key={i}>
                                  <td className="p-2.5 font-mono">
                                    {row.sourceName} ({row.sourceIp})
                                  </td>
                                  <td className="p-2.5 font-mono">
                                    {row.targetName} ({row.targetIp})
                                  </td>
                                  <td className="p-2.5">
                                    <span
                                      className={`inline-flex items-center gap-1 ${
                                        row.reachable ? 'text-emerald-400' : 'text-red-400'
                                      }`}
                                    >
                                      {row.reachable ? (
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      ) : (
                                        <AlertCircle className="w-3.5 h-3.5" />
                                      )}
                                      <span>{row.reason}</span>
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'docs' && (
            <div className="space-y-3">
              {!project ? (
                <p className="text-[var(--nl-text-muted)]">Open a project to generate Markdown documentation.</p>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-semibold">
                      <FileText className="w-4 h-4 text-sky-400" />
                      <span>Generated Network Documentation (Markdown)</span>
                    </div>
                    <button
                      type="button"
                      onClick={downloadDocs}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-lg"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download .md</span>
                    </button>
                  </div>
                  <pre className="p-4 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono text-[11px] overflow-x-auto whitespace-pre-wrap max-h-96 overflow-y-auto">
                    {docsMarkdown}
                  </pre>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
