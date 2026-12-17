import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Terminal,
  ListOrdered,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Info,
  AlertTriangle,
  Activity,
  Play,
  Pause,
  SkipForward,
  Square,
} from 'lucide-react';
import type {
  NetworkDevice,
  PacketHop,
  SimulationLogEntry,
  SimulationMode,
} from '../../types/network';

interface ConsoleBottomPanelProps {
  devices: NetworkDevice[];
  selectedDeviceId: string | null;
  logs: SimulationLogEntry[];
  simMode: SimulationMode;
  simPackets: PacketHop[];
  simIndex: number;
  simPlaying: boolean;
  simSpeed: number;
  onSimModeChange: (mode: SimulationMode) => void;
  onSimPlayPause: () => void;
  onSimStep: () => void;
  onSimStop: () => void;
  onSimSpeedChange: (speed: number) => void;
  onSelectSimStep: (index: number) => void;
  onClearLogs: () => void;
  onExecuteCommand: (deviceId: string, command: string) => string[];
}

export const ConsoleBottomPanel: React.FC<ConsoleBottomPanelProps> = ({
  devices,
  selectedDeviceId,
  logs,
  simMode,
  simPackets,
  simIndex,
  simPlaying,
  simSpeed,
  onSimModeChange,
  onSimPlayPause,
  onSimStep,
  onSimStop,
  onSimSpeedChange,
  onSelectSimStep,
  onClearLogs,
  onExecuteCommand,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<'console' | 'packets' | 'logs'>('console');
  const [targetDeviceId, setTargetDeviceId] = useState<string>('');
  const [commandInput, setCommandInput] = useState('');
  const [terminalLines, setTerminalLines] = useState<string[]>([
    'PrasaTek NetLab Diagnostic Console — Type "help" for ping, tracert, ipconfig, arp, nslookup, route print, netstat.',
  ]);

  const terminalEndRef = useRef<HTMLDivElement | null>(null);
  const logsEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (selectedDeviceId && devices.some((d) => d.id === selectedDeviceId)) {
      setTargetDeviceId(selectedDeviceId);
    } else if (!devices.some((d) => d.id === targetDeviceId)) {
      setTargetDeviceId(devices[0]?.id || '');
    }
  }, [selectedDeviceId, devices, targetDeviceId]);

  useEffect(() => {
    if (simPackets.length > 0 && simMode === 'simulation') {
      setActiveTab('packets');
      setExpanded(true);
    }
  }, [simPackets, simMode]);

  useEffect(() => {
    if (activeTab === 'console') {
      terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (activeTab === 'logs') {
      logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [terminalLines, logs, activeTab]);

  const activeDevice = devices.find((d) => d.id === targetDeviceId) || null;
  const inspectedPacket = simPackets[simIndex] || simPackets[0] || null;

  const handleRunCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = commandInput.trim();
    if (!cmd) return;

    if (cmd.toLowerCase() === 'clear' || cmd.toLowerCase() === 'cls') {
      setTerminalLines([]);
      setCommandInput('');
      return;
    }

    if (!activeDevice) {
      setTerminalLines((prev) => [
        ...prev,
        `$ ${cmd}`,
        'Error: Select or add a device on the workspace first.',
      ]);
      setCommandInput('');
      return;
    }

    const output = onExecuteCommand(activeDevice.id, cmd);
    setTerminalLines((prev) => [...prev, `${activeDevice.name}> ${cmd}`, ...output]);
    setCommandInput('');
  };

  const renderSeverityIcon = (severity: SimulationLogEntry['severity']) => {
    switch (severity) {
      case 'success':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
      case 'warning':
        return <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
      case 'error':
        return <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />;
      default:
        return <Info className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
    }
  };

  return (
    <section
      className={`shrink-0 bg-[var(--nl-bg-surface-2)] border-t border-[var(--nl-border)] flex flex-col transition-all ${
        expanded ? 'h-56' : 'h-10'
      }`}
    >
      {/* Header Bar */}
      <div className="h-10 shrink-0 px-3 sm:px-4 flex items-center justify-between border-b border-[var(--nl-border)] gap-2 overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('console');
              setExpanded(true);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'console'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Console</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('packets');
              setExpanded(true);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'packets'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Packet Simulation ({simPackets.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('logs');
              setExpanded(true);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'logs'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ListOrdered className="w-3.5 h-3.5" />
            <span>Logs ({logs.length})</span>
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Mode Toggle: Realtime vs Step Simulation */}
          <div className="flex items-center p-0.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-md text-[11px]">
            <button
              type="button"
              onClick={() => onSimModeChange('realtime')}
              className={`px-2 py-0.5 rounded transition-colors ${
                simMode === 'realtime'
                  ? 'bg-emerald-600 text-white font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Realtime
            </button>
            <button
              type="button"
              onClick={() => onSimModeChange('simulation')}
              className={`px-2 py-0.5 rounded transition-colors ${
                simMode === 'simulation'
                  ? 'bg-amber-600 text-white font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Simulation
            </button>
          </div>

          {activeTab === 'console' && expanded && devices.length > 0 && (
            <select
              value={targetDeviceId}
              onChange={(e) => setTargetDeviceId(e.target.value)}
              aria-label="Console target device"
              className="px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded text-xs focus:outline-none focus:border-sky-500"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}

          {activeTab === 'logs' && expanded && logs.length > 0 && (
            <button
              type="button"
              onClick={onClearLogs}
              className="flex items-center gap-1 px-2 py-1 text-xs text-slate-400 hover:text-slate-200 rounded transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="p-1 text-slate-400 hover:text-slate-100 rounded transition-colors"
            aria-label={expanded ? 'Collapse bottom panel' : 'Expand bottom panel'}
          >
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Console Tab */}
      {expanded && activeTab === 'console' && (
        <div className="flex-1 flex flex-col min-h-0 bg-[#070A12]">
          <div className="flex-1 overflow-y-auto px-4 py-2 font-mono text-xs space-y-1 text-slate-300">
            {terminalLines.map((line, i) => (
              <div
                key={i}
                className={
                  line.startsWith('Reply from') || line.includes('success') || line.includes('Trace complete')
                    ? 'text-emerald-300'
                    : line.startsWith('Failure') || line.startsWith('Error') || line.startsWith('Security Drop')
                    ? 'text-red-300'
                    : line.includes('>')
                    ? 'text-sky-300 font-semibold pt-1'
                    : 'text-slate-300'
                }
              >
                {line}
              </div>
            ))}
            <div ref={terminalEndRef} />
          </div>
          <form
            onSubmit={handleRunCommand}
            className="shrink-0 flex items-center gap-2 px-4 py-2 border-t border-slate-800/80 bg-[#090D16]"
          >
            <span className="font-mono text-xs text-sky-400 shrink-0">
              {activeDevice ? `${activeDevice.name}>` : 'NetLab>'}
            </span>
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder='Try "ipconfig", "ping 10.0.2.100", "tracert 10.0.2.100", "nslookup intranet.prasatek.local", "arp -a"'
              className="flex-1 bg-transparent text-xs font-mono text-slate-100 placeholder-slate-600 focus:outline-none"
            />
          </form>
        </div>
      )}

      {/* Packet Simulation Mode & PDU Inspector Tab */}
      {expanded && activeTab === 'packets' && (
        <div className="flex-1 flex flex-col min-h-0 bg-[#070A12]">
          {/* Playback Bar */}
          <div className="shrink-0 px-4 py-1.5 border-b border-slate-800 flex items-center justify-between gap-4 bg-[#0B101B]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={simPackets.length === 0}
                onClick={onSimPlayPause}
                className="flex items-center gap-1 px-2.5 py-1 bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs rounded font-medium"
              >
                {simPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{simPlaying ? 'Pause' : 'Play / Resume'}</span>
              </button>
              <button
                type="button"
                disabled={simPackets.length === 0}
                onClick={onSimStep}
                className="flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-xs rounded"
              >
                <SkipForward className="w-3 h-3" />
                <span>Step</span>
              </button>
              <button
                type="button"
                disabled={simPackets.length === 0}
                onClick={onSimStop}
                className="flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-xs rounded"
              >
                <Square className="w-3 h-3" />
                <span>Stop</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Speed:</span>
              <input
                type="range"
                min={0.5}
                max={3}
                step={0.5}
                value={simSpeed}
                onChange={(e) => onSimSpeedChange(Number(e.target.value))}
                className="w-24 accent-sky-500"
              />
              <span className="font-mono w-8">{simSpeed}x</span>
            </div>
          </div>

          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* Event List */}
            <div className="flex-1 overflow-y-auto border-r border-slate-800">
              {simPackets.length === 0 ? (
                <div className="p-4 text-xs text-slate-500">
                  No captured packet events yet. Trigger a Ping, DHCP, DNS, HTTP, or Print
                  action to observe step-by-step frame and packet forwarding.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#0B101B] text-slate-400 sticky top-0 border-b border-slate-800">
                    <tr>
                      <th className="py-1.5 px-3">Step</th>
                      <th className="py-1.5 px-3">Proto</th>
                      <th className="py-1.5 px-3">Source</th>
                      <th className="py-1.5 px-3">Next Hop</th>
                      <th className="py-1.5 px-3">Action</th>
                      <th className="py-1.5 px-3">Decision / Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {simPackets.map((pkt, idx) => (
                      <tr
                        key={pkt.id}
                        onClick={() => onSelectSimStep(idx)}
                        className={`cursor-pointer transition-colors ${
                          idx === simIndex
                            ? 'bg-sky-600/20 text-sky-200'
                            : 'hover:bg-slate-800/40 text-slate-300'
                        }`}
                      >
                        <td className="py-1.5 px-3 tabular-nums">{idx + 1}</td>
                        <td className="py-1.5 px-3 text-sky-400">{pkt.protocol}</td>
                        <td className="py-1.5 px-3 font-sans">{pkt.fromDeviceName}</td>
                        <td className="py-1.5 px-3 font-sans">{pkt.toDeviceName}</td>
                        <td className="py-1.5 px-3">
                          <span
                            className={
                              pkt.action === 'drop'
                                ? 'text-red-400'
                                : pkt.action === 'reply'
                                ? 'text-emerald-400'
                                : 'text-amber-300'
                            }
                          >
                            {pkt.action}
                          </span>
                        </td>
                        <td className="py-1.5 px-3 font-sans truncate max-w-xs">{pkt.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* PDU Inspector */}
            <div className="w-72 shrink-0 p-3 overflow-y-auto bg-[#090D16] text-xs space-y-2">
              <div className="font-semibold text-slate-200 border-b border-slate-800 pb-1">
                PDU Packet Inspector
              </div>
              {!inspectedPacket ? (
                <p className="text-slate-500">Select an event row to inspect L2/L3/L4 headers.</p>
              ) : (
                <div className="space-y-1.5 font-mono text-[11px] text-slate-300">
                  <div>
                    Layer: <span className="text-sky-400">{inspectedPacket.layer}</span> ·{' '}
                    {inspectedPacket.protocol}
                  </div>
                  {inspectedPacket.srcMac && (
                    <div>Src MAC: {inspectedPacket.srcMac}</div>
                  )}
                  {inspectedPacket.dstMac && (
                    <div>Dst MAC: {inspectedPacket.dstMac}</div>
                  )}
                  {inspectedPacket.vlanId && (
                    <div>802.1Q VLAN: {inspectedPacket.vlanId}</div>
                  )}
                  {inspectedPacket.srcIp && <div>Src IP: {inspectedPacket.srcIp}</div>}
                  {inspectedPacket.dstIp && <div>Dst IP: {inspectedPacket.dstIp}</div>}
                  {inspectedPacket.ttl !== undefined && <div>TTL: {inspectedPacket.ttl}</div>}
                  {inspectedPacket.dstPort && <div>Dst Port: {inspectedPacket.dstPort}</div>}
                  <div className="pt-1 text-slate-400 font-sans">{inspectedPacket.reason}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Logs Tab */}
      {expanded && activeTab === 'logs' && (
        <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1.5 bg-[#070A12]">
          {logs.length === 0 ? (
            <div className="text-xs text-slate-500 py-4">
              No simulation events recorded yet.
            </div>
          ) : (
            logs.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-2.5 text-xs py-1 border-b border-slate-800/50 last:border-none"
              >
                <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0 mt-0.5">
                  {new Date(entry.timestamp).toLocaleTimeString()}
                </span>
                <span className="mt-0.5">{renderSeverityIcon(entry.severity)}</span>
                <span className="font-medium text-slate-300 shrink-0">{entry.source}</span>
                <span className="text-slate-200">{entry.message}</span>
                {entry.details && (
                  <span className="text-slate-500 font-mono text-[11px] truncate">
                    {entry.details}
                  </span>
                )}
              </div>
            ))
          )}
          <div ref={logsEndRef} />
        </div>
      )}
    </section>
  );
};
