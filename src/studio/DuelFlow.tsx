import {useLocale} from '../i18n/Locale';
import {difficultyIds,difficulties} from '../features/quiz/difficulty';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  applyDuelToLadder, avatarSpecFor, createLadder, liveDuelHud, makeEntrant, rivalEntrant, rosterForSeed,
  simulateRivalRounds, summarizeDuel, tierProgress,
  type DuelEntrant, type DuelLadder, type DuelRound, type LadderUpdate,
} from '../features/duel/engine';
import { loadDuelLadder, saveDuelLadder } from '../features/duel/ladderStore';
import { demoQuizBackend } from '../features/demo/demoQuizBackend';
import { DEMO_QUESTION_COUNT, DEMO_TIME_PER_QUESTION } from '../features/demo/demoRules';
import { difficultyLabel } from '../features/quiz/presentation';
import { useQuizFlowController } from '../features/quiz/useQuizFlowController';
import type { AnswerFeedback, Difficulty } from '../features/quiz/types';
import { getLevelInfo, getRank } from '../features/retention/engine';
import { useRetention } from '../features/retention/RetentionProvider';
import { feedbackLevelUp, feedbackReward, feedbackTap, playSfx } from '../lib/feedback';
import { DuelAvatar } from './DuelAvatar';
import { Play, type PlayDuelHud } from './Play';
import { VictoryCeremony, type CeremonyData } from './VictoryCeremony';
import './duel.css';

interface Props {
  onExit: () => void;
  onHome: () => void;
  onOpenLeaderboard?: () => void;
}

type DuelPhase = 'matchmaking' | 'vs' | 'quiz' | 'ceremony';

const newSeed = () => Math.floor(Math.random() * 0x7fffffff) + 1;
const LEVELS = difficultyIds.map(id=>({id,points:String(difficulties[id].points)}));

/**
 * "Duel en ligne" — a 4-player match (you + 3 simulated rivals) in Mode Découverte.
 * Matchmaking → VS splash → official demo quiz (server-style scoring, 30 s questions) →
 * Smash-style VictoryCeremony. Everything simulated (rivals, their scores, the local
 * Ligue des étoiles) stays labelled as local simulation and never touches official ranking.
 */
export function DuelFlow({ onExit, onHome, onOpenLeaderboard }: Props) {
  const {t}=useLocale();

  const { player, state, reduceMotion, completeQuiz, rank, levelInfo } = useRetention();
  const [rosterSeed] = useState(() => newSeed());
  const roster = useMemo(() => rosterForSeed(rosterSeed, 3), [rosterSeed]);
  const [matchSeed, setMatchSeed] = useState(() => newSeed());
  const [matchSeq, setMatchSeq] = useState(1);
  const matchId = `duel:${rosterSeed}:${matchSeq}:${matchSeed}`;
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [phase, setPhase] = useState<DuelPhase>('matchmaking');
  const [locked, setLocked] = useState<{ seed: number; difficulty: Difficulty; rivals: DuelEntrant[] } | null>(null);
  const [rounds, setRounds] = useState<DuelRound[]>([]);
  const roundsRef = useRef<DuelRound[]>([]);
  const [ceremony, setCeremony] = useState<CeremonyData | null>(null);
  const [ladder, setLadder] = useState<DuelLadder>(() => createLadder());
  const ladderRef = useRef(ladder);
  const settledRef = useRef(false);
  const quiz = useQuizFlowController(difficulty, undefined, { backend: demoQuizBackend });

  // Local "Ligue des étoiles" ladder, stored apart from the XP/streak profile.
  useEffect(() => {
    let active = true;
    void loadDuelLadder(player.id).then(next => {
      if (!active) return;
      ladderRef.current = next;
      setLadder(next);
    });
    return () => { active = false; };
  }, [player.id]);

  // Matchmaking is a short staged search; reduced motion skips straight to the VS screen.
  useEffect(() => {
    if (phase !== 'matchmaking') return undefined;
    if (reduceMotion) { setPhase('vs'); return undefined; }
    const timer = window.setTimeout(() => { playSfx('whoosh'); setPhase('vs'); }, 2600);
    return () => window.clearTimeout(timer);
  }, [phase, reduceMotion]);

  const handleAnswered = useCallback((order: number, feedback: AnswerFeedback) => {
    if (roundsRef.current.some(round => round.order === order)) return;
    const round: DuelRound = {
      order,
      correct: feedback.is_correct,
      remainingSeconds: feedback.is_correct ? feedback.speed_bonus : 0,
      basePoints: feedback.base_points,
      speedBonus: feedback.speed_bonus,
      streakBonus: feedback.streak_bonus,
      totalPoints: feedback.total_points,
    };
    roundsRef.current = [...roundsRef.current, round];
    setRounds(roundsRef.current);
  }, []);

  const throughOrder = useMemo(() => rounds.reduce((max, round) => Math.max(max, round.order), 0), [rounds]);

  const liveRows = useMemo(() => {
    if (!locked) return [];
    return liveDuelHud(locked.rivals, rounds, { name: state.profile.name, accent: '#ffda38', avatar: state.avatar }, throughOrder);
  }, [locked, rounds, state.profile.name, state.avatar, throughOrder]);

  const beginFight = useCallback(() => {
    const rivals = roster.map(rival => rivalEntrant(rival, simulateRivalRounds(rival, {
      seed: matchSeed, difficulty, questionCount: DEMO_QUESTION_COUNT, timePerQuestion: DEMO_TIME_PER_QUESTION,
    })));
    feedbackTap();
    roundsRef.current = [];
    setRounds([]);
    setCeremony(null);
    settledRef.current = false;
    setLocked({ seed: matchSeed, difficulty, rivals });
    setPhase('quiz');
    void quiz.start();
  }, [difficulty, matchSeed, quiz, roster]);

  const rematch = useCallback(() => {
    playSfx('whoosh');
    roundsRef.current = [];
    setRounds([]);
    setCeremony(null);
    setLocked(null);
    settledRef.current = false;
    setMatchSeq(value => value + 1);
    setMatchSeed(newSeed());
    setPhase('vs');
  }, []);

  // Settle the match exactly once: retention XP/streak (silent so the ceremony owns the show),
  // local ladder update, ranking simulation and highlight copy.
  useEffect(() => {
    if (phase !== 'quiz' || quiz.phase !== 'finished' || !quiz.result || !locked || settledRef.current) return;
    settledRef.current = true;
    const result = quiz.result;
    const count = Math.max(quiz.questionCount || DEMO_QUESTION_COUNT, 1);
    const byOrder = new Map(roundsRef.current.map(round => [round.order, round]));
    const myRounds: DuelRound[] = Array.from({ length: count }, (_, index) => {
      const order = index + 1;
      return byOrder.get(order) ?? { order, correct: false, remainingSeconds: 0, basePoints: 0, speedBonus: 0, streakBonus: 0, totalPoints: 0 };
    });
    // completeQuiz is idempotent per quiz session id; silent mode skips the generic RewardModal/toasts.
    const completion = completeQuiz(result, locked.difficulty, { silent: true });
    const afterLevel = getLevelInfo(completion.state.xp);
    const afterRank = getRank(afterLevel.level);
    const meEntrant = makeEntrant({
      id: 'me', name: completion.state.profile.name, isMe: true, level: afterLevel.level, title: afterRank.title,
      accent: '#ffda38', avatar: completion.state.avatar,
    }, myRounds);
    const { summary, standings } = summarizeDuel({ matchId, seed: locked.seed, difficulty: locked.difficulty, entrants: [meEntrant, ...locked.rivals] });
    let ladderUpdate: LadderUpdate | null = null;
    if (!completion.fairPlayBlocked) {
      ladderUpdate = applyDuelToLadder(ladderRef.current, summary.outcome, summary.rank);
      ladderRef.current = ladderUpdate.after;
      setLadder(ladderUpdate.after);
      void saveDuelLadder(player.id, ladderUpdate.after);
    }
    setCeremony({ summary, standings, completion, ladder: ladderUpdate });
    setPhase('ceremony');
    if (summary.outcome === 'defeat') feedbackTap();
    else if (completion.levelAfter > completion.levelBefore) feedbackLevelUp();
    else feedbackReward();
  }, [completeQuiz, locked, matchId, phase, player.id, quiz.phase, quiz.questionCount, quiz.result]);

  const hud: PlayDuelHud | undefined = useMemo(() => ({
    rows: liveRows, throughOrder, questionCount: quiz.questionCount || DEMO_QUESTION_COUNT, difficultyLabel: difficultyLabel(difficulty),
  }), [liveRows, throughOrder, quiz.questionCount, difficulty]);

  const tier = tierProgress(ladder.points).tier;

  if (phase === 'ceremony' && ceremony) {
    return (
      <div className="jsq-duel jsq-duel--ceremony">
        <VictoryCeremony
          summary={ceremony.summary}
          standings={ceremony.standings}
          completion={ceremony.completion}
          ladder={ceremony.ladder}
          avatar={state.avatar}
          reduceMotion={reduceMotion}
          onRematch={rematch}
          onHome={onHome}
          onLeaderboard={onOpenLeaderboard}
        />
      </div>
    );
  }

  if (phase === 'quiz') {
    if (quiz.phase === 'error') {
      return (
        <div className="jsq-duel">
          <div className="jsq-duel-state" role="alert">
            <Ionicons name="cloud-offline-outline" size={40} color="#ff8c8c" />
            <h1>{t("Le duel a été interrompu")}</h1>
            <p>{quiz.error ?? 'Impossible de charger la manche. Vérifie ta connexion puis réessaie.'}</p>
            <div className="jsq-duel-state-actions">
              <button type="button" className="jsq-duelbtn jsq-duelbtn--go" onClick={() => void quiz.start()}><Ionicons name="refresh" size={19} color="#1b1233" />{t("Réessayer")}</button>
              <button type="button" className="jsq-duelbtn jsq-duelbtn--ghost" onClick={onHome}>{t("Retour à l’accueil")}</button>
            </div>
          </div>
        </div>
      );
    }
    if (!quiz.question) {
      return (
        <div className="jsq-duel">
          <div className="jsq-duel-state" role="status" aria-live="polite">
            <span className="jsq-duel-spinner" aria-hidden="true" />
            <h1>{t("Préparation de l’arène…")}</h1>
            <p>{t("Les trois rivaux entrent en scène.")}</p>
          </div>
        </div>
      );
    }
    return (
      <div className="jsq-duel jsq-duel--quiz">
        <Play quiz={quiz} daily={false} onExit={onExit} onAnswered={handleAnswered} duel={hud} />
      </div>
    );
  }

  if (phase === 'matchmaking') {
    return (
      <div className="jsq-duel jsq-duel--matchmaking">
        <div className="jsq-duelbar">
          <button type="button" className="square" onClick={onExit} aria-label={t("Annuler la recherche et revenir à l’accueil")}><Ionicons name="close" size={24} color="#c9cdf0" /></button>
          <b>{t("DUEL EN LIGNE")}</b>
          <span className="jsq-dueltag"><Ionicons name="cloud-offline-outline" size={13} color="#c8ccff" />{t("Simulation locale")}</span>
        </div>
        <div className="jsq-duelmm">
          <div className="jsq-duelmm-radar" aria-hidden="true"><i /><i /><i /></div>
          <small>{t("Appariement en cours")}</small>
          <h1>{t("Recherche d’un ")}<em>{t("duel")}</em>…</h1>
          <p>{t("On te cherche trois adversaires à ton niveau.")}</p>
          <ul className="jsq-duelmm-slots" aria-label={t("Participants au duel")}>
            <li className="is-me" style={{ '--i': 0 } as React.CSSProperties}>
              <span className="jsq-duelmm-ph"><DuelAvatar spec={state.avatar} size={56} pose="happy" decorative /></span>
              <strong>{state.profile.name}</strong><small>{t("Toi")}</small>
            </li>
            {roster.map((rival, index) => (
              <li key={rival.id} style={{ '--i': index + 1, '--acc': rival.accent } as React.CSSProperties}>
                <span className="jsq-duelmm-ph"><DuelAvatar spec={avatarSpecFor(rival.avatarSeed)} size={56} pose="idle" decorative /></span>
                <strong>{rival.name}</strong><small>{t(rival.title)}</small>
              </li>
            ))}
          </ul>
          <p className="jsq-duelmm-note"><Ionicons name="information-circle-outline" size={15} color="#b9bedb" />{t("Rivaux et scores simulés sur ton appareil. Aucun classement officiel n’est modifié.")}</p>
          <button type="button" className="jsq-duelbtn jsq-duelbtn--ghost" onClick={() => { playSfx('whoosh'); setPhase('vs'); }}>{t("Passer l’attente")}<Ionicons name="arrow-forward" size={16} color="#ffffff" /></button>
        </div>
      </div>
    );
  }

  return (
    <div className="jsq-duel jsq-duel--vs">
      <div className="jsq-duelbar">
        <button type="button" className="square" onClick={onExit} aria-label={t("Quitter le duel et revenir à l’accueil")}><Ionicons name="arrow-back" size={22} color="#e7e9ff" /></button>
        <b>{t("DUEL EN LIGNE")}</b>
        <span className="jsq-dueltag jsq-dueltag--warn"><Ionicons name="cloud-offline-outline" size={13} color="#ffd98a" />{t("Simulation locale · rivaux simulés")}</span>
      </div>
      <div className="jsq-duelvs">
        <header className="jsq-duelvs-head">
          <small><Ionicons name="flash" size={14} color="#ffda38" />{t("Salle d’attente · 4 joueurs · 10 questions")}</small>
          <h1>{t("PRÊT POUR LE ")}<em>{t("DUEL")}</em> ?</h1>
          <p>{t("Toi contre trois rivaux. Chaque bonne réponse rapporte des points : la rapidité et les séries font la différence. Ton avatar entre en scène à la fin.")}</p>
        </header>

        <div className="jsq-duelvs-arena">
          <article className="jsq-duelcard jsq-duelcard--me" style={{ '--acc': '#ffda38' } as React.CSSProperties}>
            <span className="jsq-duelcard-badge">{t("Toi · Niv. ")}{levelInfo.level}</span>
            <div className="jsq-duelcard-ava"><DuelAvatar spec={state.avatar} size={128} pose="happy" label={t(`Avatar de ${state.profile.name}`)} /></div>
            <strong>{state.profile.name}</strong>
            <small>{t(rank.title)}</small>
            <em>{t("Ton avatar actuel")}</em>
          </article>
          <div className="jsq-duelvs-x" aria-hidden="true"><b>{t("VS")}</b></div>
          <div className="jsq-duelvs-rivals">
            {roster.map(rival => (
              <article key={rival.id} className="jsq-duelcard" style={{ '--acc': rival.accent } as React.CSSProperties}>
                <span className="jsq-duelcard-badge">{t("Niv. ")}{rival.level}</span>
                <div className="jsq-duelcard-ava"><DuelAvatar spec={avatarSpecFor(rival.avatarSeed)} size={96} pose="idle" label={t(`Avatar de ${rival.name}, ${rival.title}`)} /></div>
                <strong>{rival.name}</strong>
                <small>{t(rival.title)}</small>
                <em>{t(rival.tagline)}</em>
                <div className="jsq-duelcard-bars" role="img" aria-label={t(`Profil de ${rival.name} : précision ${Math.round(rival.accuracy * 100)} %, vitesse ${Math.round(rival.speed * 100)} %`)}>
                  <span><i>{t("Précision")}</i><b><u style={{ width: `${Math.round(rival.accuracy * 100)}%` }} /></b></span>
                  <span><i>{t("Vitesse")}</i><b><u style={{ width: `${Math.round(rival.speed * 100)}%` }} /></b></span>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="jsq-duelvs-controls">
          <div className="jsq-duelvs-diff" role="group" aria-label={t("Niveau des questions")}>
            <small>{t("Niveau des questions")}</small>
            <div>
              {LEVELS.map(level => (
                <button
                  key={level.id}
                  type="button"
                  aria-pressed={difficulty === level.id}
                  className={difficulty === level.id ? 'is-on' : ''}
                  onClick={() => { feedbackTap(); setDifficulty(level.id); }}
                >
                  {t(difficultyLabel(level.id))}<i>{level.points} {t("pts")}</i>
                </button>
              ))}
            </div>
          </div>
          <div className="jsq-duelvs-cta">
            <button type="button" className="jsq-duelbtn jsq-duelbtn--go" onClick={beginFight} aria-label={t("Lancer le duel")}>
              <Ionicons name="play" size={22} color="#1b1233" />{t("Lancer le duel")}<Ionicons name="arrow-forward" size={20} color="#1b1233" />
            </button>
            <small><Ionicons name="timer-outline" size={14} color="#b9bedb" />{t("10 questions · 30 s · bonus de rapidité et de série (3 et 5 d’affilée)")}</small>
          </div>
        </div>

        <p className="jsq-duelvs-note">
          <Ionicons name="shield-checkmark-outline" size={15} color="#9aa1c8" />
          {t("Mode Découverte : rivaux, scores et Ligue des étoiles (")}{tier.name}{t(ladder.points > 0 ? ` · ${ladder.points} pts` : '')}{t(") sont simulés localement. Ton XP et ta série progressent à la fin du duel.")}</p>
      </div>
    </div>
  );
}
