# Milestone 3: Polynomial Long Division, Extended Euclid Inverse, Field Division & Verification Suite

**Assigned Owner:** Husein Zahweh  
**Execution Mode:** Parallel & Independent (operates on integer bit-strings following Chapter 4 Table 4.7)

---

## 1. Objective
Design and verify polynomial Euclidean long division (`POLY_DIVMOD`), the Extended Euclidean Algorithm (`EXTENDED EUCLID(m(x), b(x))`) for finding multiplicative inverses $b(x)^{-1} \bmod m(x)$ with full **Table 4.7** educational trace logging, polynomial field division $a(x) / b(x) \bmod m(x)$, live **Algebraic Self-Verification** helpers, and the **Multi-Field Automated Test & Benchmark Suite**.

---

## 2. Algorithmic Specifications

### 2.1 Helper 1: Carry-Free Polynomial Multiplication (No Modulo)
Inside the Extended Euclidean Algorithm, updating $T_i(x) = A_i(x) \oplus (Q(x) \times B_i(x))$ requires standard carry-free polynomial multiplication over $GF(2)$ prior to any modular reduction:
```text
Algorithm: POLY_MUL_NO_MOD(Q_int, B_int)
Input: Polynomials Q_int, B_int over GF(2)
Output: Unreduced product P_int = Q(x) * B(x) over GF(2)

1. P_int <- 0
2. temp_B <- B_int
3. temp_Q <- Q_int
4. While temp_Q > 0 do:
5.     If (temp_Q AND 1) == 1 then:
6.         P_int <- P_int XOR temp_B
7.     temp_B <- temp_B << 1
8.     temp_Q <- temp_Q >> 1
9. Return P_int
```

### 2.2 Helper 2: Polynomial Euclidean Long Division over $GF(2)$
* **Mathematical Rule:** Given dividend $A(x)$ and non-zero divisor $B(x)$, find unique quotient $Q(x)$ and remainder $R(x)$ such that:

$$
A(x) = Q(x) \cdot B(x) \oplus R(x), \quad \deg(R) < \deg(B)
$$

* **Algorithmic Pseudocode:**
```text
Algorithm: POLY_DIVMOD(A_int, B_int)
Input: Dividend A_int, non-zero divisor B_int
Output: Tuple (Q_int, R_int)

1. If B_int == 0 then raise DivisionByZeroError
2. Q_int <- 0
3. R_int <- A_int
4. deg_B <- DEG(B_int)
5. While R_int != 0 and DEG(R_int) >= deg_B do:
6.     shift <- DEG(R_int) - deg_B
7.     Q_int <- Q_int XOR (1 << shift)
8.     R_int <- R_int XOR (B_int << shift)
9. Return (Q_int, R_int)
```

### 2.3 Multiplicative Inverse via `EXTENDED EUCLID(m(x), b(x))`
* **Mathematical Rule (Chapter 4 & Table 4.7):**
  Initialize:

$$
(A_1(x), A_2(x), A_3(x)) \leftarrow (1, 0, m(x))
$$

$$
(B_1(x), B_2(x), B_3(x)) \leftarrow (0, 1, b(x) \bmod m(x))
$$

  In each step, compute $(Q(x), R(x)) = \text{POLY\_DIVMOD}(A_3(x), B_3(x))$ and update:

$$
T_1(x) = A_1(x) \oplus (Q(x) \times B_1(x)), \quad T_2(x) = A_2(x) \oplus (Q(x) \times B_2(x)), \quad T_3(x) = R(x)
$$

  Shift $(A_1, A_2, A_3) \leftarrow (B_1, B_2, B_3)$ and $(B_1, B_2, B_3) \leftarrow (T_1, T_2, T_3)$ until one of Stallings' two termination states holds:
  * **If $B_3(x) = 1$:** $\gcd(m(x), b(x)) = 1$, and $B_2(x)$ is the multiplicative inverse $b(x)^{-1} \bmod m(x)$.
  * **If $B_3(x) = 0$:** No multiplicative inverse exists, and $A_3(x) = \gcd(m(x), b(x))$ — for $b_{\text{red}}(x) = 0$, $A_3(x) = m(x)$; mid-loop $B_3(x) = 0$ occurs only if a non-irreducible $m(x)$ shares a non-trivial factor $A_3(x)$ with $b(x)$.

* **Algorithmic Pseudocode (with Table 4.7 Trace):**
```text
Algorithm: EXTENDED_EUCLID_GF2M(m_poly_int, m_degree, b_int)
Input: Irreducible polynomial m_poly_int of degree m_degree, polynomial b_int (auto-reduced if unreduced)
Output: Tuple (inv_int, table_4_7_rows)

1. (b_red, _) <- MOD_REDUCE(b_int, m_poly_int, m_degree)
2. (A1, A2, A3) <- (1, 0, m_poly_int)
3. (B1, B2, B3) <- (0, 1, b_red)
4. table_4_7_rows <- [ { "step": 0, "Q": None, "A1": A1, "A2": A2, "A3": A3, "B1": B1, "B2": B2, "B3": B3 } ]
5. If B3 == 0 then raise ZeroElementHasNoInverseError(gcd=A3, trace=table_4_7_rows)  // No inverse; A3 = gcd(m, b) = m(x)
6. step_num <- 1
7. While B3 != 1 do:
8.     (Q, T3) <- POLY_DIVMOD(A3, B3)
9.     T1 <- A1 XOR POLY_MUL_NO_MOD(Q, B1)
10.    T2 <- A2 XOR POLY_MUL_NO_MOD(Q, B2)
11.    (A1, A2, A3) <- (B1, B2, B3)
12.    (B1, B2, B3) <- (T1, T2, T3)
13.    Append { "step": step_num, "Q": Q, "A1": A1, "A2": A2, "A3": A3, "B1": B1, "B2": B2, "B3": B3 } to table_4_7_rows
14.    step_num <- step_num + 1
15.    If B3 == 0 then raise NotInvertibleError(gcd=A3, trace=table_4_7_rows)        // No inverse; A3 = gcd(m, b) != 1
16. Return (B2, table_4_7_rows)                                                      // B3 == 1: gcd(m, b) = 1, B2 = b^-1 mod m
```

### 2.4 Field Division: $a(x) / b(x) \bmod m(x)$
* **Mathematical Rule:**

$$
\frac{a(x)}{b(x)} \bmod m(x) = a(x) \times \left(b(x)^{-1} \bmod m(x)\right) \bmod m(x)
$$

* First invokes `EXTENDED_EUCLID_GF2M(m_poly_int, m_degree, b_int)` to obtain `b_inv` and its Table 4.7 trace, then multiplies `a_int` by `b_inv` modulo `m_poly_int` and returns both the division result and the combined two-stage educational trace.

---

## 3. Live Self-Verification & Multi-Field Benchmark Suite

To guarantee mathematical correctness at runtime across both classroom examples and cryptographic field sizes:
1. **Live Verification Helpers (`VERIFY_INVERSE`, `VERIFY_DIVISION`):**
   * Returns a structured proof object `{ "passed": True, "equation": "b(x) * b^-1(x) mod m(x) == 1" }` displayed as a green verification badge in the GUI.
2. **Multi-Field Automated `pytest` Verification & Performance Benchmark Suite:**
   * Verifies algebraic identities across $m = 8$, including Chapter 4 Table 4.7 and Chapter 5 AES $\{95\}^{-1} = \{8\text{A}\}$, plus all standard cryptographic degrees $m \in \{163, 233, 239, 283, 409, 571\}$ over randomized test vectors, measuring average runtime in ms and Extended Euclid iteration counts.

---

## 4. Deliverables & Verification Criteria
* [x] Well-commented `POLY_MUL_NO_MOD`, `POLY_DIVMOD`, `EXTENDED_EUCLID_GF2M`, and Field Division functions citing Stallings Chapter 4.
* [x] Reproduce **Table 4.7** from Chapter 4 using $m(x) = x^8 + x^4 + x^3 + x + 1$ and $b(x) = x^7 + x + 1 \rightarrow$ inverse $B_2(x) = x^7$, i.e., $\{80\}$, in 3 iterations.
* [x] Reproduce the **Chapter 5 AES S-Box** inverse table: $\{95\}^{-1} \bmod (x^8 + x^4 + x^3 + x + 1) = \{8\text{A}\}$ or $x^7 + x^3 + x$.
* [x] Live algebraic self-verification (`VERIFY_INVERSE`, `VERIFY_DIVISION`) and automated `pytest` verification & benchmark suite confirming $b(x) \times b(x)^{-1} \bmod m(x) = 1$ and $(a(x) / b(x)) \times b(x) \bmod m(x) = a(x)$ across $m = 8$ and $m \in \{163, 233, 239, 283, 409, 571\}$.

---

# Milestone 3 (continued): Refinements, Breakdown Popups, Self-Contained Lessons & Applications

**Assigned Owner:** **Husein Zahweh**  
**Prerequisite:** Completion of Milestones 1–5 Unified Application Layout

---

## 1. Objective

Refine the integrated **Finite Field Lab** user experience across all five tabs (`Calculator`, `Lessons`, `Modulus explorer`, `Applications`, `Compare multiplication`), standardize `Step view` with built-in Previous → Current comparison and on-demand mathematical derivation / full-value popups across all 13 fields ($m \in \{2 \dots 8, 163 \dots 571\}$), streamline `Lessons` into a self-contained visual study guide with $\mathbb{Z}_2$ truth tables, add real-world **XTS-AES $GF(2^{128})$** and **Binary ECC (NIST B-163)** application labs, keep all planning and technical docs synchronized with the 11-endpoint FastAPI contract, and verify everything end-to-end with Chromium Playwright E2E tests.

---

## 2. Refinement & Enhancement Scope

### 2.1 Plan-to-Code API Contract Synchronization (13 Endpoints)
* Synchronize all endpoint specifications in `Plan/` and `docs/` with the authoritative Pydantic v2 schemas in `backend/api/schemas.py` and `backend/api/exploration_routes.py`:
  * **6 Core Routes:** `GET /api/fields`, `POST /api/calculate`, `POST /api/random-polynomials`, `POST /api/parse-polynomials`, `POST /api/export-calculation`, `GET /api/tutorial`.
  * **7 Exploration & Application Routes (`/api/explorations/*`):**
    * `POST /api/explorations/modulus` (irreducibility & Berlekamp factor witnesses)
    * `POST /api/explorations/aes-sbox` (FIPS 197 §5.1.1 / Stallings Ch. 5 $GF(2^8)$ AES S-Box walkthrough)
    * `POST /api/explorations/xts-tweak` (IEEE 1619-2007 / Stallings Ch. 6 $GF(2^{128})$ tweak multiplier)
    * `POST /api/explorations/binary-ecc` (Stallings Ch. 10 / NIST FIPS 186-4 Teaching $GF(2^4)$ & NIST B-163 curve explorer + ECDH)
    * `POST /api/explorations/gcm-ghash` (NIST SP 800-38D / Stallings Ch. 12 $GF(2^{128})$ GCM GHASH authenticator)
    * `POST /api/explorations/compare-multiplication`
    * `GET /api/explorations/multiplication-benchmarks`

### 2.2 Calculator UX Simplification & On-Demand Popups (`#calculator`)
* **Inputs & Typography:** Auto-uppercase Hex inputs (`a-f` → `A-F`) preserving caret position, Unicode superscript Polynomial `<input>` formatting (`x⁶ + x⁴ + 1` normalized cleanly back to ASCII `x^k`), and non-numeric placeholders (`Enter A(x)`, `Enter B(x)`, `Enter modulus m(x)`).
* **Full Untruncated Results & Top-Center Alerts:** Show complete Hex, Binary, and Polynomial values directly on the Result card (wrapped/scrollable on large fields) while keeping timing, bit-width, and Hamming-weight metric badges untouched; clarify `Compare multiplication methods` with a concise helper note; redesign `#error-popup` as a sleek top-center floating alert card that never obscures operand inputs.
* **Streamlined Trace Modes & Playback Locking:**
  * Default to **`Step view`** across all 13 field sizes with built-in side-by-side **Previous → Current** comparison from Step 1 onward (single card on Step 0).
  * Rework **`All steps grid`** as a full-width inline single-column stack loading **4 steps initially** + **`Show more (showing 4 of N)`** pagination (+4 steps per click; no maximized modal).
  * Add a concise color highlight legend right above every **`Classic table`**.
  * Automatically pause animation and lock playback controls and step arrow keys whenever **`All steps grid`** or **`Classic table`** is active.
* **Interactive Breakdown & Full-Value Popups:**
  * Add 4 step-specific breakdown buttons (`How Q / T₁ / T₂ / T₃ is calculated`) on every Extended Euclid step card (disabled on Step 0 with `Available from Step 1 onward`) computing exact client-side `BigInt` derivations for that step only.
  * Streamline Shift-and-XOR cards (no redundant blue summary banner, explicit `A(x)` / `<< 1` / bit `bᵢ` wording, calculation steps placed **above** the bold `Shifted value` / `Running Sum`, plus `Show Shift & XOR illustration` popup) and Modulo Reduction cards (full untruncated hex, `Shifted modulus · m(x) << k` between `Before` and `After XOR`).
  * Replace silent click-to-copy on truncated large-field cells with a click-to-inspect **Full Value Inspector Popup** (`#inspector-popup`) displaying full Hex, Binary, and Polynomial (`<sup>`) representations with Copy buttons.

### 2.3 Self-Contained Visual `Lessons` Study Guide (`#lessons`)
* Remove the top animation/playback toolbar, step dots, diff legend, and Calculator handoff buttons; keep only the gliding top section bar (`#lesson-subtabs`) and linear **`Previous section`** / **`Next section`** footer controls across the 7-lesson curriculum.
* Embed self-contained visual study cards grounded in Stallings Chapters 4, 6, and 10: fix the `1.1` `b_1x` typo (`b<sub>1</sub>x`), keep the 8-bit polynomial sandbox, add 4-row $\mathbb{Z}_2$ Addition / XOR truth tables in `1.2` and `2.1`, and present complete worked classroom examples throughout.

### 2.4 Modulus Explorer Polish (`#modulus`) & `Applications` Tab (`#applications`)
* Apply Unicode superscript Polynomial input, auto-uppercase Hex input, non-numeric placeholder, and a 1-sentence plain-English GCD checkpoint explanation in `#modulus`.
* Introduces the dedicated **`Applications`** tab (`#applications`) hosting gliding sub-tabs for **XTS-AES $GF(2^{128})$** and **Binary ECC ($E_{2^m}(a,b)$: Teaching $GF(2^4)$ + NIST B-163)**.

---

## 3. Deliverables & Verification Criteria

* [x] **Core Waves 1–3:** Full-width de-nested layout, read-only **Modulus $m(x)$** card on unary operations, XSS-safe `<sup>`/`<sub>` math typography, gliding `.sliding-pill` navigation indicators, WCAG AA visual diff grammar, `Tutorial tour` rename, and `Plan/` schema sync.
* [x] **Playback Polish, Upload Modal & Toasts:** Boundary disabled states, instant `First changed bit` jump, bottom-right confirmation toasts (`#feedback-popup`), drag-and-drop upload modal (`#upload-modal`) with sample downloads, cleaned hero badge, and zero em/en-dashes in `frontend/` and `data/tutorial_slides.json`.
* [x] **Comprehensive UX Simplification & Popups:** Auto-uppercase Hex & Unicode superscript Polynomial inputs, non-numeric placeholders, untruncated Results & Modulo Reduction (`m(x) << k`), top-center `#error-popup`, `Step view` default with built-in Previous → Current, inline 4-step paginated `All steps grid`, `Classic table` color legend, playback locking outside `Step view`, EEA `Q / T₁ / T₂ / T₃` & Shift-and-XOR `<< 1 / ⊕ m(x)` derivation popups, and Full-Value Inspector popup (`#inspector-popup`).
* [x] **Self-Contained `Lessons` & Real-World `Applications` Tab:** Streamlined section-only `#lessons` curriculum with truth tables in `1.2` and `2.1`, `#modulus` polish, and `#applications` with XTS-AES $GF(2^{128})$ (`POST /api/explorations/xts-tweak`) and Binary ECC NIST B-163 (`POST /api/explorations/binary-ecc`) + updated `Tutorial tour`, Markdown docs, and Chromium Playwright E2E suite.
* [x] **Wave 5 Flat De-Boxed UI, Gentler Speeds, Global `Share link` & Applications Form Alignment:** Site-wide de-boxed visual hierarchy (single outer `.panel` cards, inline colored metrics, dot-accented borderless `Step diff` legends, hairline/left-accent dividers across all 5 tabs & popups), gentler animation speeds (`450ms` / `900ms` / `1800ms`), global `Share link` serialization/restoration across all 5 tabs, single-line Applications subscript labels (`T₀`, `n_A`, `n_B`), uniform input/select heights, and dynamic Applications hero badge (`GF(2¹²⁸) · IEEE 1619` ↔ `GF(2¹⁶³) · NIST B-163`).
* [x] **Wave 6 GCM / GHASH ($GF(2^{128})$) Sub-Tab & Polynomial ECC Slide Alignment:** Pure-Python `gcm_ghash` engine & `POST /api/explorations/gcm-ghash` endpoint (NIST SP 800-38D / Stallings Ch. 12), third gliding Applications sub-tab (`GCM · GHASH (GF(2¹²⁸))`) with dynamic hero badge (`GF(2¹²⁸) · NIST SP 800-38D`), Full-Value Inspector popups, global `?app=ghash&h=...&blocks=...#applications` share links, Lesson `7.2` + tour updates, and Binary ECC display notation aligned to classroom Polynomial ECC slides (`Xp`, `Yp`, `s`, `Xr`, `Yr`).
* [x] **Wave 7 Clean ASCII Input Exponents, Dynamic Two-Notation Previews & Empty Initial State:** Uniform non-wavy `x^k` caret inputs (accepting pasted Unicode superscripts), dynamic two-non-selected-notations previews beneath `Operand A(x)`/`B(x)`/Result, and clean empty initial load state across all pages (`#calculator`, `#modulus`, `#applications`, `#compare`) with one-click Random/preset helpers and preserved Share link restoration.
* [x] **Wave 8 Precision Instrument UI Base, Visual Lab, 4-Sub-Tab Applications & True `<sup>` Input Overlays:** Adopted `theme.css`/`theme.js`, flat root `render.yaml`, and the 6-tab navbar with `Visual lab` (`#visual`) + 6-step tour + context-scoped `Visual | Classic` header toggle; merged **AES S-Box · $GF(2^8)$** as the 4th sub-tab inside `#applications` (with legacy `#aes` redirect); added `Export JSON` / `Import JSON` across all 4 Applications sub-tabs plus GHASH `Save key` / `Share key`; flattened static polynomial readouts; and added true non-wavy `<sup>` overlays over unfocused Polynomial `<input>` boxes.

### Remaining Course Deliverables (Open)
* [ ] Finalize updated Project Report PDF (`deliverables/Finite-Field-Lab-Full-Report.pdf`), 20-minute presentation slides, and 5-minute max demo video (`deliverables/Finite-Field-Lab-Demo.mp4`) reflecting the unified layout and refinement features.
