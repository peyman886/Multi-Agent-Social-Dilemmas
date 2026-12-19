"""Command-line entry point: ``uv run masd --help``."""

from __future__ import annotations

import typer
from rich.console import Console

from masd.config import load_experiment_config
from masd.engine.experiment import ExperimentRunner
from masd.settings import get_settings

app = typer.Typer(add_completion=False, no_args_is_help=True, help="LLM agents in a repeated Public Goods Game.")
console = Console()

GRADED = ["S1", "S2", "S3"]
CONTROLS = ["C1", "C2"]
PROFILE_HELP = "profile in configs/experiment.yaml (default: graded_profile)"


def _resolve(profile: str | None) -> str:
    return profile or load_experiment_config(get_settings().configs_dir).graded_profile


@app.command()
def run(
    scenario: str = typer.Option(..., "--scenario", "-s", help="S1, S2, S3, C1 or C2"),
    run_no: int = typer.Option(1, "--run", "-r", min=1),
    profile: str | None = typer.Option(None, "--profile", "-p", help=PROFILE_HELP),
) -> None:
    """Play one 10-round game and write its log (overwrites an existing log)."""
    summary = ExperimentRunner(_resolve(profile)).run(scenario, run_no, console.print)
    console.print(
        f"[green]saved[/] {summary.path} ({summary.successful_calls} calls, {summary.failed_attempts} failed attempts)"
    )


@app.command("run-all")
def run_all(
    profile: str | None = typer.Option(None, "--profile", "-p", help=PROFILE_HELP),
    controls: bool = typer.Option(False, "--controls", help="also run the optional controls C1 and C2"),
    force: bool = typer.Option(False, "--force", help="re-run games that already have a log"),
    workers: int = typer.Option(1, "--workers", min=1, help="games played in parallel (each is independent)"),
) -> None:
    """Run every graded scenario (and optionally the controls) for all configured runs."""
    runner = ExperimentRunner(_resolve(profile))
    scenarios = GRADED + (CONTROLS if controls else [])
    summaries = runner.run_many(scenarios, range(1, runner.config.runs + 1), not force, console.print, workers)
    graded_calls = sum(s.successful_calls for s in summaries if s.scenario in GRADED)
    console.print(f"[bold]graded successful LLM calls: {graded_calls}[/] (assignment: 660)")


@app.command()
def analyze(profile: str | None = typer.Option(None, "--profile", "-p", help=PROFILE_HELP)) -> None:
    """Compute indices, tables and figures from the logs into results/<profile>/."""
    from masd.analysis.pipeline import run_analysis

    out = run_analysis(_resolve(profile))
    console.print(f"[green]analysis written to[/] {out}")


@app.command()
def report() -> None:
    """Render report/report.html (and report.pdf) from the analysis results."""
    from masd.report.build import build_report

    for path in build_report():
        console.print(f"[green]wrote[/] {path}")


@app.command("export-web")
def export_web() -> None:
    """Copy logs and analysis into web/public/data for the dashboard."""
    from masd.analysis.export import export_web_data

    console.print(f"[green]exported to[/] {export_web_data()}")


if __name__ == "__main__":
    app()
