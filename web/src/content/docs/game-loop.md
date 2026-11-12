# حلقه بازی با LangGraph

حلقه بازی یک **ماشین حالت** LangGraph است با سه گره و یک یال شرطی:

```text
START ─► chat_phase ─► deposit_phase ─► settle ──(round ≤ 10)──► chat_phase
                                           └────(round > 10)──► END
```

```source src/masd/engine/game.py#PublicGoodsGame
```

## نکات کلیدی برای ارائه

- **هم‌زمانی واقعی:** در `chat_phase` همه بازیکن‌ها از **یک snapshot** تاریخچه صحبت می‌کنند؛ پیام بازیکن ۱ در پرامپت بازیکن ۲ همان دور نیست. در `deposit_phase` همه پیام‌ها یک‌جا آشکار می‌شوند و باز هم هر بازیکن از همان snapshot تصمیم می‌گیرد.
- **State تغییرناپذیر:** `settle` تاریخچه جدید با `with_round` می‌سازد و به LangGraph برمی‌گرداند.
- **ناظر (Observer):** `settle` نتیجه دور را به `RoundObserver` می‌دهد؛ موتور نمی‌داند لاگ کجا نوشته می‌شود (تفکیک مسئولیت).
- `recursion_limit` برابر $3T + 5$ است چون هر دور سه گام دارد.
- فراخوانی‌ها ترتیبی‌اند (نه موازی): روی یک GPU سرعت فرقی نمی‌کند و seed هر فراخوانی معنادار می‌ماند.

## تست موتور

```source tests/test_game.py#test_engine_plays_every_round_and_reveals_all_messages_at_once
```
