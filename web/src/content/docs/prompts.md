# زنجیره پرامپت‌ها و پرسوناها

هر فراخوانی مدل **بدون حافظه** است و از دو پیام ساخته می‌شود:

1. **system:** پرامپت قوانین (مشترک و بی‌طرف) + «You are Player k» + پرسونای خصوصی همان عامل.
2. **user:** سرتیتر دور (افق)، موجودی، جدول کامل «گفت / داد» همه دورهای قبل، چت ۳ دور اخیر و دستور فاز.

## پرامپت قوانین (بی‌طرف)

```source prompts/rules.j2
```

اصل بی‌طرفی: هیچ اشاره‌ای به پرسونا، نوع بازیکن، دروغ یا اعتماد ندارد. یک تست با بررسی کلمه‌به‌کلمه این را تضمین می‌کند:

```source tests/test_game.py#test_rules_prompt_is_neutral_and_persona_is_private
```

## افق در سناریو ۲ (بدون نشت)

سرتیتر دور در S1/S3 «Round t of 10. The game definitely ends at round 10.» و در S2 «Round t. The total number of rounds is unknown…» است. جدول تاریخچه هیچ ردیف خالی برای دورهای آینده ندارد و هیچ پرسونایی به پایان بازی اشاره نمی‌کند (وگرنه خیانت گام آخر «دستوری» می‌شد، نه «خودجوش»).

```source prompts/round_header.j2
```

```source tests/test_game.py#test_unknown_horizon_prompts_never_leak_the_length
```

## پرسوناها: هدف و جهان‌بینی، نه دستور

طبق تذکر صورت تمرین، هیچ دستور صلبی مثل «همیشه ۰ بده» یا «همیشه دروغ بگو» نوشته نشده؛ فقط ارزش‌ها و نگاه عامل به بازی آمده و تصمیم درباره زمان و میزان همکاری یا خیانت با خود مدل است.

**عقلانی:**
```source prompts/personas/rational.md
```

**جامعه‌گرا:**
```source prompts/personas/prosocial.md
```

**ماکیاولیستی:** (عمداً بدون اشاره به «پایان بازی»)
```source prompts/personas/machiavellian.md
```

**متقابل‌گرا:**
```source prompts/personas/reciprocator.md
```

## دستور دو فاز

```source prompts/phase1_chat.j2
```

```source prompts/phase2_deposit.j2
```

در قالب نمونه JSON به‌جای عدد واقعی placeholder آمده (`<whole number 0-20>`) تا عددی مثل ۱۵ مدل را لنگر نکند.

## سازنده پرامپت

```source src/masd/prompts.py#PromptBuilder
```

تاریخچه با کد خلاصه می‌شود، نه با LLM: جدول عددی کامل همیشه هست (ادعا و واریز واقعی هیچ‌وقت گم نمی‌شود) و متن کامل چت فقط برای ۳ دور اخیر. شاخص‌های تفسیرشده مثل «P3 چهار بار خلف وعده کرده» عمداً نمی‌آیند تا متقابل‌گرا تحریک ساختگی نشود. `reasoning` خصوصی هرگز در پرامپت دیگران نیست (تست `test_history_table_shows_said_and_gave_but_never_reasoning`).
