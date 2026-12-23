import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  HardDrive,
  Monitor,
  Power,
  Trash2,
  Unplug,
  X,
  Zap,
} from 'lucide-react';
import { isSameSubnet, isValidIPv4, isValidSubnetMask } from '../../engine/ipUtils';
import type { LanguageCode } from '../../types/academy';
import type {
  CctvConnection,
  CctvDevice,
  CctvSystemDiagnostics,
  CctvTopologyState,
} from '../../types/cctv';
import { CctvDeviceIcon } from './CctvDeviceIcon';
import { CctvSwitchPortPanel } from './CctvSwitchPortPanel';

interface CctvPropertiesSidebarProps {
  lang: LanguageCode;
  device: CctvDevice | null;
  topology: CctvTopologyState;
  diagnostics: CctvSystemDiagnostics;
  readOnly?: boolean;
  onUpdateDevice: (updated: CctvDevice) => void;
  onReplaceTopology?: (nextTopology: CctvTopologyState) => void;
  onDeleteDevice: (deviceId: string) => void;
  onDisconnectLink: (connectionId: string) => void;
  onOpenPreview: () => void;
  onCloseDrawer?: () => void;
}

export const CctvPropertiesSidebar: React.FC<CctvPropertiesSidebarProps> = ({
  lang,
  device,
  topology,
  diagnostics,
  readOnly = false,
  onUpdateDevice,
  onReplaceTopology,
  onDeleteDevice,
  onDisconnectLink,
  onOpenPreview,
  onCloseDrawer,
}) => {
  if (!device) {
    const cams = topology.devices.filter((d) => d.category === 'cameras');
    return (
      <aside className="w-80 max-w-[90vw] h-full shrink-0 bg-[var(--nl-bg-surface-2)] border-l border-[var(--nl-border)] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--nl-border)] flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--nl-text-muted)]">
            {lang === 'si' ? 'CCTV පද්ධති තත්ත්වය' : 'CCTV System Overview'}
          </h3>
          {onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close CCTV Properties"
              className="xl:hidden p-1.5 rounded-lg border border-[var(--nl-border)] text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
              <div className="text-[11px] text-[var(--nl-text-muted)]">Cameras Online</div>
              <div className="text-lg font-semibold font-mono text-emerald-400 mt-0.5">
                {diagnostics.onlineCount} / {diagnostics.totalCameras}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)]">
              <div className="text-[11px] text-[var(--nl-text-muted)]">Recording Active</div>
              <div className="text-lg font-semibold font-mono text-sky-400 mt-0.5">
                {diagnostics.recordingCount} / {diagnostics.totalCameras}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenPreview}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-sky-600 hover:bg-sky-500 text-white font-semibold rounded-lg transition-colors"
          >
            <Eye className="w-4 h-4" />
            <span>
              {lang === 'si' ? 'Camera Preview විවෘත කරන්න' : 'Open Camera Preview (1/4/9/16)'}
            </span>
          </button>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--nl-text-muted)]">
              {lang === 'si' ? 'කැමරා තත්ත්ව සාරාංශය' : 'Camera Signal Diagnostics'}
            </div>
            {cams.length === 0 ? (
              <p className="text-[var(--nl-text-muted)]">
                Add cameras, a DVR/NVR, HDD, and Monitor to build a CCTV layout.
              </p>
            ) : (
              cams.map((c) => {
                const diag = diagnostics.cameraDiagnostics[c.id];
                return (
                  <div
                    key={c.id}
                    className="p-2.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--nl-text-primary)] truncate">
                        {c.name}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold ${
                          diag?.recording
                            ? 'bg-red-500/15 text-red-400 border border-red-500/40'
                            : diag?.online
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40'
                            : 'bg-amber-500/15 text-amber-400 border border-amber-500/40'
                        }`}
                      >
                        {diag?.recording ? 'REC' : diag?.online ? 'ONLINE' : 'OFFLINE'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--nl-text-muted)] leading-snug">
                      {diag?.reason}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </aside>
    );
  }

  const attachedConnections: Array<{ conn: CctvConnection; peerName: string; localPort: string }> =
    topology.connections
      .filter((c) => c.sourceDeviceId === device.id || c.targetDeviceId === device.id)
      .map((conn) => {
        const isSrc = conn.sourceDeviceId === device.id;
        const peerId = isSrc ? conn.targetDeviceId : conn.sourceDeviceId;
        const portId = isSrc ? conn.sourcePortId : conn.targetPortId;
        const peer = topology.devices.find((d) => d.id === peerId);
        const port = device.ports.find((p) => p.id === portId);
        return {
          conn,
          peerName: peer?.name || 'Unknown',
          localPort: port?.name || 'Port',
        };
      });

  const camDiag = diagnostics.cameraDiagnostics[device.id];
  const recStorage = diagnostics.recorderStorageTb[device.id];
  const poeUsage = diagnostics.switchPoeUsage[device.id];
  const monSig = diagnostics.monitorSignals[device.id];

  // IP validation feedback for IP cameras or Recorders
  const deviceIp =
    device.cameraConfig?.signalType === 'ip'
      ? device.cameraConfig.ipAddress
      : device.recorderConfig?.ipAddress || device.routerConfig?.lanIp || '';
  const deviceMask =
    device.cameraConfig?.signalType === 'ip'
      ? device.cameraConfig.subnetMask
      : device.recorderConfig?.subnetMask || device.routerConfig?.subnetMask || '';

  const ipInvalid =
    Boolean(deviceIp) && (!isValidIPv4(deviceIp) || !isValidSubnetMask(deviceMask));
  const duplicatePeers = deviceIp
    ? topology.devices.filter((other) => {
        if (other.id === device.id || !other.powerOn) return false;
        const otherIp =
          other.cameraConfig?.signalType === 'ip'
            ? other.cameraConfig.ipAddress
            : other.recorderConfig?.ipAddress || other.routerConfig?.lanIp;
        return otherIp === deviceIp;
      })
    : [];

  const firstNvr = topology.devices.find(
    (d) => d.type === 'nvr' || d.type === 'hybrid-dvr'
  );
  const subnetMismatchWithNvr =
    device.cameraConfig?.signalType === 'ip' &&
    firstNvr?.recorderConfig?.ipAddress &&
    !ipInvalid &&
    isValidIPv4(firstNvr.recorderConfig.ipAddress) &&
    !isSameSubnet(deviceIp, deviceMask, firstNvr.recorderConfig.ipAddress);

  const allCameras = topology.devices.filter((d) => d.category === 'cameras');

  return (
    <aside className="w-80 max-w-[90vw] h-full shrink-0 bg-[var(--nl-bg-surface-2)] border-l border-[var(--nl-border)] flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--nl-border)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
            <CctvDeviceIcon type={device.type} className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-[var(--nl-text-primary)] truncate">
              {device.name}
            </h3>
            <p className="text-[11px] font-mono text-[var(--nl-text-muted)] truncate">
              {device.model}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={() => onUpdateDevice({ ...device, powerOn: !device.powerOn })}
                title={device.powerOn ? 'Power Off' : 'Power On'}
                className={`p-1.5 rounded-md border transition-colors ${
                  device.powerOn
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-400'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteDevice(device.id)}
                title="Delete Device"
                className="p-1.5 rounded-md border border-[var(--nl-border)] text-[var(--nl-text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:border-red-500/40"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          {onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close CCTV Properties"
              className="xl:hidden p-1.5 rounded-md border border-[var(--nl-border)] text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {/* Device Name */}
        <div>
          <label className="block text-[11px] font-medium text-[var(--nl-text-muted)] mb-1">
            Device Name
          </label>
          <input
            type="text"
            disabled={readOnly}
            value={device.name}
            onChange={(e) => onUpdateDevice({ ...device, name: e.target.value })}
            className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs focus:outline-none focus:border-sky-500"
          />
        </div>

        {/* CAMERA CONFIG */}
        {device.cameraConfig && (
          <div className="space-y-3 pt-2 border-t border-[var(--nl-border)]">
            {camDiag && (
              <div
                className={`p-2.5 rounded-lg border space-y-1 ${
                  camDiag.recording
                    ? 'bg-emerald-500/10 border-emerald-500/40'
                    : camDiag.online
                    ? 'bg-sky-500/10 border-sky-500/40'
                    : 'bg-amber-500/10 border-amber-500/40'
                }`}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span className="flex items-center gap-1.5">
                    {camDiag.online ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    <span>
                      {camDiag.recording
                        ? 'Online & Recording'
                        : camDiag.online
                        ? 'Online (Not Recording)'
                        : 'Camera Offline'}
                    </span>
                  </span>
                  <span className="font-mono text-[10px] text-[var(--nl-text-muted)]">
                    {camDiag.powerSource}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--nl-text-secondary)] leading-snug">
                  {camDiag.reason}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-[var(--nl-text-muted)] mb-1">
                  Resolution
                </label>
                <select
                  disabled={readOnly}
                  value={device.cameraConfig.resolution}
                  onChange={(e) =>
                    onUpdateDevice({
                      ...device,
                      cameraConfig: {
                        ...device.cameraConfig!,
                        resolution: e.target.value as NonNullable<
                          CctvDevice['cameraConfig']
                        >['resolution'],
                      },
                    })
                  }
                  className="w-full px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs"
                >
                  <option value="720p">720p HD</option>
                  <option value="1080p">1080p FHD</option>
                  <option value="4MP">4MP QHD</option>
                  <option value="4K">4K UHD</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[var(--nl-text-muted)] mb-1">FPS</label>
                <select
                  disabled={readOnly}
                  value={device.cameraConfig.fps}
                  onChange={(e) =>
                    onUpdateDevice({
                      ...device,
                      cameraConfig: {
                        ...device.cameraConfig!,
                        fps: Number(e.target.value) as 15 | 25 | 30,
                      },
                    })
                  }
                  className="w-full px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs"
                >
                  <option value={15}>15 FPS</option>
                  <option value={25}>25 FPS</option>
                  <option value={30}>30 FPS</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-[var(--nl-text-muted)] mb-1">Codec</label>
                <select
                  disabled={readOnly}
                  value={device.cameraConfig.codec || 'H.265'}
                  onChange={(e) =>
                    onUpdateDevice({
                      ...device,
                      cameraConfig: {
                        ...device.cameraConfig!,
                        codec: e.target.value as 'H.264' | 'H.265',
                      },
                    })
                  }
                  className="w-full px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs"
                >
                  <option value="H.265">H.265 (HEVC)</option>
                  <option value="H.264">H.264 (AVC)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[var(--nl-text-muted)] mb-1">Bitrate (Kbps)</label>
                <input
                  type="number"
                  min={512}
                  max={24000}
                  step={256}
                  disabled={readOnly}
                  value={device.cameraConfig.bitrateKbps || 4096}
                  onChange={(e) =>
                    onUpdateDevice({
                      ...device,
                      cameraConfig: {
                        ...device.cameraConfig!,
                        bitrateKbps: Math.max(512, Number(e.target.value) || 4096),
                      },
                    })
                  }
                  className="w-full px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--nl-text-muted)] mb-1">Camera Group / Zone</label>
              <input
                type="text"
                disabled={readOnly}
                placeholder="e.g. Exterior, Lobby, Warehouse"
                value={device.cameraConfig.group || ''}
                onChange={(e) =>
                  onUpdateDevice({
                    ...device,
                    cameraConfig: {
                      ...device.cameraConfig!,
                      group: e.target.value,
                    },
                  })
                }
                className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--nl-text-muted)] mb-1">
                Location Scene Preset
              </label>
              <select
                disabled={readOnly}
                value={device.cameraConfig.scenePreset}
                onChange={(e) =>
                  onUpdateDevice({
                    ...device,
                    cameraConfig: {
                      ...device.cameraConfig!,
                      scenePreset: e.target.value as NonNullable<
                        CctvDevice['cameraConfig']
                      >['scenePreset'],
                    },
                  })
                }
                className="w-full px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs"
              >
                <option value="entrance">Main Gate / Entrance</option>
                <option value="parking">Parking Lot</option>
                <option value="lobby">Reception Lobby</option>
                <option value="corridor">Office Corridor</option>
                <option value="warehouse">Warehouse Bay</option>
                <option value="perimeter">Perimeter Fence</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center justify-between p-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] cursor-pointer">
                <span>Recording Enabled</span>
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={device.cameraConfig.recordingEnabled}
                  onChange={(e) =>
                    onUpdateDevice({
                      ...device,
                      cameraConfig: {
                        ...device.cameraConfig!,
                        recordingEnabled: e.target.checked,
                      },
                    })
                  }
                />
              </label>
              <label className="flex items-center justify-between p-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] cursor-pointer">
                <span>Motion Detection Alerts</span>
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={device.cameraConfig.motionDetection}
                  onChange={(e) =>
                    onUpdateDevice({
                      ...device,
                      cameraConfig: {
                        ...device.cameraConfig!,
                        motionDetection: e.target.checked,
                      },
                    })
                  }
                />
              </label>
              <label className="flex items-center justify-between p-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] cursor-pointer">
                <span>12V DC Local Power Adapter</span>
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={device.cameraConfig.localPowerAdapter}
                  onChange={(e) =>
                    onUpdateDevice({
                      ...device,
                      cameraConfig: {
                        ...device.cameraConfig!,
                        localPowerAdapter: e.target.checked,
                      },
                    })
                  }
                />
              </label>
              <label className="flex items-center justify-between p-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] cursor-pointer">
                <span>Night Vision (IR LED)</span>
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={Boolean(device.cameraConfig.nightVision)}
                  onChange={(e) =>
                    onUpdateDevice({
                      ...device,
                      cameraConfig: {
                        ...device.cameraConfig!,
                        nightVision: e.target.checked,
                      },
                    })
                  }
                />
              </label>
            </div>

            <div className="p-2.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-2">
              <div className="font-semibold text-[11px] text-teal-400">
                Camera Direction &amp; Coverage
              </div>
              <div>
                <div className="flex justify-between text-[11px]">
                  <span>Viewing Angle</span>
                  <span className="font-mono">{device.cameraConfig.viewAngleDeg ?? 35}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={355}
                  step={5}
                  disabled={readOnly}
                  value={device.cameraConfig.viewAngleDeg ?? 35}
                  onChange={(e) =>
                    onUpdateDevice({
                      ...device,
                      cameraConfig: {
                        ...device.cameraConfig!,
                        viewAngleDeg: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px]">
                  <span>Field of View (FOV)</span>
                  <span className="font-mono">{device.cameraConfig.fovDeg ?? 82}°</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={140}
                  step={2}
                  disabled={readOnly}
                  value={device.cameraConfig.fovDeg ?? 82}
                  onChange={(e) =>
                    onUpdateDevice({
                      ...device,
                      cameraConfig: {
                        ...device.cameraConfig!,
                        fovDeg: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px]">
                  <span>Coverage Range</span>
                  <span className="font-mono">{device.cameraConfig.viewDistanceM ?? 11} m</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={45}
                  step={1}
                  disabled={readOnly}
                  value={device.cameraConfig.viewDistanceM ?? 11}
                  onChange={(e) =>
                    onUpdateDevice({
                      ...device,
                      cameraConfig: {
                        ...device.cameraConfig!,
                        viewDistanceM: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full"
                />
              </div>
            </div>

            {device.type === 'ptz-camera' && (
              <div className="p-2.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-2">
                <div className="font-semibold text-[11px] text-sky-400">PTZ Controls</div>
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span>Pan Angle</span>
                    <span className="font-mono">{device.cameraConfig.ptzPanDeg ?? 0}°</span>
                  </div>
                  <input
                    type="range"
                    min={-170}
                    max={170}
                    disabled={readOnly}
                    value={device.cameraConfig.ptzPanDeg ?? 0}
                    onChange={(e) =>
                      onUpdateDevice({
                        ...device,
                        cameraConfig: {
                          ...device.cameraConfig!,
                          ptzPanDeg: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span>Optical Zoom</span>
                    <span className="font-mono">{device.cameraConfig.ptzZoom ?? 1}x</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    step={0.5}
                    disabled={readOnly}
                    value={device.cameraConfig.ptzZoom ?? 1}
                    onChange={(e) =>
                      onUpdateDevice({
                        ...device,
                        cameraConfig: {
                          ...device.cameraConfig!,
                          ptzZoom: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full"
                  />
                </div>
              </div>
            )}

            {device.cameraConfig.signalType === 'ip' && (
              <div className="space-y-2 pt-2 border-t border-[var(--nl-border)]">
                <div className="font-semibold text-[11px] text-[var(--nl-text-muted)] uppercase">
                  IP Camera Network Settings
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--nl-text-muted)] mb-1">
                    IPv4 Address
                  </label>
                  <input
                    type="text"
                    disabled={readOnly}
                    value={device.cameraConfig.ipAddress}
                    onChange={(e) =>
                      onUpdateDevice({
                        ...device,
                        cameraConfig: { ...device.cameraConfig!, ipAddress: e.target.value },
                      })
                    }
                    className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--nl-text-muted)] mb-1">
                    Subnet Mask
                  </label>
                  <input
                    type="text"
                    disabled={readOnly}
                    value={device.cameraConfig.subnetMask}
                    onChange={(e) =>
                      onUpdateDevice({
                        ...device,
                        cameraConfig: { ...device.cameraConfig!, subnetMask: e.target.value },
                      })
                    }
                    className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono text-xs"
                  />
                </div>
                {(ipInvalid || duplicatePeers.length > 0 || subnetMismatchWithNvr) && (
                  <div className="p-2 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-300 dark:border-red-500/40 text-red-800 dark:text-red-300 text-[11px] space-y-0.5">
                    {ipInvalid && <div>Invalid IPv4 address or subnet mask.</div>}
                    {duplicatePeers.length > 0 && (
                      <div>
                        Duplicate IP with {duplicatePeers.map((p) => p.name).join(', ')}.
                      </div>
                    )}
                    {subnetMismatchWithNvr && (
                      <div>
                        Camera subnet differs from {firstNvr?.name} (
                        {firstNvr?.recorderConfig?.ipAddress}).
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* RECORDER CONFIG (DVR / NVR / Hybrid) */}
        {device.recorderConfig && (
          <div className="space-y-3 pt-2 border-t border-[var(--nl-border)]">
            <div className="p-2.5 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Storage Bay Status</span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                    recStorage?.formatted
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-amber-500/15 text-amber-400'
                  }`}
                >
                  {recStorage?.totalTb
                    ? `${recStorage.totalTb} TB · ${recStorage.formatted ? 'Formatted' : 'Unformatted'}`
                    : 'No HDD Attached'}
                </span>
              </div>
              {poeUsage && device.type === 'nvr' && (
                <div className="flex items-center justify-between text-[11px] text-[var(--nl-text-muted)]">
                  <span>Built-in PoE Load</span>
                  <span
                    className={`font-mono ${
                      poeUsage.overloaded ? 'text-red-400 font-semibold' : 'text-cyan-400'
                    }`}
                  >
                    {poeUsage.usedWatts}W / {poeUsage.budgetWatts}W
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] text-[var(--nl-text-muted)] mb-1">
                Recorder LAN IPv4
              </label>
              <input
                type="text"
                disabled={readOnly}
                value={device.recorderConfig.ipAddress}
                onChange={(e) =>
                  onUpdateDevice({
                    ...device,
                    recorderConfig: { ...device.recorderConfig!, ipAddress: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--nl-text-muted)] mb-1">
                Recording Schedule
              </label>
              <select
                disabled={readOnly}
                value={device.recorderConfig.recordingSchedule}
                onChange={(e) =>
                  onUpdateDevice({
                    ...device,
                    recorderConfig: {
                      ...device.recorderConfig!,
                      recordingSchedule: e.target.value as 'continuous' | 'motion' | 'paused',
                    },
                  })
                }
                className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs"
              >
                <option value="continuous">24/7 Continuous Recording</option>
                <option value="motion">Motion-Triggered Recording</option>
                <option value="paused">Paused</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-[11px] text-[var(--nl-text-muted)] uppercase">
                Registered Camera Channels ({device.recorderConfig.registeredCameraIds.length} /{' '}
                {device.recorderConfig.channels})
              </div>
              {allCameras.length === 0 ? (
                <p className="text-[11px] text-[var(--nl-text-muted)]">
                  No cameras on canvas yet.
                </p>
              ) : (
                allCameras.map((cam) => {
                  const compatible =
                    (device.type === 'dvr' && cam.cameraConfig?.signalType === 'analog') ||
                    (device.type === 'nvr' && cam.cameraConfig?.signalType === 'ip') ||
                    device.type === 'hybrid-dvr';
                  const checked = device.recorderConfig!.registeredCameraIds.includes(cam.id);

                  return (
                    <label
                      key={cam.id}
                      className={`flex items-center justify-between gap-2 p-2 rounded-lg border ${
                        compatible
                          ? 'bg-[var(--nl-bg-app)] border-[var(--nl-border)] cursor-pointer'
                          : 'bg-[var(--nl-bg-app)]/40 border-[var(--nl-border)]/40 opacity-55'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-medium truncate">{cam.name}</div>
                        <div className="text-[10px] font-mono text-[var(--nl-text-muted)]">
                          {cam.cameraConfig?.signalType === 'ip'
                            ? cam.cameraConfig.ipAddress
                            : 'Analog BNC'}
                          {!compatible ? ' · Incompatible' : ''}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        disabled={readOnly || !compatible}
                        checked={checked}
                        onChange={(e) => {
                          const curr = device.recorderConfig!.registeredCameraIds;
                          const next = e.target.checked
                            ? Array.from(new Set([...curr, cam.id]))
                            : curr.filter((id) => id !== cam.id);
                          onUpdateDevice({
                            ...device,
                            recorderConfig: {
                              ...device.recorderConfig!,
                              registeredCameraIds: next,
                            },
                          });
                        }}
                      />
                    </label>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* POE SWITCH / ETHERNET SWITCH — Dynamic Port Count & PoE Manager */}
        {device.switchConfig && (
          <CctvSwitchPortPanel
            device={device}
            topology={topology}
            diagnostics={diagnostics}
            readOnly={readOnly}
            onUpdateDevice={onUpdateDevice}
            onReplaceTopology={onReplaceTopology}
            onDisconnectLink={onDisconnectLink}
          />
        )}

        {/* ROUTER */}
        {device.routerConfig && (
          <div className="space-y-2.5 pt-2 border-t border-[var(--nl-border)]">
            <div>
              <label className="block text-[11px] text-[var(--nl-text-muted)] mb-1">
                Router LAN IP
              </label>
              <input
                type="text"
                disabled={readOnly}
                value={device.routerConfig.lanIp}
                onChange={(e) =>
                  onUpdateDevice({
                    ...device,
                    routerConfig: { ...device.routerConfig!, lanIp: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg font-mono text-xs"
              />
            </div>
            <label className="flex items-center justify-between p-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] cursor-pointer">
              <span>Remote Mobile / P2P Viewing</span>
              <input
                type="checkbox"
                disabled={readOnly}
                checked={device.routerConfig.remoteViewEnabled}
                onChange={(e) =>
                  onUpdateDevice({
                    ...device,
                    routerConfig: {
                      ...device.routerConfig!,
                      remoteViewEnabled: e.target.checked,
                    },
                  })
                }
              />
            </label>
          </div>
        )}

        {/* MONITOR */}
        {device.monitorConfig && (
          <div className="space-y-3 pt-2 border-t border-[var(--nl-border)]">
            <div
              className={`p-2.5 rounded-lg border ${
                monSig?.hasSignal
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-300'
                  : 'bg-amber-50 dark:bg-amber-500/10 border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-300'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <Monitor className="w-3.5 h-3.5" />
                <span>{monSig?.hasSignal ? 'HDMI Display Active' : 'No HDMI Signal'}</span>
              </div>
              <p className="text-[11px] mt-1">{monSig?.reason}</p>
            </div>
            <div>
              <label className="block text-[11px] text-[var(--nl-text-muted)] mb-1">
                Default Split-Screen Layout
              </label>
              <select
                disabled={readOnly}
                value={device.monitorConfig.layout}
                onChange={(e) =>
                  onUpdateDevice({
                    ...device,
                    monitorConfig: {
                      ...device.monitorConfig!,
                      layout: Number(e.target.value) as 1 | 4 | 9 | 16,
                    },
                  })
                }
                className="w-full px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs"
              >
                <option value={1}>1 Camera Fullscreen</option>
                <option value={4}>4-Camera Grid (2x2)</option>
                <option value={9}>9-Camera Grid (3x3)</option>
                <option value={16}>16-Camera Grid (4x4)</option>
              </select>
            </div>
            <button
              type="button"
              onClick={onOpenPreview}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-sky-600 hover:bg-sky-500 text-white font-semibold rounded-lg"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Open Live Monitor Grid</span>
            </button>
          </div>
        )}

        {/* HDD STORAGE */}
        {device.storageConfig && (
          <div className="space-y-3 pt-2 border-t border-[var(--nl-border)]">
            <div className="p-3 rounded-lg bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-semibold">
                  <HardDrive className="w-3.5 h-3.5 text-orange-400" />
                  <span>{device.storageConfig.capacityTb} TB Surveillance HDD</span>
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold ${
                    device.storageConfig.formatted
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-amber-500/15 text-amber-400'
                  }`}
                >
                  {device.storageConfig.formatted ? 'FORMATTED' : 'UNFORMATTED'}
                </span>
              </div>
              <div>
                <label className="block text-[11px] text-[var(--nl-text-muted)] mb-1">
                  Capacity (TB)
                </label>
                <select
                  disabled={readOnly}
                  value={device.storageConfig.capacityTb}
                  onChange={(e) =>
                    onUpdateDevice({
                      ...device,
                      storageConfig: {
                        ...device.storageConfig!,
                        capacityTb: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full px-2 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs"
                >
                  <option value={1}>1 TB (Approx. 7 Days)</option>
                  <option value={2}>2 TB (Approx. 14 Days)</option>
                  <option value={4}>4 TB (Approx. 30 Days)</option>
                  <option value={8}>8 TB (Approx. 60 Days)</option>
                </select>
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDevice({
                      ...device,
                      storageConfig: {
                        ...device.storageConfig!,
                        formatted: true,
                      },
                    })
                  }
                  className={`w-full py-2 px-3 rounded-lg font-semibold text-xs transition-colors ${
                    device.storageConfig.formatted
                      ? 'bg-emerald-50 dark:bg-emerald-600/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40'
                      : 'bg-orange-600 hover:bg-orange-500 text-white'
                  }`}
                >
                  {device.storageConfig.formatted
                    ? 'HDD Initialized & Formatted'
                    : 'Format HDD for Recording'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Connected Cables */}
        <div className="space-y-1.5 pt-2 border-t border-[var(--nl-border)]">
          <div className="font-semibold text-[11px] uppercase text-[var(--nl-text-muted)]">
            Physical Cables ({attachedConnections.length})
          </div>
          {attachedConnections.length === 0 ? (
            <p className="text-[11px] text-[var(--nl-text-muted)]">No cables connected yet.</p>
          ) : (
            attachedConnections.map(({ conn, peerName, localPort }) => {
              const st = diagnostics.connectionStates[conn.id];
              return (
                <div
                  key={conn.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)]"
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">
                      {localPort} → {peerName}
                    </div>
                    <div className="text-[10px] font-mono text-[var(--nl-text-muted)]">
                      {conn.cableType.toUpperCase()} · {st?.up ? 'UP' : 'DOWN'}
                    </div>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => onDisconnectLink(conn.id)}
                      title="Disconnect cable"
                      className="p-1 text-[var(--nl-text-muted)] hover:text-red-400 shrink-0"
                    >
                      <Unplug className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
};
