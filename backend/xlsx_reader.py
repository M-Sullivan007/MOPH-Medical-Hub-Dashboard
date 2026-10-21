"""Read stored cell values from an .xlsx file using only the standard library.

This does NOT calculate anything. It reads the values Excel saved in the file
(full 17-digit precision). We use it after Excel has recalculated and saved a
temporary working copy.
"""

import html
import re
import zipfile


def _col_number(letters: str) -> int:
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return n


def _sheet_path(z: zipfile.ZipFile, sheet_name: str) -> str:
    wb = z.read("xl/workbook.xml").decode("utf-8")
    rels = z.read("xl/_rels/workbook.xml.rels").decode("utf-8")
    m = re.search(r'<sheet name="%s"[^>]*r:id="(rId\d+)"' % re.escape(html.escape(sheet_name, quote=True)), wb)
    if not m:
        raise KeyError(f"Sheet not found: {sheet_name}")
    rid = m.group(1)
    t = re.search(r'Id="%s"[^>]*Target="([^"]+)"' % rid, rels) or re.search(
        r'Target="([^"]+)"[^>]*Id="%s"' % rid, rels
    )
    target = t.group(1)
    return target.lstrip("/") if target.startswith("/xl/") else "xl/" + target


def _shared_strings(z: zipfile.ZipFile) -> list:
    if "xl/sharedStrings.xml" not in z.namelist():
        return []
    xml = z.read("xl/sharedStrings.xml").decode("utf-8")
    return [
        html.unescape("".join(re.findall(r"<t[^>]*>([^<]*)</t>", si)))
        for si in re.findall(r"<si>(.*?)</si>", xml, re.S)
    ]


def read_cells(path: str, wanted: dict) -> dict:
    """Return stored values for cells.

    wanted: {sheet_name: [cell_ref, ...]}, e.g. {"Output": ["C62", "G62"]}
    Returns {(sheet_name, cell_ref): value}. Numbers come back as float,
    strings as str, Excel errors as "#ERR:<code>", empty cells as None.
    """
    result = {}
    with zipfile.ZipFile(path) as z:
        strings = None
        for sheet, refs in wanted.items():
            xml = z.read(_sheet_path(z, sheet)).decode("utf-8")
            for ref in refs:
                m = re.search(r'<c r="%s"([^>]*?)(?:/>|>(.*?)</c>)' % ref, xml, re.S)
                value = None
                if m and m.group(2):
                    attrs, body = m.group(1), m.group(2)
                    v = re.search(r"<v>([^<]*)</v>", body)
                    if v:
                        raw = v.group(1)
                        if 't="s"' in attrs:
                            strings = strings if strings is not None else _shared_strings(z)
                            value = strings[int(raw)]
                        elif 't="e"' in attrs:
                            value = "#ERR:" + raw
                        elif 't="str"' in attrs:
                            value = html.unescape(raw)
                        else:
                            value = float(raw)
                result[(sheet, ref)] = value
    return result
