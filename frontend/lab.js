/**
 * @fileoverview Main controller for the Finite Field Lab educational calculator workbench.
 *
 * Original Author: Ali Zahreddine - Milestone 4, Integration & Refinements (Waves 1-4).
 *
 * Orchestrates all six core REST endpoints (`/api/fields`, `/api/calculate`,
 * `/api/random-polynomials`, `/api/parse-polynomials`, `/api/export-calculation`,
 * `/api/tutorial`), live BigInt operand validation with auto-uppercase Hex and Unicode
 * superscript Polynomial formatting, the dynamic read-only Modulus m(x) card on unary ops
 * (`modulo`, `inverse`), untruncated full-value results, top-center floating error alerts
 * (`#error-popup`), confirmation toasts (`#feedback-popup`), drag-and-drop upload modal
 * (`#upload-modal`), gliding navigation indicators, `m <= 8` coefficient bit-builder,
 * Hex-compressed shareable URLs, classroom presets, self-contained Lessons view,
 * real-world Applications view, and the 4-slide concepts modal.
 */

import {
  applyInputFormatting,
  attachPolyInputOverlay,
  attachSlidingIndicator,
  bases,
  bitLength,
  closeErrorPopup,
  copyToClipboard,
  element,
  formatOperand,
  mathElement,
  notationName,
  operandForApi,
  parseOperand,
  polynomial,
  polynomialPreview,
  setMathText,
  showErrorPopup,
  showFeedbackPopup,
  showInspectorPopup,
  TRACE_STEP_LIMIT_BITS,
  toSuperscriptDigits,
} from "./notation.js";
import { setupAssistant } from "./assistant.js";
import { createTraceView } from "./traces.js";
import { setupPageTour } from "./tour.js";
import { setupExplorations } from "./explorations.js";
import { setupLessons } from "./lessons.js";
import { setupVisualLab } from "./visual.js";
import { setupGame } from "./game.js";

/** @param {string} id @returns {HTMLElement} */
const $ = id => document.getElementById(id);
const fields = new Map();
const operands = ["a", "b"];
const operations = new Set(["add", "subtract", "modulo", "multiply", "inverse", "divide"]);
const traceView = createTraceView($("trace-panel"), $("trace-body"), $("trace-tools"));

let base = "hex";
let result;
// Monotonic revision counter discards stale async API responses when inputs change mid-flight.
let revision = 0;
let slides = [];
let slideIndex = 0;
let uploadPairs = [];
const savedPlaceholders = { a: "", b: "" };

// Gliding active selection bars across notation and operation controls.
const notationIndicator = attachSlidingIndicator(document.querySelector(".segments.notation"), '[aria-pressed="true"]');
const operationsIndicator = attachSlidingIndicator(document.querySelector(".operations"), "label:has(:checked)");

// Crisp HTML <sup> overlays for unfocused Polynomial operand inputs (keeps <input>.value as plain ASCII x^k).
const polyOverlays = {
  a: attachPolyInputOverlay($("poly-a"), () => base === "algebraic"),
  b: attachPolyInputOverlay($("poly-b"), () => base === "algebraic"),
};

/** @returns {string} Active operation radio value. */
const activeOperation = () => document.querySelector("input[name=operation]:checked").value;
/** @returns {number} Active field degree `m`. */
const activeDegree = () => Number($("field").value);
/** @returns {boolean} True when the selected operation only uses operand A (`modulo` / `inverse`). */
const unary = () => ["modulo", "inverse"].includes(activeOperation());
/** @param {"a" | "b"} key @returns {HTMLInputElement} */
const operandInput = key => $("poly-" + key);

/**
 * Programmatically check an operation radio button and update its gliding pill.
 * @param {string} op - Operation identifier (`add`, `subtract`, `modulo`, `multiply`, `inverse`, `divide`).
 */
function selectOperation(op) {
  document.querySelector('input[name="operation"][value="' + op + '"]').checked = true;
  operationsIndicator.update();
}

/**
 * Send a GET or JSON POST request to `/api/{path}` and normalize HTTP errors.
 *
 * Preserves the server's structured error payload (`error.payload`, including `gcd`
 * and `trace` on zero-inverse HTTP 400 responses) so Table 4.7 termination rows render.
 *
 * @param {string} path - Relative path under `/api/`.
 * @param {object} [data] - JSON body for POST; omit for GET.
 * @param {boolean} [download=false] - Return a binary `Blob` when `true`, JSON otherwise.
 * @returns {Promise<any>} Parsed JSON object or `Blob`.
 * @throws {Error & {payload?: object}} Error with server detail message and attached payload.
 */
async function api(path, data, download = false) {
  const response = await fetch("/api/" + path, data === undefined ? {} : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const detail = Array.isArray(error.detail) ? error.detail.map(issue =>
      [issue.loc?.filter(key => key !== "body").join("."), issue.msg].filter(Boolean).join(": ")
    ).join(". ") : error.detail;
    throw Object.assign(new Error(typeof detail === "string" && detail ? detail : "Request failed (" + response.status + ")."), { payload: error });
  }
  return download ? response.blob() : response.json();
}

/**
 * Display any validation, upload, or mathematical error in the top-center floating alert card,
 * or dismiss the alert when called with an empty message.
 *
 * @param {string} [message=""] - Error message; empty string closes `#error-popup`.
 * @param {{title?: string, onViewTrace?: () => void}} [options={}] - Optional alert heading and trace shortcut.
 */
function showError(message = "", options = {}) {
  if (!message) {
    closeErrorPopup();
    return;
  }
  showErrorPopup({
    title: options.title || "Calculation error",
    message,
    onViewTrace: options.onViewTrace,
  });
}

/**
 * Update the live status notice beside the Calculate button.
 * @param {string} [message=""] - Transient feedback string.
 */
function showNotice(message = "") {
  $("notice").textContent = message;
}

/**
 * Reset displayed result, trace, and status messages and bump the request revision counter.
 */
function clearCalculation() {
  revision += 1;
  result = undefined;
  $("result").hidden = true;
  $("result-notice").textContent = "";
  traceView.show(null);
  showError();
  showNotice();
}

/**
 * Synchronize the hero badge and modulus metadata banner with the active field degree `m`.
 */
function renderField() {
  const degree = activeDegree();
  const field = fields.get(degree);
  if (!field) return;
  $("hero-degree").textContent = degree;
  setMathText($("mod-poly"), field.reduction_poly);
  $("mod-hex").textContent = field.reduction_poly_hex.toUpperCase();
  $("mod-bin").textContent = field.reduction_poly_bin;
}

/**
 * Read and parse operand `A` or `B` in the currently selected notation.
 *
 * @param {"a" | "b"} key - Operand key.
 * @returns {bigint} Parsed non-negative polynomial bitmask.
 * @throws {Error} When the input is empty or invalid in `base`.
 */
function readOperand(key) {
  const value = operandInput(key).value;
  if (!value.trim()) throw new Error("Enter operand " + key.toUpperCase() + ".");
  return parseOperand(value, base);
}

/** One-line format help per notation, shown under an empty or invalid operand box. */
const NOTATION_HINTS = {
  hex: "Hex digits 0-9 and A-F, e.g. 57, 0x57 or {57}. Spaces and line breaks are ignored. Press Enter to calculate.",
  binary: "Binary digits 0 and 1, e.g. 01010111 or 0b01010111. Spaces and line breaks are ignored. Press Enter to calculate.",
  algebraic: "Terms like x^7 + x + 1 (pasted x⁷ works too). Press Enter to calculate.",
};

/**
 * Describe a valid operand: size, degree, and what happens before the calculation.
 *
 * @param {bigint} value - Parsed operand.
 * @param {number} degree - Active field degree `m`.
 * @param {number} chars - Length of the typed text.
 * @returns {string} Status line, e.g. "✓ 8 bits · degree 7".
 */
function operandStatus(value, degree, chars) {
  const bits = bitLength(value);
  const parts = ["✓ " + bits.toLocaleString() + (bits === 1 ? " bit" : " bits"),
    bits === 0 ? "zero polynomial" : "degree " + (bits - 1).toLocaleString()];
  if (bits > degree) {
    parts.push(bits > TRACE_STEP_LIMIT_BITS
      ? "reduced mod m(x) first (summary shown for inputs over " + TRACE_STEP_LIMIT_BITS.toLocaleString() + " bits)"
      : "reduced mod m(x) first");
  }
  if (chars >= 1000) parts.push(chars.toLocaleString() + " characters");
  return parts.join(" · ");
}

/**
 * Button offered inside an error message when the text clearly belongs to another notation.
 * @param {"hex" | "binary" | "algebraic"} target - Notation that would accept the text.
 * @returns {HTMLButtonElement}
 */
function switchNotationButton(target) {
  const button = element("button", "Switch to " + notationName(target), "quiet notation-fix");
  button.type = "button";
  button.addEventListener("click", () => {
    // Re-read the text in the suggested notation without converting it.
    base = target;
    renderNotation();
    renderOperands();
    if (result) renderResult();
  });
  return button;
}

/** Grow a textarea with its content (CSS caps the height; longer text scrolls inside). */
function autosize(textarea) {
  if (!(textarea instanceof HTMLTextAreaElement)) return;
  // A hidden view measures 0; fall back to the CSS height and re-measure when it is shown.
  if (!textarea.offsetParent) { textarea.style.height = ""; return; }
  textarea.style.height = "auto";
  textarea.style.height = textarea.scrollHeight + 2 + "px";
}

/**
 * Render the interactive `m <= 8` coefficient bit-builder checkboxes for one operand,
 * using true `<sup>` exponents (`x⁷`, ..., `x¹`, `1`).
 *
 * @param {"a" | "b"} key - Operand key.
 * @param {bigint} value - Current parsed polynomial bitmask.
 * @param {boolean} valid - Disables checkboxes if the raw text input currently has a syntax error.
 */
function renderBits(key, value, valid) {
  const bits = $(key + "-bits");
  bits.replaceChildren();
  if (activeDegree() > 8 || (key === "b" && unary())) return;
  for (let bit = activeDegree() - 1; bit >= 0; bit -= 1) {
    const toggle = element("input");
    toggle.type = "checkbox";
    toggle.checked = Boolean(value & (1n << BigInt(bit)));
    toggle.disabled = !valid;
    const label = element("label");
    label.append(toggle, mathElement("span", bit === 0 ? "1" : "x^" + bit));
    toggle.setAttribute("aria-label", "Operand " + key.toUpperCase() + ", coefficient of x to the power " + bit);
    toggle.addEventListener("change", () => {
      const index = [...bits.querySelectorAll("input")].indexOf(toggle);
      operandInput(key).value = formatOperand(value ^ (1n << BigInt(bit)), base, activeDegree());
      clearCalculation();
      renderOperands();
      // Preserve keyboard focus on the toggled bit checkbox after DOM rebuild.
      $(key + "-bits").querySelectorAll("input")[index].focus();
    });
    bits.append(label);
  }
}

/**
 * Render the two non-selected notations underneath an operand input (or locked Modulus card),
 * showing `-` placeholders when empty and click-to-inspect popups for very long representations.
 *
 * @param {HTMLElement} container - Target `<dl>` preview container (`#a-preview`, `#b-preview`, or `#b-modulus-preview`).
 * @param {bigint | null} value - Parsed polynomial integer, or `null` when empty/invalid.
 * @param {number} degree - Active field degree `m`.
 * @param {string} titleLabel - Modal heading when user inspects a truncated preview value.
 */
function renderOperandAlternatives(container, value, degree, titleLabel) {
  container.replaceChildren();
  for (const [otherKey, info] of Object.entries(bases)) {
    if (otherKey === base) continue;
    container.append(element("dt", info.label));
    if (value === null) {
      container.append(element("dd", "-", "is-empty"));
      continue;
    }
    if (bitLength(value) > TRACE_STEP_LIMIT_BITS) {
      // Huge operand: build a short preview straight from the hex digits instead of
      // materializing a multi-megabyte binary or polynomial string on every keystroke.
      const hex = value.toString(16).toUpperCase();
      const compact = otherKey === "algebraic"
        ? polynomialPreview(value, 5).text
        : otherKey === "hex"
          ? hex.slice(0, 32) + "…" + hex.slice(-16)
          : BigInt("0x" + hex.slice(0, 8)).toString(2) + "…" + BigInt("0x" + hex.slice(-4)).toString(2).padStart(16, "0");
      const btn = element("button", compact, "trace-inspectable");
      btn.type = "button";
      btn.title = "Click to view full value";
      btn.setAttribute("aria-label", "View full value of " + titleLabel + " (" + info.label + ")");
      btn.addEventListener("click", () => showInspectorPopup({
        title: titleLabel, valueBigInt: value, mDegree: degree, subtitle: "GF(2^" + degree + ") · " + info.label,
      }));
      const dd = element("dd");
      dd.append(btn);
      container.append(dd);
      continue;
    }
    const rawText = otherKey === "algebraic"
      ? polynomial(value)
      : formatOperand(value, otherKey, degree);
    const maxLen = otherKey === "algebraic" ? 84 : 72;
    if (rawText.length <= maxLen) {
      container.append(otherKey === "algebraic" ? mathElement("dd", rawText) : element("dd", rawText));
      continue;
    }
    const compact = otherKey === "algebraic"
      ? rawText.slice(0, 68) + "…"
      : rawText.slice(0, 32) + "…" + rawText.slice(-16);
    const btn = element("button", compact, "trace-inspectable");
    btn.type = "button";
    btn.title = "Click to view full value";
    btn.setAttribute("aria-label", "Click to view full value of " + titleLabel + " (" + info.label + ")");
    const cue = element("span", "⤢", "inspect-cue");
    cue.setAttribute("aria-hidden", "true");
    btn.append(cue);
    btn.addEventListener("click", () => {
      showInspectorPopup({
        title: titleLabel,
        valueBigInt: value,
        mDegree: degree,
        subtitle: "GF(2^" + degree + ") · " + info.label,
      });
    });
    const dd = element("dd");
    dd.append(btn);
    container.append(dd);
  }
}

/**
 * Synchronize the second operand card (`#operand-b`):
 *   - On `modulo` (`Reduce`) or `inverse`, switches cleanly to a read-only **Modulus m(x)**
 *     display synced to the active field degree `m` and `base`, while preserving the user's
 *     typed `#poly-b` input value in state.
 *   - On binary ops (`add`, `subtract`, `multiply`, `divide`), restores editable `Operand B(x)`.
 */
function renderOperands() {
  const degree = activeDegree();
  const field = fields.get(degree);
  const op = activeOperation();

  for (const key of operands) {
    const input = operandInput(key);
    const isUnaryModulusCard = key === "b" && unary();
    input.disabled = isUnaryModulusCard;
    $("operand-" + key).classList.toggle("inactive", false);

    if (isUnaryModulusCard) {
      $("operand-b").classList.add("is-modulus-mode");
      $("operand-b-editable").hidden = true;
      $("operand-b-modulus").hidden = false;
      $("b-bits").replaceChildren();

      setMathText($("modulus-lock-badge"), "Locked to GF(2^" + degree + ")");
      setMathText(
        $("b-modulus-context"),
        op === "modulo" ? "Computing A(x) mod m(x)" : "Computing the inverse A(x)^-1 mod m(x)",
      );

      if (field) {
        const modVal = BigInt("0x" + field.reduction_poly_hex);
        if (base === "algebraic") {
          setMathText($("b-modulus-value"), field.reduction_poly);
        } else if (base === "binary") {
          $("b-modulus-value").textContent = field.reduction_poly_bin;
        } else {
          $("b-modulus-value").textContent = field.reduction_poly_hex.toUpperCase();
        }
        renderOperandAlternatives($("b-modulus-preview"), modVal, degree, "Modulus m(x)");
      }
      continue;
    }

    if (key === "b") {
      $("operand-b").classList.remove("is-modulus-mode");
      $("operand-b-editable").hidden = false;
      $("operand-b-modulus").hidden = true;
    }

    input.placeholder = savedPlaceholders[key] || (key === "a" ? "Enter A(x)" : "Enter B(x)");
    input.removeAttribute("aria-invalid");
    const meta = $(key + "-meta");
    meta.replaceChildren();
    meta.classList.remove("is-valid", "is-invalid");
    let value = 0n;
    let valid = false;
    const hasText = Boolean(input.value.trim());
    if (hasText) {
      try {
        value = readOperand(key);
        valid = true;
        meta.classList.add("is-valid");
        meta.textContent = operandStatus(value, degree, input.value.length);
        renderOperandAlternatives($(key + "-preview"), value, degree, "Operand " + key.toUpperCase() + "(x)");
      } catch (error) {
        input.setAttribute("aria-invalid", "true");
        meta.classList.add("is-invalid");
        meta.append(element("span", error.message));
        if (error.suggest) meta.append(switchNotationButton(error.suggest));
        renderOperandAlternatives($(key + "-preview"), null, degree, "Operand " + key.toUpperCase() + "(x)");
      }
    } else {
      renderOperandAlternatives($(key + "-preview"), null, degree, "Operand " + key.toUpperCase() + "(x)");
    }
    // Format help is shown while the box is empty or wrong, and hidden once the input is valid.
    const hint = $(key + "-hint");
    hint.textContent = valid ? "" : NOTATION_HINTS[base];
    hint.hidden = valid;
    autosize(input);
    renderBits(key, value, valid || !hasText);
    polyOverlays[key]?.sync();
  }
}

/**
 * Sync `aria-pressed` state and gliding indicator on the Hex / Binary / Polynomial segmented buttons.
 */
function renderNotation() {
  for (const button of document.querySelectorAll("[data-base]")) {
    button.setAttribute("aria-pressed", button.dataset.base === base);
  }
  notationIndicator.update();
}

/**
 * Switch input/output notation while losslessly converting existing operand values via BigInt.
 *
 * @param {"hex" | "binary" | "algebraic"} nextBase - Newly selected notation.
 */
function changeNotation(nextBase) {
  if (nextBase === base) return;
  const prevBase = base;
  const current = {};
  for (const key of operands) {
    if (!operandInput(key).value.trim()) continue;
    try {
      current[key] = readOperand(key);
    } catch (error) {
      if (key === "b" && unary()) {
        operandInput(key).value = "";
        continue;
      }
      showError("Operand " + key.toUpperCase() + ": " + error.message, { title: "Invalid operand notation" });
      return;
    }
  }
  base = nextBase;
  for (const [key, value] of Object.entries(current)) {
    operandInput(key).value = formatOperand(value, base, activeDegree());
  }
  for (const key of operands) {
    if (!savedPlaceholders[key]) continue;
    try {
      const parsed = parseOperand(savedPlaceholders[key], prevBase);
      savedPlaceholders[key] = formatOperand(parsed, base, activeDegree());
    } catch {
      savedPlaceholders[key] = "";
    }
  }
  showError();
  renderNotation();
  renderOperands();
  if (result) renderResult();
}

/**
 * Extract one full untruncated representation (`hex`, `bin`, or `poly`) from a server `ElementReprModel`.
 *
 * @param {{hex: string, bin: string, poly: string}} value - Server element object.
 * @param {"hex" | "binary" | "algebraic"} notation - Requested display notation.
 * @returns {string} Full untruncated display value (uppercase for hex).
 */
function display(value, notation) {
  const text = value[bases[notation].field];
  return notation === "hex" ? text.toUpperCase() : text;
}

/**
 * Render the primary result card with full untruncated Hex, Binary, and Polynomial values
 * (using cleanly wrapped vertically scrollable containers for large fields), verification badge,
 * and timing/bit/Hamming metrics.
 */
function renderResult() {
  $("result").hidden = false;
  const full = Object.fromEntries(Object.keys(bases).map(key => [key, display(result.result, key)]));
  $("result-base").textContent = bases[base].label;

  const resultValEl = $("result-value");
  resultValEl.classList.toggle("result-scroll-val", full[base].length > 72);
  if (base === "algebraic") setMathText(resultValEl, full[base]);
  else resultValEl.textContent = full[base];

  $("result-alternatives").replaceChildren();
  for (const [key, info] of Object.entries(bases)) {
    if (key !== base) {
      const dd = key === "algebraic" ? mathElement("dd", full[key]) : element("dd", full[key]);
      if (full[key].length > 72) dd.classList.add("result-scroll-val");
      $("result-alternatives").append(element("dt", info.label), dd);
    }
  }
  const verification = $("verification");
  verification.hidden = !result.verification;
  if (result.verification) {
    const proof = result.verification;
    verification.classList.toggle("failed", !proof.passed);
    setMathText(verification, (proof.passed ? "Mathematically verified · " : "Verification failed · ") + proof.label);
  }
  const metrics = result.metrics;
  $("metrics").replaceChildren(
    element("span", metrics.elapsed_ms.toFixed(3) + " ms"),
    element("span", metrics.result_bit_length + " bits"),
    element("span", "Hamming weight " + metrics.result_hamming_weight),
  );
}

/**
 * Submit the current operands and operation to `POST /api/calculate` and render result + trace.
 * Normalizes Unicode superscript polynomial inputs to plain ASCII `x^k` before API dispatch.
 *
 * @param {{reveal?: boolean}} [options] - When `reveal` is `true`, scrolls and focuses the result panel.
 */
async function calculate({ reveal = false } = {}) {
  clearCalculation();
  const request = revision;
  try {
    readOperand("a");
    if (!unary()) readOperand("b");
    $("calculate").disabled = true;
    showNotice("Calculating…");
    // Strip digit grouping, braces and prefixes so the server's strict parser gets bare digits.
    const apiA = operandForApi(operandInput("a").value, base);
    const apiB = unary() ? null : operandForApi(operandInput("b").value, base);
    const data = await api("calculate", {
      m: activeDegree(), operation: activeOperation(), input_base: base, output_base: base,
      a: apiA, b: apiB,
    });
    if (revision !== request) return;
    result = data;
    renderResult();
    traceView.show(data.trace, data.initial_reduction);
    if (reveal && $("page-tour").hidden && !$("result").closest("[hidden]")) {
      $("result-title").focus({ preventScroll: true });
      $("result").scrollIntoView({ block: "start" });
    }
  } catch (error) {
    if (revision !== request) return;
    const hasTrace = Boolean(error.payload?.trace);
    // Display the server's Table 4.7 B3 = 0 termination trace on zero-inverse HTTP 400 errors.
    traceView.show(error.payload?.trace);
    showError(error.message, {
      title: hasTrace ? "No multiplicative inverse" : "Calculation error",
      onViewTrace: hasTrace ? () => $("trace-panel").scrollIntoView({ behavior: "smooth", block: "start" }) : undefined,
    });
  } finally {
    $("calculate").disabled = false;
    if (revision === request) {
      showNotice();
      $("calculator-form").dispatchEvent(new Event("lab:calculation-result", { bubbles: true }));
    }
  }
}

/**
 * Copy text to the clipboard using `copyToClipboard` and display a `#feedback-popup` toast.
 * Falls back to `window.prompt` only if both Clipboard API and `execCommand` are blocked.
 *
 * @param {string} text - String to copy.
 * @param {string} feedback - Confirmation message displayed on success.
 * @param {HTMLElement} [notice=$("notice")] - Status element receiving confirmation text.
 */
async function copyText(text, feedback, notice = $("notice")) {
  const copied = await copyToClipboard(text);
  if (copied) {
    notice.textContent = feedback;
    showFeedbackPopup("Copied to clipboard", feedback);
  } else {
    window.prompt("Copy this value", text);
  }
}

/**
 * Determine the currently visible top-level workbench view (`calculator`, `lessons`, `visual`, `game`, `modulus`, `applications`).
 * @returns {string} Active view name.
 */
function activeViewName() {
  return document.querySelector("[data-lab-view]:not([hidden])")?.dataset.labView || "calculator";
}

/**
 * Build a shareable URL encoding the exact state of whichever of the 5 workbench tabs is currently active.
 *
 * - **`#calculator`:** Hex-compressed query params (`m`, `operation`, `base`, `poly_a`, optional `poly_b`).
 * - **`#lessons`:** Active `lesson` and `section` (`?lesson=1&section=1.2#lessons`).
 * - **`#modulus`:** Polynomial `mod` and `mod_base` (`hex`/`bin`/`poly`).
 * - **`#applications`:** Active `app` (`xts`, `ecc`, or `ghash`) plus sub-tab parameters (`t0`/`steps`, `curve`/`na`/`nb`, or `h`/`blocks`).
 *
 * @returns {{url: string, label: string}} Full shareable URL and toast context label.
 * @throws {Error} When required calculator operands cannot be parsed.
 */
function makeShareURL() {
  const view = activeViewName();
  const url = new URL(location.pathname, location.origin);
  url.hash = view;

  if (view === "calculator") {
    const a = readOperand("a");
    const b = unary() ? null : readOperand("b");
    let aHex = a.toString(16);
    let bHex = b === null ? null : b.toString(16);
    let label = "Calculator share link copied";
    if (bitLength(a) > TRACE_STEP_LIMIT_BITS || (b !== null && bitLength(b) > TRACE_STEP_LIMIT_BITS)) {
      // A multi-megabit operand would make an unusable URL; its reduced value gives the same result.
      if (!result) {
        throw new Error("These operands are very long. Press Calculate first, and the link will use their values reduced mod m(x), which give the same result.");
      }
      aHex = result.operands.a.hex;
      bHex = result.operands.b ? result.operands.b.hex : null;
      label = "Share link copied (long operands shared in reduced form)";
    }
    const query = { m: activeDegree(), operation: activeOperation(), base, poly_a: aHex };
    if (bHex !== null) query.poly_b = bHex;
    url.search = new URLSearchParams(query);
    return { url: url.href, label };
  }

  if (view === "lessons") {
    const state = lessonsController.getShareState();
    url.search = new URLSearchParams(state);
    return { url: url.href, label: "Lessons (Section " + state.section + ") share link copied" };
  }

  if (view === "visual") {
    const state = visualLabController.getShareState();
    url.search = new URLSearchParams(state);
    return { url: url.href, label: "Visual lab share link copied" };
  }

  const expState = explorationsController.getShareState(view);
  if (expState) {
    url.search = new URLSearchParams(expState.params);
    return { url: url.href, label: expState.label + " share link copied" };
  }

  return { url: url.href, label: "Workbench link copied" };
}

/**
 * Restore calculator state from URL query parameters when `#calculator` (or no hash) is loaded,
 * converting hex operands into `base`. Falls back to `configDefaults()` otherwise.
 *
 * @returns {boolean} `true` when calculator query parameters were present and restored.
 * @throws {Error} If calculator query parameters name an unsupported field, operation, base, or invalid hex.
 */
function readShareURL() {
  const hashView = window.location.hash.slice(1).split("/")[0] || "calculator";
  const query = new URLSearchParams(location.search);
  if (hashView !== "calculator" || !query.has("m")) {
    configDefaults();
    return false;
  }
  const degree = Number(query.get("m"));
  const operation = query.get("operation") || query.get("op");
  const notation = query.get("base");
  if (!fields.has(degree) || !operations.has(operation) || !Object.hasOwn(bases, notation)) throw new Error("This calculation link is invalid.");
  $("field").value = degree;
  selectOperation(operation);
  base = notation;
  for (const key of operands) {
    const hex = query.get("poly_" + key) ?? query.get(key);
    if (hex !== null) {
      operandInput(key).value = formatOperand(parseOperand(hex, "hex"), base, degree);
    }
  }
  return true;
}

/**
 * Apply the Project-3 clean empty initial state: primary field `GF(2^163)`, hex mode, multiply, blank operands.
 */
function configDefaults() {
  $("field").value = "163";
  base = "hex";
  selectOperation("multiply");
  operandInput("a").value = "";
  operandInput("b").value = "";
}

/**
 * Build a textbook preset quick-launch button (Chapter 4 `{57} × {83}` or Chapter 5 `{95}^-1`).
 *
 * @param {object} preset - Preset metadata from Slide 4 of `GET /api/tutorial`.
 * @returns {HTMLButtonElement} Configured preset button element.
 */
function presetButton(preset) {
  const inverse = preset.operation === "inverse";
  const button = element("button", "", "preset");
  button.append(
    mathElement("strong", inverse ? "Chapter 5 · AES inverse" : "Chapter 4 · GF(2^8)"),
    mathElement("small", inverse ? "{95}^-1 = {8A}" : "{57} × {83} = {C1}")
  );
  button.addEventListener("click", () => {
    savedPlaceholders.a = "";
    savedPlaceholders.b = "";
    $("field").value = preset.m;
    selectOperation(preset.operation);
    for (const key of operands) {
      if (preset[key]) {
        operandInput(key).value = formatOperand(parseOperand(preset[key], preset.input_base), base, preset.m);
      } else if (key !== "b" || !inverse) {
        operandInput(key).value = "";
      }
    }
    renderField();
    renderOperands();
    if ($("tutorial").open) $("tutorial").close();
    calculate({ reveal: true });
  });
  return button;
}

/**
 * Render the current slide inside the 4-slide Field Concepts `<dialog>` modal with `<sup>`/`<sub>`.
 */
function renderSlide() {
  const slide = slides[slideIndex];
  const list = element("ul");
  for (const point of slide.key_points) list.append(mathElement("li", point));
  const title = mathElement("h2", slide.title);
  title.id = "slide-title";
  $("tutorial-slide").replaceChildren(title, mathElement("p", slide.body), list,
    ...(slide.presets || []).map(presetButton));
  $("slide-count").textContent = (slideIndex + 1) + " / " + slides.length;
  $("slide-prev").disabled = slideIndex === 0;
  $("slide-next").textContent = slideIndex === slides.length - 1 ? "Done" : "Next";
}

/**
 * Populate operand inputs from the selected batch-upload pair, converting to the active notation.
 *
 * @param {number} index - Zero-based index into `uploadPairs`.
 */
function loadPair(index) {
  savedPlaceholders.a = "";
  savedPlaceholders.b = "";
  const pair = uploadPairs[index];
  clearCalculation();
  for (const key of operands) {
    const pairBase = pair.base === "bin" ? "binary" : pair.base;
    if (pair[key]) {
      operandInput(key).value = formatOperand(parseOperand(pair[key], pairBase), base, activeDegree());
    } else if (key !== "b" || !unary()) {
      operandInput(key).value = "";
    }
  }
  renderOperands();
}

// --- Event wiring ------------------------------------------------------------
$("calculator-form").addEventListener("submit", event => { event.preventDefault(); calculate({ reveal: true }); });
$("field").addEventListener("change", () => {
  savedPlaceholders.a = "";
  savedPlaceholders.b = "";
  clearCalculation();
  renderField();
  renderOperands();
});
for (const input of document.querySelectorAll("input[name=operation]")) {
  input.addEventListener("input", () => {
    clearCalculation();
    renderOperands();
    operationsIndicator.update();
  });
}
let renderTimer = 0;
for (const [key, input] of [["a", $("poly-a")], ["b", $("poly-b")]]) {
  input.addEventListener("input", () => {
    if (input.value.trim()) savedPlaceholders[key] = "";
    applyInputFormatting(input, base);
    clearCalculation();
    autosize(input);
    // Long pastes re-parse after a short pause instead of on every keystroke.
    clearTimeout(renderTimer);
    if (input.value.length > 20000) renderTimer = setTimeout(renderOperands, 180);
    else renderOperands();
  });
  // Enter calculates (like a normal form field); Shift+Enter inserts a line break.
  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      $("calculator-form").requestSubmit();
    }
  });
}
const resizeOperandBoxes = () => operands.forEach(key => autosize(operandInput(key)));
window.addEventListener("resize", resizeOperandBoxes);
window.addEventListener("hashchange", () => requestAnimationFrame(resizeOperandBoxes));
for (const button of document.querySelectorAll("[data-base]")) {
  button.addEventListener("click", () => changeNotation(button.dataset.base));
}
$("share").addEventListener("click", () => {
  try {
    const { url, label } = makeShareURL();
    copyText(url, label);
  } catch (error) { showError(error.message, { title: "Share link error" }); }
});
$("copy-result").addEventListener("click", () => copyText(display(result.result, base), "Result copied to clipboard", $("result-notice")));
$("back-to-inputs").addEventListener("click", () => {
  for (const key of operands) {
    if (key === "b" && unary()) continue;
    const raw = operandInput(key).value.trim();
    if (raw) savedPlaceholders[key] = raw;
    operandInput(key).value = "";
  }
  clearCalculation();
  renderOperands();
  operandInput("a").focus();
});
$("export").addEventListener("click", async () => {
  const format = $("export-format").value;
  const filename = "gf2m-calculation." + format;
  try {
    const blob = await api("export-calculation", { calculation: result, format, download: true }, true);
    const url = URL.createObjectURL(blob);
    const link = element("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showFeedbackPopup("Exported successfully", "Downloaded " + filename);
  } catch (error) { showError(error.message, { title: "Export error" }); }
});
$("random").addEventListener("click", async () => {
  const savedRevision = revision;
  try {
    const pair = await api("random-polynomials", { m: activeDegree(), density: $("density").value });
    if (savedRevision !== revision) return;
    savedPlaceholders.a = "";
    savedPlaceholders.b = "";
    clearCalculation();
    for (const key of operands) {
      operandInput(key).value = formatOperand(BigInt("0x" + pair[key].hex), base, activeDegree());
    }
    renderOperands();
    showNotice("Random operands generated.");
  } catch (error) { showError(error.message, { title: "Random operand error" }); }
});

const SAMPLE_TXT_CONTENT = [
  "# Comment lines start with #",
  "A: 57",
  "B: 83",
  "---",
  "# B is optional for Reduce (mod) or Inverse",
  "A: 95",
  "",
].join("\n");

const SAMPLE_JSON_CONTENT = JSON.stringify({
  pairs: [
    { a: "57", b: "83", base: "hex" },
    { a: "10010101", base: "bin" },
  ],
}, null, 2) + "\n";

/**
 * Trigger a browser download for a generated sample `.txt` or `.json` starter file.
 *
 * @param {string} filename - Suggested download filename.
 * @param {string} content - UTF-8 file text.
 * @param {string} mimeType - MIME type for the Blob.
 */
function downloadSampleFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = element("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showFeedbackPopup("Sample downloaded", "Saved " + filename, "info");
}

/**
 * Validate, read, and parse an uploaded `.txt` or `.json` operand file via `POST /api/parse-polynomials`.
 *
 * @param {File | undefined} file - User-selected or dropped file.
 */
async function handleUploadFile(file) {
  if (!file) return;
  const lowerName = (file.name || "").toLowerCase();
  if (!lowerName.endsWith(".txt") && !lowerName.endsWith(".json")) {
    if ($("upload-modal")?.open) $("upload-modal").close();
    showError("Unsupported file format. Choose a .txt or .json operand file.", { title: "Unsupported file format" });
    return;
  }
  try {
    const parsed = await api("parse-polynomials", {
      content: await file.text(), filename: file.name, default_base: base === "binary" ? "binary" : base,
    });
    uploadPairs = parsed.pairs;
    $("pairs").replaceChildren(...uploadPairs.map((pair, index) => {
      const shorten = value => value.length > 12 ? value.slice(0, 12) + "…" : value;
      const a = "A=" + shorten(pair.a);
      const b = pair.b ? ", B=" + shorten(pair.b) : "";
      const notation = pair.base === "bin" ? "binary" : pair.base;
      const option = element("option", "Pair " + (index + 1) + " · " + a + b + " (" + notation + ")");
      option.value = index;
      return option;
    }));
    $("batch").hidden = false;
    loadPair(0);
    if ($("upload-modal")?.open) $("upload-modal").close();
    const pairLabel = parsed.count === 1 ? " pair" : " pairs";
    showNotice(parsed.count + pairLabel + " loaded.");
    showFeedbackPopup("File uploaded", "Loaded " + parsed.count + " operand" + pairLabel + " from " + file.name);
  } catch (error) {
    if ($("upload-modal")?.open) $("upload-modal").close();
    showError(error.message, { title: "File upload error" });
  } finally {
    $("file").value = "";
  }
}

$("upload").addEventListener("click", () => {
  const modal = $("upload-modal");
  if (modal && !modal.open) modal.showModal();
});
$("upload-modal-close")?.addEventListener("click", () => $("upload-modal").close());
$("upload-modal")?.addEventListener("click", event => {
  if (event.target === $("upload-modal")) $("upload-modal").close();
});
$("upload-dropzone")?.addEventListener("click", () => {
  $("file").click();
});
$("upload-dropzone")?.addEventListener("keydown", event => {
  if (event.target !== $("upload-dropzone")) return;
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    $("file").click();
  }
});
$("upload-dropzone")?.addEventListener("dragenter", event => {
  event.preventDefault();
  $("upload-dropzone").classList.add("is-dragover");
});
$("upload-dropzone")?.addEventListener("dragover", event => {
  event.preventDefault();
  $("upload-dropzone").classList.add("is-dragover");
});
$("upload-dropzone")?.addEventListener("dragleave", event => {
  if (!$("upload-dropzone").contains(event.relatedTarget)) {
    $("upload-dropzone").classList.remove("is-dragover");
  }
});
$("upload-dropzone")?.addEventListener("drop", event => {
  event.preventDefault();
  $("upload-dropzone").classList.remove("is-dragover");
  handleUploadFile(event.dataTransfer?.files?.[0]);
});
$("download-sample-txt")?.addEventListener("click", () => downloadSampleFile("gf2m-sample.txt", SAMPLE_TXT_CONTENT, "text/plain"));
$("download-sample-json")?.addEventListener("click", () => downloadSampleFile("gf2m-sample.json", SAMPLE_JSON_CONTENT, "application/json"));
$("file").addEventListener("change", () => handleUploadFile($("file").files[0]));
$("pairs").addEventListener("change", () => {
  try { loadPair(Number($("pairs").value)); }
  catch (error) { showError(error.message, { title: "File pair error" }); }
});

const lessonsController = setupLessons();
const visualLabController = setupVisualLab();
const gameController = setupGame();
const explorationsController = setupExplorations(api, {
  startTour: setupPageTour(),
  currentField: () => fields.get(activeDegree()),
  onLessonRoute: slug => lessonsController.selectLessonById(slug),
  onViewChange: viewName => {
    visualLabController.onViewChange(viewName);
    gameController.onViewChange(viewName);
  },
  onError: (msg, title = "Exploration error") => showError(msg, { title }),
});

/** Shorten a long hex value for the assistant's context ("1A2B…9F"). */
const shortHex = text => (text.length > 60 ? text.slice(0, 28) + "…" + text.slice(-12) : text).toUpperCase();

/**
 * Fill the Calculator from an assistant action and run it, keeping the user's notation.
 * @param {{m: number, operation: string, a: string, b?: string, base?: string}} params
 */
async function runCalculationFromGuide(params) {
  if (activeViewName() !== "calculator") {
    // Wait for the view switch so its scroll-to-top doesn't undo the scroll to the result.
    await new Promise(resolve => {
      window.addEventListener("hashchange", resolve, { once: true });
      location.hash = "calculator";
    });
  }
  const source = params.base === "bin" ? "binary" : (params.base || "hex");
  $("field").value = String(params.m);
  selectOperation(params.operation);
  operandInput("a").value = formatOperand(parseOperand(params.a, source), base, params.m);
  if (params.b != null) operandInput("b").value = formatOperand(parseOperand(params.b, source), base, params.m);
  renderField();
  renderOperands();
  await calculate({ reveal: true });
}

const guide = setupAssistant({
  api,
  getContext: step => ({
    view: activeViewName(),
    lesson: activeViewName() === "lessons" ? lessonsController.guideContext(step) : undefined,
    m: activeDegree(),
    base,
    operation: activeOperation(),
    last: result ? {
      operation: result.operation,
      m: result.field.m,
      a: shortHex(result.operands.a.hex),
      b: result.operands.b ? shortHex(result.operands.b.hex) : null,
      result: shortHex(result.result.hex),
      verified: result.verification ? result.verification.passed : null,
      reduced_inputs: Boolean(result.initial_reduction),
    } : undefined,
  }),
  runCalculation: runCalculationFromGuide,
});
$("home-guide").addEventListener("click", () => guide.open());
$("home-tour").addEventListener("click", () => $("tutorial-open").click());
$("home-share")?.addEventListener("click", () => $("share").click());

$("concepts-open").addEventListener("click", () => {
  if (slides.length) {
    slideIndex = 0;
    renderSlide();
    $("tutorial").showModal();
  }
});
$("tutorial-close").addEventListener("click", () => $("tutorial").close());
$("slide-prev").addEventListener("click", () => { slideIndex -= 1; renderSlide(); });
$("slide-next").addEventListener("click", () => {
  if (slideIndex === slides.length - 1) $("tutorial").close();
  else { slideIndex += 1; renderSlide(); }
});

/**
 * Bootstrap the workbench by loading the field catalog and tutorial slides in parallel,
 * restoring URL state (or defaults), syncing gliding indicators, and running the initial calculation.
 */
async function init() {
  try {
    const [catalog, tutorial] = await Promise.all([api("fields"), api("tutorial")]);
    for (const field of catalog.fields) {
      fields.set(field.m, field);
      // e.g. "GF(2⁸) · 8 bits (AES)" so the menu says which field is which.
      const tag = field.m === 8 ? " (AES)" : field.m === 163 ? " (default)" : field.category === "nist" ? " (NIST)" : "";
      const option = element("option", "GF(2" + toSuperscriptDigits(field.m) + ") · " + field.m + " bits" + tag);
      option.value = field.m;
      $("field").append(option);
    }
    slides = tutorial.slides;
    $("presets").replaceChildren(...slides.flatMap(slide => slide.presets || []).map(presetButton));
    let invalidLink;
    let restoredCalc = false;
    try { restoredCalc = Boolean(readShareURL()); }
    catch (error) { configDefaults(); invalidLink = error.message; }
    renderField();
    renderNotation();
    renderOperands();
    operationsIndicator.update();

    // Restore shared URL state for non-calculator views (#lessons, #visual, #modulus, #applications).
    const urlParams = new URLSearchParams(location.search);
    const initialView = activeViewName();
    if (initialView === "lessons") {
      lessonsController.restoreShareState(urlParams);
    } else if (initialView === "visual") {
      visualLabController.restoreShareState(urlParams);
    } else if (initialView !== "calculator") {
      explorationsController.restoreFromURL(initialView, urlParams);
    }

    if (invalidLink) showError(invalidLink, { title: "Invalid calculation link" });
    else if (restoredCalc) await calculate();
  } catch (error) { showError(error.message, { title: "Initialization error" }); }
}

init();
