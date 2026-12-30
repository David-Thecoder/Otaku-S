import { invokeGuest, supportsGuests } from '../features/rooms/guest';
import { isSupabaseConfigured, supabase } from './supabase';

export async function invoke<T>(name: string, body: object): Promise<T> {
  if (!isSupabaseConfigured && supportsGuests()) return invokeGuest<T>(name,body);
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let message = error.message || `Échec de ${name}`;
    // Edge Functions answer with `{ error: "message lisible" }`; surface it instead of the generic HTTP text.
    const response = (error as { context?: Response }).context;
    if (response && typeof response.clone === 'function') {
      try {
        const payload = await response.clone().json() as { error?: unknown; message?: unknown };
        if (typeof payload?.error === 'string' && payload.error.trim()) message = payload.error;
        else if (typeof payload?.message === 'string' && payload.message.trim()) message = payload.message;
      } catch { /* keep the generic message when the body is not JSON */ }
    }
    throw new Error(message);
  }
  return data as T;
}
