# model/: Excel → generated SAM engine

Turns the SAM workbook into `generated/sam-coefficients.json`, which the dashboard uses to calculate in the browser.
Excel stays the source of truth: the generator verifies the workbook's formulas and reproduces its numbers, and the
validation suite proves the result against real Excel.

```
mapping.json          hand-edited: 3 hub inputs, fixed allocation ratios (hub, sector, ratio, Input row), cleared cells, outputs
generator/
  workbook.py         read .xlsx cached values + formulas (shared formulas expanded); stdlib only
  audit.py            verify every cell of the C62/G62 chain against exact templates; anything else = error
  transform.py        SAM_Health → A → I−A → inverse (Gauss-Jordan); cross-check vs Excel's cached values;
                      per-sector coefficients
  build.py            CLI (below)
generated/sam-coefficients.json   output: coefficients + provenance + check results (never edit by hand)
validation/
  compare_excel.py    Mac + Excel: 26 scenarios through Excel and the coefficients
  excel-comparison.json   last report (inputs and the two outputs only; replayed by the frontend tests)
tests/test_generator.py
```

## Commands (from `03_Dashboard/`)
| Command | What it does |
|---|---|
| `python3 model/generator/build.py` | Generate from the default workbook (`03_Dashboard/SAM ใหม่ใกล้ฉัน.xlsx`, or `$MOPH_SAM_WORKBOOK`) |
| `python3 model/generator/build.py --workbook PATH --out PATH` | Use other paths |
| `python3 model/generator/build.py --check` | Exit 1 if the committed JSON differs from a fresh build |
| `python3 model/validation/compare_excel.py` | Excel comparison (about 4 min). Exit 1 on any difference > 1e-12 |
| `python3 -m unittest discover -s model/tests -v` | Generator tests (workbook tests skip if the file is absent) |

Exit code 1 means nothing was written, and the report lists every failing cell.

## What the generator accepts and refuses
**It accepts** changed *values* in `SAM_Health` (rows/cols 2–134), base-year VA (`Output!K5:K46`) and the stored scenario.
After any of these, regenerate and run `compare_excel.py`.

**It refuses** any formula in the chain that differs from the verified templates. That includes:
- the Matrix-A, I−A, MINVERSE and MMULT ranges;
- shock-vector cells that are not `=Input!J…`;
- the Output F/J/N/K, C57:C61, C62, N47, K47, O47 and G62 cells;
- the SAM_Health rows 135/138/139/146.

It also refuses:
- an allocation row (`Input!C/D` rows 13–28) that is not empty (the dashboard writes the amount and sector code there);
- any amount in `Input!C29:C45` (it would add a fixed term);
- external links or defined names used by formulas;
- macros;
- any cross-check above tolerance: 1e-9 for the matrices, 1e-12 for per-sector impacts and outputs.

A structural model change therefore needs a developer to review it and extend `audit.py`/`transform.py`, then re-validate.

## Provenance and determinism
The JSON records:
- the schema and generator versions;
- the workbook file name and sha256;
- a hash of the model-relevant mapping (hubs, ratios, sectors, rows, cleared and output cells; not the labels);
- the maximum relative difference of each cross-check;
- any warnings.

It has sorted keys and no timestamps, so the same inputs always give identical bytes. A label edit in `mapping.json`
does **not** require regeneration.

## Results (2026-10-22, workbook sha256 `83a3a19f…`)
- About 53,000 formula cells verified.
- Cross-checks vs Excel's cached values: max 1.2e-15 (the inverse); everything else ≤ 6e-16.
- Excel comparison: 26/26 scenarios within 1e-12; the largest difference was 7.5e-16.

## Results (2026-10-29, workbook sha256 `42bcb323…`, 3 hub inputs / 16 sectors)
- Coefficients for 16 sectors (26–41). The 5 sectors shared with the old design are bit-identical to the 2026-10-22 build.
- Excel comparison: 19/19 hub-level scenarios within 1e-12; the largest difference was 5.3e-16.
- **Rejected:** a shock cell outside its own COM_D row/column, or a sector placed other than once. The original workbook's `AE79 = Input!J36` (sector 31 twice) was corrected to 0 on 2026-10-29 (see the main README, Limitations).
