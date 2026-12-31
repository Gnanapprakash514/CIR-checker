"""Authoritative MCA State/RoC codes and Company Type lookup tables.

Mirrors frontend/src/data/stateRocCodes.ts and frontend/src/data/companyTypes.ts.
Rules version: 2026.12
"""

RULES_VERSION = "2026.12"

# Standard States/UTs, aliases, and Feb 2026 sub-state RoC codes.
STATE_ROC_CODES: dict[str, str] = {
    # Standard States & Union Territories
    "AN": "Andaman and Nicobar Islands",
    "AP": "Andhra Pradesh",
    "AR": "Arunachal Pradesh",
    "AS": "Assam",
    "BR": "Bihar",
    "CH": "Chandigarh",
    "CT": "Chhattisgarh",
    "DD": "Daman and Diu",
    "DL": "Delhi",
    "DN": "Dadra and Nagar Haveli",
    "GA": "Goa",
    "GJ": "Gujarat",
    "HP": "Himachal Pradesh",
    "HR": "Haryana",
    "JH": "Jharkhand",
    "JK": "Jammu and Kashmir",
    "KA": "Karnataka",
    "KL": "Kerala",
    "LD": "Lakshadweep",
    "MH": "Maharashtra",
    "ML": "Meghalaya",
    "MN": "Manipur",
    "MP": "Madhya Pradesh",
    "MZ": "Mizoram",
    "NL": "Nagaland",
    "OD": "Odisha",
    "OR": "Odisha",
    "PB": "Punjab",
    "PY": "Puducherry",
    "RJ": "Rajasthan",
    "SK": "Sikkim",
    "TG": "Telangana",
    "TN": "Tamil Nadu",
    "TR": "Tripura",
    "TS": "Telangana",
    "UP": "Uttar Pradesh",
    "UR": "Uttarakhand",
    "UT": "Uttarakhand",
    "WB": "West Bengal",
    # Aliases
    "CG": "Chhattisgarh",
    "UK": "Uttarakhand",
    "LA": "Ladakh",
    "LH": "Ladakh",
    # Sub-state RoC codes (including Feb 2026 RoC codes)
    "PN": "Maharashtra - RoC Pune",
    "TZ": "Tamil Nadu - RoC Coimbatore",
    "DC": "Delhi - RoC Delhi-II",
    "MR": "Maharashtra - RoC Mumbai-II",
    "ME": "Maharashtra - RoC Nagpur",
    "UW": "Uttar Pradesh - RoC UP-II",
    "WR": "West Bengal - RoC Kolkata-II",
}

COMPANY_TYPES: dict[str, str] = {
    "PTC": "Private Limited Company",
    "PLC": "Public Limited Company",
    "OPC": "One Person Company",
    "NPL": "Not-for-Profit Licensed Company - Section 8",
    "FTC": "Private Subsidiary of a Foreign Company",
    "FLC": "Public Subsidiary of a Foreign Company",
    "GOI": "Central Government Company",
    "SGC": "State Government Company",
    "GAP": "Public Company Limited by Guarantee",
    "GAT": "Private Company Limited by Guarantee",
    "ULL": "Public Company with Unlimited Liability",
    "ULT": "Private Company with Unlimited Liability",
}

LISTED_ALLOWED_TYPES: frozenset[str] = frozenset(
    {"PLC", "GOI", "SGC", "FLC", "GAP", "ULL"}
)

NEVER_LISTABLE_TYPES: frozenset[str] = frozenset({"OPC", "NPL"})

PRIVATE_NON_LISTABLE_TYPES: frozenset[str] = frozenset(
    {"PTC", "FTC", "GAT", "ULT"}
)
