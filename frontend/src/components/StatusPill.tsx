import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';

import type { CheckItemResult } from '../types/checker';

export function StatusPill({ item }: { item: CheckItemResult }) {
  if (item.parse_status === 'AMBIGUOUS') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-warning-fg/25 bg-warning-bg px-2.5 py-1 text-xs font-semibold text-warning-fg whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>Ambiguous</span>
      </span>
    );
  }

  if (item.validation_state === 'INVALID') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-invalid-fg/25 bg-invalid-bg px-2.5 py-1 text-xs font-semibold text-invalid-fg whitespace-nowrap">
        <XCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>Invalid</span>
      </span>
    );
  }

  if (item.warnings.length > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-warning-fg/25 bg-warning-bg px-2.5 py-1 text-xs font-semibold text-warning-fg whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>Warning</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-valid-fg/25 bg-valid-bg px-2.5 py-1 text-xs font-semibold text-valid-fg whitespace-nowrap">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span>Valid</span>
    </span>
  );
}

export function getRowAccentClass(item: CheckItemResult): string {
  if (item.parse_status === 'AMBIGUOUS') {
    return 'border-l-4 border-l-warning-fg';
  }
  if (item.validation_state === 'INVALID') {
    return 'border-l-4 border-l-invalid-fg';
  }
  if (item.warnings.length > 0) {
    return 'border-l-4 border-l-warning-fg';
  }
  return 'border-l-4 border-l-valid-fg';
}
