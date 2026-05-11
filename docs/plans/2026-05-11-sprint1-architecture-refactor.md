# Sprint 1 — Architecture Refactor Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor 8FATES MVP onto v2 architecture — typed Episode model, Lore Bible system, Game Master AI endpoint with Anthropic prompt caching, and Sleep/Death game mechanic. Old endpoints remain operational alongside new ones; UI cutover happens in Sprint 2.

**Architecture:** Pure functions for game state (testable). Single `/api/gm-turn` endpoint replaces `/api/validate-action` and `/api/generate-ending` (Game Master pattern). Lore Bible lives in TypeScript module (not DB) for type safety and prompt-caching stability. Database migrates `stories → episodes`, adds `collected_cards`, `dream_rooms`, `ai_usage`. Sleep mechanic introduces `currentWorld: 'явь' | 'сон'` and `dangerLevel` on beats.

**Tech Stack:**
- Next.js 16 (App Router) + React 19 + TypeScript 5.9 (strict)
- Supabase (Postgres + Realtime) — schema migrated via SQL
- Anthropic SDK (`@anthropic-ai/sdk`) for Claude Haiku 4.5 + prompt caching
- **Vitest** (new) for unit tests — fastest Vite-native runner, native ESM
- Existing: framer-motion, lucide-react, clsx, tailwind-merge

**Scope guardrails:**
- DO NOT remove old `/api/validate-action` or `/api/generate-ending` yet. Sprint 2 deletes them after UI cutover.
- DO NOT rewrite UI in Sprint 1. UI changes are Sprint 2/3.
- DO NOT seed full Episode 1 content. Stub content only — full beats are Sprint 2.
- DO NOT implement shared dreams. Personal sleep mechanic only. Shared rooms = Sprint 3+.

**Reference spec:** [`docs/specs/2026-05-11-8fates-redesign.md`](../specs/2026-05-11-8fates-redesign.md)

---

## File Map

### Files to create

| Path | Responsibility |
|---|---|
| `vitest.config.ts` | Vitest configuration |
| `src/test/setup.ts` | Test setup (env, mocks) |
| `src/lib/episode-types.ts` | New types: Episode, World, GMTurnRequest, GMTurnResponse, Card |
| `src/lib/lore/episode-1.ts` | Lore Bible for Episode 1 "Последний звонок" |
| `src/lib/lore/index.ts` | Lore registry + loader |
| `src/lib/sleep-mechanic.ts` | Pure functions: world transition, death-stake check |
| `src/lib/sleep-mechanic.test.ts` | Unit tests for sleep mechanic |
| `src/lib/lore/lore-loader.test.ts` | Unit tests for lore loader |
| `src/lib/anthropic-client.ts` | Anthropic SDK wrapper with prompt-caching helpers |
| `src/lib/anthropic-client.test.ts` | Mocked tests for caching headers |
| `src/lib/game-master-prompt.ts` | GM prompt builder (pure function) |
| `src/lib/game-master-prompt.test.ts` | Unit tests for prompt builder |
| `src/app/api/gm-turn/route.ts` | New unified GM endpoint |
| `supabase/migrations/0001_episodes_and_cards.sql` | Schema migration |

### Files to modify

| Path | Why |
|---|---|
| `package.json` | Add vitest, @anthropic-ai/sdk, dev script `test` |
| `src/lib/types.ts` | Re-export from `episode-types.ts` for backwards compat (UI still uses old import) |
| `src/lib/game-engine.ts` | Add `currentWorld` to session, expose `applyGMTurn` helper |

### Files to leave untouched in Sprint 1
- `src/lib/demo-story.ts` — replaced in Sprint 2
- `src/app/page.tsx`, `src/app/play/page.tsx`, `src/app/ending/page.tsx`, `src/app/world/page.tsx` — UI work is Sprint 2
- `src/app/api/validate-action/route.ts`, `src/app/api/generate-ending/route.ts` — deprecated in Sprint 2

---

## Chunk 1: Sprint 1 — Foundation, GM endpoint, Sleep mechanic

### Task 1: Test infrastructure (Vitest)

**Files:**
- Create: `vitest.config.ts`
- Create: `src/test/setup.ts`
- Modify: `package.json` (add devDeps + script)

- [ ] **Step 1.1: Install Vitest and Testing Library**

Run:
```bash
cd D:\PROJECTS\8FATES
npm install --save-dev vitest@^2 @vitest/ui happy-dom
```

Expected: packages added, no peer-dep warnings critical.

- [ ] **Step 1.2: Add `vitest.config.ts`**

Create file with:
```typescript
import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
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
// Test setup — runs before each suite.
// Ensure AI keys are absent in tests; mock all HTTP at call sites.
beforeEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.OPENAI_API_KEY;
});
```

- [ ] **Step 1.4: Add `test` script to `package.json`**

Modify `scripts` in `package.json`:
```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 1.5: Write smoke test**

Create `src/test/smoke.test.ts`:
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

Expected: 1 test passes. No failures.

- [ ] **Step 1.7: Commit**

```bash
git add vitest.config.ts src/test/ package.json package-lock.json
git commit -m "test: bootstrap vitest with happy-dom"
```

---

### Task 2: Extended types (Episode, World, GMTurn)

**Files:**
- Create: `src/lib/episode-types.ts`
- Modify: `src/lib/types.ts` (re-export new types)
- Create: `src/lib/episode-types.test.ts`

- [ ] **Step 2.1: Write the failing test**

Create `src/lib/episode-types.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import type { Episode, World, GMTurnRequest, GMTurnResponse, Card } from './episode-types';
import { isAlive, WORLDS } from './episode-types';

describe('episode types', () => {
  it('exposes WORLDS constant', () => {
    expect(WORLDS).toEqual(['явь', 'сон']);
  });

  it('isAlive returns false for run_status died', () => {
    expect(isAlive({ run_status: 'died' } as never)).toBe(false);
  });

  it('isAlive returns true for run_status active', () => {
    expect(isAlive({ run_status: 'active' } as never)).toBe(true);
  });
});
```

- [ ] **Step 2.2: Run — expect failure**

Run: `npm test`
Expected: FAIL — module `./episode-types` not found.

- [ ] **Step 2.3: Create `src/lib/episode-types.ts`**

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

// Beat extended with world + danger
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
  /** 0–10. >= 7 in dream = death possible on bad choice */
  dangerLevel: number;
  /** beats that follow; if length > 1, NPC/RNG picks. Empty = ending beat */
  nextBeatIds: number[];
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
  /** Path to lore bible export — not embedded in episode for type safety */
  loreBibleId: string;
}

// GM endpoint contracts
export interface GMTurnRequest {
  sessionId: string;
  episodeId: string;
  beatId: number;
  /** Either a structured choice OR a custom free-form action */
  action: { kind: 'choice'; choiceId: string } | { kind: 'custom'; text: string };
  /** Current traits to inform validation */
  traits: Traits;
  tags: string[];
}

export interface GMTurnResponse {
  /** Was the action allowed in this world/scene? */
  valid: boolean;
  /** Why not (only when valid=false) — friendly 1-sentence */
  reason?: string;
  /** AI-generated continuation narration in King-style prose */
  narration: string;
  /** What NPCs said/did in response */
  npcReaction?: string;
  /** Trait deltas this turn */
  traitEffects: TraitEffect[];
  /** Tags added to player */
  tagsAdded: string[];
  /** Cards unlocked this turn */
  cardsUnlocked: Card[];
  /** 0–10 estimated current danger */
  dangerLevel: number;
  /** Did the player die this turn? */
  died: boolean;
  /** Which beat to go to next; null = stay/wait for next user action */
  nextBeatId: number | null;
}

// Extended session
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

Append to `src/lib/types.ts`:
```typescript
// v2 types (Sprint 1 — re-export to keep import paths stable for UI)
export type { Episode, EpisodeBeat, EpisodeSession, World, RunStatus, Card, CardType, GMTurnRequest, GMTurnResponse } from './episode-types';
export { WORLDS, isAlive } from './episode-types';
```

- [ ] **Step 2.5: Run — expect pass**

Run: `npm test`
Expected: PASS (smoke + episode types).

- [ ] **Step 2.6: Type-check the project**

Run: `npx tsc --noEmit`
Expected: 0 errors.

- [ ] **Step 2.7: Commit**

```bash
git add src/lib/episode-types.ts src/lib/episode-types.test.ts src/lib/types.ts
git commit -m "feat(types): add Episode/World/GMTurn type system"
```

---

### Task 3: Sleep mechanic (pure functions, TDD)

**Files:**
- Create: `src/lib/sleep-mechanic.ts`
- Create: `src/lib/sleep-mechanic.test.ts`

- [ ] **Step 3.1: Write the failing tests**

Create `src/lib/sleep-mechanic.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import {
  transitionWorld,
  applyDeathStake,
  shouldDieOnAction,
} from './sleep-mechanic';
import type { EpisodeSession, EpisodeBeat } from './episode-types';

const baseSession: EpisodeSession = {
  id: 's1',
  episodeId: 'ep-1',
  startedAt: new Date().toISOString(),
  currentWorld: 'явь',
  currentBeatId: 1,
  traits: {
    loyalty: 5, pragmatism: 5, empathy: 5,
    violence: 3, risk_taking: 5, moral_flexibility: 5,
  },
  tags: [],
  collectedCards: [],
  choiceHistory: [],
  dreamDeaths: 0,
  run_status: 'active',
};

describe('transitionWorld', () => {
  it('явь → сон preserves session but flips world', () => {
    const next = transitionWorld(baseSession, 'сон');
    expect(next.currentWorld).toBe('сон');
    expect(next.id).toBe(baseSession.id);
  });

  it('same world is a no-op', () => {
    const next = transitionWorld(baseSession, 'явь');
    expect(next).toEqual(baseSession);
  });
});

describe('shouldDieOnAction', () => {
  it('returns false in явь regardless of danger', () => {
    expect(shouldDieOnAction({ world: 'явь', dangerLevel: 10, gmDied: true })).toBe(false);
  });

  it('returns true in сон when GM marked death', () => {
    expect(shouldDieOnAction({ world: 'сон', dangerLevel: 8, gmDied: true })).toBe(true);
  });

  it('returns false in сон when danger < 7 even if GM marked death (safety net)', () => {
    expect(shouldDieOnAction({ world: 'сон', dangerLevel: 6, gmDied: true })).toBe(false);
  });
});

describe('applyDeathStake', () => {
  it('marks session as died with ended_at and increments dream_deaths', () => {
    const result = applyDeathStake(baseSession);
    expect(result.run_status).toBe('died');
    expect(result.dreamDeaths).toBe(1);
    expect(result.endedAt).toBeDefined();
    expect(new Date(result.endedAt!).getTime()).toBeLessThanOrEqual(Date.now());
  });
});
```

- [ ] **Step 3.2: Run — expect failure**

Run: `npm test`
Expected: FAIL — `./sleep-mechanic` not found.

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

- [ ] **Step 3.4: Run — expect pass**

Run: `npm test`
Expected: PASS (smoke + episode types + sleep mechanic — 8 total).

- [ ] **Step 3.5: Commit**

```bash
git add src/lib/sleep-mechanic.ts src/lib/sleep-mechanic.test.ts
git commit -m "feat(engine): add sleep mechanic — death stake in dream world"
```

---

### Task 4: Lore Bible module (Episode 1 stub)

**Files:**
- Create: `src/lib/lore/index.ts`
- Create: `src/lib/lore/episode-1.ts`
- Create: `src/lib/lore/lore-loader.test.ts`

- [ ] **Step 4.1: Write the failing test**

Create `src/lib/lore/lore-loader.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { loadLoreBible, listLoreBibles } from './index';

describe('lore loader', () => {
  it('lists known lore bibles', () => {
    const list = listLoreBibles();
    expect(list).toContain('episode-1');
  });

  it('loads episode-1 lore', () => {
    const lore = loadLoreBible('episode-1');
    expect(lore.world.name).toContain('Школа');
    expect(lore.world.year).toBe('2008');
    expect(lore.npcs.length).toBeGreaterThanOrEqual(4);
    expect(lore.npcs.find((n) => n.id === 'alina')).toBeDefined();
  });

  it('throws for unknown lore bible', () => {
    expect(() => loadLoreBible('unknown' as never)).toThrow();
  });

  it('episode-1 lore bible is serializable (for prompt caching)', () => {
    const lore = loadLoreBible('episode-1');
    expect(() => JSON.stringify(lore)).not.toThrow();
  });
});
```

- [ ] **Step 4.2: Run — expect failure**

Run: `npm test`
Expected: FAIL — module not found.

- [ ] **Step 4.3: Create `src/lib/lore/episode-1.ts`**

```typescript
import type { LoreBible } from './index';

export const EPISODE_1_LORE: LoreBible = {
  id: 'episode-1',
  world: {
    name: 'Школа №47, безымянный северный город',
    year: '2008',
    month: 'май',
    visibleAtmosphere:
      'Облезлые пятиэтажки. Майская сирень во дворе. Плеер Sony Walkman с кассетой "Кино". Дискотека в актовом зале. Гопники у магазина "Радуга". ВКонтакте на Nokia. Запах столовки.',
    hiddenLayer:
      'Школа построена в 1947 году на месте, где жило северное племя, поклонявшееся богу Сна и Крови. Каждые 11 лет один ученик исчезает: 1958, 1969, 1980, 1991, 2002. 2008 — межгодье, но что-то проснулось раньше срока. Перед последним звонком кто-то открывает двери.',
  },
  dreamRules: {
    description:
      'В Сне Школа та же, но коридоры длиннее, окна выходят в чёрный лес. Учителей нет. В спортзале — бассейн с тёмной водой. Электричества нет, мобильники мертвы, огонь "задыхается". Время остановилось — всегда сумерки.',
    deathRule:
      'Кто умирает во Сне — умирает наяву. Если игрок умер во Сне, эпизод заканчивается перманентно.',
    cannotDo: ['кричать в полную силу', 'звонить наружу', 'фотографировать сущностей'],
  },
  npcs: [
    {
      id: 'alina',
      realName: 'Алина Соколова',
      role: 'Отличница 11-А, бледная, что-то скрывает',
      yavBehavior:
        'Тихая, ненавидит когда её жалеют. Может довериться только тому, кто не давит. Знает что её "ждут на выпускном", но не понимает почему.',
      sonBehavior:
        'Во Сне её лицо — это лицо девочки из 1969, со старой школьной фотки. Алина одна узнаёт её в зеркалах. Боится зеркал.',
      secret: 'Она — Седьмая по крови племени, того не знает. Колдунья 1991 года была её прабабушка.',
    },
    {
      id: 'denis',
      realName: 'Денис Волков',
      role: 'Бунтарь, в прошлом году подставил одноклассника',
      yavBehavior:
        'Циничный, шутит чтобы скрыть. Уговаривает игрока на риск. Знает где собираются "на пустыре по средам".',
      sonBehavior:
        'Во Сне он выглядит как мужик 40 лет с разбитым лицом. Знает Сон как свой район.',
      secret: 'Денис — Стоящий в секте (уже прошёл первое посвящение). Видит сны давно. Вербует тебя или сдаёт.',
    },
    {
      id: 'belyaev',
      realName: 'Виктор Петрович Беляев',
      role: 'Директор, "коррупционер" по слухам, нервный',
      yavBehavior:
        'Угрожает, шантажирует, кричит. Кажется злодеем. Платит зэкам на ремонте спортзала зарывать обратно то что нашли.',
      sonBehavior: 'Во Сне он — старик у запертой двери. Не пускает. Бьёт ключом по руке.',
      secret: 'Беляев — Сторож. 25 лет защищает школу. Если его сломать — Дверь откроется.',
    },
    {
      id: 'zinaida',
      realName: 'Зинаида Сергеевна, учительница литературы',
      role: 'Говорит цитатами из Бунина, Бродского, Гоголя',
      yavBehavior:
        'Помогает игроку загадками, не прямыми ответами. Иногда исчезает на полпредложении.',
      sonBehavior: 'Во Сне — только голос без тела. Спасает советами или молчанием.',
      secret: 'Зрячая. Последняя из защитников. Подбирает преемника каждые 11 лет. Возможно — это не та Зинаида, что в 80-е, а её копия.',
    },
    {
      id: 'sashka',
      realName: 'Александр "Сашка" Петров',
      role: 'Одноклассник игрока, пропал 3 дня назад',
      yavBehavior: 'Не появляется живьём. Его мама говорит "загулял".',
      sonBehavior: 'Звонит игроку каждую ночь во Сне. Голос становится тише с каждой ночью.',
      secret: 'Уже в Двери. Его можно вернуть — или присоединиться.',
    },
  ],
  factions: [
    {
      id: 'sect',
      name: 'Зимари',
      description: 'Школьная секта, 4 уровня посвящения: Глядящие → Стоящие → Ходячие → Зрячий (один на школу).',
      goal: 'Открыть Дверь контролируемо, договориться с тем что за ней.',
    },
    {
      id: 'guards',
      name: 'Сторожа',
      description: 'Беляев + Зинаида Сергеевна. Удерживают Дверь закрытой.',
      goal: 'Сохранить статус-кво ещё на 11 лет.',
    },
  ],
  tonalDirectives: [
    'Стиль Стивена Кинга в переводе на русский: длинные предложения с придаточными, конкретные предметные детали (Walkman, "Сектор Газа", запах столовки), бытовое и страшное в одной фразе.',
    'Никогда не объяснять лор прямо. Намекать через детали, поведение NPC, обрывки фраз.',
    'В Сне атмосфера плотнее, тяжелее. Меньше цвета. Звуков почти нет.',
    'Гопники, плеер, кассеты, ВКонтакте на Nokia — это конкретные предметы 2008. Использовать в каждой сцене.',
  ],
};
```

- [ ] **Step 4.4: Create `src/lib/lore/index.ts`**

```typescript
import { EPISODE_1_LORE } from './episode-1';

export interface NPCLore {
  id: string;
  realName: string;
  role: string;
  yavBehavior: string;
  sonBehavior: string;
  secret: string;
}

export interface FactionLore {
  id: string;
  name: string;
  description: string;
  goal: string;
}

export interface LoreBible {
  id: string;
  world: {
    name: string;
    year: string;
    month: string;
    visibleAtmosphere: string;
    hiddenLayer: string;
  };
  dreamRules: {
    description: string;
    deathRule: string;
    cannotDo: string[];
  };
  npcs: NPCLore[];
  factions: FactionLore[];
  tonalDirectives: string[];
}

const REGISTRY: Record<string, LoreBible> = {
  'episode-1': EPISODE_1_LORE,
};

export function listLoreBibles(): string[] {
  return Object.keys(REGISTRY);
}

export function loadLoreBible(id: string): LoreBible {
  const lore = REGISTRY[id];
  if (!lore) throw new Error(`Unknown lore bible: ${id}`);
  return lore;
}
```

- [ ] **Step 4.5: Run — expect pass**

Run: `npm test`
Expected: PASS (12 tests).

- [ ] **Step 4.6: Type-check**

Run: `npx tsc --noEmit`
Expected: 0 errors.

- [ ] **Step 4.7: Commit**

```bash
git add src/lib/lore/
git commit -m "feat(lore): Episode 1 'Последний звонок' lore bible (iceberg model)"
```

---

### Task 5: Game Master prompt builder (pure function)

**Files:**
- Create: `src/lib/game-master-prompt.ts`
- Create: `src/lib/game-master-prompt.test.ts`

- [ ] **Step 5.1: Write failing tests**

Create `src/lib/game-master-prompt.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { buildGMSystemBlocks, buildGMUserMessage } from './game-master-prompt';
import { loadLoreBible } from './lore';
import type { GMTurnRequest, EpisodeBeat } from './episode-types';

const lore = loadLoreBible('episode-1');

const beat: EpisodeBeat = {
  id: 1,
  world: 'явь',
  type: 'opening',
  title: 'Перемена',
  narration: 'Ты сидишь в классе 11-А, листая ВКонтакте на Nokia.',
  choices: [],
  allowCustom: true,
  dangerLevel: 0,
  nextBeatIds: [2],
};

const req: GMTurnRequest = {
  sessionId: 's1',
  episodeId: 'episode-1',
  beatId: 1,
  action: { kind: 'custom', text: 'Подойти к Алине и спросить, что случилось' },
  traits: {
    loyalty: 5, pragmatism: 5, empathy: 5,
    violence: 3, risk_taking: 5, moral_flexibility: 5,
  },
  tags: [],
};

describe('GM system blocks', () => {
  it('returns array of cacheable blocks', () => {
    const blocks = buildGMSystemBlocks({ lore, beat });
    expect(Array.isArray(blocks)).toBe(true);
    expect(blocks.length).toBeGreaterThanOrEqual(2);
  });

  it('marks lore block with cache_control ephemeral', () => {
    const blocks = buildGMSystemBlocks({ lore, beat });
    const loreBlock = blocks.find((b) => b.text.includes('ХРАНИТЬ В ГОЛОВЕ'));
    expect(loreBlock).toBeDefined();
    expect(loreBlock!.cache_control).toEqual({ type: 'ephemeral' });
  });

  it('does NOT cache the beat block (it changes per beat)', () => {
    const blocks = buildGMSystemBlocks({ lore, beat });
    const beatBlock = blocks.find((b) => b.text.includes('ТЕКУЩАЯ СЦЕНА'));
    expect(beatBlock).toBeDefined();
    expect(beatBlock!.cache_control).toBeUndefined();
  });

  it('lore block contains tonal directives and NPCs', () => {
    const blocks = buildGMSystemBlocks({ lore, beat });
    const loreBlock = blocks.find((b) => b.text.includes('Стивен Кинг'));
    expect(loreBlock).toBeDefined();
    expect(loreBlock!.text).toContain('Алина');
    expect(loreBlock!.text).toContain('Зимари');
  });
});

describe('GM user message', () => {
  it('includes action text and traits', () => {
    const msg = buildGMUserMessage(req);
    expect(msg).toContain('Подойти к Алине');
    expect(msg).toContain('loyalty');
  });

  it('marks custom actions with [CUSTOM]', () => {
    const msg = buildGMUserMessage(req);
    expect(msg).toContain('[CUSTOM]');
  });

  it('handles choice action without crashing', () => {
    const msg = buildGMUserMessage({
      ...req,
      action: { kind: 'choice', choiceId: '1a' },
    });
    expect(msg).toContain('1a');
  });
});
```

- [ ] **Step 5.2: Run — expect failure**

Run: `npm test`
Expected: FAIL — module not found.

- [ ] **Step 5.3: Implement `src/lib/game-master-prompt.ts`**

```typescript
import type { LoreBible } from './lore';
import type { EpisodeBeat, GMTurnRequest } from './episode-types';

export interface AnthropicTextBlock {
  type: 'text';
  text: string;
  cache_control?: { type: 'ephemeral' };
}

/**
 * Build system blocks for Anthropic Messages API.
 * Returns blocks ordered for prompt caching:
 *   [stable lore block | beat-specific block]
 * Anthropic only caches prefix — lore block first, dynamic content after.
 */
export function buildGMSystemBlocks(params: {
  lore: LoreBible;
  beat: EpisodeBeat;
}): AnthropicTextBlock[] {
  const { lore, beat } = params;
  const loreText = renderLoreBible(lore);
  const beatText = renderBeatContext(beat);
  return [
    {
      type: 'text',
      text: loreText,
      cache_control: { type: 'ephemeral' },
    },
    {
      type: 'text',
      text: beatText,
    },
  ];
}

function renderLoreBible(lore: LoreBible): string {
  const npcs = lore.npcs
    .map(
      (n) =>
        `### ${n.realName} (${n.id})\n` +
        `Роль: ${n.role}\n` +
        `В Яви: ${n.yavBehavior}\n` +
        `В Сне: ${n.sonBehavior}\n` +
        `Секрет (НЕ выдавать игроку прямо): ${n.secret}\n`,
    )
    .join('\n');

  const factions = lore.factions
    .map((f) => `- ${f.name} (${f.id}): ${f.description} Цель: ${f.goal}`)
    .join('\n');

  return [
    '# СИСТЕМНЫЙ КОНТЕКСТ — ХРАНИТЬ В ГОЛОВЕ',
    '',
    '## Мир (видимое игроком)',
    `${lore.world.name} · ${lore.world.month} ${lore.world.year}`,
    lore.world.visibleAtmosphere,
    '',
    '## Скрытый слой (НЕ объяснять игроку прямо)',
    lore.world.hiddenLayer,
    '',
    '## Правила Сна',
    lore.dreamRules.description,
    `Смерть: ${lore.dreamRules.deathRule}`,
    `Запрещено: ${lore.dreamRules.cannotDo.join(', ')}`,
    '',
    '## NPC',
    npcs,
    '',
    '## Фракции',
    factions,
    '',
    '## Тон',
    lore.tonalDirectives.map((d) => `- ${d}`).join('\n'),
    '',
    '## Стиль ответа',
    'Всегда возвращай СТРОГО JSON со схемой GMTurnResponse:',
    '{ "valid": bool, "reason"?: string, "narration": string, "npcReaction"?: string, "traitEffects": [{"trait": string, "delta": number}], "tagsAdded": string[], "cardsUnlocked": [], "dangerLevel": 0..10, "died": bool, "nextBeatId": number | null }',
    'Если действие невалидно — narration пустая, reason заполнен, danger=0, died=false.',
  ].join('\n');
}

function renderBeatContext(beat: EpisodeBeat): string {
  return [
    '## ТЕКУЩАЯ СЦЕНА',
    `Мир: ${beat.world}`,
    `Бит ${beat.id} — ${beat.title}`,
    `Тип: ${beat.type}`,
    `Базовый уровень опасности: ${beat.dangerLevel}/10`,
    '',
    'Нарратив (то что игрок только что прочёл):',
    beat.narration,
  ].join('\n');
}

export function buildGMUserMessage(req: GMTurnRequest): string {
  const traitLine = `Трейты: ${JSON.stringify(req.traits)}; Теги: ${JSON.stringify(req.tags)}`;
  if (req.action.kind === 'choice') {
    return [
      `Игрок выбрал заготовленный choice id=${req.action.choiceId}`,
      traitLine,
    ].join('\n');
  }
  return [
    `[CUSTOM] Игрок написал свободное действие:`,
    `"${req.action.text}"`,
    traitLine,
  ].join('\n');
}
```

- [ ] **Step 5.4: Run — expect pass**

Run: `npm test`
Expected: PASS (19 tests).

- [ ] **Step 5.5: Commit**

```bash
git add src/lib/game-master-prompt.ts src/lib/game-master-prompt.test.ts
git commit -m "feat(gm): pure-function prompt builder with prompt-caching layout"
```

---

### Task 6: Anthropic client with prompt caching

**Files:**
- Create: `src/lib/anthropic-client.ts`
- Create: `src/lib/anthropic-client.test.ts`
- Modify: `package.json` (add `@anthropic-ai/sdk`)

- [ ] **Step 6.1: Install Anthropic SDK**

Run:
```bash
cd D:\PROJECTS\8FATES
npm install @anthropic-ai/sdk@latest
```

- [ ] **Step 6.2: Write failing tests**

Create `src/lib/anthropic-client.test.ts`:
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
      callGameMaster({
        systemBlocks: [{ type: 'text', text: 'sys' }],
        userMessage: 'hi',
      }),
    ).rejects.toThrow(/ANTHROPIC_API_KEY/);
  });

  it('parses valid JSON response from model', async () => {
    const fakeAnthropic = mockAnthropic({
      content: [{ type: 'text', text: '{"valid":true,"narration":"ok","traitEffects":[],"tagsAdded":[],"cardsUnlocked":[],"dangerLevel":0,"died":false,"nextBeatId":2}' }],
      usage: { input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 80, cache_read_input_tokens: 0 },
    });
    const res = await callGameMaster({
      systemBlocks: [{ type: 'text', text: 'sys', cache_control: { type: 'ephemeral' } }] as AnthropicTextBlock[],
      userMessage: 'действие',
      _client: fakeAnthropic,
    });
    expect(res.response.valid).toBe(true);
    expect(res.response.narration).toBe('ok');
    expect(res.usage.cacheCreationTokens).toBe(80);
  });

  it('rejects non-JSON content', async () => {
    const fakeAnthropic = mockAnthropic({
      content: [{ type: 'text', text: 'sorry I cannot' }],
      usage: { input_tokens: 10, output_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
    });
    await expect(
      callGameMaster({
        systemBlocks: [{ type: 'text', text: 'sys' }],
        userMessage: 'hi',
        _client: fakeAnthropic,
      }),
    ).rejects.toThrow(/JSON/);
  });
});

function mockAnthropic(stub: { content: { type: 'text'; text: string }[]; usage: Record<string, number> }) {
  return {
    messages: {
      create: vi.fn().mockResolvedValue(stub),
    },
  };
}
```

- [ ] **Step 6.3: Run — expect failure**

Run: `npm test`
Expected: FAIL — module `./anthropic-client` not found.

- [ ] **Step 6.4: Implement `src/lib/anthropic-client.ts`**

```typescript
import Anthropic from '@anthropic-ai/sdk';
import type { GMTurnResponse } from './episode-types';
import type { AnthropicTextBlock } from './game-master-prompt';

const MODEL = 'claude-haiku-4-5-20251001';
const MAX_TOKENS = 600;

export interface CallGameMasterParams {
  systemBlocks: AnthropicTextBlock[];
  userMessage: string;
  /** Test injection — production code never passes this */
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

// Haiku 4.5 pricing: $1/M input, $5/M output, cache_creation 1.25x input, cache_read 0.10x input
function estimateCost(t: { inputTokens: number; outputTokens: number; cacheCreationTokens: number; cacheReadTokens: number }): number {
  const fresh = (t.inputTokens - t.cacheCreationTokens - t.cacheReadTokens) * 1.0;
  const create = t.cacheCreationTokens * 1.25;
  const read = t.cacheReadTokens * 0.1;
  const out = t.outputTokens * 5.0;
  return (fresh + create + read + out) / 1_000_000;
}
```

- [ ] **Step 6.5: Run — expect pass**

Run: `npm test`
Expected: PASS (22 tests).

- [ ] **Step 6.6: Commit**

```bash
git add src/lib/anthropic-client.ts src/lib/anthropic-client.test.ts package.json package-lock.json
git commit -m "feat(ai): Anthropic SDK wrapper with cost estimation and JSON parsing"
```

---

### Task 7: GM endpoint route handler

**Files:**
- Create: `src/app/api/gm-turn/route.ts`
- Create: `src/app/api/gm-turn/route.test.ts`

- [ ] **Step 7.1: Write failing tests**

Create `src/app/api/gm-turn/route.test.ts`:
```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from './route';

vi.mock('@/lib/anthropic-client', () => ({
  callGameMaster: vi.fn(),
}));

import { callGameMaster } from '@/lib/anthropic-client';

describe('POST /api/gm-turn', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns 400 for malformed body', async () => {
    const req = new Request('http://test/api/gm-turn', {
      method: 'POST',
      body: JSON.stringify({ nope: true }),
    });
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
    expect(data.response.narration).toContain('Алина');
  });
});
```

- [ ] **Step 7.2: Run — expect failure**

Run: `npm test`
Expected: FAIL — route not found.

- [ ] **Step 7.3: Implement `src/app/api/gm-turn/route.ts`**

```typescript
import { NextResponse } from 'next/server';
import { callGameMaster } from '@/lib/anthropic-client';
import { buildGMSystemBlocks, buildGMUserMessage } from '@/lib/game-master-prompt';
import { loadLoreBible } from '@/lib/lore';
import type { GMTurnRequest, EpisodeBeat } from '@/lib/episode-types';

// Stub beat lookup — Sprint 2 replaces with full episode beats lookup
function lookupBeat(episodeId: string, beatId: number): EpisodeBeat | null {
  if (episodeId !== 'episode-1') return null;
  // Minimal stub bit so the endpoint can route. Real beats land in Sprint 2.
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

  const lore = (() => {
    try {
      return loadLoreBible(body.episodeId);
    } catch {
      return null;
    }
  })();
  if (!lore) {
    return NextResponse.json({ error: 'unknown_episode' }, { status: 404 });
  }

  const beat = lookupBeat(body.episodeId, body.beatId);
  if (!beat) {
    return NextResponse.json({ error: 'unknown_beat' }, { status: 404 });
  }

  try {
    const systemBlocks = buildGMSystemBlocks({ lore, beat });
    const userMessage = buildGMUserMessage(body);
    const result = await callGameMaster({ systemBlocks, userMessage });
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'gm_error';
    return NextResponse.json({ error: 'gm_failure', detail: msg }, { status: 500 });
  }
}
```

- [ ] **Step 7.4: Run — expect pass**

Run: `npm test`
Expected: PASS (24 tests).

- [ ] **Step 7.5: Type-check + build**

Run: `npx tsc --noEmit && npm run build`
Expected: 0 errors. Next build succeeds.

- [ ] **Step 7.6: Commit**

```bash
git add src/app/api/gm-turn/
git commit -m "feat(api): /api/gm-turn endpoint — unified GM with prompt caching"
```

---

### Task 8: Database migration

**Files:**
- Create: `supabase/migrations/0001_episodes_and_cards.sql`

- [ ] **Step 8.1: Write the migration**

Create `supabase/migrations/0001_episodes_and_cards.sql`:
```sql
-- 8FATES Sprint 1 — Architecture refactor migration
-- Renames stories → episodes, adds card collection, dream rooms, ai usage tracking.
-- Idempotent guards via IF [NOT] EXISTS.

-- 1. Rename stories → episodes (if not already)
do $$
begin
  if exists (select 1 from information_schema.tables where table_name = 'stories')
     and not exists (select 1 from information_schema.tables where table_name = 'episodes')
  then
    alter table stories rename to episodes;
  end if;
end$$;

-- 2. Extend episodes
alter table episodes add column if not exists episode_number integer default 1;
alter table episodes add column if not exists season_number integer default 1;
alter table episodes add column if not exists release_date date;
alter table episodes add column if not exists status text default 'draft';
alter table episodes add column if not exists cover_image_url text;
alter table episodes add column if not exists lore_bible_id text;

-- 3. Extend game_sessions for sleep mechanic
alter table game_sessions add column if not exists current_world text default 'явь';
alter table game_sessions add column if not exists current_beat_id integer default 1;
alter table game_sessions add column if not exists dream_deaths integer default 0;
alter table game_sessions add column if not exists run_status text default 'active';
alter table game_sessions add column if not exists ended_at timestamptz;
alter table game_sessions add column if not exists collected_cards jsonb default '[]';

-- Rename foreign key column from story_id → episode_id
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_name = 'game_sessions' and column_name = 'story_id')
     and not exists (select 1 from information_schema.columns
                     where table_name = 'game_sessions' and column_name = 'episode_id')
  then
    alter table game_sessions rename column story_id to episode_id;
  end if;
end$$;

-- 4. Card collection table
create table if not exists collected_cards (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references game_sessions(id) on delete cascade,
  episode_id text references episodes(id),
  card_type text not null check (card_type in ('npc','place','artifact','ritual','memory')),
  card_id text not null,
  collected_at timestamptz default now()
);

create index if not exists idx_cards_session on collected_cards(session_id);
create index if not exists idx_cards_episode on collected_cards(episode_id);

-- 5. Dream rooms (Sprint 3+, ship empty table now)
create table if not exists dream_rooms (
  id uuid primary key default gen_random_uuid(),
  episode_id text references episodes(id),
  beat_id integer not null,
  scheduled_at timestamptz not null,
  max_participants integer default 50,
  participants jsonb default '[]',
  created_at timestamptz default now()
);

create index if not exists idx_rooms_episode on dream_rooms(episode_id);
create index if not exists idx_rooms_time on dream_rooms(scheduled_at);

-- 6. AI usage / cost tracking
create table if not exists ai_usage (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references game_sessions(id) on delete set null,
  endpoint text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_creation_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cost_usd numeric(10, 6) not null default 0,
  created_at timestamptz default now()
);

create index if not exists idx_usage_session on ai_usage(session_id);
create index if not exists idx_usage_created on ai_usage(created_at);

-- 7. RLS policies for new tables
alter table collected_cards enable row level security;
alter table dream_rooms enable row level security;
alter table ai_usage enable row level security;

create policy "Cards are readable by anyone" on collected_cards for select using (true);
create policy "Cards can be inserted by anyone" on collected_cards for insert with check (true);
create policy "Dream rooms are readable" on dream_rooms for select using (true);
create policy "AI usage is internal — no public read" on ai_usage for select using (false);
```

- [ ] **Step 8.2: Apply migration via Supabase MCP**

Босс должен подтвердить применение к live Supabase. Использовать MCP tool:

```
mcp__12e230d3-23c4-49d2-a3ee-a7e528c50a1d__apply_migration
project_id: (выяснить у Босса — есть отдельный 8FATES project или используется существующий?)
name: "0001_episodes_and_cards"
query: <содержимое 0001_episodes_and_cards.sql>
```

**ВАЖНО:** Если у 8FATES ещё нет своего Supabase проекта — спросить Босса, какой project_id использовать. НЕ применять к WIZL/MyReply Supabase.

- [ ] **Step 8.3: Verify migration applied**

```
mcp__12e230d3-23c4-49d2-a3ee-a7e528c50a1d__list_tables
schemas: ["public"]
```

Expected: tables `episodes`, `game_sessions`, `collected_cards`, `dream_rooms`, `ai_usage`, `newspapers`, `daily_stats`.

- [ ] **Step 8.4: Commit**

```bash
git add supabase/migrations/
git commit -m "feat(db): migration 0001 — episodes, cards, dream rooms, ai usage"
```

---

### Task 9: Integration smoke test (live API call against gm-turn)

**Files:**
- Create: `scripts/smoke-gm-turn.ts`

- [ ] **Step 9.1: Write a manual smoke script**

Create `scripts/smoke-gm-turn.ts`:
```typescript
/**
 * Manual smoke test — hits live /api/gm-turn with a real Anthropic key.
 * Run with: npx tsx scripts/smoke-gm-turn.ts
 * Requires: ANTHROPIC_API_KEY in .env.local and dev server running on :3003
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
  const valid = data?.response?.valid;
  const narration = data?.response?.narration;
  if (typeof valid !== 'boolean') {
    console.error('Bad response shape: missing valid');
    process.exit(1);
  }
  if (!narration) {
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

- [ ] **Step 9.2: Replace ANTHROPIC key check**

Verify `.env.local` has `ANTHROPIC_API_KEY=...`. If only `OPENROUTER_API_KEY` is set:
- Sprint 1 requires direct Anthropic for prompt caching (OpenRouter doesn't pass cache headers).
- Ask Босс to add `ANTHROPIC_API_KEY` to `.env.local`.

- [ ] **Step 9.3: Start dev server**

Use Claude Preview:
```
mcp__Claude_Preview__preview_start name="8fates-dev"
```

- [ ] **Step 9.4: Run smoke script**

Run:
```bash
npx tsx scripts/smoke-gm-turn.ts
```

Expected:
- HTTP 200
- `response.valid` is boolean
- `response.narration` is non-empty Russian text in King-style
- First call: `cache_creation_tokens > 0`, `cache_read_tokens = 0`
- Second call (re-run within 5 min): `cache_creation_tokens = 0`, `cache_read_tokens > 0`
- `costUsd` < $0.01

- [ ] **Step 9.5: Commit**

```bash
git add scripts/smoke-gm-turn.ts
git commit -m "test: manual smoke for /api/gm-turn"
```

---

## Sprint 1 Done Criteria

- [ ] `npm test` — all unit tests pass (24+ tests)
- [ ] `npx tsc --noEmit` — 0 type errors
- [ ] `npm run build` — Next build succeeds
- [ ] Smoke script returns valid GM response with prompt caching working
- [ ] DB migration applied to 8FATES Supabase project
- [ ] All commits on `main`, clean working tree
- [ ] Old endpoints (`validate-action`, `generate-ending`) still operational — Sprint 2 will cut them

## What we deliberately DID NOT do in Sprint 1

- Replace `demo-story.ts` with full Episode 1 beats (Sprint 2)
- Refactor `play/` UI to use `/api/gm-turn` (Sprint 2)
- Build Connections Map UI (Sprint 3)
- Build share-card generator (Sprint 3)
- Implement shared dream rooms with Realtime (Sprint 3+)
- Implement card collection UI (Sprint 3)
- Push notifications (Sprint 3)
- Pricing / Gumroad integration (Sprint 4)

## Next plan

After Sprint 1 closes:
1. Brainstorm Sprint 2 scope (Episode 1 content + UI cutover)
2. Write `docs/plans/2026-MM-DD-sprint2-episode-1-content.md`
3. Repeat.

---

## Approval

**Awaiting:** Босс review + greenlight.

When approved, execute via `superpowers:subagent-driven-development` (Claude Code has subagents) with one fresh subagent per task.
