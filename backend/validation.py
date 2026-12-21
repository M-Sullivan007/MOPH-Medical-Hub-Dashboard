"""Validate a calculation request before anything touches Excel."""

import math

from config import INPUTS, MAX_INPUT_MILLION


class ValidationError(ValueError):
    """Raised with a user-readable message (and per-field details)."""

    def __init__(self, message, fields=None):
        super().__init__(message)
        self.fields = fields or {}


def validate_inputs(payload) -> list:
    """Return {hub id: budget (million THB)} for the 3 hubs, or raise ValidationError.

    Values are never adjusted or rounded: invalid input is rejected, not "fixed".
    """
    if not isinstance(payload, dict) or not isinstance(payload.get("inputs"), dict):
        raise ValidationError('รูปแบบคำขอไม่ถูกต้อง (ต้องเป็น {"inputs": {...}})')
    inputs = payload["inputs"]

    known = [f["id"] for f in INPUTS]
    unknown = sorted(set(inputs) - set(known))
    if unknown:
        raise ValidationError("ไม่รู้จักรายการงบประมาณ: " + ", ".join(unknown))

    errors = {}
    values = {}
    for field in INPUTS:
        fid = field["id"]
        if fid not in inputs:
            errors[fid] = "ไม่มีค่างบประมาณ"
            continue
        v = inputs[fid]
        # bool is a subclass of int in Python; reject it explicitly.
        if isinstance(v, bool) or not isinstance(v, (int, float)):
            errors[fid] = "ต้องเป็นตัวเลข"
        elif not math.isfinite(v):
            errors[fid] = "ต้องเป็นตัวเลขที่มีค่าจำกัด"
        elif v < 0:
            errors[fid] = "ต้องไม่ติดลบ"
        elif v > MAX_INPUT_MILLION:
            errors[fid] = f"เกินวงเงินสูงสุด {MAX_INPUT_MILLION:,} ล้านบาท"
        else:
            values[fid] = float(v)

    if errors:
        raise ValidationError("มีค่างบประมาณบางรายการไม่ถูกต้อง", errors)
    return values
