import { NextResponse } from 'next/server';
import { callGameMaster } from '@/lib/anthropic-client';
import { buildGMSystemBlocks, buildGMUserMessage } from '@/lib/game-master-prompt';
import { loadGraph } from '@/lib/lore/lore-graph';
import type { GMTurnRequest, EpisodeBeat } from '@/lib/episode-types';

// Stub beat lookup — Sprint 2 replaces with full episode beats from DB
function lookupBeat(episodeId: string, beatId: number): EpisodeBeat | null {
  if (episodeId !== 'episode-1') return null;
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
    activeNodeIds: ['alina', 'denis'],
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

  let graph;
  try {
    graph = loadGraph(body.episodeId);
  } catch {
    return NextResponse.json({ error: 'unknown_episode' }, { status: 404 });
  }

  const beat = lookupBeat(body.episodeId, body.beatId);
  if (!beat) {
    return NextResponse.json({ error: 'unknown_beat' }, { status: 404 });
  }

  try {
    const systemBlocks = buildGMSystemBlocks({ graph, beat });
    const userMessage = buildGMUserMessage(body);
    const result = await callGameMaster({ systemBlocks, userMessage });
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'gm_error';
    return NextResponse.json({ error: 'gm_failure', detail: msg }, { status: 500 });
  }
}
