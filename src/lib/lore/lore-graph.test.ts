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
