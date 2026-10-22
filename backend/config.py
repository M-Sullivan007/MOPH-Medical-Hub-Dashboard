"""Workbook location, Excel settings and the dashboard mappings.

The 7 inputs, 3 hubs and 2 outputs (labels, cells, sectors, defaults) live in
model/mapping.json, the single source shared with the frontend and the model
generator. They are loaded here under the same names the server always used.
"""

import json
import os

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
MAX_INPUT_MILLION = _MAPPING["maxInputMillion"]  # per field: generous sanity cap

INPUT_SHEET = _MAPPING["inputSheet"]
OUTPUT_SHEET = _MAPPING["outputSheet"]
GROUPS = _MAPPING["groups"]
# Order matters: it is the order of Input!C6:C12 and of the AppleScript arguments.
INPUTS = _MAPPING["inputs"]
# gdpChange = Output!G62 = O47 = N47/K47 (VA impact / SAM base-year VA).
# totalImpact = Output!C62 = SUM(C57:C61), gross output impact of sectors 1-42.
OUTPUTS = _MAPPING["outputs"]
