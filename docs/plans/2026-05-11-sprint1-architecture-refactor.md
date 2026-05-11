# Sprint 1 — Architecture Refactor Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor 8FATES MVP onto v2 architecture — typed Episode model, **graph-based Lore Bible** (Obsidian Vault + build-time JSON), Game Master AI endpoint with Anthropic prompt caching, Sleep/Death game mechanic, and namespaced Supabase schema (`f8_` prefix) that co-exists with MyReply tables.

**Architecture:** Pure functions for game state (testable). Single `/api/gm-turn` endpoint replaces `/api/validate-action` and `/api/generate-ending` (Game Master pattern). Lore lives in `lore-vault/` as Obsidian markdown — Boss edits there in Obsidian, build-time script parses into typed graph JSON (`episode-1.graph.json`). At runtime, AI gets **subgraph around current scene** (~1-2K tokens) instead of full lore (~15K) — gives prompt caching room and per-scene focus. Database migration uses `f8_` prefix so 8FATES tables don't pollute the MyReply namespace in the shared Supabase project.

**Tech Stack:**
- Next.js 16 (App Router) + React 19 + TypeScript 5.9 (strict)
- Supabase (Postgres + Realtime) — project `qlttwkntbfwwvejwcfqp` (MyReply, **temporarily shared**)
- Anthropic SDK (`@anthropic-ai/sdk`) for Claude Haiku 4.5 + prompt caching
- **Vitest** for unit tests (new)
- **gray-matter** + **micromark** for parsing Obsidian markdown
- Existing: framer-motion, lucide-react, clsx, tailwind-merge

**Scope guardrails:**
- DO NOT remove old `/api/validate-action` or `/api/generate-ending` yet. Sprint 2 deletes them after UI cutover.
- DO NOT rewrite UI in Sprint 1. UI changes are Sprint 2/3.
- DO NOT seed full Episode 1 content. Stub content only — full beats are Sprint 2.
- DO NOT implement shared dreams. Personal sleep mechanic only.
- DO NOT touch MyReply tables. All 8FATES tables prefixed `f8_`.

**Reference spec:** [`docs/specs/2026-05-11-8fates-redesign.md`](../specs/2026-05-11-8fates-redesign.md)

---

## File Map

### Files to create

| Path | Responsibility |
|---|---|
| `vitest.config.ts` | Vitest configuration |
| `src/test/setup.ts` | Test setup (env, mocks) |
| `src/lib/episode-types.ts` | Types: Episode, World, GMTurnRequest, GMTurnResponse, Card |
| `lore-vault/episode-1/characters/{alina,denis,belyaev,zinaida,sashka}.md` | NPC nodes in markdown |
| `lore-vault/episode-1/places/{school-47,pustyr,basement,actor-zal,raduga}.md` | Place nodes |
| `lore-vault/episode-1/events/{1947-foundation,1969-disappearance,sashka-vanish}.md` | Event nodes |
| `lore-vault/episode-1/factions/{zimari,storozha}.md` | Faction nodes |
| `lore-vault/episode-1/episode.md` | Episode metadata + tonal directives |
| `scripts/build-lore-graph.ts` | Parser: vault → `episode-1.graph.json` |
| `src/lib/lore/lore-graph.ts` | Runtime graph API (loadGraph, getNode, neighbors, subgraph) |
| `src/lib/lore/lore-graph.test.ts` | Tests for graph API |
| `scripts/build-lore-graph.test.ts` | Tests for parser |
| `src/lib/sleep-mechanic.ts` | Pure functions: world transition, death-stake check |
| `src/lib/sleep-mechanic.test.ts` | Unit tests for sleep mechanic |
| `src/lib/anthropic-client.ts` | Anthropic SDK wrapper with prompt-caching helpers |
| `src/lib/anthropic-client.test.ts` | Mocked tests for caching headers |
| `src/lib/game-master-prompt.ts` | GM prompt builder using subgraph |
| `src/lib/game-master-prompt.test.ts` | Unit tests for prompt builder |
| `src/app/api/gm-turn/route.ts` | New unified GM endpoint |
| `src/app/api/gm-turn/route.test.ts` | Endpoint tests |
| `supabase/migrations/0001_f8_episodes_and_cards.sql` | Schema migration with `f8_` prefix |
| `scripts/smoke-gm-turn.ts` | Manual integration smoke test |

### Generated files (git-ignored)

| Path | Source |
|---|---|
| `src/lib/lore/generated/episode-1.graph.json` | `scripts/build-lore-graph.ts` |

### Files to modify

| Path | Why |
|---|---|
| `package.json` | Add deps (vitest, @anthropic-ai/sdk, gray-matter), prebuild script |
| `.gitignore` | Add `src/lib/lore/generated/` |
| `src/lib/types.ts` | Re-export from `episode-types.ts` for backwards compat |
| `next.config.ts` | (Optional) Configure rewrites or webpack if needed for vault assets |

### Files to leave untouched in Sprint 1
- `src/lib/demo-story.ts` — replaced in Sprint 2
- `src/app/page.tsx`, `src/app/play/page.tsx`, `src/app/ending/page.tsx`, `src/app/world/page.tsx` — UI work is Sprint 2
- `src/app/api/validate-action/route.ts`, `src/app/api/generate-ending/route.ts` — deprecated in Sprint 2

---

## Chunk 1: Sprint 1 — Foundation, Lore Graph, GM endpoint, Sleep mechanic

### Task 1: Test infrastructure (Vitest)

**Files:**
- Create: `vitest.config.ts`
- Create: `src/test/setup.ts`
- Create: `src/test/smoke.test.ts`
- Modify: `package.json` (add devDeps + scripts)

- [ ] **Step 1.1: Install Vitest and helpers**

Run:
```bash
cd D:\PROJECTS\8FATES
npm install --save-dev vitest@^2 @vitest/ui happy-dom gray-matter
```

- [ ] **Step 1.2: Add `vitest.config.ts`**

```typescript
import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'scripts/**/*.test.ts'],
    globals: false,
    reporters: ['verbose'],
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
});
```

- [ ] **Step 1.3: Add `src/test/setup.ts`**

```typescript
import { beforeEach } from 'vitest';

beforeEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.OPENAI_API_KEY;
});
```

- [ ] **Step 1.4: Update `package.json` scripts**

Add to `scripts`:
```json
"test": "vitest run",
"test:watch": "vitest",
"prebuild": "tsx scripts/build-lore-graph.ts"
```

- [ ] **Step 1.5: Write smoke test `src/test/smoke.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';

describe('vitest smoke', () => {
  it('runs', () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 1.6: Run tests**

Run: `npm test`
Expected: 1 test passes.

- [ ] **Step 1.7: Commit**

```bash
git add vitest.config.ts src/test/ package.json package-lock.json
git commit -m "test: bootstrap vitest with happy-dom"
```

---

### Task 2: Episode types

**Files:**
- Create: `src/lib/episode-types.ts`
- Create: `src/lib/episode-types.test.ts`
- Modify: `src/lib/types.ts` (re-export)

- [ ] **Step 2.1: Write the failing test**

`src/lib/episode-types.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { WORLDS, isAlive } from './episode-types';

describe('episode types', () => {
  it('exposes WORLDS constant', () => {
    expect(WORLDS).toEqual(['явь', 'сон']);
  });

  it('isAlive false for died', () => {
    expect(isAlive({ run_status: 'died' } as never)).toBe(false);
  });

  it('isAlive true for active', () => {
    expect(isAlive({ run_status: 'active' } as never)).toBe(true);
  });
});
```

- [ ] **Step 2.2: Run — expect FAIL** (`npm test`).

- [ ] **Step 2.3: Implement `src/lib/episode-types.ts`**

```typescript
import type { Traits, TraitEffect, Choice, EndingType, GeneratedEnding } from './types';

export const WORLDS = ['явь', 'сон'] as const;
export type World = (typeof WORLDS)[number];

export type RunStatus = 'active' | 'died' | 'completed' | 'abandoned';
export type CardType = 'npc' | 'place' | 'artifact' | 'ritual' | 'memory';

export interface Card {
  id: string;
  type: CardType;
  title: string;
  description: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
}

export interface EpisodeBeat {
  id: number;
  world: World;
  type: 'opening' | 'development' | 'climax' | 'resolution';
  title: string;
  narration: string;
  imageHint?: string;
  imageUrl?: string;
  choices: Choice[];
  allowCustom: boolean;
  dangerLevel: number;
  nextBeatIds: number[];
  /** Graph node IDs that are "active" in this scene — used for subgraph */
  activeNodeIds: string[];
}

export interface Episode {
  id: string;
  episodeNumber: number;
  seasonNumber: number;
  title: string;
  subtitle: string;
  setting: string;
  year: string;
  themes: string[];
  coverGradient: string;
  coverImageUrl?: string;
  releaseDate?: string;
  status: 'draft' | 'live' | 'archive';
  beats: EpisodeBeat[];
  endingTypes: EndingType[];
  loreGraphId: string;
}

export interface GMTurnRequest {
  sessionId: string;
  episodeId: string;
  beatId: number;
  action: { kind: 'choice'; choiceId: string } | { kind: 'custom'; text: string };
  traits: Traits;
  tags: string[];
}

export interface GMTurnResponse {
  valid: boolean;
  reason?: string;
  narration: string;
  npcReaction?: string;
  traitEffects: TraitEffect[];
  tagsAdded: string[];
  cardsUnlocked: Card[];
  dangerLevel: number;
  died: boolean;
  nextBeatId: number | null;
}

export interface EpisodeSession {
  id: string;
  episodeId: string;
  startedAt: string;
  endedAt?: string;
  currentWorld: World;
  currentBeatId: number;
  traits: Traits;
  tags: string[];
  collectedCards: Card[];
  choiceHistory: { beatId: number; world: World; choiceId?: string; customText?: string; valid: boolean }[];
  dreamDeaths: number;
  run_status: RunStatus;
  ending?: GeneratedEnding;
}

export function isAlive(session: Pick<EpisodeSession, 'run_status'>): boolean {
  return session.run_status === 'active';
}
```

- [ ] **Step 2.4: Re-export from `src/lib/types.ts`**

Append:
```typescript
export type {
  Episode, EpisodeBeat, EpisodeSession, World, RunStatus,
  Card, CardType, GMTurnRequest, GMTurnResponse,
} from './episode-types';
export { WORLDS, isAlive } from './episode-types';
```

- [ ] **Step 2.5: Run — expect PASS** + type-check:

```bash
npm test
npx tsc --noEmit
```

- [ ] **Step 2.6: Commit**

```bash
git add src/lib/episode-types.ts src/lib/episode-types.test.ts src/lib/types.ts
git commit -m "feat(types): Episode/World/GMTurn type system"
```

---

### Task 3: Sleep mechanic (pure functions, TDD)

**Files:**
- Create: `src/lib/sleep-mechanic.ts`
- Create: `src/lib/sleep-mechanic.test.ts`

- [ ] **Step 3.1: Write the failing tests**

```typescript
import { describe, it, expect } from 'vitest';
import { transitionWorld, applyDeathStake, shouldDieOnAction } from './sleep-mechanic';
import type { EpisodeSession } from './episode-types';

const baseSession: EpisodeSession = {
  id: 's1',
  episodeId: 'ep-1',
  startedAt: new Date().toISOString(),
  currentWorld: 'явь',
  currentBeatId: 1,
  traits: { loyalty: 5, pragmatism: 5, empathy: 5, violence: 3, risk_taking: 5, moral_flexibility: 5 },
  tags: [],
  collectedCards: [],
  choiceHistory: [],
  dreamDeaths: 0,
  run_status: 'active',
};

describe('transitionWorld', () => {
  it('явь → сон flips world', () => {
    expect(transitionWorld(baseSession, 'сон').currentWorld).toBe('сон');
  });
  it('same world is no-op', () => {
    expect(transitionWorld(baseSession, 'явь')).toEqual(baseSession);
  });
});

describe('shouldDieOnAction', () => {
  it('false in явь always', () => {
    expect(shouldDieOnAction({ world: 'явь', dangerLevel: 10, gmDied: true })).toBe(false);
  });
  it('true in сон when GM says died and danger ≥ 7', () => {
    expect(shouldDieOnAction({ world: 'сон', dangerLevel: 8, gmDied: true })).toBe(true);
  });
  it('false when danger < 7 in сон (safety net)', () => {
    expect(shouldDieOnAction({ world: 'сон', dangerLevel: 6, gmDied: true })).toBe(false);
  });
});

describe('applyDeathStake', () => {
  it('marks died, increments deaths, sets endedAt', () => {
    const r = applyDeathStake(baseSession);
    expect(r.run_status).toBe('died');
    expect(r.dreamDeaths).toBe(1);
    expect(r.endedAt).toBeDefined();
  });
});
```

- [ ] **Step 3.2: Run — expect FAIL.**

- [ ] **Step 3.3: Implement `src/lib/sleep-mechanic.ts`**

```typescript
import type { EpisodeSession, World } from './episode-types';

export function transitionWorld(session: EpisodeSession, world: World): EpisodeSession {
  if (session.currentWorld === world) return session;
  return { ...session, currentWorld: world };
}

const DEATH_DANGER_THRESHOLD = 7;

export function shouldDieOnAction(params: {
  world: World;
  dangerLevel: number;
  gmDied: boolean;
}): boolean {
  if (params.world !== 'сон') return false;
  if (params.dangerLevel < DEATH_DANGER_THRESHOLD) return false;
  return params.gmDied === true;
}

export function applyDeathStake(session: EpisodeSession): EpisodeSession {
  return {
    ...session,
    run_status: 'died',
    dreamDeaths: session.dreamDeaths + 1,
    endedAt: new Date().toISOString(),
  };
}
```

- [ ] **Step 3.4: Run — expect PASS.**

- [ ] **Step 3.5: Commit**

```bash
git add src/lib/sleep-mechanic.ts src/lib/sleep-mechanic.test.ts
git commit -m "feat(engine): sleep mechanic with death stake in dream world"
```

---

### Task 4: Lore Vault structure

**Files:**
- Create: `lore-vault/episode-1/episode.md`
- Create: `lore-vault/episode-1/characters/{alina,denis,belyaev,zinaida,sashka}.md` (5 nodes)
- Create: `lore-vault/episode-1/places/{school-47,pustyr,basement,actor-zal,raduga}.md` (5 nodes)
- Create: `lore-vault/episode-1/events/{1947-foundation,1969-disappearance,sashka-vanish}.md` (3 nodes)
- Create: `lore-vault/episode-1/factions/{zimari,storozha}.md` (2 nodes)

> **No tests in this task** — vault is data. Tests come in Task 5 (parser).

- [ ] **Step 4.1: Create `lore-vault/episode-1/episode.md`**

```markdown
---
id: episode-1
type: episode
title: Последний звонок
subtitle: Школа №47. Май 2008. Перед выпускным кто-то пропал.
year: 2008
month: май
themes: [секта, сны, смерть, ностальгия, школа]
tonal_directives:
  - "Стиль Кинга в переводе на русский — длинные предложения, бытовые предметные детали (Walkman, кассета Кино, запах столовки), бытовое и страшное в одной фразе."
  - "Никогда не объяснять лор прямо. Намекать через детали, поведение NPC, обрывки фраз."
  - "В Сне атмосфера плотнее, тяжелее. Меньше цвета. Звуков почти нет."
  - "Конкретные предметы 2008 — плеер, ВКонтакте на Nokia, дискотека — в каждой сцене."
---

# Эпизод 1 — "Последний звонок"

[[characters/sashka]] пропал три дня назад. Никто не волнуется — "загулял".
Кроме игрока — последний кто видел его на [[places/pustyr]] с [[characters/denis]].

Через 5 дней — выпускной в [[places/actor-zal]].

Главные узлы: [[characters/alina]], [[characters/denis]], [[characters/belyaev]], [[characters/zinaida]], [[factions/zimari]].
```

- [ ] **Step 4.2: Create characters**

`lore-vault/episode-1/characters/alina.md`:
```markdown
---
id: alina
type: character
name: Алина Соколова
age: 17
visible_traits: [pale, quiet, ambitious]
secret_traits: [seventh-bloodline]
relations:
  - { type: friend, target: characters/denis }
  - { type: dreams_as, target: characters/zina-1969 }
  - { type: descendant_of, target: characters/koldunya-1991 }
---

# Алина Соколова

Отличница 11-А. Тихая, ненавидит когда её жалеют. Может довериться только тому, кто не давит.

В Сне её лицо — лицо девочки из 1969 (см. [[events/1969-disappearance]]).
Прабабушка — последняя колдунья племени из [[factions/zimari]] (того Алина не знает).

**Секрет (не выдавать игроку прямо):** Алина — Седьмая по крови. На выпускном её "ждут".
```

`lore-vault/episode-1/characters/denis.md`:
```markdown
---
id: denis
type: character
name: Денис Волков
age: 17
visible_traits: [rebel, charismatic, unreliable]
secret_traits: [zimari-initiated]
relations:
  - { type: friend, target: characters/alina }
  - { type: member_of, target: factions/zimari }
  - { type: knows_about, target: places/pustyr }
---

# Денис Волков

Главный бунтарь 11-Б. Циничный, шутит чтобы скрыть. Уговаривает на риск.

Знает где собираются "на пустыре по средам" — это [[places/pustyr]], сборище [[factions/zimari]].
Во Сне выглядит как мужик 40 лет с разбитым лицом.

**Секрет:** Денис — Стоящий (прошёл первое посвящение). Видит сны давно. Вербует игрока или сдаёт.
```

`lore-vault/episode-1/characters/belyaev.md`:
```markdown
---
id: belyaev
type: character
name: Виктор Петрович Беляев
age: 58
role: directors
visible_traits: [strict, paranoid, nervous]
secret_traits: [guardian]
relations:
  - { type: member_of, target: factions/storozha }
  - { type: guards, target: places/basement }
  - { type: knows_about, target: events/1947-foundation }
---

# Виктор Петрович Беляев

Директор школы. По слухам — коррупционер ("ремонт спортзала"). На самом деле платит зэкам зарывать обратно то что они нашли в [[places/basement]].

Во Сне он — старик у запертой двери. Не пускает.

**Секрет:** Сторож. 25 лет защищает школу. Если игрок его сломает — Дверь откроется.
```

`lore-vault/episode-1/characters/zinaida.md`:
```markdown
---
id: zinaida
type: character
name: Зинаида Сергеевна
age: 47
role: teacher
visible_traits: [enigmatic, well-read, distant]
secret_traits: [seer, possibly-copy]
relations:
  - { type: member_of, target: factions/storozha }
  - { type: mentor_of, target: characters/alina }
---

# Зинаида Сергеевна, учительница литературы

Говорит цитатами из Бунина, Бродского, Гоголя. Помогает игроку загадками, не прямыми ответами. Иногда исчезает на полпредложения.

Во Сне — только голос без тела.

**Секрет:** Зрячая. Последняя из защитников. Подбирает преемника каждые 11 лет. Возможно, не та Зинаида что в 80-е, а её копия.
```

`lore-vault/episode-1/characters/sashka.md`:
```markdown
---
id: sashka
type: character
name: Александр "Сашка" Петров
age: 17
status: missing-3-days
visible_traits: [funny, loyal, average]
relations:
  - { type: vanished_at, target: places/pustyr }
  - { type: last_seen_with, target: characters/denis }
  - { type: trapped_in, target: events/sashka-vanish }
---

# Сашка Петров

Одноклассник игрока. Пропал 3 дня назад. Его мама говорит "загулял".

Не появляется живьём в Яви. Звонит игроку каждую ночь во Сне. Голос становится тише с каждой ночью.

**Секрет:** Уже в Двери. Можно вернуть — или присоединиться.
```

- [ ] **Step 4.3: Create places**

`lore-vault/episode-1/places/school-47.md`:
```markdown
---
id: school-47
type: place
name: Школа №47
built: 1947
visible_atmosphere: "Облезлая четырёхэтажка, сирень во дворе, кассета Кино из окна 11-А"
hidden_layer: "Построена на месте святилища племени"
relations:
  - { type: foundation_event, target: events/1947-foundation }
  - { type: contains, target: places/basement }
  - { type: contains, target: places/actor-zal }
---

# Школа №47

Облезлая четырёхэтажка. Сирень во дворе. Кассета "Кино" из окна 11-А.
Построена в 1947 на месте святилища [[factions/zimari]] (см. [[events/1947-foundation]]).
```

`lore-vault/episode-1/places/pustyr.md`:
```markdown
---
id: pustyr
type: place
name: Пустырь за гаражами
visible_atmosphere: "Заросший пустырь между домами 12 и 14, кострища, разбитые бутылки"
hidden_layer: "Место сборищ Зимари по средам"
relations:
  - { type: meeting_place, target: factions/zimari }
  - { type: scene_of, target: events/sashka-vanish }
---

# Пустырь за гаражами

Заросший пустырь между домами 12 и 14. Кострища, разбитые бутылки.
По средам там собирается [[factions/zimari]].
[[characters/sashka]] пропал здесь — см. [[events/sashka-vanish]].
```

`lore-vault/episode-1/places/basement.md`:
```markdown
---
id: basement
type: place
name: Подвал школы
visible_atmosphere: "Запертая дверь под лестницей. Запах земли и кислоты"
hidden_layer: "Дверь в чёрный лес. Печать 1947 года"
relations:
  - { type: guarded_by, target: characters/belyaev }
  - { type: parent, target: places/school-47 }
---

# Подвал школы

Запертая дверь под лестницей в восточном крыле. Запах земли и кислоты. Никто не помнит, чтобы туда заходили.
Охраняется [[characters/belyaev]].
```

`lore-vault/episode-1/places/actor-zal.md`:
```markdown
---
id: actor-zal
type: place
name: Актовый зал
visible_atmosphere: "Бордовый занавес. Гирлянды к выпускному. Колонки Радиотехника"
hidden_layer: "Финальная сцена ритуала"
relations:
  - { type: parent, target: places/school-47 }
---

# Актовый зал

Бордовый занавес. Гирлянды к выпускному.
В этом году звучит "Школьные годы чудесные" в записи 1985 года.
```

`lore-vault/episode-1/places/raduga.md`:
```markdown
---
id: raduga
type: place
name: Магазин "Радуга"
visible_atmosphere: "Ларёк-павильон, кассеты с Limp Bizkit, чипсы Lays"
hidden_layer: "Поверхностное место — никаких тайн"
---

# Магазин "Радуга"

Ларёк-павильон через дорогу от школы. Кассеты, чипсы Lays, "Балтика 3" по паспорту.
Гопники сидят у входа.
```

- [ ] **Step 4.4: Create events**

`lore-vault/episode-1/events/1947-foundation.md`:
```markdown
---
id: 1947-foundation
type: event
year: 1947
relations:
  - { type: occurred_at, target: places/school-47 }
  - { type: caused_by, target: factions/zimari }
---

# 1947 — основание Школы №47

Школа построена на месте святилища племени, поклонявшегося богу Сна и Крови.
Шахтёры и партийные чиновники разрушили святилище. Часть [[factions/zimari]] растворилась среди населения.
```

`lore-vault/episode-1/events/1969-disappearance.md`:
```markdown
---
id: 1969-disappearance
type: event
year: 1969
relations:
  - { type: occurred_at, target: places/school-47 }
  - { type: about, target: characters/zina-1969 }
---

# 1969 — пропавшая Зина

В мае 1969 года перед последним звонком из 11-А пропала Зина Соколова.
Списали на "переехала к бабушке". Никто не нашёл.

Алина Соколова — её внучка. Лицо Зины Алина видит в зеркалах Сна.
```

`lore-vault/episode-1/events/sashka-vanish.md`:
```markdown
---
id: sashka-vanish
type: event
year: 2008
month: май
relations:
  - { type: occurred_at, target: places/pustyr }
  - { type: about, target: characters/sashka }
  - { type: witnessed_by, target: characters/denis }
---

# Май 2008 — пропавший Сашка

Три дня назад. Сашка ушёл на пустырь с Денисом. Денис вернулся один — "Сашка свалил, я не знаю куда".
Игрок видел их вечером с третьего этажа.

С тех пор Сашка не появлялся. Его мама говорит "загулял". Игрок знает что нет.
```

- [ ] **Step 4.5: Create factions**

`lore-vault/episode-1/factions/zimari.md`:
```markdown
---
id: zimari
type: faction
name: Зимари
goal: "Открыть Дверь контролируемо, договориться с тем что за ней"
hierarchy:
  - Глядящие (новички)
  - Стоящие (прошли первое посвящение)
  - Ходячие (помнят сны)
  - Зрячий (один на школу)
relations:
  - { type: has_member, target: characters/denis }
  - { type: meets_at, target: places/pustyr }
---

# Зимари

Школьная секта, 4 уровня посвящения.
Цель: открыть Дверь в [[places/basement]] и договориться с тем что за ней.
Знают о цикле в 11 лет.
```

`lore-vault/episode-1/factions/storozha.md`:
```markdown
---
id: storozha
type: faction
name: Сторожа
goal: "Удерживать Дверь закрытой ещё на 11 лет"
relations:
  - { type: has_member, target: characters/belyaev }
  - { type: has_member, target: characters/zinaida }
---

# Сторожа

Никто не знает что они существуют. Беляев и Зинаида Сергеевна.
Удерживают [[places/basement]] закрытым.
```

- [ ] **Step 4.6: Commit**

```bash
git add lore-vault/
git commit -m "feat(lore): Episode 1 vault — 15 nodes (5 chars, 5 places, 3 events, 2 factions)"
```

---

### Task 5: Lore graph parser (build-time)

**Files:**
- Create: `scripts/build-lore-graph.ts`
- Create: `scripts/build-lore-graph.test.ts`
- Create: `src/lib/lore/lore-graph.ts`
- Create: `src/lib/lore/lore-graph.test.ts`
- Modify: `.gitignore` (add `src/lib/lore/generated/`)
- Install: `tsx` for prebuild

- [ ] **Step 5.1: Install tsx**

Run:
```bash
npm install --save-dev tsx
```

- [ ] **Step 5.2: Write the failing parser test `scripts/build-lore-graph.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';
import { parseLoreVault, type LoreGraph } from './build-lore-graph';
import path from 'node:path';

const VAULT_DIR = path.resolve(__dirname, '../lore-vault/episode-1');

describe('parseLoreVault', () => {
  it('parses episode-1 into a graph with ≥15 nodes', () => {
    const graph = parseLoreVault(VAULT_DIR);
    expect(graph.nodes.length).toBeGreaterThanOrEqual(15);
  });

  it('parses node frontmatter and assigns type', () => {
    const graph = parseLoreVault(VAULT_DIR);
    const alina = graph.nodes.find((n) => n.id === 'alina');
    expect(alina).toBeDefined();
    expect(alina!.type).toBe('character');
    expect(alina!.frontmatter.name).toBe('Алина Соколова');
  });

  it('extracts relations from frontmatter as edges', () => {
    const graph = parseLoreVault(VAULT_DIR);
    const edges = graph.edges.filter((e) => e.source === 'alina');
    expect(edges.length).toBeGreaterThan(0);
    expect(edges.some((e) => e.target === 'denis' && e.type === 'friend')).toBe(true);
  });

  it('extracts wiki-links from body as soft edges', () => {
    const graph = parseLoreVault(VAULT_DIR);
    const fromDenis = graph.edges.filter((e) => e.source === 'denis');
    expect(fromDenis.some((e) => e.target === 'pustyr')).toBe(true);
  });

  it('throws on broken wiki-link to unknown node', () => {
    expect(() => parseLoreVault(path.resolve(__dirname, '__fixtures__/vault-with-broken-link'))).toThrow(/unknown/i);
  });

  it('graph is JSON-serializable', () => {
    const graph = parseLoreVault(VAULT_DIR);
    expect(() => JSON.stringify(graph)).not.toThrow();
  });
});
```

(For the broken-link test, create `scripts/__fixtures__/vault-with-broken-link/foo.md` with content `[[bar]]` referring to non-existent `bar.md`.)

- [ ] **Step 5.3: Create fixture for broken-link test**

`scripts/__fixtures__/vault-with-broken-link/foo.md`:
```markdown
---
id: foo
type: character
---
# Foo
References [[bar]] which doesn't exist.
```

- [ ] **Step 5.4: Run — expect FAIL.**

- [ ] **Step 5.5: Implement `scripts/build-lore-graph.ts`**

```typescript
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

export interface LoreNode {
  id: string;
  type: 'character' | 'place' | 'event' | 'faction' | 'episode' | 'artifact' | 'ritual';
  filePath: string;
  frontmatter: Record<string, unknown>;
  body: string;
}

export interface LoreEdge {
  source: string;
  target: string;
  type: string;
  /** 'declared' = from frontmatter relations[]; 'mentioned' = from body wiki-links */
  source_kind: 'declared' | 'mentioned';
}

export interface LoreGraph {
  episodeId: string;
  generatedAt: string;
  nodes: LoreNode[];
  edges: LoreEdge[];
}

const WIKI_LINK_RE = /\[\[([^\]]+)\]\]/g;

export function parseLoreVault(vaultDir: string): LoreGraph {
  const files = listMarkdownFiles(vaultDir);
  const nodes: LoreNode[] = [];

  for (const f of files) {
    const raw = fs.readFileSync(f, 'utf8');
    const { data, content } = matter(raw);
    const id = (data.id as string | undefined) ?? path.basename(f, '.md');
    const type = (data.type as LoreNode['type'] | undefined) ?? 'character';
    nodes.push({ id, type, filePath: f, frontmatter: data, body: content });
  }

  const ids = new Set(nodes.map((n) => n.id));
  const edges: LoreEdge[] = [];

  for (const node of nodes) {
    // Declared edges via frontmatter `relations`
    const rels = (node.frontmatter.relations as Array<{ type: string; target: string }> | undefined) ?? [];
    for (const r of rels) {
      const target = stripPrefix(r.target);
      if (!ids.has(target)) {
        throw new Error(`Unknown relation target from ${node.id}: ${r.target}`);
      }
      edges.push({ source: node.id, target, type: r.type, source_kind: 'declared' });
    }

    // Mentioned edges via [[wiki-links]] in body
    for (const m of node.body.matchAll(WIKI_LINK_RE)) {
      const target = stripPrefix(m[1]);
      if (!ids.has(target)) {
        throw new Error(`Unknown wiki-link from ${node.id}: ${m[1]}`);
      }
      if (target === node.id) continue;
      // Dedup with declared
      if (!edges.some((e) => e.source === node.id && e.target === target)) {
        edges.push({ source: node.id, target, type: 'mentions', source_kind: 'mentioned' });
      }
    }
  }

  const episodeNode = nodes.find((n) => n.type === 'episode');
  const episodeId = (episodeNode?.id as string) ?? 'unknown';

  return { episodeId, generatedAt: new Date().toISOString(), nodes, edges };
}

function stripPrefix(target: string): string {
  // Accept both "characters/alina" and "alina"
  const parts = target.split('/');
  return parts[parts.length - 1];
}

function listMarkdownFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listMarkdownFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.md')) out.push(full);
  }
  return out;
}

// CLI entry — `npm run prebuild`
function main() {
  const vaultDir = path.resolve(__dirname, '../lore-vault/episode-1');
  const outDir = path.resolve(__dirname, '../src/lib/lore/generated');
  fs.mkdirSync(outDir, { recursive: true });
  const graph = parseLoreVault(vaultDir);
  const outPath = path.join(outDir, 'episode-1.graph.json');
  fs.writeFileSync(outPath, JSON.stringify(graph, null, 2));
  console.log(`Wrote ${graph.nodes.length} nodes / ${graph.edges.length} edges → ${outPath}`);
}

// Only run main when invoked directly, not when imported in tests
if (typeof require !== 'undefined' && require.main === module) {
  main();
}
```

- [ ] **Step 5.6: Run — expect parser tests PASS.**

- [ ] **Step 5.7: Run the build script manually**

```bash
npx tsx scripts/build-lore-graph.ts
```

Expected output: `Wrote 15 nodes / N edges → src/lib/lore/generated/episode-1.graph.json`

- [ ] **Step 5.8: Add `.gitignore` entry**

Append to `.gitignore`:
```
# Generated lore graphs (built from lore-vault/)
src/lib/lore/generated/
```

- [ ] **Step 5.9: Write the failing graph-API test `src/lib/lore/lore-graph.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';
import { loadGraph, getNode, getNeighbors, subgraphAround } from './lore-graph';

describe('lore-graph runtime API', () => {
  it('loads episode-1 graph', () => {
    const g = loadGraph('episode-1');
    expect(g.nodes.length).toBeGreaterThanOrEqual(15);
  });

  it('getNode returns node by id', () => {
    const alina = getNode('episode-1', 'alina');
    expect(alina?.frontmatter.name).toBe('Алина Соколова');
  });

  it('getNeighbors returns connected nodes', () => {
    const neighbors = getNeighbors('episode-1', 'alina');
    const denisIn = neighbors.some((n) => n.id === 'denis');
    expect(denisIn).toBe(true);
  });

  it('subgraphAround returns reachable nodes within depth', () => {
    const sub = subgraphAround('episode-1', 'alina', 1);
    expect(sub.nodes.some((n) => n.id === 'alina')).toBe(true);
    expect(sub.nodes.some((n) => n.id === 'denis')).toBe(true);
    expect(sub.nodes.length).toBeLessThan(loadGraph('episode-1').nodes.length);
  });
});
```

- [ ] **Step 5.10: Implement `src/lib/lore/lore-graph.ts`**

```typescript
import episode1Graph from './generated/episode-1.graph.json';
import type { LoreGraph, LoreNode } from '../../../scripts/build-lore-graph';

const REGISTRY: Record<string, LoreGraph> = {
  'episode-1': episode1Graph as LoreGraph,
};

export function loadGraph(episodeId: string): LoreGraph {
  const g = REGISTRY[episodeId];
  if (!g) throw new Error(`Unknown lore graph: ${episodeId}`);
  return g;
}

export function getNode(episodeId: string, nodeId: string): LoreNode | null {
  const g = loadGraph(episodeId);
  return g.nodes.find((n) => n.id === nodeId) ?? null;
}

export function getNeighbors(
  episodeId: string,
  nodeId: string,
  opts?: { edgeType?: string },
): LoreNode[] {
  const g = loadGraph(episodeId);
  const targetIds = new Set(
    g.edges
      .filter((e) =>
        (e.source === nodeId || e.target === nodeId) &&
        (!opts?.edgeType || e.type === opts.edgeType),
      )
      .map((e) => (e.source === nodeId ? e.target : e.source)),
  );
  return g.nodes.filter((n) => targetIds.has(n.id));
}

/**
 * BFS up to `depth` hops from rootId.
 * Returns a subgraph containing only reachable nodes and edges between them.
 */
export function subgraphAround(
  episodeId: string,
  rootId: string,
  depth = 2,
): LoreGraph {
  const g = loadGraph(episodeId);
  const visited = new Set<string>([rootId]);
  let frontier = new Set<string>([rootId]);

  for (let d = 0; d < depth; d++) {
    const next = new Set<string>();
    for (const id of frontier) {
      for (const e of g.edges) {
        if (e.source === id && !visited.has(e.target)) {
          visited.add(e.target);
          next.add(e.target);
        }
        if (e.target === id && !visited.has(e.source)) {
          visited.add(e.source);
          next.add(e.source);
        }
      }
    }
    frontier = next;
  }

  const nodes = g.nodes.filter((n) => visited.has(n.id));
  const edges = g.edges.filter((e) => visited.has(e.source) && visited.has(e.target));
  return { ...g, nodes, edges };
}
```

- [ ] **Step 5.11: Adjust tsconfig for JSON imports**

In `tsconfig.json` ensure `"resolveJsonModule": true` (already set ✓).

- [ ] **Step 5.12: Run — expect PASS.**

- [ ] **Step 5.13: Type-check + manual build verify**

```bash
npx tsc --noEmit
npm run prebuild
```

- [ ] **Step 5.14: Commit**

```bash
git add scripts/build-lore-graph.ts scripts/build-lore-graph.test.ts scripts/__fixtures__/
git add src/lib/lore/lore-graph.ts src/lib/lore/lore-graph.test.ts
git add .gitignore package.json package-lock.json
git commit -m "feat(lore): graph parser + runtime API (subgraph queries)"
```

---

### Task 6: Game Master prompt builder (using subgraph)

**Files:**
- Create: `src/lib/game-master-prompt.ts`
- Create: `src/lib/game-master-prompt.test.ts`

- [ ] **Step 6.1: Write failing tests**

```typescript
import { describe, it, expect } from 'vitest';
import { buildGMSystemBlocks, buildGMUserMessage } from './game-master-prompt';
import { loadGraph } from './lore/lore-graph';
import type { GMTurnRequest, EpisodeBeat } from './episode-types';

const graph = loadGraph('episode-1');

const beat: EpisodeBeat = {
  id: 1,
  world: 'явь',
  type: 'opening',
  title: 'Перемена',
  narration: 'Ты сидишь в классе 11-А.',
  choices: [],
  allowCustom: true,
  dangerLevel: 0,
  nextBeatIds: [2],
  activeNodeIds: ['alina', 'denis'],
};

const req: GMTurnRequest = {
  sessionId: 's1',
  episodeId: 'episode-1',
  beatId: 1,
  action: { kind: 'custom', text: 'Подойти к Алине' },
  traits: { loyalty: 5, pragmatism: 5, empathy: 5, violence: 3, risk_taking: 5, moral_flexibility: 5 },
  tags: [],
};

describe('GM system blocks', () => {
  it('returns cacheable + non-cacheable blocks', () => {
    const blocks = buildGMSystemBlocks({ graph, beat });
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    const cached = blocks.filter((b) => b.cache_control);
    expect(cached.length).toBeGreaterThanOrEqual(1);
  });

  it('includes only subgraph around active nodes (not full graph)', () => {
    const blocks = buildGMSystemBlocks({ graph, beat });
    const text = blocks.map((b) => b.text).join('\n');
    // Active nodes present
    expect(text).toContain('Алина Соколова');
    expect(text).toContain('Денис Волков');
    // Distant node should NOT be in 1-hop subgraph (e.g. Радуга is just gopniks, no relation to alina/denis)
    // (This test is brittle if relations change — adjust based on actual lore-vault structure)
  });

  it('caches lore block, not beat block', () => {
    const blocks = buildGMSystemBlocks({ graph, beat });
    const loreBlock = blocks.find((b) => b.text.includes('ЛОР'));
    const beatBlock = blocks.find((b) => b.text.includes('ТЕКУЩАЯ СЦЕНА'));
    expect(loreBlock?.cache_control).toEqual({ type: 'ephemeral' });
    expect(beatBlock?.cache_control).toBeUndefined();
  });
});

describe('GM user message', () => {
  it('marks custom action with [CUSTOM]', () => {
    expect(buildGMUserMessage(req)).toContain('[CUSTOM]');
  });
  it('marks choice action without [CUSTOM]', () => {
    expect(buildGMUserMessage({ ...req, action: { kind: 'choice', choiceId: '1a' } })).not.toContain('[CUSTOM]');
  });
});
```

- [ ] **Step 6.2: Run — expect FAIL.**

- [ ] **Step 6.3: Implement `src/lib/game-master-prompt.ts`**

```typescript
import type { EpisodeBeat, GMTurnRequest } from './episode-types';
import type { LoreGraph, LoreNode } from '../../scripts/build-lore-graph';
import { subgraphAround } from './lore/lore-graph';

export interface AnthropicTextBlock {
  type: 'text';
  text: string;
  cache_control?: { type: 'ephemeral' };
}

/**
 * Build system blocks for Anthropic Messages API.
 * Cacheable prefix = subgraph + tonal directives (changes ~once per scene cluster).
 * Non-cached suffix = current beat narration (changes every turn).
 */
export function buildGMSystemBlocks(params: {
  graph: LoreGraph;
  beat: EpisodeBeat;
}): AnthropicTextBlock[] {
  const { graph, beat } = params;

  // Gather subgraphs around each active node, dedupe
  const seen = new Set<string>();
  for (const nodeId of beat.activeNodeIds) {
    const sub = subgraphAround(graph.episodeId, nodeId, 2);
    for (const n of sub.nodes) seen.add(n.id);
  }
  // Always include episode metadata + factions
  for (const n of graph.nodes) {
    if (n.type === 'episode' || n.type === 'faction') seen.add(n.id);
  }

  const focusedNodes = graph.nodes.filter((n) => seen.has(n.id));
  const loreText = renderLoreSubgraph(focusedNodes, graph);
  const beatText = renderBeatContext(beat);

  return [
    { type: 'text', text: loreText, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: beatText },
  ];
}

function renderLoreSubgraph(nodes: LoreNode[], graph: LoreGraph): string {
  const episode = nodes.find((n) => n.type === 'episode');
  const tonal = (episode?.frontmatter.tonal_directives as string[] | undefined) ?? [];

  const characters = nodes
    .filter((n) => n.type === 'character')
    .map((n) => `### ${n.frontmatter.name as string} (${n.id})\n${n.body.trim()}`)
    .join('\n\n');

  const places = nodes
    .filter((n) => n.type === 'place')
    .map((n) => `### ${n.frontmatter.name as string} (${n.id})\n${n.body.trim()}`)
    .join('\n\n');

  const events = nodes
    .filter((n) => n.type === 'event')
    .map((n) => `### ${n.frontmatter.name ?? n.id} (${n.id})\n${n.body.trim()}`)
    .join('\n\n');

  const factions = nodes
    .filter((n) => n.type === 'faction')
    .map((n) => `### ${n.frontmatter.name as string} (${n.id})\n${n.body.trim()}`)
    .join('\n\n');

  return [
    '# СИСТЕМНЫЙ ЛОР — держи в голове, но игроку прямо не объясняй',
    '',
    '## Тон',
    ...tonal.map((t) => `- ${t}`),
    '',
    '## Персонажи (в этой сцене и связанные)',
    characters,
    '',
    '## Места',
    places,
    '',
    '## События',
    events,
    '',
    '## Фракции',
    factions,
    '',
    '## Формат ответа',
    'СТРОГО JSON со схемой GMTurnResponse:',
    '{ "valid": bool, "reason"?: string, "narration": string, "npcReaction"?: string, "traitEffects": [{"trait": string, "delta": number}], "tagsAdded": string[], "cardsUnlocked": [], "dangerLevel": 0..10, "died": bool, "nextBeatId": number | null }',
    'Если valid=false — narration пустая, reason заполнен.',
    'danger_level >= 7 в Сне = смерть возможна.',
  ].join('\n');
}

function renderBeatContext(beat: EpisodeBeat): string {
  return [
    '## ТЕКУЩАЯ СЦЕНА',
    `Мир: ${beat.world}`,
    `Бит ${beat.id} — ${beat.title} (тип: ${beat.type})`,
    `Базовый dangerLevel: ${beat.dangerLevel}/10`,
    `Активные узлы: ${beat.activeNodeIds.join(', ')}`,
    '',
    'Нарратив, который игрок только что прочёл:',
    beat.narration,
  ].join('\n');
}

export function buildGMUserMessage(req: GMTurnRequest): string {
  const traitLine = `Трейты: ${JSON.stringify(req.traits)}; Теги: ${JSON.stringify(req.tags)}`;
  if (req.action.kind === 'choice') {
    return [`Игрок выбрал заготовленный choice id=${req.action.choiceId}`, traitLine].join('\n');
  }
  return [`[CUSTOM] Игрок написал свободное действие:`, `"${req.action.text}"`, traitLine].join('\n');
}
```

- [ ] **Step 6.4: Run — expect PASS.**

- [ ] **Step 6.5: Commit**

```bash
git add src/lib/game-master-prompt.ts src/lib/game-master-prompt.test.ts
git commit -m "feat(gm): prompt builder uses subgraph around active nodes"
```

---

### Task 7: Anthropic client with prompt caching

**Files:**
- Create: `src/lib/anthropic-client.ts`
- Create: `src/lib/anthropic-client.test.ts`
- Modify: `package.json` (Anthropic SDK)

- [ ] **Step 7.1: Install SDK**

```bash
npm install @anthropic-ai/sdk@latest
```

- [ ] **Step 7.2: Write failing tests**

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { callGameMaster } from './anthropic-client';
import type { AnthropicTextBlock } from './game-master-prompt';

describe('callGameMaster', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.ANTHROPIC_API_KEY = 'sk-test-xxx';
  });

  it('throws when no API key', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    await expect(
      callGameMaster({ systemBlocks: [{ type: 'text', text: 'sys' }], userMessage: 'hi' }),
    ).rejects.toThrow(/ANTHROPIC_API_KEY/);
  });

  it('parses valid JSON response from model', async () => {
    const fake = mockAnthropic({
      content: [{ type: 'text', text: '{"valid":true,"narration":"ok","traitEffects":[],"tagsAdded":[],"cardsUnlocked":[],"dangerLevel":0,"died":false,"nextBeatId":2}' }],
      usage: { input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 80, cache_read_input_tokens: 0 },
    });
    const res = await callGameMaster({
      systemBlocks: [{ type: 'text', text: 'sys', cache_control: { type: 'ephemeral' } }] as AnthropicTextBlock[],
      userMessage: 'действие',
      _client: fake,
    });
    expect(res.response.valid).toBe(true);
    expect(res.usage.cacheCreationTokens).toBe(80);
  });

  it('rejects non-JSON content', async () => {
    const fake = mockAnthropic({
      content: [{ type: 'text', text: 'sorry I cannot' }],
      usage: { input_tokens: 10, output_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
    });
    await expect(
      callGameMaster({
        systemBlocks: [{ type: 'text', text: 'sys' }],
        userMessage: 'hi',
        _client: fake,
      }),
    ).rejects.toThrow(/JSON/);
  });
});

function mockAnthropic(stub: { content: { type: 'text'; text: string }[]; usage: Record<string, number> }) {
  return {
    messages: { create: vi.fn().mockResolvedValue(stub) },
  };
}
```

- [ ] **Step 7.3: Run — expect FAIL.**

- [ ] **Step 7.4: Implement `src/lib/anthropic-client.ts`**

```typescript
import Anthropic from '@anthropic-ai/sdk';
import type { GMTurnResponse } from './episode-types';
import type { AnthropicTextBlock } from './game-master-prompt';

const MODEL = 'claude-haiku-4-5-20251001';
const MAX_TOKENS = 600;

export interface CallGameMasterParams {
  systemBlocks: AnthropicTextBlock[];
  userMessage: string;
  /** Test injection — production never passes this */
  _client?: unknown;
}

export interface CallGameMasterResult {
  response: GMTurnResponse;
  usage: {
    inputTokens: number;
    outputTokens: number;
    cacheCreationTokens: number;
    cacheReadTokens: number;
  };
  costUsd: number;
}

export async function callGameMaster(params: CallGameMasterParams): Promise<CallGameMasterResult> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!params._client && !key) {
    throw new Error('ANTHROPIC_API_KEY is not set');
  }

  const client = (params._client as Anthropic) ?? new Anthropic({ apiKey: key });

  const result: any = await (client as Anthropic).messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: params.systemBlocks as never,
    messages: [{ role: 'user', content: params.userMessage }],
  } as never);

  const firstBlock = result.content?.[0];
  const text = firstBlock?.type === 'text' ? firstBlock.text : '';
  if (!text) throw new Error('Empty response from Game Master');

  let parsed: GMTurnResponse;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`Game Master did not return JSON: ${text.slice(0, 200)}`);
  }

  const usage = result.usage ?? {};
  const inputTokens = Number(usage.input_tokens ?? 0);
  const outputTokens = Number(usage.output_tokens ?? 0);
  const cacheCreationTokens = Number(usage.cache_creation_input_tokens ?? 0);
  const cacheReadTokens = Number(usage.cache_read_input_tokens ?? 0);

  return {
    response: parsed,
    usage: { inputTokens, outputTokens, cacheCreationTokens, cacheReadTokens },
    costUsd: estimateCost({ inputTokens, outputTokens, cacheCreationTokens, cacheReadTokens }),
  };
}

// Haiku 4.5: $1/M input, $5/M output, cache_creation 1.25x, cache_read 0.10x
function estimateCost(t: { inputTokens: number; outputTokens: number; cacheCreationTokens: number; cacheReadTokens: number }): number {
  const fresh = (t.inputTokens - t.cacheCreationTokens - t.cacheReadTokens) * 1.0;
  const create = t.cacheCreationTokens * 1.25;
  const read = t.cacheReadTokens * 0.1;
  const out = t.outputTokens * 5.0;
  return (fresh + create + read + out) / 1_000_000;
}
```

- [ ] **Step 7.5: Run — expect PASS.**

- [ ] **Step 7.6: Commit**

```bash
git add src/lib/anthropic-client.ts src/lib/anthropic-client.test.ts package.json package-lock.json
git commit -m "feat(ai): Anthropic SDK wrapper + cost estimation + JSON parsing"
```

---

### Task 8: GM endpoint route handler

**Files:**
- Create: `src/app/api/gm-turn/route.ts`
- Create: `src/app/api/gm-turn/route.test.ts`

- [ ] **Step 8.1: Write failing tests**

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from './route';

vi.mock('@/lib/anthropic-client', () => ({
  callGameMaster: vi.fn(),
}));

import { callGameMaster } from '@/lib/anthropic-client';

describe('POST /api/gm-turn', () => {
  beforeEach(() => vi.resetAllMocks());

  it('returns 400 for malformed body', async () => {
    const req = new Request('http://test/api/gm-turn', { method: 'POST', body: JSON.stringify({ nope: true }) });
    const res = await POST(req as never);
    expect(res.status).toBe(400);
  });

  it('returns GM response on valid request', async () => {
    (callGameMaster as ReturnType<typeof vi.fn>).mockResolvedValue({
      response: {
        valid: true,
        narration: 'Алина смотрит на тебя долго.',
        traitEffects: [{ trait: 'empathy', delta: 1 }],
        tagsAdded: ['curious'],
        cardsUnlocked: [],
        dangerLevel: 0,
        died: false,
        nextBeatId: 2,
      },
      usage: { inputTokens: 100, outputTokens: 50, cacheCreationTokens: 80, cacheReadTokens: 0 },
      costUsd: 0.0003,
    });
    const req = new Request('http://test/api/gm-turn', {
      method: 'POST',
      body: JSON.stringify({
        sessionId: 's1',
        episodeId: 'episode-1',
        beatId: 1,
        action: { kind: 'custom', text: 'Подойти к Алине' },
        traits: { loyalty: 5, pragmatism: 5, empathy: 5, violence: 3, risk_taking: 5, moral_flexibility: 5 },
        tags: [],
      }),
    });
    const res = await POST(req as never);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.response.valid).toBe(true);
  });
});
```

- [ ] **Step 8.2: Run — expect FAIL.**

- [ ] **Step 8.3: Implement `src/app/api/gm-turn/route.ts`**

```typescript
import { NextResponse } from 'next/server';
import { callGameMaster } from '@/lib/anthropic-client';
import { buildGMSystemBlocks, buildGMUserMessage } from '@/lib/game-master-prompt';
import { loadGraph } from '@/lib/lore/lore-graph';
import type { GMTurnRequest, EpisodeBeat } from '@/lib/episode-types';

// Stub beat lookup — Sprint 2 replaces with full episode beats from DB
function lookupBeat(episodeId: string, beatId: number): EpisodeBeat | null {
  if (episodeId !== 'episode-1') return null;
  return {
    id: beatId,
    world: 'явь',
    type: 'opening',
    title: `Бит ${beatId}`,
    narration: 'Школа №47. Май 2008. (Заглушка — наполнение в Sprint 2.)',
    choices: [],
    allowCustom: true,
    dangerLevel: 0,
    nextBeatIds: [beatId + 1],
    activeNodeIds: ['alina', 'denis'],
  };
}

function isValidRequest(body: unknown): body is GMTurnRequest {
  if (!body || typeof body !== 'object') return false;
  const b = body as Record<string, unknown>;
  return (
    typeof b.sessionId === 'string' &&
    typeof b.episodeId === 'string' &&
    typeof b.beatId === 'number' &&
    typeof b.action === 'object' &&
    typeof b.traits === 'object'
  );
}

export async function POST(req: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  if (!isValidRequest(body)) {
    return NextResponse.json({ error: 'invalid_request_shape' }, { status: 400 });
  }

  let graph;
  try {
    graph = loadGraph(body.episodeId);
  } catch {
    return NextResponse.json({ error: 'unknown_episode' }, { status: 404 });
  }

  const beat = lookupBeat(body.episodeId, body.beatId);
  if (!beat) {
    return NextResponse.json({ error: 'unknown_beat' }, { status: 404 });
  }

  try {
    const systemBlocks = buildGMSystemBlocks({ graph, beat });
    const userMessage = buildGMUserMessage(body);
    const result = await callGameMaster({ systemBlocks, userMessage });
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'gm_error';
    return NextResponse.json({ error: 'gm_failure', detail: msg }, { status: 500 });
  }
}
```

- [ ] **Step 8.4: Run — expect PASS.**

- [ ] **Step 8.5: Type-check + Next build**

```bash
npx tsc --noEmit
npm run build
```

Expected: 0 errors. Build succeeds. (`prebuild` script runs `tsx scripts/build-lore-graph.ts` first to regenerate JSON.)

- [ ] **Step 8.6: Commit**

```bash
git add src/app/api/gm-turn/
git commit -m "feat(api): /api/gm-turn unified Game Master endpoint"
```

---

### Task 9: Database migration (namespaced `f8_` prefix to MyReply project)

**Files:**
- Create: `supabase/migrations/0001_f8_episodes_and_cards.sql`

> **WARNING:** This applies to the shared MyReply Supabase project `qlttwkntbfwwvejwcfqp`. All tables have `f8_` prefix to avoid namespace collision. **Do NOT touch existing MyReply tables.**

- [ ] **Step 9.1: Write the migration**

`supabase/migrations/0001_f8_episodes_and_cards.sql`:
```sql
-- 8FATES Sprint 1 — schema migration
-- Co-exists with MyReply tables in project qlttwkntbfwwvejwcfqp.
-- All 8FATES tables prefixed `f8_` to keep namespaces clean.

-- Episodes
create table if not exists f8_episodes (
  id text primary key,
  episode_number integer default 1,
  season_number integer default 1,
  title text not null,
  subtitle text,
  setting text,
  year text,
  themes text[] default '{}',
  beats jsonb not null default '[]'::jsonb,
  ending_types jsonb not null default '[]'::jsonb,
  cover_image_url text,
  cover_gradient text,
  lore_graph_id text,
  release_date date,
  status text default 'draft',
  active boolean default false,
  created_at timestamptz default now()
);

-- Game sessions
create table if not exists f8_game_sessions (
  id uuid primary key default gen_random_uuid(),
  episode_id text references f8_episodes(id),
  current_world text default 'явь',
  current_beat_id integer default 1,
  traits jsonb not null,
  choice_history jsonb not null default '[]',
  tags text[] default '{}',
  collected_cards jsonb default '[]',
  ending_type text,
  ending_data jsonb,
  run_status text default 'active',
  dream_deaths integer default 0,
  started_at timestamptz default now(),
  ended_at timestamptz,
  fingerprint text
);

create index if not exists idx_f8_sessions_episode on f8_game_sessions(episode_id);
create index if not exists idx_f8_sessions_date on f8_game_sessions(started_at);
create index if not exists idx_f8_sessions_status on f8_game_sessions(run_status);

-- Collected cards
create table if not exists f8_collected_cards (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references f8_game_sessions(id) on delete cascade,
  episode_id text references f8_episodes(id),
  card_type text not null check (card_type in ('npc','place','artifact','ritual','memory')),
  card_id text not null,
  collected_at timestamptz default now()
);

create index if not exists idx_f8_cards_session on f8_collected_cards(session_id);
create index if not exists idx_f8_cards_episode on f8_collected_cards(episode_id);

-- Dream rooms (shipped empty; populated by Sprint 3+)
create table if not exists f8_dream_rooms (
  id uuid primary key default gen_random_uuid(),
  episode_id text references f8_episodes(id),
  beat_id integer not null,
  scheduled_at timestamptz not null,
  max_participants integer default 50,
  participants jsonb default '[]',
  created_at timestamptz default now()
);

create index if not exists idx_f8_rooms_episode on f8_dream_rooms(episode_id);
create index if not exists idx_f8_rooms_time on f8_dream_rooms(scheduled_at);

-- AI usage tracking
create table if not exists f8_ai_usage (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references f8_game_sessions(id) on delete set null,
  endpoint text not null,
  model text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_creation_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cost_usd numeric(10, 6) not null default 0,
  created_at timestamptz default now()
);

create index if not exists idx_f8_usage_session on f8_ai_usage(session_id);
create index if not exists idx_f8_usage_created on f8_ai_usage(created_at);

-- Daily aggregate stats (read-only public)
create table if not exists f8_daily_stats (
  id uuid primary key default gen_random_uuid(),
  episode_id text references f8_episodes(id),
  date date not null,
  total_players integer default 0,
  total_completed integer default 0,
  total_died integer default 0,
  ending_distribution jsonb not null default '[]',
  updated_at timestamptz default now(),
  unique(episode_id, date)
);

-- Newspapers (Living World — Sprint 3+)
create table if not exists f8_newspapers (
  id uuid primary key default gen_random_uuid(),
  episode_id text references f8_episodes(id),
  day_number integer not null,
  headline text not null,
  content text not null,
  published_at timestamptz default now(),
  unique(episode_id, day_number)
);

-- RLS
alter table f8_episodes enable row level security;
alter table f8_game_sessions enable row level security;
alter table f8_collected_cards enable row level security;
alter table f8_dream_rooms enable row level security;
alter table f8_ai_usage enable row level security;
alter table f8_daily_stats enable row level security;
alter table f8_newspapers enable row level security;

-- Public read for content tables
create policy "f8 episodes readable" on f8_episodes for select using (true);
create policy "f8 sessions readable" on f8_game_sessions for select using (true);
create policy "f8 sessions insertable" on f8_game_sessions for insert with check (true);
create policy "f8 cards readable" on f8_collected_cards for select using (true);
create policy "f8 cards insertable" on f8_collected_cards for insert with check (true);
create policy "f8 dream rooms readable" on f8_dream_rooms for select using (true);
create policy "f8 daily stats readable" on f8_daily_stats for select using (true);
create policy "f8 newspapers readable" on f8_newspapers for select using (true);
-- AI usage: no public read (internal cost tracking)
create policy "f8 ai usage internal" on f8_ai_usage for select using (false);
```

- [ ] **Step 9.2: Apply migration via Supabase MCP**

Use tool `mcp__12e230d3-23c4-49d2-a3ee-a7e528c50a1d__apply_migration` with:
- `project_id`: `qlttwkntbfwwvejwcfqp` (MyReply project — shared with 8FATES)
- `name`: `0001_f8_episodes_and_cards`
- `query`: contents of the SQL file above

- [ ] **Step 9.3: Verify migration**

Use `mcp__12e230d3-23c4-49d2-a3ee-a7e528c50a1d__list_tables` with `project_id=qlttwkntbfwwvejwcfqp`, expecting all `f8_*` tables present alongside MyReply tables (untouched).

- [ ] **Step 9.4: Seed Episode 1 stub row**

Use `mcp__12e230d3-23c4-49d2-a3ee-a7e528c50a1d__execute_sql` with:
```sql
insert into f8_episodes (id, episode_number, season_number, title, subtitle, year, themes, lore_graph_id, status)
values ('episode-1', 1, 1, 'Последний звонок', 'Школа №47. Май 2008. Перед выпускным кто-то пропал.', '2008', array['секта','сны','школа'], 'episode-1', 'draft')
on conflict (id) do nothing;
```

- [ ] **Step 9.5: Commit**

```bash
git add supabase/migrations/
git commit -m "feat(db): f8_ prefixed schema (episodes, sessions, cards, dream rooms, ai usage)"
```

---

### Task 10: Integration smoke test (live API)

**Files:**
- Create: `scripts/smoke-gm-turn.ts`

- [ ] **Step 10.1: Write the smoke script**

```typescript
/**
 * Manual smoke — hits live /api/gm-turn with real Anthropic key.
 * Run with: npx tsx scripts/smoke-gm-turn.ts
 * Requires: ANTHROPIC_API_KEY in .env.local and dev server on :3003
 */
const PORT = process.env.PORT || 3003;
const URL = `http://localhost:${PORT}/api/gm-turn`;

async function main() {
  const res = await fetch(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: 'smoke-1',
      episodeId: 'episode-1',
      beatId: 1,
      action: { kind: 'custom', text: 'Подойти к Алине и тихо спросить, что случилось' },
      traits: { loyalty: 5, pragmatism: 5, empathy: 5, violence: 3, risk_taking: 5, moral_flexibility: 5 },
      tags: [],
    }),
  });
  const data = await res.json();
  console.log(JSON.stringify(data, null, 2));
  if (!res.ok) process.exit(1);
  if (typeof data?.response?.valid !== 'boolean') {
    console.error('Bad response shape');
    process.exit(1);
  }
  if (!data?.response?.narration) {
    console.error('Empty narration');
    process.exit(1);
  }
  console.log('---');
  console.log('SMOKE OK. cost_usd =', data.costUsd);
  console.log('cache_creation_tokens =', data.usage.cacheCreationTokens);
  console.log('cache_read_tokens =', data.usage.cacheReadTokens);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
```

- [ ] **Step 10.2: Start dev server**

Use `mcp__Claude_Preview__preview_start` with `name=8fates-dev`.

- [ ] **Step 10.3: Run smoke twice**

```bash
npx tsx scripts/smoke-gm-turn.ts
# wait 2 seconds
npx tsx scripts/smoke-gm-turn.ts
```

Expected:
- HTTP 200 both times
- `response.valid` is boolean, `response.narration` non-empty Russian text in King-style
- **First run:** `cache_creation_tokens > 0`, `cache_read_tokens = 0`
- **Second run:** `cache_creation_tokens = 0`, `cache_read_tokens > 0` (cache hit, big cost drop)
- `costUsd < $0.01` per call

- [ ] **Step 10.4: Commit**

```bash
git add scripts/smoke-gm-turn.ts
git commit -m "test: manual smoke for /api/gm-turn (verifies prompt caching)"
```

---

## Sprint 1 Done Criteria

- [ ] `npm test` — all unit tests pass (28+ tests)
- [ ] `npx tsc --noEmit` — 0 type errors
- [ ] `npm run build` — Next build succeeds (includes prebuild lore graph generation)
- [ ] Smoke script returns valid GM response with prompt caching working (second call hits cache)
- [ ] DB migration applied to MyReply Supabase project (`qlttwkntbfwwvejwcfqp`) with `f8_` prefix, MyReply tables untouched
- [ ] Episode 1 row seeded in `f8_episodes`
- [ ] Lore graph has 15+ nodes parsed from vault
- [ ] All commits on `main`, clean working tree
- [ ] Old endpoints (`validate-action`, `generate-ending`) still operational

## What we deliberately did NOT do in Sprint 1

- Replace `demo-story.ts` with full Episode 1 beats (Sprint 2)
- Refactor `play/` UI to use `/api/gm-turn` (Sprint 2)
- Add `activeNodeIds` to every beat (Sprint 2 — full episode authoring)
- Build Connections Map UI from graph (Sprint 3)
- Build share-card generator (Sprint 3)
- Implement shared dream rooms with Realtime (Sprint 3+)
- Card collection UI (Sprint 3)
- Push notifications (Sprint 3)
- Pricing / Gumroad integration (Sprint 4)
- Migrate 8FATES from shared MyReply project to dedicated Supabase project (later — when ready to pay $10/mo)

## Next plan

After Sprint 1 closes:
1. Brainstorm Sprint 2 scope (Episode 1 content + UI cutover)
2. Write `docs/plans/YYYY-MM-DD-sprint2-episode-1-content.md`
3. Repeat.

---

## Approval

**Awaiting:** Босс greenlight (after он прочёл этот файл, либо доверяет и пускает execution).

When approved, execute via `superpowers:subagent-driven-development` — one fresh subagent per task, two-stage review.
