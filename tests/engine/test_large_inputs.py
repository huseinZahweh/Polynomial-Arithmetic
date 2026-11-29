"""Any-size operands: linear-time block reduction, condensed traces, and precise parse errors."""
import random

import pytest

from backend.engine.additive import MOD_REDUCE, TRACE_STEP_LIMIT_BITS, block_reduce, modulo
from backend.engine.fields import list_fields
from backend.engine.multiply import multiply
from backend.engine.polyrepr import ALGEBRAIC_TO_INT, MAX_INPUT_BITS, parse_value


def schoolbook_reduce(value: int, modulus: int, m: int) -> int:
    """Reference: cancel one leading term at a time (Stallings Ch. 4)."""
    while value.bit_length() > m:
        value ^= modulus << (value.bit_length() - 1 - m)
    return value


@pytest.mark.parametrize("field", list_fields(), ids=lambda f: f"m{f.m}")
def test_block_reduce_matches_schoolbook_on_every_field(field):
    rng = random.Random(field.m)
    for bits in (field.m - 1, field.m, field.m + 1, 2 * field.m + 300, 5000, 20011):
        value = rng.getrandbits(bits) | (1 << (bits - 1))
        assert block_reduce(value, field.mod_poly, field.m) == schoolbook_reduce(value, field.mod_poly, field.m)


def test_block_reduce_matches_schoolbook_for_arbitrary_moduli():
    """Correct for any degree-m modulus (sparse, dense, even reducible), not just field moduli."""
    rng = random.Random(455)
    for _ in range(300):
        m = rng.randint(1, 700)
        modulus = (1 << m) | rng.getrandbits(m)
        value = rng.getrandbits(rng.randint(1, 6000))
        assert block_reduce(value, modulus, m) == schoolbook_reduce(value, modulus, m)


def test_block_reduce_edge_cases():
    assert block_reduce(0, 0x11B, 8) == 0
    assert block_reduce(0x57, 0x11B, 8) == 0x57          # already reduced
    assert block_reduce(0x100, 0x11B, 8) == 0x1B         # x^8 = x^4 + x^3 + x + 1
    assert block_reduce((1 << 50) | 5, 1 << 8, 8) == 5   # m(x) = x^m keeps the low bits


def test_untraced_modulo_uses_linear_path_for_megabit_inputs():
    rng = random.Random(1)
    value = rng.getrandbits(MAX_INPUT_BITS) | (1 << (MAX_INPUT_BITS - 1))
    for field in list_fields():
        if field.m in (8, 163, 571):
            # Spot-check against a cheaper reference: reduce the top half and bottom half separately.
            half = MAX_INPUT_BITS // 2
            hi, lo = value >> half, value & ((1 << half) - 1)
            x_half = modulo(1 << half, field.mod_poly, field.m)
            expected = multiply(modulo(hi, field.mod_poly, field.m), x_half, field.mod_poly, field.m) ^ modulo(lo, field.mod_poly, field.m)
            assert modulo(value, field.mod_poly, field.m) == expected


def test_mod_reduce_keeps_full_steps_up_to_the_trace_limit():
    value = 1 << (TRACE_STEP_LIMIT_BITS - 1)
    result, trace = MOD_REDUCE(value, 0x11B, 8)
    assert not trace.get("condensed")
    assert trace["step_count"] == len(trace["steps"]) > 0
    assert result == schoolbook_reduce(value, 0x11B, 8)


def test_mod_reduce_condenses_oversized_inputs():
    value = (1 << (TRACE_STEP_LIMIT_BITS + 10)) | 0xABC
    result, trace = MOD_REDUCE(value, 0x11B, 8)
    assert trace["condensed"] is True
    assert trace["steps"] == [] and trace["initial_value"] is None
    assert trace["initial_bit_length"] == TRACE_STEP_LIMIT_BITS + 11
    assert trace["reduced_hex"] == format(result, "02X")
    assert result == schoolbook_reduce(value, 0x11B, 8)


def test_algebraic_parser_handles_long_sums_and_cancellation():
    terms = " + ".join(f"x^{e}" for e in range(0, 200_000, 3))
    value = ALGEBRAIC_TO_INT(terms + " + x^3")  # x^3 appears twice and cancels
    assert value.bit_count() == len(range(0, 200_000, 3)) - 1
    assert not (value >> 3) & 1
    assert ALGEBRAIC_TO_INT(f"x^{MAX_INPUT_BITS - 1}") == 1 << (MAX_INPUT_BITS - 1)
    with pytest.raises(ValueError, match="below"):
        ALGEBRAIC_TO_INT(f"x^{MAX_INPUT_BITS}")


@pytest.mark.parametrize("text,base,fragment", [
    ("5G", "hex", "character 'G' at position 2"),
    ("0x5 7", "hex", "character ' ' at position 4"),
    ("10201", "bin", "character '2' at position 3"),
    ("", "hex", "has no digits"),
    ("x^3 + + 1", "algebraic", "term 2 is empty"),
    ("x^3 + y", "algebraic", "term 2 'y'"),
])
def test_parse_errors_name_the_problem_and_position(text, base, fragment):
    with pytest.raises(ValueError) as error:
        parse_value(text, base)
    assert fragment in str(error.value)


def test_parse_errors_do_not_echo_huge_inputs():
    text = "F" * 100_000 + "G"
    with pytest.raises(ValueError) as error:
        parse_value(text, "hex")
    message = str(error.value)
    assert len(message) < 300
    assert "100,001 characters" in message and "position 100001" in message
