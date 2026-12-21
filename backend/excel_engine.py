"""Run one scenario through the real Excel workbook.

Flow for every request:
  1. copy the original workbook to a uniquely named temp file (isolation)
  2. the 3 hub budgets are split into 16 sector amounts (allocation.py); Excel (via
     AppleScript) opens the copy, writes Input!C6:C12 = 0 and each amount with its
     sector code into Input!C/D rows 13-28 (table InputImpact), runs a full
     recalculation (calculate full rebuild) and saves the copy
  3. Python reads the freshly saved values (full precision) from the copy
  4. the copy is deleted

The original workbook is only ever read by shutil.copy2. No economics is
computed here: every number comes from the workbook's own formulas.
"""

import datetime
import hashlib
import os
import shutil
import subprocess
import threading
import uuid

import config
from allocation import AllocationError, allocate
from xlsx_reader import read_cells


class EngineError(RuntimeError):
    """Calculation failed; message is safe to show to the user."""


# Excel is a single application instance: run one calculation at a time.
_lock = threading.Lock()


def workbook_sha256() -> str:
    with open(config.WORKBOOK_PATH, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def excel_version() -> str:
    try:
        p = subprocess.run(
            ["defaults", "read", "/Applications/Microsoft Excel.app/Contents/Info", "CFBundleShortVersionString"],
            capture_output=True, text=True, timeout=5)
        return p.stdout.strip() if p.returncode == 0 else ""
    except (OSError, subprocess.SubprocessError):
        return ""


def health() -> dict:
    return {
        "workbookFound": os.path.isfile(config.WORKBOOK_PATH),
        "workbook": os.path.basename(config.WORKBOOK_PATH),
        "excelInstalled": os.path.isdir("/Applications/Microsoft Excel.app"),
        "excelVersion": excel_version(),
    }


def calculate(budgets_million: dict) -> dict:
    """budgets_million: validated {hub id: million THB} for the 3 hubs (validation.py)."""
    if set(budgets_million) != {f["id"] for f in config.INPUTS}:
        raise EngineError("ข้อผิดพลาดภายใน: ต้องมีงบประมาณครบ 3 ศูนย์กลาง")
    if not os.path.isfile(config.WORKBOOK_PATH):
        raise EngineError("ไม่พบไฟล์แบบจำลอง SAM: " + os.path.basename(config.WORKBOOK_PATH))

    try:
        allocated = allocate(budgets_million, config.ALLOCATIONS, config.BAHT_PER_MILLION)
    except AllocationError as e:
        raise EngineError(str(e))
    # Every cell written to the copy, and the value it must hold afterwards.
    writes = [(cell, 0.0) for cell in config.CLEARED_INPUT_CELLS]
    for a in allocated:
        writes += [(f"C{a['row']}", a["baht"]), (f"D{a['row']}", float(a["sector"]))]
    sector_cells = {a["sector"]: f"J{5 + a['sector']}" for a in allocated}  # Input!J = SUMIF by sector
    output_cells = {key: o["cell"] for key, o in config.OUTPUTS.items()}

    with _lock:
        source_sha256 = workbook_sha256()
        os.makedirs(config.WORKDIR, exist_ok=True)
        name = f"run-{uuid.uuid4().hex}.xlsx"
        copy = os.path.join(config.WORKDIR, name)
        shutil.copy2(config.WORKBOOK_PATH, copy)
        try:
            # Arguments are passed as a list (no shell), so nothing can be injected.
            args = ["osascript", config.APPLESCRIPT_PATH, copy, name]
            for cell, v in writes:
                args += [cell, repr(v)]
            try:
                p = subprocess.run(args, capture_output=True, text=True, timeout=config.EXCEL_TIMEOUT_SECONDS)
            except subprocess.TimeoutExpired:
                raise EngineError(f"Microsoft Excel คำนวณไม่เสร็จภายใน {config.EXCEL_TIMEOUT_SECONDS} วินาที")
            if p.returncode != 0:
                detail = p.stderr.strip() or "ไม่ทราบสาเหตุ"
                if "-1743" in detail:
                    detail = ("macOS ยังไม่อนุญาตให้โปรแกรมนี้ควบคุม Microsoft Excel "
                              "กรุณาเปิดสิทธิ์ที่ System Settings → Privacy & Security → Automation")
                raise EngineError("การคำนวณใน Microsoft Excel ล้มเหลว: " + detail)

            cells = read_cells(copy, {
                config.INPUT_SHEET: [c for c, _ in writes] + list(sector_cells.values()),
                config.OUTPUT_SHEET: list(output_cells.values()),
            })
        finally:
            if os.path.exists(copy):
                os.remove(copy)

    # Confirm Excel really holds what we sent, and that each sector's shock (Input!J) is
    # exactly its own allocation: guards the cell mapping and double counting.
    def same(got, want):
        return isinstance(got, float) and abs(got - want) <= 1e-12 * max(1.0, abs(want))
    for cell, sent in writes:
        if not same(cells[(config.INPUT_SHEET, cell)], sent):
            raise EngineError(f"ค่าที่บันทึกในแบบจำลองไม่ตรงกับค่าที่ส่งไป (Input!{cell}) จึงไม่แสดงผลลัพธ์")
    for a in allocated:
        cell = sector_cells[a["sector"]]
        if not same(cells[(config.INPUT_SHEET, cell)], a["baht"]):
            raise EngineError(f"แรงกระตุ้นของสาขา {a['sector']} (Input!{cell}) ไม่ตรงกับยอดที่จัดสรร จึงไม่แสดงผลลัพธ์")

    results = {}
    for key, cell in output_cells.items():
        v = cells[(config.OUTPUT_SHEET, cell)]
        if not isinstance(v, float):
            raise EngineError(f"แบบจำลองไม่ได้ส่งผลลัพธ์ที่เป็นตัวเลขกลับมา ({config.OUTPUTS[key]['label']})")
        results[key] = v

    return {
        "results": {
            "gdpChange": {"cell": f"{config.OUTPUT_SHEET}!{output_cells['gdpChange']}",
                          "value": results["gdpChange"], "unit": "fraction"},
            "totalImpact": {"cell": f"{config.OUTPUT_SHEET}!{output_cells['totalImpact']}",
                            "value": results["totalImpact"], "unit": "baht"},
        },
        "inputsMillion": dict(budgets_million),
        "allocations": [{k: a[k] for k in ("hub", "sector", "ratio", "baht")} for a in allocated],
        "calculatedAt": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        "engine": "Microsoft Excel " + excel_version(),
        "workbook": os.path.basename(config.WORKBOOK_PATH),
        "workbookSha256": source_sha256,
    }
