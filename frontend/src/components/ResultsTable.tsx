import { useState } from 'react';
import { AlertTriangle, Check, Copy } from 'lucide-react';

import type { CheckItemResult } from '../types/checker';
import { getRowAccentClass, StatusPill } from './StatusPill';

export interface IndexedCheckItem {
  rowKey: string;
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
        <thead className="sticky top-0 z-[1] border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th className="w-12 py-3 pr-3 pl-4 text-right">#</th>
            <th className="min-w-[220px] px-4 py-3">Identifier</th>
            <th className="w-36 px-4 py-3">Status</th>
            <th className="w-24 px-4 py-3">Entity</th>
            <th className="w-24 px-4 py-3">Listing</th>
            <th className="min-w-[155px] px-4 py-3">State / RoC</th>
            <th className="w-18 px-4 py-3">Year</th>
            <th className="min-w-[220px] px-4 py-3">Company Type</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {items.length === 0 ? (
            <tr>
              <td colSpan={8} className="px-4 py-12 text-center text-xs text-slate-500">
                No results match the current filter or search query.
              </td>
            </tr>
          ) : (
            items.map(({ rowKey, item }) => {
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
                  className={`align-top transition-colors hover:bg-slate-50/80 ${getRowAccentClass(item)}`}
                >
                  {/* Line # */}
                  <td className="font-mono-tabular py-3.5 pr-3 pl-4 text-right text-xs text-slate-400">
                    {item.line_number}
                  </td>

                  {/* Identifier */}
                  <td className="px-4 py-3.5">
                    <div className="font-mono-tabular text-[13px] font-medium text-slate-900 break-all">
                      {normalised ?? item.original_input}
                    </div>
                    {showRaw && (
                      <div
                        className="mt-0.5 max-w-[240px] truncate font-mono text-[11px] text-slate-400"
                        title={item.original_input}
                      >
                        Raw: {item.original_input}
                      </div>
                    )}
                    {item.is_duplicate && (
                      <span className="font-mono-tabular mt-1.5 inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200/80">
                        Duplicate · Line #{item.first_seen_line ?? '?'}
                      </span>
                    )}
                  </td>

                  {/* Status */}
                  <td className="px-4 py-3.5">
                    <StatusPill item={item} />
                  </td>

                  {/* Valid CIN */}
                  {isValidCin && item.cin_details ? (
                    <>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-inset ring-slate-200/80">
                          Company
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {item.cin_details.listing_status === 'Listed' ? (
                          <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#1E3A8A] ring-1 ring-inset ring-blue-600/20">
                            Listed
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-slate-100/90 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200/80">
                            Unlisted
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        <span>{item.cin_details.state_name}</span>{' '}
                        <span className="font-mono-tabular text-[11px] text-slate-400">
                          {item.cin_details.state_code}
                        </span>
                      </td>
                      <td className="font-mono-tabular px-4 py-3.5 text-xs text-slate-700">
                        {item.cin_details.year_of_incorporation}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-xs text-slate-700">
                          {item.cin_details.company_type_name}
                        </div>
                        <div className="font-mono-tabular mt-0.5 text-[11px] text-slate-400">
                          NIC {item.cin_details.industry_code} · Reg{' '}
                          {item.cin_details.registration_number}
                        </div>
                        {item.warnings.length > 0 && (
                          <ul className="mt-1.5 space-y-0.5">
                            {item.warnings.map((w, idx) => (
                              <li
                                key={`${w.code}-${idx}`}
                                className="flex items-start gap-1 text-[11px] leading-snug text-amber-800"
                              >
                                <AlertTriangle
                                  className="mt-0.5 h-3 w-3 shrink-0 text-amber-600"
                                  strokeWidth={1.75}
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
                        <span className="inline-flex items-center rounded-full bg-indigo-50/90 px-2 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
                          LLP
                        </span>
                      </td>
                      <td colSpan={4} className="px-4 py-3.5">
                        <p className="text-xs italic text-slate-500">
                          Chronological LLP serial — no embedded listing, state, year, or company type.
                        </p>
                        {item.warnings.length > 0 && (
                          <ul className="mt-1.5 space-y-0.5">
                            {item.warnings.map((w, idx) => (
                              <li
                                key={`${w.code}-${idx}`}
                                className="flex items-start gap-1 text-[11px] leading-snug text-amber-800"
                              >
                                <AlertTriangle
                                  className="mt-0.5 h-3 w-3 shrink-0 text-amber-600"
                                  strokeWidth={1.75}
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
                      <ul className="space-y-1">
                        {item.errors.map((err, idx) => (
                          <li
                            key={`${err.code}-${idx}`}
                            className={`text-xs leading-snug ${
                              item.parse_status === 'AMBIGUOUS'
                                ? 'text-amber-800'
                                : 'text-rose-700'
                            }`}
                          >
                            • {err.message}
                          </li>
                        ))}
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
                            title="Click to copy suggested identifier"
                            className="font-mono-tabular inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-orange-50/90 px-2.5 py-1 text-[11px] font-medium text-orange-800 ring-1 ring-inset ring-orange-600/25 transition hover:bg-orange-100/80"
                          >
                            <span>Suggested: {item.suggested_candidate}</span>
                            {copiedKey === `${rowKey}:sug` ? (
                              <Check className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                            ) : (
                              <Copy className="h-3 w-3 opacity-70" strokeWidth={1.75} aria-hidden="true" />
                            )}
                          </button>
                          <span className="text-[11px] text-slate-400">
                            click to copy suggested ID
                          </span>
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
