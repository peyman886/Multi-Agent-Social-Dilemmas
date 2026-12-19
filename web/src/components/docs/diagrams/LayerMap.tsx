"use client";

import { useId, useState } from "react";

import { Chips, Figure, LegendLine, Markers, Swatch, type Box, type Tone, anchor, polyline, selectable, toneStyle } from "./shared";

/**
 * Layers of the core (station 1: playing the games) and the import graph between its modules.
 * The edges are the real `from masd... import` lines of src/masd; every one points down or sideways.
 */

const W = 1010;
const ROW_Y = (i: number) => 24 + i * 96;
const ROW_H = 76;

const LAYERS: { fa: string; en: string; note: string; tone: Tone }[] = [
  { fa: "ورودی", en: "Entry point", note: "دستوری که تایپ می‌کنی", tone: "entry" },
  { fa: "سرهم‌بندی", en: "Composition root", note: "همه را می‌سازد و وصل می‌کند", tone: "wire" },
  { fa: "هماهنگی", en: "Orchestration", note: "ترتیب فازها و ثبت لاگ", tone: "engine" },
  { fa: "عامل‌ها", en: "Agents", note: "بازیکن‌ها: LLM یا ربات", tone: "agents" },
  { fa: "سرویس‌ها", en: "Services", note: "ساخت پرامپت، حرف با مدل", tone: "services" },
  { fa: "پایه", en: "Foundation", note: "بدون هیچ وابستگی داخلی", tone: "domain" },
];

type Node = {
  id: string;
  file: string;
  classes: string;
  fa: string;
  row: number;
  x: number;
  w: number;
  kind: "core" | "ext" | "side";
  tone: Tone;
  role: string;
  python?: string;
  /** Only for the side lane, which is not one of the layer rows. */
  y?: number;
  h?: number;
};

const core = (id: string, file: string, classes: string, fa: string, row: number, x: number, w: number, role: string, python?: string): Node => ({
  id, file, classes, fa, row, x, w, kind: "core", tone: LAYERS[row].tone, role, python,
});

const NODES: Node[] = [
  core("cli", "cli.py", "Typer app", "دستورهای masd", 0, 360, 200,
    "دستورهای run، run-all، analyze، report و export-web را تعریف می‌کند. خودش منطقی ندارد: ورودی را می‌گیرد و کار را به ExperimentRunner (یا به تحلیل و گزارش) می‌سپارد.",
    "دکوراتور ‎@app.command()‎ یک تابع معمولی را به یک دستور خط فرمان تبدیل می‌کند (کتابخانهٔ Typer)."),
  core("experiment", "engine/experiment.py", "ExperimentRunner", "ریشهٔ ترکیب", 1, 330, 260,
    "تنها جایی که همهٔ قطعه‌ها ساخته و به هم وصل می‌شوند: تنظیمات را می‌خواند، PromptBuilder، کلاینت مدل، ۴ بازیکن و RunRecorder را می‌سازد، PublicGoodsGame را اجرا می‌کند و در پایان چک می‌کند تعداد فراخوانی‌ها دقیقاً همان عدد مورد انتظار باشد (مثلاً ۸۰ برای S1).",
    "به این الگو Composition Root می‌گویند: ساختن اشیا یک‌جا متمرکز است، پس بقیهٔ کلاس‌ها لازم نیست بدانند وابستگی‌هایشان از کجا می‌آید."),
  core("game", "engine/game.py", "PublicGoodsGame", "حلقهٔ بازی (LangGraph)", 2, 205, 230,
    "حلقهٔ بازی به شکل گراف LangGraph: chat_phase → deposit_phase → settle و یک یال شرطی برای دور بعد. فقط «ترتیب» را می‌داند؛ نمی‌داند بازیکن LLM است یا ربات و لاگ کجا نوشته می‌شود.",
    "متدهای با _ (مثل ‎_settle‎) خصوصی‌اند: قرارداد پایتون برای «از بیرون صدا نزن»."),
  core("recorder", "engine/recorder.py", "RunRecorder", "نوشتن لاگ JSON", 2, 485, 230,
    "هر دور را به یک ردیف لاگ تبدیل می‌کند (با hypocrisy = ادعا − واریز)، تلاش‌های ناموفق را جدا در debug/ می‌نویسد و در پایان فایل JSON را یک‌جا و اتمی ذخیره می‌کند تا اجرای نیمه‌کاره هیچ‌وقت شبیه اجرای کامل نشود."),
  core("base", "agents/base.py", "Player · Turn", "رابط بازیکن", 3, 175, 170,
    "کلاس انتزاعی Player با دو متد speak و contribute. موتور فقط به همین رابط وابسته است، پس LLM و ربات برایش فرقی ندارند (وارونگی وابستگی، DIP).",
    "Player از ABC ارث می‌برد و متدهایش ‎@abstractmethod‎ دارند: از خود Player نمی‌شود شیء ساخت و هر زیرکلاس مجبور است این دو متد را بنویسد."),
  core("llm_player", "agents/llm_player.py", "LLMPlayer", "بازیکن با پرسونا", 3, 365, 170,
    "بازیکنی که پرسونا دارد. برای هر فاز پرامپت را از PromptBuilder می‌گیرد، seed فراخوانی را می‌سازد و از کلاینت یک جواب معتبر می‌خواهد.",
    "‎class LLMPlayer(Player)‎ یعنی ارث‌بری؛ ‎super().__init__(...)‎ سازندهٔ کلاس پدر را صدا می‌زند."),
  core("bots", "agents/bots.py", "Fixed…Bot · ReplayBot", "ربات‌های قانون‌محور", 3, 555, 175,
    "همیشه‌خائن (۰)، همیشه‌همکار (۲۰) و بازپخش عقلانیِ S1 برای کنترل C2. هیچ فراخوانی مدلی ندارند و جزو ۶۶۰ فراخوانی نیستند."),
  core("schemas", "llm/schemas.py", "ChatOutput · DepositOutput", "قرارداد خروجی", 4, 175, 170,
    "شکل خروجی دو فاز با Pydantic: نوع و بازهٔ ۰ تا ۲۰ در JSON Schema که به سرور می‌رود، و قانون‌های نرم (حداکثر ۲۵ کلمه، عدد ادعایی در متن پیام، استدلال یک‌خطی) در validatorها.",
    "‎@field_validator‎ و ‎@model_validator‎ دکوراتورهای Pydantic‌اند: تابعی را ثبت می‌کنند که هنگام ساختن شیء خودکار اجرا می‌شود و اگر خطا بدهد، شیء ساخته نمی‌شود."),
  core("prompts", "prompts.py", "PromptBuilder", "ساخت متن پرامپت", 4, 365, 170,
    "متن پرامپت را از قالب‌های Jinja2 در پوشهٔ prompts/ می‌سازد: پیام سیستمی (قوانین بی‌طرف + پرسونا) و پیام کاربر (سرصفحهٔ دور، جدول گفت/داد، چت ۳ دور آخر). اثر انگشت همهٔ فایل‌های پرامپت را هم حساب می‌کند."),
  core("client", "llm/client.py", "StructuredChatClient", "فراخوانی مدل + retry", 4, 555, 175,
    "تنها جایی که با سرور مدل حرف می‌زند (پروتکل OpenAI، برای Ollama و AvalAI یکسان). درخواست را با JSON Schema می‌فرستد، جواب را با Pydantic چک می‌کند و حداکثر ۳ بار دوباره تلاش می‌کند. پروتکل StructuredLLM و تابع derive_seed هم این‌جاست.",
    "‎@dataclass‎ سازنده (__init__) را خودکار از روی فیلدها می‌سازد؛ ‎@classmethod from_profile‎ یک «سازندهٔ دوم» است که از روی پروفایل، شیء می‌سازد."),
  core("rules", "game/rules.py", "PublicGoodsRules", "فرمول سود", 5, 175, 128,
    "فرمول بازی: π = (20 − c) + 0.4 × Σc. هیچ وابستگی‌ای ندارد، پس ساده‌ترین بخش برای تست است.",
    "‎@dataclass(frozen=True)‎: شیء بعد از ساخته شدن قابل تغییر نیست. ‎@property‎ یک متد را مثل یک فیلد قابل‌خواندن می‌کند."),
  core("records", "game/records.py", "GameHistory · …", "رکوردهای بازی", 5, 315, 128,
    "رکوردهای تغییرناپذیر از اتفاقات بازی: ChatMove، DepositMove، RoundResult و GameHistory. ‎with_round‎ یک تاریخچهٔ جدید برمی‌گرداند و تاریخچهٔ قبلی را دست نمی‌زند.",
    "تغییرناپذیری (Immutability) یعنی هیچ‌کس نمی‌تواند تاریخچه را پنهانی عوض کند؛ هم‌زمانی فاز چت هم به همین تکیه دارد."),
  core("config", "config.py", "ExperimentConfig …", "نمای تایپ‌دار YAML", 5, 455, 128,
    "فایل‌های configs/*.yaml را به اشیای Pydantic تبدیل می‌کند. مثلاً اگر دما خارج از بازهٔ ۰٫۷ تا ۱٫۰ باشد یا دو اجرا seed یکسان داشته باشند، همان لحظهٔ خواندن خطا می‌دهد."),
  core("settings", "settings.py", "Settings", "مسیرها، آدرس‌ها، کلید", 5, 595, 128,
    "مسیر پوشه‌ها، آدرس سرورها و کلید API را از متغیرهای محیطی و .env می‌خواند. عمداً جدا از config است: تنظیمات ماشین با تنظیمات آزمایش فرق دارد.",
    "‎@lru_cache‎ روی get_settings باعث می‌شود Settings فقط یک بار ساخته شود و بعد همان شیء برگردد."),
  // the outside world
  { id: "user", file: "uv run masd run-all", classes: "terminal", fa: "تو، در ترمینال", row: 0, x: 778, w: 210, kind: "ext", tone: "ext",
    role: "اجرای کل آزمایش با یک دستور. برای هر سناریو و هر اجرا یک فایل لاگ ساخته می‌شود و اگر لاگی از قبل باشد، رد می‌شود." },
  { id: "logs", file: "logs/<profile>/*.json", classes: "S1_run1.json …", fa: "خروجی ایستگاه ۱", row: 2, x: 778, w: 210, kind: "ext", tone: "ext",
    role: "لاگ‌های خام بازی. تنها پل بین هسته و بقیهٔ پروژه: تحلیل، گزارش و وب فقط این فایل‌ها را می‌خوانند. تلاش‌های ناموفق جدا در debug/ هستند." },
  { id: "promptfiles", file: "prompts/*.j2 · personas/", classes: "text, not code", fa: "متن پرامپت‌ها", row: 3, x: 778, w: 210, kind: "ext", tone: "ext",
    role: "متن قوانین، سرصفحهٔ دور، دستور هر فاز و چهار پرسونا. هیچ متنی در کد پایتون نیست؛ اثر انگشت این پوشه در هر لاگ ثبت می‌شود." },
  { id: "server", file: "LLM server", classes: "Ollama · AvalAI (OpenAI API)", fa: "مدل زبانی", row: 4, x: 778, w: 210, kind: "ext", tone: "ext",
    role: "سرور مدل: Ollama روی کارت گرافیک خودت یا AvalAI از راه اینترنت. هر دو پروتکل OpenAI را دارند، پس یک کلاینت برای هر دو کافی است." },
  { id: "configfiles", file: "configs/*.yaml · .env", classes: "experiment, scenarios", fa: "تنظیمات", row: 5, x: 778, w: 210, kind: "ext", tone: "ext",
    role: "experiment.yaml (مدل، دما، seedها، retry)، scenarios.yaml (چیدمان ۴ صندلی هر سناریو) و .env (کلید API که هرگز commit نمی‌شود)." },
];

/** Side lane: stations 2–4, laid out right-to-left like the Persian reading direction. */
const SIDE_Y = 616;
const SIDE: Node[] = [
  { id: "analysis", file: "analysis/", classes: "metrics · coding · figures", fa: "ایستگاه ۲: تحلیل", row: -1, x: 770, w: 200, y: SIDE_Y + 34, h: 68, kind: "side", tone: "side",
    role: "dataset.py لاگ‌ها را به جدول pandas تبدیل می‌کند؛ metrics.py شاخص‌ها را حساب می‌کند (Δ، نفاق، دور تشخیص خائن، تنوع اجراها)؛ coding.py متن استدلال‌ها را با regex برچسب می‌زند؛ figures.py نمودار می‌کشد و pipeline.py همه را در یک فایل می‌ریزد. از هسته فقط settings را import می‌کند." },
  { id: "json", file: "analysis.json", classes: "results/<profile>/", fa: "منبع واحد اعداد", row: -1, x: 590, w: 150, y: SIDE_Y + 44, h: 48, kind: "side", tone: "side",
    role: "همهٔ اعداد یک بار حساب می‌شوند و این‌جا می‌روند. گزارش و داشبورد هر دو فقط از همین فایل می‌خوانند، پس هیچ‌وقت دو عدد متفاوت نشان نمی‌دهند (Single Source of Truth)." },
  { id: "report", file: "report/", classes: "Jinja2 → HTML → PDF", fa: "ایستگاه ۳: گزارش", row: -1, x: 395, w: 170, y: SIDE_Y + 26, h: 40, kind: "side", tone: "side",
    role: "report/build.py قالب‌های HTML فارسی را با اعداد analysis.json پر می‌کند و Edge بدون پنجره آن را به PDF تبدیل می‌کند. اعداد داخل متن گزارش هم از داده می‌آیند، نه تایپ دستی." },
  { id: "web", file: "web/", classes: "Next.js dashboard + docs", fa: "ایستگاه ۴: وب", row: -1, x: 395, w: 170, y: SIDE_Y + 74, h: 40, kind: "side", tone: "side",
    role: "export-web لاگ‌ها و analysis.json را در web/public/data کپی می‌کند. سایت استاتیک است: بازپخش بازی‌ها، نتایج هر مدل و همین مستندات." },
];

/** `from masd.X import ...` in src/masd (checked with grep), plus the I/O of the core. */
const IMPORTS: [string, string][] = [
  ["cli", "experiment"], ["cli", "config"], ["cli", "settings"],
  ["experiment", "game"], ["experiment", "recorder"], ["experiment", "base"], ["experiment", "llm_player"], ["experiment", "bots"],
  ["experiment", "prompts"], ["experiment", "client"], ["experiment", "rules"], ["experiment", "records"], ["experiment", "config"], ["experiment", "settings"],
  ["game", "base"], ["game", "records"], ["game", "rules"],
  ["recorder", "base"], ["recorder", "records"], ["recorder", "rules"], ["recorder", "client"],
  ["llm_player", "base"], ["llm_player", "records"], ["llm_player", "client"], ["llm_player", "schemas"], ["llm_player", "prompts"],
  ["bots", "base"], ["bots", "records"],
  ["base", "records"], ["base", "client"],
  ["prompts", "records"], ["prompts", "rules"], ["prompts", "client"], ["prompts", "schemas"],
  ["client", "config"], ["client", "schemas"], ["client", "settings"],
];
const IO: { from: string; to: string; label: string }[] = [
  { from: "user", to: "cli", label: "runs" },
  { from: "recorder", to: "logs", label: "writes" },
  { from: "prompts", to: "promptfiles", label: "reads" },
  { from: "client", to: "server", label: "HTTP" },
  { from: "settings", to: "configfiles", label: "reads" },
  { from: "config", to: "configfiles", label: "" },
];

const ALL = [...NODES, ...SIDE];
const byId = Object.fromEntries(ALL.map((n) => [n.id, n]));
const boxOf = (n: Node): Box => ({ x: n.x, y: n.y ?? ROW_Y(n.row), w: n.w, h: n.h ?? ROW_H });

/** Spread several edges over one side of a box so they do not start from the same pixel. */
function importPaths() {
  const outs: Record<string, string[]> = {};
  const ins: Record<string, string[]> = {};
  for (const [a, b] of IMPORTS) {
    (outs[a] ??= []).push(b);
    (ins[b] ??= []).push(a);
  }
  const cx = (id: string) => byId[id].x + byId[id].w / 2;
  const slot = (list: string[], id: string) => {
    const sorted = [...list].sort((p, q) => cx(p) - cx(q));
    return (sorted.indexOf(id) + 1) / (sorted.length + 1);
  };
  return IMPORTS.map(([a, b]) => {
    const A = boxOf(byId[a]);
    const B = boxOf(byId[b]);
    let d: string;
    if (byId[a].row === byId[b].row) {
      const [sx, sy] = anchor(A, "bottom", a < b ? 0.8 : 0.7);
      const [tx, ty] = anchor(B, "bottom", A.x < B.x ? 0.3 : 0.7);
      const dip = 13 + Math.abs(tx - sx) / 30;
      d = `M${sx},${sy} C${sx},${sy + dip} ${tx},${ty + dip} ${tx},${ty + 1}`;
    } else {
      const [sx, sy] = anchor(A, "bottom", slot(outs[a], b));
      const [tx, ty] = anchor(B, "top", slot(ins[b], a));
      const mid = (sy + ty) / 2;
      d = `M${sx},${sy} C${sx},${mid} ${tx},${mid} ${tx},${ty - 1}`;
    }
    return { key: `${a}>${b}`, from: a, to: b, d };
  });
}
const PATHS = importPaths();

export function LayerMap() {
  const uid = useId().replace(/:/g, "");
  const [hover, setHover] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const active = hover ?? picked;
  const paths = PATHS;

  const deps = active ? IMPORTS.filter(([a]) => a === active).map(([, b]) => b) : [];
  const users = active ? IMPORTS.filter(([, b]) => b === active).map(([a]) => a) : [];
  const ioLinks = active ? IO.filter((e) => e.from === active || e.to === active).map((e) => (e.from === active ? e.to : e.from)) : [];
  const related = new Set([...deps, ...users, ...ioLinks]);
  const sideActive = active ? byId[active].kind === "side" || active === "logs" : false;

  const stateOf = (id: string) => {
    if (!active) return "";
    if (id === active) return "is-active";
    if (related.has(id)) return "is-related";
    if (sideActive && (byId[id].kind === "side" || id === "logs")) return "is-related";
    return "is-dim";
  };
  const pick = (k: string) => setPicked((p) => (p === k ? null : k));
  const node = active ? byId[active] : null;

  const H = SIDE_Y + 138;
  return (
    <Figure
      title="نقشهٔ لایه‌ها و وابستگی‌های هسته (ایستگاه ۱: اجرای بازی)"
      subtitle="هر کارت یک فایل پایتون است و هر خط یک import واقعی. موس را روی یک کارت ببر یا کلیک کن تا ببینی به چه چیزی وابسته است و چه کسی از آن استفاده می‌کند."
      legend={
        <>
          {LAYERS.map((l) => (
            <Swatch key={l.en} tone={l.tone} label={l.fa} />
          ))}
          <Swatch tone="ext" label="دنیای بیرون" />
          <span className="mx-1 h-4 w-px bg-border" />
          <LegendLine kind="out" label="وابسته است به (import می‌کند)" />
          <LegendLine kind="in" label="استفاده می‌شود توسط" />
          <LegendLine kind="io" label="خواندن / نوشتن فایل، HTTP" />
        </>
      }
      panel={<LayerPanel node={node} deps={deps} users={users} pinned={!!picked && !hover} />}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="dg-svg block h-auto w-full" role="img" aria-label="Layer map of the core modules and their imports">
        <Markers id={uid} />

        {/* layer bands */}
        {LAYERS.map((l, i) => (
          <g key={l.en} style={toneStyle(l.tone)} className={`dg-band ${active && node?.kind === "core" && node.row === i ? "is-on" : ""}`}>
            <rect x={8} y={ROW_Y(i) - 9} width={742} height={ROW_H + 18} rx={14} className="dg-band-bg" />
            <text x={150} y={ROW_Y(i) + 26} className="dg-fa dg-band-title" textAnchor="start" direction="rtl">{l.fa}</text>
            <text x={150} y={ROW_Y(i) + 45} className="dg-mono dg-band-en" textAnchor="end">{l.en}</text>
            <text x={150} y={ROW_Y(i) + 63} className="dg-fa dg-band-note" textAnchor="start" direction="rtl">{l.note}</text>
          </g>
        ))}
        <text x={883} y={14} className="dg-fa dg-col-title" textAnchor="middle" direction="rtl">دنیای بیرون</text>

        {/* import edges: faint by default, highlighted for the active module */}
        <g>
          {paths.map((p) => {
            const st = !active ? "base" : p.from === active ? "out" : p.to === active ? "in" : "mute";
            return <path key={p.key} d={p.d} className={`dg-edge dg-edge-${st}`} markerEnd={st === "mute" ? undefined : `url(#${uid}-arrow-${st})`} />;
          })}
          {/* re-draw the highlighted ones on top */}
          {active &&
            paths
              .filter((p) => p.from === active || p.to === active)
              .map((p) => {
                const st = p.from === active ? "out" : "in";
                return <path key={`top-${p.key}`} d={p.d} className={`dg-edge dg-edge-${st}`} markerEnd={`url(#${uid}-arrow-${st})`} />;
              })}
        </g>

        {/* I/O with the outside world */}
        {IO.map((e) => {
          const A = boxOf(byId[e.from]);
          const B = boxOf(byId[e.to]);
          let pts: [number, number][];
          if (e.from === "user") pts = [anchor(A, "left"), anchor(B, "right")];
          else if (e.from === "prompts") pts = [anchor(A, "top", 0.82), [A.x + A.w * 0.82, ROW_Y(4) - 12], [762, ROW_Y(4) - 12], [762, ROW_Y(3) + ROW_H / 2], anchor(B, "left")];
          else if (e.from === "config") pts = [anchor(A, "bottom", 0.75), [A.x + A.w * 0.75, A.y + A.h + 10], [762, A.y + A.h + 10], [762, B.y + B.h * 0.72], [B.x, B.y + B.h * 0.72]];
          else pts = [anchor(A, "right"), anchor(B, "left")];
          const on = active && (e.from === active || e.to === active);
          return (
            <g key={e.label + e.from}>
              <path d={polyline(pts)} className={`dg-edge dg-edge-io ${on ? "is-on" : ""}`} markerEnd={`url(#${uid}-arrow-io)`} />
              {e.label && (
                <text x={(pts[pts.length - 2][0] + pts[pts.length - 1][0]) / 2} y={pts[pts.length - 1][1] - 6} className="dg-mono dg-edge-label" textAnchor="middle">{e.label}</text>
              )}
            </g>
          );
        })}

        {/* side lane: stations 2-4 */}
        <g>
          <rect x={8} y={SIDE_Y} width={994} height={128} rx={14} className="dg-lane" />
          <text x={360} y={SIDE_Y + 30} className="dg-fa dg-lane-title" textAnchor="start" direction="rtl">کنار هسته: ایستگاه‌های ۲ تا ۴</text>
          <text x={360} y={SIDE_Y + 54} className="dg-fa dg-band-note" textAnchor="start" direction="rtl">با کلاس‌های هسته هیچ import مشترکی ندارند؛</text>
          <text x={360} y={SIDE_Y + 72} className="dg-fa dg-band-note" textAnchor="start" direction="rtl">فقط فایل‌های لاگ را می‌خوانند.</text>
          <text x={360} y={SIDE_Y + 100} className="dg-mono dg-band-en" textAnchor="end">masd analyze · report · export-web</text>
          {/* logs -> analysis -> json -> report / web (right to left, like the Persian reading order) */}
          <path d={polyline([[988, ROW_Y(2) + ROW_H / 2], [998, ROW_Y(2) + ROW_H / 2], [998, SIDE_Y + 18], [870, SIDE_Y + 18], [870, SIDE_Y + 34]])} className={`dg-edge dg-edge-flow ${sideActive ? "is-on" : ""}`} markerEnd={`url(#${uid}-arrow-flow)`} />
          <text x={935} y={SIDE_Y + 13} className="dg-mono dg-edge-label" textAnchor="middle">reads logs only</text>
          <path d={polyline([[770, SIDE_Y + 68], [740, SIDE_Y + 68]])} className={`dg-edge dg-edge-flow ${sideActive ? "is-on" : ""}`} markerEnd={`url(#${uid}-arrow-flow)`} />
          <path d={polyline([[590, SIDE_Y + 60], [578, SIDE_Y + 60], [578, SIDE_Y + 46], [565, SIDE_Y + 46]])} className={`dg-edge dg-edge-flow ${sideActive ? "is-on" : ""}`} markerEnd={`url(#${uid}-arrow-flow)`} />
          <path d={polyline([[590, SIDE_Y + 76], [578, SIDE_Y + 76], [578, SIDE_Y + 94], [565, SIDE_Y + 94]])} className={`dg-edge dg-edge-flow ${sideActive ? "is-on" : ""}`} markerEnd={`url(#${uid}-arrow-flow)`} />
        </g>

        {/* cards */}
        {ALL.map((n) => {
          const b = boxOf(n);
          const small = b.h < 60;
          return (
            <g key={n.id} transform={`translate(${b.x},${b.y})`} style={toneStyle(n.tone)} className={`dg-card dg-card-${n.kind} ${stateOf(n.id)} ${picked === n.id ? "is-picked" : ""}`} aria-label={`${n.file}: ${n.fa}`} {...selectable(n.id, setHover, pick)}>
              <rect width={b.w} height={b.h} rx={10} className="dg-card-bg" />
              {!small && <rect width={b.w} height={4} rx={2} className="dg-card-bar" />}
              {small ? (
                <>
                  <text x={b.w / 2} y={17} className="dg-mono dg-card-file" textAnchor="middle">{n.file}</text>
                  <text x={b.w / 2} y={33} className="dg-fa dg-card-note" textAnchor="middle" direction="rtl">{n.fa}</text>
                </>
              ) : (
                <>
                  <text x={b.w / 2} y={24} className="dg-mono dg-card-file" textAnchor="middle">{n.file}</text>
                  <text x={b.w / 2} y={43} className="dg-mono dg-card-cls" textAnchor="middle">{n.classes}</text>
                  <text x={b.w / 2} y={b.h - 12} className="dg-fa dg-card-note" textAnchor="middle" direction="rtl">{n.fa}</text>
                </>
              )}
            </g>
          );
        })}
      </svg>
    </Figure>
  );
}

function LayerPanel({ node, deps, users, pinned }: { node: Node | null; deps: string[]; users: string[]; pinned: boolean }) {
  if (!node)
    return (
      <div className="text-[14px] leading-7 text-muted">
        <p className="m-0">
          <b className="text-ink">چطور بخوانیم:</b> لایه‌ها از بالا به پایین چیده شده‌اند و <b className="text-ink">همهٔ فلش‌ها رو به پایین یا به پهلو هستند</b>. هیچ فایلی از لایهٔ پایین‌تر چیزی از لایهٔ بالاتر import نمی‌کند. برای همین می‌شود{" "}
          <code>game/rules.py</code> را بدون مدل زبانی و LangGraph تست کرد، یا کلاینت مدل را در یک پروژهٔ دیگر دوباره به کار برد.
        </p>
      </div>
    );
  const label = (id: string) => byId[id].file;
  const tone = node.tone;
  const inLayer = node.kind === "core" ? `${LAYERS[node.row].fa} (${LAYERS[node.row].en})` : node.kind === "ext" ? "دنیای بیرون" : "کنار هسته";
  return (
    <div className="grid gap-2.5 text-[14px] leading-7" style={toneStyle(tone)}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="dg-panel-title font-mono text-[15px] font-bold" dir="ltr">{node.file}</span>
        <span className="text-muted">لایه: {inLayer}</span>
        {pinned && <span className="text-[12px] text-faint">(انتخاب‌شده؛ دوباره کلیک کن تا آزاد شود)</span>}
      </div>
      <p className="m-0 text-ink">{node.role}</p>
      {node.python && (
        <p className="dg-python m-0 rounded-lg px-3 py-2 text-[13.5px]">
          <b>نکتهٔ پایتون: </b>
          {node.python}
        </p>
      )}
      {node.kind === "core" && (
        <div className="grid gap-1.5 text-[13px] sm:grid-cols-2">
          <div>
            <span className="text-muted">وابسته است به ({deps.length}): </span>
            <Chips items={deps.map(label)} />
          </div>
          <div>
            <span className="text-muted">استفاده می‌شود توسط ({users.length}): </span>
            <Chips items={users.map(label)} />
          </div>
        </div>
      )}
    </div>
  );
}

