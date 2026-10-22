# Dashboard — working guide for Claude Code

The local dashboard for the MOPH Medical Investment Hub project. The UI is **still under active revision**:
treat the current pages, output design and layout as provisional. Project background is in
`../CLAUDE.md` and `../PROJECT_BACKGROUND.md`. You don't need them for UI-only work.

## Rules for every session
1. Read this file first. For a UI-only task, read only the files named in "Where to change what".
   Don't re-explore the repo, the SAM workbook or the project documents.
2. Reuse existing components, CSS classes and tokens. Don't add dependencies or abstraction layers.
3. A presentation request must not touch `backend/` calculation code, `useScenario.ts`/`lib/scenario.ts`
   logic or the mappings (exception: changing a Thai label/definition in `backend/config.py`).
4. If the change depends on an **open decision** (below), ask the user before building it.
5. Make the smallest reasonable change, then run the relevant checks (below).
6. Update this file only when the architecture, workflow, mappings or confirmed requirements change.
7. Finish with: files changed, tests run (and results), anything unverified or needing attention.
8. Never commit, push or deploy without the user's explicit OK. Never modify the source workbooks.

## How it fits together
Browser (React, `frontend/`) → `GET /api/config` (fields, labels, defaults) and `POST /api/calculate`
→ `backend/server.py` (Python 3.10 stdlib, 127.0.0.1:8765) → `excel_engine.py` copies the workbook
`../../SAM ใหม่ใกล้ฉัน.xlsx` to a temp file in Excel's sandbox → `recalc.applescript` makes Excel for Mac
write `Input!C6:C12`, recalculate and save the **copy** → `xlsx_reader.py` reads `Output!G62`/`C62` → copy deleted.
The server also serves the built UI from `frontend/dist`. Hash routes: `#/`, `#/introduction`, `#/dashboard`
(`#/input` and `#/output` redirect to the dashboard).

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
| **Input labels, hub names, defaults, output labels and definitions** (Thai UI text) | `backend/config.py` → restart the server |
| Footer text, Back/Next buttons | `frontend/src/components/layout/PageParts.tsx` |
| Colours, hub colours, spacing, radii | `frontend/src/styles/tokens.css` |
| Component styles | `frontend/src/styles.css`. Sections: Base, Buttons, Tags, Top bar, Page shells, Cards, Footer nav, Cover, Introduction, Dashboard page, Responsive |
| Number formats | `frontend/src/lib/format.ts` |
| Hub icons | `frontend/src/components/icons.tsx` |
| App shell / which page renders | `frontend/src/App.tsx` |
| API calls / response types | `frontend/src/api/client.ts`, `frontend/src/types.ts` |

Logic (not presentation): `hooks/useScenario.ts` (inputs, run, outdated/reset state), `lib/scenario.ts`, `lib/parse.ts`.
Backend: `server.py` (endpoints, static files), `validation.py` (server-side checks + Thai errors),
`excel_engine.py` + `recalc.applescript` (Excel run), `xlsx_reader.py`, `config.py` (mappings), `spike_excel.py` (diagnostic).

## Commands (run from `03_Dashboard/`; quote paths, they contain spaces)
- Serve the built app: `python3 backend/server.py` → http://127.0.0.1:8765. Keep the terminal open.
- Live UI editing: also run `npm run dev` in `frontend/` → http://127.0.0.1:5173 (proxies `/api` to 8765).
- Frontend checks (seconds): `npm test && npm run build` in `frontend/`. Enough for most UI-only changes.
- Backend + Excel golden tests (~45–75 s, opens Excel): `python3 -m unittest discover -s backend/tests`.
  Run these when `backend/` or the mappings change, or before a commit.
- Quick API check: `curl -s http://127.0.0.1:8765/api/health`.

## Troubleshooting (verified)
- Browser shows "Failed to Load Page" at :8765 → the server isn't running. Start it (above).
- UI change not visible at :8765 → it serves `frontend/dist`. Run `npm run build` (no restart needed), or use :5173.
- `ImportError: Start directory is not importable` → the unittest command must be run from `03_Dashboard/`.
- First calculation asks to let Terminal control Microsoft Excel → allow it (System Settings → Privacy & Security → Automation).

## Model invariants (do not change without the user's explicit decision)
The workbook's own formulas are the calculation reference. Units: UI in million THB, the workbook uses baht (× 1,000,000).

| Input | Cell | Sector | Default (m THB) |
|---|---|---|---|
| Service — Flagship Hospital | `Input!C6` | 26 | 22,500 |
| Service — Health Marketplace/Data | `Input!C7` | 25 | 2,500 |
| R&D — Clinical Trial | `Input!C8` | 40 | 4,250 |
| R&D — Data & Research Platform | `Input!C9` | 25 | 750 |
| Product — Domestic Pharmaceutical Products | `Input!C10` | 34 | 16,548 |
| Product — Domestically Manufactured Medical Devices | `Input!C11` | 35 | 6,723 |
| Product — Health Products | `Input!C12` | 38 | 1,839.4 |

Outputs: GDP Change = `Output!G62` (fraction; VA impact ÷ SAM base-year VA). Total Impact = `Output!C62` (baht, gross output).
Golden (base case, total 55,110.4 m): C62 = 161,424,279,558.78577, G62 = 0.0038153380703427582 → UI 0.3815% / 161,424.28 ล้านบาท.
Source of truth for mappings: `backend/config.py`.

**Warning:** don't re-implement the SAM economics in JS/Python, and don't auto-convert the workbook to code.
Any alternative engine may give different results (e.g. the main model codes C9 as sector 40, not 25),
so it must be validated against Excel on the golden cases before it could replace Excel.

## Requirements status
**Confirmed:**
- 7 inputs / 2 outputs as above.
- Excel-for-Mac engine on isolated temp copies.
- Thai UI and MOPH green/gold theme.
- No Excel cell references on screen.
- No GDP forecasts or historical GDP charts.
- Localhost only; no cloud deploy without project-lead/MOPH approval.
- Project lead (2026-10-22):
  - Flow: Cover → Project Information → Impact Analysis.
  - The cover has one button, "เริ่มต้นใช้งาน", which leads to Project Information.
  - The page is named "วิเคราะห์ผลกระทบ" (internal id/hash stays `dashboard`). Results sit above the inputs.
  - The official MOPH seal at the top left.
  - No "วิธีคำนวณค่าเหล่านี้" section.
- Budgets are **per Hub only**: Service 25,000 / R&D 5,000 / Product 37,000 million THB (MOPH deck, which writes "> X"; adopted as hub budgets by the user on 2026-10-22).
  - Per-branch allocations are our own assumptions. Never show them as limits, and never show per-field excess.
  - Each hub panel shows over/within budget with the amount. Going over budget **warns only**: Calculate stays enabled, and inputs stay independent (no redistribution).
  - Defaults are the baseline scenario, not maximums.

**Current choices that may change:**
- The page layout.
- Showing results as two KPI cards.
- The base-year-VA denominator for "%GDP".
- On phones, the Calculate button sits below all inputs.
- The seal comes from the Inception report.

**Open (ask before building):**
- The final output presentation: a single GDP-change figure, GDP over time, charts or other indicators. **Undecided.**
- Any time horizon.
- Off-Mac sharing.
- Team questions tracked in `../SESSION_LOG.md` Open items 8, 11, 12 (hub budgets now decided; baseline still open), 13, 19, 20, 22, 23.

## How to ask for a UI change cheaply
Name the page and the element, the wanted result, and any constraint. For example: "Dashboard page: make the
Calculate button stick to the bottom on phones. UI-only, don't touch the backend." Mention screenshots by path.
