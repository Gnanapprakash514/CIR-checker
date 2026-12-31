import type { CheckItemResult } from '../types/checker';

export function StatusPill({ item }: { item: CheckItemResult }) {
  if (item.parse_status === 'AMBIGUOUS') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50/80 px-2.5 py-0.5 text-xs font-medium text-orange-800 ring-1 ring-inset ring-orange-600/25 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-orange-500" aria-hidden="true" />
        Ambiguous
      </span>
    );
  }

  if (item.validation_state === 'INVALID') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50/80 px-2.5 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" aria-hidden="true" />
        Invalid
      </span>
    );
  }

  if (item.warnings.length > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50/80 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/25 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
        Valid (Warning)
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50/80 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20 whitespace-nowrap">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
      Valid Format
    </span>
  );
}

export function getRowAccentClass(item: CheckItemResult): string {
  if (item.parse_status === 'AMBIGUOUS') {
    return 'border-l-2 border-l-amber-400';
  }
  if (item.validation_state === 'INVALID') {
    return 'border-l-2 border-l-rose-400';
  }
  if (item.warnings.length > 0) {
    return 'border-l-2 border-l-amber-400';
  }
  return 'border-l-2 border-l-transparent';
}
