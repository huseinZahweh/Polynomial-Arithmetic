/**
 * @fileoverview Bit Runner: a small 2D runner game inside Field Quest (`#game`).
 *
 * A robot runs along a track carrying a 4-bit register, an element of GF(2^4) with
 * m(x) = x^4 + x + 1. Gates roll in from the right, each showing a target value. Before a
 * gate arrives the player changes the register with real field moves:
 *   - ⊕ key: XOR the gate's key (addition = subtraction = XOR),
 *   - × x:   shift left; if the top bit overflows into x^4, XOR m(x) (multiplication by x).
 * If the register matches the gate when it arrives, the robot passes; otherwise it crashes
 * and loses a heart. Every move prints its math below the track.
 *
 * The scene is drawn on a <canvas>; controls, score and explanations are normal DOM, so the
 * game works with mouse, touch and keyboard (1 = XOR, 2 = × x, Z = undo, Space = start/pause).
 */

import { setMathText } from "./notation.js";

const M = 4;
const MOD = 0x13; // x^4 + x + 1
const BEST_KEY = "ffl-bit-runner-best-v1";
const HEARTS = 3;

/* ------------------------------------------------------------------ math */

const bits = v => v.toString(2).padStart(M, "0");

/** Apply one move; return the new value and a one-line explanation in math text. */
export function runnerMove(kind, v, key) {
  if (kind === "xor") {
    const r = v ^ key;
    return { value: r, text: bits(v) + " ⊕ " + bits(key) + " = " + bits(r) + ": matching 1s cancel (1 ⊕ 1 = 0)." };
  }
  const shifted = v << 1;
  if (shifted >> M) {
    const r = shifted ^ MOD;
    return { value: r, text: bits(v) + " × x = " + shifted.toString(2).padStart(M + 1, "0") +
      ": the top bit overflowed into x^4, so XOR m(x) = 10011 → " + bits(r) + "." };
  }
  return { value: shifted, text: bits(v) + " × x = " + bits(shifted) + ": shift left, no overflow." };
}

/**
 * Make the next gate from the current register value. Early gates teach one move at a time:
 * gates 1-3 need one XOR, gates 4-6 one × x, then mixed gates need two moves.
 * The target always differs from the current value, so every gate needs at least one move.
 */
export function makeGate(v, index, rand = Math.random) {
  const pick = n => Math.floor(rand() * n);
  const plans = index < 3 ? [["xor"]]
    : index < 6 ? [["mulx"]]
      : [["xor"], ["mulx"], ["xor", "mulx"], ["mulx", "xor"], ["mulx", "mulx"]];
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const plan = plans[pick(plans.length)];
    const key = 1 + pick(15);
    let t = v;
    for (const kind of plan) t = runnerMove(kind, t, key).value;
    if (t !== v) return { key, target: t, moves: plan.length };
  }
  return { key: 1, target: v ^ 1, moves: 1 };
}

/* ------------------------------------------------------------------ view */

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

/**
 * Build Bit Runner inside `root`.
 * @param {HTMLElement} root - Panel element.
 * @param {(text: string) => void} announce - Screen-reader announcer.
 * @returns {{onKey: (event: KeyboardEvent) => boolean, stop: () => void, resume: () => void}}
 */
export function setupRunner(root, announce) {
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let best = Number(localStorage.getItem(BEST_KEY) || 0);

  /* --- DOM --- */
  const card = el("section", "fq-runner panel");
  const hud = el("div", "fq-runner-hud");
  const hearts = el("span", "fq-runner-hearts");
  const score = el("span", "fq-runner-score");
  const field = el("span", "fq-runner-field");
  setMathText(field, "GF(2^4) · m(x) = x^4 + x + 1");
  hud.append(hearts, score, field);

  const stage = el("div", "fq-runner-stage");
  const canvas = el("canvas", "fq-runner-canvas");
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Bit Runner track");
  const overlay = el("div", "fq-runner-overlay");
  stage.append(canvas, overlay);

  const controls = el("div", "fq-runner-controls");
  const xorBtn = el("button", "fq-runner-move");
  const mulBtn = el("button", "fq-runner-move");
  const undoBtn = el("button", "fq-runner-undo outline", "↶ Undo");
  for (const b of [xorBtn, mulBtn, undoBtn]) b.type = "button";
  controls.append(xorBtn, mulBtn, undoBtn);

  const log = el("p", "fq-runner-log");
  log.setAttribute("aria-live", "polite");
  card.append(hud, stage, controls, log);
  root.append(card);

  const ctx = canvas.getContext("2d");
  let W = 800, H = 320, dpr = 1;

  /* --- state --- */
  let s = null;          // game state while playing
  let raf = 0;
  let last = 0;
  let paused = false;

  function newGame() {
    const start = 1 + Math.floor(Math.random() * 15);
    s = { value: start, history: [], gateIndex: 0, gate: null, progress: 0, hearts: HEARTS, score: 0,
      passed: 0, over: false, t: 0, flash: 0, shake: 0, particles: [], floats: [], scroll: 0 };
    spawnGate();
    setLog("Make the robot's bits match the gate before it arrives.");
    paused = false;
    renderDom();
    hideOverlay();
    loop(performance.now());
  }

  function travelTime() {
    return Math.max(4.2, 9 - s.gateIndex * 0.35); // seconds for a gate to reach the robot
  }

  function spawnGate() {
    s.gate = makeGate(s.value, s.gateIndex);
    s.progress = 0;
    s.history = [];
    if (s.gateIndex === 3) toast("New move: × x shifts left. If a bit falls off the top, XOR m(x).");
    if (s.gateIndex === 6) toast("Now gates may need two moves. Plan ahead!");
    renderDom();
  }

  function act(kind) {
    if (!s || s.over || paused || !s.gate) return;
    const result = runnerMove(kind, s.value, s.gate.key);
    s.history.push(s.value);
    s.value = result.value;
    setLog(result.text);
    if (s.value === s.gate.target) announce("Bits match the gate.");
    renderDom();
  }

  function undo() {
    if (!s || s.over || paused || !s.history.length) return;
    s.value = s.history.pop();
    setLog("Undo: back to " + bits(s.value) + ".");
    renderDom();
  }

  function arrive() {
    const ok = s.value === s.gate.target;
    const gx = robotX() + 20;
    if (ok) {
      s.passed += 1;
      // 10 points per gate, plus up to 10 more for matching early.
      const points = 10 + Math.round(10 * (1 - Math.min(1, s.progressAtMatch ?? 1)));
      s.score += points;
      burst(gx, groundY() - 90, "#ffc93c", 26);
      s.floats.push({ x: gx, y: groundY() - 150, text: "+" + points, color: "#5ee6c4", life: 1 });
      announce("Passed! Score " + s.score + ".");
    } else {
      s.hearts -= 1;
      s.flash = 1;
      s.shake = reduceMotion ? 0 : 1;
      burst(gx, groundY() - 90, "#ff6b6b", 18);
      s.floats.push({ x: gx, y: groundY() - 150, text: "needed " + bits(s.gate.target), color: "#ff8a8a", life: 1.4 });
      setLog("Crash! The gate needed " + bits(s.gate.target) + " but the robot carried " + bits(s.value) + ".");
      announce("Crash. " + s.hearts + " hearts left.");
    }
    s.gateIndex += 1;
    s.progressAtMatch = null;
    if (s.hearts <= 0) return gameOver();
    spawnGate();
  }

  function gameOver() {
    s.over = true;
    s.gate = null;
    const newBest = s.score > best;
    if (newBest) { best = s.score; localStorage.setItem(BEST_KEY, String(best)); }
    renderDom();
    showOverlay("Game over", s.score + " points · " + s.passed + " gates passed" + (newBest ? " · new best!" : ""),
      ["You practised XOR and × x with reduction in GF(2^4)."], "Play again");
    announce("Game over. " + s.score + " points.");
  }

  /* --- DOM rendering --- */
  function setLog(text) { setMathText(log, text); }

  let toastTimer = 0;
  function toast(text) {
    const t = el("div", "fq-runner-toast");
    setMathText(t, text);
    stage.querySelector(".fq-runner-toast")?.remove();
    stage.append(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), 3800);
  }

  function renderDom() {
    hearts.textContent = s ? "♥".repeat(Math.max(0, s.hearts)) + "♡".repeat(HEARTS - Math.max(0, s.hearts)) : "♥♥♥";
    hearts.setAttribute("aria-label", (s ? s.hearts : HEARTS) + " hearts");
    score.textContent = "Score " + (s ? s.score : 0) + " · Best " + best;
    const key = s?.gate?.key ?? 0b0110;
    xorBtn.replaceChildren(el("kbd", "", "1"), el("strong", "", "⊕ " + bits(key)), el("small", "", "XOR the gate key"));
    mulBtn.replaceChildren(el("kbd", "", "2"), el("strong", "", "× x"), el("small", "", "shift left, reduce"));
    const live = !!(s && !s.over && s.gate && !paused);
    xorBtn.disabled = mulBtn.disabled = !live;
    undoBtn.disabled = !live || !s.history.length;
    canvas.setAttribute("aria-label", s?.gate
      ? "Robot carries " + bits(s.value) + ". Next gate needs " + bits(s.gate.target) + "."
      : "Bit Runner track");
  }

  function showOverlay(title, subtitle, lines, buttonText) {
    overlay.replaceChildren();
    overlay.hidden = false;
    const box = el("div", "fq-runner-card");
    box.append(el("p", "fq-kicker", "Bit Runner"), el("h2", "", title));
    if (subtitle) box.append(el("p", "fq-runner-sub", subtitle));
    const list = el("ul", "fq-rules");
    for (const line of lines) { const li = el("li"); setMathText(li, line); list.append(li); }
    box.append(list);
    const go = el("button", "primary", buttonText);
    go.type = "button";
    go.addEventListener("click", () => (paused && s && !s.over ? togglePause() : newGame()));
    box.append(go);
    overlay.append(box);
    go.focus({ preventScroll: true });
  }
  function hideOverlay() { overlay.hidden = true; overlay.replaceChildren(); }

  function togglePause() {
    if (!s || s.over) return;
    paused = !paused;
    if (paused) {
      cancelAnimationFrame(raf);
      showOverlay("Paused", "", ["Press Space or Resume to keep running."], "Resume");
    } else {
      hideOverlay();
      loop(performance.now());
    }
    renderDom();
  }

  xorBtn.addEventListener("click", () => act("xor"));
  mulBtn.addEventListener("click", () => act("mulx"));
  undoBtn.addEventListener("click", undo);

  /* --- canvas --- */
  function resize() {
    const rect = stage.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(320, rect.width);
    H = Math.round(Math.min(360, Math.max(240, W * 0.42)));
    stage.style.height = H + "px";
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(0);
  }
  new ResizeObserver(resize).observe(stage);

  const groundY = () => H - 46;
  const robotX = () => Math.max(70, W * 0.16);
  const gateHeight = () => Math.min(150, H * 0.45);
  const signY = () => groundY() - gateHeight() - 62; // gate sign and robot sign share this height

  /** A sign with four bit cells and a caption (used above the gate and above the robot). */
  function drawSign(x, value, caption, color, glow) {
    roundRect(x, signY(), 112, 54, 10);
    ctx.fillStyle = "rgba(13,18,48,.92)";
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    drawBits(value, x + 8, signY() + 10, 20, glow);
    ctx.fillStyle = "rgba(255,255,255,.78)";
    ctx.font = "500 11px IBM Plex Sans, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(caption, x + 56, signY() + 44);
  }

  function burst(x, y, color, n) {
    if (reduceMotion) return;
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 220;
      s.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: 0.7 + Math.random() * 0.5, color });
    }
  }

  function loop(now) {
    cancelAnimationFrame(raf);
    last = now;
    const step = t => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      update(dt);
      draw(dt);
      if (s && !s.over && !paused) raf = requestAnimationFrame(step);
      else if (s && s.over) fadeOut();
    };
    raf = requestAnimationFrame(step);
  }

  // Let particles and floating text finish after game over.
  function fadeOut() {
    let frames = 60;
    const step = () => { update(1 / 60, true); draw(1 / 60); if (--frames > 0) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }

  function update(dt, frozen = false) {
    if (!s) return;
    s.t += dt;
    s.flash = Math.max(0, s.flash - dt * 2);
    s.shake = Math.max(0, s.shake - dt * 3);
    for (const p of s.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.life -= dt; }
    s.particles = s.particles.filter(p => p.life > 0);
    for (const f of s.floats) { f.y -= 40 * dt; f.life -= dt; }
    s.floats = s.floats.filter(f => f.life > 0);
    if (frozen || s.over || !s.gate) return;
    s.scroll += dt * 160 * (9 / travelTime());
    s.progress += dt / travelTime();
    if (s.value === s.gate.target && s.progressAtMatch == null) s.progressAtMatch = s.progress;
    if (s.value !== s.gate.target) s.progressAtMatch = null;
    if (s.progress >= 1) arrive();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /** Four bit cells, MSB first, amber when 1. */
  function drawBits(value, x, y, size, glow) {
    const gap = size * 0.22;
    for (let i = 0; i < M; i += 1) {
      const on = (value >> (M - 1 - i)) & 1;
      const cx = x + i * (size + gap);
      roundRect(cx, y, size, size, size * 0.22);
      ctx.fillStyle = on ? "#ffc93c" : "rgba(255,255,255,.08)";
      ctx.shadowColor = on ? (glow || "rgba(255,201,60,.75)") : "transparent";
      ctx.shadowBlur = on ? 12 : 0;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = on ? "rgba(255,230,160,.9)" : "rgba(255,255,255,.22)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = on ? "#141a33" : "rgba(255,255,255,.55)";
      ctx.font = "600 " + Math.round(size * 0.55) + "px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(on ? "1" : "0", cx + size / 2, y + size / 2 + 1);
    }
    return M * size + (M - 1) * gap;
  }

  function draw() {
    if (!ctx) return;
    const gy = groundY();
    const scroll = s ? s.scroll : 0;
    ctx.save();
    if (s && s.shake > 0) ctx.translate((Math.random() - 0.5) * 14 * s.shake, (Math.random() - 0.5) * 10 * s.shake);

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#0d1230");
    sky.addColorStop(1, "#1d2550");
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, W + 40, H + 40);

    // Stars made of tiny bits (slow parallax)
    ctx.fillStyle = "rgba(255,255,255,.35)";
    for (let i = 0; i < 40; i += 1) {
      const x = ((i * 137.5 - scroll * 0.08) % (W + 20) + W + 20) % (W + 20);
      const y = (i * 53) % (gy - 120) + 10;
      ctx.fillRect(x, y, 2, 2);
    }

    // Far skyline of binary towers (parallax)
    for (let layer = 0; layer < 2; layer += 1) {
      const speed = layer ? 0.45 : 0.22;
      ctx.fillStyle = layer ? "rgba(61,56,224,.30)" : "rgba(61,56,224,.16)";
      for (let i = 0; i < 18; i += 1) {
        const w = 46;
        const x = ((i * 96 - scroll * speed) % (W + 120) + W + 120) % (W + 120) - 60;
        const h = 40 + ((i * 7919 + layer * 31) % 90) * (layer ? 1 : 1.4);
        ctx.fillRect(x, gy - h, w, h);
        ctx.fillStyle = layer ? "rgba(255,201,60,.18)" : "rgba(255,255,255,.07)";
        for (let r = 0; r < Math.floor(h / 16); r += 1) {
          if ((i + r * 3 + layer) % 3 === 0) ctx.fillRect(x + 8 + ((r * 13) % 26), gy - h + 8 + r * 16, 6, 6);
        }
        ctx.fillStyle = layer ? "rgba(61,56,224,.30)" : "rgba(61,56,224,.16)";
      }
    }

    // Ground and scrolling track marks
    ctx.fillStyle = "#11163a";
    ctx.fillRect(-20, gy, W + 40, H - gy + 20);
    ctx.fillStyle = "#3d38e0";
    ctx.fillRect(-20, gy, W + 40, 3);
    ctx.fillStyle = "rgba(255,255,255,.14)";
    for (let x = -(scroll % 40); x < W; x += 40) ctx.fillRect(x, gy + 16, 18, 3);

    // Gate
    if (s && s.gate) {
      const gx = robotX() + 40 + (W + 80 - robotX() - 40) * (1 - Math.min(1, s.progress));
      const match = s.value === s.gate.target;
      const color = match ? "#5ee6c4" : "#ffc93c";
      const gh = gateHeight();
      ctx.fillStyle = match ? "rgba(94,230,196,.13)" : "rgba(255,201,60,.10)";
      ctx.fillRect(gx - 4, gy - gh, 64, gh);
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.fillRect(gx - 8, gy - gh, 8, gh);
      ctx.fillRect(gx + 60, gy - gh, 8, gh);
      ctx.shadowBlur = 0;
      // Target sign above the gate
      drawSign(gx - 22, s.gate.target, match ? "✓ ready" : "needs · " + s.gate.moves + (s.gate.moves === 1 ? " move" : " moves"),
        color, match ? "rgba(94,230,196,.9)" : null);
    }

    // Robot
    const rx = robotX();
    const bob = s && !s.over && !paused ? Math.sin(s.t * 14) * 2.5 : 0;
    const by = gy - 92 + bob;
    const hurt = s && s.flash > 0;
    // legs
    const swing = s && !s.over && !paused ? Math.sin(s.t * 14) * 10 : 0;
    ctx.strokeStyle = "#c9cbe8";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(rx + 22, by + 70); ctx.lineTo(rx + 22 + swing, gy - 3);
    ctx.moveTo(rx + 46, by + 70); ctx.lineTo(rx + 46 - swing, gy - 3);
    ctx.stroke();
    // body
    roundRect(rx, by, 68, 74, 16);
    ctx.fillStyle = hurt ? "#ff6b6b" : "#e8eaff";
    ctx.shadowColor = "rgba(0,0,0,.35)";
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    // visor
    roundRect(rx + 10, by + 9, 48, 18, 9);
    ctx.fillStyle = "#141a33";
    ctx.fill();
    const blink = s && Math.floor(s.t * 1.3) % 4 === 0 && (s.t * 1.3) % 1 < 0.12;
    ctx.fillStyle = "#5ee6c4";
    if (!blink) { ctx.fillRect(rx + 20, by + 14, 7, 8); ctx.fillRect(rx + 41, by + 14, 7, 8); }
    // antenna
    ctx.strokeStyle = "#c9cbe8"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(rx + 34, by); ctx.lineTo(rx + 34, by - 12); ctx.stroke();
    ctx.fillStyle = "#ffc93c";
    ctx.beginPath(); ctx.arc(rx + 34, by - 14, 4.5, 0, Math.PI * 2); ctx.fill();
    // chest register
    roundRect(rx + 6, by + 36, 56, 26, 7);
    ctx.fillStyle = "#141a33";
    ctx.fill();
    drawBits(s ? s.value : 0b1011, rx + 10, by + 40, 10.5);
    // The robot's value, large, at the same height as the gate's sign for easy comparison.
    const matchNow = s && s.gate && s.value === s.gate.target;
    drawSign(rx - 22, s ? s.value : 0b1011, "robot carries", matchNow ? "#5ee6c4" : "rgba(255,255,255,.55)");

    // Particles and floating text
    if (s) {
      for (const p of s.particles) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 5, 5);
      }
      ctx.globalAlpha = 1;
      for (const f of s.floats) {
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
        ctx.fillStyle = f.color;
        ctx.font = "700 18px JetBrains Mono, monospace";
        ctx.textAlign = "center";
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
      if (s.flash > 0) {
        ctx.fillStyle = "rgba(255,80,80," + 0.22 * s.flash + ")";
        ctx.fillRect(-20, -20, W + 40, H + 40);
      }
    }
    ctx.restore();
  }

  /* --- keyboard, lifecycle --- */
  function onKey(event) {
    if (event.key === " " || event.code === "Space") {
      if (!s || s.over) newGame(); else togglePause();
      return true;
    }
    if (!s || s.over || paused) return false;
    if (event.key === "1") { act("xor"); return true; }
    if (event.key === "2") { act("mulx"); return true; }
    if (event.key === "z" || event.key === "Z") { undo(); return true; }
    return false;
  }

  /** Pause when the player leaves the tab or the page. */
  function stop() { if (s && !s.over && !paused) togglePause(); }

  renderDom();
  showOverlay("Run, robot, run!", "Make the robot's bits match the gate before it arrives.", [
    "⊕ key (1): XOR the gate's key, which is addition in GF(2^4).",
    "× x (2): shift left; if a bit falls off the top, XOR m(x) = x^4 + x + 1.",
    "Three crashes end the run. Match early for more points.",
  ], "Start running");
  setLog("Every move you make shows its math here.");
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });

  return { onKey, stop };
}
