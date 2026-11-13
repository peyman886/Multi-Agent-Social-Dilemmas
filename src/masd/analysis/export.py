"""``masd export-web``: copies analysis bundles and game logs into ``web/public/data``.

Layout consumed by the dashboard:

    web/public/data/index.json                    profiles, scenarios and runs that exist
    web/public/data/<profile>/analysis.json       indices, tables, coded texts
    web/public/data/<profile>/logs/S1_run1.json   full game log (fetched on demand by the replay view)
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from masd.config import load_experiment_config
from masd.settings import get_settings


def export_web_data() -> Path:
    settings = get_settings()
    target = settings.web_data_dir
    graded = load_experiment_config(settings.configs_dir).graded_profile
    index: dict[str, dict] = {}
    for analysis in sorted(settings.results_dir.glob("*/analysis.json")):
        profile = analysis.parent.name
        dest = target / profile
        if dest.exists():
            shutil.rmtree(dest)
        (dest / "logs").mkdir(parents=True)
        shutil.copy2(analysis, dest / "analysis.json")
        runs = []
        for log in sorted((settings.logs_dir / profile).glob("*_run*.json")):
            shutil.copy2(log, dest / "logs" / log.name)
            runs.append(log.stem)
        bundle = json.loads(analysis.read_text(encoding="utf-8"))
        index[profile] = {
            "model_label": bundle["model_label"],
            "scenarios": bundle["scenarios"],
            "runs": runs,
            "graded": profile == graded,
        }
    (target / "index.json").write_text(json.dumps(index, indent=1), encoding="utf-8")
    return target
