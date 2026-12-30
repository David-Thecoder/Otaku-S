import AsyncStorage from '@react-native-async-storage/async-storage';
import { createLadder, sanitizeLadder, type DuelLadder } from './engine';

/**
 * Local-only "Ligue des étoiles" ladder for the simulated Duel en ligne mode.
 * Stored separately from the retention profile so the XP/streak contract stays untouched.
 */
export const DUEL_LADDER_PREFIX = 'jsq:duel:ladder:v1:';

export function ladderStorageKey(playerId: string): string {
  return `${DUEL_LADDER_PREFIX}${playerId}`;
}

export function parseLadder(raw: string | null | undefined): DuelLadder {
  if (!raw) return createLadder();
  try {
    return sanitizeLadder(JSON.parse(raw));
  } catch {
    return createLadder();
  }
}

export async function loadDuelLadder(playerId: string): Promise<DuelLadder> {
  try {
    return parseLadder(await AsyncStorage.getItem(ladderStorageKey(playerId)));
  } catch {
    return createLadder();
  }
}

export async function saveDuelLadder(playerId: string, ladder: DuelLadder): Promise<void> {
  try {
    await AsyncStorage.setItem(ladderStorageKey(playerId), JSON.stringify(sanitizeLadder(ladder)));
  } catch {
    // Storage may be unavailable (private mode, quota): the ceremony still shows the update.
  }
}
