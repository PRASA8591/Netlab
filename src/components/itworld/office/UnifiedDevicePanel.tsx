import React, { useMemo, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronRight,
  Cpu,
  HardDrive,
  Monitor,
  Network,
  Plus,
  Printer,
  Router,
  Search,
  Server,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import type { OfficeLibraryPaletteItem } from '../../../engine/officeBuildingEngine';
import { UNIFIED_DEVICE_CATEGORIES, type UnifiedDeviceCategoryDef } from '../../../engine/officeUnifiedEngine';

interface UnifiedDevicePanelProps {
  onAddDevice: (item: OfficeLibraryPaletteItem) => void;
  onAddWall?: (kind: 'partition' | 'exterior' | 'glass') => void;
  onAddRoom?: (name: string) => void;
  onCloseMobile?: () => void;
  compact?: boolean;
}

const CATEGORY_ICONS: Record<UnifiedDeviceCategoryDef['id'], React.FC<{ className?: string }>> = {
  computers: Monitor,
  servers: Server,
  'network-devices': Cpu,
  switches: Network,
  'routers-firewalls': Router,
  wireless: Wifi,
  printers: Printer,
  'cctv-cameras': Camera,
  'nvr-dvr': HardDrive,
  'poe-devices': Zap,
};

export const UnifiedDevicePanel: React.FC<UnifiedDevicePanelProps> = ({
  onAddDevice,
  onAddWall,
  onAddRoom,
  onCloseMobile,
}) => {
  const [query, setQuery] = useState('');
  const [systemFilter, setSystemFilter] = useState<'all' | 'network' | 'cctv'>('all');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    computers: true,
    switches: true,
    'cctv-cameras': true,
    'nvr-dvr': true,
    'poe-devices': true,
  });
  const [roomName, setRoomName] = useState('');

  const q = query.trim().toLowerCase();

  const filteredCategories = useMemo(() => {
    return UNIFIED_DEVICE_CATEGORIES.map((cat) => {
      const items = cat.items.filter((item) => {
        if (systemFilter === 'network' && item.kind === 'cctv') return false;
        if (systemFilter === 'cctv' && item.kind === 'network') return false;
        if (!q) return true;
        return (
          item.label.toLowerCase().includes(q) ||
          item.short.toLowerCase().includes(q) ||
          String(item.type).toLowerCase().includes(q) ||
          cat.label.toLowerCase().includes(q)
        );
      });
      return { ...cat, items };
    }).filter((cat) => cat.items.length > 0);
  }, [q, systemFilter]);

  const toggleCat = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="flex flex-col h-full w-full bg-[var(--nl-bg-surface)] border-r border-[var(--nl-border)] overflow-hidden select-none">
      {/* Header */}
      <div className="p-2.5 border-b border-[var(--nl-border)] space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--nl-text-primary)]">
            Unified Devices
          </span>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close device panel"
              className="p-1 rounded hover:bg-[var(--nl-bg-surface-2)] text-[var(--nl-text-muted)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--nl-text-muted)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search devices..."
            className="w-full pl-7 pr-6 py-1 rounded-md bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[11px] text-[var(--nl-text-primary)] placeholder:text-[var(--nl-text-muted)] focus:outline-none focus:border-sky-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-0.5 rounded-md border border-[var(--nl-border)] bg-[var(--nl-bg-app)] p-0.5">
          {(['all', 'network', 'cctv'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setSystemFilter(f)}
              className={`py-0.5 rounded text-[10px] font-bold uppercase transition-colors ${
                systemFilter === f
                  ? f === 'cctv'
                    ? 'bg-teal-600 text-white'
                    : f === 'network'
                    ? 'bg-sky-600 text-white'
                    : 'bg-indigo-600 text-white'
                  : 'text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable 10 Categories */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {filteredCategories.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.id];
          const isOpen = q ? true : Boolean(expanded[cat.id]);
          return (
            <div
              key={cat.id}
              className="rounded-lg border border-[var(--nl-border)]/70 bg-[var(--nl-bg-app)]/50 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleCat(cat.id)}
                className="w-full px-2 py-1.5 flex items-center justify-between text-left hover:bg-[var(--nl-bg-surface-2)] transition-colors"
              >
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--nl-text-primary)] truncate">
                  {isOpen ? (
                    <ChevronDown className="w-3 h-3 text-[var(--nl-text-muted)] shrink-0" />
                  ) : (
                    <ChevronRight className="w-3 h-3 text-[var(--nl-text-muted)] shrink-0" />
                  )}
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      cat.system === 'cctv'
                        ? 'text-teal-400'
                        : cat.system === 'network'
                        ? 'text-sky-400'
                        : 'text-indigo-400'
                    }`}
                  />
                  <span className="truncate">{cat.label}</span>
                </span>
                <span className="text-[9px] font-mono text-[var(--nl-text-muted)] shrink-0">
                  {cat.items.length}
                </span>
              </button>

              {isOpen && (
                <div className="p-1.5 pt-0.5 space-y-1 border-t border-[var(--nl-border)]/40">
                  {cat.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/netlab-office-item', JSON.stringify(item));
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => {
                        onAddDevice(item);
                        onCloseMobile?.();
                      }}
                      title={`Drag onto floor plan or click to add ${item.label}`}
                      className="w-full px-2 py-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-sky-500 text-[10px] font-medium text-[var(--nl-text-primary)] flex items-center justify-between gap-1.5 cursor-grab active:cursor-grabbing"
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            item.kind === 'cctv'
                              ? 'bg-teal-400'
                              : item.kind === 'infra'
                              ? 'bg-amber-400'
                              : 'bg-sky-400'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <Plus className="w-3 h-3 text-[var(--nl-text-muted)] shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {filteredCategories.length === 0 && (
          <div className="p-3 text-center text-[11px] text-[var(--nl-text-muted)]">
            No devices match &ldquo;{query}&rdquo;.
          </div>
        )}

        {/* Quick Architecture Tools (Rooms & Walls) */}
        {(onAddWall || onAddRoom) && (
          <div className="pt-2 mt-2 border-t border-[var(--nl-border)] space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--nl-text-muted)] px-1">
              Layout Tools
            </div>
            {onAddWall && (
              <div className="grid grid-cols-3 gap-1">
                {(['partition', 'exterior', 'glass'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      onAddWall(k);
                      onCloseMobile?.();
                    }}
                    className="py-1 px-1 rounded border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-amber-500 text-[9px] font-semibold capitalize text-[var(--nl-text-primary)]"
                  >
                    + {k}
                  </button>
                ))}
              </div>
            )}
            {onAddRoom && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = roomName.trim();
                  if (!clean) return;
                  onAddRoom(clean);
                  setRoomName('');
                  onCloseMobile?.();
                }}
                className="flex items-center gap-1"
              >
                <input
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="New room name"
                  className="flex-1 min-w-0 px-2 py-1 rounded bg-[var(--nl-bg-app)] border border-[var(--nl-border)] text-[10px] text-[var(--nl-text-primary)]"
                />
                <button
                  type="submit"
                  className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-semibold shrink-0"
                >
                  Add
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
