"""Split each hub budget across its SAM sectors with the fixed ratios in model/mapping.json.

Same rules as frontend/src/lib/allocation.ts. The ratios are configuration: they are
checked, never normalised or adjusted. This is an input step, not economics; the
SAM calculation itself stays in the workbook (or the coefficients generated from it).
"""

import math

RATIO_TOLERANCE = 1e-12      # |sum of a hub's ratios - 1|
RECONCILE_RTOL = 1e-9        # |sum of sector amounts - hub budget| relative to the budget
SECTORS = 42
TABLE_ROWS = (6, 45)         # Input table InputImpact (A5:E45), data rows


class AllocationError(RuntimeError):
    """The allocation configuration or a split result is invalid."""


def check_allocations(mapping: dict) -> None:
    """Raise AllocationError unless every hub's ratios are complete, unique and sum to 1."""
    problems = []
    hubs = [f["id"] for f in mapping["inputs"]]
    allocs = mapping.get("allocations") or []
    cleared_rows = {int(c[1:]) for c in mapping.get("clearedInputCells", [])}
    sectors, rows = set(), set()
    for a in allocs:
        where = f"sector {a.get('sector')!r} ({a.get('hub')!r})"
        if a.get("hub") not in hubs:
            problems.append(f"{where}: unknown hub")
        r = a.get("ratio")
        if isinstance(r, bool) or not isinstance(r, (int, float)) or not math.isfinite(r) or not 0 < r <= 1:
            problems.append(f"{where}: ratio {r!r} must be a number in (0, 1]")
        s = a.get("sector")
        if isinstance(s, bool) or not isinstance(s, int) or not 1 <= s <= SECTORS:
            problems.append(f"{where}: sector must be an integer 1..{SECTORS}")
        elif s in sectors:
            problems.append(f"{where}: sector allocated twice")
        sectors.add(s)
        row = a.get("row")
        if isinstance(row, bool) or not isinstance(row, int) or not TABLE_ROWS[0] <= row <= TABLE_ROWS[1]:
            problems.append(f"{where}: row {row!r} outside table InputImpact")
        elif row in rows or row in cleared_rows:
            problems.append(f"{where}: row {row} already used")
        rows.add(row)
    for h in hubs:
        ratios = [a["ratio"] for a in allocs if a.get("hub") == h and isinstance(a.get("ratio"), (int, float))]
        if not ratios:
            problems.append(f"hub {h}: no sector mapping")
        elif abs(math.fsum(ratios) - 1.0) > RATIO_TOLERANCE:
            problems.append(f"hub {h}: ratios sum to {math.fsum(ratios)!r}, not 1")
    if problems:
        raise AllocationError("การตั้งค่าสัดส่วนการจัดสรรไม่ถูกต้อง: " + "; ".join(problems))


def allocate(budgets_million: dict, allocations: list, baht_per_million: float) -> list:
    """[{hub, sector, row, ratio, baht}] in mapping order. Full precision; no rounding."""
    out = [{"hub": a["hub"], "sector": a["sector"], "row": a["row"], "ratio": a["ratio"],
            "baht": budgets_million[a["hub"]] * baht_per_million * a["ratio"]} for a in allocations]
    for hub, budget in budgets_million.items():
        want = budget * baht_per_million
        got = math.fsum(x["baht"] for x in out if x["hub"] == hub)
        if abs(got - want) > RECONCILE_RTOL * max(1.0, abs(want)):
            raise AllocationError(f"ยอดจัดสรรของ {hub} ({got!r} บาท) ไม่ตรงกับงบประมาณ ({want!r} บาท)")
    return out
