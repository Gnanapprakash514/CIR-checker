import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type RefObject,
} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Loader2,
  Upload,
  X,
} from 'lucide-react';

import {
  extractIdsFromFile,
  FileUploadError,
  type FileExtractionResult,
} from '../utils/spreadsheet';

export interface FileDropProps {
  fileInputRef?: RefObject<HTMLInputElement | null>;
  loadedFile: FileExtractionResult | null;
  error: string | null;
  onError: (message: string | null) => void;
  onFileExtracted: (result: FileExtractionResult) => void;
  onClearFile: () => void;
}

export function FileDrop({
  fileInputRef: externalFileInputRef,
  loadedFile,
  error,
  onError,
  onFileExtracted,
  onClearFile,
}: FileDropProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isReading, setIsReading] = useState(false);

  const internalInputRef = useRef<HTMLInputElement | null>(null);
  const activeInputRef = externalFileInputRef ?? internalInputRef;
  const dragDepthRef = useRef(0);

  const handleFile = async (file: File) => {
    onError(null);
    setIsReading(true);

    try {
      const result = await extractIdsFromFile(file);
      onFileExtracted(result);
    } catch (err) {
      if (err instanceof FileUploadError) {
        onError(err.message);
      } else {
        onError(`Unable to read "${file.name}". Please check the file and try again.`);
      }
    } finally {
      setIsReading(false);
    }
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      void handleFile(file);
    }
  };

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);

    const file = event.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const isSpreadsheet =
    loadedFile?.extension === '.xls' ||
    loadedFile?.extension === '.xlsx' ||
    loadedFile?.extension === '.csv';

  const getMatchDescription = (file: FileExtractionResult): string | null => {
    if (file.extension === '.txt') {
      return null;
    }
    const parts: string[] = [];
    if (file.sheetName) {
      parts.push(`Sheet "${file.sheetName}"`);
    }
    if (file.columnMatchedBy === 'header' && file.columnName) {
      parts.push(`column "${file.columnName}"`);
    } else if (file.columnMatchedBy === 'content') {
      parts.push('column detected from cell values');
    } else if (file.columnMatchedBy === 'cells') {
      parts.push('matching cells across columns');
    } else if (file.columnMatchedBy === 'single-column') {
      parts.push('single column (no header)');
    } else if (file.columnMatchedBy === 'all-cells') {
      parts.push('no header · all non-empty cells');
    }
    return parts.length > 0 ? parts.join(' · ') : null;
  };

  return (
    <div className="flex h-full flex-col rounded-xl border border-border bg-surface p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-ink">Upload a file</span>
        <span className="text-xs font-medium text-muted">Max 5 MB</span>
      </div>

      <input
        ref={activeInputRef}
        id="file-upload-input"
        type="file"
        accept=".txt,.csv,.xls,.xlsx,text/plain,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Upload .txt, .csv, .xls, or .xlsx file"
      />

      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex min-h-[168px] flex-1 flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-5 text-center transition-colors ${
          isDragging
            ? 'border-primary bg-page'
            : 'border-border bg-page/60 hover:border-primary/60'
        }`}
      >
        {isReading ? (
          <div className="flex flex-col items-center gap-2 text-ink" role="status" aria-live="polite">
            <Loader2 className="h-6 w-6 animate-spin text-primary" strokeWidth={2} aria-hidden="true" />
            <p className="text-sm font-medium">Reading file…</p>
          </div>
        ) : loadedFile ? (
          <div className="flex w-full max-w-sm flex-col items-center gap-3">
            <div className="flex w-full items-center gap-2.5 rounded-lg border border-valid-fg/25 bg-valid-bg px-3 py-2.5 text-left text-valid-fg">
              {isSpreadsheet ? (
                <FileSpreadsheet className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <FileText className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold" title={loadedFile.fileName}>
                  {loadedFile.fileName}
                </p>
                <p className="flex items-center gap-1 text-xs">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span className="font-mono-tabular">
                    Loaded {loadedFile.lineCount.toLocaleString('en-US')}{' '}
                    {loadedFile.lineCount === 1 ? 'entry' : 'entries'}
                  </span>
                </p>
                {getMatchDescription(loadedFile) && (
                  <p className="mt-0.5 truncate text-[11px] opacity-90">
                    {getMatchDescription(loadedFile)}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClearFile}
                aria-label={`Remove ${loadedFile.fileName}`}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-md text-valid-fg transition-colors hover:bg-surface/70"
              >
                <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => activeInputRef.current?.click()}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-medium text-primary transition-colors hover:border-primary hover:bg-page"
            >
              <Upload className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Choose another file
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-primary">
              <Upload className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </div>

            <div className="space-y-1">
              <p className="text-sm font-medium text-ink">
                {isDragging ? 'Drop your file to read it' : 'Drag and drop a file here'}
              </p>
              <p className="text-xs text-muted">
                Supports <span className="font-mono font-medium text-ink">.txt</span>,{' '}
                <span className="font-mono font-medium text-ink">.csv</span>,{' '}
                <span className="font-mono font-medium text-ink">.xls</span>, and{' '}
                <span className="font-mono font-medium text-ink">.xlsx</span>.
              </p>
            </div>

            <button
              type="button"
              onClick={() => activeInputRef.current?.click()}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover"
            >
              <Upload className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Browse files
            </button>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-lg border border-invalid-fg/25 bg-invalid-bg px-3 py-2.5 text-xs font-medium text-invalid-fg"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span className="min-w-0 break-words">
            <strong className="font-semibold">File error:</strong> {error}
          </span>
        </div>
      )}

      <p className="mt-2.5 text-xs text-muted">
        For spreadsheets, the CIN/LLPIN column is found by header name or matching values.
      </p>
    </div>
  );
}
