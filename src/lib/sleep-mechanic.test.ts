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
