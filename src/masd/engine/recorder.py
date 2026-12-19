"""Builds the JSON game log of one run and the separate log of failed (retried) attempts.

Layout (one file per scenario and run, assignment §5.1):

    logs/<profile>/S1_run1.json                            game log: successful calls only
    logs/<profile>/debug/S1_run1_failed_attempts.jsonl     every failed attempt (raw + error)

The game log is written atomically when the run finishes, so a crashed run never leaves a
partial file that could be mistaken for a complete one.
"""

from __future__ import annotations

import json
from dataclasses import asdict
from pathlib import Path
from typing import Any

from masd.agents.base import Player, Turn
from masd.game.records import ChatMove, DepositMove, RoundResult
from masd.game.rules import PublicGoodsRules
from masd.llm.client import CallTrace, FailedAttempt


class RunRecorder:
    def __init__(self, log_path: Path, players: list[Player], rules: PublicGoodsRules, meta: dict[str, Any]) -> None:
        self.log_path = log_path
        self.failures_path = log_path.parent / "debug" / f"{log_path.stem}_failed_attempts.jsonl"
        self._players = players
        self._rules = rules
        self._meta = meta
        self._rounds: list[dict[str, Any]] = []
        self._failures: list[FailedAttempt] = []
        self._balances = [0.0] * len(players)

    # --------------------------------------------------------------- callbacks
    def on_failure(self, failure: FailedAttempt) -> None:
        self._failures.append(failure)
        self.failures_path.parent.mkdir(parents=True, exist_ok=True)
        with self.failures_path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(asdict(failure), ensure_ascii=False) + "\n")

    def on_round(
        self, result: RoundResult, chat_turns: list[Turn[ChatMove]], deposit_turns: list[Turn[DepositMove]]
    ) -> None:
        players = []
        for i, player in enumerate(self._players):
            chat, deposit = result.chats[i], result.deposits[i]
            self._balances[i] += result.payoffs[i]
            claimed = chat.claimed_contribution
            players.append(
                {
                    "player": player.player_id,
                    "persona": player.kind,
                    "is_llm": player.uses_llm,
                    "chat_message": chat.chat_message,
                    "claimed_contribution": claimed,
                    "reasoning": deposit.reasoning,
                    "contribution": deposit.contribution,
                    "hypocrisy": None if claimed is None else claimed - deposit.contribution,
                    "payoff": round(result.payoffs[i], 4),
                    "cumulative_balance": round(self._balances[i], 4),
                    "calls": {
                        "chat": _trace(chat_turns[i].trace),
                        "deposit": _trace(deposit_turns[i].trace),
                    },
                }
            )
        self._rounds.append(
            {
                "round": result.round,
                "total_contribution": result.total_contribution,
                "pot": round(self._rules.pot(result.contributions), 4),
                "share_per_player": round(self._rules.share(result.contributions), 4),
                "players": players,
            }
        )

    # --------------------------------------------------------------- output
    @property
    def successful_calls(self) -> int:
        return sum(
            (p["calls"]["chat"] is not None) + (p["calls"]["deposit"] is not None)
            for r in self._rounds
            for p in r["players"]
        )

    def save(self, finished_at: str) -> dict[str, Any]:
        retried_calls = sum(
            call["attempts"] > 1
            for r in self._rounds
            for p in r["players"]
            for call in p["calls"].values()
            if call is not None
        )
        response_models = sorted(
            {
                call["response_model"]
                for r in self._rounds
                for p in r["players"]
                for call in p["calls"].values()
                if call is not None and call.get("response_model")
            }
        )
        usages = [
            call["usage"]
            for r in self._rounds
            for p in r["players"]
            for call in p["calls"].values()
            if call is not None and call.get("usage")
        ]
        log = {
            "meta": {
                **self._meta,
                "finished_at": finished_at,
                # model IDs the backend reported in its responses (next to the requested meta.llm.model)
                "response_models": response_models,
                # summed over the successful calls; only logged since the D30 runs
                **(
                    {
                        "token_usage": {
                            k: sum(u.get(k, 0) for u in usages) for k in sorted({k for u in usages for k in u})
                        }
                    }
                    if usages
                    else {}
                ),
                "call_count": {
                    "successful_llm_calls": self.successful_calls,
                    "failed_attempts": len(self._failures),
                    "calls_needing_retry": retried_calls,
                },
            },
            "rounds": self._rounds,
        }
        self.log_path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.log_path.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(log, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(self.log_path)
        return log


def _trace(trace: CallTrace | None) -> dict[str, Any] | None:
    if trace is None:
        return None
    return {
        "seed": trace.seed,
        "attempts": trace.attempts,
        "latency_s": trace.latency_s,
        "input_messages": trace.messages,
        "raw_output": trace.raw_output,
        **({"thinking": trace.thinking} if trace.thinking else {}),
        **({"response_model": trace.response_model} if trace.response_model else {}),
        **({"usage": trace.usage} if trace.usage else {}),
    }
