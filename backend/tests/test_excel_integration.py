"""Integration tests: real Microsoft Excel recalculates temp copies of the workbook.

Slow (~9 s per case). Skipped automatically if Excel or the workbook is missing.
Golden A = Excel's result for hub budgets 25,000 / 5,000 / 37,000 million THB (the defaults until
2026-12-02) split with the fixed ratios, recorded from model/validation/compare_excel.py.
Golden R = the R&D-led reference case 20,615.93 / 21,880.33 / 20,933.07 (the defaults since 2026-12-02).
Every run also re-reads the 16 allocation cells, C6:C12 and Input!J inside excel_engine.py.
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

DEFAULTS = {f["id"]: float(f["default"]) for f in config.INPUTS}
CASE_A = {"service": 25000.0, "rnd": 5000.0, "product": 37000.0}
GOLDEN_A = (194721277089.40045, 0.004799161324386697)  # 2026-10-29, corrected workbook sha256 eb3c7bac…
CASE_R = {"service": 20615.93, "rnd": 21880.33, "product": 20933.07}
GOLDEN_R = (192855188351.5799, 0.004999964487474857)  # 2026-12-02, same workbook
# Brief test A: Year 1 / Year 2 shares per hub (Year 3 = the rest) of the R&D-led budgets.
YEAR_SHARES = {"service": (0.20, 0.40), "rnd": (0.50, 0.30), "product": (0.40, 0.30)}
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

    def test_A_base_case_matches_golden(self):
        r = excel_engine.calculate(CASE_A)
        c62, g62 = outputs(r)
        self.assertRel(c62, GOLDEN_A[0])
        self.assertRel(g62, GOLDEN_A[1])
        self.assertEqual(r["results"]["totalImpact"]["cell"], "Output!C62")
        self.assertEqual(r["results"]["gdpChange"]["cell"], "Output!G62")
        # 16 sector amounts, each from its own hub, summing to each hub budget.
        self.assertEqual([a["sector"] for a in r["allocations"]], [a["sector"] for a in config.ALLOCATIONS])
        for hub, budget in CASE_A.items():
            total = sum(a["baht"] for a in r["allocations"] if a["hub"] == hub)
            self.assertRel(total, budget * config.BAHT_PER_MILLION)

    def test_B_old_inputs_left_active_are_caught(self):
        # Without clearing C6:C12 the workbook's stored scenario would be added to the
        # allocations; the read-back of Input!J must refuse to show a result.
        from xlsx_reader import read_cells
        stored = read_cells(config.WORKBOOK_PATH, {config.INPUT_SHEET: config.CLEARED_INPUT_CELLS})
        if not any(stored.values()):
            self.skipTest("the workbook stores no amounts in C6:C12")
        saved = config.CLEARED_INPUT_CELLS
        config.CLEARED_INPUT_CELLS = []
        try:
            with self.assertRaises(excel_engine.EngineError):
                excel_engine.calculate(DEFAULTS)
        finally:
            config.CLEARED_INPUT_CELLS = saved

    def test_C_all_zero_gives_zero(self):
        self.assertEqual(outputs(excel_engine.calculate({k: 0.0 for k in DEFAULTS})), (0.0, 0.0))

    def test_D_doubling_inputs_doubles_outputs(self):
        c62, g62 = outputs(excel_engine.calculate({k: 2 * v for k, v in CASE_A.items()}))
        self.assertRel(c62, 2 * GOLDEN_A[0])
        self.assertRel(g62, 2 * GOLDEN_A[1])

    def test_E_single_hub_scenario(self):
        r = excel_engine.calculate({"service": 0.0, "rnd": 1000.0, "product": 0.0})
        c62, g62 = outputs(r)
        self.assertGreater(c62, 1000e6)  # at least the direct effect
        self.assertGreater(g62, 0)
        self.assertEqual({a["sector"] for a in r["allocations"] if a["baht"]}, {40, 41})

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
            c62, g62 = outputs(r)  # the defaults are the R&D-led case since 2026-12-02
            self.assertRel(c62, GOLDEN_R[0])
            self.assertRel(g62, GOLDEN_R[1])

            self.assertEqual(len(cfg["allocations"]), 16)
            bad = {"inputs": {**body["inputs"], "service": -5}}
            req = urllib.request.Request(base + "/api/calculate", json.dumps(bad).encode(),
                                         {"Content-Type": "application/json"})
            with self.assertRaises(urllib.error.HTTPError) as cm:
                urllib.request.urlopen(req)
            self.assertEqual(cm.exception.code, 400)
            self.assertIn("service", json.load(cm.exception)["fields"])
            cm.exception.close()

            with self.assertRaises(urllib.error.HTTPError) as cm:
                urllib.request.urlopen(base + "/api/../../etc/passwd")
            self.assertEqual(cm.exception.code, 404)
            cm.exception.close()
        finally:
            httpd.shutdown()

    def test_G_yearly_runs_are_isolated(self):
        # The yearly page runs one ordinary calculation per year. Each run uses a fresh copy of the
        # original workbook, so nothing may carry over: repeats are identical, the project result
        # is unchanged afterwards, and (the model is linear) the three years add up to the project.
        years = []
        for i in range(3):
            year = {}
            for hub, budget in CASE_R.items():
                y1, y2 = budget * YEAR_SHARES[hub][0], budget * YEAR_SHARES[hub][1]
                year[hub] = (y1, y2, budget - y1 - y2)[i]
            years.append(year)
        project = outputs(excel_engine.calculate(CASE_R))
        yearly = [outputs(excel_engine.calculate(y)) for y in years]
        year1_again = outputs(excel_engine.calculate(years[0]))
        project_again = outputs(excel_engine.calculate(CASE_R))
        self.assertRel(project[0], GOLDEN_R[0])
        self.assertRel(project[1], GOLDEN_R[1])
        self.assertEqual(year1_again, yearly[0])
        self.assertEqual(project_again, project)
        self.assertRel(sum(y[0] for y in yearly), project[0])
        self.assertRel(sum(y[1] for y in yearly), project[1])


if __name__ == "__main__":
    unittest.main()
