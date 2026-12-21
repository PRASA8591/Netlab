import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Camera,
  Download,
  HardDrive,
  Server,
  Wrench,
  X,
} from 'lucide-react';
import {
  buildRackLayout,
  calculateCableAttenuation,
  calculateCctvFromTopology,
  calculateCctvStorageAndBandwidth,
  generateBomAndCostEstimate,
  generateCableLabels,
} from '../../engine/proToolsEngine';
import type { CctvSystemDiagnostics, CctvTopologyState } from '../../types/cctv';

type CctvProTab = 'storage' | 'fov' | 'cables' | 'rack' | 'bom';

interface ProCctvToolsModalProps {
  isOpen: boolean;
  topology: CctvTopologyState;
  diagnostics: CctvSystemDiagnostics;
  onClose: () => void;
}

export const ProCctvToolsModal: React.FC<ProCctvToolsModalProps> = ({
  isOpen,
  topology,
  diagnostics,
  onClose,
}) => {
  const [tab, setTab] = useState<CctvProTab>('storage');
  const [retentionDays, setRetentionDays] = useState(30);
  const [motionPct, setMotionPct] = useState(100);
  const [raidMode, setRaidMode] = useState<'single' | 'raid1' | 'raid5'>('single');
  const [customCams, setCustomCams] = useState(8);
  const [customRes, setCustomRes] = useState<'720p' | '1080p' | '4MP' | '4K'>('4MP');
  const [customFps, setCustomFps] = useState<15 | 25 | 30>(25);
  const [customCodec, setCustomCodec] = useState<'H.264' | 'H.265'>('H.265');
  const [cableLen, setCableLen] = useState(65);
  const [fovDeg, setFovDeg] = useState(90);
  const [fovDist, setFovDist] = useState(25);

  const liveCalc = useMemo(
    () => calculateCctvFromTopology(topology, retentionDays, motionPct, raidMode),
    [topology, retentionDays, motionPct, raidMode]
  );
  const manualCalc = useMemo(
    () =>
      calculateCctvStorageAndBandwidth({
        cameraCount: customCams,
        resolution: customRes,
        fps: customFps,
        codec: customCodec,
        retentionDays,
        motionPercent: motionPct,
        raidMode,
      }),
    [customCams, customRes, customFps, customCodec, retentionDays, motionPct, raidMode]
  );
  const cableRes = useMemo(() => calculateCableAttenuation('cat6', cableLen), [cableLen]);
  const labels = useMemo(() => generateCableLabels(null, topology), [topology]);
  const rack = useMemo(() => buildRackLayout(null, topology), [topology]);
  const bom = useMemo(() => generateBomAndCostEstimate(null, topology), [topology]);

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

  // Compute SVG FOV cone polygon
  const halfRad = ((fovDeg / 2) * Math.PI) / 180;
  const r = Math.min(115, 25 + fovDist * 2.2);
  const x1 = 150 - Math.sin(halfRad) * r;
  const y1 = 155 - Math.cos(halfRad) * r;
  const x2 = 150 + Math.sin(halfRad) * r;
  const y2 = 155 - Math.cos(halfRad) * r;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-5xl max-h-[90vh] bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--nl-border)] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Pro CCTV Engineering & Planning Suite</h2>
            <p className="text-[11px] text-[var(--nl-text-muted)]">
              Storage & Bandwidth · FOV Placement Visualizer · Cable/PoE Drop · Rack & Labels · BOM & Cost
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg border border-[var(--nl-border)] text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-3 py-2 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] flex gap-1.5 overflow-x-auto">
          {[
            { id: 'storage' as const, label: 'Storage & Bandwidth', icon: HardDrive },
            { id: 'fov' as const, label: 'Camera FOV Planner', icon: Camera },
            { id: 'cables' as const, label: 'Cable & PoE Drop', icon: Calculator },
            { id: 'rack' as const, label: 'Rack & Labels', icon: Server },
            { id: 'bom' as const, label: 'BOM & Cost', icon: Wrench },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  tab === t.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-[var(--nl-text-secondary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-4 text-xs space-y-4">
          {tab === 'storage' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-3">
                <div className="font-semibold">Live Canvas Cameras ({diagnostics.totalCameras} Cameras)</div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-[var(--nl-text-muted)] mb-1">Retention (Days)</label>
                    <input type="number" min={1} max={365} value={retentionDays} onChange={(e) => setRetentionDays(Number(e.target.value) || 30)} className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--nl-text-muted)] mb-1">Motion Duty (%)</label>
                    <input type="number" min={10} max={100} value={motionPct} onChange={(e) => setMotionPct(Number(e.target.value) || 100)} className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--nl-text-muted)] mb-1">RAID Mode</label>
                    <select value={raidMode} onChange={(e) => setRaidMode(e.target.value as 'single' | 'raid1' | 'raid5')} className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                      <option value="single">Single Disk</option>
                      <option value="raid1">RAID 1 (Mirror 2×)</option>
                      <option value="raid5">RAID 5 (Parity 1.33×)</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="p-2 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                    <div className="text-[10px] text-[var(--nl-text-muted)]">Total Bandwidth</div>
                    <div className="text-base font-bold font-mono text-sky-500">{liveCalc.totalBandwidthMbps} Mbps</div>
                  </div>
                  <div className="p-2 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                    <div className="text-[10px] text-[var(--nl-text-muted)]">Daily Storage</div>
                    <div className="text-base font-bold font-mono">{liveCalc.dailyGb} GB</div>
                  </div>
                  <div className="p-2 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                    <div className="text-[10px] text-[var(--nl-text-muted)]">HDD Required</div>
                    <div className="text-base font-bold font-mono text-amber-500">{liveCalc.rawTbRecommended} TB</div>
                  </div>
                  <div className="p-2 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                    <div className="text-[10px] text-[var(--nl-text-muted)]">PoE Load</div>
                    <div className="text-base font-bold font-mono text-cyan-500">{liveCalc.totalPoeWatts} W</div>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-3">
                <div className="font-semibold">What-If CCTV Estimator</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input type="number" min={1} max={128} value={customCams} onChange={(e) => setCustomCams(Number(e.target.value) || 1)} className="px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono" />
                  <select value={customRes} onChange={(e) => setCustomRes(e.target.value as typeof customRes)} className="px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                    <option value="720p">720p</option><option value="1080p">1080p</option><option value="4MP">4MP</option><option value="4K">4K</option>
                  </select>
                  <select value={customFps} onChange={(e) => setCustomFps(Number(e.target.value) as 15 | 25 | 30)} className="px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                    <option value={15}>15 FPS</option><option value={25}>25 FPS</option><option value={30}>30 FPS</option>
                  </select>
                  <select value={customCodec} onChange={(e) => setCustomCodec(e.target.value as 'H.264' | 'H.265')} className="px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                    <option value="H.265">H.265</option><option value="H.264">H.264</option>
                  </select>
                </div>
                <div className="text-[11px] font-mono text-[var(--nl-text-secondary)]">
                  Per Cam: <strong>{manualCalc.perCameraMbps} Mbps</strong> · Total: <strong>{manualCalc.totalBandwidthMbps} Mbps</strong> · Recommended Raw Storage ({retentionDays}d): <strong>{manualCalc.rawTbRecommended} TB</strong> · Est. Days on 4TB: <strong>{manualCalc.estimatedDaysOn4Tb} days</strong>
                </div>
              </div>
            </div>
          )}

          {tab === 'fov' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-3">
                <h4 className="font-semibold">Camera Field-of-View Cone Simulator</h4>
                <div>
                  <div className="flex justify-between"><span>Horizontal FOV Angle</span><span className="font-mono">{fovDeg}°</span></div>
                  <input type="range" min={35} max={140} value={fovDeg} onChange={(e) => setFovDeg(Number(e.target.value))} className="w-full" />
                </div>
                <div>
                  <div className="flex justify-between"><span>Detection Distance</span><span className="font-mono">{fovDist}m</span></div>
                  <input type="range" min={5} max={60} value={fovDist} onChange={(e) => setFovDist(Number(e.target.value))} className="w-full" />
                </div>
                <p className="text-[11px] text-[var(--nl-text-muted)]">
                  2.8mm lens ≈ 95–110° wide · 4mm lens ≈ 78–85° · 6mm lens ≈ 50–55° · 12mm lens ≈ 25–30° narrow.
                </p>
              </div>
              <div className="flex justify-center p-3 rounded-xl bg-slate-900 border border-slate-700">
                <svg viewBox="0 0 300 180" className="w-full max-w-sm">
                  <path d={`M 150 155 L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`} fill="rgba(14,165,233,0.28)" stroke="#38bdf8" strokeWidth="2" />
                  <circle cx="150" cy="155" r="7" fill="#38bdf8" />
                  <text x="150" y="174" textAnchor="middle" fill="#cbd5e1" fontSize="11">CAM · {fovDeg}° · {fovDist}m</text>
                </svg>
              </div>
            </div>
          )}

          {tab === 'cables' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2">
                <div className="flex justify-between"><span>Cat6 PoE Run Length</span><span className="font-mono">{cableLen}m</span></div>
                <input type="range" min={5} max={150} value={cableLen} onChange={(e) => setCableLen(Number(e.target.value))} className="w-full" />
                <div className={`text-[11px] font-semibold ${cableRes.withinSpec ? 'text-emerald-500' : 'text-red-500'}`}>
                  {cableRes.recommendedAction} (Est. PoE voltage drop: {cableRes.poeVoltageDropPct}%)
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2">
                <h4 className="font-semibold">Live Switch / NVR PoE Budget Summary</h4>
                {Object.entries(diagnostics.switchPoeUsage).length === 0 ? 'No PoE switches or NVRs placed.' : Object.entries(diagnostics.switchPoeUsage).map(([id, u]) => {
                  const dev = topology.devices.find((d) => d.id === id);
                  return (
                    <div key={id} className="flex justify-between font-mono text-[11px] border-b border-[var(--nl-border)]/40 pb-1">
                      <span>{dev?.name || id}</span>
                      <span className={u.overloaded ? 'text-red-500 font-bold' : 'text-cyan-500'}>
                        {u.usedWatts}W / {u.budgetWatts}W (Avail: {u.availableWatts}W)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'rack' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2">
                <h4 className="font-semibold">CCTV Rack Layout (U-Slots)</h4>
                <div className="space-y-1 font-mono text-[11px]">
                  {rack.length === 0 ? 'No rack devices.' : rack.map((s) => (
                    <div key={s.unit} className="p-1.5 rounded bg-slate-900 text-slate-100 border border-slate-700 flex justify-between">
                      <span>U{s.unit}: {s.label}</span>
                      {s.ports && <span className="text-sky-400">{s.ports}P</span>}
                    </div>
                  ))}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold">CCTV Cable Labels ({labels.length})</h4>
                  <button type="button" onClick={() => downloadCsv('prasatek-cctv-labels.csv', [['Label', 'Source', 'Target', 'Cable'], ...labels.map((l) => [l.labelId, l.source, l.target, l.cable])])} className="flex items-center gap-1 px-2 py-1 rounded bg-sky-600 text-white text-[10px] font-semibold">
                    <Download className="w-3 h-3" /> Export CSV
                  </button>
                </div>
                <div className="space-y-1 max-h-56 overflow-y-auto font-mono text-[10px]">
                  {labels.map((l) => (
                    <div key={l.labelId} className="border-b border-[var(--nl-border)]/40 pb-1">
                      <strong>{l.labelId}</strong>: {l.source} → {l.target} ({l.cable})
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'bom' && (
            <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-semibold">CCTV Bill of Materials (BOM) & Estimate</h4>
                  <div className="text-[11px] text-[var(--nl-text-muted)]">Indicative USD pricing generated from live topology</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold font-mono text-emerald-500">${bom.totalUsd.toLocaleString()}</span>
                  <button type="button" onClick={() => downloadCsv('prasatek-cctv-bom.csv', [['SKU', 'Item', 'Qty', 'Unit USD', 'Subtotal'], ...bom.items.map((i) => [i.sku, i.item, String(i.qty), String(i.unitUsd), String(i.subtotalUsd)])])} className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-sky-600 text-white text-xs font-semibold">
                    <Download className="w-3.5 h-3.5" /> CSV
                  </button>
                </div>
              </div>
              <div className="rounded-lg border border-[var(--nl-border)] overflow-x-auto">
                <table className="w-full text-[11px] text-left">
                  <thead className="bg-[var(--nl-bg-surface-2)] border-b border-[var(--nl-border)] text-[var(--nl-text-muted)]">
                    <tr><th className="p-2">SKU</th><th className="p-2">Item</th><th className="p-2">Qty</th><th className="p-2">Unit</th><th className="p-2">Subtotal</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--nl-border)]/50 font-mono">
                    {bom.items.map((i) => (
                      <tr key={i.sku}><td className="p-2">{i.sku}</td><td className="p-2 font-sans">{i.item}</td><td className="p-2">{i.qty}</td><td className="p-2">${i.unitUsd}</td><td className="p-2 font-semibold">${i.subtotalUsd}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
