import * as quizApi from './quizApi';
import type { QuizBackend } from './types';

export const quizBackendForSubject = (subject:import('./subjects').QuizSubject):QuizBackend=>({...liveQuizBackend,start:level=>quizApi.startQuizSession(level,subject)});

/** Adapter used in live mode: every rule and score stays server-authoritative. */
export const liveQuizBackend: QuizBackend = {
  start: quizApi.startQuizSession,
  getCurrentQuestion: quizApi.getCurrentQuestion,
  submitAnswer: quizApi.submitAnswer,
  submitTimeout: quizApi.submitTimeout,
  finish: quizApi.finishQuizSession,
  recordFairPlayEvent: quizApi.recordFairPlayEvent,
};
