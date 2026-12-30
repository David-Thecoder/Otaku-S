import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { liveQuizBackend } from './backends';
import type { AnswerFeedback, Difficulty, Option, QuizBackend, QuizPhase, QuizQuestion, QuizResult } from './types';

export function useQuizFlowController(
  difficulty: Difficulty = 'medium',
  existingSessionId?: string,
  options?: { backend?: QuizBackend },
) {
  const backend = options?.backend ?? liveQuizBackend;
  const [phase, setPhase] = useState<QuizPhase>('idle');
  const [sessionId, setSessionId] = useState<string>();
  const [question, setQuestion] = useState<QuizQuestion>();
  const [questionCount, setQuestionCount] = useState(10);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<AnswerFeedback>();
  const [selectedOption, setSelectedOption] = useState<Option>();
  const [result, setResult] = useState<QuizResult>();
  const [fairPlayCount, setFairPlayCount] = useState(0);
  const [error, setError] = useState<string>();
  const timeoutSent = useRef(false);
  const timeoutCheckRunning = useRef(false);
  const lastAppState = useRef(AppState.currentState);
  const starting = useRef(false);
  const submitting = useRef(false);

  const fail = useCallback((cause: unknown) => {
    setError(cause instanceof Error ? cause.message : 'Une erreur est survenue.');
    setPhase('error');
  }, []);

  const start = useCallback(async () => {
    if (starting.current) return;
    starting.current = true;
    setPhase('loading'); setError(undefined); setScore(0); setFeedback(undefined); setSelectedOption(undefined); setResult(undefined);
    setFairPlayCount(0); setQuestion(undefined); timeoutSent.current = false; timeoutCheckRunning.current = false;
    try {
      const data = existingSessionId
        ? { quiz_session_id: existingSessionId, question_count: 10, current_question: await backend.getCurrentQuestion(existingSessionId, 1) }
        : await backend.start(difficulty);
      setSessionId(data.quiz_session_id); setQuestionCount(data.current_question.question_count??data.question_count); setQuestion(data.current_question);
      setSecondsLeft(data.current_question.server_time_remaining); timeoutSent.current = false; setPhase('question');
    } catch (cause) { fail(cause); }
    finally { starting.current = false; }
  }, [backend, difficulty, existingSessionId, fail]);

  const choose = useCallback(async (option: Option) => {
    if (!sessionId || !question || phase !== 'question' || secondsLeft <= 0 || submitting.current) return;
    submitting.current = true;
    setSelectedOption(option);
    setPhase('submitting');
    try {
      const data = await backend.submitAnswer(sessionId, question.question_id, option, secondsLeft);
      setFeedback(data); setScore(value => value + data.total_points); setPhase('feedback');
    } catch (cause) { fail(cause); }
    finally { submitting.current = false; }
  }, [backend, fail, phase, question, secondsLeft, sessionId]);

  const finish = useCallback(async () => {
    if (!sessionId) return;
    setPhase('loading');
    try { setResult(await backend.finish(sessionId)); setPhase('finished'); } catch (cause) { fail(cause); }
  }, [backend, fail, sessionId]);

  const next = useCallback(async () => {
    if (!sessionId || !question) return;
    if (question.question_order >= questionCount) return finish();
    setPhase('advancing');
    try {
      const nextQuestion = await backend.getCurrentQuestion(sessionId, question.question_order + 1);
      setQuestion(nextQuestion); setFeedback(undefined); setSelectedOption(undefined);
      setSecondsLeft(nextQuestion.server_time_remaining); timeoutSent.current = false; setPhase('question');
    } catch (cause) { fail(cause); }
  }, [backend, fail, finish, question, questionCount, sessionId]);

  useEffect(() => {
    if (phase !== 'question' || !question || backend.untimed) return;
    const deadline = Date.now() + question.server_time_remaining * 1000;
    const timer = setInterval(() => setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 200);
    return () => clearInterval(timer);
  }, [phase, question, backend]);

  useEffect(() => {
    if (backend.untimed || phase !== 'question' || secondsLeft !== 0 || !sessionId || !question || timeoutSent.current) return;
    if (timeoutCheckRunning.current) return;
    timeoutCheckRunning.current = true;

    // The visual interval can drift or pause in background. Ask the backend for
    // the current deadline before recording an official timeout.
    backend.getCurrentQuestion(sessionId, question.question_order)
      .then(current => {
        if (current.server_time_remaining > 0) {
          setQuestion(current);
          setSecondsLeft(current.server_time_remaining);
          return;
        }
        timeoutSent.current = true;
        setPhase('timeout');
        return backend.submitTimeout(sessionId, question.question_id)
          .then(data => { setFeedback(data); setPhase('timeout'); });
      })
      .catch(fail)
      .finally(() => { timeoutCheckRunning.current = false; });
  }, [backend, fail, phase, question, secondsLeft, sessionId]);

  useEffect(() => {
    if (backend.untimed || !sessionId || phase === 'finished' || phase === 'idle') return;
    let currentRequest = true;
    const subscription = AppState.addEventListener('change', state => {
      const previousState = lastAppState.current;
      const movedToBackground = previousState === 'active' && state === 'background';
      const lostFocus = previousState === 'active' && state === 'inactive';
      lastAppState.current = state;
      if (movedToBackground) {
        backend.recordFairPlayEvent(sessionId, 'app_backgrounded')
          .then(event => { setFairPlayCount(event.event_count); if (event.status === 'cancelled') fail(new Error(event.message)); })
          .catch(fail);
      }
      if (lostFocus) {
        // ponytail: log transient focus loss for calibration; only background is a strike.
        backend.recordFairPlayEvent(sessionId, 'focus_lost').catch(() => undefined);
      }
      if (state === 'active' && question && phase === 'question') {
        backend.getCurrentQuestion(sessionId, question.question_order)
          .then(current => {
            if (!currentRequest || submitting.current) return;
            setQuestion(current);
            setSecondsLeft(current.server_time_remaining);
          })
          .catch(error=>{ if (currentRequest && !submitting.current) fail(error); });
      }
    });
    return () => { currentRequest=false; subscription.remove(); };
  }, [backend, fail, phase, question, sessionId]);

  return { untimed: !!backend.untimed, phase, question, questionCount, secondsLeft, score, feedback, selectedOption, result, fairPlayCount, error, start, choose, next };
}
