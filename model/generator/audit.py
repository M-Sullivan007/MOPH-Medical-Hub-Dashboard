"""Verify, cell by cell, that the workbook computes Output!C62 and Output!G62 the way
this generator reproduces them. Anything unrecognised is an error, never ignored.

The chain (all sheet/cell positions are checked, not assumed):
  Input!C (baht) + D (sector code), rows of table InputImpact -> Input!J = SUMIF by sector
  (the dashboard writes C6:C12 = 0 and its 16 sector allocations into rows 13-28)
  -> 'Exogenous demand shock vector' cells = Input!J (normally on the diagonal)
  -> 'multiplier effects' = MMULT('Matrix (I-A) inv', shock); AR = row sums
  -> 'Matrix (I-A) inv' = MINVERSE('Matrix (I-A)') = 'Matrix-I' - 'Matrix-A'
  -> 'Matrix-A' = SAM_Health cell / SAM_Health column total (row 135)
  -> Output!F = AU -> AR of one account per sector; C62 = SUM of C57:C61 = SUM of F5:F46
  -> Output!N = F * J (VA ratio = SAM_Health row 146 = row 139 / row 138); G62 = O47 = N47/K47
"""

import re
from collections import Counter
from dataclasses import dataclass, field

from workbook import Workbook, col_letters, split_ref

N = 133                     # SAM accounts: rows/columns 2..134 of the matrix sheets
FIRST, LAST = 2, 134
LAST_COL = col_letters(LAST)  # "ED"
SECTORS = 42
SAM = "SAM_Health"
A_SHEET, I_SHEET, IA_SHEET, INV_SHEET = "Matrix-A", "Matrix-I", "Matrix (I-A)", "Matrix (I-A) inv"
SHOCK, MULT = "Exogenous demand shock vector", "multiplier effects"
SHOCK_ROW0 = 5              # shock and multiplier blocks start at row 5 (account 1)
SHOCK_COLS = (2, 1 + SECTORS)  # B..AQ
VA_ROWS = (2, 3, 126)       # Labor, Capital, INDIRTAX1: SAM_Health row 139 = SUM(r2:r3, r126)*1000


class AuditError(RuntimeError):
    def __init__(self, problems):
        self.problems = problems
        super().__init__(f"{len(problems)} workbook check(s) failed")


@dataclass
class Structure:
    accounts: list                 # 133 account names
    empty_a_columns: list          # account indices whose Matrix-A column is empty (exogenous)
    input_rows: dict               # cleared input cell (C6..C12) -> Input row (the stored scenario)
    shock_cells: list              # (account index m, sector k) for every shock formula cell
    output_accounts: dict          # sector k -> account index whose total impact is Output!F(4+k)
    warnings: list = field(default_factory=list)
    verified: Counter = field(default_factory=Counter)  # pattern -> number of cells checked


def audit(wb: Workbook, mapping: dict) -> Structure:
    problems, verified, warnings = [], Counter(), []

    def expect(sheet, ref, formula, pattern):
        got = wb.sheet(sheet).get(ref).formula
        if got != formula:
            problems.append(f"{sheet}!{ref}: expected ={formula}, found {('=' + got) if got else 'a constant'}")
        else:
            verified[pattern] += 1

    for name in (SAM, A_SHEET, I_SHEET, IA_SHEET, INV_SHEET, SHOCK, MULT, "Input", "Output"):
        if name not in wb.sheets:
            raise AuditError([f"Missing sheet: {name}"])
    if wb.has_vba:
        problems.append("The workbook contains macros (VBA); they are not supported")

    # Nothing may use external links or defined names: their values are not in this file.
    all_formulas = [(s.name, ref, c.formula) for s in wb.sheets.values() for ref, c in s.cells.items() if c.formula]
    for sname, ref, f in all_formulas:
        if re.search(r"\[\d+\]", f):
            problems.append(f"{sname}!{ref}: uses an external workbook link")
        for dn in wb.defined_names:
            if re.search(r"(?<![A-Za-z0-9_.])" + re.escape(dn) + r"(?![A-Za-z0-9_])", f):
                problems.append(f"{sname}!{ref}: uses the defined name {dn}")

    sam = wb.sheet(SAM)
    accounts = [sam.at(1, c).value for c in range(FIRST, LAST + 1)]

    # SAM_Health: numeric data block, column totals, output/VA rows and VA ratios.
    for r in range(FIRST, LAST + 1):
        for c in range(FIRST, LAST + 1):
            cell = sam.at(r, c)
            if cell.formula is not None or not (cell.value is None or isinstance(cell.value, float)):
                problems.append(f"{SAM}!{col_letters(c)}{r}: data must be a number, found {cell.formula or cell.value!r}")
    for c in range(FIRST, LAST + 1):
        L = col_letters(c)
        expect(SAM, f"{L}135", f"SUM({L}2:{L}134)", "SAM column total")
    for k in range(1, SECTORS + 1):
        L = col_letters(3 + k)  # D..AS = SEC1..SEC42
        expect(SAM, f"{L}138", f"{L}135*1000", "SAM output (baht)")
        expect(SAM, f"{L}139", f"SUM({L}2:{L}3,{L}126)*1000", "SAM value added (baht)")
        expect(SAM, f"{L}146", f"{L}139/{L}138", "SAM VA ratio")

    # Matrix-A: share of each column total; an empty column is an exogenous account (A = 0).
    a = wb.sheet(A_SHEET)
    empty_cols = []
    for c in range(FIRST, LAST + 1):
        L = col_letters(c)
        cells = [a.at(r, c) for r in range(FIRST, LAST + 1)]
        if all(x.formula is None and x.value in (None, 0.0) for x in cells):
            empty_cols.append(c - FIRST)
            verified["Matrix-A empty (exogenous) column"] += 1
            continue
        for r in range(FIRST, LAST + 1):
            expect(A_SHEET, f"{L}{r}", f"SAM_Health!{L}{r}/SAM_Health!{L}$135", "Matrix-A coefficient")
    if empty_cols:
        names = [accounts[i] for i in empty_cols]
        if names != ["Gov", "ROW", "KA"]:
            warnings.append(f"Exogenous accounts (empty Matrix-A columns) are {names}, expected Gov, ROW, KA")

    ident = wb.sheet(I_SHEET)
    for r in range(FIRST, LAST + 1):
        for c in range(FIRST, LAST + 1):
            cell = ident.at(r, c)
            if cell.formula is not None or (cell.value or 0.0) != (1.0 if r == c else 0.0):
                problems.append(f"{I_SHEET}!{col_letters(c)}{r}: must be the identity matrix")
    verified["Matrix-I identity cell"] += N * N
    for r in range(FIRST, LAST + 1):
        for c in range(FIRST, LAST + 1):
            ref = f"{col_letters(c)}{r}"
            expect(IA_SHEET, ref, f"'Matrix-I'!{ref}-'Matrix-A'!{ref}", "I-A cell")

    rng = f"B2:{LAST_COL}134"
    inv = wb.sheet(INV_SHEET).get("B2")
    if inv.formula != f"MINVERSE('Matrix (I-A)'!{rng})" or inv.array_ref != rng:
        problems.append(f"{INV_SHEET}!B2: expected array =MINVERSE('Matrix (I-A)'!{rng}) over {rng}")
    else:
        verified["MINVERSE"] += 1

    # Input: 7 mapped cells, sector codes, the SUMIF per sector and no other contributions.
    inp = wb.sheet("Input")
    table = wb.tables.get("InputImpact")
    if not table or table["sheet"] != "Input" or table["columns"][2:4] != ["มูลค่า (บาท)", "รหัสสาขา"]:
        problems.append("Input: table InputImpact (… มูลค่า (บาท), รหัสสาขา …) not found as expected")
        t_first, t_last = 6, 45
    else:
        r1, _ = split_ref(table["ref"].split(":")[0])
        r2, _ = split_ref(table["ref"].split(":")[1])
        t_first, t_last = r1 + 1, r2
    # The old input cells: the stored scenario lives here; the dashboard writes them as 0.
    input_rows = {}
    for cell in mapping["clearedInputCells"]:
        row, col = split_ref(cell)
        if col != 3 or not t_first <= row <= t_last:
            problems.append(f"mapping: cleared cell {cell} is not in column C of table InputImpact")
        input_rows[cell] = row
    # Allocation rows: the dashboard fills C (baht) and D (sector code); both must be empty here.
    alloc_rows = set()
    for a in mapping["allocations"]:
        row = a["row"]
        if not t_first <= row <= t_last:
            problems.append(f"mapping: sector {a['sector']} row {row} is outside table InputImpact")
        for col, letter in ((3, "C"), (4, "D")):
            cell = inp.at(row, col)
            if cell.value not in (None, "") or cell.formula:
                problems.append(f"Input!{letter}{row}: must be empty (the dashboard writes sector {a['sector']} here)")
        if inp.get(f"E{row}").formula is None:
            problems.append(f"Input!E{row}: expected the table's sector-name formula")
        alloc_rows.add(row)
    for row in range(t_first, t_last + 1):
        if row in input_rows.values() or row in alloc_rows:
            continue
        if inp.at(row, 3).value not in (None, 0.0, "") or inp.at(row, 3).formula:
            problems.append(f"Input!C{row}: an amount outside the dashboard's input rows would add a fixed term")
    for k in range(1, SECTORS + 1):
        r = 5 + k
        if inp.at(r, 8).value != float(k):
            problems.append(f"Input!H{r}: expected sector code {k}")
        expect("Input", f"J{r}", f"SUMIF(InputImpact[[#All],[รหัสสาขา]],H{r},InputImpact[[#All],[มูลค่า (บาท)]])",
               "Input SUMIF by sector")

    # Shock vector: each formula is a sector's Input!J; everything else must be zero/empty.
    shock = wb.sheet(SHOCK)
    shock_cells = []
    for r in range(SHOCK_ROW0, SHOCK_ROW0 + N):
        for c in range(SHOCK_COLS[0], SHOCK_COLS[1] + 1):
            cell = shock.at(r, c)
            ref = f"{col_letters(c)}{r}"
            if cell.formula is None:
                if cell.value not in (None, 0.0):
                    problems.append(f"{SHOCK}!{ref}: non-zero constant {cell.value!r}")
                continue
            m = re.fullmatch(r"Input!J(\d+)", cell.formula)
            if not m or not 6 <= int(m.group(1)) <= 5 + SECTORS:
                problems.append(f"{SHOCK}!{ref}: unsupported formula ={cell.formula}")
                continue
            k = int(m.group(1)) - 5
            acct = r - SHOCK_ROW0
            shock_cells.append((acct, k))
            if c - 1 == k and accounts[acct] == f"COM_D_SEC{k}":
                verified["shock on own COM_D row/column"] += 1
            else:
                # MMULT + row sums would add this sector's shock a second time (the AE79 case).
                problems.append(f"{SHOCK}!{ref} = Input!J{5 + k}: sector {k}'s shock is also placed in column "
                                f"{shock.at(4, c).value} on row {accounts[acct]}; Excel would count it twice")
    placed = Counter(k for _, k in shock_cells)
    for k in range(1, SECTORS + 1):
        if placed[k] != 1:
            problems.append(f"{SHOCK}: sector {k}'s shock (Input!J{5 + k}) is placed {placed[k]} times, expected once")
    mult = wb.sheet(MULT)
    b5 = mult.get("B5")
    want = f"MMULT('Matrix (I-A) inv'!{rng},'Exogenous demand shock vector'!B5:AQ137)"
    if b5.formula != want or b5.array_ref != "B5:AQ137":
        problems.append(f"{MULT}!B5: expected array ={want} over B5:AQ137")
    else:
        verified["MMULT"] += 1
    for r in range(SHOCK_ROW0, SHOCK_ROW0 + N):
        expect(MULT, f"AR{r}", f"SUM(B{r}:AQ{r})", "multiplier row total")

    # Output: gross output impact per sector, VA per sector, and the two dashboard cells.
    out = wb.sheet("Output")
    output_accounts = {}
    for k in range(1, SECTORS + 1):
        r = 4 + k
        f = out.get(f"F{r}").formula or ""
        m = re.fullmatch(r"'multiplier effects'!AU(\d+)", f)
        if not m:
            problems.append(f"Output!F{r}: expected ='multiplier effects'!AU…, found {f!r}")
            continue
        au = int(m.group(1))
        expect(MULT, f"AU{au}", f"AR{au}", "Output link AU -> AR")
        acct = au - SHOCK_ROW0
        if not 0 <= acct < N:
            problems.append(f"Output!F{r}: multiplier row {au} is outside the matrix")
            continue
        output_accounts[k] = acct
        verified["Output F -> multiplier row"] += 1
        if accounts[acct] not in (f"SEC{k}", f"COM_D_SEC{k}"):
            warnings.append(f"Output!F{r} (sector {k}) reads account {accounts[acct]}")
        expect("Output", f"J{r}", f"Input!L{r + 1}", "Output VA ratio link")
        expect("Output", f"N{r}", f"F{r}*J{r}", "Output VA impact")
        kv = out.get(f"K{r}")
        if kv.formula is not None or not isinstance(kv.value, float):
            problems.append(f"Output!K{r}: base-year VA must be a number")
    lcell = inp.get("L6")
    if lcell.formula != "TRANSPOSE(SAM_Health!D146:AS146)" or lcell.array_ref != "L6:L47":
        problems.append("Input!L6: expected array =TRANSPOSE(SAM_Health!D146:AS146) over L6:L47")
    else:
        verified["Input VA ratios (TRANSPOSE)"] += 1

    covered = Counter()
    for ref in ("C57", "C58", "C59", "C60", "C61"):
        f = out.get(ref).formula or ""
        m = re.fullmatch(r"SUM\(([^()]*)\)", f)
        if not m:
            problems.append(f"Output!{ref}: expected a SUM of Output!F ranges, found {f!r}")
            continue
        for part in m.group(1).split(","):
            pm = re.fullmatch(r"F(\d+)(?::F(\d+))?", part)
            if not pm:
                problems.append(f"Output!{ref}: unsupported range {part!r}")
                continue
            for row in range(int(pm.group(1)), int(pm.group(2) or pm.group(1)) + 1):
                covered[row] += 1
        verified["Output sector-group SUM"] += 1
    if covered != Counter(range(5, 5 + SECTORS)):
        problems.append("Output!C57:C61 must cover Output!F5:F46 exactly once each")
    expect("Output", "C62", "SUM(C57:C61)", "Output C62")
    expect("Output", "N47", "SUM(N5:N46)", "Output N47")
    expect("Output", "K47", "SUM(K5:K46)", "Output K47")
    expect("Output", "O47", "IFERROR(N47/K47,0)", "Output O47")
    expect("Output", "G62", "O47", "Output G62")

    if problems:
        raise AuditError(problems)
    return Structure(accounts=accounts, empty_a_columns=empty_cols, input_rows=input_rows,
                     shock_cells=shock_cells, output_accounts=output_accounts,
                     warnings=warnings, verified=verified)
