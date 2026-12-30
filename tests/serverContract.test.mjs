import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
test('official speed bonus uses server remaining time',()=>{const source=readFileSync(new URL('../supabase/functions/submit-answer/index.ts',import.meta.url),'utf8');assert.match(source,/const speed=correct\?remaining:0/);assert.doesNotMatch(source,/speed=correct\?body\.client_time_remaining/);});
test('timeout requires the server deadline',()=>{const source=readFileSync(new URL('../supabase/functions/submit-timeout/index.ts',import.meta.url),'utf8');assert.match(source,/Date\.now\(\)-new Date\(item\.question_started_at\)/);});
test('private room start is blocked until every player is ready',()=>{const source=readFileSync(new URL('../supabase/functions/start-room-quiz/index.ts',import.meta.url),'utf8');assert.match(source,/eq\('is_ready', false\)/);assert.match(source,/Tous les joueurs doivent être prêts/);});
test('room payload exposes readiness but not answer secrets',()=>{const source=readFileSync(new URL('../supabase/functions/_shared/room.ts',import.meta.url),'utf8');assert.match(source,/is_ready/);assert.doesNotMatch(source,/correct_option/);});
test('finish-quiz-session advances the server streak only for official scores and tolerates an unapplied migration',()=>{
  const source=readFileSync(new URL('../supabase/functions/finish-quiz-session/index.ts',import.meta.url),'utf8');
  assert.ok(source.includes("if(score.is_official){const streakResult=await admin.rpc('apply_daily_streak',{p_user_id:user.id});"));
  assert.ok(source.includes('if(!streakResult.error){'));
  assert.ok(source.includes('badges_unlocked:[],streak,room:'));
  // Missing RPC (PGRST202) leaves streak null without blocking the saved score.
  assert.doesNotMatch(source,/if\(streakResult\.error\)throw/);
  // Online V5: both the fresh finish and the idempotent replay attach the server-computed room snapshot.
  assert.ok(source.includes("import { roomResultsPayload } from '../_shared/roomResults.ts';"));
  assert.ok(source.includes('room:session.room_id?await roomResultsPayload(admin,session.room_id,user.id):null'));
  assert.ok(source.includes('const room=session.room_id?await roomResultsPayload(admin,session.room_id,user.id):null;return json({score:existing,badges_unlocked:[],room});'));
});
test('engagement v3 migration keeps community writes behind RLS and caller-derived identity',()=>{
  const sql=readFileSync(new URL('../supabase/migrations/20261218090000_engagement_v3.sql',import.meta.url),'utf8');
  assert.match(sql,/alter table public\.community_messages enable row level security/);
  assert.match(sql,/alter table public\.community_reactions enable row level security/);
  assert.match(sql,/create policy "players post community messages as themselves"[\s\S]*?with check \(author_id = \(select auth\.uid\(\)\)\)/);
  assert.match(sql,/create policy "players react as themselves"[\s\S]*?with check \(user_id = \(select auth\.uid\(\)\)\)/);
  assert.match(sql,/new\.author_id := v_uid/);
  assert.match(sql,/revoke all on function public\.apply_daily_streak\(uuid\) from public, anon, authenticated/);
  // Scoring tables and server-authoritative quiz rules stay untouched by the engagement layer.
  assert.doesNotMatch(sql,/alter table public\.(scores|answers|quiz_sessions|quiz_session_questions|questions)/);
});
test('engagement v3 streak transition is once per UTC day and consumes freezes like the client engine',()=>{
  const sql=readFileSync(new URL('../supabase/migrations/20261218090000_engagement_v3.sql',import.meta.url),'utf8');
  assert.match(sql,/if v_last = v_today then\s+return query select v_current, v_best, v_freeze, true, 0, false;\s+return;/);
  assert.match(sql,/elsif v_gap = 1 then\s+v_next := v_current \+ 1;/);
  assert.match(sql,/elsif v_freeze >= v_gap - 1 then\s+v_used := v_gap - 1;\s+v_next := v_current \+ 1;/);
  assert.match(sql,/v_best := greatest\(v_best, v_next\);/);
  assert.match(sql,/add column if not exists streak_current integer not null default 0/);
  assert.match(sql,/tablename = 'community_messages'[\s\S]*?tablename = 'community_reactions'/);
});

// ---------------------------------------------------------------------------
// Online duel V5 — server-authoritative room results, avatars, forfeits
// ---------------------------------------------------------------------------

test('online V5 results module has no runtime imports and never reads answer secrets',()=>{
  const source=readFileSync(new URL('../supabase/functions/_shared/roomResults.ts',import.meta.url),'utf8');
  // Node tests + the local gateway import this file directly, so it must stay dependency-free.
  const imports=[...source.matchAll(/^\s*import\s+(?!type\b)[^;]+;?/gm)];
  assert.equal(imports.length,0);
  assert.doesNotMatch(source,/correct_option|selected_option/);
  // The admin selects list explicit columns only (no `select('*')`).
  assert.doesNotMatch(source,/\.select\('\*'\)/);
  assert.match(source,/from\('answers'\)\.select\('quiz_session_id,user_id,question_id,is_correct,time_remaining,base_points,speed_bonus,streak_bonus,total_points'\)/);
  // Current-session scoping: members' quiz_session_id, never room_id alone.
  assert.match(source,/member\.quiz_session_id/);
  assert.match(source,/\.in\('quiz_session_id', sessionIds\)/);
});

test('get-room-results is member-only and returns standings computed by the shared module',()=>{
  const source=readFileSync(new URL('../supabase/functions/get-room-results/index.ts',import.meta.url),'utf8');
  assert.match(source,/await context\(req\)/);
  assert.match(source,/from\('room_participants'\)\.select\('id'\)\.eq\('room_id', roomId\)\.eq\('user_id', user\.id\)\.eq\('status', 'joined'\)\.maybeSingle\(\)/);
  assert.match(source,/if \(!member\) return fail\('Accès au salon refusé\.', 403\)/);
  assert.match(source,/roomResultsPayload\(admin, roomId, user\.id\)/);
  // No client-supplied user id: the viewer always comes from the verified JWT.
  assert.doesNotMatch(source,/body\.user_id|body\.userId/);
  assert.doesNotMatch(source,/correct_option|selected_option/);
});

test('save-my-avatar validates the six bounded indexes and writes only the caller row',()=>{
  const source=readFileSync(new URL('../supabase/functions/save-my-avatar/index.ts',import.meta.url),'utf8');
  assert.match(source,/parseAvatarStrict\(\(await req\.json\(\)\)\.avatar\)/);
  assert.match(source,/if \(!avatar\) return fail\('Avatar invalide\.', 400\)/);
  assert.match(source,/from\('profiles'\)\.update\(\{ avatar \}\)\.eq\('user_id', user\.id\)/);
  assert.doesNotMatch(source,/body\.user_id|body\.userId|avatar_url/);
});

test('online duel v5 migration stores a bounded avatar spec without opening a client write path',()=>{
  const sql=readFileSync(new URL('../supabase/migrations/20261230090000_online_duel_v5.sql',import.meta.url),'utf8');
  assert.match(sql,/alter table public\.profiles add column if not exists avatar jsonb;/);
  assert.match(sql,/add constraint profiles_avatar_shape check/);
  assert.match(sql,/jsonb_typeof\(avatar\) = 'object'/);
  for(const [key,max] of [['hair',4],['hairColor',7],['skin',3],['eyes',5],['accessory',5],['outfit',5]]){
    assert.ok(sql.includes(`(avatar->>'${key}') ~ '^[0-${max}]$'`),`missing bound for ${key}`);
  }
  // Cosmetic column only: nothing touches scores/answers, and no new client-facing policy is created.
  assert.doesNotMatch(sql,/alter table public\.(scores|answers|quiz_sessions|quiz_session_questions|questions)/);
  assert.doesNotMatch(sql,/create policy/i);
});

test('leaving during an active round forfeits only the leaver and lets the room finish',()=>{
  const source=readFileSync(new URL('../supabase/functions/leave-room/index.ts',import.meta.url),'utf8');
  assert.match(source,/if \(room\.status === 'active' && member\.quiz_session_id\)/);
  assert.match(source,/from\('quiz_sessions'\)\.update\(\{ status: 'cancelled', ended_at: new Date\(\)\.toISOString\(\) \}\)\.eq\('id', member\.quiz_session_id\)\.eq\('status', 'active'\)/);
  assert.match(source,/if \(!stillPlaying\) await admin\.from\('rooms'\)\.update\(\{ status: 'completed'/);
  // Only the leaver's own session is cancelled, never another player's.
  assert.doesNotMatch(source,/update\(\{ status: 'cancelled'[^}]*\}\)\.eq\('room_id'/);
});

test('room payload is built from the current sessions with real avatars (rematch-safe)',()=>{
  const shared=readFileSync(new URL('../supabase/functions/_shared/room.ts',import.meta.url),'utf8');
  assert.match(shared,/return buildRoomPayload\(\{ room, members: members \?\? \[\], profiles: profiles \?\? \[\], scores: scores \?\? \[\], userId \}\);/);
  assert.match(shared,/from\('scores'\)\.select\('quiz_session_id,total_points'\)\.eq\('room_id', roomId\)/);
  assert.match(shared,/from\('profiles'\)\.select\('user_id,username,avatar_url,avatar'\)/);
  const results=readFileSync(new URL('../supabase/functions/_shared/roomResults.ts',import.meta.url),'utf8');
  assert.match(results,/export function buildRoomPayload/);
  assert.match(results,/scoreBySession\.has\(member\.quiz_session_id\)/);
  // Ranking tie-breakers mirror the client engine: official first, points, correct, best streak, speed, name.
  assert.match(results,/Number\(b\.is_official\) - Number\(a\.is_official\)/);
  assert.match(results,/b\.total_points - a\.total_points/);
  assert.match(results,/b\.correct_answers - a\.correct_answers/);
  assert.match(results,/b\.best_streak - a\.best_streak/);
  assert.match(results,/b\.speed_bonus_total - a\.speed_bonus_total/);
});

test('avatar bounds stay identical between the server module and the client engine',()=>{
  const server=readFileSync(new URL('../supabase/functions/_shared/roomResults.ts',import.meta.url),'utf8');
  const client=readFileSync(new URL('../src/features/duel/engine.ts',import.meta.url),'utf8');
  const bounds=/AVATAR_COUNTS[^=]*=\s*\{\s*hair:\s*(\d+),\s*hairColor:\s*(\d+),\s*skin:\s*(\d+),\s*eyes:\s*(\d+),\s*accessory:\s*(\d+),\s*outfit:\s*(\d+),?\s*\}/;
  const a=server.match(bounds); const b=client.match(bounds);
  assert.ok(a&&b,'AVATAR_COUNTS literal not found');
  assert.deepEqual(a.slice(1),b.slice(1));
});
