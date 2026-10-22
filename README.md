# Thailand Medical Hub — SAM Investment Impact Dashboard

A local dashboard with **7 investment inputs** and **2 outputs**. The existing SAM
Excel workbook is the only calculation engine: every result comes from
**Microsoft Excel recalculating the workbook's own formulas**. No economics is
re-implemented in Python or JavaScript.

> Scope: scenario inputs → SAM multiplier results. No GDP forecasting and no
> annual or future-year effects.

**Status: working prototype.** It was built for the MOPH Medical Investment Hub study, and the UI is still being revised
with the project lead. The SAM workbook and the project documents are **not** in this repository (see
[Local configuration](#local-configuration)). Working notes for Claude Code are in `CLAUDE.md`.

Repository layout:
```
backend/    Python 3 stdlib server, input validation, Excel-for-Mac driver (AppleScript), xlsx reader, tests
frontend/   React 18 + TypeScript + Vite UI (Thai), Vitest unit tests
CLAUDE.md   working guide: where to change what, invariants, requirement status
```

## Pages
The app has three pages, with hash routes so the browser's back button works. The UI is in Thai.

| Page | Route | What it shows |
|---|---|---|
| Cover | `#/` | Project title, short introduction, one button "เริ่มต้นใช้งาน" that opens Project Information |
| Project Information | `#/introduction` | Background, objectives, the three hubs with their budgets, SAM method, limitations, sources (copy and hub budgets in `frontend/src/content/introduction.ts`); its Next button opens วิเคราะห์ผลกระทบ |
| วิเคราะห์ผลกระทบ (Impact Analysis) | `#/dashboard` | GDP Change (G62) and Total Impact (C62) on top with result status (base/modified, up to date/outdated); below them the 7 inputs grouped by hub, subtotals, total, Reset and Calculate Impact |

The old routes `#/input` and `#/output` open the dashboard. The top bar shows the official MOPH seal
(`frontend/src/assets/moph-seal.png`, copied unaltered from the project's Inception report).
Inputs and results live in one state above the pages, so moving between pages never resets them.
The visual design follows the OSMEP Market Precision dashboard (tokens in `frontend/src/styles/tokens.css`).

## How a calculation works
1. The browser sends the 7 values (million THB) to the local Python server.
2. The server validates them: exactly 7 known fields, numbers, ≥ 0, ≤ 1,000,000 m.
3. It copies the workbook to a uniquely named temp file inside Excel's sandbox
   folder (`~/Library/Containers/com.microsoft.Excel/Data/tmp/moph-sam/`).
4. `backend/recalc.applescript` makes Excel do the following, touching only that copy:
   - open the copy, with external links not updated;
   - write `Input!C6:C12` (million × 1,000,000 = baht, the workbook's unit);
   - run a full rebuild recalculation (`calculate full rebuild`);
   - save the copy and close it.
5. Python reads `Output!G62`, `Output!C62` and the 7 input cells back from the
   saved copy, with full precision. It checks that the inputs match what was sent,
   deletes the copy and returns the results.

The original workbook is only ever copied, never opened in Excel and never written.
Calculations are serialised, one at a time, because Excel is a single app instance.

## Mappings (verified against the workbook, 2026-10-20)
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

| Output | Cell | Workbook definition | Workbook unit |
|---|---|---|---|
| GDP Change | `Output!G62` | `=O47` = `N47/K47`, i.e. total VA impact ÷ SAM baseline VA (header "%GDP") | fraction (shown as %) |
| Total Impact | `Output!C62` | `=SUM(C57:C61)`, total gross-output impact, sectors 1–42 | baht (shown as million THB) |

All mappings live in one file: `backend/config.py`.

## Requirements
- macOS with **Microsoft Excel** installed (tested with 16.73).
- Python 3.10+ (standard library only; nothing to `pip install`).
- Node.js 18+ (LTS), only needed for the frontend.
- The workbook at `../../SAM ใหม่ใกล้ฉัน.xlsx`, relative to this folder. It stays outside
  the repo on purpose (TOR §11: confidential, MOPH-owned).
- On the first calculation, macOS asks whether Terminal may **control Microsoft Excel**. Click OK.
  If you clicked "Don't Allow", go to System Settings → Privacy & Security → Automation.

## Local configuration
- **Workbook.** `WORKBOOK_PATH` in `backend/config.py` points to `SAM ใหม่ใกล้ฉัน.xlsx`, three folders up
  from `backend/` (the folder that contains this repo's parent). Get the file from the project team through an approved
  channel and put it there, or change that one line locally. Never commit the workbook: `.gitignore` excludes all
  spreadsheet and document formats.
- There are no API keys or `.env` files. The server binds to 127.0.0.1:8765 only.
- `/api/health` reports whether the workbook was found.

## Run (development)
Open two terminal tabs in the `03_Dashboard` folder:

```bash
# Tab 1: calculation server (http://127.0.0.1:8765)
python3 backend/server.py

# Tab 2: dashboard UI (http://127.0.0.1:5173)
cd frontend
npm install        # first time only
npm run dev
```

## Run (built version, one server)
```bash
cd frontend && npm run build && cd ..
python3 backend/server.py      # then open http://127.0.0.1:8765
```

## Tests
```bash
python3 -m unittest discover -s backend/tests -v   # ~75 s; drives real Excel
python3 backend/spike_excel.py                     # quick golden check (2 runs)
cd frontend && npm test && npm run build           # logic tests + type-check + build
```

Manual click-through checklist:
1. The cover opens with one button, **เริ่มต้นใช้งาน**, which goes to Project Information (hub budgets 25,000 / 5,000 / 37,000,
   no per-branch budget list). Its **วิเคราะห์ผลกระทบ →** button opens the impact page. The MOPH seal is at the top left.
2. The dashboard shows the two result cards ("ยังไม่ได้คำนวณ") and exactly 7 fields with the base case; the total is
   55,110.4 and the hub subtotals are 25,000 / 5,000 / 25,110.4.
3. Click **คำนวณผลกระทบ**. The button shows "กำลังคำนวณ…"; after about 5–9 s the cards on the same page show
   GDP Change **0.3815%** and Total Impact **161,424.28 ล้านบาท**, tagged "ผลลัพธ์: กรณีฐาน" and "เป็นปัจจุบัน".
4. Change one field. It gets a "ปรับแล้ว" tag; the header says "ฉากทัศน์ที่ปรับแล้ว"; both cards are struck through as
   "ไม่เป็นปัจจุบัน", and a gold dot appears on the "วิเคราะห์ผลกระทบ" tab. The field shows only its default for reference (no +/− amount).
   Budgets are checked per hub: e.g. Clinical Trial 6,000 puts R&D at 6,750 → "เกินงบประมาณศูนย์กลาง 1,750 ล้านบาท"
   (warning only; Calculate stays enabled). The base case shows คงเหลือ 0 / 0 / 11,889.6.
5. Type `-5` or `abc`. You get an inline error, the total shows "—", and Calculate is disabled.
6. Go to the introduction and back. Inputs and results are kept.
7. Click **คืนค่าเริ่มต้น**. All 7 defaults return, and the message says whether you need to recalculate.

Golden tests use Excel's own cached results:
- **A.** The base-case inputs give C62 = 161,424,279,558.78577 baht and G62 = 0.0038153380703427582.
  These equal the cached values in `SAM BaseCase.xlsx`, which has the same SAM and the same 7 inputs.
- **B.** The workbook's stored scenario gives C62 = 212,205,653,549.28036 and G62 = 0.0049963794606525981.

## Limitations
- Mac + Excel only. Each calculation takes about 8–9 s, because Excel opens, recalculates and saves.
- The dashboard treats the 7 inputs as independent. In the original workbook, C7 and C9 are
  formulas (C7 = C6/0.85×0.15 and C9 = 0.25×C8/0.75). These formulas are replaced with
  values **in the temp copy only**.
- "%GDP" is relative to the SAM base-year value added (Output!K47 ≈ 17.57 trillion baht).
  It is not a forecast GDP.
- The workbook labels the Output row 55–62 table "หน่วย: ล้านบาท", but its values are in baht.
  The dashboard follows the values.
- The server listens on 127.0.0.1 only. Don't deploy or push data without approval (TOR §11).

## Source control and hosting
| Piece | Role | Status |
|---|---|---|
| **GitHub** (private repo) | Source code and history only. No workbook, data or documents. | Main branch is `main`. |
| **Netlify** (possible later) | Could host the built frontend (`frontend/`: build `npm run build`, publish `frontend/dist`). | Not configured. Needs project-lead/MOPH approval. |
| **Python backend** | Runs the calculation by driving desktop Excel for Mac. | **Cannot run on Netlify.** It needs a Mac with Excel and the workbook. |

A Netlify-hosted frontend on its own can't calculate anything. The UI calls `/api/calculate` on the same origin, and a
hosted page would have no backend behind it. Hosting the full app needs one of these:
- a validated hosting strategy for the Excel backend; or
- a separately validated engine that matches the Excel golden tests above.

Either way, it needs approval first. Until then the app runs locally only.
