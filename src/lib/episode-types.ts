import type { Traits, TraitEffect, Choice, EndingType, GeneratedEnding } from './types';

export const WORLDS = ['явь', 'сон'] as const;
export type World = (typeof WORLDS)[number];

export type RunStatus = 'active' | 'died' | 'completed' | 'abandoned';
export type CardType = 'npc' | 'place' | 'artifact' | 'ritual' | 'memory';

export interface Card {
  id: string;
  type: CardType;
  title: string;
  description: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
}

export interface EpisodeBeat {
  id: number;
  world: World;
  type: 'opening' | 'development' | 'climax' | 'resolution';
  title: string;
  narration: string;
  imageHint?: string;
  imageUrl?: string;
  choices: Choice[];
  allowCustom: boolean;
  dangerLevel: number;
  nextBeatIds: number[];
  /** Graph node IDs that are "active" in this scene — used for subgraph */
  activeNodeIds: string[];
}

export interface Episode {
  id: string;
  episodeNumber: number;
  seasonNumber: number;
  title: string;
  subtitle: string;
  setting: string;
  year: string;
  themes: string[];
  coverGradient: string;
  coverImageUrl?: string;
  releaseDate?: string;
  status: 'draft' | 'live' | 'archive';
  beats: EpisodeBeat[];
  endingTypes: EndingType[];
  loreGraphId: string;
}

export interface GMTurnRequest {
  sessionId: string;
  episodeId: string;
  beatId: number;
  action: { kind: 'choice'; choiceId: string } | { kind: 'custom'; text: string };
  traits: Traits;
  tags: string[];
}

export interface GMTurnResponse {
  valid: boolean;
  reason?: string;
  narration: string;
  npcReaction?: string;
  traitEffects: TraitEffect[];
  tagsAdded: string[];
  cardsUnlocked: Card[];
  dangerLevel: number;
  died: boolean;
  nextBeatId: number | null;
}

export interface EpisodeSession {
  id: string;
  episodeId: string;
  startedAt: string;
  endedAt?: string;
  currentWorld: World;
  currentBeatId: number;
  traits: Traits;
  tags: string[];
  collectedCards: Card[];
  choiceHistory: { beatId: number; world: World; choiceId?: string; customText?: string; valid: boolean }[];
  dreamDeaths: number;
  run_status: RunStatus;
  ending?: GeneratedEnding;
}

export function isAlive(session: Pick<EpisodeSession, 'run_status'>): boolean {
  return session.run_status === 'active';
}
