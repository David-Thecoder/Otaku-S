import type { Difficulty } from '../quiz/types';

/**
 * Pure mirror of the official Edge Function scoring rules so the offline demo can be
 * unit-tested with Node's type stripping. Keep in sync with supabase/functions/_shared/quiz.ts.
 */
export const DEMO_TIME_PER_QUESTION = 30;
export const DEMO_QUESTION_COUNT = 10;
export const DEMO_BASE_POINTS: Record<Difficulty, number> = { easy: 100, medium: 150, hard: 250, hyper:350, ultra:500, chaotic:700 };
export const DEMO_FAIR_PLAY_MAX_STRIKES = 3;

export function demoStreakBonus(streak: number): number {
  return streak >= 5 ? 100 : streak >= 3 ? 50 : 0;
}

export interface DemoScoreInput {
  difficulty: Difficulty;
  remainingSeconds: number;
  correct: boolean;
  /** Length of the consecutive correct streak including this answer. */
  streakAfter: number;
}

export interface DemoScoreBreakdown {
  basePoints: number;
  speedBonus: number;
  streakBonus: number;
  totalPoints: number;
}

export function computeDemoAnswerScore(input: DemoScoreInput): DemoScoreBreakdown {
  if (!input.correct) return { basePoints: 0, speedBonus: 0, streakBonus: 0, totalPoints: 0 };
  const basePoints = DEMO_BASE_POINTS[input.difficulty];
  const speedBonus = Math.max(0, Math.floor(input.remainingSeconds));
  const streakBonus = demoStreakBonus(input.streakAfter);
  return { basePoints, speedBonus, streakBonus, totalPoints: basePoints + speedBonus + streakBonus };
}

/**
 * Learner-facing feedback line: praise + streak bonus + debrief on a hit, the debrief alone on a
 * miss. Pure so the offline demo and the Node tests share the exact same wording rules.
 */
export function demoFeedbackMessage(input: { correct: boolean; praise?: string; streakBonus?: number; explanation?: string }): string {
  const debrief = input.explanation?.trim();
  if (!input.correct) return debrief || 'Presque ! La bonne réponse est dévoilée.';
  const praise = input.praise ?? 'Bien joué !';
  const streak = (input.streakBonus ?? 0) > 0 ? ` Bonus de série +${input.streakBonus} !` : '';
  return `${praise}${streak}${debrief ? ` ${debrief}` : ''}`;
}

export type DemoFairPlayStatus = 'valid' | 'suspicious' | 'cancelled';

export function demoFairPlayStatus(strikes: number): DemoFairPlayStatus {
  return strikes >= DEMO_FAIR_PLAY_MAX_STRIKES ? 'cancelled' : strikes >= 2 ? 'suspicious' : 'valid';
}

/** Official server progression formula: floor(xp / 1000) + 1. */
export function levelFromXp(xp: number): number {
  return Math.floor(Math.max(0, xp) / 1000) + 1;
}
