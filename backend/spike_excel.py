"""Step-0 diagnostic: can Excel on this Mac recalculate the SAM workbook for us?

Runs the two golden tests on temporary copies and prints PASS/FAIL.
The original workbook is only read (copied); its hash is checked before and after.

    python3 backend/spike_excel.py
"""

import hashlib
import os
import shutil
import subprocess
import sys
import uuid

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from xlsx_reader import read_cells  # noqa: E402

WORKBOOK = os.path.abspath(os.path.join(HERE, "..", "..", "..", "SAM ใหม่ใกล้ฉัน.xlsx"))
WORKDIR = os.path.expanduser("~/Library/Containers/com.microsoft.Excel/Data/tmp/moph-sam")
SCRIPT = os.path.join(HERE, "recalc.applescript")

CASES = {
    "A (dashboard defaults, = BaseCase)": (
        [22_500e6, 2_500e6, 4_250e6, 750e6, 16_548e6, 6_723e6, 1_839.4e6],
        161424279558.78577, 0.0038153380703427582),
    "B (workbook stored inputs)": (
        [22250000000, 3926470588.2352939, 6778000000, 2259333333.3333335, 23640000000, 10280000000, 3080000000],
        212205653549.28036, 0.0049963794606525981),
}


def sha256(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def run(values):
    os.makedirs(WORKDIR, exist_ok=True)
    name = f"run-{uuid.uuid4().hex}.xlsx"
    copy = os.path.join(WORKDIR, name)
    shutil.copy2(WORKBOOK, copy)
    try:
        pairs = [x for cell, v in zip(["C6", "C7", "C8", "C9", "C10", "C11", "C12"], values) for x in (cell, repr(float(v)))]
        p = subprocess.run(["osascript", SCRIPT, copy, name] + pairs,
                           capture_output=True, text=True, timeout=120)
        if p.returncode != 0:
            raise RuntimeError(p.stderr.strip())
        cells = read_cells(copy, {"Input": ["C6", "C7", "C8", "C9", "C10", "C11", "C12"],
                                  "Output": ["C62", "G62"]})
        return cells
    finally:
        if os.path.exists(copy):
            os.remove(copy)


def main():
    before = sha256(WORKBOOK)
    ok = True
    for label, (values, c62, g62) in CASES.items():
        cells = run(values)
        back = [cells[("Input", r)] for r in ["C6", "C7", "C8", "C9", "C10", "C11", "C12"]]
        got_c, got_g = cells[("Output", "C62")], cells[("Output", "G62")]
        rel_c = abs(got_c - c62) / c62
        rel_g = abs(got_g - g62) / g62
        good = back == [float(v) for v in values] and rel_c < 1e-9 and rel_g < 1e-9
        ok &= good
        print(f"{'PASS' if good else 'FAIL'} {label}\n  C62={got_c!r} (expect {c62!r}, rel {rel_c:.2e})"
              f"\n  G62={got_g!r} (expect {g62!r}, rel {rel_g:.2e})\n  read-back inputs ok: {back == [float(v) for v in values]}")
    after = sha256(WORKBOOK)
    print("original workbook unchanged:", before == after)
    print("leftover temp copies:", os.listdir(WORKDIR))
    sys.exit(0 if ok and before == after else 1)


if __name__ == "__main__":
    main()
