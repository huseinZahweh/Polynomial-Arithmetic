/**
 * @fileoverview Interactive per-view spotlight walkthroughs for the Finite Field Lab
 * with true HTML `<sup>`/`<sub>` math typography in tooltips.
 *
 * Original Author: Ali Zahreddine - Milestone 4, Integration & Milestone 6 (Waves 1-4).
 *
 * Provides contextual guided tours for all six lab views (Calculator, Lessons, Visual lab,
 * Field Quest, Modulus explorer, Applications), dynamically falling back to the
 * triggering action button whenever a step's result section has not yet been calculated, and
 * automatically re-highlighting newly rendered results on `lab:calculation-result` events.
 */

import { setMathText } from "./notation.js";

/**
 * Guided walkthrough steps for the main Calculator view.
 * Tuple shape: `[selector, title, description, fallback?, requiredChild?]`.
 * @type {Array<Array>}
 */
const calculatorSteps = [
  [".setting", "Choose a field",
    "The field degree m sets how many bits each element has (GF(2^m)), and the modulus m(x) updates to match. Hex, Binary and Polynomial change how values are written without changing them."],
  [".operands", "Enter the operands",
    "Type or paste A(x) and B(x) at any length. Spaces and line breaks between digits are ignored, and Enter calculates. Each box checks your input as you type and says what is wrong and where. For Reduce and Inverse, B shows the modulus m(x) instead. In fields up to 8 bits, the checkboxes toggle single coefficients."],
  [".calculator .section-head", "Generate or upload operands",
    "Random operands fills both boxes: Sparse gives few 1-bits, Dense gives many. Upload reads pairs from a .txt or .json file; if the file has several pairs, pick one from the list."],
  [".operations", "Pick an operation",
    "Add and Subtract are both XOR. Reduce computes A mod m(x). Multiply uses Shift-and-XOR, Inverse finds A^-1 with Extended Euclid, and Divide computes A × B^-1."],
  [".action", "Run the calculation",
    "Click Calculate or press Enter. If something can't be computed, such as the inverse of 0, an alert at the top explains why without hiding your inputs."],
  [".examples", "Try a textbook example",
    "Chapter 4 multiplies {57} × {83} in the 8-bit AES field, and Chapter 5 inverts {95}. Both run immediately."],
  ["#result", "Read, copy or export the answer",
    "The result appears untruncated in hex, binary and polynomial form, with a verification badge for Inverse and Divide and the time taken. Use Copy result, Back to inputs, or Export (Markdown or JSON)."],
  ["#trace-panel", "Follow every step",
    "Step view shows one step at a time next to the previous one. All steps grid shows every step as a card, and Classic table shows the textbook layout with a color legend. The playback controls work in Step view."],
  ["#trace-body", "See long values and the math behind a step",
    "In large fields, click any shortened value (marked ⤢) to open the Full Value Inspector with hex, binary, polynomial and Copy buttons. In Extended Euclid steps, click How Q / T1 / T2 / T3 is calculated; in multiplication steps, click Show Shift & XOR illustration."],
  ["#share", "Share a link to any page",
    "Share link copies a link that reopens this exact page: your calculation, lesson section, modulus check or application demo. Need help later? Close the tour and ask the guide (bottom right, or Guide in the header on phones)."],
];

/**
 * Walkthrough registry keyed by `data-lab-view` attribute name.
 * @type {Record<string, {name: string, fallback: [string, string], steps: Array<Array>}>}
 */
const walkthroughs = {
  calculator: {
    name: "Page walkthrough",
    fallback: ["#calculate", "Click Calculate to show this section."],
    steps: calculatorSteps,
  },
  lessons: {
    name: "Lessons walkthrough",
    fallback: ["#lesson-hub", "Select a lesson from the catalog."],
    steps: [
      ["#lesson-hub", "Choose a lesson topic",
        "Seven short visual lessons: what a Galois field is, XOR addition and subtraction, reduction, Shift-and-XOR multiplication, Extended Euclid (Table 4.7), division, and real cryptographic standards."],
      ["#lesson-subtabs", "Jump between lesson sections",
        "Jump straight to any section of the open lesson."],
      ["#lesson-stage", "Read and check yourself",
        "Read each section from top to bottom: the idea in words, the same idea in symbols, worked examples, and a quick self-check."],
      [".lesson-footer", "Move through the lessons",
        "Previous section and Next section move through all 7 lessons in order."],
    ],
  },
  visual: {
    name: "Visual lab walkthrough",
    fallback: ["#vl-explorer", "Use the interactive explorer below to inspect GF(2^m) elements."],
    steps: [
      ["#vl-path", "Five-screen guided intro",
        "Five short screens introduce bit tiles, XOR addition, reduction mod m(x), the powers of g, and why it all matters. Hide intro gives you more space."],
      [".vl-inputs", "Pick a field and two numbers",
        "Choose any textbook field from GF(2^2) to GF(2^8), enter A and B in hex, binary (0b...), or polynomial (x^k) notation, or click Random numbers / Swap A and B."],
      [".vl-numbers", "Toggle coefficient bit tiles live",
        "Click any bit tile on A or B to flip its coefficient and watch the polynomial, binary, hex, and generator power g^k update immediately."],
      ["#vl-relations", "Select +, ×, ÷, or A^-1",
        "Each relation card previews the live answer and switches the visual stage below between column XOR, Shift-and-XOR, and the 3D Powers of g ring."],
      [".vl-stage-controls", "Control playback or switch Visual / Classic",
        "Use Play, Step, Speed, or Shift-and-XOR vs. Powers of g here, or toggle Visual | Classic in the top bar to compare animations against static textbook tables. Click Open in Calculator to transfer these exact numbers."],
      ["#vl-caption", "Follow live step narration",
        "Every bit XOR, left shift, overflow reduction mod m(x), and exponent wrap-around is narrated live underneath the stage.",
        ["#vl-explorer", "Enter valid inputs above to see live step narration."]],
    ],
  },
  game: {
    name: "Field Quest walkthrough",
    fallback: [".fq-tabs", "Choose Bit Vault or Lightning Round."],
    steps: [
      [".fq-tabs", "Two ways to play",
        "Bit Vault is a puzzle about field moves. Lightning Round is a 60-second quiz. Your stars and best score are saved in this browser."],
      [".fq-levels", "Pick a level",
        "12 levels go from XOR in GF(2^4) up to xtime, MixColumns and the S-box in the AES field. Each level unlocks the next, and stars show how close you came to par."],
      [".fq-states", "Current value vs. vault code",
        "Turn the current value into the vault code. Tiles outlined in green already match the code."],
      [".fq-moves", "Play move cards",
        "Each card is a real field operation: XOR a key, multiply by x (watch the overflow reduction), multiply by a constant, invert, or the AES affine step. Keys 1-4 play them, U undoes and H gives a hint."],
      [".fq-log", "Read the math behind every move",
        "Every move is explained step by step, so you learn why the bits changed, not just that they did."],
      ["#fq-tab-quiz", "Then race the Lightning Round",
        "Answer as many questions as you can in 60 seconds. Streaks multiply your points, and every mistake is reviewed with its explanation."],
    ],
  },
  modulus: {
    name: "Modulus walkthrough",
    fallback: ["#modulus-form button[type=submit]", "Click Check irreducibility to see the result."],
    steps: [
      ["#modulus-form", "Choose a polynomial",
        "Enter a polynomial (x^k notation, hex or binary), generate a random one, load the calculator's modulus, or try the reducible x^8 + 1."],
      ["#modulus-result", "Read the irreducibility result",
        "An irreducible polynomial of degree m defines GF(2^m). A reducible polynomial has smaller factors, so some nonzero values have no inverse."],
      ["#modulus-witness .witness", "See two nonzero factors multiply to zero",
        "Each factor is nonzero. Their product equals the modulus and leaves remainder zero.",
        ["#modulus-example", "Click Try reducible x^8 + 1 to reveal the factors."]],
      ["#modulus-result details", "Read the GCD checkpoints",
        "Each row checks that gcd(f(x), x^(2^i) + x) = 1, which rules out irreducible factors of degree i. Checking up to floor(deg(f)/2) is enough to prove f(x) irreducible."],
    ],
  },
  applications: {
    name: "Applications walkthrough",
    fallback: ["#xts-form button[type=submit]", "Click Compute tweak chain to see the XTS-AES blocks."],
    steps: [
      ["#applications-subtabs", "Four applications, one tab each",
        "Four real standards built on GF(2^m): XTS-AES disk encryption and GCM / GHASH over GF(2^128), binary elliptic curves (a teaching curve and NIST B-163), and the AES S-box over GF(2^8)."],
      ["#xts-form", "Enter inputs or load a saved scenario",
        "Type or randomize the inputs. Export JSON and Import JSON save and reload a scenario on every tab, and GCM · GHASH also has Save key and Share key for the hash key H.",
        ["#app-tab-xts", "Select the XTS-AES sub-tab to inspect the 128-bit tweak multiplier."]],
      ["#xts-results", "Read the results",
        "XTS-AES highlights each x^128 overflow (XOR 0x87), Binary ECC verifies doubling, addition and the ECDH key, GCM · GHASH shows the block chain, and AES S-Box traces the inverse and the affine rows.",
        ["#xts-form button[type=submit]", "Click Compute tweak chain to display the 128-bit sector tweaks."]],
    ],
  },
};

/**
 * Wire up the floating `#page-tour` walkthrough panel, keyboard Escape handler, and event listeners.
 *
 * @returns {() => void} Cleanup function closing any active walkthrough (invoked on tab switches).
 */
export function setupPageTour() {
  const panel = document.getElementById("page-tour");
  const trigger = document.getElementById("tutorial-open");
  const heading = document.getElementById("tour-title");
  const description = document.getElementById("tour-description");
  const progress = document.getElementById("tour-progress");
  const previous = document.getElementById("tour-prev");
  const next = document.getElementById("tour-next");
  const concepts = document.getElementById("concepts-open");
  let index = 0;
  let highlight;
  let tour = walkthroughs.calculator;

  /**
   * Highlight and scroll to the current walkthrough step (or its fallback control if hidden).
   * @param {boolean} [scroll=true] - Whether to scroll the highlighted target into view.
   */
  function showStep(scroll = true) {
    const [selector, title, detail, fallback = tour.fallback, requiredChild] = tour.steps[index];
    const requested = document.querySelector(selector);
    const available = requested && !requested.closest("[hidden]") && (!requiredChild || requested.querySelector(requiredChild));
    const target = available ? requested : document.querySelector(fallback[0]);
    const moved = target !== highlight;
    if (moved) {
      highlight?.classList.remove("tour-highlight");
      highlight = target;
      highlight.classList.add("tour-highlight");
    }
    progress.textContent = tour.name + " · " + (index + 1) + " / " + tour.steps.length;
    setMathText(heading, title);
    setMathText(description, available ? detail : fallback[1] + " " + detail);
    previous.disabled = index === 0;
    next.textContent = index === tour.steps.length - 1 ? "Done" : "Next";
    if (scroll || moved) {
      const details = target.closest("details");
      if (details) details.open = true;
      target.scrollIntoView({ block: "start" });
    }
  }

  /**
   * Close the walkthrough panel, remove highlight outlines, and optionally restore focus.
   * @param {boolean} [restoreFocus=true] - Return keyboard focus to the Tutorial tour button.
   */
  function close(restoreFocus = true) {
    panel.hidden = true;
    highlight?.classList.remove("tour-highlight");
    highlight = undefined;
    if (restoreFocus) trigger.focus();
  }

  trigger.addEventListener("click", () => {
    const view = document.querySelector("[data-lab-view]:not([hidden])").dataset.labView;
    tour = walkthroughs[view] || walkthroughs.calculator;
    concepts.hidden = view !== "calculator";
    index = 0;
    panel.hidden = false;
    showStep();
    heading.focus({ preventScroll: true });
  });
  previous.addEventListener("click", () => {
    index -= 1;
    showStep();
    if (previous.disabled) next.focus({ preventScroll: true });
  });
  next.addEventListener("click", () => {
    if (index === tour.steps.length - 1) close();
    else {
      index += 1;
      showStep();
    }
  });
  document.getElementById("tour-close").addEventListener("click", () => close());
  // Re-evaluate step availability after any calculation finishes so results get highlighted live.
  document.addEventListener("lab:calculation-result", event => {
    if (!panel.hidden && !event.target.closest("[data-lab-view]").hidden) showStep(false);
  });
  document.addEventListener("keydown", event => {
    const errPopup = document.getElementById("error-popup");
    const openDialog = document.querySelector("dialog[open]");
    if (
      event.key === "Escape" &&
      !panel.hidden &&
      !openDialog &&
      errPopup?.hidden !== false
    ) {
      close();
    }
  });
  return () => close(false);
}
