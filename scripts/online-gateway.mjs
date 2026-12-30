// Local Supabase-compatible gateway for the "Duel en ligne réel" two-client verification.
//
// It is NOT a production backend: it is an in-memory HTTP harness that speaks the same wire
// protocol as Supabase Auth + Edge Functions so the real web app (built in live mode by
// scripts/build-local.mjs with JSQ_SUPABASE_URL / JSQ_SUPABASE_KEY) can sign in, create/join
// private rooms, answer server-timed questions and receive official room results.
//
// The parts that matter for the ranking are the REAL shared modules: room lobby payloads and
// official standings are produced by supabase/functions/_shared/roomResults.ts (buildRoomPayload,
// roomResultsPayload, parseAvatarStrict), the same code the Deno Edge Functions import.
//
// Everything else (GoTrue token endpoints, the room lifecycle, the server-side scoring rules:
// easy 100 / medium 150 / hard 250, speed bonus = remaining server seconds when correct,
// streak bonus 50 at 3+ / 100 at 5+, timeout only after the server deadline, start only when
// every joined player is ready) mirrors supabase/functions/*\/index.ts in memory.
//
// Start it standalone with `node scripts/online-gateway.mjs` (prints its URL), or import
// `createOnlineGateway()` from scripts/check-online.mjs.

import { createServer } from 'node:http';
import {expertQuestions} from '../src/features/demo/expertQuestions.ts';
import {isSubject,matchesSubject} from '../src/features/quiz/subjects.ts';
import {difficultyIds,difficulties} from '../src/features/quiz/difficulty.ts';
import { DEMO_QUESTIONS } from '../src/features/demo/questions.ts';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  buildRoomPayload, parseAvatarStrict, roomResultsPayload,
} from '../supabase/functions/_shared/roomResults.ts';

export const ANON_KEY = 'jsq-local-anon-key';

// ---------------------------------------------------------------------------
// Original question bank (12 per difficulty; a room draws 10 at random).
// Facts only, no third-party artwork, names or copied descriptions.
// ---------------------------------------------------------------------------
function q(id, difficulty, theme, question_text, correct, wrong, rotation) {
  const options = [...wrong];
  options.splice(rotation, 0, correct);
  return {
    id, difficulty, theme, question_text, option_a: options[0], option_b: options[1], option_c: options[2], option_d: options[3],
    correct_option: 'ABCD'[rotation], status: 'active', universe_id: null,
  };
}

export const ONLINE_QUESTIONS = [
  // ----- Facile (100 pts) -----
  q('gate-e01', 'easy', 'Anime', 'Dans Dragon Ball, quel personnage est le héros principal ?', 'Son Goku', ['Vegeta', 'Krilin', 'Piccolo'], 1),
  q('gate-e02', 'easy', 'Anime', 'Quel studio a créé Le Voyage de Chihiro ?', 'Studio Ghibli', ['Toei Animation', 'Kyoto Animation', 'MAPPA'], 2),
  q('gate-e03', 'easy', 'Jeux vidéo', 'Dans The Legend of Zelda, quel est le nom du héros ?', 'Link', ['Zelda', 'Ganon', 'Navi'], 0),
  q('gate-e04', 'easy', 'Jeux vidéo', 'Quel est le nom du frère de Mario ?', 'Luigi', ['Wario', 'Toad', 'Yoshi'], 3),
  q('gate-e05', 'easy', 'Cinéma', 'De quelle couleur est le sabre laser de Dark Vador dans la trilogie originale de Star Wars ?', 'Rouge', ['Bleu', 'Vert', 'Violet'], 1),
  q('gate-e06', 'easy', 'Jeux vidéo', 'Dans Minecraft, quel monstre vert explose quand on l’approche ?', 'Le Creeper', ['Le Zombie', 'L’Enderman', 'Le Squelette'], 2),
  q('gate-e07', 'easy', 'Animation', 'Dans Les Simpson, quel est le prénom du père de famille ?', 'Homer', ['Bart', 'Ned', 'Moe'], 0),
  q('gate-e08', 'easy', 'Musique', 'Quelle chanteuse a interprété le tube « Shake It Off » ?', 'Taylor Swift', ['Ariana Grande', 'Beyoncé', 'Dua Lipa'], 3),
  q('gate-e09', 'easy', 'Anime', 'Dans Demon Slayer, quel est le prénom du jeune héros qui vend du charbon au début ?', 'Tanjiro', ['Zenitsu', 'Inosuke', 'Giyu'], 1),
  q('gate-e10', 'easy', 'Anime', 'Dans Naruto, quel animal légendaire à neuf queues est scellé dans le héros ?', 'Le Kyûbi', ['Shukaku', 'Matatabi', 'Gamabunta'], 2),
  q('gate-e11', 'easy', 'Jeux vidéo', 'Dans Pokémon, quel Pokémon électrique accompagne Sacha au début de la série ?', 'Pikachu', ['Évoli', 'Bulbizarre', 'Salamèche'], 0),
  q('gate-e12', 'easy', 'Anime', 'Dans One Piece, quel est le rêve de Luffy ?', 'Devenir le roi des pirates', ['Devenir amiral de la Marine', 'Trouver un trésor caché sur Mars', 'Ouvrir un restaurant'], 3),

  // ----- Moyen (150 pts) -----
  q('gate-m01', 'medium', 'Anime', 'Dans One Piece, quel est le métier de Sanji sur le bateau de Luffy ?', 'Cuisinier', ['Charpentier', 'Médecin', 'Navigateur'], 1),
  q('gate-m02', 'medium', 'Anime', 'Quel studio a produit l’anime My Hero Academia ?', 'Bones', ['Ufotable', 'Pierrot', 'Trigger'], 2),
  q('gate-m03', 'medium', 'Anime', 'Dans Hunter x Hunter, quel est le nom du père de Gon ?', 'Ging', ['Kite', 'Leorio', 'Hisoka'], 0),
  q('gate-m04', 'medium', 'Jeux vidéo', 'Dans quel jeu incarne-t-on Kratos, le guerrier spartiate ?', 'God of War', ['Halo', 'Dark Souls', 'Devil May Cry'], 3),
  q('gate-m05', 'medium', 'Cinéma', 'Dans Harry Potter, quel professeur est un loup-garou ?', 'Remus Lupin', ['Severus Rogue', 'Sirius Black', 'Alastor Maugrey'], 1),
  q('gate-m06', 'medium', 'Anime', 'Dans Dragon Ball, quelle est la technique signature de Son Goku ?', 'Le Kamehameha', ['Le Rasengan', 'Le Getsuga Tensho', 'Le Chidori'], 2),
  q('gate-m07', 'medium', 'Jeux vidéo', 'Combien de badges faut-il collectionner dans la région de Kanto (première génération) ?', '8', ['6', '10', '12'], 0),
  q('gate-m08', 'medium', 'Musique', 'Quel groupe britannique a sorti l’album « Abbey Road » ?', 'Les Beatles', ['Les Rolling Stones', 'Queen', 'Pink Floyd'], 3),
  q('gate-m09', 'medium', 'Cinéma', 'Qui a réalisé le film Inception (2010) ?', 'Christopher Nolan', ['Denis Villeneuve', 'Ridley Scott', 'James Cameron'], 1),
  q('gate-m10', 'medium', 'Jeux vidéo', 'En quelle année le premier The Legend of Zelda est-il sorti au Japon sur Famicom Disk System ?', '1986', ['1983', '1990', '1993'], 2),
  q('gate-m11', 'medium', 'Anime', 'Dans L’Attaque des Titans, quel est le nom du bataillon d’élite qui explore le monde extérieur ?', 'Le Bataillon d’exploration', ['La Garde royale', 'Les Cadets du Sud', 'La Brigade des murs'], 0),
  q('gate-m12', 'medium', 'Pop culture', 'Quel réseau social a popularisé les vidéos courtes verticales avec « Reels » ?', 'Instagram', ['LinkedIn', 'Twitch', 'Pinterest'], 3),

  // ----- Difficile (250 pts) -----
  q('gate-h01', 'hard', 'Anime', 'Dans Neon Genesis Evangelion, quelle organisation combat les Anges ?', 'La NERV', ['La SEELE', 'L’Aube rouge', 'La Guilde des Sept'], 1),
  q('gate-h02', 'hard', 'Anime', 'Dans Cowboy Bebop, quel est le nom du vaisseau de Spike et Jet ?', 'Le Bebop', ['Le Swordfish', 'Le Hammerhead', 'Le Red Tail'], 2),
  q('gate-h03', 'hard', 'Anime', 'Dans JoJo’s Bizarre Adventure, quel type de pouvoir les héros utilisent-ils à partir de la troisième partie ?', 'Les Stands', ['Le Nen', 'Le Chakra', 'Les Alphas'], 0),
  q('gate-h04', 'hard', 'Anime', 'Dans Fullmetal Alchemist, quel est le prénom du frère d’Edward Elric ?', 'Alphonse', ['Winry', 'Roy', 'Hughes'], 3),
  q('gate-h05', 'hard', 'Anime', 'Dans Death Note, quel shinigami accompagne Light Yagami ?', 'Ryuk', ['Rem', 'Sidoh', 'Gelus'], 1),
  q('gate-h06', 'hard', 'Anime', 'Qui a réalisé le film d’animation Princesse Mononoké ?', 'Hayao Miyazaki', ['Isao Takahata', 'Makoto Shinkai', 'Mamoru Hosoda'], 2),
  q('gate-h07', 'hard', 'Anime', 'Dans Steins;Gate, quel objet domestique modifié permet d’envoyer des messages dans le passé ?', 'Un micro-ondes', ['Un grille-pain', 'Un ventilateur', 'Une cafetière'], 0),
  q('gate-h08', 'hard', 'Jeux vidéo', 'Dans Final Fantasy VII, quel est le nom de l’immense épée portée par Cloud ?', 'La Buster Sword', ['La Masamune', 'La Gunblade', 'La Keyblade'], 3),
  q('gate-h09', 'hard', 'Cinéma', 'Dans Matrix (1999), quelle pilule Neo avale-t-il pour découvrir la vérité ?', 'La pilule rouge', ['La pilule bleue', 'La pilule verte', 'La pilule dorée'], 1),
  q('gate-h10', 'hard', 'Musique', 'Qui interprète le générique « Cruel Angel’s Thesis » de Neon Genesis Evangelion ?', 'Yoko Takahashi', ['LiSA', 'Hikaru Utada', 'Ado'], 2),
  q('gate-h11', 'hard', 'Manga', 'Quel mangaka a créé Berserk ?', 'Kentaro Miura', ['Tite Kubo', 'Takehiko Inoue', 'Hajime Isayama'], 0),
  q('gate-h12', 'hard', 'Anime', 'Dans My Hero Academia, quel est le nom du pouvoir hérité par Izuku Midoriya ?', 'One For All', ['All For One', 'Erasure', 'Explosion'], 3),
];

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BASE_POINTS = Object.fromEntries(difficultyIds.map(id=>[id,difficulties[id].points]));
const streakBonus = streak => (streak >= 5 ? 100 : streak >= 3 ? 50 : 0);

function createDb() {
  return {
    users: [], tokens: new Map(), profiles: [], rooms: [], room_participants: [], quiz_sessions: [],
    quiz_session_questions: [], answers: [], scores: [], fair_play_events: [], questions: ONLINE_QUESTIONS.map(row => ({ ...row })),
  };
}

/** Read-only subset of the service-role Supabase client used by roomResults.ts. */
function makeReadAdmin(db) {
  const project = (row, columns) => {
    if (!row) return row;
    const list = String(columns || '*').split(',').map(part => part.trim()).filter(Boolean);
    if (list.length === 1 && list[0] === '*') return { ...row };
    const out = {};
    for (const column of list) out[column] = row[column] ?? null;
    return out;
  };
  return {
    from(table) {
      let rows = [...(db[table] ?? [])];
      let columns = '*';
      const builder = {
        select(cols) { columns = cols; return builder; },
        eq(column, value) { rows = rows.filter(row => row[column] === value); return builder; },
        in(column, values) { const set = new Set(values); rows = rows.filter(row => set.has(row[column])); return builder; },
        order(column, options) {
          const dir = options && options.ascending === false ? -1 : 1;
          rows = rows.sort((a, b) => ((a[column] ?? '') < (b[column] ?? '') ? -1 : (a[column] ?? '') > (b[column] ?? '') ? 1 : 0) * dir);
          return builder;
        },
        maybeSingle() { return Promise.resolve({ data: rows.length ? project(rows[0], columns) : null, error: null }); },
        single() { return Promise.resolve(rows.length ? { data: project(rows[0], columns), error: null } : { data: null, error: { message: 'not found' } }); },
        then(resolve, reject) { return Promise.resolve({ data: rows.map(row => project(row, columns)), error: null }).then(resolve, reject); },
      };
      return builder;
    },
  };
}

function publicUser(user) {
  return {
    id: user.id, aud: 'authenticated', role: 'authenticated', email: user.email,
    email_confirmed_at: user.created_at, phone: '', confirmed_at: user.created_at, last_sign_in_at: new Date().toISOString(),
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: { username: user.username },
    identities: [{ id: user.id, user_id: user.id, identity_id: user.id, provider: 'email', identity_data: { email: user.email, sub: user.id }, created_at: user.created_at, updated_at: user.created_at }],
    created_at: user.created_at, updated_at: new Date().toISOString(),
  };
}

const jsonResponse = (status, body) => ({
  status,
  headers: { 'content-type': 'application/json' },
  body: body === undefined ? '' : JSON.stringify(body),
});

/**
 * Start the gateway. Returns `{ url, anonKey, port, state, close }`.
 * `state` exposes the in-memory tables for the local E2E driver (never used by the app).
 */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.map': 'application/json',
};

export function createOnlineGateway({ port = 0, host = '127.0.0.1', quiet = false, staticDir = null, guestMode = false } = {}) {
  const db = createDb();
  // Trusted private-network play. No password collection, persistent accounts or test endpoints.
  if (guestMode) db.questions = [...DEMO_QUESTIONS,...expertQuestions].map(card => ({...card,status:'active',universe_id:null}));
  // Optional static hosting: when a built bundle folder is given, the gateway also serves it, so the
  // app and the Supabase-compatible endpoints share one origin (the bundle's CSP stays connect-src 'self').
  const staticRoot = staticDir ? resolve(staticDir) : null;
  const admin = makeReadAdmin(db);
  const now = () => new Date().toISOString();

  // ------------------------------ helpers ------------------------------
  const issueSession = user => {
    const access = randomBytes(24).toString('hex');
    const refresh = randomBytes(24).toString('hex');
    const expiresAt = Math.floor(Date.now() / 1000) + 3600 * 24;
    db.tokens.set(access, { userId: user.id, expiresAt });
    db.tokens.set(`refresh:${refresh}`, { userId: user.id, expiresAt: expiresAt + 3600 * 24 * 30 });
    return {
      access_token: access, token_type: 'bearer', expires_in: 3600 * 24, expires_at: expiresAt, refresh_token: refresh, user: publicUser(user),
    };
  };
  const userFromAuth = req => {
    const header = String(req.headers.authorization || '');
    const token = header.replace(/^Bearer\s+/i, '').trim();
    const entry = db.tokens.get(token);
    if (token.startsWith('refresh:') || !entry || entry.expiresAt * 1000 < Date.now()) return null;
    return db.users.find(user => user.id === entry.userId) ?? null;
  };
  const roomPublic = room => ({
    id: room.id, code: room.code, host_user_id: room.host_user_id, status: room.status, difficulty: room.difficulty,
    max_players: room.max_players, subject:room.subject??'all', universe_id: room.universe_id ?? null,
  });
  const roomView = (room, userId) => buildRoomPayload({
    room: roomPublic(room),
    members: db.room_participants.filter(row => row.room_id === room.id),
    profiles: db.profiles.filter(row => db.room_participants.some(member => member.room_id === room.id && member.user_id === row.user_id)),
    scores: db.scores.filter(row => row.room_id === room.id).map(({ quiz_session_id, total_points }) => ({ quiz_session_id, total_points })),
    userId,
  });
  const memberOf = (roomId, userId) => db.room_participants.find(row => row.room_id === roomId && row.user_id === userId && row.status === 'joined');
  const finishRoomIfDone = room => {
    if (room.status !== 'active') return;
    const members = db.room_participants.filter(row => row.room_id === room.id && row.status === 'joined');
    const sessions = members.map(member => db.quiz_sessions.find(session => session.id === member.quiz_session_id)).filter(Boolean);
    if (sessions.length && sessions.every(session => session.status === 'completed' || session.status === 'cancelled')) {
      room.status = 'completed';
      room.ended_at = now();
    }
  };
  const freshCode = () => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const bytes = randomBytes(6);
      const code = Array.from(bytes, byte => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]).join('');
      if (!db.rooms.some(room => room.code === code)) return code;
    }
    throw new Error('code generation failed');
  };

  // ------------------------------ Edge Functions ------------------------------
  const handlers = {
    async 'create-room'(body, user) {
      if (guestMode && db.rooms.length >= 500) return jsonResponse(503, { error:'Limite de salons atteinte. Relance le serveur de soirée.' });
      const maxPlayers = Number(body.max_players ?? 8);
      if (!difficultyIds.includes(body.difficulty) || !isSubject(body.subject??'all') || !(maxPlayers >= 2 && maxPlayers <= 8)) return jsonResponse(400, { error: 'Configuration du salon invalide.' });
      const room = {
        id: randomUUID(), code: freshCode(), host_user_id: user.id, mode: 'quiz', difficulty: body.difficulty, max_players: maxPlayers, subject:body.subject??'all',
        status: 'waiting', universe_id: null, created_at: now(), started_at: null, ended_at: null,
      };
      db.rooms.push(room);
      db.room_participants.push({ id: randomUUID(), room_id: room.id, user_id: user.id, role: 'host', status: 'joined', is_ready: false, quiz_session_id: null, joined_at: now(), left_at: null });
      return jsonResponse(201, { room: roomView(room, user.id) });
    },

    async 'join-room'(body, user) {
      const code = String(body.code ?? '').trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(code)) return jsonResponse(400, { error: 'Code invalide.' });
      const room = db.rooms.find(row => row.code === code);
      if (!room) return jsonResponse(404, { error: 'Salon introuvable.' });
      const existing = db.room_participants.find(row => row.room_id === room.id && row.user_id === user.id);
      if (existing?.status === 'joined' && ['waiting', 'active'].includes(room.status)) {
        return jsonResponse(200, { room: roomView(room, user.id) });
      }
      if (room.status !== 'waiting') return jsonResponse(409, { error: 'Ce salon a déjà commencé.' });
      const joined = db.room_participants.filter(row => row.room_id === room.id && row.status === 'joined');
      if (joined.length >= room.max_players) return jsonResponse(409, { error: 'Le salon est complet.' });
      if (existing) {
        existing.status = 'joined'; existing.left_at = null; existing.is_ready = false;
        return jsonResponse(200, {room:roomView(room,user.id)});
      }
      db.room_participants.push({ id: randomUUID(), room_id: room.id, user_id: user.id, role: 'player', status: 'joined', is_ready: false, quiz_session_id: null, joined_at: now(), left_at: null });
      return jsonResponse(200, { room: roomView(room, user.id) });
    },

    async 'get-room'(body, user) {
      const roomId = String(body.room_id ?? '');
      const room = db.rooms.find(row => row.id === roomId);
      if (!room) return jsonResponse(404, { error: 'Salon introuvable.' });
      if (!memberOf(roomId, user.id)) return jsonResponse(403, { error: 'Accès au salon refusé.' });
      return jsonResponse(200, { room: roomView(room, user.id) });
    },

    async 'set-room-ready'(body, user) {
      const roomId = String(body.room_id ?? '');
      const room = db.rooms.find(row => row.id === roomId && row.status === 'waiting');
      if (!room) return jsonResponse(409, { error: 'Le salon ne peut plus changer d’état de préparation.' });
      const member = memberOf(roomId, user.id);
      if (!member) return jsonResponse(403, { error: 'Accès au salon refusé.' });
      member.is_ready = body.is_ready === true;
      return jsonResponse(200, { room: roomView(room, user.id) });
    },

    async 'start-room-quiz'(body, user) {
      const roomId = String(body.room_id ?? '');
      const room = db.rooms.find(row => row.id === roomId && row.host_user_id === user.id && row.status === 'waiting');
      if (!room) return jsonResponse(409, { error: 'Salon déjà lancé ou accès refusé.' });
      const joined = db.room_participants.filter(row => row.room_id === roomId && row.status === 'joined');
      if (joined.length < 2) return jsonResponse(400, { error: 'Deux joueurs minimum sont requis.' });
      if (joined.some(row => !row.is_ready)) return jsonResponse(409, { error: 'Tous les joueurs doivent être prêts.' });
      const pool = db.questions.filter(row => row.status === 'active' && row.difficulty === room.difficulty && matchesSubject(row.theme,room.subject??'all'));
      if (pool.length < (['hyper','ultra','chaotic'].includes(room.difficulty)?5:10)) return jsonResponse(409, { error: 'Pas assez de questions disponibles.' });
      const shuffled = [...pool];
      for (let i = shuffled.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; }
      const picked = shuffled.slice(0, 10);
      room.status = 'active';
      room.started_at = now();
      for (const member of joined) {
        const session = {
          id: randomUUID(), user_id: member.user_id, room_id: roomId, mode: 'private_room', difficulty: room.difficulty, universe_id: room.universe_id ?? null,
          question_count: picked.length, time_per_question: 30, status: 'active', fair_play_enabled: true, started_at: now(), ended_at: null,
        };
        db.quiz_sessions.push(session);
        picked.forEach((question, index) => db.quiz_session_questions.push({
          id: randomUUID(), quiz_session_id: session.id, question_id: question.id, question_order: index + 1, question_started_at: null,
        }));
        member.quiz_session_id = session.id;
      }
      return jsonResponse(200, { room: roomView(room, user.id) });
    },

    async 'get-current-question'(body, user) {
      const session = db.quiz_sessions.find(row => row.id === body.quiz_session_id && row.user_id === user.id);
      if (!session || session.status !== 'active') return jsonResponse(409, { error: 'Session inactive.' });
      const order = Number(body.question_order);
      const answered = db.answers.filter(row => row.quiz_session_id === session.id).length;
      if (order !== answered + 1) return jsonResponse(409, {error:'Question hors séquence.'});
      const item = db.quiz_session_questions.find(row => row.quiz_session_id === session.id && row.question_order === order);
      const question = item ? db.questions.find(row => row.id === item.question_id) : null;
      if (!item || !question) return jsonResponse(404, { error: 'Question introuvable.' });
      if (!item.question_started_at) item.question_started_at = now();
      const elapsed = Math.floor((Date.now() - Date.parse(item.question_started_at)) / 1000);
      return jsonResponse(200, {
        question: {
          question_count:session.question_count, question_id: question.id, question_order: order, question_text: question.question_text,
          option_a: question.option_a, option_b: question.option_b, option_c: question.option_c, option_d: question.option_d,
          difficulty: question.difficulty, theme: question.theme, server_time_remaining: Math.max(0, session.time_per_question - elapsed),
        },
      });
    },

    async 'submit-answer'(body, user) {
      if (!['A', 'B', 'C', 'D'].includes(body.selected_option)) return jsonResponse(400, { error: 'Réponse invalide.' });
      const session = db.quiz_sessions.find(row => row.id === body.quiz_session_id && row.user_id === user.id);
      if (!session || session.status !== 'active') return jsonResponse(409, { error: 'Session inactive.' });
      const item = db.quiz_session_questions.find(row => row.quiz_session_id === session.id && row.question_id === body.question_id);
      const question = item ? db.questions.find(row => row.id === item.question_id) : null;
      if (!item || !question || !item.question_started_at) return jsonResponse(409, { error: 'Question non démarrée.' });
      if (db.answers.some(row => row.quiz_session_id === session.id && row.question_id === body.question_id)) return jsonResponse(409, { error: 'Réponse déjà enregistrée.' });
      // Official rules: remaining server seconds only (never the client's clock), speed bonus only when correct.
      const remaining = Math.max(0, session.time_per_question - Math.floor((Date.now() - Date.parse(item.question_started_at)) / 1000));
      const correct = remaining > 0 && question.correct_option === body.selected_option;
      const previous = db.answers.filter(row => row.quiz_session_id === session.id && row.user_id === user.id).sort((a, b) => Date.parse(a.answered_at) - Date.parse(b.answered_at));
      let streak = 0;
      for (let i = previous.length - 1; i >= 0 && previous[i].is_correct; i -= 1) streak += 1;
      const base = correct ? BASE_POINTS[question.difficulty] ?? 100 : 0;
      const speed = correct ? remaining : 0;
      const bonus = correct ? streakBonus(streak + 1) : 0;
      db.answers.push({
        id: randomUUID(), quiz_session_id: session.id, user_id: user.id, question_id: question.id, selected_option: body.selected_option,
        is_correct: correct, time_remaining: remaining, client_time_remaining: body.client_time_remaining ?? null,
        base_points: base, speed_bonus: speed, streak_bonus: bonus, total_points: base + speed + bonus, is_timeout: false, answered_at: now(),
      });
      return jsonResponse(200, {
        is_correct: correct, correct_option: question.correct_option, base_points: base, speed_bonus: speed,
        streak_bonus: bonus, total_points: base + speed + bonus, message: question.explanation ?? (correct ? 'Tu maîtrises cet univers.' : 'Tu peux te rattraper.'),
      });
    },

    async 'submit-timeout'(body, user) {
      const session = db.quiz_sessions.find(row => row.id === body.quiz_session_id && row.user_id === user.id);
      if (!session || session.status !== 'active') return jsonResponse(409, { error: 'Session inactive.' });
      const item = db.quiz_session_questions.find(row => row.quiz_session_id === session.id && row.question_id === body.question_id);
      const question = item ? db.questions.find(row => row.id === item.question_id) : null;
      if (!item || !question || !item.question_started_at) return jsonResponse(409, { error: 'Question non démarrée.' });
      // Timeout is only accepted once the server deadline has really elapsed.
      if (Date.now() - Date.parse(item.question_started_at) < session.time_per_question * 1000) return jsonResponse(409, { error: 'Le temps serveur n’est pas écoulé.' });
      if (db.answers.some(row => row.quiz_session_id === session.id && row.question_id === body.question_id)) return jsonResponse(409, { error: 'Réponse déjà enregistrée.' });
      db.answers.push({
        id: randomUUID(), quiz_session_id: session.id, user_id: user.id, question_id: question.id, selected_option: null, is_correct: false,
        time_remaining: 0, client_time_remaining: null, base_points: 0, speed_bonus: 0, streak_bonus: 0, total_points: 0, is_timeout: true, answered_at: now(),
      });
      return jsonResponse(200, { is_correct: false, correct_option: question.correct_option, base_points: 0, speed_bonus: 0, streak_bonus: 0, total_points: 0, message: 'Temps écoulé.' });
    },

    async 'finish-quiz-session'(body, user) {
      const session = db.quiz_sessions.find(row => row.id === body.quiz_session_id && row.user_id === user.id);
      if (!session) return jsonResponse(404, { error: 'Session introuvable.' });
      const existing = db.scores.find(row => row.quiz_session_id === session.id && row.user_id === user.id);
      if (existing) {
        const room = session.room_id ? await roomResultsPayload(admin, session.room_id, user.id) : null;
        return jsonResponse(200, { score: existing, badges_unlocked: [], room });
      }
      if (session.status !== 'active') return jsonResponse(409, { error: 'Session inactive.' });
      const answers = db.answers.filter(row => row.quiz_session_id === session.id && row.user_id === user.id).sort((a, b) => Date.parse(a.answered_at) - Date.parse(b.answered_at));
      if (answers.length < session.question_count) return jsonResponse(409, { error: 'Toutes les questions ne sont pas terminées.' });
      const correct = answers.filter(answer => answer.is_correct);
      const sum = key => answers.reduce((total, answer) => total + Number(answer[key] ?? 0), 0);
      let current = 0; let best = 0;
      for (const answer of answers) { current = answer.is_correct ? current + 1 : 0; best = Math.max(best, current); }
      const strikes = db.fair_play_events.filter(event => event.quiz_session_id === session.id && event.user_id === user.id && event.event_type === 'app_backgrounded').length;
      const fairPlay = strikes >= 3 ? 'cancelled' : strikes >= 2 ? 'suspicious' : 'valid';
      const score = {
        id: randomUUID(), quiz_session_id: session.id, user_id: user.id, room_id: session.room_id ?? null, universe_id: session.universe_id ?? null,
        total_points: sum('total_points'), base_points_total: sum('base_points'), speed_bonus_total: sum('speed_bonus'), streak_bonus_total: sum('streak_bonus'),
        correct_answers: correct.length, wrong_answers: session.question_count - correct.length,
        accuracy_rate: Math.round((correct.length / session.question_count) * 10000) / 100,
        average_time: Math.round((answers.reduce((total, answer) => total + (session.time_per_question - answer.time_remaining), 0) / session.question_count) * 100) / 100,
        best_streak: best, fair_play_status: fairPlay, is_official: fairPlay === 'valid', created_at: now(),
      };
      session.status = fairPlay === 'cancelled' ? 'cancelled' : 'completed';
      session.ended_at = now();
      db.scores.push(score);
      const profile = db.profiles.find(row => row.user_id === user.id);
      const gained = Math.floor(score.total_points / 10);
      const previousLevel = profile.level ?? 1;
      const xp = Number(profile.xp ?? 0) + gained;
      const level = Math.floor(xp / 1000) + 1;
      profile.xp = xp;
      profile.level = level;
      profile.total_score = Number(profile.total_score ?? 0) + (score.is_official ? score.total_points : 0);
      profile.games_played = Number(profile.games_played ?? 0) + 1;
      profile.best_score = Math.max(Number(profile.best_score ?? 0), score.total_points);
      let streak = null;
      if (score.is_official) {
        const today = new Date().toISOString().slice(0, 10);
        const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        let broken = false;
        if (profile.streak_last_date === today) { /* already counted today */ }
        else if (!profile.streak_last_date) profile.streak_current = 1;
        else if (profile.streak_last_date === yesterday) profile.streak_current = Number(profile.streak_current ?? 0) + 1;
        else { profile.streak_current = 1; broken = true; }
        profile.streak_best = Math.max(Number(profile.streak_best ?? 0), Number(profile.streak_current ?? 0));
        profile.streak_last_date = today;
        streak = { current: profile.streak_current, best: profile.streak_best, freezes: 0, freeze_used: 0, broken };
      }
      if (session.room_id) finishRoomIfDone(db.rooms.find(room => room.id === session.room_id));
      const room = session.room_id ? await roomResultsPayload(admin, session.room_id, user.id) : null;
      return jsonResponse(200, {
        score, progression: { xp_gained: gained, previous_level: previousLevel, level, xp, next_level_xp: level * 1000 }, badges_unlocked: [], streak, room,
      });
    },

    async 'get-room-results'(body, user) {
      const roomId = String(body.room_id ?? '');
      if (!memberOf(roomId, user.id)) return jsonResponse(403, { error: 'Accès au salon refusé.' });
      const results = await roomResultsPayload(admin, roomId, user.id);
      if (!results) return jsonResponse(404, { error: 'Salon introuvable.' });
      return jsonResponse(200, { results });
    },

    async 'save-my-avatar'(body, user) {
      const avatar = parseAvatarStrict(body.avatar);
      if (!avatar) return jsonResponse(400, { error: 'Avatar invalide.' });
      const profile = db.profiles.find(row => row.user_id === user.id);
      profile.avatar = avatar;
      return jsonResponse(200, { avatar });
    },

    async 'leave-room'(body, user) {
      const roomId = String(body.room_id ?? '');
      const room = db.rooms.find(row => row.id === roomId);
      const member = memberOf(roomId, user.id);
      if (!room || !member) return jsonResponse(403, { error: 'Accès au salon refusé.' });
      member.status = 'left';
      member.left_at = now();
      if (room.status === 'active' && member.quiz_session_id) {
        const session = db.quiz_sessions.find(row => row.id === member.quiz_session_id && row.status === 'active');
        if (session) { session.status = 'cancelled'; session.ended_at = now(); }
      }
      const remaining = db.room_participants.filter(row => row.room_id === roomId && row.status === 'joined').sort((a, b) => Date.parse(a.joined_at) - Date.parse(b.joined_at));
      if (!remaining.length) { room.status = 'closed'; room.ended_at = now(); return jsonResponse(200, { room: null }); }
      if (room.host_user_id === user.id) {
        remaining[0].role = 'host';
        room.host_user_id = remaining[0].user_id;
      }
      finishRoomIfDone(room);
      return jsonResponse(200, { room: roomView(room, user.id) });
    },

    async 'rematch-room'(body, user) {
      const roomId = String(body.room_id ?? '');
      const room = db.rooms.find(row => row.id === roomId && row.host_user_id === user.id && row.status === 'completed');
      if (!room) return jsonResponse(403, { error: 'Seul l’hôte peut relancer un salon terminé.' });
      room.status = 'waiting';
      room.started_at = null;
      room.ended_at = null;
      for (const member of db.room_participants.filter(row => row.room_id === roomId && row.status === 'joined')) {
        member.quiz_session_id = null;
        member.is_ready = false;
      }
      return jsonResponse(200, { room: roomView(room, user.id) });
    },

    async 'record-fair-play-event'(body, user) {
      if (!['app_backgrounded', 'focus_lost', 'disconnected', 'returned'].includes(body.event_type)) return jsonResponse(400, { error: 'Événement invalide.' });
      const session = db.quiz_sessions.find(row => row.id === body.quiz_session_id && row.user_id === user.id);
      if (!session || session.status !== 'active' || !session.fair_play_enabled) return jsonResponse(409, { error: 'Session Fair Play inactive.' });
      const strike = body.event_type === 'app_backgrounded';
      const count = db.fair_play_events.filter(event => event.quiz_session_id === session.id && event.user_id === user.id && event.event_type === 'app_backgrounded').length + (strike ? 1 : 0);
      db.fair_play_events.push({ id: randomUUID(), quiz_session_id: session.id, user_id: user.id, event_type: body.event_type, event_count: count || 1, created_at: now() });
      if (count >= 3) {
        session.status = 'cancelled';
        session.ended_at = now();
        return jsonResponse(200, { event_count: count, status: 'cancelled', message: 'Session annulée : trois sorties ont été détectées.' });
      }
      return jsonResponse(200, { event_count: count, status: strike ? 'warning' : 'observed', message: strike ? `Sorties : ${count}/3` : 'Perte de focus observée sans strike.' });
    },
  };

  // ------------------------------ Auth endpoints ------------------------------
  const readBody = req => new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > 16384) reject(new Error('Requête trop longue.'));
      else chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (error) { reject(error); }
    });
    req.on('error', reject);
  });

  const authRoute = async (req, res, url) => {
    const send = result => {
      res.writeHead(result.status, { 'content-type': 'application/json' });
      res.end(result.body);
    };
    if (req.method === 'POST' && url.pathname === '/auth/v1/signup') {
      const body = await readBody(req).catch(() => ({}));
      const email = String(body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) return send(jsonResponse(422, { code: 422, error_code: 'validation_failed', msg: 'Utilise un email valide et au moins 8 caractères.' }));
      if (db.users.some(user => user.email === email)) return send(jsonResponse(422, { code: 422, error_code: 'user_already_exists', msg: 'Un compte existe déjà avec cet email.' }));
      const username = String(body.data?.username ?? email.split('@')[0]).slice(0, 20) || 'Challenger';
      const user = { id: randomUUID(), email, password, username, created_at: now() };
      db.users.push(user);
      db.profiles.push({
        user_id: user.id, username, avatar_url: null, avatar: null, level: 1, xp: 0, total_score: 0, games_played: 0, best_score: 0,
        streak_current: 0, streak_best: 0, streak_last_date: null,
      });
      return send(jsonResponse(200, issueSession(user)));
    }
    if (req.method === 'POST' && url.pathname === '/auth/v1/token') {
      const body = await readBody(req).catch(() => ({}));
      const grant = url.searchParams.get('grant_type');
      if (grant === 'password') {
        const email = String(body.email ?? '').trim().toLowerCase();
        const user = db.users.find(row => row.email === email && row.password === body.password);
        if (!user) return send(jsonResponse(400, { code: 400, error_code: 'invalid_credentials', msg: 'Email ou mot de passe incorrect.' }));
        return send(jsonResponse(200, issueSession(user)));
      }
      if (grant === 'refresh_token') {
        const entry = db.tokens.get(`refresh:${body.refresh_token}`);
        const user = entry && db.users.find(row => row.id === entry.userId);
        if (!user) return send(jsonResponse(400, { code: 400, error_code: 'invalid_grant', msg: 'Session expirée.' }));
        return send(jsonResponse(200, issueSession(user)));
      }
      return send(jsonResponse(400, { code: 400, error_code: 'unsupported_grant_type', msg: 'Grant type non pris en charge.' }));
    }
    if (req.method === 'GET' && url.pathname === '/auth/v1/user') {
      const user = userFromAuth(req);
      if (!user) return send(jsonResponse(401, { code: 401, error_code: 'bad_jwt', msg: 'invalid JWT' }));
      return send(jsonResponse(200, publicUser(user)));
    }
    if (req.method === 'POST' && url.pathname === '/auth/v1/logout') {
      const header = String(req.headers.authorization || '');
      const token = header.replace(/^Bearer\s+/i, '').trim();
      db.tokens.delete(token);
      res.writeHead(204);
      res.end();
      return undefined;
    }
    return send(jsonResponse(404, { code: 404, error_code: 'not_found', msg: 'Route inconnue.' }));
  };

  // ------------------------------ HTTP server ------------------------------
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version',
    'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'access-control-max-age': '86400',
  };

  const server = createServer(async (req, res) => {
    if (!guestMode) for (const [key, value] of Object.entries(cors)) res.setHeader(key, value);
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    try {
      const url = new URL(req.url, 'http://localhost');
      if (guestMode) {
        if (url.pathname.startsWith('/auth/') || url.pathname.startsWith('/__test__')) {
          res.writeHead(404); res.end(); return;
        }
        if (url.pathname === '/api/guest' || url.pathname.startsWith('/functions/')) {
          if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json' ||
              (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)) {
            res.writeHead(403); res.end(); return;
          }
          if (url.pathname === '/api/guest') {
            res.setHeader('Content-Type','application/json');
            res.setHeader('Cache-Control','no-store');
            const body = await readBody(req).catch(()=>null);
            const username = typeof body?.name === 'string' ? body.name.trim().slice(0,20) : '';
            if (!username || db.users.length >= 256) {
              res.writeHead(400); res.end(JSON.stringify({error:'Pseudo manquant ou serveur complet.'})); return;
            }
            const user = {id:randomUUID(),username,created_at:now()};
            db.users.push(user);
            db.profiles.push({user_id:user.id,username,avatar_url:null,avatar:null,level:1,xp:0,total_score:0,games_played:0,best_score:0,streak_current:0,streak_best:0,streak_last_date:null});
            const token = randomBytes(24).toString('hex');
            db.tokens.set(token,{userId:user.id,expiresAt:Math.floor(Date.now()/1000)+86400});
            res.end(JSON.stringify({id:user.id, name:username, token})); return;
          }
        }
      }
      if (url.pathname.startsWith('/auth/v1/')) { await authRoute(req, res, url); return; }
      if (url.pathname === '/__test__/state') {
        const answerKeys = {};
        for (const session of db.quiz_sessions) {
          answerKeys[session.id] = db.quiz_session_questions.filter(row => row.quiz_session_id === session.id).sort((a, b) => a.question_order - b.question_order)
            .map(row => ({ order: row.question_order, question_id: row.question_id, correct_option: db.questions.find(question => question.id === row.question_id)?.correct_option }));
        }
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ rooms: db.rooms, participants: db.room_participants, sessions: db.quiz_sessions, scores: db.scores, profiles: db.profiles, answerKeys }));
        return;
      }
      if (url.pathname.startsWith('/functions/v1/')) {
        const name = url.pathname.slice('/functions/v1/'.length);
        const user = userFromAuth(req);
        if (!user) { res.writeHead(401, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: 'Authentification requise.' })); return; }
        const body = await readBody(req).catch(() => ({}));
        const handler = Object.hasOwn(handlers,name) ? handlers[name] : null;
        const result = handler ? await handler(body, user) : jsonResponse(404, { error: `Fonction « ${name} » non simulée par la passerelle locale.` });
        res.writeHead(result.status, { 'content-type': 'application/json', ...result.headers });
        res.end(result.body);
        return;
      }
      if (staticRoot && req.method === 'GET') {
        const relative = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname).replace(/^\/+/, '');
        const target = resolve(staticRoot, relative);
        if (target.startsWith(staticRoot + sep) && existsSync(target) && statSync(target).isFile()) {
          res.writeHead(200, { 'content-type': MIME[extname(target).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store' });
          if (guestMode && relative === 'index.html') {
            res.end(readFileSync(target,'utf8').replace('<head>','<head><meta name="jsq-guest-rooms" content="1">'));
          } else res.end(readFileSync(target));
          return;
        }
      }
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'Route inconnue.' }));
    } catch (error) {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: !guestMode && error instanceof Error ? error.message : 'Erreur de la passerelle locale.' }));
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const address = server.address();
      const url = `http://${host}:${address.port}`;
      if (!quiet) console.log(`[gateway] Passerelle Supabase locale prête : ${url}`);
      resolve({
        url, port: address.port, anonKey: ANON_KEY, state: db,
        close: () => new Promise(done => { server.close(() => done()); if (typeof server.closeAllConnections === 'function') server.closeAllConnections(); }),
      });
    });
  });
}

// Standalone mode: `node scripts/online-gateway.mjs` (or JSQ_GATEWAY_PORT=54321).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const gateway = await createOnlineGateway({ port: Number(process.env.JSQ_GATEWAY_PORT ?? 54321) });
  console.log(`[gateway] EXPO_PUBLIC_SUPABASE_URL=${gateway.url}`);
  console.log('[gateway] Clé anonyme locale :', gateway.anonKey);
}
