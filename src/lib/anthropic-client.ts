import Anthropic from '@anthropic-ai/sdk';
import type { GMTurnResponse } from './episode-types';
import type { AnthropicTextBlock } from './game-master-prompt';

const MODEL = 'claude-haiku-4-5-20251001';
const MAX_TOKENS = 1500;

/**
 * Strip markdown code fences from model output. Haiku 4.5 often wraps JSON in
 * ```json ... ``` despite instructions; this normalizes the response.
 */
export function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  const fence = /^```(?:json|JSON)?\s*\n([\s\S]*?)\n```\s*$/;
  const m = trimmed.match(fence);
  return m ? m[1].trim() : trimmed;
}

export interface CallGameMasterParams {
  systemBlocks: AnthropicTextBlock[];
  userMessage: string;
  /** Test injection — production never passes this */
  _client?: unknown;
}

export interface CallGameMasterResult {
  response: GMTurnResponse;
  usage: {
    inputTokens: number;
    outputTokens: number;
    cacheCreationTokens: number;
    cacheReadTokens: number;
  };
  costUsd: number;
}

export async function callGameMaster(params: CallGameMasterParams): Promise<CallGameMasterResult> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!params._client && !key) {
    throw new Error('ANTHROPIC_API_KEY is not set');
  }

  const client = (params._client as Anthropic) ?? new Anthropic({ apiKey: key });

  const result: any = await (client as Anthropic).messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: params.systemBlocks as never,
    messages: [{ role: 'user', content: params.userMessage }],
  } as never);

  const firstBlock = result.content?.[0];
  const text = firstBlock?.type === 'text' ? firstBlock.text : '';
  if (!text) throw new Error('Empty response from Game Master');

  const cleaned = stripCodeFences(text);
  let parsed: GMTurnResponse;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(`Game Master did not return JSON: ${cleaned.slice(0, 200)}`);
  }

  const usage = result.usage ?? {};
  const inputTokens = Number(usage.input_tokens ?? 0);
  const outputTokens = Number(usage.output_tokens ?? 0);
  const cacheCreationTokens = Number(usage.cache_creation_input_tokens ?? 0);
  const cacheReadTokens = Number(usage.cache_read_input_tokens ?? 0);

  return {
    response: parsed,
    usage: { inputTokens, outputTokens, cacheCreationTokens, cacheReadTokens },
    costUsd: estimateCost({ inputTokens, outputTokens, cacheCreationTokens, cacheReadTokens }),
  };
}

// Haiku 4.5: $1/M input, $5/M output, cache_creation 1.25x, cache_read 0.10x
function estimateCost(t: { inputTokens: number; outputTokens: number; cacheCreationTokens: number; cacheReadTokens: number }): number {
  const fresh = (t.inputTokens - t.cacheCreationTokens - t.cacheReadTokens) * 1.0;
  const create = t.cacheCreationTokens * 1.25;
  const read = t.cacheReadTokens * 0.1;
  const out = t.outputTokens * 5.0;
  return (fresh + create + read + out) / 1_000_000;
}
