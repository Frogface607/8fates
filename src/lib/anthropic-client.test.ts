import { describe, it, expect, vi, beforeEach } from 'vitest';
import { callGameMaster, stripCodeFences } from './anthropic-client';
import type { AnthropicTextBlock } from './game-master-prompt';

describe('stripCodeFences', () => {
  it('strips ```json fences', () => {
    expect(stripCodeFences('```json\n{"a":1}\n```')).toBe('{"a":1}');
  });
  it('strips plain ``` fences', () => {
    expect(stripCodeFences('```\n{"a":1}\n```')).toBe('{"a":1}');
  });
  it('returns text unchanged when no fences', () => {
    expect(stripCodeFences('{"a":1}')).toBe('{"a":1}');
  });
  it('trims leading/trailing whitespace', () => {
    expect(stripCodeFences('   {"a":1}   ')).toBe('{"a":1}');
  });
});

describe('callGameMaster', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.ANTHROPIC_API_KEY = 'sk-test-xxx';
  });

  it('throws when no API key', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    await expect(
      callGameMaster({ systemBlocks: [{ type: 'text', text: 'sys' }], userMessage: 'hi' }),
    ).rejects.toThrow(/ANTHROPIC_API_KEY/);
  });

  it('parses valid JSON response from model', async () => {
    const fake = mockAnthropic({
      content: [{ type: 'text', text: '{"valid":true,"narration":"ok","traitEffects":[],"tagsAdded":[],"cardsUnlocked":[],"dangerLevel":0,"died":false,"nextBeatId":2}' }],
      usage: { input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 80, cache_read_input_tokens: 0 },
    });
    const res = await callGameMaster({
      systemBlocks: [{ type: 'text', text: 'sys', cache_control: { type: 'ephemeral' } }] as AnthropicTextBlock[],
      userMessage: 'действие',
      _client: fake,
    });
    expect(res.response.valid).toBe(true);
    expect(res.usage.cacheCreationTokens).toBe(80);
  });

  it('parses fenced JSON response (Haiku wraps in ```json)', async () => {
    const fake = mockAnthropic({
      content: [{ type: 'text', text: '```json\n{"valid":true,"narration":"ok","traitEffects":[],"tagsAdded":[],"cardsUnlocked":[],"dangerLevel":0,"died":false,"nextBeatId":2}\n```' }],
      usage: { input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 0, cache_read_input_tokens: 80 },
    });
    const res = await callGameMaster({
      systemBlocks: [{ type: 'text', text: 'sys' }],
      userMessage: 'hi',
      _client: fake,
    });
    expect(res.response.valid).toBe(true);
    expect(res.usage.cacheReadTokens).toBe(80);
  });

  it('rejects non-JSON content', async () => {
    const fake = mockAnthropic({
      content: [{ type: 'text', text: 'sorry I cannot' }],
      usage: { input_tokens: 10, output_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
    });
    await expect(
      callGameMaster({
        systemBlocks: [{ type: 'text', text: 'sys' }],
        userMessage: 'hi',
        _client: fake,
      }),
    ).rejects.toThrow(/JSON/);
  });
});

function mockAnthropic(stub: { content: { type: 'text'; text: string }[]; usage: Record<string, number> }) {
  return {
    messages: { create: vi.fn().mockResolvedValue(stub) },
  };
}
