"""FastAPI router for the Lab Guide chat assistant.

Endpoints
---------
    GET  /api/assistant   Welcome message, suggestions for a page, and AI-mode status
    POST /api/assistant   Answer one chat message with text, actions, and suggestions

The offline guide (:mod:`backend.engine.assistant`) always answers first. When it is not
confident and AI mode is configured (:mod:`backend.engine.assistant_ai`), Claude writes the
reply instead, grounded in the same knowledge base; any AI failure falls back silently.
"""
from __future__ import annotations

from typing import Any, List, Literal, Optional

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel, Field

from backend.engine import assistant, assistant_ai

router = APIRouter(prefix="/api/assistant", tags=["assistant"])

ViewName = Literal["calculator", "lessons", "visual", "game", "modulus", "applications", "compare"]


class LastResult(BaseModel):
    """Summary of the latest Calculator result, used for "explain my result"."""

    operation: str = Field(max_length=16)
    m: int
    a: Optional[str] = Field(default=None, max_length=200)
    b: Optional[str] = Field(default=None, max_length=200)
    result: Optional[str] = Field(default=None, max_length=200)
    verified: Optional[bool] = None
    reduced_inputs: bool = False


class AssistantContext(BaseModel):
    """What the user is looking at when they ask."""

    view: Optional[ViewName] = None
    m: Optional[int] = None
    base: Optional[str] = Field(default=None, max_length=16)
    operation: Optional[str] = Field(default=None, max_length=16)
    last: Optional[LastResult] = None


class HistoryItem(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field(max_length=4000)


class AssistantRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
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
    """Answer one message: offline knowledge/compute first, optional AI when unsure."""
    context: dict[str, Any] = req.context.model_dump(exclude_none=True)
    answer = assistant.respond(req.message, context)
    ai_on = assistant_ai.ai_available()
    if answer["source"] == "fallback" and ai_on:
        client_id = request.client.host if request.client else "anonymous"
        text = assistant_ai.ask(
            req.message,
            history=[item.model_dump() for item in req.history],
            context=context,
            client_id=client_id,
        )
        if text:
            answer = {**answer, "reply": text, "source": "ai"}
    answer.pop("confidence", None)
    return AssistantReply(**answer, ai_available=ai_on)
