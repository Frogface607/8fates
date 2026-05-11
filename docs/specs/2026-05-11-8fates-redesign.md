# 8FATES — Redesign Spec v2

**Дата:** 11 мая 2026
**Автор:** Серж + Claude (брейншторм-сессия)
**Статус:** Approved by Боссa, готово к плану реализации
**Изменяет:** существующий MVP в репе `Frogface607/8fates` (commit `feat: 8FATES MVP — game engine, play flow, AI endings, Living World`, фев 2026)

---

## 1. Vision (one line)

> **"Wordle для судеб. Одна история-приключение в неделю — для всех. Каждый проходит по-своему через AI-валидацию свободных действий. Шерь свой путь. Собирай редкие концовки."**

8FATES — не AI Dungeon (нет бесконечного хаоса), не Choice of Games (есть AI-свобода), не Telltale (есть проверка соответствия миру), не Wordle (есть глубина). Пересечение четырёх.

---

## 2. Pitch для пользователя (правило пьяного пользователя)

На главной — ТРИ строки:

> **Школа №47. Май 2008. Перед выпускным кто-то пропал. И ты, кажется, последний, кто его видел.**
>
> *Стивен Кинг × Тайный знак × твои школьные годы.*
>
> [▶ Начать]

Никаких "северное племя поклонялось богу Сна и Крови" на лендинге. Это лор на 5-й сцене, когда уже зацепило.

---

## 3. Жанр и тон

**Stephen King × Stranger Things × Тайный знак × Life is Strange × "Дом, в котором..." Петросян × российская провинция 2000-х.**

Не голливудский экшен. **Российская плотность тишины.** Звягинцев + Балабанов + Кинг.

Темнота. Май. Сирень во дворе. Кассета "Кино" в плеере. Запах столовки. Звук водопроводной трубы. Никто не верит. Все продолжают жить.

---

## 4. Структура эпизода

**Один эпизод = одна история длиной 5-7 дней (in-game) = одна реальная неделя для игрока.**

- **Темп:** 5-10 минут в день. Игрок заходит каждый день (push notification "сегодняшняя сцена готова") или проходит за раз в выходные.
- **Beats:** 5 пар (Явь-Сон), итого 10 beats на эпизод.
- **Sleep mechanic:** в конце каждой Явь-сцены — переход в Сон-сцену той же ночи. **Смерть во Сне = end of run.** Перманентно. Скрин в шарилку: *"Я не вернулся из ночи на 17 мая. День 4 из 5."*
- **Финал:** 5-я Явь-сцена = выпускной (или эквивалент). Развязка.

**Двухмировая структура:**

| Явь | Сон |
|---|---|
| Школа, плеер, парта, гопники у магазина, дискотека, ВКонтакте на Nokia, мама готовит | Та же школа, но коридоры длиннее, окна выходят в чёрный лес, нет учителей, в спортзале **бассейн с тёмной водой**, в Сне нельзя кричать |
| Game Over → перезапуск главы | Game Over → **end of run, шер концовки** |
| Линейное время | Возможно вернуться "5 минут назад" — но что-то отдаёшь |
| NPC носят свои лица | У NPC **другие лица**. Узнать кто есть кто — часть игры |
| Свобода действий + AI-валидация | То же, но риск выше |

---

## 5. Лор-айсберг

### 🌊 На поверхности (что игрок видит в первом эпизоде)
- Одноклассник пропал, никто не волнуется
- Кто-то собирается на пустыре по средам
- Сны становятся реальными (порез на ладони во сне → утром есть)
- Учительница литературы Зинаида Сергеевна знает больше, чем говорит
- Директор Беляев нервный
- Алина из 11-А что-то знает, но молчит
- Денис Волков — бунтарь, может быть союзником или предателем

### 🧊 Под водой (есть в лоре, AI знает, но НЕ explicit показывает)
- Северное племя, бог Сна и Крови, ритуал колдуньи
- Школа построена в 1947 на месте чего-то
- Каждые 11 лет один ученик пропадает: 1958, 1969, 1980, 1991, 2002... 2008 — **межгодье**, но что-то проснулось раньше
- Секта **"Зимари"** (или другое название) с 4 уровнями посвящения
- Алина — Седьмая (наследница племени, того не знает)
- Зинаида Сергеевна — Зрячая (последняя из защитников)
- Беляев — Сторож (платит зэкам зарывать обратно то что нашли при ремонте)
- Радио "Вечерние Волны", признания, кассетники, Слухачи — **сезон 2+**

Эти штуки **прорастают через 2-3 эпизод**. В первом эпизоде — намёки, не лекции. Формула Кинга.

### Источники лора
- `D:\PROJECTS\8FATES\public\Идея-книги-о-Краснолесье.md` — 102K символов готового лора (Краснолесье v0.1 → v0.3, признания, Радио, Сумерек, племя, банды). Используем как **lore bible** — AI-промпты знают это, игрок не видит.

---

## 6. Главные NPC (4 живых для первого эпизода)

| Персонаж | Роль в Яви | Роль в Сне | Психология |
|---|---|---|---|
| **Алина Соколова** | Отличница, бледная, что-то скрывает | "Девочка из 1969" (другое лицо) | Знает что её "ждут на выпускном". Игрок — её последний шанс на выбор |
| **Денис Волков** | Бунтарь, бэк-сторитейл с подставой | "Мужик 40 лет с разбитым лицом" | Уже Стоящий в секте. Видит сны давно. Вербует тебя — или предаёт |
| **Виктор Петрович Беляев** | Директор, нервный, "коррупционер" | Старик у запертой двери | Сторож. Спасает школу. Игрок может его уничтожить — и это разблокирует Дверь |
| **Зинаида Сергеевна** | Учительница литературы, говорит цитатами | Голос без тела | Зрячая. Знает всё. Подбирает преемника каждые 11 лет |

Плюс **пропавший Сашка** — не появляется живьём в Яви, но звонит во сне.

---

## 7. Игровые механики

### 7.1 Existing (уже есть в MVP — оставляем)
- **6 трейтов:** loyalty, pragmatism, empathy, violence, risk_taking, moral_flexibility (0-10)
- **Tags на персонаже:** стэк behavioral меток
- **Custom action с AI-валидацией:** игрок пишет своё действие → AI проверяет на соответствие миру → присваивает trait effects + tags. Уже работает в `/api/validate-action`.
- **AI-генерация концовки:** уникальный финал по профилю. Работает в `/api/generate-ending`.
- **Living World:** таблица `newspapers` для агрегата судеб. Не доделана.

### 7.2 New (добавляем)
- **Sleep transition:** между Явь-битом и Сон-битом — кнопка "Засыпай / Борись со сном". Борьба = пропуск Сна (NPC решает за тебя в Яви следующего дня).
- **Death stake:** в Сне есть `dangerLevel` у бита. Кастомное действие при `dangerLevel >= 7` может убить. AI-валидатор смотрит на `dangerLevel`.
- **Recruitment beats:** в 2-3 битах секта тебя приглашает. Согласие → новые силы во Сне + `ritual_knowledge` trait. Отказ → секта начинает травить.
- **Personal/shared dreams (C-вариант):**
  - По умолчанию сон **личный** — твоя версия Школы №47.
  - В **2 ключевых ритуальных точках** (4-я и 5-я ночи) — **пересечение**: на площади Закатной/у пустыря/в зеркальном классе одновременно собираются игроки. **Realtime room** на Supabase. Видишь силуэты других, можно "помахать" эмодзи. Без чата. Без имён.
  - Это даёт виральный момент *"я встретил кого-то в Сне"*.
- **Связи-карта (Connections Map):** UI-элемент. С каждой главой добавляются узлы. Кто кому кем приходится в Яви vs в Сне. Залипательно.
- **Истинные имена:** узнал имя NPC в Сне → у тебя в кармане слово. Сказал ему в Яви — другая реакция (другая ветка).

### 7.3 Retention loop (Hidden Door style — критично)
- **Карты:** после прохождения собираешь карты — NPC встречены, места посещены, артефакты найдены, ритуалы пройдены.
- **Реплеи:** карты разблокируют новые ветки на реплеях того же эпизода. Прошёл за "лояльного" — реплей за "хаоса" даёт другой опыт.
- **Кросс-эпизодная коллекция:** карты из эп. 1 (Школа №47) могут влиять на эп. 2-N (новые сюжеты в той же вселенной). Цементирует франшизу.

---

## 8. Виральный слой

### 8.1 Share-card (product-critical)
- **Формат:** vertical 9:16, оптимизирован под Instagram/TikTok Stories
- **Содержание:**
  - AI-иллюстрация концовки (Nano Banana / Freepik gen)
  - Title концовки (например, "Ушёл с Алиной")
  - Rarity % ("Редкость: 3.2% — rare")
  - Path glyph: 5 emoji-иконок твоих решений в порядке (как Wordle squares, но эмодзи: 🔥🩸🌙🚪💔)
  - Тэг #8FATES + ссылка
- **Spoiler-free:** другой игрок не должен понять что произошло — только что игрок сыграл и какой у него вайб

### 8.2 Эмодзи-альтернатива для текстового шера
Wordle-style копипаст:
```
8FATES Эп.1 "Последний звонок"
День 5/5 · Ушёл с Алиной · 3.2%
🔥🩸🌙🚪💔
```

### 8.3 Social proof без friend graph
- Global stats страница "38% выбрали Compromise, 1.8% — Silent Revenge, 0.4% — Седьмой"
- Anonymous feed чужих проходов (без имён)
- Vote "best path" под историей
- Community уезжает в Discord/Telegram наружу. Внутри 8FATES — никаких профилей и friend requests.

---

## 9. Монетизация

- **Free tier:**
  - 1 эпизод в неделю (текущий)
  - 1 проход
  - Share-card в Stories
- **WIZL Pass / 8FATES Pass** ($4.20-7/мес, WIZL-aligned):
  - Архив всех прошлых эпизодов
  - Replay веток текущего эпизода (с открытыми картами)
  - Rare endings unlock (2-3% самых редких — только подписчикам)
  - Annual "Wrapped" в декабре
  - Higher-res share-cards без watermark
- **Прогноз:** 10K MAU × 7% × $5 × 12 = **~$42K MRR в год 1** (по viral-mechanics research)
- **Не делаем:** per-story (Choice of Games стиль), lifetime, NFT/blockchain

---

## 10. Технический стек

### 10.1 Frontend (уже стоит)
- Next.js 16 + React 19 + Tailwind 4 + framer-motion + lucide-react
- Turbopack
- App Router, server actions
- Существующие роуты: `/`, `/play`, `/ending`, `/world`

### 10.2 Backend
- **Supabase** — основной state, JSONB rows per session. Существующая схема `schema.sql` расширяется (см. §11).
- **Upstash Redis** (новое) — hot cache активной сцены (TTL 10 мин), rate limiting. Vercel KV под капотом.
- **Realtime channels** — Supabase Realtime для shared-dream rooms в ритуальных битах.

### 10.3 AI
- **Primary:** Claude Haiku 4.5 (`claude-haiku-4-5-20251001`)
  - Топ consistency характера NPC + русский язык
  - Cost: $1/$5 per 1M токенов
- **Anthropic prompt caching:** 90% off cached input, TTL 5 мин
  - Кешируем: lore bible (~10K токенов) + персонажи (~5K) + правила Сумерка (~3K)
  - Платим за дельту хода (~200-500 токенов)
  - Реальная экономия 80-90%
- **Fallback:** Gemini 2.5 Flash (если quota Claude иссякнет)
- **Архитектура:** **Game Master pattern** — один LLM маршрутизирует всех NPC через JSON-схему. Не per-NPC instances (троит cost/latency)
- **Стоимость:** ~$0.03 за полный run / игрока

### 10.4 Image generation
- **Nano Banana** (Gemini) — для share-card иллюстраций концовок
- **Freepik** (Босс имеет 44K кредитов) — для обложек эпизодов, мудбордов сцен
- Pre-generated illustrations на основные beats (не on-the-fly), кэшируем в Supabase Storage

---

## 11. Database schema deltas

Существующая схема (`supabase/schema.sql`) сохраняется. Добавляем:

```sql
-- Episodes (новая концепция: stories → episodes, потому что серия)
alter table stories rename to episodes;
alter table episodes add column episode_number integer;
alter table episodes add column season_number integer default 1;
alter table episodes add column release_date date;
alter table episodes add column status text default 'draft'; -- draft | live | archive
alter table episodes add column lore_bible jsonb; -- невидимый игроку лор
alter table episodes add column cover_image_url text;

-- Card collection (Hidden Door retention)
create table if not exists collected_cards (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references game_sessions(id),
  card_type text, -- 'npc' | 'place' | 'artifact' | 'ritual' | 'memory'
  card_id text,   -- идентификатор карты в lore_bible
  collected_at timestamptz default now()
);

-- Shared dream rooms
create table if not exists dream_rooms (
  id uuid primary key default gen_random_uuid(),
  episode_id text references episodes(id),
  beat_id integer not null,
  scheduled_at timestamptz not null,
  max_participants integer default 50,
  participants jsonb default '[]'
);

-- AI cost tracking
create table if not exists ai_usage (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references game_sessions(id),
  endpoint text, -- 'validate' | 'generate_ending' | 'gm_turn'
  input_tokens integer,
  output_tokens integer,
  cached_tokens integer,
  cost_usd numeric(10, 6),
  created_at timestamptz default now()
);

-- Game sessions: добавить sleep state
alter table game_sessions add column current_world text default 'явь'; -- 'явь' | 'сон'
alter table game_sessions add column dream_deaths integer default 0;
alter table game_sessions add column run_status text default 'active'; -- active | died | completed | abandoned
alter table game_sessions add column ended_at timestamptz;
```

---

## 12. AI промпт-структура (Game Master)

Все NPC обслуживает один LLM-вызов. Промпт:

```
SYSTEM:
Ты — Game Master истории "8FATES: Последний звонок".

ЛОР (кешируется, TTL 5 мин):
[lore_bible.world — Школа №47, Май 2008]
[lore_bible.npcs — Алина, Денис, Беляев, Зинаида Сергеевна, Сашка]
[lore_bible.dream_rules — правила Сна]
[lore_bible.secret — что игрок ещё не знает: племя, дверь, 11-летний цикл]

ТЕКУЩЕЕ СОСТОЯНИЕ:
- World: явь | сон
- Beat: 3 of 5
- Игрок: имя=Алексей, traits={...}, tags=[...], collected_cards=[...]
- Choice history: [...]
- Active NPC: Алина

ЗАДАЧА:
Игрок: "[свободное действие или выбор]"
Ответь СТРОГО в JSON со схемой:
{
  "narration": "что произошло (2-4 предложения, в стиле Кинга, без 'ты делаешь')",
  "npc_response": { ... },
  "valid": true | false,
  "trait_effects": [...],
  "tags_added": [...],
  "cards_unlocked": [...],
  "danger_level": 0..10,
  "next_beat_hook": "..."
}

ПРАВИЛА:
- НЕ объясняй лор explicit. Намекай.
- Удерживай характер NPC.
- В Сне атмосфера тяжелее, плотнее.
- danger_level >= 7 в Сне = смерть возможна.
```

---

## 13. Release plan

### M1 — Эпизод 1 "Последний звонок" (4 недели)
Финал: рабочая первая история, soft launch с 100 первыми тестерами.

**Sprint 1 — Architecture refactor (1 неделя)**
- Schema migration (stories → episodes, новые таблицы)
- Lore bible как отдельный JSONB-документ
- Game Master prompt refactor с prompt caching
- Sleep/death mechanic в game-engine

**Sprint 2 — Episode 1 content (2 недели)**
- Расширить existing `demo-story.ts` до 10 битов (5 Явь + 5 Сон)
- Углубить 4 NPC + Сашка-фантом
- 8 веток концовок переписать в новый формат
- Pre-generate 10 cover images (Freepik) + 8 ending illustrations (Nano Banana)

**Sprint 3 — Виральность + retention (3 дня)**
- Share-card generator (canvas → PNG, 9:16)
- Emoji-string шер
- Card collection UI
- Connections Map UI

**Sprint 4 — Soft launch (4 дня)**
- Beta access 100 тестеров (личный канал Босса)
- Telemetry: dropoff, time, share rate, AI cost per session
- Iteration based on feedback

### M2 — Episode 2 (2 недели после M1)
Тот же мир, другой POV (играешь за Дениса). Используем уже выстроенную архитектуру.

### M3 — Subscription launch (после Эп. 2)
Gumroad / Stripe + Pass-механика.

### Сезон 1 = 10 эпизодов (10 недель release cadence).
Один Mid-season finale в Эп. 5 (большое пересечение всех POV в shared dream).
Финал сезона — Эп. 10 (все игроки за всех персонажей в финальном ритуале).

---

## 14. Что НЕ делаем сейчас (явный список выкинутого)

- **Кинопартнёры/IP** (Роулинг, Кинг, Hidden Door). Original.
- **NFT, blockchain, "owned characters"**. Никогда.
- **Voice acting в Эп. 1.** Может в Эп. 5+, если поднимем revenue.
- **Multiplayer chat в Сне.** Только эмодзи + силуэты. Иначе токсичность.
- **DnD-броски кубов.** Trait-deltas достаточно.
- **Inventory system.** Slots для "истинных имён" и "карт", но не классический инвентарь.
- **Платформы кроме web** в год 1. PWA если зайдёт.
- **Локализация** в Эп. 1. Русский. EN при выходе на 10K MAU.
- **Краснолесье как название города** на лендинге. Школа №47 находится в безымянном "городе Н" в первом эпизоде. Краснолесье — внутри лора, всплывает позже.
- **Признания, Радио "Вечерние Волны", Кассетники, Слухачи** — отложено в сезон 2-3.

---

## 15. Open questions (для следующих итераций)

- **Имя секты для Эп. 1.** Кандидаты: "Зимари", "Кружок ИЗО", "Седьмые", "Стрижи", "Чёрный квадрат". → решим в Sprint 2.
- **Имя города.** Сейчас — без имени. Краснолесье — для лора. → решим в Sprint 4 на основе feedback тестеров.
- **Push notification system.** Web Push API? Telegram bot? Email? → решим в Sprint 3.
- **Cover art стиль.** Telltale-комикс? Disco Elysium-маслом? Полароид-фотореализм? → решим в Sprint 1 с мудбордами (visual companion).

---

## 16. Success metrics

### M1 (после soft launch Эп. 1)
- 60% completion rate (тестеры доходят до концовки)
- 30% share rate (шарят концовку наружу)
- $0.05 max AI cost per session
- 0 техсбоев в shared-dream rooms

### Q3 2026 (после Эп. 5)
- 1000 MAU
- 5% paid conversion
- 100 share-cards в IG/TikTok с тегом #8FATES

### Q4 2026 (конец Сезона 1)
- 10K MAU
- 7% paid conversion = $42K MRR
- Press coverage (TJ, DTF, vc.ru — российский tech-press; Polygon, RPS — международный)

---

## 17. Risks

- **AI cost runaway.** Mitigation: prompt caching + Haiku, telemetry, hard cap per session $0.10
- **Shared-dream rooms — техсложность.** Mitigation: M1 launch без shared rooms (только в M2+). В Эп. 1 — только личные сны.
- **Концовки feel-same от AI.** Mitigation: pre-generated illustrations + жёсткие prompt-rails + manual QA на soft launch
- **Контент-машина не успевает 1 эпизод/неделю.** Mitigation: первые 3 эпизода готовы до запуска. Cadence запускаем после Эп. 3
- **Trolls в shared dreams.** Mitigation: только эмодзи + силуэты, никаких имён/чата

---

## 18. Источники и брейншторм-контекст

- **Этот файл** — итог сессии 11 мая 2026 (Босс + Claude через superpowers:brainstorming)
- **Виральный research:** `D:\PROJECTS\knowledge\projects\8fates\viral-mechanics-research-2026-05-11.md`
- **Полный синтез research-агентов:** `D:\PROJECTS\knowledge\projects\8fates\research-synthesis-2026-05-11.md`
- **Лор bible (102K символов):** `D:\PROJECTS\8FATES\public\Идея-книги-о-Краснолесье.md`
- **Текущий MVP-код:** `D:\PROJECTS\8FATES\src\` (commit фев 2026)
- **Резурекшен-документ (стартовая точка дискуссии):** `D:\PROJECTS\knowledge\ПРОЕКТЫ\8fates-resurrection.md`

---

## 19. Approval

> **Approved:** Босс — *"Брат, поехали! Газуем по уму и на максимум, дорогой)"* (11 мая 2026)

Следующий шаг: invoke `superpowers:writing-plans` skill для детального implementation plan на Sprint 1.
