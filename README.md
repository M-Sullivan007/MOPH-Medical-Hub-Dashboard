# Thailand Medical Hub — SAM Investment Impact Dashboard

A Thai-language dashboard with **3 hub budget inputs** (split automatically into 16 SAM sectors with fixed ratios) and **2 outputs** (GDP change = `Output!G62`,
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
  model/generated/sam-coefficients.json   (committed: 16 sectors × 2 coefficients + provenance)
        +  model/mapping.json             (committed, hand-edited: 3 hub inputs, 16 fixed ratios + Excel rows, outputs, Thai labels)
        ▼
  frontend/ (React + Vite)  ──  src/model/engine.ts: allocate hubs → sectors, C62 = Σ amount × coefficient, G62 likewise
        ▼
  static site (frontend/dist) → Netlify (prepared, not connected)

  Reference engine (local Mac only): backend/ drives Microsoft Excel on a temp copy of the workbook.
  model/validation/compare_excel.py runs both engines on 19 hub-level scenarios; the frontend tests replay them.
```
Why this works: the audit proves both outputs are **linear** in the sector shocks with no fixed term. The workbook's chain is
SUMIF → shock vector → `MMULT(MINVERSE(I−A), shock)` → sums. Each allocated sector amount therefore contributes
`amount × coefficient(sector)`.

The coefficients are computed from the SAM itself, not fitted to sample runs. They are validated against real Excel:
19/19 scenarios agree to ≤ 5.4e-16 relative (2026-10-29), while the tolerance is 1e-12.

| Folder | Role |
|---|---|
| `model/mapping.json` | Source of truth for the 3 hub inputs (defaults, Thai labels), the fixed allocation ratios (`allocations`: hub, sector, ratio, Excel row), the cleared old input cells, and the outputs. Read by backend, frontend and generator. |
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
| วิเคราะห์ผลกระทบ (Impact Analysis) | `#/dashboard` | One budget per hub with hub-budget checks and a read-only sector allocation table, Reset and Calculate, then GDP change and total impact below, and a card that opens the yearly page |
| ผลกระทบรายปี (Yearly impact) | `#/yearly` | Splits each hub's calculated budget into Year 1–3 (Y1/Y2 in %, Y3 automatic), runs the SAM once per year, then shows 3 year cards, a comparison table, the project-level summary (from stage 1) and the comparison with the fixed R&D-led reference case |

## Inputs and allocation (verified against the workbook)
Users enter 3 hub budgets in million THB (defaults = hub ceilings = the R&D-led reference case since 2026-12-02:
Service 20,615.93 / R&D 21,880.33 / Product 20,933.07, total 63,429.33; before: 25,000 / 5,000 / 37,000).
Each budget is split with **fixed ratios** (`allocations` in `model/mapping.json`; supplied 2026-10-29). The ratios are
checked on load (each hub must sum to 1 within 1e-12; no missing, duplicate or shared sectors) and are never normalised:
a bad configuration stops the calculation with an error. Formula: `sector amount = hub budget × ratio` (full precision;
the UI rounds to 2 decimals for display only). Allocation code: `frontend/src/lib/allocation.ts` and its mirror `backend/allocation.py`.

In Excel, each amount goes into a spare row of the workbook's own input table `InputImpact` on the temp copy:
`Input!C{row}` = amount in baht, `Input!D{row}` = sector code. `Input!J` then sums by sector (`SUMIF`) and feeds the shock
vector, exactly as for the old inputs. The old input cells `Input!C6:C12` are written as 0 on every run, so the stored
scenario (and the C7 formula) can never add to the result. After Excel recalculates, the engine re-reads every written
cell and `Input!J` for the 16 sectors, and refuses to show a result if anything differs.

| Hub | Sector | Ratio | Excel row (C = baht, D = code) |
|---|---|---:|---|
| Service | 26 โรงพยาบาล | 0.440 | 13 |
| Service | 27 สถานพยาบาล บ้านพัก หรือสถานพักฟื้น | 0.003 | 14 |
| Service | 28 คลินิกและบริการดูแลสุขภาพผู้ป่วยนอก | 0.161 | 15 |
| Service | 29 ผู้ให้บริการเสริม | 0.059 | 16 |
| Service | 30 โครงการสาธารณสุขและส่งเสริมสุขภาพ | 0.025 | 17 |
| Service | 31 บริหารจัดการด้านสาธารณสุข (counted twice by the workbook, see Limitations) | 0.058 | 18 |
| Service | 32 ประกันภัยภาคเอกชนที่เกี่ยวกับสุขภาพ | 0.088 | 19 |
| Service | 33 ผู้ให้บริการสุขภาพรอง | 0.108 | 20 |
| Service | 36 สปาและนวดเพื่อสุขภาพ | 0.024 | 21 |
| Service | 37 ศูนย์ฟิตเนส | 0.034 | 22 |
| Product | 34 ผลิตภัณฑ์ที่ใช้รักษาโรค | 0.231 | 23 |
| Product | 35 ผลิตภัณฑ์อื่น ๆ ที่เกี่ยวข้องกับการแพทย์ | 0.506 | 24 |
| Product | 38 ผลิตภัณฑ์อื่น ๆ ที่เกี่ยวข้องกับสุขภาพ | 0.070 | 25 |
| Product | 39 ขายส่งและขายปลีกผลิตภัณฑ์สุขภาพ | 0.193 | 26 |
| R&D | 40 วิจัยและพัฒนาด้านสุขภาพ | 0.310 | 27 |
| R&D | 41 การศึกษาด้านสุขภาพ | 0.690 | 28 |
| — | old inputs `Input!C6:C12` | — | written as 0 |

| Output | Cell | Workbook definition | Unit |
|---|---|---|---|
| GDP Change | `Output!G62` | `=O47` = `N47/K47`: total VA impact ÷ SAM base-year VA ("%GDP") | fraction (shown as %) |
| Total Impact | `Output!C62` | `=SUM(C57:C61)`: total gross-output impact, sectors 1–42 | baht (shown as million THB) |

Golden values (base case 25,000 / 5,000 / 37,000, real Excel 2026-10-29, corrected workbook sha256 `eb3c7bac…`): C62 = 194,721,277,089.40045 baht,
G62 = 0.004799161324386697 → **0.480% / 194,721.28 ล้านบาท** (GDP change is shown with 3 decimals; calculations stay full precision). (The 7-input design's golden 161,424,279,558.79 no longer applies.)
Golden R (R&D-led defaults 20,615.93 / 21,880.33 / 20,933.07, real Excel 2026-12-02, same workbook): C62 = 192,855,188,351.5799 baht,
G62 = 0.004999964487474857 → **0.500% / 192,855.19 ล้านบาท**.

**Yearly analysis.** Each year is a separate run of the same calculation on that year's amounts (no carry-over: the browser
engine is a pure function; the Excel engine uses a fresh copy of the workbook per run). The SAM is linear and static, so the
three yearly impacts add up to the project-level impact; this is shown only as a check. Yearly GDP change is a base-year
multiplier effect, not a growth forecast, and is never summed.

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
python3 model/validation/compare_excel.py     # Mac + Excel, about 3 min: 19 scenarios vs real Excel
```
The generator refuses (writes nothing, lists the cells) if a formula in the chain changes, an allocation row
(`Input!C/D13:28`) is not empty in the workbook, or any intermediate value disagrees with Excel's cached value. After regenerating, run
the comparison, commit both JSON files, and push. The frontend tests then replay the new Excel results.

## Tests
```bash
cd frontend && npm test && npm run build             # 90 tests: allocation (Tests A–E), engine vs every Excel scenario, validation, config, routes
python3 -m unittest discover -s model/tests -v       # 17 tests: generator, audit rejections, determinism (from 03_Dashboard/)
python3 -m unittest discover -s backend/tests -v     # 28 tests: validation, allocation, real Excel runs incl. cell read-back and yearly isolation (1–8 min, Excel speed varies)
```

Manual click-through checklist:
1. The cover has one button, **เริ่มต้นใช้งาน**, which opens Project Information. That page shows hub budgets
   20,615.93 / 21,880.33 / 20,933.07 and its **วิเคราะห์ผลกระทบ →** button opens the impact page. The MOPH seal is at the top left.
2. The impact page shows exactly 3 fields (one per hub) with 20,615.93 / 21,880.33 / 20,933.07; the total is 63,429.33. Opening
   "การจัดสรรเข้าสาขาการผลิต" shows each sector's ratio and amount, a total equal to the hub budget, and a green
   reconciliation tag. Typing 1,000 into R&D shows 310 / 690 at once, without calculating.
3. **คำนวณผลกระทบ** shows GDP Change **0.500%** and Total Impact **192,855.19 ล้านบาท** at once (Excel mode: about 10 s).
4. Change a field: it gets a "ปรับแล้ว" tag, and results become "ไม่เป็นปัจจุบัน". R&D 22,000 gives
   "เกินงบประมาณศูนย์กลาง 119.67 ล้านบาท" (warning only; Calculate stays enabled).
5. Type `-5` or `abc`: you get an inline error, and Calculate is disabled.
6. **คืนค่าเริ่มต้น** restores the 3 defaults. Refreshing the page keeps you on the same page.
7. After calculating, **วิเคราะห์ผลกระทบรายปี →** opens `#/yearly`. Enter Service 20/40, R&D 50/30, Product 40/30: Year 3 shows
   40 / 20 / 30% and the amounts 4,123.19 / 8,246.37 / 8,246.37 (Service). 60 + 50 is rejected and the button is disabled.
   No year selector: the missing year is detected. Clear Service Year 3: Year 3 becomes an empty input again and the status shows
   "กรอกอีก 1 ปี". Type Year 2 = 40: Year 3 shows "คำนวณอัตโนมัติ" 40.00%. "0" counts as an entry (0 + 60 → 40).
8. **คำนวณผลกระทบรายปี** gives Year 1–3 GDP change 0.187% / 0.167% / 0.146% and total impact 71,944.34 / 64,081.61 /
   56,829.23 ล้านบาท in the three year cards (there is no yearly comparison table or reconciliation card since 2026-12-03).
   The project summary shows 3 cards (63,429.33 / 0.500% / 192,855.19),
   and the R&D-led comparison shows the reference's 0.500% / 192,855.19 as soon as the page opens.
9. Go back, change a hub budget: the yearly button is disabled; after recalculating, the yearly page keeps the
   percentages, updates the amounts and hides the old yearly results until you calculate again.

## Deploying (GitHub → Netlify)
| Piece | Role | Status |
|---|---|---|
| **GitHub** `M-Sullivan007/MOPH-Medical-Hub-Dashboard` (private) | Source, generated model, history. No workbook or documents. | `main` |
| **Netlify** | Builds `frontend/` on every push (tests first), publishes `frontend/dist`. Static, no server. | **Prepared, not connected.** Not approved yet (project lead, 2026-10-23). Do not connect until explicit approval. |
| **Excel backend** | Local reference engine and validation only. Not needed by the site. | Mac only |

The site sends no data anywhere: calculations run in the visitor's browser. The site contains the 32 coefficients, the allocation ratios and the
Thai text, not the SAM matrix or the workbook. `netlify.toml` sends `noindex` and strict security headers.

**After approval, to connect:**
1. Go to app.netlify.com → **Add new site → Import an existing project → GitHub**. Authorise the Netlify GitHub app
   for **only** `MOPH-Medical-Hub-Dashboard`.
2. Pick branch `main`. Netlify reads `netlify.toml` (base `frontend`, command `npm test && npm run build`, publish `dist`,
   Node 22). Leave the form fields as detected and add no environment variables.
3. Deploy. Check the preview URL: run checklist items 1–6 and confirm the response headers include `X-Robots-Tag: noindex`.
4. Optional: enable **Deploy Previews** for pull requests, so changes are checked on a preview URL before reaching `main`.
   Netlify's password protection needs a paid plan. Without it, anyone with the URL can open the site. The project lead
   decided (2026-10-23) that password protection is not required.

## Limitations
- The coefficients represent the current workbook only. If the workbook changes, regenerate and re-validate (see above).
- The allocation ratios are fixed inputs supplied by the project (2026-10-29), not model results. Sector 25
  (the old Marketplace/Data and Data Platform inputs) is no longer used, and sector 39 now belongs to the Product hub.
- **Workbook correction (2026-10-29, user-authorised):** the original workbook's `Exogenous demand shock vector!AE79 = Input!J36`
  put sector 31's shock a second time, in sector 30's column, so Excel counted it twice. The dashboard workbook has AE79 = 0
  (the only change; original archived in `_backup/`). The generator now rejects any duplicated or missing sector shock.
  Other copies of the model (main model, BaseCase) may still contain it. Raise this with the model owner.
- "%GDP" is relative to SAM base-year value added (Output!K47 ≈ 17.57 trillion baht). It is not a forecast.
- The workbook labels the Output rows 55–62 "หน่วย: ล้านบาท", but the values are in baht. The dashboard follows the values.
