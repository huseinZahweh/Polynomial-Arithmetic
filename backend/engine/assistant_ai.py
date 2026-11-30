"""Optional Lab Guide tutoring via Gemini or Claude with bounded conversation history."""
from __future__ import annotations

import logging
import json
import os
import threading
import time
from collections import deque
from functools import lru_cache
from typing import Any, Optional
from urllib.error import URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

from .assistant import load_knowledge

logger = logging.getLogger(__name__)

MODEL = "claude-opus-5-5"
_TIMEOUT_SECONDS = 30.0
_MAX_HISTORY_TURNS = 8

# Global and per-client request budgets (sliding one-minute windows).
_GLOBAL_PER_MINUTE = 30
_CLIENT_PER_MINUTE = 8
_lock = threading.Lock()
_global_calls: deque[float] = deque()
_client_calls: dict[str, deque[float]] = {}


def ai_available() -> bool:
    """Return ``True`` when credentials are configured and AI mode is not switched off."""
    if os.environ.get("LAB_GUIDE_AI", "").strip().lower() in {"off", "0", "false", "no"}:
        return False
    if os.environ.get("GEMINI_API_KEY"):
        return True
    if not (os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN")):
        return False
    try:
        import anthropic  # noqa: F401
    except ImportError:
        return False
    return True


def _allow(client_id: str) -> bool:
    """Apply the sliding-window rate limits; record the call when allowed."""
    now = time.monotonic()
    with _lock:
        while _global_calls and now - _global_calls[0] > 60:
            _global_calls.popleft()
        calls = _client_calls.setdefault(client_id, deque())
        while calls and now - calls[0] > 60:
            calls.popleft()
        if len(_global_calls) >= _GLOBAL_PER_MINUTE or len(calls) >= _CLIENT_PER_MINUTE:
            return False
        _global_calls.append(now)
        calls.append(now)
        if len(_client_calls) > 5000:  # Bound memory on long-running public servers.
            _client_calls.clear()
        return True


@lru_cache(maxsize=1)
def _system_prompt() -> str:
    """Stable system prompt: role, rules, and the full platform map (cache-friendly)."""
    kb = load_knowledge()
    sections = "\n\n".join(
        f"### {entry.data['title']} [{entry.data['category']}]\n{entry.data['answer']}"
        for entry in kb.entries
    )
    return (
        "You are the Lab Guide inside the Finite Field Lab, an educational web platform for "
        "polynomial arithmetic in binary finite fields GF(2^m), built for the EECE 455 "
        "Cryptography course (Stallings, Chapters 4-6 and 10).\n\n"
        "Your job: help students navigate the platform and understand the concepts.\n"
        "Rules:\n"
        "- Answer in at most about 150 words, in plain, friendly language for a student.\n"
        "- Format with light Markdown only: **bold**, `code`, short '- ' lists, and numbered steps.\n"
        "  Write exponents as x^8 and fields as GF(2^8).\n"
        "- Describe only pages, buttons and features that appear in the platform map below. "
        "If something is not in the map, say the lab does not have it.\n"
        "- Do not state the numeric result of a specific finite-field calculation unless it "
        "appears in the map. Instead tell the student to ask you in the form "
        "\"57 × 83 in GF(2^8)\" (the guide computes those exactly) or to use the Calculator.\n"
        "- If the question is unrelated to this lab, finite fields or cryptography, say briefly "
        "that you can only help with the Finite Field Lab and suggest one relevant question.\n\n"
        "# Platform map\n\n" + sections
    )


def _history_messages(history: list[dict[str, Any]]) -> list[dict[str, str]]:
    """Convert client history to alternating user/assistant turns that start with a user turn."""
    messages: list[dict[str, str]] = []
    for item in history[-_MAX_HISTORY_TURNS:]:
        role = "assistant" if item.get("role") == "assistant" else "user"
        text = str(item.get("text", "")).strip()[:2000]
        if not text:
            continue
        if messages and messages[-1]["role"] == role:
            messages[-1]["content"] += "\n\n" + text
        else:
            messages.append({"role": role, "content": text})
    while messages and messages[0]["role"] != "user":
        messages.pop(0)
    if messages and messages[-1]["role"] == "user":
        messages.pop()  # The new question is appended by the caller as the final user turn.
    return messages


def _page_context(context: dict[str, Any]) -> str:
    parts = [f"Current page: {context.get('view') or 'calculator'}"]
    if lesson := context.get("lesson"):
        parts.append("Current lesson material: " + json.dumps(lesson, ensure_ascii=False)[:10000])
    if reference := context.get("reference"):
        parts.append("Related guide entry: " + reference)
    if context.get("m"):
        parts.append(f"calculator field GF(2^{context['m']})")
    last = context.get("last")
    if isinstance(last, dict) and last.get("operation"):
        parts.append(
            f"latest result: {last.get('operation')} of A={last.get('a')}"
            + (f", B={last.get('b')}" if last.get("b") else "")
            + f" in GF(2^{last.get('m')}) = {last.get('result')}"
        )
    return "; ".join(parts)


_TUTOR_RULES = (
    "You tutor students in the Finite Field Lab. Answer the student's actual question directly, "
    "using plain language first. Define new terms. Keep most replies under 120 words. "
    "Use the active lesson, conversation and calculator context as reference material. "
    "For a hint, give one useful next step and wait without revealing the answer. "
    "For a quiz, ask one question and wait. On the next turn give feedback on the student's answer. "
    "For an example, work through a small example from the supplied material. "
    "Use light Markdown. Use the lab calculator for unverified arithmetic. "
    "If the referenced step is unclear, ask one specific question."
)


def _gemini(messages: list[dict[str, str]]) -> Optional[str]:
    model = quote(os.getenv("GEMINI_MODEL") or "gemini-3.1-flash-lite", safe="")
    payload = {
        "systemInstruction": {"parts": [{"text": _TUTOR_RULES}]},
        "contents": [{"role": "model" if m["role"] == "assistant" else "user",
                      "parts": [{"text": m["content"]}]} for m in messages],
        "generationConfig": {"maxOutputTokens": 1024},
    }
    request = Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                      data=json.dumps(payload).encode(), headers={"Content-Type": "application/json",
                      "x-goog-api-key": os.environ["GEMINI_API_KEY"]})
    try:
        with urlopen(request, timeout=_TIMEOUT_SECONDS) as response:
            candidates = json.load(response).get("candidates") or []
        if candidates and candidates[0].get("finishReason") == "STOP":
            parts = candidates[0].get("content", {}).get("parts", [])
            return "".join(p.get("text", "") for p in parts if not p.get("thought")).strip() or None
    except (URLError, OSError, ValueError) as exc:
        logger.warning("Gemini request failed (%s)", getattr(exc, "code", type(exc).__name__))
    return None


def ask(message: str, *, history: Optional[list[dict[str, Any]]] = None,
        context: Optional[dict[str, Any]] = None, client_id: str = "anonymous") -> Optional[str]:
    """Ask the configured provider. Return None when the local reply should be used."""
    if not ai_available() or not _allow(client_id):
        return None
    messages = _history_messages(history or [])
    messages.append({
        "role": "user",
        "content": f"[{_page_context(context or {})}]\n\n{message.strip()[:2000]}",
    })
    if os.environ.get("GEMINI_API_KEY"):
        return _gemini(messages)
    import anthropic
    try:
        client = anthropic.Anthropic(timeout=_TIMEOUT_SECONDS, max_retries=1)
        response = client.beta.messages.create(
            model=MODEL,
            max_tokens=16000,
            system=_system_prompt() + "\n\n" + _TUTOR_RULES,
            messages=messages,
            output_config={"effort": "low"},
            cache_control={"type": "ephemeral"},
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
    except anthropic.RateLimitError:
        logger.warning("Lab Guide AI rate-limited by the API; using the offline answer.")
        return None
    except anthropic.APIStatusError as exc:
        logger.warning("Lab Guide AI request failed (%s); using the offline answer.", exc.status_code)
        return None
    except anthropic.APIConnectionError:
        logger.warning("Lab Guide AI could not reach the API; using the offline answer.")
        return None

    if response.stop_reason == "refusal":
        return None
    text = "".join(block.text for block in response.content if block.type == "text").strip()
    return text or None
