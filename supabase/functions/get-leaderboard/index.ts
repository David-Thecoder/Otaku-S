import { context, fail, json } from '../_shared/room.ts';

type Score = { user_id:string; total_points:number; created_at:string };
type Profile = { user_id:string; username:string; avatar_url:string|null };
Deno.serve(async req => {
  try {
    const { user, admin } = await context(req); const body = await req.json();
    const type = String(body.type ?? 'weekly'); const limit = Math.min(100, Math.max(1, Number(body.limit ?? 50)));
    if (!['general','universe','weekly','session','all_time'].includes(type)) return fail('Classement invalide.');
    if (type === 'universe' && !body.universe_id) return fail('Univers requis.');
    if (type === 'session' && !body.room_id) return fail('Salon requis.');
    let query = admin.from('scores').select('user_id,total_points,created_at').eq('is_official', true);
    if (type === 'universe') query = query.eq('universe_id', body.universe_id);
    if (type === 'session') { const { data: member } = await admin.from('room_participants').select('id').eq('room_id', body.room_id).eq('user_id', user.id).eq('status', 'joined').maybeSingle(); if (!member) return fail('Accès au salon refusé.', 403); query = query.eq('room_id', body.room_id); }
    if (type === 'weekly') query = query.gte('created_at', new Date(Date.now() - 7 * 86400000).toISOString());
    const { data, error } = await query; if (error) throw error;
    const totals = new Map<string, number>(); for (const score of (data ?? []) as Score[]) totals.set(score.user_id, (totals.get(score.user_id) ?? 0) + score.total_points);
    const ranked = [...totals].sort((a,b) => b[1] - a[1]); const userIds = ranked.slice(0, limit).map(([id]) => id);
    const { data: profiles } = userIds.length ? await admin.from('profiles').select('user_id,username,avatar_url').in('user_id', userIds) : { data: [] };
    const byUser = new Map(((profiles ?? []) as Profile[]).map(profile => [profile.user_id, profile]));
    const entries = ranked.slice(0, limit).map(([userId, score], index) => ({ rank:index+1,user_id:userId,username:byUser.get(userId)?.username ?? 'Challenger',avatar_url:byUser.get(userId)?.avatar_url ?? null,score }));
    const myIndex = ranked.findIndex(([id]) => id === user.id); const me = myIndex < 0 ? undefined : { user_id:user.id,rank:myIndex+1,score:ranked[myIndex][1],points_to_next:myIndex ? ranked[myIndex-1][1] - ranked[myIndex][1] : null };
    return json({ type, entries, me });
  } catch (error) { return fail(error instanceof Error && error.message === 'UNAUTHORIZED' ? 'Authentification requise.' : 'Classement indisponible.', error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : 500); }
});
