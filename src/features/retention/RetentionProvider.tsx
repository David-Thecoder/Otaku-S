import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { recordRun, equipFrame, type FinishedRun, type Gains } from '../arcade/progress';
import { AppState, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {LocaleProvider} from '../../i18n/Locale';
import { colors } from '../../design/tokens';
import { MotionProvider } from '../../design/MotionContext';
import { useReducedMotion } from '../../design/useReducedMotion';
import { configureFeedback } from '../../lib/feedback';
import { RewardModal } from '../../components/RewardModal';
import { ToastHost, ToastItem, ToastTone } from '../../components/ToastHost';
import type { IconName } from '../../components/ui';
import type { Difficulty, QuizResult } from '../quiz/types';
import {
  applyGuessRound, applyQuizResult, claimDailyReward, claimQuest, createInitialState, getBadges, getDailyRewardInfo,
  getLevel, getLevelInfo, getRank, getStreakStatus, getTodayQuests, getWeekCalendar, hydrateState, recordCommunityMessage,
  recordReaction, renameProfile, setAvatar as applyAvatar, syncDailyState, updateSettings as applySettingsPatch,
} from './engine';
import type { DuelAvatarSpec } from '../duel/engine';
import type {
  BadgeView, Celebration, CompletionSummary, GuessRoundInput, GuessRoundSummary, Quest, RetentionSettings, RetentionState,
} from './engine';

export interface PlayerIdentity { id: string; name: string; isDemo: boolean; }

interface NotifyOptions { message?: string; tone?: ToastTone; icon?: IconName; duration?: number; }

interface RetentionContextValue {
  hydrated: boolean;
  player: PlayerIdentity;
  state: RetentionState;
  reduceMotion: boolean;
  levelInfo: ReturnType<typeof getLevelInfo>;
  rank: ReturnType<typeof getRank>;
  quests: Quest[];
  badges: BadgeView[];
  streakStatus: ReturnType<typeof getStreakStatus>;
  week: ReturnType<typeof getWeekCalendar>;
  dailyReward: ReturnType<typeof getDailyRewardInfo>;
  toasts: ToastItem[];
  celebrations: Celebration[];
  completeQuiz: (result: QuizResult, difficulty?: Difficulty, options?: { silent?: boolean }) => CompletionSummary;
  recordGuessRound: (input: GuessRoundInput) => GuessRoundSummary;
  sendCommunityMessage: () => void;
  toggleReaction: () => void;
  claimQuestById: (id: string) => boolean;
  claimDaily: () => boolean;
  updateSettings: (patch: Partial<RetentionSettings>) => void;
  rename: (name: string) => boolean;
  updateAvatar: (avatar: DuelAvatarSpec) => void;
  finishRun: (run: FinishedRun) => Gains;
  selectFrame: (id: string) => void;
  resetProgress: () => void;
  notify: (title: string, options?: NotifyOptions) => void;
  dismissToast: (id: string) => void;
  dismissCelebration: () => void;
}

const RetentionContext = createContext<RetentionContextValue | null>(null);
const STORAGE_PREFIX = 'jsq:retention:v3:';

function newlyCompleted(before: RetentionState, after: RetentionState, now: Date): Quest[] {
  const previous = new Map(getTodayQuests(before, now).map(q => [q.id, q]));
  return getTodayQuests(after, now).filter(q => {
    const old = previous.get(q.id);
    return !q.claimed && q.progress >= q.target && (!old || old.progress < old.target);
  });
}

export function RetentionProvider({ player, children }: { player: PlayerIdentity; children: React.ReactNode }) {
  const storageKey = `${STORAGE_PREFIX}${player.id}`;
  const [state, setState] = useState<RetentionState>(() => createInitialState(new Date(), player.name));
  const stateRef = useRef(state);
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);
  const toastTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const toastSeq = useRef(0);
  const systemReduced = useReducedMotion();

  const applyState = useCallback((next: RetentionState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey)
      .then(raw => {
        let parsed: unknown = null;
        try { parsed = raw ? JSON.parse(raw) : null; } catch { parsed = null; }
        const next = hydrateState(parsed, new Date(), player.name);
        if (!active) return;
        stateRef.current = next;
        setState(next);
        setHydrated(true);
      })
      .catch(() => { if (active) setHydrated(true); });
    return () => { active = false; };
  }, [player.name, storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    void AsyncStorage.setItem(storageKey, JSON.stringify(state)).catch(() => undefined);
  }, [hydrated, state, storageKey]);

  useEffect(() => {
    configureFeedback({ sound: state.settings.sound, haptics: state.settings.haptics });
  }, [state.settings.haptics, state.settings.sound]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => {
      if (next !== 'active') return;
      const synced = syncDailyState(stateRef.current, new Date());
      if (synced !== stateRef.current) applyState(synced);
    });
    return () => subscription.remove();
  }, [applyState]);

  useEffect(() => () => {
    Object.values(toastTimers.current).forEach(clearTimeout);
    toastTimers.current = {};
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(toast => toast.id !== id));
    const timer = toastTimers.current[id];
    if (timer) { clearTimeout(timer); delete toastTimers.current[id]; }
  }, []);

  const notify = useCallback((title: string, options: NotifyOptions = {}) => {
    toastSeq.current += 1;
    const id = `toast-${toastSeq.current}`;
    const toast: ToastItem = { id, title, message: options.message, tone: options.tone ?? 'info', icon: options.icon };
    setToasts(prev => [...prev.slice(-2), toast]);
    toastTimers.current[id] = setTimeout(() => dismissToast(id), options.duration ?? 2900);
  }, [dismissToast]);

  const pushCelebrations = useCallback((items: Celebration[]) => {
    if (items.length === 0) return;
    setCelebrations(prev => [...prev, ...items]);
  }, []);

  const announceQuests = useCallback((quests: Quest[]) => {
    for (const quest of quests) {
      notify('Objectif prêt à récupérer', { message: quest.title, tone: 'reward', icon: 'checkmark-done' });
    }
  }, [notify]);

  const dismissCelebration = useCallback(() => {
    setCelebrations(prev => prev.slice(1));
  }, []);

  const completeQuiz = useCallback((result: QuizResult, difficulty: Difficulty = 'medium', options: { silent?: boolean } = {}): CompletionSummary => {
    const score = result.score;
    const sessionId = score.quiz_session_id
      ?? `quiz-${score.total_points}-${score.correct_answers}-${score.wrong_answers}-${score.best_streak}-${score.fair_play_status}`;
    const progression = result.progression;
    const serverXpBefore = progression ? Math.max(0, progression.xp - progression.xp_gained) : undefined;
    const summary = applyQuizResult(stateRef.current, {
      sessionId,
      totalPoints: score.total_points,
      correctAnswers: score.correct_answers,
      wrongAnswers: score.wrong_answers,
      bestStreak: score.best_streak,
      accuracyRate: score.accuracy_rate,
      fairPlayStatus: score.fair_play_status,
      isOfficial: score.is_official,
      difficulty,
      serverXpBefore,
      serverXpGain: progression?.xp_gained,
    }, new Date());
    if (summary.alreadyProcessed) return summary;
    applyState(summary.state);
    // The duel ceremony renders its own rewards, badges and level-up card: silent mode skips the
    // generic RewardModal/toasts so two celebrations never stack on top of each other.
    if (options.silent) return summary;
    pushCelebrations(summary.celebrations);
    if (summary.fairPlayBlocked) {
      notify('Score non officiel', { message: 'Fair Play : cette manche ne fait pas progresser ta série.', tone: 'warn', icon: 'shield-half' });
    } else {
      announceQuests(summary.completedQuests);
    }
    return summary;
  }, [announceQuests, applyState, notify, pushCelebrations]);

  const recordGuessRound = useCallback((input: GuessRoundInput): GuessRoundSummary => {
    const now = new Date();
    const before = stateRef.current;
    const summary = applyGuessRound(before, input, now);
    applyState(summary.state);
    pushCelebrations(summary.celebrations);
    announceQuests(newlyCompleted(before, summary.state, now));
    return summary;
  }, [announceQuests, applyState, pushCelebrations]);

  const sendCommunityMessage = useCallback(() => {
    const now = new Date();
    const before = stateRef.current;
    const result = recordCommunityMessage(before, now);
    applyState(result.state);
    pushCelebrations(result.celebrations);
    announceQuests(newlyCompleted(before, result.state, now));
  }, [announceQuests, applyState, pushCelebrations]);

  const toggleReaction = useCallback(() => {
    const result = recordReaction(stateRef.current, new Date());
    applyState(result.state);
    pushCelebrations(result.celebrations);
  }, [applyState, pushCelebrations]);

  const claimQuestById = useCallback((id: string): boolean => {
    const result = claimQuest(stateRef.current, id, new Date());
    if (!result.reward) return false;
    applyState(result.state);
    pushCelebrations(result.celebrations);
    return true;
  }, [applyState, pushCelebrations]);

  const claimDaily = useCallback((): boolean => {
    const result = claimDailyReward(stateRef.current, new Date());
    if (!result.reward) return false;
    applyState(result.state);
    pushCelebrations(result.celebrations);
    return true;
  }, [applyState, pushCelebrations]);

  const updateSettings = useCallback((patch: Partial<RetentionSettings>) => {
    applyState(applySettingsPatch(stateRef.current, patch));
  }, [applyState]);

  const rename = useCallback((name: string): boolean => {
    const next = renameProfile(stateRef.current, name);
    if (next === stateRef.current) return false;
    applyState(next);
    return true;
  }, [applyState]);

  const updateAvatar = useCallback((avatar: DuelAvatarSpec) => {
    const next = applyAvatar(stateRef.current, avatar);
    if (next !== stateRef.current) applyState(next);
  }, [applyState]);

  const finishRun = useCallback((run: FinishedRun) => {
    const next = recordRun(stateRef.current, run, new Date());
    applyState(next.state);
    return next.gains;
  }, [applyState]);

  const selectFrame = useCallback((id: string) => {
    applyState(equipFrame(stateRef.current, id));
  }, [applyState]);

  useEffect(() => {
    const timer = setInterval(() => {
      const next = syncDailyState(stateRef.current, new Date());
      if (next !== stateRef.current) applyState(next);
    }, 1000);
    return () => clearInterval(timer);
  }, [applyState]);

  const resetProgress = useCallback(() => {
    applyState(createInitialState(new Date(), player.name));
    setCelebrations([]);
    setToasts([]);
    notify('Progression réinitialisée', { message: 'Nouveau départ, nouvelle légende.', tone: 'info', icon: 'refresh' });
  }, [applyState, notify, player.name]);

  const reduceMotion = systemReduced || state.settings.reduceMotion;
  const levelInfo = useMemo(() => getLevelInfo(state.xp), [state.xp]);
  const rank = useMemo(() => getRank(levelInfo.level), [levelInfo.level]);
  const badges = useMemo(() => getBadges(state), [state]);
  const quests = getTodayQuests(state, new Date());
  const streakStatus = getStreakStatus(state, new Date());
  const week = getWeekCalendar(state, new Date());
  const dailyReward = getDailyRewardInfo(state, new Date());

  const value = useMemo<RetentionContextValue>(() => ({
    hydrated, player, state, reduceMotion, levelInfo, rank, quests, badges, streakStatus, week, dailyReward,
    toasts, celebrations,
    finishRun, selectFrame, completeQuiz, recordGuessRound, sendCommunityMessage, toggleReaction, claimQuestById, claimDaily,
    updateSettings, rename, updateAvatar, resetProgress, notify, dismissToast, dismissCelebration,
  }), [
    badges, celebrations, claimDaily, claimQuestById, completeQuiz, dailyReward, dismissCelebration, dismissToast, hydrated,
    finishRun, selectFrame, levelInfo, notify, player, quests, rank, recordGuessRound, reduceMotion, rename, resetProgress, sendCommunityMessage,
    state, streakStatus, toasts, toggleReaction, updateSettings, updateAvatar, week,
  ]);

  return (
    <RetentionContext.Provider value={value}>
      <LocaleProvider language={state.settings.language} setLanguage={language=>updateSettings({language})}>
      <MotionProvider reduced={reduceMotion}>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          {hydrated ? children : <View style={{ flex: 1, backgroundColor: colors.bg }} />}
          <ToastHost toasts={toasts} onDismiss={dismissToast} />
          <RewardModal celebration={celebrations[0]} onClose={dismissCelebration} />
        </View>
      </MotionProvider>
      </LocaleProvider>
    </RetentionContext.Provider>
  );
}

export function useRetention() {
  const context = useContext(RetentionContext);
  if (!context) throw new Error('useRetention doit être utilisé dans RetentionProvider.');
  return context;
}

export type { RetentionContextValue };
