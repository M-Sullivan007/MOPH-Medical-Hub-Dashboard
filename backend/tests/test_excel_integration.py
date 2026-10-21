"""Integration tests: real Microsoft Excel recalculates temp copies of the workbook.

Slow (~9 s per case). Skipped automatically if Excel or the workbook is missing.
Expected values are Excel's own cached results:
  A = SAM BaseCase.xlsx (same SAM, same 7 inputs as the dashboard defaults)
  B = SAM ใหม่ใกล้ฉัน.xlsx as stored (its own scenario)
"""

import json
import os
import sys
import threading
import unittest
import urllib.error
import urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

import config  # noqa: E402
import excel_engine  # noqa: E402

DEFAULTS = [float(f["default"]) for f in config.INPUTS]
GOLDEN_A = (161424279558.78577, 0.0038153380703427582)
STORED_B = [22250, 3926.4705882352939, 6778, 2259.3333333333335, 23640, 10280, 3080]
GOLDEN_B = (212205653549.28036, 0.0049963794606525981)
REL_TOL = 1e-9

AVAILABLE = os.path.isdir("/Applications/Microsoft Excel.app") and os.path.isfile(config.WORKBOOK_PATH)


def outputs(r):
    return r["results"]["totalImpact"]["value"], r["results"]["gdpChange"]["value"]


@unittest.skipUnless(AVAILABLE, "Microsoft Excel or the workbook is not available")
class TestExcelEngine(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        st = os.stat(config.WORKBOOK_PATH)
        cls.hash_before, cls.mtime_before = excel_engine.workbook_sha256(), st.st_mtime_ns

    @classmethod
    def tearDownClass(cls):
        # Runs after every test in this class: the original must be untouched.
        assert excel_engine.workbook_sha256() == cls.hash_before, "original workbook changed!"
        assert os.stat(config.WORKBOOK_PATH).st_mtime_ns == cls.mtime_before, "original mtime changed!"
        leftovers = os.listdir(config.WORKDIR) if os.path.isdir(config.WORKDIR) else []
        assert leftovers == [], f"temp copies left behind: {leftovers}"

    def assertRel(self, got, expected):
        self.assertLessEqual(abs(got - expected), REL_TOL * abs(expected), f"{got!r} != {expected!r}")

    def test_A_base_case_matches_basecase_workbook(self):
        r = excel_engine.calculate(DEFAULTS)
        c62, g62 = outputs(r)
        self.assertRel(c62, GOLDEN_A[0])
        self.assertRel(g62, GOLDEN_A[1])
        self.assertEqual(r["results"]["totalImpact"]["cell"], "Output!C62")
        self.assertEqual(r["results"]["gdpChange"]["cell"], "Output!G62")

    def test_B_stored_scenario_matches_cached_values(self):
        c62, g62 = outputs(excel_engine.calculate(STORED_B))
        self.assertRel(c62, GOLDEN_B[0])
        self.assertRel(g62, GOLDEN_B[1])

    def test_C_all_zero_gives_zero(self):
        self.assertEqual(outputs(excel_engine.calculate([0.0] * 7)), (0.0, 0.0))

    def test_D_doubling_inputs_doubles_outputs(self):
        c62, g62 = outputs(excel_engine.calculate([2 * v for v in DEFAULTS]))
        self.assertRel(c62, 2 * GOLDEN_A[0])
        self.assertRel(g62, 2 * GOLDEN_A[1])

    def test_E_single_sector_scenario(self):
        # Only domestic pharmaceuticals (C10, sector 34) = 1,000 million THB.
        c62, g62 = outputs(excel_engine.calculate([0, 0, 0, 0, 1000, 0, 0]))
        self.assertGreater(c62, 1000e6)  # at least the direct effect
        self.assertGreater(g62, 0)
        self.assertNotAlmostEqual(c62, GOLDEN_A[0])

    def test_F_http_end_to_end(self):
        import server
        httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        t = threading.Thread(target=httpd.serve_forever, daemon=True)
        t.start()
        base = f"http://127.0.0.1:{httpd.server_address[1]}"
        try:
            cfg = json.load(urllib.request.urlopen(base + "/api/config"))
            body = {"inputs": {f["id"]: f["default"] for f in cfg["inputs"]}}

            req = urllib.request.Request(base + "/api/calculate", json.dumps(body).encode(),
                                         {"Content-Type": "application/json"})
            r = json.load(urllib.request.urlopen(req, timeout=120))
            c62, g62 = outputs(r)
            self.assertRel(c62, GOLDEN_A[0])
            self.assertRel(g62, GOLDEN_A[1])

            bad = {"inputs": {**body["inputs"], "service_flagship": -5}}
            req = urllib.request.Request(base + "/api/calculate", json.dumps(bad).encode(),
                                         {"Content-Type": "application/json"})
            with self.assertRaises(urllib.error.HTTPError) as cm:
                urllib.request.urlopen(req)
            self.assertEqual(cm.exception.code, 400)
            self.assertIn("service_flagship", json.load(cm.exception)["fields"])
            cm.exception.close()

            with self.assertRaises(urllib.error.HTTPError) as cm:
                urllib.request.urlopen(base + "/api/../../etc/passwd")
            self.assertEqual(cm.exception.code, 404)
            cm.exception.close()
        finally:
            httpd.shutdown()


if __name__ == "__main__":
    unittest.main()
