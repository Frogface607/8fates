/**
 * Manual smoke — hits live /api/gm-turn with real Anthropic key.
 * Run with: npx tsx scripts/smoke-gm-turn.ts
 * Requires: ANTHROPIC_API_KEY in .env.local and dev server on :3003
 */
const PORT = process.env.PORT || 3003;
const ENDPOINT = `http://localhost:${PORT}/api/gm-turn`;

interface SmokeResponse {
  response?: {
    valid?: boolean;
    narration?: string;
    [k: string]: unknown;
  };
  usage?: {
    inputTokens: number;
    outputTokens: number;
    cacheCreationTokens: number;
    cacheReadTokens: number;
  };
  costUsd?: number;
  error?: string;
  detail?: string;
}

async function main() {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: 'smoke-1',
      episodeId: 'episode-1',
      beatId: 1,
      action: { kind: 'custom', text: 'Подойти к Алине и тихо спросить, что случилось' },
      traits: { loyalty: 5, pragmatism: 5, empathy: 5, violence: 3, risk_taking: 5, moral_flexibility: 5 },
      tags: [],
    }),
  });
  const data = (await res.json()) as SmokeResponse;
  console.log(JSON.stringify(data, null, 2));
  if (!res.ok) {
    console.error(`HTTP ${res.status}`);
    process.exit(1);
  }
  if (typeof data?.response?.valid !== 'boolean') {
    console.error('Bad response shape: missing response.valid');
    process.exit(1);
  }
  if (!data?.response?.narration) {
    console.error('Empty narration');
    process.exit(1);
  }
  console.log('---');
  console.log('SMOKE OK. cost_usd =', data.costUsd);
  console.log('cache_creation_tokens =', data.usage?.cacheCreationTokens);
  console.log('cache_read_tokens =', data.usage?.cacheReadTokens);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
