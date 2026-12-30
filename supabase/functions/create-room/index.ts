import {validDifficulty,validSubject} from '../_shared/catalog.ts';
import { context, fail, json, roomCode, roomPayload } from '../_shared/room.ts';

Deno.serve(async req => {
  try {
    const { user, admin } = await context(req);
    const body = await req.json();
    const maxPlayers = Number(body.max_players ?? 8);
    if (!validDifficulty(body.difficulty)||!validSubject(body.subject??'all') || maxPlayers < 2 || maxPlayers > 8) return fail('Configuration du salon invalide.');
    let room;
    for (let attempt = 0; attempt < 4 && !room; attempt++) {
      const result = await admin.from('rooms').insert({ code: roomCode(), host_user_id: user.id, mode: 'quiz', difficulty: body.difficulty, subject:body.subject??'all', max_players: maxPlayers, status: 'waiting' }).select('id').single();
      if (!result.error) room = result.data;
      else if (result.error.code !== '23505') throw result.error;
    }
    if (!room) return fail('Impossible de générer un code unique.', 503);
    const { error } = await admin.from('room_participants').insert({ room_id: room.id, user_id: user.id, role: 'host', status: 'joined' });
    if (error) throw error;
    return json({ room: await roomPayload(admin, room.id, user.id) }, 201);
  } catch (error) { return fail(error instanceof Error && error.message === 'UNAUTHORIZED' ? 'Authentification requise.' : 'Création du salon impossible.', error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : 500); }
});
