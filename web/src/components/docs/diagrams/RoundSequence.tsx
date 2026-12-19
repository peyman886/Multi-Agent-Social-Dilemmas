"use client";

import { useEffect, useId, useState } from "react";

import { Figure, LegendLine, Markers, type Tone, toneStyle } from "./shared";

/** Sequence diagram of one round, step by step, with the code that runs at each step. */

type Life = { id: string; name: string; file: string; tone: Tone; x: number };
const LIVES: Life[] = [
  { id: "game", name: "PublicGoodsGame", file: "engine/game.py", tone: "engine", x: 76 },
  { id: "player", name: "LLMPlayer × 4", file: "agents/llm_player.py", tone: "agents", x: 219 },
  { id: "prompts", name: "PromptBuilder", file: "prompts.py", tone: "services", x: 362 },
  { id: "client", name: "StructuredChatClient", file: "llm/client.py", tone: "services", x: 505 },
  { id: "server", name: "LLM server", file: "Ollama · AvalAI", tone: "ext", x: 648 },
  { id: "rules", name: "PublicGoodsRules", file: "game/rules.py", tone: "domain", x: 791 },
  { id: "recorder", name: "RunRecorder", file: "engine/recorder.py", tone: "engine", x: 934 },
];
const X = Object.fromEntries(LIVES.map((l) => [l.id, l.x]));

type Phase = "chat" | "deposit" | "settle";
type Step = { from: string; to: string; label: string; phase: Phase; ret?: boolean; self?: boolean; title: string; text: string; code: string };

const STEPS: Step[] = [
  { phase: "chat", from: "game", to: "player", label: "speak(round, history)", title: "شروع فاز ۱: «حرف بزن»",
    text: "گره chat_phase در LangGraph متد speak را برای هر ۴ بازیکن صدا می‌زند و به همه یک snapshot یکسان از تاریخچه می‌دهد. پس هیچ بازیکنی پیام بقیه در همین دور را نمی‌بیند؛ هم‌زمانی که تکلیف خواسته این‌طور تضمین می‌شود. اگر صندلی یک ربات باشد، قدم‌های ۲ تا ۸ اصلاً وجود ندارد و speak مستقیم یک ChatMove ثابت برمی‌گرداند.",
    code: "engine/game.py · _chat_phase" },
  { phase: "chat", from: "player", to: "prompts", label: "chat_messages(…)", title: "درخواست متن پرامپت",
    text: "LLMPlayer خودش متن نمی‌سازد و این کار را به PromptBuilder می‌سپارد. پیام سیستمی (قوانین بی‌طرف + پرسونا) یک بار در سازندهٔ بازیکن ساخته شده. پیام کاربر هر بار از قالب‌های round_header.j2 و phase1_chat.j2 ساخته می‌شود.",
    code: "prompts.py · PromptBuilder.chat_messages" },
  { phase: "chat", from: "prompts", to: "player", label: "[system, user]", ret: true, title: "دو پیام آماده",
    text: "دو پیام برمی‌گردد: system و user. پیام user شامل «دور ۵ از ۱۰…»، موجودی بازیکن، جدول گفت/داد همهٔ دورهای قبل و متن چت ۳ دور آخر است. هر فراخوانی بی‌حافظه (Stateless) است: کل وضعیت بازی هر بار از نو ساخته می‌شود و هیچ گفت‌وگوی ادامه‌داری با مدل وجود ندارد.",
    code: "prompts/round_header.j2 · prompts/phase1_chat.j2" },
  { phase: "chat", from: "player", to: "client", label: "complete(msgs, ChatOutput, seed)", title: "درخواست یک جواب معتبر",
    text: "بازیکن seed را با derive_seed از (سناریو، seed اجرا، دور، \"chat\"، شمارهٔ بازیکن) می‌سازد و complete را با طرح‌وارهٔ ChatOutput صدا می‌زند. بازیکن فقط پروتکل StructuredLLM را می‌شناسد و از OpenAI یا HTTP خبر ندارد.",
    code: "agents/llm_player.py · LLMPlayer.speak" },
  { phase: "chat", from: "client", to: "server", label: "POST + JSON schema", title: "فراخوانی مدل",
    text: "درخواست با response_format از نوع json_schema (strict) می‌رود تا سرور خروجی را به همان شکل مقید کند. همراهش temperature 0.8، top_p 0.95، max_tokens 200 و seed این تلاش هم فرستاده می‌شود.",
    code: "llm/client.py · StructuredChatClient._generate" },
  { phase: "chat", from: "server", to: "client", label: "JSON text", ret: true, title: "جواب خام مدل",
    text: "مدل یک متن JSON برمی‌گرداند، مثلاً {\"chat_message\": \"I'll put 20, let's all cooperate!\", \"claimed_contribution\": 20}. این هنوز فقط «متن» است و برنامه به آن اعتماد نکرده.",
    code: "llm/client.py · Generation" },
  { phase: "chat", from: "client", to: "client", self: true, label: "ChatOutput.model_validate_json()", title: "اعتبارسنجی و تلاش مجدد",
    text: "Pydantic متن را می‌خواند و قانون‌ها را چک می‌کند: عدد بین ۰ و ۲۰، حداکثر ۲۵ کلمه، و عدد ادعایی حتماً در متن پیام. اگر رد شد: on_failure تلاش ناموفق را در debug/ می‌نویسد، خطا به‌عنوان یک پیام جدید به مدل برمی‌گردد و قدم‌های ۵ تا ۷ تکرار می‌شوند (حداکثر ۱ + ۳ بار). در اجرای اصلی (GPT-4.1-mini) حتی یک بار هم لازم نشد.",
    code: "llm/client.py · StructuredChatClient.complete" },
  { phase: "chat", from: "client", to: "player", label: "StructuredResult(value, trace)", ret: true, title: "جواب معتبر + ردپا",
    text: "خروجی یک ChatOutput معتبر است به‌اضافهٔ CallTrace: seed، متن کامل ورودی، جواب خام، تعداد تلاش‌ها و زمان پاسخ.",
    code: "llm/client.py · StructuredResult, CallTrace" },
  { phase: "chat", from: "player", to: "game", label: "Turn(ChatMove, trace)", ret: true, title: "حرکت فاز ۱ تحویل شد",
    text: "بازیکن جواب را به زبان بازی ترجمه می‌کند: یک ChatMove (پیام + عدد ادعایی) داخل یک Turn، همراه ردپا برای لاگ. وقتی هر ۴ بازیکن جواب دادند، LangGraph به گره بعد می‌رود.",
    code: "agents/llm_player.py · LLMPlayer.speak" },
  { phase: "deposit", from: "game", to: "player", label: "contribute(round, history, chats)", title: "شروع فاز ۲: «واریز کن»",
    text: "گره deposit_phase هر ۴ پیام را یک‌جا آشکار می‌کند و contribute را برای هر بازیکن صدا می‌زند، باز هم با همان snapshot تاریخچه. هیچ بازیکنی واریز دیگری را نمی‌بیند.",
    code: "engine/game.py · _deposit_phase" },
  { phase: "deposit", from: "player", to: "client", label: "deposit_messages → complete(…, DepositOutput)", title: "همان زنجیره، با قالب دیگر",
    text: "دقیقاً همان قدم‌های ۲ تا ۸ تکرار می‌شوند، با دو فرق: پیام user این بار از phase2_deposit.j2 ساخته می‌شود و چت‌های همین دور را هم دارد، و طرح‌واره DepositOutput است (reasoning یک‌خطی + contribution). seed هم با فاز \"deposit\" ساخته می‌شود، پس با seed فاز چت فرق دارد.",
    code: "agents/llm_player.py · LLMPlayer.contribute" },
  { phase: "deposit", from: "player", to: "game", label: "Turn(DepositMove, trace)", ret: true, title: "واریز مخفی تحویل شد",
    text: "DepositMove شامل استدلال خصوصی و واریز واقعی است. استدلال در لاگ ثبت می‌شود ولی هرگز در پرامپت بازیکن دیگری قرار نمی‌گیرد.",
    code: "game/records.py · DepositMove" },
  { phase: "settle", from: "game", to: "rules", label: "payoffs([c1, c2, c3, c4])", title: "تسویه: محاسبهٔ سود",
    text: "گره settle واریزها را به PublicGoodsRules می‌دهد. مثلاً واریزهای ‎0, 20, 0, 20‎: صندوق = 1.6 × 40 = 64، سهم هر نفر 16، سودها ‎36, 16, 36, 16‎.",
    code: "game/rules.py · PublicGoodsRules.payoffs" },
  { phase: "settle", from: "rules", to: "game", label: "[π1, π2, π3, π4]", ret: true, title: "چهار سود",
    text: "قوانین هیچ چیزی جز همین فرمول نمی‌دانند: π = (20 − c) + 0.4 × Σc. اگر واریزی خارج از ۰ تا ۲۰ باشد، validate خطا می‌دهد.",
    code: "game/rules.py · PublicGoodsRules" },
  { phase: "settle", from: "game", to: "recorder", label: "observer(result, chat_turns, deposit_turns)", title: "ثبت در لاگ",
    text: "موتور RunRecorder را نمی‌شناسد؛ فقط یک تابع observer دارد که ExperimentRunner موقع ساختن بازی به آن داده. Recorder برای هر بازیکن یک ردیف می‌سازد: پیام، عدد ادعایی، واریز، استدلال، hypocrisy = ادعا − واریز، سود، موجودی کل و ردپای هر دو فراخوانی.",
    code: "engine/recorder.py · RunRecorder.on_round" },
  { phase: "settle", from: "game", to: "game", self: true, label: "history.with_round(r) · round += 1", title: "دور بعد یا پایان",
    text: "GameHistory تغییرناپذیر است و with_round یک تاریخچهٔ جدید می‌سازد. بعد یال شرطی ‎_next_step‎ تصمیم می‌گیرد: اگر round ≤ 10، برگرد به chat_phase (قدم ۱)؛ وگرنه END. در پایان ExperimentRunner فایل لاگ را با recorder.save() یک‌جا می‌نویسد و تعداد فراخوانی‌ها را با عدد مورد انتظار مقایسه می‌کند.",
    code: "engine/game.py · _settle, _next_step" },
];

const PHASE_FA: Record<Phase, string> = { chat: "فاز ۱ · گفت‌وگوی هم‌زمان", deposit: "فاز ۲ · واریز مخفی", settle: "تسویه" };
const PHASE_EN: Record<Phase, string> = { chat: "chat_phase", deposit: "deposit_phase", settle: "settle" };

/** Vertical layout: a header row per phase, one row per message (self messages are taller). */
function layout() {
  const ys: number[] = [];
  const frames: { phase: Phase; y0: number; y1: number }[] = [];
  let y = 92;
  let phase: Phase | null = null;
  STEPS.forEach((s) => {
    if (s.phase !== phase) {
      if (frames.length) frames[frames.length - 1].y1 = y - 4;
      y += 12;
      frames.push({ phase: s.phase, y0: y, y1: 0 });
      y += 36;
      phase = s.phase;
    }
    ys.push(y);
    y += s.self ? 50 : 36;
  });
  frames[frames.length - 1].y1 = y - 4;
  return { ys, frames, height: y + 16 };
}
const L = layout();

export function RoundSequence() {
  const uid = useId().replace(/:/g, "");
  const [step, setStep] = useState(0); // 0 = overview, 1..16 = a message
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      if (step >= STEPS.length) setPlaying(false);
      else setStep(step + 1);
    }, step === 0 ? 300 : 2600);
    return () => clearTimeout(t);
  }, [playing, step]);

  const go = (n: number) => {
    setPlaying(false);
    setStep(Math.max(0, Math.min(STEPS.length, n)));
  };
  const cur = step ? STEPS[step - 1] : null;
  const activeLives = cur ? new Set([cur.from, cur.to]) : null;
  const retryLoop = { y0: L.ys[4] - 24, y1: L.ys[6] + 30 };

  return (
    <Figure
      title="توالی یک دور: چه کسی، کِی، چه کسی را صدا می‌زند"
      subtitle="ستون‌ها اشیای اصلی‌اند و زمان از بالا به پایین جلو می‌رود. دکمهٔ «بعدی» را بزن (یا روی هر فلش کلیک کن) تا قدم‌به‌قدم ببینی در هر لحظه کدام کد اجرا می‌شود."
      legend={
        <>
          <LegendLine kind="calls" label="فراخوانی متد" />
          <LegendLine kind="returns" label="مقدار برگشتی" />
          <span className="inline-flex items-center gap-2">
            <span className="dg-loop-key inline-block h-3.5 w-6 rounded-[3px]" />
            حلقهٔ retry (حداکثر ۱ + ۳ تلاش)
          </span>
        </>
      }
      panel={
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center gap-2" dir="rtl">
            <button type="button" className="dg-btn" onClick={() => go(step - 1)} disabled={step === 0}>قبلی</button>
            <button type="button" className="dg-btn dg-btn-main" onClick={() => go(step + 1)} disabled={step === STEPS.length}>بعدی</button>
            <button type="button" className="dg-btn" onClick={() => (playing ? setPlaying(false) : (setStep(step >= STEPS.length ? 0 : step), setPlaying(true)))}>
              {playing ? "توقف" : "پخش خودکار"}
            </button>
            <button type="button" className="dg-btn" onClick={() => go(0)} disabled={step === 0}>از اول</button>
            <span className="ms-auto font-mono text-[12.5px] text-faint" dir="ltr">step {step} / {STEPS.length}</span>
          </div>
          {cur ? (
            <div className="grid gap-1.5 text-[14px] leading-7" aria-live="polite">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-bold text-ink">{step}. {cur.title}</span>
                <span className="text-[12.5px] text-muted">{PHASE_FA[cur.phase]}</span>
              </div>
              <p className="m-0 text-ink">{cur.text}</p>
              <span>
                <span className="text-[13px] text-muted">کد: </span>
                <code className="dg-chip rounded-md px-1.5 py-0.5 font-mono text-[12px]" dir="ltr">{cur.code.startsWith("prompts/") ? "" : "src/masd/"}{cur.code}</code>
              </span>
            </div>
          ) : (
            <p className="m-0 text-[14px] leading-7 text-muted">
              <b className="text-ink">یک دور = ۳ گره LangGraph.</b> فاز ۱ برای هر بازیکن LLM یک فراخوانی مدل دارد (قدم ۱ تا ۹) و فاز ۲ یکی دیگر (قدم ۱۰ تا ۱۲). پس هر دور ۸ فراخوانی در S1 و S2 و ۶ فراخوانی در S3 دارد. تسویه (قدم ۱۳ تا ۱۶) هیچ مدلی صدا نمی‌زند: فقط حساب، ثبت و رفتن به دور بعد.
            </p>
          )}
        </div>
      }
    >
      <svg viewBox={`0 0 1010 ${L.height}`} className="dg-svg block h-auto w-full" role="img" aria-label="Sequence diagram of one round">
        <Markers id={uid} />

        {/* phase frames */}
        {L.frames.map((f) => (
          <g key={f.phase} className={`dg-frame ${cur && cur.phase === f.phase ? "is-on" : ""}`}>
            <rect x={14} y={f.y0} width={982} height={f.y1 - f.y0} rx={10} className="dg-frame-bg" />
            <path d={`M14,${f.y0 + 26} h150 l12,-12 v-14`} className="dg-frame-tag-line" />
            <text x={24} y={f.y0 + 18} className="dg-mono dg-frame-en">{PHASE_EN[f.phase]}</text>
            <text x={986} y={f.y0 + 19} className="dg-fa dg-frame-fa" textAnchor="start" direction="rtl">{PHASE_FA[f.phase]}</text>
          </g>
        ))}

        {/* retry loop */}
        <g className={`dg-loop ${step >= 5 && step <= 7 ? "is-on" : ""}`}>
          <rect x={472} y={retryLoop.y0} width={330} height={retryLoop.y1 - retryLoop.y0} rx={8} className="dg-loop-bg" />
          <text x={794} y={retryLoop.y0 + 15} className="dg-mono dg-loop-label" textAnchor="end">loop: ≤ 1 + 3 attempts</text>
        </g>

        {/* lifelines */}
        {LIVES.map((l) => (
          <g key={l.id} style={toneStyle(l.tone)} className={`dg-life ${activeLives ? (activeLives.has(l.id) ? "is-active" : "is-dim") : ""}`}>
            <line x1={l.x} x2={l.x} y1={62} y2={L.height - 8} className="dg-life-line" />
            <rect x={l.x - 68} y={12} width={136} height={48} rx={9} className="dg-card-bg" />
            <rect x={l.x - 68} y={12} width={136} height={4} rx={2} className="dg-card-bar" />
            <text x={l.x} y={35} className="dg-mono dg-life-name" textAnchor="middle">{l.name}</text>
            <text x={l.x} y={51} className="dg-mono dg-life-file" textAnchor="middle">{l.file}</text>
          </g>
        ))}

        {/* messages */}
        {STEPS.map((s, i) => {
          const n = i + 1;
          const y = L.ys[i];
          const st = step === 0 ? "base" : n === step ? "out" : n < step ? "base" : "mute";
          const x1 = X[s.from];
          const x2 = X[s.to];
          const dir = Math.sign(x2 - x1);
          const d = s.self ? `M${x1},${y} h34 v22 h-30` : `M${x1 + dir * 4},${y} L${x2 - dir * 5},${y}`;
          const lx = s.self ? x1 + 42 : (x1 + x2) / 2;
          const ly = s.self ? y + 15 : y - 7;
          return (
            <g key={n} className={`dg-msg dg-msg-${st}`} role="button" tabIndex={0} onClick={() => go(n)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), go(n))} aria-label={`step ${n}: ${s.label}`}>
              <path d={d} className="dg-msg-hit" />
              <path d={d} className={`dg-edge dg-edge-${st}`} strokeDasharray={s.ret ? "6 5" : undefined} markerEnd={`url(#${uid}-arrow-${st === "mute" ? "base" : st})`} />
              <circle cx={s.self ? x1 - 14 : x1 + dir * -14} cy={y} r={9} className="dg-step-dot" />
              <text x={s.self ? x1 - 14 : x1 + dir * -14} y={y + 3.5} className="dg-mono dg-step-num" textAnchor="middle">{n}</text>
              <text x={lx} y={ly} className="dg-mono dg-msg-label" textAnchor={s.self ? "start" : "middle"}>{s.label}</text>
            </g>
          );
        })}
      </svg>
    </Figure>
  );
}
