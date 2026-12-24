import React, { useMemo, useState } from 'react';
import { GitBranch, Info, X } from 'lucide-react';
import type {
  OfficeStructuralEndpointType,
  OfficeStructuralLink,
  VirtualOfficeProject,
} from '../../../types/itWorld';
import { addStructuralLink, type StructuralEndpointSpec } from '../../../engine/officeUnifiedEngine';

interface StructuralConnectModalProps {
  isOpen: boolean;
  project: VirtualOfficeProject;
  initialSource?: StructuralEndpointSpec | null;
  onClose: () => void;
  onConnected: (nextProject: VirtualOfficeProject, message: string) => void;
}

interface EndpointOption {
  key: string;
  spec: StructuralEndpointSpec;
  label: string;
  group: string;
}

export const StructuralConnectModal: React.FC<StructuralConnectModalProps> = ({
  isOpen,
  project,
  initialSource,
  onClose,
  onConnected,
}) => {
  const options = useMemo<EndpointOption[]>(() => {
    const out: EndpointOption[] = [
      {
        key: 'server-room::core',
        spec: { type: 'server-room' },
        label: project.serverRoom?.name || 'Central Server Room',
        group: 'Core',
      },
    ];
    for (const fl of project.floors || []) {
      out.push({
        key: `floor::${fl.id}`,
        spec: { type: 'floor', floorId: fl.id },
        label: `${fl.name} (Floor Backbone / IDF)`,
        group: 'Floors',
      });
      for (const d of fl.departments) {
        out.push({
          key: `department::${fl.id}::${d.id}`,
          spec: { type: 'department', floorId: fl.id, departmentId: d.id },
          label: `${d.name} — ${fl.name}`,
          group: 'Departments',
        });
      }
    }
    return out;
  }, [project]);

  const toKey = (spec?: StructuralEndpointSpec | null) => {
    if (!spec) return '';
    if (spec.type === 'server-room') return 'server-room::core';
    if (spec.type === 'floor') return `floor::${spec.floorId || ''}`;
    return `department::${spec.floorId || ''}::${spec.departmentId || ''}`;
  };

  const [sourceKey, setSourceKey] = useState<string>(
    () => toKey(initialSource) || options.find((o) => o.spec.type === 'department')?.key || options[0]?.key || ''
  );
  const [targetKey, setTargetKey] = useState<string>(
    () => options.find((o) => o.key !== (toKey(initialSource) || options[0]?.key))?.key || ''
  );
  const [medium, setMedium] = useState<OfficeStructuralLink['medium']>('fiber');
  const [status, setStatus] = useState<OfficeStructuralLink['status']>('provisioned');
  const [label, setLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const parseKey = (key: string): StructuralEndpointSpec | null => {
    const opt = options.find((o) => o.key === key);
    return opt ? opt.spec : null;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const src = parseKey(sourceKey);
    const dst = parseKey(targetKey);
    if (!src || !dst) {
      setError('Select both source and destination locations.');
      return;
    }
    const res = addStructuralLink(project, src, dst, { medium, status, label, notes });
    if (!res.ok) {
      setError(res.reason || 'Could not create structural connection.');
      return;
    }
    const srcLabel = options.find((o) => o.key === sourceKey)?.label || 'Source';
    const dstLabel = options.find((o) => o.key === targetKey)?.label || 'Destination';
    onConnected(res.project, `Connected ${srcLabel} ↔ ${dstLabel} (${res.link?.linkKind}).`);
    setLabel('');
    setNotes('');
    onClose();
  };

  const renderOptions = (excludeKey?: string) => {
    const groups: Array<{ title: string; types: OfficeStructuralEndpointType[] }> = [
      { title: 'Central Infrastructure', types: ['server-room'] },
      { title: 'Floors', types: ['floor'] },
      { title: 'Departments', types: ['department'] },
    ];
    return groups.map((g) => {
      const list = options.filter((o) => g.types.includes(o.spec.type) && o.key !== excludeKey);
      if (list.length === 0) return null;
      return (
        <optgroup key={g.title} label={g.title}>
          {list.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </optgroup>
      );
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--nl-border)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-bold text-[var(--nl-text-primary)]">
              Connect Departments / Floors
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded hover:bg-[var(--nl-bg-app)] text-[var(--nl-text-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="p-3 rounded-lg border border-sky-500/30 bg-sky-500/10 flex items-start gap-2 text-[11px] text-[var(--nl-text-secondary)]">
            <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <span>
              Structural connections document physical pathways between departments, floors, and the
              Central Server Room. Actual device-to-device connectivity still requires simulated
              switches, ports, cables, and IP configuration inside the{' '}
              <strong>Integrated Simulator</strong>.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[var(--nl-text-muted)] mb-1">
                Source Location
              </label>
              <select
                value={sourceKey}
                onChange={(e) => setSourceKey(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[var(--nl-text-primary)]"
              >
                {renderOptions()}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[var(--nl-text-muted)] mb-1">
                Destination Location
              </label>
              <select
                value={targetKey}
                onChange={(e) => setTargetKey(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[var(--nl-text-primary)]"
              >
                {renderOptions(sourceKey)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[var(--nl-text-muted)] mb-1">
                Link Medium
              </label>
              <select
                value={medium}
                onChange={(e) => setMedium(e.target.value as OfficeStructuralLink['medium'])}
                className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[var(--nl-text-primary)]"
              >
                <option value="fiber">Fiber Optic Riser</option>
                <option value="ethernet">Structured Cat6 Ethernet</option>
                <option value="conduit">Cable Conduit / Pathway</option>
                <option value="wireless-bridge">Wireless Bridge</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[var(--nl-text-muted)] mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as OfficeStructuralLink['status'])}
                className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[var(--nl-text-primary)]"
              >
                <option value="provisioned">Provisioned</option>
                <option value="planned">Planned</option>
                <option value="disabled">Disabled</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[var(--nl-text-muted)] mb-1">
              Label (Optional)
            </label>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Riser A — Security to IT Core"
              className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[var(--nl-text-primary)]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[var(--nl-text-muted)] mb-1">
              Notes (Optional)
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Vertical shaft B, 12-core OM3 fiber tray"
              className="w-full px-3 py-2 rounded-lg bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[var(--nl-text-primary)]"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-red-400 text-[11px]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--nl-border)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[var(--nl-border)] text-[var(--nl-text-secondary)] hover:text-[var(--nl-text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold"
            >
              Create Structural Connection
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
