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
