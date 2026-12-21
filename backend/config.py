"""Workbook location, Excel settings and the dashboard mappings.

The 3 hub inputs, the fixed sector allocation ratios (and the Input rows they are
written to), and the 2 outputs live in model/mapping.json, the single source shared
with the frontend and the model generator. The ratios are checked on import.
"""

import json
import os

from allocation import check_allocations

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)

# The calculation engine workbook (read-only; only copies are ever opened in Excel).
# It sits in the repo folder but is git-ignored (*.xlsx): MOPH-owned confidential data (TOR §11).
# Set MOPH_SAM_WORKBOOK to use a workbook stored elsewhere.
WORKBOOK_PATH = os.path.abspath(os.environ.get("MOPH_SAM_WORKBOOK") or os.path.join(REPO, "SAM ใหม่ใกล้ฉัน.xlsx"))

# Working copies go inside Excel's macOS sandbox container, which Excel can open
# without asking for file-access permission.
WORKDIR = os.path.expanduser("~/Library/Containers/com.microsoft.Excel/Data/tmp/moph-sam")

APPLESCRIPT_PATH = os.path.join(HERE, "recalc.applescript")
EXCEL_TIMEOUT_SECONDS = 90

HOST = "127.0.0.1"  # localhost only; never expose this server on the network
PORT = 8765

with open(os.path.join(REPO, "model", "mapping.json"), encoding="utf-8") as _f:
    _MAPPING = json.load(_f)

# The dashboard works in million THB; the workbook's Input!C column is in baht.
BAHT_PER_MILLION = _MAPPING["bahtPerMillion"]
MAX_INPUT_MILLION = _MAPPING["maxInputMillion"]  # per hub: generous sanity cap

INPUT_SHEET = _MAPPING["inputSheet"]
OUTPUT_SHEET = _MAPPING["outputSheet"]
GROUPS = _MAPPING["groups"]
# The 3 hub budgets (id = hub id).
INPUTS = _MAPPING["inputs"]
# 16 fixed {hub, sector, ratio, row}: written as Input!C{row} (baht) and Input!D{row} (sector).
ALLOCATIONS = _MAPPING["allocations"]
# The old 7 input cells (Input!C6:C12): written as 0 on every run so nothing is counted twice.
CLEARED_INPUT_CELLS = _MAPPING["clearedInputCells"]
check_allocations(_MAPPING)  # raises AllocationError: the server refuses to start
# gdpChange = Output!G62 = O47 = N47/K47 (VA impact / SAM base-year VA).
# totalImpact = Output!C62 = SUM(C57:C61), gross output impact of sectors 1-42.
OUTPUTS = _MAPPING["outputs"]
