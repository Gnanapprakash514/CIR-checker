import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

import type { ParseMode } from '../types/checker';

export interface SettingsDialogProps {
  open: boolean;
  parseMode: ParseMode;
  strictListingMode: boolean;
  onClose: () => void;
  onParseModeChange: (mode: ParseMode) => void;
  onStrictListingModeChange: (strict: boolean) => void;
}

const PARSE_MODE_OPTIONS: ReadonlyArray<{
  value: ParseMode;
  label: string;
  tag?: string;
  description: string;
}> = [
  {
    value: 'strict',
    label: 'Strict',
    tag: 'Default',
    description:
      'Rejects any internal whitespace, Unicode dashes, or invisible control characters.',
  },
  {
    value: 'conservative',
    label: 'Conservative',
    description:
      'Reconstructs segment-aligned CIN spaces and hyphen-spaced LLPINs; flags ambiguous spacing.',
  },
];

export function SettingsDialog({
  open,
  parseMode,
  strictListingMode,
  onClose,
  onParseModeChange,
  onStrictListingModeChange,
}: SettingsDialogProps) {
  const titleId = useId();
  const parseLabelId = useId();
  const strictListingId = useId();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-3 sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-xl border border-border bg-surface text-ink"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          <h2 id={titleId} className="text-base font-bold text-ink">
            Settings
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg border border-transparent text-muted transition-colors hover:border-border hover:bg-page hover:text-ink"
          >
            <X className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 p-4 sm:p-5">
          {/* Parse Mode */}
          <div className="space-y-2.5">
            <span id={parseLabelId} className="block text-sm font-semibold text-ink">
              Parse mode
            </span>
            <div role="radiogroup" aria-labelledby={parseLabelId} className="space-y-2">
              {PARSE_MODE_OPTIONS.map((option) => {
                const isActive = parseMode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => onParseModeChange(option.value)}
                    className={`flex min-h-[44px] w-full cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                      isActive
                        ? 'border-primary bg-page'
                        : 'border-border bg-surface hover:border-primary/60'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                        isActive ? 'border-primary' : 'border-muted'
                      }`}
                      aria-hidden="true"
                    >
                      {isActive && <span className="h-2 w-2 rounded-full bg-primary" />}
                    </span>
                    <span className="min-w-0 flex-1 space-y-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-ink">{option.label}</span>
                        {option.tag && (
                          <span className="rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] font-medium text-muted">
                            {option.tag}
                          </span>
                        )}
                      </span>
                      <span className="block text-xs leading-relaxed text-muted">
                        {option.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Strict Listing Rules */}
          <div className="flex items-start justify-between gap-4 border-t border-border pt-4">
            <div className="min-w-0 space-y-1">
              <span id={strictListingId} className="block text-sm font-semibold text-ink">
                Strict Listing Rules
              </span>
              <span className="block text-xs leading-relaxed text-muted">
                Reject Listed (L) paired with private company types. Turn off to allow legacy debt-listed companies with a warning.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={strictListingMode}
              aria-labelledby={strictListingId}
              onClick={() => onStrictListingModeChange(!strictListingMode)}
              className="inline-flex min-h-[44px] min-w-[56px] shrink-0 cursor-pointer items-center justify-center rounded-lg"
            >
              <span
                className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-colors ${
                  strictListingMode
                    ? 'border-primary bg-primary'
                    : 'border-border bg-surface'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full transition-transform ${
                    strictListingMode
                      ? 'translate-x-6 bg-white'
                      : 'translate-x-0.5 bg-muted'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-border bg-page px-4 py-3 sm:px-5 rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover sm:w-auto"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
