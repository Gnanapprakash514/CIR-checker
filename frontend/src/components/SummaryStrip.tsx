import { Download, Search, X } from 'lucide-react';

import type { BatchSummary } from '../types/checker';

export type ResultFilterKey =
  | 'all'
  | 'valid_cin'
  | 'valid_llpin'
  | 'warnings'
  | 'ambiguous'
  | 'invalid'
  | 'duplicates';

export interface SummaryStripProps {
  summary: BatchSummary;
  activeFilter: ResultFilterKey;
  searchQuery: string;
  filteredCount: number;
  onFilterChange: (filter: ResultFilterKey) => void;
  onSearchChange: (query: string) => void;
  onExportCsv: () => void;
}

export function SummaryStrip({
  summary,
  activeFilter,
  searchQuery,
  filteredCount,
  onFilterChange,
  onSearchChange,
  onExportCsv,
}: SummaryStripProps) {
  const pills: ReadonlyArray<{
    key: ResultFilterKey;
    label: string;
    count: number;
  }> = [
    { key: 'all', label: 'All', count: summary.total_items },
    { key: 'valid_cin', label: 'Valid CIN', count: summary.valid_cin },
    { key: 'valid_llpin', label: 'Valid LLPIN', count: summary.valid_llpin },
    { key: 'warnings', label: 'Warnings', count: summary.valid_with_warnings },
    { key: 'ambiguous', label: 'Ambiguous', count: summary.ambiguous },
    { key: 'invalid', label: 'Invalid', count: summary.invalid },
    { key: 'duplicates', label: 'Duplicates', count: summary.duplicates },
  ];

  return (
    <div className="space-y-3 border-b border-slate-200 px-4 py-3.5 sm:px-5">
      {/* Row 1: Horizontally scrollable filter pills */}
      <div
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
        role="tablist"
        aria-label="Filter results"
      >
        {pills.map((pill) => {
          const isActive = activeFilter === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onFilterChange(pill.key)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition whitespace-nowrap ${
                isActive
                  ? 'bg-slate-900 text-white shadow-[0_1px_2px_rgba(15,23,42,0.12)]'
                  : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`font-mono-tabular rounded-full px-1.5 py-px text-[11px] font-medium ${
                  isActive ? 'bg-white/20 text-white' : 'bg-white/90 text-slate-600'
                }`}
              >
                {pill.count.toLocaleString('en-US')}
              </span>
            </button>
          );
        })}
      </div>

      {/* Row 2: Compact search + Export CSV */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-[15px] w-[15px] -translate-y-1/2 text-slate-400"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Filter by ID, state, or type..."
            aria-label="Search results"
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pr-8 pl-8 text-xs text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
            >
              <X className="h-[14px] w-[14px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          disabled={filteredCount === 0}
          className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_1px_rgba(15,23,42,0.03)] transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-0"
        >
          <Download className="h-[15px] w-[15px] text-slate-500" strokeWidth={1.75} aria-hidden="true" />
          <span>Export CSV</span>
          <span className="font-mono-tabular text-[11px] text-slate-400">
            ({filteredCount.toLocaleString('en-US')})
          </span>
        </button>
      </div>
    </div>
  );
}
