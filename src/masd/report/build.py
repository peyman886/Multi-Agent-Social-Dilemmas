"""``masd report``: renders the analytical report (RTL HTML) and prints it to PDF.

The template lives next to this module; numbers come from ``results/<profile>/analysis.json``,
figures are the SVGs written by ``masd analyze`` and are inlined so the HTML is self-contained.
"""

from __future__ import annotations

import json
import shutil
import subprocess
from collections import Counter
from pathlib import Path
from typing import Any

from jinja2 import Environment, FileSystemLoader

from masd.config import load_experiment_config
from masd.settings import get_settings

TEMPLATE_DIR = Path(__file__).parent
NEWER_PROFILES = ["api-gpt", "api-deepseek", "api-gemini", "api-qwen"]  # D30, D31; report section 9
BROWSERS = [
    Path("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"),
    Path("C:/Program Files/Google/Chrome/Application/chrome.exe"),
    Path("/usr/bin/chromium"),
    Path("/usr/bin/google-chrome"),
]


def _load(profile: str) -> dict[str, Any] | None:
    path = get_settings().results_dir / profile / "analysis.json"
    if not path.exists():
        return None
    bundle = json.loads(path.read_text(encoding="utf-8"))
    figures = {}
    for name, file in bundle["figures"].items():
        svg = (path.parent / "figures" / file).read_text(encoding="utf-8")
        figures[name] = svg[svg.index("<svg") :]  # drop the XML prolog
    bundle["svg"] = figures
    return bundle


def _rows(bundle: dict[str, Any], table: str, **match: Any) -> list[dict[str, Any]]:
    return [r for r in bundle["tables"].get(table, []) if all(r.get(k) == v for k, v in match.items())]


def _num(x: float | None, digits: int = 1, sign: bool = False) -> str:
    if x is None:
        return "–"
    value = 0.0 if abs(x) < 1e-9 else float(x)
    text = f"{value:+.{digits}f}" if sign and value != 0 else f"{value:.{digits}f}"
    return text.replace("-", "−")


def _temperature_probe(path: Path) -> dict[str, Any] | None:
    """Temperature probes D28 and D29 (``probe/``, outside the game logs) and the D29 verdict.

    The verdict applies the rule pre-registered in docs/DECISIONS.md D29, in its order: (a) some prompt
    gives more than 1 distinct reply at temperature 0.8 and exactly 1 at temperature 0; (b) else the two
    distinct counts differ by at most 1 for every prompt; (c) otherwise.
    """
    if not path.exists():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    d29 = data.get("d29", {}).get("results", {})
    rows = [
        {
            "scenario": hot["scenario"],
            "persona": hot["persona"],
            "calls": hot["calls"],
            "hot": hot["distinct_replies"],
            "cold": d29[key.replace("temperature_0.8", "temperature_0")]["distinct_replies"],
        }
        for key, hot in d29.items()
        if key.endswith("|temperature_0.8")
    ]
    if not rows:
        verdict = None
    elif any(r["hot"] > 1 and r["cold"] == 1 for r in rows):
        verdict = "a"
    elif all(abs(r["hot"] - r["cold"]) <= 1 for r in rows):
        verdict = "b"
    else:
        verdict = "c"
    return {"d28": data["results"], "d29": rows, "verdict": verdict}


def build_report() -> list[Path]:
    settings = get_settings()
    config = load_experiment_config(settings.configs_dir)
    main = _load(config.graded_profile)
    if main is None:
        raise FileNotFoundError(f"run `masd analyze --profile {config.graded_profile}` first")
    # The narrative is written for the main model = `api` and the small local model = `local` (D17).
    small = _load("local") if config.graded_profile != "local" else None
    thinking = _load("local-think")  # exploratory, not graded (docs/DECISIONS.md D14)
    third = _load("api2")  # pre-registered third-model replication, not graded (D25, D26)
    temp_probe = _temperature_probe(settings.project_root / "probe" / "temperature_probe_results.json")
    # pre-registered newer-model extension (D30, D31), not graded; only profiles that have results
    newer = [b for p in NEWER_PROFILES if (b := _load(p)) is not None]
    for b in newer:  # games stopped because one call failed all 4 attempts (D3), with their count (D33)
        debug = settings.logs_dir / b["profile"] / "debug"
        stopped = Counter(f.name.split("_aborted")[0] for f in debug.glob("*_aborted*_failed_attempts.jsonl"))
        b["aborted_games"] = [
            {"game": g, "times": n, "logged": (debug.parent / f"{g}.json").exists()} for g, n in sorted(stopped.items())
        ]
    probe_path = settings.project_root / "probe" / "probe_d30_results.json"
    model_probe = json.loads(probe_path.read_text(encoding="utf-8")) if probe_path.exists() else None

    env = Environment(loader=FileSystemLoader(TEMPLATE_DIR), autoescape=True)  # logged chat text is untrusted
    env.filters["num"] = _num
    env.globals["rows"] = _rows
    html = env.get_template("template.html.j2").render(
        main=main,
        small=small,
        think=thinking,
        third=third,
        temp_probe=temp_probe,
        newer=newer,
        model_probe=model_probe,
        config=config,
    )

    out_dir = settings.report_dir
    out_dir.mkdir(parents=True, exist_ok=True)
    html_path = out_dir / "report.html"
    html_path.write_text(html, encoding="utf-8")
    written = [html_path]
    pdf = _print_pdf(html_path)
    if pdf:
        written.append(pdf)
    return written


def _print_pdf(html_path: Path) -> Path | None:
    browser = next((b for b in BROWSERS if b.exists()), None) or (
        Path(found) if (found := shutil.which("msedge") or shutil.which("chromium")) else None
    )
    if browser is None:
        return None
    pdf_path = html_path.with_suffix(".pdf")
    subprocess.run(
        [
            str(browser),
            "--headless=new",
            "--disable-gpu",
            "--no-pdf-header-footer",
            "--virtual-time-budget=15000",
            f"--print-to-pdf={pdf_path}",
            html_path.resolve().as_uri(),
        ],
        check=True,
        capture_output=True,
        timeout=180,
    )
    return pdf_path
