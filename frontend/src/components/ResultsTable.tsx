import { useState } from 'react';
import { AlertTriangle, Check, Copy, XCircle } from 'lucide-react';

import type { CheckItemResult } from '../types/checker';
import { getRowAccentClass, StatusPill } from './StatusPill';

export interface IndexedCheckItem {
  rowKey: string;
  displayNumber: number;
  displayFirstSeen: number | null;
  item: CheckItemResult;
}

export interface ResultsTableProps {
  items: IndexedCheckItem[];
  onCopy: (text: string, toastMessage?: string) => Promise<void>;
}

export function ResultsTable({ items, onCopy }: ResultsTableProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, text: string, toastMessage?: string) => {
    await onCopy(text, toastMessage);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1500);
  };

  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="border-b border-border bg-page text-[11px] font-semibold uppercase tracking-wider text-muted">
          <tr>
            <th className="w-20 py-3 pr-2 pl-4 text-left whitespace-nowrap">Line</th>
            <th className="min-w-[215px] px-4 py-3">Identifier</th>
            <th className="w-36 px-4 py-3">Status</th>
            <th className="w-24 px-4 py-3">Entity</th>
            <th className="w-24 px-4 py-3">Listing</th>
            <th className="min-w-[155px] px-4 py-3">State / RoC</th>
            <th className="w-20 px-4 py-3">Year</th>
            <th className="min-w-[220px] px-4 py-3">Company Type &amp; Notes</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-border bg-surface">
          {items.length === 0 ? (
            <tr>
              <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted">
                No results match the current filter or search query.
              </td>
            </tr>
          ) : (
            items.map(({ rowKey, displayNumber, displayFirstSeen, item }) => {
              const isValidCin =
                item.validation_state === 'VALID_UNVERIFIED' &&
                item.entity_type === 'COMPANY' &&
                item.cin_details !== null;
              const isValidLlpin =
                item.validation_state === 'VALID_UNVERIFIED' && item.entity_type === 'LLP';
              const normalised = item.normalised_id;
              const showRaw =
                normalised !== null &&
                item.original_input.trim().toUpperCase() !== normalised.toUpperCase();

              return (
                <tr
                  key={rowKey}
                  className={`align-top transition-colors hover:bg-page/70 ${getRowAccentClass(item)}`}
                >
                  <td
                    className="font-mono-tabular py-3.5 pr-2 pl-4 text-left text-xs font-medium text-muted whitespace-nowrap"
                    title={
                      item.line_number !== displayNumber
                        ? `Input line ${item.line_number}`
                        : undefined
                    }
                  >
                    Line {displayNumber}
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="font-mono-tabular text-[13px] font-semibold text-ink break-all">
                      {normalised ?? item.original_input}
                    </div>
                    {showRaw && (
                      <div
                        className="mt-0.5 max-w-[240px] truncate font-mono text-[11px] text-muted"
                        title={item.original_input}
                      >
                        Raw: {item.original_input}
                      </div>
                    )}
                    {item.is_duplicate && (
                      <span className="font-mono-tabular mt-1.5 inline-flex items-center rounded border border-border bg-page px-2 py-0.5 text-[11px] font-medium text-muted">
                        Duplicate of Line {displayFirstSeen ?? '?'}
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3.5">
                    <StatusPill item={item} />
                  </td>

                  {isValidCin && item.cin_details ? (
                    <>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center rounded border border-border bg-page px-2 py-0.5 text-xs font-medium text-ink">
                          Company
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${
                            item.cin_details.listing_status === 'Listed'
                              ? 'border-primary/30 bg-page text-primary'
                              : 'border-border bg-page text-muted'
                          }`}
                        >
                          {item.cin_details.listing_status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink">
                        <span className="font-medium">{item.cin_details.state_name}</span>{' '}
                        <span className="font-mono-tabular text-muted">
                          ({item.cin_details.state_code})
                        </span>
                      </td>
                      <td className="font-mono-tabular px-4 py-3.5 text-xs font-medium text-ink">
                        {item.cin_details.year_of_incorporation}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-xs font-medium text-ink">
                          {item.cin_details.company_type_name}
                        </div>
                        <div className="font-mono-tabular mt-0.5 text-[11px] text-muted">
                          NIC {item.cin_details.industry_code} · Reg{' '}
                          {item.cin_details.registration_number}
                        </div>
                        {item.warnings.length > 0 && (
                          <ul className="mt-2 space-y-1">
                            {item.warnings.map((w, idx) => (
                              <li
                                key={`${w.code}-${idx}`}
                                className="flex items-start gap-1.5 rounded border border-warning-fg/20 bg-warning-bg px-2 py-1 text-xs leading-snug text-warning-fg"
                              >
                                <AlertTriangle
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                  strokeWidth={2}
                                  aria-hidden="true"
                                />
                                <span>{w.message}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </>
                  ) : isValidLlpin ? (
                    <>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center rounded border border-border bg-page px-2 py-0.5 text-xs font-medium text-ink">
                          LLP
                        </span>
                      </td>
                      <td colSpan={4} className="px-4 py-3.5">
                        <p className="text-xs text-muted">
                          Chronological LLP serial — no embedded listing, state, year, or company type.
                        </p>
                        {item.warnings.length > 0 && (
                          <ul className="mt-2 space-y-1">
                            {item.warnings.map((w, idx) => (
                              <li
                                key={`${w.code}-${idx}`}
                                className="flex items-start gap-1.5 rounded border border-warning-fg/20 bg-warning-bg px-2 py-1 text-xs leading-snug text-warning-fg"
                              >
                                <AlertTriangle
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                  strokeWidth={2}
                                  aria-hidden="true"
                                />
                                <span>{w.message}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </>
                  ) : (
                    <td colSpan={5} className="px-4 py-3.5">
                      <ul className="space-y-1.5">
                        {item.errors.map((err, idx) => {
                          const isAmbiguous = item.parse_status === 'AMBIGUOUS';
                          return (
                            <li
                              key={`${err.code}-${idx}`}
                              className={`flex items-start gap-1.5 text-xs leading-snug ${
                                isAmbiguous ? 'text-warning-fg' : 'text-invalid-fg'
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
                              <span>{err.message}</span>
                            </li>
                          );
                        })}
                      </ul>
                      {item.parse_status === 'AMBIGUOUS' && item.suggested_candidate && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopy(
                                `${rowKey}:sug`,
                                item.suggested_candidate ?? '',
                                `Copied suggested ID ${item.suggested_candidate}`,
                              )
                            }
                            className="font-mono-tabular inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-warning-fg/35 bg-warning-bg px-3 text-xs font-semibold text-warning-fg transition-colors hover:border-warning-fg"
                          >
                            <span>Suggested: {item.suggested_candidate}</span>
                            {copiedKey === `${rowKey}:sug` ? (
                              <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
