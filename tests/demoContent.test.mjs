import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_QUESTIONS, questionPool } from '../src/features/demo/questions.ts';
import {
  DEMO_BASE_POINTS, DEMO_FAIR_PLAY_MAX_STRIKES, DEMO_QUESTION_COUNT, DEMO_TIME_PER_QUESTION,
  computeDemoAnswerScore, demoFairPlayStatus, demoStreakBonus, levelFromXp,
} from '../src/features/demo/demoRules.ts';
import { buildQuizShareText, getResultIdentity } from '../src/features/quiz/resultCopy.ts';
import {
  COMMUNITY_CHANNELS, DEMO_ONLINE_COUNT, EVENT_INTERESTS, SEED_MESSAGES, SIMULATED_REPLIES, VOICE_EVENT,
  buildSeedMessages,
} from '../src/features/demo/communitySeed.ts';
import { buildDemoLeaderboard } from '../src/features/demo/demoLeaderboard.ts';

const DIFFICULTIES = ['easy', 'medium', 'hard'];

test('demo question bank provides at least 10 unique, well-formed questions per difficulty', () => {
  assert.ok(DEMO_QUESTIONS.length >= 30);
  const ids = new Set();
  const texts = new Set();
  for (const difficulty of DIFFICULTIES) {
    const pool = questionPool(difficulty);
    assert.ok(pool.length >= DEMO_QUESTION_COUNT, `${difficulty} needs at least ${DEMO_QUESTION_COUNT} questions`);
    assert.ok(pool.every(question => question.difficulty === difficulty));
    assert.equal(pool.length, DEMO_QUESTIONS.filter(question => question.difficulty === difficulty).length);
  }
  for (const question of DEMO_QUESTIONS) {
    assert.ok(question.id && !ids.has(question.id), `duplicate id ${question.id}`);
    ids.add(question.id);
    const normalizedText = question.question_text.trim().toLowerCase();
    assert.ok(normalizedText.length >= 12, `question text too short for ${question.id}`);
    assert.ok(!texts.has(normalizedText), `duplicate question text for ${question.id}`);
    texts.add(normalizedText);
    assert.ok(question.theme.trim().length > 0, `missing theme for ${question.id}`);
    assert.ok(typeof question.explanation === 'string' && question.explanation.trim().length >= 20, `missing debrief for ${question.id}`);
    assert.ok(['A', 'B', 'C', 'D'].includes(question.correct_option), `bad correct option for ${question.id}`);
    const options = [question.option_a, question.option_b, question.option_c, question.option_d];
    assert.ok(options.every(option => typeof option === 'string' && option.trim().length > 0), `empty option in ${question.id}`);
    assert.equal(new Set(options.map(option => option.trim().toLowerCase())).size, 4, `duplicate options in ${question.id}`);
  }
  // Each pool call returns a fresh array so callers can shuffle it safely.
  const poolA = questionPool('easy');
  const poolB = questionPool('easy');
  assert.notEqual(poolA, poolB);
  poolA.pop();
  assert.equal(poolB.length, poolB.length);
  assert.equal(questionPool('easy').length, DEMO_QUESTIONS.filter(question => question.difficulty === 'easy').length);
});

test('demo question bank covers the supplied anime trivia themes and every miss teaches its debrief', async () => {
  const all = DEMO_QUESTIONS.map(question => [question.question_text, question.option_a, question.option_b, question.option_c, question.option_d, question.explanation].join(' ')).join('\n');
  for (const fact of ['Dame Eboshi', 'Sailor Mars', 'Tier Harribel', 'NerveGear', 'Amestris', 'Nozel Silva', 'Van Hohenheim', 'Nnoitra Gilga', 'Hagoromo', 'Genin', 'Totoro', 'Yami Sukehiro']) {
    assert.ok(all.includes(fact), `expected a question about ${fact}`);
  }
  // Marvel / MCU trivia and wider cinema & gaming rows requested by the product owner.
  const marvel = DEMO_QUESTIONS.filter(question => question.theme === 'Marvel');
  assert.ok(marvel.length >= 8, `expected Marvel questions, got ${marvel.length}`);
  for (const fact of ['Mjolnir', 'Surtur', 'E.D.I.T.H.', 'Adrian Toomes', 'Samuel Sterns', 'Sakaar', 'Latveria', 'Shou-Lao']) {
    assert.ok(all.includes(fact), `expected a Marvel question about ${fact}`);
  }
  assert.ok(all.includes('Christopher Nolan'));
  assert.ok(all.includes('Larme larvaire'));
  assert.ok(DEMO_QUESTIONS.some(question => question.theme === 'Jeux vidéo'));
  assert.ok(DEMO_QUESTIONS.some(question => question.theme === 'Cinéma'));

  const { demoFeedbackMessage } = await import('../src/features/demo/demoRules.ts');
  const source = DEMO_QUESTIONS.find(question => question.id === 'easy-20');
  assert.ok(source?.explanation);
  // A wrong answer earns no points and surfaces the debrief instead of a generic "raté".
  const missed = demoFeedbackMessage({ correct: false, praise: 'Exact !', explanation: source.explanation });
  assert.equal(missed, source.explanation);
  // A hit keeps the praise, adds any streak bonus and still teaches the context.
  const hit = demoFeedbackMessage({ correct: true, praise: 'Exact !', streakBonus: 50, explanation: 'Le contexte.' });
  assert.equal(hit, 'Exact ! Bonus de série +50 ! Le contexte.');
  // Missing debriefs still degrade gracefully.
  assert.equal(demoFeedbackMessage({ correct: false }), 'Presque ! La bonne réponse est dévoilée.');
  assert.equal(demoFeedbackMessage({ correct: true, praise: 'Bien joué !' }), 'Bien joué !');
});

test('demo scoring mirrors the official server table (100 / 150 / 250, speed and streak bonuses)', () => {
  assert.equal(DEMO_TIME_PER_QUESTION, 30);
  assert.equal(DEMO_QUESTION_COUNT, 10);
  assert.equal(DEMO_FAIR_PLAY_MAX_STRIKES, 3);
  assert.deepEqual(DEMO_BASE_POINTS, { easy: 100, medium: 150, hard: 250, hyper:350, ultra:500, chaotic:700 });

  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 10].map(demoStreakBonus), [0, 0, 0, 50, 50, 100, 100, 100]);

  assert.deepEqual(computeDemoAnswerScore({ difficulty: 'easy', remainingSeconds: 21, correct: true, streakAfter: 1 }), {
    basePoints: 100, speedBonus: 21, streakBonus: 0, totalPoints: 121,
  });
  assert.deepEqual(computeDemoAnswerScore({ difficulty: 'medium', remainingSeconds: 17.9, correct: true, streakAfter: 3 }), {
    basePoints: 150, speedBonus: 17, streakBonus: 50, totalPoints: 217,
  });
  assert.deepEqual(computeDemoAnswerScore({ difficulty: 'hard', remainingSeconds: 0, correct: true, streakAfter: 5 }), {
    basePoints: 250, speedBonus: 0, streakBonus: 100, totalPoints: 350,
  });
  assert.deepEqual(computeDemoAnswerScore({ difficulty: 'hard', remainingSeconds: -4, correct: true, streakAfter: 5 }), {
    basePoints: 250, speedBonus: 0, streakBonus: 100, totalPoints: 350,
  });
  // A wrong answer never earns base, speed or streak points, even with server time left.
  assert.deepEqual(computeDemoAnswerScore({ difficulty: 'hard', remainingSeconds: 29, correct: false, streakAfter: 7 }), {
    basePoints: 0, speedBonus: 0, streakBonus: 0, totalPoints: 0,
  });

  // Perfect hard run: 10 * 250 base + 10 * 20 speed + streak bonuses for answers 3..10 (2 * 50 + 6 * 100).
  let total = 0;
  for (let index = 1; index <= 10; index += 1) {
    total += computeDemoAnswerScore({ difficulty: 'hard', remainingSeconds: 20, correct: true, streakAfter: index }).totalPoints;
  }
  assert.equal(total, 2500 + 200 + 700);
  // Server XP rule floor(total_points / 10) stays an integer.
  assert.equal(Math.floor(total / 10), 340);

  assert.equal(demoFairPlayStatus(0), 'valid');
  assert.equal(demoFairPlayStatus(1), 'valid');
  assert.equal(demoFairPlayStatus(2), 'suspicious');
  assert.equal(demoFairPlayStatus(3), 'cancelled');
  assert.equal(demoFairPlayStatus(9), 'cancelled');

  assert.deepEqual([0, 1, 999, 1000, 1999, 2500].map(levelFromXp), [1, 1, 1, 2, 2, 3]);
});

test('result identity copy is distinct per performance tier and never generic', () => {
  const base = { correctAnswers: 8, totalQuestions: 10, bestStreak: 5, totalPoints: 1500, isOfficial: true, fairPlayStatus: 'valid', accuracyRate: 80 };
  const baseIdentity = getResultIdentity(base);
  assert.equal(baseIdentity.title, 'Cerveau de l’équipage');

  const perfect = getResultIdentity({ ...base, accuracyRate: 100, correctAnswers: 10, bestStreak: 10, totalPoints: 3990 });
  assert.equal(perfect.title, 'Sans faute, quelle lecture !');
  assert.equal(perfect.icon, 'diamond');

  const combo = getResultIdentity({ ...base, accuracyRate: 60, correctAnswers: 6, bestStreak: 5 });
  assert.equal(combo.title, 'Samouraï du combo');

  const promising = getResultIdentity({ ...base, accuracyRate: 60, correctAnswers: 6, bestStreak: 2 });
  assert.equal(promising.title, 'Challenger prometteur');

  const rookie = getResultIdentity({ ...base, accuracyRate: 20, correctAnswers: 2, bestStreak: 1, totalPoints: 300 });
  assert.equal(rookie.title, 'Esprit en pleine ascension');

  const blocked = getResultIdentity({ ...base, isOfficial: false, fairPlayStatus: 'cancelled' });
  assert.equal(blocked.title, 'Manche sous observation');
  assert.equal(blocked.icon, 'shield-half');

  const identities = [perfect, baseIdentity, combo, promising, rookie, blocked];
  const titles = new Set(identities.map(item => item.title));
  assert.equal(titles.size, 6);
  for (const identity of identities) {
    assert.ok(identity.title.length > 4 && identity.subtitle.length > 20 && identity.shareLine.length > 10);
  }
});

test('share text carries the persona, score, accuracy and signature', () => {
  const identityInput = { accuracyRate: 80, correctAnswers: 8, totalQuestions: 10, bestStreak: 5, totalPoints: 1500, isOfficial: true, fairPlayStatus: 'valid' };
  const text = buildQuizShareText({ ...identityInput, score: 1500, userName: 'SoraKun' });
  const lines = text.split('\n');
  assert.equal(lines.length, 4);
  assert.ok(lines[0].includes('SoraKun') && lines[0].includes('Cerveau de l’équipage'));
  assert.equal(lines[1], `${(1500).toLocaleString('fr-FR')} pts · 8/10 bonnes réponses · série max ×5`);
  assert.equal(lines[2], getResultIdentity(identityInput).shareLine);
  assert.equal(lines[3], 'Jump Star Quiz');
});

test('community seed covers five channels with non-empty, spoiler-marked, well-formed content', () => {
  assert.deepEqual(COMMUNITY_CHANNELS.map(channel => channel.id), ['general', 'theories', 'memes', 'entraide', 'events']);
  assert.deepEqual([...new Set(SEED_MESSAGES.map(message => message.channel))].sort(), ['entraide', 'events', 'general', 'memes', 'theories']);
  assert.ok(DEMO_ONLINE_COUNT > 0);
  assert.ok(VOICE_EVENT.title && VOICE_EVENT.when && VOICE_EVENT.description.length > 20);
  assert.equal(new Set(SEED_MESSAGES.map(message => message.id)).size, SEED_MESSAGES.length);
  assert.ok(EVENT_INTERESTS.length >= 3);

  const now = 1_800_000_000_000;
  let spoilerMessages = 0;
  for (const channel of COMMUNITY_CHANNELS) {
    const channelMessages = SEED_MESSAGES.filter(message => message.channel === channel.id);
    assert.ok(channelMessages.length >= 4, `channel ${channel.id} needs at least 4 seed messages`);
    assert.ok(channel.icon && channel.accent && channel.label && channel.description);
    const built = buildSeedMessages(channel.id, now);
    assert.equal(built.length, channelMessages.length);
    assert.ok(built.every((message, index) => index === 0 || message.createdAt >= built[index - 1].createdAt), 'messages should be chronological');
    for (const message of channelMessages) {
      assert.ok(message.authorName.trim().length > 0, `missing author in ${message.id}`);
      assert.ok(message.body.trim().length > 0 && message.body.length <= 280, `bad body length in ${message.id}`);
      assert.ok(['host', 'modo', 'senpai', 'membre'].includes(message.role), `bad role in ${message.id}`);
      assert.ok(message.authorLevel >= 1);
      for (const [emoji, users] of Object.entries(message.reactions)) {
        assert.ok(emoji.length > 0 && Array.isArray(users) && users.length > 0, `bad reaction in ${message.id}`);
      }
      // Spoiler bars must always be balanced so the renderer can pair them.
      assert.equal((message.body.match(/\|\|/g) ?? []).length % 2, 0, `unbalanced spoiler bars in ${message.id}`);
      if (/\|\|[\s\S]+\|\|/.test(message.body)) spoilerMessages += 1;
    }
    const replies = SIMULATED_REPLIES[channel.id];
    assert.ok(Array.isArray(replies) && replies.length >= 2, `channel ${channel.id} needs simulated replies`);
    for (const reply of replies) {
      assert.ok(reply.authorName && reply.body.length > 5 && reply.body.length <= 280);
      assert.ok(['host', 'modo', 'senpai', 'membre'].includes(reply.role));
    }
  }
  assert.ok(spoilerMessages >= 3, 'theory channels should demonstrate hidden spoilers');

  const built = buildSeedMessages('theories', now);
  assert.ok(built.some(message => /^\|\||\|\|$/.test(message.body) === false && message.body.includes('||')));
  const oldest = built[0];
  const source = SEED_MESSAGES.find(message => message.id === oldest.id);
  assert.equal(oldest.createdAt, now - source.minutesAgo * 60000);
  assert.deepEqual(oldest.reactions, source.reactions);
});

test('demo leaderboard is sorted, simulated, and inserts the player at the right rank', () => {
  const withoutMe = buildDemoLeaderboard('weekly', 0, 'Moi');
  assert.equal(withoutMe.type, 'weekly');
  assert.equal(withoutMe.entries.length, 16);
  assert.equal(withoutMe.me, undefined);
  assert.ok(withoutMe.entries.every(entry => entry.user_id !== 'me'));
  assert.ok(withoutMe.entries.every((entry, index) => entry.rank === index + 1));
  assert.ok(withoutMe.entries.every((entry, index) => index === 0 || entry.score <= withoutMe.entries[index - 1].score));

  // 5000 pts beats every weekly rival (max 4870) but sits 12th all-time (11 rivals above, next is Tsuki at 5280).
  const weekly = buildDemoLeaderboard('weekly', 5000, 'Moi');
  assert.equal(weekly.entries.length, 17);
  assert.equal(weekly.me.user_id, 'me');
  assert.equal(weekly.me.rank, 1);
  assert.equal(weekly.me.score, 5000);
  assert.equal(weekly.me.points_to_next, null);
  assert.equal(weekly.entries[0].username, 'Moi');
  assert.ok(weekly.entries.every((entry, index) => entry.rank === index + 1));
  assert.ok(weekly.entries.every((entry, index) => index === 0 || entry.score <= weekly.entries[index - 1].score));

  const allTime = buildDemoLeaderboard('all_time', 5000, 'Moi');
  assert.equal(allTime.type, 'all_time');
  assert.equal(allTime.me.rank, 12);
  assert.equal(allTime.me.points_to_next, 5280 - 5000);
  const above = allTime.entries[allTime.me.rank - 2];
  assert.equal(above.score, 5280);
  assert.ok(above.score > 5000);
  assert.ok(allTime.entries[allTime.me.rank].score < 5000);

  // 2500 pts on all-time lands 15th: Umi (2580) is directly above, so 80 pts are needed to climb one rank.
  const mid = buildDemoLeaderboard('all_time', 2500, 'Moi');
  assert.equal(mid.me.rank, 15);
  assert.equal(mid.me.points_to_next, 2580 - 2500);

  // 'general' uses the all-time ladder in the offline simulation.
  const general = buildDemoLeaderboard('general', 5000, 'Moi');
  assert.deepEqual(general.entries.map(entry => entry.user_id + ':' + entry.score), allTime.entries.map(entry => entry.user_id + ':' + entry.score));
  assert.equal(general.type, 'general');

  // Negative or zero best scores never inject a phantom entry.
  assert.equal(buildDemoLeaderboard('all_time', 0, 'Moi').me, undefined);
  assert.equal(buildDemoLeaderboard('weekly', -10, 'Moi').me, undefined);
});
