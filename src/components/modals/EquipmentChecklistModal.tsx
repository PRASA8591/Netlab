import React from 'react';
import { Cable, CheckCircle2, ClipboardList, Zap } from 'lucide-react';
import type { EquipmentChecklistBundle } from '../../engine/equipmentChecklist';
import type { LanguageCode } from '../../types/academy';
import { ResponsiveModal } from '../common/ResponsiveModal';

interface EquipmentChecklistModalProps {
  isOpen: boolean;
  bundle: EquipmentChecklistBundle | null;
  lang: LanguageCode;
  onClose: () => void;
}

export const EquipmentChecklistModal: React.FC<EquipmentChecklistModalProps> = ({
  isOpen,
  bundle,
  lang,
  onClose,
}) => {
  if (!bundle) return null;

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      title={lang === 'si' ? 'උපකරණ සහ මිලදී ගැනීමේ ලැයිස්තුව' : 'Equipment & Shopping Checklist'}
      subtitle={lang === 'si' ? bundle.taskTitle.si : bundle.taskTitle.en}
      icon={<ClipboardList className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
    >
      <div className="p-4 space-y-4 text-xs overflow-y-auto">
        <p className="text-[var(--text-secondary)] leading-relaxed">
          {lang === 'si' ? bundle.summary.si : bundle.summary.en}
        </p>

        <div className="space-y-2">
          {bundle.items.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-start justify-between gap-2"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      item.required ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span>{lang === 'si' ? item.item.si : item.item.en}</span>
                  <span className="px-2 py-0.5 rounded bg-[var(--background)] border border-[var(--border)] font-mono text-[10px]">
                    {item.quantity}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] pl-6">
                  {lang === 'si' ? item.purpose.si : item.purpose.en}
                </p>
                <p className="text-[10px] text-sky-800 dark:text-sky-300 pl-6">
                  Compatibility: {lang === 'si' ? item.compatibilityNote.si : item.compatibilityNote.en}
                </p>
              </div>
              <span
                className={`self-start px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                  item.required
                    ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300'
                    : 'bg-[var(--background)] border border-[var(--border)] text-[var(--text-muted)]'
                }`}
              >
                {item.required ? 'Required' : 'Optional'}
              </span>
            </div>
          ))}
        </div>

        <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-500/10 border border-sky-300 dark:border-sky-500/35 flex items-start gap-2 text-[11px] text-sky-900 dark:text-sky-200">
          <Cable className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>Cable Length &amp; Media Guidance:</strong>{' '}
            {lang === 'si' ? bundle.cableGuidance.si : bundle.cableGuidance.en}
          </div>
        </div>

        {bundle.powerBudgetNote && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/35 flex items-start gap-2 text-[11px] text-amber-950 dark:text-amber-200">
            <Zap className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong>PoE Power Budget Guidance:</strong>{' '}
              {lang === 'si' ? bundle.powerBudgetNote.si : bundle.powerBudgetNote.en}
            </div>
          </div>
        )}
      </div>
    </ResponsiveModal>
  );
};
