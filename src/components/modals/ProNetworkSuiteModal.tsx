import React, { useMemo, useState } from 'react';
import {
  Activity,
  Download,
  Radar,
  ShieldAlert,
  Sparkles,
  Table2,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import {
  AUTO_NETWORK_PRESETS,
  computeNetworkHealthAndPerformance,
  computeWifiCoverageEstimate,
  designAutoNetwork,
  discoverNetworkTopology,
  type AutoNetworkPresetId,
} from '../../engine/advancedNetworkEngine';
import {
  buildRackLayout,
  calculateCableAttenuation,
  generateBomAndCostEstimate,
  generateCableLabels,
  simulatePortCheck,
} from '../../engine/proToolsEngine';
import { runNetworkSecurityAudit } from '../../engine/securityAuditEngine';
import type { TopologyState } from '../../types/network';

type SuiteTab =
  | 'designer'
  | 'health'
  | 'discovery'
  | 'tables'
  | 'wifi'
  | 'security'
  | 'tools';

interface ProNetworkSuiteModalProps {
  isOpen: boolean;
  topology: TopologyState;
  onClose: () => void;
  onLoadTopology: (topo: TopologyState, label: string) => void;
}

export const ProNetworkSuiteModal: React.FC<ProNetworkSuiteModalProps> = ({
  isOpen,
  topology,
  onClose,
  onLoadTopology,
}) => {
  const [tab, setTab] = useState<SuiteTab>('designer');
  const [cableType, setCableType] = useState<'cat5e' | 'cat6' | 'cat6a' | 'fiber-om3' | 'fiber-os2' | 'rg59' | 'rg6'>('cat6');
  const [cableLen, setCableLen] = useState(45);
  const [pcSrcId, setPcSrcId] = useState('');
  const [pcTargetIp, setPcTargetIp] = useState('192.168.10.10');
  const [pcPort, setPcPort] = useState(443);
  const [pcResult, setPcResult] = useState<{ open: boolean; serviceName: string; detail: string } | null>(null);

  const health = useMemo(() => computeNetworkHealthAndPerformance(topology), [topology]);
  const discovery = useMemo(() => discoverNetworkTopology(topology), [topology]);
  const audit = useMemo(() => runNetworkSecurityAudit(topology), [topology]);
  const bom = useMemo(() => generateBomAndCostEstimate(topology, null), [topology]);
  const labels = useMemo(() => generateCableLabels(topology, null), [topology]);
  const rack = useMemo(() => buildRackLayout(topology, null), [topology]);
  const cableRes = useMemo(() => calculateCableAttenuation(cableType, cableLen), [cableType, cableLen]);

  const aps = useMemo(
    () => topology.devices.filter((d) => d.type === 'access-point' || d.type === 'wireless-router'),
    [topology.devices]
  );
  const wifiClients = useMemo(
    () =>
      topology.devices.filter((d) =>
        ['laptop', 'tablet', 'smartphone', 'pc', 'network-printer'].includes(d.type)
      ),
    [topology.devices]
  );

  if (!isOpen) return null;

  const downloadCsv = (filename: string, rows: string[][]) => {
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ id: SuiteTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'designer', label: 'Auto Designer', icon: Sparkles },
    { id: 'health', label: 'Health & BW', icon: Activity },
    { id: 'discovery', label: 'Discovery', icon: Radar },
    { id: 'tables', label: 'MAC / ARP / Routes', icon: Table2 },
    { id: 'wifi', label: 'Wi-Fi Coverage', icon: Wifi },
    { id: 'security', label: 'Security Audit', icon: ShieldAlert },
    { id: 'tools', label: 'Rack / BOM / Port', icon: Wrench },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-6xl max-h-[92vh] bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--nl-border)] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Pro Network Engineering Suite</h2>
            <p className="text-[11px] text-[var(--nl-text-muted)]">
              Auto Designer · Live Health & Bandwidth · Discovery · Tables · Wi-Fi · Security Audit · Rack / BOM
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border border-[var(--nl-border)] text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-3 py-2 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] flex gap-1.5 overflow-x-auto">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-[var(--nl-text-secondary)] hover:border-sky-500/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-4 text-xs space-y-4">
          {tab === 'designer' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {AUTO_NETWORK_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  className="p-4 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="text-sm font-semibold">{preset.name}</div>
                    <p className="text-[11px] text-[var(--nl-text-secondary)]">{preset.description}</p>
                    <div className="text-[10px] font-mono text-sky-500">{preset.subnetSummary}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const built = designAutoNetwork(preset.id as AutoNetworkPresetId);
                      onLoadTopology(built, preset.name);
                      onClose();
                    }}
                    className="w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold"
                  >
                    Generate & Load Topology
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'health' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[10px] text-[var(--nl-text-muted)]">Health Score</div>
                  <div className={`text-xl font-bold font-mono ${health.healthScore >= 80 ? 'text-emerald-500' : health.healthScore >= 50 ? 'text-amber-500' : 'text-red-500'}`}>
                    {health.healthScore}/100
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[10px] text-[var(--nl-text-muted)]">Devices Online</div>
                  <div className="text-xl font-bold font-mono text-sky-500">
                    {health.onlineDevices}/{topology.devices.length}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[10px] text-[var(--nl-text-muted)]">Active Links</div>
                  <div className="text-xl font-bold font-mono text-emerald-500">
                    {health.activeLinks}/{topology.connections.length}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[10px] text-[var(--nl-text-muted)]">Avg Latency (Sim)</div>
                  <div className="text-xl font-bold font-mono">{health.avgLatencyMs} ms</div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[10px] text-[var(--nl-text-muted)]">Packet Loss Risk</div>
                  <div className="text-xl font-bold font-mono text-amber-500">
                    {health.estimatedPacketLossPct}%
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-[var(--nl-text-muted)]">
                Simulated telemetry derived from active links, switch port states, STP blocks, and duplicate IP conflicts.
              </p>
              <div className="rounded-xl border border-[var(--nl-border)] overflow-x-auto">
                <table className="w-full text-[11px] text-left">
                  <thead className="bg-[var(--nl-bg-surface-2)] border-b border-[var(--nl-border)] text-[var(--nl-text-muted)]">
                    <tr>
                      <th className="p-2">Link</th>
                      <th className="p-2">Cable</th>
                      <th className="p-2">Speed</th>
                      <th className="p-2">Status</th>
                      <th className="p-2">Est. Bandwidth Util</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--nl-border)]/50">
                    {health.linkMetrics.map((m) => (
                      <tr key={m.connectionId}>
                        <td className="p-2 font-mono">{m.label}</td>
                        <td className="p-2 font-mono">{m.cableType}</td>
                        <td className="p-2 font-mono">{m.speedMbps >= 1000 ? `${m.speedMbps / 1000}G` : `${m.speedMbps}M`}</td>
                        <td className="p-2">
                          <span className={`font-mono font-semibold ${m.status === 'up' ? 'text-emerald-500' : m.status === 'blocking' ? 'text-amber-500' : 'text-red-500'}`}>
                            {m.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="p-2 w-40">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-[var(--nl-bg-app)] rounded-full overflow-hidden">
                              <div className="h-full bg-sky-500" style={{ width: `${m.utilizationPct}%` }} />
                            </div>
                            <span className="font-mono text-[10px]">{m.utilizationPct}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'discovery' && (
            <div className="rounded-xl border border-[var(--nl-border)] overflow-x-auto">
              <table className="w-full text-[11px] text-left">
                <thead className="bg-[var(--nl-bg-surface-2)] border-b border-[var(--nl-border)] text-[var(--nl-text-muted)]">
                  <tr>
                    <th className="p-2">Device</th>
                    <th className="p-2">Model</th>
                    <th className="p-2">Primary IP</th>
                    <th className="p-2">Links</th>
                    <th className="p-2">Services / VLANs</th>
                    <th className="p-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--nl-border)]/50">
                  {discovery.map((item) => (
                    <tr key={item.id}>
                      <td className="p-2 font-semibold">{item.name}</td>
                      <td className="p-2 font-mono">{item.model}</td>
                      <td className="p-2 font-mono">{item.primaryIp}</td>
                      <td className="p-2 font-mono">{item.connectedLinks}</td>
                      <td className="p-2 font-mono text-[10px]">
                        {[...item.services, ...(item.vlans.length ? [`VLANs: ${item.vlans.join(',')}`] : [])].join(' · ') || '—'}
                      </td>
                      <td className="p-2">
                        <span className={`font-mono font-semibold ${item.status === 'online' ? 'text-emerald-500' : item.status === 'isolated' ? 'text-amber-500' : 'text-red-500'}`}>
                          {item.status.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'tables' && (
            <div className="space-y-3">
              {topology.devices.map((d) => (
                <div key={d.id} className="p-3 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2">
                  <div className="font-semibold text-xs">{d.name} ({d.model})</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[10px] font-mono">
                    <div>
                      <div className="text-[var(--nl-text-muted)] font-sans font-semibold mb-1">MAC Table ({d.macTable.length})</div>
                      {d.macTable.length === 0 ? 'Empty (run Ping to learn)' : d.macTable.slice(0, 6).map((m, i) => (
                        <div key={i}>{m.macAddress} → {m.interfaceName}</div>
                      ))}
                    </div>
                    <div>
                      <div className="text-[var(--nl-text-muted)] font-sans font-semibold mb-1">ARP Table ({d.arpTable.length})</div>
                      {d.arpTable.length === 0 ? 'Empty' : d.arpTable.slice(0, 6).map((a, i) => (
                        <div key={i}>{a.ipAddress} → {a.macAddress}</div>
                      ))}
                    </div>
                    <div>
                      <div className="text-[var(--nl-text-muted)] font-sans font-semibold mb-1">Routes ({d.staticRoutes.length})</div>
                      {d.staticRoutes.length === 0 ? (d.defaultGateway ? `0.0.0.0/0 → ${d.defaultGateway}` : 'No routes') : d.staticRoutes.slice(0, 6).map((r) => (
                        <div key={r.id}>{r.destination}/{r.subnetMask} → {r.nextHop} ({r.protocol || 'static'})</div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'wifi' && (
            <div className="space-y-3">
              {aps.length === 0 ? (
                <p className="text-[var(--nl-text-muted)]">Add an Access Point or Wireless Router to analyze Wi-Fi coverage and RSSI signal levels.</p>
              ) : (
                aps.map((ap) => (
                  <div key={ap.id} className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{ap.name} · SSID: {ap.wirelessConfig?.ssid || 'N/A'}</span>
                      <span className="font-mono text-[11px] text-sky-500">
                        Ch {ap.wirelessConfig?.channel || 6} · {ap.wirelessConfig?.security?.toUpperCase() || 'WPA2'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {wifiClients.map((cl) => {
                        const cov = computeWifiCoverageEstimate(ap, cl);
                        return (
                          <div key={cl.id} className="p-2 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] flex justify-between font-mono text-[11px]">
                            <span>{cl.name} (~{cov.estimatedMeters}m)</span>
                            <span className={cov.rssiDbm >= -67 ? 'text-emerald-500' : cov.rssiDbm >= -78 ? 'text-amber-500' : 'text-red-500'}>
                              {cov.rssiDbm} dBm ({cov.quality})
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'security' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold">Security Audit Score</div>
                  <p className="text-[11px] text-[var(--nl-text-muted)]">Scanned {audit.checkedDevices} devices for Wi-Fi, ACLs, default credentials, HTTPS, and Port Security.</p>
                </div>
                <div className={`text-2xl font-bold font-mono ${audit.securityScore >= 80 ? 'text-emerald-500' : audit.securityScore >= 55 ? 'text-amber-500' : 'text-red-500'}`}>
                  {audit.securityScore}/100
                </div>
              </div>
              {audit.findings.length === 0 ? (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-600 dark:text-emerald-300 font-semibold">
                  No major security misconfigurations detected in current simulated topology.
                </div>
              ) : (
                audit.findings.map((f) => (
                  <div key={f.id} className="p-3 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{f.deviceName}: {f.issue}</span>
                      <span className={`font-mono text-[10px] uppercase font-bold ${f.severity === 'high' ? 'text-red-500' : f.severity === 'medium' ? 'text-amber-500' : 'text-sky-500'}`}>
                        {f.severity}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--nl-text-muted)]">Fix: {f.recommendation}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'tools' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Port Checker */}
              <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2.5">
                <h4 className="font-semibold">Simulated TCP Port Checker</h4>
                <div className="grid grid-cols-3 gap-2">
                  <select value={pcSrcId} onChange={(e) => setPcSrcId(e.target.value)} className="px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                    <option value="">Source Device</option>
                    {topology.devices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  <input value={pcTargetIp} onChange={(e) => setPcTargetIp(e.target.value)} placeholder="Target IP" className="px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono" />
                  <input type="number" value={pcPort} onChange={(e) => setPcPort(Number(e.target.value))} placeholder="Port" className="px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono" />
                </div>
                <button
                  type="button"
                  onClick={() => setPcResult(simulatePortCheck(pcSrcId || topology.devices[0]?.id || '', pcTargetIp, pcPort, topology.devices, topology.connections))}
                  className="px-3 py-1.5 rounded bg-sky-600 text-white font-semibold"
                >
                  Check Port
                </button>
                {pcResult && (
                  <div className={`p-2 rounded border text-[11px] ${pcResult.open ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500' : 'border-red-500/40 bg-red-500/10 text-red-500'}`}>
                    <strong>{pcResult.open ? 'OPEN' : 'CLOSED/FILTERED'}</strong> — {pcResult.detail}
                  </div>
                )}
              </div>

              {/* Cable Length / Attenuation */}
              <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2.5">
                <h4 className="font-semibold">Cable Length & PoE Drop Calculator</h4>
                <div className="grid grid-cols-2 gap-2">
                  <select value={cableType} onChange={(e) => setCableType(e.target.value as typeof cableType)} className="px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                    <option value="cat5e">Cat5e (100m)</option>
                    <option value="cat6">Cat6 (100m)</option>
                    <option value="cat6a">Cat6A (100m)</option>
                    <option value="fiber-om3">Fiber OM3 (300m)</option>
                    <option value="fiber-os2">Fiber OS2 (10km)</option>
                    <option value="rg59">RG59 Coax (200m)</option>
                    <option value="rg6">RG6 Coax (300m)</option>
                  </select>
                  <input type="number" min={1} value={cableLen} onChange={(e) => setCableLen(Number(e.target.value) || 1)} className="px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono" />
                </div>
                <div className={`p-2 rounded border text-[11px] ${cableRes.withinSpec ? 'border-emerald-500/40 text-emerald-500' : 'border-red-500/40 text-red-500'}`}>
                  {cableRes.recommendedAction} {cableRes.poeVoltageDropPct > 0 ? `(Est. PoE drop: ${cableRes.poeVoltageDropPct}%)` : ''}
                </div>
              </div>

              {/* Rack Layout */}
              <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2">
                <h4 className="font-semibold">Rack Layout Designer (U1–U42)</h4>
                <div className="space-y-1 max-h-48 overflow-y-auto font-mono text-[11px]">
                  {rack.length === 0 ? 'No rack-mount devices on canvas.' : rack.map((slot) => (
                    <div key={slot.unit} className="p-1.5 rounded bg-slate-900 text-slate-100 border border-slate-700 flex justify-between">
                      <span>U{slot.unit}{slot.heightU > 1 ? `–U${slot.unit + slot.heightU - 1}` : ''}: {slot.label}</span>
                      {slot.ports && <span className="text-sky-400">{slot.ports}P</span>}
                    </div>
                  ))}
                </div>
              </div>

              {/* Cable Labels & BOM */}
              <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold">BOM & Cost Estimate (Est. ${bom.totalUsd.toLocaleString()})</h4>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv('prasatek-cable-labels.csv', [
                          ['Label', 'Source', 'Target', 'Cable', 'Zone'],
                          ...labels.map((l) => [l.labelId, l.source, l.target, l.cable, l.zone]),
                        ])
                      }
                      className="flex items-center gap-1 px-2 py-1 rounded border border-[var(--nl-border)] text-[10px]"
                    >
                      <Download className="w-3 h-3" /> Labels CSV
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv('prasatek-bom.csv', [
                          ['SKU', 'Item', 'Qty', 'Unit USD', 'Subtotal USD'],
                          ...bom.items.map((i) => [i.sku, i.item, String(i.qty), String(i.unitUsd), String(i.subtotalUsd)]),
                        ])
                      }
                      className="flex items-center gap-1 px-2 py-1 rounded bg-sky-600 text-white text-[10px] font-semibold"
                    >
                      <Download className="w-3 h-3" /> BOM CSV
                    </button>
                  </div>
                </div>
                <div className="max-h-48 overflow-y-auto text-[10px] font-mono space-y-1">
                  {bom.items.map((i) => (
                    <div key={i.sku} className="flex justify-between border-b border-[var(--nl-border)]/40 pb-1">
                      <span className="truncate">{i.qty}× {i.item}</span>
                      <span>${i.subtotalUsd.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
