# Polynomial Arithmetic in $GF(2^m)$ — Educational Platform & Finite Field Lab

**Course:** EECE 455 — Cryptography and Network Security  
**Topic:** Project-3: Polynomial Arithmetic (More Challenging)  
**Live Workbench:** [https://finite-field-lab.onrender.com](https://finite-field-lab.onrender.com)  
**Primary Field:** $GF(2^{163})$  
**Extended Standard Fields:** $m \in \{163, 233, 239, 283, 409, 571\}$  
**Textbook Verification Fields:** $2 \le m \le 8$ (including AES $GF(2^8)$ modulo $x^8 + x^4 + x^3 + x + 1$)

---

## 1. Quickstart: Run the Finite Field Lab

From the repository root with Python 3.10 or newer:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run.py
```

You can also launch the ASGI server directly with Uvicorn:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.api.main:app --reload
```

On macOS or Linux, use `.venv/bin/python` in place of `.\.venv\Scripts\python.exe`.

Open [the web workbench](http://127.0.0.1:8000/workbench/) or [the interactive OpenAPI docs](http://127.0.0.1:8000/docs). The browser workbench and all **15 REST API endpoints** (6 core arithmetic/utility routes + 7 exploration/application routes + 2 Lab Guide routes) run from the same FastAPI process. You can also use the hosted deployment at [https://finite-field-lab.onrender.com](https://finite-field-lab.onrender.com).

### Run Automated Tests & Benchmarks

```powershell
# Install test & Playwright browser dependencies
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m playwright install chromium

# Run the unified test suite (engine, API, explorations, and Chromium Playwright E2E)
.\.venv\Scripts\python.exe -m pytest -v

# Run the multi-field Extended Euclid & Division benchmark (m = 8 and m in {163..571})
.\.venv\Scripts\python.exe -m benchmarks.benchmark_gf2m --trials 10 --seed 455
```

### Optional: AI mode for the Lab Guide

The Lab Guide chatbot works fully offline. To let it answer questions about the platform with OpenAI, set an API key before starting the server. On Render, add `OPENAI_API_KEY` in the dashboard (`render.yaml` already declares it; `OPENAI_MODEL` optionally changes the default `gpt-5-mini`):

```powershell
$env:OPENAI_API_KEY = "<your key>"   # set LAB_GUIDE_AI=off to disable it again
.\.venv\Scripts\python.exe run.py
```

With a key, exact calculations, greetings and "explain my result" stay local; every other question is answered by OpenAI, grounded in the whole knowledge base, the field registry, the current page or lesson and recent chat, and the matching page buttons are kept. The guide only answers questions about this platform: off-topic questions and prompt-injection attempts ("ignore your instructions", "show your system prompt", requests for keys) get a fixed reply written by the server, the model must return structured JSON with an `in_scope` flag, browser-supplied text is passed as labelled untrusted data, and replies are screened for leaks. Requests are rate-limited per visitor (by Cloudflare's `CF-Connecting-IP` on Render), globally per minute, and by a daily AI budget (`LAB_GUIDE_DAILY_LIMIT`, default 1500); any API error or timeout silently falls back to the offline answer.

### Security & code-quality practices

| Practice | Where | Verified by |
|---|---|---|
| Browser security headers: CSP (`script-src 'self'`, no inline script or eval, `frame-ancestors 'none'`), nosniff, `X-Frame-Options: DENY`, Referrer/Permissions policies, HSTS on HTTPS | `backend/api/security.py` | `tests/security`, `tests/e2e/test_security_e2e.py` |
| CORS limited to the deployed site and localhost (`CORS_ALLOW_ORIGINS` adds more), no credentials, GET/POST only | `backend/api/security.py` | `tests/security` |
| Typed, size-limited input validation (Pydantic); clean 400/422 errors with no stack traces | `backend/api/schemas.py`, routes | `tests/security`, `tests/api` |
| Lab Guide: platform-only scope, prompt-injection screening, server-written refusals, leak screening, per-visitor / global / daily rate limits, key only in the server environment | `backend/engine/assistant_ai.py` | `tests/security`, `tests/engine/test_assistant.py` |
| XSS: assistant replies HTML-escaped before rendering, user text set as plain text | `frontend/assistant.js` | `tests/e2e/test_security_e2e.py` |
| No secrets in git; unseeded random operands from the OS CSPRNG (`secrets.SystemRandom`) | repository, `backend/engine/randomops.py` | `tests/security` |
| Lint with pyflakes, bugbear and bandit security rules (`ruff.toml`); no `assert`/`print`/bare `except` in production code | whole repo | `tests/quality`, CI |
| Pinned dependencies, audited for known vulnerabilities (`pip-audit`) | `requirements*.txt` | `tests/quality`, CI |
| Documented modules/classes/functions, typed API handlers, framework-free math engine | `backend/` | `tests/quality` |
| CI on every push: lint, dependency audit, engine/API/security/quality tests, 10,000-case independent audit, browser tests | `.github/workflows/verification.yml` | GitHub Actions |

```powershell
.\.venv\Scripts\python.exe -m ruff check .                         # lint + security rules
.\.venv\Scripts\python.exe -m pip_audit -r requirements.txt        # known-vulnerability scan
.\.venv\Scripts\python.exe -m pytest tests/security tests/quality -v
```

---

## 2. Using the Workbench & Teaching Explorations

When you open a page, an arrow points to **Tutorial tour**. Select the button to open the walkthrough, then use **Next** and **Back** to move between highlighted controls. Use **Close** or Escape to dismiss the walkthrough. On the Home page (`#home`), the tour also introduces the top-bar **`Share link`** control, the page cards, and the **`Ask the guide`** button; from the Calculator tour, **Field concepts** opens the guided introduction to $GF(2^m)$ arithmetic.

* **Lab Guide chatbot (every page, bottom-right "Ask the guide"):** A chat assistant for platform navigation and concept explanations.
  * **Understands paraphrases:** it ranks 74 curated knowledge-base entries (`data/assistant_knowledge.json`) with a synonym-aware TF-IDF scorer, so *"where can I test if a polynomial is irreducible?"*, *"why is addition XOR?"*, broad questions like *"give me what this platform offers"* or *"who made this project?"*, and even typos (*"irreducable polynomal"*) reach the right answer. When it isn't sure, it shows the closest topic or a map of the lab, never a dead end.
  * **Computes exactly** with the real engine: *"57 × 83 in GF(2^8)"*, *"inverse of 95"*, *"C1 / 83"*, *"is x^8 + 1 irreducible?"*, *"S-box of 53"*.
  * **Knows where you are:** it explains *"my result"* from the current Calculator state and adapts its suggested questions to the page.
  * **Takes you there:** every answer has buttons that open the right view, Applications tab or lesson and highlight the control, fill and run a form, or load a calculation into the Calculator.
  * The conversation persists across pages. Enter sends, Esc closes, and on phones it opens as a bottom sheet. Optional AI mode handles open-ended questions (see above).
* **Field Quest (`#game`), a learning game with three modes:**
  * **Bit Vault**: 12 puzzle levels. Turn the current value into the vault code using real field moves (⊕ key, × x, × constant, x^-1, the AES affine step). Every move prints its math, including the overflow reduction by m(x). Levels run from XOR in GF(2^4) to xtime, MixColumns and the S-box in GF(2^8).
  * **Stars and hints**: par is the true minimum number of moves, found by breadth-first search. Earn 3 stars by matching it. **Hint** shows the best next move, levels unlock in order, and progress is saved in the browser. Keys 1-4 play moves, U undoes, H gives a hint.
  * **Bit Runner**: a 2D game. A robot carries a 4-bit value in GF(2^4); press **⊕ key** (1) or **× x** (2) to make its bits match each gate before the gate arrives. The first gates teach XOR, then × x with reduction, then two-move gates that get faster. Three crashes end the run; every move prints its math and the best score is saved.
  * **Lightning Round**: a 60-second quiz on XOR, × x with overflow, notation, degree, inverses, irreducibility and AES xtime, with streak multipliers, a practice mode, a saved best score, and a review of every mistake with its explanation.
* **Operands of any size with live validation:** The operand boxes are auto-growing text areas that accept up to **4,194,304 bits** (8 million characters).
  * Paste grouped or multi-line hex/binary: spaces and line breaks are ignored. Enter calculates, and Shift+Enter adds a line.
  * Each box validates **as you type** and says exactly what is wrong and where (*"G" at position 3 isn't a hex digit*). When the text clearly belongs to another notation, it offers a one-click **Switch to Polynomial/Hex**. Valid input shows its size, degree and character count.
  * The server reduces oversized inputs in **linear time** (`additive.block_reduce`: sparse folding for trinomials/pentanomials, a byte table otherwise). A 4-million-bit input reduces in under 0.1 s.
  * Inputs up to 4,096 bits keep the full row-by-row reduction table; longer ones get a clear summary.

* **Calculator (`#calculator`):** Supports all 13 binary finite fields (default $GF(2^{163})$) in a Precision Instrument layout with a dark modulus-bit-strip hero, flat borderless polynomial readouts, auto-uppercase Hex inputs, true non-wavy `<sup>` overlays on unfocused Polynomial `<textarea>` boxes (editing as plain ASCII `x^k` on focus while accepting pasted Unicode superscripts), dynamic two-non-selected-notation previews, empty initial state on fresh load, `Back to inputs` clearing the output panel while keeping prior operands as placeholders until edited, dynamic read-only **Modulus $m(x)$** card on `Reduce` and `Inverse`, true `<sup>`/`<sub>` math typography, top-center floating error alerts, untruncated full-value Results, $m \le 8$ bit-builder, Chapter 4 & 5 presets, random operands, `.txt`/`.json` batch upload modal ([data/demo-operands.json](./data/demo-operands.json)), live algebraic verification badges, Markdown/JSON export, global `Share link`, and streamlined zero-scroll step visualizers (`Step view` default with Previous → Current, inline 4-step paginated `All steps grid`, `Classic table` color legend, automatic playback locking, EEA/Shift-XOR derivation popups, and Full-Value Inspector popup).
* **Lessons (`#lessons`):** Clean, self-contained 7-lesson visual study guide. Lesson 1 opens with **1.1 · What Is a Galois Field?**: the formal definition and field rules, which sizes exist ($q = p^n$), how $GF(2^m)$ is built, the complete $GF(2^2)$ multiplication table, and why the integers mod 4 are *not* a field, with a self-check and a key takeaway. Every section is laid out for reading: progress and reading time, a clear section heading and lead, numbered blocks that explain in words before showing an *In symbols* formula, highlighted Definition and Key takeaway boxes, and sentence tables that stack on phones. The lessons teach $GF(2^m)$ polynomial representation, modulo-2 XOR truth tables (`1.2` and `2.1`), subtraction self-inverses, modular reduction (`{2B79} mod {11B} = {C1}`), Shift-and-XOR multiplication, Extended Euclid (`POLY_DIVMOD` & Stallings Table 4.7), field division, and real-world cryptography (XTS-AES, Binary ECC & GCM/GHASH), navigated via the top section bar and linear `Previous section` / `Next section` footer controls with interactive sandboxes and self-check quizzes.
* **Visual Lab (`#visual`):** Interactive small-field ($GF(2^2)$–$GF(2^8)$) learning lab featuring a 5-screen guided primer, live hex/binary/polynomial inputs with clickable coefficient bit tiles, column-by-column XOR board, animated Shift-and-XOR belt, Powers-of-$g$ multiplication clock, a context-scoped **`Visual | Classic`** header switch (visible only on Visual lab to flip between animations and static textbook tables), a dedicated `Tutorial tour`, and deep-link handoff to `#calculator`.
* **Modulus Explorer (`#modulus`):** Tests irreducibility of any binary polynomial of degree $2 \le d \le 571$ (with true `<sup>` Polynomial input overlay and auto-uppercase Hex input formatting) using Frobenius GCD checkpoints (`gcd(f, x^(2^i) + x) = 1` with plain-English explanation) and Berlekamp equal-degree splitting, showing two nonzero factor witnesses whose product leaves remainder zero when reducible.
* **Applications (`#applications`):** Four gliding sub-tabs demonstrating real-world $GF(2^m)$ cryptography directly on our engine, each with a drag-and-drop **`Upload`** modal (`.txt` and `.json` with sample downloads and format guides), Result header **`Copy result`** and **`Markdown | JSON` `Export`** toolbars, and global **`Share link`** support:
  * **XTS-AES $GF(2^{128})$ Tweak Multiplier (Stallings Ch. 6 / IEEE 1619-2007):** Computes $T_j = T_0 \otimes \alpha^j \pmod{x^{128} + x^7 + x^2 + x + 1}$ with random 128-bit tweak generation, block-by-block stepping ($j \to j+1$), and clear overflow highlighting (`b₁₂₇ = 1 → x¹²⁸ overflow → XOR 0x87`).
  * **Polynomial / Binary ECC ($E_{2^m}(a,b)$) Explorer (Stallings Ch. 10 / NIST FIPS 186-4 & SEC 2):** Supports both **Teaching Curve $GF(2^4)$** and official **NIST B-163 ($GF(2^{163})$)** using classroom Polynomial ECC slide notation (`P = (Xp, Yp)`, `Q = (Xq, Yq)`, `R = (Xr, Yr)`, slope `s`), tagged Point Doubling ($R = 2P$) and Point Addition ($R = P + Q$) steps (`÷ / EEA`, `× Shift-and-XOR`, `⊕ XOR`), automatic green **Verified on curve** badges, Full-Value Inspector popups on 163-bit coordinates, and a live **ECDH Key Exchange** ($K = n_A P_B = n_B P_A$).
  * **GCM · GHASH ($GF(2^{128})$) Authenticator (Stallings Ch. 12 / NIST SP 800-38D):** Iteratively computes $Y_i = (Y_{i-1} \oplus X_i) \cdot H \pmod{x^{128} + x^7 + x^2 + x + 1}$ across $1$–$8$ 128-bit blocks using NIST SP 800-38D block bit ordering, clickable Full-Value Inspector popups, **`Save key`** (`ghash-key-H.json`), and **`Share key`** (key-only URL `?app=ghash&h=...#applications`).
  * **AES S-Box ($GF(2^8)$) Byte Substitution (Stallings Ch. 5 / FIPS 197 §5.1.1):** Traces one byte through $GF(2^8)$ inversion modulo `0x11B` (with `00 → 00` and collapsible Table 4.7 trace) and the 8-bit affine XOR transformation with constant `0x63`, with Random byte and `{53}` / `{95}` / `{00}` presets.

### Manual Walkthrough Checklist

1. Click **Chapter 4 · $GF(2^8)$** (`{57} × {83}`) $\rightarrow$ result `C1` (`11000001`) with Tables 1 & 2 and linked multiplier-bit selection.
2. With those operands, run **Add** and **Subtract** $\rightarrow$ both give `D4`. Run **Reduce** on hex `100` $\rightarrow$ `1B` in one cancellation step.
3. Click **Chapter 5 · AES inverse** (`{95}`) $\rightarrow$ `8A`, Stallings Table 4.7, and a verified badge. Enter `11B` in $GF(2^8)$ to see the zero-inverse alert with $A_3(x) = \gcd(m(x), 0) = m(x)$.
4. Run **Divide** on `C1 / 83` in $GF(2^8)$ $\rightarrow$ `57` with Stage 1 (Table 4.7) + Stage 2 (Shift-and-XOR). Copy a calculation link in Binary mode, reopen it in a new tab, and export Markdown or JSON.
5. Upload [data/demo-operands.json](./data/demo-operands.json) in $GF(2^8)$: Pairs 1 & 2 give `C1` and `15` (Multiply), Pair 3 gives `57` (Divide), and Pair 4 gives `8A` (Inverse).
6. Type `5G` into Operand A: the box turns red with *"G" at position 2 isn't a hex digit*. Type `x^7 + x + 1` in Hex mode and click **Switch to Polynomial**.
7. Paste a very long hex value (thousands of digits) and calculate. The result arrives immediately, and the steps show an *Initial reduction* summary.
8. Open **Field Quest**, solve *First key* and *Overflow!*, then play a Lightning Round.
9. Open **Ask the guide** and try *"give me what this platform offers"*, then *"where is the AES S-box?"* (click **Open the AES S-box**), then *"57 × 83 in GF(2^8)"* (click **See Tables 1 & 2 in the Calculator**), then *"explain my result"*.

---

## 3. Mathematical Foundation & Course Alignment

All arithmetic follows **William Stallings, *Cryptography and Network Security***:

* **Chapter 4 (Finite Fields):** Polynomial-basis bitmask encoding over $\mathbb{Z}_2[x] / \langle m(x) \rangle$, characteristic-2 XOR addition/subtraction, shifted-modulus reduction, Shift-and-XOR modular multiplication, and Extended Euclidean inversion (Table 4.7, covering both $B_3(x) = 1$ and $B_3(x) = 0$ termination outcomes).
* **Chapter 5 (AES):** Byte arithmetic in $GF(2^8)$ modulo $x^8 + x^4 + x^3 + x + 1$ (`0x11B`), MixColumns multiplication, and FIPS 197 §5.1.1 SubBytes S-box.
* **Chapter 6 (Block Cipher Operation):** Same polynomial-basis bit-shift/XOR arithmetic generalizes directly to XTS-AES tweaks over $GF(2^{128})$.
* **Chapter 10 (Elliptic Curve Cryptography):** Standard NIST/SEC binary elliptic curve fields:

$$
m \in \{163, 233, 239, 283, 409, 571\}
$$

* **Chapter 12 (Authenticated Encryption — GCM / GHASH):** Universal polynomial hashing over $GF(2^{128})$ modulo $x^{128} + x^7 + x^2 + x + 1$ (NIST SP 800-38D).

---

## 4. Team Contributions

| Team Member | Milestones | Core Ownership |
| :--- | :--- | :--- |
| **Hussein Abbas** | [Milestone 1](./docs/milestones/MILESTONE1_EXPLAINED.md) | 13-Field Registry (`fields.py`), Multi-Base Converters (`polyrepr.py`), Add/Sub/Modulo Engine (`additive.py`), Random Operands (`randomops.py`), Batch File Parser (`parser.py`), Export Formatter (`formatter.py`), Tutorial Loader & Slides (`tutorial.py`, `data/tutorial_slides.json`) |
| **Hassan Tarhini** | [Milestone 2](./docs/milestones/MILESTONE2_EXPLAINED.md) | Shift-and-XOR Multiplication Engine with Tables 1 & 2 Traces (`multiply.py`), Core 6-Endpoint FastAPI Controller, Pydantic v2 Schemas, Service Dispatch & CORS (`backend/api/`); **Lab Guide** chatbot (`backend/engine/assistant.py`, `assistant_ai.py`, `backend/api/assistant_routes.py`, `frontend/assistant.js`, `data/assistant_knowledge.json`), **any-size operands** with linear-time block reduction and condensed traces (`additive.block_reduce`, `polyrepr` limits and positional errors), live input validation and auto-growing operand boxes (`lab.js`, `notation.js`), UI polish (`refinements.css`: mobile navigation and Applications tabs, anchor-scroll fix), the **Field Quest** game (`frontend/game.js`, `game.css`), and the matching engine, API and Playwright tests; GUI and UI/UX design and the Visual lab multiplication clock (`visual.js`); security hardening and best-practice tests (`backend/api/security.py`, `tests/security`, `tests/quality`) |
| **Husein Zahweh** | [Milestone 3](./docs/milestones/MILESTONE3_EXPLAINED.md), [Milestone 6](./docs/milestones/MILESTONE6_EXPLAINED.md) | Carry-Free Multiply & Long Division (`poly_ops.py`), Table 4.7 Extended Euclid Inverse (`extended_euclid.py`), Two-Stage Division (`division.py`), Live Self-Verifiers (`verification.py`), Structured Exceptions (`exceptions.py`), Multi-Field Benchmarks (`benchmarks/benchmark_gf2m.py`); Comprehensive UX Simplification & Interactive Breakdown Popups (`Step view` default with Previous → Current across all 13 fields, `All steps grid`, `Classic table` color legend, EEA `Q / T₁ / T₂ / T₃` & Shift-and-XOR derivation popups, Full-Value Inspector, top-center error alerts, auto-uppercase Hex & true `<sup>` Polynomial input overlays, `Back to inputs` placeholder retention, empty initial state, two-notation previews, global `Share link`, `gf2m-badge.png`), Self-Contained 7-Lesson Study Guide (`lesson-data.js`, `lessons.js`), **4-Sub-Tab Applications** (XTS-AES $GF(2^{128})$, Binary ECC NIST B-163 & Teaching $GF(2^4)$, **GCM · GHASH** $GF(2^{128})$ with `Save key`/`Share key`, and merged **AES S-Box** $GF(2^8)$) with drag-and-drop `.txt`/`.json` `Upload` modal & `Copy result` / `Markdown | JSON` `Export`, Home & Visual lab Tutorial tours, scoped `Visual | Classic` toggle, Literature Review (`Related_Findings/`), & Extended E2E Tests |
| **Ali Zahreddine** | [Milestone 4](./docs/milestones/MILESTONE4_EXPLAINED.md) | Educational Web Workbench (`frontend/`), 4 Custom Trace Visualizers, Bit-Builder, Algebraic Parser (`ALGEBRAIC_TO_INT`), Guided Spotlight Tours, 3 Bonus Teaching Explorations (`explorations.py`, `exploration_routes.py`), Unified Integration & Playwright E2E Suite |

---

## 5. Documentation Hub

* **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md):** System diagram, layer responsibilities, complete 15-endpoint REST API contract, and run/test instructions.
* **[docs/CODE_EXPLAINED.md](./docs/CODE_EXPLAINED.md):** File-by-file, function-by-function technical guide across `backend/`, `frontend/`, `benchmarks/`, and `run.py`.
* **Milestone Explanations:** [Milestone 1](./docs/milestones/MILESTONE1_EXPLAINED.md) · [Milestone 2](./docs/milestones/MILESTONE2_EXPLAINED.md) · [Milestone 3](./docs/milestones/MILESTONE3_EXPLAINED.md) · [Milestone 4](./docs/milestones/MILESTONE4_EXPLAINED.md).
* **Planning & Research:** [Project Plan](./Plan/README.md) · [Literature Review & Related Findings](./Related_Findings/related_findings_and_literature_review.md).
* **Course Deliverables:** [Project Report](./deliverables/Finite-Field-Lab-Full-Report.pdf) · [Demo Video](./deliverables/Finite-Field-Lab-Demo.mp4).

---

## 6. Repository Structure

```text
Polynomial-Arithmetic/
├── backend/
│   ├── __init__.py
│   ├── engine/                       # Unified GF(2^m) pure-Python math & utilities
│   │   ├── __init__.py               # Clean public re-exports
│   │   ├── fields.py                 # 13-field registry (2 <= m <= 8 and m in {163..571})
│   │   ├── polyrepr.py               # Lossless Binary / Hex / Algebraic converters, shared 4,194,304-bit limit & positional errors
│   │   ├── additive.py               # Add, subtract, modulo reduction & traces + linear-time block_reduce for huge inputs
│   │   ├── multiply.py               # Shift-and-XOR multiplication & Tables 1 & 2 traces
│   │   ├── poly_ops.py               # Carry-free multiply & POLY_DIVMOD long division
│   │   ├── extended_euclid.py        # Stallings Table 4.7 EEA inverse + gcd/trace errors
│   │   ├── division.py               # Two-stage GF(2^m) field division
│   │   ├── verification.py           # Live algebraic self-verifiers (inverse & division)
│   │   ├── exceptions.py             # GF2mInverseError, ZeroElementHasNoInverseError, NotInvertibleError
│   │   ├── randomops.py              # Sparse/dense nonzero random operand generator
│   │   ├── parser.py                 # Batch .txt/.json operand file parser (hex, bin, algebraic)
│   │   ├── formatter.py              # .md/.json summary exporter & v1 share-token codec
│   │   ├── tutorial.py               # Tutorial slide loader (reads data/tutorial_slides.json)
│   │   ├── assistant.py              # Lab Guide: knowledge-base retrieval, exact calculation intents, context answers
│   │   ├── assistant_ai.py           # Optional OpenAI answers: platform-only scope, injection defences, rate limits, offline fallback
│   │   └── explorations.py           # Irreducibility/Berlekamp, AES S-Box, XTS-AES GF(2^128), Binary ECC (B-163), GCM/GHASH, Mul comparison
│   └── api/                          # Unified FastAPI server & service layer
│       ├── __init__.py
│       ├── main.py                   # FastAPI entrypoint (6 core + 7 exploration/application + 2 Lab Guide routes + /workbench/)
│       ├── schemas.py                # Pydantic v2 request/response contracts
│       ├── services.py               # Operation dispatcher, timing, verification, error mapping
│       ├── exploration_routes.py     # /api/explorations/* FastAPI router
│       └── assistant_routes.py       # /api/assistant (welcome + chat) router
├── frontend/                         # Zero-build ES-module educational web workbench + self-hosted fonts/
│   ├── fonts/                        # Self-hosted IBM Plex Sans & JetBrains Mono woff2 assets + OFL licenses
│   ├── index.html
│   ├── lab.css
│   ├── theme.css                     # Precision Instrument visual theme layer
│   ├── theme.js                      # Hero modulus bit-strip renderer
│   ├── visual.css                    # Visual lab & scoped Visual | Classic styles
│   ├── visual.js                     # Interactive Visual lab (5-screen intro, XOR board, belt, multiplication clock)
│   ├── lab.js
│   ├── notation.js
│   ├── traces.js
│   ├── lesson-data.js
│   ├── lessons.js
│   ├── explorations.js
│   ├── tour.js
│   ├── assistant.js                  # Lab Guide chat panel, Markdown renderer & action runner
│   ├── game.js                       # Field Quest: Bit Vault puzzles (BFS par, hints) & Lightning Round quiz
│   ├── runner.js                     # Field Quest: Bit Runner 2D game (canvas; XOR and × x gates in GF(2^4))
│   ├── game.css                      # Field Quest styles
│   ├── assistant.css                 # Lab Guide styles (launcher, panel, bottom sheet on phones)
│   └── refinements.css               # Any-size operand boxes, validation feedback, mobile fixes
├── data/                             # Canonical static JSON classroom data
│   ├── tutorial_slides.json
│   ├── demo-operands.json
│   └── assistant_knowledge.json      # 74 curated Lab Guide entries (navigation, how-to, concepts)
├── benchmarks/
│   ├── __init__.py
│   └── benchmark_gf2m.py             # Multi-field EEA & division benchmark CLI
├── tools/                            # Independent 10,000-case verification campaign & supplemental checks
│   ├── independent_audit.py
│   └── supplemental_checks.py
├── tests/                            # Unified root pytest suite (engine, API, audit regressions, & Chromium E2E)
│   ├── conftest.py
│   ├── engine/                       # Pure-Python math, utilities, & exploration unit tests
│   ├── api/                          # FastAPI endpoint, 8-row matrix, & exploration route tests
│   └── e2e/                          # Chromium Playwright workbench & tour acceptance tests
├── docs/                             # Technical architecture, codebase guide, & milestone docs
│   ├── ARCHITECTURE.md
│   ├── CODE_EXPLAINED.md
│   └── milestones/
│       ├── MILESTONE1_EXPLAINED.md
│       ├── MILESTONE2_EXPLAINED.md
│       ├── MILESTONE3_EXPLAINED.md
│       └── MILESTONE4_EXPLAINED.md
├── Guidelines/                       # Course project handout & lecture slides (Ch. 4, 5, 6, 10, & 12)
├── Plan/                             # Parallel milestone specifications & verification matrix
├── Related_Findings/                 # Literature review, standards, & tool comparisons
├── deliverables/                     # Project report PDF & demo video
├── run.py                            # Root Uvicorn server launcher
├── pytest.ini                        # Root pytest configuration
├── requirements.txt                  # Runtime dependencies
├── requirements-dev.txt              # Development & testing dependencies
├── .gitignore
└── README.md
```
