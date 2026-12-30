import type { History, Run } from './decks';
import type { QuizResult } from '../quiz/types';
import type { RetentionState } from '../retention/engine';
import { eventGoal, eventReward, festivalAt } from './decks';
import { applyQuizResult, getLevel, dayKey, syncDailyState, touchStreak } from '../retention/engine';

export interface Journal {
  history: History;
  rounds: number;
  paid: string[];
  paidOn: string;
  festival?: { id: string; best: number };
  daily?: { day: string; best: number };
  frames: string[];
  frame: string;
}
export const frames = [
  { id:'sun', name:'Soleil', color:'#ffda38', price:0 },
  { id:'ice', name:'Givre', color:'#53edff', price:15 },
  { id:'berry', name:'Sakura', color:'#ff6ea8', price:30 },
  { id:'nebula', name:'Nébuleuse', color:'#b297ff', price:60 },
];
export function journalFor(state: RetentionState): Journal {
  const stored = state.journal;
  const owned = frames.filter(f => !f.price || (Array.isArray(stored?.frames) && stored.frames.includes(f.id)));
  return {
    history: stored?.history && typeof stored.history === 'object' ? stored.history : {},
    rounds: Number.isSafeInteger(stored?.rounds) ? stored!.rounds : 0,
    paid: Array.isArray(stored?.paid) ? stored.paid : [],
    paidOn: stored?.paidOn ?? '',
    festival: stored?.festival,
    daily: stored?.daily,
    frames: owned.map(f => f.id),
    frame: owned.find(f => f.id === stored?.frame)?.id ?? 'sun',
  };
}

export function equipFrame(state: RetentionState, id: string) {
  const frame = frames.find(f => f.id === id);
  const journal = journalFor(state);
  if (!frame || journal.frame === id) return state;
  const owned = journal.frames.includes(id);
  if (!owned && state.gems < frame.price) return state;
  journal.frame = id;
  if (!owned) journal.frames.push(id);
  return { ...state, journal, gems: state.gems - (owned ? 0 : frame.price) };
}

export type Attempt = { id: string; correct: boolean };
export type FinishedRun = { run: Run; answers: Attempt[]; result: QuizResult };
export type Gains = { xp: number; gems: number; badges: string[]; trophy: boolean; levelUp: boolean };

export function recordRun(state: RetentionState, {run,answers,result}: FinishedRun, now: Date) {
  const { score } = result;
  const id = score.quiz_session_id;
  const unchanged = {state, gains: {xp:0, gems:0, badges:[] as string[], trophy:false, levelUp:false}};
  if (run.kind === 'couch' || !id || state.processedSessions[id] ||
    !answers.length || answers.length !== score.correct_answers + score.wrong_answers ||
    answers.filter(a=>a.correct).length !== score.correct_answers ||
    new Set(answers.map(a=>a.id)).size !== answers.length || score.fair_play_status !== 'valid') return unchanged;
  const today = dayKey(now);
  const journal = journalFor(state);
  const history = { ...journal.history };
  for (const a of answers) {
    history[a.id] = {last:now.getTime(), hits:(history[a.id]?.hits ?? 0) + Number(a.correct), missed:!a.correct};
  }
  journal.rounds++;
  journal.history = history;
  let next = syncDailyState(state, now);
  let badges: string[] = [];
  let trophy = false;
  // A replay is a chance to improve the daily record, never a second payout for the same deck.
  if (run.kind === 'daily' && journal.daily?.day === today) {
    journal.daily = {day:today,best:Math.max(journal.daily.best,score.correct_answers)};
    return {state:{...next,journal},gains:unchanged.gains};
  }
  if (run.kind === 'daily' || run.kind === 'solo') {
    const summary = applyQuizResult(next, {
      sessionId:id, totalPoints:score.total_points, correctAnswers:score.correct_answers,
      wrongAnswers:score.wrong_answers, bestStreak:score.best_streak,
      accuracyRate:score.accuracy_rate, fairPlayStatus:score.fair_play_status,
      isOfficial:score.is_official, difficulty:run.kind === 'daily' ? 'medium' : run.level,
    }, now);
    if (summary.fairPlayBlocked) return unchanged;
    next = summary.state;
    badges = summary.newBadges.map(b => b.name);
    if (run.kind === 'daily') {
      journal.daily = {day:today,best:score.correct_answers};
    }
  } else {
    // Short sets earn XP once per correct card per day. They never enter ranked statistics.
    const paid = new Set(journal.paidOn === today ? journal.paid : []);
    const before = paid.size;
    answers.filter(a=>a.correct).forEach(a=>paid.add(a.id));
    journal.paid = Array.from(paid);
    journal.paidOn = today;
    next = touchStreak(next, now).state;
    next.xp += (paid.size - before) * 10;
    next.processedSessions = Object.fromEntries([...Object.entries(next.processedSessions),[id,now.toISOString()]].slice(-80));
    if (run.kind === 'event' && festivalAt(now).id === run.event.id && answers.length === 7) {
      const previous = journal.festival?.id === run.event.id ? journal.festival.best : 0;
      trophy = previous < eventGoal && score.correct_answers >= eventGoal;
      if (trophy) next.gems += eventReward;
      journal.festival = {id:run.event.id, best:Math.max(previous,score.correct_answers)};
    }
  }
  return {state:{...next,journal}, gains:{
    xp:next.xp-state.xp, gems:next.gems-state.gems, badges,trophy,
    levelUp:getLevel(next.xp)>getLevel(state.xp),
  }};
}
