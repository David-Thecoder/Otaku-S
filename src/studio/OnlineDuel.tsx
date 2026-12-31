import {useLocale} from '../i18n/Locale';
import {quizSubjects,type QuizSubject} from '../features/quiz/subjects';
import {difficultyIds,difficulties} from '../features/quiz/difficulty';
import {inviteCode,inviteURL,clearInvite} from '../features/rooms/invite';
import {shareText} from '../lib/share';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  avatarSpecFor, ceremonyFromRoomResults,
  type DuelAvatarSpec, type OnlineCeremonyData, type OnlineCeremonyProgress,
} from '../features/duel/engine';
import {
  createRoom, getRoom, getRoomResults, joinRoom, leaveRoom, normalizeRoomCode, rematchRoom, saveMyAvatar, setRoomReady, startRoomQuiz,
} from '../features/rooms/roomApi';
import type { PrivateRoom, RoomResults } from '../features/rooms/types';
import { liveQuizBackend } from '../features/quiz/backends';
import { useQuizFlowController } from '../features/quiz/useQuizFlowController';
import { difficultyLabel } from '../features/quiz/presentation';
import type { Difficulty, QuizResult } from '../features/quiz/types';
import { useRetention } from '../features/retention/RetentionProvider';
import { feedbackLevelUp, feedbackReward, feedbackTap, playSfx } from '../lib/feedback';
import { DuelAvatar } from './DuelAvatar';
import { Play, type PlayDuelHud } from './Play';
import { VictoryCeremony } from './VictoryCeremony';
import './online.css';

interface Props {
  guest?: import('../features/rooms/guest').Guest;
  onExit: () => void;
  onHome?: () => void;
  onOpenLeaderboard?: () => void;
}

type OnlineStep = 'entry' | 'lobby' | 'quiz' | 'waiting' | 'ceremony';

const LEVELS = difficultyIds.map(id=>({id,points:String(difficulties[id].points)}));

const messageOf = (cause: unknown, fallback: string) => (cause instanceof Error && cause.message ? cause.message : fallback);

/**
 * Online arena for real private rooms (web Studio, live Supabase mode only).
 *
 * Create or join a room with a 6-character code → lobby with real players and their avatars → host starts
 * once everyone is ready → each player answers the 10 server-timed questions on their own session through
 * `liveQuizBackend` → finish-quiz-session stores the official score → `get-room-results` publishes the
 * standings once every joined player is done → VictoryCeremony renders those official results (mode "online").
 *
 * Nothing here computes or alters an official score, rank or avatar: the server does, and the local
 * "Ligue des étoiles" (Mode Découverte only) is never touched.
 */
export function OnlineDuel({ guest, onExit, onHome, onOpenLeaderboard }: Props) {
  const {t}=useLocale();

  const { player, state, reduceMotion, notify } = useRetention();
  const [step, setStep] = useState<OnlineStep>('entry');
  const [room, setRoom] = useState<PrivateRoom | null>(null);
  const [results, setResults] = useState<RoomResults | null>(null);
  const [ceremony, setCeremony] = useState<OnlineCeremonyData | null>(null);
  const [myFinish, setMyFinish] = useState<QuizResult | null>(null);
  const [quizSessionId, setQuizSessionId] = useState<string | null>(null);
  const [quizKey, setQuizKey] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [codeInput, setCodeInput] = useState(inviteCode);
  const [showInvite,setShowInvite]=useState(false);
  const [roomLook,setRoomLook]=useState<DuelAvatarSpec>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncIssue, setSyncIssue] = useState(false);
  const roomRef = useRef<PrivateRoom | null>(null);
  const settledRef = useRef(false);
  roomRef.current = room;
  const [subject,setSubject]=useState<QuizSubject>('all');
  const meId = guest?.id ?? player.id;
  const meName = guest?.name ?? state.profile.name;
  const avatar: DuelAvatarSpec = roomLook??state.avatar;

  // Push the current avatar as soon as the arena opens so the first lobby already shows the real look.
  useEffect(() => { void saveMyAvatar(avatar).catch(() => undefined); }, []);

  const clearRound = useCallback(() => {
    settledRef.current = false;
    setShowInvite(false);
    setResults(null);
    setCeremony(null);
    setMyFinish(null);
    setQuizSessionId(null);
    setError(null);
    setSyncIssue(false);
  }, []);

  // ---------- Entry: create / join ----------
  const handleCreate = useCallback(async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      await saveMyAvatar(avatar).catch(() => undefined);
      const { room: created } = await createRoom(difficulty,subject);
      clearInvite();
      feedbackTap();
      clearRound();
      setRoom(created);
      setStep('lobby');
    } catch (cause) { setError(messageOf(cause, 'Impossible de créer le salon.')); }
    finally { setBusy(false); }
  }, [avatar, busy, clearRound, difficulty, subject]);

  const handleJoin = useCallback(async () => {
    if (busy) return;
    const code = normalizeRoomCode(codeInput);
    if (code.length !== 6) { setError('Saisis le code à 6 caractères du salon.'); return; }
    setBusy(true); setError(null);
    try {
      await saveMyAvatar(avatar).catch(() => undefined);
      const { room: joined } = await joinRoom(code);
      clearInvite();
      feedbackTap();
      clearRound();
      setRoom(joined);
      setCodeInput('');
      setStep('lobby');
    } catch (cause) { setError(messageOf(cause, 'Impossible de rejoindre ce salon.')); }
    finally { setBusy(false); }
  }, [avatar, busy, clearRound, codeInput]);

  // ---------- Lobby: poll the room, toggle ready, host start ----------
  useEffect(() => {
    if (step !== 'lobby' || !room?.id || busy) return undefined;
    const roomId = room.id;
    let cancelled = false;
    let refreshing = false;
    const refresh = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const { room: next } = await getRoom(roomId);
        if (cancelled) return;
        setRoom(next);
        setSyncIssue(false);
      } catch {
        if (!cancelled) setSyncIssue(true);
      } finally { refreshing = false; }
    };
    const timer = window.setInterval(() => void refresh(), 1500);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [step, room?.id, busy]);

  // Non-host players enter the quiz as soon as the host's start shows up in the room payload.
  useEffect(() => {
    if (step !== 'lobby' || !room) return;
    if (room.status === 'active' && room.my_quiz_session_id && !quizSessionId) {
      setQuizSessionId(room.my_quiz_session_id);
      setQuizKey(key => key + 1);
      setStep('quiz');
      return;
    }
    // Returning to the lobby after the ceremony must not bounce back: `ceremony` keeps the result on screen.
    if (room.status === 'completed' && room.my_quiz_session_id && myFinish && !ceremony) setStep('waiting');
  }, [step, room, quizSessionId, myFinish, ceremony]);

  const handleToggleReady = useCallback(async () => {
    const current = roomRef.current;
    if (!current || busy) return;
    const self = current.participants.find(participant => participant.user_id === meId);
    setBusy(true); setError(null);
    try {
      const { room: next } = await setRoomReady(current.id, !self?.is_ready);
      setRoom(next);
      feedbackTap();
    } catch (cause) { setError(messageOf(cause, 'Impossible de changer ton état de préparation.')); }
    finally { setBusy(false); }
  }, [busy, meId]);

  const handleStart = useCallback(async () => {
    const current = roomRef.current;
    if (!current || busy) return;
    setBusy(true); setError(null);
    try {
      const { room: next } = await startRoomQuiz(current.id);
      feedbackTap();
      setRoom(next);
      if (next.my_quiz_session_id) {
        settledRef.current = false;
        setResults(null); setCeremony(null); setMyFinish(null);
        setQuizSessionId(next.my_quiz_session_id);
        setQuizKey(key => key + 1);
        setStep('quiz');
      }
    } catch (cause) { setError(messageOf(cause, 'Impossible de lancer le duel.')); }
    finally { setBusy(false); }
  }, [busy]);

  const handleCopyCode = useCallback(async () => {
    const code = roomRef.current?.code;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      notify('Code copié !', { message: `Partage ${code} avec tes amis pour qu’ils rejoignent le salon.`, tone: 'success', icon: 'copy' });
    } catch {
      notify('Copie impossible', { message: `Communique le code ${code} à tes amis.`, tone: 'info', icon: 'information-circle' });
    }
  }, [notify]);

  const handleLeave = useCallback(async (notice?: string) => {
    const id = roomRef.current?.id;
    if (id) { try { await leaveRoom(id); } catch { /* room might already be closed */ } }
    clearRound();
    setRoom(null);
    setStep('entry');
    if (notice) notify(notice, { message: 'Crée un nouveau salon ou rejoins-en un autre.', tone: 'info', icon: 'exit-outline' });
  }, [clearRound, notify]);

  // ---------- Quiz: one live session per player, server scoring and deadlines ----------
  const handleFinished = useCallback((result: QuizResult) => {
    setMyFinish(result);
    const attached = result.room ?? null;
    if (attached) setResults(attached);
    setStep('waiting');
  }, []);

  const handleForfeit = useCallback(() => { void handleLeave('Forfait enregistré'); }, [handleLeave]);

  // ---------- Waiting room: poll official results until every joined player is done ----------
  const settle = useCallback((next: RoomResults, finish: QuizResult | null) => {
    if (next.state !== 'completed' || settledRef.current) return;
    const progression = finish?.progression;
    const xp: OnlineCeremonyProgress | null = progression ? {
      xpGained: progression.xp_gained,
      levelBefore: progression.previous_level ?? progression.level,
      levelAfter: progression.level,
      streakCurrent: finish?.streak?.current ?? null,
      streakBest: finish?.streak?.best ?? null,
    } : null;
    try {
      const data = ceremonyFromRoomResults({ results: next, meId, xp });
      if (!data) return;
      settledRef.current = true;
      setResults(next);
      setCeremony(data);
      setStep('ceremony');
      if (data.summary.outcome === 'defeat') feedbackTap();
      else if (xp && xp.levelAfter > xp.levelBefore) feedbackLevelUp();
      else feedbackReward();
    } catch (cause) { setError(messageOf(cause, 'Résultats du salon illisibles.')); }
  }, [meId]);

  useEffect(() => {
    if (step !== 'waiting' || !room?.id) return undefined;
    const roomId = room.id;
    let cancelled = false;
    const tick = async () => {
      try {
        const { results: next } = await getRoomResults(roomId);
        if (cancelled) return;
        setResults(next);
        setSyncIssue(false);
        settle(next, myFinish);
      } catch {
        if (!cancelled) setSyncIssue(true);
      }
    };
    void tick();
    const timer = window.setInterval(() => void tick(), 1200);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [step, room?.id, myFinish, settle]);

  // ---------- Ceremony: rematch (host relaunches the room) or back to the lobby ----------
  const handleRematch = useCallback(async () => {
    const current = roomRef.current;
    if (!current) { onExit(); return; }
    if (current.host_user_id === meId) {
      setBusy(true); setError(null);
      try {
        const { room: next } = await rematchRoom(current.id);
        playSfx('whoosh');
        settledRef.current = false;
        setRoom(next);
        setResults(null); setCeremony(null); setMyFinish(null); setQuizSessionId(null); setError(null);
        setStep('lobby');
      } catch (cause) {
        setError(messageOf(cause, 'Impossible de relancer le salon.'));
        setStep('lobby');
      } finally { setBusy(false); }
    } else {
      // Non-host: wait in the lobby until the host relaunches; "Revoir la cérémonie" stays available.
      settledRef.current = false;
      setResults(null);
      setError(null);
      setStep('lobby');
    }
  }, [meId, onExit]);

  // ---------- Render: ceremony ----------
  if (step === 'ceremony' && ceremony) {
    return (
      <div className="jsq-duel jsq-duel--ceremony jsq-online">
        <VictoryCeremony
          summary={ceremony.summary}
          standings={ceremony.standings}
          completion={null}
          ladder={null}
          avatar={guest?ceremony.summary.me.avatar:avatar}
          reduceMotion={reduceMotion}
          mode="online"
          online={ceremony.meta}
          onRematch={() => void handleRematch()}
          onHome={onHome ?? onExit}
          onLeaderboard={onOpenLeaderboard}
        />
      </div>
    );
  }

  // ---------- Render: quiz ----------
  if (step === 'quiz' && room && quizSessionId) {
    return (
      <OnlineQuizStage
        key={quizKey}
        sessionId={quizSessionId}
        difficulty={room.difficulty}
        roomCode={room.code}
        playerName={meName}
        avatar={avatar}
        onFinished={handleFinished}
        onForfeit={handleForfeit}
      />
    );
  }

  // ---------- Render: waiting for the other players ----------
  if (step === 'waiting' && room) {
    const partial = results?.partial ?? room.participants.map(participant => ({
      user_id: participant.user_id, username: participant.username, avatar: participant.avatar ?? avatarSpecFor(`user:${participant.user_id}`),
      level: 1, is_host: participant.user_id === room.host_user_id, finished: participant.finished,
      total_points: participant.finished ? participant.score : null, correct_answers: null as number | null,
      is_official: participant.finished, fair_play_status: 'valid' as const,
    }));
    const pendingNames = (results?.pending ?? partial.filter(entry => !entry.finished).map(entry => ({ username: entry.username }))).map(entry => entry.username);
    const totalQuestions = myFinish ? myFinish.score.correct_answers + myFinish.score.wrong_answers : 0;
    return (
      <div className="jsq-duel jsq-online jsq-online--waiting">
        <div className="jsq-duelbar">
          <button type="button" className="square" onClick={() => void handleLeave('Tu as quitté le salon')} aria-label={t("Quitter le salon et revenir au choix des salons")}><Ionicons name="arrow-back" size={22} color="#e7e9ff" /></button>
          <b>{t("DUEL EN LIGNE")}</b>
          <span className="jsq-dueltag jsq-dueltag--live"><Ionicons name="cloud-done-outline" size={13} color="#9ff3c4" />{t("Salon ")}{room.code}</span>
        </div>
        <div className="jsq-online-wait">
          <span className="jsq-duel-spinner" aria-hidden="true" />
          <small>{t("Manche terminée")}</small>
          <h1>{t("En attente ")}<em>{t("des autres joueurs")}</em>…</h1>
          <p role="status" aria-live="polite">{t(pendingNames.length ? `Il reste ${pendingNames.join(', ')} en course. Le classement du salon s’affiche dès que tout le monde a terminé.` : 'Vérification des derniers scores auprès du serveur…')}</p>
          {myFinish ? (
            <div className="jsq-online-wait-self">
              <span>{t("Ton score enregistré")}</span>
              <strong>{myFinish.score.total_points.toLocaleString('fr-FR')} {t("pts")}</strong>
              <small>{t(myFinish.score.correct_answers)}/{totalQuestions || 10} {t("bonnes réponses · ")}{t(myFinish.score.is_official ? (guest?'score du salon':'score officiel') : 'score non officiel (fair-play)')}</small>
            </div>
          ) : null}
          <ul className="jsq-online-wait-list" aria-label={t("Joueurs du salon")}>
            {partial.map(entry => (
              <li key={entry.user_id} className={entry.finished ? 'is-done' : ''}>
                <span className="jsq-online-wait-ava"><DuelAvatar spec={t(entry.user_id === meId ? avatar : entry.avatar)} size={34} pose={entry.finished ? 'happy' : 'idle'} decorative /></span>
                <strong>{entry.username}{t(entry.user_id === meId ? ' · toi' : '')}</strong>
                {entry.finished
                  ? <b>{(entry.total_points ?? 0).toLocaleString('fr-FR')} {t("pts")}<Ionicons name="checkmark-circle" size={14} color="#61efa9" /></b>
                  : <em><span className="jsq-online-dots" aria-hidden="true"><i /><i /><i /></span>{t("En cours")}</em>}
              </li>
            ))}
          </ul>
          {syncIssue ? <p className="jsq-online-sync" role="alert"><Ionicons name="cloud-offline-outline" size={14} color="#ffd98a" />{t("Connexion au salon instable… nouvelle tentative.")}</p> : null}
          {t(error ? <p className="jsq-online-error" role="alert"><Ionicons name="alert-circle" size={16} color="#ff9aa8" />{error}</p> : null)}
          <button type="button" className="jsq-duelbtn jsq-duelbtn--ghost" onClick={() => void handleLeave('Tu as quitté le salon')}><Ionicons name="exit-outline" size={18} color="#ffffff" />{t("Quitter le salon")}</button>
        </div>
      </div>
    );
  }

  // ---------- Render: lobby ----------
  if (step === 'lobby' && room) {
    const joined = room.participants;
    const mine = joined.find(participant => participant.user_id === meId);
    const isHost = room.host_user_id === meId;
    const allReady = joined.length >= 2 && joined.every(participant => participant.is_ready);
    const waitingOn = joined.filter(participant => !participant.is_ready).map(participant => participant.username);
    const slots = joined.length < 4 ? 4 : joined.length;
    return (
      <div className="jsq-duel jsq-online jsq-online--lobby" data-room-status={room.status} data-code={room.code}>
        <div className="jsq-duelbar">
          <button type="button" className="square" onClick={() => void handleLeave('Tu as quitté le salon')} aria-label={t("Quitter le salon et revenir à l’accueil")}><Ionicons name="arrow-back" size={22} color="#e7e9ff" /></button>
          <b>{t("DUEL EN LIGNE")}</b>
          <span className="jsq-dueltag jsq-dueltag--live"><Ionicons name="cloud-done-outline" size={13} color="#9ff3c4" />{t(guest?'Salon de soirée · réseau privé':'Salon réel · scores officiels')}</span>
        </div>
        <div className="jsq-online-lobby">
          <header className="jsq-online-lobby-head">
            <div>
              <small><Ionicons name="people" size={14} color="#ffda38" />{t("Salle d’attente · ")}{joined.length}/{room.max_players} {t("joueurs · ")}{t(difficultyLabel(room.difficulty))} · {t(quizSubjects[room.subject??'all'].fr)}</small>
              <h1>{t("Le salon est ")}<em>{t("ouvert")}</em></h1>
              <p>{t("Partage le code à tes amis : chaque joueur prêt·e débloque le lancement. Les scores, le chrono et le classement sont arbitrés par le serveur.")}</p>
            </div>
            <div className="jsq-online-codebox">
              <span>{t("Code du salon")}</span>
              <strong className="jsq-online-code" aria-label={t(`Code du salon ${room.code.split('').join(' ')}`)}>{room.code}</strong>
              <button type="button" className="jsq-online-copy" onClick={() => void handleCopyCode()} aria-label={t("Copier le code du salon")}><Ionicons name="copy-outline" size={16} color="#ffffff" />{t("Copier")}</button>
              <button className="jsq-online-copy" onClick={async()=>{
                const outcome=await shareText(inviteURL(room.code));
                setShowInvite(outcome!=='shared');
              }}><Ionicons name="share-social" size={16}/>{t('Inviter par lien')}</button>
              {showInvite&&<input readOnly value={inviteURL(room.code)} onFocus={e=>e.target.select()} aria-label={t("Lien du salon")}/>}
            </div>
          </header>

          {error ? <p className="jsq-online-error" role="alert"><Ionicons name="alert-circle" size={16} color="#ff9aa8" />{error}<button type="button" className="jsq-online-error-x" onClick={() => setError(null)} aria-label={t("Masquer l’erreur")}><Ionicons name="close" size={15} color="#ffb3bd" /></button></p> : null}

          <div className="lobby-sync" aria-live="polite">
            <span>{t("Équipe prête")} · {joined.filter(p=>p.is_ready).length}/{joined.length}</span>
            <progress max={joined.length} value={joined.filter(p=>p.is_ready).length} aria-label={t("Équipe prête")}/>
          </div>
          <ul className="jsq-online-roster" aria-label={t("Joueurs du salon")}>
            {joined.map(participant => {
              const isMe = participant.user_id === meId;
              const spec = isMe ? avatar : (participant.avatar ?? avatarSpecFor(`user:${participant.user_id}`));
              return (
                <li key={participant.user_id} className={`jsq-online-seat${isMe ? ' is-me' : ''}${participant.is_ready ? ' is-ready' : ''}`} data-user={participant.user_id} data-ready={t(participant.is_ready ? 'true' : 'false')} data-host={t(participant.user_id === room.host_user_id ? 'true' : 'false')}>
                  <span className="jsq-online-seat-ava"><DuelAvatar spec={spec} size={74} pose={participant.is_ready ? 'happy' : 'idle'} label={t(`Avatar de ${participant.username}`)} /></span>
                  <strong>{participant.username}{t(isMe ? ' · toi' : '')}</strong>
                  <small>{t(participant.user_id === room.host_user_id ? 'Hôte du salon' : 'Challenger')}</small>
                  <em className={participant.is_ready ? 'is-ready' : ''}>{participant.is_ready ? <><Ionicons name="checkmark-circle" size={13} color="#61efa9" />{t("Prêt·e")}</> : t('En attente')}</em>
                </li>
              );
            })}
            {Array.from({ length: Math.max(0, slots - joined.length) }, (_, index) => (
              <li key={`free-${index}`} className="jsq-online-seat is-empty" aria-hidden="true">
                <span className="jsq-online-seat-ava"><Ionicons name="person-add-outline" size={26} color="#7e84b3" /></span>
                <strong>{t("Place libre")}</strong>
                <small>{t("En attente d’un joueur")}</small>
              </li>
            ))}
          </ul>

          {room.status === 'waiting' ? (
            <div className="jsq-online-lobby-actions">
              <button type="button" className={`jsq-online-ready${mine?.is_ready ? ' is-on' : ''}`} aria-pressed={Boolean(mine?.is_ready)} disabled={busy} onClick={() => void handleToggleReady()}>
                <Ionicons name={mine?.is_ready ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={mine?.is_ready ? '#1b1233' : '#ffffff'} />
                <span><b>{t("Je suis prêt·e")}</b><small>{t(mine?.is_ready ? 'Prêt·e : l’hôte peut lancer dès que tout le monde l’est.' : 'Appuie quand tu es prêt·e à jouer.')}</small></span>
              </button>
              {isHost ? (
                <div className="jsq-online-start">
                  <button type="button" className="jsq-duelbtn jsq-duelbtn--go" disabled={busy || !allReady} aria-label={t("Lancer le duel")} aria-describedby="jsq-online-start-hint" onClick={() => void handleStart()}>
                    <Ionicons name="play" size={22} color="#1b1233" />{t("Lancer le duel")}<Ionicons name="arrow-forward" size={20} color="#1b1233" />
                  </button>
                  <small id="jsq-online-start-hint" role="status">{t(joined.length < 2 ? 'Il faut au moins 2 joueurs pour lancer le duel.' : allReady ? 'Tout le monde est prêt : à toi de lancer !' : `En attente de : ${waitingOn.join(', ')}`)}</small>
                </div>
              ) : (
                <p className="jsq-online-wait-host" role="status"><Ionicons name="hourglass-outline" size={15} color="#ffda38" />{t(mine?.is_ready ? 'Tu es prêt·e. L’hôte lance le duel dès que tout le monde est prêt.' : 'Coche « Je suis prêt·e » pour débloquer le lancement.')}</p>
              )}
            </div>
          ) : room.status === 'active' ? (
            <p className="jsq-online-wait-host" role="status"><span className="jsq-duel-spinner jsq-online-spinner" aria-hidden="true" />{t("Le duel démarre… chargement de ta première question.")}</p>
          ) : (
            <div className="jsq-online-lobby-actions jsq-online-lobby-actions--done">
              <p className="jsq-online-done" role="status"><Ionicons name="flag" size={16} color="#61efa9" />{t("Manche terminée.")}</p>
              {isHost ? (
                <button type="button" className="jsq-duelbtn jsq-duelbtn--go" disabled={busy} onClick={() => void handleRematch()}><Ionicons name="refresh" size={20} color="#1b1233" />{t("Relancer le salon (revanche)")}</button>
              ) : (
                <p className="jsq-online-wait-host" role="status"><Ionicons name="hourglass-outline" size={15} color="#ffda38" />{t("En attente de la revanche lancée par l’hôte…")}</p>
              )}
              {ceremony ? <button type="button" className="jsq-duelbtn jsq-duelbtn--ghost" onClick={() => setStep('ceremony')}><Ionicons name="trophy-outline" size={18} color="#ffffff" />{t("Revoir la cérémonie")}</button> : null}
            </div>
          )}

          {syncIssue ? <p className="jsq-online-sync" role="alert"><Ionicons name="cloud-offline-outline" size={14} color="#ffd98a" />{t("Connexion au salon instable… nouvelle tentative.")}</p> : null}
          <p className="jsq-duelvs-note"><Ionicons name="shield-checkmark-outline" size={15} color="#9aa1c8" />{t("Duel en ligne réel : réponses, chrono et scores sont arbitrés par le serveur. Seuls les joueurs du salon voient le classement et les avatars.")}</p>
        </div>
      </div>
    );
  }

  // ---------- Render: entry ----------
  return (
    <div className="jsq-duel jsq-online jsq-online--entry">
      <div className="jsq-duelbar">
        <button type="button" className="square" onClick={onExit} aria-label={t("Quitter le duel en ligne et revenir à l’accueil")}><Ionicons name="arrow-back" size={22} color="#e7e9ff" /></button>
        <b>{t("DUEL EN LIGNE")}</b>
        <span className="jsq-dueltag jsq-dueltag--live"><Ionicons name="cloud-done-outline" size={13} color="#9ff3c4" />{t(guest?'Salon de soirée · réseau privé':'Salon réel · scores officiels')}</span>
      </div>
      <div className="jsq-online-entry">
        <header className="jsq-online-entry-head">
          <small><Ionicons name="flash" size={14} color="#ffda38" />{t("Salons privés · 2 à 8 joueurs · jusqu’à 10 questions")}</small>
          <h1>{t("Crée ou rejoins un ")}<em>{t("salon")}</em></h1>
          <p>{t("Chaque joueur a 30 secondes par question. Retrouvez vos avatars et le classement à la fin de la manche.")}</p>
        </header>
        {error ? <p className="jsq-online-error" role="alert"><Ionicons name="alert-circle" size={16} color="#ff9aa8" />{error}<button type="button" className="jsq-online-error-x" onClick={() => setError(null)} aria-label={t("Masquer l’erreur")}><Ionicons name="close" size={15} color="#ffb3bd" /></button></p> : null}
        {guest&&<div className="arena-look">
          <DuelAvatar spec={avatar} size={68} pose="happy" decorative/>
          <strong>{meName}</strong>
          <button className="jsq-online-copy" disabled={busy} onClick={()=>{feedbackTap();setRoomLook(avatarSpecFor('party-'+meName+'-'+Date.now()))}}>
            <Ionicons name="shuffle" size={18}/>{t('Changer de look')}
          </button>
        </div>}
        <div className="jsq-online-entry-grid">
          <section className="jsq-online-card" aria-labelledby="jsq-online-create-title">
            <h2 id="jsq-online-create-title"><Ionicons name="add-circle" size={20} color="#ffda38" />{t("Créer un salon")}</h2>
            <p>{t("Tu es l’hôte : choisis le niveau, partage le code, puis lance quand tout le monde est prêt·e.")}</p>
            <label className="room-subject">{t('Le sujet du quiz')}
              <select value={subject} onChange={e=>setSubject(e.target.value as QuizSubject)} aria-label={t('Le sujet du quiz')}>
                {(Object.keys(quizSubjects) as QuizSubject[]).map(id=><option key={id} value={id}>{t(quizSubjects[id].fr)}</option>)}
              </select>
            </label>
            <div className="jsq-duelvs-diff" role="group" aria-label={t("Niveau des questions")}>
              <small>{t("Niveau des questions")}</small>
              <div>
                {LEVELS.map(level => (
                  <button key={level.id} type="button" aria-pressed={difficulty === level.id} className={difficulty === level.id ? 'is-on' : ''} onClick={() => { feedbackTap(); setDifficulty(level.id); }}>
                    {t(difficultyLabel(level.id))}<i>{level.points} {t("pts")}</i>
                  </button>
                ))}
              </div>
            </div>
            <button type="button" className="jsq-duelbtn jsq-duelbtn--go" disabled={busy} aria-busy={busy} onClick={() => void handleCreate()}>
              <Ionicons name="add-circle" size={21} color="#1b1233" />{t(busy ? 'Création…' : 'Créer le salon')}<Ionicons name="arrow-forward" size={19} color="#1b1233" />
            </button>
          </section>
          <section className="jsq-online-card" aria-labelledby="jsq-online-join-title">
            <h2 id="jsq-online-join-title"><Ionicons name="enter-outline" size={20} color="#5be3f5" />{t("Rejoindre avec un code")}</h2>
            <p>{t("Ton ami·e te donne un code à 6 caractères affiché dans son salon.")}</p>
            <form className="jsq-online-join" onSubmit={event => { event.preventDefault(); void handleJoin(); }}>
              <label htmlFor="jsq-online-code">{t("Code du salon")}</label>
              <input
                id="jsq-online-code"
                className="jsq-online-codeinput"
                value={codeInput}
                onChange={event => { setCodeInput(normalizeRoomCode(event.target.value)); if (error) setError(null); }}
                placeholder={t("EX. K7M2QX")}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={6}
                aria-describedby="jsq-online-code-hint"
              />
              <small id="jsq-online-code-hint">{t("6 lettres ou chiffres, sans espace.")}</small>
              <button type="submit" className="jsq-duelbtn jsq-online-joinbtn" disabled={busy || codeInput.length !== 6} aria-busy={busy}>
                <Ionicons name="log-in-outline" size={20} color="#1b1233" />{t(busy ? 'Connexion…' : 'Rejoindre le salon')}
              </button>
            </form>
          </section>
        </div>
        <p className="jsq-duelvs-note"><Ionicons name="shield-checkmark-outline" size={15} color="#9aa1c8" />{t("Duel en ligne réel : ton avatar est partagé avec les joueurs du salon, et seuls les scores enregistrés par le serveur comptent.")}</p>
      </div>
    </div>
  );
}

/** The live quiz of one room session, isolated so each round gets a fresh controller. */
function OnlineQuizStage({ sessionId, difficulty, roomCode, playerName, avatar, onFinished, onForfeit }: {
  sessionId: string;
  difficulty: Difficulty;
  roomCode: string;
  playerName: string;
  avatar: DuelAvatarSpec;
  onFinished: (result: QuizResult) => void;
  onForfeit: () => void;
}) {
  const {t}=useLocale();

  const quiz = useQuizFlowController(difficulty, sessionId, { backend: liveQuizBackend });
  const startedRef = useRef(false);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void quiz.start();
  }, []);

  useEffect(() => {
    if (quiz.phase !== 'finished' || !quiz.result || finishedRef.current) return;
    finishedRef.current = true;
    onFinished(quiz.result);
  }, [quiz.phase, quiz.result, onFinished]);

  const handleAnswered = useCallback(() => undefined, []);
  const hud = useMemo<PlayDuelHud>(() => ({
    rows: [{ id: 'me', name: playerName, isMe: true, accent: '#ffda38', avatar, score: quiz.score, rank: 1 }],
    throughOrder: 0,
    questionCount: quiz.questionCount || 10,
    difficultyLabel: difficultyLabel(difficulty),
    mode: 'online',
    badge: `Salon ${roomCode}`,
  }), [playerName, avatar, quiz.score, quiz.questionCount, difficulty, roomCode]);

  if (quiz.phase === 'error') {
    return (
      <div className="jsq-duel jsq-online jsq-online--quiz">
        <div className="jsq-duel-state" role="alert">
          <Ionicons name="cloud-offline-outline" size={40} color="#ff8c8c" />
          <h1>{t("La manche en ligne a été interrompue")}</h1>
          <p>{quiz.error ?? 'Impossible de charger la question. Vérifie ta connexion puis réessaie.'}</p>
          <div className="jsq-duel-state-actions">
            <button type="button" className="jsq-duelbtn jsq-duelbtn--go" onClick={() => void quiz.start()}><Ionicons name="refresh" size={19} color="#1b1233" />{t("Réessayer")}</button>
            <button type="button" className="jsq-duelbtn jsq-duelbtn--ghost" onClick={onForfeit}>{t("Déclarer forfait et quitter le salon")}</button>
          </div>
        </div>
      </div>
    );
  }

  if (!quiz.question || quiz.phase === 'loading' || quiz.phase === 'idle') {
    return (
      <div className="jsq-duel jsq-online jsq-online--quiz">
        <div className="jsq-duel-state" role="status" aria-live="polite">
          <span className="jsq-duel-spinner" aria-hidden="true" />
          <h1>{t("La manche commence…")}</h1>
          <p>{t("Chargement de la première question du salon ")}{roomCode}.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="jsq-duel jsq-online jsq-online--quiz">
      <Play quiz={quiz} daily={false} onExit={onForfeit} onAnswered={handleAnswered} duel={hud} />
    </div>
  );
}
