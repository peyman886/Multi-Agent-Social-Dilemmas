# CLI runner: plays the games against the Ollama service and runs the analysis.
FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:0.13.5 /uv /uvx /bin/
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never PYTHONUNBUFFERED=1
WORKDIR /app

COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-install-project --no-default-groups

COPY README.md ./
COPY src ./src
COPY configs ./configs
COPY prompts ./prompts
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-default-groups

ENV PATH="/app/.venv/bin:$PATH"
ENTRYPOINT ["masd"]
CMD ["--help"]
