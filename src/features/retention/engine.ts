// Pure retention engine. No React or platform imports so it can be unit-tested with Node's
// native TypeScript stripping and reused by the mobile client without side effects.

import type { DuelAvatarSpec } from '../duel/engine';

import type {Difficulty as QuizDifficulty} from '../quiz/difficulty';
export type Difficulty = QuizDifficulty;
export type BadgeRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type QuestKind =
  | 'play_quiz'
  | 'correct_answers'
  | 'best_streak'
  | 'score_points'
  | 'perfect_quiz'
  | 'guess_cards'
  | 'guess_rounds'
  | 'community_messages'
  | 'reactions';

export interface Reward {
  xp?: number;
  gems?: number;
  freezes?: number;
}

export interface Quest {
  id: string;
  baseId: string;
  kind: QuestKind;
  title: string;
  hint: string;
  icon: string;
  accent: string;
  target: number;
  progress: number;
  reward: Required<Pick<Reward, 'xp' | 'gems'>>;
  claimed: boolean;
}

export interface QuestState {
  dayKey: string;
  quests: Quest[];
}

export interface StreakState {
  current: number;
  best: number;
  lastActiveOn: string | null;
  freezes: number;
  seenMilestones: number[];
}

export interface DailyRewardState {
  lastClaimedOn: string | null;
  nextIndex: number;
}

export interface PlayerStats {
  quizzes: number;
  perfectQuizzes: number;
  correctAnswers: number;
  wrongAnswers: number;
  bestScore: number;
  bestStreak: number;
  hardCorrect: number;
  guessRounds: number;
  guessCards: number;
  guessSkipped: number;
  bestGuessScore: number;
  bestGuessStreak: number;
  messages: number;
  reactions: number;
}

export interface RetentionSettings {
  language: 'fr'|'en';
  music: boolean;
  volume: number;
  sound: boolean;
  haptics: boolean;
  reduceMotion: boolean;
  notifications: boolean;
  reminderTime: string;
}

export interface RetentionState {
  journal?: import('../arcade/progress').Journal;
  version: number;
  profile: { name: string };
  /** Original avatar worn in duels and the victory ceremony. Repaired on hydration. */
  avatar: DuelAvatarSpec;
  xp: number;
  gems: number;
  streak: StreakState;
  activityDays: string[];
  questState: QuestState;
  dailyReward: DailyRewardState;
  badges: Record<string, string>;
  stats: PlayerStats;
  processedSessions: Record<string, string>;
  settings: RetentionSettings;
}

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  hint: string;
  icon: string;
  accent: string;
  rarity: BadgeRarity;
  target: number;
  metric: (state: RetentionState) => number;
  gemReward: number;
}

export interface BadgeView extends BadgeDef {
  unlocked: boolean;
  unlockedAt?: string;
  progress: number;
  ratio: number;
}

export interface Celebration {
  id: string;
  kind: 'level_up' | 'streak' | 'badge' | 'quest_claim' | 'daily';
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: string;
  accent: string;
  reward?: Reward;
}

export interface StreakOutcome {
  previous: number;
  current: number;
  best: number;
  increased: boolean;
  freezeUsed: number;
  broken: boolean;
  activeToday: boolean;
  milestone?: { days: number; reward: Reward };
}

export interface QuizCompletionInput {
  sessionId: string;
  totalPoints: number;
  correctAnswers: number;
  wrongAnswers: number;
  bestStreak: number;
  accuracyRate: number;
  fairPlayStatus: 'valid' | 'suspicious' | 'cancelled' | string;
  isOfficial: boolean;
  difficulty: Difficulty;
  serverXpBefore?: number;
  serverXpGain?: number;
}

export interface CompletionSummary {
  sessionId: string;
  alreadyProcessed: boolean;
  fairPlayBlocked: boolean;
  xpBefore: number;
  xpGain: number;
  xpAfter: number;
  gemsGain: number;
  levelBefore: number;
  levelAfter: number;
  streakBefore: number;
  streakAfter: number;
  streakOutcome?: StreakOutcome;
  streakBonusGems: number;
  newBadges: BadgeDef[];
  completedQuests: Quest[];
  quests: Quest[];
  celebrations: Celebration[];
  state: RetentionState;
}

export interface GuessRoundInput {
  correct: number;
  skipped: number;
  mode: 'solo' | 'duel';
  category: string;
}

export interface GuessRoundSummary {
  xpGain: number;
  gemsGain: number;
  levelBefore: number;
  levelAfter: number;
  newBadges: BadgeDef[];
  celebrations: Celebration[];
  state: RetentionState;
}

export interface QuestClaimResult {
  state: RetentionState;
  reward: Reward | null;
  newBadges: BadgeDef[];
  celebrations: Celebration[];
}

export const RETENTION_VERSION = 4;
export const XP_PER_LEVEL = 1000;

/** Kept local (instead of importing duel/engine at runtime) so this file stays import-free for Node tests. */
const AVATAR_LIMITS: Readonly<Record<keyof DuelAvatarSpec, number>> = { hair: 5, hairColor: 8, skin: 4, eyes: 6, accessory: 6, outfit: 6 };

/** Deterministic starter avatar: the same player name always gets the same look until customised. */
export function defaultAvatarFor(name: string): DuelAvatarSpec {
  let seed = hashString(`jsq-avatar:${name.trim() || 'Challenger'}`) || 1;
  const next = (limit: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % limit;
  };
  return {
    hair: next(AVATAR_LIMITS.hair),
    hairColor: next(AVATAR_LIMITS.hairColor),
    skin: next(AVATAR_LIMITS.skin),
    eyes: next(AVATAR_LIMITS.eyes),
    accessory: next(AVATAR_LIMITS.accessory),
    outfit: next(AVATAR_LIMITS.outfit),
  };
}

/** Repairs a persisted avatar payload; unknown fields are dropped and out-of-range values clamped. */
export function sanitizeAvatar(input: unknown): DuelAvatarSpec | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const source = input as Record<string, unknown>;
  const keys: Array<keyof DuelAvatarSpec> = ['hair', 'hairColor', 'skin', 'eyes', 'accessory', 'outfit'];
  const spec = {} as DuelAvatarSpec;
  for (const key of keys) {
    const value = source[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
    spec[key] = Math.min(AVATAR_LIMITS[key] - 1, Math.max(0, Math.round(value)));
  }
  return spec;
}

/** Saves a sanitised avatar; returns the same state reference when the payload is invalid. */
export function setAvatar(state: RetentionState, avatar: unknown): RetentionState {
  const clean = sanitizeAvatar(avatar);
  if (!clean) return state;
  return { ...state, avatar: clean };
}

export const STREAK_MILESTONES: Array<{ days: number; reward: Reward }> = [
  { days: 3, reward: { gems: 15 } },
  { days: 7, reward: { gems: 30, freezes: 1 } },
  { days: 14, reward: { gems: 50 } },
  { days: 30, reward: { gems: 100 } },
  { days: 60, reward: { gems: 200 } },
  { days: 100, reward: { gems: 350 } },
];

export const DAILY_REWARDS: Array<{ day: number; reward: Reward; label: string }> = [
  { day: 1, reward: { xp: 20 }, label: '+20 XP' },
  { day: 2, reward: { gems: 10 }, label: '+10 gemmes' },
  { day: 3, reward: { xp: 30 }, label: '+30 XP' },
  { day: 4, reward: { freezes: 1 }, label: '1 gel' },
  { day: 5, reward: { xp: 50 }, label: '+50 XP' },
  { day: 6, reward: { gems: 25 }, label: '+25 gemmes' },
  { day: 7, reward: { xp: 80, gems: 40 }, label: '+80 XP · 40 gemmes' },
];

const QUEST_POOL: Array<Omit<Quest, 'id' | 'progress' | 'claimed'>> = [
  { baseId: 'play_quiz', kind: 'play_quiz', title: 'Entre dans l’arène', hint: 'Termine 1 partie rapide', icon: 'flash', accent: '#FF6B1A', target: 1, reward: { xp: 30, gems: 5 } },
  { baseId: 'correct_answers', kind: 'correct_answers', title: 'Série de bonnes réponses', hint: 'Trouve 5 bonnes réponses', icon: 'checkmark-circle', accent: '#3CE08A', target: 5, reward: { xp: 40, gems: 8 } },
  { baseId: 'best_streak', kind: 'best_streak', title: 'Combo en feu', hint: 'Atteins une série de 3', icon: 'flame', accent: '#FFD166', target: 3, reward: { xp: 35, gems: 8 } },
  { baseId: 'score_points', kind: 'score_points', title: 'Chasse aux points', hint: 'Marque 800 points en une partie', icon: 'trophy', accent: '#8B6CFF', target: 800, reward: { xp: 50, gems: 10 } },
  { baseId: 'perfect_quiz', kind: 'perfect_quiz', title: 'Sans faute', hint: 'Réussis un quiz parfait', icon: 'ribbon', accent: '#FF4D9A', target: 1, reward: { xp: 60, gems: 12 } },
  { baseId: 'guess_cards', kind: 'guess_cards', title: 'Chaud devant !', hint: 'Fais deviner 5 cartes Guess Up', icon: 'game-controller', accent: '#38BDF8', target: 5, reward: { xp: 35, gems: 8 } },
  { baseId: 'guess_rounds', kind: 'guess_rounds', title: 'Ambiance soirée', hint: 'Lance 1 manche Guess Up', icon: 'people', accent: '#22D3EE', target: 1, reward: { xp: 25, gems: 5 } },
  { baseId: 'community_messages', kind: 'community_messages', title: 'Voix du village', hint: 'Envoie 1 message au village', icon: 'chatbubble-ellipses', accent: '#38BDF8', target: 1, reward: { xp: 20, gems: 5 } },
  { baseId: 'reactions', kind: 'reactions', title: 'Réaction en chaîne', hint: 'Réagis à 2 messages', icon: 'heart', accent: '#FF4D9A', target: 2, reward: { xp: 20, gems: 5 } },
];

export const BADGES: BadgeDef[] = [
  { id: 'first_quiz', name: 'Premier pas', description: 'Tu as terminé ta première partie.', hint: 'Termine 1 quiz', icon: 'play', accent: '#38BDF8', rarity: 'common', target: 1, metric: s => s.stats.quizzes, gemReward: 10 },
  { id: 'perfect', name: 'Sans faute', description: 'Un quiz parfait, zéro erreur.', hint: 'Réussis 1 quiz parfait', icon: 'checkmark-done', accent: '#3CE08A', rarity: 'rare', target: 1, metric: s => s.stats.perfectQuizzes, gemReward: 20 },
  { id: 'combo5', name: 'Combo x5', description: 'Cinq bonnes réponses d’affilée.', hint: 'Atteins une série de 5', icon: 'flash', accent: '#FFD166', rarity: 'rare', target: 5, metric: s => s.stats.bestStreak, gemReward: 20 },
  { id: 'streak7', name: 'Semaine de feu', description: 'Sept jours de suite sans rater le rendez-vous.', hint: 'Atteins une série de 7 jours', icon: 'flame', accent: '#FF6B1A', rarity: 'epic', target: 7, metric: s => s.streak.best, gemReward: 40 },
  { id: 'cards25', name: 'Chasseur de cartes', description: '25 cartes Guess Up devinées.', hint: 'Fais deviner 25 cartes', icon: 'albums', accent: '#8B6CFF', rarity: 'rare', target: 25, metric: s => s.stats.guessCards, gemReward: 25 },
  { id: 'voice', name: 'Voix du village', description: 'Cinq messages envoyés à la communauté.', hint: 'Envoie 5 messages', icon: 'chatbubble-ellipses', accent: '#38BDF8', rarity: 'common', target: 5, metric: s => s.stats.messages, gemReward: 15 },
  { id: 'level5', name: 'Étoile montante', description: 'Tu as atteint le niveau 5.', hint: 'Atteins le niveau 5', icon: 'rocket', accent: '#FF4D9A', rarity: 'epic', target: 5, metric: s => getLevel(s.xp), gemReward: 50 },
  { id: 'marathon', name: 'Marathonien', description: 'Dix parties terminées.', hint: 'Termine 10 quiz', icon: 'trophy', accent: '#FFD166', rarity: 'epic', target: 10, metric: s => s.stats.quizzes, gemReward: 50 },
  { id: 'elite', name: 'Cerveau d’élite', description: 'Dix bonnes réponses en mode Difficile.', hint: '10 bonnes réponses en Difficile', icon: 'bulb', accent: '#22D3EE', rarity: 'legendary', target: 10, metric: s => s.stats.hardCorrect, gemReward: 80 },
  { id: 'reactions5', name: 'Réaction en chaîne', description: 'Cinq réactions envoyées au village.', hint: 'Réagis à 5 messages', icon: 'heart', accent: '#FF4D9A', rarity: 'common', target: 5, metric: s => s.stats.reactions, gemReward: 15 },
];

export const RANKS: Array<{ minLevel: number; title: string; icon: string; accent: string }> = [
  { minLevel: 1, title: 'Recrue otaku', icon: 'sparkles', accent: '#38BDF8' },
  { minLevel: 3, title: 'Chasseur de légendes', icon: 'compass', accent: '#22D3EE' },
  { minLevel: 5, title: 'Senpai de l’arène', icon: 'flame', accent: '#FF6B1A' },
  { minLevel: 8, title: 'Maître des univers', icon: 'planet', accent: '#8B6CFF' },
  { minLevel: 12, title: 'Légende vivante', icon: 'star', accent: '#FFD166' },
];

export const DEFAULT_SETTINGS: RetentionSettings = {
  language: 'fr',
  music: true,
  volume: 32,
  sound: true,
  haptics: true,
  reduceMotion: false,
  notifications: true,
  reminderTime: '20:00',
};

let celebrationSeq = 0;
function nextCelebrationId() {
  celebrationSeq += 1;
  return `cel-${celebrationSeq}`;
}

export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDayKey(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((parseDayKey(toKey) - parseDayKey(fromKey)) / 86400000);
}

export function addDays(date: Date, delta: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds());
  copy.setDate(copy.getDate() + delta);
  return copy;
}

function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function generateDailyQuests(key: string): Quest[] {
  const pool = [...QUEST_POOL];
  let seed = hashString(key) || 1;
  const picked: Array<Omit<Quest, 'id' | 'progress' | 'claimed'>> = [];
  while (picked.length < 3 && pool.length > 0) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const index = seed % pool.length;
    picked.push(pool.splice(index, 1)[0]);
  }
  return picked.map(template => ({
    ...template,
    id: `${key}:${template.baseId}`,
    progress: 0,
    claimed: false,
    reward: { ...template.reward },
  }));
}

export function createInitialState(now: Date = new Date(), name = 'Challenger'): RetentionState {
  const today = dayKey(now);
  const cleanName = name.trim().slice(0, 20) || 'Challenger';
  return {
    version: RETENTION_VERSION,
    profile: { name: cleanName },
    avatar: defaultAvatarFor(cleanName),
    xp: 0,
    gems: 0,
    streak: { current: 0, best: 0, lastActiveOn: null, freezes: 1, seenMilestones: [] },
    activityDays: [],
    questState: { dayKey: today, quests: generateDailyQuests(today) },
    dailyReward: { lastClaimedOn: null, nextIndex: 0 },
    badges: {},
    stats: {
      quizzes: 0, perfectQuizzes: 0, correctAnswers: 0, wrongAnswers: 0, bestScore: 0, bestStreak: 0,
      hardCorrect: 0, guessRounds: 0, guessCards: 0, guessSkipped: 0, bestGuessScore: 0, bestGuessStreak: 0,
      messages: 0, reactions: 0,
    },
    processedSessions: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

/** Normalises older or partially corrupted persisted payloads without throwing. */
export function hydrateState(raw: unknown, now: Date = new Date(), fallbackName = 'Challenger'): RetentionState {
  const base = createInitialState(now, fallbackName);
  if (!raw || typeof raw !== 'object') return base;
  try {
    const input = raw as Partial<RetentionState>;
    const next: RetentionState = {
      ...base,
      ...input,
      version: RETENTION_VERSION,
      profile: { name: String(input.profile?.name ?? base.profile.name).trim().slice(0, 20) || base.profile.name },
      avatar: sanitizeAvatar(input.avatar) ?? defaultAvatarFor(String(input.profile?.name ?? base.profile.name)),
      xp: Math.max(0, Number(input.xp ?? 0) || 0),
      gems: Math.max(0, Number(input.gems ?? 0) || 0),
      streak: {
        current: Math.max(0, Number(input.streak?.current ?? 0) || 0),
        best: Math.max(0, Number(input.streak?.best ?? 0) || 0),
        lastActiveOn: typeof input.streak?.lastActiveOn === 'string' ? input.streak.lastActiveOn : null,
        freezes: Math.max(0, Number(input.streak?.freezes ?? 1) || 0),
        seenMilestones: Array.isArray(input.streak?.seenMilestones) ? input.streak!.seenMilestones.filter((n: unknown) => typeof n === 'number') : [],
      },
      activityDays: Array.isArray(input.activityDays) ? input.activityDays.filter((d: unknown) => typeof d === 'string').slice(-160) : [],
      questState: input.questState && typeof input.questState.dayKey === 'string' && Array.isArray(input.questState.quests)
        ? input.questState
        : base.questState,
      dailyReward: {
        lastClaimedOn: typeof input.dailyReward?.lastClaimedOn === 'string' ? input.dailyReward.lastClaimedOn : null,
        nextIndex: Math.max(0, Math.min(6, Number(input.dailyReward?.nextIndex ?? 0) || 0)),
      },
      badges: input.badges && typeof input.badges === 'object' ? input.badges : {},
      stats: { ...base.stats, ...(input.stats ?? {}) },
      processedSessions: input.processedSessions && typeof input.processedSessions === 'object' ? input.processedSessions : {},
      settings: { ...DEFAULT_SETTINGS, ...(input.settings ?? {}),
        language:input.settings?.language==='en'?'en':'fr',
        music: input.settings?.music ?? input.settings?.sound ?? true,
        volume: Math.min(100,Math.max(0, Number(input.settings?.volume ?? 32) || 0)),
      },
    };
    if (next.questState.dayKey !== dayKey(now)) {
      next.questState = { dayKey: dayKey(now), quests: generateDailyQuests(dayKey(now)) };
    }
    return next;
  } catch {
    return base;
  }
}

/** Rolls the daily quest board forward if the calendar day changed. Returns the same object when no-op. */
export function syncDailyState(state: RetentionState, now: Date = new Date()): RetentionState {
  const today = dayKey(now);
  if (state.questState.dayKey === today) return state;
  return { ...state, questState: { dayKey: today, quests: generateDailyQuests(today) } };
}

export function getTodayQuests(state: RetentionState, now: Date = new Date()): Quest[] {
  const today = dayKey(now);
  return state.questState.dayKey === today ? state.questState.quests : generateDailyQuests(today);
}

export function getLevel(xp: number): number {
  return Math.floor(Math.max(0, xp) / XP_PER_LEVEL) + 1;
}

export function getLevelInfo(xp: number) {
  const safeXp = Math.max(0, xp);
  const level = getLevel(safeXp);
  const floorXp = (level - 1) * XP_PER_LEVEL;
  const xpInLevel = safeXp - floorXp;
  const xpToNext = XP_PER_LEVEL - xpInLevel;
  return { level, xp: safeXp, xpInLevel, xpForLevel: XP_PER_LEVEL, xpToNext, nextLevelXp: level * XP_PER_LEVEL, ratio: xpInLevel / XP_PER_LEVEL };
}

export function getRank(level: number) {
  let current = RANKS[0];
  for (const rank of RANKS) if (level >= rank.minLevel) current = rank;
  return current;
}

export function getNextMilestone(current: number): { days: number; reward: Reward } | null {
  return STREAK_MILESTONES.find(m => m.days > current) ?? null;
}

export function applyReward(state: RetentionState, reward: Reward) {
  if (reward.xp) state.xp += reward.xp;
  if (reward.gems) state.gems += reward.gems;
  if (reward.freezes) state.streak.freezes += reward.freezes;
}

function pushMilestoneCelebration(celebrations: Celebration[], outcome: StreakOutcome) {
  if (!outcome.milestone) return;
  celebrations.push({
    id: nextCelebrationId(),
    kind: 'streak',
    eyebrow: 'SÉRIE MILESTONE',
    title: `${outcome.milestone.days} jours de feu !`,
    subtitle: 'Ta régularité porte ses fruits. Continue demain pour ne rien lâcher.',
    icon: 'flame',
    accent: '#FF6B1A',
    reward: outcome.milestone.reward,
  });
}

/** Adds today's activity and advances, freezes, or resets the daily streak. */
export function touchStreak(state: RetentionState, now: Date): { state: RetentionState; outcome: StreakOutcome } {
  const today = dayKey(now);
  const next = clone(state);
  const previous = next.streak.current;
  const last = next.streak.lastActiveOn;

  if (last === today) {
    return {
      state: next,
      outcome: { previous, current: next.streak.current, best: next.streak.best, increased: false, freezeUsed: 0, broken: false, activeToday: true },
    };
  }

  let current = 1;
  let freezeUsed = 0;
  let broken = false;
  if (last) {
    const gap = daysBetween(last, today);
    if (gap === 1) {
      current = previous + 1;
    } else if (gap > 1 && next.streak.freezes >= gap - 1) {
      freezeUsed = gap - 1;
      current = previous + 1;
    } else {
      broken = previous > 0;
      current = 1;
    }
  }

  next.streak.current = current;
  next.streak.best = Math.max(next.streak.best, current);
  next.streak.lastActiveOn = today;
  next.streak.freezes = Math.max(0, next.streak.freezes - freezeUsed);
  if (!next.activityDays.includes(today)) next.activityDays = [...next.activityDays, today].slice(-160);

  let milestone: { days: number; reward: Reward } | undefined;
  const reached = STREAK_MILESTONES.find(m => m.days === current);
  if (reached && !next.streak.seenMilestones.includes(reached.days)) {
    milestone = reached;
    next.streak.seenMilestones = [...next.streak.seenMilestones, reached.days];
    applyReward(next, reached.reward);
  }

  return {
    state: next,
    outcome: { previous, current, best: next.streak.best, increased: true, freezeUsed, broken, activeToday: true, milestone },
  };
}

export function getStreakStatus(state: RetentionState, now: Date = new Date()) {
  const today = dayKey(now);
  const last = state.streak.lastActiveOn;
  const activeToday = last === today;
  const gap = last ? daysBetween(last, today) : null;
  const atRisk = !activeToday && gap === 1 && state.streak.current > 0;
  const expired = !activeToday && gap !== null && gap > 1 && state.streak.current > 0;
  return {
    current: state.streak.current,
    best: state.streak.best,
    freezes: state.streak.freezes,
    activeToday,
    atRisk,
    expired,
    nextMilestone: getNextMilestone(state.streak.current),
  };
}

export function getWeekCalendar(state: RetentionState, now: Date = new Date()) {
  const todayKey = dayKey(now);
  const day = now.getDay();
  const offsetToMonday = (day + 6) % 7;
  const monday = addDays(now, -offsetToMonday);
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(monday, index);
    const key = dayKey(date);
    return {
      key,
      label: ['L', 'M', 'M', 'J', 'V', 'S', 'D'][index],
      dateNumber: date.getDate(),
      active: state.activityDays.includes(key),
      today: key === todayKey,
      future: daysBetween(todayKey, key) > 0,
    };
  });
}

export function getDailyRewardInfo(state: RetentionState, now: Date = new Date()) {
  const today = dayKey(now);
  const last = state.dailyReward.lastClaimedOn;
  const canClaim = last !== today;
  let index = state.dailyReward.nextIndex;
  if (last && daysBetween(last, today) > 1) index = 0;
  else if (!last) index = 0;
  const activeIndex = canClaim ? index : (index + 6) % 7;
  return {
    canClaim,
    dayIndex: index,
    dayNumber: index + 1,
    activeIndex,
    reward: DAILY_REWARDS[index].reward,
    days: DAILY_REWARDS,
  };
}

function questMatchesKind(quest: Quest, kind: QuestKind) {
  return quest.kind === kind;
}

function bumpQuest(next: RetentionState, kind: QuestKind, value: number, mode: 'add' | 'max' = 'add'): Quest[] {
  const newlyCompleted: Quest[] = [];
  for (const quest of next.questState.quests) {
    if (quest.claimed || !questMatchesKind(quest, kind)) continue;
    const wasComplete = quest.progress >= quest.target;
    quest.progress = mode === 'max' ? Math.max(quest.progress, value) : quest.progress + value;
    if (!wasComplete && quest.progress >= quest.target) newlyCompleted.push(quest);
  }
  return newlyCompleted;
}

function awardBadges(next: RetentionState, now: Date, celebrations: Celebration[]): BadgeDef[] {
  const unlocked: BadgeDef[] = [];
  for (const badge of BADGES) {
    if (next.badges[badge.id]) continue;
    if (badge.metric(next) >= badge.target) {
      next.badges[badge.id] = now.toISOString();
      next.gems += badge.gemReward;
      unlocked.push(badge);
      celebrations.push({
        id: nextCelebrationId(),
        kind: 'badge',
        eyebrow: 'BADGE DÉBLOQUÉ',
        title: badge.name,
        subtitle: badge.description,
        icon: badge.icon,
        accent: badge.accent,
        reward: { gems: badge.gemReward },
      });
    }
  }
  return unlocked;
}

function pushLevelCelebration(celebrations: Celebration[], levelBefore: number, levelAfter: number, gemsReward: number) {
  if (levelAfter <= levelBefore) return;
  const rank = getRank(levelAfter);
  celebrations.push({
    id: nextCelebrationId(),
    kind: 'level_up',
    eyebrow: 'NIVEAU SUPÉRIEUR',
    title: `Niveau ${levelAfter} · ${rank.title}`,
    subtitle: 'Ton XP grimpe et ton rang évolue. La suite s’écrit maintenant.',
    icon: rank.icon,
    accent: rank.accent,
    reward: gemsReward > 0 ? { gems: gemsReward } : undefined,
  });
}

export function applyQuizResult(state: RetentionState, input: QuizCompletionInput, now: Date = new Date()): CompletionSummary {
  const today = dayKey(now);
  const existing = state.processedSessions[input.sessionId];
  if (existing) {
    const quests = getTodayQuests(state, now);
    return {
      sessionId: input.sessionId, alreadyProcessed: true, fairPlayBlocked: false,
      xpBefore: state.xp, xpGain: 0, xpAfter: state.xp, gemsGain: 0,
      levelBefore: getLevel(state.xp), levelAfter: getLevel(state.xp),
      streakBefore: state.streak.current, streakAfter: state.streak.current, streakBonusGems: 0,
      newBadges: [], completedQuests: [], quests, celebrations: [], state,
    };
  }

  const next = syncDailyState(clone(state), now);
  next.processedSessions[input.sessionId] = now.toISOString();
  const sessionIds = Object.keys(next.processedSessions);
  if (sessionIds.length > 80) {
    for (const oldId of sessionIds.slice(0, sessionIds.length - 80)) delete next.processedSessions[oldId];
  }

  const blockedSummary = (): CompletionSummary => ({
    sessionId: input.sessionId, alreadyProcessed: false, fairPlayBlocked: true,
    xpBefore: state.xp, xpGain: 0, xpAfter: state.xp, gemsGain: 0,
    levelBefore: getLevel(state.xp), levelAfter: getLevel(state.xp),
    streakBefore: state.streak.current, streakAfter: state.streak.current, streakBonusGems: 0,
    newBadges: [], completedQuests: [], quests: next.questState.quests, celebrations: [], state: next,
  });

  if (!input.isOfficial || input.fairPlayStatus === 'cancelled') {
    return blockedSummary();
  }

  const celebrations: Celebration[] = [];
  const effectiveXpBefore = Math.max(next.xp, input.serverXpBefore ?? 0);
  next.xp = effectiveXpBefore;
  const levelBefore = getLevel(next.xp);

  const xpGain = Math.max(0, input.serverXpGain ?? Math.floor(Math.max(0, input.totalPoints) / 10));
  const gemsGain = Math.max(5, Math.floor(Math.max(0, input.totalPoints) / 100));
  next.xp += xpGain;
  next.gems += gemsGain;

  next.stats.quizzes += 1;
  next.stats.correctAnswers += input.correctAnswers;
  next.stats.wrongAnswers += input.wrongAnswers;
  next.stats.bestScore = Math.max(next.stats.bestScore, input.totalPoints);
  next.stats.bestStreak = Math.max(next.stats.bestStreak, input.bestStreak);
  if (['hard','hyper','ultra','chaotic'].includes(input.difficulty)) next.stats.hardCorrect += input.correctAnswers;
  if (input.wrongAnswers === 0 && input.correctAnswers > 0) next.stats.perfectQuizzes += 1;

  const streakRes = touchStreak(next, now);
  Object.assign(next, streakRes.state);
  const streakBonusGems = streakRes.outcome.milestone?.reward.gems ?? 0;
  pushMilestoneCelebration(celebrations, streakRes.outcome);

  const completed: Quest[] = [];
  completed.push(...bumpQuest(next, 'play_quiz', 1));
  completed.push(...bumpQuest(next, 'correct_answers', input.correctAnswers));
  completed.push(...bumpQuest(next, 'best_streak', input.bestStreak, 'max'));
  completed.push(...bumpQuest(next, 'score_points', input.totalPoints));
  if (input.wrongAnswers === 0 && input.correctAnswers > 0) completed.push(...bumpQuest(next, 'perfect_quiz', 1));

  const levelAfter = getLevel(next.xp);
  const levelGems = levelAfter > levelBefore ? (levelAfter - levelBefore) * 25 : 0;
  if (levelGems > 0) next.gems += levelGems;
  pushLevelCelebration(celebrations, levelBefore, levelAfter, levelGems);

  const newBadges = awardBadges(next, now, celebrations);
  const quests = getTodayQuests(next, now);
  const seen = new Set<string>();
  const completedQuests = completed.filter(q => (seen.has(q.id) ? false : (seen.add(q.id), true)));

  return {
    sessionId: input.sessionId, alreadyProcessed: false, fairPlayBlocked: false,
    xpBefore: effectiveXpBefore, xpGain, xpAfter: next.xp, gemsGain,
    levelBefore, levelAfter, streakBefore: streakRes.outcome.previous, streakAfter: streakRes.outcome.current,
    streakOutcome: streakRes.outcome, streakBonusGems,
    newBadges, completedQuests, quests, celebrations, state: next,
  };
}

export function applyGuessRound(state: RetentionState, input: GuessRoundInput, now: Date = new Date()): GuessRoundSummary {
  const next = syncDailyState(clone(state), now);
  const celebrations: Celebration[] = [];
  const levelBefore = getLevel(next.xp);
  const correct = Math.max(0, input.correct);
  const xpGain = 5 + correct * 8;
  const gemsGain = Math.floor(correct / 3) * 3;
  next.xp += xpGain;
  next.gems += gemsGain;

  next.stats.guessRounds += 1;
  next.stats.guessCards += correct;
  next.stats.guessSkipped += Math.max(0, input.skipped);
  if (input.mode === 'solo') next.stats.bestGuessScore = Math.max(next.stats.bestGuessScore, correct);
  next.stats.bestGuessStreak = Math.max(next.stats.bestGuessStreak, correct);

  const streakRes = touchStreak(next, now);
  Object.assign(next, streakRes.state);
  pushMilestoneCelebration(celebrations, streakRes.outcome);
  bumpQuest(next, 'guess_cards', correct);
  bumpQuest(next, 'guess_rounds', 1);

  const levelAfter = getLevel(next.xp);
  const levelGems = levelAfter > levelBefore ? (levelAfter - levelBefore) * 25 : 0;
  if (levelGems > 0) next.gems += levelGems;
  pushLevelCelebration(celebrations, levelBefore, levelAfter, levelGems);

  const newBadges = awardBadges(next, now, celebrations);
  return { xpGain, gemsGain, levelBefore, levelAfter, newBadges, celebrations, state: next };
}

export function recordCommunityMessage(state: RetentionState, now: Date = new Date()): { state: RetentionState; newBadges: BadgeDef[]; celebrations: Celebration[] } {
  const next = syncDailyState(clone(state), now);
  next.stats.messages += 1;
  bumpQuest(next, 'community_messages', 1);
  const celebrations: Celebration[] = [];
  const newBadges = awardBadges(next, now, celebrations);
  return { state: next, newBadges, celebrations };
}

export function recordReaction(state: RetentionState, now: Date = new Date()): { state: RetentionState; newBadges: BadgeDef[]; celebrations: Celebration[] } {
  const next = syncDailyState(clone(state), now);
  next.stats.reactions += 1;
  bumpQuest(next, 'reactions', 1);
  const celebrations: Celebration[] = [];
  const newBadges = awardBadges(next, now, celebrations);
  return { state: next, newBadges, celebrations };
}

export function claimQuest(state: RetentionState, questId: string, now: Date = new Date()): QuestClaimResult {
  const next = syncDailyState(clone(state), now);
  const quest = next.questState.quests.find(q => q.id === questId);
  if (!quest || quest.claimed || quest.progress < quest.target) {
    return { state, reward: null, newBadges: [], celebrations: [] };
  }
  const celebrations: Celebration[] = [];
  const levelBefore = getLevel(next.xp);
  quest.claimed = true;
  applyReward(next, quest.reward);
  const reward: Reward = { ...quest.reward };
  celebrations.push({
    id: nextCelebrationId(), kind: 'quest_claim', eyebrow: 'OBJECTIF RÉCUPÉRÉ',
    title: quest.title, subtitle: 'Récompense ajoutée à ton profil.', icon: quest.icon, accent: quest.accent, reward,
  });
  const levelAfter = getLevel(next.xp);
  pushLevelCelebration(celebrations, levelBefore, levelAfter, 0);
  const newBadges = awardBadges(next, now, celebrations);
  return { state: next, reward, newBadges, celebrations };
}

export function claimDailyReward(state: RetentionState, now: Date = new Date()) {
  const info = getDailyRewardInfo(state, now);
  if (!info.canClaim) return { state, reward: null as Reward | null, newBadges: [] as BadgeDef[], celebrations: [] as Celebration[] };
  const next = clone(state);
  const levelBefore = getLevel(next.xp);
  const reward = info.reward;
  applyReward(next, reward);
  next.dailyReward = { lastClaimedOn: dayKey(now), nextIndex: (info.dayIndex + 1) % DAILY_REWARDS.length };
  const celebrations: Celebration[] = [{
    id: nextCelebrationId(), kind: 'daily', eyebrow: `CADEAU DU JOUR · JOUR ${info.dayNumber}`,
    title: 'Ton butin quotidien', subtitle: 'Reviens chaque jour pour débloquer le coffre du 7e jour.', icon: 'gift', accent: '#FFD166', reward,
  }];
  pushLevelCelebration(celebrations, levelBefore, getLevel(next.xp), 0);
  const newBadges = awardBadges(next, now, celebrations);
  return { state: next, reward, newBadges, celebrations };
}

export function getBadges(state: RetentionState): BadgeView[] {
  return BADGES.map(badge => {
    const unlockedAt = state.badges[badge.id];
    const progress = Math.min(badge.target, Math.max(0, badge.metric(state)));
    return { ...badge, unlocked: Boolean(unlockedAt), unlockedAt, progress, ratio: badge.target > 0 ? progress / badge.target : 0 };
  });
}

export function updateSettings(state: RetentionState, patch: Partial<RetentionSettings>): RetentionState {
  return { ...state, settings: { ...state.settings, ...patch } };
}

export function renameProfile(state: RetentionState, name: string): RetentionState {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 20);
  if (!clean) return state;
  return { ...state, profile: { ...state.profile, name: clean } };
}

export function awardGift(state: RetentionState, reward: Reward): RetentionState {
  const next = clone(state);
  applyReward(next, reward);
  return next;
}
