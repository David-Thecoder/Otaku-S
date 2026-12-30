import { context, fail, json, roomPayload } from '../_shared/room.ts';

Deno.serve(async req => {
  try {
    const { user, admin } = await context(req);
    const code = String((await req.json()).code ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) return fail('Code invalide.');
    const { data: room } = await admin.from('rooms').select('id,status').eq('code', code).single();
    if (!room) return fail('Salon introuvable.', 404);
    const { data: existing } = await admin.from('room_participants').select('id,status').eq('room_id', room.id).eq('user_id', user.id).maybeSingle();
    if (existing && ['waiting', 'active'].includes(room.status)) {
      if (existing.status === 'left') await admin.from('room_participants').update({ status: 'joined', left_at: null }).eq('id', existing.id);
      return json({ room: await roomPayload(admin, room.id, user.id) });
    }
    if (room.status !== 'waiting') return fail('Ce salon a déjà commencé.', 409);
    // Capacity is enforced atomically by the database trigger.
    const { error } = await admin.from('room_participants').insert({ room_id: room.id, user_id: user.id, role: 'player', status: 'joined' });
    if (error?.code === '23505') return json({ room: await roomPayload(admin, room.id, user.id) });
    if (error) return fail(error.message.includes('full') ? 'Le salon est complet.' : 'Impossible de rejoindre le salon.', 409);
    return json({ room: await roomPayload(admin, room.id, user.id) });
  } catch (error) { return fail(error instanceof Error && error.message === 'UNAUTHORIZED' ? 'Authentification requise.' : 'Connexion au salon impossible.', error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : 500); }
});
