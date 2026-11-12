"""Typed views of the YAML files in ``configs/``."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Literal

import yaml
from pydantic import BaseModel, Field, field_validator

Backend = Literal["ollama", "avalai"]
Horizon = Literal["known", "unknown"]


class GenerationParams(BaseModel):
    temperature: float = Field(ge=0.7, le=1.0)  # assignment: fixed value in [0.7, 1.0]
    top_p: float = Field(gt=0, le=1)
    max_tokens: int = Field(gt=0)


class ModelProfile(BaseModel):
    backend: Backend
    model: str
    label: str
    extra_body: dict[str, Any] = Field(default_factory=dict)  # backend-specific request fields
    max_tokens: int | None = None  # only for exploratory profiles that must fit a thinking trace


class ExperimentConfig(BaseModel):
    graded_profile: str
    rounds: int = Field(gt=0)
    runs: int = Field(gt=0)
    run_seeds: list[int]
    generation: GenerationParams
    max_retries: int = Field(ge=0)
    chat_history_window: int = Field(ge=0)
    profiles: dict[str, ModelProfile]

    @field_validator("run_seeds")
    @classmethod
    def _distinct_seeds(cls, seeds: list[int]) -> list[int]:
        if len(set(seeds)) != len(seeds):
            raise ValueError("every run needs a different seed")
        return seeds

    def profile(self, name: str) -> ModelProfile:
        if name not in self.profiles:
            raise KeyError(f"unknown profile {name!r}; choose from {sorted(self.profiles)}")
        return self.profiles[name]

    def generation_for(self, name: str) -> GenerationParams:
        """Shared sampling parameters; an exploratory profile may only raise the token budget."""
        override = self.profile(name).max_tokens
        return self.generation if override is None else self.generation.model_copy(update={"max_tokens": override})

    def run_seed(self, run: int) -> int:
        return self.run_seeds[run - 1]


class ScenarioSpec(BaseModel):
    id: str
    title: str
    horizon: Horizon
    graded: bool
    players: list[str] = Field(min_length=4, max_length=4)

    @property
    def horizon_known(self) -> bool:
        return self.horizon == "known"

    @property
    def llm_seats(self) -> int:
        return sum(not seat.startswith("bot:") for seat in self.players)


def load_experiment_config(configs_dir: Path) -> ExperimentConfig:
    raw = yaml.safe_load((configs_dir / "experiment.yaml").read_text(encoding="utf-8"))
    return ExperimentConfig.model_validate(raw)


def load_scenarios(configs_dir: Path) -> dict[str, ScenarioSpec]:
    raw = yaml.safe_load((configs_dir / "scenarios.yaml").read_text(encoding="utf-8"))
    return {sid: ScenarioSpec.model_validate({"id": sid, **spec}) for sid, spec in raw["scenarios"].items()}
