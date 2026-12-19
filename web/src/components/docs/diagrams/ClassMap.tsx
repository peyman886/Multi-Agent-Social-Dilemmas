"use client";

import { useId, useState } from "react";

import { Figure, LegendLine, Markers, type Tone, polyline, selectable, toneStyle } from "./shared";

/**
 * UML-style class diagram of the core. Relations follow the code: `class X(Player)` is inheritance,
 * a field that holds another object is composition, the Protocol is satisfied structurally.
 */

type Cls = {
  id: string;
  name: string;
  stereo: string;
  file: string;
  tone: Tone;
  x: number;
  y: number;
  w: number;
  h: number;
  members: string[];
  abstract?: string[];
  role: string;
  python?: string;
};

const C: Cls[] = [
  { id: "runner", name: "ExperimentRunner", stereo: "composition root", file: "engine/experiment.py", tone: "wire", x: 40, y: 52, w: 270, h: 124,
    members: ["run(scenario, run) → RunSummary", "players_for(…) → list[Player]", "new_client() · prompt_builder()"],
    role: "تنها کلاسی که بقیه را می‌سازد. در run(): یک PromptBuilder، یک StructuredChatClient، ۴ بازیکن و یک RunRecorder می‌سازد، llm.on_failure را به recorder.on_failure وصل می‌کند، PublicGoodsGame را با یک observer اجرا می‌کند و در پایان چک می‌کند تعداد فراخوانی‌های موفق دقیقاً برابر عدد مورد انتظار باشد.",
    python: "متد ‎_make_player‎ از روی رشتهٔ صندلی (مثلاً ‎\"prosocial\"‎ یا ‎\"bot:always_defector\"‎) تصمیم می‌گیرد از کدام کلاس شیء بسازد: یک «کارخانهٔ» ساده (Factory) با چند if." },
  { id: "game", name: "PublicGoodsGame", stereo: "LangGraph StateGraph", file: "engine/game.py", tone: "engine", x: 450, y: 52, w: 270, h: 124,
    members: ["_players: list[Player] · _rules", "_observer: RoundObserver", "play() → GameHistory", "_chat_phase · _deposit_phase · _settle"],
    role: "در سازنده یک StateGraph می‌سازد: سه گره که هرکدام یکی از متدهای همین کلاس است، و یک یال شرطی (‎_next_step‎) که می‌گوید دور بعد یا پایان. play() گراف را با حالت اولیه (دور ۱، تاریخچهٔ خالی) اجرا می‌کند. فقط Player را می‌شناسد، نه LLMPlayer یا ربات‌ها را.",
    python: "GameState یک TypedDict است: دیکشنری‌ای که کلیدها و نوع مقدارهایش از قبل اعلام شده. هر گره فقط کلیدهایی را که عوض کرده برمی‌گرداند و LangGraph آن‌ها را روی حالت ادغام می‌کند." },
  { id: "recorder", name: "RunRecorder", stereo: "observer + log writer", file: "engine/recorder.py", tone: "engine", x: 860, y: 52, w: 270, h: 124,
    members: ["on_round(result, turns)", "on_failure(attempt) → debug/", "save() → logs/…/S1_run1.json", "successful_calls"],
    role: "بعد از هر دور on_round را صدا می‌زنند و یک ردیف لاگ می‌سازد، همراه با hypocrisy = ادعا − واریز. on_failure هر تلاش ناموفق کلاینت را جدا در debug/ می‌نویسد. save() کل لاگ را اول در یک فایل موقت می‌نویسد و بعد با یک replace اتمی جایگزین می‌کند.",
    python: "‎llm.on_failure = recorder.on_failure‎: در پایتون تابع و متد هم «شیء» هستند و می‌شود آن‌ها را مثل یک متغیر به جای دیگری داد. به این کار Callback می‌گویند." },

  { id: "player", name: "Player", stereo: "«abstract» ABC", file: "agents/base.py", tone: "agents", x: 250, y: 262, w: 260, h: 118,
    members: ["player_id · kind", "uses_llm · system_prompt"], abstract: ["speak(round, history) → Turn", "contribute(…, chats) → Turn"],
    role: "رابط بازیکن. موتور فقط همین را می‌بیند: شمارهٔ صندلی، نوع، و دو متد speak (فاز ۱، حرف زدن) و contribute (فاز ۲، واریز). خروجی هر دو یک Turn است.",
    python: "‎class Player(ABC)‎ و ‎@abstractmethod‎: کلاس انتزاعی یک «قالب» است که خودش ساخته نمی‌شود (‎Player(1, \"x\")‎ خطا می‌دهد) و هر زیرکلاس مجبور است متدهای انتزاعی را بنویسد. ‎@property‎ یعنی ‎player.uses_llm‎ را بدون پرانتز، مثل یک فیلد می‌خوانی." },
  { id: "turn", name: "Turn[M]", stereo: "«dataclass» frozen", file: "agents/base.py", tone: "agents", x: 535, y: 262, w: 160, h: 98,
    members: ["move: M", "trace: CallTrace | None"],
    role: "یک حرکت (ChatMove یا DepositMove) به‌اضافهٔ ردپای فراخوانی مدلی که آن را ساخته. برای ربات‌ها trace خالی (None) است. موتور move را برای بازی برمی‌دارد و Recorder ردپا را برای لاگ.",
    python: "‎Turn[M]‎ یک کلاس جنریک (Generic) است: M جای خالیِ یک نوع است. ‎Turn[ChatMove]‎ یعنی Turnی که move آن ChatMove است. این فقط برای بررسی نوع با mypy است و در زمان اجرا فرقی ایجاد نمی‌کند." },
  { id: "llmplayer", name: "LLMPlayer", stereo: "persona + model", file: "agents/llm_player.py", tone: "agents", x: 30, y: 432, w: 210, h: 99,
    members: ["_llm: StructuredLLM", "_prompts: PromptBuilder", "_system · _seed_scope"],
    role: "پرسونا + مدل. سازنده یک بار پیام سیستمی را می‌سازد. speak و contribute هر بار: پیام‌ها را از PromptBuilder می‌گیرند، seed را با derive_seed می‌سازند، complete را با طرح‌وارهٔ درست صدا می‌زنند و جواب را به ChatMove یا DepositMove تبدیل می‌کنند.",
    python: "دو ایدهٔ OOP با هم: ارث‌بری (‎class LLMPlayer(Player)‎) و ترکیب (Composition). به‌جای اینکه خودش پرامپت بسازد یا HTTP بزند، دو شیء دیگر را در فیلدهایش نگه می‌دارد و کار را به آن‌ها می‌سپارد." },
  { id: "fixedbot", name: "FixedContributionBot", stereo: "rule-based", file: "agents/bots.py", tone: "agents", x: 255, y: 432, w: 210, h: 99,
    members: ["_contribution: 0 or 20", "\"Let's see how it goes.\""],
    role: "ربات قانون‌محور: یک جملهٔ ثابت بی‌عدد و همیشه یک واریز ثابت. ۰ برای همیشه‌خائن (S3) و ۲۰ برای همیشه‌همکار (C1). یک کلاس، با دو عدد مختلف.",
    python: "‎super().__init__(player_id, kind)‎ اول سازندهٔ Player را اجرا می‌کند، بعد ربات فیلد خودش (‎_contribution‎) را اضافه می‌کند." },
  { id: "replaybot", name: "ReplayBot", stereo: "rule-based", file: "agents/bots.py", tone: "agents", x: 480, y: 432, w: 210, h: 99,
    members: ["_script: S1 Rational moves", "control C2"],
    role: "پیام‌ها و واریزهای عقلانیِ S1 همان اجرا را دور به دور بازپخش می‌کند (کنترل C2). رفتار ظاهری‌اش مثل عقلانی است ولی به بقیه واکنش نشان نمی‌دهد." },

  { id: "rules", name: "PublicGoodsRules", stereo: "«dataclass» frozen", file: "game/rules.py", tone: "domain", x: 760, y: 258, w: 370, h: 84,
    members: ["n_players = 4 · endowment = 20 · multiplier = 1.6", "payoffs(contributions) → list[float]"],
    role: "فرمول بازی در یک‌جا: pot = 1.6 × Σc، share = pot ÷ 4، π = 20 − c + share. validate چک می‌کند هر واریز بین ۰ و ۲۰ باشد. هیچ وابستگی‌ای ندارد.",
    python: "‎@dataclass(frozen=True)‎ سازنده را خودکار از روی فیلدها می‌سازد و شیء را تغییرناپذیر می‌کند. ‎@property marginal_per_capita_return‎ مقدار 0.4 را مثل یک فیلد برمی‌گرداند." },
  { id: "history", name: "GameHistory", stereo: "«dataclass» frozen", file: "game/records.py", tone: "domain", x: 760, y: 356, w: 175, h: 84,
    members: ["rounds: tuple[…]", "with_round(r) → new"],
    role: "تاریخچهٔ عمومی بازی. with_round(result) یک GameHistory جدید برمی‌گرداند و قبلی را دست نمی‌زند. balance(i) مجموع سود بازیکن i است. استدلال‌های خصوصی هم داخلش هست، ولی PromptBuilder هیچ‌وقت آن‌ها را در پرامپت نمی‌گذارد.",
    python: "تغییرناپذیری (Immutability): چون همه از یک snapshot می‌خوانند، هیچ بازیکنی وسط دور چیزی را نمی‌بیند که نباید ببیند." },
  { id: "round", name: "RoundResult", stereo: "«dataclass» frozen", file: "game/records.py", tone: "domain", x: 955, y: 356, w: 175, h: 84,
    members: ["round · payoffs", "chats · deposits"],
    role: "نتیجهٔ یک دور: ۴ پیام، ۴ واریز و ۴ سود. contributions و total_contribution به شکل property از روی واریزها حساب می‌شوند." },
  { id: "chatmove", name: "ChatMove", stereo: "«dataclass» frozen", file: "game/records.py", tone: "domain", x: 760, y: 458, w: 175, h: 84,
    members: ["chat_message", "claimed_contribution"],
    role: "خروجی فاز ۱ در دنیای بازی: متن پیام و عدد ادعایی. برای ربات، عدد ادعایی None است." },
  { id: "depositmove", name: "DepositMove", stereo: "«dataclass» frozen", file: "game/records.py", tone: "domain", x: 955, y: 458, w: 175, h: 84,
    members: ["reasoning (private)", "contribution"],
    role: "خروجی فاز ۲: استدلال خصوصی و واریز واقعی. reasoning در لاگ ثبت می‌شود ولی هرگز به بازیکن دیگری نشان داده نمی‌شود." },

  { id: "prompts", name: "PromptBuilder", stereo: "Jinja2 templates", file: "prompts.py", tone: "services", x: 30, y: 610, w: 250, h: 118,
    members: ["system(player_id, persona)", "chat_messages(…) → [system, user]", "deposit_messages(…) → [system, user]", "fingerprint() → 16 hex"],
    role: "از قالب‌های Jinja2 پوشهٔ prompts/ متن می‌سازد. system() = قوانین بی‌طرف + «About you (private…)» + پرسونا. chat_messages و deposit_messages هر بار دو پیام [system, user] می‌سازند. پیام user شامل سرصفحهٔ دور، جدول گفت/داد همهٔ دورها و چت ۳ دور آخر است.",
    python: "StrictUndefined یعنی اگر قالب متغیری بخواهد که به آن داده نشده، به‌جای گذاشتن متن خالی خطا می‌دهد. پس باگ پرامپت بی‌صدا رد نمی‌شود." },
  { id: "protocol", name: "StructuredLLM", stereo: "«Protocol»", file: "llm/client.py", tone: "services", x: 320, y: 610, w: 250, h: 84,
    members: ["complete(messages, schema, seed, tag)", "  → StructuredResult[T]"],
    role: "فقط می‌گوید «هر چیزی که یک متد complete با این امضا داشته باشد». LLMPlayer به همین وابسته است، نه به کلاینت OpenAI. در تست‌ها یک مدل جعلی با همین متد جایش می‌نشیند و هیچ سروری لازم نیست.",
    python: "‎typing.Protocol‎ شکل رسمیِ «تایپ اردکی» (Duck Typing) است: کلاینت لازم نیست از آن ارث ببرد، کافی است متد complete را داشته باشد. برای همین این رابطه با خط‌چین کشیده شده." },
  { id: "client", name: "StructuredChatClient", stereo: "«dataclass»", file: "llm/client.py", tone: "services", x: 320, y: 750, w: 250, h: 124,
    members: ["model · params · max_retries = 3", "from_profile(…)  «classmethod»", "complete(…): 1 + up to 3 retries", "on_failure: callback"],
    role: "تنها کلاسی که با سرور مدل حرف می‌زند. complete() حداکثر ۴ بار تلاش می‌کند (۱ تلاش + ۳ retry): ‎_generate‎ درخواست را با response_format=json_schema می‌فرستد، ‎model_validate_json‎ جواب را چک می‌کند. اگر رد شد، خطا را به on_failure می‌دهد و یک پیام اصلاحی به مکالمه اضافه می‌کند. خروجی موفق یک StructuredResult(value, CallTrace) است.",
    python: "‎@classmethod from_profile‎ متدی است که روی خود کلاس صدا زده می‌شود (‎StructuredChatClient.from_profile(...)‎) و یک شیء جدید برمی‌گرداند. بر اساس backend، آدرس سرور و کلید را انتخاب می‌کند." },
  { id: "trace", name: "CallTrace", stereo: "«dataclass» frozen", file: "llm/client.py", tone: "services", x: 40, y: 770, w: 200, h: 99,
    members: ["seed · attempts · latency_s", "messages · raw_output", "response_model"],
    role: "ردپای یک فراخوانی موفق: seed، متن کامل ورودی، جواب خام مدل، تعداد تلاش‌ها و زمان. Recorder همین را در بخش calls لاگ می‌نویسد. به همین خاطر هر عدد گزارش را می‌شود تا متن دقیق ورودی مدل ردیابی کرد." },
  { id: "output", name: "StructuredOutput", stereo: "«Pydantic BaseModel»", file: "llm/schemas.py", tone: "services", x: 640, y: 610, w: 250, h: 84,
    members: ["extra = forbid", "response_schema()  «classmethod»"],
    role: "پایهٔ مشترک خروجی‌ها: فیلد اضافه ممنوع است و فاصله‌های اضافهٔ متن حذف می‌شوند. response_schema() یک JSON Schema فشرده می‌سازد که همراه درخواست به سرور فرستاده می‌شود.",
    python: "Pydantic BaseModel کلاسی است که فیلدهایش با نوع تعریف می‌شوند و موقع ساختن شیء، نوع‌ها و قیدها خودکار چک می‌شوند. اگر چیزی غلط باشد، ValidationError می‌دهد." },
  { id: "chatout", name: "ChatOutput", stereo: "phase 1", file: "llm/schemas.py", tone: "services", x: 620, y: 750, w: 195, h: 110,
    members: ["chat_message: ≤ 25 words", "claimed_contribution: 0..20", "✓ number is in the message"],
    role: "فاز ۱. ‎Field(ge=0, le=20)‎ بازه را تعیین می‌کند، ‎@field_validator‎ سقف ۲۵ کلمه را چک می‌کند و ‎@model_validator‎ چک می‌کند عدد ادعایی واقعاً در متن پیام آمده باشد (رقمی یا حروفی، مثل 20 یا twenty).",
    python: "دکوراتور (Decorator) یعنی خطی که با @ بالای یک تابع می‌آید و آن تابع را «ثبت» یا «تزیین» می‌کند. این‌جا Pydantic خودش تابع را موقع اعتبارسنجی صدا می‌زند. اگر ValueError بدهد، کل جواب نامعتبر است و retry شروع می‌شود." },
  { id: "depositout", name: "DepositOutput", stereo: "phase 2", file: "llm/schemas.py", tone: "services", x: 830, y: 750, w: 195, h: 110,
    members: ["reasoning: 1 line, ≤ 300", "contribution: 0..20"],
    role: "فاز ۲: reasoning یک خط و حداکثر ۳۰۰ کاراکتر، contribution بین ۰ و ۲۰." },
  { id: "server", name: "LLM server", stereo: "outside the code", file: "Ollama · AvalAI", tone: "ext", x: 930, y: 610, w: 200, h: 84,
    members: ["OpenAI Chat Completions API", "temperature 0.8 · top_p 0.95"],
    role: "Ollama (محلی، روی کارت گرافیک) یا AvalAI (API از راه اینترنت). هر دو پروتکل OpenAI Chat Completions را دارند، پس یک کلاینت برای هر دو کافی است و تفاوت‌ها فقط در تنظیمات است." },
];

type Kind = "inherit" | "realize" | "has" | "uses" | "calls" | "returns" | "creates";
type Edge = { from: string; to: string; kind: Kind; pts: [number, number][]; label?: string; lx?: number; ly?: number; anchor?: "start" | "middle" | "end"; hidden?: boolean };

const E: Edge[] = [
  { from: "llmplayer", to: "player", kind: "inherit", pts: [[135, 432], [135, 406], [360, 406], [360, 380]] },
  { from: "fixedbot", to: "player", kind: "inherit", pts: [[360, 432], [360, 380]] },
  { from: "replaybot", to: "player", kind: "inherit", pts: [[585, 432], [585, 406], [360, 406], [360, 380]] },
  { from: "game", to: "player", kind: "has", pts: [[495, 176], [495, 262]], label: "players × 4", lx: 503, ly: 224, anchor: "start" },
  { from: "game", to: "rules", kind: "uses", pts: [[690, 176], [690, 216], [945, 216], [945, 258]], label: "rules", lx: 820, ly: 211 },
  { from: "game", to: "recorder", kind: "calls", pts: [[720, 114], [860, 114]], label: "observer(…)", lx: 790, ly: 107 },
  { from: "runner", to: "game", kind: "creates", pts: [[310, 114], [450, 114]], label: "builds · play()", lx: 380, ly: 107 },
  { from: "player", to: "turn", kind: "returns", pts: [[510, 312], [535, 312]] },
  { from: "turn", to: "chatmove", kind: "uses", pts: [[695, 330], [745, 330], [745, 500], [760, 500]], label: "move", lx: 720, ly: 325 },
  { from: "history", to: "round", kind: "has", pts: [[935, 398], [955, 398]] },
  { from: "round", to: "chatmove", kind: "has", pts: [[1000, 440], [1000, 449], [848, 449], [848, 458]] },
  { from: "round", to: "depositmove", kind: "has", pts: [[1043, 440], [1043, 458]] },
  { from: "llmplayer", to: "prompts", kind: "has", pts: [[100, 531], [100, 610]], label: "_prompts", lx: 108, ly: 572, anchor: "start" },
  { from: "llmplayer", to: "protocol", kind: "has", pts: [[205, 531], [205, 558], [400, 558], [400, 610]], label: "_llm", lx: 300, ly: 551 },
  { from: "client", to: "protocol", kind: "realize", pts: [[445, 750], [445, 694]], label: "satisfies", lx: 453, ly: 724, anchor: "start" },
  { from: "chatout", to: "output", kind: "inherit", pts: [[717, 750], [717, 694]] },
  { from: "depositout", to: "output", kind: "inherit", pts: [[927, 750], [927, 722], [830, 722], [830, 694]] },
  { from: "client", to: "output", kind: "uses", pts: [[570, 812], [600, 812], [600, 650], [640, 650]] },
  { from: "client", to: "server", kind: "calls", pts: [[445, 874], [445, 888], [1060, 888], [1060, 694]], label: "HTTP POST + JSON schema + seed", lx: 760, ly: 882 },
  { from: "client", to: "trace", kind: "returns", pts: [[320, 815], [240, 815]], label: "makes", lx: 280, ly: 808 },
  // drawn only while one of their ends is selected
  { from: "runner", to: "recorder", kind: "creates", hidden: true, pts: [[175, 52], [175, 34], [995, 34], [995, 52]], label: "creates", lx: 585, ly: 29 },
  { from: "runner", to: "player", kind: "creates", hidden: true, pts: [[120, 176], [120, 321], [250, 321]], label: "creates × 4", lx: 128, ly: 300, anchor: "start" },
  { from: "runner", to: "prompts", kind: "creates", hidden: true, pts: [[40, 150], [20, 150], [20, 668], [30, 668]] },
  { from: "runner", to: "client", kind: "creates", hidden: true, pts: [[40, 162], [15, 162], [15, 896], [300, 896], [300, 835], [320, 835]], label: "creates", lx: 160, ly: 891 },
  { from: "client", to: "recorder", kind: "calls", hidden: true, pts: [[570, 760], [604, 760]], label: "on_failure → RunRecorder", lx: 607, ly: 764, anchor: "start" },
];

/** Relations that are not drawn as a line but still light up (to keep the drawing readable). */
const EXTRA: [string, string][] = [["turn", "trace"], ["game", "history"], ["prompts", "history"], ["player", "history"]];

const byId = Object.fromEntries(C.map((c) => [c.id, c]));

const PANELS: { label: string; en: string; tone: Tone; x: number; y: number; w: number; h: number }[] = [
  { label: "موتور", en: "engine/", tone: "engine", x: 10, y: 10, w: 1140, h: 192 },
  { label: "عامل‌ها", en: "agents/", tone: "agents", x: 10, y: 232, w: 700, h: 318 },
  { label: "دنیای بازی", en: "game/", tone: "domain", x: 730, y: 232, w: 420, h: 318 },
  { label: "سرویس‌ها", en: "prompts.py · llm/", tone: "services", x: 10, y: 572, w: 1140, h: 332 },
];

const KIND_FA: Record<Kind, string> = {
  inherit: "ارث می‌برد از",
  realize: "پروتکل را برآورده می‌کند",
  has: "در خودش نگه می‌دارد",
  uses: "استفاده می‌کند از",
  calls: "صدا می‌زند",
  returns: "برمی‌گرداند / می‌سازد",
  creates: "می‌سازد",
};

export function ClassMap() {
  const uid = useId().replace(/:/g, "");
  const [hover, setHover] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const active = hover ?? picked;
  const pick = (k: string) => setPicked((p) => (p === k ? null : k));

  const touching = active ? E.filter((e) => e.from === active || e.to === active) : [];
  const related = new Set<string>([
    ...touching.flatMap((e) => [e.from, e.to]),
    ...EXTRA.filter(([a, b]) => a === active || b === active).flat(),
  ]);
  const state = (id: string) => (!active ? "" : id === active ? "is-active" : related.has(id) ? "is-related" : "is-dim");

  const markerFor = (e: Edge, st: string) => {
    if (e.kind === "inherit" || e.kind === "realize") return { end: `url(#${uid}-tri-${st})` };
    if (e.kind === "has") return { start: `url(#${uid}-dia-${st})`, end: `url(#${uid}-arrow-${st})` };
    return { end: `url(#${uid}-arrow-${st})` };
  };

  const cls = active ? byId[active] : null;
  return (
    <Figure
      title="نمودار کلاس‌ها: چه کسی چه کسی را می‌شناسد"
      subtitle="هر جعبه یک کلاس واقعی است با مهم‌ترین فیلدها و متدهایش. روی یک کلاس برو یا کلیک کن: رابطه‌هایش روشن می‌شود و پایین نمودار توضیح می‌دهد چه می‌کند و کدام ویژگی پایتون در آن به کار رفته. روی ExperimentRunner بروی، فلش‌های «می‌سازد» هم پیدا می‌شوند."
      legend={
        <>
          <LegendLine kind="inherit" label="ارث‌بری (Inheritance)" />
          <LegendLine kind="realize" label="برآوردن پروتکل (Protocol)" />
          <LegendLine kind="has" label="ترکیب: در فیلدش نگه می‌دارد (Composition)" />
          <LegendLine kind="calls" label="صدا می‌زند / استفاده می‌کند" />
          <LegendLine kind="creates" label="می‌سازد" />
          <span className="dg-italic-key text-[12.5px]">متد کج = انتزاعی (abstract)</span>
        </>
      }
      panel={<ClassPanel cls={cls} touching={touching} pinned={!!picked && !hover} />}
    >
      <svg viewBox="0 0 1160 915" className="dg-svg block h-auto w-full" role="img" aria-label="Class diagram of the core">
        <Markers id={uid} />
        {PANELS.map((p) => (
          <g key={p.en} style={toneStyle(p.tone)}>
            <rect x={p.x} y={p.y} width={p.w} height={p.h} rx={14} className="dg-band-bg" />
            <text x={p.x + p.w - 14} y={p.y + 22} className="dg-fa dg-panel-label" textAnchor="start" direction="rtl">{p.label}</text>
            <text x={p.x + p.w - 14 - p.label.length * 8.6 - 10} y={p.y + 22} className="dg-mono dg-panel-en" textAnchor="end">{p.en}</text>
          </g>
        ))}

        {E.map((e, i) => {
          const on = active && (e.from === active || e.to === active);
          if (e.hidden && !on) return null;
          const st = !active ? "base" : on ? (e.from === active ? "out" : "in") : "mute";
          const m = markerFor(e, st === "mute" ? "base" : st);
          const dashed = e.kind === "realize" || e.kind === "creates" || e.kind === "returns";
          return (
            <g key={i} className={on ? "dg-on-top" : undefined}>
              <path d={polyline(e.pts)} className={`dg-edge dg-edge-${st} ${e.kind === "creates" ? "dg-edge-creates" : ""}`} strokeDasharray={dashed ? "6 5" : undefined} markerEnd={m.end} markerStart={m.start} />
              {e.label && (
                <text x={e.lx} y={e.ly} className={`dg-mono dg-edge-label ${on ? "is-on" : ""}`} textAnchor={e.anchor ?? "middle"}>{e.label}</text>
              )}
            </g>
          );
        })}

        {C.map((c) => (
          <g key={c.id} transform={`translate(${c.x},${c.y})`} style={toneStyle(c.tone)} className={`dg-card dg-class ${state(c.id)} ${picked === c.id ? "is-picked" : ""}`} aria-label={`${c.name} (${c.file})`} {...selectable(c.id, setHover, pick)}>
            <rect width={c.w} height={c.h} rx={9} className="dg-card-bg" />
            <rect width={c.w} height={4} rx={2} className="dg-card-bar" />
            <text x={c.w / 2} y={19} className="dg-mono dg-stereo" textAnchor="middle">{c.stereo}</text>
            <text x={c.w / 2} y={37} className={`dg-mono dg-class-name ${c.abstract ? "is-abstract" : ""}`} textAnchor="middle">{c.name}</text>
            <line x1={0} x2={c.w} y1={45} y2={45} className="dg-class-rule" />
            {[...c.members, ...(c.abstract ?? [])].map((m, j) => (
              <text key={m} x={10} y={60 + j * 15} className={`dg-mono dg-member ${j >= c.members.length ? "is-abstract" : ""}`}>{m}</text>
            ))}
          </g>
        ))}
      </svg>
    </Figure>
  );
}

function ClassPanel({ cls, touching, pinned }: { cls: Cls | null; touching: Edge[]; pinned: boolean }) {
  if (!cls)
    return (
      <div className="text-[14px] leading-7 text-muted">
        <p className="m-0">
          <b className="text-ink">سه چیز را در این نمودار ببین:</b> (۱) موتور (PublicGoodsGame) فقط به <b className="text-ink">Player</b> وصل است، نه به LLMPlayer یا ربات‌ها. (۲) LLMPlayer هم فقط به <b className="text-ink">StructuredLLM</b> وصل است، نه مستقیم به کلاینت. (۳) همهٔ اشیا را فقط <b className="text-ink">ExperimentRunner</b> می‌سازد. این سه ویژگی با هم یعنی وارونگی وابستگی (Dependency Inversion): کلاس‌های سطح بالا به «رابط» تکیه می‌کنند، نه به پیاده‌سازی.
        </p>
      </div>
    );
  const rel = touching.map((e) => (e.from === cls.id ? `${KIND_FA[e.kind]} ${byId[e.to].name}` : `${byId[e.from].name}: ${KIND_FA[e.kind]} این کلاس`));
  return (
    <div className="grid gap-2.5 text-[14px] leading-7" style={toneStyle(cls.tone)}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="dg-panel-title font-mono text-[15px] font-bold" dir="ltr">{cls.name}</span>
        <code className="dg-chip rounded-md px-1.5 py-0.5 font-mono text-[12px]" dir="ltr">src/masd/{cls.file}</code>
        {pinned && <span className="text-[12px] text-faint">(انتخاب‌شده؛ دوباره کلیک کن تا آزاد شود)</span>}
      </div>
      <p className="m-0 text-ink">{cls.role}</p>
      {cls.python && (
        <p className="dg-python m-0 rounded-lg px-3 py-2 text-[13.5px]">
          <b>نکتهٔ پایتون: </b>
          {cls.python}
        </p>
      )}
      {rel.length > 0 && (
        <ul className="m-0 grid gap-0.5 ps-5 text-[13px] text-muted">
          {rel.map((r) => (
            <li key={r} className="m-0">{r}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
