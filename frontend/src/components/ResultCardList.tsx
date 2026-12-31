import { useState } from 'react';
import { AlertTriangle, Check, Copy } from 'lucide-react';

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
    <div className="block divide-y divide-slate-100 md:hidden">
      {items.length === 0 ? (
        <div className="px-4 py-10 text-center text-xs text-slate-500">
          No results match the current filter or search query.
        </div>
      ) : (
        items.map(({ rowKey, item }) => {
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
              {/* Top row: line #, ID, Status pill */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono-tabular text-[11px] text-slate-400">
                      #{item.line_number}
                    </span>
                    {isValidCin && (
                      <span className="rounded-full bg-slate-100 px-2 py-px text-[10px] font-medium text-slate-700 ring-1 ring-inset ring-slate-200/80">
                        Company
                      </span>
                    )}
                    {isValidLlpin && (
                      <span className="rounded-full bg-indigo-50/90 px-2 py-px text-[10px] font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
                        LLP
                      </span>
                    )}
                    {item.is_duplicate && (
                      <span className="font-mono-tabular rounded-full bg-slate-100 px-2 py-px text-[10px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200/80">
                        Dup · Line #{item.first_seen_line ?? '?'}
                      </span>
                    )}
                  </div>
                  <p className="font-mono-tabular mt-1 text-[13px] font-medium text-slate-900 break-all">
                    {normalised ?? item.original_input}
                  </p>
                  {showRaw && (
                    <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                      Raw: {item.original_input}
                    </p>
                  )}
                </div>

                <div className="shrink-0">
                  <StatusPill item={item} />
                </div>
              </div>

              {/* Body */}
              {isValidCin && item.cin_details ? (
                <div className="mt-3 rounded-lg bg-slate-50/80 p-3">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                    <div>
                      <dt className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                        Listing
                      </dt>
                      <dd className="mt-0.5">
                        {item.cin_details.listing_status === 'Listed' ? (
                          <span className="inline-flex rounded-full bg-blue-50 px-2 py-px text-[11px] font-medium text-[#1E3A8A] ring-1 ring-inset ring-blue-600/20">
                            Listed
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-white px-2 py-px text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
                            Unlisted
                          </span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                        Year
                      </dt>
                      <dd className="font-mono-tabular mt-0.5 font-medium text-slate-800">
                        {item.cin_details.year_of_incorporation}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                        State / RoC
                      </dt>
                      <dd className="mt-0.5 text-slate-800">
                        {item.cin_details.state_name}{' '}
                        <span className="font-mono-tabular text-[11px] text-slate-400">
                          {item.cin_details.state_code}
                        </span>
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                        Company Type
                      </dt>
                      <dd className="mt-0.5 text-slate-800">{item.cin_details.company_type_name}</dd>
                    </div>
                  </dl>
                  <div className="font-mono-tabular mt-2.5 border-t border-slate-200/70 pt-2 text-[11px] text-slate-400">
                    NIC {item.cin_details.industry_code} · Reg {item.cin_details.registration_number}
                  </div>
                </div>
              ) : isValidLlpin ? (
                <p className="mt-2.5 rounded-lg bg-slate-50/80 px-3 py-2 text-xs italic text-slate-500">
                  Chronological LLP serial — no embedded listing, state, year, or company type.
                </p>
              ) : (
                <div className="mt-2.5 space-y-2">
                  <ul className="space-y-1">
                    {item.errors.map((err, idx) => (
                      <li
                        key={`${err.code}-${idx}`}
                        className={`text-xs leading-snug break-words ${
                          item.parse_status === 'AMBIGUOUS' ? 'text-amber-800' : 'text-rose-700'
                        }`}
                      >
                        • {err.message}
                      </li>
                    ))}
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
                      className="font-mono-tabular inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-orange-50/90 px-2.5 py-1 text-[11px] font-medium text-orange-800 ring-1 ring-inset ring-orange-600/25"
                    >
                      <span>Suggested: {item.suggested_candidate}</span>
                      {copiedKey === `${rowKey}:sug` ? (
                        <Check className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3 opacity-70" strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>
              )}

              {/* Warnings */}
              {isValid && item.warnings.length > 0 && (
                <ul className="mt-2.5 space-y-1">
                  {item.warnings.map((w, idx) => (
                    <li
                      key={`${w.code}-${idx}`}
                      className="flex items-start gap-1.5 text-[11px] leading-snug text-amber-800 break-words"
                    >
                      <AlertTriangle
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>{w.message}</span>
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
