## CIN and LLPIN Guide

## User prompt: next

Response: Paste this into Antigravity for Phase 2 to build the complete Layer 1 preprocessing and validation engine (with TypeScript/Python parity

and full unit test coverage) while keeping

**This is Phase 2: Layer 1 Preprocessing Engine, CIN/LLPIN Validation Engine,

Do NOT build the full frontend UT yet (keep

Implement the exact same deterministic Layer 1 rules in both **TypeScript

\### 1. Expand Shared Schemas

Keep all Phase 1 enums and add the full batch response contract:

- “listing status ("Listed” | incorporation (number)

- \- : code: string, message: string, segment?: string

- \- number (1-indexed original line)

- \- “original_input: string

- \- “normalised_id: string | null’

- \- “entity_type: EntityType | "COMPANY" | ““LLP" |

- \- “validation_state: or in Layer 1)

- \- ParseStatus’ | "RECONSTRUCTED" | "AMBIGUOUS" |

- \- “is_duplicate: boolean’

- \- number | null

- \- “cin_details: CinDetails | null’ (**MUST be ° null’ for LLPIN and invalid entries**)

- \- “warnings:

- \- “errors:

- \- :

stubbed to 504:

Wiring, and Unit Tests.**

minimal mi for Phase 3), and do NOT implement live MCA verification-k

(so the static web app wor

&

- string |

"total items’,

## \### 2. Authoritative Lookup Tables

Populate

- \- **MCA State & RoC Codes (must include all aliases and Feb 2026 RoC codes):**

- \- Standard states/UTs: "AN, AP, AR, AS, BR, CH, CT, DD, DL, DN, GA, GJ, HP, HR, JH, JK, KA, KL, LD, MH, ML , MN, MP, MZ

- \- Aliases: (Chhattisgarh), (Uttarakhand), "LA" & "LH (Ladakh)

- \- Sub-state RoC codes: 'PN' (Maharashtra - RoC Pune), (Tamil Nadu - RoC Coimbatore), "DC (Delhi - RoC Delhi-II),

- \- **Company Types (all 12 MCA

- PTC. (Private Linited Company), (Public Limited Company), (One Person Company), (Not-for-Profit L

- \- Compatibility Sets:

- \- "PLC, GOI, SGC, FLC, GAP, ULL"

"OPC,

-

- \- "PTC, FTC, GAT, ULT'

\### 3. Boundary-First Preprocessor Implement safe, linear-time

- 1. **Guardrails:** Reject batch if greater than "10,600" non-empty lines; reject any single line longer than "4,096" cha

- 2. **Unicode Hygiene:**

- \- Detect invisible controls - Normalise Unicode spaces - Normalise Unicode dashes 3. **Strong Delimiters & Optional Labels:**

- \- split chunks on “57,

- \- In non-strict modes, strip leading / / "CIN labels with warning.

- a. **Multi-Tdentifier Protection (NEVER merge two recognisable IDs):**

- \- In non-strict modes, first tighten hyphen-spaced LLPINs matching - Split by whitespace and inspect tokens for standalone CIN or standalone LLPIN

- \- If **any** token is a standalone ID alongside other tokens: emit each standalone ID cleanly and isolate remaining i

- 5. *#*3-Mode Reconstruction for Remaining Multi-Token Chunks:**

- \- “strict’: Reject any internal spaces.

- \- (default):

- \- Reconstruct ONLY if token lengths fall strictly on CIN logical segment boundaries 1, 6, 8, 12, 15, and

- \- Hyphenless spaced LLPIN 1234°) or arbitrary/char-by-char 21-char OCR gaps ('L 17110 ->

‘invalid’,

mode’, “rules_version: "2026.12", “summary:

"results:

ts,

and

&

no nested backtracking quantifiers) line preprocessing:

- : reject in “strict’ mode; strip with

- to ASCII space

- to ° in non-strict modes

- (warning ‘FORMAT


- \- “aggressive : Reconstruct "AAA 1234" and arbitrary 21-char OCR gaps with = and

4. Layer 1 Validator & Batch Runner

&

- 1. **Character Check:** Reject anything outside 2. **Lookalike Detection (before generic length error):** listing the exact offending characters.

-> Foreign Company Registration Number (FCRN)

-

- \- 15-char GSTIN pattern -> GSTIN, not CIN/LLPIN

- \- 10-char PAN pattern -> PAN, not CIN/LLPIN

- \- 8-digit numeric -> DIN/DPIN (Director/Partner ID), not entity ID

- 3. **Length Router (on hyphen-stripped

- \- chars (LLPIN):**

- \- If hyphen exists, must be strictly .

- \- Prefix (1-3): letters only; Suffix (4-7): digits only (add OCR typo hint if “0°, or appears in digits).

- \- Reject "0000" suffix.

- \- valid output: “entity type = - chars (CIN):** = "AAA-1234"", = "VALID_UNVERIFIED"',

- \- Reject if any hyphen is present.

- \- Validate ALL 6 segments in a single pass (do not stop at first error):

- 1. Pos 1: or

- 2. Pos 2-6: 5 digits, not 3. Pos 7-8: valid first two digits (accept legacy NIC codes; add OCR typo hint for

- key

- 4. Pos 9-12: 4 digits, "1850 <= year <=

- key

- 5 . Pos 13-15: valid 3 . Pos 16-21: 6 digits, not (OCR typo hint for

- \* *Cross-Field Semantic Rules (when segments are valid):**

- \+ OPC or "L + -> Hard

- \- + PTC / FTC / GAT / -> Hard when = true ; otherwise w

- > All 12 company types allowed (including + PLC’, + GOI , "U + NPL")

- \- with “year < 2014" -> + warning (valid only if converted from older company).

- \- **Migration/Bifurcation Safety:** Do NOT reject “TG LA" with incorpor

- \- valid output: = "COMPANY"', = "VALID_UNVERIFIED"', full

- \- **Any other length:** “INVALID reporting exact count vs. expected 21 (CIN) or 7 (LLPIN).

- 4. **Batch Deduplication:** Track canonical across the batch; mark subsequent matches with

## 5. Wire "POST /api/vl/check Only

- \- Replace the timeout stub in "POST - Keep "POST - Update accordingly so 504 tests still pass.

- returning HTTP "504° untouched.

#i## 6. Comprehensive Unit Tests (Run Both Suites Before Finishing)

- Create thorough tests in - Valid CINs - Valid LLPINs - 2026 RoC codes - Migration/bifurcation -> valid) and pre-2014 -> valid with war

- \+ + NPL")

- UW, 'WR', and state aliases (‘TG "CG

- \- Cross-field failures ("L + OPC’, "L + NPL", "L + PTC’ in strict vs. non-strict mode)

- \- Zero-blocks (700000 industry, "00° NIC division, "006000" reg no,

- \- Multi-error collection in one CIN and OCR hints

- \- Lookalikes GSTIN, PAN, 8-digit DIN)

- \- Whitespace & multi-ID edge cases: 'L 17110 MH 1973 PLC "AAA - 1234 BBB - 5678°,

- \- Deduplication on line 1 and "AAA-1234" on line 4), blank lines skipped with accurate line numbers, oversize

Run “pytest’ in

- so it runs the Python Layer 1 batch runner and returns HTTP "200° wit

(Vitest) AND

(pyt

- "AAA - 1234") confirming null’

and run test’ + “npm run build’ in

Report the exact test counts and stop fo

## What to Check Before Asking for Phase 3

- « Verify the tricky test cases actually passed (not skipped): Specifically check AAA1234 BBB5678 CCC9012 (must emit 3 LLPINS, never 1 CIN), (must preserve AAA-1234), (must pass), and L + PTC (strict vs. non-strict).

- « Check TS « Python parity: Skim validator. ts and validator. py to make sure Antigravity didn't drop any 2026 RoC code (OC, MR, ME, UW, WR) or leak cin_details onto LLPIN outputs on one side.

- « Confirm /api/v1/verify-mca still returns 564: Keeping that stub alive lets us test the real VERIFICATION_UNAVATLABLE Ul flow in Phase 3.

Say next once Phase 2 tests are green and we'll write the Phase 3 prompt for the FileSure-grade UI (empty/wrong/5,000-line states, desktop table + mobile cards, pagination, filters, CSV export with formula-injection protection, and 564 MCA fallback).


User prompt: next

Build the complete frontend inside Keep

\### 1. Visual Direction & Brand Fit Design this as if it is going live on

Response: Paste this into Antigravity for Phase 3 to build the ilesure. in-grade responsive web app on top of your tested Layer 1 TypeScript engine—fully functional as a static site (no backend required to deploy) while gracefully exercising the /api/v1/verify-mca 504 fallback.

**This is Phase 3: Production-Grade FileSure UI, Responsive Design, Scale Handling, CSV Export, and "504° MCA Fallback.*

using our tested Layer 1 TypeScript engine

untouched (‘POST

remains the 564° timeout stub).

for CAs, Lawyers & Business Owners)

tomorrow:

- \- **palette (Light, High-Trust Compliance Aesthetic):**

- (slate-50); Cards/Panels: with crisp borders and subtle sh

- \- Page canvas: - Primary text: (slate-90@); Secondary text: "#475569" (slate-600).

- \- Brand accent: Deep trustworthy navy/blue / for primary buttons and active states.

- \- Semantic status badges (soft pill backgrounds with high-contrast text, never harsh neon

- \- “Valid Format’ (CIN / LLPIN): Emerald - “Valid (Warning) : Amber text-amber-80@ border-amber-200")

- text-emerald-760

- : Orange/Amber outline text-orange-86@

- \- “Invalid: Rose text-rose-70@ border-rose-200)

- \- “Verification Unavailable : Slate text-slate-700 border-slate-300)

- \- **Typography: **

- \- Clean sans-serif - Strict tabular monospace via Google Fonts or system UI stack) for headings and copy.

- or for all CINs, LLPINs, line numbers, NI

- \- **Zero-Instruction First Impression:**

- \- Compact top header: FileSure-styled brand mark + subtle "CIN & LLPIN Checker’ subtitle) and a small "Off

- \- No verbose manuals or modal popups—everything must be immediately obvious on load.

## 2. Components to Build

## \#### A.

- \- Clean card with a monospace - **Instant + Large-Batch Friendly Execution:** CINs or LLPINs, one per line — e.g. L17116MH1973PLC01978

- \- Auto-validate on paste/edit (debounced for batches up to "1,000" lines; always provide an explicit primary

- \- **Curated Quick-Load Buttons (placed cleanly in the panel header):* "Checked 2,500 lines in 16 ms’).

performance

\- Show a subtle

- 1. ry Sample List"** — Loads 14 realistic, high-signal PLC) lines covering every key scenario:

- (Reliance — Listed

- (FileSure — Unlisted PTC)

- (IRCTC — Listed Central Govt)

- \- (Telangana bifurcation pre-2014 year)

- (Clean LLPIN)

- \- 17110 MH 1973 PLC 019786" (Segment-spaced CIN -> auto-reconstructed with warning)

- BBB-5678" (Two LLPINs on one line -> split, never merged)

- \- "AAA 1234" (Ambiguous spaced LLPIN)

- (Cross-field + PTC’ mismatch)

- (Pre-2014 OPC warning)

- \- (OCR letter "0° in numeric slot)

- (FCRN lookalike)

- (Duplicate of above)

- 2. 2,500 Lines"** (subtle secondary button) — Deterministically generates mixed CINs, LLPINs, spaced ent

- \- **Unobtrusive Advanced Settings Toggle** (collapsed by default so first-time users stay focused):

- \- Parse Mode: "Conservative | “Strict’ | "Aggressive

- \- Toggle: “Strict Listing Rules (reject L + (default

badge

(e.g.,

after

evaluation

- (2026 RoC UP-IT code)

## B.

- \- Shown cleanly when input is blank (never show a red error for empty input).

- \- Displays a crisp visual anatomy preview comparing a **21-char CIN** (6 color-coded pills: Listed - Industr

\#### C.

- \- Horizontal row of clickable filter pills with tabular counts:

- \- "All", "valid "Valid LLPIN', "Duplicates

- \- Paired with a live *¥Search input** (filters by raw input, normalised ID, state name, or company type) and an **"Expor

(Desktop “>= md’) &

- \- **pagination:** Render "50° items per page (with "25 / 50 / 100° page-size selector and Previous/Next page controls) s

D.

- \- **Conditional Display Rules (Strictly

- \- **valid CIN ) :

(Mobile

md")


- Show: Line #, Normalised ID (with original raw input subtly below if normalised/cleaned), Status pill (‘Valid Form

- \- LLPIN

- \- Show: Line #, Normalised ID ), Status pill ("Valid Format’), Entity badge

- \- **Do NOT render** Listing, State, Year, or Company Type fields as fake blanks or - **Invalid / Ambiguous:** those columns cle

- \- Show: Line #, Raw Input, Status pill or and span the detail columns cleanly to list **eve

- \- For rows with a display a crisp hint: *"Possible match: — add hyphen

- \- **Row Micro-Actions (Valid CIN & LLPIN rows only):**

- 1. **Copy** button — Copies 2. **Verify Live** button — Calls from ° src/services/mcaApi. ts”:

- to clipboard with brief Copied" feedback.

- \- Show a brief loading spinner on that row only.

- \- When returns "504° OR fails due to network/CORS (e.g., static d

- \- **Mobile md ):** Hide the wide table and render clean stacked cards with a 2-column key-val

\#### E. CSV Export with Formula-Injection Protection

- \- Export the currently filtered results (or all results) as

- \- Columns: Input,Normalised ID,Entity Type,Validation State,Parse Status,Duplicate, listing Status,Industr

- \- **Security requirement:** Implement so any cell whose trimmed string begins with "=", “+,

F. Honest Compliance Footer

- \- Keep a clean, subtle footer at the bottom of (including the pa; Feb 2026 RoCs), and statutory rules offline. Format validity con *"Validates official MCA format, RoC codes

\### 3. Verification Steps (Run Before Finishing)

- verifying CSV formatting, empty CIN columns for LLPINs, and

- 1. Add unit tests in 2. Run run test’ in 3. Run “npm run build" in 4. Confirm and confirm a clean zero-error production bundle.

- and verify all engine + CSV tests pass.

- that **zero unhandled promise rejections** occur if the FastAPI backend is offline (static-o

Stop after running tests and build, summarize the completed UI components, and list exact local commands to preview on d

## Quick Manual Inspection Checklist (Before Deployment & Recording)

Once Antigravity finishes Phase 3, run npm run dev in frontend/ and check these five items yourself—catching a real Ul quirk here is also great

material for video's "What the Al got wrong / how | fixed it" section: your

- 1. Test at 375px width (Chrome DevTools — Mobile view): Confirm the table switches cleanly to stacked cards, buttons don't wrap awkwardly, and there is zero horizontal page scroll.

- 2. Click "Test 2,500 Lines": Check that the browser stays snappy, pagination flips pages instantly, and clicking filter pills (Invalid, Duplicates, valid LLPIN) updates cleanly.

- 3. Verify the LLPIN rule: Confirm AAA-1234 displays only LLPIN status and never shows Listed/Unlisted, State, Year, or Company Type

- 4. Test the 504 fallback both ways:

- © With FastAPI running (uvicorn app.main:app --reload): click Verify Live on a valid row — confirm it hits /api/v1/verify-mca, gets 504, and transitions smoothly to Verification Unavailable + Check on MCA

- © With FastAPI stopped: refresh the page, run the sample list, and click Verify Live — confirm the entire app works cleanly offline with zero console crashes (exact behavior Vercel/Netlify reviewers will see).

- 5. Test CSV injection safety: Paste =1+1 into the input box, export CSV, and open it in a text editor to verify it exported as rather than an executable formula.

Say next once you've inspected the Ul and we'll do Phase 4: Deployment (Vercel/Netlify + GitHub), README .md, ai-chats/ Markdown export

checklist, and your unscripted video talking points.

User prompt: though the idea looks good. i feel checking in database for verification is overengineering and that is much more over. so lets cutr off

that feature as retrievel from the db is difficult

Response: Cutting the database and backend verification layer is the right call. For a 3-hour static take-home deployed on Vercel, Netlify, or GitHub Pages, maintaining a FastAPI server, timeout stubs, and a PostgreSQL/Redis sync pipeline adds complexity without matching what the brief actually asks for.

Even better, pushing back on Al-suggested overengineering gives you a real, defensible answer for the video prompt "What did you decide against?" and directly strengthens your Al Steering (35 pts) and System Architecture (20 pts) scores.

## What to Cut vs. What to Keep


| Area |   |   |   |   | Cut (Remove Completely) |   | Keep (Lean Static MVP) |   |   |   |   |   |   |   |   |   |   |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Backend & |   | Entire |   |   | folder, FastAPI routes, |   |   |   |   |   | 100% client-side TypeScript engine—zero server cost, zero cold starts, zero |   |   |   |   |   |   |
|   |   |   |   |   | /api/vi/verify-nca, 504 timeout stubs, src/services/mcapi.ts | | |   |   |   |   |   |   |   |   |   |   |   |
| Validation States |   |   |   |   | VALID_VERIFIED, VERIFIED_INACTIVE, VERIFICATION_UNAVAILABLE | AMBIGUOUS, INVALID |   |   |   | Clean, honest format states: VALID_FORMAT, VALID_WITH_WARNING, |   |   |   |   |   |   |   |
| MCA Registration |   |   |   |   | Live DB/API lookup calls and retry spinners | validation |   |   |   |   | Honest Valid Format badge +a direct "Check on MCA " link (copies ID and opens mca. gov. in Master Data) + a one-line footer noting offline structural |   |   |   |   |   |   |
|   |   |   |   |   |   |   |   |   |   |   | Everything that makes the checker strong: boundary-first spacing & muiti-ID |   |   |   |   |   |   |
|   |   |   | Nothing cut here |   |   |   |   |   |   |   | protection, 2026 RoC codes, TG + 1999 migration safety, L/U cross-field rules, |   |   |   |   |   |   |
| Intelligence |   |   |   |   |   | LLPIN |   |   |   |   |   |   |   |   |   |   |   |
|   |   |   |   |   |   |   |   | ,500-line |   |   | metadata suppression, lookalikes (FCRN/GSTIN/PAN/DIN), |   | mobile cards, and f | I | fe CSV export |   |   |

## Cleanup Prompt for Antigravity

Paste this into Antigravity to strip out the

i

We are simplifying the architecture to a **pure client-side static web app** (matching the 3-hour FileSure take-home sco

\### 1. Remove Unused Backend & APT Verification Code

- \- Delete the entire - Delete directory.

- \- Remove any backend health-check indicators, or / logic

simplify Validation States

- \- Replace the 5-state backend enum with a clean offline-honest status model:

- \- : | "INVALID"' (or derive Format",

- \- Keep **all** Layer 1 preprocessing, multi-ID protection, 3 parse modes / conservative’ / 202

\### 3. Replace "Verify Live" Stub With Zero-Network MCA Action

- \- On every valid CIN and LLPIN row (desktop table and mobile cards), keep only two clean micro-actions:

- 1. **Copy** — copies to clipboard with brief "Copied feedback

- 2. — copies to clipboard and opens https://waw.mca.gov.in/content/mca/global/en/mca/master-

- \- Keep the honest footer note explaining that checks verify MCA format and statutory rules offline, while live Active/st

\### 4. Update Docs & Verify Build

- \- Update root to reflect the clean static architecture, deployment instructions (Vercel/Netlify/GitHub Pages

- \- Run “npm run test’ and “npm run build" inside and confirm every test passes with zero Typescript or build

backend/DB verification pieces cleanly without breaking your working engine or UL:

& engine)

## How to Frame This Decision in Your Video

When reach "The decisions made — what did you decide against?" in your walkthrough, you have a crisp 30-second point ready: you you

- « You initially explored adding a backend + MCA database mirror to prove whether a structurally valid CIN is actually registered.

- « You deliberately cut it because MCA V3 has no free public API (scraping violates ToS, maintaining a DB is overengineering for a fast static checker). lag behind live ions, and

- \+ Instead, you solved the user-trust problem honestly at the Ul layer: labeling passing rows Valid Format (never falsely claiming Registered”) and giving CAs a one-click Copy & open MCA Master Data link.

Once Antigravity finishes the cleanup and npm run build is green, you're ready to push to GitHub, deploy your ai-chats/*.md files, and record the video.

User prompt: all set but ui polishing is not that much good.. you are leading frontend developer who does frontend with top quality ui/ux that is neat

and

Response: Paste this directly into Antigravity to upgrade the UI/UX to a crisp, £ilesure. in-ready fintech/compliance standard without touching your working validation engine:

You are a Staff Frontend Engineer & UI/UX Designer polishing the **FileSure CIN & LLPIN Checker**

to Vercel or Netiity, export

for that me a prompt for agy give

so it lo

## HARD GUARDRAILS

- \- polish ONLY.** Do NOT change validation rules, lookup tables, preprocessing behaviour, CSV formula-injection 1

- \- Remove any generic AI-looking styling (heavy drop shadows, loud gradients, bulky nested boxes, oversized pills, crampe


1. Design System & Typography

+

- (400, 500, 600, 700) and "JetBrains Mono (400, 500, 600) cleanly via Google Fonts in “index.h

- \- **Fonts:** Load - **Monospace discipline:** Apply - **Surfaces & Borders: ** to EVERY CIN, LLPIN, line number, NIC code, incorporation yea

- \- Page background: - Primary cards: with “border border-slate-208/90° and whisper-light shadow

- (subtle cool slate).

- \- Brand accent: Deep trustworthy indigo-navy - **Refined Semantic Status Pills:** Use / used strictly for the primary CTA, focus rings, a

- items-center gap-1.5 px-2.5 py-.5 rounded-full text-xs font-mediu

- text-emerald-760 (emerald dot)

- \- Valid Format: - Valid (Warning): - Ambiguous: - Invalid: - **Icons:** Use (amber dot)

- (orange dot)

- text-rose-70@ ring-rose-600/20° (rose dot)

- (install if not present) with consistent stroke width

Fold Polish

& Above-the-

2. Layout

###

- \- **Slim Sticky Header backdrop-blur border-b

- \- Left: Clean geometric monogram badge ('FS' in rounded-lg square) + tra

- \- Right: Minimal subtle pill 2026 Rules - Offline’) — hidden or shortened cleanly on small phones so the header

- \- **Focused Container:** mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6.

- \- **Compact Intro:** One crisp, tight headline ("Validate & Decode Indian CINs and “text-x1 sm:text-2x1 font-se

## \### 3. Input Panel Redesign

Make the input card feel like a precision workspace:

- \- Bar inside card:**

- \- Left: Label “Identifiers (one per line)” + subtle live badge showing line count (e.g., “14 lines’).

- \- Right: Two clean ghost/outline quick-action chips:

- \- “Load sample (with subtle sparkle icon)

- \- Stress test

- Full-width borderless-feel inset editor focus:bg-white border rounded-

- \- Action Bar border-slate-100 bg-slate-56/50 px-4 py-3'):+*

- \- Right Clean Subtle collapsible performance **Settings** readout when toggle results button exist lines - 14 icon ms’), muted button pill (only visible whe

- \+ active mode summary like

\### 4. Visual Empty State

When the textarea is empty, replace any plain placeholder with a clean, educational **Anatomy Card** that teaches the fo

- \- **7-Character LLPIN Comparison:** Side-by-side (stacked on mobile) showing - Prominent, inviting button: “Try with 14 realistic examples - "019786" as sleek connected mono with a concise caption

5. Unified Results Workspace

Combine the filter strip, search bar, results list, and pagination into **one cohesive white card**

A. Unified Top Toolbar

- \- **Row 1 (Filter Tabs/Pills):** Clean horizontally scrollable pill bar "ALL", “Valid CIN', “Valid LLPIN', with active state

- 2 (Search + Compact search input with “Search icon and clear ‘x button on the left; "Export CSV' ou

- B. Desktop Table Sticky crisp header - Generous cell padding - **Row Visual Hierarchy:** px-4°), subtle hover transition-col

- text-[11px] font-semibold uppercase tracking-wider text-slate-560 border-b border

- \- Invalid rows get a crisp ; Ambiguous or rows get

- \- **Line Right-aligned muted text-xs text-slate-400"

- \- **Identifier column:** Primary normalised ID in - **valid CIN rows:** text-[13px] font-medium text-slate-900° . If cleaned/recon

- \- ‘Entity’: Subtle slate pill

- \- ‘Listing’: "Listed" (soft blue pill) or ‘Unlisted’ (neutral slate pill).

- \- “State / RoC: Clean readable name ( Maharashtra’) + subtle monospace code

- \- “Year': “font-mono tabular-nums text-slate-760"

- \- “Company Type": Readable name Limited Company’) with a quiet second line ‘NIC 17110 - Reg 019786" in “tex

- \- If warnings exist, render a sleek subtle amber sub-note underneath the row's details (never cluttered).

- \- **Valid LLPIN rows:**

- \- Entity’: Soft indigo pill

- \- Span the remaining CIN-only columns with a calm, intentional muted note i

- \- **21-Character CIN Visual Breakdown:** Render - "17110 - - "1973 -

border bo

## “hidden


- \- **Invalid / Ambiguous rows:**

- \- Span detail columns cleanly to show plain-English error bullet(s) in (or

- \- For rows with include a sleek inline suggestion chip: "Suggested: AAA-1234 (cl

- \- **Actions Column (Valid rows):** Two crisp, low-noise icon buttons and "MCA with clean hover states ("hc

C. Mobile Card Layout

“block

- \- Designed specifically for screens with **zero horizontal scroll**.

- inside the unified results card, with left accent border for Invalid/Warnin

- \- Each card border-b - Top row: Line “# + crisp monospace ID - Body (Valid CIN): Tidy 2-column key-value grid ‘State / RoC’, "Company Type , plus subtle

- \+ Status pill.

- \- Body (Valid LLPIN): Entity "LLP" pill + concise serial-ID note.

- \- Body (Invalid/Ambiguous): Crisp plain-English reason list + suggestion pill if ambiguous.

- \- Footer (Valid rows): Two full-tap-target subtle action buttons: "Copy ID" and "Check on MCA

D. Pagination Footer & Toast Feedback

- \- **Pagination Bar border-slate-200 bg-slate-50/50 px-4

- \- Left: ‘Showing 1-50 of 2,560 results’ text-slate-50@ tabular-nums') + compact rows-per-page

- \- Right: Crisp Prev’ / "Page X of / controls with clean disabled states.

- \- **Subtle Bottom-Right Toast:** Lightweight non-blocking toast text-white text-xs font-medium px-3.5 py-

## E. Subtle Trust Footer

- \- Minimal centered footer below the workspace text-slate-40@

- MCA format, RoC jurisdictions (incl. Feb 2026 RoCs), and statutory rules offline. Format validity confirms

#i## 6. Verification Checklist (Run Before Finishing)

- 1. Run “npm run test’ in 2. Run “npm run build" in — confirm zero Tailwind, or bundle errors.

- 3. Audit responsive classes to guarantee **zero horizontal page overflow** at (iPhone), (tablet), and 1

Summarize the exact visual improvements made and confirm test/build status.

- confirm of existing engine and CSV unit tests pass untouched**.

## 4 Quick Visual Checks After Antigravity Finishes

Open the live dev server (npm run dev) and eyeball these four details yourself—they make the biggest difference for the Design (10 pts) and Presentation (15 pts) scores:

- \+ Above-the-fold check (1440x900 laptop): The header, headline, input box, and Check Identifiers button should all sit cleanly in view without scrolling.

- « Phone check (375px in DevTools): Tap Load sample (14) and scroll down—no card should clip a 21-char CIN, filter pills should swipe smoothly, and the page itself should never scroll sideways.

- \+ Scan test (2-second rule): Look at the sample results table—your eye should immediately distinguish green (Valid Format), amber (valid warning / Anbiguous), red (Invalid), and the quiet spanned LLPIN rows without reading a single instruction.

- \+ Micro-interaction check: Click Copy, MCA and Export CSV to verify the dark toast pops smoothly and disappears cleanly without shifting layout.

User prompt: whether sign in options makes sense if it is considered during designing??

Response: No—skip sign-in options completely for this project. Adding authentication here works against both the brief and real-world product

design for a tool like this.

Here is why leaving it out is the stronger design decision:

- « It directly conflicts with the brief's constraint: FileSure explicitly states that the live page "must open for anyone, without signing in." Even an optional login modal adds visual clutter and risks looking like unnecessary friction to automated or human reviewers.

- « Dead buttons hurt credibility: Since the app is a pure client-side static checker with no backend or would either do nothing or open a fake form. On a page judged as if it were "going ive on filesure.in than keeping the header minimal. tomorrow, database, non-functional a "Sign In" button chrome in the is header worse

- Free compliance 's should have zero friction: In real fintech and legal-tech products (like GSTIN checkers, IFSC finders, or FileSure's own public tools), a format checker acts as a top-of-funnel uf ity. A CA or lawyer pasting 50 CINs from Excel wants immediate answers in 2 seconds—not an account prompt.

- « There is no user state to justify it: Authentication only eas its place when there is private data or metered cost to protect—such as saved batch history, team workspaces, or paid live MCA Master Data credits (pulling directors, financials, and filings).

If you want the top navigation bar to feel genuinely connected to FileSure without adding a fake login button, put a single quiet, working link on the right side like filesure.in (linking to [https://filesure.in](https://filesure.in)). That feels authentic to a live free tool on their


domain, and if the interviewer asks about authentication in the 30-minute round, you can cleanly explain that you kept Layer 1 frictionless and would only introduce sign-in once metered live MCA lookups or saved audit logs are added.

User prompt: apart from the question requirements what we did something extra??

Response: The brief only asked for a basic one-per-line CIN/LLPIN validator showing validity, entity type, listing status, state, year, and company

type. Everything below goes beyond those baseline requirements to make the tool reliable for real CAs and lawyers:

## 1. Deeper MCA & Statutory Intelligence

- \+ Cross-field legal validation: Instead of checking each of the 6 CIN segments in isolation, the engine catches legally impossible combinations like L + OPC, L + NPL,and L + PTC/FTC/GAT/ULT (with a toggle for legacy pre-2021 debt-listed records under Rule 2A).

- Feb 2026 RoC codes & state aliases: Supports the newer sub-state RoC jurisdictions (DC, MR, ME, UW, WR, PN, TZ) and legacy/modern state aliases (TG/TS, ODIOR, UK/UT/UR, CG/CT, LA/LH) so valid CIN are not falsely rejected.

- Migration & conversion awareness: Avoids false errors on bifurcated/migrated states (like TG with a 1999 year) and flags pre-2014 OPC years as a warning rather than hard invalid to account for company conversions.

- ‘Smart lookalike detection: Identifies when a user accidentally pastes an FCRN, GSTIN, PAN, or DIN/DPIN and names what it is instead of throwing a generic "wrong length” error.

- « Multi-error collection & OCR typo hints: Reports every broken segment in a single pass, rejects all-zero blocks (96000, 600060, AAA-6060), and calls out OCR lookalikes (0, I, L inside numeric fields).

- « Bonus decoded metadata: Surfaces the 5-digit NIC Industry Code and 6-digit Registration Number cleanly on CIN rows while deliberately omitting company-only fields on LLPINs.

## N . Real-World Input Hygiene & Safety

- « Boundary-first multi-ID protection: Never blindly strips spaces—so pasting AAA-1234 BBB-5678, AMA1234 BBBS678 CCC9912, or AAA-1234 B8B-567X on one line splits them cleanly instead of merging valid IDs into garbage or a fake 21-character string.

- « 3-tier Parse Modes (Conservative / Strict / Aggressive): with a warning, marks risky cases (AAA 1234 or character-spaced OCR text) as guessing, and opt-in Aggressive recovery. offers repairs segment-spaced CINs (L 17116 MH 1973 PLC 019786) with a candidate instead of silently

- « Copy-paste cleanup: Strips invisible Unicode controls (BOM, idth spaces) ignores leading CIN: / LLPIN: labels, and skips blank lines while preserving original line numbers. breaking spaces and smart dashes (-, -),

- DoS & ReDoS guardrails: Linear-time regexes plus hard per-line (4,096 chars) and batch-size caps prevent browser freezes on adversarial input.

## w . Compliance Workflow, Scale & Security

- Honest Valid Format framing + MCA bridge: Never falsely labels an offline format match as "Registered." Instead, every valid row gives a one-click Copy and MCA button that copies the normalised ID and opens MCA Master Data for live Active/Struck-Off checks.

- . the original line number (Duplicate - Line #X). fi it ises inputs before tracking repeats (catching aaa1234 and AAA-1234 as duplicates) and points back to

- Formula-safe CSV export: Exports filtered results to CSV while neutralising Excel formula-injection payloads (=, +, -, @) so pasted malicious strings cannot execute in a CA's spreadsheet.

- an educational CIN/LLPIN anatomy empty state, a curated 14-case sample list, and a one-click 2,500-line stress test. Large-batch UX & self-demo tools: Includes clickable summary filter pills, live search, pagination millisecond timing readouts,

## 4. Engineering Discipline

- \+ Automated Vitest suite: Unit tests lock down normal, changes during the 30-minute follow-up interview much safer. and Ct beh: king live

- without dead Ul Cutting elements, the ification layer and fake sign-in chrome keeps the app fast, honest, and 100%

You don't need to list all of these in your video—highlighting just three or four concrete ones (cross-field L + PTC checks, safe multi-ID spacing, Valid Format + MCA bridge, and CSV formula protection) is plenty to show senior-level product and engineering judgment.

User prompt: give a prompt for claude explaining our idea and problem statement for evalution


Response: Paste this into Claude to get an honest, rubric-aligned critique of your design, catch any remaining blind spots before submission, and stress-test your trade-offs for the 30-minute live interview:

Act as a strict Staff Engineer and Product Reviewer at **FileSure (filesure.in)** evaluating a take-home submission. Do

## 1. Problem Statement & Official Rubric

**Task:** Build a public, no-login web page (hosted on Vercel/Netlify/GitHub Pages, ~3-hour scope) where a user pastes a

- \- Valid or not (and if not, **exactly** what is wrong)

- \- Company or LLP

- \- Listed or unlisted

- \- State

- \- Year of incorporation

- \- Company type (public, private, OPC, government company, etc.)

## **Evaluation Criteria (160 points total):**

- \- **AT Steering (35 pts):** Clear prompting, checking AI outputs, catching mistakes, steering direction rather than acce

- \- **system Architecture (20 pts):** Clean separation of concerns, scalability, maintainability, and smart trade-offs.

- \- **Functionality (20 pts):** Handling tricky/adversarial inputs, empty/wrong/very long lists, accuracy of MCA rules.

- \- **presentation (15 pts):** Clarity of explanation, README, unscripted 5-10 min video walkthrough, exported

- \- **Design (16 pts):** First-time usability with zero instructions, typography/spacing/colour, mobile + laptop

## \### 2. Our Final Architecture & Product Decisions

- 1. **100% Client-Side Static App (React + Vite + TypeScript + Tailwind + Vitest):**

- \- Pure, deterministic validation engine with zero backend, zero login, and zero runtime API cost.

- \- cut (Trade-off):** We originally explored adding a FastAPI backend + PostgresQL/Redis MCA Master Data

- \- **How we handled the "valid format vs. actually registered” gap honestly:** Passing rows are labeled Forma

- \- **No Sign-In Chrome:** Intentionally omitted authentication to keep the tool frictionless and avoid dead UI buttons

- 2. **Boundary-First Preprocessor (Safe Whitespace & Multi-ID Handling):**

- \- Preserves original raw line and 1-based line numbers; skips lines silently; enforces linear-time regexes and

- \- Cleans copy-paste noise: invisible Unicode characters (BOM, blank ZWSP), non-breaking spaces, smart dashes

- \- **Never silently merges standalone IDs:** Detects standalone CINs and LLPINs (including "AMA - *before*

- \- **3 parse Modes (default: Conservative):**

- \- *Conservative:* Auto-reconstructs CINs spaced strictly along logical segment boundaries 17116 MH 1973 PLC 019

- \- *Strict:* Rejects internal spaces and Unicode noise.

- \- *Aggressive (OCR):* Opt-in recovery for "AAA 1234" and character-spaced OCR text with an explicit warning.

## 3. **Layer 1 Validation Engine (MCA Rules 2026.12):**

- \- **Conditional Output Rule:** Decoded metadata (Listing, NIC Industry, State/RoC, Year, Company Type, Registration N

- \- **Single-Pass Multi-Error Diagnostics + OCR Hints:** Collects *all* segment failures in one pass and calls out like

- \- **Cross-Field Semantic Rules:**

- and + NPL -> Hard Invalid.

- \- + -> Hard Invalid by default, with a toggleable non-strict mode for legacy pre-2021

- \- -> Allows all 12 valid MCA company types - **Real-World MCA Exceptions:** "GOI', "GAP", ‘GAT

- \- Includes legacy/modern state aliases and

- \- Does **not** falsely reject migrated or bifurcated states with earlier incorporation years (e.g., ~L72200TG1990PL

- \- Treats "OPC’ with year before "2014" as **Valid (Warning)** rather than hard invalid to allow pre-2014 conversion

- \- Rejects zero-blocks industry / NIC division, "608000 reg no,

- \- Detects common Indian lookalike IDs (FCRN GSTIN, PAN, 8-digit DIN/DPIN) with specific messages.

## 4. **UX, Scale & Security:**

- \- Light compliance aesthetic (Inter + JetBrains Mono visual CIN/LLPIN anatomy empty state, 14-case c

- \- Unified results card with clickable filter pills, live search, deduplication - Line #X'), pagination

- \- Full Vitest unit test suite covering normal, edge-case, ambiguous, adversarial, performance, and CSV security cases

## \### 3. What I Want You to Evaluate

Please review this critically and give me:

- 1. **Rubric Scorecard (out of 100):** Estimate realistic scores across all 5 rubric categories and explain specifically

- 2. **Blind Spots & Edge Cases We Missed:** Give me 5-8 concrete tricky CIN/LLPIN inputs or UX failure modes that could s

- 3. **Architecture & Trade-Off Critique:** Did we cut the right things (no backend/DB/login), or is there anything we *ov

- 4. **Top 3 High-ROI Improvements:** If I only have 3@ minutes left before submission, what 3 changes will maximize my sc

- 5 . **Live Round Stress-Test:** Give me 3 realistic feature-change requests FileSure might ask me to implement live in th

## Two Quick Tips When Using This in Claude

- « Attach your real code or live link if you can: Pasting validator. ts, preprocessor. ts, and a desktop + mobile screenshot alongside this prompt iets Claude critique what you actually built rather than just the plan.


- \+ Remember FileSure's ai-chats/ rule: If you run this evaluation in Claude and act on its feedback, export that Claude chat as Markdown into ai-chats/ as well—showing that you used a second Al model specifically for adversarial review looks very strong under Al Steering (35 pts).

User prompt: and this is the end of the project

Response: Nice wrap—you have a solid, defensible project and clear Al-steering moments already documented right here. Before sending everything in ahead of tomorrow's 11:59 PM IST deadline, do one quick final pass on the four required deliverables (missing the Markdown chats or the video disqualifies review):

- « Live link (Incognito check): Open your deployed URL in a private window on both laptop and phone to verify zero sign-in prompts, clean mobile cards, and working Copy / CSV export actions.

- « Public GitHub repository: Verify the repo visibility is Public, your latest polish commit is pushed, README . md matches the final static architecture, and node_modules stays ignored.

- « ai-chats/ Markdown exports: Export this chat, your Antigravity chat(s), and any Claude review chat as .md files into ai-chats/. Open each file yourself to confirm your own prompts appear verbatim (not screenshots or PDFs).

- \+ 5-10 CIN (L + PTC, TG + 1999, or minute unscripted d, explain what video: safer y li Camera ID spacing). on, screen cut (DI shared, no script, Demo and the sign-in), live page and (empty show state, a real sample moment list, where you caught test), an trace Al gap one

All the best with the FileSure submission—and good luck in the 30-minute live round.

User prompt: give this entire chat in .md downloadable form

Response: Hold off on having me generate this chat into a nd file—FileSure's instructions explicitly warn against it

“Use a chat-export browser extension: it saves the whole chat as Markdown in one click. We need Markdown, not PDF or screenshots. Open the file and check it shows your own messages in full. Don’t ask the Al to write out the chat for you: that is a rewrite, not the hat.”

Even though | can create downloadable nd files, having an Al reproduce a 20+ tur conversation this long counts as an Al rewrite (and risks truncation or subtle wording changes), which could hurt your submission during review.

## How to Export This Chat Cleanly (Unedited)

- . Install a chat-export browser extension from the Chrome/Edge Web Store (search for "Gemini to or "Al Chat Exporter").

- ~ Reload this tab and click the extension icon to save the full conversation directly from the page as a .md file in one click.

- 3. Open and verify the .nd file in VS Code or a text editor—confirm that all of your own messages appear in full (especially your longer prompts like the two-weaknesses analysis) and that formatting is intact.

- 4. Save it in ai-chats/ inside your repository (for example, exports, then commit and push. alongside your Antigravity and Claude

- 5. Optional backup: Create a Gemini share link for this chat as well, in case you want to include the link alongside the .md file in your repo.

If want a downloadable .md file for your own reference (like a clean architecture summary or README nd), let me know and I can generate that you for you—just make sure the transcripts inside ai-chats/ come straight from a browser export so they meet FileSure's exact rule.

Response: Your top-right toolbar already shows an export extension pinned next to the bookmark star (the triangle with a downward arrow), while a dark overlay at the bottom right is clipping text over the chat.

To get a clean, complete .md export from it:

- 1. Reload this tab (Ctrl + R): Chat-export extensions frequently misrender overlays or fail to attach properly to tabs that were already open before installation.

- 2. Scroll all the way up to your first message (i have been assigned a task of CIR checker), then scroll back down—long Gemini threads lazy-load older turns, so scrolling ensures every message is in the page before you export.

- 3. Click the pinned extension icon in the top-right toolbar and choose Markdown (.md).

- 4. Open the saved .md file in VS Code and confirm it starts at your first message and contains all of your prompts verbatim.

What happens when you click that extension icon—is it failing to download, only capturing the last message, or would you like a quick browser- console script to dump the exact raw conversation straight from this page into a .md file?
