"""Process-wide settings: filesystem layout, endpoints and credentials.

Values come from environment variables (prefix ``MASD_``) or the ``.env`` file at the project root.
Experiment hyper-parameters do NOT live here; they belong to ``configs/experiment.yaml``.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import AliasChoices, Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="MASD_",
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    project_root: Path = PROJECT_ROOT
    configs_dir: Path = PROJECT_ROOT / "configs"
    prompts_dir: Path = PROJECT_ROOT / "prompts"
    logs_dir: Path = PROJECT_ROOT / "logs"
    results_dir: Path = PROJECT_ROOT / "results"
    report_dir: Path = PROJECT_ROOT / "report"
    web_data_dir: Path = PROJECT_ROOT / "web" / "public" / "data"

    ollama_base_url: str = "http://localhost:11436/v1"
    avalai_base_url: str = "https://api.avalai.ir/v1"
    avalai_api_key: SecretStr | None = Field(
        default=None, validation_alias=AliasChoices("AVALAI_API_KEY", "MASD_AVALAI_API_KEY")
    )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
