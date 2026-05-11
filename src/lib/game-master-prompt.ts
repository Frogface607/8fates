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

  // Suppress unused warning — graph param reserved for future edge rendering
  void graph;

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
