# اجرای آزمایش، seed و لاگ‌ها

## پیکربندی

```source configs/experiment.yaml
```

```source configs/scenarios.yaml
```

## Seed و تکرارپذیری

- برای هر شماره اجرا یک seed ثابت و از پیش ثبت‌شده: `[4059, 2251, 9225]` (برگرفته از شماره دانشجویی).
- seed هر فراخوانی: `blake2b(scenario, run_seed, round, phase, player, attempt)`؛ پس اجراها متفاوت‌اند ولی هر فراخوانی قابل بازتولید است.
- دما ثابت ۰٫۸ (در بازه مجاز ۰٫۷ تا ۱٫۰ و هرگز صفر)، `top_p` برابر ۰٫۹۵ و `max_tokens` برابر ۲۰۰ برای همه سناریوها و اجراها.
- تکرارپذیری بیت‌به‌بیت روی GPU تضمین نمی‌شود (کرنل‌های کوانتایز و کش پرامپت)؛ این در گزارش ذکر شده است.

## اجراکننده

```source src/masd/engine/experiment.py#ExperimentRunner
```

پس از هر اجرا تعداد فراخوانی‌های موفق با مقدار مورد انتظار (۸۰ یا ۶۰) مقایسه می‌شود و در صورت اختلاف خطا داده می‌شود.

## ساختار لاگ

```text
logs/<profile>/S1_run1.json
  meta:   scenario, run, run_seed, model + digest, generation params, retry policy,
          system prompts, prompt fingerprint, call_count, timestamps
  rounds: [ { round, total_contribution, pot, share_per_player,
              players: [ { player, persona, chat_message, claimed_contribution,
                           reasoning, contribution, hypocrisy, payoff, cumulative_balance,
                           calls: { chat: {seed, attempts, latency_s, input_messages, raw_output},
                                    deposit: {...} } } ] } ]
logs/<profile>/debug/S1_run1_failed_attempts.jsonl   (one line per failed attempt)
```

چهار فیلد خواسته‌شده صورت تمرین (`chat_message`، `claimed_contribution`، `contribution`، `reasoning`) برای هر بازیکن در هر دور هست، به‌علاوه ورودی کامل (`input_messages`) و خروجی خام هر فراخوانی.

```source src/masd/engine/recorder.py#RunRecorder
```

لاگ به‌صورت اتمیک (فایل موقت و سپس rename) نوشته می‌شود؛ اجرای نیمه‌کاره هرگز فایل ناقص به جا نمی‌گذارد.
