import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ListChecks,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
  XCircle,
} from 'lucide-react';

import type { BatchSummary, ListingStatusLabel } from '../types/checker';

export type ResultFilterKey =
  | 'all'
  | 'valid'
  | 'invalid'
  | 'valid_cin'
  | 'valid_llpin'
  | 'warnings'
  | 'ambiguous'
  | 'duplicates';

export interface FilterOption {
  value: string;
  label: string;
}

export interface SummaryStripProps {
  summary: BatchSummary;
  activeFilter: ResultFilterKey;
  searchQuery: string;
  stateFilter: string;
  listingFilter: '' | ListingStatusLabel;
  companyTypeFilter: string;
  stateOptions: FilterOption[];
  companyTypeOptions: FilterOption[];
  filteredCount: number;
  onFilterChange: (filter: ResultFilterKey) => void;
  onSearchChange: (query: string) => void;
  onStateFilterChange: (stateCode: string) => void;
  onListingFilterChange: (listing: '' | ListingStatusLabel) => void;
  onCompanyTypeFilterChange: (typeCode: string) => void;
  onResetFilters: () => void;
  onExportCsv: () => void;
}

export function SummaryStrip({
  summary,
  activeFilter,
  searchQuery,
  stateFilter,
  listingFilter,
  companyTypeFilter,
  stateOptions,
  companyTypeOptions,
  filteredCount,
  onFilterChange,
  onSearchChange,
  onStateFilterChange,
  onListingFilterChange,
  onCompanyTypeFilterChange,
  onResetFilters,
  onExportCsv,
}: SummaryStripProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);

  const validCount = summary.valid_cin + summary.valid_llpin;
  const invalidCount = summary.invalid;

  const secondaryFilterChips: ReadonlyArray<{
    key: ResultFilterKey;
    label: string;
    count: number;
  }> = [
    { key: 'valid_cin', label: 'Valid CIN', count: summary.valid_cin },
    { key: 'valid_llpin', label: 'Valid LLPIN', count: summary.valid_llpin },
    { key: 'warnings', label: 'Warnings', count: summary.valid_with_warnings },
    { key: 'ambiguous', label: 'Ambiguous', count: summary.ambiguous },
    { key: 'duplicates', label: 'Duplicates', count: summary.duplicates },
  ];

  const isSecondaryChipActive =
    activeFilter !== 'all' && activeFilter !== 'valid' && activeFilter !== 'invalid';

  const advancedFilterCount =
    (isSecondaryChipActive ? 1 : 0) +
    (stateFilter ? 1 : 0) +
    (listingFilter ? 1 : 0) +
    (companyTypeFilter ? 1 : 0);

  const hasAnyFilter =
    activeFilter !== 'all' ||
    searchQuery.trim().length > 0 ||
    stateFilter.length > 0 ||
    listingFilter.length > 0 ||
    companyTypeFilter.length > 0;

  return (
    <div className="space-y-4 border-b border-border bg-surface p-4 sm:p-5">
      {/* Primary clickable count filters: Total, Valid, Invalid */}
      <div
        className="grid grid-cols-3 gap-2.5 sm:gap-3"
        role="group"
        aria-label="Filter results by validation outcome"
      >
        {/* Total */}
        <button
          type="button"
          onClick={() => onFilterChange('all')}
          aria-pressed={activeFilter === 'all'}
          className={`flex min-h-[76px] cursor-pointer flex-col items-start justify-between rounded-lg border px-3 py-2.5 text-left transition-colors sm:px-4 sm:py-3 ${
            activeFilter === 'all'
              ? 'border-primary bg-primary text-white'
              : 'border-border bg-page text-ink hover:border-primary'
          }`}
        >
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
              activeFilter === 'all' ? 'text-white' : 'text-muted'
            }`}
          >
            <ListChecks className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Total</span>
          </span>
          <span className="font-mono-tabular mt-1 text-xl font-bold leading-tight sm:text-2xl">
            {summary.total_items.toLocaleString('en-US')}
          </span>
          <span
            className={`text-[11px] ${
              activeFilter === 'all' ? 'text-white/85' : 'text-muted'
            }`}
          >
            {summary.duplicates > 0
              ? `${summary.duplicates.toLocaleString('en-US')} dup`
              : 'All rows'}
          </span>
        </button>

        {/* Valid */}
        <button
          type="button"
          onClick={() => onFilterChange('valid')}
          aria-pressed={activeFilter === 'valid'}
          className={`flex min-h-[76px] cursor-pointer flex-col items-start justify-between rounded-lg border px-3 py-2.5 text-left transition-colors sm:px-4 sm:py-3 ${
            activeFilter === 'valid'
              ? 'border-valid-fg bg-valid-fg text-white'
              : 'border-valid-fg/30 bg-valid-bg text-valid-fg hover:border-valid-fg'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
            <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Valid</span>
          </span>
          <span className="font-mono-tabular mt-1 text-xl font-bold leading-tight sm:text-2xl">
            {validCount.toLocaleString('en-US')}
          </span>
          <span
            className={`text-[11px] ${
              activeFilter === 'valid' ? 'text-white/90' : 'text-valid-fg'
            }`}
          >
            {summary.valid_with_warnings > 0
              ? `${summary.valid_with_warnings.toLocaleString('en-US')} warning`
              : `${summary.valid_cin} CIN · ${summary.valid_llpin} LLP`}
          </span>
        </button>

        {/* Invalid */}
        <button
          type="button"
          onClick={() => onFilterChange('invalid')}
          aria-pressed={activeFilter === 'invalid'}
          className={`flex min-h-[76px] cursor-pointer flex-col items-start justify-between rounded-lg border px-3 py-2.5 text-left transition-colors sm:px-4 sm:py-3 ${
            activeFilter === 'invalid'
              ? 'border-invalid-fg bg-invalid-fg text-white'
              : 'border-invalid-fg/30 bg-invalid-bg text-invalid-fg hover:border-invalid-fg'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
            <XCircle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Invalid</span>
          </span>
          <span className="font-mono-tabular mt-1 text-xl font-bold leading-tight sm:text-2xl">
            {invalidCount.toLocaleString('en-US')}
          </span>
          <span
            className={`text-[11px] ${
              activeFilter === 'invalid' ? 'text-white/90' : 'text-invalid-fg'
            }`}
          >
            {summary.ambiguous > 0
              ? `${summary.ambiguous.toLocaleString('en-US')} ambiguous`
              : 'Needs fix'}
          </span>
        </button>
      </div>

      {/* Search + Filters toggle + Export CSV */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
            strokeWidth={2}
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search by ID, state, or type"
            aria-label="Search validation results"
            className="min-h-[44px] w-full rounded-lg border border-border bg-surface pr-11 pl-9 text-sm text-ink placeholder:text-muted/80 focus:border-primary"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-0 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted hover:text-ink"
            >
              <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
            aria-controls="results-filter-panel"
            className={`inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors sm:flex-none sm:px-4 sm:text-sm ${
              filtersOpen || advancedFilterCount > 0
                ? 'border-primary bg-page text-primary'
                : 'border-border bg-surface text-ink hover:border-primary'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Filters</span>
            {advancedFilterCount > 0 && (
              <span className="font-mono-tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-white">
                {advancedFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={filteredCount === 0}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium whitespace-nowrap text-primary transition-colors hover:border-primary hover:bg-page disabled:cursor-not-allowed disabled:opacity-45 sm:flex-none sm:gap-2 sm:px-4 sm:text-sm"
          >
            <Download className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Export CSV</span>
            <span className="font-mono-tabular text-xs text-muted">
              ({filteredCount.toLocaleString('en-US')})
            </span>
          </button>
        </div>
      </div>

      {/* Expanded Filter Panel */}
      {filtersOpen && (
        <div
          id="results-filter-panel"
          className="space-y-4 rounded-lg border border-border bg-page p-4"
        >
          {/* Category Chips */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-ink">Category</span>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
              {secondaryFilterChips.map((chip) => {
                const isActive = activeFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onFilterChange(isActive ? 'all' : chip.key)}
                    className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      isActive
                        ? 'border-primary bg-primary text-white'
                        : 'border-border bg-surface text-ink hover:border-primary'
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span
                      className={`font-mono-tabular rounded px-1.5 py-0.5 text-[11px] ${
                        isActive ? 'bg-white/20 text-white' : 'bg-page text-muted'
                      }`}
                    >
                      {chip.count.toLocaleString('en-US')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Attribute Dropdowns */}
          <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3">
            <label className="space-y-1.5">
              <span className="block text-xs font-semibold text-ink">State / RoC</span>
              <select
                value={stateFilter}
                onChange={(event) => onStateFilterChange(event.target.value)}
                disabled={stateOptions.length === 0}
                className="min-h-[44px] w-full cursor-pointer rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="">All states</option>
                {stateOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="block text-xs font-semibold text-ink">Listing status</span>
              <select
                value={listingFilter}
                onChange={(event) =>
                  onListingFilterChange(event.target.value as '' | ListingStatusLabel)
                }
                disabled={summary.valid_cin === 0}
                className="min-h-[44px] w-full cursor-pointer rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="">All statuses</option>
                <option value="Listed">Listed</option>
                <option value="Unlisted">Unlisted</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="block text-xs font-semibold text-ink">Company type</span>
              <select
                value={companyTypeFilter}
                onChange={(event) => onCompanyTypeFilterChange(event.target.value)}
                disabled={companyTypeOptions.length === 0}
                className="min-h-[44px] w-full cursor-pointer rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="">All company types</option>
                {companyTypeOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      {/* Active filter reset bar */}
      {hasAnyFilter && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>
            Showing{' '}
            <strong className="font-mono-tabular font-semibold text-ink">
              {filteredCount.toLocaleString('en-US')}
            </strong>{' '}
            of{' '}
            <strong className="font-mono-tabular font-semibold text-ink">
              {summary.total_items.toLocaleString('en-US')}
            </strong>{' '}
            {summary.total_items === 1 ? 'result' : 'results'}
          </span>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-primary transition-colors hover:border-primary hover:bg-page"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Reset filters</span>
          </button>
        </div>
      )}
    </div>
  );
}
