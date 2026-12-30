import { context, fail, json, roomPayload } from '../_shared/room.ts';

Deno.serve(async req => {
  try {
    const { user, admin } = await context(req);
    const body = await req.json();
    const roomId = String(body.room_id ?? '');
    const isReady = body.is_ready === true;
    const { data: room } = await admin.from('rooms').select('id,status').eq('id', roomId).eq('status', 'waiting').maybeSingle();
    if (!room) return fail('Le salon ne peut plus changer d’état de préparation.', 409);
    const { data: member, error } = await admin.from('room_participants').update({ is_ready: isReady }).eq('room_id', roomId).eq('user_id', user.id).eq('status', 'joined').select('id').maybeSingle();
    if (error || !member) return fail('Accès au salon refusé.', 403);
    return json({ room: await roomPayload(admin, roomId, user.id) });
  } catch (error) {
    return fail(error instanceof Error && error.message === 'UNAUTHORIZED' ? 'Authentification requise.' : 'État indisponible.', error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : 500);
  }
});

