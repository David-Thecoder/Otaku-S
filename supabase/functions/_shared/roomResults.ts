/**
 * Online duel V5 — shared, dependency-free room logic.
 *
 * This module is imported by the Deno Edge Functions (get-room-results, get-room, finish-quiz-session,
 * save-my-avatar) AND by the Node unit tests / local gateway. It therefore has NO runtime imports.
 *
 * Security contract:
 * - standings are computed only from server-written rows (scores, answers, quiz_sessions);
 * - this module never selects answer secrets (the question answer key or the player's chosen letter);
 * - rounds exposed after the room completes carry the question ORDER and the points only;
 * - tie-breakers are deterministic and identical to the client's `rankEntrants`.
 */

export type AvatarKey = 'hair' | 'hairColor' | 'skin' | 'eyes' | 'accessory' | 'outfit';
export interface AvatarSpec {
  hair: number;
  hairColor: number;
  skin: number;
  eyes: number;
  accessory: number;
  outfit: number;
}

/** Must stay in sync with AVATAR_COUNTS in src/features/duel/engine.ts (asserted by serverContract.test.mjs). */
export const AVATAR_KEYS: readonly AvatarKey[] = ['hair', 'hairColor', 'skin', 'eyes', 'accessory', 'outfit'];
export const AVATAR_COUNTS: Readonly<Record<AvatarKey, number>> = { hair: 5, hairColor: 8, skin: 4, eyes: 6, accessory: 6, outfit: 6 };

/** Strict parser for writes: every key must be an integer inside its bound, no silent clamping. */
export function parseAvatarStrict(input: unknown): AvatarSpec | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const source = input as Record<string, unknown>;
  const spec = {} as AvatarSpec;
  for (const key of AVATAR_KEYS) {
    const value = source[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value >= AVATAR_COUNTS[key]) return null;
    spec[key] = value;
  }
  return spec;
}

/** Deterministic 32-bit FNV-1a hash (same as the client engine). */
export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Tiny deterministic PRNG (Mulberry32), same as the client engine. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Original avatar spec generated from a seed — identical to `avatarSpecFor` on the client. */
export function avatarSpecFor(seedText: string): AvatarSpec {
  const rng = mulberry32(hashString(`jsq-avatar:${seedText}`));
  return {
    hair: Math.floor(rng() * AVATAR_COUNTS.hair),
    hairColor: Math.floor(rng() * AVATAR_COUNTS.hairColor),
    skin: Math.floor(rng() * AVATAR_COUNTS.skin),
    eyes: Math.floor(rng() * AVATAR_COUNTS.eyes),
    accessory: Math.floor(rng() * AVATAR_COUNTS.accessory),
    outfit: Math.floor(rng() * AVATAR_COUNTS.outfit),
  };
}

/** Lenient repair for stored values: clamps numbers, falls back to a deterministic avatar when unusable. */
export function avatarOrFallback(input: unknown, seedText: string): AvatarSpec {
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    const source = input as Record<string, unknown>;
    const spec = {} as AvatarSpec;
    let valid = true;
    for (const key of AVATAR_KEYS) {
      const value = source[key];
      if (typeof value !== 'number' || !Number.isFinite(value)) { valid = false; break; }
      spec[key] = Math.min(AVATAR_COUNTS[key] - 1, Math.max(0, Math.round(value)));
    }
    if (valid) return spec;
  }
  return avatarSpecFor(seedText);
}

// ---------------------------------------------------------------------------
// Row shapes (only the columns listed in the SELECTs below ever reach this module)
// ---------------------------------------------------------------------------

export interface RoomRow { id: string; code: string; host_user_id: string; status: string; difficulty: string; universe_id?: string | null; }
export interface MemberRow { user_id: string; role?: string; status: string; quiz_session_id: string | null; is_ready?: boolean; joined_at?: string; }
export interface ProfileRow { user_id: string; username?: string | null; avatar_url?: string | null; avatar?: unknown; level?: number | null; }
export interface SessionRow { id: string; user_id?: string; status: string; question_count: number; time_per_question?: number; }
export interface ScoreRow {
  quiz_session_id?: string | null; user_id?: string; room_id?: string | null;
  total_points: number; base_points_total?: number; speed_bonus_total?: number; streak_bonus_total?: number;
  correct_answers: number; wrong_answers?: number; accuracy_rate?: number; average_time?: number; best_streak: number;
  fair_play_status?: string | null; is_official?: boolean | null;
}
export interface AnswerRow {
  quiz_session_id: string; user_id?: string; question_id: string; is_correct: boolean; time_remaining?: number;
  base_points?: number; speed_bonus?: number; streak_bonus?: number; total_points?: number; answered_at?: string;
}
export interface SessionQuestionRow { quiz_session_id: string; question_id: string; question_order: number; }

export type FairPlayStatus = 'valid' | 'suspicious' | 'cancelled';
export type RoomResultsState = 'waiting' | 'pending' | 'completed' | 'closed';

export interface RoomResultRound {
  question_order: number;
  is_correct: boolean;
  time_remaining: number;
  base_points: number;
  speed_bonus: number;
  streak_bonus: number;
  total_points: number;
}

export interface RoomResultStanding {
  user_id: string;
  username: string;
  avatar: AvatarSpec;
  level: number;
  is_host: boolean;
  rank: number;
  tied: boolean;
  total_points: number;
  correct_answers: number;
  question_count: number;
  accuracy_rate: number;
  best_streak: number;
  speed_bonus_total: number;
  fair_play_status: FairPlayStatus;
  is_official: boolean;
  rounds: RoomResultRound[];
}

export interface RoomResultPartial {
  user_id: string;
  username: string;
  avatar: AvatarSpec;
  level: number;
  is_host: boolean;
  finished: boolean;
  total_points: number | null;
  correct_answers: number | null;
  is_official: boolean;
  fair_play_status: FairPlayStatus;
}

export interface RoomResults {
  room_id: string;
  code: string;
  host_user_id: string;
  status: string;
  difficulty: string;
  state: RoomResultsState;
  total_players: number;
  finished_players: number;
  standings: RoomResultStanding[];
  partial: RoomResultPartial[];
  pending: Array<{ user_id: string; username: string }>;
  me: { user_id: string; finished: boolean; rank: number | null; total_points: number; is_official: boolean };
}

const fairPlay = (value: unknown): FairPlayStatus => (value === 'valid' || value === 'suspicious' ? value : 'cancelled');
const num = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : Number.isFinite(Number(value)) ? Number(value) : 0);

/**
 * Official ranking order: official scores first, then total points, correct answers, best streak,
 * speed bonus total, username (fr) and finally user id for a stable, reproducible order.
 */
export function rankResultRows<T extends { user_id: string; username: string; is_official: boolean; total_points: number; correct_answers: number; best_streak: number; speed_bonus_total: number }>(rows: T[]): Array<T & { rank: number; tied: boolean }> {
  const sorted = [...rows].sort((a, b) =>
    Number(b.is_official) - Number(a.is_official)
    || b.total_points - a.total_points
    || b.correct_answers - a.correct_answers
    || b.best_streak - a.best_streak
    || b.speed_bonus_total - a.speed_bonus_total
    || a.username.localeCompare(b.username, 'fr')
    || (a.user_id < b.user_id ? -1 : a.user_id > b.user_id ? 1 : 0));
  let previous: T | null = null;
  return sorted.map((row, index) => {
    const tied = Boolean(previous && previous.total_points === row.total_points && Boolean(previous.is_official) === Boolean(row.is_official));
    const ranked = { ...row, rank: index + 1, tied };
    previous = row;
    return ranked;
  });
}

export interface RoomResultsInput {
  room: RoomRow;
  members: MemberRow[];
  profiles: ProfileRow[];
  sessions: SessionRow[];
  scores: ScoreRow[];
  answers: AnswerRow[];
  questions: SessionQuestionRow[];
  userId?: string;
}

/** Pure results builder: pending until every joined member's current session is finished (or cancelled). */
export function computeRoomResults(input: RoomResultsInput): RoomResults {
  const { room } = input;
  const members = (input.members ?? []).filter(member => member.status === 'joined');
  const profiles = new Map((input.profiles ?? []).map(profile => [profile.user_id, profile]));
  const sessions = new Map((input.sessions ?? []).map(session => [session.id, session]));
  // Only the scores/answers of the sessions currently attached to joined members are trusted, so a
  // rematch (new sessions) or a previous round can never leak into the new standings.
  const scoreBySession = new Map<string, ScoreRow>();
  for (const score of input.scores ?? []) {
    if (score.quiz_session_id) scoreBySession.set(score.quiz_session_id, score);
  }
  const orderByQuestion = new Map<string, number>();
  for (const item of input.questions ?? []) {
    orderByQuestion.set(`${item.quiz_session_id}:${item.question_id}`, Number(item.question_order));
  }
  const answersBySession = new Map<string, AnswerRow[]>();
  for (const answer of input.answers ?? []) {
    const list = answersBySession.get(answer.quiz_session_id) ?? [];
    list.push(answer);
    answersBySession.set(answer.quiz_session_id, list);
  }

  const buildRounds = (sessionId: string, questionCount: number): RoomResultRound[] => {
    const byOrder = new Map<number, AnswerRow>();
    (answersBySession.get(sessionId) ?? []).forEach((answer, index) => {
      const order = orderByQuestion.get(`${sessionId}:${answer.question_id}`) ?? index + 1;
      if (!byOrder.has(order)) byOrder.set(order, answer);
    });
    const rounds: RoomResultRound[] = [];
    for (let order = 1; order <= questionCount; order += 1) {
      const answer = byOrder.get(order);
      rounds.push(answer ? {
        question_order: order,
        is_correct: Boolean(answer.is_correct),
        time_remaining: num(answer.time_remaining),
        base_points: num(answer.base_points),
        speed_bonus: num(answer.speed_bonus),
        streak_bonus: num(answer.streak_bonus),
        total_points: num(answer.total_points),
      } : { question_order: order, is_correct: false, time_remaining: 0, base_points: 0, speed_bonus: 0, streak_bonus: 0, total_points: 0 });
    }
    return rounds;
  };

  const rows = members.map(member => {
    const profile = profiles.get(member.user_id);
    const username = String(profile?.username ?? 'Challenger');
    const levelValue = num(profile?.level ?? 1);
    const level = Math.max(1, Math.round(levelValue));
    const session = member.quiz_session_id ? sessions.get(member.quiz_session_id) : undefined;
    const score = member.quiz_session_id ? scoreBySession.get(member.quiz_session_id) : undefined;
    const questionCount = Math.max(1, Math.round(num(session?.question_count) || 10));
    // Cancelled (forfeit or Fair Play) and completed sessions count as done even if the score row is
    // missing: a room must never stay pending forever because of one inconsistent session row.
    const finished = Boolean(score) || session?.status === 'cancelled' || session?.status === 'completed';
    return { member, username, level, session, score, questionCount, finished };
  });

  const totalPlayers = rows.length;
  const finishedPlayers = rows.filter(row => row.finished).length;
  const allDone = totalPlayers > 0 && finishedPlayers === totalPlayers;
  const state: RoomResultsState = room.status === 'waiting' ? 'waiting' : room.status === 'closed' ? 'closed' : allDone ? 'completed' : 'pending';

  const partial: RoomResultPartial[] = rows.map(row => ({
    user_id: row.member.user_id,
    username: row.username,
    avatar: avatarOrFallback(profiles.get(row.member.user_id)?.avatar, `user:${row.member.user_id}`),
    level: row.level,
    is_host: row.member.user_id === room.host_user_id,
    finished: row.finished,
    total_points: row.score ? num(row.score.total_points) : null,
    correct_answers: row.score ? num(row.score.correct_answers) : null,
    is_official: row.score ? Boolean(row.score.is_official) : false,
    fair_play_status: row.score ? fairPlay(row.score.fair_play_status) : 'cancelled',
  }));

  let standings: RoomResultStanding[] = [];
  if (state === 'completed') {
    standings = rankResultRows(rows.map(row => ({
      user_id: row.member.user_id,
      username: row.username,
      avatar: avatarOrFallback(profiles.get(row.member.user_id)?.avatar, `user:${row.member.user_id}`),
      level: row.level,
      is_host: row.member.user_id === room.host_user_id,
      total_points: num(row.score?.total_points),
      correct_answers: num(row.score?.correct_answers),
      question_count: row.questionCount,
      accuracy_rate: num(row.score?.accuracy_rate),
      best_streak: num(row.score?.best_streak),
      speed_bonus_total: num(row.score?.speed_bonus_total),
      fair_play_status: row.score ? fairPlay(row.score.fair_play_status) : 'cancelled',
      is_official: row.score ? Boolean(row.score.is_official) : false,
      rounds: buildRounds(row.member.quiz_session_id ?? '', row.questionCount),
    })));
  }

  const viewer = input.userId ?? '';
  const mine = standings.find(entry => entry.user_id === viewer);
  const myPartial = partial.find(entry => entry.user_id === viewer);

  return {
    room_id: room.id,
    code: room.code,
    host_user_id: room.host_user_id,
    status: room.status,
    difficulty: room.difficulty,
    state,
    total_players: totalPlayers,
    finished_players: finishedPlayers,
    standings,
    partial,
    pending: partial.filter(entry => !entry.finished).map(entry => ({ user_id: entry.user_id, username: entry.username })),
    me: {
      user_id: viewer,
      finished: Boolean(myPartial?.finished),
      rank: mine ? mine.rank : null,
      total_points: mine ? mine.total_points : (myPartial?.total_points ?? 0),
      is_official: mine ? mine.is_official : Boolean(myPartial?.is_official),
    },
  };
}

export interface RoomPayloadInput {
  room: Record<string, unknown> & { id: string };
  members: MemberRow[];
  profiles: ProfileRow[];
  scores: Array<Pick<ScoreRow, 'quiz_session_id' | 'total_points'>>;
  userId: string;
}

/**
 * Room lobby payload. Scores and `finished` are matched on the participant's CURRENT quiz session so a
 * rematch (new sessions) never reuses the previous round's scores. Avatars travel with the payload so
 * every client renders real opponents in the lobby and the ceremony.
 */
export function buildRoomPayload(input: RoomPayloadInput) {
  const joined = (input.members ?? []).filter(member => member.status === 'joined');
  const profileByUser = new Map((input.profiles ?? []).map(profile => [profile.user_id, profile]));
  const scoreBySession = new Map<string, number>();
  for (const score of input.scores ?? []) {
    if (score.quiz_session_id) scoreBySession.set(score.quiz_session_id, num(score.total_points));
  }
  const mine = joined.find(member => member.user_id === input.userId);
  return {
    ...input.room,
    participants: joined.map(member => {
      const profile = profileByUser.get(member.user_id);
      const hasScore = Boolean(member.quiz_session_id && scoreBySession.has(member.quiz_session_id));
      return {
        user_id: member.user_id,
        role: member.role ?? 'player',
        status: member.status,
        username: String(profile?.username ?? 'Challenger'),
        avatar_url: profile?.avatar_url ?? null,
        avatar: avatarOrFallback(profile?.avatar, `user:${member.user_id}`),
        score: hasScore && member.quiz_session_id ? scoreBySession.get(member.quiz_session_id) ?? 0 : 0,
        finished: hasScore,
        is_ready: Boolean(member.is_ready),
      };
    }),
    my_quiz_session_id: mine?.quiz_session_id ?? null,
  };
}

// ---------------------------------------------------------------------------
// Supabase admin helpers (service role only — called from Edge Functions)
// ---------------------------------------------------------------------------

export async function roomResultsPayload(admin: any, roomId: string, userId: string): Promise<RoomResults | null> {
  if (!roomId) return null;
  const { data: room, error: roomError } = await admin.from('rooms').select('id,code,host_user_id,status,difficulty,universe_id').eq('id', roomId).maybeSingle();
  if (roomError) throw roomError;
  if (!room) return null;
  const { data: members, error: membersError } = await admin.from('room_participants').select('user_id,role,status,quiz_session_id,is_ready,joined_at').eq('room_id', roomId).order('joined_at');
  if (membersError) throw membersError;
  const memberRows = (members ?? []) as MemberRow[];
  const userIds = memberRows.map(member => member.user_id);
  const profilesResult = userIds.length
    ? await admin.from('profiles').select('user_id,username,avatar_url,avatar,level').in('user_id', userIds)
    : { data: [], error: null };
  if (profilesResult.error) throw profilesResult.error;
  const sessionIds = memberRows.map(member => member.quiz_session_id).filter((id): id is string => Boolean(id));

  let sessions: SessionRow[] = [];
  let scores: ScoreRow[] = [];
  let answers: AnswerRow[] = [];
  let questions: SessionQuestionRow[] = [];
  if (sessionIds.length) {
    const [sessionResult, scoreResult, answerResult, questionResult] = await Promise.all([
      admin.from('quiz_sessions').select('id,user_id,status,question_count,time_per_question').in('id', sessionIds),
      admin.from('scores').select('quiz_session_id,user_id,total_points,base_points_total,speed_bonus_total,streak_bonus_total,correct_answers,wrong_answers,accuracy_rate,average_time,best_streak,fair_play_status,is_official').in('quiz_session_id', sessionIds),
      admin.from('answers').select('quiz_session_id,user_id,question_id,is_correct,time_remaining,base_points,speed_bonus,streak_bonus,total_points').in('quiz_session_id', sessionIds).order('answered_at'),
      admin.from('quiz_session_questions').select('quiz_session_id,question_id,question_order').in('quiz_session_id', sessionIds),
    ]);
    if (sessionResult.error) throw sessionResult.error;
    if (scoreResult.error) throw scoreResult.error;
    if (answerResult.error) throw answerResult.error;
    if (questionResult.error) throw questionResult.error;
    sessions = (sessionResult.data ?? []) as SessionRow[];
    scores = (scoreResult.data ?? []) as ScoreRow[];
    answers = (answerResult.data ?? []) as AnswerRow[];
    questions = (questionResult.data ?? []) as SessionQuestionRow[];
  }

  return computeRoomResults({
    room: room as RoomRow,
    members: memberRows,
    profiles: (profilesResult.data ?? []) as ProfileRow[],
    sessions,
    scores,
    answers,
    questions,
    userId,
  });
}
