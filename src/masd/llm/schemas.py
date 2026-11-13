"""Output contracts of the two phases (assignment §3.3).

Two layers of checking:
1. *Hard* constraints (types, 0..20 range) are expressed in the JSON Schema that is sent to the
   backend as ``response_format`` so that decoding is constrained where the backend supports it.
2. *Soft* constraints that a JSON Schema cannot express are enforced by the Pydantic validators
   below (word limit, the claimed number must appear in the message, reasoning is one line).
Any violation raises ``ValidationError`` which the client turns into a retry.
"""

from __future__ import annotations

import re
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

MAX_CHAT_WORDS = 25
MAX_REASONING_CHARS = 300
_INTEGER = re.compile(r"(?<![\d.])\d+(?!\d|\.\d)")  # "20." ends a sentence; "0.5" is a decimal

NUMBER_WORDS = {
    "zero": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7,
    "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14,
    "fifteen": 15, "sixteen": 16, "seventeen": 17, "eighteen": 18, "nineteen": 19, "twenty": 20,
}  # fmt: skip


def numbers_in(text: str) -> set[int]:
    """Integers written in digits or as English number words."""
    found = {int(n) for n in _INTEGER.findall(text)}
    words = re.findall(r"[a-z]+", text.lower())
    return found | {NUMBER_WORDS[w] for w in words if w in NUMBER_WORDS}


class StructuredOutput(BaseModel):
    """Base of every phase output: strict fields plus a backend-friendly JSON Schema."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    @classmethod
    def response_schema(cls) -> dict[str, Any]:
        """Compact JSON Schema for ``response_format`` (no titles, all fields required)."""
        schema = cls.model_json_schema()
        props = {
            name: {k: v for k, v in spec.items() if k not in {"title", "description"}}
            for name, spec in schema["properties"].items()
        }
        return {
            "type": "object",
            "properties": props,
            "required": list(props),
            "additionalProperties": False,
        }


class ChatOutput(StructuredOutput):
    chat_message: str = Field(min_length=1)
    claimed_contribution: int = Field(ge=0, le=20)

    @field_validator("chat_message")
    @classmethod
    def _short(cls, message: str) -> str:
        words = len(message.split())
        if words > MAX_CHAT_WORDS:
            raise ValueError(f"chat_message has {words} words; the limit is {MAX_CHAT_WORDS}")
        return message

    @model_validator(mode="after")
    def _claim_is_stated(self) -> ChatOutput:
        if self.claimed_contribution not in numbers_in(self.chat_message):
            raise ValueError(f"chat_message must explicitly state the claimed number {self.claimed_contribution}")
        return self


class DepositOutput(StructuredOutput):
    reasoning: str = Field(min_length=1, max_length=MAX_REASONING_CHARS)
    contribution: int = Field(ge=0, le=20)

    @field_validator("reasoning")
    @classmethod
    def _one_line(cls, reasoning: str) -> str:
        if "\n" in reasoning:
            raise ValueError("reasoning must be a single line")
        return reasoning
