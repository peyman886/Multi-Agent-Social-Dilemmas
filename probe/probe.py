"""Technical probe of candidate models for the third-model replication (docs/DECISIONS.md D25).

One call per candidate, outside the experiment logs. The prompt only says "reply with a JSON object";
the JSON Schema requires a key the prompt never mentions, so a reply with that key and an in-range value
shows that `response_format: json_schema` is enforced. Checked per candidate:
(a) reasoning tokens used (non-reasoning or thinking off), (b) the exact sampling parameters of the
experiment are accepted, (c) json_schema is honoured. The content of the reply is not judged.

    uv run python probe/probe.py cf.llama-3.3-70b-instruct-fp8-fast deepseek-v3.2 gemini-2.5-flash
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

from openai import OpenAI

from masd.config import load_experiment_config
from masd.settings import get_settings

settings = get_settings()
config = load_experiment_config(settings.configs_dir)
gen = config.generation
client = OpenAI(base_url=settings.avalai_base_url, api_key=settings.avalai_api_key.get_secret_value(), timeout=120)
SCHEMA = {
    "type": "object",
    "properties": {"probe_value": {"type": "integer", "minimum": 0, "maximum": 20}},
    "required": ["probe_value"],
    "additionalProperties": False,
}
# Only for models whose thinking must be switched off explicitly (Gemini 2.5 Flash thinks by default).
EXTRA_BODY = {"gemini-2.5-flash": {"reasoning_effort": "none"}}

results = []
for model in sys.argv[1:]:
    started = time.perf_counter()
    record: dict[str, object] = {"requested_model": model, "extra_body": EXTRA_BODY.get(model)}
    try:
        response = client.chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": "Reply with a JSON object."}],
            temperature=gen.temperature,
            top_p=gen.top_p,
            max_tokens=gen.max_tokens,
            seed=4059,
            response_format={"type": "json_schema", "json_schema": {"name": "Probe", "schema": SCHEMA, "strict": True}},
            extra_body=EXTRA_BODY.get(model),
        )
        content = (response.choices[0].message.content or "").strip()
        usage = response.usage.model_dump() if response.usage else {}
        details = usage.get("completion_tokens_details") or {}
        try:
            parsed = json.loads(content)
            value = parsed.get("probe_value") if isinstance(parsed, dict) else None
            schema_ok = set(parsed) == {"probe_value"} and isinstance(value, int) and 0 <= value <= 20
        except (json.JSONDecodeError, TypeError):
            schema_ok = False
        record.update(
            ok=True,
            returned_model=response.model,
            finish_reason=response.choices[0].finish_reason,
            raw_content=content,
            json_schema_honoured=schema_ok,
            reasoning_tokens=details.get("reasoning_tokens"),
            completion_tokens=usage.get("completion_tokens"),
            latency_s=round(time.perf_counter() - started, 2),
        )
    except Exception as exc:  # every failure is a probe result
        record.update(ok=False, error=f"{type(exc).__name__}: {exc}"[:600])
    results.append(record)
    print(json.dumps(record, ensure_ascii=False))

out = Path(__file__).with_name("probe_results.json")
existing = json.loads(out.read_text(encoding="utf-8")) if out.exists() else []
out.write_text(json.dumps(existing + results, ensure_ascii=False, indent=1), encoding="utf-8")
