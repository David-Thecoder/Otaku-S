import {ResultPoster} from './ResultPoster';
import {ChampionStage,MatchReplay} from './MatchStage';
import {useLocale} from '../i18n/Locale';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import type { CSSProperties } from 'react';
import type { LadderUpdate, DuelAvatarSpec, DuelStanding, DuelSummary, OnlineCeremonyMeta } from '../features/duel/engine';
import { duelShareText, ordinalFr } from '../features/duel/engine';
import type { CompletionSummary } from '../features/retention/engine';
import { useRetention } from '../features/retention/RetentionProvider';
import { difficultyLabel } from '../features/quiz/presentation';
import { saveMyAvatar } from '../features/rooms/roomApi';
import { shareText } from '../lib/share';
import { AvatarStudio } from './AvatarStudio';
import { DuelAvatar, type AvatarPose } from './DuelAvatar';
import './ceremony.css';

export interface CeremonyData {
  summary: DuelSummary;
  standings: DuelStanding[];
  completion: CompletionSummary | null;
  ladder: LadderUpdate | null;
}

interface Props extends CeremonyData {
  /** Live avatar from the retention profile, so edits made inside the ceremony update the stage instantly. */
  avatar: DuelAvatarSpec;
  reduceMotion: boolean;
  onRematch: () => void;
  onHome: () => void;
  onLeaderboard?: () => void;
  /** 'demo' keeps the honest local-simulation labels; 'online' renders server-authoritative room results. */
  mode?: 'demo' | 'online';
  online?: OnlineCeremonyMeta | null;
}

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];
const CONFETTI_COLORS = ['#ffda38', '#ff7a1a', '#ff4d9d', '#5be3f5', '#b69cff', '#ffffff'];

function themeFor(summary: DuelSummary): { key: 'victory' | 'podium' | 'defeat'; accent: string; accent2: string; glow: string; pose: AvatarPose } {
  if (summary.outcome === 'victory') return { key: 'victory', accent: '#ffe04a', accent2: '#ff7a1a', glow: '#ff9d2e', pose: 'victory' };
  if (summary.outcome === 'podium') {
    return summary.rank === 2
      ? { key: 'podium', accent: '#e6efff', accent2: '#6f9bff', glow: '#7aa7ff', pose: 'cheer' }
      : { key: 'podium', accent: '#ffd0a6', accent2: '#ff6a3d', glow: '#ff8a4a', pose: 'cheer' };
  }
  return { key: 'defeat', accent: '#d3c4ff', accent2: '#5be3f5', glow: '#7c6bff', pose: 'defeat' };
}

export function VictoryCeremony({ summary, standings, completion, ladder, avatar, reduceMotion, onRematch, onHome, onLeaderboard, mode = 'demo', online = null }: Props) {
  const {t,language}=useLocale();

  const retention = useRetention();
  const { notify, rank, state, updateAvatar } = retention;
  const onlineMode = mode === 'online';
  const theme = useMemo(() => themeFor(summary), [summary]);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const editCloseRef = useRef<HTMLButtonElement>(null);
  const editRef = useRef<HTMLDivElement>(null);
  const editReturnRef = useRef<HTMLButtonElement>(null);
  const [sharing, setSharing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [introKey, setIntroKey] = useState(0);

  const titleParts = useMemo(() => Array.from(t(summary.splash)).map((char, index) => ({ char: char === ' ' ? '\u00a0' : char, index })), [summary.splash,t]);
  const anyTie = standings.some(entry => entry.tied);
  const announcement = `${summary.splash} ${t(summary.headline)} ${t(summary.subline)} Tu termines ${ordinalFr(summary.rank)} sur ${summary.totalPlayers} avec ${summary.me.total} points.`;

  // Move keyboard focus to the result title and keep the tab name in sync.
  useEffect(() => {
    const frame = requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
    document.title = `${t(summary.splash)} · Jump Star Quiz`;
    return () => {
      cancelAnimationFrame(frame);
      document.title = 'Jump Star Quiz';
    };
  }, [summary.splash]);

  // The avatar editor behaves as a real modal: Escape closes it, Tab cycles inside and focus returns to "Mon avatar".
  useEffect(() => {
    if (!editing) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setEditing(false); return; }
      if (event.key !== 'Tab') return;
      const root = editRef.current;
      if (!root) return;
      const focusable = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
        .filter(element => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (event.shiftKey && (active === first || !root.contains(active))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (active === last || !root.contains(active))) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    const frame = requestAnimationFrame(() => editCloseRef.current?.focus({ preventScroll: true }));
    const returnTo = editReturnRef.current;
    return () => {
      window.removeEventListener('keydown', onKey);
      cancelAnimationFrame(frame);
      if (returnTo?.isConnected) requestAnimationFrame(() => returnTo.focus({ preventScroll: true }));
    };
  }, [editing]);

  const handleShare = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const outcome = await shareText(duelShareText(summary, standings, onlineMode ? 'live' : 'demo'));
      if (outcome === 'copied') notify('Résultat copié !', { message: 'Colle-le dans ta story ou ton groupe.', tone: 'success', icon: 'copy' });
      else if (outcome === 'shared') notify('Résultat partagé !', { message: onlineMode ? 'Le classement du salon est prêt à être partagé.' : 'Tes rivaux sont prévenus.', tone: 'success', icon: 'share-social' });
    } finally {
      setSharing(false);
    }
  };

  const saveAvatar = (spec: DuelAvatarSpec) => {
    updateAvatar(spec);
    setEditing(false);
    if (onlineMode) {
      // Online: push the new look to the server so real opponents see it in the next round.
      void saveMyAvatar(spec)
        .then(() => notify('Avatar enregistré et partagé !', { message: 'Tes adversaires verront ce look à la prochaine manche.', tone: 'success', icon: 'color-palette' }))
        .catch(() => notify('Avatar enregistré sur cet appareil', { message: 'Serveur injoignable : tes adversaires verront ton avatar précédent.', tone: 'warn', icon: 'cloud-offline-outline' }));
    } else {
      notify('Avatar enregistré !', { message: 'Il apparaîtra dans ta prochaine célébration.', tone: 'success', icon: 'color-palette' });
    }
  };

  const onlineProgress = onlineMode ? online?.xp ?? null : null;
  const xpGain = onlineMode ? onlineProgress?.xpGained ?? null : completion && !completion.fairPlayBlocked ? completion.xpGain : 0;
  const gemsGain = onlineMode ? null : completion && !completion.fairPlayBlocked ? completion.gemsGain : 0;
  const levelUp = onlineMode ? Boolean(onlineProgress && onlineProgress.levelAfter > onlineProgress.levelBefore) : Boolean(completion && completion.levelAfter > completion.levelBefore);
  const completionBad = onlineMode ? online?.official === false : Boolean(completion?.fairPlayBlocked);
  const onlineRematchLabel = online && !online.isHost ? 'Retour au salon' : 'Revanche';
  const rematchLabel = onlineMode ? onlineRematchLabel : 'Revanche';
  const rematchAria = onlineMode
    ? online?.isHost ? 'Revanche, relancer le salon pour les mêmes joueurs' : 'Retour au salon en attendant la revanche de l’hôte'
    : 'Revanche, relancer un duel contre les mêmes rivaux';

  const style = { '--cer-accent': theme.accent, '--cer-accent2': theme.accent2, '--cer-glow': theme.glow } as CSSProperties;

  return (
    <div
      className={`jsq-cer jsq-cer--${theme.key}${reduceMotion ? ' still' : ''}`}
      style={style}
      data-outcome={summary.outcome}
      data-rank={summary.rank}
      data-reduce-motion={t(reduceMotion ? 'true' : 'false')}
      data-demo={t(onlineMode ? 'false' : 'true')}
      data-mode={t(onlineMode ? 'online' : 'demo')}
      role="region"
      aria-label={t("Célébration de fin de duel")}
    >
      <div className="jsq-cer-bg" aria-hidden="true">
        <span className="jsq-cer-rays" />
        <span className="jsq-cer-speed" />
        <span className="jsq-cer-halftone" />
        <span className="jsq-cer-vignette" />
        {t(!reduceMotion ? (
          <span className="jsq-cer-particles">
            {Array.from({ length: 26 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: `${(i * 37 + 11) % 100}%`,
                  width: 6 + ((i * 5) % 9),
                  height: 4 + ((i * 3) % 7),
                  background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                  animationDelay: `${-((i * 7) % 16) / 2}s`,
                  animationDuration: `${4.2 + ((i * 7) % 5) * 0.8}s`,
                  transform: `rotate(${(i * 47) % 360}deg)`,
                }}
              />
            ))}
          </span>
        ) : null)}
      </div>

      <header className="jsq-cer-top">
        <button type="button" className="jsq-cer-brand" onClick={onHome} aria-label={t("Jump Star Quiz, revenir à l’accueil")}>
          <svg width="34" height="32" viewBox="0 0 60 54" aria-hidden="true">
            <path fill="#ff952c" d="M0 15h23l-7 8H5zm2 12h12l3 5H7zm0 19 19-10 1 6z" />
            <path fill="#ffdb37" d="m40 1 3 17 16 3-15 11-1 17-13-10-20 10 9-18-11-12 19-2z" />
            <path fill="#17152b" d="m40 11-15 15 9-1-7 12 15-16-8 1z" />
          </svg>
          <span>{t("JUMP STAR QUIZ")}<small>{t("DUEL EN LIGNE")}</small></span>
        </button>
        {onlineMode ? (
          <span className="jsq-cer-sim jsq-cer-sim--live"><Ionicons name="cloud-done-outline" size={14} color="#9ff3c4" />{t("Duel en ligne")+" · "}{t(retention.player.isDemo?'classement privé':'classement officiel')}{online?' · '+t('Salon')+' '+online.roomCode:''}</span>
        ) : (
          <span className="jsq-cer-sim"><Ionicons name="cloud-offline-outline" size={14} color="#c8ccff" />{t("Simulation locale · rivaux simulés")}</span>
        )}
        <div className="jsq-cer-top-actions">
          {!reduceMotion ? (
            <button type="button" className="jsq-cer-topbtn" onClick={() => setIntroKey(value => value + 1)} aria-label={t("Rejouer l’intro de la célébration")}>
              <Ionicons name="refresh" size={17} color="#ffffff" /><span>{t("Rejouer l’intro")}</span>
            </button>
          ) : null}
          <button type="button" className="jsq-cer-topbtn" onClick={onHome} aria-label={t("Quitter la célébration et revenir à l’accueil")}>
            <Ionicons name="home" size={17} color="#ffffff" /><span>{t("Accueil")}</span>
          </button>
        </div>
      </header>

      <main className="jsq-cer-stage" key={introKey}>
        <section className="jsq-cer-hero" aria-labelledby="jsq-cer-title">
          <div className="jsq-cer-splash">
            <span className="jsq-cer-kicker">
              <Ionicons name={summary.outcome === 'victory' ? 'trophy' : summary.outcome === 'podium' ? 'medal' : 'flash'} size={15} color="#1b1233" />
              {t(summary.kicker)} · {t(difficultyLabel(summary.difficulty))} · {summary.me.rounds.length} {t("questions")}</span>
            <h1 id="jsq-cer-title" ref={titleRef} tabIndex={-1} className="jsq-cer-title" aria-label={t(summary.splash)}>
              {titleParts.map(part => (
                <span key={part.index} aria-hidden="true" style={{ '--i': part.index } as CSSProperties}>{part.char}</span>
              ))}
            </h1>
            <p className="jsq-cer-headline">{t(summary.headline)}</p>
          </div>

          <div className="jsq-cer-figure" data-pose={theme.pose}>
            <span className="jsq-cer-halo" aria-hidden="true" />
            <span className="jsq-cer-orb jsq-cer-orb--one" aria-hidden="true" />
            <span className="jsq-cer-orb jsq-cer-orb--two" aria-hidden="true" />
            <span className="jsq-cer-rankpill"><Ionicons name="star" size={14} color="#1b1233" />#{summary.rank} {t("sur ")}{summary.totalPlayers}</span>
            {summary.outcome !== 'victory' && summary.winner ? (
              <span className="jsq-cer-winnerchip">
                <span className="jsq-cer-winnerchip-ava"><DuelAvatar spec={summary.winner.avatar} size={28} pose="cheer" decorative /></span>
                {t("Vainqueur : ")}<b>{summary.winner.name}</b>
              </span>
            ) : summary.perfect ? (
              <span className="jsq-cer-perfect"><Ionicons name="diamond" size={14} color="#1b1233" />{t("Sans faute")}</span>
            ) : null}
            <ChampionStage standings={standings} me={summary.me} still={reduceMotion}>
              <div className="jsq-cer-avatar-wrap">
              <DuelAvatar spec={avatar} size={330} pose={theme.pose} className="jsq-cer-avatar" label={t(`Avatar de ${summary.me.name} en pose ${theme.pose === 'victory' ? 'victoire' : theme.pose === 'cheer' ? 'célébration' : 'revanche'}`)} />
            </div>
            </ChampionStage>
            <div className="jsq-cer-nameplate">
              <small>{t(summary.me.title)} {"· "+t("Niv.")+" "}{summary.me.level}</small>
              <strong>{summary.me.name}</strong>
              <span className="jsq-cer-nameplate-score">{summary.me.total.toLocaleString('fr-FR')}<small> {t("pts")}</small></span>
            </div>
          </div>

          <div className="jsq-cer-stats" aria-label={t("Statistiques du duel")}>
            <div><small>{t("Bonnes réponses")}</small><strong>{summary.me.correct}<span>/{summary.me.rounds.length}</span></strong></div>
            <div><small>{t("Série max")}</small><strong>{t("×")}{summary.me.bestStreak}</strong></div>
            <div><small>{t("Précision")}</small><strong>{summary.accuracy}<span> %</span></strong></div>
            <div><small>{t("Meilleure question")}</small><strong>+{summary.bestRound?.totalPoints ?? 0}</strong></div>
          </div>
          <p className="jsq-cer-subline">{t(summary.subline)}</p>
          {onlineMode&&<MatchReplay standings={standings} still={reduceMotion}/>}
        </section>

        <aside className="jsq-cer-panel" aria-label={t("Résumé du duel")}>
          <section className="jsq-cer-card jsq-cer-moment">
            <span className="jsq-cer-moment-icon"><Ionicons name={summary.keyMoment.icon as IoniconName} size={22} color="#1b1233" /></span>
            <div>
              <small>{t("FAIT MARQUANT")}</small>
              <strong>{t(summary.keyMoment.label)}</strong>
              <p>{t(summary.keyMoment.detail)}</p>
            </div>
          </section>

          <section className="jsq-cer-card jsq-cer-rewards">
            <div className="jsq-cer-card-head">
              <h2><Ionicons name="gift" size={18} color="var(--cer-accent)" />{t("Butin du duel")}</h2>
              <span>{t(completionBad ? (onlineMode ? 'Score non officiel · fair-play' : 'Manche non officielle') : onlineMode ? 'Enregistré côté serveur' : completion?.alreadyProcessed ? 'Déjà compté' : 'Ajouté à ton profil')}</span>
            </div>
            {onlineMode ? (
              <div className="jsq-cer-reward-grid">
                <div className="jsq-cer-reward"><small>{t("XP gagné")}</small><strong>{t(xpGain === null ? '—' : `+${xpGain}`)}</strong></div>
                <div className="jsq-cer-reward"><small>{t("Niveau")}</small><strong>{onlineProgress ? t('Niv.')+' '+onlineProgress.levelAfter : '—'}</strong></div>
                <div className="jsq-cer-reward"><small>{t("Série")}</small><strong>{t(onlineProgress?.streakCurrent != null ? `${onlineProgress.streakCurrent} j` : '—')}</strong></div>
                <div className="jsq-cer-reward"><small>{t("Place")}</small><strong>#{summary.rank}</strong></div>
              </div>
            ) : (
              <div className="jsq-cer-reward-grid">
                <div className="jsq-cer-reward"><small>{t("XP gagné")}</small><strong>+{xpGain}</strong></div>
                <div className="jsq-cer-reward"><small>{t("Gemmes")}</small><strong>+{gemsGain}</strong></div>
                <div className="jsq-cer-reward"><small>{t("Série")}</small><strong>{t(completion && completion.streakOutcome?.increased ? `${completion.streakBefore} → ${completion.streakAfter}` : `${completion?.streakAfter ?? retention.streakStatus.current} j`)}</strong></div>
                <div className="jsq-cer-reward"><small>{t("Ligue")}</small><strong className={ladder && ladder.delta < 0 ? 'is-down' : ''}>{t(ladder ? `${ladder.delta >= 0 ? '+' : ''}${ladder.delta} pts` : '—')}</strong></div>
              </div>
            )}
            {onlineMode ? (
              <div className="jsq-cer-ladder jsq-cer-online">
                <div className="jsq-cer-ladder-head">
                  <span className="jsq-cer-tier" style={{ '--tier': '#8ff7c4' } as CSSProperties}>
                    <Ionicons name="people" size={15} color="#8ff7c4" />
                    {t("Salon")+" "}{online?.roomCode ?? '—'} · {t(difficultyLabel(summary.difficulty))}
                  </span>
                  <b className="is-up">{t(retention.player.isDemo?'Classement du salon':'Classement officiel')}</b>
                </div>
                <small>
                  {t(online?.official === false
                    ? 'Fair Play : cette manche a été annulée et n’est pas comptée au classement officiel.'
                    : 'Scores, rangs et avatars enregistrés par le serveur du salon. Aucun score calculé sur ton appareil n’entre dans ce classement.')}
                </small>
              </div>
            ) : ladder ? (
              <div className="jsq-cer-ladder">
                <div className="jsq-cer-ladder-head">
                  <span className="jsq-cer-tier" style={{ '--tier': ladder.tierAfter.color } as CSSProperties}>
                    <Ionicons name={ladder.tierAfter.icon as IoniconName} size={15} color={ladder.tierAfter.color} />
                    {t("Ligue des étoiles · ")}{ladder.tierAfter.name}
                  </span>
                  {ladder.promoted ? <b className="is-up">{t("Promotion !")}</b> : ladder.streakBonus > 0 ? <b className="is-up">{t("Série +")}{ladder.streakBonus}</b> : null}
                </div>
                <div className="jsq-cer-ladder-bar" role="img" aria-label={t(`Progression ${ladder.tierAfter.name} : ${Math.round(ladder.progressAfter.progress * 100)} %`)}>
                  <span style={{ width: `${Math.round(ladder.progressAfter.progress * 100)}%`, background: ladder.tierAfter.color }} />
                </div>
                <small>
                  {t(ladder.promoted
                    ? `Bienvenue en ${ladder.tierAfter.name} !`
                    : ladder.progressAfter.next
                      ? `${ladder.progressAfter.toNext} pts avant ${ladder.progressAfter.next.name}.`
                      : 'Sommet de la Ligue des étoiles atteint.')}
                  {t(ladder.baseDelta < 0 && ladder.protectedLoss ? ` Protection de palier : tu restes en ${ladder.tierBefore.name}.` : '')}
                  {t(' ')}{t("Classement local simulé.")}</small>
              </div>
            ) : null}
            {levelUp ? (
              <div className="jsq-cer-levelup"><Ionicons name="star" size={16} color="#1b1233" />{t(onlineMode ? `Niveau ${onlineProgress?.levelAfter ?? ''} atteint !` : `Niveau ${completion?.levelAfter ?? ''} atteint ! +${completion ? (completion.levelAfter - completion.levelBefore) * 25 : 0} gemmes`)}</div>
            ) : null}
            {completion && completion.newBadges.length > 0 ? (
              <div className="jsq-cer-unlocks">
                <span><Ionicons name="ribbon" size={14} color="var(--cer-accent)" />{t("Badges débloqués")}</span>
                {completion.newBadges.map(badge => <b key={badge.id}>{badge.name}<i>+{badge.gemReward}</i></b>)}
              </div>
            ) : null}
            {completion && completion.completedQuests.length > 0 ? (
              <div className="jsq-cer-unlocks">
                <span><Ionicons name="checkmark-done" size={14} color="#61efa9" />{t("Objectifs à récupérer")}</span>
                {completion.completedQuests.map(quest => <b key={quest.id}>{t(quest.title)}</b>)}
              </div>
            ) : null}
          </section>

          <section className="jsq-cer-card jsq-cer-standings">
            <div className="jsq-cer-card-head">
              <h2><Ionicons name="podium" size={18} color="var(--cer-accent)" />{t("Classement du duel")}</h2>
              <span>{summary.totalPlayers} {language==="en"?"player":"joueur"}{t(summary.totalPlayers > 1 ? 's' : '')}</span>
            </div>
            <ol>
              {standings.map(entry => (
                <li key={entry.id} className={`${entry.isMe ? 'is-me' : ''} rank-${entry.rank}`}>
                  <b className="jsq-cer-pos">{entry.rank}</b>
                  <span className="jsq-cer-rowava">
                    <DuelAvatar spec={t(entry.isMe ? avatar : entry.avatar)} size={40} pose={entry.rank === 1 ? 'victory' : 'idle'} decorative />
                  </span>
                  <span className="jsq-cer-rowho">
                    <strong>{entry.name}{entry.isMe ? language==='fr'?' · toi':' · you':''}</strong>
                    <small>{entry.correct}/{entry.rounds.length} {t("bonnes réponses · série ×")}{entry.bestStreak}{entry.isOfficial === false ? <em className="jsq-cer-dq">{t("Score non officiel")}</em> : null}</small>
                  </span>
                  <span className="jsq-cer-rowpts">{entry.total.toLocaleString('fr-FR')}<small>{t("pts")}</small></span>
                </li>
              ))}
            </ol>
            {anyTie ? <p className="jsq-cer-tie"><Ionicons name="information-circle" size={13} color="#b9bedb" />{t("Égalité départagée au nombre de bonnes réponses, puis à la série max et au bonus de rapidité.")}</p> : null}
          </section>

          {t(summary.rivalQuote && summary.rival ? (
            <blockquote className="jsq-cer-quote">
              <span className="jsq-cer-quote-ava"><DuelAvatar spec={summary.rival.avatar} size={42} pose="idle" decorative /></span>
              <div>
                <p>« {t(summary.rivalQuote.quote)} »</p>
                <footer>— {t(summary.rivalQuote.author)}</footer>
              </div>
            </blockquote>
          ) : null)}

          <div className="jsq-cer-actions">
            <button type="button" className="jsq-cer-cta" onClick={onRematch} aria-label={rematchAria}>
              <Ionicons name={onlineMode && online && !online.isHost ? 'people' : 'refresh'} size={21} color="#1b1233" />{t(rematchLabel)}<Ionicons name="arrow-forward" size={20} color="#1b1233" />
            </button>
            <div className="jsq-cer-actions-row">
              <ResultPoster me={summary.me} total={standings.length} live={onlineMode}/>
              <button type="button" className="jsq-cer-btn" onClick={() => void handleShare()} disabled={sharing} aria-label={t("Partager le résultat du duel")}>
                <Ionicons name="share-social" size={17} color="#ffffff" />{t(sharing ? 'Préparation…' : 'Partager')}
              </button>
              {onLeaderboard ? (
                <button type="button" className="jsq-cer-btn" onClick={onLeaderboard} aria-label={t("Ouvrir le classement")}>
                  <Ionicons name="podium" size={17} color="#ffffff" />{t("Classement")}</button>
              ) : null}
              <button ref={editReturnRef} type="button" className="jsq-cer-btn" onClick={() => setEditing(true)} aria-label={t("Modifier mon avatar")}>
                <Ionicons name="color-palette" size={17} color="#ffffff" />{t("Mon avatar")}</button>
            </div>
          </div>
        </aside>
      </main>

      <footer className="jsq-cer-foot">
        {onlineMode ? (
          <span><Ionicons name="cloud-done-outline" size={13} color="#9ff3c4" />{t("Duel en ligne : scores, rangs et avatars arbitrés par le serveur du salon. Aucun score calculé sur ton appareil n’est utilisé.")}</span>
        ) : (
          <span><Ionicons name="cloud-offline-outline" size={13} color="#b9bedb" />{t("Simulation locale : rivaux, scores et Ligue des étoiles simulés. Aucun score officiel n’est modifié.")}</span>
        )}
        <span>{t("Jump Star Quiz · Duel en ligne")}</span>
      </footer>

      <p className="jsq-sr" role="status" aria-live="polite">{announcement}</p>

      {editing ? (
        <div
          className="jsq-cer-edit-backdrop"
          onMouseDown={event => { if (event.target === event.currentTarget) setEditing(false); }}
        >
          <div ref={editRef} className="jsq-cer-edit" role="dialog" aria-modal="true" aria-labelledby="jsq-cer-edit-title">
            <div className="jsq-cer-edit-head">
              <div>
                <small>{t("TON PERSONNAGE")}</small>
                <h2 id="jsq-cer-edit-title">{t("Change d’avatar avant la revanche")}</h2>
              </div>
              <button ref={editCloseRef} type="button" className="jsq-cer-edit-close" onClick={() => setEditing(false)} aria-label={t("Fermer l’éditeur d’avatar")}>
                <Ionicons name="close" size={22} color="#ffffff" />
              </button>
            </div>
            <AvatarStudio initial={avatar} name={state.profile.name} rankTitle={t(rank.title)} onSave={saveAvatar} onClose={() => setEditing(false)} variant="ceremony" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
