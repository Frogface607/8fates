import { describe, it, expect } from 'vitest';
import { parseLoreVault } from './build-lore-graph';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
    expect(() =>
      parseLoreVault(path.resolve(__dirname, '__fixtures__/vault-with-broken-link')),
    ).toThrow(/unknown/i);
  });

  it('graph is JSON-serializable', () => {
    const graph = parseLoreVault(VAULT_DIR);
    expect(() => JSON.stringify(graph)).not.toThrow();
  });
});
