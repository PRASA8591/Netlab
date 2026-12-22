import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Pause,
  Play,
  Send,
  Trash2,
} from 'lucide-react';
import { captureSimulatedTraffic } from '../../engine/trafficEngine';
import type { LanguageCode } from '../../types/academy';
import type { TopologyState } from '../../types/network';
import type { TrafficPacketEvent } from '../../types/itWorld';

interface TrafficMonitorViewProps {
  lang: LanguageCode;
  topology: TopologyState;
  sourceLabel: string;
}

const PROTOCOLS: Array<'ICMP' | 'TCP' | 'UDP' | 'DNS' | 'HTTP' | 'DHCP'> = [
  'ICMP',
  'TCP',
  'UDP',
  'DNS',
  'HTTP',
  'DHCP',
];

export const TrafficMonitorView: React.FC<TrafficMonitorViewProps> = ({
  lang,
  topology,
  sourceLabel,
}) => {
  const devices = topology.devices;
  const [srcId, setSrcId] = useState(devices[0]?.id || '');
  const [dstId, setDstId] = useState(devices[1]?.id || devices[0]?.id || '');
  const [protocol, setProtocol] = useState<'ICMP' | 'TCP' | 'UDP' | 'DNS' | 'HTTP' | 'DHCP'>('ICMP');
  const [latencyMs, setLatencyMs] = useState(5);
  const [packetLossPct, setPacketLossPct] = useState(0);
  const [autoStream, setAutoStream] = useState(false);
  const [events, setEvents] = useState<TrafficPacketEvent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [animProgress, setAnimProgress] = useState(0);

  const selectedPacket = useMemo(
    () => events.find((e) => e.id === selectedId) || events[0] || null,
    [events, selectedId]
  );

  const emitPacket = (protoOverride?: typeof protocol) => {
    const s = srcId || devices[0]?.id;
    const d = dstId || devices[1]?.id || s;
    if (!s || !d) return;
    const evt = captureSimulatedTraffic(
      protoOverride || protocol,
      s,
      d,
      topology,
      packetLossPct,
      latencyMs
    );
    if (evt) {
      setEvents((prev) => [evt, ...prev].slice(0, 60));
      setSelectedId(evt.id);
      setAnimProgress(0);
    }
  };

  useEffect(() => {
    if (!autoStream || devices.length < 2) return;
    const iv = setInterval(() => {
      const p = PROTOCOLS[Math.floor(Math.random() * PROTOCOLS.length)];
      emitPacket(p);
    }, 2400);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStream, srcId, dstId, packetLossPct, latencyMs, topology]);

  useEffect(() => {
    if (!selectedPacket) return;
    const iv = setInterval(() => {
      setAnimProgress((p) => (p >= 100 ? 0 : p + 8));
    }, 90);
    return () => clearInterval(iv);
  }, [selectedPacket?.id]);

  const stats = useMemo(() => {
    const total = events.length;
    const dropped = events.filter((e) => e.status === 'dropped').length;
    const avgLatency =
      total > 0 ? Math.round(events.reduce((a, b) => a + b.latencyMs, 0) / total) : 0;
    return {
      total,
      delivered: total - dropped,
      dropped,
      lossRate: total > 0 ? Math.round((dropped / total) * 100) : 0,
      avgLatency,
    };
  }, [events]);

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--nl-bg-app)] p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[var(--nl-text-primary)] flex items-center gap-2">
              <Activity className="w-5 h-5 text-sky-500" />
              {lang === 'si' ? 'සජීවී ජාල ගමනාගමන නිරීක්ෂකය' : 'Real-Time Network Traffic Monitor'}
            </h1>
            <p className="text-xs text-[var(--nl-text-muted)]">
              Connected to: <span className="font-mono text-sky-500">{sourceLabel}</span> · Every packet runs through the real NetLab simulation engine
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoStream((a) => !a)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
                autoStream ? 'bg-amber-600 text-white' : 'bg-sky-600 hover:bg-sky-500 text-white'
              }`}
            >
              {autoStream ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {autoStream ? 'Pause Stream' : 'Auto Capture'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEvents([]);
                setSelectedId(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-xs text-[var(--nl-text-secondary)] hover:border-red-500"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
        </header>

        {/* Controls */}
        <section className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] grid grid-cols-1 md:grid-cols-6 gap-3 items-end text-xs">
          <label className="space-y-1">
            <span className="text-[var(--nl-text-muted)]">Source</span>
            <select
              value={srcId}
              onChange={(e) => setSrcId(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[var(--nl-text-muted)]">Destination</span>
            <select
              value={dstId}
              onChange={(e) => setDstId(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[var(--nl-text-muted)]">Protocol</span>
            <select
              value={protocol}
              onChange={(e) => setProtocol(e.target.value as typeof protocol)}
              className="w-full px-2.5 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono"
            >
              {PROTOCOLS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[var(--nl-text-muted)]">Added Latency: {latencyMs}ms</span>
            <input type="range" min={0} max={250} value={latencyMs} onChange={(e) => setLatencyMs(Number(e.target.value))} className="w-full" />
          </label>
          <label className="space-y-1">
            <span className="text-[var(--nl-text-muted)]">Packet Loss Sim: {packetLossPct}%</span>
            <input type="range" min={0} max={100} value={packetLossPct} onChange={(e) => setPacketLossPct(Number(e.target.value))} className="w-full" />
          </label>
          <button
            type="button"
            onClick={() => emitPacket()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
          >
            <Send className="w-3.5 h-3.5" />
            Send Packet
          </button>
        </section>

        {/* KPI Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
            <div className="text-[var(--nl-text-muted)]">Captured Packets</div>
            <div className="text-2xl font-bold font-mono text-[var(--nl-text-primary)]">{stats.total}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
            <div className="text-[var(--nl-text-muted)]">Delivered / Replied</div>
            <div className="text-2xl font-bold font-mono text-emerald-500">{stats.delivered}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
            <div className="text-[var(--nl-text-muted)]">Dropped ({stats.lossRate}%)</div>
            <div className="text-2xl font-bold font-mono text-red-500">{stats.dropped}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
            <div className="text-[var(--nl-text-muted)]">Avg Latency</div>
            <div className="text-2xl font-bold font-mono text-sky-500">{stats.avgLatency} ms</div>
          </div>
        </section>

        {/* Live Animated Flow + Table + Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            {/* Animated Flow Visualizer */}
            <div className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-2">
              <div className="text-xs font-semibold text-[var(--nl-text-muted)]">Live Packet Flow Path</div>
              <div className="h-24 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] relative flex items-center justify-between px-8 overflow-hidden">
                <div className="absolute left-12 right-12 h-0.5 bg-[var(--nl-border)]" />
                {selectedPacket && (
                  <div
                    className={`absolute w-4 h-4 rounded-full shadow-lg transition-all duration-75 ${
                      selectedPacket.status === 'dropped' ? 'bg-red-500' : 'bg-emerald-500'
                    }`}
                    style={{ left: `calc(${animProgress}% * 0.72 + 12%)` }}
                    title={`${selectedPacket.protocol}: ${selectedPacket.status}`}
                  />
                )}
                <div className="relative z-10 px-3 py-1.5 rounded-lg bg-sky-600/20 border border-sky-500/40 text-xs font-mono text-sky-400">
                  {selectedPacket ? selectedPacket.sourceDeviceName : 'Source'}
                </div>
                <div className="relative z-10 px-2 py-0.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-[10px] font-mono text-[var(--nl-text-muted)]">
                  {selectedPacket ? `${selectedPacket.protocol} · ${selectedPacket.latencyMs}ms` : 'IDLE'}
                </div>
                <div className="relative z-10 px-3 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-xs font-mono text-emerald-400">
                  {selectedPacket ? selectedPacket.destinationDeviceName : 'Destination'}
                </div>
              </div>
            </div>

            {/* Packet Capture Table */}
            <div className="rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] overflow-hidden">
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)] sticky top-0">
                    <tr>
                      <th className="p-2.5">Time</th>
                      <th className="p-2.5">Proto</th>
                      <th className="p-2.5">Source IP</th>
                      <th className="p-2.5">Dest IP</th>
                      <th className="p-2.5">Latency</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--nl-border)] font-mono">
                    {events.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center font-sans text-[var(--nl-text-muted)]">
                          Click &ldquo;Send Packet&rdquo; or &ldquo;Auto Capture&rdquo; to inspect real simulated packets.
                        </td>
                      </tr>
                    ) : (
                      events.map((e) => (
                        <tr
                          key={e.id}
                          onClick={() => setSelectedId(e.id)}
                          className={`cursor-pointer hover:bg-[var(--nl-bg-surface-2)]/60 ${
                            selectedPacket?.id === e.id ? 'bg-sky-500/10' : ''
                          }`}
                        >
                          <td className="p-2.5 text-[var(--nl-text-muted)]">{new Date(e.timestamp).toLocaleTimeString()}</td>
                          <td className="p-2.5 font-bold text-sky-500">{e.protocol}</td>
                          <td className="p-2.5">{e.sourceIp}</td>
                          <td className="p-2.5">{e.destinationIp}</td>
                          <td className="p-2.5">{e.latencyMs}ms</td>
                          <td className="p-2.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                e.status === 'dropped'
                                  ? 'bg-red-500/15 text-red-500'
                                  : 'bg-emerald-500/15 text-emerald-500'
                              }`}
                            >
                              {e.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Packet Inspector Drawer */}
          <aside className="p-4 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-3 text-xs">
            <h2 className="text-sm font-bold text-[var(--nl-text-primary)]">Packet Journey Inspector</h2>
            {!selectedPacket ? (
              <p className="text-[var(--nl-text-muted)]">Select any packet from the table to trace its hops through the network.</p>
            ) : (
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-1">
                  <div className="font-bold text-sky-500 font-mono">{selectedPacket.protocol} · {selectedPacket.status.toUpperCase()}</div>
                  <div className="text-[var(--nl-text-primary)]">{selectedPacket.summary}</div>
                  <div className="font-mono text-[11px] text-[var(--nl-text-muted)]">
                    {selectedPacket.sourceIp} → {selectedPacket.destinationIp} ({selectedPacket.latencyMs} ms)
                  </div>
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {selectedPacket.hops.length === 0 ? (
                    <div className="text-[var(--nl-text-muted)]">No hop trace emitted (direct drop / missing link).</div>
                  ) : (
                    selectedPacket.hops.map((h) => (
                      <div key={h.stepNumber} className="p-2.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                        <div className="font-mono text-[11px] font-semibold text-sky-500">
                          Hop {h.stepNumber} · {h.layer} · {h.action.toUpperCase()}
                        </div>
                        <div className="text-[var(--nl-text-primary)]">{h.fromDeviceName} → {h.toDeviceName}</div>
                        <div className="text-[11px] text-[var(--nl-text-muted)]">{h.reason}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};
