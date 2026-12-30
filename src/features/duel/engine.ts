import type { Difficulty, FairPlayStatus } from '../quiz/types';
import type { RoomResults, RoomResultStanding } from '../rooms/types';

/**
 * Pure "Duel en ligne" match engine (Mode Découverte / local simulation).
 *
 * It mirrors the official scoring table (easy 100 / medium 150 / hard 250, speed bonus =
 * remaining server seconds only when correct, streak bonus 3+ = 50 / 5+ = 100) without any
 * React, network or storage dependency, so the simulation, ranking and highlights can be
 * unit-tested with Node. Real online rooms still arbitrate scores on the server; this module
 * only fabricates *simulated* opponents for the offline demo and shapes the ceremony data.
 */

export type DuelOutcome = 'victory' | 'podium' | 'defeat';

export interface DuelAvatarSpec {
  hair: number;
  hairColor: number;
  skin: number;
  eyes: number;
  accessory: number;
  outfit: number;
}

export const AVATAR_COUNTS: Readonly<Record<keyof DuelAvatarSpec, number>> = {
  hair: 5,
  hairColor: 8,
  skin: 4,
  eyes: 6,
  accessory: 6,
  outfit: 6,
};

export interface DuelRivalDef {
  id: string;
  name: string;
  level: number;
  /** Short archetype shown on the VS card, e.g. "La stratège". */
  title: string;
  /** One-line scouting report before the match. */
  tagline: string;
  accent: string;
  /** Probability of a correct answer against a medium question (0..1). */
  accuracy: number;
  /** 0 = deliberate, 1 = lightning. Drives remaining time and therefore the speed bonus. */
  speed: number;
  avatarSeed: string;
  /** Said by the rival after losing to the player. */
  quoteLose: string;
  /** Said by the rival after beating the player. */
  quoteWin: string;
  /** Said when the duel was decided by a tiny margin. */
  quoteClose: string;
}

/** Original rivals — no third-party characters, names or artwork. */
export const DUEL_RIVALS: readonly DuelRivalDef[] = [
  {
    id: 'mira', name: 'Mira-chan', level: 7, title: 'La stratège', accent: '#ff7eb6',
    tagline: 'Réfléchit vite, ne lâche jamais le rythme.', accuracy: 0.76, speed: 0.58, avatarSeed: 'mira-chan-v1',
    quoteLose: 'Bien joué… mais je veux ma revanche !',
    quoteWin: 'La stratégie a payé. La revanche, quand tu veux !',
    quoteClose: 'Quel duel ! Tu m’as fait trembler jusqu’au bout.',
  },
  {
    id: 'kaito', name: 'Kaito', level: 4, title: 'L’éclair', accent: '#5be3f5',
    tagline: 'Frappe le premier, répond avant tout le monde.', accuracy: 0.66, speed: 0.9, avatarSeed: 'kaito-v1',
    quoteLose: 'Trop fort ! J’ai cliqué avant de lire, encore…',
    quoteWin: 'Vitesse ! Tu n’as pas vu mon nuage de poussière.',
    quoteClose: 'Même pas le temps de respirer. Chapeau !',
  },
  {
    id: 'yuki', name: 'Yuki_0w0', level: 3, title: 'L’imprévisible', accent: '#c8a1ff',
    tagline: 'Capable du meilleur… comme du grand écart.', accuracy: 0.56, speed: 0.62, avatarSeed: 'yuki-0w0-v1',
    quoteLose: 'Ow… je croyais avoir trouvé une combo secrète.',
    quoteWin: 'Hihi, la chance du débutant frappe encore !',
    quoteClose: 'Un duel de fous ! On remet ça tout de suite ?',
  },
  {
    id: 'rin', name: 'Rin-chan', level: 9, title: 'La perfectionniste', accent: '#ffd166',
    tagline: 'Révise ses classiques. Vise le sans-faute.', accuracy: 0.84, speed: 0.64, avatarSeed: 'rin-chan-v1',
    quoteLose: 'Impeccable. J’aurais dû réviser ce chapitre.',
    quoteWin: 'La rigueur paie toujours. À la prochaine !',
    quoteClose: 'Un écart si mince… je note cet échec et je reviens.',
  },
  {
    id: 'nori', name: 'Nori', level: 5, title: 'Le vétéran', accent: '#6cf0aa',
    tagline: 'Solide, posé, difficile à déstabiliser.', accuracy: 0.73, speed: 0.46, avatarSeed: 'nori-v1',
    quoteLose: 'Respect, jeune recrue. Tu as gagné à la régulière.',
    quoteWin: 'L’expérience parle. Reviens t’entraîner !',
    quoteClose: 'Un finish à l’ancienne. Ça, c’est du duel !',
  },
  {
    id: 'aya', name: 'Aya', level: 6, title: 'La sniper', accent: '#ff9d5c',
    tagline: 'Attend le bon moment et tire sans hésiter.', accuracy: 0.72, speed: 0.82, avatarSeed: 'aya-v1',
    quoteLose: 'Touchée. Tu as lu mon jeu avant moi.',
    quoteWin: 'Dans le mille. La prochaine sera la bonne pour toi.',
    quoteClose: 'À quelques points… j’aurais dû armer plus vite.',
  },
  {
    id: 'tetsu', name: 'Tetsu', level: 8, title: 'Le mur', accent: '#8ab4ff',
    tagline: 'Ne prend aucun risque et défend chaque point.', accuracy: 0.79, speed: 0.38, avatarSeed: 'tetsu-v1',
    quoteLose: 'Le mur a cédé. Bien joué.',
    quoteWin: 'Impossible de passer. Entraîne-toi et retente.',
    quoteClose: 'Un duel physique. J’ai transpiré jusqu’à la fin.',
  },
  {
    id: 'luna', name: 'Luna', level: 2, title: 'La showgirl', accent: '#ff86e0',
    tagline: 'Joue pour le spectacle. Peut surprendre à tout moment.', accuracy: 0.61, speed: 0.68, avatarSeed: 'luna-v1',
    quoteLose: 'Le public était pour toi ce soir ! Bravo !',
    quoteWin: 'Et le public chante mon nom ! Merci, merci !',
    quoteClose: 'Quel show ! On a mis le feu à l’arène !',
  },
];

export const RIVAL_BY_ID: Readonly<Record<string, DuelRivalDef>> = Object.fromEntries(DUEL_RIVALS.map(rival => [rival.id, rival]));

/** Deterministic 32-bit FNV-1a hash. */
export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Tiny deterministic PRNG (Mulberry32). Returns floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function pickCount(rng: () => number, count: number): number {
  return Math.min(count - 1, Math.floor(rng() * count));
}

/** Deterministic original avatar for a player or rival name/seed. */
export function avatarSpecFor(seedText: string): DuelAvatarSpec {
  const rng = mulberry32(hashString(`jsq-avatar:${seedText}`));
  return {
    hair: pickCount(rng, AVATAR_COUNTS.hair),
    hairColor: pickCount(rng, AVATAR_COUNTS.hairColor),
    skin: pickCount(rng, AVATAR_COUNTS.skin),
    eyes: pickCount(rng, AVATAR_COUNTS.eyes),
    accessory: pickCount(rng, AVATAR_COUNTS.accessory),
    outfit: pickCount(rng, AVATAR_COUNTS.outfit),
  };
}

/** Clamp/repair a stored avatar spec; returns undefined when the payload is unusable. */
export function sanitizeAvatarSpec(input: unknown): DuelAvatarSpec | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const source = input as Record<string, unknown>;
  const keys: Array<keyof DuelAvatarSpec> = ['hair', 'hairColor', 'skin', 'eyes', 'accessory', 'outfit'];
  const spec = {} as DuelAvatarSpec;
  for (const key of keys) {
    const value = source[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
    spec[key] = clamp(Math.round(value), 0, AVATAR_COUNTS[key] - 1);
  }
  return spec;
}

export interface DuelRound {
  order: number;
  correct: boolean;
  /** Remaining seconds on the server clock when the answer was locked (0 on a miss). */
  remainingSeconds: number;
  basePoints: number;
  speedBonus: number;
  streakBonus: number;
  totalPoints: number;
}

export interface DuelEntrant {
  id: string;
  name: string;
  isMe: boolean;
  level: number;
  title: string;
  accent: string;
  avatar: DuelAvatarSpec;
  rounds: DuelRound[];
  total: number;
  correct: number;
  bestStreak: number;
  speedTotal: number;
  /** Online rooms only: false when Fair Play cancelled the score (ranked after every official player). */
  isOfficial?: boolean;
  fairPlayStatus?: FairPlayStatus;
}

export interface DuelStanding extends DuelEntrant {
  rank: number;
  /** Same total score as the entrant ranked just above. */
  tied: boolean;
}

const BASE_POINTS: Record<Difficulty, number> = { easy: 100, medium: 150, hard: 250, hyper:350, ultra:500, chaotic:700 };

/** Mirror of computeDemoAnswerScore, kept local so this module has no runtime imports. */
export function scoreDuelRound(difficulty: Difficulty, remainingSeconds: number, correct: boolean, streakAfter: number): Pick<DuelRound, 'basePoints' | 'speedBonus' | 'streakBonus' | 'totalPoints'> {
  if (!correct) return { basePoints: 0, speedBonus: 0, streakBonus: 0, totalPoints: 0 };
  const basePoints = BASE_POINTS[difficulty];
  const speedBonus = Math.max(0, Math.floor(remainingSeconds));
  const streakBonus = streakAfter >= 5 ? 100 : streakAfter >= 3 ? 50 : 0;
  return { basePoints, speedBonus, streakBonus, totalPoints: basePoints + speedBonus + streakBonus };
}

export interface DuelSimulationInput {
  seed: number;
  difficulty: Difficulty;
  questionCount: number;
  timePerQuestion: number;
}

/** Pick `count` distinct rivals for a quick match using the match seed. */
export function rosterForSeed(seed: number, count = 3): DuelRivalDef[] {
  const rng = mulberry32((seed ^ 0x9e3779b9) >>> 0);
  const pool = [...DUEL_RIVALS];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.max(1, Math.min(count, pool.length)));
}

/**
 * Per-difficulty rival tuning. Rivals always use the same official scoring table as the player,
 * so only their accuracy and answering speed change: "Facile" is a genuinely gentler bracket
 * (chill win rate), "Moyen" is a fair fight and "Difficile" sharpens the whole roster.
 */
const RIVAL_TUNING: Record<Difficulty, { accuracy: number; timeFactor: number }> = {
  easy: { accuracy: -0.21, timeFactor: 1.22 },
  medium: { accuracy: -0.13, timeFactor: 1.12 },
  hard: { accuracy: -0.02, timeFactor: 1.0 },
  hyper: {accuracy:0,timeFactor:.98},
  ultra: {accuracy:.04,timeFactor:.96},
  chaotic: {accuracy:.07,timeFactor:.94},
};

/** Deterministically simulate a rival's ten rounds for a given match seed. */
export function simulateRivalRounds(rival: DuelRivalDef, input: DuelSimulationInput): DuelRound[] {
  const rng = mulberry32(hashString(`${rival.id}:${rival.avatarSeed}:${input.seed}`));
  const tuning = RIVAL_TUNING[input.difficulty];
  const accuracy = clamp(rival.accuracy + tuning.accuracy, 0.2, 0.94);
  const rounds: DuelRound[] = [];
  let streak = 0;
  for (let order = 1; order <= input.questionCount; order += 1) {
    const correct = rng() < accuracy;
    // Used fraction of the question clock: faster rivals leave more time on the clock.
    const usedFraction = clamp((0.72 - 0.42 * rival.speed + (rng() - 0.5) * 0.34) * tuning.timeFactor, 0.1, 0.92);
    streak = correct ? streak + 1 : 0;
    const remainingSeconds = correct ? clamp(Math.round((1 - usedFraction) * input.timePerQuestion), 1, input.timePerQuestion) : 0;
    rounds.push({ order, correct, remainingSeconds, ...scoreDuelRound(input.difficulty, remainingSeconds, correct, streak) });
  }
  return rounds;
}

export function aggregateRounds(rounds: DuelRound[]): Pick<DuelEntrant, 'total' | 'correct' | 'bestStreak' | 'speedTotal'> {
  let total = 0;
  let correct = 0;
  let bestStreak = 0;
  let current = 0;
  let speedTotal = 0;
  for (const round of [...rounds].sort((a, b) => a.order - b.order)) {
    total += round.totalPoints;
    if (round.correct) {
      correct += 1;
      current += 1;
      bestStreak = Math.max(bestStreak, current);
      speedTotal += Math.max(0, round.speedBonus);
    } else {
      current = 0;
    }
  }
  return { total, correct, bestStreak, speedTotal };
}

export function makeEntrant(profile: { id: string; name: string; isMe: boolean; level: number; title: string; accent: string; avatar: DuelAvatarSpec }, rounds: DuelRound[]): DuelEntrant {
  const ordered = [...rounds].sort((a, b) => a.order - b.order);
  return { ...profile, rounds: ordered, ...aggregateRounds(ordered) };
}

export function rivalEntrant(rival: DuelRivalDef, rounds: DuelRound[]): DuelEntrant {
  return makeEntrant(
    { id: rival.id, name: rival.name, isMe: false, level: rival.level, title: rival.title, accent: rival.accent, avatar: avatarSpecFor(rival.avatarSeed) },
    rounds,
  );
}

/**
 * Rank entrants: official scores first, then score, correct answers, best streak, speed bonus, name.
 * The same order is implemented server-side by `rankResultRows` in supabase/functions/_shared/roomResults.ts.
 */
export function rankEntrants(entrants: DuelEntrant[]): DuelStanding[] {
  const sorted = [...entrants].sort((a, b) =>
    Number(a.isOfficial === false) - Number(b.isOfficial === false)
    || b.total - a.total || b.correct - a.correct || b.bestStreak - a.bestStreak || b.speedTotal - a.speedTotal || a.name.localeCompare(b.name, 'fr'),
  );
  return sorted.map((entrant, index) => ({
    ...entrant,
    rank: index + 1,
    tied: index > 0 && sorted[index - 1].total === entrant.total && Boolean(sorted[index - 1].isOfficial) === Boolean(entrant.isOfficial),
  }));
}

/** My 1-based rank after each round, comparing cumulative scores only. */
export function duelRankTrack(entrants: DuelEntrant[]): number[] {
  const me = entrants.find(entrant => entrant.isMe);
  const count = entrants.reduce((max, entrant) => Math.max(max, entrant.rounds.length), 0);
  if (!me || count === 0) return [];
  const track: number[] = [];
  for (let round = 1; round <= count; round += 1) {
    const myScore = me.rounds.slice(0, round).reduce((sum, item) => sum + item.totalPoints, 0);
    let better = 0;
    for (const other of entrants) {
      if (other.isMe) continue;
      const score = other.rounds.slice(0, round).reduce((sum, item) => sum + item.totalPoints, 0);
      if (score > myScore) better += 1;
    }
    track.push(better + 1);
  }
  return track;
}

export type DuelKeyMomentKind = 'perfect' | 'comeback' | 'photo-finish' | 'domination' | 'streak' | 'heartbreak' | 'podium' | 'best-round' | 'fair-play';

export interface DuelKeyMoment {
  kind: DuelKeyMomentKind;
  icon: string;
  label: string;
  detail: string;
}

export interface DuelSummary {
  matchId: string;
  seed: number;
  difficulty: Difficulty;
  outcome: DuelOutcome;
  rank: number;
  totalPlayers: number;
  me: DuelStanding;
  winner: DuelStanding;
  /** Rival directly above me, or the runner-up when I win. Drives the quote and close-duel copy. */
  rival: DuelStanding | null;
  gapToNext: number | null;
  second: DuelStanding | null;
  /** My rank after each round. */
  rankTrack: number[];
  kicker: string;
  splash: string;
  headline: string;
  subline: string;
  keyMoment: DuelKeyMoment;
  rivalQuote: { author: string; quote: string } | null;
  perfect: boolean;
  accuracy: number;
  bestRound: DuelRound | null;
}

export function ordinalFr(value: number): string {
  return value === 1 ? '1er' : `${value}e`;
}

function buildKeyMoment(me: DuelStanding, track: number[], second: DuelStanding | null, rival: DuelStanding | null, bestRound: DuelRound | null): DuelKeyMoment {
  const questions = me.rounds.length;
  const gapSecond = second ? me.total - second.total : 0;
  if (questions > 0 && me.correct === questions) {
    return { kind: 'perfect', icon: 'diamond', label: 'Sans faute !', detail: `${questions} bonnes réponses sur ${questions}. Irréprochable.` };
  }
  const worstBeforeFinish = track.length > 1 ? Math.max(...track.slice(0, -1)) : me.rank;
  if (worstBeforeFinish >= me.rank + 2) {
    return {
      kind: 'comeback', icon: 'trending-up', label: 'Remontée héroïque',
      detail: `${ordinalFr(worstBeforeFinish)} en cours de route, ${ordinalFr(me.rank)} au finish !`,
    };
  }
  if (me.rank === 1 && second && gapSecond <= 60) {
    return { kind: 'photo-finish', icon: 'flash', label: 'Photo finish', detail: `+${gapSecond} pts devant ${second.name}. Tout s’est joué au finish.` };
  }
  if (me.rank === 1 && second && gapSecond >= 300) {
    return { kind: 'domination', icon: 'rocket', label: 'Démonstration', detail: `+${gapSecond} pts d’avance sur ${second.name}. Course de tête maîtrisée.` };
  }
  if (me.bestStreak >= 4) {
    return { kind: 'streak', icon: 'flame', label: 'Combo en feu', detail: `Série de ${me.bestStreak} bonnes réponses d’affilée.` };
  }
  if (me.rank > 1 && track.length >= 3 && Math.min(...track.slice(0, -1)) === 1) {
    return {
      kind: 'heartbreak', icon: 'heart-half', label: 'Ça s’est joué à rien',
      detail: `Tu menais encore en tête avant le money time. ${rival?.name ?? 'Ton rival'} a recollé au finish.`,
    };
  }
  if (me.rank === 1) {
    return { kind: 'domination', icon: 'trophy', label: 'Course maîtrisée', detail: `Tête du duel avec ${me.correct} bonnes réponses et une série max ×${me.bestStreak}.` };
  }
  if (me.rank <= 3) {
    return { kind: 'podium', icon: 'medal', label: 'Podium mérité', detail: `${me.correct} bonnes réponses · série max ×${me.bestStreak}.` };
  }
  if (bestRound) {
    return { kind: 'best-round', icon: 'star', label: 'Meilleure réponse', detail: `+${bestRound.totalPoints} pts sur la question ${bestRound.order}.` };
  }
  return { kind: 'podium', icon: 'star', label: 'Chaque duel fait progresser', detail: 'Rejoue pour tenter de battre ton record.' };
}

export interface DuelSummaryInput {
  matchId: string;
  seed: number;
  difficulty: Difficulty;
  entrants: DuelEntrant[];
}

/** Rank a finished duel and derive the ceremony's copy, highlight and rival reaction. */
export function summarizeDuel(input: DuelSummaryInput): { summary: DuelSummary; standings: DuelStanding[] } {
  const standings = rankEntrants(input.entrants);
  const me = standings.find(entry => entry.isMe);
  if (!me) throw new Error('Le joueur local doit participer au duel.');
  const totalPlayers = standings.length;
  const winner = standings[0];
  const second = standings[1] ?? null;
  const rivalAbove = me.rank > 1 ? standings[me.rank - 2] ?? null : null;
  const rival = rivalAbove ?? second;
  const gapToNext = me.rank > 1 ? (rivalAbove ? rivalAbove.total - me.total : null) : null;
  const gapSecond = second ? me.total - second.total : 0;
  const track = duelRankTrack(input.entrants);
  const meCancelled = me.isOfficial === false;
  const outcome: DuelOutcome = meCancelled ? 'defeat' : me.rank === 1 ? 'victory' : me.rank <= 3 && totalPlayers >= 3 ? 'podium' : 'defeat';
  const questions = me.rounds.length;
  const perfect = !meCancelled && questions > 0 && me.correct === questions;
  const accuracy = questions > 0 ? Math.round((me.correct / questions) * 100) : 0;
  const bestRound = [...me.rounds].sort((a, b) => b.totalPoints - a.totalPoints || a.order - b.order)[0] ?? null;
  let keyMoment = buildKeyMoment(me, track, second, rival, bestRound);
  if (meCancelled) keyMoment = { kind: 'fair-play', icon: 'shield-half', label: 'Score non officiel', detail: 'Fair Play : trois sorties en arrière-plan ont annulé cette manche.' };

  let splash = 'REVANCHE !';
  let headline = 'La revanche t’attend';
  let subline = gapToNext !== null ? `Encore ${gapToNext} pts pour dépasser ${rival?.name ?? 'ton rival'}.` : 'Relance un duel pour prendre ta revanche.';
  if (outcome === 'victory') {
    splash = 'VICTOIRE !';
    headline = gapSecond <= 60 ? 'Victoire au forceps !' : gapSecond >= 300 ? 'Démonstration !' : 'Victoire éclatante !';
    subline = second ? `+${gapSecond} pts devant ${second.name}.` : 'Seul en piste, sans partage.';
  } else if (outcome === 'podium') {
    splash = 'PODIUM !';
    headline = me.rank === 2 ? (gapToNext !== null && gapToNext <= 80 ? 'Si près du sommet !' : 'Sur le podium !') : 'Sur le podium !';
    subline = winner.id === me.id ? '' : `${winner.name} s’impose · tu prends la ${ordinalFr(me.rank)} place.`;
  } else if (totalPlayers === 2) {
    subline = winner.name + ' remporte ce duel avec ' + (winner.total - me.total) + ' pts d’avance.';
  } else {
    subline = gapToNext !== null
      ? `Encore ${gapToNext} pts pour monter sur le podium. ${winner.name} remporte ce duel.`
      : `${winner.name} remporte ce duel. La revanche est à portée.`;
  }
  if (meCancelled) {
    splash = 'MANCHE ANNULÉE';
    headline = 'Fair-play : score non officiel';
    subline = `${winner.name} remporte ce duel. Ton score n’est pas compté au classement officiel.`;
  }

  let rivalQuote: DuelSummary['rivalQuote'] = null;
  if (rival) {
    const def = RIVAL_BY_ID[rival.id];
    if (def) {
      const gap = Math.abs(rival.total - me.total);
      const quote = gap <= 60 ? def.quoteClose : me.rank === 1 ? def.quoteLose : def.quoteWin;
      rivalQuote = { author: rival.name, quote };
    }
  }

  return {
    standings,
    summary: {
      matchId: input.matchId, seed: input.seed, difficulty: input.difficulty, outcome, rank: me.rank, totalPlayers, me, winner, rival,
      gapToNext, second, rankTrack: track,
      kicker: `${ordinalFr(me.rank).toUpperCase()} SUR ${totalPlayers}`,
      splash, headline, subline, keyMoment, rivalQuote, perfect, accuracy, bestRound,
    },
  };
}

/** Share text for the ceremony's voluntary "Partager" action. */
export function duelShareText(summary: DuelSummary, standings: DuelStanding[], mode: 'demo' | 'live' = 'demo'): string {
  const lines = standings.map(entry => `${entry.rank}. ${entry.name}${entry.isMe ? ' (toi)' : ''} — ${entry.total} pts`);
  const me = summary.me;
  const live = mode === 'live';
  const title = summary.outcome === 'victory'
    ? `🏆 ${me.name} remporte le duel ${live ? 'en ligne ' : ''}Jump Star Quiz !`
    : `⚔️ Duel ${live ? 'en ligne ' : ''}Jump Star Quiz : ${me.name} termine ${ordinalFr(summary.rank)} sur ${summary.totalPlayers}.`;
  const tag = live ? '#JumpStarQuiz' : '#JumpStarQuiz · Mode Découverte (rivaux simulés)';
  return [
    title,
    `${me.total} pts · ${me.correct}/${me.rounds.length} bonnes réponses · série max ×${me.bestStreak} · ${summary.keyMoment.label}`,
    ...lines,
    `Tu veux ta revanche ? ${tag}`,
  ].join('\n');
}

export interface DuelHudMe {
  name: string;
  accent: string;
  avatar: DuelAvatarSpec;
}

export interface DuelHudRow {
  id: string;
  name: string;
  isMe: boolean;
  accent: string;
  avatar: DuelAvatarSpec;
  score: number;
  rank: number;
}

/**
 * Live scoreboard shown during the quiz. Only rounds up to `throughOrder` count, so rivals never
 * appear to have answered future questions. Ties keep the player ahead for readability; the final
 * ceremony applies the full tie-break rules through `summarizeDuel`.
 */
export function liveDuelHud(rivals: DuelEntrant[], myRounds: DuelRound[], me: DuelHudMe, throughOrder: number): DuelHudRow[] {
  const sum = (rounds: DuelRound[]) => rounds.reduce((total, round) => (round.order <= throughOrder ? total + round.totalPoints : total), 0);
  const rows: Array<Omit<DuelHudRow, 'rank'>> = [
    ...rivals.map(rival => ({ id: rival.id, name: rival.name, isMe: false, accent: rival.accent, avatar: rival.avatar, score: sum(rival.rounds) })),
    { id: 'me', name: me.name, isMe: true, accent: me.accent, avatar: me.avatar, score: sum(myRounds) },
  ];
  rows.sort((a, b) => b.score - a.score || Number(b.isMe) - Number(a.isMe) || a.name.localeCompare(b.name, 'fr'));
  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

// ---------------------------------------------------------------------------
// Local demo league ("Ligue des étoiles") — clearly labeled as a local ladder.
// ---------------------------------------------------------------------------

export interface DuelLadder {
  points: number;
  matches: number;
  wins: number;
  podiums: number;
  /** Consecutive victories. */
  streak: number;
  bestStreak: number;
}

export interface DuelTier {
  id: string;
  name: string;
  min: number;
  color: string;
  icon: string;
}

export const DUEL_TIERS: readonly DuelTier[] = [
  { id: 'bronze', name: 'Bronze', min: 0, color: '#e08a54', icon: 'shield' },
  { id: 'argent', name: 'Argent', min: 120, color: '#c7d2e6', icon: 'shield-half' },
  { id: 'or', name: 'Or', min: 300, color: '#ffd23f', icon: 'trophy' },
  { id: 'platine', name: 'Platine', min: 560, color: '#6ff0e0', icon: 'diamond' },
  { id: 'diamant', name: 'Diamant', min: 900, color: '#8fd3ff', icon: 'sparkles' },
  { id: 'legende', name: 'Légende', min: 1350, color: '#ff8ad8', icon: 'flame' },
];

export function createLadder(): DuelLadder {
  return { points: 0, matches: 0, wins: 0, podiums: 0, streak: 0, bestStreak: 0 };
}

/** Repair a persisted ladder payload. */
export function sanitizeLadder(input: unknown): DuelLadder {
  const base = createLadder();
  if (!input || typeof input !== 'object') return base;
  const source = input as Record<string, unknown>;
  const numbers: Array<keyof DuelLadder> = ['points', 'matches', 'wins', 'podiums', 'streak', 'bestStreak'];
  for (const key of numbers) {
    const value = source[key];
    if (typeof value === 'number' && Number.isFinite(value)) base[key] = Math.max(0, Math.round(value));
  }
  base.bestStreak = Math.max(base.bestStreak, base.streak);
  return base;
}

export function tierIndexFor(points: number): number {
  let index = 0;
  for (let i = 0; i < DUEL_TIERS.length; i += 1) {
    if (points >= DUEL_TIERS[i].min) index = i;
  }
  return index;
}

export interface DuelTierProgress {
  tier: DuelTier;
  index: number;
  next: DuelTier | null;
  floor: number;
  ceil: number | null;
  /** 0..1 progress inside the current tier (1 at the top tier). */
  progress: number;
  toNext: number | null;
}

export function tierProgress(points: number): DuelTierProgress {
  const safe = Math.max(0, points);
  const index = tierIndexFor(safe);
  const tier = DUEL_TIERS[index];
  const next = DUEL_TIERS[index + 1] ?? null;
  const floor = tier.min;
  const ceil = next ? next.min : null;
  const progress = ceil === null ? 1 : clamp((safe - floor) / (ceil - floor), 0, 1);
  return { tier, index, next, floor, ceil, progress, toNext: ceil === null ? null : Math.max(0, ceil - safe) };
}

export interface LadderUpdate {
  before: DuelLadder;
  after: DuelLadder;
  baseDelta: number;
  streakBonus: number;
  delta: number;
  /** True when a defeat would have dropped below the current tier floor; protection kept the player safe. */
  protectedLoss: boolean;
  tierBefore: DuelTier;
  tierAfter: DuelTier;
  promoted: boolean;
  progressBefore: DuelTierProgress;
  progressAfter: DuelTierProgress;
}

/** Ranked points: win +30, 2nd +18, 3rd +12, 4th -12 with demotion protection + win-streak bonus (max +6). */
export function applyDuelToLadder(ladder: DuelLadder, outcome: DuelOutcome, rank: number): LadderUpdate {
  const before = sanitizeLadder(ladder);
  const progressBefore = tierProgress(before.points);
  const baseDelta = outcome === 'victory' ? 30 : outcome === 'podium' ? (rank === 2 ? 18 : 12) : -12;
  const nextWinStreak = outcome === 'victory' ? before.streak + 1 : 0;
  const streakBonus = outcome === 'victory' ? Math.min(6, Math.max(0, nextWinStreak - 1) * 2) : 0;
  const delta = baseDelta + streakBonus;
  let afterPoints = before.points + delta;
  let protectedLoss = false;
  if (baseDelta < 0) {
    const floor = progressBefore.floor;
    if (afterPoints < floor) { afterPoints = floor; protectedLoss = before.points > floor; }
    afterPoints = Math.max(0, afterPoints);
  }
  const after: DuelLadder = {
    points: afterPoints,
    matches: before.matches + 1,
    wins: before.wins + (outcome === 'victory' ? 1 : 0),
    podiums: before.podiums + (outcome !== 'defeat' ? 1 : 0),
    streak: nextWinStreak,
    bestStreak: Math.max(before.bestStreak, nextWinStreak),
  };
  const progressAfter = tierProgress(after.points);
  return {
    before, after, baseDelta, streakBonus, delta: after.points - before.points, protectedLoss,
    tierBefore: progressBefore.tier, tierAfter: progressAfter.tier, promoted: progressAfter.index > progressBefore.index,
    progressBefore, progressAfter,
  };
}

// ---------------------------------------------------------------------------
// Online rooms → VictoryCeremony adapter (server-authoritative results)
// ---------------------------------------------------------------------------

export interface OnlineCeremonyProgress {
  xpGained: number;
  levelBefore: number;
  levelAfter: number;
  streakCurrent: number | null;
  streakBest: number | null;
}

export interface OnlineCeremonyMeta {
  roomId: string;
  roomCode: string;
  difficulty: Difficulty;
  isHost: boolean;
  official: boolean;
  /** Server progression returned by finish-quiz-session; null when this client did not see its own finish. */
  xp: OnlineCeremonyProgress | null;
}

export interface OnlineCeremonyData {
  summary: DuelSummary;
  standings: DuelStanding[];
  meta: OnlineCeremonyMeta;
}

const ONLINE_ACCENTS = ['#ffda38', '#5be3f5', '#ff86e0', '#6cf0aa', '#b69cff', '#ff9d5c', '#8ab4ff', '#ff6a6f'];

function roundsFromStanding(standing: RoomResultStanding): DuelRound[] {
  return [...standing.rounds]
    .sort((a, b) => a.question_order - b.question_order)
    .map(round => ({
      order: round.question_order,
      correct: round.is_correct,
      remainingSeconds: round.time_remaining,
      basePoints: round.base_points,
      speedBonus: round.speed_bonus,
      streakBonus: round.streak_bonus,
      totalPoints: round.total_points,
    }));
}

/**
 * Turn the server's official room results into the exact data the VictoryCeremony renders.
 * Returns null while the room is not completed; throws when the viewer is not in the standings.
 * No rival quote is attached: real opponents do not have a scripted reaction.
 */
export function ceremonyFromRoomResults(input: {
  results: RoomResults;
  meId: string;
  xp?: OnlineCeremonyProgress | null;
}): OnlineCeremonyData | null {
  const { results, meId } = input;
  if (results.state !== 'completed') return null;
  const mine = results.standings.find(entry => entry.user_id === meId);
  if (!mine) throw new Error('Ton résultat est introuvable dans ce salon.');
  const entrants: DuelEntrant[] = results.standings.map((standing, index) => {
    const rounds = roundsFromStanding(standing);
    return {
      id: `online:${standing.user_id}`,
      name: standing.username,
      isMe: standing.user_id === meId,
      level: standing.level,
      title: standing.is_host ? 'Hôte du salon' : 'Challenger',
      accent: ONLINE_ACCENTS[index % ONLINE_ACCENTS.length],
      avatar: sanitizeAvatarSpec(standing.avatar) ?? avatarSpecFor(`user:${standing.user_id}`),
      rounds,
      ...aggregateRounds(rounds),
      isOfficial: standing.is_official,
      fairPlayStatus: standing.fair_play_status,
    };
  });
  const { summary, standings } = summarizeDuel({
    matchId: `online:${results.room_id}`,
    seed: 0,
    difficulty: results.difficulty,
    entrants,
  });
  return {
    summary,
    standings,
    meta: {
      roomId: results.room_id,
      roomCode: results.code,
      difficulty: results.difficulty,
      isHost: results.host_user_id === meId,
      official: mine.is_official,
      xp: input.xp ?? null,
    },
  };
}
