// End-to-end check of the REAL online duel path, with two independent browser contexts.
//
// What it proves:
// 1. The production web bundle, built in live mode (EXPO_PUBLIC_SUPABASE_URL pointing at the local
//    Supabase-compatible gateway), signs two real accounts up and opens the live home ("Duel en ligne").
// 2. One player creates a hard room, the other joins with the code. The server refuses to start until
//    both players are ready and only the host can start. A bad code shows an honest error.
// 3. Both play the 10 server-timed questions in parallel. The first finisher waits; the server keeps
//    the standings hidden (state "pending", no partial order leaked) until the last player finishes.
// 4. Both clients render VictoryCeremony in "online" mode from the SAME official server results:
//    winner = VICTOIRE, runner-up = REVANCHE with the real winner, real names, real points, server XP,
//    no simulated wording, no scripted rival quote, and the local Ligue des étoiles is untouched.
// 5. The winner edits the avatar in the ceremony: it is saved server-side (strict validation) and the
//    opponent sees the new look after the host's rematch resets the lobby (new sessions, scores cleared).
// 6. A second, mobile-sized match covers the failure state: one player forfeits mid-quiz. The room
//    completes for the remaining player, the forfeiter's session is cancelled and they are not ranked.
//
// Usage: node scripts/check-online.mjs            (needs JSQ_CHROME or a local Chrome)
//        JSQ_SHOTS=docs/screenshots node scripts/check-online.mjs   (also writes screenshots 61..74)

import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createOnlineGateway } from './online-gateway.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SHOTS = process.env.JSQ_SHOTS || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const buildDir = mkdtempSync(join(tmpdir(), 'jsq-online-'));
const gateway = await createOnlineGateway({ staticDir: buildDir, quiet: true });
const fatal = [];
const browser = await chromium.launch({ executablePath: process.env.JSQ_CHROME || undefined });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const serverState = async () => (await fetch(`${gateway.url}/__test__/state`)).json();
const api = async (name, body, token) => {
  const response = await fetch(`${gateway.url}/functions/v1/${name}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, apikey: gateway.anonKey },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let payload;
  try { payload = JSON.parse(text); } catch { payload = text; }
  return { status: response.status, payload };
};
const tokenOf = page => page.evaluate(() => {
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key && key.endsWith('-auth-token')) {
      try {
        const parsed = JSON.parse(localStorage.getItem(key));
        if (parsed && parsed.access_token) return parsed.access_token;
      } catch { /* ignore foreign keys */ }
    }
  }
  return null;
});

async function openApp({ email, label, viewport }) {
  const context = await browser.newContext({ viewport, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => { fatal.push(`${label}: ${error.message}`); console.error(`[${label}] pageerror`, error.message); });
  page.on('console', message => {
    if (message.type() !== 'error') return;
    const text = message.text();
    // Intentional 4xx answers (bad room code, gated start) are part of the failure-state checks.
    if (/Failed to load resource/.test(text)) return;
    console.error(`[${label}] console.error`, text.slice(0, 240));
  });
  await page.route(/^https?:/, route => {
    if (route.request().url().startsWith(gateway.url)) return route.continue();
    fatal.push(`${label}: unexpected network request ${route.request().url()}`);
    return route.abort();
  });
  await page.goto(`${gateway.url}/`, { waitUntil: 'domcontentloaded' });
  try {
    await page.getByText('Mode Découverte', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: /compte compétitif/ }).click();
    await page.getByRole('button', { name: /Nouveau challenger/ }).click();
    await page.getByLabel('Adresse email').fill(email);
    await page.getByLabel('Mot de passe').fill('motdepasse123');
    await page.getByRole('button', { name: 'Créer mon compte', exact: true }).click();
    await page.waitForSelector('.jsq-duelbanner[data-mode="live"]');
  } catch (error) {
    console.error(`[${label}] signup failed:`, (await page.locator('body').innerText()).slice(0, 500));
    throw error;
  }
  return { context, page, email, label };
}

const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const noOverflow = async (page, selector, where) => {
  const [scroll, client] = await page.locator(selector).evaluate(el => [el.scrollWidth, el.clientWidth]);
  assert.ok(scroll <= client, `${where} overflows horizontally: ${scroll} > ${client}`);
};

async function enterOnline(page) {
  const banner = page.locator('.jsq-duelbanner');
  assert.equal(await banner.getAttribute('data-mode'), 'live', 'live account must get the real online banner');
  const text = await banner.innerText();
  assert.match(text, /Salon réel · scores officiels/);
  assert.match(text, /2 à 8 joueurs/);
  assert.doesNotMatch(text, /rivaux simulés/i);
  assert.equal(await page.locator('.jsq-duelbanner-sim').getAttribute('aria-label'), 'Mode Découverte, simulation locale');
  assert.equal(await page.getByRole('button', { name: 'Trouver un duel' }).count(), 0, 'live accounts must not be sent to the simulated duel');
  await page.getByRole('button', { name: 'Duel en ligne, créer ou rejoindre un salon' }).click();
  await page.waitForSelector('.jsq-online--entry');
}

async function createRoom(page, difficultyIndex) {
  await page.locator('.jsq-duelvs-diff button').nth(difficultyIndex).click();
  assert.equal(await page.locator('.jsq-duelvs-diff button').nth(difficultyIndex).getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: /Créer le salon/ }).click();
  await page.waitForSelector('.jsq-online--lobby[data-room-status="waiting"]');
  return page.locator('.jsq-online--lobby').getAttribute('data-code');
}

async function joinRoom(page, code) {
  await page.locator('#jsq-online-code').fill(code);
  const join = page.getByRole('button', { name: /Rejoindre le salon/ });
  assert.equal(await join.isEnabled(), true);
  await join.click();
  await page.waitForSelector('.jsq-online--lobby[data-room-status="waiting"]');
}

async function markReady(page, seats) {
  await page.locator('.jsq-online-ready').click();
  await page.waitForSelector('.jsq-online-ready.is-on');
  await page.waitForFunction(count => document.querySelectorAll('.jsq-online-seat[data-ready="true"]').length === count, Math.max(1, seats), { timeout: 9000 });
}

async function playQuiz(page, keys, { wrongAt = [], from = 0, to = 10, onFeedback } = {}) {
  for (let index = from; index < to; index += 1) {
    const order = index + 1;
    await page.waitForFunction(expected => {
      const line = document.querySelector('.jsq-play .jsq-line b');
      return Boolean(line && line.textContent.includes(`· ${expected} / 10`)
        && document.querySelectorAll('.jsq-options button').length === 4
        && !document.querySelector('.jsq-note .jsq-primary'));
    }, order);
    const correct = 'ABCD'.indexOf(keys[index].correct_option);
    assert.ok(correct >= 0, 'answer key missing');
    const pick = wrongAt.includes(index) ? (correct + 1) % 4 : correct;
    await page.locator('.jsq-options button').nth(pick).click();
    await page.waitForSelector(wrongAt.includes(index) ? '.jsq-note.miss' : '.jsq-note.win');
    if (onFeedback) await onFeedback(order, page);
    await page.locator('.jsq-note .jsq-primary').click();
  }
}

async function readCeremony(page) {
  return page.evaluate(() => {
    const cer = document.querySelector('.jsq-cer');
    const rewards = [...document.querySelectorAll('.jsq-cer-reward')].map(el => [
      el.querySelector('small')?.textContent ?? '', el.querySelector('strong')?.textContent ?? '',
    ]);
    const rows = [...document.querySelectorAll('.jsq-cer-standings li')].map(li => ({
      cls: li.className,
      name: li.querySelector('.jsq-cer-rowho strong')?.textContent ?? '',
      note: li.querySelector('.jsq-cer-rowho small')?.textContent ?? '',
      pts: Number((li.querySelector('.jsq-cer-rowpts')?.textContent ?? '').replace(/[^\d]/g, '')),
      avatar: li.querySelector('[data-avatar]')?.getAttribute('data-avatar') ?? '',
    }));
    return {
      demo: cer?.getAttribute('data-demo'), mode: cer?.getAttribute('data-mode'), outcome: cer?.getAttribute('data-outcome'),
      splash: document.querySelector('.jsq-cer-title')?.getAttribute('aria-label') ?? '',
      title: document.querySelector('.jsq-cer-title')?.textContent ?? '',
      chip: document.querySelector('.jsq-cer-sim')?.textContent ?? '',
      winnerChip: document.querySelector('.jsq-cer-winnerchip')?.textContent ?? '',
      rows, rewards,
      text: cer?.innerText ?? '', foot: document.querySelector('.jsq-cer-foot')?.textContent ?? '',
      quote: document.querySelectorAll('.jsq-cer-quote').length,
      focus: document.activeElement?.id ?? '',
      overflow: [cer?.scrollWidth, cer?.clientWidth],
      cta: document.querySelector('.jsq-cer-cta')?.textContent?.replace(/[\uE000-\uF8FF]/g,'').trim() ?? '',
      ctaAria: document.querySelector('.jsq-cer-cta')?.getAttribute('aria-label') ?? '',
      avatar: document.querySelector('.jsq-cer-avatar')?.getAttribute('data-avatar') ?? '',
    };
  });
}

const avatarOf = (page, userId) => page.evaluate(id => JSON.parse(localStorage.getItem(`jsq:retention:v3:${id}`) || 'null')?.avatar ?? null, userId);

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------
try {
  console.log('[online] build du bundle en mode live →', buildDir);
  execFileSync(process.execPath, ['scripts/build-local.mjs'], {
    cwd: ROOT,
    env: { ...process.env, JSQ_BUILD_DIR: buildDir, JSQ_SUPABASE_URL: gateway.url, JSQ_SUPABASE_KEY: gateway.anonKey },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  console.log('[online] passerelle Supabase locale prête :', gateway.url);

  // ======================= Match 1 — desktop, complete journey =======================
  const A = await openApp({ email: 'alice@duel.test', label: 'alice', viewport: { width: 1366, height: 860 } });
  const B = await openApp({ email: 'bob@duel.test', label: 'bob', viewport: { width: 1366, height: 860 } });
  console.log('[online] deux comptes réels inscrits (alice, bob)');

  await enterOnline(A.page);
  await noOverflow(A.page, '.jsq-duel', 'online entry desktop');
  await shot(A.page, '61-online-entry-desktop');

  // Failure state: unknown room code → honest server error, dismissible.
  await A.page.locator('#jsq-online-code').fill('ZZZZZZ');
  await A.page.getByRole('button', { name: /Rejoindre le salon/ }).click();
  await A.page.waitForSelector('.jsq-online-error');
  assert.match(await A.page.locator('.jsq-online-error').innerText(), /Salon introuvable/);
  await A.page.locator('.jsq-online-error-x').click();
  await A.page.locator('.jsq-online-error').waitFor({ state: 'detached' });
  console.log('[online] code inconnu → erreur serveur lisible');

  // Create a hard room (250 pts per correct answer).
  const roomCode = await createRoom(A.page, 2);
  assert.match(roomCode, /^[A-Z0-9]{6}$/);
  const startA = A.page.getByRole('button', { name: 'Lancer le duel' });
  assert.equal(await A.page.locator('.jsq-online-seat:not(.is-empty)').count(), 1);
  assert.equal(await A.page.locator('.jsq-online-seat:not(.is-empty)').first().getAttribute('data-host'), 'true');
  assert.equal(await startA.isDisabled(), true, 'a single player can never start');
  assert.match(await A.page.locator('#jsq-online-start-hint').innerText(), /au moins 2 joueurs/);
  assert.doesNotMatch(await A.page.locator('.jsq-online').innerText(), /simul/i);
  await shot(A.page, '62-online-lobby-host-desktop');
  console.log('[online] salon hard créé :', roomCode);

  await enterOnline(B.page);
  await joinRoom(B.page, roomCode);
  assert.equal(await B.page.locator('.jsq-online-seat:not(.is-empty)').count(), 2);
  assert.equal(await B.page.getByRole('button', { name: 'Lancer le duel' }).count(), 0, 'only the host gets the start button');
  assert.match(await B.page.locator('.jsq-online-wait-host').innerText(), /Coche « Je suis prêt·e »/);
  await A.page.waitForFunction(() => document.querySelectorAll('.jsq-online-seat:not(.is-empty)').length === 2, null, { timeout: 9000 });

  const st0 = await serverState();
  const room = st0.rooms.find(row => row.code === roomCode);
  assert.ok(room, 'room must exist server-side');
  const roomId = room.id;
  const aliceId = st0.profiles.find(profile => profile.username === 'alice').user_id;
  const bobId = st0.profiles.find(profile => profile.username === 'bob').user_id;
  const tokenA = await tokenOf(A.page);
  const tokenB = await tokenOf(B.page);
  assert.ok(tokenA && tokenB, 'both sessions must hold a real access token');
  assert.match(await A.page.locator(`.jsq-online-seat[data-user="${bobId}"]`).innerText(), /bob/);

  // Server authority: host cannot start before everyone is ready; results stay hidden in the lobby.
  const gated = await api('start-room-quiz', { room_id: roomId }, tokenA);
  assert.equal(gated.status, 409);
  assert.equal(gated.payload.error, 'Tous les joueurs doivent être prêts.');
  const waiting = await api('get-room-results', { room_id: roomId }, tokenB);
  assert.equal(waiting.status, 200);
  assert.equal(waiting.payload.results.state, 'waiting');
  assert.deepEqual(waiting.payload.results.standings, []);
  const badAvatar = await api('save-my-avatar', { avatar: { hair: 9, hairColor: 0, skin: 0, eyes: 0, accessory: 0, outfit: 0 } }, tokenA);
  assert.equal(badAvatar.status, 400, 'out-of-range avatar must be rejected server-side');
  console.log('[online] garde-fous serveur OK (lancement bloqué, résultats cachés, avatar strict)');

  // Ready gating.
  await A.page.locator('.jsq-online-ready').click();
  await A.page.waitForSelector('.jsq-online-ready.is-on');
  assert.equal(await startA.isDisabled(), true, 'host ready alone is not enough');
  assert.match(await A.page.locator('#jsq-online-start-hint').innerText(), /En attente de : bob/);
  await markReady(B.page, 2);
  await B.page.waitForFunction(() => /L’hôte lance le duel/.test(document.querySelector('.jsq-online-wait-host')?.textContent ?? ''));
  await A.page.waitForFunction(() => document.querySelectorAll('.jsq-online-seat[data-ready="true"]').length === 2, null, { timeout: 9000 });
  assert.equal(await startA.isEnabled(), true, 'host can start once everyone is ready');
  assert.match(await A.page.locator('#jsq-online-start-hint').innerText(), /Tout le monde est prêt/);
  await shot(A.page, '63-online-lobby-ready-desktop');
  const bobStarts = await api('start-room-quiz', { room_id: roomId }, tokenB);
  assert.equal(bobStarts.status, 409, 'a non-host cannot start the room');
  console.log('[online] deux joueurs prêts → hôte autorisé à lancer');

  // Start: both clients enter their own live quiz session.
  await startA.click();
  await A.page.waitForSelector('.jsq-online--quiz .jsq-options');
  await B.page.waitForSelector('.jsq-online--quiz .jsq-options', { timeout: 10000 });
  await A.page.waitForSelector('.jsq-duelhud.jsq-duelhud--online');
  const hudText = await A.page.locator('.jsq-duelhud').innerText();
  assert.match(hudText, /Duel en ligne/);
  assert.match(hudText, new RegExp(`Salon ${roomCode}`));
  assert.doesNotMatch(hudText, /simul/i, 'online HUD must never claim to be a simulation');
  assert.equal(await A.page.locator('.jsq-duelhud li').count(), 0, 'no invented rival scores in a real room');
  assert.match(await B.page.locator('.jsq-play .jsq-line b').first().innerText(), /DUEL EN LIGNE · 1 \/ 10/);

  const quizState = await serverState();
  const activeSessions = quizState.sessions.filter(session => session.room_id === roomId && session.status === 'active');
  assert.equal(activeSessions.length, 2, 'each player gets their own server session');
  const keysAlice = quizState.answerKeys[activeSessions.find(session => session.user_id === aliceId).id];
  const keysBob = quizState.answerKeys[activeSessions.find(session => session.user_id === bobId).id];
  assert.equal(keysAlice.length, 10);
  assert.equal(keysBob.length, 10);
  const publicQuestion = await api('get-current-question', { quiz_session_id: activeSessions.find(session => session.user_id === aliceId).id, question_order: 1 }, tokenA);
  assert.equal(publicQuestion.status, 200);
  assert.doesNotMatch(JSON.stringify(publicQuestion.payload), /correct_option/, 'the question payload must not carry the answer key');
  console.log('[online] manche hard lancée, 2 sessions serveur actives');

  // Alice finishes first: all 10 correct.
  let quizShot = false;
  await playQuiz(A.page, keysAlice, {
    onFeedback: async (order, page) => {
      if (order === 2 && !quizShot) { quizShot = true; await shot(page, '64-online-quiz-desktop'); }
    },
  });
  await A.page.waitForSelector('.jsq-online--waiting', { timeout: 12000 });
  const waitingText = await A.page.locator('.jsq-online--waiting').innerText();
  assert.match(waitingText, /En attente/);
  assert.match(waitingText, /Il reste bob en course/);
  assert.match(waitingText, /Ton score enregistré/i);
  assert.doesNotMatch(waitingText, /non officiel/);
  assert.equal(await A.page.locator('.jsq-online-wait-list li').count(), 2);
  assert.match(await A.page.locator(`.jsq-online-wait-list li:has-text("bob")`).innerText(), /En cours/);
  await noOverflow(A.page, '.jsq-duel', 'online waiting desktop');
  await shot(A.page, '65-online-waiting-desktop');

  // Server authority: pending room exposes no standings/rank, only who is done.
  const pending = await api('get-room-results', { room_id: roomId }, tokenA);
  assert.equal(pending.status, 200);
  assert.equal(pending.payload.results.state, 'pending');
  assert.deepEqual(pending.payload.results.standings, [], 'standings must stay hidden while bob is playing');
  assert.equal(pending.payload.results.finished_players, 1);
  assert.deepEqual(pending.payload.results.pending, [{ user_id: bobId, username: 'bob' }]);
  assert.equal(pending.payload.results.me.rank, null);
  assert.equal(pending.payload.results.partial.find(row => row.user_id === aliceId).finished, true);
  assert.equal(pending.payload.results.partial.find(row => row.user_id === bobId).total_points, null);
  assert.doesNotMatch(JSON.stringify(pending.payload), /correct_option|selected_option/);
  console.log('[online] alice attend : classement encore masqué côté serveur');

  // Bob finishes with one deliberate miss on the first question.
  await playQuiz(B.page, keysBob, { wrongAt: [0] });
  await B.page.waitForSelector('.jsq-cer[data-mode="online"]', { timeout: 15000 });
  await A.page.waitForSelector('.jsq-cer[data-mode="online"]', { timeout: 15000 });
  await A.page.waitForTimeout(1900);
  await B.page.waitForTimeout(1900);

  const final = await api('get-room-results', { room_id: roomId }, tokenB);
  assert.equal(final.status, 200);
  const results = final.payload.results;
  assert.equal(results.state, 'completed');
  assert.equal(results.standings.length, 2);
  assert.equal(results.standings[0].user_id, aliceId);
  assert.equal(results.standings[0].rank, 1);
  assert.equal(results.standings[1].user_id, bobId);
  assert.equal(results.standings[1].rank, 2);
  assert.doesNotMatch(JSON.stringify(results), /correct_option|selected_option/);
  const stDone = await serverState();
  const scoreA = stDone.scores.find(score => score.user_id === aliceId && score.room_id === roomId);
  const scoreB = stDone.scores.find(score => score.user_id === bobId && score.room_id === roomId);
  assert.ok(scoreA && scoreB);
  assert.equal(scoreA.correct_answers, 10);
  assert.equal(scoreB.correct_answers, 9);
  assert.equal(scoreA.base_points_total, 2500, 'hard = 250 points per correct answer, computed server-side');
  assert.equal(scoreA.streak_bonus_total, 700, 'server streak bonus: 50 at 3-4, 100 at 5+');
  assert.equal(scoreB.streak_bonus_total, 600, 'the miss resets the streak');
  assert.equal(scoreA.total_points, scoreA.base_points_total + scoreA.speed_bonus_total + scoreA.streak_bonus_total);
  assert.ok(scoreA.total_points >= 3200 && scoreB.total_points >= 2850 && scoreB.total_points < scoreA.total_points);
  assert.equal(stDone.rooms.find(row => row.id === roomId).status, 'completed');
  console.log('[online] résultats officiels : alice', scoreA.total_points, '— bob', scoreB.total_points);

  // ----- Winner ceremony (alice, host) -----
  const cerA = await readCeremony(A.page);
  assert.equal(cerA.demo, 'false');
  assert.equal(cerA.mode, 'online');
  assert.equal(cerA.outcome, 'victory');
  assert.equal(cerA.splash, 'VICTOIRE !');
  assert.equal(cerA.focus, 'jsq-cer-title', 'focus must land on the result splash');
  assert.doesNotMatch(cerA.text, /simul/i, 'the online ceremony must never claim to be simulated');
  assert.match(cerA.chip, new RegExp(`Duel en ligne · classement officiel · Salon ${roomCode}`));
  assert.match(cerA.foot, /scores, rangs et avatars arbitrés par le serveur du salon/);
  assert.doesNotMatch(cerA.foot, /Simulation locale/);
  assert.equal(cerA.rows.length, 2);
  assert.ok(cerA.rows[0].cls.includes('is-me'));
  assert.match(cerA.rows[0].name, /^alice/);
  assert.equal(cerA.rows[0].pts, results.standings[0].total_points);
  assert.match(cerA.rows[1].name, /^bob/);
  assert.equal(cerA.rows[1].pts, results.standings[1].total_points);
  assert.equal(cerA.quote, 0, 'no scripted rival quote against a real player');
  assert.deepEqual(cerA.rewards.map(row => row[0]), ['XP gagné', 'Niveau', 'Série', 'Place']);
  assert.equal(cerA.rewards[0][1], `+${Math.floor(scoreA.total_points / 10)}`);
  assert.equal(cerA.rewards[3][1], '#1');
  assert.ok(cerA.overflow[0] <= cerA.overflow[1]);
  assert.match(cerA.cta, /Revanche/);
  assert.match(cerA.ctaAria, /Revanche, relancer le salon/);
  await shot(A.page, '66-online-victory-desktop');
  await A.page.locator('.jsq-cer').evaluate(el => el.scrollTo(0, el.scrollHeight));
  await A.page.waitForTimeout(350);
  await shot(A.page, '67-online-victory-bottom-desktop');
  console.log('[online] cérémonie vainqueur OK (XP serveur +' + Math.floor(scoreA.total_points / 10) + ')');

  // ----- Runner-up ceremony (bob, non-host) -----
  const cerB = await readCeremony(B.page);
  assert.equal(cerB.demo, 'false');
  assert.equal(cerB.mode, 'online');
  assert.equal(cerB.outcome, 'defeat');
  assert.equal(cerB.splash, 'REVANCHE !');
  assert.doesNotMatch(cerB.text, /simul/i);
  assert.match(cerB.chip, new RegExp(`Salon ${roomCode}`));
  assert.match(cerB.winnerChip, /Vainqueur :\s*alice/);
  assert.equal(cerB.rows.length, 2);
  assert.ok(cerB.rows[0].cls.includes('rank-1'));
  assert.equal(cerB.rows[0].pts, results.standings[0].total_points);
  assert.ok(cerB.rows[1].cls.includes('is-me'));
  assert.equal(cerB.rows[1].pts, results.standings[1].total_points);
  assert.equal(cerB.quote, 0);
  assert.equal(cerB.rewards[0][1], `+${Math.floor(scoreB.total_points / 10)}`);
  assert.equal(cerB.rewards[3][1], '#2');
  assert.equal(cerB.cta, 'Retour au salon');
  assert.match(cerB.ctaAria, /Retour au salon en attendant la revanche/);
  assert.ok(cerB.overflow[0] <= cerB.overflow[1]);
  await shot(B.page, '68-online-defeat-desktop');
  console.log('[online] cérémonie finaliste OK (vainqueur réel affiché)');

  // Online mode never touches the local simulation ladder or the demo storage.
  const storageA = await A.page.evaluate(id => ({
    ladder: localStorage.getItem(`jsq:duel:ladder:v1:${id}`),
    demo: localStorage.getItem('jsq:retention:v3:demo-local'),
    live: localStorage.getItem(`jsq:retention:v3:${id}`),
  }), aliceId);
  assert.equal(storageA.ladder, null, 'online mode must never write the local Ligue des étoiles');
  assert.equal(storageA.demo, null, 'a real account never writes the demo profile');
  assert.ok(storageA.live, 'the live profile is stored under the real user id');

  // ----- Avatar edit in the ceremony → pushed to the server → visible to bob after rematch -----
  const aliceAvatarBefore = cerB.rows[0].avatar;
  assert.match(aliceAvatarBefore, /^\d+-\d+-\d+-\d+-\d+-\d+$/);
  await A.page.getByRole('button', { name: 'Modifier mon avatar' }).click();
  await A.page.waitForSelector('.jsq-cer-edit .jsq-avstudio');
  await A.page.locator('.jsq-cer-edit .jsq-av-group').nth(1).locator('.jsq-av-opt').nth(5).click(); // hairColor → Soleil (index 5)
  await A.page.locator('.jsq-cer-edit .jsq-avstudio-save').click();
  await A.page.locator('.jsq-cer-edit').waitFor({ state: 'detached' });
  let profileA = null;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    profileA = (await serverState()).profiles.find(profile => profile.user_id === aliceId);
    if (profileA?.avatar?.hairColor === 5) break;
    await sleep(150);
  }
  assert.equal(profileA.avatar.hairColor, 5, 'the new avatar must be persisted server-side');
  assert.deepEqual(Object.keys(profileA.avatar).sort(), ['accessory', 'eyes', 'hair', 'hairColor', 'outfit', 'skin']);
  assert.equal((await avatarOf(A.page, aliceId)).hairColor, 5, 'the new avatar is also persisted locally');
  const parts = aliceAvatarBefore.split('-');
  parts[1] = '5';
  const aliceAvatarAfter = parts.join('-');
  assert.equal((await readCeremony(A.page)).avatar, aliceAvatarAfter, 'the winner ceremony immediately shows the new look');
  console.log('[online] avatar modifié dans la cérémonie et enregistré côté serveur :', aliceAvatarBefore, '→', aliceAvatarAfter);

  // Host relaunches the room: rematch resets readiness and creates an empty lobby, previous scores ignored.
  await A.page.locator('.jsq-cer-cta').click();
  await A.page.waitForSelector('.jsq-online--lobby[data-room-status="waiting"]');
  assert.equal(await A.page.locator('.jsq-online-seat:not(.is-empty)').count(), 2);
  assert.equal(await A.page.locator('.jsq-online-seat[data-ready="true"]').count(), 0);
  assert.doesNotMatch(await A.page.locator('.jsq-online-seat:not(.is-empty)').first().innerText(), /\d+\s*pts/);
  const rematchState = await serverState();
  const rematchMembers = rematchState.participants.filter(member => member.room_id === roomId && member.status === 'joined');
  assert.ok(rematchMembers.every(member => member.quiz_session_id === null && member.is_ready === false), 'rematch clears sessions and readiness');
  const roomAfter = await api('get-room', { room_id: roomId }, tokenA);
  assert.equal(roomAfter.payload.room.status, 'waiting');
  assert.ok(roomAfter.payload.room.participants.every(player => player.score === 0 && player.finished === false));
  const resultsAfter = await api('get-room-results', { room_id: roomId }, tokenB);
  assert.equal(resultsAfter.payload.results.state, 'waiting');
  assert.deepEqual(resultsAfter.payload.results.standings, []);
  assert.ok(resultsAfter.payload.results.partial.every(row => row.total_points === null), 'old scores must not leak into the rematch');

  // Non-host returns to the lobby and receives alice's new avatar from the server.
  await B.page.getByRole('button', { name: /Retour au salon/ }).click();
  await B.page.waitForSelector('.jsq-online--lobby[data-room-status="waiting"]');
  await B.page.waitForFunction(({ id, expected }) => document.querySelector(`.jsq-online-seat[data-user="${id}"] [data-avatar]`)?.getAttribute('data-avatar') === expected, { id: aliceId, expected: aliceAvatarAfter }, { timeout: 9000 });
  assert.doesNotMatch(await B.page.locator('.jsq-online').innerText(), /simul/i);
  assert.equal(await B.page.locator('.jsq-online-ready').count(), 1, 'lobby is playable again after the rematch');
  await shot(B.page, '69-online-lobby-avatar-shared-desktop');
  console.log('[online] revanche : salon réinitialisé, bob voit le nouvel avatar d’alice');

  await A.context.close();
  await B.context.close();

  // ======================= Match 2 — mobile, forfeit failure state =======================
  const C = await openApp({ email: 'claire@duel.test', label: 'claire', viewport: { width: 390, height: 844 } });
  const D = await openApp({ email: 'diego@duel.test', label: 'diego', viewport: { width: 390, height: 844 } });

  await enterOnline(C.page);
  await noOverflow(C.page, '.jsq-duel', 'online entry mobile');
  await shot(C.page, '70-online-entry-mobile');
  const code2 = await createRoom(C.page, 1); // medium = 150 pts
  await enterOnline(D.page);
  await joinRoom(D.page, code2);
  await C.page.waitForFunction(() => document.querySelectorAll('.jsq-online-seat:not(.is-empty)').length === 2, null, { timeout: 9000 });
  await markReady(C.page, 1);
  await markReady(D.page, 2);
  await C.page.waitForFunction(() => document.querySelectorAll('.jsq-online-seat[data-ready="true"]').length === 2, null, { timeout: 9000 });
  await C.page.waitForFunction(() => { const button = document.querySelector('.jsq-online-start .jsq-duelbtn'); return button && !button.disabled; });
  await noOverflow(C.page, '.jsq-duel', 'online lobby mobile');
  await shot(C.page, '71-online-lobby-ready-mobile');
  await C.page.getByRole('button', { name: 'Lancer le duel' }).click();
  await C.page.waitForSelector('.jsq-online--quiz .jsq-options');
  await D.page.waitForSelector('.jsq-online--quiz .jsq-options', { timeout: 10000 });

  const st2 = await serverState();
  const room2 = st2.rooms.find(row => row.code === code2);
  const claireId = st2.profiles.find(profile => profile.username === 'claire').user_id;
  const diegoId = st2.profiles.find(profile => profile.username === 'diego').user_id;
  const sessions2 = st2.sessions.filter(session => session.room_id === room2.id && session.status === 'active');
  assert.equal(sessions2.length, 2);
  const keysClaire = st2.answerKeys[sessions2.find(session => session.user_id === claireId).id];
  const keysDiego = st2.answerKeys[sessions2.find(session => session.user_id === diegoId).id];

  // Claire answers the first question, then forfeits through the quit modal on question 2.
  await playQuiz(C.page, keysClaire, { to: 1 });
  await C.page.waitForFunction(() => document.querySelector('.jsq-play .jsq-line b')?.textContent.includes('· 2 / 10'));
  await C.page.locator('.jsq-play button[aria-label="Quitter"]').click();
  await C.page.waitForSelector('dialog');
  assert.match(await C.page.locator('dialog').innerText(), /tu déclares forfait/);
  await C.page.getByRole('button', { name: 'Déclarer forfait et quitter', exact: true }).click();
  await C.page.waitForSelector('.jsq-online--entry', { timeout: 10000 });

  let forfeitState = null;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    forfeitState = await serverState();
    const claireSession = forfeitState.sessions.find(session => session.id === sessions2.find(row => row.user_id === claireId).id);
    const claireMember = forfeitState.participants.find(member => member.room_id === room2.id && member.user_id === claireId);
    if (claireSession?.status === 'cancelled' && claireMember?.status === 'left') break;
    await sleep(150);
  }
  assert.equal(forfeitState.sessions.find(session => session.user_id === claireId && session.room_id === room2.id).status, 'cancelled');
  assert.equal(forfeitState.participants.find(member => member.room_id === room2.id && member.user_id === claireId).status, 'left');
  assert.equal(forfeitState.scores.filter(score => score.room_id === room2.id && score.user_id === claireId).length, 0, 'a forfeiter gets no official score');
  assert.equal(forfeitState.rooms.find(row => row.id === room2.id).status, 'active', 'the room keeps going for the remaining player');
  assert.equal(forfeitState.rooms.find(row => row.id === room2.id).host_user_id, diegoId, 'host is reassigned to the remaining player');
  console.log('[online] forfait de claire enregistré : session annulée, salon poursuivi pour diego');

  // Diego finishes all 10 questions alone; the room completes with him as the only ranked player.
  let mobileShot = false;
  await playQuiz(D.page, keysDiego, {
    onFeedback: async (order, page) => {
      if (order === 2 && !mobileShot) { mobileShot = true; await noOverflow(page, '.jsq-duel', 'online quiz mobile'); await shot(page, '72-online-quiz-mobile'); }
    },
  });
  await D.page.waitForSelector('.jsq-cer[data-mode="online"]', { timeout: 15000 });
  await D.page.waitForTimeout(1900);

  const st2Done = await serverState();
  assert.equal(st2Done.rooms.find(row => row.id === room2.id).status, 'completed');
  const scoreD = st2Done.scores.find(score => score.room_id === room2.id && score.user_id === diegoId);
  assert.ok(scoreD && scoreD.is_official === true && scoreD.correct_answers === 10);
  assert.equal(scoreD.base_points_total, 1500, 'medium = 150 points per correct answer');
  assert.equal(st2Done.scores.filter(score => score.room_id === room2.id).length, 1, 'only the player who stayed has a score');

  const cerD = await readCeremony(D.page);
  assert.equal(cerD.demo, 'false');
  assert.equal(cerD.mode, 'online');
  assert.equal(cerD.outcome, 'victory');
  assert.doesNotMatch(cerD.text, /simul/i);
  assert.equal(cerD.rows.length, 1, 'the forfeiter left the room and is not ranked');
  assert.ok(cerD.rows[0].cls.includes('is-me'));
  assert.equal(cerD.rows[0].pts, scoreD.total_points, 'the ceremony shows the server score');
  assert.match(cerD.text, /1 joueur(?!s)/, 'singular wording for a one-player ranking');
  assert.ok(cerD.overflow[0] <= cerD.overflow[1], 'mobile celebration must not overflow horizontally');
  assert.equal(cerD.quote, 0);
  await shot(D.page, '73-online-victory-mobile');
  await D.page.locator('.jsq-cer').evaluate(el => el.scrollTo(0, el.scrollHeight));
  await D.page.waitForTimeout(350);
  await shot(D.page, '74-online-victory-bottom-mobile');
  console.log('[online] manche mobile terminée après forfait : diego 1er sur 1,', scoreD.total_points, 'pts');

  await C.context.close();
  await D.context.close();

  assert.deepEqual(fatal, [], 'no page errors or unexpected network calls');
  console.log('[online] OK — parcours en ligne réel vérifié sur 2 navigateurs (victoire, défaite, avatar partagé, revanche, forfait)');
} catch (error) {
  process.exitCode = 1;
  console.error('[online] ÉCHEC', error);
  if (SHOTS) console.error('[online] capture disponible dans', SHOTS);
} finally {
  await browser.close().catch(() => undefined);
  await gateway.close().catch(() => undefined);
  rmSync(buildDir, { recursive: true, force: true });
}
