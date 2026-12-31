/**
 * Shared TypeScript contracts for FileSure CIN & LLPIN Checker.
 * Mirrors backend/app/schemas/checker.py.
 */

export type ParseMode = 'strict' | 'conservative';
export type EntityType = 'COMPANY' | 'LLP';
export type ValidationState = 'VALID_UNVERIFIED' | 'INVALID';
export type ParseStatus = 'CLEAN' | 'RECONSTRUCTED' | 'AMBIGUOUS' | 'REJECTED';
export type ListingStatusLabel = 'Listed' | 'Unlisted';

export const RULES_VERSION = '2026.12' as const;

export interface DiagnosticMessage {
  code: string;
  message: string;
  segment?: string;
}

export interface CinDetails {
  listing_status: ListingStatusLabel;
  industry_code: string;
  state_code: string;
  state_name: string;
  year_of_incorporation: number;
  company_type_code: string;
  company_type_name: string;
  registration_number: string;
}

export interface CheckItemResult {
  line_number: number;
  original_input: string;
  normalised_id: string | null;
  entity_type: EntityType | null;
  validation_state: ValidationState;
  parse_status: ParseStatus;
  is_duplicate: boolean;
  first_seen_line: number | null;
  cin_details: CinDetails | null;
  warnings: DiagnosticMessage[];
  errors: DiagnosticMessage[];
  suggested_candidate: string | null;
}

export interface BatchSummary {
  total_lines: number;
  total_items: number;
  valid_cin: number;
  valid_llpin: number;
  valid_with_warnings: number;
  ambiguous: number;
  invalid: number;
  duplicates: number;
}

export interface CheckBatchRequest {
  input_text: string;
  parse_mode?: ParseMode;
  strict_listing_mode?: boolean;
}

export interface CheckBatchResponse {
  parse_mode: ParseMode;
  strict_listing_mode: boolean;
  rules_version: typeof RULES_VERSION;
  summary: BatchSummary;
  results: CheckItemResult[];
}

export interface CheckOptions {
  parseMode?: ParseMode;
  strictListingMode?: boolean;
  currentYear?: number;
}

export interface PreprocessedChunk {
  line_number: number;
  original_input: string;
  candidate: string;
  parse_status: ParseStatus;
  warnings: DiagnosticMessage[];
  errors: DiagnosticMessage[];
  suggested_candidate: string | null;
  skip_validation: boolean;
}

// Lookup metadata types
export interface StateRocEntry {
  stateCode: string;
  stateName: string;
  rocNames: string[];
  isAlias?: boolean;
  isSubStateRoc?: boolean;
}

export interface CompanyTypeEntry {
  code: string;
  label: string;
  description?: string;
}
