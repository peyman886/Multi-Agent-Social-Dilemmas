# معماری و اصول طراحی

این صفحه هستهٔ پروژه را از سه زاویه نشان می‌دهد. «هسته» یعنی ایستگاه ۱، همان بخشی که بازی را اجرا می‌کند و مدل زبانی را صدا می‌زند. تحلیل، گزارش و وب کنار هسته‌اند و فقط لاگ‌ها را می‌خوانند.

1. **لایه‌ها و ماژول‌ها:** هر فایل در کدام طبقه است و به چه چیزی وابسته است.
2. **کلاس‌ها:** چه کسی از چه کسی ارث می‌برد، چه کسی چه کسی را در خودش نگه می‌دارد و چه کسی اشیا را می‌سازد.
3. **توالی یک دور:** در طول یک دور، چه کسی کِی چه کسی را صدا می‌زند.

هر سه شکل تعاملی‌اند: روی اجزا برو یا کلیک کن تا توضیح، نکتهٔ پایتون و رابطه‌ها را ببینی. رنگ هر لایه در هر سه شکل یکی است.

## ۱. لایه‌ها و وابستگی‌ها

```diagram layers
```

**روایت پیشنهادی برای ارائه** (از پایین به بالا):

- **پایه:** `rules.py` فرمول سود است و `records.py` رکوردهای تغییرناپذیر بازی. هیچ import داخلی ندارند، پس بدون مدل و بدون LangGraph تست می‌شوند.
- **سرویس‌ها:** `prompts.py` متن را از فایل‌های `prompts/` می‌سازد و `client.py` تنها راه حرف زدن با مدل است (JSON Schema + Pydantic + retry).
- **عامل‌ها:** همه یک رابط دارند: `Player` با دو متد `speak` و `contribute`. LLM و ربات فقط پیاده‌سازی‌های مختلف همین رابط‌اند.
- **هماهنگی و سرهم‌بندی:** `game.py` فقط ترتیب فازها را می‌داند و `experiment.py` تنها جایی است که همه‌چیز را می‌سازد و به هم وصل می‌کند.
- **جملهٔ کلیدی:** «هیچ فلشی رو به بالا نیست». برای همین تعویض مدل، اضافه کردن ربات یا تغییر لاگ فقط یک لایه را عوض می‌کند.

## ۲. کلاس‌ها و رابطه‌هایشان

```diagram classes
```

**ویژگی‌های OOP و پایتون که در این شکل می‌بینی:**

| در شکل | در کد | یعنی چه |
|---|---|---|
| مثلث توخالی، خط پر | `class LLMPlayer(Player)` | **ارث‌بری** (Inheritance): زیرکلاس همهٔ رفتار پدر را دارد و متدهای انتزاعی را خودش می‌نویسد. |
| متد کج در `Player` | `@abstractmethod` | **متد انتزاعی**: فقط امضا دارد. هر زیرکلاس باید بنویسدش. |
| لوزی در ابتدای خط | `self._llm = llm` | **ترکیب** (Composition): شیء دیگری را در فیلدش نگه می‌دارد و کار را به آن می‌سپارد. |
| مثلث توخالی، خط‌چین | `class StructuredLLM(Protocol)` | **پروتکل**: لازم نیست ارث ببری، کافی است متد هم‌نام داشته باشی (تایپ اردکی). |
| `«dataclass» frozen` | `@dataclass(frozen=True)` | سازنده خودکار ساخته می‌شود و شیء بعد از ساخت **تغییرناپذیر** است. |
| `«Pydantic BaseModel»` | `class ChatOutput(StructuredOutput)` | فیلدها با نوع و قید تعریف می‌شوند و موقع ساختن شیء خودکار **اعتبارسنجی** می‌شوند. |

## ۳. یک دور، قدم به قدم

```diagram round
```

## ساختار پوشه‌ها

```text
configs/            experiment.yaml (model, sampling, seeds), scenarios.yaml (seat line-ups)
prompts/            rules.j2, round_header.j2, phase1_chat.j2, phase2_deposit.j2, personas/*.md
src/masd/
  settings.py       paths, endpoints, API key (.env)
  config.py         typed views of the YAML files (Pydantic)
  game/             rules.py (payoff math), records.py (immutable moves and history)
  llm/              schemas.py (output contracts), client.py (structured call + retry)
  agents/           base.py (Player interface), llm_player.py, bots.py
  prompts.py        PromptBuilder: renders the prompt chain from prompts/
  engine/           game.py (LangGraph loop), recorder.py (JSON logs), experiment.py (runner)
  analysis/         dataset, metrics, coding, figures, pipeline, export
  report/           build.py + template (HTML report -> PDF)
  cli.py            masd run | run-all | analyze | report | export-web
logs/<profile>/     S1_run1.json ... + debug/*_failed_attempts.jsonl
results/<profile>/  CSV tables, SVG figures, analysis.json
web/                Next.js dashboard and these docs
```

## جریان داده

```text
configs + prompts ──► ExperimentRunner ──► PublicGoodsGame (LangGraph)
                                               │  chat_phase ─► deposit_phase ─► settle ─┐
                                               │        ▲                                │
                                               │        └──────── round < 10 ────────────┘
                                               ▼
                                     RunRecorder ──► logs/<profile>/S?_run?.json
                                                          │
                     masd analyze ◄───────────────────────┘
                          │ tables (CSV) · figures (SVG) · analysis.json
                          ├──► masd report     ──► report/report.html + report.pdf
                          └──► masd export-web ──► web/public/data ──► dashboard
```

## اصول SOLID در کد

- **تک‌مسئولیتی (SRP):** هر ماژول یک کار دارد: `rules.py` فقط حساب سود، `PromptBuilder` فقط ساخت متن پرامپت، `StructuredChatClient` فقط فراخوانی مدل و اعتبارسنجی، `RunRecorder` فقط نوشتن لاگ، `PublicGoodsGame` فقط ترتیب فازها.
- **باز/بسته (OCP):** افزودن سناریوی جدید فقط یک ورودی در `scenarios.yaml` است؛ افزودن ربات جدید یک زیرکلاس `Player`. موتور بازی تغییر نمی‌کند (کنترل‌های C1 و C2 دقیقاً همین‌طور اضافه شدند).
- **جانشینی لیسکوف (LSP):** موتور با هر `Player` کار می‌کند؛ عامل LLM، ربات ثابت و ربات بازپخش کاملاً جایگزین‌پذیرند.
- **تفکیک رابط (ISP):** بازیکن فقط به پروتکل کوچک `StructuredLLM` (یک متد `complete`) وابسته است، نه به کل کلاینت OpenAI.
- **وارونگی وابستگی (DIP):** موتور به انتزاع `Player` و بازیکن LLM به انتزاع `StructuredLLM` وابسته‌اند؛ در تست‌ها یک مدل جعلی جایگزین می‌شود.

## پرهیز از پیچیدگی اضافه

- فقط یک کلاینت LLM: هر دو بک‌اند پروتکل OpenAI دارند، پس کارخانه و سلسله‌مراتب provider لازم نیست؛ تفاوت‌ها (آدرس، کلید، `extra_body`) در پیکربندی است.
- بدون پایگاه داده و سرویس API: لاگ‌ها فایل JSON هستند و داشبورد استاتیک است.
- خلاصه‌سازی تاریخچه با کد (جدول عددی)، نه با یک فراخوانی LLM اضافه.

## پروتکل بازیکن

```source src/masd/agents/base.py#Player
```
