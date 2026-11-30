"""Lab Guide assistant: retrieval, exact calculations, context answers, KB integrity, AI mode."""
import json
import re
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

from backend.engine import assistant, assistant_ai

sys.path.insert(0, str(Path(__file__).parent))
from assistant_cases import OFF_TOPIC, ROUTING_CASES  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
INDEX_HTML = (ROOT / "frontend" / "index.html").read_text(encoding="utf-8")
PAGE_IDS = set(re.findall(r'\bid="([^"]+)"', INDEX_HTML))
LESSON_IDS = set(re.findall(r'^\s{4}id: "([a-z]+)"', (ROOT / "frontend" / "lesson-data.js").read_text(encoding="utf-8"), re.M))


# --------------------------------------------------------------------------- #
# Retrieval                                                                   #
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize("question,expected", ROUTING_CASES)
def test_paraphrased_questions_reach_the_right_entry(question, expected):
    reply = assistant.respond(question)
    assert reply["topic"] == expected, (question, reply["topic"], reply["source"])
    assert reply["source"] == "knowledge"


@pytest.mark.parametrize("question", OFF_TOPIC)
def test_off_topic_questions_are_not_answered_confidently(question):
    reply = assistant.respond(question)
    assert reply["source"] == "fallback"
    assert reply["suggestions"], "a fallback should still offer next steps"


def test_tokenizer_maps_synonyms_and_drops_stopwords():
    assert assistant.tokenize("What is the modulo reduction?") == ["reduce", "reduce"]
    assert "sbox" in assistant.tokenize("SubBytes S-box")


# --------------------------------------------------------------------------- #
# Exact calculations                                                          #
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize("question,expected", [
    ("57 x 83 in GF(2^8)", "57 × 83 = C1"),
    ("{57} × {83}", "57 × 83 = C1"),
    ("multiply 02 by 87 in GF(2^8)", "02 × 87 = 15"),
    ("57 + 83 in GF(2^8)", "57 + 83 = D4"),
    ("57 xor 83 in gf(2^8)", "57 + 83 = D4"),
    ("inverse of 95 in GF(2^8)", "95^-1 = 8A"),
    ("{95}^-1", "95^-1 = 8A"),
    ("C1 / 83 in GF(2^8)", "C1 / 83 = 57"),
    ("reduce 100 in GF(2^8)", "100 mod m(x) = 1B"),
    ("S-box of 53", "S-box(53) = ED"),
    ("sbox 00", "S-box(00) = 63"),
    ("is x^8 + 1 irreducible?", "is reducible"),
    ("is x^8+x^4+x^3+x+1 irreducible", "is irreducible"),
    ("multiply (x^6+x^4+x^2+x+1) by (x^7+x+1) in GF(2^8)", "57 × 83 = C1"),
])
def test_calculations_are_exact(question, expected):
    reply = assistant.respond(question, {"m": 163})
    assert reply["source"] == "compute"
    assert expected in reply["reply"]
    assert reply["actions"], "calculations offer a button to see the steps"


def test_calculation_without_field_uses_the_calculator_field():
    reply = assistant.respond("57 × 83", {"m": 163})
    assert "GF(2^163)" in reply["reply"] and "2B79" in reply["reply"]
    assert "your calculator field" in reply["reply"]


def test_zero_has_no_inverse_and_division_by_zero_is_explained():
    assert "has no inverse" in assistant.respond("inverse of 0 in GF(2^8)")["reply"]
    assert "Can't divide" in assistant.respond("divide 57 by 0 in GF(2^8)")["reply"]


def test_unsupported_field_lists_the_supported_degrees():
    reply = assistant.respond("57 × 83 in GF(2^9)")
    assert "isn't one of the lab's fields" in reply["reply"] and "163" in reply["reply"]


def test_concept_questions_with_numbers_are_not_mistaken_for_calculations():
    assert assistant.respond("why is 1+1=0")["source"] == "knowledge"
    assert assistant.respond("What is Table 4.7?")["topic"] == "concept-euclid"
    assert assistant.respond("why m=163")["topic"] == "concept-field-sizes"


def test_calculate_actions_carry_everything_the_calculator_needs():
    action = assistant.respond("C1 / 83 in GF(2^8)")["actions"][0]
    assert action == {"type": "calculate", "label": action["label"], "m": 8, "operation": "divide",
                      "a": "C1", "b": "83", "base": "hex"}


# --------------------------------------------------------------------------- #
# Context-aware replies                                                       #
# --------------------------------------------------------------------------- #
def test_explain_my_result_uses_the_page_context():
    last = {"operation": "inverse", "m": 8, "a": "95", "result": "8A", "verified": True}
    reply = assistant.respond("explain my result", {"last": last})
    assert "8A" in reply["reply"] and "Table 4.7" in reply["reply"] and "verified" in reply["reply"]


def test_explain_without_a_result_asks_for_one():
    reply = assistant.explain_last_result({})
    assert "Run a calculation first" in reply["reply"]


@pytest.mark.parametrize("view,topic", [("modulus", "view-modulus"), ("game", "view-game"), ("lessons", "view-lessons")])
def test_what_can_i_do_here_answers_for_the_current_page(view, topic):
    assert assistant.respond("what can I do here?", {"view": view})["topic"] == topic


def test_greetings_and_welcome_offer_page_suggestions():
    assert assistant.respond("hello", {"view": "modulus"})["suggestions"] == assistant.SUGGESTIONS["modulus"]
    assert assistant.welcome("applications")["suggestions"] == assistant.SUGGESTIONS["applications"]


@pytest.mark.parametrize("view", assistant.VIEWS)
def test_every_page_suggestion_gets_a_real_answer(view):
    for suggestion in assistant.SUGGESTIONS[view]:
        assert assistant.respond(suggestion, {"view": view, "m": 8})["source"] in {"knowledge", "compute"}, suggestion


# --------------------------------------------------------------------------- #
# Knowledge-base integrity                                                    #
# --------------------------------------------------------------------------- #
KB = json.loads((ROOT / "data" / "assistant_knowledge.json").read_text(encoding="utf-8"))["entries"]


def test_entry_ids_are_unique_and_answers_present():
    ids = [entry["id"] for entry in KB]
    assert len(ids) == len(set(ids))
    for entry in KB:
        assert entry["answer"].strip() and entry["title"].strip() and entry["keywords"]
        assert entry["category"] in {"navigation", "howto", "concept"}


@pytest.mark.parametrize("entry", KB, ids=lambda e: e["id"])
def test_entry_actions_point_at_real_views_controls_and_lessons(entry):
    for action in entry.get("actions", []):
        assert action["type"] in {"navigate", "calculate", "fill", "open"}
        assert action["label"]
        if "view" in action:
            assert action["view"] in assistant.VIEWS
        if "app" in action:
            assert f"app-tab-{action['app']}" in PAGE_IDS
        if "lesson" in action:
            assert action["lesson"] in LESSON_IDS
        if "focus" in action:
            assert action["focus"] in PAGE_IDS, action["focus"]
        if action["type"] == "fill":
            assert action["submit"] in PAGE_IDS and all(field in PAGE_IDS for field in action["fields"])
        if action["type"] == "open":
            assert action["target"] in {"upload", "tour"}
        if action["type"] == "calculate":
            assert action["operation"] in {"add", "subtract", "modulo", "multiply", "inverse", "divide"}


def test_followups_resolve_to_answers():
    for entry in KB:
        for followup in entry.get("followups", []):
            assert assistant.respond(followup, {"m": 8})["source"] in {"knowledge", "compute"}, (entry["id"], followup)


# --------------------------------------------------------------------------- #
# Optional AI mode (no network: a fake client stands in for the SDK)          #
# --------------------------------------------------------------------------- #
@pytest.fixture
def fake_sdk(monkeypatch):
    """Install a fake `anthropic` module and credentials; returns the recorded calls."""
    calls = []
    state = {"stop_reason": "end_turn", "text": "Use the **Modulus explorer**."}

    class FakeMessages:
        def create(self, **kwargs):
            calls.append(kwargs)
            content = [SimpleNamespace(type="thinking", thinking=""), SimpleNamespace(type="text", text=state["text"])]
            return SimpleNamespace(stop_reason=state["stop_reason"], content=content)

    class FakeClient:
        def __init__(self, **kwargs):
            self.beta = SimpleNamespace(messages=FakeMessages())

    class APIStatusError(Exception):
        status_code = 500

    module = SimpleNamespace(Anthropic=FakeClient, RateLimitError=type("RateLimitError", (APIStatusError,), {}),
                             APIStatusError=APIStatusError, APIConnectionError=type("APIConnectionError", (Exception,), {}))
    monkeypatch.setitem(sys.modules, "anthropic", module)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("LAB_GUIDE_AI", raising=False)
    monkeypatch.setattr(assistant_ai, "_global_calls", type(assistant_ai._global_calls)())
    monkeypatch.setattr(assistant_ai, "_client_calls", {})
    return SimpleNamespace(calls=calls, state=state)


def test_ai_mode_is_off_without_credentials(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("ANTHROPIC_AUTH_TOKEN", raising=False)
    assert assistant_ai.ai_available() is False
    assert assistant_ai.ask("anything") is None


def test_gemini_uses_lesson_and_history(monkeypatch):
    import io
    import json
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.delenv("LAB_GUIDE_AI", raising=False)
    def send(request, timeout):
        assert request.get_header("X-goog-api-key") == "test-key"
        payload = json.loads(request.data)
        assert [turn["role"] for turn in payload["contents"]] == ["user", "model", "user"]
        assert "polynomial basis" in payload["contents"][-1]["parts"][0]["text"]
        return io.BytesIO(b'{"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":"One hint."}]}}]}')
    monkeypatch.setattr(assistant_ai, "urlopen", send)
    assert assistant_ai.ask("Give me a hint", client_id="gemini-test",
                            history=[{"role":"user","text":"Why?"}, {"role":"assistant","text":"Try this."}],
                            context={"lesson":{"title":"polynomial basis"}}) == "One hint."


def test_ai_mode_can_be_switched_off(fake_sdk, monkeypatch):
    monkeypatch.setenv("LAB_GUIDE_AI", "off")
    assert assistant_ai.ai_available() is False


def test_ai_request_is_grounded_and_configured(fake_sdk):
    history = [{"role": "assistant", "text": "Hi!"}, {"role": "user", "text": "hello"}, {"role": "assistant", "text": "Hey"}]
    text = assistant_ai.ask("tell me something about fields", history=history,
                            context={"view": "modulus", "m": 163}, client_id="t")
    assert text == "Use the **Modulus explorer**."
    call = fake_sdk.calls[0]
    assert call["model"] == "claude-opus-5-5"
    assert call["output_config"] == {"effort": "low"}
    assert call["fallbacks"] == "default" and "server-side-fallback-2026-07-01" in call["betas"]
    assert "Platform map" in call["system"] and "Modulus explorer" in call["system"]
    roles = [m["role"] for m in call["messages"]]
    assert roles[0] == "user" and roles[-1] == "user"
    assert all(a != b for a, b in zip(roles, roles[1:])), "turns must alternate"
    assert "Current page: modulus" in call["messages"][-1]["content"]


def test_ai_refusal_falls_back_to_the_offline_answer(fake_sdk):
    fake_sdk.state["stop_reason"] = "refusal"
    assert assistant_ai.ask("question", client_id="t") is None


def test_ai_rate_limit_per_client(fake_sdk):
    answers = [assistant_ai.ask("q", client_id="same") for _ in range(assistant_ai._CLIENT_PER_MINUTE + 2)]
    assert answers[:assistant_ai._CLIENT_PER_MINUTE] == ["Use the **Modulus explorer**."] * assistant_ai._CLIENT_PER_MINUTE
    assert answers[-1] is None
