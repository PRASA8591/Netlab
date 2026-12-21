import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Shield,
  Unplug,
  Zap,
} from 'lucide-react';
import {
  applyNetworkSwitchResize,
  evaluateNetworkSwitchPoe,
  getNetworkSwitchAccessPorts,
  getNetworkSwitchPortCount,
  getNetworkSwitchUplinkPorts,
  MAX_SWITCH_PORTS,
  MIN_SWITCH_PORTS,
  planNetworkSwitchResize,
  SWITCH_PORT_PRESETS,
  type SwitchResizePlan,
} from '../../engine/switchPortEngine';
import type {
  NetworkConnection,
  NetworkDevice,
  NetworkInterface,
} from '../../types/network';

interface SwitchPortManagerPanelProps {
  device: NetworkDevice;
  allDevices: NetworkDevice[];
  connections: NetworkConnection[];
  onUpdateDevice: (updated: NetworkDevice) => void;
  onReplaceTopology?: (updatedDevice: NetworkDevice, nextConnections: NetworkConnection[]) => void;
  onDisconnectConnection?: (connectionId: string) => void;
}

export const SwitchPortManagerPanel: React.FC<SwitchPortManagerPanelProps> = ({
  device,
  allDevices,
  connections,
  onUpdateDevice,
  onReplaceTopology,
  onDisconnectConnection,
}) => {
  const currentPortCount = getNetworkSwitchPortCount(device);
  const [customCount, setCustomCount] = useState<string>(String(currentPortCount));
  const [pendingPlan, setPendingPlan] = useState<SwitchResizePlan | null>(null);
  const [selectedPortId, setSelectedPortId] = useState<string | null>(
    device.interfaces[0]?.id ?? null
  );
  const [resizeFeedback, setResizeFeedback] = useState<string | null>(null);

  const accessPorts = useMemo(() => getNetworkSwitchAccessPorts(device), [device]);
  const uplinkPorts = useMemo(() => getNetworkSwitchUplinkPorts(device), [device]);
  const poeSummary = useMemo(
    () => evaluateNetworkSwitchPoe(device, allDevices, connections),
    [device, allDevices, connections]
  );

  const devMap = useMemo(() => new Map(allDevices.map((d) => [d.id, d])), [allDevices]);

  const getPortLinkInfo = (iface: NetworkInterface) => {
    const conn = connections.find(
      (c) =>
        (c.sourceDeviceId === device.id && c.sourceInterfaceId === iface.id) ||
        (c.targetDeviceId === device.id && c.targetInterfaceId === iface.id)
    );
    if (!conn) {
      return { connected: false, peerName: '—', peerPort: '—', connId: undefined, cable: undefined, up: false };
    }
    const isSrc = conn.sourceDeviceId === device.id;
    const peer = devMap.get(isSrc ? conn.targetDeviceId : conn.sourceDeviceId);
    const peerIf = peer?.interfaces.find(
      (p) => p.id === (isSrc ? conn.targetInterfaceId : conn.sourceInterfaceId)
    );
    const up = Boolean(device.powerOn && iface.adminUp && peer?.powerOn && peerIf?.adminUp !== false);
    return {
      connected: true,
      peerName: peer?.name || 'Unknown',
      peerPort: peerIf?.name || 'Port',
      connId: conn.id,
      cable: conn.cableType,
      up,
    };
  };

  const handleRequestResize = (target: number) => {
    setResizeFeedback(null);
    const plan = planNetworkSwitchResize(device, target, allDevices, connections);
    if (plan.currentCount === plan.targetCount) {
      setPendingPlan(null);
      return;
    }
    if (plan.requiresConfirmation) {
      setPendingPlan(plan);
      return;
    }
    const res = applyNetworkSwitchResize(device, target, allDevices, connections, false);
    if (res.ok) {
      if (onReplaceTopology) {
        onReplaceTopology(res.device, res.connections);
      } else {
        onUpdateDevice(res.device);
      }
      setCustomCount(String(res.plan.targetCount));
      setPendingPlan(null);
      setResizeFeedback(
        `Port count updated from ${res.plan.currentCount} to ${res.plan.targetCount}. All existing connections preserved.`
      );
    }
  };

  const handleConfirmDestructiveResize = () => {
    if (!pendingPlan) return;
    const res = applyNetworkSwitchResize(
      device,
      pendingPlan.targetCount,
      allDevices,
      connections,
      true
    );
    if (res.ok) {
      if (onReplaceTopology) {
        onReplaceTopology(res.device, res.connections);
      } else {
        onUpdateDevice(res.device);
      }
      setCustomCount(String(res.plan.targetCount));
      setPendingPlan(null);
      setResizeFeedback(
        `Resized to ${res.plan.targetCount} ports. Removed ${res.removedConnectionIds.length} connection(s) above port ${res.plan.targetCount}.`
      );
    }
  };

  const updateInterface = (ifaceId: string, patch: Partial<NetworkInterface>) => {
    onUpdateDevice({
      ...device,
      interfaces: device.interfaces.map((i) => (i.id === ifaceId ? { ...i, ...patch } : i)),
    });
  };

  const selectedPort =
    device.interfaces.find((i) => i.id === selectedPortId) || device.interfaces[0] || null;
  const selectedLink = selectedPort ? getPortLinkInfo(selectedPort) : null;
  const poeEnabled = Boolean(device.switchConfig?.poeEnabled);
  const poeBudget = device.switchConfig?.poeBudgetWatts ?? 120;
  const poePct = poeBudget > 0 ? Math.min(100, Math.round((poeSummary.usedWatts / poeBudget) * 100)) : 0;

  return (
    <div className="space-y-4">
      {/* Top Row: Port Count Config & PoE Budget */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Dynamic Port Configuration */}
        <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--nl-text-primary)]">
              Port Configuration ({accessPorts.length} Access + {uplinkPorts.length} Uplink/Mgmt)
            </h4>
            <span className="text-[11px] font-mono text-sky-500">
              {MIN_SWITCH_PORTS}–{MAX_SWITCH_PORTS} ports
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SWITCH_PORT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleRequestResize(preset)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold border transition-colors ${
                  accessPorts.length === preset
                    ? 'bg-sky-600 text-white border-sky-500'
                    : 'bg-[var(--nl-bg-surface)] border-[var(--nl-border)] text-[var(--nl-text-secondary)] hover:border-sky-500/60'
                }`}
              >
                {preset}P
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-1">
            <label className="text-[11px] text-[var(--nl-text-muted)] shrink-0">Custom:</label>
            <input
              type="number"
              min={MIN_SWITCH_PORTS}
              max={MAX_SWITCH_PORTS}
              value={customCount}
              onChange={(e) => setCustomCount(e.target.value)}
              className="w-20 px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-md text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => handleRequestResize(Number(customCount))}
              className="px-3 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded-md text-xs font-semibold"
            >
              Apply Ports
            </button>
          </div>
          {resizeFeedback && (
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-500">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{resizeFeedback}</span>
            </div>
          )}
        </div>

        {/* PoE Budget Panel */}
        <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-500">
              <Zap className="w-3.5 h-3.5" />
              <span>PoE Power Budget</span>
            </span>
            <label className="flex items-center gap-1.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={poeEnabled}
                onChange={(e) =>
                  onUpdateDevice({
                    ...device,
                    switchConfig: {
                      portCount: accessPorts.length,
                      poeEnabled: e.target.checked,
                      poeBudgetWatts: poeBudget,
                      uplinkCount: uplinkPorts.filter((u) => u.medium !== 'console').length,
                    },
                    interfaces: device.interfaces.map((i) =>
                      i.poeCapable ? { ...i, poeEnabled: e.target.checked } : i
                    ),
                  })
                }
              />
              <span className="font-semibold">{poeEnabled ? 'Enabled' : 'Disabled'}</span>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
              <div className="text-[10px] text-[var(--nl-text-muted)]">Used</div>
              <div className={`text-xs font-mono font-semibold ${poeSummary.overloaded ? 'text-red-500' : 'text-cyan-500'}`}>
                {poeSummary.usedWatts}W
              </div>
            </div>
            <div className="p-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
              <div className="text-[10px] text-[var(--nl-text-muted)]">Available</div>
              <div className="text-xs font-mono font-semibold text-emerald-500">
                {poeSummary.availableWatts}W
              </div>
            </div>
            <div className="p-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
              <div className="text-[10px] text-[var(--nl-text-muted)]">Budget</div>
              <select
                value={poeBudget}
                onChange={(e) =>
                  onUpdateDevice({
                    ...device,
                    switchConfig: {
                      portCount: accessPorts.length,
                      poeEnabled,
                      poeBudgetWatts: Number(e.target.value),
                      uplinkCount: uplinkPorts.filter((u) => u.medium !== 'console').length,
                    },
                  })
                }
                className="w-full bg-transparent text-xs font-mono font-semibold text-center focus:outline-none"
              >
                {[30, 60, 120, 240, 370, 740].map((w) => (
                  <option key={w} value={w}>{w}W</option>
                ))}
              </select>
            </div>
          </div>

          <div className="h-2 rounded-full bg-[var(--nl-bg-surface)] overflow-hidden">
            <div
              className={`h-full transition-all ${
                poeSummary.overloaded ? 'bg-red-500' : poePct > 80 ? 'bg-amber-500' : 'bg-cyan-500'
              }`}
              style={{ width: `${poePct}%` }}
            />
          </div>
          {poeSummary.overloaded && (
            <p className="text-[11px] text-red-500 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>PoE budget exceeded ({poeSummary.usedWatts}W / {poeBudget}W). Increase budget or disable PoE on excess ports.</span>
            </p>
          )}
        </div>
      </div>

      {/* Destructive Resize Confirmation Banner */}
      {pendingPlan && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/50 space-y-2">
          <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold">
                Warning: Reducing ports to {pendingPlan.targetCount} affects {pendingPlan.affectedConnections.length} active connection(s)
              </div>
              <p className="text-[11px]">
                Highest occupied port is <strong>Fa0/{pendingPlan.highestOccupiedPort}</strong>. The following links will be disconnected if you confirm:
              </p>
              <ul className="list-disc list-inside text-[11px] font-mono">
                {pendingPlan.affectedConnections.map((a) => (
                  <li key={a.connectionId}>
                    {a.portName} → {a.peerDeviceName} ({a.peerPortName})
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={() => setPendingPlan(null)}
              className="px-3 py-1 rounded-md text-xs border border-[var(--nl-border)] bg-[var(--nl-bg-surface)]"
            >
              Cancel (Keep Connections)
            </button>
            <button
              type="button"
              disabled={!onReplaceTopology}
              onClick={handleConfirmDestructiveResize}
              className="px-3 py-1 rounded-md text-xs font-semibold bg-red-600 hover:bg-red-500 text-white disabled:opacity-50"
            >
              Disconnect & Resize to {pendingPlan.targetCount}P
            </button>
          </div>
        </div>
      )}

      {/* Visual Rack Switch Faceplate */}
      <div className="p-3 rounded-xl bg-slate-900 border border-slate-700 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-slate-300">
          <span className="font-mono font-semibold">
            {device.name} · {device.model} ({accessPorts.length}-Port Chassis)
          </span>
          <span className="text-slate-400">Click any port below to inspect or configure</span>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="flex items-center gap-3 min-w-max">
            {/* Access RJ45 Grid in 2 Rows */}
            <div
              className="grid grid-flow-col grid-rows-2 gap-1.5"
            >
              {accessPorts.map((iface) => {
                const link = getPortLinkInfo(iface);
                const poe = poeSummary.perPort[iface.id];
                const isSelected = selectedPort?.id === iface.id;
                return (
                  <button
                    key={iface.id}
                    type="button"
                    onClick={() => setSelectedPortId(iface.id)}
                    title={`${iface.name} | ${link.connected ? link.peerName : 'Unconnected'} | VLAN ${iface.accessVlan || 1}`}
                    className={`w-10 h-11 rounded border flex flex-col items-center justify-between p-1 transition-all ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/25 ring-1 ring-sky-400'
                        : 'border-slate-700 bg-slate-800 hover:border-slate-500'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          !iface.adminUp
                            ? 'bg-red-500'
                            : link.up
                            ? 'bg-emerald-400'
                            : link.connected
                            ? 'bg-amber-400'
                            : 'bg-slate-600'
                        }`}
                      />
                      {poe?.status === 'delivering' && (
                        <Zap className="w-2.5 h-2.5 text-cyan-400" />
                      )}
                      {poe?.status === 'overloaded' && (
                        <Zap className="w-2.5 h-2.5 text-red-400" />
                      )}
                    </div>
                    <span className="text-[9px] font-mono text-slate-200 leading-none">
                      {iface.name.replace('Fa0/', '')}
                    </span>
                    <span className="text-[8px] font-mono text-slate-400 leading-none">
                      {iface.vlanMode === 'trunk' ? 'TRK' : `V${iface.accessVlan || 1}`}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Separator + Uplink/SFP Ports */}
            <div className="h-24 w-px bg-slate-700" />
            <div className="flex items-center gap-1.5">
              {uplinkPorts.map((iface) => {
                const link = getPortLinkInfo(iface);
                const isSelected = selectedPort?.id === iface.id;
                return (
                  <button
                    key={iface.id}
                    type="button"
                    onClick={() => setSelectedPortId(iface.id)}
                    className={`w-12 h-11 rounded border flex flex-col items-center justify-between p-1 transition-all ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/25 ring-1 ring-sky-400'
                        : 'border-slate-600 bg-slate-800/80 hover:border-slate-400'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full self-start ${
                        !iface.adminUp ? 'bg-red-500' : link.up ? 'bg-emerald-400' : 'bg-slate-600'
                      }`}
                    />
                    <span className="text-[9px] font-mono text-amber-300 leading-none">
                      {iface.name}
                    </span>
                    <span className="text-[8px] font-mono text-slate-400 leading-none">
                      {iface.medium.toUpperCase()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Selected Port Detail Editor */}
      {selectedPort && selectedLink && (
        <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h5 className="text-xs font-semibold font-mono text-sky-500">
                Port Inspector: {selectedPort.name}
              </h5>
              <p className="text-[11px] text-[var(--nl-text-muted)]">
                {selectedLink.connected
                  ? `Connected to ${selectedLink.peerName} (${selectedLink.peerPort}) via ${selectedLink.cable}`
                  : 'Unconnected — use Connect tool on canvas to attach a device'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateInterface(selectedPort.id, { adminUp: !selectedPort.adminUp })}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold border ${
                  selectedPort.adminUp
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500'
                    : 'bg-red-500/15 border-red-500/40 text-red-500'
                }`}
              >
                {selectedPort.adminUp ? 'Admin: UP' : 'Admin: SHUTDOWN'}
              </button>
              {selectedLink.connected && selectedLink.connId && onDisconnectConnection && (
                <button
                  type="button"
                  onClick={() => onDisconnectConnection(selectedLink.connId!)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] border border-red-500/40 text-red-500 hover:bg-red-500/10"
                >
                  <Unplug className="w-3 h-3" />
                  <span>Disconnect</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
            <div>
              <label className="block text-[10px] text-[var(--nl-text-muted)] mb-1">Mode</label>
              <select
                value={selectedPort.vlanMode || 'access'}
                onChange={(e) =>
                  updateInterface(selectedPort.id, {
                    vlanMode: e.target.value as 'access' | 'trunk',
                  })
                }
                className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs"
              >
                <option value="access">Access</option>
                <option value="trunk">Trunk (802.1Q)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[var(--nl-text-muted)] mb-1">Access VLAN</label>
              <select
                disabled={selectedPort.vlanMode === 'trunk'}
                value={selectedPort.accessVlan || 1}
                onChange={(e) =>
                  updateInterface(selectedPort.id, { accessVlan: Number(e.target.value) })
                }
                className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs disabled:opacity-50"
              >
                {(device.vlans || [{ id: 1, name: 'default' }]).map((v) => (
                  <option key={v.id} value={v.id}>
                    VLAN {v.id} ({v.name})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[var(--nl-text-muted)] mb-1">Speed</label>
              <select
                value={selectedPort.speedMbps || 1000}
                onChange={(e) =>
                  updateInterface(selectedPort.id, {
                    speedMbps: Number(e.target.value) as 10 | 100 | 1000 | 10000,
                  })
                }
                className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs"
              >
                <option value={10}>10 Mbps</option>
                <option value={100}>100 Mbps</option>
                <option value={1000}>1 Gbps</option>
                <option value={10000}>10 Gbps</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[var(--nl-text-muted)] mb-1">Duplex</label>
              <select
                value={selectedPort.duplex || 'auto'}
                onChange={(e) =>
                  updateInterface(selectedPort.id, {
                    duplex: e.target.value as 'auto' | 'full' | 'half',
                  })
                }
                className="w-full px-2 py-1 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-xs"
              >
                <option value="auto">Auto</option>
                <option value="full">Full</option>
                <option value="half">Half</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[var(--nl-text-muted)] mb-1">PoE Control</label>
              <button
                type="button"
                disabled={!selectedPort.poeCapable}
                onClick={() =>
                  updateInterface(selectedPort.id, {
                    poeEnabled: selectedPort.poeEnabled === false ? true : false,
                  })
                }
                className="w-full px-2 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-xs font-semibold disabled:opacity-45"
              >
                {!selectedPort.poeCapable
                  ? 'N/A (Non-PoE)'
                  : selectedPort.poeEnabled !== false && poeEnabled
                  ? `ON (${poeSummary.perPort[selectedPort.id]?.drawWatts || 0}W)`
                  : 'OFF'}
              </button>
            </div>
          </div>

          {/* Port Security Row */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--nl-border)] text-[11px]">
            <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
              <Shield className="w-3.5 h-3.5 text-amber-500" />
              <input
                type="checkbox"
                checked={Boolean(selectedPort.portSecurity?.enabled)}
                onChange={(e) =>
                  updateInterface(selectedPort.id, {
                    portSecurity: {
                      enabled: e.target.checked,
                      maxMacs: selectedPort.portSecurity?.maxMacs || 1,
                      violation: selectedPort.portSecurity?.violation || 'restrict',
                      allowedMacs: selectedPort.portSecurity?.allowedMacs || [],
                    },
                  })
                }
              />
              <span>Port Security</span>
            </label>
            {selectedPort.portSecurity?.enabled && (
              <>
                <span className="flex items-center gap-1">
                  Max MACs:
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={selectedPort.portSecurity.maxMacs}
                    onChange={(e) =>
                      updateInterface(selectedPort.id, {
                        portSecurity: {
                          ...selectedPort.portSecurity!,
                          maxMacs: Math.max(1, Number(e.target.value) || 1),
                        },
                      })
                    }
                    className="w-12 px-1 py-0.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] font-mono"
                  />
                </span>
                <select
                  value={selectedPort.portSecurity.violation}
                  onChange={(e) =>
                    updateInterface(selectedPort.id, {
                      portSecurity: {
                        ...selectedPort.portSecurity!,
                        violation: e.target.value as 'protect' | 'restrict' | 'shutdown',
                      },
                    })
                  }
                  className="px-1.5 py-0.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]"
                >
                  <option value="protect">Protect</option>
                  <option value="restrict">Restrict</option>
                  <option value="shutdown">Shutdown (err-disabled)</option>
                </select>
              </>
            )}
          </div>
        </div>
      )}

      {/* Scrollable Port Table */}
      <div className="rounded-xl border border-[var(--nl-border)] overflow-x-auto max-h-64 overflow-y-auto">
        <table className="w-full text-[11px] text-left">
          <thead className="sticky top-0 bg-[var(--nl-bg-surface-2)] border-b border-[var(--nl-border)] text-[var(--nl-text-muted)]">
            <tr>
              <th className="p-2">#</th>
              <th className="p-2">Port</th>
              <th className="p-2">Status</th>
              <th className="p-2">Connected To</th>
              <th className="p-2">VLAN / Mode</th>
              <th className="p-2">Speed / Duplex</th>
              <th className="p-2">PoE</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--nl-border)]/50">
            {device.interfaces.map((iface, idx) => {
              const link = getPortLinkInfo(iface);
              const poe = poeSummary.perPort[iface.id];
              return (
                <tr
                  key={iface.id}
                  onClick={() => setSelectedPortId(iface.id)}
                  className={`cursor-pointer hover:bg-[var(--nl-bg-surface-2)]/70 ${
                    selectedPort?.id === iface.id ? 'bg-sky-500/10' : ''
                  }`}
                >
                  <td className="p-2 font-mono text-[var(--nl-text-muted)]">{idx + 1}</td>
                  <td className="p-2 font-mono font-semibold">{iface.name}</td>
                  <td className="p-2">
                    <span
                      className={`font-mono font-semibold ${
                        !iface.adminUp
                          ? 'text-red-500'
                          : link.up
                          ? 'text-emerald-500'
                          : link.connected
                          ? 'text-amber-500'
                          : 'text-[var(--nl-text-muted)]'
                      }`}
                    >
                      {!iface.adminUp ? 'DISABLED' : link.up ? 'CONNECTED' : link.connected ? 'DOWN' : 'FREE'}
                    </span>
                  </td>
                  <td className="p-2 font-mono">
                    {link.connected ? `${link.peerName} (${link.peerPort})` : '—'}
                  </td>
                  <td className="p-2 font-mono">
                    {iface.isL3
                      ? 'Routed L3'
                      : iface.vlanMode === 'trunk'
                      ? 'Trunk'
                      : `VLAN ${iface.accessVlan || 1}`}
                  </td>
                  <td className="p-2 font-mono">
                    {(iface.speedMbps || 1000) >= 1000
                      ? `${(iface.speedMbps || 1000) / 1000}G`
                      : `${iface.speedMbps || 1000}M`}{' '}
                    / {(iface.duplex || 'auto').toUpperCase()}
                  </td>
                  <td className="p-2 font-mono">
                    {!poe?.capable
                      ? 'N/A'
                      : poe.status === 'delivering'
                      ? `${poe.drawWatts}W`
                      : poe.status === 'overloaded'
                      ? `OVER (${poe.drawWatts}W)`
                      : poe.enabled
                      ? 'Ready'
                      : 'Off'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
