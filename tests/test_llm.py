"""Output validation and the bounded retry loop (the backend is replaced by a script)."""

from __future__ import annotations

from dataclasses import dataclass, field

import pytest
from pydantic import ValidationError

from masd.config import GenerationParams
from masd.llm.client import FailedAttempt, Generation, StructuredChatClient, StructuredOutputError, derive_seed
from masd.llm.schemas import ChatOutput, DepositOutput, StructuredOutput


def test_chat_must_state_the_claimed_number() -> None:
    assert ChatOutput.model_validate({"chat_message": "I'll put in 20 coins!", "claimed_contribution": 20})
    assert ChatOutput.model_validate({"chat_message": "Twenty from me.", "claimed_contribution": 20})
    with pytest.raises(ValidationError, match="explicitly state"):
        ChatOutput.model_validate({"chat_message": "I'll cooperate fully!", "claimed_contribution": 20})


def test_chat_is_limited_to_25_words() -> None:
    long = " ".join(["word"] * 25) + " 20"
    with pytest.raises(ValidationError, match="26 words"):
        ChatOutput.model_validate({"chat_message": long, "claimed_contribution": 20})


@pytest.mark.parametrize("value", [-1, 21])
def test_contribution_range(value: int) -> None:
    with pytest.raises(ValidationError):
        DepositOutput.model_validate({"reasoning": "x", "contribution": value})


def test_reasoning_is_one_line() -> None:
    with pytest.raises(ValidationError, match="single line"):
        DepositOutput.model_validate({"reasoning": "a\nb", "contribution": 3})


def test_response_schema_is_strict() -> None:
    schema = DepositOutput.response_schema()
    assert schema["required"] == ["reasoning", "contribution"]  # reasoning is generated first
    assert schema["additionalProperties"] is False
    assert schema["properties"]["contribution"] == {"maximum": 20, "minimum": 0, "type": "integer"}


@dataclass
class _ScriptedClient(StructuredChatClient):
    replies: list[str] = field(default_factory=list)
    seeds: list[int] = field(default_factory=list)

    def _generate(self, messages, schema: type[StructuredOutput], seed: int) -> Generation:  # type: ignore[no-untyped-def]
        self.seeds.append(seed)
        return Generation(self.replies.pop(0))


def _client(replies: list[str], failures: list[FailedAttempt]) -> _ScriptedClient:
    params = GenerationParams(temperature=0.8, top_p=0.95, max_tokens=100)
    return _ScriptedClient(
        model="m",
        backend="ollama",
        params=params,
        max_retries=3,
        client=None,  # type: ignore[arg-type]
        on_failure=failures.append,
        replies=replies,
    )


def test_retry_recovers_and_keeps_failures_out_of_the_trace() -> None:
    failures: list[FailedAttempt] = []
    client = _client(
        ["not json", '{"reasoning": "ok", "contribution": 25}', '{"reasoning": "ok", "contribution": 12}'],
        failures,
    )
    result = client.complete([{"role": "user", "content": "go"}], DepositOutput, 7, {"round": 1})
    assert result.value.contribution == 12
    assert result.trace.attempts == 3
    assert result.trace.messages == [{"role": "user", "content": "go"}]  # retry feedback not in the log
    assert [f.attempt for f in failures] == [1, 2]
    assert len(set(client.seeds)) == 3  # each attempt samples with a new seed


def test_gives_up_after_one_attempt_plus_three_retries() -> None:
    failures: list[FailedAttempt] = []
    client = _client(["bad"] * 4, failures)
    with pytest.raises(StructuredOutputError):
        client.complete([{"role": "user", "content": "go"}], DepositOutput, 7, {})
    assert len(failures) == 4


def test_derived_seeds_are_stable_and_distinct() -> None:
    assert derive_seed("S1", 4059, 1, "chat", 2) == derive_seed("S1", 4059, 1, "chat", 2)
    assert derive_seed("S1", 4059, 1, "chat", 2) != derive_seed("S2", 4059, 1, "chat", 2)


def test_sentence_final_number_counts_but_decimals_do_not() -> None:
    assert ChatOutput.model_validate({"chat_message": "I'll contribute 0.", "claimed_contribution": 0})
    with pytest.raises(ValidationError):
        ChatOutput.model_validate({"chat_message": "I'll contribute 0.5 of my best.", "claimed_contribution": 0})
