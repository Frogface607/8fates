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
