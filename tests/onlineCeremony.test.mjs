import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATAR_COUNTS as SERVER_COUNTS, avatarOrFallback, avatarSpecFor as serverAvatarSpecFor, buildRoomPayload,
  computeRoomResults, parseAvatarStrict, rankResultRows, roomResultsPayload,
} from '../supabase/functions/_shared/roomResults.ts';
import {
  AVATAR_COUNTS, avatarSpecFor, ceremonyFromRoomResults, duelShareText, rankEntrants,
} from '../src/features/duel/engine.ts';

// ---------------------------------------------------------------------------
// Fixtures: a two-player room whose sessions follow the real server scoring shape
// ---------------------------------------------------------------------------

const ROOM = { id: 'room-1', code: 'K7M2QX', host_user_id: 'u-alice', status: 'active', difficulty: 'medium' };
const ALICE = { user_id: 'u-alice', username: 'Alice', level: 4, avatar: { hair: 1, hairColor: 3, skin: 0, eyes: 2, accessory: 0, outfit: 4 } };
const BOB = { user_id: 'u-bob', username: 'Bob', level: 2, avatar: { hair: 2, hairColor: 0, skin: 1, eyes: 1, accessory: 3, outfit: 2 } };

function roundsFor(pointsPerRound, correctFlags) {
  // pointsPerRound: base points per question (medium = 150); correctFlags drives correctness.
  const answered = [];
  let streak = 0;
  correctFlags.forEach((correct, index) => {
    streak = correct ? streak + 1 : 0;
    const remaining = correct ? 14 - index : 0;
    const base = correct ? pointsPerRound : 0;
    const speed = correct ? Math.max(0, remaining) : 0;
    const bonus = correct ? (streak >= 5 ? 100 : streak >= 3 ? 50 : 0) : 0;
    answered.push({
      question_id: `q${index + 1}`, is_correct: correct, time_remaining: remaining,
      base_points: base, speed_bonus: speed, streak_bonus: bonus, total_points: base + speed + bonus,
    });
  });
  return answered;
}

function scoreFrom(answered, extra = {}) {
  const correct = answered.filter(a => a.is_correct).length;
  let streak = 0; let best = 0;
  for (const a of answered) { streak = a.is_correct ? streak + 1 : 0; best = Math.max(best, streak); }
  return {
    total_points: answered.reduce((total, a) => total + a.total_points, 0),
    base_points_total: answered.reduce((total, a) => total + a.base_points, 0),
    speed_bonus_total: answered.reduce((total, a) => total + a.speed_bonus, 0),
    streak_bonus_total: answered.reduce((total, a) => total + a.streak_bonus, 0),
    correct_answers: correct, wrong_answers: answered.length - correct,
    accuracy_rate: Math.round((correct / answered.length) * 10000) / 100,
    best_streak: best, fair_play_status: 'valid', is_official: true, ...extra,
  };
}

function roomInput(overrides = {}) {
  const aliceAnswers = roundsFor(150, [true, true, true, true, false, true, false, true, false, false]); // 4-streak then mixed
  const bobAnswers = roundsFor(150, [true, true, false, true, true, true, false, false, true, false]);
  const sessions = [
    { id: 's-alice', user_id: 'u-alice', status: 'completed', question_count: 10, time_per_question: 30 },
    { id: 's-bob', user_id: 'u-bob', status: 'completed', question_count: 10, time_per_question: 30 },
  ];
  const members = [
    { room_id: 'room-1', user_id: 'u-alice', role: 'host', status: 'joined', quiz_session_id: 's-alice', is_ready: true, joined_at: '2026-12-30T10:00:00Z' },
    { room_id: 'room-1', user_id: 'u-bob', role: 'player', status: 'joined', quiz_session_id: 's-bob', is_ready: true, joined_at: '2026-12-30T10:00:05Z' },
  ];
  const scores = [
    { quiz_session_id: 's-alice', user_id: 'u-alice', room_id: 'room-1', ...scoreFrom(aliceAnswers) },
    { quiz_session_id: 's-bob', user_id: 'u-bob', room_id: 'room-1', ...scoreFrom(bobAnswers) },
  ];
  const questions = [
    ...aliceAnswers.map((a, i) => ({ quiz_session_id: 's-alice', question_id: a.question_id, question_order: i + 1 })),
    ...bobAnswers.map((a, i) => ({ quiz_session_id: 's-bob', question_id: a.question_id, question_order: i + 1 })),
  ];
  const answers = [
    ...aliceAnswers.map(a => ({ quiz_session_id: 's-alice', user_id: 'u-alice', ...a, answered_at: '2026-12-30T10:01:00Z' })),
    ...bobAnswers.map(a => ({ quiz_session_id: 's-bob', user_id: 'u-bob', ...a, answered_at: '2026-12-30T10:01:01Z' })),
  ];
  return {
    room: ROOM, members, profiles: [ALICE, BOB], sessions, scores, answers, questions, userId: 'u-alice',
    ...overrides,
  };
}

// A tiny chainable stand-in for the service-role Supabase client used by roomResultsPayload().
function makeAdmin(tables) {
  const selects = [];
  const from = (table) => {
    const state = { select: '', filters: [] };
    const rows = () => (tables[table] ?? []).filter(row => state.filters.every(([column, value, set]) => (set ? set.has(row[column]) : row[column] === value)));
    const builder = {
      select(columns) { state.select = columns; selects.push({ table, columns }); return builder; },
      eq(column, value) { state.filters.push([column, value]); return builder; },
      in(column, values) { const set = new Set(values); state.filters.push([column, values, set]); return builder; },
      order() { return builder; },
      maybeSingle() { const list = rows(); return Promise.resolve({ data: list[0] ?? null, error: null }); },
      then(resolve, reject) {
        const result = { data: rows(), error: null };
        return Promise.resolve(result).then(resolve, reject);
      },
    };
    return builder;
  };
  return { from, selects };
}

// ---------------------------------------------------------------------------
// Pure room results
// ---------------------------------------------------------------------------

test('results stay hidden until every joined player is done; partial scores only for finished players', () => {
  const input = roomInput();
  const waiting = computeRoomResults({ ...input, room: { ...ROOM, status: 'waiting' }, sessions: [], scores: [], answers: [], questions: [] });
  assert.equal(waiting.state, 'waiting');
  assert.deepEqual(waiting.standings, []);
  assert.equal(waiting.finished_players, 0);

  // Bob is still playing: Alice's session has a score, Bob's is still active.
  const pending = computeRoomResults({
    ...input,
    members: input.members.map(m => (m.user_id === 'u-bob' ? { ...m, quiz_session_id: 's-bob' } : m)),
    sessions: [input.sessions[0], { ...input.sessions[1], status: 'active' }],
    scores: [input.scores[0]],
    answers: input.answers.filter(a => a.quiz_session_id === 's-alice'),
    questions: input.questions.filter(q => q.quiz_session_id === 's-alice'),
  });
  assert.equal(pending.state, 'pending');
  assert.deepEqual(pending.standings, [], 'standings must not leak while the room is pending');
  assert.equal(pending.finished_players, 1);
  assert.deepEqual(pending.pending, [{ user_id: 'u-bob', username: 'Bob' }]);
  const alice = pending.partial.find(row => row.user_id === 'u-alice');
  const bob = pending.partial.find(row => row.user_id === 'u-bob');
  assert.equal(alice.finished, true);
  assert.equal(alice.total_points, input.scores[0].total_points);
  assert.equal(bob.finished, false);
  assert.equal(bob.total_points, null);
  assert.equal(pending.me.finished, true);
  assert.equal(pending.me.rank, null, 'rank is only official once the room is completed');
});

test('completed room ranks players with the official tie-breakers and exposes rounds without answer secrets', () => {
  const input = roomInput();
  const results = computeRoomResults(input);
  assert.equal(results.state, 'completed');
  assert.equal(results.total_players, 2);
  assert.equal(results.finished_players, 2);
  assert.equal(results.standings.length, 2);
  const [first, second] = results.standings;
  assert.ok(first.total_points >= second.total_points);
  assert.equal(first.rank, 1);
  assert.equal(second.rank, 2);
  assert.equal(first.is_host, true);
  assert.equal(second.is_host, false);
  assert.equal(first.rounds.length, 10);
  assert.deepEqual(first.rounds.map(r => r.question_order), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  // Totals are recomputed from the rounds the server stored (same official table).
  assert.equal(first.rounds.reduce((total, r) => total + r.total_points, 0), first.total_points);
  assert.equal(first.correct_answers, first.rounds.filter(r => r.is_correct).length);
  // No answer key and no selected option in anything the ceremony receives.
  const serialized = JSON.stringify(results);
  assert.doesNotMatch(serialized, /correct_option|selected_option|correctOption/);
  // Viewer-scoped summary.
  assert.equal(results.me.user_id, 'u-alice');
  assert.equal(results.me.rank, first.user_id === 'u-alice' ? 1 : 2);
  assert.equal(results.me.is_official, true);
});

test('tie-breakers: points, then correct answers, best streak, speed bonus, name', () => {
  const base = { user_id: 'a', username: 'Ana', is_official: true, total_points: 900, correct_answers: 5, best_streak: 2, speed_bonus_total: 80 };
  const rows = [
    base,
    { ...base, user_id: 'b', username: 'Bob', total_points: 900, correct_answers: 6 },
    { ...base, user_id: 'c', username: 'Cid', total_points: 950, correct_answers: 4 },
    { ...base, user_id: 'd', username: 'Dee', total_points: 900, correct_answers: 5, best_streak: 4 },
    { ...base, user_id: 'e', username: 'Eve', total_points: 900, correct_answers: 5, best_streak: 2, speed_bonus_total: 95 },
    { ...base, user_id: 'f', username: 'Abe', total_points: 900, correct_answers: 5, best_streak: 2, speed_bonus_total: 80 },
  ];
  const ranked = rankResultRows(rows);
  assert.deepEqual(ranked.map(r => r.user_id), ['c', 'b', 'd', 'e', 'f', 'a']);
  // Ties are flagged when the total matches the player ranked just above.
  assert.equal(ranked.find(r => r.user_id === 'e').tied, true, '900 pts just below another 900 pts');
  assert.equal(ranked.find(r => r.user_id === 'c').tied, false, '950 pts is alone at the top');
  assert.equal(ranked.find(r => r.user_id === 'b').tied, false, '900 pts right below 950 pts is not tied');
  // Stable even with identical names: user id breaks the tie.
  const twins = rankResultRows([
    { ...base, user_id: 'z', username: 'Same' }, { ...base, user_id: 'm', username: 'Same' },
  ]);
  assert.deepEqual(twins.map(r => r.user_id), ['m', 'z']);
});

test('a fair-play cancelled score is ranked after every official player, whatever its points', () => {
  const input = roomInput();
  const cancelled = {
    ...input.scores[1], is_official: false, fair_play_status: 'cancelled', total_points: 99999,
  };
  const results = computeRoomResults({
    ...input,
    members: input.members.map(m => (m.user_id === 'u-bob' ? m : { ...m, role: 'player' })),
    scores: [input.scores[0], cancelled],
  });
  assert.equal(results.standings[0].user_id, 'u-alice');
  assert.equal(results.standings[0].rank, 1);
  assert.equal(results.standings[1].user_id, 'u-bob');
  assert.equal(results.standings[1].rank, 2);
  assert.equal(results.standings[1].is_official, false);
  assert.equal(results.standings[1].fair_play_status, 'cancelled');
  // Client-side ranking applies the same rule.
  const ranked = rankEntrants(results.standings.map(s => ({
    id: s.user_id, name: s.username, isMe: s.user_id === 'u-bob', level: s.level, title: '', accent: '#fff', avatar: s.avatar,
    rounds: s.rounds.map(r => ({ order: r.question_order, correct: r.is_correct, remainingSeconds: r.time_remaining, basePoints: r.base_points, speedBonus: r.speed_bonus, streakBonus: r.streak_bonus, totalPoints: r.total_points })),
    total: s.total_points, correct: s.correct_answers, bestStreak: s.best_streak, speedTotal: s.speed_bonus_total,
    isOfficial: s.is_official, fairPlayStatus: s.fair_play_status,
  })));
  assert.equal(ranked[0].id, 'u-alice');
  assert.equal(ranked[1].id, 'u-bob');
});

test('a rematch ignores every score and answer from a previous session, even with the same room_id', () => {
  const input = roomInput();
  const staleAlice = roundsFor(250, [true, true, true, true, true, true, true, true, true, true]);
  const oldSessions = ['s-alice-r1', 's-bob-r1'];
  const staleScores = [
    { quiz_session_id: 's-alice-r1', user_id: 'u-alice', room_id: 'room-1', ...scoreFrom(staleAlice) },
    { quiz_session_id: 's-bob-r1', user_id: 'u-bob', room_id: 'room-1', ...scoreFrom(staleAlice) },
  ];
  const staleAnswers = staleAlice.map((a, i) => ({ quiz_session_id: 's-alice-r1', user_id: 'u-alice', ...a, answered_at: '2026-12-30T09:00:00Z' }));
  const results = computeRoomResults({
    ...input,
    sessions: [...input.sessions, ...oldSessions.map(id => ({ id, status: 'completed', question_count: 10 }))],
    scores: [...input.scores, ...staleScores],
    answers: [...input.answers, ...staleAnswers],
    // A participant whose current session is still empty must not inherit the old 2500+ score.
    members: [{ ...input.members[0], quiz_session_id: 's-alice-r2' }, input.members[1]],
  });
  // Alice's new session (s-alice-r2) has no score yet → the room is pending until she finishes it.
  assert.equal(results.state, 'pending');
  const alice = results.partial.find(row => row.user_id === 'u-alice');
  assert.equal(alice.finished, false);
  assert.equal(alice.total_points, null);
  assert.deepEqual(results.pending, [{ user_id: 'u-alice', username: 'Alice' }]);
  // Bob's current session keeps his own score only.
  const bob = results.partial.find(row => row.user_id === 'u-bob');
  assert.equal(bob.finished, true);
  assert.equal(bob.total_points, input.scores[1].total_points);
});

test('a forfeited (cancelled) session lets the room complete and keeps the forfeiter unofficial', () => {
  const input = roomInput();
  const results = computeRoomResults({
    ...input,
    sessions: [
      input.sessions[0],
      { id: 's-bob', user_id: 'u-bob', status: 'cancelled', question_count: 10, time_per_question: 30 },
    ],
    scores: [input.scores[0]],
    answers: input.answers.filter(a => a.quiz_session_id === 's-alice'),
    questions: input.questions.filter(q => q.quiz_session_id === 's-alice'),
  });
  assert.equal(results.state, 'completed');
  assert.equal(results.standings[0].user_id, 'u-alice');
  assert.equal(results.standings[0].is_official, true);
  const forfeiter = results.standings[1];
  assert.equal(forfeiter.user_id, 'u-bob');
  assert.equal(forfeiter.total_points, 0);
  assert.equal(forfeiter.is_official, false);
  assert.equal(forfeiter.fair_play_status, 'cancelled');
  assert.equal(forfeiter.rounds.length, 10);
  assert.ok(forfeiter.rounds.every(r => r.total_points === 0 && r.is_correct === false));
});

test('rounds follow the server question order even when answers arrive out of order', () => {
  const input = roomInput();
  // Reverse Bob's answer rows: quiz_session_questions remains the source of truth for ordering.
  const reversed = [...input.answers].reverse();
  const results = computeRoomResults({ ...input, answers: reversed });
  const bob = results.standings.find(row => row.user_id === 'u-bob');
  const original = input.scores[1];
  assert.equal(bob.rounds[0].is_correct, true);
  assert.equal(bob.rounds[2].is_correct, false);
  assert.equal(bob.rounds[5].is_correct, true);
  assert.equal(bob.rounds[5].streak_bonus, 50, 'five-answer streak keeps its bonus after reordering');
  assert.equal(bob.total_points, original.total_points);
  assert.equal(bob.best_streak, original.best_streak);
});

test('players who left the room are not part of the standings', () => {
  const input = roomInput();
  const results = computeRoomResults({
    ...input,
    members: [...input.members, { user_id: 'u-ghost', role: 'player', status: 'left', quiz_session_id: null }],
    profiles: [...input.profiles, { user_id: 'u-ghost', username: 'Ghost', level: 1 }],
  });
  assert.equal(results.total_players, 2);
  assert.equal(results.standings.length, 2);
  assert.equal(results.partial.length, 2);
});

// ---------------------------------------------------------------------------
// Avatars
// ---------------------------------------------------------------------------

test('parseAvatarStrict accepts only complete, in-range integer specs', () => {
  assert.deepEqual(parseAvatarStrict({ hair: 0, hairColor: 7, skin: 3, eyes: 5, accessory: 5, outfit: 5 }), { hair: 0, hairColor: 7, skin: 3, eyes: 5, accessory: 5, outfit: 5 });
  assert.equal(parseAvatarStrict({ hair: 5, hairColor: 0, skin: 0, eyes: 0, accessory: 0, outfit: 0 }), null, 'hair max is 4');
  assert.equal(parseAvatarStrict({ hair: 8, hairColor: 0, skin: 0, eyes: 0, accessory: 0, outfit: 0 }), null, 'hairColor max is 7');
  assert.equal(parseAvatarStrict({ hair: 0, hairColor: 0, skin: 4, eyes: 0, accessory: 0, outfit: 0 }), null);
  assert.equal(parseAvatarStrict({ hair: 0, hairColor: 0, skin: 0, eyes: 6, accessory: 0, outfit: 0 }), null);
  assert.equal(parseAvatarStrict({ hair: 0, hairColor: 0, skin: 0, eyes: 0, accessory: 6, outfit: 0 }), null);
  assert.equal(parseAvatarStrict({ hair: 0, hairColor: 0, skin: 0, eyes: 0, accessory: 0, outfit: 6 }), null);
  assert.equal(parseAvatarStrict({ hair: 1.5, hairColor: 0, skin: 0, eyes: 0, accessory: 0, outfit: 0 }), null, 'no silent rounding');
  assert.equal(parseAvatarStrict({ hair: '2', hairColor: 0, skin: 0, eyes: 0, accessory: 0, outfit: 0 }), null, 'no coercion from strings');
  assert.equal(parseAvatarStrict({ hair: -1, hairColor: 0, skin: 0, eyes: 0, accessory: 0, outfit: 0 }), null);
  assert.equal(parseAvatarStrict({ hair: 2, hairColor: 0, skin: 0, eyes: 0, accessory: 0 }), null, 'missing outfit');
  assert.equal(parseAvatarStrict(null), null);
  assert.equal(parseAvatarStrict([1, 2, 3, 4, 5, 6]), null);
  assert.equal(parseAvatarStrict('avatar'), null);
});

test('stored avatars are repaired or replaced by the same deterministic fallback as the client', () => {
  assert.deepEqual(avatarOrFallback({ hair: 9, hairColor: -2, skin: 1, eyes: 2, accessory: 3, outfit: 4 }, 'seed'), { hair: 4, hairColor: 0, skin: 1, eyes: 2, accessory: 3, outfit: 4 });
  for (const seed of ['u-alice', '3f0c2f6e-8a27-4a0e-9a5f-0d6e4a1b2c3d', 'user:xyz']) {
    assert.deepEqual(avatarOrFallback(null, seed), avatarSpecFor(seed), `fallback mismatch for ${seed}`);
    assert.deepEqual(serverAvatarSpecFor(`user:${seed}`), avatarSpecFor(`user:${seed}`), `deterministic avatar mismatch for ${seed}`);
  }
  assert.deepEqual(SERVER_COUNTS, AVATAR_COUNTS);
  // Corrupt stored rows (wrong type / missing key) fall back instead of producing broken indexes.
  const results = computeRoomResults({
    ...roomInput(),
    profiles: [ALICE, { ...BOB, avatar: { hair: 'x' } }],
  });
  assert.deepEqual(results.standings.find(row => row.user_id === 'u-bob').avatar, avatarSpecFor('user:u-bob'));
  assert.deepEqual(results.standings.find(row => row.user_id === 'u-alice').avatar, ALICE.avatar);
});

// ---------------------------------------------------------------------------
// Room payload (lobby) — rematch-safe scores + real avatars
// ---------------------------------------------------------------------------

test('room payload exposes real avatars and scores scoped to the current session', () => {
  const payload = buildRoomPayload({
    room: { ...ROOM, status: 'waiting', max_players: 8 },
    members: [
      { user_id: 'u-alice', role: 'host', status: 'joined', quiz_session_id: 's-alice-r2', is_ready: true, joined_at: '2026-12-30T10:00:00Z' },
      { user_id: 'u-bob', role: 'player', status: 'joined', quiz_session_id: 's-bob-r2', is_ready: false, joined_at: '2026-12-30T10:00:05Z' },
      { user_id: 'u-ghost', role: 'player', status: 'left', quiz_session_id: null, is_ready: false, joined_at: '2026-12-30T10:00:06Z' },
    ],
    profiles: [ALICE, BOB],
    // Scores from the previous round (s-alice-r1 / s-bob-r1) must be ignored.
    scores: [
      { quiz_session_id: 's-alice-r1', total_points: 1500 },
      { quiz_session_id: 's-bob-r1', total_points: 900 },
    ],
    userId: 'u-bob',
  });
  assert.equal(payload.participants.length, 2, 'left players are not listed');
  const alice = payload.participants.find(p => p.user_id === 'u-alice');
  const bob = payload.participants.find(p => p.user_id === 'u-bob');
  assert.deepEqual(alice.avatar, ALICE.avatar);
  assert.deepEqual(bob.avatar, BOB.avatar);
  assert.equal(alice.score, 0, 'previous round score never leaks into the rematch lobby');
  assert.equal(alice.finished, false);
  assert.equal(alice.is_ready, true);
  assert.equal(bob.is_ready, false);
  assert.equal(payload.my_quiz_session_id, 's-bob-r2');
  assert.equal('correct_option' in alice, false);
  // A score attached to the member's current session is exposed.
  const withCurrent = buildRoomPayload({
    room: ROOM,
    members: [{ user_id: 'u-alice', role: 'host', status: 'joined', quiz_session_id: 's-alice-r2', is_ready: true }],
    profiles: [ALICE],
    scores: [{ quiz_session_id: 's-alice-r2', total_points: 1234 }],
    userId: 'u-alice',
  });
  assert.equal(withCurrent.participants[0].score, 1234);
  assert.equal(withCurrent.participants[0].finished, true);
});

// ---------------------------------------------------------------------------
// roomResultsPayload() with a fake service-role client
// ---------------------------------------------------------------------------

test('roomResultsPayload selects explicit columns only and never touches answer secrets', async () => {
  const tables = {
    rooms: [ROOM],
    room_participants: roomInput().members,
    profiles: [ALICE, BOB],
    quiz_sessions: roomInput().sessions,
    scores: roomInput().scores,
    answers: roomInput().answers,
    quiz_session_questions: roomInput().questions,
  };
  const admin = makeAdmin(tables);
  const results = await roomResultsPayload(admin, 'room-1', 'u-bob');
  assert.ok(results);
  assert.equal(results.state, 'completed');
  assert.equal(results.me.user_id, 'u-bob');
  assert.equal(results.standings.length, 2);
  assert.ok(admin.selects.length >= 7, 'all tables queried');
  for (const { table, columns } of admin.selects) {
    assert.notEqual(columns.trim(), '*', `${table} must select explicit columns`);
    assert.doesNotMatch(columns, /correct_option|selected_option/, `${table} must never read answer secrets`);
  }
  assert.match(admin.selects.find(s => s.table === 'profiles').columns, /avatar/);
  // Unknown room → null (the Edge Function maps it to 404).
  assert.equal(await roomResultsPayload(admin, 'missing-room', 'u-bob'), null);
});

// ---------------------------------------------------------------------------
// Ceremony adapter (client): server results → VictoryCeremony data
// ---------------------------------------------------------------------------

test('winner sees a real victory with real names, no scripted rival quote, and server XP', () => {
  const results = computeRoomResults(roomInput({ userId: 'u-alice' }));
  const ceremony = ceremonyFromRoomResults({
    results, meId: 'u-alice',
    xp: { xpGained: 92, levelBefore: 3, levelAfter: 4, streakCurrent: 6, streakBest: 9 },
  });
  assert.ok(ceremony);
  assert.equal(ceremony.summary.outcome, 'victory');
  assert.equal(ceremony.summary.rank, 1);
  assert.equal(ceremony.summary.totalPlayers, 2);
  assert.equal(ceremony.summary.me.name, 'Alice');
  assert.equal(ceremony.summary.rivalQuote, null, 'real opponents have no scripted quote');
  assert.match(ceremony.summary.splash, /VICTOIRE/);
  assert.equal(ceremony.summary.me.rounds.length, 10);
  assert.equal(ceremony.summary.me.rounds[0].remainingSeconds, 14, 'time_remaining maps to remainingSeconds');
  assert.equal(ceremony.summary.me.total, results.standings.find(s => s.user_id === 'u-alice').total_points);
  assert.equal(ceremony.standings.length, 2);
  assert.equal(ceremony.standings[0].name, 'Alice');
  assert.equal(ceremony.standings[1].name, 'Bob');
  assert.ok(ceremony.standings.every(entry => entry.id.startsWith('online:')));
  assert.deepEqual(ceremony.meta, {
    roomId: 'room-1', roomCode: 'K7M2QX', difficulty: 'medium', isHost: true, official: true,
    xp: { xpGained: 92, levelBefore: 3, levelAfter: 4, streakCurrent: 6, streakBest: 9 },
  });
});

test('runner-up of a 2-player room gets an honest defeat and the non-host "back to lobby" meta', () => {
  const results = computeRoomResults(roomInput({ userId: 'u-bob' }));
  const ceremony = ceremonyFromRoomResults({ results, meId: 'u-bob' });
  assert.ok(ceremony);
  assert.equal(ceremony.summary.outcome, 'defeat');
  assert.equal(ceremony.summary.rank, 2);
  assert.equal(ceremony.summary.me.name, 'Bob');
  assert.equal(ceremony.summary.rivalQuote, null);
  assert.equal(ceremony.meta.isHost, false);
  assert.equal(ceremony.meta.xp, null);
});

test('a fair-play cancelled player sees "score non officiel" instead of a fake podium', () => {
  const input = roomInput({ userId: 'u-bob' });
  const results = computeRoomResults({
    ...input,
    scores: [input.scores[0], { ...input.scores[1], is_official: false, fair_play_status: 'cancelled', total_points: 99999 }],
  });
  const ceremony = ceremonyFromRoomResults({ results, meId: 'u-bob' });
  assert.ok(ceremony);
  assert.equal(ceremony.summary.outcome, 'defeat');
  assert.equal(ceremony.summary.rank, 2);
  assert.equal(ceremony.summary.keyMoment.kind, 'fair-play');
  assert.match(ceremony.summary.headline, /Fair-play : score non officiel/);
  assert.equal(ceremony.summary.perfect, false, 'a cancelled score never counts as a perfect run');
  assert.equal(ceremony.meta.official, false);
  assert.equal(ceremony.summary.winner.name, 'Alice');
});

test('ceremonyFromRoomResults returns null while pending and throws for a non-participant', () => {
  const input = roomInput();
  const pending = computeRoomResults({ ...input, sessions: [input.sessions[0], { ...input.sessions[1], status: 'active' }], scores: [input.scores[0]], answers: input.answers.filter(a => a.quiz_session_id === 's-alice'), questions: input.questions.filter(q => q.quiz_session_id === 's-alice') });
  assert.equal(ceremonyFromRoomResults({ results: pending, meId: 'u-alice' }), null);
  const done = computeRoomResults(input);
  assert.throws(() => ceremonyFromRoomResults({ results: done, meId: 'u-stranger' }), /introuvable/);
});

test('live share text carries no simulation wording, demo share text still does', () => {
  const results = computeRoomResults(roomInput({ userId: 'u-alice' }));
  const ceremony = ceremonyFromRoomResults({ results, meId: 'u-alice' });
  const live = duelShareText(ceremony.summary, ceremony.standings, 'live');
  assert.match(live, /remporte le duel en ligne Jump Star Quiz/);
  assert.doesNotMatch(live, /simul|Mode Découverte/i);
  assert.match(live, /1\. Alice \(toi\) — \d+ pts/);
  assert.match(live, /2\. Bob — \d+ pts/);
  assert.match(live, /#JumpStarQuiz/);
  const demo = duelShareText(ceremony.summary, ceremony.standings);
  assert.match(demo, /Mode Découverte \(rivaux simulés\)/);
});
