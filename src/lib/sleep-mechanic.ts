import type { EpisodeSession, World } from './episode-types';

export function transitionWorld(session: EpisodeSession, world: World): EpisodeSession {
  if (session.currentWorld === world) return session;
  return { ...session, currentWorld: world };
}

const DEATH_DANGER_THRESHOLD = 7;

export function shouldDieOnAction(params: {
  world: World;
  dangerLevel: number;
  gmDied: boolean;
}): boolean {
  if (params.world !== 'сон') return false;
  if (params.dangerLevel < DEATH_DANGER_THRESHOLD) return false;
  return params.gmDied === true;
}

export function applyDeathStake(session: EpisodeSession): EpisodeSession {
  return {
    ...session,
    run_status: 'died',
    dreamDeaths: session.dreamDeaths + 1,
    endedAt: new Date().toISOString(),
  };
}
