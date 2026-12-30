import { context, fail, json } from '../_shared/room.ts';

Deno.serve(async req => {
  try {
    const { user, admin } = await context(req);
    const body = await req.json();
    if (!['app_backgrounded', 'focus_lost', 'disconnected', 'returned'].includes(body.event_type)) return fail('Événement invalide.');
    const { data: session } = await admin.from('quiz_sessions').select('id,status,fair_play_enabled').eq('id', body.quiz_session_id).eq('user_id', user.id).single();
    if (!session || session.status !== 'active' || !session.fair_play_enabled) return fail('Session Fair Play inactive.', 409);
    const countsAsStrike = body.event_type === 'app_backgrounded';
    const { count } = await admin.from('fair_play_events').select('id', { count: 'exact', head: true }).eq('quiz_session_id', session.id).eq('user_id', user.id).eq('event_type', 'app_backgrounded');
    const eventCount = (count ?? 0) + (countsAsStrike ? 1 : 0);
    const { error } = await admin.from('fair_play_events').insert({ quiz_session_id: session.id, user_id: user.id, event_type: body.event_type, event_count: eventCount || 1, duration_seconds: body.duration_seconds ?? null });
    if (error) throw error;
    if (eventCount >= 3) {
      await admin.from('quiz_sessions').update({ status: 'cancelled', ended_at: new Date().toISOString() }).eq('id', session.id);
      return json({ event_count: eventCount, status: 'cancelled', message: 'Session annulée : trois sorties ont été détectées.' });
    }
    return json({ event_count: eventCount, status: countsAsStrike ? 'warning' : 'observed', message: countsAsStrike ? `Sorties : ${eventCount}/3` : 'Perte de focus observée sans strike.' });
  } catch (error) { return fail(error instanceof Error && error.message === 'UNAUTHORIZED' ? 'Authentification requise.' : 'Événement Fair Play non enregistré.', error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : 500); }
});
