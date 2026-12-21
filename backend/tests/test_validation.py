import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

import config  # noqa: E402
from allocation import AllocationError, allocate, check_allocations  # noqa: E402
from validation import ValidationError, validate_inputs  # noqa: E402

DEFAULTS = {f["id"]: f["default"] for f in config.INPUTS}


class TestConfig(unittest.TestCase):
    def test_mapping_matches_specification(self):
        self.assertEqual([(f["id"], f["default"]) for f in config.INPUTS],
                         [("service", 20_615.93), ("rnd", 21_880.33), ("product", 20_933.07)])
        self.assertEqual(config.CLEARED_INPUT_CELLS, ["C6", "C7", "C8", "C9", "C10", "C11", "C12"])
        self.assertEqual([(a["hub"], a["sector"], a["ratio"], a["row"]) for a in config.ALLOCATIONS], [
            ("service", 26, 0.440, 13), ("service", 27, 0.003, 14), ("service", 28, 0.161, 15),
            ("service", 29, 0.059, 16), ("service", 30, 0.025, 17), ("service", 31, 0.058, 18),
            ("service", 32, 0.088, 19), ("service", 33, 0.108, 20), ("service", 36, 0.024, 21),
            ("service", 37, 0.034, 22), ("product", 34, 0.231, 23), ("product", 35, 0.506, 24),
            ("product", 38, 0.070, 25), ("product", 39, 0.193, 26), ("rnd", 40, 0.310, 27), ("rnd", 41, 0.690, 28)])

    def test_default_total(self):
        self.assertAlmostEqual(sum(DEFAULTS.values()), 63_429.33, places=9)  # R&D-led defaults since 2026-12-02

    def test_output_cells(self):
        self.assertEqual(config.OUTPUTS["gdpChange"]["cell"], "G62")
        self.assertEqual(config.OUTPUTS["totalImpact"]["cell"], "C62")


class TestAllocation(unittest.TestCase):
    ZERO = {"service": 0.0, "rnd": 0.0, "product": 0.0}

    def split(self, **budgets):
        rows = allocate({**self.ZERO, **budgets}, config.ALLOCATIONS, 1.0)
        return {a["sector"]: a["baht"] for a in rows}

    def assertSplit(self, got, want):
        for sector, amount in want.items():
            self.assertAlmostEqual(got[sector], amount, places=9, msg=f"sector {sector}")

    def test_A_rnd(self):
        self.assertSplit(self.split(rnd=1000), {40: 310, 41: 690})

    def test_B_service(self):
        self.assertSplit(self.split(service=1000), {26: 440, 27: 3, 28: 161, 29: 59, 30: 25, 31: 58,
                                                    32: 88, 33: 108, 36: 24, 37: 34})

    def test_C_product(self):
        self.assertSplit(self.split(product=1000), {34: 231, 35: 506, 38: 70, 39: 193})

    def test_D_zero(self):
        self.assertEqual(set(self.split().values()), {0.0})

    def test_E_independent_hubs(self):
        budgets = {"service": 12_345.6789, "rnd": 777.0, "product": 98_765.4321}
        rows = allocate(budgets, config.ALLOCATIONS, config.BAHT_PER_MILLION)
        for a in rows:
            self.assertEqual(a["baht"], budgets[a["hub"]] * config.BAHT_PER_MILLION * a["ratio"])
        for hub, budget in budgets.items():
            total = sum(a["baht"] for a in rows if a["hub"] == hub)
            self.assertLessEqual(abs(total - budget * 1e6), 1e-9 * budget * 1e6)

    def test_rejects_bad_ratio_sum_without_normalising(self):
        import copy
        m = copy.deepcopy({"inputs": config.INPUTS, "allocations": config.ALLOCATIONS,
                           "clearedInputCells": config.CLEARED_INPUT_CELLS})
        m["allocations"][-1]["ratio"] = 0.6
        with self.assertRaises(AllocationError) as cm:
            check_allocations(m)
        self.assertIn("hub rnd", str(cm.exception))
        self.assertEqual(config.ALLOCATIONS[-1]["ratio"], 0.69)

    def test_rejects_missing_mapping_and_reused_row(self):
        m = {"inputs": config.INPUTS, "clearedInputCells": config.CLEARED_INPUT_CELLS,
             "allocations": [a for a in config.ALLOCATIONS if a["hub"] != "product"]}
        with self.assertRaisesRegex(AllocationError, "hub product: no sector mapping"):
            check_allocations(m)
        m["allocations"] = [dict(a) for a in config.ALLOCATIONS]
        m["allocations"][0]["row"] = 6
        with self.assertRaisesRegex(AllocationError, "already used"):
            check_allocations(m)


class TestValidation(unittest.TestCase):
    def test_defaults_accepted_in_workbook_order(self):
        self.assertEqual(validate_inputs({"inputs": DEFAULTS}), {f["id"]: float(f["default"]) for f in config.INPUTS})

    def test_zero_accepted(self):
        self.assertEqual(validate_inputs({"inputs": {k: 0 for k in DEFAULTS}}), {k: 0.0 for k in DEFAULTS})

    def assertFieldError(self, fid, value):
        with self.assertRaises(ValidationError) as cm:
            validate_inputs({"inputs": {**DEFAULTS, fid: value}})
        self.assertIn(fid, cm.exception.fields)

    def test_rejects_negative(self):
        self.assertFieldError("service", -1)

    def test_rejects_text(self):
        self.assertFieldError("rnd", "4250")

    def test_rejects_bool(self):
        self.assertFieldError("product", True)

    def test_rejects_nan_and_inf(self):
        self.assertFieldError("product", float("nan"))
        self.assertFieldError("product", float("inf"))

    def test_rejects_null(self):
        self.assertFieldError("product", None)

    def test_rejects_over_cap(self):
        self.assertFieldError("rnd", config.MAX_INPUT_MILLION + 1)

    def test_rejects_missing_field(self):
        partial = dict(DEFAULTS)
        del partial["service"]
        with self.assertRaises(ValidationError) as cm:
            validate_inputs({"inputs": partial})
        self.assertIn("service", cm.exception.fields)

    def test_rejects_unknown_field(self):
        with self.assertRaises(ValidationError):
            validate_inputs({"inputs": {**DEFAULTS, "C13": 5}})

    def test_rejects_bad_shape(self):
        for bad in (None, [], {"values": DEFAULTS}, {"inputs": [1, 2]}):
            with self.assertRaises(ValidationError):
                validate_inputs(bad)


if __name__ == "__main__":
    unittest.main()
