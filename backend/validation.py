"""Validate a calculation request before anything touches Excel."""

import math

from config import INPUTS, MAX_INPUT_MILLION


class ValidationError(ValueError):
    """Raised with a user-readable message (and per-field details)."""

    def __init__(self, message, fields=None):
        super().__init__(message)
        self.fields = fields or {}


def validate_inputs(payload) -> list:
    """Return the 7 values (million THB) in workbook order, or raise ValidationError.

    Values are never adjusted or rounded: invalid input is rejected, not "fixed".
    """
    if not isinstance(payload, dict) or not isinstance(payload.get("inputs"), dict):
        raise ValidationError('Request body must be {"inputs": {...}}.')
    inputs = payload["inputs"]

    known = [f["id"] for f in INPUTS]
    unknown = sorted(set(inputs) - set(known))
    if unknown:
        raise ValidationError("Unknown input id(s): " + ", ".join(unknown))

    errors = {}
    values = []
    for field in INPUTS:
        fid = field["id"]
        if fid not in inputs:
            errors[fid] = "Missing value."
            continue
        v = inputs[fid]
        # bool is a subclass of int in Python; reject it explicitly.
        if isinstance(v, bool) or not isinstance(v, (int, float)):
            errors[fid] = "Must be a number."
        elif not math.isfinite(v):
            errors[fid] = "Must be a finite number."
        elif v < 0:
            errors[fid] = "Cannot be negative."
        elif v > MAX_INPUT_MILLION:
            errors[fid] = f"Exceeds the maximum of {MAX_INPUT_MILLION:,} million THB."
        else:
            values.append(float(v))

    if errors:
        raise ValidationError("Some inputs are invalid.", errors)
    return values
