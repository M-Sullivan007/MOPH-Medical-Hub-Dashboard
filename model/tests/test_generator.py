"""Generator tests. Run from 03_Dashboard/:  python3 -m unittest discover -s model/tests -v

Tests marked "needs workbook" are skipped when the confidential workbook is absent
(e.g. on a fresh clone); everything else runs anywhere with Python 3.10+.
"""

import copy
import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(MODEL, "generator"))

import build  # noqa: E402
from audit import AuditError, audit  # noqa: E402
from transform import invert  # noqa: E402
from workbook import Cell, read_workbook, shift_formula  # noqa: E402

with open(os.path.join(MODEL, "mapping.json"), encoding="utf-8") as _f:
    MAPPING = json.load(_f)
WORKBOOK = build.default_workbook()
HAVE_WORKBOOK = os.path.isfile(WORKBOOK)
needs_workbook = unittest.skipUnless(HAVE_WORKBOOK, "SAM workbook not present (confidential, not in git)")


class Pure(unittest.TestCase):
    def test_invert_known_matrix(self):
        inv = invert([[4.0, 7.0], [2.0, 6.0]])
        for got, want in zip(sum(inv, []), [0.6, -0.7, -0.2, 0.4]):
            self.assertAlmostEqual(got, want, places=15)

    def test_invert_needs_pivoting(self):
        inv = invert([[0.0, 1.0], [1.0, 0.0]])
        self.assertEqual(inv, [[0.0, 1.0], [1.0, 0.0]])

    def test_invert_singular_raises(self):
        with self.assertRaises(ValueError):
            invert([[1.0, 2.0], [2.0, 4.0]])

    def test_shift_formula_moves_relative_refs_only(self):
        self.assertEqual(shift_formula("SAM_Health!B2/SAM_Health!B$135", 1, 2), "SAM_Health!D3/SAM_Health!D$135")
        self.assertEqual(shift_formula("SUM($A1:B$2)", 3, 1), "SUM($A4:C$2)")
        self.assertEqual(shift_formula("'Matrix-I'!B2-'Matrix-A'!B2", 0, 1), "'Matrix-I'!C2-'Matrix-A'!C2")
        self.assertEqual(shift_formula("LOG10(A1)", 1, 0), "LOG10(A2)")  # function names untouched

    def test_mapping_matches_the_model_invariants(self):
        self.assertEqual([(f["id"], f["default"]) for f in MAPPING["inputs"]],
                         [("service", 20615.93), ("rnd", 21880.33), ("product", 20933.07)])
        self.assertEqual([(a["sector"], a["row"]) for a in MAPPING["allocations"]],
                         [(26, 13), (27, 14), (28, 15), (29, 16), (30, 17), (31, 18), (32, 19), (33, 20),
                          (36, 21), (37, 22), (34, 23), (35, 24), (38, 25), (39, 26), (40, 27), (41, 28)])
        self.assertEqual(MAPPING["clearedInputCells"], [f"C{r}" for r in range(6, 13)])
        self.assertEqual(MAPPING["outputs"]["gdpChange"]["cell"], "G62")
        self.assertEqual(MAPPING["outputs"]["totalImpact"]["cell"], "C62")
        self.assertEqual((MAPPING["inputSheet"], MAPPING["outputSheet"], MAPPING["bahtPerMillion"]),
                         ("Input", "Output", 1_000_000))

    def test_committed_coefficients_cover_every_allocated_sector(self):
        with open(build.DEFAULT_OUT, encoding="utf-8") as f:
            art = json.load(f)
        self.assertEqual(set(art["sectors"]), {str(a["sector"]) for a in MAPPING["allocations"]})
        self.assertEqual(art["source"]["modelMappingSha256"], build.model_mapping_sha256(MAPPING))


@needs_workbook
class WithWorkbook(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.wb = read_workbook(WORKBOOK)

    def mutated(self, sheet, ref, **changes):
        wb = copy.deepcopy(self.wb)
        old = wb.sheet(sheet).get(ref)
        wb.sheet(sheet).cells[ref] = Cell(**{"value": old.value, "formula": old.formula,
                                             "array_ref": old.array_ref, **changes})
        return wb

    def assert_rejected(self, wb, mapping=MAPPING, text=""):
        with self.assertRaises(AuditError) as ctx:
            audit(wb, mapping)
        if text:
            self.assertTrue(any(text in p for p in ctx.exception.problems), ctx.exception.problems[:5])

    def test_real_workbook_places_each_sector_shock_once(self):
        st = audit(self.wb, MAPPING)
        self.assertEqual(sorted(k for _, k in st.shock_cells), list(range(1, 43)))
        self.assertFalse(any("shock" in w for w in st.warnings), st.warnings)

    def test_rejects_a_duplicated_sector_shock(self):
        # The original workbook's AE79: sector 31 again, in column COM_D_SEC30 on row COM_D_SEC31.
        self.assert_rejected(self.mutated("Exogenous demand shock vector", "AE79", formula="Input!J36"),
                             text="sector 31's shock (Input!J36) is placed 2 times")

    def test_rejects_a_missing_sector_shock(self):
        self.assert_rejected(self.mutated("Exogenous demand shock vector", "AF79", formula=None, value=0.0),
                             text="sector 31's shock (Input!J36) is placed 0 times")

    def test_rejects_changed_output_range(self):
        self.assert_rejected(self.mutated("Output", "C62", formula="SUM(C57:C60)"), text="Output!C62")

    def test_rejects_unknown_function_in_chain(self):
        self.assert_rejected(self.mutated("Output", "N10", formula="OFFSET(F10,0,0)*J10"), text="Output!N10")

    def test_rejects_moved_minverse_range(self):
        self.assert_rejected(self.mutated("Matrix (I-A) inv", "B2", formula="MINVERSE('Matrix (I-A)'!B2:EC133)"),
                             text="MINVERSE")

    def test_rejects_unsupported_shock_formula(self):
        self.assert_rejected(self.mutated("Exogenous demand shock vector", "C5", formula="Input!J7*2"),
                             text="unsupported formula")

    def test_rejects_extra_constant_input(self):
        self.assert_rejected(self.mutated("Input", "C30", value=5.0), text="fixed term")

    def test_rejects_a_filled_allocation_row(self):
        self.assert_rejected(self.mutated("Input", "D13", value=26.0), text="Input!D13")

    def test_rejects_allocation_row_outside_the_table(self):
        m = copy.deepcopy(MAPPING)
        m["allocations"][0]["row"] = 50
        self.assert_rejected(self.wb, m, text="outside table InputImpact")

    def test_golden_cases_and_determinism(self):
        a1, _ = build.generate(WORKBOOK, MAPPING)
        a2, _ = build.generate(WORKBOOK, MAPPING)
        self.assertEqual(build.dumps(a1), build.dumps(a2))

        # Golden A comes from the Excel run (model/validation/excel-comparison.json, "base case").
        with open(os.path.join(MODEL, "validation", "excel-comparison.json"), encoding="utf-8") as f:
            base = next(x for x in json.load(f)["scenarios"] if x["name"] == "base case")
        t = g = 0.0
        for a in MAPPING["allocations"]:
            budget = base["inputsMillion"][a["hub"]]
            c = a1["sectors"][str(a["sector"])]
            t += budget * 1_000_000 * a["ratio"] * c["totalImpactPerBaht"]
            g += budget * 1_000_000 * a["ratio"] * c["gdpChangePerBaht"]
        self.assertLess(abs(t / base["excel"]["totalImpact"] - 1), 1e-12)
        self.assertLess(abs(g / base["excel"]["gdpChange"] - 1), 1e-12)

    def test_check_mode_detects_a_stale_artifact(self):
        with tempfile.TemporaryDirectory() as d:
            out = os.path.join(d, "c.json")
            self.assertEqual(build.main(["--workbook", WORKBOOK, "--out", out]), 0)
            self.assertEqual(build.main(["--workbook", WORKBOOK, "--out", out, "--check"]), 0)
            with open(out, "a", encoding="utf-8") as f:
                f.write(" ")
            self.assertEqual(build.main(["--workbook", WORKBOOK, "--out", out, "--check"]), 1)

    def test_committed_artifact_is_up_to_date(self):
        self.assertEqual(build.main(["--workbook", WORKBOOK, "--check"]), 0)


if __name__ == "__main__":
    unittest.main()
