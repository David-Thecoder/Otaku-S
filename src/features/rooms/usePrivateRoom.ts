import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { createRoom, getRoom, joinRoom, leaveRoom, rematchRoom, setRoomReady, startRoomQuiz } from './roomApi';
import type { PrivateRoom } from './types';
import type { RoomConnection } from './types';
import type { Difficulty } from '../quiz/types';
import { supabase } from '../../lib/supabase';

export function usePrivateRoom(initialRoomId?: string) {
  const [room, setRoom] = useState<PrivateRoom>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [connection, setConnection] = useState<RoomConnection>('connecting');
  const run = useCallback(async (action: () => Promise<{ room: PrivateRoom }>) => {
    setLoading(true); setError(undefined);
    try { const result = await action(); setRoom(result.room); return result.room; }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Le salon est indisponible.'); }
    finally { setLoading(false); }
  }, []);
  const create = useCallback((difficulty: Difficulty) => run(() => createRoom(difficulty)), [run]);
  const join = useCallback((code: string) => run(() => joinRoom(code)), [run]);
  const start = useCallback(() => room ? run(() => startRoomQuiz(room.id)) : Promise.resolve(undefined), [room, run]);
  const leave = useCallback(async () => { if (!room) return; await leaveRoom(room.id); setRoom(undefined); }, [room]);
  const rematch = useCallback(() => room ? run(() => rematchRoom(room.id)) : Promise.resolve(undefined), [room, run]);
  const ready = useCallback((value: boolean) => room ? run(() => setRoomReady(room.id, value)) : Promise.resolve(undefined), [room, run]);

  useEffect(() => { if (initialRoomId && !room) void run(() => getRoom(initialRoomId)); }, [initialRoomId, room, run]);

  useEffect(() => {
    if (!room?.id) return;
    const refresh = () => { void getRoom(room.id).then(result => setRoom(result.room)).catch(() => undefined); };
    setConnection('connecting');
    const channel = supabase.channel(`private-room:${room.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_participants', filter: `room_id=eq.${room.id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scores', filter: `room_id=eq.${room.id}` }, refresh)
      .subscribe(status => setConnection(status === 'SUBSCRIBED' ? 'live' : status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' ? 'offline' : 'reconnecting'));
    return () => { void supabase.removeChannel(channel); };
  }, [room?.id]);

  useEffect(() => {
    if (!room?.id) return;
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      setConnection('reconnecting');
      void getRoom(room.id).then(result => { setRoom(result.room); setConnection('live'); }).catch(() => setConnection('offline'));
    });
    return () => subscription.remove();
  }, [room?.id]);

  return { room, loading, error, connection, create, join, start, leave, rematch, ready };
}
