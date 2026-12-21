"""Local HTTP API for the dashboard (Python standard library only).

Routes (nothing else is served from the API):
  GET  /api/health     workbook + Excel availability
  GET  /api/config     fields, groups, defaults, units, output definitions
  POST /api/calculate  {"inputs": {id: million THB}} -> Excel-calculated results

If the frontend has been built (frontend/dist), its files are served too, so
`python3 backend/server.py` alone runs the finished dashboard.

Run:  python3 backend/server.py   then open http://127.0.0.1:8765
"""

import json
import mimetypes
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config  # noqa: E402
import excel_engine  # noqa: E402
from validation import ValidationError, validate_inputs  # noqa: E402

DIST_DIR = os.path.abspath(os.path.join(config.HERE, "..", "frontend", "dist"))
MAX_BODY_BYTES = 10_000


def public_config() -> dict:
    return {
        "groups": config.GROUPS,
        "inputs": [{k: f[k] for k in ("id", "group", "label", "default")} for f in config.INPUTS],
        "allocations": [{k: a[k] for k in ("hub", "sector", "ratio", "sectorName")} for a in config.ALLOCATIONS],
        "inputUnit": "ล้านบาท",
        "workbookInputUnit": "baht",
        "maxInputMillion": config.MAX_INPUT_MILLION,
        "outputs": {k: {**v, "sheet": config.OUTPUT_SHEET} for k, v in config.OUTPUTS.items()},
        "workbook": os.path.basename(config.WORKBOOK_PATH),
    }


class Handler(BaseHTTPRequestHandler):
    server_version = "MedicalHubSAM/1.0"

    def _send_json(self, status, body):
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/api/health":
            return self._send_json(200, excel_engine.health())
        if path == "/api/config":
            return self._send_json(200, public_config())
        if path.startswith("/api/"):
            return self._send_json(404, {"error": "Not found."})
        return self._serve_static(path)

    def do_POST(self):
        if self.path.split("?", 1)[0] != "/api/calculate":
            return self._send_json(404, {"error": "Not found."})
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY_BYTES:
            return self._send_json(400, {"error": "ไม่มีข้อมูลคำขอ หรือข้อมูลมีขนาดใหญ่เกินไป"})
        try:
            payload = json.loads(self.rfile.read(length))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return self._send_json(400, {"error": "ข้อมูลคำขอไม่อยู่ในรูปแบบ JSON ที่ถูกต้อง"})
        try:
            values = validate_inputs(payload)
        except ValidationError as e:
            return self._send_json(400, {"error": str(e), "fields": e.fields})
        try:
            return self._send_json(200, excel_engine.calculate(values))
        except excel_engine.EngineError as e:
            return self._send_json(502, {"error": str(e)})
        except Exception as e:  # unexpected: report without leaking internals
            self.log_error("calculate failed: %r", e)
            return self._send_json(500, {"error": "เกิดข้อผิดพลาดที่ไม่คาดคิดระหว่างการคำนวณ"})

    def _serve_static(self, path):
        if not os.path.isdir(DIST_DIR):
            return self._send_json(404, {"error": "Frontend not built. Run `npm run build` in frontend/ "
                                                  "or use `npm run dev`."})
        rel = "index.html" if path in ("", "/") else path.lstrip("/")
        full = os.path.realpath(os.path.join(DIST_DIR, rel))
        # Only files inside frontend/dist can ever be served.
        if not full.startswith(DIST_DIR + os.sep) or not os.path.isfile(full):
            full = os.path.join(DIST_DIR, "index.html")
        with open(full, "rb") as f:
            data = f.read()
        self.send_response(200)
        self.send_header("Content-Type", mimetypes.guess_type(full)[0] or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def main():
    httpd = ThreadingHTTPServer((config.HOST, config.PORT), Handler)
    h = excel_engine.health()
    print(f"SAM dashboard API on http://{config.HOST}:{config.PORT}")
    print(f"  workbook: {h['workbook']} (found: {h['workbookFound']})  Excel: {h['excelVersion'] or 'not found'}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
