# Milestone 3 — Extended Euclid Inverse, Field Division & Verification Suite

**Project:** EECE 455 — Project-3: Polynomial Arithmetic in $GF(2^m)$  
**Assigned Owner:** Husein Zahweh  
**Unified Code Locations:** [backend/engine/poly_ops.py](../../backend/engine/poly_ops.py), [backend/engine/extended_euclid.py](../../backend/engine/extended_euclid.py), [backend/engine/division.py](../../backend/engine/division.py), [backend/engine/verification.py](../../backend/engine/verification.py), [backend/engine/exceptions.py](../../backend/engine/exceptions.py), and [benchmarks/benchmark_gf2m.py](../../benchmarks/benchmark_gf2m.py)  
**Textbook References:** William Stallings, *Cryptography and Network Security*, **Chapter 4** (Finite Fields — Table 4.7), **Chapter 5** (AES S-Box), **Chapter 6** (XTS-AES over $GF(2^{128})$), and **Chapter 10** (Binary Elliptic Curve Cryptography over $GF(2^{163}) \dots GF(2^{571})$).

---

## 1. Architectural Overview & Shared Contract

Milestone 3 implements unreduced polynomial multiplication, Euclidean polynomial long division, Extended Euclidean multiplicative inversion with Stallings Table 4.7 tracing, two-stage field division, live algebraic self-verification, and multi-field performance benchmarking. In the unified layout, all Milestone 3 modules import directly from the canonical `backend.engine` field registry, modulo reducer, and Shift-and-XOR multiplier (eliminating the earlier standalone `_reference/` stand-ins).

Every polynomial $p(x) = \sum_{i=0}^{d} c_i x^i \in GF(2)[x]$ is represented as a non-negative Python `int` where bit $i$ (LSB $= 0$) equals $c_i \in \{0, 1\}$, and $m(x)$ has bit $m$ explicitly set to $1$:

$$
m(x) = x^8 + x^4 + x^3 + x + 1 \iff \text{100011011}_2 = \text{0x11B} = 283
$$

All public functions reject negative integers with `ValueError` and booleans or non-integers with `TypeError`.

---

## 2. Mathematical Foundations & Algorithms

### 2.1 Carry-Free Multiplication & Long Division (`backend/engine/poly_ops.py`)

Over $\mathbb{Z}_2[x]$, addition and subtraction of coefficients collapse to bitwise XOR ($\oplus$) with no carry propagation:

1. **`POLY_MUL_NO_MOD(a_int, b_int) -> int`** computes $a(x) \cdot b(x)$ over $GF(2)[x]$, walking the shorter-degree operand to minimize iterations.
2. **`POLY_DIVMOD(a_int, b_int, *, steps=None) -> tuple[int, int]`** computes unique $Q(x)$ and $R(x)$ satisfying:

$$
A(x) = Q(x) \cdot B(x) \oplus R(x), \quad R(x) = 0 \text{ or } \deg(R) < \deg(B)
$$

At each step with $\deg(R) \ge \deg(B)$, let $s = \deg(R) - \deg(B)$; setting bit $s$ in $Q(x)$ and XORing $R(x)$ with $B(x) \ll s$ cancels the leading term. An optional `steps` list records each `DivisionStep(shift, before, shifted_divisor, after)` for the Multiplication Comparison lab. Calling `POLY_DIVMOD` with `b_int == 0` raises `ZeroDivisionError`.

### 2.2 Extended Euclidean Algorithm (`backend/engine/extended_euclid.py`)

Given modulus $m(x)$ of degree $m$ and input polynomial $b(x)$:

1. **Initial Reduction:** Reduce $b(x)$ via `MOD_REDUCE` so inputs with $\deg(b) \ge m$ (including $b(x) = m(x)$) map cleanly into $GF(2^m)$.
2. **Initialization (Step 0):**

$$
(A_1, A_2, A_3) \leftarrow (1, 0, m(x)), \qquad (B_1, B_2, B_3) \leftarrow (0, 1, b_{\text{red}}(x))
$$

   Step `0` is recorded into `table_4_7_rows` with `Q = None` (formatted as `"-"`).
3. **Bezout Recurrence (`while B3 != 1`):** Maintaining $A_1 m(x) \oplus A_2 b_{\text{red}}(x) = A_3$ and $B_1 m(x) \oplus B_2 b_{\text{red}}(x) = B_3$:

$$
(Q, T_3) = \text{POLY\_DIVMOD}(A_3, B_3), \quad T_1 = A_1 \oplus (Q \cdot B_1), \quad T_2 = A_2 \oplus (Q \cdot B_2)
$$

   Shift $(A_1, A_2, A_3) \leftarrow (B_1, B_2, B_3)$ and $(B_1, B_2, B_3) \leftarrow (T_1, T_2, T_3)$, appending each row with pre-formatted `hex`, `bin`, and `algebraic` cells.
4. **Both Stallings Termination Rules:**
   * **Inverse Found (`B3 == 1`):** $\gcd(m(x), b(x)) = 1$ and $B_2(x) \bmod m(x)$ is the unique multiplicative inverse $b(x)^{-1} \bmod m(x)$.
   * **No Inverse (`B3 == 0`):**
     * At Step 0 ($b_{\text{red}} = 0$): $A_3 = \gcd(m(x), 0) = m(x)$ $\rightarrow$ raises `ZeroElementHasNoInverseError(gcd=A3, trace=trace_dict)`.
     * Mid-loop (reducible $m(x)$ sharing a factor with $b(x)$): raises `NotInvertibleError(gcd=A3, trace=trace_dict)` preserving all rows up to `B3 == 0`.

### 2.3 Worked Textbook Reproduction: Stallings Chapter 4 Table 4.7

For $m(x) = x^8 + x^4 + x^3 + x + 1$ (`0x11B`) and $b(x) = x^7 + x + 1$ (`0x83`):

| Step | $Q(x)$ | $A_1(x)$ | $A_2(x)$ | $A_3(x)$ | $B_1(x)$ | $B_2(x)$ | $B_3(x)$ |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `0` | `-` | `1` (`01`) | `0` (`00`) | $x^8+x^4+x^3+x+1$ (`11B`) | `0` (`00`) | `1` (`01`) | $x^7+x+1$ (`83`) |
| `1` | $x$ (`02`) | `0` (`00`) | `1` (`01`) | $x^7+x+1$ (`83`) | `1` (`01`) | $x$ (`02`) | $x^4+x^3+x^2+1$ (`1D`) |
| `2` | $x^3+x^2+1$ (`0D`) | `1` (`01`) | $x$ (`02`) | $x^4+x^3+x^2+1$ (`1D`) | $x^3+x^2+1$ (`0D`) | $x^4+x^3+x+1$ (`1B`) | $x$ (`02`) |
| `3` | $x^3+x^2+x$ (`0E`) | $x^3+x^2+1$ (`0D`) | $x^4+x^3+x+1$ (`1B`) | $x$ (`02`) | $x^6+x^2+x+1$ (`47`) | **$x^7$ (`80`)** | **`1` (`01`)** |

At Step 3, $B_3(x) = 1$, giving $\{83\}^{-1} = B_2(x) = \{80\}$ in 3 division iterations. Likewise, for the Chapter 5 AES S-Box vector $b(x) = \{95\}$, `EXTENDED_EUCLID_GF2M(0x11B, 8, 0x95)` returns $\{8\text{A}\} = x^7 + x^3 + x$ in 3 iterations.

### 2.4 Field Division (`division.py`) & Live Self-Verifiers (`verification.py`)

Field division computes:

$$
\frac{a(x)}{b(x)} \bmod m(x) = a(x) \times \left(b(x)^{-1} \bmod m(x)\right) \bmod m(x)
$$

* **`GF2M_DIVIDE`** runs Stage 1 (`EXTENDED_EUCLID_GF2M`) on $b(x)$ and Stage 2 (`multiply_traced` from `backend/engine/multiply.py`) on $a_{\text{red}} \times b^{-1}$, returning a unified `gf2m_division_two_stage` trace rendered directly by the frontend.
* **`VERIFY_INVERSE`** checks $b^{-1} < 2^m$ and $b(x) \cdot b(x)^{-1} \bmod m(x) = 1$ using fast-path `multiply`.
* **`VERIFY_DIVISION`** checks $b_{\text{red}} \neq 0$, $q < 2^m$, and $(a(x)/b(x)) \cdot b(x) \bmod m(x) = a(x) \bmod m(x)$.

---

## 3. Complexity Analysis

Let $m = m_{\text{degree}}$, $d_a = \deg(a)$, and $d_b = \deg(b)$:

| Function | Time Complexity (Bit Ops) | Space / Trace Complexity | Notes |
| :--- | :--- | :--- | :--- |
| `POLY_MUL_NO_MOD` | $O(\min(d_a, d_b) \cdot (d_a + d_b))$ | $O(d_a + d_b)$ | Loops over shorter operand |
| `POLY_DIVMOD` | $O((d_a - d_b + 1) \cdot d_a)$ | $O(d_a)$ | $O(1)$ when $d_a < d_b$ |
| `EXTENDED_EUCLID_GF2M` | $O(m^2)$ | $O(m^2)$ | $\le m$ steps (avg $\approx m/2$) |
| `GF2M_DIVIDE` | $O(m^2)$ | $O(m^2)$ | 1 EEA + 1 Shift-and-XOR |
| `VERIFY_INVERSE` / `VERIFY_DIVISION` | $O(m^2)$ | $O(m)$ | Single untraced modular multiply |

---

## 4. Verification & Benchmark Suite

Run the multi-field benchmark directly from the repository root:

```bash
python -m benchmarks.benchmark_gf2m --trials 10 --seed 455
```

### Reference Benchmark Snapshot (`--trials 10 --seed 455`, Full Traced Execution)

| Field | Mode | Trials | EEA Avg (ms) | EEA Min/Max (ms) | EEA Iters Avg (Min-Max) | Div Avg (ms) | Div Min/Max (ms) |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| $GF(2^{8})$ | Sparse | 10 | 0.143 | 0.084 / 0.212 | 4.3 (2-6) | 0.198 | 0.128 / 0.257 |
| $GF(2^{8})$ | Dense | 10 | 0.135 | 0.068 / 0.201 | 3.5 (1-6) | 0.194 | 0.099 / 0.270 |
| $GF(2^{163})$ | Sparse | 10 | 3.716 | 1.319 / 4.973 | 34.7 (14-53) | 9.482 | 7.573 / 12.064 |
| $GF(2^{163})$ | Dense | 10 | 8.449 | 7.376 / 9.703 | 79.1 (70-89) | 17.620 | 16.839 / 19.196 |
| $GF(2^{233})$ | Sparse | 10 | 7.610 | 3.113 / 11.923 | 55.6 (26-83) | 18.567 | 12.953 / 23.807 |
| $GF(2^{233})$ | Dense | 10 | 24.151 | 16.008 / 38.756 | 118.5 (103-126) | 52.327 | 34.235 / 79.920 |
| $GF(2^{239})$ | Sparse | 10 | 17.645 | 1.650 / 36.203 | 68.8 (15-115) | 36.780 | 10.183 / 61.270 |
| $GF(2^{239})$ | Dense | 10 | 16.478 | 14.587 / 17.393 | 114.2 (104-119) | 35.549 | 33.013 / 38.440 |
| $GF(2^{283})$ | Sparse | 10 | 14.382 | 9.671 / 31.287 | 70.1 (39-114) | 34.616 | 24.968 / 61.036 |
| $GF(2^{283})$ | Dense | 10 | 35.298 | 22.836 / 56.949 | 143.7 (131-154) | 78.493 | 50.224 / 120.225 |
| $GF(2^{409})$ | Sparse | 10 | 25.581 | 13.896 / 32.955 | 109.5 (73-150) | 64.356 | 52.134 / 97.664 |
| $GF(2^{409})$ | Dense | 10 | 65.402 | 45.887 / 114.623 | 205.2 (182-219) | 153.561 | 104.755 / 240.363 |
| $GF(2^{571})$ | Sparse | 10 | 48.406 | 17.232 / 105.639 | 98.2 (47-166) | 141.211 | 81.883 / 218.369 |
| $GF(2^{571})$ | Dense | 10 | 133.564 | 89.039 / 231.960 | 288.1 (266-303) | 316.274 | 210.241 / 481.114 |

All 87 original Milestone 3 verification tests are preserved under [tests/engine/test_poly_ops.py](../../tests/engine/test_poly_ops.py), [tests/engine/test_extended_euclid.py](../../tests/engine/test_extended_euclid.py), [tests/engine/test_division_and_verify.py](../../tests/engine/test_division_and_verify.py), and [tests/engine/test_multifield_verification.py](../../tests/engine/test_multifield_verification.py), covering exhaustive checks across all 255 nonzero elements of $GF(2^8)$, all small fields $2 \le m \le 7$, and sparse/dense/unreduced vectors across $m \in \{163, 233, 239, 283, 409, 571\}$.

---

# Milestone 3 (continued): UX Simplification, Interactive Breakdown Popups, Self-Contained Lessons & Real-World Applications

> **Milestone Scope:** Comprehensive Calculator UX Simplification & On-Demand Derivation/Inspector Popups, Self-Contained Visual `Lessons` Overhaul (`#lessons`), Modulus Explorer Polish (`#modulus`), Real-World `Applications` Tab (`#applications`: XTS-AES $GF(2^{128})$ + Binary ECC NIST B-163), `Tutorial tour` Updates, Documentation Sync, and Expanded Automated Verification  
> **Primary Contributor:** **Husein Zahweh**  
> **Textbook & Standards Alignment:** William Stallings, *Cryptography and Network Security: Principles and Practice* (8th Ed.), Chapters 4, 5, 6 (XTS-AES), 10 (Binary ECC), and 12 (GCM / GHASH); IEEE 1619-2007; NIST FIPS 186-4 & SECG SEC 2; NIST SP 800-38D

---

## 1. Pedagogical & Architectural Goals

Following the end-to-end integration of the $GF(2^m)$ mathematical engine, FastAPI service layer, and zero-build web workbench, this stage of **Milestone 3** systematically refines usability, mathematical transparency, and cryptographic relevance across all five top-level tabs (`Calculator`, `Lessons`, `Modulus explorer`, `Applications`, `Compare multiplication`):

1. **Streamlined Calculator Inputs, Full Results & Top-Center Alerts (`frontend/lab.js`, `frontend/notation.js`, `frontend/lab.css`):**
   - Auto-uppercases typed/pasted Hex characters (`a-f` $\rightarrow$ `A-F`) in real time while preserving caret position, and formats Polynomial exponents inside `<input>` boxes using Unicode superscripts (`x⁶ + x⁴ + x² + x + 1`) while transparently normalizing back to plain ASCII `x^k` for parsing, API requests, exports, and share links.
   - Replaces numeric placeholders with clear action prompts (`Enter A(x)`, `Enter B(x)`, `Enter modulus m(x)`).
   - Displays full untruncated Hex, Binary, and Polynomial outputs directly on the **Result** card (inside wrapped, vertically scrollable containers for large fields) while keeping timing, bit-width, and Hamming-weight badges intact, and renames the comparison shortcut to **`Compare multiplication methods`** with an explicit helper note.
   - Replaces the centered error modal with a sleek **top-center floating alert card** (`#error-popup`) anchored near the top middle of the viewport with left red accent strip, `×` close button, `Esc` dismissal, and inline `View Step 0 / GCD trace` action without obscuring operand inputs underneath.

2. **Unified `Step view` Default, Paginated `All steps grid`, `Classic table` Legend & Playback Locking (`frontend/traces.js`):**
   - Defaults to **`Step view`** across **all 13 field sizes** ($m \in \{2 \dots 8, 163 \dots 571\}$), with side-by-side **Previous → Current** comparison built in from Step 1 onward (single card cleanly on Step 0; stacked vertically on narrow mobile screens).
   - Removes redundant comparison-toggle, fullscreen-dialog, and maximized-overlay modes so every trace mode stays clean and predictable.
   - Reworks **`All steps grid`** as a clean inline single-column vertical stack loading **4 steps initially** with **`Show more (showing 4 of N)`** incremental pagination (+4 steps per click).
   - Adds a readable color highlight legend (`.table-color-legend`) right above every **`Classic table`** view.
   - Automatically pauses playback and locks/dims all playback controls (`First step`, `Previous`, `First changed bit`, `Play animation`, speed selector, `Next`, `Last step`, step scrubber, and arrow/Home/End step keys) whenever **`All steps grid`** or **`Classic table`** is active.

3. **On-Demand Interactive Breakdown & Full-Value Popups (`frontend/traces.js`, `frontend/notation.js`):**
   - **Extended Euclid (`Q`, `T₁`, `T₂`, `T₃`) Derivation Popups:** Every Table 4.7 step card includes four consistent buttons (`How Q is calculated`, `How T₁ is calculated`, `How T₂ is calculated`, `How T₃ is calculated`, disabled on Step 0 with `Available from Step 1 onward`). Clicking any button computes the exact client-side `BigInt` derivation for that step only (`POLY_DIVMOD` long division for `Q`, carry-free `Q·B_i` + XOR with `A_i` for `T₁`–`T₃`) inside `#derivation-popup`.
   - **Shift-and-XOR Clarity & Illustration Popup:** Removes the redundant blue summary banner, uses intuitive `A(x)` / `<< 1` / bit `bᵢ` descriptions, reorders both Sub-Block 1 (`Shift & Reduce`) and Sub-Block 2 (`Check Bit bᵢ & Update Sum`) so calculation steps appear **above** the bold final answer (`Shifted value` / `Running Sum`), and adds a **`Show Shift & XOR illustration`** button opening `#derivation-popup` for that step.
   - **Modulo Reduction Cards:** Always display full untruncated hex values cleanly wrapped, drop the duplicate summary banner and separate `Shift` row, and label the shifted reducer directly as **`Shifted modulus · m(x) << k`** between `Before` and `After XOR`.
   - **Full-Value Inspector Popup (`#inspector-popup`):** Clicking any truncated large-field cell (`GF(2¹⁶³)`–`GF(2⁵⁷¹)`) marked with the expand cue (`⤢`, tooltip `"Click to view full value"`) opens a dismissible popup displaying the complete untruncated value in Hexadecimal, Binary, and Polynomial (`<sup>`) forms with per-format **`Copy`** buttons and toast confirmation.

4. **Self-Contained Visual `Lessons` Overhaul (`#lessons`, `frontend/lesson-data.js`, `frontend/lessons.js`):**
   - Strips out the top playback toolbar, step dots, `Step diff` legend, and Calculator handoff buttons; keeps only the gliding top section bar (`#lesson-subtabs`) and linear **`Previous section`** / **`Next section`** footer navigation stepping smoothly across all sections of the 7-lesson curriculum.
   - Renders each section in one clean scrollable study card grounded in Stallings Chapters 4, 6, and 10 and our literature review: fixes the `1.1` `b_1x` subscript typo (`b<sub>1</sub>x`), keeps the 8-bit polynomial sandbox, embeds crisp 4-row $\mathbb{Z}_2$ Addition / XOR truth tables in `1.2` and `2.1`, and includes full worked examples (`{57} ⊕ {83} = {D4}`, `{2B79} mod {11B} = {C1}`, why lookup tables fail at $2^{163}$, `{02} × {87} = {15}`, `{57} × {83} = {C1}`, `POLY_DIVMOD`, Stallings Table 4.7 `{83}⁻¹ = {80}`, `{C1} ÷ {83} = {57}`, and XTS-AES / Binary ECC).

5. **Modulus Explorer Polish (`#modulus`) & Real-World `Applications` Tab (`#applications`):**
   - Applies Unicode superscript Polynomial formatting, auto-uppercase Hex formatting, non-numeric placeholder (`Enter modulus m(x)`), and a plain-English 1-sentence explanation above the **GCD checkpoints** table in `#modulus`.
   - Introduces the dedicated **`Applications`** tab (`#applications`) featuring two gliding sub-tabs powered by `backend/engine/explorations.py` and `backend/api/exploration_routes.py`:
     - **XTS-AES $GF(2^{128})$ Tweak Multiplier (`POST /api/explorations/xts-tweak`):** IEEE 1619-2007 / Stallings Ch. 6 modulus $x^{128} + x^7 + x^2 + x + 1$ (reduction mask `0x87`), full 128-bit tweak display, randomize, step next block ($j \to j+1$), reset, and `b₁₂₇ = 1 → x¹²⁸ overflow → XOR 0x87` highlighting.
     - **Binary ECC ($E_{2^m}(a,b)$) Explorer (`POST /api/explorations/binary-ecc`):** Reuses canonical `backend/engine/` primitives across **Teaching Curve $GF(2^4)$** ($G = (\text{3}, \text{C})$, $2G = (\text{A}, \text{B})$) and official **NIST FIPS 186-4 / SEC 2 NIST B-163 ($GF(2^{163})$)**, displaying tagged Point Doubling ($2P$) and Point Addition ($P + Q$) algebraic steps (`÷ / EEA`, `× Shift-and-XOR`, `⊕ XOR`), automatic green **Verified on curve** badges, Full-Value Inspector popups on 163-bit coordinates, and a compact **ECDH Key Exchange** card ($K = n_A P_B = n_B P_A$).

---

## 2. Iterative Evolution Summary

* **Wave 1 (Core Trace & Lessons Foundation):** Added `Step view` / `All steps grid` / `Classic table` architecture, Table 4.7 Step Inspector Square, standalone `#lessons` view, `Tutorial tour` rename, and `Plan/` schema synchronization.
* **Wave 2 (Visual Diff Grammar):** Established color-blind-safe WCAG AA visual diff badges (`.diff-carried` Indigo, `.diff-updated` Emerald, `.diff-reduced` Amber, `.diff-unchanged` Neutral) and inline `was:` / `prev → now` deltas.
* **Wave 3 (Full-Width Layout & Typography):** Replaced the left sidebar with a full-width `.top-controls-bar`, added the read-only **Modulus $m(x)$** card on unary operations (`Reduce`, `Inverse`), added XSS-safe `<sup>`/`<sub>` math builders (`mathFragment`), and introduced slow gliding `.sliding-pill` navigation indicators.
* **Wave 4 (Boundaries, Toasts, Upload Modal & Comprehensive UX Simplification):**
  - Added playback boundary disabled states, instant `First changed bit` jump, bottom-right confirmation toasts (`#feedback-popup`), and drag-and-drop upload modal (`#upload-modal`) with sample downloads and zero em/en-dashes across `frontend/` and `data/tutorial_slides.json`.
  - Delivered the comprehensive UX simplification: auto-uppercase Hex & Unicode superscript Polynomial inputs, non-numeric placeholders, untruncated Results & Modulo Reduction (`m(x) << k`), top-center floating `#error-popup`, `Step view` default across all 13 fields with built-in Previous → Current, inline 4-step paginated `All steps grid`, `Classic table` color legend, playback locking outside `Step view`, Extended Euclid `Q / T₁ / T₂ / T₃` and Shift-and-XOR `<< 1 / ⊕ m(x)` derivation popups, Full-Value Inspector popup (`#inspector-popup`), self-contained `Lessons` overhaul with $\mathbb{Z}_2$ truth tables, `#modulus` polish, the new **`Applications`** tab (XTS-AES $GF(2^{128})$ + Binary ECC NIST B-163), and the custom **`frontend/gf2m-badge.png`** $GF(2^m)$ header emblem & favicon paired with the **`GF(2ᵐ) Polynomial Arithmetic · EECE 455`** header subtitle.
* **Wave 5 (Flat De-Boxed UI, Gentler Animation Speeds, Global `Share link` & Applications Form Polish):**
  - Applied a consistent flat visual hierarchy site-wide (`frontend/lab.css`): kept one clean outer white `.panel` card per top-level section and borders strictly on inputs, buttons, and data tables, replacing nested inner card boxes and pill borders across Calculator operands/results/metrics, trace step cards, Previous → Current panes, inline dot-accented `Step diff` legends, Lessons, Modulus, Applications, Compare, and popups with whitespace, color-coded text, hairlines, and crisp left accent bars.
  - Shifted `Play animation` speeds down one notch (`Fast: 0.45s / 450ms`, `Normal: 0.9s / 900ms`, `Slow: 1.8s / 1800ms`) in `frontend/traces.js` so students can comfortably follow each step.
  - Upgraded the header share control to a global **`Share link`** button visible on all 5 tabs (`#calculator`, `#lessons`, `#modulus`, `#applications`, `#compare`), serializing and restoring exact page state via query parameters and URL hash (`frontend/lab.js`, `frontend/lessons.js`, `frontend/explorations.js`, `frontend/tour.js`).
  - Fixed vertical subscript label wrapping (`T₀`, `n_A`, `n_B`) using `<span class="field-label">` in `frontend/index.html`, matched `<input>`/`<select>` control heights into balanced desktop rows on `#applications`, and wired the Applications hero badge to dynamically reflect **`GF(2¹²⁸) · IEEE 1619`** (XTS-AES) and **`GF(2¹⁶³) · NIST B-163`** (Binary ECC).
* **Wave 6 (GCM / GHASH $GF(2^{128})$ Sub-Tab & Polynomial ECC Slide Notation Alignment):**
  - Added pure-Python **`gcm_ghash`** in `backend/engine/explorations.py` (re-exported in `backend/engine/__init__.py`) and **`POST /api/explorations/gcm-ghash`** in `backend/api/exploration_routes.py`, computing NIST SP 800-38D / Stallings Chapter 12 GHASH authentication tags $Y_i = (Y_{i-1} \oplus X_i) \cdot H \pmod{x^{128} + x^7 + x^2 + x + 1}$ via canonical `add` and `multiply` across $1$–$8$ 128-bit blocks.
  - Added the third gliding pill sub-tab **`GCM · GHASH (GF(2¹²⁸))`** inside `#applications` (syncing the hero badge to **`GF(2¹²⁸) · NIST SP 800-38D`**), featuring auto-uppercase Hex inputs, randomize/reset controls, a flat clickable 128-bit tag display and block-by-block trace table wired to `#inspector-popup`, global `Share link` serialization (`?app=ghash&h=...&blocks=...#applications`), updated Lesson `7.2`, and updated Applications tour copy.
  - Aligned the **Polynomial / Binary ECC** sub-tab display labels and formulas directly to the classroom Polynomial ECC slide (`y² + xy = x³ + ax² + b`, `P = (Xp, Yp)`, `Q = (Xq, Yq)`, `R = (Xr, Yr)`, slope `s`).
* **Wave 7 (Clean Non-Wavy Input Exponents, Dynamic Two-Other-Notations Previews & Empty Initial State):**
  - Kept uniform monospace ASCII caret notation (`x^138 + x^105`) inside `<input>` elements across `#calculator` and `#modulus` while continuing to accept pasted Unicode superscripts (`x¹³⁸`) and preserving true HTML `<sup>`/`<sub>` typography everywhere outside `<input>` boxes.
  - Added dynamic **two-non-selected-notations** previews directly underneath `Operand A(x)`, `Operand B(x)`, unary locked **Modulus $m(x)$**, and Result values (with `-` placeholders when empty and `#inspector-popup` inspection for very long 163–571-bit elements), never duplicating the active notation.
  - Made every page (`#calculator`, `#modulus`, `#applications`, `#compare`) open completely clean/blank on fresh load with zero pre-filled values or auto-run outputs, backed by one-click **Random** and preset controls (`Random operands`, `Random polynomial`, `Randomize 128-bit tweak`, `Randomize keys`, `Randomize key H & blocks`) while preserving full **Share link** URL restoration.
* **Independent Audit Fixes & Self-Hosted Verification Tooling:**
  - **Standard NIST SP 800-38D GHASH Block Encoding (`backend/engine/explorations.py`):** Converts 128-bit block bit order via `_reverse_128_bits` at the shared `multiply` boundary so the leftmost bit represents the constant polynomial coefficient per NIST SP 800-38D §6.3–6.4, adds `"output_kind": "ghash"` and `"encoding"` metadata, and accurately labels the UI as a **GHASH value** (noting that a full GCM authentication tag additionally requires AAD/length padding and XORing with `E_K(J_0)`).
  - **Shared 4096-Bit Input Limit & Algebraic Batch Uploads (`backend/engine/polyrepr.py`, `backend/engine/parser.py`, `backend/api/services.py`, `frontend/lab.js`):** Centralizes `validate_input_width` across both calculator and upload parsers and enables `"algebraic"` batch `.txt`/`.json` uploads (preserving whitespace token boundaries).
  - **Untraced `EXTENDED_EUCLID_GF2M(..., trace=False)` Fast Path (`backend/engine/extended_euclid.py`, `backend/api/services.py`):** Skips Table 4.7 row construction and formatting when `trace=False` while preserving domain exceptions and `.gcd`.
  - **Self-Hosted Webfonts & Reproducible Verification (`frontend/fonts/`, `tools/`, `tests/engine/test_audit_regressions.py`, `tests/api/test_audit_api_regressions.py`, `tests/e2e/test_audit_browser_regressions.py`, `.github/workflows/verification.yml`):** Serves `IBM Plex Sans` and `JetBrains Mono` locally with OFL licenses to eliminate external Google Fonts dependencies and adds the 10,000-case `independent_audit.py`, `supplemental_checks.py`, and regression tests.

* **Wave 8 (Precision Instrument UI Integration, Visual Lab, 4-Sub-Tab Applications & True `<sup>` Input Overlays):**
  - Adopted the Precision Instrument theme layer (`frontend/theme.css`, `frontend/theme.js`) with flat borderless polynomial readouts (`.modulus`, `.modulus-readonly-value`), flat root `render.yaml`, and the interactive **Visual lab** (`#visual`, `frontend/visual.css`, `frontend/visual.js`) across a clean 6-tab navbar (`Calculator | Lessons | Visual lab | Modulus explorer | Applications | Compare multiplication`).
  - Restored `compute_aes_sbox` & `POST /api/explorations/aes-sbox` and merged **AES S-Box · $GF(2^8)$** as the 4th sub-tab inside `#applications` (with legacy `#aes` redirect, dynamic `GF(2^8) · FIPS 197 · Ch. 5` hero badge, `{53}` / `{95}` / `{00}` / Random byte controls, and `?app=aes&byte=...#applications` share links).
  - Replaced inline `Import JSON` / `Export JSON` controls with a Calculator-style **`Upload`** modal (`#app-upload-modal`, supporting drag-and-drop `.txt` and `.json` with per-application format guides and downloadable samples) and Result header **`Copy result`** + **`Markdown | JSON` `Export`** toolbars across all 4 Applications sub-tabs, while keeping **`Save key`** (`ghash-key-H.json`) and **`Share key`** (`?app=ghash&h=...#applications`) on `GCM · GHASH`.
  - Added a dedicated 6-step `Tutorial tour` for `Visual lab`, scoped the `Visual | Classic` header toggle to appear strictly on `#visual`, added interactive `#home-share` on `#home` + top-bar `#share` & `#home-guide` steps to the Home tour, wired Calculator `Back to inputs` to hide the output panel while retaining prior operands as placeholders, and added true non-wavy HTML `<sup>` display overlays (`attachPolyInputOverlay`) over unfocused Polynomial boxes while preserving plain ASCII `x^k` editing on focus.

---

## 3. Automated Verification Coverage

This stage expands unit, API, and Chromium Playwright E2E coverage across:
* `tests/engine/test_explorations.py`: Verifies Modulus irreducibility/Berlekamp witnesses, exhaustive 256-byte AES S-Box math, XTS-AES $GF(2^{128})$ overflow (`XOR 0x87`) and non-overflow shifts, Teaching $GF(2^4)$ & NIST B-163 ECC/ECDH, and NIST SP 800-38D GCM/GHASH.
* `tests/api/test_exploration_routes.py`: Verifies all 7 `/api/explorations/*` endpoints (`modulus`, `aes-sbox`, `xts-tweak`, `binary-ecc`, `gcm-ghash`, `compare-multiplication`, `multiplication-benchmarks`).
* `tests/e2e/test_workbench_e2e.py`: Verifies all top-level views, `Visual lab` + 6-step tour + scoped `Visual | Classic` toggle, Calculator `Back to inputs` placeholder retention, Home tour covering top-bar `#share` and `#home-guide`, 4-sub-tab `#applications` (`XTS-AES`, `Binary ECC`, `GCM · GHASH`, `AES S-Box`, legacy `#aes` redirect, drag-and-drop `.txt`/`.json` `Upload` modal, `Copy result`, `Markdown | JSON` `Export`, GHASH `Save key` / `Share key`), flat borderless `#mod-poly`, true `<sup>` Polynomial input overlays, zero em/en-dashes in `frontend/` and `data/tutorial_slides.json`, **0 console errors**, **0 page errors**, and **0 horizontal overflow** on desktop (`1280×900`) and mobile (`390×840`).
