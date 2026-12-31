import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';

import { EmptyState } from './components/EmptyState';
import { InputPanel } from './components/InputPanel';
import { PaginationBar } from './components/PaginationBar';
import { ResultCardList } from './components/ResultCardList';
import { ResultsTable, type IndexedCheckItem } from './components/ResultsTable';
import { SummaryStrip, type ResultFilterKey } from './components/SummaryStrip';
import { BatchLimitError } from './engine/preprocessor';
import { checkBatch } from './engine/validator';
import type { CheckBatchResponse, ParseMode } from './types/checker';
import { downloadCsv } from './utils/exportCsv';

const AUTO_VALIDATE_LINE_LIMIT = 1_000;
const AUTO_VALIDATE_DEBOUNCE_MS = 180;
const TOAST_DURATION_MS = 2_200;

function countNonEmptyLines(text: string): number {
  if (!text) {
    return 0;
  }
  let count = 0;
  const lines = text.split(/\r\n|\r|\n/);
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim().length > 0) {
      count += 1;
    }
  }
  return count;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function App() {
  const [inputText, setInputText] = useState('');
  const [parseMode, setParseMode] = useState<ParseMode>('conservative');
  const [strictListingMode, setStrictListingMode] = useState(true);

  const [batchResponse, setBatchResponse] = useState<CheckBatchResponse | null>(null);
  const [lastEvalMs, setLastEvalMs] = useState<number | null>(null);
  const [lastCheckedLines, setLastCheckedLines] = useState<number | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);

  const [activeFilter, setActiveFilter] = useState<ResultFilterKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipNextDebounceRef = useRef(false);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, TOAST_DURATION_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(
    async (text: string, message?: string) => {
      await copyToClipboard(text);
      showToast(message ?? `Copied ${text}`);
    },
    [showToast],
  );

  const nonEmptyLineCount = useMemo(() => countNonEmptyLines(inputText), [inputText]);

  const runEvaluation = useCallback(
    (text: string, mode: ParseMode, strictListing: boolean) => {
      if (countNonEmptyLines(text) === 0) {
        setBatchResponse(null);
        setLastEvalMs(null);
        setLastCheckedLines(null);
        setBatchError(null);
        setPage(1);
        return;
      }

      try {
        const start = performance.now();
        const result = checkBatch(text, {
          parseMode: mode,
          strictListingMode: strictListing,
        });
        const elapsed = performance.now() - start;

        setBatchResponse(result);
        setLastEvalMs(elapsed);
        setLastCheckedLines(result.summary.total_lines);
        setBatchError(null);
        setPage(1);
      } catch (error) {
        setBatchResponse(null);
        setLastEvalMs(null);
        setLastCheckedLines(null);
        setBatchError(
          error instanceof BatchLimitError
            ? error.message
            : 'Unable to process this batch. Please review your input and try again.',
        );
      }
    },
    [],
  );

  // Debounced auto-validation for batches <= 1,000 non-empty lines
  useEffect(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    if (skipNextDebounceRef.current) {
      skipNextDebounceRef.current = false;
      return;
    }

    if (nonEmptyLineCount === 0) {
      setBatchResponse(null);
      setLastEvalMs(null);
      setLastCheckedLines(null);
      setBatchError(null);
      setPage(1);
      return;
    }

    if (nonEmptyLineCount > AUTO_VALIDATE_LINE_LIMIT) {
      return;
    }

    debounceTimerRef.current = setTimeout(() => {
      runEvaluation(inputText, parseMode, strictListingMode);
    }, AUTO_VALIDATE_DEBOUNCE_MS);

    return () => {
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [inputText, parseMode, strictListingMode, nonEmptyLineCount, runEvaluation]);

  const handleExplicitCheck = useCallback(
    (overrideText?: string) => {
      const targetText = overrideText ?? inputText;
      if (overrideText !== undefined) {
        skipNextDebounceRef.current = true;
      }
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      runEvaluation(targetText, parseMode, strictListingMode);
    },
    [inputText, parseMode, strictListingMode, runEvaluation],
  );

  const handleClear = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setInputText('');
    setBatchResponse(null);
    setLastEvalMs(null);
    setLastCheckedLines(null);
    setBatchError(null);
    setActiveFilter('all');
    setSearchQuery('');
    setPage(1);
  }, []);

  const handleOpenFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileLoaded = useCallback(
    (fileName: string, lineCount: number) => {
      showToast(
        `Loaded ${lineCount.toLocaleString('en-US')} ${lineCount === 1 ? 'line' : 'lines'} from ${fileName}`,
      );
    },
    [showToast],
  );

  const indexedResults = useMemo<IndexedCheckItem[]>(() => {
    if (!batchResponse) {
      return [];
    }
    return batchResponse.results.map((item, idx) => ({
      rowKey: `${item.line_number}:${item.original_input}:${idx}`,
      item,
    }));
  }, [batchResponse]);

  const filteredItems = useMemo<IndexedCheckItem[]>(() => {
    const query = searchQuery.trim().toLowerCase();

    return indexedResults.filter(({ item }) => {
      switch (activeFilter) {
        case 'valid_cin':
          if (!(item.validation_state === 'VALID_UNVERIFIED' && item.entity_type === 'COMPANY')) {
            return false;
          }
          break;
        case 'valid_llpin':
          if (!(item.validation_state === 'VALID_UNVERIFIED' && item.entity_type === 'LLP')) {
            return false;
          }
          break;
        case 'warnings':
          if (!(item.validation_state === 'VALID_UNVERIFIED' && item.warnings.length > 0)) {
            return false;
          }
          break;
        case 'ambiguous':
          if (item.parse_status !== 'AMBIGUOUS') {
            return false;
          }
          break;
        case 'invalid':
          if (item.validation_state !== 'INVALID') {
            return false;
          }
          break;
        case 'duplicates':
          if (!item.is_duplicate) {
            return false;
          }
          break;
        case 'all':
        default:
          break;
      }

      if (!query) {
        return true;
      }

      const raw = item.original_input.toLowerCase();
      const norm = item.normalised_id?.toLowerCase() ?? '';
      const stateName = item.cin_details?.state_name.toLowerCase() ?? '';
      const stateCode = item.cin_details?.state_code.toLowerCase() ?? '';
      const companyType = item.cin_details?.company_type_name.toLowerCase() ?? '';
      const companyTypeCode = item.cin_details?.company_type_code.toLowerCase() ?? '';

      return (
        raw.includes(query) ||
        norm.includes(query) ||
        stateName.includes(query) ||
        stateCode.includes(query) ||
        companyType.includes(query) ||
        companyTypeCode.includes(query)
      );
    });
  }, [indexedResults, activeFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const pagedItems = useMemo(() => {
    const startIdx = (safePage - 1) * pageSize;
    return filteredItems.slice(startIdx, startIdx + pageSize);
  }, [filteredItems, safePage, pageSize]);

  const handleFilterChange = useCallback((filter: ResultFilterKey) => {
    setActiveFilter(filter);
    setPage(1);
  }, []);

  const handleSearchChange = useCallback((query: string) => {
    setSearchQuery(query);
    setPage(1);
  }, []);

  const handlePageSizeChange = useCallback((nextSize: number) => {
    setPageSize(nextSize);
    setPage(1);
  }, []);

  const handleExportCsv = useCallback(() => {
    const count = filteredItems.length;
    downloadCsv(
      filteredItems.map((entry) => entry.item),
      'filesure-cin-check-results.csv',
    );
    showToast(`Exported ${count.toLocaleString('en-US')} ${count === 1 ? 'row' : 'rows'} to CSV`);
  }, [filteredItems, showToast]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-slate-900">
      {/* Slim Sticky Header */}
      <header className="sticky top-0 z-20 h-14 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1E3A8A] text-[11px] font-bold tracking-tight text-white shadow-xs"
              aria-hidden="true"
            >
              FS
            </div>
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="text-sm font-semibold tracking-tight text-slate-900">
                FileSure
              </span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="truncate text-sm text-slate-500">CIN &amp; LLPIN Checker</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Compact Intro */}
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Validate &amp; Decode Indian CINs and LLPINs
          </h1>
          <p className="text-sm text-slate-500">
            Paste a single ID or thousands of lines to verify format, RoC codes, and statutory rules instantly.
          </p>
        </div>

        {/* Input Panel */}
        <InputPanel
          value={inputText}
          nonEmptyLineCount={nonEmptyLineCount}
          parseMode={parseMode}
          strictListingMode={strictListingMode}
          lastEvalMs={lastEvalMs}
          lastCheckedLines={lastCheckedLines}
          batchError={batchError}
          fileInputRef={fileInputRef}
          onChange={setInputText}
          onCheck={handleExplicitCheck}
          onClear={handleClear}
          onParseModeChange={setParseMode}
          onStrictListingModeChange={setStrictListingMode}
          onFileLoaded={handleFileLoaded}
        />

        {/* Empty State or Unified Results Card */}
        {batchResponse === null ? (
          <EmptyState onUploadClick={handleOpenFilePicker} />
        ) : (
          <section
            aria-label="Validation Results"
            className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <SummaryStrip
              summary={batchResponse.summary}
              activeFilter={activeFilter}
              searchQuery={searchQuery}
              filteredCount={filteredItems.length}
              onFilterChange={handleFilterChange}
              onSearchChange={handleSearchChange}
              onExportCsv={handleExportCsv}
            />

            <ResultsTable items={pagedItems} onCopy={handleCopy} />

            <ResultCardList items={pagedItems} onCopy={handleCopy} />

            <PaginationBar
              totalFiltered={filteredItems.length}
              page={safePage}
              pageSize={pageSize}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={handlePageSizeChange}
            />
          </section>
        )}
      </main>

      {/* Subtle Footer */}
      <footer className="mx-auto w-full max-w-6xl px-4 py-6 text-center text-xs leading-relaxed text-slate-400 sm:px-6">
        Validates CIN and LLPIN format, RoC jurisdictions (incl. Feb 2026 RoCs), and statutory rules locally in your browser.
      </footer>

      {/* Non-blocking Bottom-Right Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed right-4 bottom-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-white shadow-lg sm:right-6 sm:bottom-6"
        >
          <Check
            className="h-3.5 w-3.5 shrink-0 text-emerald-400"
            strokeWidth={2.25}
            aria-hidden="true"
          />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default App;
