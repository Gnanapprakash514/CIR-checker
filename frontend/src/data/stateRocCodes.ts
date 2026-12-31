import type { StateRocEntry } from '../types/checker';

/**
 * Authoritative MCA State, UT, Legacy/Alias, and Feb 2026 Sub-State RoC codes.
 * Rules version: 2026.12
 */
export const STATE_ROC_CODES: Readonly<Record<string, StateRocEntry>> = {
  // Standard States & Union Territories
  AN: { stateCode: 'AN', stateName: 'Andaman and Nicobar Islands', rocNames: ['RoC Chennai'] },
  AP: { stateCode: 'AP', stateName: 'Andhra Pradesh', rocNames: ['RoC Vijayawada'] },
  AR: { stateCode: 'AR', stateName: 'Arunachal Pradesh', rocNames: ['RoC Guwahati'] },
  AS: { stateCode: 'AS', stateName: 'Assam', rocNames: ['RoC Guwahati'] },
  BR: { stateCode: 'BR', stateName: 'Bihar', rocNames: ['RoC Patna'] },
  CH: { stateCode: 'CH', stateName: 'Chandigarh', rocNames: ['RoC Chandigarh'] },
  CT: { stateCode: 'CT', stateName: 'Chhattisgarh', rocNames: ['RoC Chhattisgarh (Bilaspur)'] },
  DD: { stateCode: 'DD', stateName: 'Daman and Diu', rocNames: ['RoC Ahmedabad'] },
  DL: { stateCode: 'DL', stateName: 'Delhi', rocNames: ['RoC Delhi'] },
  DN: { stateCode: 'DN', stateName: 'Dadra and Nagar Haveli', rocNames: ['RoC Ahmedabad'] },
  GA: { stateCode: 'GA', stateName: 'Goa', rocNames: ['RoC Goa'] },
  GJ: { stateCode: 'GJ', stateName: 'Gujarat', rocNames: ['RoC Ahmedabad'] },
  HP: { stateCode: 'HP', stateName: 'Himachal Pradesh', rocNames: ['RoC Chandigarh'] },
  HR: { stateCode: 'HR', stateName: 'Haryana', rocNames: ['RoC Delhi'] },
  JH: { stateCode: 'JH', stateName: 'Jharkhand', rocNames: ['RoC Ranchi'] },
  JK: { stateCode: 'JK', stateName: 'Jammu and Kashmir', rocNames: ['RoC Jammu'] },
  KA: { stateCode: 'KA', stateName: 'Karnataka', rocNames: ['RoC Bangalore'] },
  KL: { stateCode: 'KL', stateName: 'Kerala', rocNames: ['RoC Ernakulam'] },
  LD: { stateCode: 'LD', stateName: 'Lakshadweep', rocNames: ['RoC Ernakulam'] },
  MH: { stateCode: 'MH', stateName: 'Maharashtra', rocNames: ['RoC Mumbai'] },
  ML: { stateCode: 'ML', stateName: 'Meghalaya', rocNames: ['RoC Shillong'] },
  MN: { stateCode: 'MN', stateName: 'Manipur', rocNames: ['RoC Shillong'] },
  MP: { stateCode: 'MP', stateName: 'Madhya Pradesh', rocNames: ['RoC Gwalior'] },
  MZ: { stateCode: 'MZ', stateName: 'Mizoram', rocNames: ['RoC Shillong'] },
  NL: { stateCode: 'NL', stateName: 'Nagaland', rocNames: ['RoC Shillong'] },
  OD: { stateCode: 'OD', stateName: 'Odisha', rocNames: ['RoC Cuttack'] },
  OR: { stateCode: 'OR', stateName: 'Odisha', rocNames: ['RoC Cuttack'], isAlias: true },
  PB: { stateCode: 'PB', stateName: 'Punjab', rocNames: ['RoC Chandigarh'] },
  PY: { stateCode: 'PY', stateName: 'Puducherry', rocNames: ['RoC Puducherry'] },
  RJ: { stateCode: 'RJ', stateName: 'Rajasthan', rocNames: ['RoC Jaipur'] },
  SK: { stateCode: 'SK', stateName: 'Sikkim', rocNames: ['RoC Gangtok'] },
  TG: { stateCode: 'TG', stateName: 'Telangana', rocNames: ['RoC Hyderabad'] },
  TN: { stateCode: 'TN', stateName: 'Tamil Nadu', rocNames: ['RoC Chennai'] },
  TR: { stateCode: 'TR', stateName: 'Tripura', rocNames: ['RoC Shillong'] },
  TS: { stateCode: 'TS', stateName: 'Telangana', rocNames: ['RoC Hyderabad'], isAlias: true },
  UP: { stateCode: 'UP', stateName: 'Uttar Pradesh', rocNames: ['RoC Kanpur'] },
  UR: { stateCode: 'UR', stateName: 'Uttarakhand', rocNames: ['RoC Uttarakhand (Dehradun)'] },
  UT: { stateCode: 'UT', stateName: 'Uttarakhand', rocNames: ['RoC Uttarakhand (Dehradun)'], isAlias: true },
  WB: { stateCode: 'WB', stateName: 'West Bengal', rocNames: ['RoC Kolkata'] },

  // Explicit Aliases
  CG: { stateCode: 'CG', stateName: 'Chhattisgarh', rocNames: ['RoC Chhattisgarh (Bilaspur)'], isAlias: true },
  UK: { stateCode: 'UK', stateName: 'Uttarakhand', rocNames: ['RoC Uttarakhand (Dehradun)'], isAlias: true },
  LA: { stateCode: 'LA', stateName: 'Ladakh', rocNames: ['RoC Jammu'] },
  LH: { stateCode: 'LH', stateName: 'Ladakh', rocNames: ['RoC Jammu'], isAlias: true },

  // Sub-State RoC Codes (including Feb 2026 RoC codes)
  PN: {
    stateCode: 'PN',
    stateName: 'Maharashtra - RoC Pune',
    rocNames: ['RoC Pune'],
    isSubStateRoc: true,
  },
  TZ: {
    stateCode: 'TZ',
    stateName: 'Tamil Nadu - RoC Coimbatore',
    rocNames: ['RoC Coimbatore'],
    isSubStateRoc: true,
  },
  DC: {
    stateCode: 'DC',
    stateName: 'Delhi - RoC Delhi-II',
    rocNames: ['RoC Delhi-II'],
    isSubStateRoc: true,
  },
  MR: {
    stateCode: 'MR',
    stateName: 'Maharashtra - RoC Mumbai-II',
    rocNames: ['RoC Mumbai-II'],
    isSubStateRoc: true,
  },
  ME: {
    stateCode: 'ME',
    stateName: 'Maharashtra - RoC Nagpur',
    rocNames: ['RoC Nagpur'],
    isSubStateRoc: true,
  },
  UW: {
    stateCode: 'UW',
    stateName: 'Uttar Pradesh - RoC UP-II',
    rocNames: ['RoC UP-II'],
    isSubStateRoc: true,
  },
  WR: {
    stateCode: 'WR',
    stateName: 'West Bengal - RoC Kolkata-II',
    rocNames: ['RoC Kolkata-II'],
    isSubStateRoc: true,
  },
};
