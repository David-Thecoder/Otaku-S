import type { Difficulty, FairPlayStatus } from '../quiz/types';
import type { DuelAvatarSpec } from '../duel/engine';

export type RoomStatus = 'waiting' | 'active' | 'completed' | 'closed';

export interface RoomParticipant { user_id: string; username: string; avatar_url?: string | null; avatar?: DuelAvatarSpec | null; role: 'host' | 'player'; status: 'joined' | 'left' | 'kicked' | 'disqualified'; score: number; finished: boolean; is_ready: boolean; }

export interface PrivateRoom { subject?:import('../quiz/subjects').QuizSubject; id: string; code: string; host_user_id: string; status: RoomStatus; difficulty: Difficulty; max_players: number; universe_id?: string | null; participants: RoomParticipant[]; my_quiz_session_id?: string | null; }

export type RoomConnection = 'connecting' | 'live' | 'reconnecting' | 'offline';

/** One scored question of a finished room session. Mirrors DuelRound (order + points, never the answer key). */
export interface RoomResultRound {
  question_order: number;
  is_correct: boolean;
  /** Server seconds remaining when the answer was locked (0 on a miss or timeout). */
  time_remaining: number;
  base_points: number;
  speed_bonus: number;
  streak_bonus: number;
  total_points: number;
}

/** Official standing of a joined player, computed server-side by `computeRoomResults`. */
export interface RoomResultStanding {
  user_id: string;
  username: string;
  avatar: DuelAvatarSpec;
  level: number;
  is_host: boolean;
  rank: number;
  tied: boolean;
  total_points: number;
  correct_answers: number;
  question_count: number;
  accuracy_rate: number;
  best_streak: number;
  speed_bonus_total: number;
  fair_play_status: FairPlayStatus;
  is_official: boolean;
  rounds: RoomResultRound[];
}

/** Live progress row exposed while a room is still pending (scores only for finished players). */
export interface RoomResultPartial {
  user_id: string;
  username: string;
  avatar: DuelAvatarSpec;
  level: number;
  is_host: boolean;
  finished: boolean;
  total_points: number | null;
  correct_answers: number | null;
  is_official: boolean;
  fair_play_status: FairPlayStatus;
}

export type RoomResultsState = 'waiting' | 'pending' | 'completed' | 'closed';

export interface RoomResults {
  room_id: string;
  code: string;
  host_user_id: string;
  status: RoomStatus;
  difficulty: Difficulty;
  state: RoomResultsState;
  total_players: number;
  finished_players: number;
  /** Empty until `state === 'completed'`. */
  standings: RoomResultStanding[];
  partial: RoomResultPartial[];
  pending: Array<{ user_id: string; username: string }>;
  me: { user_id: string; finished: boolean; rank: number | null; total_points: number; is_official: boolean };
}
