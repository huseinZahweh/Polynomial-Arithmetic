/**
 * @fileoverview Field Quest: a learning game for GF(2^m) arithmetic (view `#game`).
 *
 * Three modes, all running fully in the browser:
 *   - **Bit Vault**: a puzzle. Turn the current value into the vault code using field moves
 *     (XOR a key, multiply by x, multiply by a constant, invert, AES affine step). Every move
 *     prints the exact math, including the overflow reduction by m(x). Par is the true minimum
 *     number of moves, found by breadth-first search over the field's elements.
 *   - **Bit Runner** (`runner.js`): a 2D runner; match each gate's bits with XOR and × x in time.
 *   - **Lightning Round**: a 60-second multiple-choice quiz (XOR, multiply-by-x, notation,
 *     degree, inverses, irreducibility, AES xtime) with streak multipliers and a mistake review.
 *
 * Progress (stars, unlocked levels, best score) is stored in localStorage.
 */

import { setMathText } from "./notation.js";
import { setupRunner } from "./runner.js";

const STORE_KEY = "ffl-field-quest-v1";
const QUIZ_SECONDS = 60;

/* ------------------------------------------------------------------ math */

const FIELDS = {
  4: { m: 4, mod: 0x13, poly: "x^4 + x + 1", name: "GF(2^4)" },
  8: { m: 8, mod: 0x11b, poly: "x^8 + x^4 + x^3 + x + 1", name: "GF(2^8) · AES" },
};

const bin = (v, m) => v.toString(2).padStart(m, "0");
const hex = (v, m) => v.toString(16).toUpperCase().padStart(Math.ceil(m / 4), "0");

/** Algebraic form, e.g. 0b1011 -> "x^3 + x + 1". */
function poly(v) {
  if (!v) return "0";
  const terms = [];
  for (let k = 15; k >= 0; k -= 1) {
    if ((v >> k) & 1) terms.push(k === 0 ? "1" : k === 1 ? "x" : "x^" + k);
  }
  return terms.join(" + ");
}

/** Shift-and-XOR multiplication modulo the field polynomial. */
function gmul(a, b, f) {
  let result = 0;
  let t = a;
  while (b) {
    if (b & 1) result ^= t;
    b >>= 1;
    t <<= 1;
    if (t >> f.m) t ^= f.mod;
  }
  return result;
}

/** Multiplicative inverse by search (fields here have at most 256 elements); 0 maps to 0. */
function ginv(a, f) {
  if (!a) return 0;
  for (let x = 1; x < 1 << f.m; x += 1) if (gmul(a, x, f) === 1) return x;
  return 0;
}

/** AES affine map: b XOR rotl1..rotl4(b) XOR 0x63. */
function affine(b) {
  let r = b;
  for (let s = 1; s <= 4; s += 1) r ^= ((b << s) | (b >> (8 - s))) & 0xff;
  return r ^ 0x63;
}

/* ----------------------------------------------------------------- moves */

/**
 * Apply one Bit Vault move and describe it.
 * @returns {{value: number, text: string}} New value and a one-line explanation (math text).
 */
function applyMove(move, v, f) {
  const B = x => bin(x, f.m);
  const H = x => "{" + hex(x, f.m) + "}";
  switch (move.kind) {
    case "xor": {
      const r = v ^ move.k;
      return { value: r, text: B(v) + " ⊕ " + B(move.k) + " = " + B(r) + ": matching 1s cancel (1 ⊕ 1 = 0)." };
    }
    case "mulx": {
      const shifted = v << 1;
      if (shifted >> f.m) {
        const r = shifted ^ f.mod;
        return {
          value: r,
          text: B(v) + " × x = " + bin(shifted, f.m + 1) + ": the top bit overflowed into x^" + f.m +
            ", so XOR m(x) = " + bin(f.mod, f.m + 1) + " → " + B(r) + ".",
        };
      }
      return { value: shifted, text: B(v) + " × x = " + B(shifted) + ": shift left, no overflow." };
    }
    case "mul": {
      const r = gmul(v, move.k, f);
      const parts = [];
      for (let i = 0; i < f.m; i += 1) if ((move.k >> i) & 1) parts.push(H(gmul(v, 1 << i, f)));
      return {
        value: r,
        text: H(v) + " × " + H(move.k) + " = " + parts.join(" ⊕ ") + " = " + H(r) +
          ": Shift-and-XOR adds v·x^i for each 1-bit of " + H(move.k) + ".",
      };
    }
    case "inv": {
      if (!v) return { value: 0, text: "0 has no inverse; it stays 0 (as in the AES S-box)." };
      const r = ginv(v, f);
      return { value: r, text: H(v) + "^-1 = " + H(r) + " because " + H(v) + " × " + H(r) + " = {01} (Extended Euclid)." };
    }
    case "affine": {
      const r = affine(v);
      return { value: r, text: "affine(" + H(v) + ") = " + H(r) + ": XOR with its 4 left rotations and {63}." };
    }
    default:
      return { value: v, text: "" };
  }
}

/** Label and caption for a move card. */
function moveLabel(move, f) {
  switch (move.kind) {
    case "xor": return { label: "⊕ " + bin(move.k, f.m), caption: "XOR key" };
    case "mulx": return { label: "× x", caption: "shift left" };
    case "mul": return { label: "× " + (f.m === 8 ? "{" + hex(move.k, 8) + "}" : bin(move.k, f.m)), caption: "multiply" };
    case "inv": return { label: "x^-1", caption: "inverse" };
    case "affine": return { label: "Affine", caption: "AES S-box step" };
    default: return { label: "?", caption: "" };
  }
}

/** Breadth-first search: minimum moves from `start` to `target`, plus the first move of a best path. */
function solve(start, target, moves, f) {
  if (start === target) return { par: 0, first: -1 };
  const seen = new Map([[start, { depth: 0, first: -1 }]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const v = queue[head];
    const info = seen.get(v);
    for (let i = 0; i < moves.length; i += 1) {
      const w = applyMove(moves[i], v, f).value;
      if (seen.has(w)) continue;
      const next = { depth: info.depth + 1, first: info.first === -1 ? i : info.first };
      if (w === target) return { par: next.depth, first: next.first };
      seen.set(w, next);
      queue.push(w);
    }
  }
  return { par: Infinity, first: -1 };
}

/* ---------------------------------------------------------------- levels */

const LEVELS = [
  { name: "First key", m: 4, start: 0b0101, target: 0b1100, moves: [{ kind: "xor", k: 0b1001 }],
    intro: "Adding in GF(2^m) is XOR. Add the key to open the vault.",
    learn: "Addition = bitwise XOR, with no carries." },
  { name: "Two keys", m: 4, start: 0b0000, target: 0b0110, moves: [{ kind: "xor", k: 0b0011 }, { kind: "xor", k: 0b0101 }],
    intro: "Two keys this time. Does the order matter?",
    learn: "XOR is commutative, and a key used twice cancels itself (A ⊕ A = 0)." },
  { name: "Shift left", m: 4, start: 0b0011, target: 0b1100, moves: [{ kind: "mulx" }],
    intro: "× x moves every bit one place left: every exponent goes up by 1.",
    learn: "Multiplying by x is a left shift." },
  { name: "Overflow!", m: 4, start: 0b1000, target: 0b0011, moves: [{ kind: "mulx" }],
    intro: "The top bit is set. Shifting it creates x^4, which isn't allowed in GF(2^4)…",
    learn: "On overflow, XOR m(x) = x^4 + x + 1: so x^4 becomes x + 1." },
  { name: "Shift and key", m: 4, start: 0b0110, target: 0b0101, moves: [{ kind: "mulx" }, { kind: "xor", k: 0b0001 }],
    intro: "Combine shifting and XOR. Watch for the overflow.",
    learn: "Mixing × x and ⊕ is how Shift-and-XOR multiplication works." },
  { name: "Round the ring", m: 4, start: 0b0001, target: 0b1001, moves: [{ kind: "mulx" }, { kind: "xor", k: 0b0001 }],
    intro: "Powers of x visit every nonzero value, because x^4 + x + 1 is primitive. Find a shortcut.",
    learn: "Repeated × x walks the field's multiplicative cycle (x^15 = 1)." },
  { name: "Times three", m: 4, start: 0b0111, target: 0b1110, moves: [{ kind: "mul", k: 0b0011 }, { kind: "xor", k: 0b0100 }],
    intro: "× 0011 means × (x + 1): shift, then add the original.",
    learn: "v × (x + 1) = (v × x) ⊕ v." },
  { name: "Inverse key", m: 4, start: 0b0111, target: 0b1100, moves: [{ kind: "inv" }, { kind: "mulx" }],
    intro: "x^-1 jumps to the value whose product with the current one is 1.",
    learn: "Every nonzero element has an inverse, found by Extended Euclid." },
  { name: "AES xtime", m: 8, start: 0x87, target: 0x15, moves: [{ kind: "mulx" }],
    intro: "Welcome to the AES field GF(2^8). Multiply {87} by {02}.",
    learn: "{87} · {02} overflows, so XOR {11B}: the result is {15}, as in AES MixColumns." },
  { name: "MixColumns", m: 8, start: 0x57, target: 0xe9, moves: [{ kind: "mulx" }, { kind: "mul", k: 0x03 }],
    intro: "MixColumns multiplies bytes by {02} and {03}. Reach {E9}.",
    learn: "{57} · {02} · {03} = {E9}. Field multiplication is associative and commutative." },
  { name: "Forge the S-box", m: 8, start: 0x53, target: 0xed, moves: [{ kind: "inv" }, { kind: "affine" }, { kind: "mulx" }],
    intro: "Build the AES S-box output for byte {53}.",
    learn: "S-box(b) = affine(b^-1): {53} → {CA} → {ED}." },
  { name: "Master vault", m: 8, start: 0x95, target: 0x01, moves: [{ kind: "mulx" }, { kind: "mul", k: 0x03 }, { kind: "inv" }, { kind: "xor", k: 0x8a }],
    intro: "The final vault. Clue: in AES, {95}^-1 = {8A}.",
    learn: "You used XOR, xtime, multiplication and inversion together: the whole toolkit of AES and ECC." },
].map((level, index) => {
  const field = FIELDS[level.m];
  const { par } = solve(level.start, level.target, level.moves, field);
  return { ...level, id: index + 1, field, par, limit: par + 6 };
});

/* ------------------------------------------------------------- utilities */

const $ = id => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function mathEl(tag, className, text) {
  const node = el(tag, className);
  setMathText(node, text);
  return node;
}

function loadProgress() {
  try {
    const data = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    return { stars: data.stars || {}, best: data.best || 0, bestStreak: data.bestStreak || 0 };
  } catch {
    return { stars: {}, best: 0, bestStreak: 0 };
  }
}

function saveProgress(progress) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(progress)); } catch { /* storage blocked */ }
}

const starText = n => "★".repeat(n) + "☆".repeat(3 - n);
const random = n => Math.floor(Math.random() * n);
const shuffle = list => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = random(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/** Bit tiles (MSB left), highlighting bits that already match `compare`. */
function bitTiles(value, m, compare = null, label = "") {
  const row = el("div", "fq-tiles");
  row.setAttribute("role", "img");
  row.setAttribute("aria-label", label + " " + bin(value, m));
  for (let i = m - 1; i >= 0; i -= 1) {
    const on = (value >> i) & 1;
    const tile = el("span", "fq-tile" + (on ? " on" : ""));
    if (compare !== null) tile.classList.add(((compare >> i) & 1) === on ? "match" : "differ");
    tile.append(el("b", "", String(on)));
    const exp = el("small");
    setMathText(exp, i === 0 ? "1" : i === 1 ? "x" : "x^" + i);
    tile.append(exp);
    row.append(tile);
  }
  return row;
}

/* ------------------------------------------------------------- Bit Vault */

function setupVault(root, progress, announce) {
  let level = LEVELS[0];
  let value = level.start;
  let history = [];
  let solved = false;

  const unlocked = id => id === 1 || (progress.stars[id - 1] || 0) > 0;
  const firstOpen = () => (LEVELS.find(l => unlocked(l.id) && !progress.stars[l.id]) || LEVELS[LEVELS.length - 1]);

  root.replaceChildren();
  const layout = el("div", "fq-vault");
  const sidebar = el("aside", "fq-levels panel");
  sidebar.setAttribute("aria-label", "Levels");
  const board = el("section", "fq-board panel");
  board.setAttribute("aria-live", "polite");
  layout.append(sidebar, board);
  root.append(layout);

  function renderLevels() {
    sidebar.replaceChildren();
    const head = el("div", "fq-levels-head");
    head.append(el("h2", "", "Levels"));
    const total = LEVELS.reduce((sum, l) => sum + (progress.stars[l.id] || 0), 0);
    head.append(el("span", "fq-star-total", "★ " + total + " / " + LEVELS.length * 3));
    sidebar.append(head);
    const grid = el("div", "fq-level-grid");
    for (const l of LEVELS) {
      const open = unlocked(l.id);
      const button = el("button", "fq-level" + (l.id === level.id ? " is-active" : "") + (open ? "" : " is-locked"));
      button.type = "button";
      button.disabled = !open;
      button.setAttribute("aria-current", l.id === level.id ? "true" : "false");
      button.setAttribute("aria-label", "Level " + l.id + ", " + l.name + (open ? ", " + (progress.stars[l.id] || 0) + " of 3 stars" : ", locked"));
      button.append(el("span", "fq-level-num", String(l.id)));
      const name = el("span", "fq-level-name", l.name);
      button.append(name);
      button.append(el("span", "fq-level-stars", open ? starText(progress.stars[l.id] || 0) : "🔒"));
      button.addEventListener("click", () => start(l));
      grid.append(button);
    }
    sidebar.append(grid);
    // On phones the levels form one sideways row: keep the active level visible.
    requestAnimationFrame(() => {
      const active = grid.querySelector(".is-active");
      if (active && grid.scrollWidth > grid.clientWidth) {
        grid.scrollLeft = active.offsetLeft - (grid.clientWidth - active.offsetWidth) / 2;
      }
    });
    const fieldNote = el("p", "meta fq-field-note");
    setMathText(fieldNote, "Levels 1-8: GF(2^4) with m(x) = x^4 + x + 1. Levels 9-12: the AES field GF(2^8).");
    sidebar.append(fieldNote);
  }

  function renderBoard(lastText = "") {
    const f = level.field;
    board.replaceChildren();

    const head = el("div", "fq-board-head");
    const title = el("div");
    title.append(el("p", "fq-kicker", "Level " + level.id + " of " + LEVELS.length));
    title.append(el("h2", "", level.name));
    head.append(title);
    head.append(mathEl("span", "fq-field-badge", f.name + " · m(x) = " + f.poly));
    board.append(head);
    board.append(mathEl("p", "fq-intro", level.intro));

    const states = el("div", "fq-states");
    const current = el("div", "fq-state");
    current.append(el("span", "fq-state-label", "Current value"));
    current.append(bitTiles(value, f.m, level.target, "Current value"));
    current.append(mathEl("p", "fq-state-meta", "{" + hex(value, f.m) + "} = " + poly(value)));
    const target = el("div", "fq-state is-target");
    target.append(el("span", "fq-state-label", "Vault code"));
    target.append(bitTiles(level.target, f.m, null, "Vault code"));
    target.append(mathEl("p", "fq-state-meta", "{" + hex(level.target, f.m) + "} = " + poly(level.target)));
    states.append(current, el("span", "fq-arrow", "→"), target);
    board.append(states);

    const used = history.length;
    const stats = el("div", "fq-stats");
    stats.append(el("span", "", "Moves " + used), el("span", "", "Par " + level.par), el("span", "", "Limit " + level.limit));
    board.append(stats);

    const outOfMoves = !solved && used >= level.limit;
    const cards = el("div", "fq-moves");
    cards.setAttribute("role", "group");
    cards.setAttribute("aria-label", "Moves");
    level.moves.forEach((move, index) => {
      const { label, caption } = moveLabel(move, f);
      const card = el("button", "fq-move");
      card.type = "button";
      card.disabled = solved || outOfMoves;
      card.dataset.key = String(index + 1);
      card.append(el("kbd", "", String(index + 1)));
      card.append(mathEl("strong", "", label));
      card.append(el("small", "", caption));
      card.setAttribute("aria-label", "Move " + (index + 1) + ": " + caption + " " + label.replace("^-1", " inverse"));
      card.addEventListener("click", () => play(index));
      cards.append(card);
    });
    board.append(cards);

    const tools = el("div", "fq-tools");
    const undo = el("button", "outline", "Undo");
    undo.type = "button";
    undo.disabled = !used || solved;
    undo.addEventListener("click", undoMove);
    const reset = el("button", "outline", "Reset");
    reset.type = "button";
    reset.disabled = !used;
    reset.addEventListener("click", () => start(level));
    const hint = el("button", "quiet", "Hint");
    hint.type = "button";
    hint.disabled = solved || outOfMoves;
    hint.addEventListener("click", showHint);
    tools.append(undo, reset, hint);
    board.append(tools);

    if (solved) {
      const earned = used <= level.par ? 3 : used <= level.par + 2 ? 2 : 1;
      const win = el("div", "fq-result is-win");
      win.append(el("p", "fq-result-stars", starText(earned)));
      win.append(el("h3", "", "Vault open in " + used + (used === 1 ? " move" : " moves") + (earned === 3 ? ", a perfect solve!" : "")));
      win.append(mathEl("p", "", "What you learned: " + level.learn));
      if (earned < 3) win.append(el("p", "meta", "Par is " + level.par + ". Replay for 3 stars."));
      const actions = el("div", "fq-tools");
      const next = LEVELS[level.id];
      if (next) {
        const nextBtn = el("button", "primary", "Next level →");
        nextBtn.type = "button";
        nextBtn.addEventListener("click", () => start(next));
        actions.append(nextBtn);
      } else {
        actions.append(el("p", "fq-complete", "You opened every vault. Try the Lightning Round next!"));
      }
      const replay = el("button", "outline", "Replay");
      replay.type = "button";
      replay.addEventListener("click", () => start(level));
      actions.append(replay);
      win.append(actions);
      board.append(win);
    } else if (outOfMoves) {
      const lose = el("div", "fq-result is-lose");
      lose.append(el("h3", "", "Out of moves"));
      lose.append(el("p", "", "The vault stays shut. Undo some moves or reset. Hint shows the best next move."));
      board.append(lose);
    }

    const logBox = el("div", "fq-log");
    logBox.append(el("h3", "", "What happened"));
    const list = el("ol");
    if (!history.length) list.append(el("li", "fq-log-empty", "Pick a move card. Each step's math appears here."));
    for (const entry of history) list.append(mathEl("li", "", entry.text));
    logBox.append(list);
    board.append(logBox);
    if (lastText) announce(lastText);
  }

  function start(next) {
    level = next;
    value = level.start;
    history = [];
    solved = false;
    renderLevels();
    renderBoard();
  }

  function play(index) {
    if (solved || history.length >= level.limit) return;
    const step = applyMove(level.moves[index], value, level.field);
    history.push({ before: value, text: step.text });
    value = step.value;
    if (value === level.target) {
      solved = true;
      const earned = history.length <= level.par ? 3 : history.length <= level.par + 2 ? 2 : 1;
      progress.stars[level.id] = Math.max(progress.stars[level.id] || 0, earned);
      saveProgress(progress);
      renderLevels();
    }
    renderBoard(solved ? "Vault open! " + starText(progress.stars[level.id]) : step.text);
  }

  function undoMove() {
    const last = history.pop();
    if (last) value = last.before;
    renderBoard("Undone.");
  }

  function showHint() {
    const { first, par } = solve(value, level.target, level.moves, level.field);
    if (first < 0 || par === Infinity) return;
    const card = board.querySelectorAll(".fq-move")[first];
    card?.classList.add("is-hinted");
    card?.focus();
    const { label } = moveLabel(level.moves[first], level.field);
    const note = board.querySelector(".fq-hint") || el("p", "fq-hint");
    setMathText(note, "Hint: play " + label + ". The vault is " + par + (par === 1 ? " move" : " moves") + " away.");
    board.querySelector(".fq-tools").after(note);
    announce(note.textContent);
  }

  function onKey(event) {
    if (event.key === "u" || event.key === "U") { if (history.length && !solved) undoMove(); return true; }
    if (event.key === "h" || event.key === "H") { showHint(); return true; }
    const index = Number(event.key) - 1;
    if (Number.isInteger(index) && index >= 0 && index < level.moves.length) { play(index); return true; }
    return false;
  }

  start(firstOpen());
  return { onKey, refresh: () => { renderLevels(); renderBoard(); } };
}

/* ------------------------------------------------------- Lightning Round */

const F4 = FIELDS[4];
const F8 = FIELDS[8];

/** Pick distinct wrong answers produced by `make`, never equal to the correct one. */
function distractors(correct, make, count = 3) {
  const out = new Set();
  for (let tries = 0; out.size < count && tries < 60; tries += 1) {
    const candidate = make();
    if (candidate !== correct) out.add(candidate);
  }
  return [...out];
}

function question(options, correct, prompt, explain, topic) {
  const all = shuffle([correct, ...options]);
  return { prompt, options: all, answer: all.indexOf(correct), explain, topic };
}

const QUESTION_TYPES = [
  function xor4() {
    const a = random(16);
    const b = random(16);
    const r = a ^ b;
    const wrong = distractors(bin(r, 4), () => bin([a | b, a & b, (a + b) & 15, r ^ (1 << random(4))][random(4)], 4));
    return question(wrong, bin(r, 4), bin(a, 4) + " ⊕ " + bin(b, 4) + " = ?",
      bin(a, 4) + " ⊕ " + bin(b, 4) + " = " + bin(r, 4) + ": matching bits cancel, and there are no carries.", "XOR");
  },
  function mulx4() {
    const v = 8 + random(8); // top bit set, so the shift always overflows
    const r = gmul(v, 2, F4);
    const wrong = distractors(bin(r, 4), () => bin([(v << 1) & 15, r ^ (1 << random(4)), (v >> 1), v ^ 3][random(4)], 4));
    return question(wrong, bin(r, 4), "In GF(2^4) with m(x) = x^4 + x + 1: " + bin(v, 4) + " × x = ?",
      bin(v, 4) + " << 1 = " + bin(v << 1, 5) + ", which overflows, so XOR 10011 → " + bin(r, 4) + ".", "Multiply by x");
  },
  function hexToPoly() {
    const v = 1 + random(255);
    const correct = poly(v);
    const wrong = distractors(correct, () => poly(v ^ (1 << random(8)) || 1));
    return question(wrong, correct, "{" + hex(v, 8) + "} as a polynomial is…",
      "{" + hex(v, 8) + "} = " + bin(v, 8) + ": each 1-bit at position i gives x^i, so " + correct + ".", "Notation");
  },
  function polyToHex() {
    const v = 1 + random(255);
    const correct = "{" + hex(v, 8) + "}";
    const wrong = distractors(correct, () => "{" + hex(v ^ (1 << random(8)) || 1, 8) + "}");
    return question(wrong, correct, poly(v) + " in hex is…",
      poly(v) + " sets bits " + bin(v, 8) + ", which is " + correct + ".", "Notation");
  },
  function degree() {
    const v = 2 + random(254);
    const d = v.toString(2).length - 1;
    const wrong = distractors(String(d), () => String([d + 1, d - 1, v.toString(2).replace(/0/g, "").length, d + 2][random(4)]));
    return question(wrong, String(d), "What is the degree of " + poly(v) + "?",
      "The degree is the highest power present: " + d + ".", "Degree");
  },
  function inverse4() {
    const v = 2 + random(14);
    const r = ginv(v, F4);
    const wrong = distractors(bin(r, 4), () => bin(1 + random(15), 4));
    return question(wrong, bin(r, 4), "In GF(2^4) (m(x) = x^4 + x + 1), the inverse of " + bin(v, 4) + " is…",
      bin(v, 4) + " × " + bin(r, 4) + " = 0001, so " + bin(r, 4) + " is its inverse.", "Inverse");
  },
  function irreducible() {
    const list = [
      [0b111, true, "x^2 + x + 1"], [0b101, false, "x^2 + 1 = (x + 1)^2"], [0b1011, true, "x^3 + x + 1"],
      [0b1101, true, "x^3 + x^2 + 1"], [0b1001, false, "x^3 + 1 = (x + 1)(x^2 + x + 1)"], [0b10011, true, "x^4 + x + 1"],
      [0b10101, false, "x^4 + x^2 + 1 = (x^2 + x + 1)^2"], [0b10001, false, "x^4 + 1 = (x + 1)^4"], [0b11001, true, "x^4 + x^3 + 1"],
      [0b100011011, true, "the AES polynomial"], [0b100000001, false, "x^8 + 1 = (x + 1)^8"],
    ];
    const [v, irr, note] = list[random(list.length)];
    return question([irr ? "No, it factors" : "Yes, irreducible"], irr ? "Yes, irreducible" : "No, it factors",
      "Is " + poly(v) + " irreducible over GF(2)?",
      irr ? poly(v) + " has no factors (" + note + "), so it can build a field." : "It factors: " + note + ".", "Irreducible");
  },
  function subtract() {
    const a = random(256);
    const b = random(256);
    const r = a ^ b;
    const correct = "{" + hex(r, 8) + "}";
    const wrong = distractors(correct, () => "{" + hex([(a - b) & 255, (a + b) & 255, a & b, r ^ 1][random(4)], 8) + "}");
    return question(wrong, correct, "In GF(2^8): {" + hex(a, 8) + "} − {" + hex(b, 8) + "} = ?",
      "Subtraction is XOR too (−1 = +1 in GF(2)): {" + hex(a, 8) + "} ⊕ {" + hex(b, 8) + "} = " + correct + ".", "Subtraction");
  },
  function xtime8() {
    const v = 0x80 + random(128);
    const r = gmul(v, 2, F8);
    const correct = "{" + hex(r, 8) + "}";
    const wrong = distractors(correct, () => "{" + hex([(v << 1) & 255, r ^ 0x1b ^ 1, v >> 1, r ^ (1 << random(8))][random(4)], 8) + "}");
    return question(wrong, correct, "AES xtime: {" + hex(v, 8) + "} · {02} = ?",
      "Shift left gives " + bin(v << 1, 9) + ", which overflows, so XOR {11B} → " + correct + ".", "AES xtime");
  },
];

function setupLightning(root, progress, announce) {
  let state = null;
  let timer = 0;
  let practice = false;

  function nextQuestion() {
    state.current = QUESTION_TYPES[random(QUESTION_TYPES.length)]();
    state.locked = false;
    render();
  }

  function startGame() {
    clearInterval(timer);
    state = { score: 0, streak: 0, bestStreak: 0, answered: 0, correct: 0, mistakes: [],
      endsAt: Date.now() + QUIZ_SECONDS * 1000, over: false, current: null, locked: false, feedback: null };
    if (!practice) timer = setInterval(tick, 200);
    nextQuestion();
    root.querySelector(".fq-option")?.focus();
  }

  function tick() {
    if (!state || state.over) return;
    const left = Math.max(0, state.endsAt - Date.now());
    const bar = root.querySelector(".fq-timer-fill");
    const label = root.querySelector(".fq-timer-label");
    if (bar) bar.style.transform = "scaleX(" + left / (QUIZ_SECONDS * 1000) + ")";
    if (label) label.textContent = Math.ceil(left / 1000) + " s";
    if (left <= 0) finish();
  }

  function finish() {
    clearInterval(timer);
    state.over = true;
    const newBest = state.score > progress.best;
    if (newBest) progress.best = state.score;
    progress.bestStreak = Math.max(progress.bestStreak, state.bestStreak);
    saveProgress(progress);
    state.newBest = newBest;
    render();
    announce("Time's up. Score " + state.score + ".");
  }

  function answer(index) {
    if (!state || state.over || state.locked) return;
    const q = state.current;
    state.locked = true;
    state.answered += 1;
    const ok = index === q.answer;
    if (ok) {
      const multiplier = Math.min(4, 1 + Math.floor(state.streak / 3));
      state.score += 10 * multiplier;
      state.streak += 1;
      state.correct += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      state.feedback = { ok, text: "Correct! +" + 10 * multiplier + (multiplier > 1 ? " (×" + multiplier + " streak)" : ""), explain: q.explain };
    } else {
      state.streak = 0;
      state.mistakes.push({ prompt: q.prompt, yours: q.options[index], correct: q.options[q.answer], explain: q.explain });
      state.feedback = { ok, text: "Not quite. The answer is " + q.options[q.answer] + ".", explain: q.explain };
    }
    state.chosen = index;
    render();
    announce(state.feedback.text);
    if (ok || !practice) setTimeout(() => { if (state && !state.over) nextQuestion(); }, ok ? 850 : 1900);
  }

  function render() {
    root.replaceChildren();
    const card = el("section", "fq-quiz panel");
    root.append(card);

    if (!state) {
      card.append(el("p", "fq-kicker", "Lightning Round"));
      card.append(el("h2", "", "How many can you get in 60 seconds?"));
      const rules = el("ul", "fq-rules");
      for (const line of [
        "Multiple-choice questions on XOR, × x with overflow, notation, degree, inverses, irreducibility and AES xtime.",
        "10 points per correct answer, multiplied by your streak (up to ×4).",
        "A wrong answer shows the right one with a one-line explanation, and every mistake is reviewed at the end.",
        "Keys 1-4 pick an answer.",
      ]) rules.append(mathEl("li", "", line));
      card.append(rules);
      const row = el("div", "fq-tools");
      const go = el("button", "primary", "Start (60 s)");
      go.type = "button";
      go.addEventListener("click", () => { practice = false; startGame(); });
      const calm = el("button", "outline", "Practice mode (no timer)");
      calm.type = "button";
      calm.addEventListener("click", () => { practice = true; startGame(); });
      row.append(go, calm);
      card.append(row);
      if (progress.best) card.append(el("p", "meta", "Your best: " + progress.best + " points · best streak " + progress.bestStreak));
      return;
    }

    if (state.over) {
      card.append(el("p", "fq-kicker", "Time's up"));
      card.append(el("h2", "", state.score + " points" + (state.newBest ? ", a new best!" : "")));
      const summary = el("div", "fq-stats");
      const accuracy = state.answered ? Math.round((state.correct / state.answered) * 100) : 0;
      summary.append(el("span", "", state.correct + " / " + state.answered + " correct"), el("span", "", accuracy + "% accuracy"),
        el("span", "", "Best streak " + state.bestStreak), el("span", "", "All-time best " + progress.best));
      card.append(summary);
      if (state.mistakes.length) {
        const review = el("div", "fq-review");
        review.append(el("h3", "", "Review your mistakes"));
        const list = el("ol");
        for (const m of state.mistakes) {
          const item = el("li");
          item.append(mathEl("p", "fq-review-q", m.prompt));
          item.append(mathEl("p", "fq-review-a", "You chose " + m.yours + ". Correct: " + m.correct));
          item.append(mathEl("p", "meta", m.explain));
          list.append(item);
        }
        review.append(list);
        card.append(review);
      } else if (state.answered) {
        card.append(el("p", "fq-complete", "No mistakes, flawless!"));
      }
      const again = el("button", "primary", "Play again");
      again.type = "button";
      again.addEventListener("click", () => { practice = false; startGame(); });
      const back = el("button", "outline", "Back to rules");
      back.type = "button";
      back.addEventListener("click", () => { state = null; render(); });
      const row = el("div", "fq-tools");
      row.append(again, back);
      card.append(row);
      again.focus();
      return;
    }

    const top = el("div", "fq-quiz-top");
    top.append(el("span", "fq-score", "Score " + state.score));
    const streakText = state.streak >= 3 ? "Streak " + state.streak + " · ×" + Math.min(4, 1 + Math.floor(state.streak / 3)) : "Streak " + state.streak;
    top.append(el("span", "fq-streak" + (state.streak >= 3 ? " is-hot" : ""), streakText));
    if (practice) {
      const stop = el("button", "quiet", "Finish practice");
      stop.type = "button";
      stop.addEventListener("click", finish);
      top.append(stop);
    } else {
      top.append(el("span", "fq-timer-label", Math.ceil(Math.max(0, state.endsAt - Date.now()) / 1000) + " s"));
    }
    card.append(top);
    if (!practice) {
      const bar = el("div", "fq-timer");
      bar.setAttribute("aria-hidden", "true");
      const fill = el("span", "fq-timer-fill");
      fill.style.transform = "scaleX(" + Math.max(0, state.endsAt - Date.now()) / (QUIZ_SECONDS * 1000) + ")";
      bar.append(fill);
      card.append(bar);
    }

    const q = state.current;
    card.append(el("p", "fq-kicker", q.topic));
    card.append(mathEl("h2", "fq-question", q.prompt));
    const options = el("div", "fq-options");
    q.options.forEach((option, index) => {
      const button = el("button", "fq-option");
      button.type = "button";
      button.append(el("kbd", "", String(index + 1)));
      button.append(mathEl("span", "", option));
      if (state.locked) {
        button.disabled = true;
        if (index === q.answer) button.classList.add("is-correct");
        else if (index === state.chosen) button.classList.add("is-wrong");
      }
      button.addEventListener("click", () => answer(index));
      options.append(button);
    });
    card.append(options);
    if (state.locked && state.feedback) {
      const feedback = el("div", "fq-feedback " + (state.feedback.ok ? "is-ok" : "is-bad"));
      feedback.append(el("strong", "", state.feedback.text));
      feedback.append(mathEl("p", "", state.feedback.explain));
      if (practice && !state.feedback.ok) {
        const next = el("button", "primary", "Next question");
        next.type = "button";
        next.addEventListener("click", nextQuestion);
        feedback.append(next);
        setTimeout(() => next.focus(), 0);
      }
      card.append(feedback);
    }
  }

  function onKey(event) {
    if (!state || state.over) return false;
    const index = Number(event.key) - 1;
    if (Number.isInteger(index) && index >= 0 && index < 4) { answer(index); return true; }
    return false;
  }

  render();
  // Leaving the page mid-round ends it (showing the results) instead of freezing the timer.
  const stop = () => { if (state && !state.over) finish(); else clearInterval(timer); };
  return { onKey, stop };
}

/* ------------------------------------------------------------------ view */

/**
 * Build the Field Quest view inside `#fq-root`.
 * @returns {{onViewChange: (view: string) => void}}
 */
export function setupGame() {
  const root = $("fq-root");
  if (!root) return { onViewChange() {} };
  const progress = loadProgress();
  const live = el("p", "visually-hidden");
  live.setAttribute("aria-live", "polite");
  const announce = text => { live.textContent = ""; requestAnimationFrame(() => { live.textContent = text; }); };

  const tabs = el("div", "segments fq-tabs");
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", "Field Quest modes");
  // Three modes: [name, tab label, panel id, tab id].
  const MODES = [
    ["vault", "🔐 Bit Vault", "fq-vault-panel", "fq-tab-vault"],
    ["runner", "🏃 Bit Runner", "fq-runner-panel", "fq-tab-runner"],
    ["quiz", "⚡ Lightning Round", "fq-quiz-panel", "fq-tab-quiz"],
  ];
  const tabsByMode = {};
  const panelsByMode = {};
  for (const [name, label, panelId, tabId] of MODES) {
    const tab = el("button", "", label);
    const panel = el("div", "fq-panel");
    tab.type = "button";
    tab.id = tabId;
    panel.id = panelId;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panelId);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tabId);
    tabs.append(tab);
    tabsByMode[name] = tab;
    panelsByMode[name] = panel;
  }
  root.append(tabs, ...Object.values(panelsByMode), live);

  const vault = setupVault(panelsByMode.vault, progress, announce);
  const quiz = setupLightning(panelsByMode.quiz, progress, announce);
  const runner = setupRunner(panelsByMode.runner, announce);
  const handlers = { vault, quiz, runner };
  let mode = "vault";

  function select(next) {
    mode = next;
    for (const [name] of MODES) {
      panelsByMode[name].hidden = mode !== name;
      tabsByMode[name].setAttribute("aria-selected", String(mode === name));
      tabsByMode[name].setAttribute("aria-pressed", String(mode === name));
      tabsByMode[name].tabIndex = mode === name ? 0 : -1;
    }
    if (mode !== "quiz") quiz.stop();
    if (mode !== "runner") runner.stop();
  }
  for (const [name] of MODES) tabsByMode[name].addEventListener("click", () => select(name));
  tabs.addEventListener("keydown", event => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      const order = MODES.map(([name]) => name);
      const step = event.key === "ArrowRight" ? 1 : order.length - 1;
      select(order[(order.indexOf(mode) + step) % order.length]);
      tabsByMode[mode].focus();
    }
  });
  select("vault");

  document.addEventListener("keydown", event => {
    const view = root.closest("[data-lab-view]");
    if (!view || view.hidden || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest("input, textarea, select, dialog, #guide-panel")) return;
    // Let Space activate a focused button (tabs, Start) everywhere except inside the runner.
    if (event.key === " " && event.target.closest("button") && !(mode === "runner" && event.target.closest(".fq-runner"))) return;
    const handled = handlers[mode].onKey(event);
    if (handled) event.preventDefault();
  });

  return {
    onViewChange(view) {
      if (view !== "game") { quiz.stop(); runner.stop(); }
      else vault.refresh();
    },
  };
}

export const __test__ = { LEVELS, gmul, ginv, affine, solve, applyMove };
