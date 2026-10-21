import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

import config  # noqa: E402
from validation import ValidationError, validate_inputs  # noqa: E402

DEFAULTS = {f["id"]: f["default"] for f in config.INPUTS}


class TestConfig(unittest.TestCase):
    def test_mapping_matches_specification(self):
        expected = [("C6", 26, 22_500), ("C7", 25, 2_500), ("C8", 40, 4_250), ("C9", 25, 750),
                    ("C10", 34, 16_548), ("C11", 35, 6_723), ("C12", 38, 1_839.4)]
        self.assertEqual([(f["cell"], f["sector"], f["default"]) for f in config.INPUTS], expected)

    def test_default_total(self):
        self.assertAlmostEqual(sum(DEFAULTS.values()), 55_110.4, places=9)

    def test_output_cells(self):
        self.assertEqual(config.OUTPUTS["gdpChange"]["cell"], "G62")
        self.assertEqual(config.OUTPUTS["totalImpact"]["cell"], "C62")


class TestValidation(unittest.TestCase):
    def test_defaults_accepted_in_workbook_order(self):
        self.assertEqual(validate_inputs({"inputs": DEFAULTS}), [float(f["default"]) for f in config.INPUTS])

    def test_zero_accepted(self):
        self.assertEqual(validate_inputs({"inputs": {k: 0 for k in DEFAULTS}}), [0.0] * 7)

    def assertFieldError(self, fid, value):
        with self.assertRaises(ValidationError) as cm:
            validate_inputs({"inputs": {**DEFAULTS, fid: value}})
        self.assertIn(fid, cm.exception.fields)

    def test_rejects_negative(self):
        self.assertFieldError("service_flagship", -1)

    def test_rejects_text(self):
        self.assertFieldError("rnd_clinical_trial", "4250")

    def test_rejects_bool(self):
        self.assertFieldError("product_pharma", True)

    def test_rejects_nan_and_inf(self):
        self.assertFieldError("product_health", float("nan"))
        self.assertFieldError("product_health", float("inf"))

    def test_rejects_null(self):
        self.assertFieldError("product_devices", None)

    def test_rejects_over_cap(self):
        self.assertFieldError("rnd_data_platform", config.MAX_INPUT_MILLION + 1)

    def test_rejects_missing_field(self):
        partial = dict(DEFAULTS)
        del partial["service_marketplace"]
        with self.assertRaises(ValidationError) as cm:
            validate_inputs({"inputs": partial})
        self.assertIn("service_marketplace", cm.exception.fields)

    def test_rejects_unknown_field(self):
        with self.assertRaises(ValidationError):
            validate_inputs({"inputs": {**DEFAULTS, "C13": 5}})

    def test_rejects_bad_shape(self):
        for bad in (None, [], {"values": DEFAULTS}, {"inputs": [1, 2]}):
            with self.assertRaises(ValidationError):
                validate_inputs(bad)


if __name__ == "__main__":
    unittest.main()
