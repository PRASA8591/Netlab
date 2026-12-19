import React, { useState } from 'react';
import {
  Power,
  Trash2,
  Plus,
  Cable,
  AlertTriangle,
  CheckCircle2,
  AlignHorizontalDistributeCenter,
  AlignVerticalDistributeCenter,
  ExternalLink,
  Layers,
  Copy,
} from 'lucide-react';
import { recommendConnectionBetweenDevices } from '../../engine/cableAssistant';
import { analyzeInterfaceIpConfig } from '../../engine/ipAssistant';
import { isValidIPv4, isValidSubnetMask } from '../../engine/ipUtils';
import { evaluateConnectionStatus } from '../../engine/simulationEngine';
import { computeStpTopology } from '../../engine/stpEngine';
import { CABLE_TYPES, getCatalogItem } from '../../models/deviceCatalog';
import { generateId } from '../../models/deviceFactory';
import type { LanguageCode } from '../../types/academy';
import type {
  CableType,
  NetworkConnection,
  NetworkDevice,
  NetworkInterface,
  StaticRoute,
} from '../../types/network';
import { DeviceIcon } from '../DeviceIcon';

interface PropertiesSidebarProps {
  devices: NetworkDevice[];
  connections: NetworkConnection[];
  selectedDeviceIds: string[];
  selectedConnectionId: string | null;
  lang?: LanguageCode;
  onUpdateDevice: (updated: NetworkDevice) => void;
  onUpdateConnection: (updated: NetworkConnection) => void;
  onDeleteDevices: (deviceIds: string[]) => void;
  onDeleteConnection: (connectionId: string) => void;
  onAlignDevices: (axis: 'horizontal' | 'vertical') => void;
  onGroupSelected: () => void;
  onDuplicateSelected: () => void;
  onOpenConfigModal: (deviceId: string) => void;
}

export const PropertiesSidebar: React.FC<PropertiesSidebarProps> = ({
  devices,
  connections,
  selectedDeviceIds,
  selectedConnectionId,
  lang = 'en',
  onUpdateDevice,
  onUpdateConnection,
  onDeleteDevices,
  onDeleteConnection,
  onAlignDevices,
  onGroupSelected,
  onDuplicateSelected,
  onOpenConfigModal,
}) => {
  const [routeDest, setRouteDest] = useState('');
  const [routeMask, setRouteMask] = useState('255.255.255.0');
  const [routeNextHop, setRouteNextHop] = useState('');
  const [routeError, setRouteError] = useState<string | null>(null);
  const [cableTargetId, setCableTargetId] = useState('');

  const stp = computeStpTopology(devices, connections);

  const selectedConnection = selectedConnectionId
    ? connections.find((c) => c.id === selectedConnectionId) || null
    : null;

  if (selectedConnection) {
    const srcDev = devices.find((d) => d.id === selectedConnection.sourceDeviceId);
    const dstDev = devices.find((d) => d.id === selectedConnection.targetDeviceId);
    const srcIf = srcDev?.interfaces.find((i) => i.id === selectedConnection.sourceInterfaceId);
    const dstIf = dstDev?.interfaces.find((i) => i.id === selectedConnection.targetInterfaceId);
    const linkStatus = evaluateConnectionStatus(selectedConnection, devices, stp);

    return (
      <aside className="w-80 shrink-0 bg-[var(--nl-bg-surface-2)] border-l border-[var(--nl-border)] flex flex-col min-h-0">
        <div className="px-4 py-3 border-b border-[var(--nl-border)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cable className="w-4 h-4 text-sky-400" />
            <h2 className="text-xs font-semibold">Connection Properties</h2>
          </div>
          <button
            type="button"
            onClick={() => onDeleteConnection(selectedConnection.id)}
            className="p-1.5 text-slate-400 hover:text-red-400 rounded transition-colors"
            title="Remove cable"
            aria-label="Remove cable"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs overflow-y-auto">
          <div className="p-3 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Link Status</span>
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  linkStatus.isUp ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {linkStatus.isUp ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Up</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{linkStatus.stpBlocked ? 'STP Blocking' : 'Down'}</span>
                  </>
                )}
              </span>
            </div>
            {!linkStatus.isUp && linkStatus.reason && (
              <p className="text-[11px] text-amber-400">{linkStatus.reason}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="block font-semibold text-slate-300">Cable Type</label>
            <select
              value={selectedConnection.cableType}
              onChange={(e) =>
                onUpdateConnection({
                  ...selectedConnection,
                  cableType: e.target.value as CableType,
                })
              }
              className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-md"
            >
              {CABLE_TYPES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-slate-300">Endpoints</h3>
            <div className="p-3 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Source</span>
                <span className="font-mono">
                  {srcDev?.name} · {srcIf?.name}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Target</span>
                <span className="font-mono">
                  {dstDev?.name} · {dstIf?.name}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onDeleteConnection(selectedConnection.id)}
            className="w-full py-2 px-3 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 border border-red-300 dark:border-red-800/60 text-red-800 dark:text-red-200 rounded-lg font-medium transition-colors"
          >
            Disconnect Cable
          </button>
        </div>
      </aside>
    );
  }

  if (selectedDeviceIds.length > 1) {
    return (
      <aside className="w-80 shrink-0 bg-[var(--nl-bg-surface-2)] border-l border-[var(--nl-border)] flex flex-col min-h-0">
        <div className="px-4 py-3 border-b border-[var(--nl-border)]">
          <h2 className="text-xs font-semibold">
            Multiple Devices ({selectedDeviceIds.length})
          </h2>
        </div>
        <div className="p-4 space-y-2.5 text-xs">
          <p className="text-slate-400">
            Drag any selected device on the canvas to move the group together.
          </p>
          <button
            type="button"
            onClick={() => onAlignDevices('horizontal')}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] hover:border-sky-500 rounded-lg transition-colors"
          >
            <AlignHorizontalDistributeCenter className="w-3.5 h-3.5" />
            <span>Align Horizontally</span>
          </button>
          <button
            type="button"
            onClick={() => onAlignDevices('vertical')}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] hover:border-sky-500 rounded-lg transition-colors"
          >
            <AlignVerticalDistributeCenter className="w-3.5 h-3.5" />
            <span>Align Vertically</span>
          </button>
          <button
            type="button"
            onClick={onGroupSelected}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] hover:border-sky-500 rounded-lg transition-colors"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Group Selected Devices</span>
          </button>
          <button
            type="button"
            onClick={onDuplicateSelected}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] hover:border-sky-500 rounded-lg transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicate Selected</span>
          </button>
          <button
            type="button"
            onClick={() => onDeleteDevices(selectedDeviceIds)}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 border border-red-300 dark:border-red-800/60 text-red-800 dark:text-red-200 rounded-lg transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Selected ({selectedDeviceIds.length})</span>
          </button>
        </div>
      </aside>
    );
  }

  const device =
    selectedDeviceIds.length === 1
      ? devices.find((d) => d.id === selectedDeviceIds[0]) || null
      : null;

  if (!device) {
    return (
      <aside className="w-80 shrink-0 bg-[var(--nl-bg-surface-2)] border-l border-[var(--nl-border)] flex flex-col min-h-0">
        <div className="px-4 py-3 border-b border-[var(--nl-border)]">
          <h2 className="text-xs font-semibold">Properties & Inspector</h2>
        </div>
        <div className="p-6 text-xs text-slate-400 space-y-2">
          <p className="font-medium text-slate-300">No device or link selected</p>
          <p className="leading-relaxed">
            Click a device to edit IPv4 interfaces, routing, or power. Double-click any device
            to open its full Desktop, IOS CLI, Server Services, or Security Console.
          </p>
        </div>
      </aside>
    );
  }

  const catalog = getCatalogItem(device.type);
  const isSwitch = device.type === 'switch-l2' || device.type === 'switch-l3';
  const isRouter =
    device.type === 'router' ||
    device.type === 'switch-l3' ||
    device.type === 'firewall' ||
    device.type === 'wireless-router';
  const isEndHost = !isSwitch && !isRouter && device.type !== 'hub' && device.type !== 'access-point';

  const updateInterface = (ifaceId: string, patch: Partial<NetworkInterface>) => {
    onUpdateDevice({
      ...device,
      interfaces: device.interfaces.map((iface) =>
        iface.id === ifaceId ? { ...iface, ...patch } : iface
      ),
    });
  };

  const handleAddStaticRoute = (e: React.FormEvent) => {
    e.preventDefault();
    setRouteError(null);
    if (!isValidIPv4(routeDest)) {
      setRouteError('Destination network must be a valid IPv4 address.');
      return;
    }
    if (!isValidSubnetMask(routeMask)) {
      setRouteError('Subnet mask is invalid.');
      return;
    }
    if (!isValidIPv4(routeNextHop)) {
      setRouteError('Next-hop IP must be a valid IPv4 address.');
      return;
    }

    const newRoute: StaticRoute = {
      id: generateId('route'),
      destination: routeDest.trim(),
      subnetMask: routeMask.trim(),
      nextHop: routeNextHop.trim(),
      protocol: 'static',
    };
    onUpdateDevice({
      ...device,
      staticRoutes: [...device.staticRoutes, newRoute],
    });
    setRouteDest('');
    setRouteNextHop('');
  };

  const getConnectedPeer = (ifaceId: string) => {
    const conn = connections.find(
      (c) =>
        (c.sourceDeviceId === device.id && c.sourceInterfaceId === ifaceId) ||
        (c.targetDeviceId === device.id && c.targetInterfaceId === ifaceId)
    );
    if (!conn) return null;
    const peerId = conn.sourceDeviceId === device.id ? conn.targetDeviceId : conn.sourceDeviceId;
    const peerIfId =
      conn.sourceDeviceId === device.id ? conn.targetInterfaceId : conn.sourceInterfaceId;
    const peer = devices.find((d) => d.id === peerId);
    const peerIf = peer?.interfaces.find((i) => i.id === peerIfId);
    const status = evaluateConnectionStatus(conn, devices, stp);
    return {
      peerName: peer?.name || 'Unknown',
      peerIfName: peerIf?.name || '',
      isUp: status.isUp,
      stpBlocked: status.stpBlocked,
    };
  };

  const gatewayValid =
    !device.defaultGateway.trim() || isValidIPv4(device.defaultGateway.trim());

  return (
    <aside className="w-80 shrink-0 bg-[var(--nl-bg-surface-2)] border-l border-[var(--nl-border)] flex flex-col min-h-0">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--nl-border)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-md bg-sky-500/10 text-sky-400 flex items-center justify-center shrink-0">
            <DeviceIcon type={device.type} className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-semibold truncate">{device.name}</h2>
            <p className="text-[11px] text-slate-400 truncate">
              {catalog.label} · {device.model}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onDuplicateSelected}
            className="p-1.5 text-slate-400 hover:text-sky-400 rounded transition-colors"
            title="Duplicate device (Ctrl+D)"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteDevices([device.id])}
            className="p-1.5 text-slate-400 hover:text-red-400 rounded transition-colors"
            title="Delete device"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Properties Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        <button
          type="button"
          onClick={() => onOpenConfigModal(device.id)}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-sky-600 hover:bg-sky-500 text-white font-medium rounded-lg transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Open Full Configuration Window</span>
        </button>

        {/* General Settings */}
        <section className="space-y-3">
          <h3 className="font-semibold text-slate-300">General</h3>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Hostname</label>
            <input
              type="text"
              value={device.name}
              onChange={(e) => onUpdateDevice({ ...device, name: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-md focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex items-center justify-between p-2.5 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-lg">
            <div className="flex items-center gap-2">
              <Power
                className={`w-3.5 h-3.5 ${
                  device.powerOn ? 'text-emerald-400' : 'text-slate-500'
                }`}
              />
              <span className="font-medium">Power: {device.powerOn ? 'On' : 'Off'}</span>
            </div>
            <button
              type="button"
              onClick={() => onUpdateDevice({ ...device, powerOn: !device.powerOn })}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                device.powerOn
                  ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-500/25'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {device.powerOn ? 'Turn Off' : 'Turn On'}
            </button>
          </div>

          {isEndHost && (
            <>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Default Gateway (IPv4)
                </label>
                <input
                  type="text"
                  value={device.defaultGateway}
                  onChange={(e) =>
                    onUpdateDevice({ ...device, defaultGateway: e.target.value })
                  }
                  placeholder="e.g. 192.168.1.1"
                  className={`w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border rounded-md font-mono focus:outline-none ${
                    gatewayValid
                      ? 'border-[var(--nl-border)] focus:border-sky-500'
                      : 'border-red-500'
                  }`}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Preferred DNS</label>
                <input
                  type="text"
                  value={device.dnsServer || ''}
                  onChange={(e) =>
                    onUpdateDevice({ ...device, dnsServer: e.target.value })
                  }
                  placeholder="e.g. 192.168.10.50"
                  className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-md font-mono focus:outline-none focus:border-sky-500"
                />
              </div>
            </>
          )}
        </section>

        {/* Network Interfaces */}
        <section className="space-y-3 pt-4 border-t border-[var(--nl-border)]">
          <h3 className="font-semibold text-slate-300">
            Network Interfaces ({device.interfaces.length})
          </h3>
          <div className="space-y-2.5">
            {device.interfaces.map((iface) => {
              const peer = getConnectedPeer(iface.id);
              const analysis = iface.isL3
                ? analyzeInterfaceIpConfig(device, iface, devices, connections)
                : null;
              const ipValid = !iface.ipAddress.trim() || isValidIPv4(iface.ipAddress);
              const maskValid =
                !iface.subnetMask.trim() || isValidSubnetMask(iface.subnetMask);

              return (
                <div
                  key={iface.id}
                  className="p-3 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-lg space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-semibold">
                        {iface.name} · {iface.medium}
                      </span>
                      <div className="text-[11px] font-mono text-slate-400">
                        {iface.macAddress}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateInterface(iface.id, { adminUp: !iface.adminUp })}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap ${
                        iface.adminUp
                          ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                          : 'bg-red-100 dark:bg-red-500/15 text-red-800 dark:text-red-300'
                      }`}
                    >
                      {iface.adminUp ? 'Admin Up' : 'Shutdown'}
                    </button>
                  </div>

                  <div className="text-[11px]">
                    {peer ? (
                      <span
                        className={
                          peer.isUp
                            ? 'text-emerald-400'
                            : peer.stpBlocked
                            ? 'text-amber-400'
                            : 'text-red-400'
                        }
                      >
                        {peer.peerName} ({peer.peerIfName}) ·{' '}
                        {peer.isUp ? 'Up' : peer.stpBlocked ? 'STP Blocking' : 'Down'}
                      </span>
                    ) : (
                      <span className="text-slate-500">Unplugged</span>
                    )}
                  </div>

                  {!iface.isL3 && isSwitch && iface.medium !== 'console' && (
                    <div className="text-[11px] font-mono text-sky-400">
                      {iface.vlanMode === 'trunk'
                        ? 'Mode: 802.1Q Trunk'
                        : `Mode: Access · VLAN ${iface.accessVlan || 1}`}
                    </div>
                  )}

                  {iface.isL3 && (
                    <div className="grid grid-cols-1 gap-2 pt-1">
                      <input
                        type="text"
                        value={iface.ipAddress}
                        onChange={(e) =>
                          updateInterface(iface.id, { ipAddress: e.target.value })
                        }
                        placeholder="IPv4 Address"
                        className={`w-full px-2 py-1 bg-[var(--nl-bg-app)] border rounded font-mono ${
                          ipValid ? 'border-[var(--nl-border)]' : 'border-red-500'
                        }`}
                      />
                      <input
                        type="text"
                        value={iface.subnetMask}
                        onChange={(e) =>
                          updateInterface(iface.id, { subnetMask: e.target.value })
                        }
                        placeholder="Subnet Mask"
                        className={`w-full px-2 py-1 bg-[var(--nl-bg-app)] border rounded font-mono ${
                          maskValid ? 'border-[var(--nl-border)]' : 'border-red-500'
                        }`}
                      />
                      {analysis?.subnet && (
                        <div className="text-[10px] font-mono text-slate-400">
                          Net {analysis.subnet.networkAddress}/{analysis.subnet.cidr} · Range{' '}
                          {analysis.subnet.firstUsableHost}–{analysis.subnet.lastUsableHost}
                        </div>
                      )}
                      {analysis?.diagnostics
                        .filter((d) => d.severity !== 'ok')
                        .map((d) => (
                          <div
                            key={d.id}
                            className={`text-[10px] leading-snug ${
                              d.severity === 'error' ? 'text-red-400' : 'text-amber-400'
                            }`}
                          >
                            {lang === 'si' ? d.messageSi : d.messageEn}
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Cable & Connection Assistant */}
        {devices.length > 1 && (
          <section className="space-y-2.5 pt-4 border-t border-[var(--nl-border)]">
            <h3 className="font-semibold text-slate-300 flex items-center gap-1.5">
              <Cable className="w-3.5 h-3.5 text-sky-400" />
              <span>Cable &amp; Connection Assistant</span>
            </h3>
            <select
              value={cableTargetId}
              onChange={(e) => setCableTargetId(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-md text-xs"
            >
              <option value="">Select peer device to inspect link...</option>
              {devices
                .filter((d) => d.id !== device.id)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.model})
                  </option>
                ))}
            </select>
            {cableTargetId &&
              (() => {
                const target = devices.find((d) => d.id === cableTargetId);
                if (!target) return null;
                const rec = recommendConnectionBetweenDevices(device, target, connections);
                return (
                  <div
                    className={`p-3 rounded-lg border text-[11px] space-y-1.5 ${
                      rec.compatible
                        ? 'bg-emerald-500/10 border-emerald-500/30'
                        : 'bg-red-500/10 border-red-500/30'
                    }`}
                  >
                    <div className="font-semibold">
                      {rec.compatible
                        ? `Recommended: ${rec.cableLabel}`
                        : rec.incompatibilityReason || 'Incompatible Devices'}
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      {lang === 'si' ? rec.whySi : rec.whyEn}
                    </p>
                    {rec.compatiblePairs.length > 0 && (
                      <div className="font-mono text-[10px] text-sky-400">
                        Available Ports: {rec.compatiblePairs[0].sourceIf.name} ↔{' '}
                        {rec.compatiblePairs[0].targetIf.name}
                      </div>
                    )}
                  </div>
                );
              })()}
          </section>
        )}

        {/* Static Routes for Routers */}
        {isRouter && (
          <section className="space-y-2.5 pt-4 border-t border-[var(--nl-border)]">
            <h3 className="font-semibold text-slate-300">Static & Default Routes</h3>
            {device.staticRoutes.map((route) => (
              <div
                key={route.id}
                className="flex items-center justify-between p-2 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded text-[11px] font-mono"
              >
                <div className="truncate">
                  {route.destination} / {route.subnetMask} → {route.nextHop}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDevice({
                      ...device,
                      staticRoutes: device.staticRoutes.filter((r) => r.id !== route.id),
                    })
                  }
                  className="p-1 text-slate-400 hover:text-red-400 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}

            <form
              onSubmit={handleAddStaticRoute}
              className="p-3 bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-lg space-y-2"
            >
              <input
                type="text"
                value={routeDest}
                onChange={(e) => setRouteDest(e.target.value)}
                placeholder="Destination (e.g. 0.0.0.0)"
                className="w-full px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
              />
              <input
                type="text"
                value={routeMask}
                onChange={(e) => setRouteMask(e.target.value)}
                placeholder="Mask (255.255.255.0 or 0.0.0.0)"
                className="w-full px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
              />
              <input
                type="text"
                value={routeNextHop}
                onChange={(e) => setRouteNextHop(e.target.value)}
                placeholder="Next Hop IP"
                className="w-full px-2 py-1 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded font-mono"
              />
              {routeError && <p className="text-[11px] text-red-400">{routeError}</p>}
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-1 py-1.5 bg-sky-600 text-white rounded font-medium"
              >
                <Plus className="w-3 h-3" />
                <span>Add Route</span>
              </button>
            </form>
          </section>
        )}

        {/* Dynamic Tables */}
        {isSwitch ? (
          <section className="space-y-2 pt-4 border-t border-[var(--nl-border)]">
            <h3 className="font-semibold text-slate-300">
              MAC Table ({device.macTable.length})
            </h3>
            {device.macTable.length === 0 ? (
              <p className="text-[11px] text-slate-400">
                MAC entries are learned dynamically during frame forwarding.
              </p>
            ) : (
              <div className="bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-lg divide-y divide-[var(--nl-border)]">
                {device.macTable.map((entry, idx) => (
                  <div
                    key={`${entry.macAddress}_${idx}`}
                    className="px-2.5 py-1.5 flex items-center justify-between text-[11px] font-mono"
                  >
                    <span>{entry.macAddress}</span>
                    <span className="text-sky-400">
                      V{entry.vlanId || 1} · {entry.interfaceName}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="space-y-2 pt-4 border-t border-[var(--nl-border)]">
            <h3 className="font-semibold text-slate-300">
              ARP Cache ({device.arpTable.length})
            </h3>
            {device.arpTable.length === 0 ? (
              <p className="text-[11px] text-slate-400">Empty ARP cache.</p>
            ) : (
              <div className="bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-lg divide-y divide-[var(--nl-border)]">
                {device.arpTable.map((entry) => (
                  <div
                    key={entry.ipAddress}
                    className="px-2.5 py-1.5 flex items-center justify-between text-[11px] font-mono"
                  >
                    <span>{entry.ipAddress}</span>
                    <span className="text-slate-400">{entry.macAddress}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </aside>
  );
};
