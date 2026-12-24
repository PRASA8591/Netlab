import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
  Unlink,
  WifiOff,
} from 'lucide-react';
import type {
  OfficeDeviceRef,
  OfficeEquipmentPlacement,
  OfficeSaveScope,
  VirtualOfficeProject,
} from '../../../types/itWorld';
import type { CctvDevice } from '../../../types/cctv';
import type { NetworkDevice } from '../../../types/network';
import {
  assignCameraToNvr,
  discoverReachableCamerasForNvr,
  getAllOfficeConnections,
  getCameraNvrStatusMap,
  removeCameraFromNvr,
} from '../../../engine/officeUnifiedEngine';

interface UnifiedDeviceConfigPanelProps {
  project: VirtualOfficeProject;
  placement: OfficeEquipmentPlacement;
  netDevice: NetworkDevice | null;
  cctvDevice: CctvDevice | null;
  onCommit: (next: VirtualOfficeProject, pushHistory: boolean, scope: OfficeSaveScope) => void;
  onRequestDeleteDevice: (placement: OfficeEquipmentPlacement) => void;
  onRequestDisconnect: (connId: string, system: 'network' | 'cctv' | 'cross-system', label: string) => void;
  onOpenConnectFromDevice: (src: OfficeDeviceRef) => void;
  onFlash: (tone: 'ok' | 'error', text: string) => void;
}

export const UnifiedDeviceConfigPanel: React.FC<UnifiedDeviceConfigPanelProps> = ({
  project,
  placement,
  netDevice,
  cctvDevice,
  onCommit,
  onRequestDeleteDevice,
  onRequestDisconnect,
  onOpenConnectFromDevice,
  onFlash,
}) => {
  const [discoveryTriggeredAt, setDiscoveryTriggeredAt] = useState<number>(0);

  const attachedConnections = useMemo(() => {
    if (!placement.deviceRefId) return [];
    return getAllOfficeConnections(project).filter(
      (c) =>
        (c.sourceKind === placement.kind && c.sourceDeviceId === placement.deviceRefId) ||
        (c.targetKind === placement.kind && c.targetDeviceId === placement.deviceRefId)
    );
  }, [placement.deviceRefId, placement.kind, project]);

  const nvrDiscovery = useMemo(() => {
    if (!cctvDevice?.recorderConfig) return null;
    // Reading discoveryTriggeredAt ensures manual Search/Refresh re-runs live BFS
    void discoveryTriggeredAt;
    return discoverReachableCamerasForNvr(project, cctvDevice.id);
  }, [cctvDevice, discoveryTriggeredAt, project]);

  const cameraNvrStatus = useMemo(() => {
    if (!cctvDevice?.cameraConfig) return null;
    return getCameraNvrStatusMap(project).get(cctvDevice.id) || null;
  }, [cctvDevice, project]);

  const updateLabel = (val: string) => {
    onCommit(
      {
        ...project,
        equipment: project.equipment.map((eq) =>
          eq.id === placement.id ? { ...eq, label: val } : eq
        ),
        networkTopology: netDevice
          ? {
              ...project.networkTopology,
              devices: project.networkTopology.devices.map((d) =>
                d.id === netDevice.id ? { ...d, name: val } : d
              ),
            }
          : project.networkTopology,
        cctvTopology: cctvDevice
          ? {
              ...project.cctvTopology,
              devices: project.cctvTopology.devices.map((d) =>
                d.id === cctvDevice.id ? { ...d, name: val } : d
              ),
            }
          : project.cctvTopology,
      },
      false,
      'full'
    );
  };

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-bold text-[var(--nl-text-primary)] truncate">{placement.label}</div>
          <div className="text-[10px] uppercase text-[var(--nl-text-muted)]">
            {placement.kind} · {String(placement.deviceType)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onRequestDeleteDevice(placement)}
          className="p-1.5 rounded hover:bg-red-500/15 text-red-400 shrink-0"
          title="Remove device"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Name */}
      <div>
        <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-1">
          Device Name / Hostname
        </label>
        <input
          value={placement.label}
          onChange={(e) => updateLabel(e.target.value)}
          className="w-full px-2 py-1.5 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs"
        />
      </div>

      {/* Quick Connect Button */}
      {(placement.kind === 'network' || placement.kind === 'cctv') && placement.deviceRefId && (
        <button
          type="button"
          onClick={() =>
            onOpenConnectFromDevice({
              kind: placement.kind as 'network' | 'cctv',
              deviceId: placement.deviceRefId!,
            })
          }
          className="w-full px-2.5 py-1.5 rounded-lg bg-sky-600/20 border border-sky-500/45 hover:bg-sky-600/30 text-sky-300 text-[11px] font-semibold flex items-center justify-center gap-1.5"
        >
          <Link2 className="w-3.5 h-3.5" /> Connect to Any Device...
        </button>
      )}

      {/* Network Device Fields */}
      {netDevice && (
        <div className="space-y-2 pt-2 border-t border-[var(--nl-border)]/70">
          <label className="flex items-center justify-between text-[11px]">
            <span>Power State</span>
            <input
              type="checkbox"
              checked={netDevice.powerOn}
              onChange={(e) =>
                onCommit(
                  {
                    ...project,
                    networkTopology: {
                      ...project.networkTopology,
                      devices: project.networkTopology.devices.map((d) =>
                        d.id === netDevice.id ? { ...d, powerOn: e.target.checked } : d
                      ),
                    },
                  },
                  true,
                  'network'
                )
              }
            />
          </label>
          {netDevice.interfaces[0] && (
            <>
              <div>
                <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">
                  IPv4 Address ({netDevice.interfaces[0].name})
                </label>
                <input
                  value={netDevice.interfaces[0].ipAddress || ''}
                  onChange={(e) => {
                    const ip = e.target.value;
                    onCommit(
                      {
                        ...project,
                        networkTopology: {
                          ...project.networkTopology,
                          devices: project.networkTopology.devices.map((d) =>
                            d.id === netDevice.id
                              ? {
                                  ...d,
                                  interfaces: d.interfaces.map((iface, idx) =>
                                    idx === 0 ? { ...iface, ipAddress: ip } : iface
                                  ),
                                }
                              : d
                          ),
                        },
                      },
                      false,
                      'network'
                    );
                  }}
                  placeholder="192.168.10.10"
                  className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">
                  Subnet Mask
                </label>
                <input
                  value={netDevice.interfaces[0].subnetMask || '255.255.255.0'}
                  onChange={(e) => {
                    const mask = e.target.value;
                    onCommit(
                      {
                        ...project,
                        networkTopology: {
                          ...project.networkTopology,
                          devices: project.networkTopology.devices.map((d) =>
                            d.id === netDevice.id
                              ? {
                                  ...d,
                                  interfaces: d.interfaces.map((iface, idx) =>
                                    idx === 0 ? { ...iface, subnetMask: mask } : iface
                                  ),
                                }
                              : d
                          ),
                        },
                      },
                      false,
                      'network'
                    );
                  }}
                  className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                />
              </div>
            </>
          )}
          <div>
            <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">
              Default Gateway
            </label>
            <input
              value={netDevice.defaultGateway || ''}
              onChange={(e) =>
                onCommit(
                  {
                    ...project,
                    networkTopology: {
                      ...project.networkTopology,
                      devices: project.networkTopology.devices.map((d) =>
                        d.id === netDevice.id ? { ...d, defaultGateway: e.target.value } : d
                      ),
                    },
                  },
                  false,
                  'network'
                )
              }
              placeholder="192.168.10.1"
              className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
            />
          </div>
          {['pc', 'laptop', 'server'].includes(netDevice.type) && (
            <div>
              <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">
                DNS Server
              </label>
              <input
                value={netDevice.dnsServer || ''}
                onChange={(e) =>
                  onCommit(
                    {
                      ...project,
                      networkTopology: {
                        ...project.networkTopology,
                        devices: project.networkTopology.devices.map((d) =>
                          d.id === netDevice.id ? { ...d, dnsServer: e.target.value } : d
                        ),
                      },
                    },
                    false,
                    'network'
                  )
                }
                placeholder="192.168.20.10"
                className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
              />
            </div>
          )}
          <div>
            <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">
              VLAN ID
            </label>
            <input
              type="number"
              min={1}
              max={4094}
              value={placement.vlanId ?? ''}
              onChange={(e) => {
                const v = Number(e.target.value) || undefined;
                onCommit(
                  {
                    ...project,
                    equipment: project.equipment.map((eq) =>
                      eq.id === placement.id ? { ...eq, vlanId: v } : eq
                    ),
                  },
                  false,
                  'layout'
                );
              }}
              className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
            />
          </div>
          {netDevice.interfaces[0]?.macAddress && (
            <div className="flex items-center justify-between text-[10px] px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
              <span className="text-[var(--nl-text-muted)]">MAC</span>
              <span className="font-mono text-[var(--nl-text-primary)]">{netDevice.interfaces[0].macAddress}</span>
            </div>
          )}
          <div className="flex items-center justify-between text-[10px] px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
            <span className="text-[var(--nl-text-muted)]">Ports</span>
            <span className="font-mono text-[var(--nl-text-primary)]">{netDevice.interfaces.length}</span>
          </div>
        </div>
      )}

      {/* CCTV Device Fields */}
      {cctvDevice && (
        <div className="space-y-2 pt-2 border-t border-[var(--nl-border)]/70">
          <label className="flex items-center justify-between text-[11px]">
            <span>Power State</span>
            <input
              type="checkbox"
              checked={cctvDevice.powerOn}
              onChange={(e) =>
                onCommit(
                  {
                    ...project,
                    cctvTopology: {
                      ...project.cctvTopology,
                      devices: project.cctvTopology.devices.map((d) =>
                        d.id === cctvDevice.id ? { ...d, powerOn: e.target.checked } : d
                      ),
                    },
                  },
                  true,
                  'cctv'
                )
              }
            />
          </label>

          {/* PoE Switch Fields */}
          {cctvDevice.switchConfig && (
            <div className="p-2 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] space-y-1.5 text-[10px]">
              <div className="flex justify-between">
                <span className="text-[var(--nl-text-muted)]">PoE Switch</span>
                <span className="font-mono font-bold text-teal-400">
                  {cctvDevice.switchConfig.isPoe ? `${cctvDevice.switchConfig.poeBudgetWatts}W Budget` : 'Non-PoE'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--nl-text-muted)]">Ports</span>
                <span className="font-mono">{cctvDevice.ports.length}</span>
              </div>
            </div>
          )}

          {/* Camera Specific Fields */}
          {cctvDevice.cameraConfig && (
            <div className="space-y-2">
              {cameraNvrStatus && (
                <div
                  className={`p-2 rounded border text-[10px] space-y-0.5 ${
                    cameraNvrStatus.reachable
                      ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                      : 'bg-red-500/15 border-red-500/40 text-red-300'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1">
                    {cameraNvrStatus.reachable ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <WifiOff className="w-3 h-3" />
                    )}
                    NVR: {cameraNvrStatus.nvrName} ({cameraNvrStatus.reachable ? 'Connected' : 'Unreachable'})
                  </div>
                  {cameraNvrStatus.reachable ? (
                    <div className="text-[9px] opacity-85 truncate">
                      Path: {cameraNvrStatus.pathNames.join(' → ')}
                    </div>
                  ) : (
                    <div className="text-[9px] opacity-90">{cameraNvrStatus.reason}</div>
                  )}
                </div>
              )}
              <div>
                <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">
                  Camera IP Address
                </label>
                <input
                  value={cctvDevice.cameraConfig.ipAddress || ''}
                  onChange={(e) => {
                    const ip = e.target.value;
                    onCommit(
                      {
                        ...project,
                        cctvTopology: {
                          ...project.cctvTopology,
                          devices: project.cctvTopology.devices.map((d) =>
                            d.id === cctvDevice.id && d.cameraConfig
                              ? { ...d, cameraConfig: { ...d.cameraConfig, ipAddress: ip } }
                              : d
                          ),
                        },
                      },
                      false,
                      'cctv'
                    );
                  }}
                  className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">
                    Resolution
                  </label>
                  <select
                    value={cctvDevice.cameraConfig.resolution}
                    onChange={(e) =>
                      onCommit(
                        {
                          ...project,
                          cctvTopology: {
                            ...project.cctvTopology,
                            devices: project.cctvTopology.devices.map((d) =>
                              d.id === cctvDevice.id && d.cameraConfig
                                ? {
                                    ...d,
                                    cameraConfig: {
                                      ...d.cameraConfig,
                                      resolution: e.target.value as '720p' | '1080p' | '4MP' | '4K',
                                    },
                                  }
                                : d
                            ),
                          },
                        },
                        true,
                        'cctv'
                      )
                    }
                    className="w-full px-1.5 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[11px]"
                  >
                    <option value="720p">720p</option>
                    <option value="1080p">1080p</option>
                    <option value="4MP">4MP</option>
                    <option value="4K">4K</option>
                  </select>
                </div>
                <div className="flex flex-col justify-end">
                  <label className="flex items-center justify-between text-[10px] px-1.5 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)]">
                    <span>Recording</span>
                    <input
                      type="checkbox"
                      checked={cctvDevice.cameraConfig.recordingEnabled}
                      onChange={(e) =>
                        onCommit(
                          {
                            ...project,
                            cctvTopology: {
                              ...project.cctvTopology,
                              devices: project.cctvTopology.devices.map((d) =>
                                d.id === cctvDevice.id && d.cameraConfig
                                  ? {
                                      ...d,
                                      cameraConfig: {
                                        ...d.cameraConfig,
                                        recordingEnabled: e.target.checked,
                                      },
                                    }
                                  : d
                              ),
                            },
                          },
                          true,
                          'cctv'
                        )
                      }
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[var(--nl-text-muted)]">
                  Aim Angle: {placement.cameraAngleDeg ?? 0}°
                </label>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={placement.cameraAngleDeg ?? 0}
                  onChange={(e) =>
                    onCommit(
                      {
                        ...project,
                        equipment: project.equipment.map((eq) =>
                          eq.id === placement.id ? { ...eq, cameraAngleDeg: Number(e.target.value) } : eq
                        ),
                      },
                      false,
                      'layout'
                    )
                  }
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[var(--nl-text-muted)]">
                  FOV: {placement.fovDeg ?? 82}°
                </label>
                <input
                  type="range"
                  min={30}
                  max={140}
                  value={placement.fovDeg ?? 82}
                  onChange={(e) =>
                    onCommit(
                      {
                        ...project,
                        equipment: project.equipment.map((eq) =>
                          eq.id === placement.id ? { ...eq, fovDeg: Number(e.target.value) } : eq
                        ),
                      },
                      false,
                      'layout'
                    )
                  }
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[var(--nl-text-muted)]">
                  Range: {placement.rangeMeters ?? 12}m
                </label>
                <input
                  type="range"
                  min={4}
                  max={40}
                  value={placement.rangeMeters ?? 12}
                  onChange={(e) =>
                    onCommit(
                      {
                        ...project,
                        equipment: project.equipment.map((eq) =>
                          eq.id === placement.id ? { ...eq, rangeMeters: Number(e.target.value) } : eq
                        ),
                      },
                      false,
                      'layout'
                    )
                  }
                  className="w-full"
                />
              </div>
            </div>
          )}

          {/* NVR / DVR Config + LIVE CROSS-DEPARTMENT CAMERA DISCOVERY */}
          {cctvDevice.recorderConfig && nvrDiscovery && (
            <div className="space-y-2.5 pt-2 border-t border-[var(--nl-border)]/70">
              <div>
                <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-0.5">
                  Recorder IP Address
                </label>
                <input
                  value={cctvDevice.recorderConfig.ipAddress || ''}
                  onChange={(e) => {
                    const ip = e.target.value;
                    onCommit(
                      {
                        ...project,
                        cctvTopology: {
                          ...project.cctvTopology,
                          devices: project.cctvTopology.devices.map((d) =>
                            d.id === cctvDevice.id && d.recorderConfig
                              ? { ...d, recorderConfig: { ...d.recorderConfig, ipAddress: ip } }
                              : d
                          ),
                        },
                      },
                      false,
                      'cctv'
                    );
                  }}
                  className="w-full px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[var(--nl-text-muted)]">Channels</div>
                  <div className="font-mono font-bold text-[var(--nl-text-primary)]">
                    {nvrDiscovery.assignedCount} / {nvrDiscovery.channels}
                  </div>
                </div>
                <div className="px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)]">
                  <div className="text-[var(--nl-text-muted)]">Storage</div>
                  <div className="font-mono font-bold text-[var(--nl-text-primary)]">
                    {cctvDevice.recorderConfig.builtInHddTb} TB
                  </div>
                </div>
              </div>
              <label className="flex items-center justify-between text-[11px]">
                <span>HDD Formatted</span>
                <input
                  type="checkbox"
                  checked={cctvDevice.recorderConfig.hddFormatted}
                  onChange={(e) =>
                    onCommit(
                      {
                        ...project,
                        cctvTopology: {
                          ...project.cctvTopology,
                          devices: project.cctvTopology.devices.map((d) =>
                            d.id === cctvDevice.id && d.recorderConfig
                              ? {
                                  ...d,
                                  recorderConfig: {
                                    ...d.recorderConfig,
                                    hddFormatted: e.target.checked,
                                  },
                                }
                              : d
                          ),
                        },
                      },
                      true,
                      'cctv'
                    )
                  }
                />
              </label>

              {/* Cross-Department Camera Discovery */}
              <div className="p-2 rounded-lg bg-[var(--nl-bg-app)] border border-teal-500/35 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase text-teal-400 flex items-center gap-1">
                    <Camera className="w-3 h-3" /> Camera Discovery
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDiscoveryTriggeredAt(Date.now());
                      onFlash(
                        'ok',
                        `Scanned network: ${nvrDiscovery.reachable.length} reachable, ${nvrDiscovery.unreachable.length} unreachable.`
                      );
                    }}
                    className="px-2 py-0.5 rounded bg-teal-600 hover:bg-teal-500 text-white text-[9px] font-bold flex items-center gap-1"
                  >
                    <RefreshCw className="w-2.5 h-2.5" /> Discover
                  </button>
                </div>

                {nvrDiscovery.reachable.length === 0 ? (
                  <div className="text-[10px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded p-2">
                    No compatible cameras reachable over connected links. Bridge your CCTV PoE switch to the network switch first.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
                    {nvrDiscovery.reachable.map((cam) => (
                      <div
                        key={cam.cameraId}
                        className="p-1.5 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] text-[10px] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-[var(--nl-text-primary)] truncate">
                            {cam.name}
                          </span>
                          {cam.assignedToThisNvr ? (
                            <button
                              type="button"
                              onClick={() =>
                                onCommit(removeCameraFromNvr(project, cctvDevice.id, cam.cameraId), true, 'cctv')
                              }
                              className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-400 text-[9px] font-bold shrink-0"
                            >
                              Remove
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const res = assignCameraToNvr(project, cctvDevice.id, cam.cameraId);
                                if (res.ok) {
                                  onCommit(res.project, true, 'cctv');
                                  onFlash('ok', `Added ${cam.name} to ${cctvDevice.name}.`);
                                } else {
                                  onFlash('error', res.reason || 'Could not assign camera.');
                                }
                              }}
                              className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[9px] font-bold flex items-center gap-0.5 shrink-0"
                            >
                              <Plus className="w-2.5 h-2.5" /> Add
                            </button>
                          )}
                        </div>
                        <div className="text-[9px] text-[var(--nl-text-muted)] font-mono">
                          {cam.ipAddress} · {cam.floorName} → {cam.departmentName}
                        </div>
                        <div className="text-[9px] text-emerald-400 truncate" title={cam.pathNames.join(' → ')}>
                          Path ({cam.hopCount} hops): {cam.pathNames.join(' → ')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {nvrDiscovery.unreachable.length > 0 && (
                  <details className="text-[10px]">
                    <summary className="cursor-pointer text-[var(--nl-text-muted)] hover:text-red-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 text-red-400" />
                      {nvrDiscovery.unreachable.length} Unreachable / Disconnected
                    </summary>
                    <div className="mt-1 space-y-1 max-h-32 overflow-y-auto">
                      {nvrDiscovery.unreachable.map((cam) => (
                        <div
                          key={cam.cameraId}
                          className="p-1.5 rounded bg-red-500/10 border border-red-500/25 text-[9px] text-red-300"
                        >
                          <div className="font-bold flex items-center justify-between gap-1">
                            <span className="truncate">{cam.name}</span>
                            {cam.assignedToThisNvr && (
                              <button
                                type="button"
                                onClick={() =>
                                  onCommit(removeCameraFromNvr(project, cctvDevice.id, cam.cameraId), true, 'cctv')
                                }
                                className="underline text-red-400 shrink-0"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                          <div>{cam.floorName} → {cam.departmentName}</div>
                          <div className="opacity-80">{cam.reason}</div>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active Connections on This Device */}
      {attachedConnections.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-[var(--nl-border)]/70">
          <div className="text-[10px] font-bold uppercase text-[var(--nl-text-muted)]">
            Connections ({attachedConnections.length})
          </div>
          {attachedConnections.map((c) => {
            const isSrc = c.sourceKind === placement.kind && c.sourceDeviceId === placement.deviceRefId;
            const peerName = isSrc ? c.targetName : c.sourceName;
            const peerDept = isSrc ? c.targetDepartmentName : c.sourceDepartmentName;
            const myPort = isSrc ? c.sourcePortName : c.targetPortName;
            return (
              <div
                key={`${c.system}-${c.id}`}
                className="p-2 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[10px] flex items-center justify-between gap-1.5"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--nl-text-primary)] truncate">
                    {myPort} ↔ {peerName}
                  </div>
                  <div className="text-[9px] text-[var(--nl-text-muted)] truncate">
                    {peerDept} · {c.system === 'cross-system' ? 'BRIDGE' : c.system.toUpperCase()} ·{' '}
                    <span className={c.isUp ? 'text-emerald-400' : 'text-red-400'}>
                      {c.isUp ? 'UP' : 'DOWN'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onRequestDisconnect(c.id, c.system, `${c.sourceName} ↔ ${c.targetName}`)
                  }
                  title="Disconnect"
                  className="p-1 rounded hover:bg-red-500/15 text-red-400 shrink-0"
                >
                  <Unlink className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
