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
    {"id": "service", "code": "Service Hub", "label": "ศูนย์กลางบริการสุขภาพนานาชาติ"},
    {"id": "rnd", "code": "R&D Hub", "label": "ศูนย์กลางวิจัยและพัฒนานวัตกรรมทางการแพทย์"},
    {"id": "product", "code": "Product Hub", "label": "ศูนย์กลางการผลิตผลิตภัณฑ์และนวัตกรรมสุขภาพ"},
]

# Order matters: it is the order of Input!C6:C12 and of the AppleScript arguments.
# Labels are the Thai UI text. Hub names follow the MOPH deck; sectorName is the
# sector name from the workbook sheet สาขาการผลิต (shortened where it is a long list).
INPUTS = [
    {"id": "service_flagship", "group": "service", "label": "โรงพยาบาลเรือธง (Flagship Hospital)",
     "workbookLabel": "Service (Flagship Hospital)", "cell": "C6", "sectorName": "โรงพยาบาล", "sector": 26, "default": 22_500},
    {"id": "service_marketplace", "group": "service", "label": "ตลาดกลางและข้อมูลบริการสุขภาพ (Health Marketplace / Data)",
     "workbookLabel": "Service (Health Marketplace/Data)", "cell": "C7", "sectorName": "การบริการอื่น ๆ", "sector": 25, "default": 2_500},
    {"id": "rnd_clinical_trial", "group": "rnd", "label": "การวิจัยทางคลินิก (Clinical Trial)",
     "workbookLabel": "R&D (Clinical Trial)", "cell": "C8", "sectorName": "การวิจัยและพัฒนาด้านสุขภาพ", "sector": 40, "default": 4_250},
    {"id": "rnd_data_platform", "group": "rnd", "label": "แพลตฟอร์มข้อมูลและการวิจัย (Data & Research Platform)",
     "workbookLabel": "R&D (Data&Research Platform)", "cell": "C9", "sectorName": "การบริการอื่น ๆ", "sector": 25, "default": 750},
    {"id": "product_pharma", "group": "product", "label": "ยาที่ผลิตในประเทศ",
     "workbookLabel": "Product (ยาที่ผลิตในประเทศ)", "cell": "C10", "sectorName": "การผลิตผลิตภัณฑ์ที่ใช้รักษาโรค", "sector": 34, "default": 16_548},
    {"id": "product_devices", "group": "product", "label": "เครื่องมือแพทย์ที่ผลิตในประเทศ",
     "workbookLabel": "Product (เครื่องมือแพทย์ที่ผลิตในประเทศ)", "cell": "C11", "sectorName": "การผลิตผลิตภัณฑ์อื่น ๆ ที่เกี่ยวข้องกับการแพทย์", "sector": 35, "default": 6_723},
    {"id": "product_health", "group": "product", "label": "ผลิตภัณฑ์สุขภาพ",
     "workbookLabel": "Product (ผลิตภัณฑ์สุขภาพ)", "cell": "C12", "sectorName": "การผลิตผลิตภัณฑ์อื่น ๆ ที่เกี่ยวข้องกับสุขภาพ", "sector": 38, "default": 1_839.4},
]

OUTPUT_SHEET = "Output"
OUTPUTS = {
    "gdpChange": {
        "cell": "G62",
        "label": "การเปลี่ยนแปลงของ GDP",
        "workbookHeader": "%GDP",
        "workbookUnit": "fraction (0.0038 = 0.38%)",
        # Output!G62 = O47 = N47 / K47 (VA impact / SAM base-year VA). Not shown in the UI.
        "definition": "ผลกระทบต่อมูลค่าเพิ่มรวม คิดเป็นสัดส่วนของมูลค่าเพิ่มในปีฐานของแบบจำลอง SAM "
                      "(มูลค่าเพิ่มเป็นตัวแทนของ GDP ในแบบจำลอง) ไม่ใช่การพยากรณ์ GDP",
    },
    "totalImpact": {
        "cell": "C62",
        "label": "ผลกระทบทางเศรษฐกิจรวม",
        "workbookHeader": "ผลกระทบรวม — รวม (สาขาที่ 1-42)",
        "workbookUnit": "baht",
        # Output!C62 = SUM(C57:C61). Not shown in the UI.
        "definition": "ผลกระทบต่อมูลค่าผลผลิตรวม ทั้งทางตรงและทางอ้อม ของสาขาการผลิตทั้ง 42 สาขา "
                      "(มูลค่าผลผลิตรวมไม่ใช่ GDP)",
    },
}
