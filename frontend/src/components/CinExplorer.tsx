import { useId, useMemo, useState } from 'react';
import { Info } from 'lucide-react';

import { COMPANY_TYPES } from '../data/companyTypes';
import { STATE_ROC_CODES } from '../data/stateRocCodes';

export type CinPartKey =
  | 'listing'
  | 'industry'
  | 'state'
  | 'year'
  | 'companyType'
  | 'registration';

interface CinPartMeta {
  key: CinPartKey;
  label: string;
  lengthLabel: string;
  start: number;
  end: number;
  baseExplanation: string;
}

const CIN_PARTS: ReadonlyArray<CinPartMeta> = [
  {
    key: 'listing',
    label: 'Listing status',
    lengthLabel: '1 char',
    start: 0,
    end: 1,
    baseExplanation:
      'Shows whether the company is listed on a stock exchange (L) or unlisted (U).',
  },
  {
    key: 'industry',
    label: 'Industry code',
    lengthLabel: '5 digits',
    start: 1,
    end: 6,
    baseExplanation:
      'Five-digit NIC code describing the company’s main business activity. The first two digits (01–99) identify the industry division.',
  },
  {
    key: 'state',
    label: 'State',
    lengthLabel: '2 chars',
    start: 6,
    end: 8,
    baseExplanation:
      'Two-letter State, Union Territory, or sub-state Registrar of Companies (RoC) code where the company is registered.',
  },
  {
    key: 'year',
    label: 'Year',
    lengthLabel: '4 digits',
    start: 8,
    end: 12,
    baseExplanation:
      'Four-digit year in which the company was incorporated (from 1850 up to the current year).',
  },
  {
    key: 'companyType',
    label: 'Company type',
    lengthLabel: '3 chars',
    start: 12,
    end: 15,
    baseExplanation:
      'Three-letter legal structure code, such as private limited, public limited, one person, or government company.',
  },
  {
    key: 'registration',
    label: 'Registration number',
    lengthLabel: '6 digits',
    start: 15,
    end: 21,
    baseExplanation:
      'Six-digit sequential registration number issued by the Registrar of Companies. Cannot be all zeros.',
  },
];

const PREFIX_LABEL_RE = /^(?:CIN|LLPIN)(?:\s*:\s*|\s+-\s*)/i;
const LLPIN_SHAPE_RE = /^[A-Z]{3}-?[0-9]{4}$/;

/**
 * Pick the first CIN-like candidate from the user's input for live slot preview.
 * Returns null when the input is empty or only contains LLPINs.
 */
export function extractPreviewCin(rawText: string): string | null {
  if (!rawText) {
    return null;
  }

  const lines = rawText.split(/\r\n|\r|\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      continue;
    }

    const withoutLabel = trimmed.replace(PREFIX_LABEL_RE, '').trim();
    const compact = withoutLabel.replace(/\s+/g, '').toUpperCase();
    if (!compact) {
      continue;
    }

    // Skip LLPIN-shaped lines so slots only fill from CIN input
    if (compact.includes('-') || LLPIN_SHAPE_RE.test(compact)) {
      continue;
    }

    return compact.slice(0, 21);
  }

  return null;
}

function describePartValue(part: CinPartMeta, value: string): string | null {
  if (!value) {
    return null;
  }

  switch (part.key) {
    case 'listing': {
      if (value === 'L') return 'L means this company is marked as Listed on a stock exchange.';
      if (value === 'U') return 'U means this company is marked as Unlisted.';
      return `"${value}" is not recognised. Expected L (Listed) or U (Unlisted).`;
    }
    case 'industry': {
      if (value.length < 5) {
        return `Entered "${value}" (${value.length} of 5 digits). Enter all 5 digits of the NIC industry code.`;
      }
      if (!/^[0-9]{5}$/.test(value)) {
        return `"${value}" must contain digits only (0–9).`;
      }
      if (value === '00000' || value.startsWith('00')) {
        return `"${value}" has division 00, which is not a valid NIC industry division.`;
      }
      return `NIC industry code ${value} (division ${value.slice(0, 2)}).`;
    }
    case 'state': {
      if (value.length < 2) {
        return `Entered "${value}" (${value.length} of 2 characters).`;
      }
      const entry = STATE_ROC_CODES[value];
      if (!entry) {
        return `"${value}" is not a recognised State or RoC code.`;
      }
      const rocList = entry.rocNames.join(', ');
      return `${value} stands for ${entry.stateName} (${rocList}).`;
    }
    case 'year': {
      if (value.length < 4) {
        return `Entered "${value}" (${value.length} of 4 digits).`;
      }
      if (!/^[0-9]{4}$/.test(value)) {
        return `"${value}" must be a 4-digit year.`;
      }
      const year = Number(value);
      const currentYear = new Date().getFullYear();
      if (year < 1850 || year > currentYear) {
        return `Year ${year} is outside the valid incorporation range (1850–${currentYear}).`;
      }
      return `Incorporated in ${year}.`;
    }
    case 'companyType': {
      if (value.length < 3) {
        return `Entered "${value}" (${value.length} of 3 characters).`;
      }
      const entry = COMPANY_TYPES[value];
      if (!entry) {
        return `"${value}" is not a recognised company type code.`;
      }
      return `${value} stands for ${entry.label}.`;
    }
    case 'registration': {
      if (value.length < 6) {
        return `Entered "${value}" (${value.length} of 6 digits).`;
      }
      if (!/^[0-9]{6}$/.test(value)) {
        return `"${value}" must contain 6 digits (0–9).`;
      }
      if (value === '000000') {
        return 'Registration number 000000 is not valid.';
      }
      return `Sequential RoC registration number ${value}.`;
    }
  }
}

export interface CinExplorerProps {
  inputText: string;
}

export function CinExplorer({ inputText }: CinExplorerProps) {
  const [selectedKey, setSelectedKey] = useState<CinPartKey>('listing');
  const explanationId = useId();

  const previewCin = useMemo(() => extractPreviewCin(inputText), [inputText]);

  const activePart = useMemo(
    () => CIN_PARTS.find((part) => part.key === selectedKey) ?? CIN_PARTS[0],
    [selectedKey],
  );

  const activeValue = previewCin ? previewCin.slice(activePart.start, activePart.end) : '';
  const valueExplanation = describePartValue(activePart, activeValue);

  return (
    <section
      aria-label="CIN structure breakdown"
      className="rounded-xl border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 className="text-sm font-semibold text-ink">CIN parts (21 characters)</h2>
        <p className="text-xs text-muted">
          {previewCin
            ? 'Showing live values from your first CIN line. Select a part to learn more.'
            : 'Slots fill in automatically when you type or paste a CIN. Select any part to learn more.'}
        </p>
      </div>

      {/* 6 labelled interactive parts */}
      <div
        className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6"
        role="group"
        aria-label="Six parts of a CIN"
      >
        {CIN_PARTS.map((part) => {
          const isSelected = part.key === selectedKey;
          const partValue = previewCin ? previewCin.slice(part.start, part.end) : '';
          const isFilled = partValue.length > 0;

          return (
            <button
              key={part.key}
              type="button"
              onClick={() => setSelectedKey(part.key)}
              onFocus={() => setSelectedKey(part.key)}
              aria-pressed={isSelected}
              aria-describedby={isSelected ? explanationId : undefined}
              className={`flex min-h-[76px] w-full cursor-pointer flex-col items-start justify-between rounded-lg border px-3 py-2.5 text-left transition-colors ${
                isSelected
                  ? 'border-ink/40 bg-selected text-ink'
                  : 'border-border bg-page text-ink hover:border-primary/60'
              }`}
            >
              <span
                className={`text-[11px] font-semibold leading-tight ${
                  isSelected ? 'text-ink' : 'text-muted'
                }`}
              >
                {part.label}
              </span>

              <span
                className={`font-mono-tabular mt-1.5 flex w-full items-center justify-between gap-1 text-base font-semibold tracking-wider ${
                  isFilled ? 'text-ink' : isSelected ? 'text-ink/70' : 'text-muted/60'
                }`}
              >
                <span className="truncate">{isFilled ? partValue : '—'}</span>
              </span>

              <span
                className={`mt-1 text-[10px] font-medium ${
                  isSelected ? 'text-ink/80' : 'text-muted'
                }`}
              >
                {part.lengthLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Plain-word explanation box */}
      <div
        id={explanationId}
        role="status"
        aria-live="polite"
        className="mt-3 flex items-start gap-2.5 rounded-lg border border-border bg-page px-3.5 py-3 text-sm text-ink"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2} aria-hidden="true" />
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            {activePart.label} ({activePart.lengthLabel})
          </p>
          <p className="text-xs leading-relaxed text-ink sm:text-sm">
            {valueExplanation ?? activePart.baseExplanation}
          </p>
          {valueExplanation && (
            <p className="text-xs leading-relaxed text-muted">{activePart.baseExplanation}</p>
          )}
        </div>
      </div>
    </section>
  );
}
