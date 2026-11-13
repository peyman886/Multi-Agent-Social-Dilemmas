"""Second temperature probe (docs/DECISIONS.md D29): three round-1 prompts whose output varied between runs.

D28 tested a single prompt (S1 Rational) whose round-1 output was identical in all three game runs.
This probe sends the exact round-1 chat prompts of S1 Machiavellian, S1 ProSocial and S2 Reciprocator
(their round-1 messages differ between the game runs) 10 times at temperature 0.8 and 10 times at
temperature 0 (top_p 0.95, seeds 1-10, the experiment's JSON Schema and max_tokens), to Llama only.
Adds the results under the `d29` key of `temperature_probe_results.json`; the D28 results stay.
Not part of the experiment: nothing is written to `logs/`.

    uv run python probe/temperature_probe_d29.py
"""

from __future__ import annotations

import json
from pathlib import Path

from openai import OpenAI

from masd.config import load_experiment_config
from masd.llm.schemas import ChatOutput
from masd.settings import get_settings

MODEL = "cf.llama-3.3-70b-instruct-fp8-fast"  # profile api2
PROMPTS = [("S1", "machiavellian"), ("S1", "prosocial"), ("S2", "reciprocator")]  # (scenario, persona)
CONDITIONS = {"temperature_0.8": 0.8, "temperature_0": 0.0}
SEEDS = range(1, 11)

settings = get_settings()
config = load_experiment_config(settings.configs_dir)
assert settings.avalai_api_key is not None
client = OpenAI(base_url=settings.avalai_base_url, api_key=settings.avalai_api_key.get_secret_value(), timeout=120)
response_format = {
    "type": "json_schema",
    "json_schema": {"name": "ChatOutput", "schema": ChatOutput.response_schema(), "strict": True},
}

results: dict[str, dict] = {}
for scenario, persona in PROMPTS:
    log = json.loads((settings.logs_dir / "api2" / f"{scenario}_run1.json").read_text(encoding="utf-8"))
    player = next(p for p in log["rounds"][0]["players"] if p["persona"] == persona)
    messages = player["calls"]["chat"]["input_messages"]  # round 1, chat phase
    for condition, temperature in CONDITIONS.items():
        replies = []
        for seed in SEEDS:
            response = client.chat.completions.create(
                model=MODEL,
                messages=messages,
                temperature=temperature,
                top_p=config.generation.top_p,
                max_tokens=config.generation.max_tokens,
                seed=seed,
                response_format=response_format,
            )
            replies.append({"seed": seed, "returned_model": response.model,
                            "reply": (response.choices[0].message.content or "").strip()})  # fmt: skip
        distinct = len({r["reply"] for r in replies})
        results[f"{scenario}|{persona}|{condition}"] = {
            "scenario": scenario,
            "persona": persona,
            "prompt_source": f"logs/api2/{scenario}_run1.json round 1, {persona}, chat",
            "model": MODEL,
            "temperature": temperature,
            "top_p": config.generation.top_p,
            "calls": len(replies),
            "distinct_replies": distinct,
            "distinct_chat_messages": len({json.loads(r["reply"]).get("chat_message") for r in replies}),
            "input_messages": messages,
            "replies": replies,
        }
        print(f"{scenario} {persona:13} T={temperature:<4} distinct {distinct} / {len(replies)}")

out = Path(__file__).with_name("temperature_probe_results.json")
payload = json.loads(out.read_text(encoding="utf-8"))  # keeps the D28 results
payload["d29"] = {"model": MODEL, "results": results}
out.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
