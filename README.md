# Thailand Medical Hub — SAM Investment Impact Dashboard

A Thai-language dashboard with **7 investment inputs** and **2 outputs** (GDP change = `Output!G62`,
total impact = `Output!C62`) from the MOPH SAM multiplier workbook.

> Scope: scenario inputs → SAM multiplier results at the base year. No GDP forecasting, no time dimension.

**Status: working prototype.** It was built for the MOPH Medical Investment Hub study, and the UI is still being revised
with the project lead. The SAM workbook and the project documents are **not** in this repository (TOR §11).
Working notes for Claude Code are in `CLAUDE.md`.

## Architecture
```
  SAM workbook (.xlsx, local only, git-ignored)
        │  python3 model/generator/build.py        (stdlib Python; no Excel needed)
        │    1 read values + formulas   2 verify every formula of the C62/G62 chain
        │    3 rebuild SAM → A → (I−A)⁻¹, cross-check against Excel's cached values
        ▼
  model/generated/sam-coefficients.json   (committed: 6 sectors × 2 coefficients + provenance)
        +  model/mapping.json             (committed, hand-edited: 7 inputs, hubs, outputs, Thai labels)
        ▼
  frontend/ (React + Vite)  ──  src/model/engine.ts: C62 = Σ input × coefficient, G62 likewise
        ▼
  static site (frontend/dist) → Netlify (prepared, not connected)

  Reference engine (local Mac only): backend/ drives Microsoft Excel on a temp copy of the workbook.
  model/validation/compare_excel.py runs both engines on 26 scenarios; the frontend tests replay them.
```
Why this works: the audit proves both outputs are **linear** in the 7 inputs with no fixed term. The workbook's chain is
SUMIF → shock vector → `MMULT(MINVERSE(I−A), shock)` → sums. Each input therefore contributes
`amount × coefficient(sector)`.

The coefficients are computed from the SAM itself, not fitted to sample runs. They are validated against real Excel:
26/26 scenarios agree to ≤ 7.5e-16 relative, while the tolerance is 1e-12.

| Folder | Role |
|---|---|
| `model/mapping.json` | Source of truth for inputs (cell, sector, default, Thai labels), hubs and outputs. Read by backend, frontend and generator. |
| `model/generator/` | `workbook.py` (xlsx reader) · `audit.py` (formula checks) · `transform.py` (maths + cross-checks) · `build.py` (CLI) |
| `model/generated/` | Generated artifacts. Never edit by hand. |
| `model/validation/` | Excel comparison suite and its last report. |
| `frontend/` | The UI. `src/model/` = engine + config, `src/api/client.ts` picks the engine. |
| `backend/` | Local Excel reference engine (Python stdlib server + AppleScript). |
| `netlify.toml` | Build and headers for Netlify. |

## Pages
The app has three pages, with hash routes. The UI is in Thai.

| Page | Route | What it shows |
|---|---|---|
| Cover | `#/` | Title, short introduction, one button "เริ่มต้นใช้งาน" → Project Information |
| Project Information | `#/introduction` | Background, objectives, hub budgets, SAM method, limitations, sources (`frontend/src/content/introduction.ts`) |
| วิเคราะห์ผลกระทบ (Impact Analysis) | `#/dashboard` | GDP change and total impact on top, then the 7 inputs by hub with hub-budget checks, Reset and Calculate |

## Mappings (verified against the workbook)
| # | Input | Cell | SAM sector | Base case (million THB) |
|---|---|---|---|---|
| 1 | Service — Flagship Hospital | `Input!C6` | 26 | 22,500 |
| 2 | Service — Health Marketplace/Data | `Input!C7` | 25 | 2,500 |
| 3 | R&D — Clinical Trial | `Input!C8` | 40 | 4,250 |
| 4 | R&D — Data & Research Platform | `Input!C9` | 25 | 750 |
| 5 | Product — Domestic Pharmaceutical Products | `Input!C10` | 34 | 16,548 |
| 6 | Product — Domestically Manufactured Medical Devices | `Input!C11` | 35 | 6,723 |
| 7 | Product — Health Products | `Input!C12` | 38 | 1,839.4 |
| | **Total** | | | **55,110.4** |

| Output | Cell | Workbook definition | Unit |
|---|---|---|---|
| GDP Change | `Output!G62` | `=O47` = `N47/K47`: total VA impact ÷ SAM base-year VA ("%GDP") | fraction (shown as %) |
| Total Impact | `Output!C62` | `=SUM(C57:C61)`: total gross-output impact, sectors 1–42 | baht (shown as million THB) |

Golden values (base case): C62 = 161,424,279,558.78577 baht, G62 = 0.0038153380703427582 → **0.3815% / 161,424.28 ล้านบาท**.

## Requirements
- **Site only:** Node.js 22+ (tested 22/24). No Python, no Excel.
- **Regenerating the model:** Python 3.10+ (standard library only) and the workbook.
- **Excel reference engine and validation:** macOS with Microsoft Excel (tested 16.73). On the first run, allow Terminal
  to control Excel (System Settings → Privacy & Security → Automation).

## Local configuration
- **Workbook.** The default location is `03_Dashboard/SAM ใหม่ใกล้ฉัน.xlsx` (this folder). It is git-ignored, as are all
  spreadsheet, CSV and document formats. To use a copy elsewhere, set `MOPH_SAM_WORKBOOK=/path/to/file.xlsx`. Get the
  file only through an approved channel, and never commit it.
- There are no API keys or `.env` files. The Python server binds to 127.0.0.1:8765 only.

## Run
```bash
cd frontend && npm install          # first time only
npm run dev                         # http://127.0.0.1:5173, generated engine, no server needed
npm run build                       # static site in frontend/dist (what Netlify publishes)

# Excel reference engine (Mac + Excel):
python3 backend/server.py           # from 03_Dashboard/: serves the API and frontend/dist on :8765
npm run dev:excel                   # in frontend/: UI that calculates through Excel
npm run build:excel                 # a dist that uses Excel (then open http://127.0.0.1:8765)
```

## Regenerate and validate the model (only if the workbook changes)
```bash
python3 model/generator/build.py              # audit + cross-check + write sam-coefficients.json
python3 model/generator/build.py --check      # is the committed file up to date? (exit 1 if not)
python3 model/validation/compare_excel.py     # Mac + Excel, about 4 min: 26 scenarios vs real Excel
```
The generator refuses (writes nothing, lists the cells) if a formula in the chain changes, a mapped sector code
differs from `mapping.json`, or any intermediate value disagrees with Excel's cached value. After regenerating, run
the comparison, commit both JSON files, and push. The frontend tests then replay the new Excel results.

## Tests
```bash
cd frontend && npm test && npm run build             # 85 tests: engine vs every Excel scenario, validation, config, routes
python3 -m unittest discover -s model/tests -v       # 16 tests: generator, audit rejections, determinism (from 03_Dashboard/)
python3 -m unittest discover -s backend/tests -v     # 20 tests: validation + real Excel golden runs (~50 s)
```

Manual click-through checklist:
1. The cover has one button, **เริ่มต้นใช้งาน**, which opens Project Information. That page shows hub budgets
   25,000 / 5,000 / 37,000 and its **วิเคราะห์ผลกระทบ →** button opens the impact page. The MOPH seal is at the top left.
2. The impact page shows exactly 7 fields with the base case. The total is 55,110.4, and the hub subtotals are
   25,000 / 5,000 / 25,110.4.
3. **คำนวณผลกระทบ** shows GDP Change **0.3815%** and Total Impact **161,424.28 ล้านบาท** at once (Excel mode: about 10 s).
4. Change a field: it gets a "ปรับแล้ว" tag, and results become "ไม่เป็นปัจจุบัน". Clinical Trial 6,000 gives
   "เกินงบประมาณศูนย์กลาง 1,750 ล้านบาท" (warning only) and 0.3969% / 167,293.73 ล้านบาท (same as Excel).
5. Type `-5` or `abc`: you get an inline error, and Calculate is disabled.
6. **คืนค่าเริ่มต้น** restores all 7 defaults. Refreshing the page keeps you on the same page.

## Deploying (GitHub → Netlify)
| Piece | Role | Status |
|---|---|---|
| **GitHub** `M-Sullivan007/MOPH-Medical-Hub-Dashboard` (private) | Source, generated model, history. No workbook or documents. | `main` |
| **Netlify** | Builds `frontend/` on every push (tests first), publishes `frontend/dist`. Static, no server. | **Prepared, not connected.** Needs project-lead/MOPH approval. |
| **Excel backend** | Local reference engine and validation only. Not needed by the site. | Mac only |

The site sends no data anywhere: calculations run in the visitor's browser. The site contains the 12 coefficients and the
Thai text, not the SAM matrix or the workbook. `netlify.toml` sends `noindex` and strict security headers.

**After approval, to connect:**
1. Go to app.netlify.com → **Add new site → Import an existing project → GitHub**. Authorise the Netlify GitHub app
   for **only** `MOPH-Medical-Hub-Dashboard`.
2. Pick branch `main`. Netlify reads `netlify.toml` (base `frontend`, command `npm test && npm run build`, publish `dist`,
   Node 22). Leave the form fields as detected and add no environment variables.
3. Deploy. Check the preview URL: run checklist items 1–6 and confirm the response headers include `X-Robots-Tag: noindex`.
4. Optional: enable **Deploy Previews** for pull requests, so changes are checked on a preview URL before reaching `main`.
   Netlify's password protection needs a paid plan. Without it, anyone with the URL can open the site.

## Limitations
- The coefficients represent the current workbook only. If the workbook changes, regenerate and re-validate (see above).
- The dashboard treats the 7 inputs as independent. In the workbook, C7 and C9 are formulas
  (C7 = C6/0.85×0.15, C9 = 0.25×C8/0.75). Both engines use the typed values instead, as the Excel engine always has.
- **Workbook finding:** `Exogenous demand shock vector!AE79 = Input!J36` puts sector 31's shock a second time, in sector
  30's column, so Excel would count a sector-31 shock twice. No dashboard input maps to sector 31, so results are
  unaffected. The generator reproduces Excel as-is and prints a warning. Raise this with the model owner.
- "%GDP" is relative to SAM base-year value added (Output!K47 ≈ 17.57 trillion baht). It is not a forecast.
- The workbook labels the Output rows 55–62 "หน่วย: ล้านบาท", but the values are in baht. The dashboard follows the values.
