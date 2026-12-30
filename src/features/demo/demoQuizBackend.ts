import { dayKey } from '../retention/engine';
import { rushCards } from './rush';
import { dailyDeck, library } from '../arcade/library';
import { DEMO_QUESTIONS, type DemoQuestion } from './questions';
import {
  DEMO_QUESTION_COUNT, DEMO_TIME_PER_QUESTION, computeDemoAnswerScore, demoFairPlayStatus, demoFeedbackMessage, demoStreakBonus,
} from './demoRules';
import type {
  AnswerFeedback, Difficulty, Option, QuizBackend, QuizQuestion, QuizResult,
} from '../quiz/types';

// Demo mode runs offline, but replays the official score table and speed/streak rules.
const TIME_PER_QUESTION = DEMO_TIME_PER_QUESTION;
const QUESTION_COUNT = DEMO_QUESTION_COUNT;

interface DemoAnswer {
  order: number;
  questionId: string;
  selectedOption: Option | null;
  isTimeout: boolean;
  isCorrect: boolean;
  timeRemaining: number;
  basePoints: number;
  speedBonus: number;
  streakBonus: number;
  totalPoints: number;
}

interface DemoSession {
  id: string;
  difficulty: Difficulty;
  questionIds: string[];
  untimed: boolean;
  startedAtByOrder: Record<number, number>;
  answers: Record<string, DemoAnswer>;
  strikes: number;
  status: 'active' | 'finished';
  result?: QuizResult;
}

const bank = new Map(library.map(row => [row.id, row]));
const sessions = new Map<string, DemoSession>();
let sequence = 0;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function nextId() {
  sequence += 1;
  return `demo-${Date.now().toString(36)}-${sequence}-${Math.random().toString(36).slice(2, 6)}`;
}

function requireSession(id: string): DemoSession {
  const session = sessions.get(id);
  if (!session) throw new Error('Session de démonstration introuvable.');
  if (session.status !== 'active') throw new Error('Session inactive.');
  return session;
}

function questionAt(session: DemoSession, order: number): DemoQuestion {
  const question = bank.get(session.questionIds[order - 1]);
  if (!question) throw new Error('Question introuvable.');
  return question;
}

function remainingFor(session: DemoSession, order: number): number {
  if (session.untimed) return TIME_PER_QUESTION;
  const startedAt = session.startedAtByOrder[order];
  if (!startedAt) return TIME_PER_QUESTION;
  return Math.max(0, TIME_PER_QUESTION - Math.floor((Date.now() - startedAt) / 1000));
}

function publicQuestion(session: DemoSession, order: number): QuizQuestion {
  const row = questionAt(session, order);
  return {
    question_count:session.questionIds.length,
    question_id: row.id,
    question_order: order,
    question_text: row.question_text,
    option_a: row.option_a,
    option_b: row.option_b,
    option_c: row.option_c,
    option_d: row.option_d,
    difficulty: row.difficulty,
    theme: row.theme,
    server_time_remaining: remainingFor(session, order),
  };
}

function currentConsecutiveStreak(session: DemoSession): number {
  const ordered = Object.values(session.answers).sort((a, b) => b.order - a.order);
  let streak = 0;
  for (const answer of ordered) {
    if (!answer.isCorrect) break;
    streak += 1;
  }
  return streak;
}

function answerOrder(session: DemoSession, questionId: string): number {
  return session.questionIds.indexOf(questionId) + 1;
}

function finishSession(session: DemoSession): QuizResult {
  if (session.result) return session.result;
  const count = session.questionIds.length;
  const answers = Object.values(session.answers);
  if (answers.length < count) throw new Error('Toutes les questions ne sont pas terminées.');
  const correct = answers.filter(a => a.isCorrect);
  const sum = (key: keyof DemoAnswer) => answers.reduce((total, a) => total + Number(a[key] ?? 0), 0);
  let current = 0;
  let best = 0;
  for (const answer of [...answers].sort((a, b) => a.order - b.order)) {
    current = answer.isCorrect ? current + 1 : 0;
    best = Math.max(best, current);
  }
  const fairPlay = demoFairPlayStatus(session.strikes);
  const result: QuizResult = {
    score: {
      quiz_session_id: session.id,
      total_points: sum('totalPoints'),
      base_points_total: sum('basePoints'),
      speed_bonus_total: sum('speedBonus'),
      streak_bonus_total: sum('streakBonus'),
      correct_answers: correct.length,
      wrong_answers: count - correct.length,
      accuracy_rate: Math.round((correct.length / count) * 10000) / 100,
      average_time: Math.round((answers.reduce((total, a) => total + (TIME_PER_QUESTION - a.timeRemaining), 0) / count) * 100) / 100,
      best_streak: best,
      fair_play_status: fairPlay,
      is_official: fairPlay === 'valid',
    },
    badges_unlocked: [],
  };
  session.result = result;
  session.status = 'finished';
  return result;
}

function openSession(difficulty: Difficulty, picked: DemoQuestion[], untimed = false) {
  if (!picked.length || new Set(picked.map(c => c.id)).size !== picked.length || picked.some(c => !bank.has(c.id))) {
    throw new Error('Cette sélection est indisponible. Essaie un autre thème.');
  }
  const session: DemoSession = {
    id: nextId(), difficulty, untimed, questionIds: picked.map(q => q.id), startedAtByOrder: { 1: Date.now() }, answers: {}, strikes: 0, status: 'active',
  };
  sessions.set(session.id, session);
  if (sessions.size > 24) {
    const oldest = sessions.keys().next().value;
    if (oldest && oldest !== session.id) sessions.delete(oldest);
  }
  return { quiz_session_id: session.id, question_count: picked.length, current_question: publicQuestion(session, 1) };
}

/** Offline simulator of the Edge Functions, kept in-memory and clearly scoped to Mode Découverte. */
export const demoQuizBackend: QuizBackend = {
  async start(difficulty) {
    const pool = library.filter(q => q.difficulty === difficulty);
    if (pool.length < QUESTION_COUNT) throw new Error('Pas assez de questions disponibles en mode Découverte.');
    const picked = shuffle(pool).slice(0, QUESTION_COUNT);
    return openSession(difficulty, picked);
  },

  async getCurrentQuestion(quizSessionId, questionOrder) {
    const session = requireSession(quizSessionId);
    const order = Math.max(1, Math.min(session.questionIds.length, Math.floor(questionOrder)));
    if (!session.startedAtByOrder[order]) session.startedAtByOrder[order] = Date.now();
    return publicQuestion(session, order);
  },

  async submitAnswer(quizSessionId, questionId, selectedOption, _clientTimeRemaining) {
    const session = requireSession(quizSessionId);
    const order = answerOrder(session, questionId);
    if (order < 1) throw new Error('Question introuvable.');
    if (session.answers[questionId]) throw new Error('Réponse déjà enregistrée.');
    const startedAt = session.startedAtByOrder[order];
    if (!startedAt) throw new Error('Question non démarrée.');
    const row = questionAt(session, order);
    const remaining = remainingFor(session, order);
    const correct = remaining > 0 && row.correct_option === selectedOption;
    const streakAfter = currentConsecutiveStreak(session) + 1;
    const score = computeDemoAnswerScore({ difficulty: row.difficulty, remainingSeconds: session.untimed ? 0 : remaining, correct, streakAfter });
    session.answers[questionId] = {
      order, questionId, selectedOption, isTimeout: false, isCorrect: correct, timeRemaining: remaining,
      basePoints: score.basePoints, speedBonus: score.speedBonus, streakBonus: score.streakBonus, totalPoints: score.totalPoints,
    };
    const messages = ['Bien joué, tu maîtrises cet univers.', 'Exact ! Le savoir, c’est ton super-pouvoir.', 'Impeccable, quelle lecture !'];
    // The debrief travels with the feedback so a wrong or timed-out answer still teaches the context.
    const feedback: AnswerFeedback = {
      is_correct: correct, correct_option: row.correct_option, base_points: score.basePoints, speed_bonus: score.speedBonus, streak_bonus: score.streakBonus,
      total_points: score.totalPoints,
      message: demoFeedbackMessage({ correct, praise: messages[order % messages.length], streakBonus: score.streakBonus, explanation: row.explanation }),
    };
    return feedback;
  },

  async submitTimeout(quizSessionId, questionId) {
    const session = requireSession(quizSessionId);
    const order = answerOrder(session, questionId);
    if (order < 1) throw new Error('Question introuvable.');
    if (session.answers[questionId]) throw new Error('Réponse déjà enregistrée.');
    const startedAt = session.startedAtByOrder[order];
    if (session.untimed || !startedAt || Date.now() - startedAt < TIME_PER_QUESTION * 1000) throw new Error('Le temps serveur n’est pas écoulé.');
    const row = questionAt(session, order);
    session.answers[questionId] = {
      order, questionId, selectedOption: null, isTimeout: true, isCorrect: false, timeRemaining: 0,
      basePoints: 0, speedBonus: 0, streakBonus: 0, totalPoints: 0,
    };
    return { is_correct: false, correct_option: row.correct_option, base_points: 0, speed_bonus: 0, streak_bonus: 0, total_points: 0, message: row.explanation || 'Temps écoulé.' };
  },

  async finish(quizSessionId) {
    const session = sessions.get(quizSessionId);
    if (!session) throw new Error('Session de démonstration introuvable.');
    return finishSession(session);
  },

  async recordFairPlayEvent(quizSessionId, eventType) {
    const session = requireSession(quizSessionId);
    if (eventType === 'app_backgrounded') session.strikes += 1;
    const status = demoFairPlayStatus(session.strikes);
    return {
      event_count: session.strikes, status,
      message: status === 'cancelled' ? 'Fair Play : manche annulée après trois sorties en arrière-plan.' : 'Événement Fair Play enregistré.',
    };
  },
};

export { demoStreakBonus };

export function deckBackend(cards: DemoQuestion[], untimed: boolean): QuizBackend {
  return {
    ...demoQuizBackend,
    untimed,
    async start(level) { return openSession(level, cards, untimed); },
  };
}

export const dailyQuizBackend: QuizBackend = {
  ...demoQuizBackend,
  async start(difficulty) {
    return openSession(difficulty, dailyDeck(dayKey(new Date())));
  },
};
