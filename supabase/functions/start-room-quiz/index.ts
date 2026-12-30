import {subjectThemes,minimumQuestions,randomSample} from '../_shared/catalog.ts';
import { context, fail, json, roomPayload } from '../_shared/room.ts';

Deno.serve(async req => {
  let recovery: { admin: any; roomId: string } | undefined;
  try {
    const { user, admin } = await context(req);
    const roomId = String((await req.json()).room_id ?? '');
    const { data: waitingRoom } = await admin.from('rooms').select('id,host_user_id,status,difficulty,universe_id,subject').eq('id', roomId).eq('host_user_id', user.id).eq('status', 'waiting').maybeSingle();
    if (!waitingRoom) return fail('Salon déjà lancé ou accès refusé.', 409);
    const { data: members } = await admin.from('room_participants').select('user_id').eq('room_id', roomId).eq('status', 'joined');
    if (!members || members.length < 2) return fail('Deux joueurs minimum sont requis.');
    const { count: notReady } = await admin.from('room_participants').select('id', { count: 'exact', head: true }).eq('room_id', roomId).eq('status', 'joined').eq('is_ready', false);
    if (notReady) return fail('Tous les joueurs doivent être prêts.', 409);

    const { data: room } = await admin.from('rooms').update({ status: 'active', started_at: new Date().toISOString() }).eq('id', roomId).eq('host_user_id', user.id).eq('status', 'waiting').select('id,host_user_id,status,difficulty,universe_id,subject').maybeSingle();
    if (!room) return fail('Le salon vient de changer. Réessaie.', 409);
    recovery = { admin, roomId };

    let query = admin.from('questions').select('id').eq('status', 'active').eq('difficulty', room.difficulty);
    if(room.subject&&room.subject!=='all')query=query.in('theme',subjectThemes[room.subject]??[]);
    query=query.limit(300);
    if (room.universe_id) query = query.eq('universe_id', room.universe_id);
    const { data: pool, error: poolError } = await query;
    if (poolError || !pool || pool.length < minimumQuestions(room.difficulty)) throw new Error('Pas assez de questions disponibles.');
    // ponytail: a 40-question in-memory shuffle is sufficient for V1; move selection into SQL when pools grow.
    const questionIds = randomSample(pool.map((item:{id:string}) => item.id),10);

    for (const member of members) {
      const { data: session, error: sessionError } = await admin.from('quiz_sessions').insert({ user_id: member.user_id, room_id: roomId, mode: 'private_room', difficulty: room.difficulty, universe_id: room.universe_id, question_count: questionIds.length, time_per_question: 30, status: 'active', fair_play_enabled: true, started_at: new Date().toISOString() }).select('id').single();
      if (sessionError) throw sessionError;
      const { error: questionsError } = await admin.from('quiz_session_questions').insert(questionIds.map((questionId, index) => ({ quiz_session_id: session.id, question_id: questionId, question_order: index + 1 })));
      if (questionsError) throw questionsError;
      const { error: participantError } = await admin.from('room_participants').update({ quiz_session_id: session.id }).eq('room_id', roomId).eq('user_id', member.user_id);
      if (participantError) throw participantError;
    }
    recovery = undefined;
    return json({ room: await roomPayload(admin, roomId, user.id) });
  } catch (error) {
    if (recovery) {
      await recovery.admin.from('quiz_sessions').delete().eq('room_id', recovery.roomId);
      await recovery.admin.from('rooms').update({ status: 'waiting', started_at: null }).eq('id', recovery.roomId);
    }
    return fail(error instanceof Error && error.message === 'UNAUTHORIZED' ? 'Authentification requise.' : 'Démarrage du salon impossible.', error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : 500);
  }
});
