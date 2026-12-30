import type { RoomResults } from '../rooms/types';

import type {Difficulty as QuizDifficulty} from './difficulty';
export type Difficulty = QuizDifficulty;
export type Option = 'A' | 'B' | 'C' | 'D';
export type FairPlayStatus = 'valid' | 'suspicious' | 'cancelled';
export type LeaderboardType = 'general' | 'universe' | 'weekly' | 'session' | 'all_time';

export interface QuizQuestion {
  question_count?:number;
  question_id: string;
  question_order: number;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  difficulty: Difficulty;
  theme: string;
  server_time_remaining: number;
}

export interface AnswerFeedback {
  is_correct: boolean;
  correct_option: Option;
  base_points: number;
  speed_bonus: number;
  streak_bonus: number;
  total_points: number;
  message: string;
}

export interface QuizResult {
  score: {
    quiz_session_id?: string;
    total_points: number;
    base_points_total: number;
    speed_bonus_total: number;
    streak_bonus_total: number;
    correct_answers: number;
    wrong_answers: number;
    accuracy_rate: number;
    average_time: number;
    best_streak: number;
    fair_play_status: FairPlayStatus;
    is_official: boolean;
  };
  progression?: {
    xp_gained: number;
    level: number;
    previous_level?: number;
    xp: number;
    next_level_xp: number;
  };
  leaderboard?: {
    general_rank?: number;
    weekly_rank?: number;
    universe_rank?: number;
    previous_general_rank?: number;
    message?: string;
  };
  badges_unlocked?: Array<{ id: string; name: string; icon_url?: string | null }>;
  /** Server streak snapshot returned by finish-quiz-session when Engagement V3 is deployed. */
  streak?: { current: number; best: number; freezes: number; freeze_used: number; broken: boolean } | null;
  /** Room results snapshot attached by finish-quiz-session for private-room sessions (null for solo runs). */
  room?: RoomResults | null;
}

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  username: string;
  avatar_url?: string | null;
  score: number;
}

export interface LeaderboardResponse {
  type: LeaderboardType;
  entries: LeaderboardEntry[];
  me?: { user_id: string; rank: number; score: number; points_to_next?: number | null };
}

export type QuizPhase = 'idle' | 'loading' | 'question' | 'submitting' | 'advancing' | 'feedback' | 'timeout' | 'finished' | 'error';

export interface QuizBackend {
  /** Local practice only. Server-timed sessions always use a deadline. */
  readonly untimed?: boolean;
  start(difficulty: Difficulty): Promise<{ quiz_session_id: string; question_count: number; current_question: QuizQuestion }>;
  getCurrentQuestion(quizSessionId: string, questionOrder: number): Promise<QuizQuestion>;
  submitAnswer(quizSessionId: string, questionId: string, selectedOption: Option, clientTimeRemaining: number): Promise<AnswerFeedback>;
  submitTimeout(quizSessionId: string, questionId: string): Promise<AnswerFeedback>;
  finish(quizSessionId: string): Promise<QuizResult>;
  recordFairPlayEvent(quizSessionId: string, eventType: 'app_backgrounded' | 'focus_lost' | 'disconnected' | 'returned'): Promise<{ event_count: number; status: string; message: string }>;
}
