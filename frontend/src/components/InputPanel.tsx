import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { AlertTriangle, FileText, SlidersHorizontal, Upload, X } from 'lucide-react';

import type { ParseMode } from '../types/checker';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB guardrail

export interface InputPanelProps {
  value: string;
  nonEmptyLineCount: number;
  parseMode: ParseMode;
  strictListingMode: boolean;
  lastEvalMs: number | null;
  lastCheckedLines: number | null;
  batchError: string | null;
  fileInputRef?: RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
  onCheck: (overrideText?: string) => void;
  onClear: () => void;
  onParseModeChange: (mode: ParseMode) => void;
  onStrictListingModeChange: (strict: boolean) => void;
  onFileLoaded?: (fileName: string, lineCount: number) => void;
}

const PARSE_MODE_OPTIONS: ReadonlyArray<{ value: ParseMode; label: string; hint: string }> = [
  {
    value: 'conservative',
    label: 'Conservative',
    hint: 'Reconstructs segment-aligned CIN spaces and hyphen-spaced LLPINs; flags ambiguous spacing.',
  },
  {
    value: 'strict',
    label: 'Strict',
    hint: 'Rejects any internal whitespace, Unicode dashes, or invisible characters.',
  },
];

const PARSE_MODE_LABELS: Record<ParseMode, string> = {
  conservative: 'Conservative',
  strict: 'Strict',
};

function countLines(text: string): number {
  if (!text) return 0;
  let count = 0;
  const lines = text.split(/\r\n|\r|\n/);
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim().length > 0) count += 1;
  }
  return count;
}

export function InputPanel({
  value,
  nonEmptyLineCount,
  parseMode,
  strictListingMode,
  lastEvalMs,
  lastCheckedLines,
  batchError,
  fileInputRef: externalFileInputRef,
  onChange,
  onCheck,
  onClear,
  onParseModeChange,
  onStrictListingModeChange,
  onFileLoaded,
}: InputPanelProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  const internalFileInputRef = useRef<HTMLInputElement | null>(null);
  const activeFileInputRef = externalFileInputRef ?? internalFileInputRef;
  const dragDepthRef = useRef(0);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      onCheck();
    }
  };

  const processTxtFile = async (file: File) => {
    setUploadError(null);
    const lowerName = file.name.toLowerCase();
    const isTxt = lowerName.endsWith('.txt') || file.type === 'text/plain';

    if (!isTxt) {
      setUploadError('Only plain text (.txt) files are supported. Paste identifiers directly or upload a .txt file.');
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('File exceeds the 5 MB limit. Split it into smaller .txt files and try again.');
      return;
    }

    try {
      const content = await file.text();
      const lines = countLines(content);
      if (lines === 0) {
        setUploadError(`"${file.name}" is empty. Upload a .txt file containing one CIN or LLPIN per line.`);
        return;
      }

      setUploadedFileName(file.name);
      onChange(content);
      onCheck(content);
      onFileLoaded?.(file.name, lines);
    } catch {
      setUploadError('Unable to read the selected file. Please try again.');
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      void processTxtFile(file);
    }
  };

  const handleDragEnter = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);

    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processTxtFile(file);
    }
  };

  const handleTextChange = (next: string) => {
    setUploadError(null);
    if (next.length === 0) {
      setUploadedFileName(null);
    }
    onChange(next);
  };

  const handleClearAll = () => {
    setUploadError(null);
    setUploadedFileName(null);
    onClear();
  };

  const activeModeMeta = PARSE_MODE_OPTIONS.find((opt) => opt.value === parseMode);
  const displayError = uploadError ?? batchError;

  return (
    <section
      aria-label="Identifier Input"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`overflow-hidden rounded-xl border bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors ${
        isDragging ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200/90'
      }`}
    >
      {/* Hidden .txt file picker */}
      <input
        ref={activeFileInputRef}
        type="file"
        accept=".txt,text/plain"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Upload .txt file"
      />

      {/* Top Bar */}
      <div className="flex flex-col gap-2.5 px-4 pt-4 pb-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="identifier-input" className="text-sm font-medium text-slate-900">
            Enter CIN or LLPIN
          </label>
          <span className="font-mono-tabular inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200/80">
            {nonEmptyLineCount.toLocaleString('en-US')}{' '}
            {nonEmptyLineCount === 1 ? 'line' : 'lines'}
          </span>
          {uploadedFileName && (
            <span className="inline-flex max-w-[200px] items-center gap-1 rounded-full bg-blue-50/90 px-2 py-0.5 text-[11px] font-medium text-[#1E3A8A] ring-1 ring-inset ring-blue-600/20">
              <FileText className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate" title={uploadedFileName}>
                {uploadedFileName}
              </span>
              <button
                type="button"
                onClick={handleClearAll}
                aria-label="Remove uploaded file"
                className="ml-0.5 shrink-0 cursor-pointer rounded-full p-0.5 text-[#1E3A8A]/70 transition hover:bg-blue-100 hover:text-[#1E3A8A]"
              >
                <X className="h-2.5 w-2.5" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => activeFileInputRef.current?.click()}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_1px_rgba(15,23,42,0.03)] transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 sm:self-auto"
        >
          <Upload className="h-[14px] w-[14px] text-slate-500" strokeWidth={1.75} aria-hidden="true" />
          Upload .txt
        </button>
      </div>

      {/* Inset Monospace Editor */}
      <div className="px-4 pb-4 sm:px-5">
        <div className="relative">
          <textarea
            id="identifier-input"
            value={value}
            onChange={(event) => handleTextChange(event.target.value)}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoComplete="off"
            placeholder={'Paste one CIN or LLPIN per line (single or multiple):\nL17110MH1973PLC019786\nU62013MH2023PTC411571\nAAA-1234'}
            className={`editor-scroll min-h-[150px] max-h-[280px] w-full resize-y rounded-lg border px-3.5 py-3 font-mono text-[13px] leading-6 text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:outline-none ${
              isDragging
                ? 'border-dashed border-blue-500 bg-blue-50/40'
                : 'border-slate-200 bg-slate-50/60 focus:border-blue-600'
            }`}
          />
          {isDragging && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-blue-50/85 text-xs font-medium text-[#1E3A8A]">
              <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-white px-4 py-2 shadow-xs">
                <Upload className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Drop your .txt file here
              </div>
            </div>
          )}
        </div>

        <p className="mt-2 text-[11px] text-slate-400">
          One identifier per line — paste directly or drag &amp; drop a <span className="font-mono text-slate-500">.txt</span> file (max 5 MB, up to 10,000 lines).
        </p>

        {displayError && (
          <div
            role="alert"
            className="mt-2.5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50/80 px-3 py-2 text-xs font-medium text-rose-700"
          >
            <AlertTriangle
              className="mt-0.5 h-[15px] w-[15px] shrink-0 text-rose-600"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{displayError}</span>
          </div>
        )}

        {nonEmptyLineCount > 1000 && (
          <p className="mt-2.5 flex items-center gap-1.5 text-xs text-amber-800">
            <AlertTriangle
              className="h-[14px] w-[14px] shrink-0 text-amber-600"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>
              Auto-check pauses above 1,000 lines — click{' '}
              <strong className="font-medium text-amber-900">Check Identifiers</strong> to run.
            </span>
          </p>
        )}
      </div>

      {/* Collapsible Settings Drawer */}
      {settingsOpen && (
        <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3.5 sm:px-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-medium text-slate-700">Parse mode</span>
                <div
                  role="radiogroup"
                  aria-label="Parse mode"
                  className="inline-flex rounded-lg border border-slate-200 bg-slate-100/90 p-0.5"
                >
                  {PARSE_MODE_OPTIONS.map((option) => {
                    const isActive = parseMode === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={isActive}
                        onClick={() => onParseModeChange(option.value)}
                        className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition ${
                          isActive
                            ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              {activeModeMeta && (
                <p className="text-[11px] leading-snug text-slate-500">{activeModeMeta.hint}</p>
              )}
            </div>

            <div className="flex items-start justify-between gap-4 border-t border-slate-200/70 pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
              <div className="space-y-0.5">
                <span id="strict-listing-label" className="block text-xs font-medium text-slate-700">
                  Strict Listing Rules (L + PTC)
                </span>
                <span className="block max-w-[300px] text-[11px] leading-snug text-slate-500">
                  Reject Listed (&apos;L&apos;) paired with private types. Off allows legacy debt-listed with a warning.
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={strictListingMode}
                aria-labelledby="strict-listing-label"
                onClick={() => onStrictListingModeChange(!strictListingMode)}
                className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  strictListingMode ? 'bg-[#1E3A8A]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                    strictListingMode ? 'translate-x-[18px]' : 'translate-x-[3px]'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            aria-expanded={settingsOpen}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200/60 hover:text-slate-900"
          >
            <SlidersHorizontal className="h-[15px] w-[15px]" strokeWidth={1.75} aria-hidden="true" />
            <span>Settings</span>
            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-normal text-slate-500 ring-1 ring-inset ring-slate-200">
              {PARSE_MODE_LABELS[parseMode]} · {strictListingMode ? 'Strict L/U' : 'Legacy L/U'}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {lastEvalMs !== null && lastCheckedLines !== null && lastCheckedLines > 0 && (
            <span className="font-mono-tabular text-xs text-slate-500">
              {lastCheckedLines.toLocaleString('en-US')}{' '}
              {lastCheckedLines === 1 ? 'line' : 'lines'} ·{' '}
              {lastEvalMs < 1 ? '<1' : Math.round(lastEvalMs)} ms
            </span>
          )}

          {value.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="cursor-pointer rounded-lg px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-200/60 hover:text-slate-900"
            >
              Clear
            </button>
          )}

          <button
            type="button"
            onClick={() => onCheck()}
            disabled={nonEmptyLineCount === 0}
            className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-[#1E40AF] active:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Check Identifiers
          </button>
        </div>
      </div>
    </section>
  );
}
