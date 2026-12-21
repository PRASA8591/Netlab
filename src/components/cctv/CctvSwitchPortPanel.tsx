import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Unplug, Zap } from 'lucide-react';
import {
  applyCctvSwitchResize,
  getCctvSwitchAccessPorts,
  getCctvSwitchUplinkPorts,
  MAX_SWITCH_PORTS,
  MIN_SWITCH_PORTS,
  planCctvSwitchResize,
  SWITCH_PORT_PRESETS,
  type SwitchResizePlan,
} from '../../engine/switchPortEngine';
import type {
  CctvDevice,
  CctvPort,
  CctvSystemDiagnostics,
  CctvTopologyState,
} from '../../types/cctv';

interface CctvSwitchPortPanelProps {
  device: CctvDevice;
  topology: CctvTopologyState;
  diagnostics: CctvSystemDiagnostics;
  readOnly?: boolean;
  onUpdateDevice: (updated: CctvDevice) => void;
  onReplaceTopology?: (nextTopology: CctvTopologyState) => void;
  onDisconnectLink: (connectionId: string) => void;
}

export const CctvSwitchPortPanel: React.FC<CctvSwitchPortPanelProps> = ({
  device,
  topology,
  diagnostics,
  readOnly = false,
  onUpdateDevice,
  onReplaceTopology,
  onDisconnectLink,
}) => {
  const accessPorts = useMemo(() => getCctvSwitchAccessPorts(device), [device]);
  const uplinkPorts = useMemo(() => getCctvSwitchUplinkPorts(device), [device]);
  const [customCount, setCustomCount] = useState(String(accessPorts.length));
  const [pendingPlan, setPendingPlan] = useState<SwitchResizePlan | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedPortId, setSelectedPortId] = useState<string | null>(accessPorts[0]?.id || null);

  const poeUsage = diagnostics.switchPoeUsage[device.id];
  const isPoe = Boolean(device.switchConfig?.isPoe);
  const globalPoeOn = device.switchConfig?.poeEnabled !== false;
  const budget = device.switchConfig?.poeBudgetWatts ?? (isPoe ? 120 : 0);

  const applyResize = (target: number, confirmRemove = false) => {
    setFeedback(null);
    const plan = planCctvSwitchResize(device, target, topology.devices, topology.connections);
    if (plan.currentCount === plan.targetCount) {
      setPendingPlan(null);
      return;
    }
    if (plan.requiresConfirmation && !confirmRemove) {
      setPendingPlan(plan);
      return;
    }
    const res = applyCctvSwitchResize(
      device,
      target,
      topology.devices,
      topology.connections,
      confirmRemove
    );
    if (!res.ok) return;
    if (onReplaceTopology) {
      onReplaceTopology({
        ...topology,
        devices: topology.devices.map((d) => (d.id === device.id ? res.device : d)),
        connections: res.connections,
      });
    } else {
      onUpdateDevice(res.device);
    }
    setCustomCount(String(res.plan.targetCount));
    setPendingPlan(null);
    setFeedback(
      res.removedConnectionIds.length > 0
        ? `Resized to ${res.plan.targetCount}P. Disconnected ${res.removedConnectionIds.length} link(s).`
        : `Updated to ${res.plan.targetCount} ports. Existing links preserved.`
    );
  };

  const updatePort = (portId: string, patch: Partial<CctvPort>) => {
    onUpdateDevice({
      ...device,
      ports: device.ports.map((p) => (p.id === portId ? { ...p, ...patch } : p)),
    });
  };

  const selectedPort =
    device.ports.find((p) => p.id === selectedPortId) || device.ports[0] || null;
  const selectedConn = selectedPort
    ? topology.connections.find(
        (c) =>
          (c.sourceDeviceId === device.id && c.sourcePortId === selectedPort.id) ||
          (c.targetDeviceId === device.id && c.targetPortId === selectedPort.id)
      )
    : undefined;
  const selectedPeer = selectedConn
    ? topology.devices.find(
        (d) =>
          d.id ===
          (selectedConn.sourceDeviceId === device.id
            ? selectedConn.targetDeviceId
            : selectedConn.sourceDeviceId)
      )
    : undefined;

  return (
    <div className="space-y-3 pt-2 border-t border-[var(--nl-border)]">
      {/* Dynamic Port Count Selector */}
      <div className="p-2.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold">Port Count ({accessPorts.length}P)</span>
          <span className="font-mono text-[10px] text-[var(--nl-text-muted)]">
            +{uplinkPorts.length} uplink
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {SWITCH_PORT_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={readOnly}
              onClick={() => applyResize(preset)}
              className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                accessPorts.length === preset
                  ? 'bg-sky-600 text-white border-sky-500'
                  : 'bg-[var(--nl-bg-app)] border-[var(--nl-border)] hover:border-sky-500/50'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>
        {!readOnly && (
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={MIN_SWITCH_PORTS}
              max={MAX_SWITCH_PORTS}
              value={customCount}
              onChange={(e) => setCustomCount(e.target.value)}
              className="w-16 px-1.5 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded text-[11px] font-mono"
            />
            <button
              type="button"
              onClick={() => applyResize(Number(customCount))}
              className="px-2 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded text-[11px] font-semibold"
            >
              Set Custom
            </button>
          </div>
        )}
        {feedback && (
          <div className="flex items-center gap-1 text-[10px] text-emerald-500">
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
      </div>

      {/* Destructive Shrink Confirmation */}
      {pendingPlan && (
        <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/50 space-y-2 text-[11px]">
          <div className="flex items-start gap-1.5 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                {pendingPlan.affectedConnections.length} active link(s) above port {pendingPlan.targetCount}
              </div>
              <div className="text-[10px] mt-0.5">
                {pendingPlan.affectedConnections.map((a) => `${a.portName}→${a.peerDeviceName}`).join(', ')}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setPendingPlan(null)}
              className="px-2 py-0.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] text-[10px]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => applyResize(pendingPlan.targetCount, true)}
              className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-semibold"
            >
              Disconnect & Resize
            </button>
          </div>
        </div>
      )}

      {/* PoE Budget & Master Toggle */}
      {isPoe ? (
        <div className="p-2.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1 font-semibold text-cyan-500 text-[11px]">
              <Zap className="w-3.5 h-3.5" />
              <span>PoE Power</span>
            </span>
            <label className="flex items-center gap-1 text-[10px] cursor-pointer">
              <input
                type="checkbox"
                disabled={readOnly}
                checked={globalPoeOn}
                onChange={(e) =>
                  onUpdateDevice({
                    ...device,
                    switchConfig: { ...device.switchConfig!, poeEnabled: e.target.checked },
                  })
                }
              />
              <span>{globalPoeOn ? 'ON' : 'OFF'}</span>
            </label>
          </div>
          <div className="flex justify-between text-[10px] font-mono">
            <span>Used: {poeUsage?.usedWatts || 0}W</span>
            <span className="text-emerald-500">Avail: {poeUsage?.availableWatts ?? budget}W</span>
            <span>Max: {budget}W</span>
          </div>
          <div className="h-2 rounded-full bg-[var(--nl-bg-app)] overflow-hidden">
            <div
              className={`h-full transition-all ${
                poeUsage?.overloaded ? 'bg-red-500' : 'bg-cyan-500'
              }`}
              style={{
                width: `${Math.min(100, Math.round(((poeUsage?.usedWatts || 0) / Math.max(1, budget)) * 100))}%`,
              }}
            />
          </div>
          <select
            disabled={readOnly}
            value={budget}
            onChange={(e) =>
              onUpdateDevice({
                ...device,
                switchConfig: {
                  ...device.switchConfig!,
                  poeBudgetWatts: Number(e.target.value),
                },
              })
            }
            className="w-full px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded text-[11px]"
          >
            <option value={30}>30W (Light PoE)</option>
            <option value={60}>60W (Standard 8-Port PoE)</option>
            <option value={120}>120W (PoE+ 8–16 Port)</option>
            <option value={240}>240W (Enterprise 24-Port PoE+)</option>
            <option value={370}>370W (24–48 Port PoE++)</option>
            <option value={740}>740W (48-Port High-Density PoE++)</option>
          </select>
          {poeUsage?.overloaded && (
            <p className="text-[10px] text-red-500">
              PoE wattage exceeded! Increase budget or enable 12V local adapters on cameras.
            </p>
          )}
        </div>
      ) : (
        <div className="p-2 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] text-[10px] text-[var(--nl-text-muted)]">
          Non-PoE Ethernet Switch. Connected IP cameras require 12V local adapters.
        </div>
      )}

      {/* Scrollable Compact Visual Port Grid */}
      <div className="p-2 rounded-lg bg-slate-900 border border-slate-700 space-y-1.5">
        <div className="text-[10px] text-slate-400 flex justify-between font-mono">
          <span>Ports ({device.ports.length})</span>
          <span>Tap port to edit</span>
        </div>
        <div className="grid grid-cols-4 gap-1 max-h-36 overflow-y-auto pr-0.5">
          {device.ports.map((port) => {
            const conn = topology.connections.find(
              (c) =>
                (c.sourceDeviceId === device.id && c.sourcePortId === port.id) ||
                (c.targetDeviceId === device.id && c.targetPortId === port.id)
            );
            const up = Boolean(conn && diagnostics.connectionStates[conn.id]?.up);
            const watts = poeUsage?.perPortWatts?.[port.id] || 0;
            const active = selectedPort?.id === port.id;
            return (
              <button
                key={port.id}
                type="button"
                onClick={() => setSelectedPortId(port.id)}
                className={`p-1 rounded border text-left font-mono text-[9px] transition-colors ${
                  active
                    ? 'border-sky-400 bg-sky-500/25 text-white'
                    : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      port.adminUp === false
                        ? 'bg-red-500'
                        : up
                        ? 'bg-emerald-400'
                        : 'bg-slate-600'
                    }`}
                  />
                  {port.poeCapable && port.poeEnabled !== false && globalPoeOn && (
                    <Zap className="w-2.5 h-2.5 text-cyan-400" />
                  )}
                </div>
                <div className="truncate mt-0.5">{port.name}</div>
                {watts > 0 && <div className="text-[8px] text-cyan-300">{watts}W</div>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Port Mini Controls */}
      {selectedPort && (
        <div className="p-2.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="font-mono font-semibold text-sky-500">{selectedPort.name}</span>
            <span className="text-[10px] text-[var(--nl-text-muted)]">
              {selectedPeer ? `→ ${selectedPeer.name}` : 'Free'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={readOnly}
              onClick={() => updatePort(selectedPort.id, { adminUp: selectedPort.adminUp === false })}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                selectedPort.adminUp === false
                  ? 'border-red-500/40 text-red-500 bg-red-500/10'
                  : 'border-emerald-500/40 text-emerald-500 bg-emerald-500/10'
              }`}
            >
              {selectedPort.adminUp === false ? 'Port Disabled' : 'Port Enabled'}
            </button>
            {selectedPort.poeCapable && (
              <button
                type="button"
                disabled={readOnly}
                onClick={() => updatePort(selectedPort.id, { poeEnabled: selectedPort.poeEnabled === false })}
                className="px-2 py-0.5 rounded border border-cyan-500/40 text-cyan-500 bg-cyan-500/10 text-[10px] font-semibold"
              >
                PoE: {selectedPort.poeEnabled === false ? 'OFF' : 'ON'}
              </button>
            )}
            {selectedConn && !readOnly && (
              <button
                type="button"
                onClick={() => onDisconnectLink(selectedConn.id)}
                className="flex items-center gap-0.5 px-2 py-0.5 rounded border border-red-500/40 text-red-500 text-[10px]"
              >
                <Unplug className="w-2.5 h-2.5" />
                <span>Unplug</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <select
              disabled={readOnly}
              value={selectedPort.speedMbps || 1000}
              onChange={(e) => updatePort(selectedPort.id, { speedMbps: Number(e.target.value) as 10 | 100 | 1000 | 10000 })}
              className="px-1.5 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded text-[10px]"
            >
              <option value={10}>10 Mbps</option>
              <option value={100}>100 Mbps</option>
              <option value={1000}>1 Gbps</option>
              <option value={10000}>10 Gbps</option>
            </select>
            <select
              disabled={readOnly}
              value={selectedPort.duplex || 'auto'}
              onChange={(e) => updatePort(selectedPort.id, { duplex: e.target.value as 'auto' | 'full' | 'half' })}
              className="px-1.5 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded text-[10px]"
            >
              <option value="auto">Auto Duplex</option>
              <option value="full">Full Duplex</option>
              <option value="half">Half Duplex</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
