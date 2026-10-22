"""Read an .xlsx workbook (cached values AND formulas) with the standard library only.

Nothing is calculated here. Shared formulas are expanded to every cell they
cover, so later steps can check each cell's formula individually.
"""

import hashlib
import html
import re
import zipfile
from dataclasses import dataclass, field


class WorkbookError(RuntimeError):
    """The file is not a readable workbook or lacks an expected part."""


def col_number(letters: str) -> int:
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return n


def col_letters(n: int) -> str:
    s = ""
    while n:
        n, rem = divmod(n - 1, 26)
        s = chr(65 + rem) + s
    return s


def split_ref(ref: str) -> tuple:
    """'AB12' -> (12, 28)."""
    m = re.fullmatch(r"([A-Z]+)(\d+)", ref)
    if not m:
        raise WorkbookError(f"Bad cell reference: {ref}")
    return int(m.group(2)), col_number(m.group(1))


def ref_of(row: int, col: int) -> str:
    return f"{col_letters(col)}{row}"


# An A1 reference not preceded by a letter/digit/_/. and not followed by "(" (function names).
_A1 = re.compile(r"(?<![A-Za-z0-9_.\]])(\$?)([A-Z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])")


def shift_formula(formula: str, drow: int, dcol: int) -> str:
    """Move the relative parts of every A1 reference, as Excel does for shared formulas."""
    def move(m):
        cabs, col, rabs, row = m.groups()
        c = col if cabs else col_letters(col_number(col) + dcol)
        r = row if rabs else str(int(row) + drow)
        return f"{cabs}{c}{rabs}{r}"
    # Leave text inside quotes (sheet names, strings) untouched.
    parts = re.split(r"('[^']*'|\"[^\"]*\")", formula)
    return "".join(p if p[:1] in "'\"" else _A1.sub(move, p) for p in parts)


@dataclass
class Cell:
    value: object = None          # float, str, bool, "#ERR:..." or None
    formula: str | None = None    # expanded formula text without "=", or None for a constant
    array_ref: str | None = None  # range of an array formula (on its anchor cell only)


@dataclass
class Sheet:
    name: str
    cells: dict = field(default_factory=dict)  # "B2" -> Cell

    def get(self, ref: str) -> Cell:
        return self.cells.get(ref, Cell())

    def at(self, row: int, col: int) -> Cell:
        return self.cells.get(ref_of(row, col), Cell())

    def number(self, row: int, col: int) -> float:
        v = self.at(row, col).value
        if v is None:
            return 0.0
        if isinstance(v, float):
            return v
        raise WorkbookError(f"{self.name}!{ref_of(row, col)} is not a number: {v!r}")


@dataclass
class Workbook:
    path: str
    sha256: str
    sheets: dict
    tables: dict           # name -> {"sheet", "ref", "columns"}
    defined_names: dict    # name -> text
    has_vba: bool
    external_links: list   # link targets (file paths/URLs)

    def sheet(self, name: str) -> Sheet:
        if name not in self.sheets:
            raise WorkbookError(f"Missing sheet: {name}")
        return self.sheets[name]


def _parse_sheet(name: str, xml: str, strings: list) -> Sheet:
    sheet = Sheet(name)
    masters = {}  # shared index -> (row, col, formula)
    pending = []  # (ref, si) cells that reuse a shared formula
    for m in re.finditer(r'<c r="([A-Z]+\d+)"([^>]*?)(?:/>|>(.*?)</c>)', xml, re.S):
        ref, attrs, body = m.group(1), m.group(2), m.group(3) or ""
        cell = Cell()
        v = re.search(r"<v>([^<]*)</v>", body)
        if v:
            raw = v.group(1)
            t = re.search(r'\bt="(\w+)"', attrs)
            t = t.group(1) if t else "n"
            if t == "s":
                cell.value = strings[int(raw)]
            elif t == "e":
                cell.value = "#ERR:" + raw
            elif t == "b":
                cell.value = raw == "1"
            elif t in ("str", "inlineStr"):
                cell.value = html.unescape(raw)
            else:
                cell.value = float(raw)
        f = re.search(r"<f([^>]*)>([^<]*)</f>|<f([^>]*)/>", body)
        if f:
            fattrs = f.group(1) if f.group(1) is not None else f.group(3)
            text = html.unescape(f.group(2) or "")
            si = re.search(r'si="(\d+)"', fattrs)
            if 't="shared"' in fattrs and not text:
                pending.append((ref, si.group(1)))
            else:
                cell.formula = text
                if 't="shared"' in fattrs:
                    r, c = split_ref(ref)
                    masters[si.group(1)] = (r, c, text)
                if 't="array"' in fattrs:
                    cell.array_ref = re.search(r'ref="([^"]+)"', fattrs).group(1)
        sheet.cells[ref] = cell
    for ref, si in pending:
        if si not in masters:
            raise WorkbookError(f"{name}!{ref}: shared formula {si} has no master cell")
        r0, c0, text = masters[si]
        r, c = split_ref(ref)
        sheet.cells[ref].formula = shift_formula(text, r - r0, c - c0)
    return sheet


def read_workbook(path: str) -> Workbook:
    try:
        with open(path, "rb") as fh:
            sha = hashlib.sha256(fh.read()).hexdigest()
        z = zipfile.ZipFile(path)
    except (OSError, zipfile.BadZipFile) as exc:
        raise WorkbookError(f"Cannot open workbook: {exc}") from exc
    with z:
        names = z.namelist()
        wb = z.read("xl/workbook.xml").decode("utf-8")
        rels = z.read("xl/_rels/workbook.xml.rels").decode("utf-8")
        targets = {}
        for a in re.findall(r"<Relationship ([^>]*)/>", rels):
            targets[re.search(r'Id="([^"]+)"', a).group(1)] = re.search(r'Target="([^"]+)"', a).group(1)
        strings = []
        if "xl/sharedStrings.xml" in names:
            sx = z.read("xl/sharedStrings.xml").decode("utf-8")
            strings = [html.unescape("".join(re.findall(r"<t[^>]*>([^<]*)</t>", si)))
                       for si in re.findall(r"<si>(.*?)</si>", sx, re.S)]
        sheets, sheet_files = {}, {}
        for a in re.findall(r"<sheet ([^>]*)/>", wb):
            name = html.unescape(re.search(r'name="([^"]+)"', a).group(1))
            target = targets[re.search(r'r:id="([^"]+)"', a).group(1)]
            part = target.lstrip("/") if target.startswith("/xl/") else "xl/" + target
            sheets[name] = _parse_sheet(name, z.read(part).decode("utf-8"), strings)
            sheet_files[part] = name
        tables = {}
        for part in names:
            if not re.fullmatch(r"xl/tables/table\d+\.xml", part):
                continue
            tx = z.read(part).decode("utf-8")
            head = re.search(r"<table [^>]*>", tx).group(0)
            tname = html.unescape(re.search(r'\bname="([^"]+)"', head).group(1))
            cols = [html.unescape(c) for c in re.findall(r'<tableColumn [^>]*name="([^"]+)"', tx)]
            tables[tname] = {"ref": re.search(r'\bref="([^"]+)"', head).group(1), "columns": cols, "sheet": None}
        # Which sheet each table belongs to.
        for part, sname in sheet_files.items():
            rel = part.replace("worksheets/", "worksheets/_rels/") + ".rels"
            if rel in names:
                for t in re.findall(r'Target="\.\./tables/(table\d+\.xml)"', z.read(rel).decode("utf-8")):
                    tx = z.read("xl/tables/" + t).decode("utf-8")
                    tname = html.unescape(re.search(r'<table [^>]*\bname="([^"]+)"', tx).group(1))
                    tables[tname]["sheet"] = sname
        defined = {html.unescape(n): html.unescape(v)
                   for n, v in re.findall(r'<definedName [^>]*name="([^"]+)"[^>]*>([^<]*)</definedName>', wb)}
        links = []
        for part in names:
            if re.fullmatch(r"xl/externalLinks/_rels/externalLink\d+\.xml\.rels", part):
                links += re.findall(r'Target="([^"]+)"', z.read(part).decode("utf-8"))
        return Workbook(path=path, sha256=sha, sheets=sheets, tables=tables, defined_names=defined,
                        has_vba=any("vbaproject" in n.lower() for n in names), external_links=links)
