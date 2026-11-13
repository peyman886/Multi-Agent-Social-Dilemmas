"""Temperature probe (docs/DECISIONS.md D28): does the provider apply temperature to Llama-3.3-70B?

Sends the exact round-1 chat prompt of Player 1 in `logs/api2/S1_run1.json` 10 times at temperature 0.8
(top_p 0.95, seeds 1-10) and 10 times at temperature 0 (same top_p and seeds), to the third model and to
GPT-4.1-mini as reference, with the experiment's JSON Schema and max_tokens. Counts distinct replies.
Not part of the experiment: nothing is written to `logs/`.

    uv run python probe/temperature_probe.py
"""

from __future__ import annotations

import json
from pathlib import Path

from openai import OpenAI

from masd.config import load_experiment_config
from masd.llm.schemas import ChatOutput
from masd.settings import get_settings

MODELS = {"api2": "cf.llama-3.3-70b-instruct-fp8-fast", "api": "gpt-4.1-mini"}
CONDITIONS = {"temperature_0.8": 0.8, "temperature_0": 0.0}
SEEDS = range(1, 11)

settings = get_settings()
config = load_experiment_config(settings.configs_dir)
assert settings.avalai_api_key is not None
client = OpenAI(base_url=settings.avalai_base_url, api_key=settings.avalai_api_key.get_secret_value(), timeout=120)
log = json.loads((settings.logs_dir / "api2" / "S1_run1.json").read_text(encoding="utf-8"))
call = log["rounds"][0]["players"][0]["calls"]["chat"]  # S1, round 1, Player 1 (Rational), chat phase
messages = call["input_messages"]
response_format = {
    "type": "json_schema",
    "json_schema": {"name": "ChatOutput", "schema": ChatOutput.response_schema(), "strict": True},
}

results: dict[str, dict] = {}
for profile, model in MODELS.items():
    for condition, temperature in CONDITIONS.items():
        replies = []
        for seed in SEEDS:
            response = client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=temperature,
                top_p=config.generation.top_p,
                max_tokens=config.generation.max_tokens,
                seed=seed,
                response_format=response_format,
            )
            replies.append({"seed": seed, "returned_model": response.model,
                            "reply": (response.choices[0].message.content or "").strip()})  # fmt: skip
        distinct = sorted({r["reply"] for r in replies})
        results[f"{profile}|{condition}"] = {
            "profile": profile,
            "model": model,
            "temperature": temperature,
            "top_p": config.generation.top_p,
            "calls": len(replies),
            "distinct_replies": len(distinct),
            "distinct_chat_messages": len({json.loads(r["reply"]).get("chat_message") for r in replies}),
            "replies": replies,
        }
        print(f"{profile:5} {model:38} T={temperature:<4} distinct {len(distinct)} / {len(replies)}")

out = Path(__file__).with_name("temperature_probe_results.json")
source = "logs/api2/S1_run1.json round 1, player 1, chat"
payload = {"prompt_source": source, "input_messages": messages, "results": results}
out.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
