import type {QuizSubject} from '../quiz/subjects';
import { invoke } from '../../lib/functions';
import type { DuelAvatarSpec } from '../duel/engine';
import type { Difficulty } from '../quiz/types';
import type { PrivateRoom, RoomResults } from './types';

export const normalizeRoomCode = (value: string) => value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const createRoom = (difficulty: Difficulty = 'medium', subject:QuizSubject='all') => invoke<{ room: PrivateRoom }>('create-room', { difficulty, subject, max_players: 8 });
export const joinRoom = (code: string) => invoke<{ room: PrivateRoom }>('join-room', { code: normalizeRoomCode(code) });
export const getRoom = (roomId: string) => invoke<{ room: PrivateRoom }>('get-room', { room_id: roomId });
export const startRoomQuiz = (roomId: string) => invoke<{ room: PrivateRoom }>('start-room-quiz', { room_id: roomId });
export const leaveRoom = (roomId: string) => invoke<{ room: PrivateRoom | null }>('leave-room', { room_id: roomId });
export const rematchRoom = (roomId: string) => invoke<{ room: PrivateRoom }>('rematch-room', { room_id: roomId });
export const setRoomReady = (roomId: string, isReady: boolean) => invoke<{ room: PrivateRoom }>('set-room-ready', { room_id: roomId, is_ready: isReady });
/** Official standings for a finished (or pending) room; only joined members can read them. */
export const getRoomResults = (roomId: string) => invoke<{ results: RoomResults }>('get-room-results', { room_id: roomId });
/** Shares the caller's original avatar spec with the server so real opponents see it in duels. */
export const saveMyAvatar = (avatar: DuelAvatarSpec) => invoke<{ avatar: DuelAvatarSpec }>('save-my-avatar', { avatar });
