import { context, fail, json, roomPayload } from '../_shared/room.ts';

Deno.serve(async req => {
  try {
    const { user, admin } = await context(req);
    const roomId = String((await req.json()).room_id ?? '');
    const { data: room } = await admin.from('rooms').update({ status: 'waiting', started_at: null, ended_at: null }).eq('id', roomId).eq('host_user_id', user.id).eq('status', 'completed').select('id').maybeSingle();
    if (!room) return fail('Seul l’hôte peut relancer un salon terminé.', 403);
    await admin.from('room_participants').update({ quiz_session_id: null }).eq('room_id', roomId).eq('status', 'joined');
    await admin.from('room_participants').update({ is_ready: false }).eq('room_id', roomId).eq('status', 'joined');
    return json({ room: await roomPayload(admin, roomId, user.id) });
  } catch (error) { return fail(error instanceof Error && error.message === 'UNAUTHORIZED' ? 'Authentification requise.' : 'Revanche indisponible.', error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : 500); }
});
