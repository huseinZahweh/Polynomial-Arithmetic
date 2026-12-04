/**
 * @fileoverview Interactive per-view spotlight walkthroughs for the Finite Field Lab
 * with true HTML `<sup>`/`<sub>` math typography in tooltips.
 *
 * Original Author: Ali Zahreddine - Milestone 4, Integration & Milestone 6 (Waves 1-4).
 *
 * Walkthroughs follow visible controls in page order.
 */

import { setMathText } from "./notation.js";

/**
 * Guided walkthrough steps for the main Calculator view.
 * Tuple shape: `[selector, title, description]`.
 * @type {Array<Array>}
 */
const calculatorSteps = [
  [".setting", "Choose a field",
    "The field degree m sets how many bits each element has (GF(2^m)), and the modulus m(x) updates to match. Hex, Binary and Polynomial change how values are written without changing them."],
  [".examples", "Try a textbook example",
    "Chapter 4 multiplies {57} × {83} in the 8-bit AES field, and Chapter 5 inverts {95}. Both run immediately."],
  [".calculator .section-head", "Generate or upload operands",
    "Random operands fills both boxes: Sparse gives few 1-bits, Dense gives many. Upload reads pairs from a .txt or .json file; if the file has several pairs, pick one from the list."],
  [".operands", "Enter the operands",
    "Type or paste A(x) and B(x). Each box checks the notation as you type. For Reduce and Inverse, B shows the modulus. In small fields, the checkboxes toggle individual coefficients."],
  [".operations", "Pick an operation",
    "Add and Subtract are both XOR. Reduce computes A mod m(x). Multiply uses Shift-and-XOR, Inverse finds A^-1 with Extended Euclid, and Divide computes A × B^-1."],
  ["#calculate", "Run the calculation",
    "Click Calculate or press Enter. If something can't be computed, such as the inverse of 0, an alert at the top explains why without hiding your inputs."],
  ["#result", "Read, copy or export the answer",
    "The result appears untruncated in hex, binary and polynomial form, with a verification badge for Inverse and Divide and the time taken. Use Copy result, Back to inputs, or Export (Markdown or JSON)."],
  ["#trace-panel", "Follow every step",
    "Step view shows one step at a time next to the previous one. All steps grid shows every step as a card, and Classic table shows the textbook layout with a color legend. The playback controls work in Step view."],
  ["#trace-body", "See long values and the math behind a step",
    "In large fields, click any shortened value (marked ⤢) to open the Full Value Inspector with hex, binary, polynomial and Copy buttons. In Extended Euclid steps, click How Q / T1 / T2 / T3 is calculated; in multiplication steps, click Show Shift & XOR illustration."],
];

/**
 * Walkthrough registry keyed by `data-lab-view` attribute name.
 * @type {Record<string, {name: string, steps: Array<Array>}>}
 */
const walkthroughs = {
  home: {
    name: "Homepage walkthrough",
    steps: [
      ["#share", "Share link", "Use Share link in the top bar to copy a direct link to the page you are on. In the Calculator, Lessons, Visual lab, Modulus explorer, and Applications, the link carries your active field, sub-tab, and inputs."],
      ["#home-cryptography", "Connect the math to encryption", "See where the same bit-by-bit addition rule appears when AES combines data with a key."],
      ["#home-outcomes", "Preview what you’ll learn", "Follow the learning path from reading a bit string to tracing how AES transforms a byte."],
      ["#home-directory", "Choose a section", "Each link describes a different way to learn or experiment. Select one to open that part of the lab."],
      ["#home-tools", "Get help as you work", "Ask the guide opens a conversation, Tutorial tour walks through the current page, and Share link copies a link to your work."],
      ["#home-guide", "Ask the guide", "Click Ask the guide here, or use the floating Ask the guide button in the bottom-right corner on any page (Guide button in the top bar on phones), to ask questions, open tools, or run calculations."],
    ],
  },
  calculator: {
    name: "Calculator walkthrough",
    steps: calculatorSteps,
  },
  lessons: {
    name: "Lessons walkthrough",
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
    steps: [
      ["#vl-path", "Five-screen guided intro",
        "Five short screens introduce bit tiles, XOR addition, reduction mod m(x), the powers of g, and why it all matters. Hide intro gives you more space."],
      [".vl-inputs", "Pick a field and two numbers",
        "Choose any textbook field from GF(2^2) to GF(2^8), enter A and B in hex, binary (0b...), or polynomial (x^k) notation, or click Random numbers / Swap A and B."],
      [".vl-numbers", "Toggle coefficient bit tiles live",
        "Click any bit tile on A or B to flip its coefficient and watch the polynomial, binary, hex, and generator power g^k update immediately."],
      ["#vl-relations", "Select +, ×, ÷, or A^-1",
        "Each relation card previews the live answer and switches the visual stage below between column XOR, Shift-and-XOR, and the Powers of g multiplication clock."],
      [".vl-stage-controls", "Control playback or switch Visual / Classic",
        "Use Play, Step, Speed, or Shift-and-XOR vs. Powers of g here, or toggle Visual | Classic in the top bar to compare animations against static textbook tables. Click Open in Calculator to transfer these exact numbers."],
      ["#vl-caption", "Follow live step narration",
        "Every bit XOR, left shift, overflow reduction mod m(x), and exponent wrap-around is narrated live underneath the stage."],
    ],
  },
  game: {
    name: "Field Quest walkthrough",
    steps: [
      [".fq-tabs", "Three ways to play",
        "Bit Vault is a puzzle about field moves. Bit Runner is a 2D game: match each gate's bits with XOR and × x before it arrives. Lightning Round is a 60-second quiz. Your stars and best scores are saved in this browser."],
      [".fq-levels", "Pick a level",
        "12 levels go from XOR in GF(2^4) up to xtime, MixColumns and the S-box in the AES field. Each level unlocks the next, and stars show how close you came to par."],
      [".fq-states", "Current value vs. vault code",
        "Turn the current value into the vault code. Tiles outlined in green already match the code."],
      [".fq-moves", "Play move cards",
        "Each card is a real field operation: XOR a key, multiply by x (watch the overflow reduction), multiply by a constant, invert, or the AES affine step. Keys 1-4 play them, U undoes and H gives a hint."],
      [".fq-log", "Read the math behind every move",
        "Every move is explained step by step, so you learn why the bits changed, not just that they did."],
    ],
  },
  modulus: {
    name: "Modulus walkthrough",
    steps: [
      ["#modulus-form", "Choose a polynomial",
        "Enter a polynomial (x^k notation, hex or binary), generate a random one, load the calculator's modulus, or try the reducible x^8 + 1."],
      ["#modulus-result", "Read the irreducibility result",
        "An irreducible polynomial of degree m defines GF(2^m). A reducible polynomial has smaller factors, so some nonzero values have no inverse."],
      ["#modulus-witness .witness", "See two nonzero factors multiply to zero",
        "Each factor is nonzero. Their product equals the modulus and leaves remainder zero."],
      ["#modulus-result details", "Read the GCD checkpoints",
        "Each row checks that gcd(f(x), x^(2^i) + x) = 1, which rules out irreducible factors of degree i. Checking up to floor(deg(f)/2) is enough to prove f(x) irreducible."],
    ],
  },
  applications: {
    name: "Applications walkthrough",
    steps: [
      ["#applications-subtabs", "Four applications, one tab each",
        "Four real standards built on GF(2^m): XTS-AES disk encryption and GCM / GHASH over GF(2^128), binary elliptic curves (a teaching curve and NIST B-163), and the AES S-box over GF(2^8)."],
    ],
  },
};

/**
 * Wire up the floating `#page-tour` walkthrough panel, keyboard Escape handler, and event listeners.
 *
 * @returns {(view: HTMLElement) => void} Highlight the tour button for a newly opened page.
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
  const frame = document.createElement("span");
  frame.className = "tour-frame";
  frame.hidden = true;
  frame.setAttribute("aria-hidden", "true");
  const arrow = document.createElement("span");
  arrow.className = "tour-arrow";
  arrow.setAttribute("aria-hidden", "true");
  frame.append(arrow);
  const layer = document.createElement("div");
  layer.className = "tour-layer";
  layer.append(frame);
  document.body.append(layer);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const introductions = {
    home: "Start here to see how polynomial addition works and why it matters in cryptography.",
    calculator: "Choose a field, enter polynomials, and follow the arithmetic from inputs to a verified result.",
    lessons: "Work through seven lessons in order or choose a topic. Each section combines an explanation, worked examples, and a self-check.",
    visual: "Explore how bits represent a field element, then watch those bits change during a calculation.",
    game: "Practice field operations by solving Bit Vault puzzles, running Bit Runner, or answering Lightning Round questions.",
    modulus: "Test whether a polynomial defines a finite field and inspect the evidence behind the verdict.",
    applications: "Explore how finite-field arithmetic is used in disk encryption, elliptic curves, authentication, and the AES S-box.",
  };
  let page;
  let steps = [];
  let index = 0;
  let highlight;
  let refreshId;
  let panelTransition;

  function visibleSteps() {
    const view = page.dataset.labView;
    const title = page.querySelector("h1");
    const entries = [...walkthroughs[view].steps];
    if (view === "applications") {
      const tab = page.querySelector("[data-app-tab][aria-selected=true]").dataset.appTab;
      const [result, explanation] = {
        xts: ["xts-results", "Read the tweaks in order. Each row shows a shift and any reduction."],
        ecc: ["ecc-results", "Follow point addition and doubling, then compare Alice and Bob’s shared secrets."],
        aes: ["aes-result", "Follow the input through inversion and the affine transformation to its substituted byte."],
        ghash: ["ghash-results", "Read down the block chain to see each XOR, multiplication, and running GHASH value."],
      }[tab];
      entries.push(["#" + tab + "-form", "Set up the experiment", "Enter the inputs, randomize, or click Upload to import a .txt or .json file, then run the experiment."],
        ["#" + result, "Read, copy, or export the results", explanation + " Use Copy result or Export (Markdown or JSON) in the result header."]);
    } else if (view === "game") {
      entries.push([".fq-quiz", "Play the Lightning Round", "Choose timed play or practice. Answer questions, get feedback, and review your mistakes."],
        [".fq-runner", "Run with Bit Runner", "Press ⊕ key (1) or × x (2) to make the robot's bits match the gate before it arrives. Every move shows its math below the track."]);
    }
    const resolveTarget = selector => page.querySelector(selector) || (selector.startsWith("#") ? document.querySelector(selector) : null);
    const controls = entries.map(([selector, label, detail]) => ({ target: resolveTarget(selector), label, detail }))
      .filter(({ target }) => target?.getClientRects().length);
    return [{ target: trigger, label: title.textContent, detail: introductions[view] }, ...controls];
  }

  function fitFrame(target) {
    const rect = target.getBoundingClientRect();
    frame.style.transform = "translate(" + (rect.left + scrollX - 4) + "px," + (rect.top + scrollY - 4) + "px)";
    frame.style.width = rect.width + 8 + "px";
    frame.style.height = rect.height + 8 + "px";
  }

  function positionFrame() {
    frame.classList.toggle("is-masthead-target", highlight !== trigger && Boolean(highlight?.closest(".masthead")));
    if (highlight === trigger) {
      if (frame.parentElement !== trigger) {
        frame.removeAttribute("style");
        trigger.append(frame);
      }
    } else {
      if (frame.parentElement === trigger) {
        layer.append(frame);
        fitFrame(trigger);
        // Start the transition at the button when moving into document coordinates.
        frame.getBoundingClientRect();
      }
      fitFrame(highlight);
    }
  }

  function highlightTarget(target, scroll = false) {
    if (highlight !== target) {
      highlight?.classList.remove("tour-highlight");
      highlight = target;
      target.classList.add("tour-highlight");
    }
    if (scroll) {
      const details = target.closest("details");
      if (details) details.open = true;
      const behavior = reducedMotion.matches ? "instant" : "smooth";
      if (target === trigger || target.closest(".masthead")) window.scrollTo({ top: 0, behavior });
      else target.scrollIntoView({ block: "start", behavior });
    }
    positionFrame();
    frame.hidden = false;
  }

  function showStep(scroll = true) {
    const { target, label, detail } = steps[index];
    if (scroll && highlight && highlight !== target && !reducedMotion.matches) {
      const forward = highlight.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING;
      panelTransition?.cancel();
      panelTransition = panel.animate(
        [{ transform: "translateY(" + (forward ? -12 : 12) + "px)" }, { transform: "translateY(0)" }],
        { duration: 260, easing: "ease-out" }
      );
    }
    if (highlight !== target) {
      setMathText(heading, label);
      setMathText(description, detail);
    }
    progress.textContent = walkthroughs[page.dataset.labView].name + " · " + (index + 1) + " / " + steps.length;
    previous.disabled = index === 0;
    next.textContent = index === steps.length - 1 ? "Done" : "Next";
    highlightTarget(target, scroll);
  }

  function refresh() {
    cancelAnimationFrame(refreshId);
    refreshId = requestAnimationFrame(() => {
      if (panel.hidden) return;
      steps = visibleSteps();
      const current = steps.findIndex(step => step.target === highlight);
      index = current >= 0 ? current : Math.min(index, steps.length - 1);
      showStep(false);
    });
  }

  const observer = new MutationObserver(refresh);
  const resize = new ResizeObserver(refresh);
  function close(restoreFocus = true) {
    panelTransition?.cancel();
    observer.disconnect();
    resize.disconnect();
    cancelAnimationFrame(refreshId);
    panel.hidden = frame.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    highlight?.classList.remove("tour-highlight");
    highlight = undefined;
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }

  trigger.addEventListener("click", () => {
    close(false);
    concepts.hidden = page.dataset.labView !== "calculator";
    steps = visibleSteps();
    index = 0;
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    showStep();
    observer.observe(page, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "open", "aria-selected"] });
    resize.observe(page);
    heading.focus({ preventScroll: true });
  });
  previous.addEventListener("click", () => {
    if (index > 0) index--;
    showStep();
    if (previous.disabled) next.focus({ preventScroll: true });
  });
  next.addEventListener("click", () => {
    if (index === steps.length - 1) close();
    else {
      index++;
      showStep();
    }
  });
  document.getElementById("tour-close").addEventListener("click", () => close());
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
  return view => {
    close(false);
    page = view;
    highlightTarget(trigger);
  };
}
