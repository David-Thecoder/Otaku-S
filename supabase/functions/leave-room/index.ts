import { context, fail, json, roomPayload } from '../_shared/room.ts';

Deno.serve(async req => {
  try {
    const { user, admin } = await context(req);
    const roomId = String((await req.json()).room_id ?? '');
    const { data: room } = await admin.from('rooms').select('host_user_id,status').eq('id', roomId).maybeSingle();
    const { data: member } = await admin.from('room_participants').select('id,quiz_session_id').eq('room_id', roomId).eq('user_id', user.id).eq('status', 'joined').maybeSingle();
    if (!room || !member) return fail('Accès au salon refusé.', 403);
    await admin.from('room_participants').update({ status: 'left', left_at: new Date().toISOString() }).eq('id', member.id);
    // Leaving during an active round is a forfeit: the player's own session is cancelled so the
    // remaining players can still reach the official standings without waiting forever.
    if (room.status === 'active' && member.quiz_session_id) {
      await admin.from('quiz_sessions').update({ status: 'cancelled', ended_at: new Date().toISOString() }).eq('id', member.quiz_session_id).eq('status', 'active');
    }
    const { data: remaining } = await admin.from('room_participants').select('user_id,joined_at,quiz_session_id').eq('room_id', roomId).eq('status', 'joined').order('joined_at');
    if (!remaining?.length) { await admin.from('rooms').update({ status: 'closed', ended_at: new Date().toISOString() }).eq('id', roomId); return json({ room: null }); }
    if (room.host_user_id === user.id) {
      await admin.from('room_participants').update({ role: 'host' }).eq('room_id', roomId).eq('user_id', remaining[0].user_id);
      await admin.from('rooms').update({ host_user_id: remaining[0].user_id }).eq('id', roomId);
    }
    if (room.status === 'active') {
      const sessionIds = remaining.map((row: { quiz_session_id: string | null }) => row.quiz_session_id).filter(Boolean);
      const { data: sessions } = sessionIds.length ? await admin.from('quiz_sessions').select('id,status').in('id', sessionIds) : { data: [] };
      const stillPlaying = (sessions ?? []).some((session: { status: string }) => session.status !== 'completed' && session.status !== 'cancelled');
      if (!stillPlaying) await admin.from('rooms').update({ status: 'completed', ended_at: new Date().toISOString() }).eq('id', roomId).eq('status', 'active');
    }
    return json({ room: await roomPayload(admin, roomId, user.id) });
  } catch (error) { return fail(error instanceof Error && error.message === 'UNAUTHORIZED' ? 'Authentification requise.' : 'Impossible de quitter le salon.', error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : 500); }
});
