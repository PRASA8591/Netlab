import React, { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Loader2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';

export type ConfirmDialogVariant = 'delete' | 'edit' | 'change' | 'apply';

export interface AdminConfirmConfig {
  variant: ConfirmDialogVariant;
  title: string;
  message: string;
  itemName?: string;
  warning?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => Promise<void> | void;
}

interface AdminConfirmModalProps {
  config: AdminConfirmConfig | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const VARIANT_META: Record<
  ConfirmDialogVariant,
  {
    icon: React.FC<{ className?: string }>;
    iconWrap: string;
    titleTone: string;
    confirmBtn: string;
    defaultTitle: string;
    defaultConfirmLabel: string;
  }
> = {
  delete: {
    icon: Trash2,
    iconWrap: 'bg-red-500/15 border-red-500/35 text-red-500',
    titleTone: 'text-red-500 dark:text-red-400',
    confirmBtn: 'bg-red-600 hover:bg-red-500 text-white',
    defaultTitle: 'Are you sure you want to delete?',
    defaultConfirmLabel: 'Confirm Delete',
  },
  edit: {
    icon: Edit3,
    iconWrap: 'bg-sky-500/15 border-sky-500/35 text-sky-500',
    titleTone: 'text-[var(--nl-text-primary)]',
    confirmBtn: 'bg-sky-600 hover:bg-sky-500 text-white',
    defaultTitle: 'Confirm Changes',
    defaultConfirmLabel: 'Confirm Changes',
  },
  change: {
    icon: AlertTriangle,
    iconWrap: 'bg-amber-500/15 border-amber-500/35 text-amber-500',
    titleTone: 'text-amber-600 dark:text-amber-400',
    confirmBtn: 'bg-amber-600 hover:bg-amber-500 text-white',
    defaultTitle: 'Confirm Change',
    defaultConfirmLabel: 'Confirm Change',
  },
  apply: {
    icon: CheckCircle2,
    iconWrap: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-500',
    titleTone: 'text-[var(--nl-text-primary)]',
    confirmBtn: 'bg-emerald-600 hover:bg-emerald-500 text-white',
    defaultTitle: 'Confirm Action',
    defaultConfirmLabel: 'Confirm',
  },
};

export const AdminConfirmModal: React.FC<AdminConfirmModalProps> = ({
  config,
  busy,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!config) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [config, busy, onCancel]);

  if (!config) return null;

  const meta = VARIANT_META[config.variant];
  const Icon = meta.icon;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-confirm-title"
      aria-describedby="admin-confirm-message"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="w-full max-w-md bg-[var(--nl-bg-surface)] border border-[var(--nl-border)] rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-5 pb-4 flex items-start gap-3.5">
          <div
            className={`w-10 h-10 shrink-0 rounded-full border flex items-center justify-center ${meta.iconWrap}`}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3
              id="admin-confirm-title"
              className={`text-sm sm:text-base font-semibold leading-snug ${meta.titleTone}`}
            >
              {config.title || meta.defaultTitle}
            </h3>
            <p
              id="admin-confirm-message"
              className="text-xs sm:text-[13px] text-[var(--nl-text-secondary)] leading-relaxed break-words"
            >
              {config.message}
            </p>
            {config.itemName && (
              <div className="pt-1">
                <span className="inline-block max-w-full truncate px-2.5 py-1 rounded-md bg-[var(--nl-bg-app)] border border-[var(--nl-border)] font-mono text-[11px] text-[var(--nl-text-primary)]">
                  {config.itemName}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="p-1 rounded-md text-[var(--nl-text-muted)] hover:text-[var(--nl-text-primary)] disabled:opacity-40 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {config.warning && (
          <div className="mx-5 mb-4 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-700/50 flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <span>{config.warning}</span>
          </div>
        )}

        <div className="px-5 py-3.5 bg-[var(--nl-bg-surface-2)] border-t border-[var(--nl-border)] flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="w-full sm:w-auto px-4 py-2 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] hover:border-sky-500/60 text-xs font-medium text-[var(--nl-text-primary)] disabled:opacity-50 transition-colors"
          >
            {config.cancelLabel || 'Cancel'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            aria-busy={busy}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-70 disabled:cursor-not-allowed transition-colors ${meta.confirmBtn}`}
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
            <span>{config.confirmLabel || meta.defaultConfirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
