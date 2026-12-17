import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { DEVICE_CATALOG, DEVICE_CATEGORIES } from '../../models/deviceCatalog';
import type { DeviceType } from '../../types/network';
import { DeviceIcon } from '../DeviceIcon';

interface DeviceLibrarySidebarProps {
  onQuickAddDevice: (type: DeviceType) => void;
}

export const DeviceLibrarySidebar: React.FC<DeviceLibrarySidebarProps> = ({
  onQuickAddDevice,
}) => {
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const query = search.trim().toLowerCase();

  const toggleCategory = (catId: string) => {
    setCollapsed((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  return (
    <aside className="w-60 shrink-0 bg-[var(--nl-bg-surface-2)] border-r border-[var(--nl-border)] flex flex-col min-h-0">
      <div className="p-3 border-b border-[var(--nl-border)]">
        <h2 className="text-xs font-semibold mb-2">Device Library ({DEVICE_CATALOG.length})</h2>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter devices..."
            className="w-full pl-8 pr-2.5 py-1.5 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg text-xs placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-3">
        {DEVICE_CATEGORIES.map((category) => {
          const items = DEVICE_CATALOG.filter(
            (item) =>
              item.category === category.id &&
              (!query ||
                item.label.toLowerCase().includes(query) ||
                item.shortLabel.toLowerCase().includes(query) ||
                item.model.toLowerCase().includes(query))
          );

          if (items.length === 0) return null;
          const isCollapsed = Boolean(collapsed[category.id]);

          return (
            <div key={category.id}>
              <button
                type="button"
                onClick={() => toggleCategory(category.id)}
                className="w-full flex items-center justify-between px-2 py-1 text-xs font-semibold text-slate-400 hover:text-sky-400 transition-colors"
              >
                <span>
                  {category.label} ({items.length})
                </span>
                {isCollapsed ? (
                  <ChevronRight className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {!isCollapsed && (
                <div className="mt-1 space-y-1">
                  {items.map((item) => (
                    <div
                      key={item.type}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/netlab-device', item.type);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => onQuickAddDevice(item.type)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onQuickAddDevice(item.type);
                        }
                      }}
                      title={`${item.label} (${item.model}) — Drag or click to place`}
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-sky-500/60 cursor-grab active:cursor-grabbing text-left transition-colors select-none"
                    >
                      <div className="w-8 h-8 rounded-md bg-sky-500/10 text-sky-400 flex items-center justify-center shrink-0">
                        <DeviceIcon type={item.type} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium truncate">{item.shortLabel}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {item.model} · {item.defaultPortCount}p
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-[var(--nl-border)] text-[11px] text-slate-400 leading-relaxed">
        Drag any device onto the topology canvas or click to add. Double-click a node for full
        Desktop / IOS CLI / Services.
      </div>
    </aside>
  );
};
