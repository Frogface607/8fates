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
      .filter(
        (e) =>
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
