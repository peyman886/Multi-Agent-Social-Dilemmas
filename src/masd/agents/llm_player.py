"""A seat played by the language model under a persona."""

from __future__ import annotations

from masd.agents.base import Player, Turn
from masd.game.records import ChatMove, DepositMove, GameHistory
from masd.llm.client import StructuredLLM, derive_seed
from masd.llm.schemas import ChatOutput, DepositOutput
from masd.prompts import PromptBuilder


class LLMPlayer(Player):
    def __init__(
        self,
        player_id: int,
        persona: str,
        llm: StructuredLLM,
        prompts: PromptBuilder,
        seed_scope: tuple[object, ...],
    ) -> None:
        super().__init__(player_id, persona)
        self._llm = llm
        self._prompts = prompts
        self._system = prompts.system(player_id, persona)
        self._seed_scope = seed_scope  # (scenario, run seed): makes every call seed unique

    @property
    def uses_llm(self) -> bool:
        return True

    @property
    def system_prompt(self) -> str:
        return self._system

    def speak(self, round_no: int, history: GameHistory) -> Turn[ChatMove]:
        messages = self._prompts.chat_messages(self._system, self.player_id, round_no, history)
        result = self._llm.complete(messages, ChatOutput, self._seed(round_no, "chat"), self._tag(round_no, "chat"))
        move = ChatMove(result.value.chat_message, result.value.claimed_contribution)
        return Turn(move, result.trace)

    def contribute(self, round_no: int, history: GameHistory, chats: tuple[ChatMove, ...]) -> Turn[DepositMove]:
        messages = self._prompts.deposit_messages(self._system, self.player_id, round_no, history, chats)
        result = self._llm.complete(
            messages, DepositOutput, self._seed(round_no, "deposit"), self._tag(round_no, "deposit")
        )
        move = DepositMove(result.value.reasoning, result.value.contribution)
        return Turn(move, result.trace)

    def _seed(self, round_no: int, phase: str) -> int:
        return derive_seed(*self._seed_scope, round_no, phase, self.player_id)

    def _tag(self, round_no: int, phase: str) -> dict[str, object]:
        return {"round": round_no, "phase": phase, "player": self.player_id, "persona": self.kind}
