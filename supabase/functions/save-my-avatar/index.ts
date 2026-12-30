import { context, fail, json } from '../_shared/room.ts';
import { parseAvatarStrict } from '../_shared/roomResults.ts';

// Persists the caller's original avatar spec on their own profile (user id always comes from the JWT).
// Opponents then see the real avatar in the room lobby and the VictoryCeremony.
Deno.serve(async req => {
  try {
    const { user, admin } = await context(req);
    const avatar = parseAvatarStrict((await req.json()).avatar);
    if (!avatar) return fail('Avatar invalide.', 400);
    const { error } = await admin.from('profiles').update({ avatar }).eq('user_id', user.id);
    if (error) throw error;
    return json({ avatar });
  } catch (error) { return fail(error instanceof Error && error.message === 'UNAUTHORIZED' ? 'Authentification requise.' : 'Avatar non enregistré.', error instanceof Error && error.message === 'UNAUTHORIZED' ? 401 : 500); }
});
