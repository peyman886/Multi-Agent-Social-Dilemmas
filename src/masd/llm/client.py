"""Structured chat completion with bounded retries.

Both backends speak the OpenAI Chat Completions protocol, so one client covers them:

* ``ollama`` — the local GPU server (``/v1`` OpenAI-compatible endpoint, GGUF quantised weights).
* ``avalai`` — the AvalAI API gateway (https://docs.avalai.ir/en/).

Retry policy (assignment §3.3): one attempt plus at most ``max_retries`` retries. An attempt fails
when the reply is not valid JSON or breaks a schema rule. Each failed attempt is handed to
``on_failure`` (written to ``logs/<profile>/debug``) and never reaches the game log. The retry
message only describes the format error; it carries no strategic content.
"""

from __future__ import annotations

import hashlib
import json
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any, Protocol, cast

from openai import OpenAI
from openai.types.chat import ChatCompletionMessageParam
from openai.types.shared_params import ResponseFormatJSONSchema
from pydantic import ValidationError

from masd.config import GenerationParams, ModelProfile
from masd.llm.schemas import StructuredOutput
from masd.settings import Settings

Message = dict[str, str]


class StructuredOutputError(RuntimeError):
    """Raised when every attempt failed validation."""


class MissingCredentialsError(RuntimeError):
    pass


@dataclass(frozen=True)
class CallTrace:
    """What the game log stores about one successful LLM call."""

    seed: int
    messages: list[Message]
    raw_output: str
    attempts: int
    latency_s: float
    thinking: str | None = None  # the model's hidden reasoning trace, when its thinking mode is on
    response_model: str | None = None  # model ID the backend reports in its response
    usage: dict[str, int] | None = None  # prompt, completion and reasoning tokens of the successful attempt


@dataclass(frozen=True)
class FailedAttempt:
    tag: dict[str, Any]
    attempt: int
    seed: int
    raw_output: str
    error: str


@dataclass(frozen=True)
class Generation:
    text: str
    thinking: str | None = None
    model: str | None = None
    usage: dict[str, int] | None = None


@dataclass(frozen=True)
class StructuredResult[T: StructuredOutput]:
    value: T
    trace: CallTrace


class StructuredLLM(Protocol):
    """What a player needs from a model: one validated structured reply per call."""

    def complete[T: StructuredOutput](
        self, messages: list[Message], schema: type[T], base_seed: int, tag: dict[str, Any]
    ) -> StructuredResult[T]: ...


def derive_seed(*parts: object) -> int:
    """Deterministic 31-bit seed from any tuple of identifiers (stable across processes)."""
    digest = hashlib.blake2b("|".join(map(str, parts)).encode(), digest_size=8).digest()
    return int.from_bytes(digest) % (2**31 - 1)


@dataclass
class StructuredChatClient:
    model: str
    backend: str
    params: GenerationParams
    max_retries: int
    client: OpenAI
    extra_body: dict[str, Any] = field(default_factory=dict)
    on_failure: Callable[[FailedAttempt], None] = field(default=lambda _: None)

    @classmethod
    def from_profile(
        cls, profile: ModelProfile, params: GenerationParams, max_retries: int, settings: Settings
    ) -> StructuredChatClient:
        if profile.backend == "ollama":
            base_url, api_key = settings.ollama_base_url, "ollama"
        else:
            if settings.avalai_api_key is None:
                raise MissingCredentialsError("set AVALAI_API_KEY in .env to use the AvalAI backend")
            base_url, api_key = settings.avalai_base_url, settings.avalai_api_key.get_secret_value()
        openai = OpenAI(base_url=base_url, api_key=api_key, timeout=180, max_retries=5)
        return cls(
            model=profile.model,
            backend=profile.backend,
            params=params,
            max_retries=max_retries,
            client=openai,
            extra_body=profile.extra_body,
        )

    def complete[T: StructuredOutput](
        self, messages: list[Message], schema: type[T], base_seed: int, tag: dict[str, Any]
    ) -> StructuredResult[T]:
        conversation = list(messages)
        started = time.perf_counter()
        for attempt in range(1, self.max_retries + 2):
            seed = derive_seed(base_seed, attempt)
            generation = self._generate(conversation, schema, seed)
            raw = generation.text
            try:
                value = schema.model_validate_json(raw)
            except ValidationError as exc:
                error = _describe(exc)
                self.on_failure(FailedAttempt(tag=tag, attempt=attempt, seed=seed, raw_output=raw, error=error))
                conversation = [
                    *messages,
                    {"role": "assistant", "content": raw},
                    {
                        "role": "user",
                        "content": f"Your reply was invalid: {error}. Reply again with corrected JSON only.",
                    },
                ]
                continue
            trace = CallTrace(
                seed=seed,
                messages=messages,
                raw_output=raw,
                attempts=attempt,
                latency_s=round(time.perf_counter() - started, 3),
                thinking=generation.thinking,
                response_model=generation.model,
                usage=generation.usage,
            )
            return StructuredResult(value=value, trace=trace)
        raise StructuredOutputError(f"no valid {schema.__name__} after {self.max_retries + 1} attempts ({tag})")

    def _generate(self, messages: list[Message], schema: type[StructuredOutput], seed: int) -> Generation:
        response_format: ResponseFormatJSONSchema = {
            "type": "json_schema",
            "json_schema": {"name": schema.__name__, "schema": schema.response_schema(), "strict": True},
        }
        response = self.client.chat.completions.create(
            model=self.model,
            messages=cast("list[ChatCompletionMessageParam]", messages),
            temperature=self.params.temperature,
            top_p=self.params.top_p,
            max_tokens=self.params.max_tokens,
            seed=seed,
            response_format=response_format,
            extra_body=self.extra_body or None,
        )
        message = response.choices[0].message
        extra = message.model_extra or {}
        thinking = extra.get("reasoning") or extra.get("reasoning_content")  # Ollama / OpenAI-style field names
        usage = None
        if response.usage is not None:  # reasoning tokens show that thinking stayed off (D30)
            details = response.usage.completion_tokens_details
            usage = {
                "prompt_tokens": response.usage.prompt_tokens,
                "completion_tokens": response.usage.completion_tokens,
            }
            if details is not None and details.reasoning_tokens is not None:  # absent for some backends
                usage["reasoning_tokens"] = details.reasoning_tokens
        text = (message.content or "").strip()
        return Generation(text, thinking.strip() if thinking else None, response.model, usage)

    def describe(self) -> dict[str, Any]:
        """Backend facts recorded in each log's ``meta`` block."""
        info: dict[str, Any] = {
            "backend": self.backend,
            "model": self.model,
            "base_url": str(self.client.base_url),
            "extra_body": self.extra_body,
        }
        if self.backend == "ollama":
            info.update(_ollama_facts(str(self.client.base_url), self.model))
        return info


def _describe(exc: ValidationError) -> str:
    parts = []
    for err in exc.errors():
        where = ".".join(map(str, err["loc"])) or "output"
        parts.append(f"{where}: {err['msg']}")
    return "; ".join(parts)


def _ollama_facts(base_url: str, model: str) -> dict[str, Any]:
    """Server version and model digest, so the exact weights are on record."""
    import urllib.request

    root = base_url.rstrip("/").removesuffix("/v1")
    facts: dict[str, Any] = {}
    try:
        with urllib.request.urlopen(f"{root}/api/version", timeout=5) as r:
            facts["ollama_version"] = json.load(r)["version"]
        with urllib.request.urlopen(f"{root}/api/tags", timeout=5) as r:
            for m in json.load(r)["models"]:
                if m["name"] == model:
                    facts["model_digest"] = m["digest"]
                    facts["quantization"] = m["details"].get("quantization_level")
                    facts["parameter_size"] = m["details"].get("parameter_size")
    except OSError:
        pass
    return facts
