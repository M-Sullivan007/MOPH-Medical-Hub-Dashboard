# Dashboard — working guide for Claude Code

The local dashboard for the MOPH Medical Investment Hub project. The UI is **still under active revision**:
treat the current pages, output design and layout as provisional. Project background is in
`../CLAUDE.md` and `../PROJECT_BACKGROUND.md`. You don't need them for UI-only work.

## Rules for every session
1. Read this file first. For a UI-only task, read only the files named in "Where to change what".
   Don't re-explore the repo, the SAM workbook or the project documents.
2. Reuse existing components, CSS classes and tokens. Don't add dependencies or abstraction layers.
3. A presentation request must not touch `model/` (generator, generated files), `frontend/src/model/`, `backend/`,
   `useScenario.ts`/`lib/scenario.ts` logic or the mappings (exception: a Thai label/definition in `model/mapping.json`).
4. If the change depends on an **open decision** (below), ask the user before building it.
5. Make the smallest reasonable change, then run the relevant checks (below).
6. Update this file only when the architecture, workflow, mappings or confirmed requirements change.
7. Finish with: files changed, tests run (and results), anything unverified or needing attention.
8. Never commit, push or deploy without the user's explicit OK. Never modify the source workbooks.

## How it fits together
**Default (site, Netlify-ready):** the browser computes C62/G62 from `model/generated/sam-coefficients.json`
(`frontend/src/model/engine.ts`; config from `model/mapping.json` via `src/model/config.ts`). No server.
The coefficients come from `model/generator/build.py` (reads the git-ignored workbook `03_Dashboard/SAM ใหม่ใกล้ฉัน.xlsx`
or `$MOPH_SAM_WORKBOOK`, verifies every formula, cross-checks Excel's cached values) and are validated against real
Excel by `model/validation/compare_excel.py` (19/19 within 1e-12, 2026-10-29). Details: `model/README.md`.
**Excel reference mode (`VITE_ENGINE=excel`, Mac only):** `/api/config` + `/api/calculate` → `backend/server.py`
(127.0.0.1:8765) → `excel_engine.py` (allocates via `allocation.py`) temp copy → `recalc.applescript` (Excel writes
`Input!C6:C12` = 0 and the 16 sector amounts/codes into `Input!C/D13:28`, recalculates, saves the copy) → `xlsx_reader.py`
re-reads the written cells and `Input!J`, then `Output!G62`/`C62` → copy deleted. The engine is picked in `src/api/client.ts`.
Hash routes: `#/`, `#/introduction`, `#/dashboard`, `#/yearly` (`#/input`, `#/output` redirect to the dashboard).
**Yearly page (stage 2, since 2026-12-02):** `hooks/useYearly.ts` splits the budgets of the last *current* stage-1 result into
Year 1–3 (`lib/yearly.ts`, integer basis points; per hub the user types any two years and the one empty year is calculated
= 100% − the other two; the calculated value is never stored as text, so clearing an entry makes the hub incomplete again) and calls the ordinary `calculate()` once per year,
sequentially, all-or-nothing. The R&D-led reference (`REFERENCE_CASE` in `content/introduction.ts`) is calculated once when the
page opens (cached; Stage-1 Calculate waits while it runs). No backend change: each call is
independent (pure browser function; Excel = fresh temp copy per call under `_lock`). Results are shown only while the stage-1
budgets and the percentages are unchanged. The model is linear, so Σ years = project exactly: checked by unit tests (`reconcileYears`) only;
the on-screen yearly comparison table and reconciliation card were removed (client request 2026-12-03). Yearly %GDP is never summed.

## Where to change what
| To change… | Edit |
|---|---|
| Top bar: MOPH seal, menu, back button | `frontend/src/components/layout/TopBar.tsx` |
| Menu labels, page list, routes | `frontend/src/lib/routes.ts` (+ `lib/pages.test.ts`) |
| Cover layout / button | `frontend/src/pages/CoverPage.tsx` |
| Cover paragraph and all Introduction text | `frontend/src/content/introduction.ts` |
| **Hub budgets** (Introduction cards + over-budget check) | `HUBS[].budget` in `frontend/src/content/introduction.ts`; check = `hubBudgetStatus` in `lib/scenario.ts` |
| Introduction layout | `frontend/src/pages/IntroductionPage.tsx` |
| Dashboard page: header, status tags, result cards, hub panels, summary, Calculate/Reset, status messages | `frontend/src/pages/DashboardPage.tsx` |
| Result card look | `frontend/src/components/KpiCard.tsx` + `.kpi*` in `styles.css` |
| Input box look / inline errors | `frontend/src/components/NumberField.tsx`; parse messages in `lib/parse.ts` |
| **Input labels, hub names, defaults, sector names, output labels and definitions** (Thai UI text) | `model/mapping.json` (no regeneration needed; restart the Python server if it runs) |
| **Allocation ratios / Excel rows** (model change, not UI) | `allocations` in `model/mapping.json` → then `build.py` + `compare_excel.py` |
| Allocation preview table | `AllocationTable` in `pages/DashboardPage.tsx`; logic `lib/allocation.ts` (+ `allocation.test.ts`) |
| Yearly page (year split table with missing-year detection, year cards, 3-card project summary, R&D-led comparison) | `pages/YearlyPage.tsx`; logic `lib/yearly.ts` (+ `yearly.test.ts`); state `hooks/useYearly.ts` |
| "Continue to yearly" card on the dashboard | `next-step` section in `pages/DashboardPage.tsx` |
| **R&D-led reference budgets** (comparison only, frozen) | `REFERENCE_CASE` in `frontend/src/content/introduction.ts` |
| Footer text, Back/Next buttons | `frontend/src/components/layout/PageParts.tsx` |
| Colours, hub colours, spacing, radii | `frontend/src/styles/tokens.css` |
| Component styles | `frontend/src/styles.css`. Sections: Base, Buttons, Tags, Top bar, Page shells, Cards, Footer nav, Cover, Introduction, Dashboard page, Responsive |
| Number formats | `frontend/src/lib/format.ts` |
| Hub icons | `frontend/src/components/icons.tsx` |
| App shell / which page renders | `frontend/src/App.tsx` |
| Engine choice, API calls / response types | `frontend/src/api/client.ts`, `frontend/src/types.ts` |
| Browser engine / its config | `frontend/src/model/engine.ts`, `src/model/config.ts` (+ `engine.test.ts`) |
| Netlify build and headers | `netlify.toml` |

Logic (not presentation): `hooks/useScenario.ts` (inputs, run, outdated/reset state), `hooks/useYearly.ts`, `lib/yearly.ts`, `lib/scenario.ts`, `lib/parse.ts`,
`lib/allocation.ts` (mirror: `backend/allocation.py`).
Backend: `server.py` (endpoints, static files), `validation.py` (server-side checks + Thai errors), `allocation.py`,
`excel_engine.py` + `recalc.applescript` (Excel run), `xlsx_reader.py`, `config.py` (paths; loads `model/mapping.json`), `spike_excel.py`.
Model: `model/generator/{workbook,audit,transform,build}.py`, `model/validation/compare_excel.py`, `model/tests/`.

## Commands (run from `03_Dashboard/`; quote paths, they contain spaces)
- Live UI editing: `npm run dev` in `frontend/` → http://127.0.0.1:5173 (browser engine; no server needed).
- Excel mode: `python3 backend/server.py` (→ :8765, also serves `frontend/dist`) + `npm run dev:excel` or `npm run build:excel`.
- Frontend checks (seconds): `npm test && npm run build` in `frontend/`. Enough for most UI-only changes.
- Model: `python3 model/generator/build.py [--check]`; `python3 -m unittest discover -s model/tests`;
  `python3 model/validation/compare_excel.py` (~3 min, Excel) whenever the workbook or the coefficients change.
- Backend + Excel golden tests (~40–75 s, opens Excel): `python3 -m unittest discover -s backend/tests`.
  Run these when `backend/` or the mappings change, or before a commit.
- Quick API check: `curl -s http://127.0.0.1:8765/api/health`.

## Troubleshooting (verified)
- Browser shows "Failed to Load Page" at :8765 → the server isn't running. Start it (above).
- `/api/health` says `workbookFound: false` → the workbook isn't at `03_Dashboard/SAM ใหม่ใกล้ฉัน.xlsx` (or `$MOPH_SAM_WORKBOOK`).
- UI change not visible at :8765 → it serves `frontend/dist`. Run `npm run build` (no restart needed), or use :5173.
- `ImportError: Start directory is not importable` → the unittest command must be run from `03_Dashboard/`.
- First calculation asks to let Terminal control Microsoft Excel → allow it (System Settings → Privacy & Security → Automation).

## Model invariants (do not change without the user's explicit decision)
The workbook's own formulas are the calculation reference. Units: UI in million THB, the workbook uses baht (× 1,000,000).

**Inputs (since 2026-10-29):** 3 hub budgets (ids `service`, `rnd`, `product`; defaults = hub ceilings = the R&D-led
reference 20,615.93 / 21,880.33 / 20,933.07 since 2026-12-02 (user decision; project-lead sign-off pending); before: 25,000 / 5,000 / 37,000). Each is split with the **fixed ratios** in `model/mapping.json` → `allocations` (supplied by the user 2026-10-29;
never normalise or infer them; a hub whose ratios don't sum to 1 within 1e-12 is an error):

| Hub | Sectors (ratio) | Excel rows (C = baht, D = code) |
|---|---|---|
| Service | 26 (.440), 27 (.003), 28 (.161), 29 (.059), 30 (.025), 31 (.058), 32 (.088), 33 (.108), 36 (.024), 37 (.034) | 13–22 |
| Product | 34 (.231), 35 (.506), 38 (.070), 39 (.193) | 23–26 |
| R&D | 40 (.310), 41 (.690) | 27–28 |
| old inputs | `Input!C6:C12` | written as 0 on every run |

Rows 13–28 are spare rows of the workbook's own input table `InputImpact` (A5:E45); `Input!J` = SUMIF by sector.
Sector 25 is no longer used; sector 39 moved from Service to Product (user spec, matches inception table 4).

Outputs: GDP Change = `Output!G62` (fraction; VA impact ÷ SAM base-year VA). Total Impact = `Output!C62` (baht, gross output).
Golden A (25,000 / 5,000 / 37,000, real Excel 2026-10-29, corrected workbook `eb3c7bac…`): C62 = 194,721,277,089.40045,
G62 = 0.004799161324386697 → UI 0.480% / 194,721.28 ล้านบาท (GDP change shown with 3 decimals since 2026-10-29).
Golden R (R&D-led = the defaults, real Excel 2026-12-02, same workbook): C62 = 192,855,188,351.5799, G62 = 0.004999964487474857
→ UI 0.500% / 192,855.19 ล้านบาท. Tests pin both to explicit inputs.
Source of truth for mappings: `model/mapping.json` (loaded by `backend/config.py` and the frontend).

**Engine rule:** the browser engine is only the generated coefficients. Never hand-edit `model/generated/*`,
never hand-code economics elsewhere, and never ship new coefficients unless `build.py` passes **and**
`compare_excel.py` passes on real Excel (commit both JSON files together). Other workbooks give different
results (e.g. the main model codes C9 as sector 40, not 25). Workbook correction (user-authorised 2026-10-29):
the original's shock cell `AE79 = Input!J36` counted sector 31 twice; in the dashboard workbook it is the constant 0
like its neighbours (original archived in `_backup/`, sha `42bcb323…`). The audit now **rejects** any shock cell
off its own COM_D row/column and requires each sector's shock exactly once. If a new workbook copy arrives, check AE79.

## Requirements status
**Confirmed:**
- 3 hub inputs → 16 sectors with fixed ratios / 2 outputs as above (user spec 2026-10-29). Users cannot override
  sector allocations; the allocation table is read-only and labelled as an intermediate input, not a result.
- Excel-for-Mac engine on isolated temp copies.
- Thai UI and MOPH green/gold theme.
- No Excel cell references on screen.
- No GDP forecasts or historical GDP charts.
- Time horizon (user request 2026-12-02, client feedback): a 3-year split of each hub budget, each year a **separate** base-year
  SAM shock (not a dynamic model, not a forecast). Per hub, any two years typed (0–100%, ≤ 2 decimals, sum ≤ 100; "0" counts as typed)
  and the remaining empty year calculated automatically, with no selector (client feedback 2026-12-03); starts empty.
  Project-level figures always come from the stage-1 run. No yearly comparison table and no on-screen reconciliation (removed 2026-12-03, client request).
- R&D-led reference case 20,615.93 / 21,880.33 / 20,933.07 (total 63,429.33) is the comparison case (client, 2026-12-02);
  its results come from the engine; no yearly split for it (no reference allocation defined). Comparison colours:
  teal = user, gold = reference, green / coral (`--coral*` tokens) / grey = higher / lower / equal, always with ▲/▼/= and words.
- No cloud deploy without project-lead/MOPH approval. `netlify.toml` is prepared (static site, browser engine,
  noindex); the Netlify site is **not connected** (user decision 2026-10-22). Coefficients for the mapped sectors (16 since
  2026-10-29) may ship in the site (user decision 2026-10-22); the workbook and SAM matrix never leave the Mac.
- Project lead (2026-10-23):
  - Netlify deployment is **not approved yet**. Do not connect, deploy or publish until explicit approval is given.
  - Password protection is **not required** for the proposed deployment. This does **not** authorise deployment.
  - The current contents may stay in the existing **private** GitHub repo. Never make it public or change its
    visibility without authorisation.
  - The hub budgets below are confirmed as **warning-only ceilings** (this confirms the 2026-10-22 user decision).
- Project lead (2026-10-22):
  - Flow: Cover → Project Information → Impact Analysis.
  - The cover has one button, "เริ่มต้นใช้งาน", which leads to Project Information.
  - The page is named "วิเคราะห์ผลกระทบ" (internal id/hash stays `dashboard`). Results sit below the inputs (user request 2026-10-26; replaces the 2026-10-22 order).
  - The official MOPH seal at the top left.
  - No "วิธีคำนวณค่าเหล่านี้" section.
- Budgets are **per Hub only**: since 2026-12-02 Service 20,615.93 / R&D 21,880.33 / Product 20,933.07 million THB (R&D-led;
  user decision, **project-lead confirmation pending**). Before: 25,000 / 5,000 / 37,000 (MOPH deck "> X"; confirmed by the project lead 2026-10-23).
  - Sector allocations are fixed ratios, never limits; never show per-sector excess.
  - Each hub panel shows over/within budget with the amount. Going over budget **warns only**: Calculate stays enabled, and hub inputs stay independent (no redistribution).
  - Exceeding a ceiling never blocks input, never redistributes budgets and never changes the SAM calculation.
  - Defaults are the hub ceilings (user decision 2026-10-29; both = R&D-led since 2026-12-02).

**Current choices that may change:**
- The page layout.
- Showing results as two KPI cards.
- The base-year-VA denominator for "%GDP".
- On phones, the Calculate button sits below all inputs.
- The seal comes from the Inception report.

**Open (ask before building):**
- The final output presentation: a single GDP-change figure, GDP over time, charts or other indicators. **Undecided.**
- Any time horizon beyond the 3-year split (e.g. GDP paths, phasing of the reference case).
- Hub `gdpTarget` on the Introduction page (+0.20 / +0.05 / +0.25%) still comes from the MOPH deck; may not fit the R&D-led budgets.
- Netlify deployment approval (not given as of 2026-10-23; access control already decided: no password).
- Team questions tracked in `../SESSION_LOG.md` Open items 11, 12, 13, 22, 23, 26 (AE79: corrected here; still to tell the model owner).

## How to ask for a UI change cheaply
Name the page and the element, the wanted result, and any constraint. For example: "Dashboard page: make the
Calculate button stick to the bottom on phones. UI-only, don't touch the backend." Mention screenshots by path.
