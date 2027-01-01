import { useId } from 'react';
import { Loader2 } from 'lucide-react';

export interface LoadingDialogProps {
  open: boolean;
  count: number;
  title?: string;
}

export function LoadingDialog({
  open,
  count,
  title = 'Validating identifiers…',
}: LoadingDialogProps) {
  const titleId = useId();
  const descId = useId();

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="flex w-full max-w-sm flex-col items-center rounded-xl border border-border bg-surface px-6 py-8 text-center"
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-page">
          <Loader2
            className="h-7 w-7 animate-spin text-primary"
            strokeWidth={2.25}
            aria-hidden="true"
          />
        </div>

        <h2 id={titleId} className="mt-4 text-base font-bold text-ink">
          {title}
        </h2>
        <p id={descId} className="mt-1.5 text-sm leading-relaxed text-muted">
          Checking{' '}
          <span className="font-mono-tabular font-semibold text-ink">
            {count.toLocaleString('en-US')}
          </span>{' '}
          {count === 1 ? 'identifier' : 'identifiers'} for format, RoC codes, and listing rules.
        </p>
      </div>
    </div>
  );
}
