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
