# راه‌اندازی، زیرساخت و اجرا

## ابزارها

| ابزار | نقش |
|---|---|
| `uv` | مدیریت پایتون ۳.۱۲ و وابستگی‌ها (`pyproject.toml` و `uv.lock`) |
| `pnpm` | مدیریت وابستگی‌های فرانت‌اند Next.js در پوشه `web/` |
| Docker Desktop (WSL2) | اجرای Ollama با دسترسی به GPU، و اجرای کل پشته |
| Ollama | سرور مدل محلی با وزن‌های GGUF کوانتایزشده و endpoint سازگار با OpenAI |
| AvalAI | درگاه API سازگار با OpenAI برای مدل‌های ابری |

## چرا Ollama و نه vLLM؟

روی ویندوز، vLLM فقط داخل لینوکس/Docker اجرا می‌شود و برای ۸ گیگابایت VRAM و معماری Turing (RTX 2080) گزینه سنگینی است. Ollama روی Docker Desktop با WSL2 مستقیماً به GPU دسترسی دارد، وزن‌های ۴ بیتی را بارگذاری می‌کند و همان پروتکل OpenAI را ارائه می‌دهد. نتیجه: **یک کلاینت برای هر دو بک‌اند** (محلی و API).

## راه‌اندازی

```bash
uv sync                                   # Python 3.12 + dependencies
docker compose up -d ollama               # local LLM server on the GPU (port 11436)
docker compose exec ollama ollama pull qwen3:8b
cp .env.example .env                      # then put AVALAI_API_KEY in .env
```

## اجرای آزمایش

```bash
uv run masd run-all --profile api --controls     # main experiment: S1-S3 x 3 runs (+ C1, C2) on GPT-4.1-mini
uv run masd run-all --profile local --controls   # the same on the small local model (comparison)
uv run masd analyze                              # graded profile by default; --profile local for the other
uv run masd report                               # report/report.html + report.pdf
uv run masd export-web                           # data for the dashboard
```

یک بازی تکی: `uv run masd run -s S3 -r 2 -p api`. بدون `--profile` همیشه `graded_profile` در `configs/experiment.yaml` به کار می‌رود. اجراهایی که لاگ دارند در `run-all` رد می‌شوند (`--force` برای اجرای دوباره). با `--workers N` بازی‌های یک پروفایل هم‌زمان اجرا می‌شوند (پیش‌فرض ۱)؛ بازی‌ها مستقل‌اند و seed هر فراخوانی به ترتیب اجرا بستگی ندارد (D32). کنترل C2 حرکت‌های ثبت‌شده S1 را بازپخش می‌کند، پس باید بعد از S1 اجرا شود.

## فایل docker-compose

```source docker-compose.yml
```

نکات: `OLLAMA_NUM_PARALLEL=1` باعث می‌شود درخواست‌ها پشت سر هم پردازش شوند (کل مدل و KV cache روی GPU می‌ماند و seed هر فراخوانی معنا دارد). سرویس `masd` در پروفایل `tools` است و فقط با `docker compose run` بالا می‌آید.

## دروازه‌های کیفیت

```bash
uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest
```
