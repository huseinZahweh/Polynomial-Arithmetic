/**
 * @fileoverview Hash-based view routing and controllers for the exploration & real-world
 * application labs (`#modulus`, `#applications`), upgraded with gliding tab
 * indicators, true `<sup>` polynomial input overlays, auto-uppercase Hex formatting,
 * JSON Export/Import, GHASH key save/share, Full-Value Inspector popups on 163-bit ECC
 * coordinates, legacy `#aes` redirect, and top-center error alerts.
 *
 * Original Author: Ali Zahreddine - Milestone 4, Integration & Refinements (Waves 1-4).
 *
 * Connects the frontend exploration views to `/api/explorations/*`:
 *   - `#modulus`:      Binary polynomial irreducibility checker & factor witnesses (Stallings Ch. 4
 *                      plus Berlekamp square-free splitting extension).
 *   - `#applications`: Four gliding sub-tabs:
 *                      (1) XTS-AES GF(2^128) Tweak Multiplier (Stallings Ch. 6 / IEEE 1619-2007)
 *                      (2) Polynomial / Binary ECC E_{2^m}(a,b) Explorer (Teaching GF(2^4) & NIST B-163, Stallings Ch. 10)
 *                      (3) GCM / GHASH GF(2^128) Authenticator (Stallings Ch. 12 / NIST SP 800-38D)
 *                      (4) AES S-Box GF(2^8) Byte Substitution (Stallings Ch. 5 / FIPS 197)
 */

import {
  applyInputFormatting,
  attachPolyInputOverlay,
  attachSlidingIndicator,
  cleanDigits,
  copyToClipboard,
  element,
  mathElement,
  normalizeAlgebraicInput,
  parseOperand,
  polynomial,
  setMathText,
  showErrorPopup,
  showFeedbackPopup,
  showInspectorPopup,
} from "./notation.js";
import { createTraceView, table } from "./traces.js";

/** @param {string} id @returns {HTMLElement} */
const $ = id => document.getElementById(id);
/** @param {{hex: string}} value @returns {string} */
const hex = value => value.hex.toUpperCase();

const DEFAULT_XTS_TWEAK = "50000000000000000000000000000001";
const DEFAULT_GHASH_H = "66E94BD4EF8A2C3B884CFA59CA342B2E";
const DEFAULT_GHASH_BLOCKS = [
  "0388DACE60B6A392F328C2B971B2FE78",
  "D9313225F88406E5A55909C5AFF5269A",
  "00000000000000000000000000000080",
];

/**
 * Generate one cryptographically random 128-bit uppercase hex block (32 hex digits).
 * @returns {string} 32-character uppercase hex string.
 */
function random128BitHex() {
  const bytes = new Uint8Array(16);
  if (window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

/**
 * Render an inspectable 128-bit hexadecimal value button that opens `#inspector-popup`
 * with full Hexadecimal, Binary, and Polynomial (`<sup>`) views plus Copy buttons.
 *
 * @param {string} hexStr - 32-char uppercase hexadecimal value.
 * @param {string} title - Modal heading title.
 * @param {string} subtitle - Modal subtitle context.
 * @param {boolean} [compact=false] - Compact middle-ellipsis display inside dense table cells.
 * @param {string} [extraClass=""] - Optional extra CSS class names.
 * @returns {HTMLButtonElement} Clickable inspector button.
 */
function makeGhashInspectButton(hexStr, title, subtitle, compact = false, extraClass = "") {
  const upper = hexStr.toUpperCase();
  const display = compact && upper.length > 20 ? upper.slice(0, 10) + "…" + upper.slice(-8) : upper;
  const btn = element("button", display, ("trace-inspectable " + extraClass).trim());
  btn.type = "button";
  btn.title = "Click to view full value";
  btn.dataset.fullValue = upper;
  btn.setAttribute("aria-label", "Click to view full value of " + title);
  const cue = element("span", "⤢", "inspect-cue");
  cue.setAttribute("aria-hidden", "true");
  btn.append(cue);
  btn.addEventListener("click", () => {
    showInspectorPopup({
      title,
      valueBigInt: BigInt("0x" + upper),
      mDegree: 128,
      subtitle,
    });
  });
  return btn;
}

/**
 * Show or clear an optional status message element.
 * @param {string} id - Target DOM element id.
 * @param {string} [text=""] - Message text; empty string hides the element.
 */
function message(id, text = "") {
  const node = $(id);
  if (!node) return;
  setMathText(node, text);
  node.hidden = !text;
}

/**
 * Render a pass/fail status banner inside an exploration result panel with true `<sup>`/`<sub>`.
 * @param {string} id - Target status banner id.
 * @param {string} text - Banner message text.
 * @param {boolean} passed - Highlights red (`.failed`) when `false`.
 */
function status(id, text, passed) {
  setMathText($(id), text);
  $(id).classList.toggle("failed", !passed);
}

/**
 * Bind an exploration form with in-flight locking, error alert routing, and `lab:calculation-result` dispatch.
 *
 * @param {string} formId - Form element id.
 * @param {string[]} results - Result section ids revealed on success and hidden on failure.
 * @param {() => Promise<void>} calculate - Async handler calling the API and populating the DOM.
 * @param {(msg: string, title?: string) => void} reportError - Error alert callback.
 * @param {string} errorTitle - Alert heading shown when `calculate` throws.
 * @returns {() => void} Helper triggering programmatic form submission.
 */
function bindExperiment(formId, results, calculate, reportError, errorTitle) {
  const form = $(formId);
  const fields = [...form.querySelectorAll("input:not([type=file]), textarea")];
  function check(field) {
    let feedback = $(field.id + "-feedback");
    if (!feedback) {
      feedback = element("small");
      feedback.id = field.id + "-feedback";
      feedback.setAttribute("aria-live", "polite");
      field.closest("label").append(feedback);
      field.setAttribute("aria-describedby", [field.getAttribute("aria-describedby"), feedback.id].filter(Boolean).join(" "));
    }
    try {
      if (!field.validity.valid) throw new Error(field.validationMessage);
      validateExperimentField(field);
      feedback.textContent = "";
    } catch (error) {
      feedback.textContent = error.message;
    }
    feedback.hidden = !feedback.textContent;
    field.setAttribute("aria-invalid", String(!feedback.hidden));
    return feedback.hidden;
  }
  for (const field of fields) {
    field.addEventListener("input", () => check(field));
    field.addEventListener("invalid", () => check(field));
  }
  form.addEventListener("change", event => {
    if (event.target.matches("select")) fields.filter(field => field.value).forEach(check);
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (form.getAttribute("aria-busy") === "true") return;
    const invalid = fields.filter(field => !check(field));
    if (invalid.length) {
      results.forEach(id => { $(id).hidden = true; });
      invalid[0].focus();
      return;
    }
    const controls = Array.from(form.elements).filter(control => !control.disabled);
    form.setAttribute("aria-busy", "true");
    controls.forEach(control => { control.disabled = true; });
    try {
      await calculate();
      results.forEach(id => { $(id).hidden = false; });
    } catch (error) {
      results.forEach(id => { $(id).hidden = true; });
      reportError(error.message, errorTitle);
    } finally {
      controls.forEach(control => { control.disabled = false; });
      form.removeAttribute("aria-busy");
      form.dispatchEvent(new Event("lab:calculation-result", { bubbles: true }));
    }
  });
  return () => form.requestSubmit();
}

/**
 * Convert a field's text when its "Input notation" select changes, the way the Calculator
 * converts between Hex, Binary and Polynomial: the value is parsed in the previous notation
 * and rewritten in the new one. Empty text, or text that is not valid in the previous
 * notation, is left as typed so its own error stays visible.
 *
 * The listener sits on the select itself, so it runs before `bindExperiment` re-validates
 * the form (that listener is on the form and fires while the event bubbles).
 *
 * @param {HTMLInputElement} input - Field holding the value.
 * @param {HTMLSelectElement} select - Its notation select (`"hex"`, `"binary"` or `"algebraic"`).
 * @param {(value: bigint, base: string) => string} format - Writes a value in a notation.
 * @returns {{sync: () => void}} Call `sync()` after setting the select from code.
 */
function convertOnNotationChange(input, select, format) {
  let previous = select.value;
  const remember = () => { previous = select.value; };
  select.addEventListener("focus", remember);
  select.addEventListener("pointerdown", remember);
  select.addEventListener("change", () => {
    const next = select.value;
    if (next !== previous && input.value.trim()) {
      try {
        input.value = format(parseOperand(input.value, previous), next);
      } catch {
        // Not valid in the old notation: keep the text so the user sees what to fix.
      }
    }
    previous = next;
  });
  return { sync: remember };
}

/**
 * After a Random button fills inputs: re-run each field's formatting and validation (so old
 * error text clears) and hide results that belong to the previous inputs. Nothing is
 * calculated until the user clicks the form's action button.
 *
 * @param {string[]} resultIds - Result sections to hide.
 * @param {...HTMLElement} fields - Inputs whose value was just replaced.
 */
function inputsReplaced(resultIds, ...fields) {
  fields.forEach(field => field.dispatchEvent(new Event("input", { bubbles: true })));
  resultIds.forEach(id => { $(id).hidden = true; });
}

/**
 * Format a hexadecimal coordinate compactly when `m > 8` and attach a Full-Value Inspector
 * Popup click handler so students can inspect the full 163-bit Hex, Binary, and Polynomial value.
 *
 * @param {string} hexStr - Full uppercase hex string.
 * @param {number} mDeg - Field degree `m`.
 * @param {string} label - Descriptive label for the inspector modal title.
 * @returns {HTMLElement} Styled coordinate span element.
 */
function makeEccCoordSpan(hexStr, mDeg, label) {
  const upper = hexStr.toUpperCase();
  if (mDeg <= 8 || upper.length <= 20) {
    return element("code", "{" + upper + "}", "ecc-coord-val");
  }
  const compact = upper.slice(0, 10) + "…" + upper.slice(-8);
  const btn = element("button", "{" + compact + "}", "ecc-coord-val trace-inspectable");
  btn.type = "button";
  btn.title = "Click to view full value";
  btn.dataset.fullValue = upper;
  btn.setAttribute("aria-label", "Click to view full value of " + label);
  const cue = element("span", "⤢", "inspect-cue");
  cue.setAttribute("aria-hidden", "true");
  btn.append(cue);
  btn.addEventListener("click", () => {
    showInspectorPopup({
      title: label,
      valueBigInt: BigInt("0x" + upper),
      mDegree: mDeg,
      subtitle: "GF(2^" + mDeg + ") curve coordinate",
    });
  });
  return btn;
}

/**
 * Render an elliptic curve point `(x, y)` (or point at infinity `O`) with click-to-inspect coordinates.
 *
 * @param {{is_infinity: boolean, x: {hex: string} | null, y: {hex: string} | null}} pt - Point payload from `/api/explorations/binary-ecc`.
 * @param {number} mDeg - Field degree `m`.
 * @param {string} label - Point name (e.g. `"G"`, `"2G"`, `"3G"`).
 * @returns {HTMLElement} Inline point element.
 */
function renderPointDisplay(pt, mDeg, label) {
  const wrap = element("div", undefined, "ecc-point-display");
  if (!pt || pt.is_infinity || !pt.x || !pt.y) {
    wrap.append(element("code", "O (Point at infinity)", "ecc-coord-val"));
    return wrap;
  }
  const xRow = element("div", undefined, "ecc-coord-row");
  xRow.append(element("span", "x =", "ecc-coord-axis"), makeEccCoordSpan(pt.x.hex, mDeg, label + " · x-coordinate"));
  const yRow = element("div", undefined, "ecc-coord-row");
  yRow.append(element("span", "y =", "ecc-coord-axis"), makeEccCoordSpan(pt.y.hex, mDeg, label + " · y-coordinate"));
  wrap.append(xRow, yRow);
  return wrap;
}

/**
 * Bind top-level hash navigation (`#calculator`, `#lessons`, `#lessons/<id>`, `#visual`,
 * `#modulus`, `#applications`, plus legacy `#aes` redirect) and attach the
 * gliding active tab pill to `.lab-nav`.
 *
 * @param {(view: HTMLElement) => void} startTour - Show the tour button hint after rendering the selected page.
 * @param {(lessonSlug?: string) => void} [onLessonRoute] - Callback invoked on `#lessons`.
 * @param {(forcedSubTab?: string) => void} [onApplicationsRoute] - Callback invoked on `#applications`.
 * @param {(viewName: string) => void} [onViewChange] - Callback invoked on every view change.
 */
function setupNavigation(startTour, onLessonRoute, onApplicationsRoute, onViewChange) {
  // Start each page at the top, including a restored history entry.
  window.history.scrollRestoration = "manual";
  const nav = document.querySelector(".lab-nav");
  const tabs = Array.from(document.querySelectorAll("[data-lab-tab]"));
  const views = Array.from(document.querySelectorAll("[data-lab-view]"));
  const navIndicator = attachSlidingIndicator(nav, '[aria-current="page"]');

  function selectView(focus) {
    const rawHash = window.location.hash.slice(1);
    const [rawRequested, subroute] = rawHash.split("/");
    let requested = rawRequested || (new URLSearchParams(location.search).has("m") ? "calculator" : "home");
    let forcedAppTab;
    // Redirect legacy #aes links directly to #applications with the AES S-Box sub-tab active.
    if (requested === "aes") {
      requested = "applications";
      forcedAppTab = "aes";
      window.history.replaceState(null, "", location.pathname + location.search + "#applications");
    }
    const selected = views.find(view => view.dataset.labView === requested) || views[0];
    const activeViewName = selected.dataset.labView;
    for (const view of views) view.hidden = view !== selected;
    for (const tab of tabs) {
      if (tab.dataset.labTab === activeViewName) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    }
    navIndicator.update();
    // On narrow screens the section rail scrolls sideways: keep the active tab visible.
    const activeTab = tabs.find(tab => tab.dataset.labTab === activeViewName);
    if (activeTab && nav.scrollWidth > nav.clientWidth) {
      nav.scrollTo({ left: activeTab.offsetLeft - (nav.clientWidth - activeTab.offsetWidth) / 2, behavior: "auto" });
    }
    if (typeof onViewChange === "function") {
      onViewChange(activeViewName);
    }
    if (activeViewName === "lessons" && typeof onLessonRoute === "function") {
      onLessonRoute(subroute);
    }
    if (activeViewName === "applications" && typeof onApplicationsRoute === "function") {
      onApplicationsRoute(forcedAppTab);
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (focus) selected.querySelector("h1")?.focus({ preventScroll: true });
    startTour(selected);
  }
  // Following the current tab again doesn't fire hashchange.
  nav.addEventListener("click", event => {
    const tab = event.target.closest("[data-lab-tab]");
    if (tab?.hash === location.hash && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      selectView(true);
    }
  });
  window.addEventListener("hashchange", () => selectView(true));
  window.addEventListener("pageshow", event => {
    if (event.persisted) selectView(false);
  });
  selectView(false);
}

/**
 * Configure the Modulus explorer (`#modulus`) irreducibility test, true `<sup>` polynomial
 * overlay, auto-uppercase hex formatting, factor-witness display, and plain-English GCD explanation.
 *
 * @param {(path: string, data?: object) => Promise<any>} api - Shared JSON API client.
 * @param {() => object | undefined} currentField - Accessor returning the calculator's active field info.
 * @param {(msg: string, title?: string) => void} reportError - Error alert reporter.
 */
function setupModulus(api, currentField, reportError) {
  const modInput = $("custom-modulus");
  const modBase = $("modulus-base");
  const modOverlay = attachPolyInputOverlay(modInput, () => modBase.value === "algebraic");
  applyInputFormatting(modInput, modBase.value);
  modOverlay.sync();

  modInput.addEventListener("input", () => {
    applyInputFormatting(modInput, modBase.value);
    modOverlay.sync();
  });
  // Switching notation converts a valid value (e.g. hex 16D41 → x^16 + x^14 + ...) instead of flagging it.
  const modNotation = convertOnNotationChange(modInput, modBase, (value, base) =>
    base === "algebraic" ? polynomial(value) : base === "binary" ? value.toString(2) : value.toString(16).toUpperCase());
  modBase.addEventListener("change", () => {
    applyInputFormatting(modInput, modBase.value);
    modOverlay.sync();
  });

  const test = bindExperiment("modulus-form", ["modulus-result"], async () => {
    const baseVal = modBase.value;
    const rawPoly = modInput.value;
    const apiPoly = baseVal === "algebraic" ? normalizeAlgebraicInput(rawPoly) : rawPoly;
    const data = await api("explorations/modulus", {
      polynomial: apiPoly, input_base: baseVal,
    });
    status("modulus-status", (data.irreducible ? "Irreducible" : "Reducible") + " · degree " + data.degree, data.irreducible);
    $("modulus-conclusion").textContent = data.irreducible
      ? "Every GCD check equals 1, so the polynomial has no factor of degree up to half its own degree. It is irreducible and defines a field."
      : "It factors into two smaller nonzero polynomials, so it cannot define a field: modulo this polynomial, their product would be 0.";
    $("modulus-witness").replaceChildren();
    if (data.witness) {
      const witness = data.witness;
      const box = element("div", undefined, "witness");
      box.append(
        element("h3", "Two nonzero factors"),
        mathElement("code", "(" + witness.a.poly + ") × (" + witness.b.poly + ") = " + witness.product.poly),
        element("p", "In hex: " + hex(witness.a) + " × " + hex(witness.b) + " leaves remainder " + hex(witness.remainder) + " modulo the polynomial."),
      );
      if (data.split_with_berlekamp) {
        box.append(element("p", "The first GCD that was not 1 was the whole polynomial (all of its factors have the same degree), so Berlekamp's method split it into smaller factors."));
      }
      $("modulus-witness").append(box);
    }
    const explanation = mathElement(
      "p",
      "Each row computes gcd(f(x), x^(2^i) + x) to test whether f(x) has an irreducible factor of degree i. If every row up to floor(deg(f)/2) equals 1, f(x) has no nontrivial factors, so it is irreducible.",
      "meta modulus-gcd-explain",
    );
    $("modulus-checks").replaceChildren(
      explanation,
      table("GCD checkpoints", ["i", "x^(2^i) mod f (hex)", "gcd(f, x^(2^i) + x) (hex)"],
        data.checks.map(row => [row.i, row.power_remainder_hex, row.gcd_hex]),
        (row, col) => col === 2 && data.checks[row].gcd_hex !== "1"),
    );
  }, reportError, "Modulus explorer error");

  function fill(text, notation) {
    modBase.value = notation;
    modNotation.sync();
    modInput.classList.remove("is-algebraic-input");
    modInput.value = notation === "algebraic" ? normalizeAlgebraicInput(text) : text.toUpperCase();
    modOverlay.sync();
  }
  function load(text, notation) {
    fill(text, notation);
    test();
  }
  // Random only fills the input; the user clicks "Check irreducibility".
  $("modulus-random").addEventListener("click", () => {
    const targetDeg = Math.min(Math.max(currentField()?.m || 8, 2), 16);
    let val = (1n << BigInt(targetDeg)) | 1n;
    const rand = new Uint16Array(1);
    if (window.crypto?.getRandomValues) window.crypto.getRandomValues(rand);
    else rand[0] = Math.floor(Math.random() * 65536);
    val |= (BigInt(rand[0]) & ((1n << BigInt(targetDeg)) - 2n));
    const notation = modBase.value;
    const formatted = notation === "algebraic"
      ? polynomial(val)
      : notation === "binary"
        ? val.toString(2)
        : val.toString(16).toUpperCase();
    fill(formatted, notation);
    inputsReplaced(["modulus-result"], modInput);
  });
  $("modulus-example").addEventListener("click", () => load("x^8 + 1", "algebraic"));
  $("modulus-current").addEventListener("click", () => {
    const field = currentField();
    if (field) load(field.reduction_poly_hex.toUpperCase(), "hex");
    else reportError("The calculator field is still loading.", "Modulus explorer");
  });

  return {
    /**
     * Serialize current Modulus explorer inputs for a shareable URL.
     * @returns {{mod: string, mod_base: string}} Encoded modulus text and short base key.
     */
    getShareState() {
      const b = modBase.value;
      validateExperimentField(modInput);
      const shortBase = b === "algebraic" ? "poly" : b === "binary" ? "bin" : "hex";
      const raw = modInput.value.trim();
      const mod = b === "algebraic" ? normalizeAlgebraicInput(raw) : raw.toUpperCase();
      return { mod, mod_base: shortBase };
    },
    /**
     * Restore a shared `#modulus` URL (`?mod=...&mod_base=...#modulus`) and run the test.
     * @param {URLSearchParams} params - Parsed URL query parameters.
     * @returns {boolean} True when a shared modulus state was restored.
     */
    restoreShareState(params) {
      const mod = params.get("mod");
      if (!mod) return false;
      const rawBase = (params.get("mod_base") || "poly").toLowerCase();
      if (!["poly", "algebraic", "hex", "bin", "binary"].includes(rawBase)) {
        reportError("Choose polynomial, hexadecimal, or binary notation for the modulus.", "Invalid shared input");
        return false;
      }
      const notation = rawBase === "hex" ? "hex" : (rawBase === "bin" || rawBase === "binary") ? "binary" : "algebraic";
      load(mod, notation);
      return true;
    },
  };
}

/**
 * Trigger a browser download for a generated text/JSON/Markdown file and show a confirmation toast.
 *
 * @param {string} filename - Suggested download filename (e.g. `"gf2m-xts-aes.md"`).
 * @param {string} content - UTF-8 file text.
 * @param {string} mimeType - MIME type for the Blob.
 * @param {string} [toastTitle] - Confirmation toast heading.
 * @param {string} [toastDetail] - Toast detail line.
 * @param {"success" | "info" | "warning"} [variant="success"] - Toast accent variant.
 */
function downloadTextFile(filename, content, mimeType, toastTitle = "Exported successfully", toastDetail = "Downloaded " + filename, variant = "success") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = element("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showFeedbackPopup(toastTitle, toastDetail, variant);
}

/**
 * Trigger a browser download of a formatted JSON object and show a confirmation toast.
 *
 * @param {string} filename - Suggested download filename (e.g. `"gf2m-xts-aes.json"`).
 * @param {object} payload - Serializable JSON object.
 * @param {string} [detail="Downloaded " + filename] - Toast detail line.
 */
function downloadJsonFile(filename, payload, detail = "Downloaded " + filename) {
  downloadTextFile(
    filename,
    JSON.stringify(payload, null, 2) + "\n",
    "application/json",
    "Exported successfully",
    detail,
  );
}

/**
 * Validate and normalize a 128-bit hexadecimal value to 32 uppercase hex digits.
 *
 * @param {string} raw - Raw hex string (optional `0x` or `{...}` wrappers allowed).
 * @param {string} label - Field label used in validation errors.
 * @returns {string} 32-character uppercase hex string.
 * @throws {Error} When blank or not valid 1..32 hex digits.
 */
function normalize128BitHex(raw, label) {
  if (typeof raw !== "string") throw new Error(label + " must be a hexadecimal string.");
  let clean = raw.trim();
  if (clean.startsWith("{") && clean.endsWith("}")) clean = clean.slice(1, -1).trim();
  clean = clean.replace(/^0x/i, "").replace(/\s+/g, "");
  if (!clean) throw new Error("Enter " + label + " first.");
  if (!/^[0-9a-fA-F]{1,32}$/.test(clean)) {
    throw new Error(label + " must be 1 to 32 hexadecimal digits (0-9, A-F).");
  }
  return clean.toUpperCase().padStart(32, "0");
}

function normalizeByte(raw, base) {
  if (!["binary", "hex"].includes(base)) throw new Error("Choose hexadecimal or binary notation for the AES byte.");
  if (typeof raw !== "string") throw new Error("Enter the AES byte as a string of digits.");
  const digits = cleanDigits(raw, base);
  if (!(base === "binary" ? /^[01]{1,8}$/ : /^[0-9a-f]{1,2}$/i).test(digits)) {
    throw new Error(base === "binary" ? "Enter 1 to 8 binary digits." : "Enter 1 to 2 hexadecimal digits (00 to FF).");
  }
  return digits.toUpperCase();
}

function validateExperimentField(field) {
  const raw = field.value;
  switch (field.id) {
    case "custom-modulus": {
      if (raw.length > 10000) throw new Error("Use at most 10,000 characters for the modulus.");
      const value = parseOperand(raw, $("modulus-base").value);
      if (value < 4n || value >= (1n << 572n)) throw new Error("Use a polynomial of degree 2 to 571, for example x^4 + x + 1.");
      break;
    }
    case "xts-t0": normalize128BitHex(raw, "Initial tweak"); break;
    case "ghash-h": normalize128BitHex(raw, "Hash subkey"); break;
    case "ghash-blocks": {
      const blocks = raw.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      if (!blocks.length || blocks.length > 8) throw new Error("Enter 1 to 8 hexadecimal blocks, one per line.");
      blocks.forEach((block, i) => normalize128BitHex(block, "Block " + (i + 1)));
      break;
    }
    case "aes-byte": {
      normalizeByte(raw, $("aes-base").value);
      break;
    }
  }
}

/**
 * Configure the `#applications` view with gliding sub-tabs for:
 *   1. XTS-AES GF(2^128) Tweak Multiplier (Stallings Ch. 6 / IEEE 1619-2007)
 *   2. Polynomial / Binary Elliptic Curve (E_{2^m}(a,b)) Explorer (Teaching GF(2^4) + NIST B-163, Stallings Ch. 10)
 *   3. GCM / GHASH GF(2^128) Authenticator (Stallings Ch. 12 / NIST SP 800-38D) + Save key / Share key
 *   4. AES S-Box GF(2^8) Byte Substitution (Stallings Ch. 5 / FIPS 197)
 * Plus Export JSON / Import JSON across all four sub-tabs.
 *
 * @param {(path: string, data?: object) => Promise<any>} api - Shared JSON API client.
 * @param {(msg: string, title?: string) => void} reportError - Error alert reporter.
 * @returns {{onActivate: (forcedTab?: string) => void, getShareState: () => {params: Record<string, string>, label: string}, restoreShareState: (params: URLSearchParams) => boolean}} Activation and share-link controller.
 */
function setupApplications(api, reportError) {
  const subtabsEl = $("applications-subtabs");
  const subtabButtons = Array.from(subtabsEl.querySelectorAll("[data-app-tab]"));
  const subpanels = {
    xts: $("app-panel-xts"),
    ecc: $("app-panel-ecc"),
    ghash: $("app-panel-ghash"),
    aes: $("app-panel-aes"),
  };
  const subtabsIndicator = attachSlidingIndicator(subtabsEl, '[aria-pressed="true"]');

  let activeApp = "xts";
  let lastXtsLastTweak = DEFAULT_XTS_TWEAK;
  const lastResults = { xts: null, ecc: null, ghash: null, aes: null };

  // --- Sub-Tab 1: XTS-AES GF(2^128) Tweak Multiplier ---
  const xtsT0Input = $("xts-t0");
  const xtsStepsInput = $("xts-steps");
  xtsT0Input.addEventListener("input", () => applyInputFormatting(xtsT0Input, "hex"));

  const runXts = bindExperiment("xts-form", ["xts-results"], async () => {
    const stepsVal = xtsStepsInput.valueAsNumber;
    const data = await api("explorations/xts-tweak", {
      t0_hex: xtsT0Input.value.trim(),
      steps: stepsVal,
    });
    lastResults.xts = data;
    const overflowCount = data.blocks.filter(b => b.reduced_xor_87).length;
    setMathText($("xts-modulus-badge"), "m(x) = " + data.modulus_poly + " · mask 0x" + data.reduction_mask_hex);
    status(
      "xts-status",
      "Computed " + data.blocks.length + " tweaks (j = 0 to " + data.steps + ") in GF(2^128) · " +
        overflowCount + (overflowCount === 1 ? " overflow (XOR 0x87)" : " overflows (XOR 0x87)"),
      true,
    );

    const chainEl = $("xts-chain");
    chainEl.replaceChildren();
    data.blocks.forEach(block => {
      lastXtsLastTweak = block.tweak_hex;
      const row = element(
        "article",
        undefined,
        "xts-block-row" + (block.reduced_xor_87 ? " is-overflow" : block.block_index === 0 ? " is-initial" : ""),
      );
      const head = element("div", undefined, "xts-block-head");
      head.append(mathElement("strong", "Block j = " + block.block_index, "xts-block-title"));

      if (block.block_index === 0) {
        head.append(element("span", "Initial tweak T0", "diff-tag diff-unchanged"));
      } else if (block.reduced_xor_87) {
        head.append(mathElement("span", "b_127 = 1 → x^128 overflow → XOR 0x87", "diff-tag diff-reduced"));
      } else {
        head.append(mathElement("span", "b_127 = 0 → plain left shift (<< 1)", "diff-tag diff-carried"));
      }

      const hexBox = element("code", block.tweak_hex, "xts-tweak-hex");
      row.append(head, hexBox);

      if (block.block_index > 0) {
        const detailText = block.reduced_xor_87
          ? "The top bit b_127 was 1, so the shift overflowed into x^128. The shifted value " + block.shifted_hex + " was XORed with 0x87 (x^7 + x^2 + x + 1)."
          : "The top bit b_127 was 0, so a plain left shift was enough (no reduction).";
        row.append(mathElement("p", detailText, "meta xts-block-detail"));
      }
      chainEl.append(row);
    });
  }, reportError, "XTS-AES tweak error");

  // Random only fills the inputs; the user clicks "Compute tweak chain".
  $("xts-random").addEventListener("click", () => {
    xtsT0Input.value = random128BitHex();
    if (!xtsStepsInput.value.trim()) xtsStepsInput.value = "6";
    inputsReplaced(["xts-results"], xtsT0Input, xtsStepsInput);
  });

  $("xts-step-next").addEventListener("click", () => {
    if (!xtsT0Input.value.trim()) xtsT0Input.value = DEFAULT_XTS_TWEAK;
    if ((xtsStepsInput.value || xtsStepsInput.validity.badInput) && !xtsStepsInput.reportValidity()) return;
    const currentSteps = Number(xtsStepsInput.value) || 0;
    if (currentSteps < 16) {
      xtsStepsInput.value = String(Math.max(1, currentSteps + 1));
    } else {
      xtsT0Input.value = lastXtsLastTweak || DEFAULT_XTS_TWEAK;
      xtsStepsInput.value = "1";
    }
    runXts();
  });

  $("xts-reset").addEventListener("click", () => {
    xtsT0Input.value = "";
    xtsStepsInput.value = "";
    $("xts-results").hidden = true;
    $("xts-status").textContent = "";
    $("xts-chain").replaceChildren();
    lastXtsLastTweak = DEFAULT_XTS_TWEAK;
    lastResults.xts = null;
  });

  // --- Sub-Tab 2: Binary ECC Explorer ---
  const eccCurveSelect = $("ecc-curve");
  const eccNaInput = $("ecc-na");
  const eccNbInput = $("ecc-nb");

  const runEcc = bindExperiment("ecc-form", ["ecc-results"], async () => {
    const nA = eccNaInput.valueAsNumber;
    const nB = eccNbInput.valueAsNumber;

    const data = await api("explorations/binary-ecc", {
      curve: eccCurveSelect.value,
      n_a: nA,
      n_b: nB,
    });
    lastResults.ecc = data;
    const curve = data.curve;
    const mDeg = curve.m;
    const gOnCurve = Boolean(curve.base_point_g?.on_curve);
    const dblOnCurve = Boolean(data.doubling?.result?.on_curve);
    const addOnCurve = Boolean(data.addition?.result?.on_curve);
    const ecdh = data.ecdh;

    // Curve names already carry their field ("NIST B-163 · GF(2^163)"); only add it when missing.
    setMathText($("ecc-curve-badge"), /GF\(/.test(curve.name) ? curve.name : curve.name + " · GF(2^" + mDeg + ")");
    const allVerified = gOnCurve && dblOnCurve && addOnCurve && ecdh.shared_secret_matches && ecdh.all_points_on_curve;
    status(
      "ecc-status",
      allVerified
        ? curve.name + ": G, 2G, 3G and the shared ECDH key all lie on the curve y^2 + xy = x^3 + ax^2 + b ✓"
        : curve.name + ": at least one point failed the curve check. See the results below.",
      allVerified,
    );

    // Curve parameters summary (aligned with classroom "Polynomial ECC" slide)
    const infoEl = $("ecc-curve-info");
    infoEl.replaceChildren();
    const dl = element("dl", undefined, "equivalents ecc-params-dl");
    dl.append(
      element("dt", "Curve equation"),
      mathElement("dd", curve.equation + "   with a = {" + (curve.a.hex.toUpperCase().replace(/^0+(?=.)/, "")) + "}; x, y, a and b are elements of GF(2^" + mDeg + ")"),
      element("dt", "Standard"),
      element("dd", curve.standard || "Teaching example"),
      element("dt", "Irreducible m(x)"),
      mathElement("dd", curve.modulus_poly),
      element("dt", "Parameter b"),
      (() => {
        const dd = element("dd");
        dd.append(makeEccCoordSpan(curve.b.hex, mDeg, curve.name + " · Curve parameter b"));
        return dd;
      })(),
      element("dt", "Base point G"),
      (() => {
        const dd = element("dd");
        dd.append(renderPointDisplay(curve.base_point_g, mDeg, "Base point G"));
        return dd;
      })(),
    );
    infoEl.append(dl);

    // Point Doubling (R = 2P) and Point Addition (R = P + Q) aligned to classroom Polynomial ECC slide notation
    const slideStepSpecs = {
      doubling: [
        { symbol: "Y_p / X_p", formula: "Y_p · X_p^-1 mod m(x)" },
        { symbol: "s", formula: "s = X_p + Y_p / X_p" },
        { symbol: "X_r", formula: "X_r = s^2 + s + a" },
        { symbol: "Y_r", formula: "Y_r = X_p^2 + (s + 1) * X_r" },
      ],
      addition: [
        { symbol: "s", formula: "s = (Y_p - Y_q) / (X_p + X_q)   (note: -Y_q = +Y_q in GF(2^m))" },
        { symbol: "X_r", formula: "X_r = s^2 + s + X_p + X_q + a" },
        { symbol: "Y_r", formula: "Y_r = s(X_p + X_r) + X_r + Y_p" },
      ],
    };

    const opsGrid = $("ecc-ops-grid");
    opsGrid.replaceChildren();
    for (const [kind, title, opData, resultLabel] of [
      ["doubling", "Point Doubling (R = 2P = 2G, P = (X_p, Y_p))", data.doubling, "R = (X_r, Y_r) = 2G"],
      ["addition", "Point Addition (R = P + Q = G + 2G = 3G, P = (X_p, Y_p), Q = (X_q, Y_q))", data.addition, "R = (X_r, Y_r) = 3G"],
    ]) {
      const onCurve = Boolean(opData.result?.on_curve);
      const card = element("section", undefined, "ecc-op-card");
      const head = element("div", undefined, "ecc-op-head");
      head.append(
        mathElement("h3", title),
        element(
          "span",
          onCurve ? "Verified on curve ✓" : "Curve check failed",
          "ecc-verified-badge" + (onCurve ? "" : " failed"),
        ),
      );

      const stepsList = element("div", undefined, "ecc-steps-list");
      const rawSteps = opData.steps || [];
      rawSteps.forEach((st, idx) => {
        const slideSpec = slideStepSpecs[kind]?.[idx];
        const sym = slideSpec ? slideSpec.symbol : st.symbol;
        const form = slideSpec ? slideSpec.formula : st.formula;
        const stepRow = element("div", undefined, "ecc-step-row");
        const stepTop = element("div", undefined, "ecc-step-top");
        stepTop.append(
          mathElement("strong", sym),
          mathElement("span", st.engine_op, "ecc-engine-tag"),
        );
        stepRow.append(
          stepTop,
          mathElement("code", form, "ecc-step-formula"),
          makeEccCoordSpan(st.value.hex, mDeg, title + " · " + sym),
        );
        stepsList.append(stepRow);
      });

      const resWrap = element("div", undefined, "ecc-op-result");
      resWrap.append(
        mathElement("span", "Resulting Point " + resultLabel, "mul-step-result-label"),
        renderPointDisplay(opData.result, mDeg, "Result point " + resultLabel),
      );
      card.append(head, stepsList, resWrap);
      opsGrid.append(card);
    }

    // Compact ECDH Key Exchange Card
    const ecdhCard = $("ecc-ecdh-card");
    ecdhCard.replaceChildren();
    const ecdhHead = element("div", undefined, "ecc-op-head");
    const ecdhTitle = mathElement("h3", "Elliptic Curve Diffie-Hellman (ECDH) Key Exchange");
    ecdhTitle.id = "ecc-ecdh-title";
    const ecdhOk = Boolean(ecdh.shared_secret_matches && ecdh.all_points_on_curve);
    ecdhHead.append(
      ecdhTitle,
      element(
        "span",
        ecdhOk ? "Shared secret matches · Verified on curve ✓" : "Mismatch",
        "ecc-verified-badge" + (ecdhOk ? "" : " failed"),
      ),
    );
    const ecdhGrid = element("div", undefined, "ecc-ecdh-grid");
    const aliceBox = element("div", undefined, "ecc-ecdh-party");
    aliceBox.append(
      mathElement("strong", "Alice · Private key n_A = " + ecdh.n_a),
      mathElement("span", "Public key P_A = " + ecdh.n_a + "G", "meta"),
      renderPointDisplay(ecdh.public_a, mDeg, "Alice public key P_A"),
      mathElement("span", "Derived secret K_A = " + ecdh.n_a + "·P_B", "meta"),
      renderPointDisplay(ecdh.shared_a, mDeg, "Alice shared secret K_A"),
    );
    const bobBox = element("div", undefined, "ecc-ecdh-party");
    bobBox.append(
      mathElement("strong", "Bob · Private key n_B = " + ecdh.n_b),
      mathElement("span", "Public key P_B = " + ecdh.n_b + "G", "meta"),
      renderPointDisplay(ecdh.public_b, mDeg, "Bob public key P_B"),
      mathElement("span", "Derived secret K_B = " + ecdh.n_b + "·P_A", "meta"),
      renderPointDisplay(ecdh.shared_b, mDeg, "Bob shared secret K_B"),
    );
    ecdhGrid.append(aliceBox, bobBox);
    ecdhCard.append(
      ecdhHead,
      mathElement("p", "Both parties perform scalar multiplication via double-and-add over GF(2^" + mDeg + ") and arrive at the exact same curve point K = n_A P_B = n_B P_A.", "meta"),
      ecdhGrid,
    );
  }, reportError, "Binary ECC error");

  $("ecc-random").addEventListener("click", () => {
    eccNaInput.value = String(2 + Math.floor(Math.random() * 24));
    eccNbInput.value = String(2 + Math.floor(Math.random() * 24));
    inputsReplaced(["ecc-results"], eccNaInput, eccNbInput);
  });
  $("ecc-switch-teaching").addEventListener("click", () => {
    eccCurveSelect.value = "gf2_4";
    if (!eccNaInput.value.trim()) eccNaInput.value = "5";
    if (!eccNbInput.value.trim()) eccNbInput.value = "9";
    runEcc();
  });
  $("ecc-switch-b163").addEventListener("click", () => {
    eccCurveSelect.value = "nist_b163";
    if (!eccNaInput.value.trim()) eccNaInput.value = "5";
    if (!eccNbInput.value.trim()) eccNbInput.value = "9";
    runEcc();
  });
  eccCurveSelect.addEventListener("change", () => {
    if (eccNaInput.value.trim() && eccNbInput.value.trim()) runEcc();
  });

  // --- Sub-Tab 3: GCM / GHASH GF(2^128) Authenticator ---
  const ghashHInput = $("ghash-h");
  const ghashBlocksInput = $("ghash-blocks");
  ghashHInput.addEventListener("input", () => applyInputFormatting(ghashHInput, "hex"));
  ghashBlocksInput.addEventListener("input", () => {
    const start = ghashBlocksInput.selectionStart;
    const end = ghashBlocksInput.selectionEnd;
    const upper = ghashBlocksInput.value.replace(/[a-f]/g, ch => ch.toUpperCase());
    if (upper !== ghashBlocksInput.value) {
      ghashBlocksInput.value = upper;
      if (start !== null && end !== null) ghashBlocksInput.setSelectionRange(start, end);
    }
  });

  /**
   * Parse non-empty trimmed lines from the GHASH blocks textarea.
   * @returns {string[]} Uppercase block strings.
   */
  function readGhashBlocks() {
    return ghashBlocksInput.value
      .split(/\r?\n/)
      .map(line => line.trim().toUpperCase())
      .filter(Boolean);
  }

  const runGhash = bindExperiment("ghash-form", ["ghash-results"], async () => {
    const blocks = readGhashBlocks();
    const data = await api("explorations/gcm-ghash", {
      h_hex: ghashHInput.value.trim().toUpperCase(),
      blocks_hex: blocks,
    });
    lastResults.ghash = data;
    setMathText($("ghash-modulus-badge"), "m(x) = " + data.modulus_poly);
    status(
      "ghash-status",
      "Hashed " + data.block_count + (data.block_count === 1 ? " block" : " blocks") +
        " in GF(2^128) · " + data.elapsed_ms.toFixed(3) + " ms · H = " + data.h_hex.slice(0, 10) + "…" + data.h_hex.slice(-6),
      true,
    );

    const tagDisplay = $("ghash-tag-display");
    tagDisplay.replaceChildren(
      mathElement("span", "128-bit GHASH Value (Y_" + data.block_count + ")", "ghash-tag-label"),
      makeGhashInspectButton(
        data.tag_hex,
        "GHASH Value (Y_" + data.block_count + ")",
        "Final 128-bit GHASH value in NIST block order over GF(2^128) mod (x^128 + x^7 + x^2 + x + 1)",
        false,
        "ghash-tag-btn",
      ),
    );

    const stepsWrap = $("ghash-steps");
    const box = element("div", undefined, "trace-table");
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", "GHASH block-by-block chain");
    box.tabIndex = 0;
    const tbl = element("table", undefined, "ghash-table");
    const thead = element("thead");
    const headRow = element("tr");
    for (const heading of ["Block i", "X_i (hex)", "Y_{i-1} ⊕ X_i (hex)", "Y_i = (Y_{i-1} ⊕ X_i) · H mod m(x)"]) {
      headRow.append(mathElement("th", heading));
    }
    thead.append(headRow);
    const tbody = element("tbody");
    for (const st of data.steps) {
      const tr = element("tr");
      tr.append(element("td", String(st.block_index)));
      const tdX = element("td");
      tdX.append(makeGhashInspectButton(st.x_i_hex, "Block X_" + st.block_index, "Input 128-bit block X_" + st.block_index, true));
      const tdXor = element("td");
      tdXor.append(makeGhashInspectButton(st.xor_input_hex, "Y_" + (st.block_index - 1) + " ⊕ X_" + st.block_index, "Pre-multiplication XOR state for block " + st.block_index, true));
      const tdY = element("td");
      if (st.block_index === data.block_count) tdY.className = "picked";
      tdY.append(makeGhashInspectButton(st.y_i_hex, "GHASH State Y_" + st.block_index, "Output after GF(2^128) multiplication by H", true));
      tr.append(tdX, tdXor, tdY);
      tbody.append(tr);
    }
    tbl.append(thead, tbody);
    box.append(tbl);
    stepsWrap.replaceChildren(box);
  }, reportError, "GCM / GHASH error");

  $("ghash-random").addEventListener("click", () => {
    ghashHInput.value = random128BitHex();
    ghashBlocksInput.value = [random128BitHex(), random128BitHex(), random128BitHex()].join("\n");
    inputsReplaced(["ghash-results"], ghashHInput, ghashBlocksInput);
  });

  $("ghash-reset").addEventListener("click", () => {
    ghashHInput.value = "";
    ghashBlocksInput.value = "";
    $("ghash-results").hidden = true;
    $("ghash-status").textContent = "";
    $("ghash-tag-display").replaceChildren();
    $("ghash-steps").replaceChildren();
    lastResults.ghash = null;
  });

  $("ghash-save-key").addEventListener("click", () => {
    try {
      const hHex = normalize128BitHex(ghashHInput.value, "Hash subkey H");
      ghashHInput.value = hHex;
      downloadJsonFile(
        "ghash-key-H.json",
        {
          algorithm: "GCM-GHASH",
          field: "GF(2^128)",
          modulus_hex: "100000000000000000000000000000087",
          h_hex: hHex,
        },
        "Saved 128-bit GHASH hash subkey H",
      );
    } catch (error) {
      reportError(error.message, "Save key error");
    }
  });

  $("ghash-share-key").addEventListener("click", async () => {
    try {
      const hHex = normalize128BitHex(ghashHInput.value, "Hash subkey H");
      ghashHInput.value = hHex;
      const url = new URL(location.pathname, location.origin);
      url.search = new URLSearchParams({ app: "ghash", h: hHex });
      url.hash = "applications";
      const copied = await copyToClipboard(url.href);
      if (copied) {
        showFeedbackPopup("GHASH key link copied", "Key-only share link for H copied to clipboard");
      } else {
        window.prompt("Copy GHASH key link", url.href);
      }
    } catch (error) {
      reportError(error.message, "Share key error");
    }
  });

  // --- Sub-Tab 4: AES S-Box GF(2^8) Byte Substitution ---
  const aesByteInput = $("aes-byte");
  const aesBaseSelect = $("aes-base");
  const aesTrace = createTraceView($("aes-trace"), $("aes-trace-body"), $("aes-trace-tools"));
  const aesAffine = createTraceView($("aes-affine"), $("aes-affine-table"), $("aes-affine-tools"));

  aesByteInput.addEventListener("input", () => {
    if (aesBaseSelect.value === "hex") applyInputFormatting(aesByteInput, "hex");
  });
  // Switching notation converts a valid byte (e.g. 53 → 01010011) instead of flagging it.
  const aesNotation = convertOnNotationChange(aesByteInput, aesBaseSelect, (value, base) =>
    base === "binary" ? value.toString(2).padStart(8, "0") : value.toString(16).toUpperCase().padStart(2, "0"));
  aesBaseSelect.addEventListener("change", () => {
    if (aesBaseSelect.value === "hex") applyInputFormatting(aesByteInput, "hex");
  });

  const runAes = bindExperiment("aes-form", ["aes-result", "aes-affine"], async () => {
    const rawByte = aesByteInput.value.trim();
    const baseVal = aesBaseSelect.value;
    const data = await api("explorations/aes-sbox", {
      byte: normalizeByte(rawByte, baseVal),
      input_base: baseVal,
    });
    lastResults.aes = data;
    $("aes-pipeline").replaceChildren();
    for (const [label, value] of [["Input byte", data.input], ["Inverse stage", data.inverse], ["S-box output", data.output]]) {
      const cell = element("div");
      const bytes = element("dd", hex(value));
      bytes.append(element("span", value.bin));
      cell.append(element("dt", label), bytes);
      $("aes-pipeline").append(cell);
    }
    $("aes-inverse-note").textContent = data.inverse_trace
      ? "Find the multiplicative inverse modulo the AES polynomial 11B (hex), then apply the affine transformation."
      : "AES maps a zero input to zero in the inversion stage. The affine constant then gives an S-box output of 63 (hex).";
    $("aes-euclid").hidden = !data.inverse_trace;
    aesTrace.show(data.inverse_trace);
    aesAffine.show({
      trace_type: "tabular_steps",
      title: "Affine transformation",
      headers: ["Term", "Added (hex)", "Added (binary)", "Running XOR (hex)"],
      rows: data.affine_rows.map(row => [row.label, hex(row.value), row.value.bin, hex(row.running)]),
      selected: (row, col) => row === data.affine_rows.length - 1 && col === 3,
    });
  }, reportError, "AES S-Box error");

  $("aes-random").addEventListener("click", () => {
    const bytes = new Uint8Array(1);
    if (window.crypto?.getRandomValues) window.crypto.getRandomValues(bytes);
    else bytes[0] = Math.floor(Math.random() * 256);
    const val = bytes[0];
    aesByteInput.value = aesBaseSelect.value === "binary"
      ? val.toString(2).padStart(8, "0")
      : val.toString(16).toUpperCase().padStart(2, "0");
    inputsReplaced(["aes-result", "aes-affine"], aesByteInput);
  });

  for (const [id, byteHex] of [["aes-example", "53"], ["aes-preset-95", "95"], ["aes-zero", "00"]]) {
    $(id).addEventListener("click", () => {
      aesBaseSelect.value = "hex";
      aesNotation.sync();
      aesByteInput.value = byteHex;
      runAes();
    });
  }

  // --- Shared Upload Modal (.txt / .json), Copy Result & Export (Markdown / JSON) across all 4 Applications ---
  const APP_UPLOAD_SAMPLES = {
    xts: {
      title: "Upload XTS-AES file",
      subtitle: "Import initial tweak T0 and block count from a .txt or .json file.",
      txtName: "gf2m-xts-sample.txt",
      jsonName: "gf2m-xts-sample.json",
      txtDesc: "Use application: xts, t0_hex, and steps (1 to 16).",
      txt: "# XTS-AES GF(2^128) tweak chain\napplication: xts\nt0_hex: 50000000000000000000000000000001\nsteps: 6\n",
      json: { application: "xts", inputs: { t0_hex: "50000000000000000000000000000001", steps: 6 } },
    },
    ecc: {
      title: "Upload Binary ECC file",
      subtitle: "Import curve selection and Alice/Bob private keys from a .txt or .json file.",
      txtName: "gf2m-ecc-sample.txt",
      jsonName: "gf2m-ecc-sample.json",
      txtDesc: "Use application: ecc, curve (gf2_4 or nist_b163), n_a, and n_b.",
      txt: "# Binary ECC & ECDH\napplication: ecc\ncurve: nist_b163\nn_a: 5\nn_b: 9\n",
      json: { application: "ecc", inputs: { curve: "nist_b163", n_a: 5, n_b: 9 } },
    },
    ghash: {
      title: "Upload GCM / GHASH file",
      subtitle: "Import hash subkey H and 1 to 8 blocks (or a saved ghash-key-H.json) from .txt or .json.",
      txtName: "gf2m-ghash-sample.txt",
      jsonName: "gf2m-ghash-sample.json",
      txtDesc: "Use application: ghash, h_hex, and one or more block: lines.",
      txt: "# GCM / GHASH GF(2^128)\napplication: ghash\nh_hex: 66E94BD4EF8A2C3B884CFA59CA342B2E\nblock: 0388DACE60B6A392F328C2B971B2FE78\nblock: 00000000000000000000000000000080\n",
      json: {
        application: "ghash",
        inputs: {
          h_hex: "66E94BD4EF8A2C3B884CFA59CA342B2E",
          blocks_hex: ["0388DACE60B6A392F328C2B971B2FE78", "00000000000000000000000000000080"],
        },
      },
    },
    aes: {
      title: "Upload AES S-Box file",
      subtitle: "Import an 8-bit byte and notation from a .txt or .json file.",
      txtName: "gf2m-aes-sample.txt",
      jsonName: "gf2m-aes-sample.json",
      txtDesc: "Use application: aes, byte, and input_base (hex or binary).",
      txt: "# AES S-Box GF(2^8)\napplication: aes\nbyte: 53\ninput_base: hex\n",
      json: { application: "aes", inputs: { byte: "53", input_base: "hex" } },
    },
  };

  /**
   * Copy the primary computed result of one Applications sub-tab to the clipboard.
   * @param {"xts" | "ecc" | "ghash" | "aes"} appKey - Sub-tab identifier.
   */
  async function copyAppResult(appKey) {
    const data = lastResults[appKey];
    if (!data) {
      reportError("Compute a result first before copying.", "Copy result");
      return;
    }
    let text = "";
    let detail = "";
    if (appKey === "xts") {
      text = data.blocks.map(b => "T_" + b.block_index + " = " + b.tweak_hex).join("\n");
      detail = "Copied " + data.blocks.length + " XTS-AES block tweaks";
    } else if (appKey === "ecc") {
      const k = data.ecdh?.shared_a;
      text = !k || k.is_infinity || !k.x || !k.y
        ? "O (Point at infinity)"
        : "(" + k.x.hex.toUpperCase() + ", " + k.y.hex.toUpperCase() + ")";
      detail = "Copied ECDH shared secret K";
    } else if (appKey === "ghash") {
      text = data.tag_hex;
      detail = "Copied 128-bit GHASH value";
    } else {
      text = data.output.hex.toUpperCase();
      detail = "Copied AES S-Box output (" + text + ")";
    }
    const copied = await copyToClipboard(text);
    if (copied) {
      showFeedbackPopup("Copied to clipboard", detail);
    } else {
      window.prompt("Copy this value", text);
    }
  }

  /**
   * Format a computed Applications result into a structured Markdown report.
   * @param {"xts" | "ecc" | "ghash" | "aes"} appKey - Sub-tab identifier.
   * @param {object} inputs - Normalized inputs object.
   * @param {object} data - Server response payload.
   * @returns {string} Markdown document text.
   */
  function buildAppMarkdown(appKey, inputs, data) {
    if (appKey === "xts") {
      const lines = [
        "# Finite Field Lab: XTS-AES GF(2^128) Report",
        "",
        `- **Standard:** IEEE 1619-2007 (Stallings Ch. 6)`,
        `- **Modulus:** \`${data.modulus_poly}\` (reduction mask \`0x${data.reduction_mask_hex}\`)`,
        `- **Initial Tweak T0:** \`${inputs.t0_hex}\``,
        `- **Steps:** ${inputs.steps}`,
        "",
        "| Block j | Tweak (hex) | Overflow (XOR 0x87) |",
        "| --- | --- | --- |",
        ...data.blocks.map(b => `| ${b.block_index} | \`${b.tweak_hex}\` | ${b.reduced_xor_87 ? "Yes" : "No"} |`),
        "",
      ];
      return lines.join("\n");
    }
    if (appKey === "ecc") {
      const fmtPt = pt => (!pt || pt.is_infinity || !pt.x || !pt.y) ? "O (Point at infinity)" : `(\`${pt.x.hex.toUpperCase()}\`, \`${pt.y.hex.toUpperCase()}\`)`;
      const lines = [
        `# Finite Field Lab: Binary ECC (${data.curve.name}) Report`,
        "",
        `- **Standard:** ${data.curve.standard || "Teaching example"} (Stallings Ch. 10)`,
        `- **Equation:** \`${data.curve.equation}\` mod \`${data.curve.modulus_poly}\``,
        `- **Alice Private Key n_A:** ${inputs.n_a}`,
        `- **Bob Private Key n_B:** ${inputs.n_b}`,
        `- **Base Point G:** ${fmtPt(data.curve.base_point_g)}`,
        `- **Point Doubling 2G:** ${fmtPt(data.doubling?.result)}`,
        `- **Point Addition 3G = G + 2G:** ${fmtPt(data.addition?.result)}`,
        `- **Alice Public Key P_A:** ${fmtPt(data.ecdh?.public_a)}`,
        `- **Bob Public Key P_B:** ${fmtPt(data.ecdh?.public_b)}`,
        `- **ECDH Shared Secret K:** ${fmtPt(data.ecdh?.shared_a)}`,
        `- **Shared Secret Matches & On Curve:** ${data.ecdh?.shared_secret_matches && data.ecdh?.all_points_on_curve ? "Verified" : "Failed"}`,
        "",
      ];
      return lines.join("\n");
    }
    if (appKey === "ghash") {
      const lines = [
        "# Finite Field Lab: GCM / GHASH (GF(2^128)) Report",
        "",
        "- **Standard:** NIST SP 800-38D (Stallings Ch. 12)",
        `- **Modulus:** \`${data.modulus_poly}\``,
        `- **Hash Subkey H:** \`${data.h_hex}\``,
        `- **GHASH Value (Y_${data.block_count}):** \`${data.tag_hex}\``,
        "",
        "| Block i | X_i (hex) | Y_{i-1} XOR X_i (hex) | Y_i (hex) |",
        "| --- | --- | --- | --- |",
        ...data.steps.map(st => `| ${st.block_index} | \`${st.x_i_hex}\` | \`${st.xor_input_hex}\` | \`${st.y_i_hex}\` |`),
        "",
      ];
      return lines.join("\n");
    }
    const lines = [
      "# Finite Field Lab: AES S-Box (GF(2^8)) Report",
      "",
      "- **Standard:** FIPS 197 §5.1.1 (Stallings Ch. 5)",
      "- **Modulus:** `x^8 + x^4 + x^3 + x + 1` (`0x11B`)",
      `- **Input Byte:** \`${data.input.hex.toUpperCase()}\` (\`${data.input.bin}\`)`,
      `- **Inverse Stage:** \`${data.inverse.hex.toUpperCase()}\` (\`${data.inverse.bin}\`)`,
      `- **S-Box Output:** \`${data.output.hex.toUpperCase()}\` (\`${data.output.bin}\`)`,
      "",
      "| Step | Added (hex) | Added (binary) | Running XOR (hex) |",
      "| --- | --- | --- | --- |",
      ...data.affine_rows.map(r => `| ${r.label} | \`${r.value.hex.toUpperCase()}\` | \`${r.value.bin}\` | \`${r.running.hex.toUpperCase()}\` |`),
      "",
    ];
    return lines.join("\n");
  }

  /**
   * Export one Applications sub-tab result in either Markdown (`.md`) or JSON (`.json`).
   * @param {"xts" | "ecc" | "ghash" | "aes"} appKey - Sub-tab identifier.
   */
  function exportAppResult(appKey) {
    try {
      const data = lastResults[appKey];
      if (!data) throw new Error("Compute a result first before exporting.");
      const format = $(appKey + "-export-format")?.value === "json" ? "json" : "md";
      const fileSlug = { xts: "gf2m-xts-aes", ecc: "gf2m-binary-ecc", ghash: "gf2m-gcm-ghash", aes: "gf2m-aes-sbox" }[appKey];

      let inputs;
      if (appKey === "xts") {
        inputs = { t0_hex: normalize128BitHex(xtsT0Input.value, "Initial 128-bit tweak T0"), steps: Number(xtsStepsInput.value) };
      } else if (appKey === "ecc") {
        inputs = { curve: eccCurveSelect.value, n_a: Number(eccNaInput.value), n_b: Number(eccNbInput.value) };
      } else if (appKey === "ghash") {
        inputs = {
          h_hex: normalize128BitHex(ghashHInput.value, "Hash subkey H"),
          blocks_hex: readGhashBlocks().map((blk, i) => normalize128BitHex(blk, "Block X_" + (i + 1))),
        };
      } else {
        const baseVal = aesBaseSelect.value;
        inputs = { byte: normalizeByte(aesByteInput.value.trim(), baseVal), input_base: baseVal };
      }

      if (format === "json") {
        downloadJsonFile(fileSlug + ".json", { application: appKey, inputs, result: data });
      } else {
        downloadTextFile(fileSlug + ".md", buildAppMarkdown(appKey, inputs, data), "text/markdown");
      }
    } catch (error) {
      reportError(error.message, "Export error");
    }
  }

  /**
   * Validate and apply parsed application inputs, switching to the matching sub-tab and running it.
   * @param {string} rawAppKey - Application key (`xts`, `ecc`, `ghash`, or `aes`).
   * @param {object} inputs - Parsed input map.
   * @param {string} filename - Uploaded filename for toast feedback.
   */
  function applyImportedAppData(rawAppKey, inputs, filename) {
    const appKey = String(rawAppKey || "").toLowerCase();
    if (!["xts", "ecc", "ghash", "aes"].includes(appKey) || !inputs || typeof inputs !== "object") {
      throw new Error('File must specify an application ("xts", "ecc", "ghash", or "aes") and valid inputs.');
    }

    if (appKey === "xts") {
      const t0Hex = normalize128BitHex(inputs.t0_hex, "Initial tweak T0");
      const steps = inputs.steps === undefined ? 6 : Number(inputs.steps);
      if (!Number.isInteger(steps) || steps < 1 || steps > 16) {
        throw new Error("XTS-AES steps must be an integer between 1 and 16.");
      }
      selectAppTab("xts");
      xtsT0Input.value = t0Hex;
      xtsStepsInput.value = String(steps);
      runXts();
      showFeedbackPopup("File uploaded", "Loaded XTS-AES scenario from " + filename);
      return;
    }

    if (appKey === "ecc") {
      const curve = String(inputs.curve || "nist_b163");
      if (curve !== "gf2_4" && curve !== "nist_b163") {
        throw new Error('Binary ECC curve must be "gf2_4" or "nist_b163".');
      }
      const nA = Number(inputs.n_a);
      const nB = Number(inputs.n_b);
      if (!Number.isInteger(nA) || nA < 2 || nA > 25 || !Number.isInteger(nB) || nB < 2 || nB > 25) {
        throw new Error("Binary ECC private keys n_a and n_b must be integers from 2 to 25.");
      }
      selectAppTab("ecc");
      eccCurveSelect.value = curve;
      eccNaInput.value = String(nA);
      eccNbInput.value = String(nB);
      runEcc();
      showFeedbackPopup("File uploaded", "Loaded Binary ECC scenario from " + filename);
      return;
    }

    if (appKey === "ghash") {
      const hHex = normalize128BitHex(inputs.h_hex, "Hash subkey H");
      if (!Array.isArray(inputs.blocks_hex) || inputs.blocks_hex.length < 1 || inputs.blocks_hex.length > 8) {
        throw new Error("GHASH file must contain 1 to 8 hex blocks.");
      }
      const blocks = inputs.blocks_hex.map((blk, i) => normalize128BitHex(blk, "Block X_" + (i + 1)));
      selectAppTab("ghash");
      ghashHInput.value = hHex;
      ghashBlocksInput.value = blocks.join("\n");
      runGhash();
      showFeedbackPopup("File uploaded", "Loaded GCM / GHASH inputs from " + filename);
      return;
    }

    const inputBase = String(inputs.input_base ?? "hex").toLowerCase();
    if (inputBase !== "hex" && inputBase !== "binary") {
      throw new Error('AES S-Box input_base must be "hex" or "binary".');
    }
    const byte = normalizeByte(inputs.byte, inputBase);
    selectAppTab("aes");
    aesBaseSelect.value = inputBase;
    aesNotation.sync();
    aesByteInput.value = byte;
    runAes();
    showFeedbackPopup("File uploaded", "Loaded AES S-Box input from " + filename);
  }

  /**
   * Parse a key-value `.txt` file for any Applications sub-tab.
   * @param {string} text - Raw `.txt` content.
   * @param {"xts" | "ecc" | "ghash" | "aes"} fallbackApp - Default active sub-tab when `application:` is omitted.
   * @returns {{appKey: string, inputs: object}} Parsed application key and inputs.
   */
  function parseAppTxt(text, fallbackApp) {
    const entries = {};
    const blocks = [];
    for (const rawLine of String(text ?? "").split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const sep = line.indexOf(":");
      if (sep <= 0) throw new Error("Expected `key: value` lines in .txt file.");
      const key = line.slice(0, sep).trim().toLowerCase();
      const val = line.slice(sep + 1).trim();
      if (key === "block" || key === "x") {
        if (val) blocks.push(val);
      } else if (key === "blocks" || key === "blocks_hex") {
        blocks.push(...val.split(",").map(s => s.trim()).filter(Boolean));
      } else {
        entries[key] = val;
      }
    }
    let appKey = (entries.application || entries.app || "").toLowerCase();
    if (!appKey) {
      if ("t0_hex" in entries || "t0" in entries) appKey = "xts";
      else if ("curve" in entries || "n_a" in entries || "na" in entries) appKey = "ecc";
      else if ("h_hex" in entries || "h" in entries || blocks.length) appKey = "ghash";
      else if ("byte" in entries) appKey = "aes";
      else appKey = fallbackApp;
    }
    if (appKey === "xts") {
      return { appKey, inputs: { t0_hex: entries.t0_hex ?? entries.t0 ?? "", steps: entries.steps ?? 6 } };
    }
    if (appKey === "ecc") {
      return {
        appKey,
        inputs: {
          curve: entries.curve || "nist_b163",
          n_a: entries.n_a ?? entries.na ?? "",
          n_b: entries.n_b ?? entries.nb ?? "",
        },
      };
    }
    if (appKey === "ghash") {
      return { appKey, inputs: { h_hex: entries.h_hex ?? entries.h ?? "", blocks_hex: blocks } };
    }
    if (appKey === "aes") {
      return { appKey, inputs: { byte: entries.byte ?? "", input_base: entries.input_base ?? entries.base ?? "hex" } };
    }
    throw new Error('Unknown application "' + appKey + '" in .txt file.');
  }

  /**
   * Read, validate, and apply an uploaded `.txt` or `.json` file inside `#app-upload-modal`.
   * @param {File | undefined} file - User-selected or dropped file.
   */
  async function handleAppUploadFile(file) {
    if (!file) return;
    const modal = $("app-upload-modal");
    const lowerName = (file.name || "").toLowerCase();
    try {
      if (!lowerName.endsWith(".txt") && !lowerName.endsWith(".json")) {
        throw new Error("Unsupported file format. Choose a .txt or .json application file.");
      }
      const rawText = await file.text();
      if (lowerName.endsWith(".txt")) {
        const { appKey, inputs } = parseAppTxt(rawText, activeApp);
        applyImportedAppData(appKey, inputs, file.name);
      } else {
        let parsed;
        try {
          parsed = JSON.parse(rawText);
        } catch {
          throw new Error("Invalid JSON file. Check syntax and try again.");
        }
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new Error("JSON root must be an object with application inputs.");
        }
        // Support importing a saved GHASH key-only file (ghash-key-H.json).
        if (parsed.algorithm === "GCM-GHASH" && typeof parsed.h_hex === "string" && !parsed.application) {
          const hHex = normalize128BitHex(parsed.h_hex, "Hash subkey H");
          selectAppTab("ghash");
          ghashHInput.value = hHex;
          if (modal?.open) modal.close();
          showFeedbackPopup("File uploaded", "Loaded 128-bit GHASH key H from " + file.name);
          return;
        }
        applyImportedAppData(parsed.application, parsed.inputs, file.name);
      }
      if (modal?.open) modal.close();
    } catch (error) {
      if (modal?.open) modal.close();
      reportError(error.message, "File upload error");
    } finally {
      if ($("app-file")) $("app-file").value = "";
    }
  }

  /**
   * Update `#app-upload-modal` previews for the active sub-tab and open it.
   */
  function openAppUploadModal() {
    const sample = APP_UPLOAD_SAMPLES[activeApp] || APP_UPLOAD_SAMPLES.xts;
    $("app-upload-modal-title").textContent = sample.title;
    $("app-upload-modal-subtitle").textContent = sample.subtitle;
    $("app-sample-txt-desc").textContent = sample.txtDesc;
    $("app-sample-txt-preview").textContent = sample.txt.trim();
    $("app-sample-json-preview").textContent = JSON.stringify(sample.json, null, 2);
    const modal = $("app-upload-modal");
    if (modal && !modal.open) modal.showModal();
  }

  const appUploadModal = $("app-upload-modal");
  const appDropzone = $("app-upload-dropzone");
  const appFileInput = $("app-file");

  $("app-upload-modal-close")?.addEventListener("click", () => appUploadModal?.close());
  appUploadModal?.addEventListener("click", event => {
    if (event.target === appUploadModal) appUploadModal.close();
  });
  appDropzone?.addEventListener("click", () => appFileInput?.click());
  appDropzone?.addEventListener("keydown", event => {
    if (event.target !== appDropzone) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      appFileInput?.click();
    }
  });
  appDropzone?.addEventListener("dragenter", event => {
    event.preventDefault();
    appDropzone.classList.add("is-dragover");
  });
  appDropzone?.addEventListener("dragover", event => {
    event.preventDefault();
    appDropzone.classList.add("is-dragover");
  });
  appDropzone?.addEventListener("dragleave", event => {
    if (!appDropzone.contains(event.relatedTarget)) appDropzone.classList.remove("is-dragover");
  });
  appDropzone?.addEventListener("drop", event => {
    event.preventDefault();
    appDropzone.classList.remove("is-dragover");
    handleAppUploadFile(event.dataTransfer?.files?.[0]);
  });
  appFileInput?.addEventListener("change", () => handleAppUploadFile(appFileInput.files?.[0]));
  $("app-download-sample-txt")?.addEventListener("click", () => {
    const sample = APP_UPLOAD_SAMPLES[activeApp] || APP_UPLOAD_SAMPLES.xts;
    downloadTextFile(sample.txtName, sample.txt, "text/plain", "Sample downloaded", "Saved " + sample.txtName, "info");
  });
  $("app-download-sample-json")?.addEventListener("click", () => {
    const sample = APP_UPLOAD_SAMPLES[activeApp] || APP_UPLOAD_SAMPLES.xts;
    downloadTextFile(sample.jsonName, JSON.stringify(sample.json, null, 2) + "\n", "application/json", "Sample downloaded", "Saved " + sample.jsonName, "info");
  });

  for (const appKey of ["xts", "ecc", "ghash", "aes"]) {
    $(appKey + "-upload")?.addEventListener("click", openAppUploadModal);
    $(appKey + "-copy-result")?.addEventListener("click", () => copyAppResult(appKey));
    $(appKey + "-export")?.addEventListener("click", () => exportAppResult(appKey));
  }

  /**
   * Synchronize the `#applications` hero badge with the active sub-tab:
   *   - `xts`:   `GF(2^128) · IEEE 1619`
   *   - `ecc`:   `GF(2^163) · NIST B-163`
   *   - `ghash`: `GF(2^128) · NIST SP 800-38D`
   *   - `aes`:   `GF(2^8) · FIPS 197 · Ch. 5`
   *
   * @param {"xts" | "ecc" | "ghash" | "aes"} tabKey - Active application sub-tab.
   */
  function syncHeroBadge(tabKey) {
    const fieldEl = $("app-hero-field");
    const stdEl = $("app-hero-std");
    if (!fieldEl || !stdEl) return;
    if (tabKey === "ecc") {
      setMathText(fieldEl, "GF(2^163)");
      stdEl.textContent = "NIST B-163";
    } else if (tabKey === "ghash") {
      setMathText(fieldEl, "GF(2^128)");
      stdEl.textContent = "NIST SP 800-38D";
    } else if (tabKey === "aes") {
      setMathText(fieldEl, "GF(2^8)");
      stdEl.textContent = "FIPS 197 · Ch. 5";
    } else {
      setMathText(fieldEl, "GF(2^128)");
      stdEl.textContent = "IEEE 1619";
    }
  }

  /**
   * Switch between the XTS-AES, Binary ECC, GCM / GHASH, and AES S-Box application sub-tabs,
   * update the hero badge, and glide the active pill.
   *
   * @param {"xts" | "ecc" | "ghash" | "aes"} tabKey - Sub-tab key.
   */
  function selectAppTab(tabKey) {
    activeApp = ["xts", "ecc", "ghash", "aes"].includes(tabKey) ? tabKey : "xts";
    for (const btn of subtabButtons) {
      const isActive = btn.dataset.appTab === activeApp;
      btn.setAttribute("aria-selected", String(isActive));
      btn.setAttribute("aria-pressed", String(isActive));
    }
    subpanels.xts.hidden = activeApp !== "xts";
    subpanels.ecc.hidden = activeApp !== "ecc";
    subpanels.ghash.hidden = activeApp !== "ghash";
    subpanels.aes.hidden = activeApp !== "aes";
    syncHeroBadge(activeApp);
    subtabsIndicator.update();
  }

  for (const btn of subtabButtons) {
    btn.addEventListener("click", () => selectAppTab(btn.dataset.appTab));
  }

  let restoredFromQuery = false;

  /**
   * Restore a shared `#applications` URL state (`?app=xts...`, `?app=ecc...`, `?app=ghash...`,
   * or `?app=aes...`) and compute live when full inputs are supplied (leaving key-only GHASH
   * links ready for block input).
   *
   * @param {URLSearchParams} params - Parsed URL query parameters.
   * @returns {boolean} True when an application state was restored.
   */
  function restoreShareState(params) {
    const app = (params.get("app") || "").toLowerCase();
    if (app === "ecc") {
      restoredFromQuery = true;
      const curve = params.get("curve");
      if (curve === "gf2_4" || curve === "nist_b163") eccCurveSelect.value = curve;
      else if (params.has("curve")) {
        reportError("Choose the teaching curve or NIST B-163.", "Invalid shared curve");
        return false;
      }
      if (params.has("na")) eccNaInput.value = params.get("na");
      if (params.has("nb")) eccNbInput.value = params.get("nb");
      selectAppTab("ecc");
      runEcc();
      return true;
    }
    if (app === "ghash") {
      restoredFromQuery = true;
      const hParam = params.get("h");
      if (hParam !== null) {
        try { ghashHInput.value = normalize128BitHex(hParam, "Hash subkey"); }
        catch (error) { reportError(error.message, "Invalid shared input"); return false; }
      }
      const blocksParam = params.get("blocks");
      let hasBlocks = false;
      if (blocksParam) {
        const list = blocksParam.split(",").map(item => item.trim().toUpperCase());
        if (list.some(block => !block)) {
          reportError("Each shared GHASH block must contain hexadecimal digits.", "Invalid shared input");
          return false;
        }
        if (list.length) {
          ghashBlocksInput.value = list.join("\n");
          hasBlocks = true;
        }
      }
      selectAppTab("ghash");
      // Only auto-compute when blocks are supplied; key-only links (?app=ghash&h=...) leave blocks ready for input.
      if (hasBlocks) runGhash();
      return true;
    }
    if (app === "aes") {
      restoredFromQuery = true;
      const baseParam = (params.get("base") || "hex").toLowerCase();
      if (!["binary", "hex"].includes(baseParam)) {
        reportError("Choose hexadecimal or binary notation for the AES byte.", "Invalid shared input");
        return false;
      }
      aesBaseSelect.value = baseParam === "binary" ? "binary" : "hex";
      aesNotation.sync();
      const byteParam = params.get("byte");
      if (byteParam) {
        aesByteInput.value = aesBaseSelect.value === "hex" ? byteParam.trim().toUpperCase() : byteParam.trim();
      }
      selectAppTab("aes");
      if (byteParam && byteParam.trim()) runAes();
      return true;
    }
    if (app === "xts") {
      restoredFromQuery = true;
      const t0 = params.get("t0");
      if (t0) xtsT0Input.value = t0.trim().toUpperCase();
      if (params.has("steps")) xtsStepsInput.value = params.get("steps");
      selectAppTab("xts");
      runXts();
      return true;
    }
    return false;
  }

  return {
    onActivate(forcedTab) {
      if (forcedTab) {
        selectAppTab(forcedTab);
      } else {
        syncHeroBadge(activeApp);
        subtabsIndicator.update();
      }
      if (!restoredFromQuery) {
        const params = new URLSearchParams(location.search);
        if (params.has("app")) restoreShareState(params);
      }
    },
    /**
     * Serialize active `#applications` sub-tab state for a shareable URL.
     * @returns {{params: Record<string, string>, label: string}} Query params and toast label.
     */
    getShareState() {
      for (const field of subpanels[activeApp].querySelectorAll("form input, form textarea")) {
        if (field.type === "file" || (field === ghashBlocksInput && !field.value.trim())) continue;
        if (!field.validity.valid) throw new Error(field.validationMessage);
        validateExperimentField(field);
      }
      if (activeApp === "ecc") {
        return {
          params: {
            app: "ecc",
            curve: eccCurveSelect.value,
            na: String(eccNaInput.value || 5),
            nb: String(eccNbInput.value || 9),
          },
          label: "Applications (Binary ECC)",
        };
      }
      if (activeApp === "ghash") {
        const params = {
          app: "ghash",
          h: ghashHInput.value.trim().toUpperCase(),
        };
        const blocks = readGhashBlocks();
        if (blocks.length) params.blocks = blocks.join(",");
        return {
          params,
          label: "Applications (GCM / GHASH)",
        };
      }
      if (activeApp === "aes") {
        const params = {
          app: "aes",
          byte: aesByteInput.value.trim().toUpperCase(),
        };
        if (aesBaseSelect.value === "binary") params.base = "binary";
        return {
          params,
          label: "Applications (AES S-Box)",
        };
      }
      return {
        params: {
          app: "xts",
          t0: xtsT0Input.value.trim().toUpperCase(),
          steps: String(xtsStepsInput.value || 6),
        },
        label: "Applications (XTS-AES)",
      };
    },
    restoreShareState(params) {
      if (restoredFromQuery) return true;
      return restoreShareState(params);
    },
  };
}

/**
 * Initialize view navigation and the exploration & application labs (`#modulus`, `#applications`).
 *
 * @param {(path: string, data?: object) => Promise<any>} api - Shared JSON API helper.
 * @param {{startTour: (view: HTMLElement) => void, currentField: () => object | undefined, onLessonRoute?: (slug?: string) => void, onViewChange?: (viewName: string) => void, onError?: (msg: string, title?: string) => void}} hooks - Calculator, lesson, view-change & error alert hooks.
 * @returns {{getShareState: (view: string) => {params: Record<string, string>, label: string} | null, restoreFromURL: (view: string, params: URLSearchParams) => boolean}} Exploration controllers and share-link helpers.
 */
export function setupExplorations(api, { startTour, currentField, onLessonRoute, onViewChange, onError }) {
  const reportError = onError || ((msg, title) => showErrorPopup({ title, message: msg }));
  const apps = setupApplications(api, reportError);
  const modulusCtrl = setupModulus(api, currentField, reportError);
  setupNavigation(startTour, onLessonRoute, apps.onActivate, onViewChange);

  return {
    getShareState(view) {
      if (view === "modulus") return { params: modulusCtrl.getShareState(), label: "Modulus explorer" };
      if (view === "applications") return apps.getShareState();
      return null;
    },
    restoreFromURL(view, params) {
      if (view === "modulus") return modulusCtrl.restoreShareState(params);
      if (view === "applications") return apps.restoreShareState(params);
      return false;
    },
  };
}
