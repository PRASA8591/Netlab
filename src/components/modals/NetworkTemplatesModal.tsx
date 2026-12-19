import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Layers, AlertTriangle, X } from 'lucide-react';
import {
  NETWORK_TEMPLATES,
  type NetworkTemplateSpec,
} from '../../data/networkTemplates';
import type { LanguageCode } from '../../types/academy';
import type { TopologyState } from '../../types/network';

interface NetworkTemplatesModalProps {
  isOpen: boolean;
  hasExistingDevices: boolean;
  lang: LanguageCode;
  onClose: () => void;
  onLoadTemplate: (topology: TopologyState, template: NetworkTemplateSpec) => void;
}

export const NetworkTemplatesModal: React.FC<NetworkTemplatesModalProps> = ({
  isOpen,
  hasExistingDevices,
  lang,
  onClose,
  onLoadTemplate,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | NetworkTemplateSpec['category']>(
    'all'
  );
  const [selectedId, setSelectedId] = useState<string>(NETWORK_TEMPLATES[0].id);
  const [confirmOverwrite, setConfirmOverwrite] = useState<NetworkTemplateSpec | null>(null);

  if (!isOpen) return null;

  const filtered =
    categoryFilter === 'all'
      ? NETWORK_TEMPLATES
      : NETWORK_TEMPLATES.filter((t) => t.category === categoryFilter);

  const activeTemplate =
    NETWORK_TEMPLATES.find((t) => t.id === selectedId) || filtered[0] || NETWORK_TEMPLATES[0];

  const handleLoadClick = (tpl: NetworkTemplateSpec) => {
    if (hasExistingDevices) {
      setConfirmOverwrite(tpl);
      return;
    }
    onLoadTemplate(tpl.build(), tpl);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-5xl max-h-[88vh] bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--nl-border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold">
              {lang === 'si'
                ? 'ජාල ඉගෙනුම් ආකෘති (14 Templates)'
                : 'Network Learning Templates (14 Scenarios)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] rounded-lg"
            aria-label="Close templates"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-5 py-2 border-b border-[var(--nl-border)] bg-[var(--nl-bg-surface-2)] flex items-center gap-1.5 overflow-x-auto text-xs">
          {(
            [
              { id: 'all', label: 'All (14)' },
              { id: 'beginner', label: 'Beginner LAN' },
              { id: 'routing', label: 'Routing & WAN' },
              { id: 'services', label: 'DHCP / DNS / Web / Files' },
              { id: 'wireless', label: 'Wireless' },
              { id: 'enterprise', label: 'Enterprise & VLAN' },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryFilter(c.id)}
              className={`px-3 py-1 rounded-md font-medium whitespace-nowrap ${
                categoryFilter === c.id
                  ? 'bg-sky-600 text-white'
                  : 'text-[var(--nl-text-secondary)] hover:text-[var(--nl-text-primary)]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden">
          {/* Template List */}
          <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-[var(--nl-border)] overflow-y-auto p-3 space-y-1.5">
            {filtered.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSelectedId(t.id);
                  setConfirmOverwrite(null);
                }}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  activeTemplate.id === t.id
                    ? 'bg-sky-600/15 border-sky-500/60 text-[var(--nl-text-primary)]'
                    : 'bg-[var(--nl-bg-app)] border-[var(--nl-border)] hover:border-slate-500'
                }`}
              >
                <div className="text-xs font-semibold">
                  {lang === 'si' ? t.title.si : t.title.en}
                </div>
                <p className="text-[11px] text-[var(--nl-text-muted)] line-clamp-2 mt-1">
                  {lang === 'si' ? t.description.si : t.description.en}
                </p>
              </button>
            ))}
          </div>

          {/* Template Detail & Load Action */}
          <div className="md:col-span-7 overflow-y-auto p-5 space-y-4 text-xs">
            <div>
              <h3 className="text-base font-semibold text-[var(--nl-text-primary)]">
                {lang === 'si' ? activeTemplate.title.si : activeTemplate.title.en}
              </h3>
              <p className="text-[var(--nl-text-secondary)] mt-1 leading-relaxed">
                {lang === 'si' ? activeTemplate.description.si : activeTemplate.description.en}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg">
                <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 mb-1">
                  Required Devices
                </div>
                <div className="text-[var(--nl-text-primary)]">{activeTemplate.devicesSummary}</div>
              </div>
              <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg">
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                  Required Cables &amp; Ports
                </div>
                <div className="text-[var(--nl-text-primary)]">{activeTemplate.cablesSummary}</div>
              </div>
            </div>

            <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--nl-text-primary)]">IP Addressing Plan</div>
              <ul className="space-y-1 font-mono text-[11px] text-sky-800 dark:text-sky-300">
                {activeTemplate.ipPlan.map((line, i) => (
                  <li key={i}>• {line}</li>
                ))}
              </ul>
            </div>

            <div className="p-3 bg-[var(--nl-bg-app)] border border-[var(--nl-border)] rounded-lg space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--nl-text-primary)]">
                {lang === 'si' ? 'පරීක්ෂා කිරීමේ පියවර' : 'Verification & Test Steps'}
              </div>
              <ol className="space-y-1 text-[var(--nl-text-secondary)] list-decimal list-inside">
                {activeTemplate.testSteps.map((s, i) => (
                  <li key={i}>{lang === 'si' ? s.si : s.en}</li>
                ))}
              </ol>
              <div className="pt-1.5 flex items-start gap-1.5 text-emerald-700 dark:text-emerald-400 text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  {lang === 'si'
                    ? activeTemplate.expectedResult.si
                    : activeTemplate.expectedResult.en}
                </span>
              </div>
            </div>

            {confirmOverwrite ? (
              <div className="p-4 bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/40 rounded-lg space-y-3">
                <div className="flex items-start gap-2 text-amber-900 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">
                      {lang === 'si'
                        ? 'දැනට පවතින ජාලය ප්‍රතිස්ථාපනය කරන්නද?'
                        : 'Replace existing canvas topology?'}
                    </div>
                    <p className="text-[11px] opacity-90 mt-0.5">
                      {lang === 'si'
                        ? 'ඔබගේ වර්තමාන උපාංග සහ කේබල් ඉවත් වී මෙම ආකෘතිය පූරණය වේ (Undo මගින් ආපසු ගත හැක).'
                        : 'Loading this template replaces the current devices and links on your canvas. You can Undo anytime with Ctrl+Z.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onLoadTemplate(confirmOverwrite.build(), confirmOverwrite);
                      setConfirmOverwrite(null);
                      onClose();
                    }}
                    className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded-md"
                  >
                    {lang === 'si' ? 'ඔව්, ප්‍රතිස්ථාපනය කරන්න' : 'Yes, Load Template'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmOverwrite(null)}
                    className="px-3 py-1.5 border border-[var(--nl-border)] rounded-md"
                  >
                    {lang === 'si' ? 'අවලංගු කරන්න' : 'Cancel'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleLoadClick(activeTemplate)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white font-semibold rounded-lg"
              >
                <Layers className="w-4 h-4" />
                <span>{lang === 'si' ? 'මෙම ආකෘතිය පූරණය කරන්න' : 'Load Selected Template'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
