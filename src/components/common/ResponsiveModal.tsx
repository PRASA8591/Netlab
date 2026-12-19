import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ResponsiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  ariaLabel?: string;
}

/**
 * Reusable accessible responsive modal that fits all viewports (1920x1080 -> mobile portrait),
 * supports Escape close, internal scrolling, light/dark contrast, and touch-friendly controls.
 */
export const ResponsiveModal: React.FC<ResponsiveModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  maxWidthClass = 'max-w-4xl',
  children,
  footer,
  ariaLabel,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 dark:bg-black/75 p-2 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[94dvh] sm:max-h-[90dvh] bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border)] rounded-2xl shadow-2xl flex flex-col overflow-hidden`}
      >
        <div className="shrink-0 px-4 sm:px-5 py-3.5 border-b border-[var(--border)] bg-[var(--surface-secondary)] flex items-start sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            {icon && <div className="shrink-0 mt-0.5 sm:mt-0">{icon}</div>}
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold text-[var(--text-primary)] leading-snug">
                {title}
              </div>
              {subtitle && (
                <div className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
                  {subtitle}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)] hover:border-[var(--border)] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>

        {footer && (
          <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-[var(--border)] bg-[var(--surface-secondary)] flex flex-wrap items-center justify-between gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
