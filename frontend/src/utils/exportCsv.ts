import type { CheckItemResult } from '../types/checker';

export const CSV_HEADERS = [
  'Line',
  'Original Input',
  'Normalised ID',
  'Entity Type',
  'Validation State',
  'Parse Status',
  'Duplicate',
  'Listing Status',
  'Industry Code',
  'State',
  'Year of Incorporation',
  'Company Type',
  'Registration Number',
  'Warnings',
  'Errors',
] as const;

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;
const NEEDS_QUOTING_RE = /[",\n\r]/;

/**
 * Neutralize spreadsheet formula injection and apply RFC 4180 CSV escaping.
 */
export function sanitizeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }

  let text = String(value);
  const trimmedStart = text.trimStart();

  if (FORMULA_PREFIX_RE.test(text) || FORMULA_PREFIX_RE.test(trimmedStart)) {
    text = `'${text}`;
  }

  if (NEEDS_QUOTING_RE.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

export function buildCsv(results: readonly CheckItemResult[]): string {
  const lines: string[] = [CSV_HEADERS.map((h) => sanitizeCsvCell(h)).join(',')];

  for (const item of results) {
    const cin = item.entity_type === 'COMPANY' ? item.cin_details : null;
    const warningsText = item.warnings.map((w) => `[${w.code}] ${w.message}`).join(' | ');
    const errorsText = item.errors.map((e) => `[${e.code}] ${e.message}`).join(' | ');
    const duplicateText = item.is_duplicate
      ? item.first_seen_line !== null
        ? `Yes (line ${item.first_seen_line})`
        : 'Yes'
      : 'No';

    const row: Array<string | number | boolean | null | undefined> = [
      item.line_number,
      item.original_input,
      item.normalised_id ?? '',
      item.entity_type ?? '',
      item.validation_state,
      item.parse_status,
      duplicateText,
      cin ? cin.listing_status : '',
      cin ? cin.industry_code : '',
      cin ? `${cin.state_name} (${cin.state_code})` : '',
      cin ? cin.year_of_incorporation : '',
      cin ? cin.company_type_name : '',
      cin ? cin.registration_number : '',
      warningsText,
      errorsText,
    ];

    lines.push(row.map((cell) => sanitizeCsvCell(cell)).join(','));
  }

  return lines.join('\r\n');
}

export function downloadCsv(
  results: readonly CheckItemResult[],
  filename = 'filesure-cin-check-results.csv',
): void {
  const csvContent = buildCsv(results);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Release object URL after browser queues download
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
