"""Single source of truth for the workbook location, input/output cell mappings and limits.

Everything the UI shows about fields (labels, groups, defaults, units) comes
from here via GET /api/config, so the mapping is defined in exactly one place.
"""

import os

HERE = os.path.dirname(os.path.abspath(__file__))

# The calculation engine workbook (read-only; only copies are ever opened in Excel).
# Lives outside the git repo on purpose: it is MOPH-owned confidential data (TOR §11).
WORKBOOK_PATH = os.path.abspath(os.path.join(HERE, "..", "..", "..", "SAM ใหม่ใกล้ฉัน.xlsx"))

# Working copies go inside Excel's macOS sandbox container, which Excel can open
# without asking for file-access permission.
WORKDIR = os.path.expanduser("~/Library/Containers/com.microsoft.Excel/Data/tmp/moph-sam")

APPLESCRIPT_PATH = os.path.join(HERE, "recalc.applescript")
EXCEL_TIMEOUT_SECONDS = 90

HOST = "127.0.0.1"  # localhost only; never expose this server on the network
PORT = 8765

# The dashboard works in million THB; the workbook's Input!C column is in baht.
BAHT_PER_MILLION = 1_000_000
MAX_INPUT_MILLION = 1_000_000  # 1 trillion THB per field: generous sanity cap

INPUT_SHEET = "Input"

GROUPS = [
    {"id": "service", "label": "Service Hub"},
    {"id": "rnd", "label": "R&D Hub"},
    {"id": "product", "label": "Product & Health Manufacturing Hub"},
]

# Order matters: it is the order of Input!C6:C12 and of the AppleScript arguments.
INPUTS = [
    {"id": "service_flagship", "group": "service", "label": "Flagship Hospital",
     "workbookLabel": "Service (Flagship Hospital)", "cell": "C6", "sector": 26, "default": 22_500},
    {"id": "service_marketplace", "group": "service", "label": "Health Marketplace / Data",
     "workbookLabel": "Service (Health Marketplace/Data)", "cell": "C7", "sector": 25, "default": 2_500},
    {"id": "rnd_clinical_trial", "group": "rnd", "label": "Clinical Trial",
     "workbookLabel": "R&D (Clinical Trial)", "cell": "C8", "sector": 40, "default": 4_250},
    {"id": "rnd_data_platform", "group": "rnd", "label": "Data & Research Platform",
     "workbookLabel": "R&D (Data&Research Platform)", "cell": "C9", "sector": 25, "default": 750},
    {"id": "product_pharma", "group": "product", "label": "Domestic Pharmaceutical Products",
     "workbookLabel": "Product (ยาที่ผลิตในประเทศ)", "cell": "C10", "sector": 34, "default": 16_548},
    {"id": "product_devices", "group": "product", "label": "Domestically Manufactured Medical Devices",
     "workbookLabel": "Product (เครื่องมือแพทย์ที่ผลิตในประเทศ)", "cell": "C11", "sector": 35, "default": 6_723},
    {"id": "product_health", "group": "product", "label": "Health Products",
     "workbookLabel": "Product (ผลิตภัณฑ์สุขภาพ)", "cell": "C12", "sector": 38, "default": 1_839.4},
]

OUTPUT_SHEET = "Output"
OUTPUTS = {
    "gdpChange": {
        "cell": "G62",
        "label": "GDP Change",
        "workbookHeader": "%GDP",
        "workbookUnit": "fraction (0.0038 = 0.38%)",
        "definition": "Total value-added impact as a share of the SAM baseline value added "
                      "(Output!G62 = O47 = N47 / K47). Value added is the SAM's GDP measure; "
                      "the baseline is the SAM base year, not a forecast.",
    },
    "totalImpact": {
        "cell": "C62",
        "label": "Total Impact",
        "workbookHeader": "ผลกระทบรวม — รวม (สาขาที่ 1-42)",
        "workbookUnit": "baht",
        "definition": "Total gross-output impact (direct + indirect) across all 42 production sectors "
                      "(Output!C62 = SUM(C57:C61)). Gross output is not GDP.",
    },
}
