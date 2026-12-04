# Milestone 4: Educational GUI & Step-by-Step Visualizers

**Assigned Owner:** Ali Zahreddine  
**Execution Mode:** Parallel & Independent (built against the shared 6-endpoint JSON API contract using textbook mock traces until Milestone 5 integration)

---

## 1. Objective
Design and build a polished, single-view Educational Web Graphical User Interface (GUI) tailored for classroom instruction in **EECE 455**. Beyond performing and visualizing the six $GF(2^m)$ operations across $m \in \{163, 233, 239, 283, 409, 571\}$ and $2 \le m \le 8$, the GUI simplifies classroom exploration with an **Interactive Tutorial Drawer**, one-click Chapter 4/5 presets, random/batch operand loading, downloadable calculation summaries, and **Hexadecimal-encoded Shareable Calculation Links**.

---

## 2. GUI Architecture & Single-View Layout Specification

### 2.1 Persistent Top Bar: Field, Base, Tutorial & Share Controls
1. **Standard Field Degree Selector $m$:**
   * Dropdown menu populated from `GET /api/fields`, defaulting to **$GF(2^{163})$ (Project-3 Primary Field)** and supporting extended standard powers **$GF(2^{233}), GF(2^{239}), GF(2^{283}), GF(2^{409}), GF(2^{571})$** plus textbook verification fields **$GF(2^2)$ to $GF(2^8)$**.
2. **Active Irreducible Polynomial Banner:**
   * Dynamically displays $m(x)$ in Algebraic form, e.g., $x^{163} + x^7 + x^6 + x^3 + 1$, Hexadecimal, and Binary.
3. **Input / Output Format Toggle:**
   * Segmented switch between **Hex**, **Binary**, and **Polynomial** (`algebraic`) with automatic live `BigInt` conversion of existing inputs when toggling bases.
4. **"Tutorial tour" & "Field concepts" Controls:**
   * Clicking **"Tutorial tour"** opens the context-aware spotlight walkthrough (`frontend/tour.js`) highlighting controls and results on the active view (`Calculator`, `Lessons`, `Modulus explorer`, `Applications`, `Compare multiplication`); clicking **"Field concepts"** opens the 4-slide educational dialog fetched from `GET /api/tutorial` (`data/tutorial_slides.json`).
5. **"Copy calculation link" Button (URL Snapshot Rule):**
   * Copies a shareable URL encoding `(m, operation, base, poly_a, poly_b)` in query parameters and restores full GUI state on load.
   * **Hexadecimal URL Compression Rule:** Always encodes `poly_a` and `poly_b` in **Hexadecimal** inside URL query parameters (even when `base=binary`) so $571$-bit links remain compact, converting back to Binary on page load when `base=binary` is specified.

---

### 2.2 Main Workbench: Arithmetic Controls & 4 Custom Trace Visualizers
1. **Operand Input Cards $A(x)$ and $B(x)$:**
   * Real-time character validation (`0-1` in Binary; `0-9, A-F` in Hex), live bit-length/degree counter, and live **Algebraic Polynomial Preview** $x^k + \dots + 1$.
   * **Operand $B(x)$** automatically dims and disables for unary operations (`Modulo Reduction` and `Multiplicative Inverse`).
2. **Classroom Preset, Random & Upload Toolbar:**
   * **"Load Ch. 4 $GF(2^8)$ Example"**: Pre-fills $f(x) = \{57\}$ and $g(x) = \{83\}$ in $GF(2^8)$.
   * **"Load Ch. 5 AES $\{95\}^{-1}$ Example"**: Pre-fills $A(x) = \{95\}$ in $GF(2^8)$.
   * **"Generate Random Polynomials"**: Calls `POST /api/random-polynomials` (`{ "m", "density": "sparse" | "dense" }` with `"sparsity"` alias and default `count: 2`) to populate both $A(x)$ and $B(x)$ in one click.
   * **"Upload Polynomials (.txt/.json)"**: Calls `POST /api/parse-polynomials` (`{ "content", "filename", "default_base" }`) to load validated operand pairs from a local `.txt` or `.json` file and displays structured validation alerts if a file is malformed.
3. **Six Operation Action Controls:**
   * `Add (+)`, `Subtract (−)`, `Reduce (mod)`, `Multiply (×)`, `Inverse (x⁻¹)`, and `Divide (÷)` calling `POST /api/calculate` (`{ "m", "operation", "a", "b", "input_base", "output_base", "trace" }`, also accepting `"poly_a"` / `"poly_b"` and short aliases `"sub"`, `"mod"`, `"mul"`, `"inv"`, `"div"`).
4. **Primary Result Display Card:**
   * Displays the result in the selected primary base (**Hexadecimal**, **Binary**, or **Polynomial**) and secondary bases with one-click `Copy result` and `Export (.md/.json)` buttons calling `POST /api/export-calculation` (`{ "calculation", "format", "download": true }`).
   * Displays a green **"Mathematically verified"** badge (for Inverse/Division) and **Performance Metrics Badges** (`elapsed_ms`, `result_bit_length`, `result_hamming_weight`).
5. **Four Custom Educational Trace Visualizers (Later upgraded with `Step view`-default Previous → Current comparison, inline 4-step paginated `All steps grid`, `Classic table` color legend, and on-demand breakdown & full-value popups):**
   * **Addition / Subtraction View:** Bit-aligned bitwise $\text{XOR}$ rows showing modulo-$2$ cancellation.
   * **Modulo Reduction View:** Each iterative shift $x^{d-m} \cdot m(x)$ and $\text{XOR}$ step until $\deg(r) < m$.
   * **Multiplication (Shift-and-XOR) View:** Table 1 showing shifted powers $x^i \cdot f(x) \bmod m(x)$ (highlighting $b_{m-1} = 1$ overflow reductions); Table 2 showing selected partial products and cumulative $\text{XOR}$.
   * **Multiplicative Inverse & Division (Extended Euclid Table 4.7) View:** Renders the exact 8-column textbook table (`Step`, `Q(x)`, `A1(x)`, `A2(x)`, `A3(x)`, `B1(x)`, `B2(x)`, `B3(x)`) with a cell-notation toggle (**Algebraic / Hex / Binary**), highlighting $B_2(x)$ when $B_3(x) = 1$ or reporting no inverse with $A_3(x) = \gcd(m(x), b(x))$ when $B_3(x) = 0$.

---

### 2.3 Interactive Tutorial Drawer
A concise, 4-slide interactive mini-guide UI rendered dynamically from `GET /api/tutorial`:
1. **Slide 1 — What is $GF(2^m)$?** Bit-strings as polynomials and why coefficients obey $b_i + b_i = 0 \pmod{2}$.
2. **Slide 2 — Why Irreducible Polynomials $m(x)$ Matter:** Visualizing overflow reduction and standard NIST/ECC powers from $m = 163$ to $m = 571$.
3. **Slide 3 — How Shift-and-XOR & Extended Euclid Work:** Interactive annotated walkthroughs matching Stallings Chapter 4, explaining both Extended Euclid termination cases: $B_3(x) = 1$ yields the inverse in $B_2(x)$, while $B_3(x) = 0$ means no inverse exists and $A_3(x) = \gcd(m(x), b(x))$.
4. **Slide 4 — Try It Yourself:** Quick-launch preset buttons that load Chapter 4 and Chapter 5 examples directly into the workbench.

---

### 2.4 Optional Stretch Goals
The following UI enhancements are explicitly scoped as *(Optional Stretch)* items after all core deliverables above are complete:
* **Interactive Bit-Builder for $m \le 8$ *(Optional Stretch)*:** Clickable checkboxes for powers $x^{m-1} \dots 1$ so beginners can toggle bits visually and watch Binary, Hex, and Algebraic forms update simultaneously.
* **Algebraic Text Input (`ALGEBRAIC_TO_INT`) *(Optional Stretch)*:** Allows users to type algebraic polynomials directly (e.g., `x^7 + x + 1`) alongside Binary and Hexadecimal entry.
* **Animated Stepper (`Play Animation`) *(Optional Stretch)*:** Adds `Previous Step`, `Next Step`, `Play Animation`, and `Show All` playback controls over the 4 educational trace visualizers.

---

## 3. Deliverables & Verification Criteria
* [x] Clean, commented single-view frontend components with degree selector for $m \in \{163, 233, 239, 283, 409, 571\}$ and $2 \le m \le 8$, active $m(x)$ banner, and Binary/Hex auto-converting toggles.
* [x] All four custom educational trace visualizers (Add/Sub XOR, Mod Reduce, Shift-and-XOR Tables 1 & 2, Extended Euclid Table 4.7 with Algebraic/Hex/Binary cell toggle) rendering cleanly with live API traces.
* [x] Interactive Tutorial drawer (`GET /api/tutorial`), Ch. 4/5 presets, Random/Upload operand toolbar (`/api/random-polynomials`, `/api/parse-polynomials`), Export Summary button (`/api/export-calculation`), and Hexadecimal-encoded Shareable URL loader verified end-to-end.

---

# Milestone 4 (continued): End-to-End Integration & System Verification

**Assigned Owner:** Ali Zahreddine, with the whole team (Collaborative Integration Phase)  
**Prerequisite:** Completion of Parallel Milestones 1, 2, 3, and 4

---

## 1. Objective
Unify all four parallel engineering tracks into a single steady, cohesive application, run the complete 8-row end-to-end verification matrix across textbook degree $m = 8$ and cryptographic degrees $m = 163$ through $571$, and complete final code quality and course deliverable sign-off.

---

## 2. End-to-End Synchronization Checklist

### Step 1: Backend Engine Alignment (M1, M2, & M3)
* **Field Config, I/O & Utilities (M1) $\leftrightarrow$ FastAPI Controller (M2):**
  * Verify `a` and `b` (and aliases `poly_a` / `poly_b`) parsing via `parse_value` (`BIN_TO_INT`, `HEX_TO_INT`, and `ALGEBRAIC_TO_INT`), and consistent output formatting across all supported degrees.
  * Verify `/api/random-polynomials` (`density` / `sparsity`) invokes `GENERATE_RANDOM_POLY`, `/api/parse-polynomials` (`{content, filename, default_base}`) invokes the Batch Polynomial File Parser, `/api/export-calculation` (`{calculation, format, download}`) invokes the Calculation Summary Formatter, and `/api/tutorial` serves M1's `data/tutorial_slides.json`.
* **Extended Euclid & Division (M3) $\leftrightarrow$ Multiplication & API (M2):**
  * Verify `POST /api/calculate` dispatches cleanly across `add`, `subtract` (`sub`), `modulo` (`mod`), `multiply` (`mul`), `inverse` (`inv`), and `divide` (`div`), returning `{ "operation", "field", "operands", "result", "trace", "initial_reduction", "verification", "metrics", "share_token" }`.
  * Verify Field Division invokes `EXTENDED_EUCLID_GF2M(m_poly_int, m_degree, b_int)` and `multiply_traced`, returning both traces and M3's live self-verification badge (`VERIFY_INVERSE`, `VERIFY_DIVISION`).

### Step 2: Frontend-to-Backend Live Wiring (M1, M2, M3, & M4)
* Switch the M4 GUI client from mock JSON to the exact 6 live FastAPI endpoints (`GET /api/fields`, `POST /api/calculate`, `POST /api/random-polynomials`, `POST /api/parse-polynomials`, `POST /api/export-calculation`, and `GET /api/tutorial`).
* Verify clean line wrapping and responsive scrolling for $163$-bit to $571$-bit binary/hex outputs and trace tables.
* Verify Hexadecimal-encoded Shareable URL links reload exact field states (converting back cleanly when `base=binary`) on a fresh browser tab.

### Step 3: Edge-Case & Error Handling Alignment (Cross-Module)
* **Zero Inverse / Division by Zero:** Confirm `0` triggers a clear HTTP `400` response and educational GUI alert explaining why $0$ has no multiplicative inverse in $GF(2^m)$—matching Stallings' $B_3(x) = 0$ termination rule with $A_3(x) = \gcd(m(x), b(x)) = m(x)$.
* **Unreduced Inputs with $\deg \ge m$, including $b(x) = m(x)$:** Confirm automatic initial reduction modulo $m(x)$ with an explicit note in the educational trace, and confirm $b(x) = m(x)$ reduces to $0$ prior to inversion so multiplicative inverse/division raises the clear zero-inverse error.
* **Malformed `.txt`/`.json` Polynomial Uploads:** Confirm uploading malformed `.txt` or `.json` operand files triggers a clean non-crashing HTTP `400` validation alert in the GUI.

---

## 3. Comprehensive End-to-End Verification Matrix

All four teammates verify the integrated application end-to-end across the 8-row test matrix in both **Binary** and **Hexadecimal** modes:

| Test Category | Field Degree $m$ | Test Case / Identity Checked | Expected Outcome |
| :--- | :--- | :--- | :--- |
| **Course Ch. 4 Addition / Subtraction** | $m = 8$ | $\{57\} \oplus \{83\}$ | $\{\text{D4}\}$: `11010100` / $x^7 + x^6 + x^4 + x^2$ |
| **Course Ch. 4 Multiplication** | $m = 8$ | $\{57\} \times \{83\} \bmod (x^8+x^4+x^3+x+1)$ | $\{\text{C1}\}$: `11000001` / $x^7 + x^6 + 1$ |
| **Course Ch. 5 AES Multiplication** | $m = 8$ | $\{02\} \times \{87\} \bmod (x^8+x^4+x^3+x+1)$ | $\{15\}$: `00010101` / $x^4 + x^2 + 1$ |
| **Course Ch. 4 Table 4.7 Inverse** | $m = 8$ | $\{83\}^{-1} \bmod (x^8+x^4+x^3+x+1)$ | $\{80\}$: `10000000` / $x^7$ in 3 EEA steps |
| **Course Ch. 5 AES S-Box Inverse** | $m = 8$ | $\{95\}^{-1} \bmod (x^8+x^4+x^3+x+1)$ | $\{8\text{A}\}$: `10001010` / $x^7 + x^3 + x$ in 3 EEA steps |
| **Additive Self-Inverse Identity** | $m \in \{163, 233, 239, 283, 409, 571\}$ | $A(x) + A(x)$ and $A(x) - A(x)$ | `0` across all 6 standard degrees |
| **Multiplicative Inverse Identity** | $m \in \{163, 233, 239, 283, 409, 571\}$ | $B(x) \times B(x)^{-1} \bmod m(x)$ | `1` (`00...01`) with green Verified badge |
| **Division Round-Trip Identity** | $m \in \{163, 233, 239, 283, 409, 571\}$ | $(A(x) / B(x)) \times B(x) \bmod m(x)$ | $A(x) \bmod m(x)$ across all 6 standard degrees |

---

## 4. Course Deliverables & Final Integration Sign-Off
* [x] **1. Clean Commented Source Code:** All milestone feature branches merged cleanly into `main`; codebase audited for clear variable naming, function docstrings, dead-code removal, and inline citations referencing **Stallings Chapters 4, 5, 6 (XTS-AES), and 10 (ECC)**.
* [ ] **2. Full Project Report:** Complete written report documenting architecture, finite-field algorithms, setup steps, verification results across all 8 test categories and `pytest` suites, and application testing screenshots.
* [ ] **3. 20-Minute Presentation & Q&A:** Group presentation slides and live walkthrough prepared covering $GF(2^m)$ foundations, implementation design, and verification methodology.
* [ ] **4. 5-Minute Max Demo Video:** Recorded system demonstration (maximum 5 minutes) showcasing interactive $GF(2^m)$ operations, step-by-step educational visualizers, tutorial mode, and textbook test cases.
