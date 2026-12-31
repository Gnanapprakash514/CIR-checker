import type { CompanyTypeEntry } from '../types/checker';

/**
 * All 12 authoritative MCA company type codes and listing compatibility sets.
 * Rules version: 2026.12
 */
export const COMPANY_TYPES: Readonly<Record<string, CompanyTypeEntry>> = {
  PTC: { code: 'PTC', label: 'Private Limited Company' },
  PLC: { code: 'PLC', label: 'Public Limited Company' },
  OPC: { code: 'OPC', label: 'One Person Company' },
  NPL: { code: 'NPL', label: 'Not-for-Profit Licensed Company - Section 8' },
  FTC: { code: 'FTC', label: 'Private Subsidiary of a Foreign Company' },
  FLC: { code: 'FLC', label: 'Public Subsidiary of a Foreign Company' },
  GOI: { code: 'GOI', label: 'Central Government Company' },
  SGC: { code: 'SGC', label: 'State Government Company' },
  GAP: { code: 'GAP', label: 'Public Company Limited by Guarantee' },
  GAT: { code: 'GAT', label: 'Private Company Limited by Guarantee' },
  ULL: { code: 'ULL', label: 'Public Company with Unlimited Liability' },
  ULT: { code: 'ULT', label: 'Private Company with Unlimited Liability' },
};

export const LISTED_ALLOWED_TYPES: ReadonlySet<string> = new Set([
  'PLC',
  'GOI',
  'SGC',
  'FLC',
  'GAP',
  'ULL',
]);

export const NEVER_LISTABLE_TYPES: ReadonlySet<string> = new Set([
  'OPC',
  'NPL',
]);

export const PRIVATE_NON_LISTABLE_TYPES: ReadonlySet<string> = new Set([
  'PTC',
  'FTC',
  'GAT',
  'ULT',
]);
