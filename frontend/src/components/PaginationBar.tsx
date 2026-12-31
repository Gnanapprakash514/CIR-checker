import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationBarProps {
  totalFiltered: number;
  page: number;
  pageSize: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function PaginationBar({
  totalFiltered,
  page,
  pageSize,
  totalPages,
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  const rangeStart = totalFiltered === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, totalFiltered);

  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
        <span>
          Showing{' '}
          <span className="font-mono-tabular font-medium text-slate-700">
            {rangeStart.toLocaleString('en-US')}–{rangeEnd.toLocaleString('en-US')}
          </span>{' '}
          of{' '}
          <span className="font-mono-tabular font-medium text-slate-700">
            {totalFiltered.toLocaleString('en-US')}
          </span>{' '}
          {totalFiltered === 1 ? 'result' : 'results'}
        </span>

        <label className="inline-flex items-center gap-1.5">
          <span>Rows</span>
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            aria-label="Rows per page"
            className="font-mono-tabular cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 shadow-[0_1px_1px_rgba(15,23,42,0.03)] transition hover:border-slate-300"
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between gap-2 sm:justify-end">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_1px_rgba(15,23,42,0.03)] transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-0 sm:py-1"
        >
          <ChevronLeft className="h-[15px] w-[15px]" strokeWidth={1.75} aria-hidden="true" />
          Prev
        </button>

        <span className="font-mono-tabular px-1.5 text-xs text-slate-500">
          Page <span className="font-medium text-slate-700">{page}</span> of{' '}
          <span className="font-medium text-slate-700">{totalPages}</span>
        </span>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_1px_rgba(15,23,42,0.03)] transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-0 sm:py-1"
        >
          Next
          <ChevronRight className="h-[15px] w-[15px]" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
