"""Compare the generated coefficients with real Excel on many scenarios (Mac + Excel only).

USAGE (from 03_Dashboard/; takes ~4 minutes, Excel opens temp copies)
    python3 model/validation/compare_excel.py

Every scenario is run through backend/excel_engine.py (an isolated temp copy of the
workbook, recalculated by Microsoft Excel) and through model/generated/sam-coefficients.json.
Writes model/validation/excel-comparison.json (inputs and the two outputs only), which
the frontend tests replay against the TypeScript engine.
Exit 0 = every scenario within tolerance; 1 = at least one difference (investigate it).
"""

import datetime
import hashlib
import json
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(REPO, "backend"))

import config  # noqa: E402
import excel_engine  # noqa: E402
from allocation import allocate  # noqa: E402

COEFFS = os.path.join(REPO, "model", "generated", "sam-coefficients.json")
OUT = os.path.join(HERE, "excel-comparison.json")
# Measured float noise between this engine and Excel is <= 1.2e-15 (matrix inverse);
# 1e-12 leaves ~1000x headroom and is ~10^4x finer than anything the UI displays.
RTOL = 1e-12


def scenarios() -> list:
    ids = [f["id"] for f in config.INPUTS]
    base = {f["id"]: f["default"] for f in config.INPUTS}
    out = [("base case", dict(base)), ("all zero", {i: 0 for i in ids})]
    for i in ids:
        out.append((f"only {i} = 1,000", {j: (1000 if j == i else 0) for j in ids}))
    for i in ids:
        s = dict(base)
        s[i] = round(base[i] * 2, 1)
        out.append((f"base with {i} doubled", s))
    out.append(("previous baseline totals 25,000 / 5,000 / 25,110.4", {"service": 25000, "rnd": 5000, "product": 25110.4}))
    out.append(("R&D over budget (6,000)", {**base, "rnd": 6000}))
    out.append(("mixed changes", {"service": 30000, "rnd": 0, "product": 1234.5}))
    out.append(("all at maximum", {i: config.MAX_INPUT_MILLION for i in ids}))
    out.append(("all 0.1", {i: 0.1 for i in ids}))
    out.append(("fractional", {"service": 12345.6789, "rnd": 0.0001, "product": 98765.4321}))
    rng = random.Random(20261029)
    for n in range(5):
        out.append((f"random {n + 1}", {i: round(rng.uniform(0, 50000), 1) for i in ids}))
    return out


def model(coeffs: dict, inputs_million: dict) -> tuple:
    """Same arithmetic as frontend/src/model/engine.ts: allocate, then sum amount x coefficient."""
    total = gdp = 0.0
    for a in allocate(inputs_million, config.ALLOCATIONS, config.BAHT_PER_MILLION):
        c = coeffs["sectors"][str(a["sector"])]
        total += a["baht"] * c["totalImpactPerBaht"]
        gdp += a["baht"] * c["gdpChangePerBaht"]
    return total, gdp


def rel(a: float, b: float) -> float:
    return 0.0 if a == b else abs(a - b) / max(abs(a), abs(b))


def main() -> int:
    with open(COEFFS, "rb") as f:
        raw = f.read()
    coeffs = json.loads(raw)
    sha = excel_engine.workbook_sha256()
    if sha != coeffs["source"]["workbookSha256"]:
        print("ERROR: the workbook differs from the one the coefficients were generated from. "
              "Run model/generator/build.py first.", file=sys.stderr)
        return 1
    rows, failed = [], 0
    print(f"{'scenario':42} {'C62 rel diff':>13} {'G62 rel diff':>13}")
    for name, inputs in scenarios():
        excel = excel_engine.calculate({k: float(v) for k, v in inputs.items()})["results"]
        ours = model(coeffs, inputs)
        ex = (excel["totalImpact"]["value"], excel["gdpChange"]["value"])
        d = (rel(ours[0], ex[0]), rel(ours[1], ex[1]))
        ok = max(d) <= RTOL
        failed += not ok
        print(f"{name:42} {d[0]:13.2e} {d[1]:13.2e} {'ok' if ok else 'FAIL'}")
        rows.append({"name": name, "inputsMillion": inputs,
                     "excel": {"totalImpact": ex[0], "gdpChange": ex[1]},
                     "model": {"totalImpact": ours[0], "gdpChange": ours[1]},
                     "relativeDifference": {"totalImpact": d[0], "gdpChange": d[1]}, "pass": ok})
    report = {
        "about": "Excel (backend/excel_engine.py) vs generated coefficients; outputs only.",
        "date": datetime.date.today().isoformat(),
        "excelVersion": excel_engine.excel_version(),
        "workbookSha256": sha,
        "coefficientsSha256": hashlib.sha256(raw).hexdigest(),
        "relativeTolerance": RTOL,
        "scenarios": rows,
        "passed": len(rows) - failed,
        "failed": failed,
    }
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    print(f"\n{len(rows) - failed}/{len(rows)} scenarios within {RTOL:.0e}. Wrote {os.path.relpath(OUT, REPO)}.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
