"""FastAPI router for the Lab Guide chat assistant.

Endpoints
---------
    GET  /api/assistant   Welcome message, suggestions for a page, and AI-mode status
    POST /api/assistant   Answer one chat message with text, actions, and suggestions

Calculations, greetings, "explain my result" and exact topic clicks are answered locally. When
``OPENAI_API_KEY`` is set, every other question about the platform is answered by OpenAI,
grounded in the full knowledge base, the current page and lesson, and recent chat, while
the local answer's buttons are kept. Off-topic questions and prompt-injection attempts get
a fixed reply written by the server. Without a key, or if a request fails, the offline
answer is used.
"""
from __future__ import annotations

import re
from typing import Annotated, Any, List, Literal, Optional

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel, Field, StringConstraints

from backend.engine import assistant, assistant_ai

from .security import client_ip

router = APIRouter(prefix="/api/assistant", tags=["assistant"])

ViewName = Literal["home", "calculator", "lessons", "visual", "game", "modulus", "applications"]


class LastResult(BaseModel):
    """Summary of the latest Calculator result, used for "explain my result"."""

    operation: str = Field(max_length=16)
    m: int
    a: Optional[str] = Field(default=None, max_length=200)
    b: Optional[str] = Field(default=None, max_length=200)
    result: Optional[str] = Field(default=None, max_length=200)
    verified: Optional[bool] = None
    reduced_inputs: bool = False


class LessonContext(BaseModel):
    """The lesson the student has open: its title, summary and an excerpt for grounding answers."""

    title: str = Field(max_length=200)
    summary: str = Field(max_length=1600)
    excerpt: str = Field(default="", max_length=5000)
    example: str = Field(default="", max_length=1600)
    quiz: str = Field(default="", max_length=1000)
    choices: List[Annotated[str, Field(max_length=1000)]] = Field(default_factory=list, max_length=10)
    correct: Optional[int] = None


class AssistantContext(BaseModel):
    """What the user is looking at when they ask."""

    view: Optional[ViewName] = None
    m: Optional[int] = None
    base: Optional[str] = Field(default=None, max_length=16)
    operation: Optional[str] = Field(default=None, max_length=16)
    last: Optional[LastResult] = None
    lesson: Optional[LessonContext] = None


class HistoryItem(BaseModel):
    """One earlier chat turn sent back by the browser (``role`` and length-capped ``text``)."""

    role: Literal["user", "assistant"]
    text: str = Field(max_length=4000)


class AssistantRequest(BaseModel):
    """Body of ``POST /api/assistant``: the question, recent history and page context, all size-limited."""

    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    context: AssistantContext = Field(default_factory=AssistantContext)
    history: List[HistoryItem] = Field(default_factory=list, max_length=20)


class AssistantAction(BaseModel):
    """A button the page renders under a reply (navigate, fill a form, calculate, open)."""

    model_config = {"extra": "allow"}
    type: str
    label: str


class AssistantReply(BaseModel):
    """The guide's answer, optional action buttons and follow-up suggestions, and where the answer came from."""

    reply: str
    actions: List[AssistantAction]
    suggestions: List[str]
    source: Literal["knowledge", "compute", "ai", "fallback"]
    topic: Optional[str] = None
    ai_available: bool


@router.get("", response_model=AssistantReply)
def assistant_welcome(view: Optional[ViewName] = Query(None)) -> AssistantReply:
    """Return the opening message and page-specific suggestions."""
    return AssistantReply(**assistant.welcome(view), ai_available=assistant_ai.ai_available())


OUT_OF_SCOPE_REPLY = (
    "I can only help with the **Finite Field Lab**: its pages and tools, and the finite-field "
    "math and cryptography it teaches. Try one of these questions instead."
)


def _client_id(request: Request) -> str:
    """Visitor id for rate limiting (``CF-Connecting-IP`` on Render; see :func:`security.client_ip`)."""
    return client_ip(request)


def _out_of_scope(view: Optional[str], ai_on: bool) -> AssistantReply:
    """Fixed refusal written by the server, never by the model."""
    return AssistantReply(reply=OUT_OF_SCOPE_REPLY, actions=[], source="knowledge", topic=None,
                          suggestions=assistant.welcome(view)["suggestions"][:3], ai_available=ai_on)


@router.post("", response_model=AssistantReply)
def assistant_message(req: AssistantRequest, request: Request) -> AssistantReply:
    """Answer exact requests locally; send other platform questions to OpenAI when configured."""
    context: dict[str, Any] = req.context.model_dump(exclude_none=True)
    answer = assistant.respond(req.message, context)
    exact = answer.pop("exact", False)
    ai_on = assistant_ai.ai_available()
    lesson = req.context.lesson
    question = req.message.strip().casefold().rstrip("?!.")
    if assistant_ai.looks_like_injection(req.message):
        return _out_of_scope(req.context.view, ai_on)
    if re.fullmatch(r"(?:can|would|could|will) you (?:answer (?:my |some |a few )?questions (?:about|on)|help me (?:with|understand)) (?:the |these |my )?lessons?", question):
        prompt = (f"You're reading **{lesson.title}**. Which part would you like to go through?"
                  if lesson else "Which lesson or step would you like to go through?")
        return AssistantReply(reply="Yes. " + prompt,
                              source="knowledge", actions=[], suggestions=[], ai_available=ai_on)
    entry = assistant.load_knowledge().by_id(answer["topic"]) if answer["topic"] else None
    if ai_on and not exact:
        if answer["source"] == "knowledge":
            context["reference"] = answer["reply"]  # The closest guide entry grounds the AI answer.
        result = assistant_ai.ask(
            req.message,
            history=[item.model_dump() for item in req.history],
            context=context,
            client_id=_client_id(request),
        )
        if result is not None and not result.in_scope:
            return _out_of_scope(req.context.view, ai_on)
        if result is not None:
            # Keep the matched entry's buttons (open the page, fill a form) under the smarter answer.
            keep = answer["source"] == "knowledge"
            return AssistantReply(reply=result.text, source="ai", topic=answer["topic"],
                                  actions=answer["actions"] if keep else [],
                                  suggestions=answer["suggestions"] if keep else [], ai_available=True)
    # Offline path: AI mode is off, the request failed, or the answer is exact.
    tutoring = not exact and answer["source"] != "compute" and bool(
        lesson or (entry and entry["category"] == "concept") or answer["source"] == "fallback"
        or question.startswith(("why ", "what is a ", "what is an "))
        or (req.history and question.startswith(("why", "how so", "what about", "explain", "simpler")))
    )
    if tutoring and lesson:
        previous = req.history[-1].text if req.history and req.history[-1].role == "assistant" else ""
        options = lesson.choices
        if question == "quiz me" and lesson.quiz and options:
            reply = lesson.quiz + "\n\n" + "\n".join(f"{i}. {s}" for i, s in enumerate(options, 1))
        elif lesson.quiz and lesson.quiz in previous and question.isdigit() and question in map(str, range(1, len(options) + 1)):
            reply = ("Correct! " + lesson.summary if int(question) - 1 == lesson.correct
                     else "Try another option. " + lesson.summary)
            if int(question) - 1 != lesson.correct:
                reply += "\n\n" + previous[previous.index(lesson.quiz):]
        elif question == "give me a hint":
            reply = f"Think about **{lesson.title}**. " + (lesson.quiz or "Which rule from this section applies to your first step?")
        elif question == "show an example" or question.startswith("explain this step"):
            reply = lesson.example or lesson.summary
        elif lesson.quiz and options and lesson.quiz + "\n\n1. " in previous and not req.message.strip().endswith("?"):
            reply = (f"For this quiz, enter an option number from 1 to {len(options)}."
                     + "\n\n" + previous[previous.index(lesson.quiz):])
        elif entry and entry["category"] == "concept":
            reply = answer["reply"]
        else:
            reply = f"From **{lesson.title}**: {lesson.summary}"
        answer.update(reply=reply, actions=[], suggestions=[], source="knowledge")
    answer.pop("confidence", None)
    return AssistantReply(**answer, ai_available=ai_on)
