import { context, fail, json } from '../_shared/room.ts';
import { roomResultsPayload } from '../_shared/roomResults.ts';

// Official standings for a private room. Only joined members can read them, and nothing is returned
// while other players are still answering (state "pending" lists who is still playing).
Deno.serve(async req => {
  try {
    const { user, admin } = await context(req);
    const roomId = String((await req.json()).room_id ?? '');
    const { data: member } = await admin.from('room_participants').select('id').eq('room_id', roomId).eq('user_id', user.id).eq('status', 'joined').maybeSingle();
    if (!member) return fail('Accès au salon refusé.', 403);
    const results = await roomResultsPayload(admin, roomId, user.id);
    if (!results) return fail('Salon introuvable.', 404);
    return json({ results });
  } catch (error) { return fail(error instanceof Error && error.message === 'UNAUTHORIZED' ? 'Authentification requise.' : 'Résultats du salon indisponibles.', error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : 500); }
});
