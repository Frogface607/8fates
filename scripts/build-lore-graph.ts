import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
    const rels =
      (node.frontmatter.relations as Array<{ type: string; target: string }> | undefined) ?? [];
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
        throw new Error(`Unknown wiki-link from ${node.id}: [[${m[1]}]] — unknown node "${target}"`);
      }
      if (target === node.id) continue;
      // Dedup with declared
      if (!edges.some((e) => e.source === node.id && e.target === target)) {
        edges.push({ source: node.id, target, type: 'mentions', source_kind: 'mentioned' });
      }
    }
  }

  const episodeNode = nodes.find((n) => n.type === 'episode');
  const episodeId = (episodeNode?.frontmatter.id as string | undefined) ?? episodeNode?.id ?? 'unknown';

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
// Works both in ESM (import.meta.url) and CJS (require.main)
function isMain(): boolean {
  // ESM check
  try {
    const __filename = fileURLToPath(import.meta.url);
    return process.argv[1] === __filename;
  } catch {
    // Fallback for CJS
    return typeof require !== 'undefined' &&
      typeof module !== 'undefined' &&
      require.main === module;
  }
}

function main() {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const vaultDir = path.resolve(__dirname, '../lore-vault/episode-1');
  const outDir = path.resolve(__dirname, '../src/lib/lore/generated');
  fs.mkdirSync(outDir, { recursive: true });
  const graph = parseLoreVault(vaultDir);
  const outPath = path.join(outDir, 'episode-1.graph.json');
  fs.writeFileSync(outPath, JSON.stringify(graph, null, 2));
  console.log(
    `Wrote ${graph.nodes.length} nodes / ${graph.edges.length} edges → ${outPath}`,
  );
}

if (isMain()) {
  main();
}
