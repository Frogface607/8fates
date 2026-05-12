# Sprint 1 — DONE Summary

**Дата завершения:** 12 мая 2026, ~04:05 ночи
**Ветка:** `sprint-1-architecture-refactor` (запушена в `origin`)
**Spec:** [`docs/specs/2026-05-11-8fates-redesign.md`](../specs/2026-05-11-8fates-redesign.md)
**План:** [`docs/plans/2026-05-11-sprint1-architecture-refactor.md`](2026-05-11-sprint1-architecture-refactor.md)
**PR ready:** https://github.com/Frogface607/8fates/pull/new/sprint-1-architecture-refactor

---

## ✅ Что закрыли (10 tasks)

| # | Task | Commit | Заметка |
|---|---|---|---|
| 1 | Vitest setup | `fc6897c` | happy-dom, gray-matter, тестовая инфра |
| 2 | Episode types | `a230c8b` | Episode, World, GMTurnRequest/Response, Card, EpisodeSession |
| 3 | Sleep mechanic | `45101d6` | Pure functions: transitionWorld, shouldDieOnAction, applyDeathStake |
| 4 | Lore vault | `c3b3347` | 18 markdown файлов в `lore-vault/episode-1/` (7 chars, 5 places, 3 events, 2 factions, 1 episode) |
| 5 | Graph parser + runtime API | `dfffbb8` | `build-lore-graph.ts` парсит vault → JSON (51 edges); `lore-graph.ts` даёт `loadGraph`, `getNeighbors`, `subgraphAround` |
| 6 | GM prompt builder | `1c27806` | Subgraph-based, кешируемый префикс + динамический бит-блок |
| 7 | Anthropic client | `31943be` | SDK wrapper с tracking стоимости |
| 8 | `/api/gm-turn` endpoint | `98dcea2` | Унифицированный GM endpoint |
| 9 | DB migration | `97c9fc2` | 7 `f8_` таблиц в MyReply Supabase (`qlttwkntbfwwvejwcfqp`) |
| 10 | Smoke test | `decc5b8` | Реальный round-trip против Anthropic |
| 10.fix | Fence-strip fix | `cb91802` | Haiku оборачивает JSON в \`\`\`json — добавил stripCodeFences |
| 10.fix | URL collision fix | `726a1d1` | Переименовал `URL` const в смоке |

**Итого:** 12 коммитов на ветке.

---

## 📊 Финальная метрика

- **Тесты:** 35/35 passing (8 test files)
- **TypeScript:** 0 ошибок
- **Next build:** ✅ success, все 4 API routes на месте (`/api/gm-turn`, `/api/validate-action`, `/api/generate-ending`, `/api/newspaper`)
- **Граф лора:** 18 узлов, 51 ребро (Episode 1 "Последний звонок")
- **DB:** 7 `f8_` таблиц applied to MyReply Supabase, RLS включён, MyReply tables не задеты
- **Реальный AI call:** работает, парсит JSON в King-стиле, $0.0055-0.0059 за полный turn

---

## 🩸 Что нашли при smoke-тесте

### Bug #1: Claude Haiku оборачивает JSON в markdown fences
Смок-test раскрыл что модель возвращает `\`\`\`json\n{...}\n\`\`\`` несмотря на промпт-инструкции. Парсер падал. Зафиксил `stripCodeFences` в `anthropic-client.ts` + 4 unit-теста. Это **классический Haiku tic** — теперь у нас защита.

### Bug #2: max_tokens=600 был мал
Полный response (нарратив King-стиля + теги + traitEffects) не помещался. Поднял до 1500.

### Observation #1: Prompt caching пока не активен
Anthropic требует минимум 1024 токенов в кешируемом блоке для активации (Haiku 4.5). Наш subgraph-фильтрованный лор < 1024 токенов. **Архитектура поддерживает кеширование**, оно само включится в Sprint 2 когда добавим полные бит-сценарии и расширим лор. Сейчас платим full price (~$0.006/turn), позже упадёт до ~$0.001/turn.

### Observation #2: Lore-graph generated JSON
`src/lib/lore/generated/episode-1.graph.json` — gitignored, генерится в `prebuild`. На свежем клоне нужно `npm install && npm run prebuild` перед тестами. Документировано.

---

## 🎯 Что готово для Sprint 2

Sprint 2 = **наполнение содержимым + UI cutover**. Архитектура полностью готова. Что осталось:

1. **Полные beats Эпизода 1** — заменить `demo-story.ts` (текущий MVP) на массив `EpisodeBeat[]` с реальными 5×2 битами (5 Явь + 5 Сон)
2. **UI на новый endpoint** — `/play` сейчас зовёт старые `/api/validate-action` и `/api/generate-ending`. Перевести на `/api/gm-turn`
3. **Sleep transition UI** — кнопка "Засыпай / Борись со сном" в конце Явь-бита
4. **Sashka phone-call в Сне** — голос становится тише с каждой ночью
5. **8 концовок** — переписать в новый GM-формат
6. **Удалить** старые `/api/validate-action` + `/api/generate-ending` после UI cutover

---

## ⚠️ Не забыть

- **Ротировать ANTHROPIC_API_KEY** — он был прислан в чат, потенциально в логах. Сделай через [console.anthropic.com](https://console.anthropic.com/settings/keys) когда удобно.
- **PR open** — https://github.com/Frogface607/8fates/pull/new/sprint-1-architecture-refactor если захочешь merge в main, или просто squash branch локально.
- **Lore-vault — это твоя территория.** Открой в Obsidian (`File → Open Vault... → D:\PROJECTS\8FATES\lore-vault`) — увидишь нативный Graph View связей всех 18 узлов. Добавляй новых персонажей/места/события как обычные markdown файлы, парсер их подхватит на следующем `npm run prebuild`.
- **Supabase shared с MyReply** — пока ОК, но при росте создадим отдельный проект ($10/мес).

---

## 🚦 Готово для Sprint 2 брейншторма

Когда проснёшься — можешь сразу:
- Поиграть с `/api/gm-turn` через смок (`npx tsx scripts/smoke-gm-turn.ts`)
- Открыть lore-vault в Obsidian, посмотреть граф связей
- Начать Sprint 2 brainstorm — *"какие 10 битов в Эпизоде 1?"*

Я готов продолжать в любой момент.
