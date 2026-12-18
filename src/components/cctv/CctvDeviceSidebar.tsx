import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { CCTV_CATALOG, CCTV_CATEGORIES } from '../../models/cctvCatalog';
import type { LanguageCode } from '../../types/academy';
import type { CctvCategory, CctvDeviceType } from '../../types/cctv';
import { CctvDeviceIcon } from './CctvDeviceIcon';

interface CctvDeviceSidebarProps {
  lang: LanguageCode;
  highlightedCategory?: CctvCategory;
  onAddDevice: (type: CctvDeviceType) => void;
}

export const CctvDeviceSidebar: React.FC<CctvDeviceSidebarProps> = ({
  lang,
  highlightedCategory,
  onAddDevice,
}) => {
  const [openCategories, setOpenCategories] = useState<Record<CctvCategory, boolean>>({
    cameras: true,
    recorders: true,
    network: true,
    display: true,
    storage: true,
  });

  const toggleCat = (id: CctvCategory) => {
    setOpenCategories((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside className="w-60 shrink-0 bg-[var(--nl-bg-surface-2)] border-r border-[var(--nl-border)] flex flex-col overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-[var(--nl-border)]">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--nl-text-muted)]">
          {lang === 'si' ? 'CCTV උපාංග පුස්තකාලය' : 'CCTV Device Library'}
        </h2>
        <p className="text-[11px] text-[var(--nl-text-muted)] mt-0.5">
          {lang === 'si' ? 'ඇදගෙන යන්න හෝ ක්ලික් කරන්න' : 'Drag to canvas or click to add'}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {CCTV_CATEGORIES.map((cat) => {
          const isOpen = openCategories[cat.id];
          const items = CCTV_CATALOG.filter((item) => item.category === cat.id);
          const isTarget = highlightedCategory === cat.id;

          return (
            <div
              key={cat.id}
              className={`rounded-lg border transition-colors ${
                isTarget
                  ? 'border-sky-500/80 bg-sky-500/5'
                  : 'border-[var(--nl-border)]/70 bg-[var(--nl-bg-surface)]/40'
              }`}
            >
              <button
                type="button"
                onClick={() => toggleCat(cat.id)}
                className="w-full flex items-center justify-between px-2.5 py-2 text-xs font-semibold text-[var(--nl-text-primary)] hover:text-sky-400"
              >
                <span>{lang === 'si' ? cat.label.si : cat.label.en}</span>
                <span className="flex items-center gap-1 text-[10px] text-[var(--nl-text-muted)]">
                  <span>{items.length}</span>
                  {isOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>

              {isOpen && (
                <div className="px-1.5 pb-2 space-y-1">
                  {items.map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/x-netlab-cctv-device', item.type);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => onAddDevice(item.type)}
                      title={lang === 'si' ? item.description.si : item.description.en}
                      className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md bg-[var(--nl-bg-app)]/70 hover:bg-sky-500/10 border border-transparent hover:border-sky-500/40 text-left transition-colors group"
                    >
                      <span className="w-7 h-7 rounded-md bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] flex items-center justify-center text-sky-400 shrink-0">
                        <CctvDeviceIcon type={item.type} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium text-[var(--nl-text-primary)] truncate group-hover:text-sky-400">
                          {item.name}
                        </div>
                        <div className="text-[10px] font-mono text-[var(--nl-text-muted)] truncate">
                          {item.model}
                        </div>
                      </div>
                      <Plus className="w-3.5 h-3.5 text-[var(--nl-text-muted)] opacity-0 group-hover:opacity-100 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
};
