"""Command-line entry point: ``uv run masd --help``."""

from __future__ import annotations

import typer
from rich.console import Console

from masd.engine.experiment import ExperimentRunner

app = typer.Typer(add_completion=False, no_args_is_help=True, help="LLM agents in a repeated Public Goods Game.")
console = Console()

GRADED = ["S1", "S2", "S3"]
CONTROLS = ["C1", "C2"]


@app.command()
def run(
    scenario: str = typer.Option(..., "--scenario", "-s", help="S1, S2, S3, C1 or C2"),
    run_no: int = typer.Option(1, "--run", "-r", min=1),
    profile: str = typer.Option("local", "--profile", "-p", help="profile name in configs/experiment.yaml"),
) -> None:
    """Play one 10-round game and write its log (overwrites an existing log)."""
    summary = ExperimentRunner(profile).run(scenario, run_no, console.print)
    console.print(
        f"[green]saved[/] {summary.path} ({summary.successful_calls} calls, {summary.failed_attempts} failed attempts)"
    )


@app.command("run-all")
def run_all(
    profile: str = typer.Option("local", "--profile", "-p"),
    controls: bool = typer.Option(False, "--controls", help="also run the optional controls C1 and C2"),
    force: bool = typer.Option(False, "--force", help="re-run games that already have a log"),
) -> None:
    """Run every graded scenario (and optionally the controls) for all configured runs."""
    runner = ExperimentRunner(profile)
    scenarios = GRADED + (CONTROLS if controls else [])
    summaries = runner.run_many(scenarios, range(1, runner.config.runs + 1), not force, console.print)
    graded_calls = sum(s.successful_calls for s in summaries if s.scenario in GRADED)
    console.print(f"[bold]graded successful LLM calls: {graded_calls}[/] (assignment: 660)")


@app.command()
def analyze(profile: str = typer.Option("local", "--profile", "-p")) -> None:
    """Compute indices, tables and figures from the logs into results/<profile>/."""
    from masd.analysis.pipeline import run_analysis

    out = run_analysis(profile)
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
