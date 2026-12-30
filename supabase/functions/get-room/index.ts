import { context, fail, json, roomPayload } from '../_shared/room.ts';

Deno.serve(async req => {
  try {
    const { user, admin } = await context(req);
    const roomId = String((await req.json()).room_id ?? '');
    const { data: member } = await admin.from('room_participants').select('id').eq('room_id', roomId).eq('user_id', user.id).eq('status', 'joined').maybeSingle();
    if (!member) return fail('Accès au salon refusé.', 403);
    return json({ room: await roomPayload(admin, roomId, user.id) });
  } catch (error) { return fail(error instanceof Error && error.message === 'UNAUTHORIZED' ? 'Authentification requise.' : 'Salon indisponible.', error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : 500); }
});
