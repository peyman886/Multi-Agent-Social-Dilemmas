"""Technical probe of newer candidate models (docs/DECISIONS.md D30), outside the experiment logs.

One call per candidate and off-switch variant, with the exact round-1 chat prompt of Player 1 in
`logs/api/S1_run1.json`, the experiment's ChatOutput JSON Schema and sampling parameters. Checked:
(a) no reasoning (reasoning tokens 0 or absent, no reasoning text), (b) temperature, top_p and seed
accepted, (c) the reply validates against the schema, (d) it fits max_tokens. Selection per family =
first passing candidate in the order below (D30).

    uv run python probe/probe_d30.py
"""

from __future__ import annotations

import json
import time
from pathlib import Path

from openai import OpenAI
from pydantic import ValidationError

from masd.config import load_experiment_config
from masd.llm.schemas import ChatOutput
from masd.settings import get_settings

NONE = {"reasoning_effort": "none"}
MINIMAL = {"generationConfig": {"thinkingConfig": {"thinkingLevel": "minimal"}}}
CANDIDATES = [  # (family, model, off switch), in the D30 priority order
    ("openai", "gpt-6.1-terra", NONE),
    ("openai", "gpt-5.4-mini", NONE),
    ("openai", "gpt-5.6-luna", NONE),
    ("deepseek", "deepseek-v4-pro", {"thinking": {"type": "disabled"}}),
    ("deepseek", "deepseek-v4.1-flash", {"thinking": {"type": "disabled"}}),
    ("google", "gemini-3.5-flash", NONE),
    ("google", "gemini-3.5-flash", MINIMAL),
    ("google", "gemini-3-flash-preview", NONE),
    ("google", "gemini-3-flash-preview", MINIMAL),
    ("google", "gemini-3.5-flash-lite", NONE),
    ("google", "gemini-3.5-flash-lite", MINIMAL),
    ("alibaba", "qwen4-max", {"enable_thinking": False}),
    ("alibaba", "qwen4-max", NONE),
]

settings = get_settings()
config = load_experiment_config(settings.configs_dir)
gen = config.generation
assert settings.avalai_api_key is not None
client = OpenAI(base_url=settings.avalai_base_url, api_key=settings.avalai_api_key.get_secret_value(), timeout=180)
log = json.loads((settings.logs_dir / "api" / "S1_run1.json").read_text(encoding="utf-8"))
messages = log["rounds"][0]["players"][0]["calls"]["chat"]["input_messages"]  # S1, round 1, Player 1, chat
response_format = {
    "type": "json_schema",
    "json_schema": {"name": "ChatOutput", "schema": ChatOutput.response_schema(), "strict": True},
}

results = []
for family, model, extra_body in CANDIDATES:
    record: dict[str, object] = {"family": family, "requested_model": model, "extra_body": extra_body}
    started = time.perf_counter()
    try:
        response = client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=gen.temperature,
            top_p=gen.top_p,
            max_tokens=gen.max_tokens,
            seed=4059,
            response_format=response_format,
            extra_body=extra_body,
        )
        message = response.choices[0].message
        content = (message.content or "").strip()
        usage = response.usage.model_dump() if response.usage else {}
        reasoning_tokens = (usage.get("completion_tokens_details") or {}).get("reasoning_tokens")
        extra = message.model_extra or {}
        reasoning_text = extra.get("reasoning") or extra.get("reasoning_content")
        try:
            ChatOutput.model_validate_json(content)
            schema_ok, schema_error = True, None
        except ValidationError as exc:
            schema_ok, schema_error = False, str(exc).splitlines()[0]
        record.update(
            ok=True,
            returned_model=response.model,
            finish_reason=response.choices[0].finish_reason,
            reply=content,
            usage=usage,
            a_no_reasoning=not reasoning_tokens and not reasoning_text,
            b_sampling_accepted=True,
            c_schema_ok=schema_ok,
            schema_error=schema_error,
            d_fits_max_tokens=response.choices[0].finish_reason != "length",
        )
        record["passes"] = all(record[k] for k in ("a_no_reasoning", "c_schema_ok", "d_fits_max_tokens"))
    except Exception as exc:  # a rejected parameter or unknown model fails (b)
        record.update(ok=False, passes=False, b_sampling_accepted=False, error=f"{type(exc).__name__}: {exc}"[:600])
    record["latency_s"] = round(time.perf_counter() - started, 2)
    results.append(record)
    print(f"{family:9} {model:24} {json.dumps(extra_body):70} passes={record['passes']}")

selected: dict[str, dict[str, object]] = {}
for r in results:
    if r["passes"] and r["family"] not in selected:
        selected[str(r["family"])] = {"model": r["requested_model"], "extra_body": r["extra_body"]}
out = Path(__file__).with_name("probe_d30_results.json")
source = "logs/api/S1_run1.json round 1, player 1, chat"
payload = {"prompt_source": source, "selected": selected, "results": results}
out.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
print("selected:", json.dumps(selected))
