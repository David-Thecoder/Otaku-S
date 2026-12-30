import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATAR_COUNTS, DUEL_RIVALS, DUEL_TIERS, RIVAL_BY_ID,
  aggregateRounds, applyDuelToLadder, avatarSpecFor, createLadder, duelRankTrack, duelShareText,
  liveDuelHud, makeEntrant, rankEntrants, rivalEntrant, rosterForSeed, sanitizeAvatarSpec, sanitizeLadder,
  scoreDuelRound, simulateRivalRounds, summarizeDuel, tierProgress,
} from '../src/features/duel/engine.ts';
import {
  createInitialState, defaultAvatarFor, hydrateState, sanitizeAvatar, setAvatar,
} from '../src/features/retention/engine.ts';

const DIFFICULTY = 'medium';
const TIME = 30;
const COUNT = 10;
const SIM = { seed: 4242, difficulty: DIFFICULTY, questionCount: COUNT, timePerQuestion: TIME };

function round(order, totalPoints, overrides = {}) {
  const correct = overrides.correct ?? totalPoints > 0;
  return {
    order, correct, remainingSeconds: overrides.remainingSeconds ?? 0,
    basePoints: overrides.basePoints ?? (correct ? 150 : 0), speedBonus: overrides.speedBonus ?? 0,
    streakBonus: overrides.streakBonus ?? 0, totalPoints,
  };
}

function roundsFrom(totals, overrides = []) {
  return totals.map((total, index) => round(index + 1, total, overrides[index] ?? {}));
}

function profile(id, name, isMe = false) {
  return { id, name, isMe, level: isMe ? 3 : 5, title: isMe ? 'Recrue otaku' : 'Rival', accent: '#ff7eb6', avatar: avatarSpecFor(name) };
}

function meEntrant(totals, overrides) {
  return makeEntrant(profile('me', 'SoraKun', true), roundsFrom(totals, overrides));
}

function rival(id, totals, overrides) {
  const def = RIVAL_BY_ID[id];
  return rivalEntrant(def, roundsFrom(totals, overrides));
}

function fourPlayers(meTotals, rivalTotals, meOverrides = [], rivalOverrides = []) {
  const ids = ['mira', 'kaito', 'yuki'];
  return [meEntrant(meTotals, meOverrides), ...ids.map((id, index) => rival(id, rivalTotals[index], rivalOverrides[index]))];
}

test('avatar specs are deterministic, bounded and repairable', () => {
  const first = avatarSpecFor('mira-chan-v1');
  const second = avatarSpecFor('mira-chan-v1');
  assert.deepEqual(first, second);
  assert.notDeepEqual(first, avatarSpecFor('kaito-v1'));
  for (const [key, limit] of Object.entries(AVATAR_COUNTS)) {
    assert.ok(Number.isInteger(first[key]) && first[key] >= 0 && first[key] < limit, `${key} out of range`);
  }
  assert.deepEqual(sanitizeAvatarSpec({ ...first, hair: 99, outfit: -4 }), { ...first, hair: AVATAR_COUNTS.hair - 1, outfit: 0 });
  assert.equal(sanitizeAvatarSpec({ ...first, eyes: 'blue' }), undefined);
  assert.equal(sanitizeAvatarSpec(null), undefined);
  assert.equal(sanitizeAvatarSpec({ ...first, accessory: Number.NaN }), undefined);
});

test('retention profile owns a persisted, sanitised avatar without breaking old payloads', () => {
  const initial = createInitialState(new Date(2026, 11, 29), 'SoraKun');
  assert.deepEqual(initial.avatar, defaultAvatarFor('SoraKun'));
  assert.deepEqual(defaultAvatarFor('SoraKun'), defaultAvatarFor('  SoraKun  '));
  const custom = { hair: 4, hairColor: 2, skin: 1, eyes: 3, accessory: 5, outfit: 2 };
  const saved = setAvatar(initial, custom);
  assert.deepEqual(saved.avatar, custom);
  assert.notEqual(saved, initial);
  assert.equal(setAvatar(saved, { hair: 'nope' }), saved, 'invalid payload keeps the same state reference');

  // Old v3 payloads have no avatar field: hydration fills the deterministic starter look.
  const legacy = JSON.parse(JSON.stringify(initial));
  delete legacy.avatar;
  legacy.version = 3;
  assert.deepEqual(hydrateState(legacy, new Date(2026, 11, 29), 'SoraKun').avatar, defaultAvatarFor('SoraKun'));

  // Corrupted or out-of-range values are repaired instead of crashing the app.
  const repaired = hydrateState({ ...initial, avatar: { hair: 42, hairColor: -3, skin: 1, eyes: 2, accessory: 5, outfit: 4 } });
  assert.deepEqual(repaired.avatar, { hair: 4, hairColor: 0, skin: 1, eyes: 2, accessory: 5, outfit: 4 });
  assert.deepEqual(hydrateState({ ...initial, avatar: 'yes' }).avatar, defaultAvatarFor('SoraKun'));
  assert.deepEqual(sanitizeAvatar({ ...custom, hair: -9 }).hair, 0);
});

test('duel scoring mirrors the official server table', () => {
  assert.deepEqual(scoreDuelRound('easy', 12, true, 1), { basePoints: 100, speedBonus: 12, streakBonus: 0, totalPoints: 112 });
  assert.deepEqual(scoreDuelRound('medium', 7, true, 2), { basePoints: 150, speedBonus: 7, streakBonus: 0, totalPoints: 157 });
  assert.deepEqual(scoreDuelRound('hard', 20, true, 3), { basePoints: 250, speedBonus: 20, streakBonus: 50, totalPoints: 320 });
  assert.deepEqual(scoreDuelRound('hard', 0, true, 5), { basePoints: 250, speedBonus: 0, streakBonus: 100, totalPoints: 350 });
  assert.deepEqual(scoreDuelRound('hard', 25, false, 9), { basePoints: 0, speedBonus: 0, streakBonus: 0, totalPoints: 0 });
  // Client-provided remaining time never matters in this pure helper: negative clock is floored to 0.
  assert.equal(scoreDuelRound('easy', -5, true, 1).speedBonus, 0);
});

test('rival simulation is deterministic, legal and sensitive to the seed', () => {
  for (const rivalDef of DUEL_RIVALS) {
    const a = simulateRivalRounds(rivalDef, SIM);
    const b = simulateRivalRounds(rivalDef, SIM);
    assert.deepEqual(a, b);
    assert.equal(a.length, COUNT);
    let streak = 0;
    a.forEach((item, index) => {
      assert.equal(item.order, index + 1);
      streak = item.correct ? streak + 1 : 0;
      const expected = scoreDuelRound(DIFFICULTY, item.remainingSeconds, item.correct, streak);
      assert.deepEqual({ basePoints: item.basePoints, speedBonus: item.speedBonus, streakBonus: item.streakBonus, totalPoints: item.totalPoints }, expected);
      if (item.correct) assert.ok(item.remainingSeconds >= 1 && item.remainingSeconds <= TIME);
      else assert.equal(item.remainingSeconds, 0);
    });
    const aggregate = aggregateRounds(a);
    assert.equal(aggregate.total, a.reduce((sum, item) => sum + item.totalPoints, 0));
    assert.equal(aggregate.correct, a.filter(item => item.correct).length);
  }
  const seedA = simulateRivalRounds(RIVAL_BY_ID.mira, { ...SIM, seed: 1 });
  const seedB = simulateRivalRounds(RIVAL_BY_ID.mira, { ...SIM, seed: 2 });
  assert.notDeepEqual(seedA, seedB);
});

test('difficulty brackets are honest: a typical player wins more often on Facile than on Difficile', () => {
  // Rivals sharpen with the chosen bracket (Facile = chill, Difficile = real challenge).
  const avgCorrect = (difficulty) => {
    let total = 0;
    for (let seed = 1; seed <= 80; seed += 1) total += aggregateRounds(simulateRivalRounds(RIVAL_BY_ID.rin, { ...SIM, difficulty, seed })).correct;
    return total / 80;
  };
  assert.ok(avgCorrect('easy') < avgCorrect('medium'), 'Facile rivals should miss more than Moyen rivals');
  assert.ok(avgCorrect('medium') < avgCorrect('hard'), 'Difficile rivals should be sharper than Moyen rivals');

  // Typical accuracy a player gets from each question pool, with the same answering speed everywhere.
  const typical = { easy: 0.8, medium: 0.65, hard: 0.5 };
  const seeded = (seed) => {
    let state = seed >>> 0;
    return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  };
  const roundsFor = (difficulty, accuracy, speed, rnd) => {
    const rounds = [];
    let streak = 0;
    for (let order = 1; order <= COUNT; order += 1) {
      const correct = rnd() < accuracy;
      streak = correct ? streak + 1 : 0;
      const used = Math.min(0.95, Math.max(0.08, 0.75 - 0.45 * speed + (rnd() - 0.5) * 0.3));
      const remaining = correct ? Math.round(TIME * (1 - used)) : 0;
      rounds.push({ order, correct, remainingSeconds: remaining, ...scoreDuelRound(difficulty, remaining, correct, streak) });
    }
    return rounds;
  };
  const rates = (difficulty) => {
    const rnd = seeded(20261230);
    let wins = 0;
    let podiums = 0;
    const matches = 300;
    for (let n = 0; n < matches; n += 1) {
      const seed = 5000 + n * 7919;
      const me = makeEntrant(profile('me', 'SoraKun', true), roundsFor(difficulty, typical[difficulty], 0.6, rnd));
      const rivals = rosterForSeed(seed, 3).map(def => rivalEntrant(def, simulateRivalRounds(def, { ...SIM, seed, difficulty })));
      const { summary } = summarizeDuel({ matchId: `balance-${n}`, seed, difficulty, entrants: [me, ...rivals] });
      if (summary.outcome === 'victory') wins += 1;
      if (summary.rank <= 3) podiums += 1;
    }
    return { win: wins / matches, podium: podiums / matches };
  };
  const easy = rates('easy');
  const medium = rates('medium');
  const hard = rates('hard');
  assert.ok(easy.win > medium.win, `Facile (${easy.win}) must be more winnable than Moyen (${medium.win})`);
  assert.ok(medium.win > hard.win, `Moyen (${medium.win}) must be more winnable than Difficile (${hard.win})`);
  assert.ok(easy.win >= 0.45, `Facile should feel rewarding for a typical player (${easy.win})`);
  assert.ok(medium.podium >= 0.75, `Moyen should keep a typical player on or near the podium (${medium.podium})`);
  assert.ok(hard.win <= 0.35, `Difficile should stay a real challenge (${hard.win})`);
});

test('rosterForSeed returns distinct rivals and is stable', () => {
  const first = rosterForSeed(12345, 3);
  assert.equal(first.length, 3);
  assert.equal(new Set(first.map(item => item.id)).size, 3);
  assert.deepEqual(first.map(item => item.id), rosterForSeed(12345, 3).map(item => item.id));
  assert.equal(rosterForSeed(1, 99).length, DUEL_RIVALS.length);
});

test('ranking uses score, then correct answers, best streak, speed and name', () => {
  const sameScore = (id, opts) => makeEntrant(profile(id, id), roundsFrom([200, 200, 0, 0], opts));
  const entrants = [
    sameScore('slow', [{ correct: true, speedBonus: 5 }, { correct: true, speedBonus: 5 }]),
    sameScore('fast', [{ correct: true, speedBonus: 20 }, { correct: true, speedBonus: 20 }]),
    makeEntrant(profile('three-right', 'Three'), roundsFrom([400, 100, 100, 0], [{ correct: true }, { correct: true }, { correct: true }])),
  ];
  // three-right: 600 pts, 3 correct → first. fast vs slow: same 400 pts, same correct/streak → speed total decides.
  const ranked = rankEntrants(entrants);
  assert.equal(ranked[0].id, 'three-right');
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[0].tied, false);
  assert.equal(ranked[1].id, 'fast');
  assert.equal(ranked[1].tied, false, 'ranked below a higher total (600)');
  assert.equal(ranked[2].id, 'slow');
  assert.equal(ranked[2].tied, true, 'same 400 pts total as the entrant ranked just above');
  assert.equal(ranked[2].speedTotal, 10);
  assert.equal(ranked[1].speedTotal, 40);
});

test('victory summary crowns the player and surfaces a personal best moment', () => {
  const entrants = fourPlayers([300, 300, 300, 300], [[260, 0, 250, 200], [200, 200, 0, 0], [150, 0, 0, 0]]);
  const { summary, standings } = summarizeDuel({ matchId: 'm-victory', seed: 1, difficulty: DIFFICULTY, entrants });
  assert.equal(standings.length, 4);
  assert.equal(summary.outcome, 'victory');
  assert.equal(summary.rank, 1);
  assert.equal(summary.kicker, '1ER SUR 4');
  assert.equal(summary.splash, 'VICTOIRE !');
  assert.equal(summary.winner.isMe, true);
  assert.equal(summary.me.total, 1200);
  assert.equal(summary.second.id, 'mira');
  assert.equal(summary.rival.id, 'mira');
  assert.equal(summary.gapToNext, null);
  assert.equal(summary.perfect, true);
  assert.equal(summary.keyMoment.kind, 'perfect');
  assert.equal(summary.rivalQuote.author, 'Mira-chan');
  assert.match(summary.rivalQuote.quote, /Bien joué/);
  assert.deepEqual(summary.rankTrack, [1, 1, 1, 1]);
  const share = duelShareText(summary, standings);
  assert.match(share, /remporte le duel Jump Star Quiz/);
  assert.match(share, /1\. SoraKun \(toi\) — 1200 pts/);
  assert.match(share, /Mode Découverte \(rivaux simulés\)/);
  assert.doesNotMatch(duelShareText(summary, standings, 'live'), /simulés/);
});

test('defeat summary stays motivating: revanche splash, gap to next and a rival quote', () => {
  const entrants = fourPlayers([100, 0, 0, 100], [[300, 300, 300, 0], [250, 250, 0, 0], [200, 150, 0, 0]]);
  const { summary, standings } = summarizeDuel({ matchId: 'm-defeat', seed: 2, difficulty: DIFFICULTY, entrants });
  assert.equal(summary.rank, 4);
  assert.equal(summary.outcome, 'defeat');
  assert.equal(summary.splash, 'REVANCHE !');
  assert.equal(summary.winner.id, 'mira');
  assert.equal(summary.rival.id, 'yuki');
  assert.equal(summary.gapToNext, 150);
  assert.equal(summary.subline, 'Encore 150 pts pour monter sur le podium. Mira-chan remporte ce duel.');
  assert.equal(summary.perfect, false);
  assert.equal(summary.rivalQuote.author, 'Yuki_0w0');
  assert.equal(standings[3].isMe, true);
  assert.equal(summary.rankTrack.at(-1), 4);
  assert.ok(duelShareText(summary, standings).includes('termine 4e sur 4'));
});

test('podium and photo-finish variants are produced by the same rules', () => {
  const podiumEntrants = fourPlayers([200, 200, 100, 100], [[300, 300, 300, 0], [200, 100, 0, 0], [50, 0, 0, 0]]);
  const podium = summarizeDuel({ matchId: 'm-podium', seed: 3, difficulty: DIFFICULTY, entrants: podiumEntrants }).summary;
  assert.equal(podium.rank, 2);
  assert.equal(podium.outcome, 'podium');
  assert.equal(podium.splash, 'PODIUM !');
  assert.equal(podium.headline, 'Sur le podium !');
  assert.equal(podium.subline, 'Mira-chan s’impose · tu prends la 2e place.');
  assert.equal(podium.rivalQuote.author, 'Mira-chan');

  const closeEntrants = fourPlayers([200, 200, 0, 0], [[180, 180, 0, 0], [50, 0, 0, 0], [0, 0, 0, 0]], [{ correct: true }, { correct: true }, { correct: false }, { correct: false }]);
  const close = summarizeDuel({ matchId: 'm-close', seed: 4, difficulty: DIFFICULTY, entrants: closeEntrants }).summary;
  assert.equal(close.outcome, 'victory');
  assert.equal(close.keyMoment.kind, 'photo-finish');
  assert.equal(close.headline, 'Victoire au forceps !');
  assert.equal(close.subline, '+40 pts devant Mira-chan.');
  assert.match(close.rivalQuote.quote, /fait trembler/);
});

test('comeback, heartbreak and domination moments read the rank track correctly', () => {
  // Me: 0, 0, 400, 400 (800). Mira: 300, 300, 0, 100 (700). Kaito: 0, 0, 0, 0. Yuki: 0, 0, 0, 0.
  // Track: round 1 me is 2nd (Mira 300), round 2 still 2nd, round 3 me 1st → worstBeforeFinish 2, rank+2 = 3 → no comeback.
  // Make three rivals ahead early: me [0,0,400,400] (800), rivals [300,0,0,100]=400, [250,0,0,100]=350, [200,0,0,100]=300 → worst 4 → comeback.
  const comeback = summarizeDuel({
    matchId: 'm-comeback', seed: 5, difficulty: DIFFICULTY,
    entrants: fourPlayers([0, 0, 400, 400], [[300, 0, 0, 100], [250, 0, 0, 100], [200, 0, 0, 100]], [{ correct: false }, { correct: false }, { correct: true }, { correct: true }]),
  }).summary;
  assert.equal(comeback.outcome, 'victory');
  assert.equal(comeback.keyMoment.kind, 'comeback');
  assert.deepEqual(comeback.rankTrack, [4, 4, 1, 1]);
  assert.equal(comeback.rankTrack.at(-1), 1);

  // Heartbreak: me leads early then gets caught: me [300, 300, 0, 0] = 600, Mira [0, 200, 300, 200] = 700.
  const heartbreak = summarizeDuel({
    matchId: 'm-heartbreak', seed: 6, difficulty: DIFFICULTY,
    entrants: fourPlayers([300, 300, 0, 0], [[0, 200, 300, 200], [50, 0, 0, 0], [0, 0, 0, 0]], [{ correct: true }, { correct: true }, { correct: false }, { correct: false }]),
  }).summary;
  assert.equal(heartbreak.outcome, 'podium');
  assert.equal(heartbreak.rank, 2);
  assert.equal(heartbreak.keyMoment.kind, 'heartbreak');
  assert.equal(heartbreak.keyMoment.label, 'Ça s’est joué à rien');
  assert.equal(heartbreak.gapToNext, 100);
});

test('live HUD only counts revealed rounds and keeps the player ahead on ties for readability', () => {
  const ids = ['mira', 'kaito', 'yuki'];
  const rivals = ids.map((id, index) => rival(id, [100 * (index + 1), 200, 300, 0]));
  const me = { name: 'SoraKun', accent: '#38BDF8', avatar: avatarSpecFor('SoraKun') };
  const myRounds = [round(1, 300), round(2, 200)];
  const before = liveDuelHud(rivals, myRounds, me, 0);
  assert.deepEqual(before.map(row => row.score), [0, 0, 0, 0]);
  assert.equal(before[0].isMe, true, 'player listed first before tip-off');
  const live = liveDuelHud(rivals, myRounds, me, 1);
  // After one round: me 300, yuki 300, kaito 200, mira 100 — the 300 tie puts the player first.
  assert.equal(live[0].id, 'me');
  assert.equal(live[0].rank, 1);
  assert.equal(live[1].id, 'yuki');
  assert.equal(live[1].rank, 2);
  assert.equal(live.find(row => row.id === 'mira').score, 100);
  // Second round reveals 200 for every rival: me 500, yuki 500, kaito 400, mira 300.
  const tied = liveDuelHud(rivals, myRounds, me, 2);
  assert.deepEqual(tied.map(row => [row.id, row.score, row.rank]), [['me', 500, 1], ['yuki', 500, 2], ['kaito', 400, 3], ['mira', 300, 4]]);
});

test('local ladder rewards wins, resets on defeat, protects tier floors and promotes', () => {
  const empty = createLadder();
  const win1 = applyDuelToLadder(empty, 'victory', 1);
  assert.equal(win1.baseDelta, 30);
  assert.equal(win1.streakBonus, 0);
  assert.equal(win1.after.points, 30);
  assert.equal(win1.after.streak, 1);
  assert.equal(win1.after.wins, 1);
  assert.equal(win1.after.podiums, 1);
  assert.equal(win1.tierAfter.id, 'bronze');

  const win2 = applyDuelToLadder(win1.after, 'victory', 1);
  assert.equal(win2.streakBonus, 2);
  assert.equal(win2.after.points, 62);
  const win3 = applyDuelToLadder(win2.after, 'victory', 1);
  assert.equal(win3.streakBonus, 4);
  const win4 = applyDuelToLadder(win3.after, 'victory', 1);
  assert.equal(win4.streakBonus, 6);
  const win5 = applyDuelToLadder(win4.after, 'victory', 1);
  assert.equal(win5.streakBonus, 6, 'streak bonus is capped at +6');
  assert.equal(win5.after.bestStreak, 5);

  const second = applyDuelToLadder(win2.after, 'podium', 2);
  assert.equal(second.baseDelta, 18);
  assert.equal(second.after.points, 80);
  assert.equal(second.after.streak, 0);
  assert.equal(second.after.podiums, win2.after.podiums + 1);
  const third = applyDuelToLadder(empty, 'podium', 3);
  assert.equal(third.after.points, 12);
  assert.equal(third.after.wins, 0);

  const floor = tierProgress(120).floor;
  assert.equal(floor, 120);
  const protectedLoss = applyDuelToLadder({ ...empty, points: 125, matches: 4 }, 'defeat', 4);
  assert.equal(protectedLoss.tierBefore.id, 'argent');
  assert.equal(protectedLoss.after.points, 120);
  assert.equal(protectedLoss.protectedLoss, true);
  assert.equal(protectedLoss.baseDelta, -12);
  assert.equal(protectedLoss.delta, -5);
  assert.equal(protectedLoss.after.points, 120, 'never falls below the tier floor');
  const freeLoss = applyDuelToLadder({ ...empty, points: 200 }, 'defeat', 4);
  assert.equal(freeLoss.after.points, 188);
  assert.equal(freeLoss.protectedLoss, false);
  assert.equal(applyDuelToLadder({ ...empty, points: 5 }, 'defeat', 4).after.points, 0);

  const promotion = applyDuelToLadder({ ...empty, points: 295, matches: 9 }, 'victory', 1);
  assert.equal(promotion.promoted, true);
  assert.equal(promotion.tierBefore.id, 'argent');
  assert.equal(promotion.tierAfter.id, 'or');
  assert.equal(promotion.progressAfter.toNext, DUEL_TIERS[2].min + 260 - promotion.after.points);

  const progress = tierProgress(299);
  assert.equal(progress.tier.id, 'argent');
  assert.equal(progress.next.id, 'or');
  assert.equal(progress.toNext, 1);
  assert.ok(progress.progress > 0.99 && progress.progress < 1);
  const top = tierProgress(99999);
  assert.equal(top.tier.id, 'legende');
  assert.equal(top.next, null);
  assert.equal(top.toNext, null);
  assert.equal(top.progress, 1);

  assert.deepEqual(sanitizeLadder(null), createLadder());
  assert.deepEqual(sanitizeLadder({ points: -50, matches: 3.7, wins: '2', streak: 4, bestStreak: 1 }), { points: 0, matches: 4, wins: 0, podiums: 0, streak: 4, bestStreak: 4 });
});
