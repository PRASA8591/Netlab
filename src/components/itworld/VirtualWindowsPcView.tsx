import React, { useEffect, useMemo, useState } from 'react';
import {
  Folder,
  Globe,
  Monitor,
  Network,
  Printer,
  Share2,
  Terminal,
  Wifi,
  X,
} from 'lucide-react';
import {
  simulateDnsLookup,
  simulateFileShareList,
  simulateHttpRequest,
  simulatePing,
  simulatePrintJob,
  simulateTraceroute,
} from '../../engine/simulationEngine';
import type { LanguageCode } from '../../types/academy';
import type { TopologyState } from '../../types/network';

interface VirtualWindowsPcViewProps {
  lang: LanguageCode;
  topology: TopologyState;
  onUpdateTopology: (next: TopologyState) => void;
}

type DesktopApp = 'cmd' | 'network' | 'browser' | 'explorer' | 'printer' | 'sharing';

export const VirtualWindowsPcView: React.FC<VirtualWindowsPcViewProps> = ({
  lang,
  topology,
  onUpdateTopology,
}) => {
  const hosts = useMemo(
    () => topology.devices.filter((d) => d.type === 'pc' || d.type === 'laptop'),
    [topology.devices]
  );

  const [selectedHostId, setSelectedHostId] = useState<string>(hosts[0]?.id || '');
  const activeHost = hosts.find((h) => h.id === selectedHostId) || hosts[0];

  const [openApps, setOpenApps] = useState<DesktopApp[]>(['cmd']);
  const [focusedApp, setFocusedApp] = useState<DesktopApp>('cmd');
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [clock, setClock] = useState(() => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));

  // Command Prompt state
  const [cmdInput, setCmdInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([
    'PrasaTek Simulated OS Command Prompt [Version 10.0.NetLab]',
    '(Simulated environment connected directly to live NetLab topology engine.)',
    'Supported: ipconfig, ipconfig /all, ping <ip>, tracert <ip>, nslookup <domain>, arp -a, netstat, hostname, cls, help',
    '',
  ]);

  // Network Settings form state
  const [ipDraft, setIpDraft] = useState(activeHost?.interfaces[0]?.ipAddress || '');
  const [maskDraft, setMaskDraft] = useState(activeHost?.interfaces[0]?.subnetMask || '255.255.255.0');
  const [gwDraft, setGwDraft] = useState(activeHost?.defaultGateway || '');
  const [dnsDraft, setDnsDraft] = useState(activeHost?.dnsServer || '');
  const [netNotice, setNetNotice] = useState('');

  // Browser state
  const [browserUrl, setBrowserUrl] = useState('http://192.168.10.10');
  const [browserOutput, setBrowserOutput] = useState<string>('Enter a server IP or domain hosted in your active topology.');

  // File Explorer / Sharing state
  const [smbServerIp, setSmbServerIp] = useState(() => {
    const srv = topology.devices.find((d) => d.type === 'server');
    return srv?.interfaces[0]?.ipAddress || '192.168.10.10';
  });
  const [smbOutput, setSmbOutput] = useState<string>('Click "Connect" to browse SMB shared folders on the simulated server.');

  // Printer state
  const [printStatus, setPrintStatus] = useState('');

  useEffect(() => {
    const timer = setInterval(
      () => setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })),
      15000
    );
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (activeHost) {
      setIpDraft(activeHost.interfaces[0]?.ipAddress || '');
      setMaskDraft(activeHost.interfaces[0]?.subnetMask || '255.255.255.0');
      setGwDraft(activeHost.defaultGateway || '');
      setDnsDraft(activeHost.dnsServer || '');
    }
  }, [activeHost?.id]);

  const launchApp = (app: DesktopApp) => {
    if (!openApps.includes(app)) setOpenApps((prev) => [...prev, app]);
    setFocusedApp(app);
    setStartMenuOpen(false);
  };

  const closeApp = (app: DesktopApp) => {
    const next = openApps.filter((a) => a !== app);
    setOpenApps(next);
    if (focusedApp === app && next.length > 0) setFocusedApp(next[next.length - 1]);
  };

  const handleApplyNetworkSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHost) return;
    const updatedDevices = topology.devices.map((d) => {
      if (d.id !== activeHost.id) return d;
      const ifaces = d.interfaces.map((iface, i) =>
        i === 0 ? { ...iface, ipAddress: ipDraft.trim(), subnetMask: maskDraft.trim(), dhcpEnabled: false } : iface
      );
      return {
        ...d,
        interfaces: ifaces,
        defaultGateway: gwDraft.trim(),
        dnsServer: dnsDraft.trim(),
      };
    });
    onUpdateTopology({ ...topology, devices: updatedDevices });
    setNetNotice(
      lang === 'si'
        ? 'IP සැකසුම් සජීවී Simulator උපාංගයට යොදන ලදී!'
        : 'Applied directly to live simulator topology device!'
    );
    setTimeout(() => setNetNotice(''), 3000);
  };

  const runCommand = (raw: string) => {
    const line = raw.trim();
    if (!line || !activeHost) return;
    const parts = line.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts[1] || '';
    const promptPrefix = `C:\\Users\\Student> ${line}`;
    const out: string[] = [];

    if (cmd === 'cls') {
      setCmdHistory([]);
      return;
    }
    if (cmd === 'help') {
      out.push('Available simulated commands (wired to live NetLab engine):');
      out.push('  hostname              Display PC device name');
      out.push('  ipconfig [/all]       Show live IPv4, mask, gateway, MAC & DNS');
      out.push('  ping <target-ip>      Send ICMP Echo through simulated topology');
      out.push('  tracert <target-ip>   Trace real L3 hop path');
      out.push('  nslookup <domain>     Query configured DNS server');
      out.push('  arp -a                Inspect ARP cache + neighbor IPs');
      out.push('  netstat               Show active interfaces & simulated sessions');
      out.push('  cls                   Clear console');
    } else if (cmd === 'hostname') {
      out.push(activeHost.name);
    } else if (cmd === 'ipconfig') {
      const i0 = activeHost.interfaces[0];
      out.push('');
      out.push(`Ethernet adapter ${i0?.name || 'FastEthernet0'}:`);
      out.push(`   Host Name . . . . . . . . . . . : ${activeHost.name}`);
      out.push(`   IPv4 Address. . . . . . . . . . : ${i0?.ipAddress || '(unassigned)'}`);
      out.push(`   Subnet Mask . . . . . . . . . . : ${i0?.subnetMask || '(none)'}`);
      out.push(`   Default Gateway . . . . . . . . : ${activeHost.defaultGateway || '(none)'}`);
      if (arg.toLowerCase() === '/all') {
        out.push(`   Physical Address. . . . . . . . : ${i0?.macAddress || '00-00-00-00-00-00'}`);
        out.push(`   DHCP Enabled. . . . . . . . . . : ${i0?.dhcpEnabled ? 'Yes' : 'No'}`);
        out.push(`   DNS Servers . . . . . . . . . . : ${activeHost.dnsServer || '(none)'}`);
        out.push(`   Link State. . . . . . . . . . . : ${activeHost.powerOn && i0?.adminUp ? 'Media Connected' : 'Disconnected'}`);
      }
    } else if (cmd === 'ping') {
      if (!arg) {
        out.push('Usage: ping <ip-address>');
      } else {
        const res = simulatePing(activeHost.id, arg, topology.devices, topology.connections);
        out.push(`Pinging ${arg} with 32 bytes of data:`);
        res.traceLines.forEach((l) => out.push(`  ${l}`));
        if (res.success) {
          out.push(`Reply from ${arg}: bytes=32 time=${res.rttMs || 2}ms TTL=128`);
          out.push('Packets: Sent = 1, Received = 1, Lost = 0 (0% loss)');
        } else {
          out.push(`Request timed out / Unreachable: ${res.errorReason || 'No route or link down.'}`);
          out.push('Packets: Sent = 1, Received = 0, Lost = 1 (100% loss)');
        }
      }
    } else if (cmd === 'tracert') {
      if (!arg) {
        out.push('Usage: tracert <ip-address>');
      } else {
        const tr = simulateTraceroute(activeHost.id, arg, topology.devices, topology.connections);
        out.push(`Tracing route to ${arg} over a maximum of 30 hops:`);
        if (tr.hops.length === 0) {
          out.push(`  *  Request failed: ${tr.errorReason || 'Destination unreachable'}`);
        } else {
          tr.hops.forEach((h) => out.push(`  ${String(h.hopNumber).padStart(2)}   ${h.rttMs} ms   ${h.ipAddress} (${h.deviceName})`));
        }
        out.push(tr.success ? 'Trace complete.' : 'Trace incomplete.');
      }
    } else if (cmd === 'nslookup') {
      if (!arg) {
        out.push('Usage: nslookup <domain>');
      } else {
        const dns = simulateDnsLookup(activeHost.id, arg, topology.devices, topology.connections);
        out.push(`Server:  ${activeHost.dnsServer || '(unconfigured)'}`);
        if (dns.success) {
          out.push(`Name:    ${arg}`);
          out.push(`Address: ${dns.resolvedIp}`);
        } else {
          out.push(`*** DNS query failed: ${dns.traceLines[dns.traceLines.length - 1] || 'No DNS response'}`);
        }
      }
    } else if (cmd === 'arp') {
      out.push(`Interface: ${activeHost.interfaces[0]?.ipAddress || '0.0.0.0'}`);
      out.push('  Internet Address      Physical Address      Type');
      const entries = activeHost.arpTable || [];
      if (entries.length === 0) {
        topology.devices
          .filter((d) => d.id !== activeHost.id && d.interfaces[0]?.ipAddress)
          .slice(0, 6)
          .forEach((d) => {
            out.push(`  ${d.interfaces[0].ipAddress.padEnd(20)}  ${d.interfaces[0].macAddress.padEnd(20)}  learned/sim`);
          });
      } else {
        entries.forEach((e) => out.push(`  ${e.ipAddress.padEnd(20)}  ${e.macAddress.padEnd(20)}  dynamic`));
      }
    } else if (cmd === 'netstat') {
      out.push('Active Connections (Live Simulator Interface Summary)');
      out.push('  Proto  Local Address          Foreign Address        State');
      const ip = activeHost.interfaces[0]?.ipAddress || '0.0.0.0';
      out.push(`  TCP    ${ip}:49152       ${activeHost.defaultGateway || '0.0.0.0'}:80        ${activeHost.powerOn ? 'LISTENING' : 'CLOSED'}`);
      if (activeHost.dnsServer) {
        out.push(`  UDP    ${ip}:53001       ${activeHost.dnsServer}:53        CONFIGURED`);
      }
    } else {
      out.push(`'${cmd}' is not recognized. Type 'help' for supported commands.`);
    }

    setCmdHistory((prev) => [...prev, promptPrefix, ...out, '']);
  };

  const handleBrowserGo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHost) return;
    const rawHost = browserUrl.replace(/^https?:\/\//i, '').split('/')[0].trim();
    const isHttps = browserUrl.toLowerCase().startsWith('https://');
    let targetIp = rawHost;
    if (!/^\d+\.\d+\.\d+\.\d+$/.test(rawHost)) {
      const dns = simulateDnsLookup(activeHost.id, rawHost, topology.devices, topology.connections);
      if (!dns.success || !dns.resolvedIp) {
        setBrowserOutput(`DNS_PROBE_FINISHED_NXDOMAIN: Could not resolve "${rawHost}". (${dns.traceLines[dns.traceLines.length - 1] || 'Check DNS server setting'})`);
        return;
      }
      targetIp = dns.resolvedIp;
    }
    const res = simulateHttpRequest(activeHost.id, targetIp, topology.devices, topology.connections, isHttps ? 'https' : 'http');
    if (res.success) {
      setBrowserOutput(`HTTP ${res.statusCode} OK (${targetIp})\n\n${res.title || 'NetLab Web Server'}\n${res.body || 'Connected successfully over simulated topology.'}`);
    } else {
      setBrowserOutput(`ERR_CONNECTION_FAILED (${targetIp}): ${res.error || 'Server unreachable or HTTP service disabled.'}`);
    }
  };

  const handleSmbConnect = () => {
    if (!activeHost) return;
    const res = simulateFileShareList(activeHost.id, smbServerIp.trim(), topology.devices, topology.connections);
    if (!res.success) {
      setSmbOutput(`Cannot reach SMB share \\\\${smbServerIp}: ${res.message || 'Check IP/firewall/SMB service.'}`);
      return;
    }
    setSmbOutput(
      `Connected to \\\\${smbServerIp}\n` +
        res.shares.map((s) => `📁 ${s.name} (${s.permission}) — ${s.files.length} file(s)`).join('\n')
    );
  };

  const handleTestPrint = () => {
    if (!activeHost) return;
    const prt = topology.devices.find((d) => d.type === 'printer' || d.type === 'network-printer');
    if (!prt) {
      setPrintStatus('No network printer device exists in the active topology.');
      return;
    }
    const res = simulatePrintJob(activeHost.id, prt.id, 'NetLab-Test-Page.pdf', 1, topology.devices, topology.connections);
    if (res.success) {
      onUpdateTopology({ ...topology, devices: res.updatedDevices });
      setPrintStatus(`✅ Print job sent successfully to ${prt.name} (${prt.interfaces[0]?.ipAddress || 'local'}).`);
    } else {
      setPrintStatus(`❌ Print failed: ${res.message || 'Printer unreachable.'}`);
    }
  };

  if (!activeHost) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 bg-[var(--nl-bg-app)] text-center">
        <div className="max-w-md p-6 rounded-xl bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-2">
          <Monitor className="w-8 h-8 mx-auto text-sky-500" />
          <h2 className="text-base font-bold text-[var(--nl-text-primary)]">No Virtual PC Host Found</h2>
          <p className="text-sm text-[var(--nl-text-muted)]">
            Open a Network Simulator or Virtual IT Office project containing at least one PC or Laptop to boot the simulated desktop.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-gradient-to-br from-slate-900 via-sky-950 to-slate-950 text-slate-100 select-none">
      {/* Honest Simulation Banner + PC Switcher */}
      <div className="px-4 py-1.5 bg-slate-950/85 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30 font-semibold">
            SIMULATED OS
          </span>
          <span className="text-slate-300">
            Simulated desktop environment (not a real Windows installation) · Wired to live NetLab simulator state
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Active Host:</span>
          <select
            value={activeHost.id}
            onChange={(e) => setSelectedHostId(e.target.value)}
            className="px-2 py-1 rounded bg-slate-800 border border-slate-600 text-xs font-mono text-white"
          >
            {hosts.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} ({h.interfaces[0]?.ipAddress || 'no IP'})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Desktop Canvas */}
      <div className="flex-1 relative overflow-auto p-4 sm:p-6">
        {/* Desktop Icons */}
        <div className="grid grid-flow-col grid-rows-6 gap-3 w-fit mb-6 sm:mb-0 sm:absolute sm:left-5 sm:top-5">
          {[
            { id: 'cmd' as const, label: 'Command Prompt', icon: Terminal, color: 'text-emerald-400' },
            { id: 'network' as const, label: 'Network & IP', icon: Network, color: 'text-sky-400' },
            { id: 'browser' as const, label: 'NetLab Browser', icon: Globe, color: 'text-cyan-400' },
            { id: 'explorer' as const, label: 'File Explorer', icon: Folder, color: 'text-amber-400' },
            { id: 'printer' as const, label: 'Printers', icon: Printer, color: 'text-indigo-300' },
            { id: 'sharing' as const, label: 'Sharing', icon: Share2, color: 'text-teal-300' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => launchApp(item.id)}
                className="w-20 p-2 rounded-lg hover:bg-white/10 flex flex-col items-center gap-1.5 text-center transition-colors"
              >
                <Icon className={`w-7 h-7 ${item.color}`} />
                <span className="text-[11px] leading-tight drop-shadow">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Open Application Windows */}
        <div className="sm:ml-28 grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
          {openApps.map((appId) => {
            const isFocused = focusedApp === appId;
            return (
              <div
                key={appId}
                onMouseDown={() => setFocusedApp(appId)}
                className={`rounded-xl overflow-hidden bg-slate-900/95 border shadow-2xl backdrop-blur ${
                  isFocused ? 'border-sky-400/70' : 'border-white/15'
                }`}
              >
                <div className="px-3 py-2 bg-slate-800/90 border-b border-white/10 flex items-center justify-between text-xs">
                  <span className="font-semibold capitalize">
                    {appId === 'cmd'
                      ? `Command Prompt — ${activeHost.name}`
                      : appId === 'network'
                      ? `Network Settings & IPv4 — ${activeHost.name}`
                      : appId === 'browser'
                      ? 'Simulated Web Browser'
                      : appId === 'explorer'
                      ? 'File Explorer (SMB Client)'
                      : appId === 'printer'
                      ? 'Devices & Printers'
                      : 'Network Sharing Center'}
                  </span>
                  <button type="button" onClick={() => closeApp(appId)} className="p-0.5 hover:bg-red-500/80 rounded">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {appId === 'cmd' && (
                  <div className="p-3 bg-black font-mono text-xs text-emerald-300 h-72 flex flex-col">
                    <div className="flex-1 overflow-y-auto whitespace-pre-wrap leading-5">
                      {cmdHistory.join('\n')}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        runCommand(cmdInput);
                        setCmdInput('');
                      }}
                      className="flex items-center gap-1.5 pt-2 border-t border-slate-800"
                    >
                      <span className="text-emerald-500 shrink-0">C:\Users\Student&gt;</span>
                      <input
                        type="text"
                        value={cmdInput}
                        onChange={(e) => setCmdInput(e.target.value)}
                        placeholder="ipconfig /all | ping 192.168.10.1"
                        className="flex-1 bg-transparent outline-none text-emerald-200 font-mono text-xs"
                      />
                    </form>
                  </div>
                )}

                {appId === 'network' && (
                  <form onSubmit={handleApplyNetworkSettings} className="p-4 space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1 block">
                        <span className="text-slate-400">IPv4 Address</span>
                        <input
                          value={ipDraft}
                          onChange={(e) => setIpDraft(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono"
                        />
                      </label>
                      <label className="space-y-1 block">
                        <span className="text-slate-400">Subnet Mask</span>
                        <input
                          value={maskDraft}
                          onChange={(e) => setMaskDraft(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono"
                        />
                      </label>
                      <label className="space-y-1 block">
                        <span className="text-slate-400">Default Gateway</span>
                        <input
                          value={gwDraft}
                          onChange={(e) => setGwDraft(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono"
                        />
                      </label>
                      <label className="space-y-1 block">
                        <span className="text-slate-400">DNS Server</span>
                        <input
                          value={dnsDraft}
                          onChange={(e) => setDnsDraft(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono"
                        />
                      </label>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-emerald-400">{netNotice}</span>
                      <button type="submit" className="px-3.5 py-1.5 rounded bg-sky-600 hover:bg-sky-500 font-semibold">
                        Apply to Live Simulator
                      </button>
                    </div>
                  </form>
                )}

                {appId === 'browser' && (
                  <div className="p-3 space-y-2.5 text-xs">
                    <form onSubmit={handleBrowserGo} className="flex gap-2">
                      <input
                        value={browserUrl}
                        onChange={(e) => setBrowserUrl(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono"
                      />
                      <button type="submit" className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 font-semibold">
                        Go
                      </button>
                    </form>
                    <pre className="p-3 rounded bg-slate-950 border border-slate-800 whitespace-pre-wrap text-slate-200 h-44 overflow-y-auto">
                      {browserOutput}
                    </pre>
                  </div>
                )}

                {appId === 'explorer' && (
                  <div className="p-3 space-y-2.5 text-xs">
                    <div className="flex gap-2">
                      <input
                        value={smbServerIp}
                        onChange={(e) => setSmbServerIp(e.target.value)}
                        placeholder="Server IP (e.g. 192.168.10.10)"
                        className="flex-1 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono"
                      />
                      <button type="button" onClick={handleSmbConnect} className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 font-semibold">
                        Connect
                      </button>
                    </div>
                    <pre className="p-3 rounded bg-slate-950 border border-slate-800 whitespace-pre-wrap text-slate-200 h-40 overflow-y-auto">
                      {smbOutput}
                    </pre>
                  </div>
                )}

                {appId === 'printer' && (
                  <div className="p-4 space-y-3 text-xs">
                    <p className="text-slate-300">
                      Send a simulated print job directly through the active NetLab topology to verify printer reachability.
                    </p>
                    <button type="button" onClick={handleTestPrint} className="px-3.5 py-2 rounded bg-sky-600 hover:bg-sky-500 font-semibold">
                      Print Test Page
                    </button>
                    {printStatus && <div className="p-2.5 rounded bg-slate-950 border border-slate-800">{printStatus}</div>}
                  </div>
                )}

                {appId === 'sharing' && (
                  <div className="p-4 space-y-2 text-xs text-slate-300">
                    <div><strong>Device Name:</strong> {activeHost.name}</div>
                    <div><strong>IPv4:</strong> <span className="font-mono">{activeHost.interfaces[0]?.ipAddress || 'Unassigned'}</span></div>
                    <div><strong>Subnet:</strong> <span className="font-mono">{activeHost.interfaces[0]?.subnetMask || '-'}</span></div>
                    <div><strong>Network Discovery:</strong> Enabled (Simulated Private LAN)</div>
                    <div><strong>File & Printer Sharing:</strong> Active via live SMB/PRINT simulation engine</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Start Menu Popover */}
      {startMenuOpen && (
        <div className="absolute bottom-12 left-3 w-64 p-3 rounded-xl bg-slate-900/95 border border-white/15 shadow-2xl z-30 space-y-1 text-xs">
          <div className="px-2 pb-1.5 text-[11px] text-slate-400 font-semibold border-b border-white/10">
            PrasaTek Simulated OS Menu
          </div>
          {[
            { id: 'cmd' as const, label: 'Command Prompt' },
            { id: 'network' as const, label: 'Network & IP Settings' },
            { id: 'browser' as const, label: 'NetLab Browser' },
            { id: 'explorer' as const, label: 'File Explorer (SMB)' },
            { id: 'printer' as const, label: 'Printers & Scanners' },
            { id: 'sharing' as const, label: 'Network Sharing Center' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => launchApp(item.id)}
              className="w-full text-left px-2.5 py-2 rounded hover:bg-sky-600/30 transition-colors"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Taskbar */}
      <footer className="h-11 bg-slate-950/90 border-t border-white/10 px-3 flex items-center justify-between text-xs relative z-20">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStartMenuOpen((o) => !o)}
            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 font-bold flex items-center gap-1.5"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Start</span>
          </button>
          {openApps.map((app) => (
            <button
              key={app}
              type="button"
              onClick={() => setFocusedApp(app)}
              className={`px-2.5 py-1 rounded-md capitalize ${
                focusedApp === app ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {app}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1 text-emerald-400">
            <Wifi className="w-3.5 h-3.5" />
            {activeHost.interfaces[0]?.ipAddress || 'No IP'}
          </span>
          <span>{clock}</span>
        </div>
      </footer>
    </div>
  );
};
