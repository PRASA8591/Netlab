import React, { useMemo, useState } from 'react';
import { AlertCircle, Cable, CheckCircle2, Link2, Search, X } from 'lucide-react';
import type { OfficeDeviceRef, VirtualOfficeProject } from '../../../types/itWorld';
import {
  connectAnyOfficeDevices,
  getAllOfficeDevices,
  getOfficeDevicePortOptions,
} from '../../../engine/officeUnifiedEngine';

interface UnifiedConnectModalProps {
  open: boolean;
  project: VirtualOfficeProject;
  initialSource?: OfficeDeviceRef | null;
  onClose: () => void;
  onConnected: (
    nextProject: VirtualOfficeProject,
    summary: string,
    system: 'network' | 'cctv' | 'cross-system'
  ) => void;
}

export const UnifiedConnectModal: React.FC<UnifiedConnectModalProps> = ({
  open,
  project,
  initialSource = null,
  onClose,
  onConnected,
}) => {
  const allDevices = useMemo(
    () =>
      getAllOfficeDevices(project).filter(
        (d) => (d.kind === 'network' || d.kind === 'cctv') && Boolean(d.deviceRefId)
      ),
    [project]
  );

  const [sourceKey, setSourceKey] = useState<string>(
    initialSource ? `${initialSource.kind}:${initialSource.deviceId}` : ''
  );
  const [targetKey, setTargetKey] = useState<string>('');
  const [sourceSearch, setSourceSearch] = useState('');
  const [targetSearch, setTargetSearch] = useState('');
  const [sourcePortId, setSourcePortId] = useState('');
  const [targetPortId, setTargetPortId] = useState('');
  const [cableType, setCableType] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Sync initial source when modal opens with a preselected device
  React.useEffect(() => {
    if (open) {
      setSourceKey(initialSource ? `${initialSource.kind}:${initialSource.deviceId}` : '');
      setTargetKey('');
      setSourcePortId(initialSource?.portId || '');
      setTargetPortId('');
      setCableType('');
      setLabel('');
      setError(null);
      setSourceSearch('');
      setTargetSearch('');
    }
  }, [open, initialSource]);

  const parseRef = (key: string): OfficeDeviceRef | null => {
    if (!key) return null;
    const [kind, deviceId] = key.split(':');
    if ((kind !== 'network' && kind !== 'cctv') || !deviceId) return null;
    return { kind, deviceId };
  };

  const srcRef = parseRef(sourceKey);
  const dstRef = parseRef(targetKey);

  const srcPorts = useMemo(
    () => (srcRef ? getOfficeDevicePortOptions(project, srcRef.kind, srcRef.deviceId) : []),
    [project, srcRef?.kind, srcRef?.deviceId]
  );
  const dstPorts = useMemo(
    () => (dstRef ? getOfficeDevicePortOptions(project, dstRef.kind, dstRef.deviceId) : []),
    [project, dstRef?.kind, dstRef?.deviceId]
  );

  const filterList = (qRaw: string, excludeKey: string) => {
    const q = qRaw.trim().toLowerCase();
    return allDevices.filter((d) => {
      const k = `${d.kind}:${d.deviceRefId}`;
      if (k === excludeKey) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.departmentName.toLowerCase().includes(q) ||
        d.floorName.toLowerCase().includes(q) ||
        d.deviceType.toLowerCase().includes(q) ||
        d.ipAddress.toLowerCase().includes(q)
      );
    });
  };

  const filteredSources = useMemo(
    () => filterList(sourceSearch, targetKey),
    [allDevices, sourceSearch, targetKey]
  );
  const filteredTargets = useMemo(
    () => filterList(targetSearch, sourceKey),
    [allDevices, targetSearch, sourceKey]
  );

  const linkKind: 'network' | 'cctv' | 'cross-system' | null =
    srcRef && dstRef
      ? srcRef.kind === dstRef.kind
        ? srcRef.kind
        : 'cross-system'
      : null;

  const cableOptions = useMemo(() => {
    if (linkKind === 'network') {
      return [
        { value: '', label: 'Auto (Cat6 Straight-Through)' },
        { value: 'straight-through', label: 'Cat6 Straight-Through' },
        { value: 'crossover', label: 'Cat6 Crossover' },
        { value: 'fiber', label: 'OS2 Fiber Optic (10G)' },
        { value: 'wireless', label: 'Wireless Link' },
      ];
    }
    if (linkKind === 'cctv') {
      return [
        { value: '', label: 'Auto (Match Port Medium)' },
        { value: 'ethernet-poe', label: 'Cat6 Ethernet + PoE' },
        { value: 'ethernet', label: 'Cat6 Ethernet (Data)' },
        { value: 'bnc', label: 'RG59 Coax (BNC Analog)' },
        { value: 'hdmi-vga', label: 'HDMI / VGA Display' },
        { value: 'sata-storage', label: 'SATA Storage Cable' },
      ];
    }
    if (linkKind === 'cross-system') {
      return [
        { value: '', label: 'Cat6 Ethernet Uplink' },
        { value: 'ethernet', label: 'Cat6 Ethernet (Uplink/Data)' },
        { value: 'fiber', label: 'OS2 Fiber Optic (Backbone)' },
        { value: 'ethernet-poe', label: 'Cat6 PoE Link' },
      ];
    }
    return [{ value: '', label: 'Select both devices first' }];
  }, [linkKind]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!srcRef || !dstRef) {
      setError('Please select both a source device and a destination device.');
      return;
    }
    const res = connectAnyOfficeDevices(
      project,
      { ...srcRef, portId: sourcePortId || undefined },
      { ...dstRef, portId: targetPortId || undefined },
      {
        cableType: cableType || undefined,
        label: label.trim() || undefined,
        purpose: linkKind === 'cross-system' ? 'uplink' : undefined,
      }
    );
    if (!res.ok) {
      setError(res.reason || 'Port compatibility check failed.');
      return;
    }
    const sDev = allDevices.find((d) => `${d.kind}:${d.deviceRefId}` === sourceKey);
    const dDev = allDevices.find((d) => `${d.kind}:${d.deviceRefId}` === targetKey);
    onConnected(
      res.project,
      `Connected ${sDev?.name || 'Source'} ↔ ${dDev?.name || 'Destination'} (${res.system}).`,
      res.system || 'network'
    );
    onClose();
  };

  const renderDeviceCard = (
    d: (typeof allDevices)[number],
    isSelected: boolean,
    onSelect: () => void
  ) => (
    <button
      key={`${d.kind}:${d.deviceRefId}`}
      type="button"
      onClick={onSelect}
      className={`w-full text-left px-2.5 py-2 rounded-lg border text-[11px] transition-colors ${
        isSelected
          ? 'border-sky-500 bg-sky-500/15 text-[var(--nl-text-primary)]'
          : 'border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-sky-500/50 text-[var(--nl-text-secondary)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-[var(--nl-text-primary)] truncate">{d.name}</span>
        <span
          className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
            d.kind === 'cctv'
              ? 'bg-teal-500/20 text-teal-300'
              : 'bg-sky-500/20 text-sky-300'
          }`}
        >
          {d.kind === 'cctv' ? 'CCTV' : 'NET'} · {d.deviceType}
        </span>
      </div>
      <div className="text-[10px] text-[var(--nl-text-muted)] flex items-center justify-between gap-2 mt-0.5">
        <span className="truncate">
          {d.floorName} → {d.departmentName}
        </span>
        <span className="font-mono shrink-0">
          {d.powerOn ? (d.connectionCount > 0 ? `${d.connectionCount} link(s)` : 'Free') : 'OFF'}
        </span>
      </div>
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/70 backdrop-blur-xs">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--nl-border)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-sky-400" />
            <div>
              <h2 className="text-sm font-bold text-[var(--nl-text-primary)]">
                Connect Devices (Same Dept, Cross-Dept, Cross-Floor &amp; Cross-System)
              </h2>
              <p className="text-[11px] text-[var(--nl-text-muted)]">
                Real port validation active. Supports linking CCTV PoE Switches &amp; NVRs directly to Network Switches.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close connect modal"
            className="p-1.5 rounded-lg hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Source Picker */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                1. Source Device
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--nl-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={sourceSearch}
                  onChange={(e) => setSourceSearch(e.target.value)}
                  placeholder="Search floor, dept, device, IP..."
                  className="w-full pl-8 pr-2 py-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)]"
                />
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {filteredSources.map((d) =>
                  renderDeviceCard(d, sourceKey === `${d.kind}:${d.deviceRefId}`, () => {
                    setSourceKey(`${d.kind}:${d.deviceRefId}`);
                    setSourcePortId('');
                    setError(null);
                  })
                )}
                {filteredSources.length === 0 && (
                  <div className="text-xs text-[var(--nl-text-muted)] p-2 text-center">
                    No matching devices.
                  </div>
                )}
              </div>
              {srcRef && (
                <div>
                  <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-1">
                    Source Port (Optional — auto selects free compatible port)
                  </label>
                  <select
                    value={sourcePortId}
                    onChange={(e) => setSourcePortId(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs font-mono"
                  >
                    <option value="">Auto-select free compatible port</option>
                    {srcPorts.map((p) => (
                      <option key={p.id} value={p.id} disabled={p.occupied}>
                        {p.name} ({p.medium}{p.poeCapable ? ', PoE' : ''}) {p.occupied ? '— IN USE' : '— Free'}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Destination Picker */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-teal-400">
                2. Destination Device
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--nl-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={targetSearch}
                  onChange={(e) => setTargetSearch(e.target.value)}
                  placeholder="Search floor, dept, device, IP..."
                  className="w-full pl-8 pr-2 py-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs text-[var(--nl-text-primary)]"
                />
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {filteredTargets.map((d) =>
                  renderDeviceCard(d, targetKey === `${d.kind}:${d.deviceRefId}`, () => {
                    setTargetKey(`${d.kind}:${d.deviceRefId}`);
                    setTargetPortId('');
                    setError(null);
                  })
                )}
                {filteredTargets.length === 0 && (
                  <div className="text-xs text-[var(--nl-text-muted)] p-2 text-center">
                    No matching devices.
                  </div>
                )}
              </div>
              {dstRef && (
                <div>
                  <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-1">
                    Destination Port (Optional)
                  </label>
                  <select
                    value={targetPortId}
                    onChange={(e) => setTargetPortId(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs font-mono"
                  >
                    <option value="">Auto-select free compatible port</option>
                    {dstPorts.map((p) => (
                      <option key={p.id} value={p.id} disabled={p.occupied}>
                        {p.name} ({p.medium}{p.poeCapable ? ', PoE' : ''}) {p.occupied ? '— IN USE' : '— Free'}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Link Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[var(--nl-border)]">
            <div>
              <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-1">
                Cable Type
              </label>
              <select
                value={cableType}
                onChange={(e) => setCableType(e.target.value)}
                disabled={!linkKind}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs"
              >
                {cableOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase text-[var(--nl-text-muted)] mb-1">
                Connection Label (Optional)
              </label>
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Security PoE Uplink to IT Core"
                className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-xs"
              />
            </div>
          </div>

          {linkKind === 'cross-system' && (
            <div className="p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/35 text-indigo-300 text-[11px] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                <strong>Cross-System Bridge Link:</strong> Connects CCTV hardware directly to Network switching so NVRs can discover cameras across departments and floors.
              </span>
            </div>
          )}

          {error && (
            <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--nl-border)]">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-[var(--nl-border)] text-xs text-[var(--nl-text-secondary)] hover:text-[var(--nl-text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!srcRef || !dstRef}
              className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Cable className="w-3.5 h-3.5" /> Create Connection
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
