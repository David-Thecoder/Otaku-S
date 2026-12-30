import { invoke } from '../../lib/functions';
import type { AnswerFeedback, Difficulty, LeaderboardResponse, LeaderboardType, Option, QuizQuestion, QuizResult } from './types';

export async function startQuizSession(difficulty: Difficulty,subject:import('./subjects').QuizSubject='all') {
  return invoke<{ quiz_session_id: string; question_count: number; current_question: QuizQuestion }>('start-quiz-session', { mode: 'multi_universe', subject, difficulty, question_count: 10, time_per_question: 30 });
}
export async function getCurrentQuestion(quizSessionId: string, questionOrder: number) {
  const data = await invoke<{ question: QuizQuestion }>('get-current-question', { quiz_session_id: quizSessionId, question_order: questionOrder });
  return data.question;
}
export function submitAnswer(quizSessionId: string, questionId: string, selectedOption: Option, clientTimeRemaining: number) {
  return invoke<AnswerFeedback>('submit-answer', { quiz_session_id: quizSessionId, question_id: questionId, selected_option: selectedOption, client_time_remaining: clientTimeRemaining });
}
export const submitTimeout = (quizSessionId: string, questionId: string) => invoke<AnswerFeedback>('submit-timeout', { quiz_session_id: quizSessionId, question_id: questionId });
export const finishQuizSession = (quizSessionId: string) => invoke<QuizResult>('finish-quiz-session', { quiz_session_id: quizSessionId });
export function getLeaderboard(type: LeaderboardType, options: { universeId?: string; roomId?: string; limit?: number } = {}) {
  if (type === 'universe' && !options.universeId) throw new Error('Un univers est requis pour ce classement.');
  if (type === 'session' && !options.roomId) throw new Error('Un salon est requis pour ce classement.');
  return invoke<LeaderboardResponse>('get-leaderboard', { type, universe_id: options.universeId ?? null, room_id: options.roomId ?? null, limit: Math.min(100, Math.max(1, options.limit ?? 50)) });
}
export const recordFairPlayEvent = (quizSessionId: string, eventType: 'app_backgrounded' | 'focus_lost' | 'disconnected' | 'returned') => invoke<{ event_count: number; status: string; message: string }>('record-fair-play-event', { quiz_session_id: quizSessionId, event_type: eventType });
