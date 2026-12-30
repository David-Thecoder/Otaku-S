import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BADGES, DAILY_REWARDS, DEFAULT_SETTINGS, RETENTION_VERSION, STREAK_MILESTONES, XP_PER_LEVEL,
  applyGuessRound, applyQuizResult, claimDailyReward, claimQuest, createInitialState, dayKey,
  generateDailyQuests, getBadges, getDailyRewardInfo, getLevel, getLevelInfo, getRank, getStreakStatus,
  getTodayQuests, getWeekCalendar, hydrateState, recordCommunityMessage, recordReaction, renameProfile,
  syncDailyState, updateSettings,
} from '../src/features/retention/engine.ts';

const at = (year, month, day, hour = 12) => new Date(year, month - 1, day, hour, 0, 0);

function quizInput(overrides = {}) {
  return {
    sessionId: 'session-1',
    totalPoints: 1500,
    correctAnswers: 8,
    wrongAnswers: 2,
    bestStreak: 5,
    accuracyRate: 80,
    fairPlayStatus: 'valid',
    isOfficial: true,
    difficulty: 'medium',
    ...overrides,
  };
}

function findDayWithQuest(base, baseId, maxDays = 60) {
  for (let offset = 0; offset < maxDays; offset += 1) {
    const date = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset, 12, 0, 0);
    const quests = generateDailyQuests(dayKey(date));
    if (quests.some(quest => quest.baseId === baseId)) return { date, quests };
  }
  throw new Error(`No day found with quest ${baseId}`);
}

test('initial state is clean, versioned and deterministic per day', () => {
  const day = at(2026, 12, 17);
  const state = createInitialState(day, '  SoraKun  ');
  assert.equal(state.version, RETENTION_VERSION);
  assert.equal(state.profile.name, 'SoraKun');
  assert.equal(state.xp, 0);
  assert.equal(state.gems, 0);
  assert.equal(state.streak.current, 0);
  assert.equal(state.streak.freezes, 1);
  assert.equal(getLevel(state.xp), 1);
  assert.equal(getLevelInfo(state.xp).ratio, 0);
  assert.equal(getRank(1).title, 'Recrue otaku');
  assert.deepEqual(state.settings, DEFAULT_SETTINGS);
  assert.equal(BADGES.length, 10);
  assert.equal(getBadges(state).filter(badge => badge.unlocked).length, 0);

  const first = generateDailyQuests('2026-12-17');
  const second = generateDailyQuests('2026-12-17');
  assert.equal(first.length, 3);
  assert.deepEqual(first, second);
  assert.equal(new Set(first.map(quest => quest.baseId)).size, 3);
  assert.equal(first[0].id, '2026-12-17:' + first[0].baseId);
  assert.ok(first.every(quest => quest.progress === 0 && quest.claimed === false));
});

test('daily reward follows the 7-day track, is once per day and resets after a missed day', () => {
  const day1 = at(2026, 12, 17);
  const day2 = at(2026, 12, 18);
  const day5 = at(2026, 12, 21);
  let state = createInitialState(day1, 'Mira');

  let info = getDailyRewardInfo(state, day1);
  assert.equal(info.canClaim, true);
  assert.equal(info.dayNumber, 1);
  assert.equal(info.activeIndex, 0);
  assert.deepEqual(info.reward, { xp: 20 });
  assert.equal(info.days.length, DAILY_REWARDS.length);

  const claim1 = claimDailyReward(state, day1);
  assert.deepEqual(claim1.reward, { xp: 20 });
  state = claim1.state;
  assert.equal(state.xp, 20);
  assert.equal(claim1.celebrations[0].kind, 'daily');

  info = getDailyRewardInfo(state, day1);
  assert.equal(info.canClaim, false);
  assert.equal(info.activeIndex, 0);
  const repeat = claimDailyReward(state, day1);
  assert.equal(repeat.reward, null);
  assert.equal(repeat.state, state);

  info = getDailyRewardInfo(state, day2);
  assert.equal(info.canClaim, true);
  assert.equal(info.dayNumber, 2);
  assert.equal(info.activeIndex, 1);
  assert.deepEqual(info.reward, { gems: 10 });
  const claim2 = claimDailyReward(state, day2);
  assert.equal(claim2.reward.gems, 10);
  state = claim2.state;
  assert.equal(state.gems, 10);

  // Missing two days resets the track to day 1 instead of granting day 3.
  info = getDailyRewardInfo(state, day5);
  assert.equal(info.canClaim, true);
  assert.equal(info.dayNumber, 1);
  assert.equal(info.activeIndex, 0);
  const claimReset = claimDailyReward(state, day5);
  assert.deepEqual(claimReset.reward, { xp: 20 });
  assert.equal(claimReset.state.xp, 40);
});

test('streak increments once per day and does not double-count two quizzes the same day', () => {
  const day1 = at(2026, 12, 17);
  const day2 = at(2026, 12, 18);
  let state = createInitialState(day1, 'Sora');

  const first = applyQuizResult(state, quizInput({ sessionId: 'd1-a' }), day1);
  state = first.state;
  assert.equal(first.streakBefore, 0);
  assert.equal(first.streakAfter, 1);
  assert.equal(first.streakOutcome.increased, true);
  assert.equal(state.streak.lastActiveOn, dayKey(day1));

  const second = applyQuizResult(state, quizInput({ sessionId: 'd1-b' }), day1);
  assert.equal(second.streakBefore, 1);
  assert.equal(second.streakAfter, 1);
  assert.equal(second.streakOutcome.increased, false);
  state = second.state;

  const third = applyQuizResult(state, quizInput({ sessionId: 'd2-a' }), day2);
  assert.equal(third.streakBefore, 1);
  assert.equal(third.streakAfter, 2);
  assert.equal(third.state.streak.current, 2);
  assert.equal(third.state.streak.best, 2);
  assert.ok(third.state.activityDays.includes(dayKey(day1)));
  assert.ok(third.state.activityDays.includes(dayKey(day2)));
});

test('streak milestones pay once, freezes bridge exactly one missed day and larger gaps break the streak', () => {
  let state = createInitialState(at(2026, 1, 1), 'Ren');
  const summary3 = applyQuizResult(state, quizInput({ sessionId: 'm1' }), at(2026, 1, 1));
  state = summary3.state;
  state = applyQuizResult(state, quizInput({ sessionId: 'm2' }), at(2026, 1, 2)).state;
  const third = applyQuizResult(state, quizInput({ sessionId: 'm3' }), at(2026, 1, 3));
  state = third.state;
  assert.equal(third.streakAfter, 3);
  assert.equal(third.streakOutcome.milestone?.days, 3);
  assert.equal(third.streakBonusGems, 15);
  assert.ok(third.celebrations.some(item => item.kind === 'streak' && item.title.includes('3 jours')));
  assert.deepEqual(state.streak.seenMilestones, [3]);
  assert.ok(STREAK_MILESTONES.some(milestone => milestone.days === 3 && milestone.reward.gems === 15));

  // Gap of 2 days (Jan 3 -> Jan 5) consumes the single starting freeze and keeps the streak alive.
  const bridged = applyQuizResult(state, quizInput({ sessionId: 'm4' }), at(2026, 1, 5));
  assert.equal(bridged.streakOutcome.freezeUsed, 1);
  assert.equal(bridged.streakAfter, 4);
  assert.equal(bridged.state.streak.freezes, 0);

  // Next gap of 2 days without a freeze restarts the streak at 1.
  const broken = applyQuizResult(bridged.state, quizInput({ sessionId: 'm5' }), at(2026, 1, 7));
  assert.equal(broken.streakOutcome.broken, true);
  assert.equal(broken.streakOutcome.freezeUsed, 0);
  assert.equal(broken.streakBefore, 4);
  assert.equal(broken.streakAfter, 1);
  assert.equal(broken.state.streak.best, 4);
});

test('streak status reports at-risk and expired states from calendar days', () => {
  const day1 = at(2026, 3, 2);
  let state = createInitialState(day1, 'Yuki');
  state = applyQuizResult(state, quizInput({ sessionId: 'st-1' }), day1).state;

  const sameDay = getStreakStatus(state, at(2026, 3, 2, 20));
  assert.equal(sameDay.activeToday, true);
  assert.equal(sameDay.atRisk, false);
  assert.equal(sameDay.expired, false);
  assert.equal(sameDay.nextMilestone?.days, 3);

  const nextDay = getStreakStatus(state, at(2026, 3, 3, 9));
  assert.equal(nextDay.activeToday, false);
  assert.equal(nextDay.atRisk, true);
  assert.equal(nextDay.expired, false);

  const tooLate = getStreakStatus(state, at(2026, 3, 5, 9));
  assert.equal(tooLate.atRisk, false);
  assert.equal(tooLate.expired, true);

  const week = getWeekCalendar(state, day1);
  assert.equal(week.length, 7);
  assert.equal(week.filter(day => day.active).length, 1);
  assert.equal(week.find(day => day.today).active, true);
  assert.equal(week[0].label, 'L');
});

test('official quiz result mirrors floor(points / 10) XP, awards badges and bumps matching quests', () => {
  const day = at(2026, 12, 17);
  let state = createInitialState(day, 'Kira');
  const beforeQuests = getTodayQuests(state, day);
  const summary = applyQuizResult(state, quizInput({ sessionId: 's-1' }), day);
  state = summary.state;

  assert.equal(summary.alreadyProcessed, false);
  assert.equal(summary.fairPlayBlocked, false);
  assert.equal(summary.xpGain, 150);
  assert.equal(summary.xpBefore, 0);
  assert.equal(summary.xpAfter, 150);
  assert.equal(summary.gemsGain, 15);
  assert.equal(state.xp, 150);
  assert.equal(state.stats.quizzes, 1);
  assert.equal(state.stats.correctAnswers, 8);
  assert.equal(state.stats.wrongAnswers, 2);
  assert.equal(state.stats.bestScore, 1500);
  assert.equal(state.stats.bestStreak, 5);
  assert.equal(state.stats.perfectQuizzes, 0);

  const unlockedIds = summary.newBadges.map(badge => badge.id).sort();
  assert.deepEqual(unlockedIds, ['combo5', 'first_quiz']);
  assert.equal(state.badges.first_quiz !== undefined, true);
  assert.equal(state.badges.combo5 !== undefined, true);
  assert.equal(state.badges.perfect, undefined);
  // 15 quest gems + 10 (first_quiz) + 20 (combo5)
  assert.equal(state.gems, 45);

  const bumpedKinds = new Set(['play_quiz', 'correct_answers', 'best_streak', 'score_points']);
  const expectedCompleted = beforeQuests.filter(quest => bumpedKinds.has(quest.kind)).map(quest => quest.id).sort();
  assert.deepEqual(summary.completedQuests.map(quest => quest.id).sort(), expectedCompleted);
  for (const quest of summary.quests) {
    if (quest.kind === 'play_quiz') assert.equal(quest.progress, 1);
    if (quest.kind === 'correct_answers') assert.equal(quest.progress, 8);
    if (quest.kind === 'best_streak') assert.equal(quest.progress, 5);
    if (quest.kind === 'score_points') assert.equal(quest.progress, 1500);
  }

  // Replaying the same session id never double-awards anything.
  const again = applyQuizResult(state, quizInput({ sessionId: 's-1' }), day);
  assert.equal(again.alreadyProcessed, true);
  assert.equal(again.xpGain, 0);
  assert.equal(again.xpAfter, state.xp);
  assert.equal(again.newBadges.length, 0);
  assert.equal(again.state, state);
});

test('server progression stays authoritative when provided', () => {
  const day = at(2026, 12, 17);
  const shared = createInitialState(day, 'Aiko');

  // Uses serverXpGain instead of re-deriving XP from the score.
  const fromServer = applyQuizResult(shared, quizInput({ sessionId: 'srv-1', totalPoints: 5000, serverXpBefore: 200, serverXpGain: 50 }), day);
  assert.equal(fromServer.xpGain, 50);
  assert.equal(fromServer.xpBefore, 200);
  assert.equal(fromServer.xpAfter, 250);

  // Local XP already higher than the server floor never regresses.
  const local = { ...shared, xp: 500 };
  const floored = applyQuizResult(local, quizInput({ sessionId: 'srv-2', totalPoints: 5000, serverXpBefore: 200, serverXpGain: 50 }), day);
  assert.equal(floored.xpBefore, 500);
  assert.equal(floored.xpAfter, 550);

  // Level-up celebration and level-up gems at 1000 XP.
  const levelUp = applyQuizResult(shared, quizInput({ sessionId: 'srv-3', totalPoints: 1000, serverXpBefore: 950, serverXpGain: 100 }), day);
  assert.equal(levelUp.levelBefore, 1);
  assert.equal(levelUp.levelAfter, 2);
  assert.equal(levelUp.xpAfter, 1050);
  assert.equal(getLevel(1050), 2);
  assert.equal(getLevelInfo(1050).xpToNext, 1000 - 50);
  assert.equal(getRank(2).title, 'Recrue otaku');
  assert.ok(levelUp.celebrations.some(item => item.kind === 'level_up' && item.title.includes('Niveau 2')));
  assert.equal(XP_PER_LEVEL, 1000);
});

test('fair play blocked results award nothing, do not touch the streak, and are still de-duplicated', () => {
  const day = at(2026, 12, 17);
  const initial = createInitialState(day, 'Neko');

  const suspicious = applyQuizResult(initial, quizInput({ sessionId: 'fp-1', isOfficial: false, fairPlayStatus: 'suspicious', totalPoints: 9999, correctAnswers: 10, wrongAnswers: 0 }), day);
  assert.equal(suspicious.fairPlayBlocked, true);
  assert.equal(suspicious.xpGain, 0);
  assert.equal(suspicious.gemsGain, 0);
  assert.equal(suspicious.streakAfter, 0);
  assert.equal(suspicious.newBadges.length, 0);
  assert.equal(suspicious.celebrations.length, 0);
  assert.equal(suspicious.state.xp, 0);
  assert.equal(suspicious.state.stats.quizzes, 0);
  assert.equal(suspicious.state.streak.current, 0);
  assert.ok(suspicious.state.processedSessions['fp-1']);

  const replay = applyQuizResult(suspicious.state, quizInput({ sessionId: 'fp-1' }), day);
  assert.equal(replay.alreadyProcessed, true);
  assert.equal(replay.state.xp, 0);

  const cancelled = applyQuizResult(initial, quizInput({ sessionId: 'fp-2', isOfficial: true, fairPlayStatus: 'cancelled' }), day);
  assert.equal(cancelled.fairPlayBlocked, true);
  assert.equal(cancelled.state.xp, 0);
});

test('perfect hard quiz unlocks the right badges and bumps the perfect quest', () => {
  const day = at(2026, 12, 17);
  const state = createInitialState(day, 'Hoshi');
  const summary = applyQuizResult(state, quizInput({
    sessionId: 'perfect-1', totalPoints: 3990, correctAnswers: 10, wrongAnswers: 0, bestStreak: 10, accuracyRate: 100, difficulty: 'hard',
  }), day);
  const next = summary.state;
  assert.equal(summary.xpGain, 399);
  assert.equal(next.stats.perfectQuizzes, 1);
  assert.equal(next.stats.hardCorrect, 10);
  assert.equal(next.stats.bestStreak, 10);
  const ids = summary.newBadges.map(badge => badge.id);
  assert.ok(ids.includes('first_quiz'));
  assert.ok(ids.includes('perfect'));
  assert.ok(ids.includes('combo5'));
  assert.equal(next.badges.streak7, undefined);
  assert.equal(getBadges(next).find(badge => badge.id === 'perfect').unlocked, true);
  const perfectQuest = summary.quests.find(quest => quest.kind === 'perfect_quiz');
  if (perfectQuest) assert.equal(perfectQuest.progress, 1);
});

test('quests can be claimed only once and only when complete', () => {
  const base = at(2026, 1, 1);
  const { date } = findDayWithQuest(base, 'play_quiz');
  const state = createInitialState(date, 'Momo');
  const summary = applyQuizResult(state, quizInput({ sessionId: 'quest-1' }), date);
  const quest = summary.quests.find(item => item.kind === 'play_quiz');
  assert.ok(quest, 'play_quiz quest should exist on the chosen day');
  assert.equal(quest.progress, 1);
  assert.ok(quest.progress >= quest.target);
  assert.equal(quest.claimed, false);

  const xpBefore = summary.state.xp;
  const gemsBefore = summary.state.gems;
  const claimed = claimQuest(summary.state, quest.id, date);
  assert.ok(claimed.reward);
  assert.deepEqual(claimed.reward, quest.reward);
  assert.equal(claimed.state.xp, xpBefore + quest.reward.xp);
  assert.equal(claimed.state.gems, gemsBefore + quest.reward.gems);
  assert.equal(claimed.state.questState.quests.find(item => item.id === quest.id).claimed, true);
  assert.equal(claimed.celebrations[0].kind, 'quest_claim');

  const second = claimQuest(claimed.state, quest.id, date);
  assert.equal(second.reward, null);
  assert.equal(second.state, claimed.state);

  const incompleteId = ['play_quiz', 'correct_answers', 'best_streak', 'score_points', 'perfect_quiz'].includes(quest.baseId) ? null : quest.id;
  if (incompleteId) assert.equal(claimQuest(summary.state, incompleteId, date).reward, null);
  assert.equal(claimQuest(summary.state, 'unknown-quest', date).reward, null);
});

test('Guess Up rounds grant XP, gems, stats, streak and count toward badges and quests', () => {
  const day = at(2026, 12, 17);
  let state = createInitialState(day, 'GuessMaster');
  const first = applyGuessRound(state, { correct: 5, skipped: 2, mode: 'solo', category: 'anime' }, day);
  assert.equal(first.xpGain, 5 + 5 * 8);
  assert.equal(first.gemsGain, 3);
  assert.equal(first.levelBefore, 1);
  assert.equal(first.levelAfter, 1);
  state = first.state;
  assert.equal(state.xp, 45);
  assert.equal(state.gems, 3);
  assert.equal(state.stats.guessRounds, 1);
  assert.equal(state.stats.guessCards, 5);
  assert.equal(state.stats.guessSkipped, 2);
  assert.equal(state.stats.bestGuessScore, 5);
  assert.equal(state.stats.bestGuessStreak, 5);
  assert.equal(state.streak.current, 1);
  assert.equal(state.badges.cards25, undefined);

  // Duel does not overwrite the solo record.
  const duel = applyGuessRound(state, { correct: 9, skipped: 0, mode: 'duel', category: 'all' }, day);
  assert.equal(duel.state.stats.bestGuessScore, 5);
  assert.equal(duel.state.stats.bestGuessStreak, 9);
  state = duel.state;

  // Reach 25 cards on the 5th round in total (5 + 9 + 5 + 5 + 1 = 25).
  state = applyGuessRound(state, { correct: 5, skipped: 0, mode: 'solo', category: 'zic' }, day).state;
  state = applyGuessRound(state, { correct: 5, skipped: 0, mode: 'solo', category: 'zic' }, day).state;
  const fifth = applyGuessRound(state, { correct: 1, skipped: 0, mode: 'solo', category: 'perso' }, day);
  state = fifth.state;
  assert.equal(state.stats.guessCards, 25);
  assert.ok(state.badges.cards25);
  assert.ok(fifth.newBadges.some(badge => badge.id === 'cards25'));
  assert.ok(fifth.celebrations.some(item => item.kind === 'badge' && item.title === 'Chasseur de cartes'));
  assert.equal(state.streak.current, 1, 'same day rounds do not double-count the streak');

  const cardsQuest = state.questState.quests.find(quest => quest.kind === 'guess_cards');
  if (cardsQuest) assert.equal(cardsQuest.progress, 25);
  const roundsQuest = state.questState.quests.find(quest => quest.kind === 'guess_rounds');
  if (roundsQuest) assert.equal(roundsQuest.progress, 5);
});

test('community messages and reactions count toward stats, quests and badges', () => {
  const day = at(2026, 12, 17);
  let state = createInitialState(day, 'Mira');
  for (let i = 0; i < 4; i += 1) state = recordCommunityMessage(state, day).state;
  assert.equal(state.stats.messages, 4);
  assert.equal(state.badges.voice, undefined);
  const fifth = recordCommunityMessage(state, day);
  state = fifth.state;
  assert.equal(state.stats.messages, 5);
  assert.ok(state.badges.voice);
  assert.ok(fifth.newBadges.some(badge => badge.id === 'voice'));
  assert.ok(state.gems >= 15);

  const messagesQuest = state.questState.quests.find(quest => quest.kind === 'community_messages');
  if (messagesQuest) assert.equal(messagesQuest.progress, 5);

  for (let i = 0; i < 5; i += 1) state = recordReaction(state, day).state;
  assert.equal(state.stats.reactions, 5);
  assert.ok(state.badges.reactions5);
  const reactionsQuest = state.questState.quests.find(quest => quest.kind === 'reactions');
  if (reactionsQuest) assert.equal(reactionsQuest.progress, 5);
});

test('daily sync rolls the quest board at midnight and keeps the same reference during the day', () => {
  const day = at(2026, 12, 17, 9);
  const evening = at(2026, 12, 17, 23);
  const tomorrow = at(2026, 12, 18, 0);
  const state = createInitialState(day, 'Sync');
  assert.equal(syncDailyState(state, evening), state);

  state.questState.quests[0].progress = 1;
  const rolled = syncDailyState(state, tomorrow);
  assert.notEqual(rolled, state);
  assert.equal(rolled.questState.dayKey, dayKey(tomorrow));
  assert.ok(rolled.questState.quests.every(quest => quest.progress === 0));
  assert.deepEqual(rolled.questState.quests.map(quest => quest.baseId), generateDailyQuests(dayKey(tomorrow)).map(quest => quest.baseId));
  // The old state object was not mutated.
  assert.equal(state.questState.quests[0].progress, 1);
});

test('hydrateState survives corrupted payloads, sanitises ranges and rolls stale quests', () => {
  const day = at(2026, 12, 17);
  const fresh = hydrateState(null, day, 'Fallback');
  assert.equal(fresh.profile.name, 'Fallback');
  assert.equal(fresh.version, RETENTION_VERSION);
  assert.equal(fresh.questState.quests.length, 3);

  const fromGarbage = hydrateState('not-an-object', day, 'Fallback');
  assert.equal(fromGarbage.profile.name, 'Fallback');

  const sanitized = hydrateState({
    profile: { name: '   ' },
    xp: -50,
    gems: 'abc',
    streak: { current: -3, best: -1, freezes: -2, lastActiveOn: 42 },
    settings: { sound: false },
    stats: { quizzes: 4 },
    questState: { dayKey: '2000-01-01', quests: [{ id: 'stale' }] },
    badges: null,
  }, day, 'Fallback');
  assert.equal(sanitized.profile.name, 'Fallback');
  assert.equal(sanitized.xp, 0);
  assert.equal(sanitized.gems, 0);
  assert.equal(sanitized.streak.current, 0);
  assert.equal(sanitized.streak.best, 0);
  assert.equal(sanitized.streak.freezes, 0);
  assert.equal(sanitized.streak.lastActiveOn, null);
  assert.equal(sanitized.settings.sound, false);
  assert.equal(sanitized.settings.haptics, true);
  assert.equal(sanitized.stats.quizzes, 4);
  assert.equal(sanitized.stats.correctAnswers, 0);
  assert.equal(sanitized.questState.dayKey, dayKey(day));
  assert.equal(sanitized.questState.quests.length, 3);

  // Round-trip after real progression preserves everything.
  let state = createInitialState(day, 'Roundtrip');
  state = applyQuizResult(state, quizInput({ sessionId: 'rt-1' }), day).state;
  const restored = hydrateState(JSON.parse(JSON.stringify(state)), day, 'Ignored');
  assert.deepEqual(restored, state);
});

test('profile rename and settings updates are validated and merged', () => {
  const state = createInitialState(at(2026, 12, 17), 'Aiko');
  const renamed = renameProfile(state, '  Jean   Dupont avec un nom beaucoup trop long  ');
  assert.equal(renamed.profile.name.length, 20);
  assert.ok(!renamed.profile.name.includes('  '));
  assert.notEqual(renamed, state);
  assert.equal(renameProfile(state, '   '), state);

  const updated = updateSettings(state, { sound: false, reminderTime: '21:00' });
  assert.equal(updated.settings.sound, false);
  assert.equal(updated.settings.reminderTime, '21:00');
  assert.equal(updated.settings.haptics, true);
  assert.equal(state.settings.sound, true);
});
