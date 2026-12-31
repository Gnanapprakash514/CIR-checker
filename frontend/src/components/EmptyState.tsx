import { Upload } from 'lucide-react';

export interface EmptyStateProps {
  onUploadClick: () => void;
}

const CIN_SEGMENTS = [
  { code: 'L', label: 'Listing', tint: 'bg-blue-50/90 text-blue-800 border-blue-200/90' },
  { code: '17110', label: 'NIC Industry', tint: 'bg-slate-50 text-slate-800 border-slate-200' },
  { code: 'MH', label: 'State/RoC', tint: 'bg-emerald-50/80 text-emerald-800 border-emerald-200/90' },
  { code: '1973', label: 'Year', tint: 'bg-amber-50/80 text-amber-800 border-amber-200/90' },
  { code: 'PLC', label: 'Type', tint: 'bg-indigo-50/80 text-indigo-800 border-indigo-200/90' },
  { code: '019786', label: 'Reg No.', tint: 'bg-slate-100/90 text-slate-700 border-slate-200' },
] as const;

export function EmptyState({ onUploadClick }: EmptyStateProps) {
  return (
    <section
      aria-label="Identifier Anatomy Guide"
      className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-7"
    >
      <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr] lg:items-stretch lg:gap-0">
        {/* 21-Character CIN Visual Breakdown */}
        <div className="lg:pr-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              21-Character CIN Anatomy
            </h2>
            <span className="text-[11px] text-slate-400">6 embedded segments</span>
          </div>

          <div className="mt-4 flex flex-wrap gap-x-1.5 gap-y-3 sm:flex-nowrap sm:gap-x-0">
            {CIN_SEGMENTS.map((seg, idx) => (
              <div key={seg.label} className="flex flex-col items-center">
                <span
                  className={`font-mono-tabular flex h-10 items-center justify-center rounded-md border px-2.5 text-[13px] font-semibold tracking-wider sm:rounded-none sm:px-3 ${seg.tint} ${
                    idx === 0 ? 'sm:rounded-l-lg' : 'sm:-ml-px'
                  } ${idx === CIN_SEGMENTS.length - 1 ? 'sm:rounded-r-lg' : ''}`}
                >
                  {seg.code}
                </span>
                <span className="mt-1.5 text-[11px] font-medium text-slate-500 whitespace-nowrap">
                  {seg.label}
                </span>
              </div>
            ))}
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Example decodes as <span className="font-medium text-slate-700">Listed</span>,{' '}
            <span className="font-medium text-slate-700">Public Limited Company</span> incorporated in{' '}
            <span className="font-medium text-slate-700">Maharashtra (1973)</span> under NIC{' '}
            <span className="font-mono-tabular text-slate-700">17110</span>.
          </p>
        </div>

        {/* 7-Character LLPIN Comparison */}
        <div className="border-t border-slate-100 pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              7-Character LLPIN
            </h2>
            <span className="text-[11px] text-slate-400">Serial format</span>
          </div>

          <div className="mt-4 flex items-start gap-1.5">
            <div className="flex flex-col items-center">
              <span className="font-mono-tabular flex h-10 items-center justify-center rounded-lg border border-indigo-200/90 bg-indigo-50/80 px-3 text-[13px] font-semibold tracking-wider text-indigo-800">
                AAA
              </span>
              <span className="mt-1.5 text-[11px] font-medium text-slate-500">3 Letters</span>
            </div>
            <span className="font-mono-tabular flex h-10 items-center px-0.5 text-sm font-medium text-slate-400">
              -
            </span>
            <div className="flex flex-col items-center">
              <span className="font-mono-tabular flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-100/90 px-3 text-[13px] font-semibold tracking-wider text-slate-700">
                1234
              </span>
              <span className="mt-1.5 text-[11px] font-medium text-slate-500">4 Digits</span>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Chronological serial ID — validates format only, no embedded state or year.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-col items-start justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
        <p className="text-xs text-slate-500">
          Everything runs locally in your browser — pasted text and uploaded files never leave your device.
        </p>
        <button
          type="button"
          onClick={onUploadClick}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 shadow-[0_1px_1px_rgba(15,23,42,0.03)] transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
        >
          <Upload className="h-[15px] w-[15px] text-slate-500" strokeWidth={1.75} aria-hidden="true" />
          <span>Upload .txt file</span>
        </button>
      </div>
    </section>
  );
}
