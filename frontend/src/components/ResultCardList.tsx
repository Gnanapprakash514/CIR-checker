import { useState } from 'react';
import { AlertTriangle, Check, Copy, XCircle } from 'lucide-react';

import type { IndexedCheckItem } from './ResultsTable';
import { getRowAccentClass, StatusPill } from './StatusPill';

export interface ResultCardListProps {
  items: IndexedCheckItem[];
  onCopy: (text: string, toastMessage?: string) => Promise<void>;
}

export function ResultCardList({ items, onCopy }: ResultCardListProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, text: string, toastMessage?: string) => {
    await onCopy(text, toastMessage);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1500);
  };

  return (
    <div className="block divide-y divide-border bg-surface md:hidden">
      {items.length === 0 ? (
        <div className="px-4 py-10 text-center text-sm text-muted">
          No results match the current filter or search query.
        </div>
      ) : (
        items.map(({ rowKey, displayNumber, displayFirstSeen, item }) => {
          const isValidCin =
            item.validation_state === 'VALID_UNVERIFIED' &&
            item.entity_type === 'COMPANY' &&
            item.cin_details !== null;
          const isValidLlpin =
            item.validation_state === 'VALID_UNVERIFIED' && item.entity_type === 'LLP';
          const isValid = isValidCin || isValidLlpin;
          const normalised = item.normalised_id;
          const showRaw =
            normalised !== null &&
            item.original_input.trim().toUpperCase() !== normalised.toUpperCase();

          return (
            <article key={rowKey} className={`p-4 ${getRowAccentClass(item)}`}>
              {/* Header: line number, identifier, status */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="font-mono-tabular text-xs font-semibold text-muted"
                      title={
                        item.line_number !== displayNumber
                          ? `Input line ${item.line_number}`
                          : undefined
                      }
                    >
                      Line {displayNumber}
                    </span>
                    {isValidCin && (
                      <span className="rounded border border-border bg-page px-2 py-0.5 text-[11px] font-medium text-ink">
                        Company
                      </span>
                    )}
                    {isValidLlpin && (
                      <span className="rounded border border-border bg-page px-2 py-0.5 text-[11px] font-medium text-ink">
                        LLP
                      </span>
                    )}
                    {item.is_duplicate && (
                      <span className="font-mono-tabular rounded border border-border bg-page px-2 py-0.5 text-[11px] font-medium text-muted">
                        Duplicate of Line {displayFirstSeen ?? '?'}
                      </span>
                    )}
                  </div>
                  <StatusPill item={item} />
                </div>

                <div>
                  <p className="font-mono-tabular text-sm font-semibold text-ink break-all">
                    {normalised ?? item.original_input}
                  </p>
                  {showRaw && (
                    <p className="mt-0.5 font-mono text-xs text-muted break-all">
                      Raw: {item.original_input}
                    </p>
                  )}
                </div>
              </div>

              {/* Body */}
              {isValidCin && item.cin_details ? (
                <div className="mt-3 rounded-lg border border-border bg-page p-3">
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
                    <div>
                      <dt className="text-[11px] font-medium text-muted">Listing</dt>
                      <dd className="mt-0.5 font-semibold text-ink">
                        {item.cin_details.listing_status}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-muted">Year</dt>
                      <dd className="font-mono-tabular mt-0.5 font-semibold text-ink">
                        {item.cin_details.year_of_incorporation}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[11px] font-medium text-muted">State / RoC</dt>
                      <dd className="mt-0.5 font-medium text-ink">
                        {item.cin_details.state_name}{' '}
                        <span className="font-mono-tabular text-muted">
                          ({item.cin_details.state_code})
                        </span>
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[11px] font-medium text-muted">Company type</dt>
                      <dd className="mt-0.5 font-medium text-ink">
                        {item.cin_details.company_type_name}
                      </dd>
                    </div>
                  </dl>
                  <div className="font-mono-tabular mt-2.5 border-t border-border pt-2 text-[11px] text-muted">
                    NIC {item.cin_details.industry_code} · Reg {item.cin_details.registration_number}
                  </div>
                </div>
              ) : isValidLlpin ? (
                <p className="mt-3 rounded-lg border border-border bg-page px-3 py-2.5 text-xs text-muted">
                  Chronological LLP serial — no embedded listing, state, year, or company type.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  <ul className="space-y-1.5">
                    {item.errors.map((err, idx) => {
                      const isAmbiguous = item.parse_status === 'AMBIGUOUS';
                      return (
                        <li
                          key={`${err.code}-${idx}`}
                          className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-2 text-xs leading-snug break-words ${
                            isAmbiguous
                              ? 'border-warning-fg/20 bg-warning-bg text-warning-fg'
                              : 'border-invalid-fg/20 bg-invalid-bg text-invalid-fg'
                          }`}
                        >
                          {isAmbiguous ? (
                            <AlertTriangle
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          ) : (
                            <XCircle
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          )}
                          <span className="min-w-0 break-words">{err.message}</span>
                        </li>
                      );
                    })}
                  </ul>
                  {item.parse_status === 'AMBIGUOUS' && item.suggested_candidate && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          `${rowKey}:sug`,
                          item.suggested_candidate ?? '',
                          `Copied suggested ID ${item.suggested_candidate}`,
                        )
                      }
                      className="font-mono-tabular inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-warning-fg/35 bg-warning-bg px-3 text-xs font-semibold text-warning-fg"
                    >
                      <span className="truncate">Suggested: {item.suggested_candidate}</span>
                      {copiedKey === `${rowKey}:sug` ? (
                        <Check className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Copy className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>
              )}

              {/* Warnings on valid rows */}
              {isValid && item.warnings.length > 0 && (
                <ul className="mt-2.5 space-y-1.5">
                  {item.warnings.map((w, idx) => (
                    <li
                      key={`${w.code}-${idx}`}
                      className="flex items-start gap-1.5 rounded-lg border border-warning-fg/20 bg-warning-bg px-2.5 py-2 text-xs leading-snug text-warning-fg break-words"
                    >
                      <AlertTriangle
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 break-words">{w.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}
