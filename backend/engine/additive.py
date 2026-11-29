"""GF(2^m) addition, subtraction, and polynomial modulo reduction with step traces.

Original Author
---------------
Hussein Abbas — Milestone 1 (Field Configuration, I/O, Additive/Modulo & Utilities).

Mathematical Context & Course References
----------------------------------------
* **Stallings Chapter 4 (Finite Fields):** Over ``GF(2)``, coefficient addition
  and subtraction are both modulo-2 bitwise XOR (``1 + 1 = 0``, ``-1 = +1``),
  so ``f(x) + g(x) = f(x) - g(x) = f(x) XOR g(x)`` with no carry propagation.
  Modulo reduction repeatedly cancels the highest term ``x^d`` (``d >= m``) by
  XORing with the shifted modulus ``x^(d - m) * m(x)`` until ``deg(r) < m``.
* **Stallings Chapter 5 (AES):** Byte XOR (AddRoundKey) and ``GF(2^8)`` reduction
  modulo ``x^8 + x^4 + x^3 + x + 1`` (``0x11B``).
* **Stallings Chapter 6 (Block Cipher Operation) & Chapter 10 (ECC):** Identical
  characteristic-2 XOR addition and sparse-modulus reduction over ``GF(2^128)``
  (XTS-AES) and ``GF(2^163)..GF(2^571)`` (binary elliptic curves).
"""
from __future__ import annotations

from functools import lru_cache
from typing import Any

from .polyrepr import (
    INT_TO_ALGEBRAIC,
    INT_TO_BIN,
    INT_TO_HEX,
    validate_modulus,
    validate_non_negative_poly,
)

# Inputs whose degree exceeds m by more than this many bits skip the one-term-at-a-time
# loop and use block reduction, which handles each block of bits in a single step.
_BLOCK_REDUCE_MIN_EXCESS_BITS = 256

# Largest input (in bits) whose reduction is recorded step by step. Above this size the
# textbook table would hold thousands of rows of megabit values, so MOD_REDUCE returns a
# condensed summary instead (the reduced value itself is always exact).
TRACE_STEP_LIMIT_BITS = 4096


@lru_cache(maxsize=32)
def _byte_fold_table(m_poly_int: int, m_degree: int) -> tuple[int, ...]:
    """Return ``T[h] = (h(x) * x^m) mod m(x)`` for every 8-bit overflow ``h``.

    Built from the 8 single-bit entries by linearity over ``GF(2)``:
    ``T[h] = T[h without its lowest bit] XOR T[lowest bit of h]``.
    """
    singles = [_reduce(1 << (m_degree + i), m_poly_int, m_degree) for i in range(8)]
    table = [0] * 256
    for h in range(1, 256):
        low_bit = h & -h
        table[h] = table[h ^ low_bit] ^ singles[low_bit.bit_length() - 1]
    return tuple(table)


def block_reduce(value_int: int, m_poly_int: int, m_degree: int) -> int:
    """Reduce an arbitrarily long polynomial modulo ``m(x)`` in linear time.

    The schoolbook loop in :func:`_reduce` cancels one leading term per iteration, and each
    iteration XORs a number as long as the input, so an ``N``-bit input costs about ``N^2``
    bit operations. This routine streams the input from its most significant end in blocks
    and keeps a running remainder ``r`` of fewer than ``m`` bits, giving ``O(N)`` work.
    It produces exactly the same remainder as :func:`_reduce` for any modulus of degree ``m``.

    Two strategies, chosen from the shape of ``m(x) = x^m + L(x)``:

    * **Sparse fold** (trinomials/pentanomials such as the NIST fields): since
      ``x^m = L(x) (mod m(x))``, an overflow ``h`` above bit ``m`` folds back as
      ``h(x) * L(x)``, computed with one shift per term of ``L``. Blocks of
      ``w = m - deg(L)`` bits are absorbed per step, so ``deg(h * L) < m`` always.
    * **Byte table** (small or dense moduli, e.g. AES ``0x11B``): absorb one byte per
      step and fold the 8 overflow bits with a 256-entry lookup table.

    Args:
        value_int: Non-negative polynomial bitmask of any length.
        m_poly_int: Reduction polynomial with bit ``m_degree`` set.
        m_degree: Field extension degree ``m >= 1``.

    Returns:
        ``value_int mod m(x)`` with degree ``< m_degree``.

    Complexity:
        Time ``O(N)`` word operations for an ``N``-bit input (``O(N * wt(L) / w)``
        shifts in the sparse case); space ``O(N)`` for the digit buffer.
    """
    validate_non_negative_poly(value_int, "value_int")
    validate_modulus(m_poly_int, m_degree)
    if value_int.bit_length() <= m_degree:
        return value_int

    mask = (1 << m_degree) - 1
    tail = m_poly_int & mask  # L(x) = m(x) - x^m
    if tail == 0:  # m(x) = x^m: the remainder is simply the low m bits.
        return value_int & mask

    block = m_degree - (tail.bit_length() - 1)
    taps = [i for i in range(tail.bit_length()) if (tail >> i) & 1]
    if block >= 16 and len(taps) <= 8:
        digits = format(value_int, "b")
        # The leading block has at most `block <= m` bits, so it is already reduced.
        first = len(digits) % block or block
        remainder = int(digits[:first], 2)
        for start in range(first, len(digits), block):
            remainder = (remainder << block) | int(digits[start:start + block], 2)
            overflow = remainder >> m_degree
            if overflow:
                folded = 0
                for tap in taps:
                    folded ^= overflow << tap
                remainder = (remainder & mask) ^ folded
        return remainder

    table = _byte_fold_table(m_poly_int, m_degree)
    remainder = 0
    for byte in value_int.to_bytes((value_int.bit_length() + 7) // 8, "big"):
        remainder = (remainder << 8) | byte
        overflow = remainder >> m_degree
        if overflow:
            remainder = (remainder & mask) ^ table[overflow]
    return remainder


def _reduce(
    value_int: int,
    m_poly_int: int,
    m_degree: int,
    steps: list[dict[str, int]] | None = None,
) -> int:
    """Iteratively cancel leading terms of degree ``>= m_degree`` via shifted XOR.

    Args:
        value_int: Non-negative polynomial bitmask to reduce.
        m_poly_int: Reduction polynomial ``m(x)`` of degree ``m_degree`` (bit ``m`` set).
        m_degree: Field extension degree ``m >= 1``.
        steps: Optional list; when provided, appends one dict per cancellation step
            recording ``target_degree``, ``shift``, ``before``, ``reducer``, ``after``.

    Returns:
        Reduced polynomial bitmask ``r`` satisfying ``0 <= r < 2^m_degree``.

    Raises:
        TypeError: If inputs are non-integers or booleans.
        ValueError: If inputs are negative or ``deg(m_poly_int) != m_degree``.

    Complexity:
        Let ``d = deg(value_int)`` and ``m = m_degree``. Executes at most
        ``max(0, d - m + 1)`` iterations, each performing an ``O(d)``-bit shift
        and XOR, for worst-case time ``O((d - m + 1) * d)`` bit operations and
        ``O(1)`` auxiliary space when ``steps is None`` (``O((d - m + 1) * d)``
        with trace collection).
    """
    validate_non_negative_poly(value_int, "value_int")
    validate_modulus(m_poly_int, m_degree)

    if steps is None and value_int.bit_length() - m_degree > _BLOCK_REDUCE_MIN_EXCESS_BITS:
        # Same remainder, linear time: no per-step records are needed here.
        return block_reduce(value_int, m_poly_int, m_degree)

    remainder = value_int
    # bit_length() > m_degree is equivalent to deg(remainder) >= m_degree.
    while remainder.bit_length() > m_degree:
        target_degree = remainder.bit_length() - 1
        shift = target_degree - m_degree
        # Align m(x)'s leading x^m term with remainder's leading x^d term and cancel via XOR.
        reducer = m_poly_int << shift
        next_remainder = remainder ^ reducer
        if steps is not None:
            steps.append(
                {
                    "target_degree": target_degree,
                    "shift": shift,
                    "before": remainder,
                    "reducer": reducer,
                    "after": next_remainder,
                }
            )
        remainder = next_remainder
    return remainder


def MOD_REDUCE(f_int: int, m_poly_int: int, m_degree: int) -> tuple[int, dict[str, Any]]:
    """Reduce ``f(x) mod m(x)`` and return a structured step-by-step trace.

    Args:
        f_int: Unreduced (or already reduced) non-negative polynomial bitmask.
        m_poly_int: Irreducible modulus bitmask of degree ``m_degree``.
        m_degree: Extension field degree ``m >= 1``.

    Returns:
        Tuple ``(reduced_int, trace_dict)`` where ``trace_dict`` has
        ``trace_type="mod_reduce"``, ``m_degree``, ``m_poly_int``,
        ``initial_value``, ``reduced_value``, ``was_reduced``, ``step_count``,
        and ``steps``.

    Raises:
        TypeError: If arguments are non-integers or booleans.
        ValueError: If ``f_int < 0`` or ``m_poly_int`` does not have degree ``m_degree``.

    Inputs longer than :data:`TRACE_STEP_LIMIT_BITS` are reduced with
    :func:`block_reduce` and return a *condensed* trace (``condensed=True``,
    ``steps=[]``, ``initial_value=None``) that records the input size instead of
    thousands of megabit-wide rows.

    Complexity:
        Time ``O(max(1, deg(f) - m + 1) * deg(f))`` bit operations;
        space ``O(max(1, deg(f) - m + 1) * deg(f))`` for trace storage.
        Condensed inputs: ``O(deg(f))`` time and ``O(1)`` trace space.
    """
    if f_int.bit_length() > TRACE_STEP_LIMIT_BITS:
        result = block_reduce(f_int, m_poly_int, m_degree)
        return result, {
            "trace_type": "mod_reduce",
            "m_degree": m_degree,
            "m_poly_int": m_poly_int,
            "initial_value": None,
            "initial_bit_length": f_int.bit_length(),
            "reduced_value": result,
            "reduced_hex": INT_TO_HEX(result, m_degree),
            "was_reduced": True,
            "condensed": True,
            "step_limit_bits": TRACE_STEP_LIMIT_BITS,
            "step_count": 0,
            "steps": [],
        }
    steps: list[dict[str, int]] = []
    result = _reduce(f_int, m_poly_int, m_degree, steps)
    return result, {
        "trace_type": "mod_reduce",
        "m_degree": m_degree,
        "m_poly_int": m_poly_int,
        "initial_value": f_int,
        "reduced_value": result,
        "was_reduced": bool(steps),
        "step_count": len(steps),
        "steps": steps,
    }


def xor_trace(a: int, b: int, m: int) -> dict[str, Any]:
    """Build bit-aligned XOR trace columns and formatted rows for ``a XOR b``.

    Args:
        a: First non-negative polynomial bitmask (typically already reduced).
        b: Second non-negative polynomial bitmask (typically already reduced).
        m: Minimum column width (field degree).

    Returns:
        Dictionary with ``algorithm="bitwise-xor"``, ``a_bin``, ``b_bin``,
        ``result_bin``, MSB-to-LSB ``columns`` (``exp``, ``a``, ``b``, ``xor``),
        and ``rows`` (``bin``, ``hex``, ``poly`` for ``a``, ``b``, ``result``).

    Raises:
        TypeError: If ``a`` or ``b`` is not an ``int`` (or is ``bool``).
        ValueError: If ``a < 0``, ``b < 0``, or ``m < 1``.

    Complexity:
        Time ``O(W)``, space ``O(W)`` where ``W = max(m, bit_length(a), bit_length(b))``.
    """
    validate_non_negative_poly(a, "operand A")
    validate_non_negative_poly(b, "operand B")
    width = max(m, a.bit_length(), b.bit_length())
    columns: list[dict[str, int]] = []
    # Walk from x^(width-1) down to x^0 so columns align left-to-right with MSB-first binary.
    for exponent in range(width - 1, -1, -1):
        bit_a = (a >> exponent) & 1
        bit_b = (b >> exponent) & 1
        columns.append({"exp": exponent, "a": bit_a, "b": bit_b, "xor": bit_a ^ bit_b})

    values = {"a": a, "b": b, "result": a ^ b}
    rows = {
        name: {
            "bin": INT_TO_BIN(value, width),
            "hex": INT_TO_HEX(value, width),
            "poly": INT_TO_ALGEBRAIC(value),
        }
        for name, value in values.items()
    }
    return {
        "algorithm": "bitwise-xor",
        "a_bin": rows["a"]["bin"],
        "b_bin": rows["b"]["bin"],
        "result_bin": rows["result"]["bin"],
        "columns": columns,
        "rows": rows,
    }


def GF2M_ADD_SUB(
    f_int: int,
    g_int: int,
    m_poly_int: int,
    m_degree: int,
) -> tuple[int, dict[str, Any]]:
    """Compute ``f(x) +/- g(x) mod m(x)`` with pre-reduction and bitwise-XOR traces.

    Because ``GF(2^m)`` has characteristic 2, addition and subtraction are both
    ``(f mod m) XOR (g mod m)``; once operands have degree ``< m``, their XOR
    cannot overflow degree ``m - 1``.

    Args:
        f_int: First polynomial operand (auto-reduced if ``deg >= m_degree``).
        g_int: Second polynomial operand (auto-reduced if ``deg >= m_degree``).
        m_poly_int: Irreducible reduction polynomial bitmask of degree ``m_degree``.
        m_degree: Extension field degree ``m >= 1``.

    Returns:
        Tuple ``(result_int, trace_dict)`` combining ``f_mod_trace``,
        ``g_mod_trace``, and the aligned ``bitwise-xor`` trace.

    Raises:
        TypeError: If arguments are non-integers or booleans.
        ValueError: If operands are negative or ``deg(m_poly_int) != m_degree``.

    Complexity:
        Time ``O(m + reduction_work)``, space ``O(m + reduction_trace)``.
    """
    a_reduced, a_trace = MOD_REDUCE(f_int, m_poly_int, m_degree)
    b_reduced, b_trace = MOD_REDUCE(g_int, m_poly_int, m_degree)
    return a_reduced ^ b_reduced, {
        "trace_type": "add_sub",
        "f_mod_trace": a_trace,
        "g_mod_trace": b_trace,
        **xor_trace(a_reduced, b_reduced, m_degree),
    }


def modulo(a: int, mod_poly: int, m: int) -> int:
    """Fast-path modulo reduction ``a(x) mod m(x)`` without trace construction.

    Args:
        a: Non-negative polynomial bitmask.
        mod_poly: Reduction polynomial bitmask of degree ``m``.
        m: Field extension degree ``m >= 1``.

    Returns:
        Reduced polynomial bitmask of degree ``< m``.

    Complexity:
        Time ``O(max(1, deg(a) - m + 1) * deg(a))`` bit operations; space ``O(1)``.
    """
    return _reduce(a, mod_poly, m)


def add(a: int, b: int, mod_poly: int, m: int) -> int:
    """Fast-path field addition ``(a(x) + b(x)) mod m(x)`` without trace construction.

    Args:
        a: First non-negative polynomial bitmask.
        b: Second non-negative polynomial bitmask.
        mod_poly: Reduction polynomial bitmask of degree ``m``.
        m: Field extension degree ``m >= 1``.

    Returns:
        Reduced field sum ``(a mod m) XOR (b mod m)``.

    Complexity:
        Time ``O(m)`` for already-reduced operands; space ``O(1)``.
    """
    return modulo(a, mod_poly, m) ^ modulo(b, mod_poly, m)


# In characteristic 2 (GF(2^m)), subtraction is algebraically identical to addition.
subtract = add
