import { useEffect, useMemo, useRef, type KeyboardEvent, type RefObject } from 'react';
import {
  AlertTriangle,
  ClipboardPaste,
  FileSpreadsheet,
  FileText,
  Loader2,
  Trash2,
} from 'lucide-react';

import type { FileExtractionResult } from '../utils/spreadsheet';
import { FileDrop } from './FileDrop';

export interface InputPanelProps {
  pastedText: string;
  pastedLineCount: number;
  activeLineCount: number;
  isValidating: boolean;
  hasStaleResults: boolean;
  lastEvalMs: number | null;
  lastCheckedLines: number | null;
  batchError: string | null;
  loadedFile: FileExtractionResult | null;
  uploadError: string | null;
  fileInputRef?: RefObject<HTMLInputElement | null>;
  onPastedChange: (value: string) => void;
  onCheck: () => void;
  onClear: () => void;
  onUploadError: (message: string | null) => void;
  onFileExtracted: (result: FileExtractionResult) => void;
  onClearFile: () => void;
}

export function InputPanel({
  pastedText,
  pastedLineCount,
  activeLineCount,
  isValidating,
  hasStaleResults,
  lastEvalMs,
  lastCheckedLines,
  batchError,
  loadedFile,
  uploadError,
  fileInputRef,
  onPastedChange,
  onCheck,
  onClear,
  onUploadError,
  onFileExtracted,
  onClearFile,
}: InputPanelProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  // Build single text node for line numbers (fast even for 10,000 lines)
  const gutterNumbers = useMemo(() => {
    const rawLines = pastedText ? pastedText.split(/\r\n|\r|\n/).length : 1;
    const count = Math.max(1, rawLines);
    const nums: string[] = [];
    for (let i = 1; i <= count; i += 1) {
      nums.push(String(i));
    }
    return nums.join('\n');
  }, [pastedText]);

  // Auto-expand textarea height on mobile; desktop stretches both cards to identical height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) {
      return;
    }
    if (window.matchMedia('(min-width: 1024px)').matches) {
      el.style.height = '';
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 260)}px`;
  }, [pastedText, loadedFile]);

  const handleTextareaScroll = () => {
    if (gutterRef.current && textareaRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard?.readText?.();
      if (!text) {
        textareaRef.current?.focus();
        return;
      }
      const next = pastedText.trim().length > 0 ? `${pastedText.replace(/\s+$/, '')}\n${text}` : text;
      onPastedChange(next);
      textareaRef.current?.focus();
    } catch {
      textareaRef.current?.focus();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && activeLineCount > 0 && !isValidating) {
      event.preventDefault();
      onCheck();
    }
  };

  const hasAnyInput = loadedFile !== null || pastedText.length > 0;
  const isSpreadsheet =
    loadedFile?.extension === '.xls' ||
    loadedFile?.extension === '.xlsx' ||
    loadedFile?.extension === '.csv';

  return (
    <section aria-label="Identifier entry" className="space-y-4">
      {/* Side-by-side on desktop (lg+) with OR divider and equal size, stacked on mobile */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto_1fr] lg:items-stretch lg:gap-4">
        {/* Paste Box Card */}
        <div className="flex flex-col rounded-xl border border-border bg-surface p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="identifier-input" className="text-sm font-semibold text-ink">
              Paste CINs or LLPINs
            </label>
            <span
              className="font-mono-tabular inline-flex items-center rounded-md border border-border bg-page px-2.5 py-0.5 text-xs font-medium text-muted"
              aria-live="polite"
            >
              {loadedFile
                ? 'File active'
                : `${pastedLineCount.toLocaleString('en-US')} ${pastedLineCount === 1 ? 'line' : 'lines'}`}
            </span>
          </div>

          {loadedFile ? (
            <div className="flex min-h-[140px] flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-border bg-page px-4 py-5 text-center lg:min-h-[168px]">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-primary">
                {isSpreadsheet ? (
                  <FileSpreadsheet className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <FileText className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                )}
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink">
                  Validating from uploaded file
                </p>
                <p className="max-w-xs text-xs leading-relaxed text-muted">
                  <span className="font-medium text-ink break-all">{loadedFile.fileName}</span>{' '}
                  is loaded with{' '}
                  <span className="font-mono-tabular font-medium text-ink">
                    {loadedFile.lineCount.toLocaleString('en-US')}
                  </span>{' '}
                  {loadedFile.lineCount === 1 ? 'entry' : 'entries'}. File contents stay out of this box.
                </p>
              </div>
              <button
                type="button"
                onClick={onClearFile}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg border border-border bg-surface px-4 text-xs font-semibold text-primary transition-colors hover:border-primary"
              >
                Switch to pasting manually
              </button>
            </div>
          ) : (
            <div className="flex flex-1 flex-col overflow-hidden rounded-lg border border-border bg-page transition-colors focus-within:border-primary focus-within:bg-surface focus-within:ring-2 focus-within:ring-primary/20">
              {/* Editor Toolbar */}
              <div className="flex min-h-[44px] items-center justify-between gap-2 border-b border-border bg-page px-3">
                <span className="text-xs font-medium text-muted">
                  One identifier per line
                </span>
                <button
                  type="button"
                  onClick={() => void handlePasteFromClipboard()}
                  aria-label="Paste from clipboard"
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-semibold text-primary transition-colors hover:border-primary"
                >
                  <ClipboardPaste className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>Paste</span>
                </button>
              </div>

              {/* Gutter + Textarea */}
              <div className="flex min-h-[68px] flex-1 lg:min-h-[144px]">
                <div
                  ref={gutterRef}
                  aria-hidden="true"
                  className="font-mono-tabular max-h-[260px] w-10 shrink-0 select-none overflow-hidden border-r border-border/80 bg-page px-2 py-2.5 text-right font-mono text-xs leading-6 text-muted/75 whitespace-pre lg:max-h-[260px] lg:py-3"
                >
                  {gutterNumbers}
                </div>
                <textarea
                  ref={textareaRef}
                  id="identifier-input"
                  rows={2}
                  value={pastedText}
                  onChange={(event) => onPastedChange(event.target.value)}
                  onScroll={handleTextareaScroll}
                  onKeyDown={handleKeyDown}
                  spellCheck={false}
                  autoComplete="off"
                  placeholder="Enter a CIN or LLPIN on each line"
                  className="editor-scroll min-h-[68px] max-h-[260px] w-full flex-1 resize-none overflow-y-auto bg-transparent px-3 py-2.5 font-mono text-sm leading-6 text-ink placeholder:text-muted/75 focus:outline-none focus-visible:outline-none lg:min-h-[144px] lg:max-h-[260px] lg:py-3"
                />
              </div>
            </div>
          )}

          <p className="mt-2.5 text-xs text-muted">
            Up to 10,000 non-empty lines. Press Ctrl/Cmd + Enter to validate.
          </p>

          {batchError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-lg border border-invalid-fg/25 bg-invalid-bg px-3 py-2.5 text-xs font-medium text-invalid-fg"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span className="min-w-0 break-words">
                <strong className="font-semibold">Batch error:</strong> {batchError}
              </span>
            </div>
          )}
        </div>

        {/* OR Divider */}
        <div
          aria-hidden="true"
          className="flex flex-row items-center justify-center gap-3 py-1 lg:flex-col lg:self-stretch lg:py-4"
        >
          <span className="h-px flex-1 bg-border lg:h-auto lg:w-px" />
          <span className="rounded-full border border-border bg-surface px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-muted">
            OR
          </span>
          <span className="h-px flex-1 bg-border lg:h-auto lg:w-px" />
        </div>

        {/* File Drop Card */}
        <FileDrop
          fileInputRef={fileInputRef}
          loadedFile={loadedFile}
          error={uploadError}
          onError={onUploadError}
          onFileExtracted={onFileExtracted}
          onClearFile={onClearFile}
        />
      </div>

      {/* Action Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex min-h-[20px] flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {hasStaleResults ? (
            <span className="font-medium text-warning-fg">
              Changes pending — click Validate identifiers to refresh results.
            </span>
          ) : lastEvalMs !== null && lastCheckedLines !== null && lastCheckedLines > 0 ? (
            <span className="font-mono-tabular">
              Checked {lastCheckedLines.toLocaleString('en-US')}{' '}
              {lastCheckedLines === 1 ? 'entry' : 'entries'} ·{' '}
              {lastEvalMs < 1 ? '<1' : Math.round(lastEvalMs)} ms
            </span>
          ) : loadedFile ? (
            <span>
              Ready to validate{' '}
              <strong className="font-mono-tabular font-semibold text-ink">
                {loadedFile.lineCount.toLocaleString('en-US')}
              </strong>{' '}
              {loadedFile.lineCount === 1 ? 'entry' : 'entries'} from file.
            </span>
          ) : (
            <span>Ready to validate when you click the button.</span>
          )}
        </div>

        <div className="flex w-full items-center gap-2.5 sm:w-auto">
          {hasAnyInput && (
            <button
              type="button"
              onClick={onClear}
              disabled={isValidating}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-ink transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Trash2 className="h-4 w-4 text-muted" strokeWidth={2} aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCheck}
            disabled={activeLineCount === 0 || isValidating}
            aria-busy={isValidating}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-border disabled:text-muted sm:flex-none"
          >
            {isValidating && (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" strokeWidth={2} aria-hidden="true" />
            )}
            <span>{isValidating ? 'Validating…' : 'Validate identifiers'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
