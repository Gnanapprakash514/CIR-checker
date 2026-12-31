# FileSure CIN & LLPIN Checker

A fast, browser-based tool to validate and decode Indian **Corporate Identity Numbers (CIN)** and **Limited Liability Partnership Identification Numbers (LLPIN)**. Built for Chartered Accountants, corporate lawyers, and business owners—paste a single identifier, paste thousands of lines, or upload a `.txt` file to get instant, structured diagnostics.

---

## Features

- **Strict one-identifier-per-line processing:** Guarantees a clean 1:1 mapping between non-empty input lines and output rows (`total_lines === total_items`). Lines containing multiple IDs or unexpected extra text are clearly rejected without silently splitting or merging.
- **Complete CIN decoding (21 characters):**
  - Listing status (`L` = Listed, `U` = Unlisted)
  - 5-digit NIC industry code (rejects `00000` and invalid `00` division)
  - 2-character State / RoC code (**50 codes** — all states & UTs, legacy/aliases such as `TS`/`TG`, `OR`/`OD`, `UK`/`UT`/`UR`, `CG`/`CT`, `LA`/`LH`, and sub-state RoC codes including Feb 2026 RoCs: `PN`, `TZ`, `DC`, `MR`, `ME`, `UW`, `WR`)
  - 4-digit year of incorporation (`1850`–current year)
  - 3-character company type (**12 codes**: `PTC`, `PLC`, `OPC`, `NPL`, `FTC`, `FLC`, `GOI`, `SGC`, `GAP`, `GAT`, `ULL`, `ULT`)
  - 6-digit registration number (rejects `000000`)
- **LLPIN validation (7 characters + hyphen):** Normalised as `AAA-1234` (3 letters + 4 digits, rejects `0000`), clearly noted as a chronological serial ID without embedded listing, state, year, or company type.
- **Actionable diagnostics & OCR typo hints:**
  - Collects multiple segment errors in a single pass instead of stopping at the first failure.
  - Detects common OCR substitutions (`O` vs `0`, `I`/`L` vs `1`).
  - Identifies common lookalikes (`FCRN`, `GSTIN`, `PAN`, `DIN`/`DPIN`) before generic length errors.
  - Flags duplicate normalised IDs with the first-seen line number.
- **Two parse modes & statutory cross-field rules:**
  - **Conservative (default):** Normalises Unicode dashes/spaces, strips invisible control characters, ignores leading `CIN:`/`LLPIN:` labels, and cleans segment-aligned CIN spaces or hyphen-spaced LLPINs; flags ambiguous spacing (with clickable copyable suggestions).
  - **Strict:** Rejects internal whitespace, Unicode dashes, and invisible characters.
  - **Strict Listing Rules (toggle):** Hard-rejects never-listable types (`OPC`, `NPL`) when marked Listed (`L`). Toggleable for private types (`PTC`, `FTC`, `GAT`, `ULT`) paired with `L` (reject vs. legacy debt-listed warning). Warns on pre-2014 `OPC` codes.
- **`.txt` upload & drag-and-drop:** Upload or drag in plain text files (up to 5 MB / 10,000 non-empty lines, 4,096 chars per line guardrails).
- **Bulk-friendly results workspace:**
  - Debounced auto-validation up to 1,000 lines; explicit **Check Identifiers** button above 1,000 lines.
  - Clickable filter pills (`All`, `Valid CIN`, `Valid LLPIN`, `Warnings`, `Ambiguous`, `Invalid`, `Duplicates`), instant search, pagination (`25 / 50 / 100` rows per page).
  - **Formula-injection-safe CSV export** (`exportCsv.ts`) exporting the currently filtered view.
  - Responsive layout: structured table on desktop (`md+`) and card list on phones (`<md`) with zero horizontal page overflow.
- **Zero-key client-side execution:** Runs directly in the browser so pasted lists and uploaded `.txt` files never leave the user's device, and the frontend deploys cleanly on any static host.

---

## Architecture

The validation and preprocessing logic is intentionally mirrored in **TypeScript** (used directly by the React frontend) and **Python** (exposed via FastAPI):

- **Frontend (`frontend/`)** runs checks locally for sub-millisecond UX, privacy, and zero-cost static hosting (Vercel, Netlify, GitHub Pages).
- **Backend (`backend/`)** exposes the same contract (`POST /api/v1/check`) for programmatic integrations, server-side batch validation, and parity testing.

```text
filesure/
├── ai-chats/                          # AI conversation exports
├── frontend/                          # React 19 + Vite + TypeScript + Tailwind CSS v4 + Vitest
│   ├── index.html
│   └── src/
│       ├── App.tsx                    # Workspace shell, state, filtering, pagination & toast
│       ├── index.css                  # Design tokens, fonts, scrollbars & animations
│       ├── components/
│       │   ├── InputPanel.tsx         # Editor, .txt upload/drag-drop & settings drawer
│       │   ├── EmptyState.tsx         # Visual CIN & LLPIN anatomy guide
│       │   ├── SummaryStrip.tsx       # Filter pills, search bar & Export CSV
│       │   ├── ResultsTable.tsx       # Desktop table view
│       │   ├── ResultCardList.tsx     # Mobile card view
│       │   ├── PaginationBar.tsx      # Shared pagination controls
│       │   └── StatusPill.tsx         # Semantic status badges & row accent helpers
│       ├── data/
│       │   ├── stateRocCodes.ts       # 50 State, UT, alias & sub-state RoC codes
│       │   └── companyTypes.ts        # 12 company types & listing compatibility sets
│       ├── engine/
│       │   ├── preprocessor.ts        # Linear-time, one-ID-per-line input normaliser
│       │   ├── validator.ts           # Format, lookalike, OCR & cross-field validator
│       │   └── validator.test.ts      # 50 unit tests
│       ├── types/
│       │   └── checker.ts             # Shared TypeScript contracts
│       └── utils/
│           ├── exportCsv.ts           # RFC 4180 + formula-safe CSV builder
│           └── exportCsv.test.ts      # 9 unit tests
└── backend/                           # FastAPI + Pydantic v2 + pydantic-settings + pytest
    ├── .env.example
    ├── requirements.txt
    ├── app/
    │   ├── main.py                    # FastAPI app entrypoint & CORS setup
    │   ├── api/v1/routes.py           # /health and /check endpoints
    │   ├── core/config.py             # Environment settings
    │   ├── schemas/checker.py         # Shared Pydantic contracts
    │   └── services/
    │       ├── lookups.py             # Mirrored RoC & company type lookup tables
    │       ├── preprocessor.py        # Mirrored linear-time preprocessor
    │       └── validator.py           # Mirrored validator & batch runner
    └── tests/
        └── test_layer1_engine.py      # 34 unit & API tests
```

---

## Identifier Formats

### CIN (21 characters)

```text
 L   17110   MH   1973   PLC   019786
 │     │      │     │     │      └── Registration number (6 digits, not 000000)
 │     │      │     │     └───────── Company type code (3 letters, e.g. PTC, PLC, OPC, NPL, GOI)
 │     │      │     └─────────────── Year of incorporation (4 digits, 1850–current year)
 │     │      └───────────────────── State / RoC code (2 letters, e.g. MH, DL, KA, UW)
 │     └──────────────────────────── NIC industry code (5 digits, division 01–99)
 └────────────────────────────────── Listing status: L (Listed) or U (Unlisted)
```

### LLPIN (7 alphanumeric characters + hyphen)

```text
 AAA - 1234
  │     └── Serial digits (4 digits, not 0000)
  └──────── Serial letters (3 letters A–Z)
```

---

## Local Development

### Frontend (React + Vite + TypeScript + Tailwind CSS)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. To expose the dev server on your local Wi-Fi (for testing on a phone):

```bash
npm run dev -- --host
```

Run tests, typecheck, and production build:

```bash
cd frontend
npm test        # 59 Vitest tests (validator + CSV export)
npm run build   # tsc --noEmit && vite build
```

### Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Interactive API docs are available at `http://127.0.0.1:8000/docs`.

Run backend tests:

```bash
cd backend
pytest          # 34 pytest tests (lookups, rules, preprocessor & API)
```

---

## API Reference

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api/v1/health` | Returns `200 OK` service health status |
| `POST` | `/api/v1/check` | Preprocesses, validates, and deduplicates a multiline batch |

### Example `POST /api/v1/check`

```json
{
  "input_text": "L17110MH1973PLC019786\nAAA-1234",
  "parse_mode": "conservative",
  "strict_listing_mode": true
}
```

Returns `200 OK` with `rules_version` (`"2026.12"`), `summary` counts (`total_lines`, `total_items`, `valid_cin`, `valid_llpin`, `valid_with_warnings`, `ambiguous`, `invalid`, `duplicates`), and per-line `results`. Returns `400 Bad Request` (`BATCH_LIMIT_EXCEEDED`) if input exceeds 10,000 non-empty lines.

---

## Deploying the Frontend (Free Static Hosts)

Because validation runs completely in the browser, deploy only the `frontend/` directory:

- **Vercel:** Import the repo, set **Root Directory** to `frontend`, build command `npm run build`, output directory `dist`.
- **Netlify:** Set **Base directory** to `frontend`, build command `npm run build`, publish directory `dist`.
- **GitHub Pages:** Set Vite `base` if serving from a subpath and publish `frontend/dist`.

---

## Test Summary

- **Frontend (`vitest`):** `59 passed` (`validator.test.ts`: 50, `exportCsv.test.ts`: 9)
- **Backend (`pytest`):** `34 passed` (`test_layer1_engine.py`: 34)
- **Production build (`tsc --noEmit && vite build`):** Passes with 0 errors
