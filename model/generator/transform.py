"""Rebuild the SAM multiplier model from SAM_Health data, check every step against
the values Excel cached in the workbook, and derive per-sector coefficients.

Both dashboard outputs are linear in the inputs (the audit proves the chain), so
for a mapped sector s and an amount x (baht) placed on it:
  Output!C62 += x * total_per_baht[s]
  Output!G62 += x * gdp_per_baht[s]
"""

from audit import FIRST, LAST, N, SECTORS, SHOCK_ROW0, VA_ROWS, Structure
from workbook import Workbook

MATRIX_RTOL = 1e-9   # Matrix-A, I-A and the inverse vs Excel's cached values
RESULT_RTOL = 1e-12  # per-sector impacts, C62 and G62 vs Excel's cached values


class CheckError(RuntimeError):
    def __init__(self, problems):
        self.problems = problems
        super().__init__(f"{len(problems)} cross-check(s) against Excel failed")


def invert(m: list) -> list:
    """Gauss-Jordan inverse with partial pivoting (same maths as MINVERSE)."""
    n = len(m)
    a = [list(row) + [1.0 if i == j else 0.0 for j in range(n)] for i, row in enumerate(m)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(a[r][c]))
        if a[p][c] == 0.0:
            raise ValueError("matrix is singular")
        a[c], a[p] = a[p], a[c]
        piv = a[c][c]
        a[c] = [v / piv for v in a[c]]
        pivot_row = a[c]
        for r in range(n):
            f = a[r][c]
            if r != c and f != 0.0:
                a[r] = [x - f * y for x, y in zip(a[r], pivot_row)]
    return [row[n:] for row in a]


def _rel(a: float, b: float) -> float:
    scale = max(abs(a), abs(b))
    return 0.0 if scale == 0.0 else abs(a - b) / scale


def transform(wb: Workbook, st: Structure, mapping: dict) -> dict:
    problems, checks = [], {}
    sam = wb.sheet("SAM_Health")
    data = [[sam.number(r, c) for c in range(FIRST, LAST + 1)] for r in range(FIRST, LAST + 1)]
    totals = [sum(data[i][j] for i in range(N)) for j in range(N)]

    def compare(label, pairs, rtol, floor=0.0):
        """pairs: iterable of (ours, excel, where). Ignore entries both below `floor` in size."""
        worst, where = 0.0, ""
        for ours, excel, loc in pairs:
            if max(abs(ours), abs(excel)) <= floor:
                d = 0.0 if abs(ours - excel) <= floor else 1.0
            else:
                d = _rel(ours, excel)
            if d > worst:
                worst, where = d, loc
        checks[label] = worst
        if worst > rtol:
            problems.append(f"{label}: max relative difference {worst:.3e} at {where} (limit {rtol:.0e})")

    compare("SAM column totals (row 135)",
            ((totals[j], sam.number(135, FIRST + j), f"col {j}") for j in range(N)), RESULT_RTOL)

    exo = set(st.empty_a_columns)
    a = [[0.0 if j in exo else data[i][j] / totals[j] for j in range(N)] for i in range(N)]
    ia = [[(1.0 if i == j else 0.0) - a[i][j] for j in range(N)] for i in range(N)]
    try:
        inv = invert(ia)
    except ValueError:
        raise CheckError(["I - A is singular: the SAM cannot be inverted"])
    for label, sheet, ours in (("Matrix-A", "Matrix-A", a), ("Matrix (I-A)", "Matrix (I-A)", ia),
                               ("Matrix (I-A) inv (MINVERSE)", "Matrix (I-A) inv", inv)):
        sh = wb.sheet(sheet)
        compare(label, ((ours[i][j], sh.number(FIRST + i, FIRST + j), f"r{FIRST + i}c{FIRST + j}")
                        for i in range(N) for j in range(N)), MATRIX_RTOL, floor=1e-15)

    # VA ratio of each sector (SAM_Health row 146 = (Labor + Capital + INDIRTAX1) / total output).
    va_rows = [r - FIRST for r in VA_ROWS]
    va = {k: (sum(data[r][2 + k - 1] for r in va_rows) * 1000) / (totals[2 + k - 1] * 1000)
          for k in range(1, SECTORS + 1)}
    compare("VA ratios (SAM_Health row 146)",
            ((va[k], sam.number(146, 3 + k), f"sector {k}") for k in range(1, SECTORS + 1)), RESULT_RTOL)
    out = wb.sheet("Output")
    base_va = sum(out.number(4 + k, 11) for k in range(1, SECTORS + 1))  # K5:K46
    compare("Base-year VA (Output!K47)", [(base_va, out.number(47, 11), "K47")], RESULT_RTOL)

    def impacts(shock_by_sector):
        """Excel's chain for a {sector: baht} shock -> (per-sector gross output, C62, G62)."""
        s = [0.0] * N
        for acct, k in st.shock_cells:
            s[acct] += shock_by_sector.get(k, 0.0)
        f = {k: sum(inv[st.output_accounts[k]][m] * s[m] for m in range(N) if s[m]) for k in range(1, SECTORS + 1)}
        c62 = sum(f.values())
        g62 = sum(f[k] * va[k] for k in f) / base_va
        return f, c62, g62

    # The scenario stored in the workbook: compare every intermediate Excel cached.
    inp = wb.sheet("Input")
    stored = {}
    for row in st.input_rows.values():
        k = int(inp.number(row, 4))
        stored[k] = stored.get(k, 0.0) + inp.number(row, 3)
    compare("Input!J sector shocks", ((stored.get(k, 0.0), inp.number(5 + k, 10), f"J{5 + k}")
                                     for k in range(1, SECTORS + 1)), RESULT_RTOL, floor=1e-6)
    f, c62, g62 = impacts(stored)
    compare("Output!F5:F46 gross output impact by sector",
            ((f[k], out.number(4 + k, 6), f"F{4 + k}") for k in f), RESULT_RTOL, floor=1e-6)
    compare("Output!N5:N46 VA impact by sector",
            ((f[k] * va[k], out.number(4 + k, 14), f"N{4 + k}") for k in f), RESULT_RTOL, floor=1e-6)
    compare("Output!C62 (stored scenario)", [(c62, out.number(62, 3), "C62")], RESULT_RTOL)
    compare("Output!G62 (stored scenario)", [(g62, out.number(62, 7), "G62")], RESULT_RTOL)

    sectors = {}
    for s in sorted({int(f["sector"]) for f in mapping["inputs"]}):
        _, total, gdp = impacts({s: 1.0})
        sectors[str(s)] = {"totalImpactPerBaht": total, "gdpChangePerBaht": gdp}

    # Same stored scenario through the coefficients alone (what the dashboard will compute).
    via = [0.0, 0.0]
    for fdef in mapping["inputs"]:
        x = inp.number(st.input_rows[fdef["id"]], 3)
        via[0] += x * sectors[str(fdef["sector"])]["totalImpactPerBaht"]
        via[1] += x * sectors[str(fdef["sector"])]["gdpChangePerBaht"]
    compare("Coefficients vs Output!C62 (stored scenario)", [(via[0], out.number(62, 3), "C62")], RESULT_RTOL)
    compare("Coefficients vs Output!G62 (stored scenario)", [(via[1], out.number(62, 7), "G62")], RESULT_RTOL)

    if problems:
        raise CheckError(problems)
    return {"sectors": sectors, "checks": checks}
