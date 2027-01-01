import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Settings } from 'lucide-react';

import { CinExplorer } from './components/CinExplorer';
import { InputPanel } from './components/InputPanel';
import { LoadingDialog } from './components/LoadingDialog';
import { Pagination } from './components/Pagination';
import { ResultCardList } from './components/ResultCardList';
import { ResultsTable, type IndexedCheckItem } from './components/ResultsTable';
import { SettingsDialog } from './components/SettingsDialog';
import { SummaryStrip, type ResultFilterKey } from './components/SummaryStrip';
import { BatchLimitError } from './engine/preprocessor';
import { checkBatch } from './engine/validator';
import type { CheckBatchResponse, ListingStatusLabel, ParseMode } from './types/checker';
import { downloadCsv } from './utils/exportCsv';
import { clampPage, getTotalPages } from './utils/pagination';
import type { FileExtractionResult } from './utils/spreadsheet';

const TOAST_DURATION_MS = 2_400;
const VALIDATION_DIALOG_DELAY_MS = 320;

const STRICT_RECOVERABLE_ERROR_CODES: ReadonlySet<string> = new Set([
  'INTERNAL_WHITESPACE_REJECTED',
  'UNICODE_INVISIBLE_REJECTED',
  'INVALID_CHARACTERS',
  'UNEXPECTED_EXTRA_TOKENS',
]);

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
  const [pastedText, setPastedText] = useState('');
  const [loadedFile, setLoadedFile] = useState<FileExtractionResult | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [parseMode, setParseMode] = useState<ParseMode>('strict');
  const [strictListingMode, setStrictListingMode] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [batchResponse, setBatchResponse] = useState<CheckBatchResponse | null>(null);
  const [lastEvalMs, setLastEvalMs] = useState<number | null>(null);
  const [lastCheckedLines, setLastCheckedLines] = useState<number | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [validatingCount, setValidatingCount] = useState(0);
  const [lastValidatedKey, setLastValidatedKey] = useState<string | null>(null);

  const [activeFilter, setActiveFilter] = useState<ResultFilterKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [listingFilter, setListingFilter] = useState<'' | ListingStatusLabel>('');
  const [companyTypeFilter, setCompanyTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const validateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      if (validateTimerRef.current !== null) {
        clearTimeout(validateTimerRef.current);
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

  // Separate file source and paste source cleanly
  const activeText = loadedFile ? loadedFile.text : pastedText;
  const pastedLineCount = useMemo(() => countNonEmptyLines(pastedText), [pastedText]);
  const activeLineCount = loadedFile ? loadedFile.lineCount : pastedLineCount;

  const currentKey = useMemo(
    () => `${loadedFile ? `file:${loadedFile.fileName}:` : 'paste:'}${activeText}\0${parseMode}\0${strictListingMode}`,
    [loadedFile, activeText, parseMode, strictListingMode],
  );

  const hasStaleResults =
    batchResponse !== null && lastValidatedKey !== null && currentKey !== lastValidatedKey;

  const runValidation = useCallback(
    (text: string, sourceKey: string, mode: ParseMode, strictListing: boolean) => {
      if (validateTimerRef.current !== null) {
        clearTimeout(validateTimerRef.current);
        validateTimerRef.current = null;
      }

      const lineCount = countNonEmptyLines(text);
      if (lineCount === 0) {
        setBatchResponse(null);
        setLastEvalMs(null);
        setLastCheckedLines(null);
        setBatchError(null);
        setLastValidatedKey(null);
        setIsValidating(false);
        setValidatingCount(0);
        setPage(1);
        return;
      }

      setBatchError(null);
      setValidatingCount(lineCount);
      setIsValidating(true);

      // Yield briefly so the loading dialog is clearly visible before running synchronous validation
      validateTimerRef.current = setTimeout(() => {
        validateTimerRef.current = null;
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
          setLastValidatedKey(sourceKey);
          setActiveFilter('all');
          setSearchQuery('');
          setStateFilter('');
          setListingFilter('');
          setCompanyTypeFilter('');
          setPage(1);
        } catch (error) {
          setBatchResponse(null);
          setLastEvalMs(null);
          setLastCheckedLines(null);
          setLastValidatedKey(null);
          setBatchError(
            error instanceof BatchLimitError
              ? error.message
              : 'Unable to process this batch. Please review your input and try again.',
          );
        } finally {
          setIsValidating(false);
        }
      }, VALIDATION_DIALOG_DELAY_MS);
    },
    [],
  );

  const handleExplicitCheck = useCallback(() => {
    runValidation(activeText, currentKey, parseMode, strictListingMode);
  }, [activeText, currentKey, parseMode, strictListingMode, runValidation]);

  const handleCheckConservatively = useCallback(() => {
    const nextKey = `${loadedFile ? `file:${loadedFile.fileName}:` : 'paste:'}${activeText}\0conservative\0${strictListingMode}`;
    setParseMode('conservative');
    runValidation(activeText, nextKey, 'conservative', strictListingMode);
  }, [loadedFile, activeText, strictListingMode, runValidation]);

  // Reset pagination whenever source, parse mode, strict listing rule, or filter changes
  useEffect(() => {
    setPage(1);
  }, [
    activeText,
    loadedFile,
    parseMode,
    strictListingMode,
    activeFilter,
    searchQuery,
    stateFilter,
    listingFilter,
    companyTypeFilter,
  ]);

  const handlePastedChange = useCallback((next: string) => {
    setUploadError(null);
    if (next.length === 0) {
      setBatchResponse(null);
      setLastEvalMs(null);
      setLastCheckedLines(null);
      setBatchError(null);
      setLastValidatedKey(null);
    }
    setPastedText(next);
  }, []);

  const resetAllFilters = useCallback(() => {
    setActiveFilter('all');
    setSearchQuery('');
    setStateFilter('');
    setListingFilter('');
    setCompanyTypeFilter('');
    setPage(1);
  }, []);

  const handleClearFile = useCallback(() => {
    if (validateTimerRef.current !== null) {
      clearTimeout(validateTimerRef.current);
      validateTimerRef.current = null;
    }
    setLoadedFile(null);
    setUploadError(null);
    setBatchResponse(null);
    setLastEvalMs(null);
    setLastCheckedLines(null);
    setBatchError(null);
    setLastValidatedKey(null);
    setIsValidating(false);
    resetAllFilters();
  }, [resetAllFilters]);

  const handleClearAll = useCallback(() => {
    if (validateTimerRef.current !== null) {
      clearTimeout(validateTimerRef.current);
      validateTimerRef.current = null;
    }
    setPastedText('');
    setLoadedFile(null);
    setUploadError(null);
    setBatchResponse(null);
    setLastEvalMs(null);
    setLastCheckedLines(null);
    setBatchError(null);
    setLastValidatedKey(null);
    setIsValidating(false);
    resetAllFilters();
  }, [resetAllFilters]);

  const handleFileExtracted = useCallback(
    (result: FileExtractionResult) => {
      if (validateTimerRef.current !== null) {
        clearTimeout(validateTimerRef.current);
        validateTimerRef.current = null;
      }
      setUploadError(null);
      setLoadedFile(result);
      setBatchResponse(null);
      setLastEvalMs(null);
      setLastCheckedLines(null);
      setBatchError(null);
      setLastValidatedKey(null);
      setIsValidating(false);
      resetAllFilters();
      showToast(
        `Loaded ${result.lineCount.toLocaleString('en-US')} ${result.lineCount === 1 ? 'entry' : 'entries'} from ${result.fileName} — click Validate identifiers.`,
      );
    },
    [resetAllFilters, showToast],
  );

  // Count invalid items from a Strict run that Conservative mode may help clean up or clarify
  const strictRecoverableCount = useMemo(() => {
    if (!batchResponse || batchResponse.parse_mode !== 'strict') {
      return 0;
    }
    let count = 0;
    for (let i = 0; i < batchResponse.results.length; i += 1) {
      const item = batchResponse.results[i];
      if (item.validation_state !== 'INVALID') {
        continue;
      }
      if (item.errors.some((err) => STRICT_RECOVERABLE_ERROR_CODES.has(err.code))) {
        count += 1;
      }
    }
    return count;
  }, [batchResponse]);

  const indexedResults = useMemo<IndexedCheckItem[]>(() => {
    if (!batchResponse) {
      return [];
    }
    const lineToDisplay = new Map<number, number>();
    batchResponse.results.forEach((item, idx) => {
      lineToDisplay.set(item.line_number, idx + 1);
    });
    return batchResponse.results.map((item, idx) => ({
      rowKey: `${item.line_number}:${item.original_input}:${idx}`,
      displayNumber: idx + 1,
      displayFirstSeen:
        item.first_seen_line !== null
          ? (lineToDisplay.get(item.first_seen_line) ?? item.first_seen_line)
          : null,
      item,
    }));
  }, [batchResponse]);

  const stateOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const { item } of indexedResults) {
      if (item.cin_details) {
        const { state_code, state_name } = item.cin_details;
        if (!map.has(state_code)) {
          map.set(state_code, `${state_name} (${state_code})`);
        }
      }
    }
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [indexedResults]);

  const companyTypeOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const { item } of indexedResults) {
      if (item.cin_details) {
        const { company_type_code, company_type_name } = item.cin_details;
        if (!map.has(company_type_code)) {
          map.set(company_type_code, `${company_type_name} (${company_type_code})`);
        }
      }
    }
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [indexedResults]);

  const filteredItems = useMemo<IndexedCheckItem[]>(() => {
    const query = searchQuery.trim().toLowerCase();

    return indexedResults.filter(({ item }) => {
      switch (activeFilter) {
        case 'valid':
          if (item.validation_state !== 'VALID_UNVERIFIED') return false;
          break;
        case 'invalid':
          if (item.validation_state !== 'INVALID') return false;
          break;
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
          if (item.parse_status !== 'AMBIGUOUS') return false;
          break;
        case 'duplicates':
          if (!item.is_duplicate) return false;
          break;
        case 'all':
        default:
          break;
      }

      if (stateFilter && item.cin_details?.state_code !== stateFilter) {
        return false;
      }
      if (listingFilter && item.cin_details?.listing_status !== listingFilter) {
        return false;
      }
      if (companyTypeFilter && item.cin_details?.company_type_code !== companyTypeFilter) {
        return false;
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
  }, [indexedResults, activeFilter, searchQuery, stateFilter, listingFilter, companyTypeFilter]);

  const totalPages = getTotalPages(filteredItems.length, pageSize);
  const safePage = clampPage(page, totalPages);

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

  const isNonDefaultSettings = parseMode === 'conservative' || !strictListingMode;

  return (
    <div className="flex min-h-screen flex-col bg-page text-ink">
      {/* Header */}
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold tracking-tight text-white"
              aria-hidden="true"
            >
              FS
            </div>
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="text-base font-bold tracking-tight text-ink">FileSure</span>
              <span className="hidden text-border sm:inline" aria-hidden="true">
                /
              </span>
              <span className="hidden truncate text-sm font-medium text-muted sm:inline">
                CIN &amp; LLPIN Validator
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-ink transition-colors hover:border-primary hover:bg-page sm:px-3.5"
          >
            <Settings className="h-4 w-4 shrink-0 text-primary" strokeWidth={2} aria-hidden="true" />
            <span>Settings</span>
            <span
              className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold leading-none ${
                isNonDefaultSettings
                  ? 'border-warning-fg/30 bg-warning-bg text-warning-fg'
                  : 'border-border bg-page text-muted'
              }`}
            >
              {parseMode === 'strict' ? 'Strict' : 'Conservative'}
            </span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-5 sm:space-y-6 sm:px-6 sm:py-8">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            Bulk CIN &amp; LLPIN Validator
          </h1>
          <p className="text-sm text-muted">
            Paste identifiers or upload a spreadsheet to check format, RoC codes, and listing rules.{' '}
            {parseMode === 'strict' ? (
              <>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="cursor-pointer font-medium text-primary underline underline-offset-2 hover:text-primary-hover"
                >
                  Switch to Conservative
                </button>{' '}
                in Settings for entries with spaces, labels, or dashes.
              </>
            ) : (
              <>
                Conservative checking is active for spaced or labelled entries.{' '}
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="cursor-pointer font-medium text-primary underline underline-offset-2 hover:text-primary-hover"
                >
                  Open Settings
                </button>{' '}
                to switch back to Strict.
              </>
            )}
          </p>
        </div>

        {/* Paste box + File drop side by side on desktop, stacked on mobile */}
        <InputPanel
          pastedText={pastedText}
          pastedLineCount={pastedLineCount}
          activeLineCount={activeLineCount}
          isValidating={isValidating}
          hasStaleResults={hasStaleResults}
          lastEvalMs={lastEvalMs}
          lastCheckedLines={lastCheckedLines}
          batchError={batchError}
          loadedFile={loadedFile}
          uploadError={uploadError}
          fileInputRef={fileInputRef}
          onPastedChange={handlePastedChange}
          onCheck={handleExplicitCheck}
          onClear={handleClearAll}
          onUploadError={setUploadError}
          onFileExtracted={handleFileExtracted}
          onClearFile={handleClearFile}
        />

        {/* Interactive 6-part CIN Explorer (empty slots until user enters a CIN or uploads a file) */}
        <CinExplorer inputText={activeText} />

        {/* Results */}
        {batchResponse !== null && (
          <section
            aria-label="Validation results"
            className="overflow-hidden rounded-xl border border-border bg-surface"
          >
            {/* Contextual prompt to try Conservative checking when Strict flags spacing/labels/dashes */}
            {strictRecoverableCount > 0 && (
              <div
                role="status"
                className="flex flex-col gap-3 border-b border-warning-fg/25 bg-warning-bg px-4 py-3.5 text-warning-fg sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex items-start gap-2.5 text-xs leading-relaxed sm:text-sm">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <p className="min-w-0">
                    <strong className="font-semibold">
                      {strictRecoverableCount.toLocaleString('en-US')}{' '}
                      {strictRecoverableCount === 1 ? 'entry' : 'entries'}
                    </strong>{' '}
                    failed strict checks because of spaces, labels, dashes, or hidden characters. You can check{' '}
                    {strictRecoverableCount === 1 ? 'it' : 'them'} conservatively instead.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCheckConservatively}
                  className="inline-flex min-h-[44px] w-full shrink-0 cursor-pointer items-center justify-center rounded-lg border border-warning-fg/40 bg-surface px-4 text-xs font-semibold text-warning-fg transition-colors hover:border-warning-fg sm:w-auto sm:text-sm"
                >
                  Check conservatively
                </button>
              </div>
            )}

            <SummaryStrip
              summary={batchResponse.summary}
              activeFilter={activeFilter}
              searchQuery={searchQuery}
              stateFilter={stateFilter}
              listingFilter={listingFilter}
              companyTypeFilter={companyTypeFilter}
              stateOptions={stateOptions}
              companyTypeOptions={companyTypeOptions}
              filteredCount={filteredItems.length}
              onFilterChange={handleFilterChange}
              onSearchChange={handleSearchChange}
              onStateFilterChange={(code) => {
                setStateFilter(code);
                setPage(1);
              }}
              onListingFilterChange={(status) => {
                setListingFilter(status);
                setPage(1);
              }}
              onCompanyTypeFilterChange={(code) => {
                setCompanyTypeFilter(code);
                setPage(1);
              }}
              onResetFilters={resetAllFilters}
              onExportCsv={handleExportCsv}
            />

            <ResultsTable items={pagedItems} onCopy={handleCopy} />

            <ResultCardList items={pagedItems} onCopy={handleCopy} />

            <Pagination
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

      {/* Centered Loading Dialog */}
      <LoadingDialog open={isValidating} count={validatingCount} />

      {/* Settings Dialog */}
      <SettingsDialog
        open={settingsOpen}
        parseMode={parseMode}
        strictListingMode={strictListingMode}
        onClose={() => setSettingsOpen(false)}
        onParseModeChange={setParseMode}
        onStrictListingModeChange={setStrictListingMode}
      />

      {/* Toast notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed right-4 bottom-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-lg border border-ink bg-ink px-4 py-3 text-xs font-medium text-white sm:right-6 sm:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-selected" strokeWidth={2} aria-hidden="true" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default App;
