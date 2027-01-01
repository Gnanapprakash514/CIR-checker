import { ChevronLeft, ChevronRight } from 'lucide-react';

import { clampPage, getPageItems, getPageRange } from '../utils/pagination';

export interface PaginationProps {
  totalFiltered: number;
  page: number;
  pageSize: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function Pagination({
  totalFiltered,
  page,
  pageSize,
  totalPages,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const safePage = clampPage(page, safeTotalPages);
  const { start, end } = getPageRange(totalFiltered, safePage, pageSize);
  const pageItems = getPageItems(safePage, safeTotalPages, 1);

  return (
    <nav
      aria-label="Results pagination"
      className="flex flex-col gap-3 border-t border-border bg-page px-4 py-3 sm:px-5"
    >
      {/* Mobile (<md): Previous, "Page X of Y" dropdown, Next in one row */}
      <div className="flex items-center justify-between gap-2 md:hidden">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          aria-label="Previous page"
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-ink transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-45"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>Previous</span>
        </button>

        <label className="sr-only" htmlFor="mobile-page-select">
          Jump to page
        </label>
        <select
          id="mobile-page-select"
          value={safePage}
          disabled={safeTotalPages <= 1}
          onChange={(event) => onPageChange(Number(event.target.value))}
          aria-label="Select page"
          className="font-mono-tabular min-h-[44px] min-w-0 flex-1 cursor-pointer rounded-lg border border-border bg-surface px-2 text-center text-xs font-medium text-ink disabled:cursor-not-allowed disabled:opacity-70"
        >
          {Array.from({ length: safeTotalPages }, (_, idx) => {
            const p = idx + 1;
            return (
              <option key={p} value={p}>
                Page {p} of {safeTotalPages}
              </option>
            );
          })}
        </select>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(safeTotalPages, safePage + 1))}
          disabled={safePage >= safeTotalPages}
          aria-label="Next page"
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-ink transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span>Next</span>
          <ChevronRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      {/* Mobile summary & rows-per-page */}
      <div className="flex items-center justify-between gap-2 text-xs text-muted md:hidden">
        <span className="font-mono-tabular">
          {start.toLocaleString('en-US')}–{end.toLocaleString('en-US')} of{' '}
          {totalFiltered.toLocaleString('en-US')}
        </span>

        <label className="inline-flex items-center gap-2">
          <span>Rows</span>
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            aria-label="Rows per page"
            className="font-mono-tabular min-h-[44px] cursor-pointer rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-ink"
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </label>
      </div>

      {/* Desktop (md+): range + rows per page + numbered pagination */}
      <div className="hidden items-center justify-between gap-4 md:flex">
        <div className="flex items-center gap-4 text-xs text-muted">
          <span>
            Showing{' '}
            <span className="font-mono-tabular font-semibold text-ink">
              {start.toLocaleString('en-US')}–{end.toLocaleString('en-US')}
            </span>{' '}
            of{' '}
            <span className="font-mono-tabular font-semibold text-ink">
              {totalFiltered.toLocaleString('en-US')}
            </span>{' '}
            {totalFiltered === 1 ? 'result' : 'results'}
          </span>

          <label className="inline-flex items-center gap-2">
            <span>Rows per page</span>
            <select
              value={pageSize}
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
              aria-label="Rows per page"
              className="font-mono-tabular min-h-[44px] cursor-pointer rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-ink hover:border-primary"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, safePage - 1))}
            disabled={safePage <= 1}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Previous</span>
          </button>

          {pageItems.map((item, idx) =>
            item === 'ellipsis' ? (
              <span
                key={`ellipsis-${idx}`}
                aria-hidden="true"
                className="inline-flex min-h-[44px] min-w-[32px] items-center justify-center text-xs font-medium text-muted"
              >
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                aria-label={`Page ${item}`}
                aria-current={item === safePage ? 'page' : undefined}
                className={`font-mono-tabular inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-colors ${
                  item === safePage
                    ? 'border-primary bg-primary text-white'
                    : 'border-border bg-surface text-ink hover:border-primary hover:text-primary'
                }`}
              >
                {item}
              </button>
            ),
          )}

          <button
            type="button"
            onClick={() => onPageChange(Math.min(safeTotalPages, safePage + 1))}
            disabled={safePage >= safeTotalPages}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
    </nav>
  );
}
