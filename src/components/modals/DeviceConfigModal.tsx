import React, { useState } from 'react';
import {
  X,
  Terminal,
  Globe,
  Mail,
  FolderOpen,
  Printer,
  Wifi,
  Shield,
  Server as ServerIcon,
  Network,
  Monitor,
  Plus,
  Trash2,
  Send,
  RefreshCw,
  HardDrive,
  Upload,
  Download,
  Lock,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Calculator,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import {
  executeIosCliCommand,
  getCliPrompt,
  type CliSessionState,
} from '../../engine/iosCliEngine';
import { analyzeInterfaceIpConfig } from '../../engine/ipAssistant';
import { calculateSubnetDetails } from '../../engine/ipUtils';
import {
  evaluateAcls,
  simulateDhcpRequest,
  simulateFileShareDownload,
  simulateFileShareList,
  simulateFileShareUpload,
  simulateFtpConnect,
  simulateFtpDownload,
  simulateFtpUpload,
  simulateHttpRequest,
  simulatePacketDelivery,
  simulatePrintJob,
} from '../../engine/simulationEngine';
import { generateId } from '../../models/deviceFactory';
import type { LanguageCode } from '../../types/academy';
import type {
  AclRule,
  NetworkConnection,
  NetworkDevice,
  PacketHop,
  SharedFolder,
} from '../../types/network';
import { DeviceIcon } from '../DeviceIcon';
import { SwitchPortManagerPanel } from './SwitchPortManagerPanel';

export type DesktopAppId =
  | 'home'
  | 'ip'
  | 'cmd'
  | 'browser'
  | 'email'
  | 'ftp'
  | 'fileshare'
  | 'print'
  | 'wifi';

interface DeviceConfigModalProps {
  device: NetworkDevice | null;
  allDevices: NetworkDevice[];
  connections: NetworkConnection[];
  lang?: LanguageCode;
  initialTab?: string;
  initialDesktopApp?: DesktopAppId;
  onClose: () => void;
  onUpdateDevice: (updated: NetworkDevice) => void;
  onReplaceAllDevices: (nextDevices: NetworkDevice[]) => void;
  onReplaceDeviceAndConnections?: (updatedDevice: NetworkDevice, nextConnections: NetworkConnection[]) => void;
  onDisconnectConnection?: (connectionId: string) => void;
  onRunCliCommand: (deviceId: string, command: string) => string[];
  onEmitPacketTrace: (hops: PacketHop[], success: boolean, logMsg: string) => void;
}

export const DeviceConfigModal: React.FC<DeviceConfigModalProps> = ({
  device,
  allDevices,
  connections,
  lang = 'en',
  initialTab,
  initialDesktopApp,
  onClose,
  onUpdateDevice,
  onReplaceAllDevices,
  onReplaceDeviceAndConnections,
  onDisconnectConnection,
  onRunCliCommand,
  onEmitPacketTrace,
}) => {
  const isEndHost =
    device &&
    ['pc', 'laptop', 'tablet', 'smartphone', 'ip-phone', 'custom-device'].includes(device.type);
  const isRouterOrFw =
    device &&
    ['router', 'switch-l3', 'firewall', 'wireless-router', 'internet-cloud', 'cloud'].includes(
      device.type
    );
  const isSwitch = device && (device.type === 'switch-l2' || device.type === 'switch-l3');
  const isServer = device && device.type === 'server';
  const isPrinter =
    device && (device.type === 'printer' || device.type === 'network-printer');
  const isWirelessHost =
    device && (device.type === 'access-point' || device.type === 'wireless-router');

  const defaultTab = isEndHost
    ? 'desktop'
    : isServer
    ? 'services'
    : isPrinter
    ? 'printer'
    : 'config';

  const [tab, setTab] = useState<string>(initialTab || defaultTab);
  const [desktopApp, setDesktopApp] = useState<DesktopAppId>(initialDesktopApp || 'home');

  // Quick inline subnet calculator state inside IP Config
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcIp, setCalcIp] = useState('192.168.1.10');
  const [calcMask, setCalcMask] = useState('255.255.255.0');

  // Host Command Prompt state
  const [cmdInput, setCmdInput] = useState('');
  const [cmdOutput, setCmdOutput] = useState<string[]>([
    'PrasaTek NetLab Command Prompt — Type "help" for supported diagnostics.',
  ]);

  // IOS CLI state
  const [iosSession, setIosSession] = useState<CliSessionState>({ mode: 'user' });
  const [iosInput, setIosInput] = useState('');
  const [iosOutput, setIosOutput] = useState<string[]>([
    'PrasaTek IOS Terminal — Type "enable" then "configure terminal" or "?" for help.',
  ]);

  // Browser state
  const [browserUrl, setBrowserUrl] = useState('http://intranet.prasatek.local');
  const [browserProtocolMode, setBrowserProtocolMode] = useState<'auto' | 'http' | 'https'>('auto');
  const [browserResult, setBrowserResult] = useState<{
    protocol?: 'http' | 'https';
    statusCode?: number;
    port?: number;
    tlsInfo?: string;
    title?: string;
    body?: string;
    resolvedIp?: string;
    serverName?: string;
    error?: string;
  } | null>(null);

  // Email client state
  const [mailToServerIp, setMailToServerIp] = useState('192.168.10.50');
  const [mailFrom, setMailFrom] = useState('admin@prasatek.local');
  const [mailTo, setMailTo] = useState('netops@prasatek.local');
  const [mailSubject, setMailSubject] = useState('Lab Connectivity Check');
  const [mailBody, setMailBody] = useState('Sent over simulated SMTP in PrasaTek NetLab.');
  const [mailStatus, setMailStatus] = useState<string | null>(null);

  // FTP client state
  const [ftpServerIp, setFtpServerIp] = useState('192.168.10.50');
  const [ftpUser, setFtpUser] = useState('admin');
  const [ftpPass, setFtpPass] = useState('netlab');
  const [ftpStatus, setFtpStatus] = useState<string | null>(null);
  const [ftpListedFiles, setFtpListedFiles] = useState<Array<{ name: string; sizeKb: number; content: string }>>([]);
  const [ftpUploadName, setFtpUploadName] = useState('client-backup.cfg');
  const [ftpUploadContent, setFtpUploadContent] = useState('hostname Client-Node\n! Saved via NetLab FTP');

  // File Sharing (SMB) client state
  const [smbServerIp, setSmbServerIp] = useState('192.168.10.50');
  const [smbStatus, setSmbStatus] = useState<string | null>(null);
  const [smbShares, setSmbShares] = useState<SharedFolder[]>([]);
  const [smbActiveShare, setSmbActiveShare] = useState<string>('Public');
  const [smbUploadName, setSmbUploadName] = useState('team-report.txt');
  const [smbUploadContent, setSmbUploadContent] = useState('Uploaded from workstation via SMB.');

  // Print client state
  const [printTargetIp, setPrintTargetIp] = useState('192.168.10.60');
  const [printDocName, setPrintDocName] = useState('Topology-Report.pdf');
  const [printPages, setPrintPages] = useState(4);
  const [printStatus, setPrintStatus] = useState<string | null>(null);

  // DHCP feedback
  const [dhcpMsg, setDhcpMsg] = useState<string | null>(null);

  // Server Service sub-tab & drafts
  const [serviceTab, setServiceTab] = useState<
    'dhcp' | 'dns' | 'http' | 'ftp' | 'fileshare' | 'email' | 'ntp'
  >('dhcp');
  const [newShareName, setNewShareName] = useState('');
  const [newSharePerm, setNewSharePerm] = useState<'read' | 'read-write'>('read-write');
  const [newFtpUser, setNewFtpUser] = useState('');
  const [newFtpPass, setNewFtpPass] = useState('');
  const [newServerFileName, setNewServerFileName] = useState('');
  const [newServerFileContent, setNewServerFileContent] = useState('');

  // ACL draft & firewall tester state
  const [aclDirection, setAclDirection] = useState<'in' | 'out'>('in');
  const [aclInterfaceId, setAclInterfaceId] = useState<string>('');
  const [aclAction, setAclAction] = useState<'permit' | 'deny'>('deny');
  const [aclProto, setAclProto] = useState<'ip' | 'icmp' | 'tcp' | 'udp'>('icmp');
  const [aclSrcIp, setAclSrcIp] = useState('192.168.1.10');
  const [aclSrcMask, setAclSrcMask] = useState('255.255.255.255');
  const [aclDstIp, setAclDstIp] = useState('10.0.2.100');
  const [aclDstMask, setAclDstMask] = useState('255.255.255.255');
  const [aclPort, setAclPort] = useState('');
  const [aclTestResult, setAclTestResult] = useState<string | null>(null);

  // VLAN draft
  const [newVlanId, setNewVlanId] = useState('');
  const [newVlanName, setNewVlanName] = useState('');

  if (!device) return null;

  const handleHostCmd = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = cmdInput.trim();
    if (!cmd) return;
    if (cmd.toLowerCase() === 'clear' || cmd.toLowerCase() === 'cls') {
      setCmdOutput([]);
      setCmdInput('');
      return;
    }
    const lines = onRunCliCommand(device.id, cmd);
    setCmdOutput((prev) => [...prev, `${device.name}> ${cmd}`, ...lines]);
    setCmdInput('');
  };

  const handleIosCmd = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = iosInput.trim();
    if (!cmd) return;
    const prompt = getCliPrompt(device.name, iosSession);
    const res = executeIosCliCommand(device, allDevices, connections, cmd, iosSession);
    if (res.updatedDevice) {
      onUpdateDevice(res.updatedDevice);
    }
    if (res.updatedDevicesFromPing) {
      onReplaceAllDevices(res.updatedDevicesFromPing);
    }
    setIosSession(res.nextSession);
    setIosOutput((prev) => [...prev, `${prompt} ${cmd}`, ...res.output]);
    setIosInput('');
  };

  const handleRequestDhcp = (interfaceId: string) => {
    const res = simulateDhcpRequest(device.id, interfaceId, allDevices, connections);
    setDhcpMsg(res.message);
    if (res.success) {
      onReplaceAllDevices(res.updatedDevices);
    }
    onEmitPacketTrace(res.hops, res.success, res.message);
  };

  const handleBrowse = (e: React.FormEvent) => {
    e.preventDefault();
    const pref = browserProtocolMode === 'auto' ? undefined : browserProtocolMode;
    const res = simulateHttpRequest(device.id, browserUrl, allDevices, connections, pref);
    setBrowserResult(res);
    onEmitPacketTrace(
      res.hops,
      res.success,
      res.success
        ? `${(res.protocol || 'http').toUpperCase()} ${res.statusCode || 200} OK from ${res.serverName} (${res.resolvedIp}:${res.port || 80})`
        : res.error || 'Web request failed'
    );
  };

  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const delivery = simulatePacketDelivery(device.id, mailToServerIp, allDevices, connections, {
      protocol: 'SMTP',
      dstPort: 25,
    });
    if (!delivery.success || !delivery.targetDevice) {
      setMailStatus(`SMTP Failed: ${delivery.errorReason}`);
      onEmitPacketTrace(delivery.hops, false, `SMTP Failed: ${delivery.errorReason}`);
      return;
    }
    const emailSvc = delivery.targetDevice.serverServices?.email;
    if (!emailSvc?.enabled) {
      setMailStatus(`SMTP Refused: Email service disabled on ${delivery.targetDevice.name}`);
      return;
    }
    emailSvc.mailbox.unshift({
      id: generateId('mail'),
      from: mailFrom,
      to: mailTo,
      subject: mailSubject,
      body: mailBody,
      timestamp: Date.now(),
    });
    onReplaceAllDevices(delivery.updatedDevices);
    setMailStatus(`SMTP 250 OK: Message delivered to ${delivery.targetDevice.name}.`);
    onEmitPacketTrace(delivery.hops, true, `SMTP email delivered to ${mailTo}`);
  };

  const handleFtpConnect = (e: React.FormEvent) => {
    e.preventDefault();
    const res = simulateFtpConnect(
      device.id,
      ftpServerIp,
      ftpUser,
      ftpPass,
      allDevices,
      connections
    );
    setFtpListedFiles(res.files);
    setFtpStatus(res.message);
    onEmitPacketTrace(res.hops, res.success, res.message);
  };

  const handleFtpUploadFile = (fileName: string, content: string) => {
    const res = simulateFtpUpload(
      device.id,
      ftpServerIp,
      ftpUser,
      ftpPass,
      { name: fileName, content },
      allDevices,
      connections
    );
    setFtpStatus(res.message);
    if (res.success) {
      setFtpListedFiles(res.files);
      onReplaceAllDevices(res.updatedDevices);
    }
    onEmitPacketTrace(res.hops, res.success, res.message);
  };

  const handleFtpDownloadFile = (fileName: string) => {
    const res = simulateFtpDownload(
      device.id,
      ftpServerIp,
      ftpUser,
      ftpPass,
      fileName,
      allDevices,
      connections
    );
    setFtpStatus(res.message);
    if (res.success) {
      onReplaceAllDevices(res.updatedDevices);
    }
    onEmitPacketTrace(res.hops, res.success, res.message);
  };

  const handleSmbConnect = (e: React.FormEvent) => {
    e.preventDefault();
    const res = simulateFileShareList(device.id, smbServerIp, allDevices, connections);
    setSmbStatus(res.message);
    setSmbShares(res.shares);
    if (res.shares.length > 0 && !res.shares.some((s) => s.name === smbActiveShare)) {
      setSmbActiveShare(res.shares[0].name);
    }
    onEmitPacketTrace(res.hops, res.success, res.message);
  };

  const handleSmbUploadFile = (fileName: string, content: string) => {
    const res = simulateFileShareUpload(
      device.id,
      smbServerIp,
      smbActiveShare,
      { name: fileName, content },
      allDevices,
      connections
    );
    setSmbStatus(res.message);
    if (res.success) {
      setSmbShares(res.shares);
      onReplaceAllDevices(res.updatedDevices);
    }
    onEmitPacketTrace(res.hops, res.success, res.message);
  };

  const handleSmbDownloadFile = (shareName: string, fileName: string) => {
    const res = simulateFileShareDownload(
      device.id,
      smbServerIp,
      shareName,
      fileName,
      allDevices,
      connections
    );
    setSmbStatus(res.message);
    if (res.success) {
      onReplaceAllDevices(res.updatedDevices);
    }
    onEmitPacketTrace(res.hops, res.success, res.message);
  };

  const exportTextDownload = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSubmitPrint = (e: React.FormEvent) => {
    e.preventDefault();
    const res = simulatePrintJob(
      device.id,
      printTargetIp,
      printDocName,
      printPages,
      allDevices,
      connections
    );
    setPrintStatus(res.message);
    if (res.success) {
      onReplaceAllDevices(res.updatedDevices);
    }
    onEmitPacketTrace(res.hops, res.success, res.message);
  };

  const availableTabs: Array<{ id: string; label: string }> = [
    ...(isEndHost ? [{ id: 'desktop', label: 'Desktop & Apps' }] : []),
    { id: 'config', label: 'Interfaces & Config' },
    ...(isSwitch ? [{ id: 'ports', label: 'Ports & PoE' }] : []),
    ...(isRouterOrFw || isSwitch ? [{ id: 'cli', label: 'Cisco IOS CLI' }] : []),
    ...(isRouterOrFw ? [{ id: 'security', label: 'ACLs & Firewall' }] : []),
    ...(isSwitch ? [{ id: 'vlans', label: 'VLANs & STP' }] : []),
    ...(isServer ? [{ id: 'services', label: 'Server Services' }] : []),
    ...(isServer ? [{ id: 'monitoring', label: 'DB & Monitoring' }] : []),
    ...(isPrinter ? [{ id: 'printer', label: 'Print Queue & Status' }] : []),
    ...(isWirelessHost ? [{ id: 'wireless', label: 'Wireless Radio' }] : []),
  ];

  const discoveredPrinters = allDevices
    .filter((d) => d.type === 'printer' || d.type === 'network-printer')
    .map((p) => {
      const ip = p.interfaces.find((i) => i.isL3 && i.ipAddress)?.ipAddress || '';
      return { id: p.id, name: p.name, ip };
    })
    .filter((p) => Boolean(p.ip));

  const activeMailServer = allDevices.find((d) =>
    d.interfaces.some((i) => i.ipAddress.trim() === mailToServerIp.trim())
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--nl-border)] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center">
              <DeviceIcon type={device.type} className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">{device.name}</h2>
              <p className="text-[11px] text-slate-400">
                {device.model} · {device.powerOn ? 'Powered On' : 'Powered Off'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-lg"
            aria-label="Close device configuration"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] flex items-center gap-1.5 overflow-x-auto">
          {availableTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {/* END HOST DESKTOP */}
          {tab === 'desktop' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--nl-border)]">
                <div className="flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-sky-400" />
                  <span className="font-semibold">
                    {desktopApp === 'home'
                      ? `${device.name} Desktop`
                      : desktopApp.toUpperCase()}
                  </span>
                </div>
                {desktopApp !== 'home' && (
                  <button
                    type="button"
                    onClick={() => setDesktopApp('home')}
                    className="px-2.5 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-md hover:border-sky-500"
                  >
                    Back to Desktop
                  </button>
                )}
              </div>

              {desktopApp === 'home' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { id: 'ip', label: 'IP Configuration', icon: Network },
                    { id: 'cmd', label: 'Command Prompt', icon: Terminal },
                    { id: 'browser', label: 'Web Browser', icon: Globe },
                    { id: 'email', label: 'Email Client', icon: Mail },
                    { id: 'ftp', label: 'FTP Client', icon: FolderOpen },
                    { id: 'fileshare', label: 'File Sharing (SMB)', icon: HardDrive },
                    { id: 'print', label: 'Print Utility', icon: Printer },
                    { id: 'wifi', label: 'PC Wireless', icon: Wifi },
                  ].map((app) => {
                    const Icon = app.icon;
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => setDesktopApp(app.id as typeof desktopApp)}
                        className="p-4 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-sky-500 rounded-xl flex flex-col items-center gap-2 transition-colors"
                      >
                        <Icon className="w-6 h-6 text-sky-400" />
                        <span className="font-medium">{app.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {desktopApp === 'ip' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-slate-400">
                      {lang === 'si'
                        ? 'IPv4, Subnet Mask, Default Gateway සහ විකල්ප IPv6 වින්‍යාස කරන්න.'
                        : 'Configure static IPv4/IPv6 or DHCP with live subnet, duplicate, and gateway validation.'}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCalcOpen((o) => !o)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-sky-500 rounded-md font-medium"
                    >
                      <Calculator className="w-3.5 h-3.5 text-sky-400" />
                      <span>{calcOpen ? 'Hide Subnet Helper' : 'Quick Subnet Calculator'}</span>
                    </button>
                  </div>

                  {calcOpen && (
                    <div className="p-3.5 bg-[var(--nl-bg-app)] border border-sky-500/40 rounded-lg space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={calcIp}
                          onChange={(e) => setCalcIp(e.target.value)}
                          placeholder="IP (e.g. 192.168.10.25)"
                          className="px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                        />
                        <input
                          type="text"
                          value={calcMask}
                          onChange={(e) => setCalcMask(e.target.value)}
                          placeholder="Mask or /24"
                          className="px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                        />
                      </div>
                      {(() => {
                        try {
                          const det = calculateSubnetDetails(calcIp, calcMask);
                          return (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                              <div className="p-2 rounded bg-[var(--nl-bg-surface)]">
                                <span className="text-slate-400 block font-sans">Network</span>
                                <span className="text-sky-400">{det.networkAddress}/{det.cidr}</span>
                              </div>
                              <div className="p-2 rounded bg-[var(--nl-bg-surface)]">
                                <span className="text-slate-400 block font-sans">Broadcast</span>
                                <span>{det.broadcastAddress}</span>
                              </div>
                              <div className="p-2 rounded bg-[var(--nl-bg-surface)]">
                                <span className="text-slate-400 block font-sans">Usable Range</span>
                                <span className="text-emerald-400">
                                  {det.firstUsableHost}–{det.lastUsableHost}
                                </span>
                              </div>
                              <div className="p-2 rounded bg-[var(--nl-bg-surface)]">
                                <span className="text-slate-400 block font-sans">Hosts</span>
                                <span>{det.usableHosts}</span>
                              </div>
                            </div>
                          );
                        } catch (err) {
                          return (
                            <p className="text-[11px] text-amber-400">
                              {err instanceof Error ? err.message : 'Enter valid IPv4 & mask'}
                            </p>
                          );
                        }
                      })()}
                    </div>
                  )}

                  {device.interfaces
                    .filter((i) => i.isL3)
                    .map((iface) => {
                      const analysis = analyzeInterfaceIpConfig(
                        device,
                        iface,
                        allDevices,
                        connections
                      );
                      return (
                        <div
                          key={iface.id}
                          className="p-4 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-semibold">
                              {iface.name} ({iface.medium}) · {iface.macAddress}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRequestDhcp(iface.id)}
                              className="flex items-center gap-1.5 px-3 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded-md"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Request DHCP</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-slate-400 mb-1">IPv4 Address</label>
                              <input
                                type="text"
                                value={iface.ipAddress}
                                onChange={(e) =>
                                  onUpdateDevice({
                                    ...device,
                                    interfaces: device.interfaces.map((x) =>
                                      x.id === iface.id
                                        ? { ...x, ipAddress: e.target.value, dhcpEnabled: false }
                                        : x
                                    ),
                                  })
                                }
                                placeholder="e.g. 192.168.1.10"
                                className={`w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border rounded font-mono ${
                                  analysis.validIp ? 'border-[var(--nl-border)]' : 'border-red-500'
                                }`}
                              />
                            </div>
                            <div>
                              <label className="block text-slate-400 mb-1">Subnet Mask</label>
                              <input
                                type="text"
                                value={iface.subnetMask}
                                onChange={(e) =>
                                  onUpdateDevice({
                                    ...device,
                                    interfaces: device.interfaces.map((x) =>
                                      x.id === iface.id ? { ...x, subnetMask: e.target.value } : x
                                    ),
                                  })
                                }
                                placeholder="255.255.255.0"
                                className={`w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border rounded font-mono ${
                                  analysis.validMask ? 'border-[var(--nl-border)]' : 'border-red-500'
                                }`}
                              />
                            </div>
                            <div>
                              <label className="block text-slate-400 mb-1">
                                IPv6 Address (Optional)
                              </label>
                              <input
                                type="text"
                                value={iface.ipv6Address || ''}
                                onChange={(e) =>
                                  onUpdateDevice({
                                    ...device,
                                    interfaces: device.interfaces.map((x) =>
                                      x.id === iface.id ? { ...x, ipv6Address: e.target.value } : x
                                    ),
                                  })
                                }
                                placeholder="2001:db8:1::10/64"
                                className={`w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border rounded font-mono ${
                                  analysis.validIpv6 ? 'border-[var(--nl-border)]' : 'border-red-500'
                                }`}
                              />
                            </div>
                          </div>

                          {/* Live IP Assistant Feedback */}
                          {analysis.subnet && (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-[11px]">
                              <div className="px-2.5 py-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                                <span className="text-slate-400 block font-sans">Network ID</span>
                                <span className="text-sky-400">
                                  {analysis.subnet.networkAddress}/{analysis.subnet.cidr}
                                </span>
                              </div>
                              <div className="px-2.5 py-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                                <span className="text-slate-400 block font-sans">Broadcast</span>
                                <span>{analysis.subnet.broadcastAddress}</span>
                              </div>
                              <div className="px-2.5 py-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                                <span className="text-slate-400 block font-sans">Usable Range</span>
                                <span>
                                  {analysis.subnet.firstUsableHost}–{analysis.subnet.lastUsableHost}
                                </span>
                              </div>
                              <div className="px-2.5 py-1.5 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
                                <span className="text-slate-400 block font-sans">Usable Hosts</span>
                                <span>{analysis.subnet.usableHosts}</span>
                              </div>
                            </div>
                          )}

                          {analysis.diagnostics.length > 0 && (
                            <div className="space-y-1.5">
                              {analysis.diagnostics.map((d) => (
                                <div
                                  key={d.id}
                                  className={`px-3 py-2 rounded-md border flex items-start gap-2 text-[11px] ${
                                    d.severity === 'error'
                                      ? 'bg-red-50 dark:bg-red-500/10 border-red-300 dark:border-red-500/35 text-red-800 dark:text-red-300'
                                      : d.severity === 'warning'
                                      ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-300 dark:border-amber-500/35 text-amber-900 dark:text-amber-300'
                                      : 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300'
                                  }`}
                                >
                                  {d.severity === 'error' ? (
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                  ) : d.severity === 'warning' ? (
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                  ) : (
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                  )}
                                  <div>
                                    <div className="font-semibold">
                                      {lang === 'si' ? d.messageSi : d.messageEn}
                                    </div>
                                    <div className="opacity-85 mt-0.5">
                                      {lang === 'si' ? d.whySi : d.whyEn}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg">
                    <div>
                      <label className="block text-slate-400 mb-1">Default Gateway</label>
                      <input
                        type="text"
                        value={device.defaultGateway}
                        onChange={(e) =>
                          onUpdateDevice({ ...device, defaultGateway: e.target.value })
                        }
                        placeholder="e.g. 192.168.1.1"
                        className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Preferred DNS Server</label>
                      <input
                        type="text"
                        value={device.dnsServer || ''}
                        onChange={(e) =>
                          onUpdateDevice({ ...device, dnsServer: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Alternate DNS Server</label>
                      <input
                        type="text"
                        value={device.altDnsServer || ''}
                        onChange={(e) =>
                          onUpdateDevice({ ...device, altDnsServer: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                      />
                    </div>
                  </div>
                  {dhcpMsg && <p className="text-sky-400 font-mono">{dhcpMsg}</p>}
                </div>
              )}

              {desktopApp === 'cmd' && (
                <div className="bg-[#070A12] border border-slate-800 rounded-lg overflow-hidden">
                  <div className="h-64 overflow-y-auto p-3 font-mono text-xs text-slate-200 space-y-1">
                    {cmdOutput.map((line, i) => (
                      <div key={i} className="whitespace-pre-wrap">
                        {line}
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={handleHostCmd}
                    className="flex items-center gap-2 px-3 py-2 border-t border-slate-800 bg-[#0B101B]"
                  >
                    <span className="font-mono text-sky-400">{device.name}&gt;</span>
                    <input
                      type="text"
                      value={cmdInput}
                      onChange={(e) => setCmdInput(e.target.value)}
                      placeholder="ping, tracert, ipconfig, arp -a, nslookup, hostname, route print, netstat"
                      className="flex-1 bg-transparent font-mono text-slate-100 focus:outline-none"
                    />
                  </form>
                </div>
              )}

              {desktopApp === 'browser' && (
                <div className="space-y-3">
                  <form onSubmit={handleBrowse} className="flex flex-wrap gap-2">
                    <select
                      value={browserProtocolMode}
                      onChange={(e) =>
                        setBrowserProtocolMode(e.target.value as 'auto' | 'http' | 'https')
                      }
                      className="px-2.5 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono"
                      aria-label="Browser protocol"
                    >
                      <option value="auto">Auto (URL)</option>
                      <option value="http">HTTP :80</option>
                      <option value="https">HTTPS :443</option>
                    </select>
                    <input
                      type="text"
                      value={browserUrl}
                      onChange={(e) => setBrowserUrl(e.target.value)}
                      placeholder="https://intranet.prasatek.local or http://192.168.10.50"
                      className="flex-1 min-w-52 px-3 py-2 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg font-medium"
                    >
                      Go
                    </button>
                  </form>
                  <div className="min-h-48 p-5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg">
                    {!browserResult ? (
                      <p className="text-slate-400">
                        Enter a server IPv4 address or DNS hostname with http:// or https:// to
                        send a simulated TCP/80 HTTP or TLS TCP/443 HTTPS request through the
                        network topology.
                      </p>
                    ) : browserResult.error ? (
                      <div className="text-red-400 space-y-1">
                        <div className="font-semibold">
                          Unable to Load Page ({browserResult.statusCode || 'ERR'}) ·{' '}
                          {(browserResult.protocol || 'http').toUpperCase()} Port{' '}
                          {browserResult.port || 80}
                        </div>
                        <div>{browserResult.error}</div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-emerald-400">
                          <span>
                            {browserResult.statusCode || 200} OK ·{' '}
                            {(browserResult.protocol || 'http').toUpperCase()} ·{' '}
                            {browserResult.serverName} ({browserResult.resolvedIp}:
                            {browserResult.port || 80})
                          </span>
                          {browserResult.tlsInfo && (
                            <span className="inline-flex items-center gap-1 text-sky-400">
                              <Lock className="w-3 h-3" />
                              <span>{browserResult.tlsInfo}</span>
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-semibold">{browserResult.title}</h3>
                        <p className="text-sm text-slate-300 leading-relaxed">
                          {browserResult.body}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {desktopApp === 'email' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <form
                    onSubmit={handleSendEmail}
                    className="p-4 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-2.5"
                  >
                    <h4 className="font-semibold">Compose Email (SMTP)</h4>
                    <input
                      type="text"
                      value={mailToServerIp}
                      onChange={(e) => setMailToServerIp(e.target.value)}
                      placeholder="Mail Server IP"
                      className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                    />
                    <input
                      type="text"
                      value={mailFrom}
                      onChange={(e) => setMailFrom(e.target.value)}
                      placeholder="From"
                      className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded"
                    />
                    <input
                      type="text"
                      value={mailTo}
                      onChange={(e) => setMailTo(e.target.value)}
                      placeholder="To"
                      className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded"
                    />
                    <input
                      type="text"
                      value={mailSubject}
                      onChange={(e) => setMailSubject(e.target.value)}
                      placeholder="Subject"
                      className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded"
                    />
                    <textarea
                      rows={3}
                      value={mailBody}
                      onChange={(e) => setMailBody(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded"
                    />
                    <button
                      type="submit"
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-600 text-white rounded-md"
                    >
                      <Send className="w-3 h-3" />
                      <span>Send via SMTP</span>
                    </button>
                    {mailStatus && <p className="text-sky-400">{mailStatus}</p>}
                  </form>

                  <div className="p-4 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-2">
                    <h4 className="font-semibold">Mailbox (POP3)</h4>
                    {!activeMailServer?.serverServices?.email.enabled ? (
                      <p className="text-slate-400">
                        Enter a reachable Mail Server IP to view its simulated inbox.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-60 overflow-y-auto">
                        {activeMailServer.serverServices.email.mailbox.map((m) => (
                          <div
                            key={m.id}
                            className="p-2.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded space-y-1"
                          >
                            <div className="font-semibold">{m.subject}</div>
                            <div className="text-[11px] text-slate-400">
                              From: {m.from} → To: {m.to}
                            </div>
                            <p className="text-slate-300">{m.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {desktopApp === 'ftp' && (
                <div className="space-y-4">
                  <form onSubmit={handleFtpConnect} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={ftpServerIp}
                      onChange={(e) => setFtpServerIp(e.target.value)}
                      placeholder="FTP Server IP or Host"
                      className="px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                    />
                    <input
                      type="text"
                      value={ftpUser}
                      onChange={(e) => setFtpUser(e.target.value)}
                      placeholder="Username"
                      className="px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                    />
                    <input
                      type="password"
                      value={ftpPass}
                      onChange={(e) => setFtpPass(e.target.value)}
                      placeholder="Password"
                      className="px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded font-medium"
                    >
                      Connect FTP
                    </button>
                  </form>
                  {ftpStatus && <p className="font-mono text-sky-400">{ftpStatus}</p>}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Remote FTP Server Files */}
                    <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-2.5">
                      <h4 className="font-semibold">Remote FTP Server Directory</h4>
                      {ftpListedFiles.length === 0 ? (
                        <p className="text-slate-400">
                          Connect to an active FTP server to list and download remote files.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {ftpListedFiles.map((f, idx) => (
                            <div
                              key={idx}
                              className="p-2.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2 font-mono font-semibold">
                                <span className="truncate">{f.name}</span>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="text-slate-400">{f.sizeKb} KB</span>
                                  <button
                                    type="button"
                                    onClick={() => handleFtpDownloadFile(f.name)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-sky-600 hover:bg-sky-500 text-white rounded font-sans text-[11px]"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>Get</span>
                                  </button>
                                </div>
                              </div>
                              <pre className="text-[11px] text-slate-400 whitespace-pre-wrap max-h-20 overflow-y-auto">
                                {f.content}
                              </pre>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Local Host Files & Upload Composer */}
                    <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-3">
                      <h4 className="font-semibold">
                        Local Client Files ({(device.localFiles || []).length})
                      </h4>
                      <div className="space-y-1.5 max-h-36 overflow-y-auto">
                        {(device.localFiles || []).map((lf) => (
                          <div
                            key={lf.id}
                            className="p-2 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded flex items-center justify-between gap-2 font-mono"
                          >
                            <span className="truncate">
                              {lf.name} ({lf.sizeKb} KB)
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleFtpUploadFile(lf.name, lf.content)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-sans text-[11px]"
                              >
                                <Upload className="w-3 h-3" />
                                <span>Put</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => exportTextDownload(lf.name, lf.content)}
                                className="px-1.5 py-0.5 border border-[var(--nl-border)] rounded font-sans text-[11px]"
                                title="Save copy to disk"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="pt-2 border-t border-[var(--nl-border)] space-y-2">
                        <div className="font-semibold text-[11px] text-slate-300">
                          Upload New File to FTP Server
                        </div>
                        <input
                          type="text"
                          value={ftpUploadName}
                          onChange={(e) => setFtpUploadName(e.target.value)}
                          placeholder="Filename (e.g. backup.cfg)"
                          className="w-full px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                        />
                        <textarea
                          rows={2}
                          value={ftpUploadContent}
                          onChange={(e) => setFtpUploadContent(e.target.value)}
                          className="w-full px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => handleFtpUploadFile(ftpUploadName, ftpUploadContent)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded font-medium"
                        >
                          <Upload className="w-3 h-3" />
                          <span>Upload (STOR)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {desktopApp === 'fileshare' && (
                <div className="space-y-4">
                  <form onSubmit={handleSmbConnect} className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={smbServerIp}
                      onChange={(e) => setSmbServerIp(e.target.value)}
                      placeholder="File Server IP or hostname (e.g. 192.168.10.50)"
                      className="flex-1 min-w-52 px-3 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                    />
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded font-medium"
                    >
                      Connect Share (SMB/445)
                    </button>
                  </form>
                  {smbStatus && <p className="font-mono text-sky-400">{smbStatus}</p>}

                  {smbShares.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-2.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {smbShares.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setSmbActiveShare(s.name)}
                              className={`px-2.5 py-1 rounded font-mono text-[11px] border ${
                                smbActiveShare === s.name
                                  ? 'bg-sky-600 text-white border-sky-500'
                                  : 'bg-[var(--nl-bg-surface)] border-[var(--nl-border)] text-slate-300'
                              }`}
                            >
                              \\{s.name} ({s.permission === 'read' ? 'RO' : 'RW'})
                            </button>
                          ))}
                        </div>
                        <div className="space-y-1.5 max-h-56 overflow-y-auto">
                          {(smbShares.find((s) => s.name === smbActiveShare)?.files || []).map(
                            (f) => (
                              <div
                                key={f.id}
                                className="p-2.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2 font-mono font-semibold">
                                  <span className="truncate">{f.name}</span>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-slate-400">{f.sizeKb} KB</span>
                                    <button
                                      type="button"
                                      onClick={() => handleSmbDownloadFile(smbActiveShare, f.name)}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-sky-600 hover:bg-sky-500 text-white rounded font-sans text-[11px]"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>Copy Local</span>
                                    </button>
                                  </div>
                                </div>
                                <pre className="text-[11px] text-slate-400 whitespace-pre-wrap">
                                  {f.content}
                                </pre>
                              </div>
                            )
                          )}
                        </div>
                      </div>

                      <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-2.5">
                        <h4 className="font-semibold">Upload to \\{smbActiveShare}</h4>
                        <input
                          type="text"
                          value={smbUploadName}
                          onChange={(e) => setSmbUploadName(e.target.value)}
                          placeholder="Filename"
                          className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                        />
                        <textarea
                          rows={3}
                          value={smbUploadContent}
                          onChange={(e) => setSmbUploadContent(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleSmbUploadFile(smbUploadName, smbUploadContent)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-medium"
                          >
                            <Upload className="w-3 h-3" />
                            <span>Upload to Share</span>
                          </button>
                        </div>
                        {(device.localFiles || []).length > 0 && (
                          <div className="pt-2 border-t border-[var(--nl-border)] space-y-1">
                            <div className="text-[11px] text-slate-400">
                              Quick push from local host files:
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {(device.localFiles || []).map((lf) => (
                                <button
                                  key={lf.id}
                                  type="button"
                                  onClick={() => handleSmbUploadFile(lf.name, lf.content)}
                                  className="px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] hover:border-sky-500 rounded font-mono text-[11px]"
                                >
                                  ↑ {lf.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {desktopApp === 'print' && (
                <form
                  onSubmit={handleSubmitPrint}
                  className="p-4 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-semibold">Send Print Job to Network Printer (TCP/9100)</h4>
                    {discoveredPrinters.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] text-slate-400">Detected Printers:</span>
                        {discoveredPrinters.map((dp) => (
                          <button
                            key={dp.id}
                            type="button"
                            onClick={() => setPrintTargetIp(dp.ip)}
                            className={`px-2 py-0.5 rounded border font-mono text-[11px] ${
                              printTargetIp === dp.ip
                                ? 'bg-sky-600 border-sky-500 text-white'
                                : 'bg-[var(--nl-bg-surface)] border-[var(--nl-border)] text-slate-300'
                            }`}
                          >
                            {dp.name} ({dp.ip})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={printTargetIp}
                      onChange={(e) => setPrintTargetIp(e.target.value)}
                      placeholder="Printer IPv4"
                      className="px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                    />
                    <input
                      type="text"
                      value={printDocName}
                      onChange={(e) => setPrintDocName(e.target.value)}
                      placeholder="Document Name"
                      className="px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded"
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={printPages}
                      onChange={(e) => setPrintPages(Number(e.target.value))}
                      className="px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-md font-medium"
                  >
                    Print Document
                  </button>
                  {printStatus && <p className="font-mono text-sky-400">{printStatus}</p>}
                </form>
              )}

              {desktopApp === 'wifi' && (
                <div className="p-4 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-3">
                  <h4 className="font-semibold">Wireless Adapter Credentials</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-400 mb-1">Target SSID</label>
                      <input
                        type="text"
                        value={device.wirelessClient?.ssid || ''}
                        onChange={(e) =>
                          onUpdateDevice({
                            ...device,
                            wirelessClient: {
                              ...device.wirelessClient,
                              ssid: e.target.value,
                            },
                          })
                        }
                        placeholder="PrasaTek-WiFi"
                        className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">WPA2 Passphrase</label>
                      <input
                        type="text"
                        value={device.wirelessClient?.passphrase || ''}
                        onChange={(e) =>
                          onUpdateDevice({
                            ...device,
                            wirelessClient: {
                              ...device.wirelessClient,
                              passphrase: e.target.value,
                            },
                          })
                        }
                        placeholder="netlab123"
                        className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                      />
                    </div>
                  </div>
                  <p className="text-slate-400">
                    Connect a Wireless Link cable between this client&apos;s wlan0 port and an
                    Access Point or Wireless Router with matching SSID &amp; WPA2 passphrase.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* INTERFACES & CONFIG */}
          {tab === 'config' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Hostname</label>
                  <input
                    type="text"
                    value={device.name}
                    onChange={(e) => onUpdateDevice({ ...device, name: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                  />
                </div>
                {isRouterOrFw && (
                  <div>
                    <label className="block text-slate-400 mb-1">Routing Protocol</label>
                    <select
                      value={device.routingProtocol || 'static'}
                      onChange={(e) =>
                        onUpdateDevice({
                          ...device,
                          routingProtocol: e.target.value as 'static' | 'rip-v2' | 'ospf',
                        })
                      }
                      className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                    >
                      <option value="static">Static Routing</option>
                      <option value="rip-v2">RIP v2 (Distance Vector)</option>
                      <option value="ospf">OSPF (Link-State SPF)</option>
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-slate-400 mb-1">Power State</label>
                  <button
                    type="button"
                    onClick={() => onUpdateDevice({ ...device, powerOn: !device.powerOn })}
                    className={`w-full py-1.5 rounded font-medium ${
                      device.powerOn
                        ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                        : 'bg-red-100 dark:bg-red-500/20 text-red-800 dark:text-red-300'
                    }`}
                  >
                    {device.powerOn ? 'Online (Powered On)' : 'Powered Off'}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold">Interfaces ({device.interfaces.length})</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {device.interfaces.map((iface) => {
                    const analysis = iface.isL3
                      ? analyzeInterfaceIpConfig(device, iface, allDevices, connections)
                      : null;
                    return (
                      <div
                        key={iface.id}
                        className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold">
                            {iface.name} · {iface.medium}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateDevice({
                                ...device,
                                interfaces: device.interfaces.map((i) =>
                                  i.id === iface.id ? { ...i, adminUp: !i.adminUp } : i
                                ),
                              })
                            }
                            className={`px-2 py-0.5 rounded text-[11px] ${
                              iface.adminUp
                                ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                                : 'bg-red-100 dark:bg-red-500/20 text-red-800 dark:text-red-300'
                            }`}
                          >
                            {iface.adminUp ? 'Up' : 'Shutdown'}
                          </button>
                        </div>
                        {iface.isL3 && (
                          <div className="space-y-1.5">
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={iface.ipAddress}
                                onChange={(e) =>
                                  onUpdateDevice({
                                    ...device,
                                    interfaces: device.interfaces.map((i) =>
                                      i.id === iface.id ? { ...i, ipAddress: e.target.value } : i
                                    ),
                                  })
                                }
                                placeholder="IPv4"
                                className={`px-2 py-1 bg-[var(--nl-bg-surface)] border rounded font-mono ${
                                  analysis && !analysis.validIp
                                    ? 'border-red-500'
                                    : 'border-[var(--nl-border)]'
                                }`}
                              />
                              <input
                                type="text"
                                value={iface.subnetMask}
                                onChange={(e) =>
                                  onUpdateDevice({
                                    ...device,
                                    interfaces: device.interfaces.map((i) =>
                                      i.id === iface.id ? { ...i, subnetMask: e.target.value } : i
                                    ),
                                  })
                                }
                                placeholder="Mask"
                                className={`px-2 py-1 bg-[var(--nl-bg-surface)] border rounded font-mono ${
                                  analysis && !analysis.validMask
                                    ? 'border-red-500'
                                    : 'border-[var(--nl-border)]'
                                }`}
                              />
                            </div>
                            <input
                              type="text"
                              value={iface.ipv6Address || ''}
                              onChange={(e) =>
                                onUpdateDevice({
                                  ...device,
                                  interfaces: device.interfaces.map((i) =>
                                    i.id === iface.id ? { ...i, ipv6Address: e.target.value } : i
                                  ),
                                })
                              }
                              placeholder="Optional IPv6 (e.g. 2001:db8::1/64)"
                              className={`w-full px-2 py-1 bg-[var(--nl-bg-surface)] border rounded font-mono text-[11px] ${
                                analysis && !analysis.validIpv6
                                  ? 'border-red-500'
                                  : 'border-[var(--nl-border)]'
                              }`}
                            />
                            {analysis && analysis.diagnostics.length > 0 && (
                              <div className="text-[11px] space-y-0.5">
                                {analysis.diagnostics.map((d) => (
                                  <div
                                    key={d.id}
                                    className={
                                      d.severity === 'error'
                                        ? 'text-red-400'
                                        : d.severity === 'warning'
                                        ? 'text-amber-400'
                                        : 'text-emerald-400'
                                    }
                                  >
                                    {lang === 'si' ? d.messageSi : d.messageEn}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* CISCO IOS CLI */}
          {tab === 'cli' && (
            <div className="bg-[#070A12] border border-slate-800 rounded-lg overflow-hidden">
              <div className="h-80 overflow-y-auto p-3 font-mono text-xs text-slate-200 space-y-1">
                {iosOutput.map((line, i) => (
                  <div key={i} className="whitespace-pre-wrap">
                    {line}
                  </div>
                ))}
              </div>
              <form
                onSubmit={handleIosCmd}
                className="flex items-center gap-2 px-3 py-2 border-t border-slate-800 bg-[#0B101B]"
              >
                <span className="font-mono text-sky-400">
                  {getCliPrompt(device.name, iosSession)}
                </span>
                <input
                  type="text"
                  value={iosInput}
                  onChange={(e) => setIosInput(e.target.value)}
                  placeholder='Try "enable", "conf t", "int Gig0/0", "ip address 192.168.1.1 255.255.255.0"'
                  className="flex-1 bg-transparent font-mono text-slate-100 focus:outline-none"
                />
              </form>
            </div>
          )}

          {/* SECURITY: ACLs & NAT */}
          {tab === 'security' && (
            <div className="space-y-5">
              <div className="p-4 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold">
                    <Shield className="w-4 h-4 text-sky-400" />
                    <span>NAT / PAT Overload</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDevice({
                        ...device,
                        natConfig: {
                          ...device.natConfig,
                          enabled: !device.natConfig?.enabled,
                        },
                      })
                    }
                    className={`px-3 py-1 rounded font-medium ${
                      device.natConfig?.enabled
                        ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {device.natConfig?.enabled ? 'NAT Enabled' : 'NAT Disabled'}
                  </button>
                </div>
                {device.natConfig?.enabled && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-400 mb-1">Outside Public Interface</label>
                      <select
                        value={device.natConfig.outsideInterfaceId || ''}
                        onChange={(e) =>
                          onUpdateDevice({
                            ...device,
                            natConfig: {
                              ...device.natConfig!,
                              outsideInterfaceId: e.target.value,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded"
                      >
                        <option value="">Select Interface</option>
                        {device.interfaces
                          .filter((i) => i.isL3)
                          .map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.name} ({i.ipAddress || 'Unassigned'})
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-semibold">Access Control Lists (ACL / Firewall Rules — Top-Down Priority)</h4>
                  <button
                    type="button"
                    onClick={() => {
                      const testProto =
                        aclProto === 'tcp'
                          ? aclPort === '443'
                            ? 'HTTPS'
                            : aclPort === '21'
                            ? 'FTP'
                            : aclPort === '445'
                            ? 'SMB'
                            : 'HTTP'
                          : aclProto === 'udp'
                          ? 'DNS'
                          : 'ICMP';
                      const res = evaluateAcls(
                        device,
                        aclDirection,
                        aclInterfaceId || device.interfaces[0]?.id || '',
                        testProto,
                        aclSrcIp.trim() === 'any' ? '192.168.1.10' : aclSrcIp.trim(),
                        aclDstIp.trim() === 'any' ? '10.0.2.100' : aclDstIp.trim(),
                        aclPort ? Number(aclPort) : undefined
                      );
                      setAclTestResult(
                        res.matchedRule
                          ? `${res.permitted ? 'PERMITTED' : 'BLOCKED'} by Rule #${(res.matchedIndex ?? 0) + 1} (${res.matchedRule.action.toUpperCase()} ${res.matchedRule.protocol.toUpperCase()} ${res.matchedRule.srcIp} -> ${res.matchedRule.dstIp || 'any'})`
                          : 'PERMITTED (no matching explicit rule matched sample packet)'
                      );
                    }}
                    className="px-3 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] hover:border-sky-500 rounded font-medium"
                  >
                    Test Rule Order
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <select
                    value={aclDirection}
                    onChange={(e) => setAclDirection(e.target.value as 'in' | 'out')}
                    className="px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                    aria-label="ACL Direction"
                  >
                    <option value="in">Inbound (in)</option>
                    <option value="out">Outbound (out)</option>
                  </select>
                  <select
                    value={aclInterfaceId}
                    onChange={(e) => setAclInterfaceId(e.target.value)}
                    className="px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                    aria-label="ACL Interface"
                  >
                    <option value="">All Interfaces</option>
                    {device.interfaces
                      .filter((i) => i.isL3)
                      .map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} ({i.ipAddress || 'Unassigned'})
                        </option>
                      ))}
                  </select>
                  <select
                    value={aclAction}
                    onChange={(e) => setAclAction(e.target.value as 'permit' | 'deny')}
                    className="px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                    aria-label="ACL Action"
                  >
                    <option value="deny">Deny (Block)</option>
                    <option value="permit">Permit (Allow)</option>
                  </select>
                  <select
                    value={aclProto}
                    onChange={(e) =>
                      setAclProto(e.target.value as 'ip' | 'icmp' | 'tcp' | 'udp')
                    }
                    className="px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                    aria-label="ACL Protocol"
                  >
                    <option value="icmp">ICMP</option>
                    <option value="tcp">TCP</option>
                    <option value="udp">UDP</option>
                    <option value="ip">Any IP</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  <input
                    type="text"
                    value={aclSrcIp}
                    onChange={(e) => setAclSrcIp(e.target.value)}
                    placeholder="Src IP / any"
                    className="px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                  />
                  <input
                    type="text"
                    value={aclSrcMask}
                    onChange={(e) => setAclSrcMask(e.target.value)}
                    placeholder="Src Mask"
                    className="px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                  />
                  <input
                    type="text"
                    value={aclDstIp}
                    onChange={(e) => setAclDstIp(e.target.value)}
                    placeholder="Dst IP / any"
                    className="px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                  />
                  <input
                    type="text"
                    value={aclDstMask}
                    onChange={(e) => setAclDstMask(e.target.value)}
                    placeholder="Dst Mask"
                    className="px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                  />
                  <input
                    type="text"
                    value={aclPort}
                    onChange={(e) => setAclPort(e.target.value)}
                    placeholder="Port (opt)"
                    className="px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const rule: AclRule = {
                        id: generateId('acl'),
                        type: 'extended',
                        direction: aclDirection,
                        interfaceId: aclInterfaceId || undefined,
                        action: aclAction,
                        protocol: aclProto,
                        srcIp: aclSrcIp.trim() || 'any',
                        srcMask: aclSrcMask.trim() || '255.255.255.255',
                        dstIp: aclDstIp.trim() || 'any',
                        dstMask: aclDstMask.trim() || '255.255.255.255',
                        dstPort: aclPort ? Number(aclPort) : undefined,
                      };
                      onUpdateDevice({
                        ...device,
                        acls: [...(device.acls || []), rule],
                      });
                    }}
                    className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded font-medium"
                  >
                    Add Rule
                  </button>
                </div>
                {aclTestResult && (
                  <p className="font-mono text-[11px] text-sky-400">{aclTestResult}</p>
                )}

                {(device.acls || []).length > 0 && (
                  <div className="border border-[var(--nl-border)] rounded-lg divide-y divide-[var(--nl-border)] font-mono">
                    {(device.acls || []).map((r, idx, arr) => {
                      const ifaceName = r.interfaceId
                        ? device.interfaces.find((i) => i.id === r.interfaceId)?.name || 'IF'
                        : 'ALL';
                      return (
                        <div
                          key={r.id}
                          className="p-2.5 bg-[var(--nl-bg-app)] flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-slate-500 shrink-0">#{idx + 1}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                                r.action === 'permit'
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : 'bg-red-500/15 text-red-400'
                              }`}
                            >
                              {r.action.toUpperCase()}
                            </span>
                            <span className="truncate">
                              [{r.direction.toUpperCase()}/{ifaceName}] {r.protocol.toUpperCase()}{' '}
                              {r.srcIp} → {r.dstIp || 'any'}{' '}
                              {r.dstPort ? `port ${r.dstPort}` : ''}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => {
                                const next = [...arr];
                                [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                onUpdateDevice({ ...device, acls: next });
                              }}
                              title="Increase Priority (Move Up)"
                              className="p-1 text-slate-400 hover:text-sky-400 disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === arr.length - 1}
                              onClick={() => {
                                const next = [...arr];
                                [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                onUpdateDevice({ ...device, acls: next });
                              }}
                              title="Decrease Priority (Move Down)"
                              className="p-1 text-slate-400 hover:text-sky-400 disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateDevice({
                                  ...device,
                                  acls: arr.filter((x) => x.id !== r.id),
                                })
                              }
                              title="Delete Rule"
                              className="p-1 text-slate-400 hover:text-red-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* DYNAMIC SWITCH PORTS & POE */}
          {tab === 'ports' && isSwitch && (
            <SwitchPortManagerPanel
              device={device}
              allDevices={allDevices}
              connections={connections}
              onUpdateDevice={onUpdateDevice}
              onReplaceTopology={onReplaceDeviceAndConnections}
              onDisconnectConnection={onDisconnectConnection}
            />
          )}

          {/* SWITCH VLANS & PORTS */}
          {tab === 'vlans' && (
            <div className="space-y-5">
              <div className="flex gap-2">
                <input
                  type="number"
                  value={newVlanId}
                  onChange={(e) => setNewVlanId(e.target.value)}
                  placeholder="VLAN ID (e.g. 30)"
                  className="w-36 px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                />
                <input
                  type="text"
                  value={newVlanName}
                  onChange={(e) => setNewVlanName(e.target.value)}
                  placeholder="VLAN Name (e.g. Guest)"
                  className="flex-1 px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                />
                <button
                  type="button"
                  onClick={() => {
                    const vid = Number(newVlanId);
                    if (!Number.isInteger(vid) || vid < 1 || vid > 4094) return;
                    const existing = device.vlans || [{ id: 1, name: 'default' }];
                    if (existing.some((v) => v.id === vid)) return;
                    onUpdateDevice({
                      ...device,
                      vlans: [...existing, { id: vid, name: newVlanName.trim() || `VLAN${vid}` }],
                    });
                    setNewVlanId('');
                    setNewVlanName('');
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 bg-sky-600 text-white rounded"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add VLAN</span>
                </button>
              </div>

              <div className="border border-[var(--nl-border)] rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[var(--nl-bg-app)] border-b border-[var(--nl-border)] text-slate-400">
                    <tr>
                      <th className="p-2.5">Port</th>
                      <th className="p-2.5">Mode</th>
                      <th className="p-2.5">Access VLAN</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--nl-border)]">
                    {device.interfaces
                      .filter((i) => !i.isL3 && i.medium !== 'console')
                      .map((iface) => (
                        <tr key={iface.id}>
                          <td className="p-2.5 font-mono font-semibold">{iface.name}</td>
                          <td className="p-2.5">
                            <select
                              value={iface.vlanMode || 'access'}
                              onChange={(e) =>
                                onUpdateDevice({
                                  ...device,
                                  interfaces: device.interfaces.map((i) =>
                                    i.id === iface.id
                                      ? { ...i, vlanMode: e.target.value as 'access' | 'trunk' }
                                      : i
                                  ),
                                })
                              }
                              className="px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                            >
                              <option value="access">Access</option>
                              <option value="trunk">Trunk (802.1Q)</option>
                            </select>
                          </td>
                          <td className="p-2.5">
                            {iface.vlanMode === 'trunk' ? (
                              <span className="font-mono text-sky-400">All (1, 10, 20, 30...)</span>
                            ) : (
                              <select
                                value={iface.accessVlan || 1}
                                onChange={(e) =>
                                  onUpdateDevice({
                                    ...device,
                                    interfaces: device.interfaces.map((i) =>
                                      i.id === iface.id
                                        ? { ...i, accessVlan: Number(e.target.value) }
                                        : i
                                    ),
                                  })
                                }
                                className="px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                              >
                                {(device.vlans || [{ id: 1, name: 'default' }]).map((v) => (
                                  <option key={v.id} value={v.id}>
                                    VLAN {v.id} ({v.name})
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                          <td className="p-2.5">
                            <span
                              className={iface.adminUp ? 'text-emerald-400' : 'text-red-400'}
                            >
                              {iface.adminUp ? 'Up' : 'Shutdown'}
                            </span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SERVER SERVICES */}
          {tab === 'services' && device.serverServices && (
            <div className="space-y-4">
              <div className="flex items-center gap-1.5 flex-wrap pb-2 border-b border-[var(--nl-border)]">
                {(['dhcp', 'dns', 'http', 'ftp', 'fileshare', 'email', 'ntp'] as const).map((svc) => (
                  <button
                    key={svc}
                    type="button"
                    onClick={() => setServiceTab(svc)}
                    className={`px-3 py-1 rounded-md font-medium uppercase ${
                      serviceTab === svc
                        ? 'bg-sky-600 text-white'
                        : 'bg-[var(--nl-bg-app)] text-slate-400'
                    }`}
                  >
                    {svc === 'fileshare' ? 'File Share' : svc}
                  </button>
                ))}
              </div>

              {serviceTab === 'dhcp' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-2">
                      <ServerIcon className="w-4 h-4 text-sky-400" />
                      DHCP Service
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDevice({
                          ...device,
                          serverServices: {
                            ...device.serverServices!,
                            dhcp: {
                              ...device.serverServices!.dhcp,
                              enabled: !device.serverServices!.dhcp.enabled,
                            },
                          },
                        })
                      }
                      className={`px-3 py-1 rounded font-medium ${
                        device.serverServices.dhcp.enabled
                          ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {device.serverServices.dhcp.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                  {device.serverServices.dhcp.pools.map((pool) => (
                    <div
                      key={pool.id}
                      className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg grid grid-cols-2 sm:grid-cols-3 gap-2.5"
                    >
                      <div>
                        <label className="block text-[11px] text-slate-400">Network</label>
                        <input
                          type="text"
                          value={pool.network}
                          onChange={(e) =>
                            onUpdateDevice({
                              ...device,
                              serverServices: {
                                ...device.serverServices!,
                                dhcp: {
                                  ...device.serverServices!.dhcp,
                                  pools: device.serverServices!.dhcp.pools.map((p) =>
                                    p.id === pool.id ? { ...p, network: e.target.value } : p
                                  ),
                                },
                              },
                            })
                          }
                          className="w-full px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400">Mask</label>
                        <input
                          type="text"
                          value={pool.subnetMask}
                          onChange={(e) =>
                            onUpdateDevice({
                              ...device,
                              serverServices: {
                                ...device.serverServices!,
                                dhcp: {
                                  ...device.serverServices!.dhcp,
                                  pools: device.serverServices!.dhcp.pools.map((p) =>
                                    p.id === pool.id ? { ...p, subnetMask: e.target.value } : p
                                  ),
                                },
                              },
                            })
                          }
                          className="w-full px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400">Start IP</label>
                        <input
                          type="text"
                          value={pool.startIp}
                          onChange={(e) =>
                            onUpdateDevice({
                              ...device,
                              serverServices: {
                                ...device.serverServices!,
                                dhcp: {
                                  ...device.serverServices!.dhcp,
                                  pools: device.serverServices!.dhcp.pools.map((p) =>
                                    p.id === pool.id ? { ...p, startIp: e.target.value } : p
                                  ),
                                },
                              },
                            })
                          }
                          className="w-full px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400">Default Gateway</label>
                        <input
                          type="text"
                          value={pool.defaultGateway}
                          onChange={(e) =>
                            onUpdateDevice({
                              ...device,
                              serverServices: {
                                ...device.serverServices!,
                                dhcp: {
                                  ...device.serverServices!.dhcp,
                                  pools: device.serverServices!.dhcp.pools.map((p) =>
                                    p.id === pool.id ? { ...p, defaultGateway: e.target.value } : p
                                  ),
                                },
                              },
                            })
                          }
                          className="w-full px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400">DNS Server</label>
                        <input
                          type="text"
                          value={pool.dnsServer}
                          onChange={(e) =>
                            onUpdateDevice({
                              ...device,
                              serverServices: {
                                ...device.serverServices!,
                                dhcp: {
                                  ...device.serverServices!.dhcp,
                                  pools: device.serverServices!.dhcp.pools.map((p) =>
                                    p.id === pool.id ? { ...p, dnsServer: e.target.value } : p
                                  ),
                                },
                              },
                            })
                          }
                          className="w-full px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                        />
                      </div>
                      <div className="flex items-end">
                        <span className="text-[11px] text-slate-400 font-mono">
                          Active Leases: {pool.leases.length} / {pool.maxUsers}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {serviceTab === 'dns' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">DNS Records (A / CNAME)</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDevice({
                          ...device,
                          serverServices: {
                            ...device.serverServices!,
                            dns: {
                              ...device.serverServices!.dns,
                              records: [
                                ...device.serverServices!.dns.records,
                                {
                                  id: generateId('dns'),
                                  domain: 'app.prasatek.local',
                                  type: 'A',
                                  value: device.interfaces[0]?.ipAddress || '192.168.10.50',
                                },
                              ],
                            },
                          },
                        })
                      }
                      className="px-2.5 py-1 bg-sky-600 text-white rounded"
                    >
                      Add Record
                    </button>
                  </div>
                  {device.serverServices.dns.records.map((rec) => (
                    <div key={rec.id} className="flex gap-2">
                      <input
                        type="text"
                        value={rec.domain}
                        onChange={(e) =>
                          onUpdateDevice({
                            ...device,
                            serverServices: {
                              ...device.serverServices!,
                              dns: {
                                ...device.serverServices!.dns,
                                records: device.serverServices!.dns.records.map((r) =>
                                  r.id === rec.id ? { ...r, domain: e.target.value } : r
                                ),
                              },
                            },
                          })
                        }
                        className="flex-1 px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                      />
                      <select
                        value={rec.type}
                        onChange={(e) =>
                          onUpdateDevice({
                            ...device,
                            serverServices: {
                              ...device.serverServices!,
                              dns: {
                                ...device.serverServices!.dns,
                                records: device.serverServices!.dns.records.map((r) =>
                                  r.id === rec.id
                                    ? { ...r, type: e.target.value as 'A' | 'CNAME' }
                                    : r
                                ),
                              },
                            },
                          })
                        }
                        className="px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                      >
                        <option value="A">A</option>
                        <option value="CNAME">CNAME</option>
                      </select>
                      <input
                        type="text"
                        value={rec.value}
                        onChange={(e) =>
                          onUpdateDevice({
                            ...device,
                            serverServices: {
                              ...device.serverServices!,
                              dns: {
                                ...device.serverServices!.dns,
                                records: device.serverServices!.dns.records.map((r) =>
                                  r.id === rec.id ? { ...r, value: e.target.value } : r
                                ),
                              },
                            },
                          })
                        }
                        className="flex-1 px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateDevice({
                            ...device,
                            serverServices: {
                              ...device.serverServices!,
                              dns: {
                                ...device.serverServices!.dns,
                                records: device.serverServices!.dns.records.filter(
                                  (r) => r.id !== rec.id
                                ),
                              },
                            },
                          })
                        }
                        className="text-slate-400 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {serviceTab === 'http' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">HTTP &amp; HTTPS Web Server</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateDevice({
                            ...device,
                            serverServices: {
                              ...device.serverServices!,
                              http: {
                                ...device.serverServices!.http,
                                enabled: !device.serverServices!.http.enabled,
                              },
                            },
                          })
                        }
                        className={`px-3 py-1 rounded ${
                          device.serverServices.http.enabled
                            ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {device.serverServices.http.enabled ? 'HTTP (80) On' : 'HTTP Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateDevice({
                            ...device,
                            serverServices: {
                              ...device.serverServices!,
                              http: {
                                ...device.serverServices!.http,
                                httpsEnabled: device.serverServices!.http.httpsEnabled === false,
                              },
                            },
                          })
                        }
                        className={`px-3 py-1 rounded ${
                          device.serverServices.http.httpsEnabled !== false
                            ? 'bg-sky-100 dark:bg-sky-500/20 text-sky-800 dark:text-sky-300'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {device.serverServices.http.httpsEnabled !== false
                          ? 'HTTPS TLS (443) On'
                          : 'HTTPS Off'}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">HTTP TCP Port</label>
                      <input
                        type="number"
                        value={device.serverServices.http.port || 80}
                        onChange={(e) =>
                          onUpdateDevice({
                            ...device,
                            serverServices: {
                              ...device.serverServices!,
                              http: {
                                ...device.serverServices!.http,
                                port: Number(e.target.value) || 80,
                              },
                            },
                          })
                        }
                        className="w-full px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">HTTPS TLS Port</label>
                      <input
                        type="number"
                        value={device.serverServices.http.httpsPort || 443}
                        onChange={(e) =>
                          onUpdateDevice({
                            ...device,
                            serverServices: {
                              ...device.serverServices!,
                              http: {
                                ...device.serverServices!.http,
                                httpsPort: Number(e.target.value) || 443,
                              },
                            },
                          })
                        }
                        className="w-full px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                      />
                    </div>
                  </div>
                  {device.serverServices.http.sites.map((site) => (
                    <div
                      key={site.id}
                      className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-2"
                    >
                      <input
                        type="text"
                        value={site.title}
                        onChange={(e) =>
                          onUpdateDevice({
                            ...device,
                            serverServices: {
                              ...device.serverServices!,
                              http: {
                                ...device.serverServices!.http,
                                sites: device.serverServices!.http.sites.map((s) =>
                                  s.id === site.id ? { ...s, title: e.target.value } : s
                                ),
                              },
                            },
                          })
                        }
                        className="w-full px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-semibold"
                      />
                      <textarea
                        rows={3}
                        value={site.body}
                        onChange={(e) =>
                          onUpdateDevice({
                            ...device,
                            serverServices: {
                              ...device.serverServices!,
                              http: {
                                ...device.serverServices!.http,
                                sites: device.serverServices!.http.sites.map((s) =>
                                  s.id === site.id ? { ...s, body: e.target.value } : s
                                ),
                              },
                            },
                          })
                        }
                        className="w-full px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded"
                      />
                    </div>
                  ))}
                </div>
              )}

              {serviceTab === 'ftp' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      FTP Service (Default: admin / netlab)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDevice({
                          ...device,
                          serverServices: {
                            ...device.serverServices!,
                            ftp: {
                              ...device.serverServices!.ftp,
                              enabled: !device.serverServices!.ftp.enabled,
                            },
                          },
                        })
                      }
                      className={`px-3 py-1 rounded ${
                        device.serverServices.ftp.enabled
                          ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {device.serverServices.ftp.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-2">
                      <div className="font-semibold text-[11px]">FTP Accounts</div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={newFtpUser}
                          onChange={(e) => setNewFtpUser(e.target.value)}
                          placeholder="Username"
                          className="flex-1 px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded"
                        />
                        <input
                          type="text"
                          value={newFtpPass}
                          onChange={(e) => setNewFtpPass(e.target.value)}
                          placeholder="Password"
                          className="flex-1 px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newFtpUser.trim()) return;
                            onUpdateDevice({
                              ...device,
                              serverServices: {
                                ...device.serverServices!,
                                ftp: {
                                  ...device.serverServices!.ftp,
                                  users: [
                                    ...device.serverServices!.ftp.users,
                                    { username: newFtpUser.trim(), password: newFtpPass },
                                  ],
                                },
                              },
                            });
                            setNewFtpUser('');
                            setNewFtpPass('');
                          }}
                          className="px-2.5 py-1 bg-sky-600 text-white rounded"
                        >
                          Add
                        </button>
                      </div>
                      <div className="space-y-1">
                        {device.serverServices.ftp.users.map((u, idx) => (
                          <div
                            key={`${u.username}_${idx}`}
                            className="flex items-center justify-between px-2 py-1 bg-[var(--nl-bg-surface)] rounded font-mono text-[11px]"
                          >
                            <span>{u.username}</span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateDevice({
                                  ...device,
                                  serverServices: {
                                    ...device.serverServices!,
                                    ftp: {
                                      ...device.serverServices!.ftp,
                                      users: device.serverServices!.ftp.users.filter(
                                        (_, i) => i !== idx
                                      ),
                                    },
                                  },
                                })
                              }
                              className="text-slate-400 hover:text-red-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-2">
                      <div className="font-semibold text-[11px]">Add File to FTP Root</div>
                      <input
                        type="text"
                        value={newServerFileName}
                        onChange={(e) => setNewServerFileName(e.target.value)}
                        placeholder="filename.cfg"
                        className="w-full px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                      />
                      <textarea
                        rows={2}
                        value={newServerFileContent}
                        onChange={(e) => setNewServerFileContent(e.target.value)}
                        placeholder="File contents..."
                        className="w-full px-2 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newServerFileName.trim()) return;
                          onUpdateDevice({
                            ...device,
                            serverServices: {
                              ...device.serverServices!,
                              ftp: {
                                ...device.serverServices!.ftp,
                                files: [
                                  {
                                    id: generateId('ftpfile'),
                                    name: newServerFileName.trim(),
                                    sizeKb: Math.max(1, Math.ceil(newServerFileContent.length / 64) + 1),
                                    content: newServerFileContent || 'FTP server file',
                                  },
                                  ...device.serverServices!.ftp.files,
                                ],
                              },
                            },
                          });
                          setNewServerFileName('');
                          setNewServerFileContent('');
                        }}
                        className="px-2.5 py-1 bg-sky-600 text-white rounded"
                      >
                        Add FTP File
                      </button>
                    </div>
                  </div>

                  <div className="border border-[var(--nl-border)] rounded-lg divide-y divide-[var(--nl-border)]">
                    {device.serverServices.ftp.files.map((f) => (
                      <div key={f.id} className="p-2.5 bg-[var(--nl-bg-app)] flex justify-between items-center">
                        <span className="font-mono">{f.name} ({f.sizeKb} KB)</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDevice({
                              ...device,
                              serverServices: {
                                ...device.serverServices!,
                                ftp: {
                                  ...device.serverServices!.ftp,
                                  files: device.serverServices!.ftp.files.filter(
                                    (x) => x.id !== f.id
                                  ),
                                },
                              },
                            })
                          }
                          className="text-slate-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {serviceTab === 'fileshare' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">SMB File Sharing Service (TCP/445)</span>
                    <button
                      type="button"
                      onClick={() => {
                        const current = device.serverServices!.fileShare || {
                          enabled: true,
                          shares: [],
                        };
                        onUpdateDevice({
                          ...device,
                          serverServices: {
                            ...device.serverServices!,
                            fileShare: {
                              ...current,
                              enabled: !current.enabled,
                            },
                          },
                        });
                      }}
                      className={`px-3 py-1 rounded ${
                        device.serverServices.fileShare?.enabled
                          ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {device.serverServices.fileShare?.enabled ? 'SMB Enabled' : 'Disabled'}
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newShareName}
                      onChange={(e) => setNewShareName(e.target.value)}
                      placeholder="New shared folder name (e.g. Finance)"
                      className="flex-1 px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
                    />
                    <select
                      value={newSharePerm}
                      onChange={(e) => setNewSharePerm(e.target.value as 'read' | 'read-write')}
                      className="px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded"
                    >
                      <option value="read-write">Read / Write</option>
                      <option value="read">Read-Only</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        if (!newShareName.trim()) return;
                        const current = device.serverServices!.fileShare || {
                          enabled: true,
                          shares: [],
                        };
                        onUpdateDevice({
                          ...device,
                          serverServices: {
                            ...device.serverServices!,
                            fileShare: {
                              ...current,
                              shares: [
                                ...current.shares,
                                {
                                  id: generateId('share'),
                                  name: newShareName.trim(),
                                  permission: newSharePerm,
                                  files: [],
                                },
                              ],
                            },
                          },
                        });
                        setNewShareName('');
                      }}
                      className="px-3 py-1.5 bg-sky-600 text-white rounded"
                    >
                      Add Share
                    </button>
                  </div>

                  <div className="space-y-2">
                    {(device.serverServices.fileShare?.shares || []).map((sh) => (
                      <div
                        key={sh.id}
                        className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold">\\{sh.name}</span>
                          <div className="flex items-center gap-2">
                            <select
                              value={sh.permission}
                              onChange={(e) => {
                                const current = device.serverServices!.fileShare!;
                                onUpdateDevice({
                                  ...device,
                                  serverServices: {
                                    ...device.serverServices!,
                                    fileShare: {
                                      ...current,
                                      shares: current.shares.map((item) =>
                                        item.id === sh.id
                                          ? {
                                              ...item,
                                              permission: e.target.value as 'read' | 'read-write',
                                            }
                                          : item
                                      ),
                                    },
                                  },
                                });
                              }}
                              className="px-2 py-0.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded text-[11px]"
                            >
                              <option value="read-write">Read / Write</option>
                              <option value="read">Read-Only</option>
                            </select>
                            <span className="text-[11px] text-slate-400">
                              {sh.files.length} file(s)
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {serviceTab === 'email' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      SMTP / POP3 Service ({device.serverServices.email.domain})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDevice({
                          ...device,
                          serverServices: {
                            ...device.serverServices!,
                            email: {
                              ...device.serverServices!.email,
                              enabled: !device.serverServices!.email.enabled,
                            },
                          },
                        })
                      }
                      className={`px-3 py-1 rounded ${
                        device.serverServices.email.enabled
                          ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {device.serverServices.email.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                  <div className="text-slate-400">
                    Mailbox messages: {device.serverServices.email.mailbox.length}
                  </div>
                </div>
              )}

              {serviceTab === 'ntp' && (
                <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">NTP Time Server</span>
                    <span className="text-emerald-400 font-mono">
                      Stratum {device.serverServices.ntp.stratum} · {new Date().toUTCString()}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* NETWORK PRINTER QUEUE */}
          {tab === 'printer' && device.printerConfig && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg">
                <div>
                  <div className="font-semibold">
                    Status: {device.printerConfig.status.toUpperCase()} · Paper:{' '}
                    {device.printerConfig.paperLevel}%
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                    {device.interfaces
                      .filter((i) => i.isL3)
                      .map((i) => `${i.name}: ${i.ipAddress || 'Unassigned'}`)
                      .join(' · ')}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDevice({
                        ...device,
                        printerConfig: {
                          ...device.printerConfig!,
                          paperLevel: 100,
                        },
                      })
                    }
                    className="px-2.5 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] hover:border-sky-500 rounded"
                  >
                    Refill Paper
                  </button>
                  {device.printerConfig.queue.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDevice({
                          ...device,
                          printerConfig: {
                            ...device.printerConfig!,
                            queue: [],
                          },
                        })
                      }
                      className="px-2.5 py-1 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] hover:border-red-500 text-red-700 dark:text-red-300 rounded"
                    >
                      Clear Queue
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDevice({
                        ...device,
                        printerConfig: {
                          ...device.printerConfig!,
                          status: device.printerConfig!.status === 'offline' ? 'ready' : 'offline',
                        },
                      })
                    }
                    className="px-3 py-1 bg-slate-800 text-slate-200 rounded"
                  >
                    {device.printerConfig.status === 'offline' ? 'Set Ready' : 'Set Offline'}
                  </button>
                </div>
              </div>

              {device.type === 'network-printer' && (
                <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-2">
                  <div className="font-semibold text-[11px] text-slate-300">
                    Wireless Printer Adapter (WLAN0)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={device.wirelessClient?.ssid || ''}
                      onChange={(e) =>
                        onUpdateDevice({
                          ...device,
                          wirelessClient: { ...device.wirelessClient, ssid: e.target.value },
                        })
                      }
                      placeholder="Target SSID (e.g. PrasaTek-WiFi)"
                      className="px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded"
                    />
                    <input
                      type="text"
                      value={device.wirelessClient?.passphrase || ''}
                      onChange={(e) =>
                        onUpdateDevice({
                          ...device,
                          wirelessClient: { ...device.wirelessClient, passphrase: e.target.value },
                        })
                      }
                      placeholder="WPA2 Passphrase"
                      className="px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="font-semibold">
                  Print Queue ({device.printerConfig.queue.length})
                </h4>
                {device.printerConfig.queue.length === 0 ? (
                  <p className="text-slate-400">
                    No print jobs received yet. Send a job from any PC&apos;s Print Utility.
                  </p>
                ) : (
                  <div className="border border-[var(--nl-border)] rounded-lg divide-y divide-[var(--nl-border)]">
                    {device.printerConfig.queue.map((job) => (
                      <div key={job.id} className="p-2.5 bg-[var(--nl-bg-app)] flex justify-between">
                        <span>
                          {job.jobName} ({job.pages} pages) · from {job.fromHost}
                        </span>
                        <span className="text-emerald-400 font-mono">{job.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* WIRELESS RADIO */}
          {tab === 'wireless' && device.wirelessConfig && (
            <div className="space-y-3 p-4 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg">
              <div className="flex items-center justify-between">
                <span className="font-semibold">802.11 Wireless Radio</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDevice({
                      ...device,
                      wirelessConfig: {
                        ...device.wirelessConfig!,
                        enabled: !device.wirelessConfig!.enabled,
                      },
                    })
                  }
                  className={`px-3 py-1 rounded ${
                    device.wirelessConfig.enabled
                      ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                      : 'bg-red-100 dark:bg-red-500/20 text-red-800 dark:text-red-300'
                  }`}
                >
                  {device.wirelessConfig.enabled ? 'Radio Enabled' : 'Radio Disabled'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">SSID</label>
                  <input
                    type="text"
                    value={device.wirelessConfig.ssid}
                    onChange={(e) =>
                      onUpdateDevice({
                        ...device,
                        wirelessConfig: {
                          ...device.wirelessConfig!,
                          ssid: e.target.value,
                        },
                      })
                    }
                    className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Security</label>
                  <select
                    value={device.wirelessConfig.security}
                    onChange={(e) =>
                      onUpdateDevice({
                        ...device,
                        wirelessConfig: {
                          ...device.wirelessConfig!,
                          security: e.target.value as 'open' | 'wpa2',
                        },
                      })
                    }
                    className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded"
                  >
                    <option value="wpa2">WPA2-PSK</option>
                    <option value="open">Open</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">WPA2 Passphrase</label>
                  <input
                    type="text"
                    value={device.wirelessConfig.passphrase}
                    onChange={(e) =>
                      onUpdateDevice({
                        ...device,
                        wirelessConfig: {
                          ...device.wirelessConfig!,
                          passphrase: e.target.value,
                        },
                      })
                    }
                    className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded font-mono"
                  />
                </div>
              </div>
            </div>
          )}
          {/* SERVER DATABASE, RESOURCE MONITORING & LOGS */}
          {tab === 'monitoring' && isServer && device.serverServices && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[10px] text-[var(--nl-text-muted)]">CPU Load (Sim)</div>
                  <div className="text-lg font-bold font-mono text-sky-500">
                    {Math.min(95, 14 + connections.filter((c) => c.sourceDeviceId === device.id || c.targetDeviceId === device.id).length * 9)}%
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[10px] text-[var(--nl-text-muted)]">Memory Usage</div>
                  <div className="text-lg font-bold font-mono text-emerald-500">
                    {device.serverServices.database?.enabled ? '42%' : '26%'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[10px] text-[var(--nl-text-muted)]">Active Services</div>
                  <div className="text-lg font-bold font-mono">
                    {[
                      device.serverServices.dhcp.enabled,
                      device.serverServices.dns.enabled,
                      device.serverServices.http.enabled,
                      device.serverServices.http.httpsEnabled,
                      device.serverServices.ftp.enabled,
                      device.serverServices.fileShare?.enabled,
                      device.serverServices.email.enabled,
                      device.serverServices.database?.enabled,
                    ].filter(Boolean).length}/8
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[10px] text-[var(--nl-text-muted)]">Uptime Status</div>
                  <div className={`text-lg font-bold font-mono ${device.powerOn ? 'text-emerald-500' : 'text-red-500'}`}>
                    {device.powerOn ? 'ONLINE' : 'OFFLINE'}
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold">Database Server Simulation</h4>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(device.serverServices.database?.enabled)}
                      onChange={(e) =>
                        onUpdateDevice({
                          ...device,
                          serverServices: {
                            ...device.serverServices!,
                            database: {
                              engine: device.serverServices!.database?.engine || 'postgresql',
                              port: device.serverServices!.database?.port || 5432,
                              maxConnections: device.serverServices!.database?.maxConnections || 100,
                              databases: device.serverServices!.database?.databases || [
                                { name: 'netlab_inventory', tables: 12, sizeMb: 128, owner: 'admin' },
                              ],
                              enabled: e.target.checked,
                            },
                          },
                        })
                      }
                    />
                    <span>{device.serverServices.database?.enabled ? 'Running' : 'Stopped'}</span>
                  </label>
                </div>
                {device.serverServices.database && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span>Engine: {device.serverServices.database.engine.toUpperCase()}</span>
                      <span>·</span>
                      <span>Port: :{device.serverServices.database.port}</span>
                      <span>·</span>
                      <span>Max Conn: {device.serverServices.database.maxConnections}</span>
                    </div>
                    <div className="space-y-1 font-mono text-[11px]">
                      {device.serverServices.database.databases.map((db) => (
                        <div key={db.name} className="p-2 rounded bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] flex justify-between">
                          <span>{db.name} ({db.tables} tables)</span>
                          <span>{db.sizeMb} MB · owner: {db.owner}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-semibold text-slate-200">Server Event Logs</div>
                <div className="max-h-44 overflow-y-auto font-mono text-[10px] space-y-1 text-slate-300">
                  {(device.serverServices.logs || []).map((log) => (
                    <div key={log.id}>
                      [{new Date(log.timestamp).toLocaleTimeString()}] [{log.service}] [{log.level.toUpperCase()}] {log.message}
                    </div>
                  ))}
                  {(!device.serverServices.logs || device.serverServices.logs.length === 0) && (
                    <div className="text-slate-500">No events recorded yet.</div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
