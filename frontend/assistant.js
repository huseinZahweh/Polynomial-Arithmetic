/**
 * @fileoverview Lab Guide: the floating chat assistant for navigation help and concepts.
 *
 * Adds a launcher button and a chat panel to every view. Messages go to `POST /api/assistant`
 * together with the page context (current view, field, latest result), and each reply can
 * carry action buttons that this module carries out:
 *   - `navigate`  open a view, an Applications tab or a lesson, then highlight a control
 *   - `calculate` fill the Calculator and run it (delegated to lab.js)
 *   - `fill`      fill an exploration form (e.g. the AES S-box byte) and submit it
 *   - `open`      open the upload dialog or start the page tour
 *
 * The conversation is kept in sessionStorage so it survives view changes and reloads.
 */

const STORAGE_KEY = "ffl-guide-log-v1";
const MAX_STORED = 40;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const ICON_CHAT = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" fill="currentColor"/><circle cx="8.5" cy="9.5" r="1.2" fill="var(--guide-dot, #fff)"/><circle cx="12" cy="9.5" r="1.2" fill="var(--guide-dot, #fff)"/><circle cx="15.5" cy="9.5" r="1.2" fill="var(--guide-dot, #fff)"/></svg>';

/** Escape text for safe insertion as HTML. */
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

/** Raise exponents written as x^8, 2^m, x^(m-1) or A^-1 (input already HTML-escaped). */
function superscripts(html) {
  return html.replace(/\^(\([^()<>]{1,16}\)|[-−]?[0-9a-zA-Z]+)/g, (_, exp) => "<sup>" + exp.replace(/^\(|\)$/g, "") + "</sup>");
}

const mathSymbols = new Map(Object.entries({
  cdot: "·", times: "×", oplus: "⊕", equiv: "≡", neq: "≠", in: "∈",
  le: "≤", ge: "≥", to: "→", ldots: "…", left: "", right: "",
}));

/** Translate inline TeX commonly used in finite-field explanations into the guide's notation. */
function guideMath(text) {
  return text.replace(/\$\$(.+?)\$\$|\$([^\s$](?:[^$]*?[^\s$])?)\$|\\\((.+?)\\\)|\\\[(.+?)\\\]/g,
    (_, display, inlineMath, parentheses, brackets) => (display ?? inlineMath ?? parentheses ?? brackets)
      .replace(/\\([A-Za-z]+)/g, (command, name) => mathSymbols.get(name) ?? command)
      .replace(/\\([{}])/g, "$1")
      .replace(/\^\{([^{}]+)\}/g, "^($1)"));
}

/** Inline Markdown: `code`, **bold**, *italic*, exponents. Code spans are left literal. */
function inline(text) {
  return escapeHtml(text).split(/(`[^`]+`)/g).map(part => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 1) return "<code>" + part.slice(1, -1) + "</code>";
    return superscripts(guideMath(part))
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\w)/g, "$1<em>$2</em>");
  }).join("");
}

/**
 * Render the guide's light Markdown (paragraphs, `- ` lists, `1.` lists, inline styles) to HTML.
 * Everything is escaped first, so replies can never inject markup.
 *
 * @param {string} text - Reply text.
 * @returns {string} Safe HTML.
 */
export function renderMarkdown(text) {
  const blocks = String(text).trim().split(/\n{2,}/);
  return blocks.map(block => {
    const lines = block.split("\n");
    if (lines.every(line => /^\s*[-•]\s+/.test(line))) {
      return "<ul>" + lines.map(line => "<li>" + inline(line.replace(/^\s*[-•]\s+/, "")) + "</li>").join("") + "</ul>";
    }
    if (lines.every(line => /^\s*\d+[.)]\s+/.test(line))) {
      return "<ol>" + lines.map(line => "<li>" + inline(line.replace(/^\s*\d+[.)]\s+/, "")) + "</li>").join("") + "</ol>";
    }
    // A lead-in line followed by a list ("Common fixes:\n- ...").
    const firstList = lines.findIndex(line => /^\s*([-•]|\d+[.)])\s+/.test(line));
    if (firstList > 0 && lines.slice(firstList).every(line => /^\s*([-•]|\d+[.)])\s+/.test(line))) {
      return renderMarkdown(lines.slice(0, firstList).join("\n")) + renderMarkdown(lines.slice(firstList).join("\n"));
    }
    return "<p>" + lines.map(inline).join("<br>") + "</p>";
  }).join("");
}

/** Scroll the conversation to its newest message once layout has settled. */
let logElement = null;
function scrollToEnd() {
  requestAnimationFrame(() => { if (logElement) logElement.scrollTop = logElement.scrollHeight; });
}

const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

/**
 * Switch to a view (and optionally a lesson or Applications tab), waiting for the router.
 * @param {string} view - View name (`calculator`, `lessons`, ...).
 * @param {{lesson?: string, app?: string}} [options]
 */
async function goTo(view, { lesson, app } = {}) {
  const target = lesson ? view + "/" + lesson : view;
  const current = location.hash.slice(1) || document.querySelector("[data-lab-view]:not([hidden])")?.dataset.labView;
  if (current !== target) {
    await new Promise(resolve => {
      const timer = setTimeout(resolve, 400);
      window.addEventListener("hashchange", () => { clearTimeout(timer); resolve(); }, { once: true });
      location.hash = target;
    });
  }
  if (app) document.getElementById("app-tab-" + app)?.click();
  await nextFrame();
}

/** Scroll to an element, pulse a highlight ring around it, and focus it when it is a control. */
function highlight(id) {
  let el = id ? document.getElementById(id) : null;
  if (el && el.closest("[hidden]")) el = id === "result" || id === "trace-panel" ? document.getElementById("poly-a") : null;
  if (!el) return;
  el.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "center" });
  el.classList.remove("guide-highlight");
  void el.offsetWidth; // Restart the animation when the same control is highlighted twice.
  el.classList.add("guide-highlight");
  setTimeout(() => el.classList.remove("guide-highlight"), 2600);
  if (el.matches("input, select, textarea, button")) el.focus({ preventScroll: true });
}

/**
 * Create the Lab Guide UI and wire it to the page.
 *
 * @param {object} hooks
 * @param {(path: string, data?: object) => Promise<any>} hooks.api - JSON helper from lab.js.
 * @param {() => object} hooks.getContext - Current view, field, notation, and latest result.
 * @param {(params: object) => Promise<void>} hooks.runCalculation - Fill and run the Calculator.
 * @returns {{open: () => void, close: () => void, ask: (text: string) => Promise<void>}}
 */
export function setupAssistant({ api, getContext, runCalculation }) {
  const launcher = document.createElement("button");
  launcher.type = "button";
  launcher.id = "guide-launcher";
  launcher.className = "guide-launcher";
  launcher.setAttribute("aria-expanded", "false");
  launcher.setAttribute("aria-controls", "guide-panel");
  launcher.innerHTML = ICON_CHAT + '<span class="guide-launcher-label">Ask the guide</span>';
  launcher.title = "Lab Guide: navigation help and explanations";

  const panel = document.createElement("section");
  panel.id = "guide-panel";
  panel.className = "guide-panel";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-labelledby", "guide-title");
  panel.innerHTML = `
    <header class="guide-head">
      <div class="guide-head-text">
        <h2 id="guide-title">Lab Guide</h2>
        <p class="guide-sub">Find your way around and understand the math <span class="guide-mode" id="guide-mode"></span></p>
      </div>
      <div class="guide-head-actions">
        <button type="button" class="guide-icon-btn" id="guide-clear" title="Start a new conversation" aria-label="Start a new conversation">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4.5H9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button type="button" class="guide-icon-btn" id="guide-close" title="Close (Esc)" aria-label="Close the Lab Guide">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        </button>
      </div>
    </header>
    <div class="guide-log" id="guide-log" role="log" aria-live="polite" aria-relevant="additions" tabindex="0" aria-label="Conversation"></div>
    <div class="guide-chips" id="guide-chips" role="group" aria-label="Suggested questions"></div>
    <div id="guide-skills" class="guide-chips" role="group" aria-label="Lesson tutor actions" hidden>
      <button type="button" class="guide-chip">Show an example</button>
      <button type="button" class="guide-chip">Give me a hint</button>
      <button type="button" class="guide-chip">Quiz me</button>
    </div>
    <small id="guide-privacy" hidden>AI replies send your question, recent chat, and lesson context to the model provider. Free-tier Gemini may use them to improve its products.</small>
    <form class="guide-composer" id="guide-form">
      <label class="visually-hidden" for="guide-input">Ask the Lab Guide</label>
      <textarea id="guide-input" rows="1" maxlength="2000" placeholder="Ask about a page, a concept, or a calculation…" autocomplete="off"></textarea>
      <button type="submit" class="guide-send" id="guide-send" aria-label="Send">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l15-7-5.5 15-2.4-6.1z" fill="currentColor"/></svg>
      </button>
    </form>`;
  document.body.append(launcher, panel);

  // Phones: a header button replaces the floating launcher, which would cover page controls.
  const headerButton = document.createElement("button");
  headerButton.type = "button";
  headerButton.id = "guide-header-open";
  headerButton.className = "quiet guide-header-btn";
  headerButton.setAttribute("aria-expanded", "false");
  headerButton.setAttribute("aria-controls", "guide-panel");
  headerButton.innerHTML = ICON_CHAT + "<span>Guide</span>";
  const toolsNav = document.querySelector('.masthead nav[aria-label="Lab tools"]');
  toolsNav?.insertBefore(headerButton, document.getElementById("tutorial-open"));
  let opener = launcher;

  const log = panel.querySelector("#guide-log");
  logElement = log;
  const chips = panel.querySelector("#guide-chips");
  const form = panel.querySelector("#guide-form");
  const input = panel.querySelector("#guide-input");
  const send = panel.querySelector("#guide-send");
  const mode = panel.querySelector("#guide-mode");

  /** @type {{role: "user" | "assistant", text: string, actions?: object[], source?: string}[]} */
  let history = [];
  let busy = false;
  let welcomed = false;
  const skills = panel.querySelector("#guide-skills");
  const syncSkills = () => { skills.hidden = getContext().view !== "lessons"; };
  for (const button of skills.querySelectorAll("button")) {
    button.addEventListener("click", () => ask(button.textContent));
  }

  try { history = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "[]"); } catch { history = []; }

  const save = () => {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-MAX_STORED))); } catch { /* storage full or blocked */ }
  };

  function setMode(aiAvailable) {
    mode.textContent = aiAvailable ? "AI-assisted" : "Offline guide";
    mode.hidden = false;
    panel.querySelector("#guide-privacy").hidden = !aiAvailable;
  }

  function renderChips(list) {
    chips.replaceChildren();
    for (const text of (list || []).slice(0, 4)) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "guide-chip";
      chip.textContent = text;
      chip.addEventListener("click", () => ask(text));
      chips.append(chip);
    }
    chips.hidden = !chips.childElementCount;
  }

  async function runAction(action) {
    const mobile = window.matchMedia("(max-width: 640px)").matches;
    if (mobile) close(false); // The panel covers the page on phones; show the result.
    try {
      if (action.type === "navigate") {
        await goTo(action.view, { lesson: action.lesson, app: action.app });
        highlight(action.focus);
      } else if (action.type === "calculate") {
        await runCalculation(action);
      } else if (action.type === "fill") {
        await goTo(action.view, { app: action.app });
        for (const [id, value] of Object.entries(action.fields || {})) {
          const field = document.getElementById(id);
          if (!field) continue;
          field.value = value;
          field.dispatchEvent(new Event("input", { bubbles: true }));
          field.dispatchEvent(new Event("change", { bubbles: true }));
        }
        const target = action.submit ? document.getElementById(action.submit) : null;
        target?.requestSubmit();
        highlight(action.submit);
      } else if (action.type === "open") {
        if (action.target === "tour") {
          close(false);
          document.getElementById("tutorial-open")?.click();
        } else if (action.target === "upload") {
          await goTo("calculator");
          document.getElementById("upload")?.click();
        }
      }
    } catch (error) {
      addMessage({ role: "assistant", text: "I couldn't do that: " + (error?.message || "unknown error") + "." });
    }
  }

  function messageNode(message) {
    const item = document.createElement("div");
    item.className = "guide-msg guide-msg-" + message.role;
    const bubble = document.createElement("div");
    bubble.className = "guide-bubble";
    if (message.role === "user") bubble.textContent = message.text;
    else bubble.innerHTML = renderMarkdown(message.text);
    item.append(bubble);
    if (message.role === "assistant" && message.source === "compute") {
      item.append(Object.assign(document.createElement("p"), { className: "guide-source", textContent: "Computed by the lab's engine" }));
    } else if (message.role === "assistant" && message.source === "ai") {
      item.append(Object.assign(document.createElement("p"), { className: "guide-source", textContent: "AI answer, based on the lab's guide" }));
    }
    if (message.actions?.length) {
      const row = document.createElement("div");
      row.className = "guide-actions";
      for (const action of message.actions.slice(0, 3)) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "guide-action";
        button.innerHTML = inline(action.label) + '<span aria-hidden="true">→</span>';
        button.addEventListener("click", () => runAction(action));
        row.append(button);
      }
      item.append(row);
    }
    return item;
  }

  function addMessage(message, { persist = true } = {}) {
    const node = messageNode(message);
    log.append(node);
    if (persist) { history.push(message); save(); }
    // A reply taller than the panel opens at its first line, not at its end.
    requestAnimationFrame(() => {
      const tall = message.role === "assistant" && node.offsetHeight > log.clientHeight - 24;
      log.scrollTop = tall ? node.offsetTop - 12 : log.scrollHeight;
    });
  }

  function showTyping() {
    const typing = document.createElement("div");
    typing.className = "guide-msg guide-msg-assistant guide-typing";
    typing.innerHTML = '<div class="guide-bubble" aria-label="The guide is typing"><span></span><span></span><span></span></div>';
    log.append(typing);
    scrollToEnd();
    return typing;
  }

  async function welcome() {
    if (welcomed) return;
    welcomed = true;
    try {
      const data = await api("assistant?view=" + encodeURIComponent(getContext().view || "calculator"));
      setMode(data.ai_available);
      if (!history.length) addMessage({ role: "assistant", text: data.reply }, { persist: false });
      if (!history.length) renderChips(data.suggestions);
    } catch {
      if (!history.length) {
        addMessage({ role: "assistant", text: "Hi! I'm the **Lab Guide**. Ask me where something is or what a concept means." }, { persist: false });
      }
    }
  }

  async function ask(text, step) {
    const question = String(text || "").trim();
    if (busy) return;
    if (!question || question.length > 2000) {
      input.setCustomValidity("Enter a question or answer between 1 and 2,000 characters.");
      input.reportValidity();
      return;
    }
    input.setCustomValidity("");
    busy = true;
    send.disabled = true;
    input.value = "";
    autosize();
    renderChips([]);
    const previous = history.slice(-10).map(({ role, text: body }) => ({ role, text: body.slice(0, 3900) }));
    addMessage({ role: "user", text: question });
    const typing = showTyping();
    try {
      const data = await api("assistant", { message: question, context: getContext(step), history: previous });
      typing.remove();
      setMode(data.ai_available);
      addMessage({ role: "assistant", text: data.reply, actions: data.actions, source: data.source });
      renderChips(data.suggestions);
    } catch (error) {
      typing.remove();
      addMessage({ role: "assistant", text: "I couldn't reach the server (" + (error?.message || "network error") + "). Please try again." });
    } finally {
      busy = false;
      send.disabled = false;
      if (!panel.hidden) input.focus({ preventScroll: true });
    }
  }

  function autosize() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight + 2, 140) + "px";
  }

  function open() {
    if (document.activeElement instanceof HTMLButtonElement && !panel.contains(document.activeElement)) {
      opener = document.activeElement;
    }
    syncSkills();
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    headerButton.setAttribute("aria-expanded", "true");
    document.body.classList.add("guide-open");
    welcome();
    scrollToEnd();
    input.focus({ preventScroll: true });
  }

  function close(returnFocus = true) {
    if (panel.hidden) return;
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    headerButton.setAttribute("aria-expanded", "false");
    document.body.classList.remove("guide-open");
    if (returnFocus) opener.focus({ preventScroll: true });
  }

  for (const button of [launcher, headerButton]) {
    button.addEventListener("click", () => {
      opener = button;
      if (panel.hidden) open();
      else close();
    });
  }
  panel.querySelector("#guide-close").addEventListener("click", () => close());
  panel.querySelector("#guide-clear").addEventListener("click", () => {
    history = [];
    save();
    log.replaceChildren();
    welcomed = false;
    welcome();
    input.focus({ preventScroll: true });
  });
  panel.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.stopPropagation(); close(); }
  });
  // Esc also closes the guide after an action moved focus onto the page, unless a modal
  // dialog (upload, inspector, ...) is open and should receive that Esc instead.
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden && !document.querySelector("dialog[open]")) close(false);
  });
  form.addEventListener("submit", event => { event.preventDefault(); ask(input.value); });
  input.addEventListener("input", autosize);
  input.addEventListener("input", () => input.setCustomValidity(""));
  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  // Fresh suggestions for the new page when nothing has been asked yet.
  window.addEventListener("hashchange", () => {
    syncSkills();
    if (history.length) return;
    welcomed = false;
    log.replaceChildren();
    if (!panel.hidden) welcome();
  });

  // Keep the launcher out of the way while the spotlight tour is running.
  const tour = document.getElementById("page-tour");
  if (tour) {
    const sync = () => launcher.classList.toggle("is-tucked", !tour.hidden);
    new MutationObserver(sync).observe(tour, { attributes: true, attributeFilter: ["hidden"] });
    sync();
  }

  // Restore the previous conversation (without re-running its actions).
  for (const message of history) log.append(messageNode(message));
  document.addEventListener("lesson-guide", event => {
    open();
    ask("Explain this step: " + event.detail, event.detail);
  });

  return { open, close, ask };
}
