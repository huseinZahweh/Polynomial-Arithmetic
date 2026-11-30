"""FastAPI router for the Lab Guide chat assistant.

Endpoints
---------
    GET  /api/assistant   Welcome message, suggestions for a page, and AI-mode status
    POST /api/assistant   Answer one chat message with text, actions, and suggestions

Calculations use the math engine. Tutoring can use Gemini or Claude with the
current lesson and recent conversation, with local lesson material as a fallback.
"""
from __future__ import annotations

import re
from typing import Annotated, Any, List, Literal, Optional

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel, Field, StringConstraints

from backend.engine import assistant, assistant_ai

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
    role: Literal["user", "assistant"]
    text: str = Field(max_length=4000)


class AssistantRequest(BaseModel):
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    context: AssistantContext = Field(default_factory=AssistantContext)
    history: List[HistoryItem] = Field(default_factory=list, max_length=20)


class AssistantAction(BaseModel):
    """A button the page renders under a reply (navigate, fill a form, calculate, open)."""

    model_config = {"extra": "allow"}
    type: str
    label: str


class AssistantReply(BaseModel):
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


@router.post("", response_model=AssistantReply)
def assistant_message(req: AssistantRequest, request: Request) -> AssistantReply:
    """Keep navigation and arithmetic local and route teaching requests to the tutor."""
    context: dict[str, Any] = req.context.model_dump(exclude_none=True)
    answer = assistant.respond(req.message, context)
    ai_on = assistant_ai.ai_available()
    lesson = req.context.lesson
    question = req.message.strip().casefold().rstrip("?!.")
    if re.fullmatch(r"(?:can|would|could|will) you (?:answer (?:my |some |a few )?questions (?:about|on)|help me (?:with|understand)) (?:the |these |my )?lessons?", question):
        prompt = (f"You're reading **{lesson.title}**. Which part would you like to go through?"
                  if lesson else "Which lesson or step would you like to go through?")
        return AssistantReply(reply="Yes. " + prompt,
                              source="knowledge", actions=[], suggestions=[], ai_available=ai_on)
    navigation = re.match(r"^(where (?:is|can i find)|open |take me to |how (?:do|can) i (?:upload|open|find|start|navigate))", question)
    entry = assistant.load_knowledge().by_id(answer["topic"]) if answer["topic"] else None
    concept = entry and entry["category"] == "concept"
    tutoring = answer["source"] != "compute" and not navigation and (
        lesson or concept or answer["source"] == "fallback" or question.startswith(("why ", "what is a ", "what is an ")) or
        (req.history and question.startswith(("why", "how so", "what about", "explain", "simpler")))
    )
    if tutoring and ai_on:
        client_id = request.client.host if request.client else "anonymous"
        if concept and answer["source"] == "knowledge":
            context["reference"] = answer["reply"]
        text = assistant_ai.ask(
            req.message,
            history=[item.model_dump() for item in req.history],
            context=context,
            client_id=client_id,
        )
        if text:
            answer = {**answer, "reply": text, "source": "ai", "actions": [], "suggestions": []}
            return AssistantReply(**answer, ai_available=True)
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
    if tutoring and ai_on:
        answer["reply"] = "The AI tutor is temporarily unavailable.\n\n" + answer["reply"]
    answer.pop("confidence", None)
    return AssistantReply(**answer, ai_available=ai_on)
