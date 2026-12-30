import { createClient } from 'npm:@supabase/supabase-js@2.55.0';
import { buildRoomPayload } from './roomResults.ts';

export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
export const fail = (message: string, status = 400) => json({ error: message }, status);

export async function context(req: Request) {
  const authorization = req.headers.get('authorization');
  if (!authorization) throw new Error('UNAUTHORIZED');
  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) throw new Error('UNAUTHORIZED');
  return { user: data.user, admin: createClient(url, service, { auth: { persistSession: false } }) };
}

// ponytail: replace `any` with generated Database types when the Supabase schema is linked.
export async function roomPayload(admin: any, roomId: string, userId: string) {
  const { data: room, error } = await admin.from('rooms').select('id,code,host_user_id,status,difficulty,max_players,universe_id,subject').eq('id', roomId).single();
  if (error) throw error;
  const { data: members, error: membersError } = await admin.from('room_participants').select('user_id,role,status,quiz_session_id,is_ready,joined_at').eq('room_id', roomId).eq('status', 'joined').order('joined_at');
  if (membersError) throw membersError;
  const userIds = (members ?? []).map((member: { user_id: string }) => member.user_id);
  const { data: profiles, error: profilesError } = userIds.length ? await admin.from('profiles').select('user_id,username,avatar_url,avatar').in('user_id', userIds) : { data: [], error: null };
  if (profilesError) throw profilesError;
  // Scores are keyed by quiz session id: after a rematch the previous round's scores are ignored.
  const { data: scores, error: scoresError } = await admin.from('scores').select('quiz_session_id,total_points').eq('room_id', roomId);
  if (scoresError) throw scoresError;
  return buildRoomPayload({ room, members: members ?? [], profiles: profiles ?? [], scores: scores ?? [], userId });
}

export function roomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, byte => alphabet[byte % alphabet.length]).join('');
}
