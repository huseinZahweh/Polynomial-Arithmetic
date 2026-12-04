"""Lab Guide: an offline assistant for platform navigation, concepts, and live calculations.

Purpose
-------
Answers three kinds of questions without any external service:

1. **Navigation / how-to** ("where is the AES S-box?", "how do I upload a file?") and
2. **Concepts** ("why is addition XOR?", "what is Table 4.7?") by ranking the curated
   entries in ``data/assistant_knowledge.json`` with a small TF-IDF style scorer that
   understands synonyms (``mod`` -> ``reduce``, ``s-box`` -> ``sbox`` ...).
3. **Calculations** ("57 x 83 in GF(2^8)", "inverse of 95", "is x^8 + 1 irreducible?",
   "S-box of 53") by parsing the request and running the real engine, so numbers in an
   answer are always exact.

Every reply carries *actions* (open a view, open an application tab or lesson, fill a
form, run a calculation) that the browser turns into buttons, plus follow-up suggestions.

An optional AI mode (see :mod:`backend.engine.assistant_ai`) handles open-ended questions
the knowledge base cannot answer confidently; it is grounded with the best-matching
entries and the user's current page.
"""
from __future__ import annotations

import difflib
import json
import math
import re
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any, Optional

from .additive import modulo
from .division import GF2M_DIVIDE
from .exceptions import GF2mInverseError
from .explorations import compute_aes_sbox, explore_modulus
from .extended_euclid import EXTENDED_EUCLID_GF2M
from .fields import get_field, is_supported, list_supported_degrees
from .multiply import multiply_traced
from .polyrepr import ALGEBRAIC_TO_INT, INT_TO_ALGEBRAIC

KNOWLEDGE_PATH = Path(__file__).resolve().parents[2] / "data" / "assistant_knowledge.json"

VIEWS = ("home", "calculator", "lessons", "visual", "game", "modulus", "applications")

# Minimum retrieval score for a confident knowledge-base answer.
CONFIDENT_SCORE = 3.2

_STOPWORDS = frozenset(
    "a an the is are was were be been am i me my we you your it its this that these those "
    "to of in on at for with by from as and or but not no do does did can could should would "
    "will shall may might must please tell show give explain what whats which who whom whose "
    "how why when where there here about into than then so just also any some get got let "
    "lets us our i'm im you're youre it's thing things way ways mean means use using used "
    "want need like know see one two change make set work works does doing done "
    "really actually exactly okay ok open go take find navigate located available run "
    "page tab section related relate relation connection connected".split()
)

# Map surface words to a canonical token so different phrasings meet the same entries.
_SYNONYMS = {
    "modulo": "reduce", "mod": "reduce", "reduction": "reduce", "reducing": "reduce",
    "remainder": "reduce", "wrap": "reduce",
    "multiplication": "multiply", "multiplying": "multiply", "product": "multiply",
    "times": "multiply", "multiplied": "multiply",
    "addition": "add", "adding": "add", "sum": "add", "plus": "add",
    "subtraction": "subtract", "minus": "subtract", "difference": "subtract",
    "division": "divide", "dividing": "divide", "quotient": "divide", "divided": "divide",
    "inversion": "inverse", "invert": "inverse", "reciprocal": "inverse", "inverting": "inverse",
    "s-box": "sbox", "subbyte": "sbox", "subbytes": "sbox", "substitution": "sbox",
    "elliptic": "ecc", "curve": "ecc", "ecdh": "ecc",
    "ghash": "gcm", "tweak": "xts",
    "irreducibility": "irreducible", "factorization": "irreducible",
    "algebraic": "polynomial", "poly": "polynomial",
    "hexadecimal": "hex",
    "euclidean": "euclid", "eea": "euclid", "bezout": "euclid",
    "url": "link", "download": "export", "markdown": "export",
    "batch": "upload", "import": "upload", "drop": "upload",
    "randomize": "random", "generate": "random",
    "traces": "trace", "steps": "trace", "step": "trace",
    "galois": "gf", "gf2m": "gf", "gf(2^m)": "gf", "finite": "gf",
    "lesson": "lessons", "tutorial": "tour", "walkthrough": "tour",
    "xor": "xor", "exclusive": "xor",
    "verify": "verified", "verification": "verified", "proof": "verified",
    "animation": "visual", "animated": "visual",
    "chatbot": "assistant", "bot": "assistant",
}

_NAV_CUES = re.compile(r"\b(where|find|open|go to|goto|take me|navigate|show me|get to|located?|which (page|tab))\b")
_CONCEPT_CUES = re.compile(r"\b(what is|what's|whats|what are|what does|why|explain|meaning|define|definition|how does|how do .* work)\b")


def _stem(word: str) -> str:
    """Light suffix stripping so 'polynomials' and 'polynomial' share a token."""
    if len(word) > 4 and word.endswith("ies"):
        return word[:-3] + "y"
    if len(word) > 3 and word.endswith("s") and not word.endswith(("ss", "us", "is")):
        return word[:-1]
    return word


def tokenize(text: str) -> list[str]:
    """Lowercase, split, stem, map synonyms, and drop stop words."""
    lowered = text.lower()
    # Field names are one concept: "GF(2)" is the binary field, "GF(2^8)" / "GF(2^m)" a field GF(2^m).
    lowered = re.sub(r"gf\s*\(\s*2\s*\)", " gf2 ", lowered)
    lowered = re.sub(r"gf\s*\(\s*2\s*(?:\^|\*\*)?\s*[a-z0-9]+\s*\)", " gf ", lowered)
    words = re.findall(r"[a-z0-9][a-z0-9\-\^\(\)\.]*", lowered)
    tokens: list[str] = []
    for raw in words:
        word = raw.strip("().-")
        if not word or word in _STOPWORDS:
            continue
        word = _SYNONYMS.get(word, word)
        word = _SYNONYMS.get(_stem(word), _stem(word))
        tokens.append(word)
    return tokens


def _normalize_phrase(text: str) -> str:
    return " ".join(re.findall(r"[a-z0-9\^\(\)\-\.]+", text.lower()))


@dataclass
class _Entry:
    data: dict[str, Any]
    keyword_tokens: set[str] = field(default_factory=set)
    title_tokens: set[str] = field(default_factory=set)
    body_tokens: set[str] = field(default_factory=set)
    phrases: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class KnowledgeBase:
    """Indexed knowledge base entries plus inverse document frequencies."""

    entries: tuple[_Entry, ...]
    idf: dict[str, float]
    vocabulary: tuple[str, ...] = ()

    def by_id(self, entry_id: str) -> Optional[dict[str, Any]]:
        """Return the knowledge entry with this ``id``, or ``None``."""
        for entry in self.entries:
            if entry.data["id"] == entry_id:
                return entry.data
        return None


@lru_cache(maxsize=1)
def load_knowledge(path: str = str(KNOWLEDGE_PATH)) -> KnowledgeBase:
    """Load and index the curated knowledge base (cached for the process lifetime)."""
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    entries: list[_Entry] = []
    for item in raw["entries"]:
        entry = _Entry(data=item)
        for keyword in item.get("keywords", []):
            entry.keyword_tokens.update(tokenize(keyword))
            phrase = _normalize_phrase(keyword)
            if " " in phrase or len(phrase) >= 4:
                entry.phrases.append(phrase)
        entry.title_tokens = set(tokenize(item["title"]))
        entry.body_tokens = set(tokenize(item["answer"]))
        entries.append(entry)
    doc_count = len(entries)
    frequency: dict[str, int] = {}
    for entry in entries:
        for token in entry.keyword_tokens | entry.title_tokens | entry.body_tokens:
            frequency[token] = frequency.get(token, 0) + 1
    idf = {token: math.log(1 + doc_count / count) for token, count in frequency.items()}
    # Words a typo can be corrected to: every indexed token plus every synonym surface form.
    vocabulary = tuple(sorted(w for w in set(idf) | set(_SYNONYMS) if len(w) >= 4 and w.isalpha()))
    return KnowledgeBase(tuple(entries), idf, vocabulary)


def _correct(token: str, kb: KnowledgeBase) -> str:
    """Map a misspelled word to the closest known word ("irreducable" -> "irreducible")."""
    if token in kb.idf or len(token) < 5 or not token.isalpha():
        return token
    match = difflib.get_close_matches(token, kb.vocabulary, n=1, cutoff=0.82)
    if not match:
        return token
    word = _SYNONYMS.get(match[0], match[0])
    return word if word in kb.idf else _SYNONYMS.get(_stem(word), _stem(word))


def rank(message: str, view: Optional[str] = None, kb: Optional[KnowledgeBase] = None) -> list[tuple[float, dict[str, Any]]]:
    """Score every entry against ``message``; returns ``(score, entry)`` best first."""
    kb = kb or load_knowledge()
    tokens = [_correct(token, kb) for token in tokenize(message)]
    phrase_text = " " + _normalize_phrase(message) + " "
    wants_nav = bool(_NAV_CUES.search(message.lower()))
    wants_concept = bool(_CONCEPT_CUES.search(message.lower()))
    unique = set(tokens)
    scored: list[tuple[float, dict[str, Any]]] = []
    for entry in kb.entries:
        score = 0.0
        matched = 0
        for token in unique:
            weight = kb.idf.get(token, 0.0)
            if token in entry.keyword_tokens:
                score += 1.6 * weight
                matched += 1
            elif token in entry.title_tokens:
                score += 1.1 * weight
                matched += 1
            elif token in entry.body_tokens:
                score += 0.25 * weight
                matched += 0.5
        for phrase in entry.phrases:
            if f" {phrase} " in phrase_text:
                score += 1.5 + 0.8 * phrase.count(" ")
        # Scale by how much of the question this entry explains, so one rare shared word
        # ("dark *mode*") cannot outrank the fact that the rest of the question is unknown.
        if unique:
            score *= min(1.0, matched / len(unique))
        category = entry.data.get("category")
        if score > 0:
            if wants_nav and category == "navigation":
                score *= 1.25
            if wants_concept and category == "concept":
                score *= 1.25
            if wants_nav and not wants_concept and category == "concept":
                score *= 0.85
        scored.append((round(score, 3), entry.data))
    scored.sort(key=lambda pair: pair[0], reverse=True)
    return scored


# --------------------------------------------------------------------------- #
# Calculation intents                                                         #
# --------------------------------------------------------------------------- #
_FIELD_PATTERNS = (
    re.compile(r"gf\s*\(\s*2\s*(?:\^|\*\*)\s*(\d{1,3})\s*\)", re.I),
    re.compile(r"gf\s*\(\s*2\s*([2-8]|163|233|239|283|409|571)\s*\)", re.I),
    re.compile(r"\bm\s*=\s*(\d{1,3})\b", re.I),
    re.compile(r"\b(\d{1,3})[- ]?bit (?:field|gf)\b", re.I),
)
_POLY_RE = re.compile(r"\(([^()]*x[^()]*)\)", re.I)
_BRACE_RE = re.compile(r"\{\s*([0-9a-f]+)\s*\}", re.I)
_PREFIXED_RE = re.compile(r"\b0x([0-9a-f]+)\b|\b0b([01]+)\b", re.I)


@dataclass
class _Operand:
    value: int
    text: str


def _extract_field(message: str) -> tuple[Optional[int], str]:
    """Return an explicitly named field degree and the message with that text removed."""
    for pattern in _FIELD_PATTERNS:
        match = pattern.search(message)
        if match:
            return int(match.group(1)), message[: match.start()] + " " + message[match.end():]
    if re.search(r"\baes\b", message, re.I):
        return 8, message
    return None, message


def _extract_operands(text: str) -> tuple[list[_Operand], str]:
    """Pull polynomial, braced, prefixed, and bare-hex operands in reading order.

    Returns the operands and the text with each operand replaced by a placeholder, so the
    remaining text holds only the operation words and symbols.
    """
    found: list[tuple[int, _Operand]] = []
    masked = list(text)

    def take(match: re.Match[str], value: int) -> None:
        found.append((match.start(), _Operand(value, match.group(0).strip())))
        for i in range(match.start(), match.end()):
            masked[i] = " "
        masked[match.start()] = "\x00"

    for match in _POLY_RE.finditer(text):
        try:
            take(match, ALGEBRAIC_TO_INT(match.group(1).replace("·", "")))
        except ValueError:
            continue
    current = "".join(masked)
    for match in _BRACE_RE.finditer(current):
        take(match, int(match.group(1), 16))
    current = "".join(masked)
    for match in _PREFIXED_RE.finditer(current):
        take(match, int(match.group(1), 16) if match.group(1) else int(match.group(2), 2))
    current = "".join(masked)
    # Bare hex tokens: must contain a digit (so words like "add" or "face" are not numbers),
    # or be upper-case hex letters as typed (e.g. "FF").
    for match in re.finditer(r"(?<![\w^])([0-9A-Fa-f]+)(?![\w^])", current):
        token = match.group(1)
        if any(ch.isdigit() for ch in token) or (token.isupper() and len(token) >= 2):
            take(match, int(token, 16))
    found.sort(key=lambda pair: pair[0])
    return [operand for _, operand in found], "".join(masked)


def _detect_operation(rest: str, count: int, original: str = "") -> Optional[str]:
    """Infer the operation from what remains after operands are masked out.

    ``original`` is the unmasked text, used for notations such as ``^-1`` whose digits
    would otherwise be taken for an operand.
    """
    low = rest.lower()
    if re.search(r"s-?box|subbytes?", low):
        return "sbox"
    if re.search(r"irreducib|reducible|factor", low):
        return "irreducible"
    if (re.search(r"inverse|invert|reciprocal|⁻¹|\bto the minus one\b", low)
            or re.search(r"\^\s*[-−]\s*1\b", original)
            or re.search(r"\b1\s*/\s*\x00", rest)):
        return "inverse"
    if count >= 2:
        if re.search(r"divid|÷|\x00\s*/\s*\x00|\bover\b|quotient", low):
            return "divide"
        if re.search(r"multipl|times|product|×|\*|·|\x00\s*x\s*\x00", low):
            return "multiply"
        if re.search(r"subtract|minus|difference|\x00\s*[-−]\s*\x00", low):
            return "subtract"
        if re.search(r"\badd|plus|sum|xor|⊕|\x00\s*\+\s*\x00", low):
            return "add"
    if re.search(r"\bmod\b|modulo|reduc", low):
        return "modulo"
    return None


_OP_SYMBOL = {"add": "+", "subtract": "−", "multiply": "×", "divide": "/"}


def _fmt(value: int, m: int) -> str:
    """Upper-case hex; byte fields keep two digits (``0F``), larger fields drop leading zeros."""
    return format(value, "X").rjust(2 if m <= 8 else 1, "0")


def _poly(value: int) -> str:
    return INT_TO_ALGEBRAIC(value)


def _calc_action(label: str, m: int, operation: str, a: int, b: Optional[int] = None) -> dict[str, Any]:
    action = {"type": "calculate", "label": label, "m": m, "operation": operation,
              "a": format(a, "X"), "base": "hex"}
    if b is not None:
        action["b"] = format(b, "X")
    return action


def answer_calculation(message: str, context: dict[str, Any]) -> Optional[dict[str, Any]]:
    """Answer arithmetic requests with exact engine results, or ``None`` if not a calculation."""
    if re.match(r"\s*(why|explain)\b", message, re.I):
        return None  # "why is 1 + 1 = 0?" asks for a concept, not a number.
    if re.search(r"irreducib|reducible\b", message, re.I):
        # Polynomials are usually typed without parentheses here ("is x^8 + 1 irreducible?").
        plain = _irreducible_plain(message)
        if plain is not None:
            return plain
    explicit_m, rest = _extract_field(message)
    operands, masked = _extract_operands(rest)
    operation = _detect_operation(masked, len(operands), rest)
    if operation is None:
        return None
    if operation == "irreducible":
        return _irreducible(operands[0].value) if operands else None
    if operation == "sbox":
        if not operands:
            return None
        return _sbox(operands[0].value)
    needed = 1 if operation in ("inverse", "modulo") else 2
    if len(operands) < needed:
        return None

    m = explicit_m
    note = ""
    if m is None:
        m = context.get("m") if is_supported(context.get("m")) else 8
        if not explicit_m and all(op.value < 256 for op in operands) and m != 8 and re.search(r"\{", message):
            m = 8  # Stallings' {xx} byte notation implies the AES field.
        note = f" (I used GF(2^{m}), {'your calculator field' if m == context.get('m') else 'the AES field'}; add \"in GF(2^8)\" or another field to choose.)"
    if not is_supported(m):
        degrees = ", ".join(str(d) for d in list_supported_degrees())
        return _reply(f"GF(2^{m}) isn't one of the lab's fields. Supported degrees: {degrees}.",
                      source="compute", followups=["Why these field sizes?"])
    field = get_field(m)
    a = operands[0].value
    b = operands[1].value if needed == 2 else None

    if operation in ("add", "subtract"):
        ra, rb = modulo(a, field.mod_poly, m), modulo(b, field.mod_poly, m)
        result = ra ^ rb
        text = (f"In GF(2^{m}): **{_fmt(a, m)} {_OP_SYMBOL[operation]} {_fmt(b, m)} = {_fmt(result, m)}**{note}\n\n"
                f"Addition and subtraction are both bitwise XOR, with no carries:\n"
                f"`{format(ra, f'0{m}b')}` ⊕ `{format(rb, f'0{m}b')}` = `{format(result, f'0{m}b')}`")
        if a != ra or b != rb:
            text += "\n\nThe operands were reduced modulo m(x) first."
        return _reply(text, source="compute",
                      actions=[_calc_action("Open in Calculator", m, operation, a, b)],
                      followups=["Why is addition the same as subtraction?"])

    if operation == "modulo":
        result = modulo(a, field.mod_poly, m)
        text = (f"**{_fmt(a, m)} mod m(x) = {_fmt(result, m)}** in GF(2^{m}){note}\n\n"
                f"m(x) = {_poly(field.mod_poly)}. While the degree is {m} or more, XOR m(x) shifted under the leading term.")
        return _reply(text, source="compute",
                      actions=[_calc_action("Show the reduction steps", m, "modulo", a)],
                      followups=["What does Reduce do?"])

    if operation == "multiply":
        result, trace = multiply_traced(a, b, field.mod_poly, m)
        text = (f"In GF(2^{m}): **{_fmt(a, m)} × {_fmt(b, m)} = {_fmt(result, m)}**{note}\n\n"
                f"= {_poly(result)}\n\nShift-and-XOR used {trace.partial_products} partial products "
                f"and {trace.reductions} reductions by m(x) = {_poly(field.mod_poly)}.")
        return _reply(text, source="compute",
                      actions=[_calc_action("See Tables 1 & 2 in the Calculator", m, "multiply", a, b)],
                      followups=["How does Shift-and-XOR work?"])

    if operation == "inverse":
        try:
            result, trace = EXTENDED_EUCLID_GF2M(field.mod_poly, m, a)
        except GF2mInverseError:
            return _reply(f"**{_fmt(a, m)} has no inverse in GF(2^{m})**: it reduces to 0 modulo m(x), and 0 has no multiplicative inverse.{note}",
                          source="compute",
                          actions=[_calc_action("See where Euclid stops", m, "inverse", a)],
                          followups=["Why does 0 have no inverse?"])
        rows = trace["termination"]["iterations"]
        text = (f"In GF(2^{m}): **{_fmt(a, m)}^-1 = {_fmt(result, m)}**{note}\n\n"
                f"Extended Euclid (Table 4.7) reached B3 = 1 after {rows} step{'s' if rows != 1 else ''}. "
                f"Check: {_fmt(a, m)} × {_fmt(result, m)} = 1.")
        return _reply(text, source="compute",
                      actions=[_calc_action("See Table 4.7 in the Calculator", m, "inverse", a)],
                      followups=["How does the inverse work?"])

    if operation == "divide":
        try:
            result, _ = GF2M_DIVIDE(a, b, field.mod_poly, m)
        except GF2mInverseError:
            return _reply(f"**Can't divide by {_fmt(b, m)} in GF(2^{m})**: it reduces to 0, which has no inverse.{note}",
                          source="compute", followups=["Why does 0 have no inverse?"])
        text = (f"In GF(2^{m}): **{_fmt(a, m)} / {_fmt(b, m)} = {_fmt(result, m)}**{note}\n\n"
                f"Two stages: find {_fmt(b, m)}^-1 with Extended Euclid, then multiply by Shift-and-XOR. "
                f"Check: {_fmt(result, m)} × {_fmt(b, m)} = {_fmt(modulo(a, field.mod_poly, m), m)}.")
        return _reply(text, source="compute",
                      actions=[_calc_action("Open in Calculator", m, "divide", a, b)],
                      followups=["How is division done?"])
    return None


def _irreducible_plain(message: str) -> Optional[dict[str, Any]]:
    match = re.search(r"((?:x\s*(?:\^\s*\d+)?|1)(?:\s*\+\s*(?:x\s*(?:\^\s*\d+)?|1))+)", message, re.I)
    if not match:
        return None
    try:
        value = ALGEBRAIC_TO_INT(match.group(1))
    except ValueError:
        return None
    return _irreducible(value)


def _irreducible(value: int) -> dict[str, Any]:
    degree = value.bit_length() - 1
    if not 2 <= degree <= 571:
        return _reply("The Modulus explorer tests polynomials of degree 2 to 571. Try something like x^8 + x^4 + x^3 + x + 1.",
                      source="compute", followups=["What is an irreducible polynomial?"])
    result = explore_modulus(value)
    poly = _poly(value)
    fill = {"type": "fill", "label": "Show it in the Modulus explorer", "view": "modulus",
            "fields": {"custom-modulus": poly, "modulus-base": "algebraic"}, "submit": "modulus-form"}
    if result["irreducible"]:
        text = (f"**{poly} is irreducible** (degree {degree}). It has no nontrivial factors, so it can serve as m(x) "
                f"for GF(2^{degree}).")
    else:
        witness = result["witness"]
        text = (f"**{poly} is reducible**, so it can't define a field.\n\nWitness: "
                f"({witness['a']['poly']}) · ({witness['b']['poly']}) = {poly}.")
    return _reply(text, source="compute", actions=[fill], followups=["What is an irreducible polynomial?"])


def _sbox(byte: int) -> dict[str, Any]:
    if byte > 0xFF:
        return _reply("The AES S-box takes one byte, from 00 to FF.", source="compute")
    result = compute_aes_sbox(byte)
    inv = result["inverse"]["hex"].upper()
    out = result["output"]["hex"].upper()
    first = (f"its inverse in GF(2^8) is **{inv}**" if byte else "00 has no inverse, so AES uses 00")
    text = (f"**S-box({byte:02X}) = {out}**\n\nFirst, {first}. Then the affine map XORs that value with its four left "
            f"rotations and the constant 63.")
    fill = {"type": "fill", "label": "Trace it in the AES S-box", "view": "applications", "app": "aes",
            "fields": {"aes-byte": f"{byte:02X}", "aes-base": "hex"}, "submit": "aes-form"}
    return _reply(text, source="compute", actions=[fill], followups=["Where does AES use GF(2^8)?"])


# --------------------------------------------------------------------------- #
# Context-aware answers                                                       #
# --------------------------------------------------------------------------- #
_VIEW_ENTRY = {
    "home": "overview-platform",
    "calculator": "view-calculator", "lessons": "view-lessons", "visual": "view-visual",
    "modulus": "view-modulus", "applications": "view-applications",
    "game": "view-game",
}

SUGGESTIONS = {
    "home": ["What is GF(2^m)?", "How do I enter a polynomial?", "How do I play Bit Vault?"],
    "calculator": ["How do I enter a polynomial?", "Show me 57 × 83 in GF(2^8)", "What do the calculation steps show?", "How long can an input be?"],
    "lessons": ["What is GF(2^m)?", "Why is addition XOR?", "Open the Euclid lesson", "How does Shift-and-XOR work?"],
    "visual": ["What is a generator g?", "How does Shift-and-XOR work?", "What is GF(2^m)?"],
    "game": ["How do I play Bit Vault?", "How does Lightning Round work?", "What is multiplying by x?", "Why is addition XOR?"],
    "modulus": ["What is an irreducible polynomial?", "Is x^8 + 1 irreducible?", "Why these field sizes?"],
    "applications": ["Where does AES use GF(2^8)?", "S-box of 53", "What is XTS-AES?", "How is ECC related?"],
}

_GREETING = re.compile(r"^\s*(hi|hello|hey|salam|marhaba|good (morning|afternoon|evening)|yo)\b[!. ]*$", re.I)
_THANKS = re.compile(r"^\s*(thanks|thank you|thx|merci|great|awesome|perfect|cool|ok(ay)?)\b[!. ]*$", re.I)
_HERE = re.compile(r"(what can i do here|what is this (page|tab|view)|where am i|this page|help me here|explain this page)", re.I)
_WHAT_IS_THIS = re.compile(r"^\s*(what('?s| is) this|what is that)\s*(site|website|platform|app|lab|project|thing)?\s*\??\s*$", re.I)
_EXPLAIN_RESULT = re.compile(r"(explain|understand|what does|walk me through|read).{0,30}\b(my |this |the |last )?(result|answer|calculation|steps|trace|output)\b", re.I)


def _reply(text: str, *, source: str, actions: Optional[list[dict[str, Any]]] = None,
           followups: Optional[list[str]] = None, topic: Optional[str] = None) -> dict[str, Any]:
    return {"reply": text, "actions": actions or [], "suggestions": followups or [],
            "source": source, "topic": topic}


def _from_entry(entry: dict[str, Any], source: str = "knowledge") -> dict[str, Any]:
    return _reply(entry["answer"], source=source, actions=list(entry.get("actions", [])),
                  followups=list(entry.get("followups", [])), topic=entry["id"])


def explain_last_result(last: dict[str, Any]) -> dict[str, Any]:
    """Explain the user's most recent Calculator result from the summary the page sends."""
    op = str(last.get("operation", ""))
    m = last.get("m")
    a, b, result = last.get("a"), last.get("b"), last.get("result")
    head = {
        "add": f"You added A = {a} and B = {b} in GF(2^{m}), which gave **{result}**.",
        "subtract": f"You subtracted B = {b} from A = {a} in GF(2^{m}), which gave **{result}**.",
        "modulo": f"You reduced A = {a} modulo m(x) in GF(2^{m}), which gave **{result}**.",
        "multiply": f"You multiplied A = {a} by B = {b} in GF(2^{m}), which gave **{result}**.",
        "inverse": f"You inverted A = {a} in GF(2^{m}), which gave **{result}**.",
        "divide": f"You divided A = {a} by B = {b} in GF(2^{m}), which gave **{result}**.",
    }.get(op)
    if not head:
        return _reply("Run a calculation first, then ask me to explain it.", source="knowledge",
                      actions=[{"type": "navigate", "label": "Open the Calculator", "view": "calculator", "focus": "poly-a"}])
    body = {
        "add": "Each bit column was XORed: matching 1s cancel (1 ⊕ 1 = 0), and nothing carries. The steps panel shows each column's XOR.",
        "subtract": "In characteristic 2, −B = B, so subtraction is the same XOR as addition. The steps show each column's XOR.",
        "modulo": "Each step lines m(x) up under the current leading term (a shift by d − m) and XORs to cancel it, until the degree is below m.",
        "multiply": "Read **Table 1** (the powers a·x^i, reduced whenever a shift overflowed past x^(m-1)) next to **Table 2** (the running XOR of the powers whose bit in B is 1). The last running value is the product.",
        "inverse": "Read **Table 4.7** row by row. Each row divides A3 by B3 and updates both triples. The algorithm stops when B3 = 1, and then B2 is the inverse. The green badge confirms A · A^-1 = 1.",
        "divide": "**Stage 1** (Table 4.7) found B^-1, and **Stage 2** (Shift-and-XOR) multiplied A by it. The badge confirms (A/B) · B = A.",
    }[op]
    if last.get("verified") is True:
        body += "\n\n✔ The lab verified this result independently."
    if last.get("reduced_inputs"):
        body += "\n\nYour input had degree m or more, so it was reduced modulo m(x) first. The *Initial reduction* panel shows how."
    entry_for = {"add": "concept-xor-add", "subtract": "concept-xor-add", "modulo": "concept-reduction",
                 "multiply": "concept-shift-xor", "inverse": "concept-euclid", "divide": "concept-division"}[op]
    kb = load_knowledge()
    followups = kb.by_id(entry_for).get("followups", []) if kb.by_id(entry_for) else []
    return _reply(f"{head}\n\n{body}", source="knowledge",
                  actions=[{"type": "navigate", "label": "Jump to the steps", "view": "calculator", "focus": "trace-panel"}],
                  followups=followups, topic=entry_for)


_SECTION_BUTTONS = [
    {"type": "navigate", "label": "Calculator", "view": "calculator", "focus": "poly-a"},
    {"type": "navigate", "label": "Lessons", "view": "lessons"},
    {"type": "navigate", "label": "Field Quest game", "view": "game"},
]


def _fallback(message: str, ranked: list[tuple[float, dict[str, Any]]], view: Optional[str]) -> dict[str, Any]:
    """Never a dead end: offer the closest topics, or a map of the lab when nothing is close."""
    close = [entry for score, entry in ranked[:3] if score > 0.8]
    if close and ranked[0][0] >= 2.6:
        best = close[0]
        text = (f"I'm not completely sure what you mean. The closest topic I know is **{best['title']}**:\n\n"
                f"{best['answer']}")
        others = [entry["title"] for entry in close[1:]]
        return _reply(text, source="fallback", topic=best["id"],
                      actions=list(best.get("actions", []))[:2],
                      followups=others + ["What does this platform offer?"])
    text = ("I'm the guide for this Finite Field Lab, so I can't help with that one. Here's what I can do:\n"
            "- **Explain anything in the lab**: \"what does this platform offer?\", \"why is addition XOR?\"\n"
            "- **Take you to a page**: \"where is the AES S-box?\"\n"
            "- **Calculate**: \"57 × 83 in GF(2^8)\", \"inverse of 95\", \"is x^8 + 1 irreducible?\"")
    nearby = [entry["title"] for entry in close]
    return _reply(text, source="fallback", actions=_SECTION_BUTTONS,
                  followups=(nearby or ["What does this platform offer?", "Where should I start?"])
                  + SUGGESTIONS.get(view or "calculator", [])[:2])


def respond(message: str, context: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    """Produce the offline Lab Guide reply for one user message.

    Args:
        message: The user's question (already length-limited by the API layer).
        context: Optional page context: ``view``, ``m``, ``base``, ``operation`` and
            ``last`` (summary of the latest Calculator result).

    Returns:
        Dict with ``reply`` (light Markdown), ``actions``, ``suggestions``, ``source``
        (``knowledge`` | ``compute`` | ``fallback``), ``topic``, ``confidence``, and
        ``exact`` (True for greetings, calculations, "explain my result" and exact topic-title
        clicks, which never need the AI).
    """
    context = context or {}
    view = context.get("view") if context.get("view") in VIEWS else None
    text = message.strip()
    kb = load_knowledge()

    if _GREETING.match(text):
        reply = _reply("Hi! I'm the **Lab Guide**. Ask me where something is, what a concept means, or give me a calculation to run.",
                       source="knowledge", followups=SUGGESTIONS.get(view or "calculator", []))
        return {**reply, "confidence": 1.0, "exact": True}
    if _THANKS.match(text):
        return {**_reply("Glad to help. Anything else?", source="knowledge",
                         followups=SUGGESTIONS.get(view or "calculator", [])[:3]), "confidence": 1.0, "exact": True}
    if _EXPLAIN_RESULT.search(text) and isinstance(context.get("last"), dict):
        return {**explain_last_result(context["last"]), "confidence": 1.0, "exact": True}

    calculation = answer_calculation(text, context)
    if calculation is not None:
        return {**calculation, "confidence": 1.0, "exact": True}

    if _WHAT_IS_THIS.match(text):
        entry = kb.by_id("overview-platform")
        if entry:
            return {**_from_entry(entry), "confidence": 1.0}

    if _HERE.search(text) and view:
        entry = kb.by_id(_VIEW_ENTRY[view])
        if entry:
            return {**_from_entry(entry), "confidence": 1.0}

    # Exact suggestion/title clicks map straight to their entry.
    lowered = text.lower().rstrip("?!. ")
    for entry in kb.entries:
        if entry.data["title"].lower() == lowered:
            return {**_from_entry(entry.data), "confidence": 1.0, "exact": True}

    ranked = rank(text, view, kb)
    best_score, best = ranked[0]
    if best_score >= CONFIDENT_SCORE:
        reply = _from_entry(best)
        return {**reply, "confidence": min(1.0, best_score / 8)}
    return {**_fallback(text, ranked, view), "confidence": min(1.0, best_score / 8)}


def welcome(view: Optional[str] = None) -> dict[str, Any]:
    """Greeting shown when the chat opens, with suggestions for the current page."""
    return _reply(
        "Hi! I'm the **Lab Guide**. I can take you to any part of the lab, explain the math, or run a quick calculation. What would you like to do?",
        source="knowledge",
        followups=SUGGESTIONS.get(view if view in VIEWS else "calculator", []),
    )
