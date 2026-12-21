"""Generate model/generated/sam-coefficients.json from the SAM workbook.

USAGE (from 03_Dashboard/)
    python3 model/generator/build.py                 # default workbook and output
    python3 model/generator/build.py --workbook PATH # another copy of the workbook
    python3 model/generator/build.py --check         # fail if the committed file is stale

STEPS
    1. read the workbook: cached values and formulas   (workbook.py)
    2. verify every formula of the C62/G62 chain        (audit.py)
    3. rebuild the model, cross-check it against Excel, (transform.py)
       derive the per-sector coefficients
    4. write the JSON (sorted keys, no timestamps: same input -> same bytes)

Exit code 0 = written (or up to date with --check); 1 = nothing written.
Standard library only (Python 3.10+). Excel is not needed.
"""

import argparse
import hashlib
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from audit import AuditError, audit  # noqa: E402
from transform import CheckError, transform  # noqa: E402
from workbook import WorkbookError, read_workbook  # noqa: E402

GENERATOR_VERSION = "1.1.0"
SCHEMA_VERSION = 1
MODEL_DIR = os.path.dirname(HERE)
REPO = os.path.dirname(MODEL_DIR)
MAPPING_PATH = os.path.join(MODEL_DIR, "mapping.json")
DEFAULT_OUT = os.path.join(MODEL_DIR, "generated", "sam-coefficients.json")


def default_workbook() -> str:
    return os.environ.get("MOPH_SAM_WORKBOOK") or os.path.join(REPO, "SAM ใหม่ใกล้ฉัน.xlsx")


def model_mapping_sha256(mapping: dict) -> str:
    """Hash of the mapping parts that affect the numbers (hubs, ratios, sectors, rows, cells), not labels."""
    core = {"inputs": [f["id"] for f in mapping["inputs"]],
            "allocations": [[a["hub"], a["sector"], a["ratio"], a["row"]] for a in mapping["allocations"]],
            "clearedInputCells": mapping["clearedInputCells"],
            "outputs": {k: v["cell"] for k, v in mapping["outputs"].items()},
            "sheets": [mapping["inputSheet"], mapping["outputSheet"]]}
    return hashlib.sha256(json.dumps(core, sort_keys=True).encode()).hexdigest()


def generate(workbook_path: str, mapping: dict) -> tuple:
    """Return (artifact dict, report lines). Raises on any failed check."""
    wb = read_workbook(workbook_path)
    st = audit(wb, mapping)
    result = transform(wb, st, mapping)
    artifact = {
        "schemaVersion": SCHEMA_VERSION,
        "generator": {"name": "model/generator", "version": GENERATOR_VERSION},
        "source": {
            "workbookFile": os.path.basename(workbook_path),
            "workbookSha256": wb.sha256,
            "modelMappingSha256": model_mapping_sha256(mapping),
        },
        "units": {"input": "baht", "totalImpact": "baht", "gdpChange": "fraction"},
        "outputs": {"totalImpact": "Output!C62", "gdpChange": "Output!G62"},
        "sectors": result["sectors"],
        "checks": {"maxRelativeDifferenceVsExcel": result["checks"]},
        "warnings": st.warnings,
    }
    report = [f"  {n:6d}  {pattern}" for pattern, n in sorted(st.verified.items())]
    return artifact, report


def dumps(artifact: dict) -> str:
    return json.dumps(artifact, ensure_ascii=False, indent=2, sort_keys=True) + "\n"


def main(argv=None) -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    ap = argparse.ArgumentParser(description="Generate the dashboard's SAM coefficients from the workbook.")
    ap.add_argument("--workbook", default=default_workbook(), help="SAM workbook (.xlsx); env MOPH_SAM_WORKBOOK")
    ap.add_argument("--out", default=DEFAULT_OUT, help="output JSON path")
    ap.add_argument("--check", action="store_true", help="only verify that --out is up to date")
    args = ap.parse_args(argv)

    with open(MAPPING_PATH, encoding="utf-8") as f:
        mapping = json.load(f)
    print(f"Workbook: {os.path.basename(args.workbook)}")
    try:
        artifact, report = generate(args.workbook, mapping)
    except (WorkbookError, OSError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    except (AuditError, CheckError) as exc:
        print(f"ERROR: {exc}. Nothing was written.", file=sys.stderr)
        for p in exc.problems[:40]:
            print(f"  - {p}", file=sys.stderr)
        if len(exc.problems) > 40:
            print(f"  … and {len(exc.problems) - 40} more", file=sys.stderr)
        return 1

    print("Formulas verified (cells per pattern):")
    print("\n".join(report))
    print("Cross-checks against Excel's cached values (max relative difference):")
    for label, d in artifact["checks"]["maxRelativeDifferenceVsExcel"].items():
        print(f"  {d:9.2e}  {label}")
    for w in artifact["warnings"]:
        print(f"WARNING: {w}")
    text = dumps(artifact)
    if args.check:
        try:
            with open(args.out, encoding="utf-8") as f:
                current = f.read()
        except OSError:
            current = None
        if current != text:
            print(f"STALE: {os.path.relpath(args.out, REPO)} differs from a fresh build. Run without --check.",
                  file=sys.stderr)
            return 1
        print(f"OK: {os.path.relpath(args.out, REPO)} is up to date.")
        return 0
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    tmp = args.out + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(tmp, args.out)
    print(f"Wrote {os.path.relpath(args.out, REPO)} ({len(artifact['sectors'])} sectors).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
