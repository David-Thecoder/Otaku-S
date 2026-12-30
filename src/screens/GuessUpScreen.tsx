import {useLocale} from '../i18n/Locale';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, elevation, radii } from '../design/tokens';
import { Mascot, type MascotMood } from '../components/Mascot';
import {
  AnimatedProgressBar, ChunkyButton, Halftone, Icon, IconMedallion, IconName, PressableScale, ProgressBar, Pulse, Reveal, SectionHeader, Tag,
} from '../components/ui';
import {
  GUESS_CATEGORIES, GUESS_DURATIONS, countCards, filterDeck, shuffleDeck, guessHand, nextGuessCard,
  type GuessCard, type GuessCategory, type GuessMode,
} from '../features/guessup/deck';
import {useTilt} from '../features/guessup/useTilt';
import type { GuessRoundSummary } from '../features/retention/engine';
import { useRetention } from '../features/retention/RetentionProvider';
import { feedbackCorrect, feedbackReward, haptics, playSfx } from '../lib/feedback';

type Phase = 'setup' | 'handoff' | 'playing' | 'results';
type TeamIndex = 0 | 1;
interface PlayedCard { card: GuessCard; ok: boolean; }

const DURATION_META: Record<number, { label: string; hint: string }> = {
  45: { label: '45 s', hint: 'Express' },
  60: { label: '60 s', hint: 'Classique' },
  90: { label: '90 s', hint: 'Marathon' },
};

function categoryMeta(id: GuessCategory) {
  return GUESS_CATEGORIES.find(c => c.id === id) ?? GUESS_CATEGORIES[0];
}

function teamName(team: TeamIndex) {
  return team === 0 ? 'Équipe A' : 'Équipe B';
}

export function GuessUpScreen({ onImmersiveChange }: { onImmersiveChange?: (immersive: boolean) => void }) {
  const {t}=useLocale();

  const retention = useRetention();
  const [phase, setPhase] = useState<Phase>('setup');
  const [mode, setMode] = useState<GuessMode>('solo');
  const [duration, setDuration] = useState<number>(60);
  const [category, setCategory] = useState<GuessCategory>('all');

  const [deck, setDeck] = useState<GuessCard[]>([]);
  const [index, setIndex] = useState(0);
  const [team, setTeam] = useState<TeamIndex>(0);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [logs, setLogs] = useState<[PlayedCard[], PlayedCard[]]>([[], []]);
  const [combo, setCombo] = useState(0);
  const [paused, setPaused] = useState(false);
  const [remainingMs, setRemainingMs] = useState(duration * 1000);
  const [summary, setSummary] = useState<GuessRoundSummary | null>(null);

  const remainingRef = useRef(duration * 1000);
  const deadlineRef = useRef(0);
  const lastTickRef = useRef(-1);
  const hand = guessHand(deck.length, mode, team);
  const [exhausted, setExhausted] = useState(false);
  const turnClosed = useRef(false);
  const lastPlayed = useRef(-1);
  const recordedRef = useRef(false);

  useEffect(() => {
    const immersive = phase === 'playing' || phase === 'handoff';
    onImmersiveChange?.(immersive);
  }, [onImmersiveChange, phase]);

  useEffect(() => () => { onImmersiveChange?.(false); }, [onImmersiveChange]);

  const finishTurn = useCallback((empty = false) => {
    if (turnClosed.current) return;
    turnClosed.current = true;
    setExhausted(empty);
    setPaused(false);
    if (mode === 'duel' && team === 0) {
      setTeam(1);
      setPhase('handoff');
      playSfx('reward');
      haptics.success();
    } else {
      setPhase('results');
      playSfx('reward');
      haptics.success();
    }
  }, [mode, team]);

  // Deadline-based countdown: stays accurate across slow renders and pauses.
  useEffect(() => {
    if (phase !== 'playing' || paused) return;
    deadlineRef.current = Date.now() + remainingRef.current;
    const interval = setInterval(() => {
      const left = Math.max(0, deadlineRef.current - Date.now());
      remainingRef.current = left;
      setRemainingMs(left);
      const seconds = Math.ceil(left / 1000);
      if (left > 0 && seconds <= 5 && lastTickRef.current !== seconds) {
        lastTickRef.current = seconds;
        playSfx('tick');
      }
      if (left <= 0) {
        clearInterval(interval);
        finishTurn();
      }
    }, 100);
    return () => clearInterval(interval);
  }, [finishTurn, paused, phase]);

  const beginTurn = useCallback((nextTeam: TeamIndex) => {
    const ms = duration * 1000;
    remainingRef.current = ms;
    setRemainingMs(ms);
    lastTickRef.current = -1;
    setPaused(false);
    setTeam(nextTeam);
    setCombo(0);
    setIndex(guessHand(deck.length, mode, nextTeam).start);
    turnClosed.current = false;
    setExhausted(false);
    setPhase('playing');
  }, [duration, deck.length, mode]);

  const startGame = useCallback(() => {
    const pool = shuffleDeck(filterDeck(category));
    if (!guessHand(pool.length, mode, 0).count) return;
    setDeck(pool);
    lastPlayed.current = -1;
    turnClosed.current = false;
    setExhausted(false);
    setIndex(0);
    setScores([0, 0]);
    setLogs([[], []]);
    setCombo(0);
    setSummary(null);
    recordedRef.current = false;
    setTeam(0);
    if (mode === 'solo') {
      const ms = duration * 1000;
      remainingRef.current = ms;
      setRemainingMs(ms);
      lastTickRef.current = -1;
      setPaused(false);
      setPhase('playing');
    } else {
      setPhase('handoff');
    }
  }, [category, duration, mode]);

  const advanceCard = useCallback(() => {
    lastPlayed.current = index;
    const next = nextGuessCard(index, hand.end);
    if (next === null) finishTurn(true);
    else setIndex(next);
  }, [finishTurn, hand.end, index]);

  const card = deck[index];

  const handleCorrect = useCallback(() => {
    if (phase !== 'playing' || paused || !card || turnClosed.current || lastPlayed.current === index) return;
    if (Date.now() >= deadlineRef.current) { finishTurn(); return; }
    setLogs(prev => prev.map((log, i) => (i === team ? [...log, { card, ok: true }] : log)) as [PlayedCard[], PlayedCard[]]);
    setScores(prev => (team === 0 ? [prev[0] + 1, prev[1]] : [prev[0], prev[1] + 1]));
    const nextCombo = combo + 1;
    setCombo(nextCombo);
    if (nextCombo % 5 === 0) feedbackReward(); else feedbackCorrect();
    haptics.medium();
    advanceCard();
  }, [advanceCard, finishTurn, index, card, combo, paused, phase, team]);

  const handlePass = useCallback(() => {
    if (phase !== 'playing' || paused || !card || turnClosed.current || lastPlayed.current === index) return;
    if (Date.now() >= deadlineRef.current) { finishTurn(); return; }
    setLogs(prev => prev.map((log, i) => (i === team ? [...log, { card, ok: false }] : log)) as [PlayedCard[], PlayedCard[]]);
    setCombo(0);
    playSfx('whoosh');
    haptics.light();
    advanceCard();
  }, [advanceCard, finishTurn, index, card, paused, phase, team]);

  const tilt = useTilt(phase==='playing'&&!paused,handleCorrect,handlePass);
  useEffect(()=>{
    if(phase!=='playing')return;
    const pause=()=>{if(document.hidden)setPaused(true)};
    if(typeof document==='undefined')return;
    document.addEventListener('visibilitychange',pause);
    return()=>document.removeEventListener('visibilitychange',pause);
  },[phase]);
  const totalCorrect = scores[0] + scores[1];
  const totalSkipped = logs[0].filter(l => !l.ok).length + logs[1].filter(l => !l.ok).length;

  // Record the round once, when results appear.
  useEffect(() => {
    if (phase !== 'results' || recordedRef.current) return;
    recordedRef.current = true;
    setSummary(retention.recordGuessRound({ correct: totalCorrect, skipped: totalSkipped, mode, category }));
  }, [category, mode, phase, retention, totalCorrect, totalSkipped]);

  // Stopping a round early keeps the points already scored and still records the round:
  // in duel it simply ends the current team's turn and hands over to the other team.
  const stopTurn = () => finishTurn();
  const goSetup = () => { setPaused(false); setPhase('setup'); };
  const catMeta = categoryMeta(category);

  /* ── Playing (immersive) ─────────────────────────────────────── */
  if (phase === 'playing' && card) {
    const seconds = Math.ceil(remainingMs / 1000);
    const ratio = duration > 0 ? remainingMs / (duration * 1000) : 0;
    const low = seconds <= 10;
    const cardCat = categoryMeta(card.category);
    return (
      <SafeAreaView testID="guess-playing" style={styles.safe}>
        <StatusBar barStyle="light-content" />
        <LinearGradient colors={t(low ? ['#2C1020', colors.bg] : ['#0B2138', colors.bg])} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
        <View testID="guess-play-wrap" style={styles.playWrap}>
          <View testID="guess-top" style={styles.playTop}>
            <View style={styles.playBadge}>
              <Icon name={mode === 'duel' ? 'people' : 'stopwatch'} size={15} color={mode === 'duel' ? (team === 0 ? colors.orange : colors.cyan) : colors.cyan} />
              <Text style={styles.playBadgeText}>{t(mode === 'duel' ? teamName(team) : `Solo · ${catMeta.shortLabel}`)}</Text>
            </View>
            <Text style={styles.playBadgeText}>{index - hand.start + 1} / {hand.count}</Text>
            <PressableScale accessibilityRole="button" accessibilityLabel={t("Mettre en pause")} onPress={() => setPaused(true)} sound style={styles.pauseBtn}>
              <Icon name="pause" size={20} color={colors.text} />
            </PressableScale>
          </View>

          <View testID="guess-meta" style={styles.playMetaRow}>
            {mode === 'duel' ? (
              <View style={styles.duelScores}>
                <View style={[styles.duelScorePill, team === 0 && { borderColor: colors.orange, backgroundColor: `${colors.orange}22` }]}>
                  <Text style={[styles.duelTeam, team === 0 && { color: colors.orange }]}>{t("A")}</Text>
                  <Text style={styles.duelScore}>{scores[0]}</Text>
                </View>
                <Text style={styles.duelVs}>{t("VS")}</Text>
                <View style={[styles.duelScorePill, team === 1 && { borderColor: colors.cyan, backgroundColor: `${colors.cyan}22` }]}>
                  <Text style={[styles.duelTeam, team === 1 && { color: colors.cyan }]}>{t("B")}</Text>
                  <Text style={styles.duelScore}>{scores[1]}</Text>
                </View>
              </View>
            ) : (
              <Text style={styles.playHint}>{t("Fais deviner un max de cartes !")}</Text>
            )}
            {combo >= 2 ? (
              <View style={styles.comboChip}>
                <Icon name="flame" size={14} color={colors.orange} />
                <Text style={styles.comboChipText}>{t("Série ×")}{combo}</Text>
              </View>
            ) : null}
          </View>

          <View testID="guess-clock" style={styles.timerBlock}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6 }}>
              <Pulse active={low} scaleTo={1.05}>
                <Text style={[styles.bigTimer, { color: low ? colors.bad : colors.text }]}>{seconds}</Text>
              </Pulse>
              <Text style={styles.bigTimerUnit}>{t("s")}</Text>
            </View>
            {tilt.phase==='ready'&&<Text testID="guess-tilt-guide" style={{color:colors.cyan,textAlign:'center',fontSize:12,fontWeight:'800',marginTop:8}}>{t('↓ Écran vers le sol = deviné · ↑ Écran vers le ciel = passer')}</Text>}
            <ProgressBar value={ratio} color={low ? colors.bad : ratio < 0.4 ? colors.warning : colors.cyan} height={10} trackColor="rgba(255,255,255,0.08)" />
          </View>

          <View testID="guess-stage" style={styles.cardStage}>
            <Reveal key={card.id} offset={22} style={{ width: '100%' }}>
              <View testID="guess-card" style={styles.guessCard}>
                <Halftone color={colors.paperInk} opacity={0.06} rows={5} cols={6} style={{ position: 'absolute', right: -4, bottom: -4, transform: [{ rotate: '-8deg' }] }} />
                <View style={[styles.cardCatTag, { backgroundColor: cardCat.accent }]}>
                  <Icon name={cardCat.icon as IconName} size={13} color="#0B0D18" />
                  <Text style={styles.cardCatText}>{t(cardCat.shortLabel)}</Text>
                </View>
                <Text testID="guess-answer" style={styles.cardAnswer} adjustsFontSizeToFit numberOfLines={3}>{t(card.answer)}</Text>
                <View style={styles.cardDivider} />
                <View style={styles.cardForbiddenHead}>
                  <Icon name="close-circle" size={15} color="#C22A44" />
                  <Text style={styles.cardForbiddenTitle}>{t("MOTS INTERDITS")}</Text>
                </View>
                <View style={styles.forbiddenList}>
                  {card.forbidden.map(word => (
                    <View key={word} style={styles.forbiddenChip}>
                      <Text style={styles.forbiddenText}>{t(word)}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </Reveal>
          </View>

          {tilt.phase==='ready'&&<Text testID="guess-tilt-status" style={{color:colors.cyan,textAlign:'center',fontWeight:'800'}} accessibilityLiveRegion="polite">
            {t(Math.abs(tilt.angle)<18?'↑ Reviens droit entre chaque carte':'↓ Écran vers le sol = deviné · ↑ Écran vers le ciel = passer')}
          </Text>}
          <View testID="guess-actions" style={styles.playActions}>
            <ChunkyButton label={t("Passer")} icon="play-skip-forward" tone="outline" size="lg" onPress={handlePass} style={{ flex: 1 }} />
            <ChunkyButton label={t("Deviné !")} icon="checkmark-circle" tone="mint" size="lg" onPress={t(handleCorrect)} style={{ flex: 1.45 }} />
          </View>
        </View>

        <Modal visible={paused} transparent animationType="fade" onRequestClose={() => setPaused(false)} statusBarTranslucent>
          <View style={styles.modalRoot}>
            <View style={styles.modalCard} accessibilityViewIsModal>
              <Mascot size={78} mood="thinking" bob={false} />
              <Text style={styles.modalTitle}>{t("Pause tactique")}</Text>
              <Text style={styles.modalText}>{t("Le chrono est gelé. Reprends quand ton équipe est prête.")}</Text>
              <View style={{ alignSelf: 'stretch', gap: 9, marginTop: 16 }}>
                <ChunkyButton label={t("Reprendre")} icon="play" onPress={() => setPaused(false)} />
                <ChunkyButton label={t(mode === 'duel' && team === 0 ? 'Passer la main' : 'Terminer la manche')} icon="exit" tone="outline" size="md" onPress={stopTurn} />
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  /* ── Handoff (duel between turns) ────────────────────────────── */
  if (phase === 'handoff') {
    const firstTeamScore = scores[0];
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="light-content" />
        <ScrollView contentContainerStyle={styles.statePage} showsVerticalScrollIndicator={false}>
          <View style={styles.stateInner}>
            <Tag label={t(`Manche ${team + 1} sur 2 · ${hand.count} cartes`)} color={colors.cyan} bg={`${colors.cyan}18`} border={`${colors.cyan}55`} icon="people" />
            <Mascot size={132} mood="hype" />
            <Text style={styles.stateTitle}>{t(team === 0 ? 'Équipe A, à vous de jouer !' : 'Passe le téléphone à l’Équipe B !')}</Text>
            <Text style={styles.stateBody}>
              {t(team === 0
                ? 'Un joueur fait deviner, les autres devinent. Interdit de prononcer les mots barrés, même pour aider.'
                : firstTeamScore > 0
                  ? `L’Équipe A a marqué ${firstTeamScore} carte${firstTeamScore > 1 ? 's' : ''}. À l’Équipe B de faire mieux en ${duration} secondes !`
                  : `L’Équipe A n’a pas marqué. L’Équipe B peut prendre la tête en ${duration} secondes !`)}
            </Text>
            <View style={styles.handoffScore}>
              <View style={[styles.handoffTeam, team === 0 && { borderColor: colors.orange, backgroundColor: `${colors.orange}18` }]}>
                <Text style={[styles.handoffTeamName, { color: colors.orange }]}>{t("ÉQUIPE A")}</Text>
                <Text style={styles.handoffTeamScore}>{scores[0]}</Text>
              </View>
              <Text style={styles.duelVs}>{t("VS")}</Text>
              <View style={[styles.handoffTeam, team === 1 && { borderColor: colors.cyan, backgroundColor: `${colors.cyan}18` }]}>
                <Text style={[styles.handoffTeamName, { color: colors.cyan }]}>{t("ÉQUIPE B")}</Text>
                <Text style={styles.handoffTeamScore}>{scores[1]}</Text>
              </View>
            </View>
            <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 22 }}>
              <ChunkyButton label={t(`C’est parti, Équipe ${team === 0 ? 'A' : 'B'} !`)} icon="play" onPress={() => beginTurn(team)} />
              <ChunkyButton label={t("Retour aux réglages")} icon="settings" tone="outline" size="md" onPress={goSetup} />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* ── Results ─────────────────────────────────────────────────── */
  if (phase === 'results') {
    const duel = mode === 'duel';
    const winner: TeamIndex | 'tie' = scores[0] === scores[1] ? 'tie' : scores[0] > scores[1] ? 0 : 1;
    const mood: MascotMood = totalCorrect >= 8 ? 'hype' : totalCorrect >= 3 ? 'happy' : 'thinking';
    const resultTitle = duel
      ? winner === 'tie' ? 'Égalité parfaite !' : `${teamName(winner)} remporte le duel !`
      : totalCorrect >= 8 ? 'Cartes en feu !' : totalCorrect >= 3 ? 'Belle manche !' : 'On se réchauffe !';
    const played = duel ? [...logs[0].map(l => ({ ...l, who: 'A' })), ...logs[1].map(l => ({ ...l, who: 'B' }))] : logs[0].map(l => ({ ...l, who: '' }));
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="light-content" />
        <ScrollView contentContainerStyle={styles.statePage} showsVerticalScrollIndicator={false}>
          <View style={styles.stateInner}>
            <Tag label={t(exhausted ? "Pioche terminée" : "Manche terminée")} color={colors.cyan} bg={`${colors.cyan}18`} border={`${colors.cyan}55`} icon="flag" />
            <Mascot size={116} mood={mood} />
            <Text style={styles.stateTitle}>{t(resultTitle)}</Text>
            <Text style={styles.stateBody}>
              {t(mode === 'solo' ? `${catMeta.label} · ${duration} s · ${totalCorrect} carte${totalCorrect > 1 ? 's' : ''} devinée${totalCorrect > 1 ? 's' : ''}` : `Équipe A : ${scores[0]} · Équipe B : ${scores[1]} · ${duration} s par manche`)}
            </Text>

            <LinearGradient colors={['#16254A', '#251B4F', '#34152D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.resultCard, { borderColor: `${colors.cyan}55` }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.resultBig}>{t(totalCorrect)}</Text>
                  <Text style={styles.resultLabel}>{t("CARTES DEVINÉES")}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Tag label={t(`${totalSkipped} passé${totalSkipped > 1 ? 's' : ''}`)} color={colors.textMuted} bg="rgba(6,10,20,0.5)" border={colors.lineStrong} icon="play-skip-forward" />
                  {!duel ? <Tag label={t(`Record perso : ${retention.state.stats.bestGuessScore}`)} color={colors.gold} bg="rgba(6,10,20,0.5)" border={`${colors.gold}55`} icon="trophy" /> : null}
                </View>
              </View>
              {duel ? (
                <View style={{ marginTop: 13, gap: 9 }}>
                  {([0, 1] as TeamIndex[]).map(teamIndex => {
                    const max = Math.max(1, scores[0], scores[1]);
                    return (
                      <View key={teamIndex}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                          <Text style={[styles.breakdownTeam, { color: teamIndex === 0 ? colors.orange : colors.cyan }]}>{teamName(teamIndex)}</Text>
                          <Text style={styles.breakdownScore}>{scores[teamIndex]} {t("carte")}{t(scores[teamIndex] > 1 ? 's' : '')}</Text>
                        </View>
                        <ProgressBar value={scores[teamIndex] / max} color={teamIndex === 0 ? colors.orange : colors.cyan} height={8} trackColor="rgba(255,255,255,0.08)" />
                      </View>
                    );
                  })}
                </View>
              ) : null}
              {summary ? (
                <View style={styles.resultRewards}>
                  <Tag label={t(`+${summary.xpGain} XP`)} color={colors.blue} bg={`${colors.blue}1A`} border={`${colors.blue}55`} icon="flash" />
                  <Tag label={t(`+${summary.gemsGain} gemmes`)} color={colors.cyan} bg={`${colors.cyan}1A`} border={`${colors.cyan}55`} icon="diamond" />
                  {summary.levelAfter > summary.levelBefore ? <Tag label={t(`Niveau ${summary.levelAfter} !`)} color={colors.gold} bg={`${colors.gold}1A`} border={`${colors.gold}55`} icon="star" /> : null}
                  {summary.newBadges.map(badge => (
                    <Tag key={badge.id} label={badge.name} color={badge.accent} bg={`${badge.accent}1A`} border={`${badge.accent}55`} icon="ribbon" />
                  ))}
                </View>
              ) : null}
            </LinearGradient>

            {played.length > 0 ? (
              <View style={{ alignSelf: 'stretch', marginTop: 14 }}>
                <SectionHeader title={t("Cartes de la manche")} subtitle={t(`${played.length} carte${played.length > 1 ? 's' : ''} jouée${played.length > 1 ? 's' : ''}`)} icon="albums" accent={colors.violet} />
                <View style={{ gap: 7 }}>
                  {played.map((entry, i) => (
                    <View key={`${entry.card.id}-${i}`} style={styles.playedRow}>
                      <View style={[styles.playedIcon, { backgroundColor: entry.ok ? `${colors.good}22` : `${colors.bad}22` }]}>
                        <Icon name={entry.ok ? 'checkmark' : 'close'} size={15} color={entry.ok ? colors.good : colors.bad} />
                      </View>
                      <Text style={styles.playedAnswer} numberOfLines={1}>{t(entry.card.answer)}</Text>
                      {duel ? <Text style={[styles.playedTeam, { color: entry.who === 'A' ? colors.orange : colors.cyan }]}>{t("Éq. ")}{entry.who}</Text> : null}
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 20 }}>
              <ChunkyButton label={t("Rejouer")} icon="refresh" onPress={startGame} />
              <ChunkyButton label={t("Changer de configuration")} icon="options" tone="outline" size="md" onPress={goSetup} />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* ── Setup ───────────────────────────────────────────────────── */
  const deckCount = guessHand(countCards(category), mode, 0).count;
  const best = retention.state.stats.bestGuessScore;
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <View style={styles.inner}>
          <Reveal style={styles.setupHead}>
            <View style={{ flex: 1 }}>
              <Tag label={t("Jeu local · hors ligne")} color={colors.cyan} bg={`${colors.cyan}14`} border={`${colors.cyan}44`} icon="cloud-offline" />
              <Text style={styles.setupTitle}>{t("Guess Up")}</Text>
              <Text style={styles.setupSub}>{t("Fais deviner un max de cartes sans prononcer les mots interdits. Le chrono ne pardonne rien.")}</Text>
              {best > 0 ? <Tag label={t(`Ton record solo : ${best} cartes`)} color={colors.gold} bg={`${colors.gold}14`} border={`${colors.gold}44`} icon="trophy" style={{ marginTop: 9 }} /> : null}
            </View>
            <Mascot size={92} mood="happy" />
          </Reveal>

          <View style={{padding:16,borderRadius:18,backgroundColor:colors.surface,marginBottom:20,gap:10}}>
            <Text style={{color:colors.text,fontWeight:'900',fontSize:18}}>{t("Jouer en inclinant le téléphone")}</Text>
            <Text style={{color:colors.textMuted}}>{t("Tiens l’écran vertical vers tes amis. Baisse l’écran vers le sol pour valider, lève-le vers le ciel pour passer. Reviens droit entre deux cartes.")}</Text>
            <ChunkyButton label={t(tilt.phase==='ready'?'Inclinaison activée':tilt.phase==='waiting'?'Tiens le téléphone droit…':'Activer l’inclinaison')} icon="phone-portrait" size="md" onPress={()=>void tilt.enable()}/>
            {(tilt.phase==='denied'||tilt.phase==='unavailable')&&<Text accessibilityRole="alert" style={{color:colors.warning}}>{t("Capteurs indisponibles. Utilise les boutons. L’inclinaison nécessite HTTPS ou une application compatible.")}</Text>}
          </View>
          <SectionHeader title={t("Mode de jeu")} subtitle={t("Seul contre le chrono ou à deux équipes")} icon="game-controller" accent={colors.cyan} />
          <View style={styles.modeRow}>
            {([
              { id: 'solo' as GuessMode, title: 'Solo chrono', sub: '1 manche, 1 record à battre', icon: 'stopwatch' as IconName, accent: colors.cyan },
              { id: 'duel' as GuessMode, title: 'Duel 2 équipes', sub: 'Le téléphone passe de main en main', icon: 'people' as IconName, accent: colors.orange },
            ]).map(option => {
              const active = mode === option.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  aria-checked={active}
                  accessibilityLabel={t(`Mode ${option.title}`)}
                  onPress={() => { playSfx('tap'); setMode(option.id); }}
                  style={[styles.modeCard, active && { borderColor: option.accent, backgroundColor: `${option.accent}16` }]}
                >
                  <IconMedallion name={option.icon} size={40} accent={option.accent} />
                  <Text style={styles.modeName}>{t(option.title)}</Text>
                  <Text style={styles.modeDesc}>{option.sub}</Text>
                  <View style={[styles.radioDot, active && { borderColor: option.accent }]}>
                    {t(active ? <View style={[styles.radioFill, { backgroundColor: option.accent }]} /> : null)}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <SectionHeader title={t("Durée d’une manche")} subtitle={t("Choisis le rythme de la partie")} icon="stopwatch" accent={colors.gold} />
          <View style={styles.chipRow} accessibilityRole="radiogroup">
            {GUESS_DURATIONS.map(value => {
              const active = duration === value;
              const meta = DURATION_META[value];
              return (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  aria-checked={active}
                  accessibilityLabel={t(`${value} secondes, ${meta.hint}`)}
                  onPress={() => { playSfx('tap'); setDuration(value); }}
                  style={[styles.durationChip, active && { borderColor: colors.gold, backgroundColor: `${colors.gold}1C` }]}
                >
                  <Text style={[styles.durationValue, active && { color: colors.gold }]}>{t(meta.label)}</Text>
                  <Text style={styles.durationHint}>{t(meta.hint)}</Text>
                </Pressable>
              );
            })}
          </View>

          <SectionHeader title={t("Catégories")} subtitle={t(`${deckCount} cartes ${mode === 'duel' ? 'par équipe' : 'dans la pioche'}`)} icon="albums" accent={colors.violet} />
          <View style={styles.catWrap} accessibilityRole="radiogroup">
            {GUESS_CATEGORIES.map(item => {
              const active = category === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="radio"
                  aria-checked={active}
                  accessibilityLabel={t(`${item.label}, ${countCards(item.id)} cartes`)}
                  onPress={() => { playSfx('tap'); setCategory(item.id); }}
                  style={[styles.catChip, active && { borderColor: item.accent, backgroundColor: `${item.accent}1E` }]}
                >
                  <Icon name={item.icon as IconName} size={16} color={active ? item.accent : colors.textMuted} />
                  <View>
                    <Text style={[styles.catLabel, active && { color: colors.text }]}>{t(item.label)}</Text>
                    <Text style={styles.catCount}>{countCards(item.id)} {t("cartes")}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.rulesCard}>
            <Text style={styles.sectionLabel}>{t("RÈGLES EXPRESS")}</Text>
            {[
              { icon: 'megaphone' as IconName, text: 'Un joueur fait deviner, les autres proposent.' },
              { icon: 'close-circle' as IconName, text: 'Interdit de dire les mots barrés ou leurs dérivés.' },
              { icon: 'checkmark-circle' as IconName, text: '1 carte devinée = 1 point. Passer ne coûte rien.' },
            ].map(rule => (
              <View key={rule.text} style={styles.ruleRow}>
                <View style={styles.ruleIcon}><Icon name={rule.icon} size={15} color={colors.cyan} /></View>
                <Text style={styles.ruleText}>{rule.text}</Text>
              </View>
            ))}
          </View>

          <View style={{ marginTop: 16 }}>
            <ChunkyButton
              label={t("Lancer la manche")}
              icon="play"
              sublabel={t(`${mode === 'solo' ? 'Solo chrono' : 'Duel 2 équipes'} · ${duration} s · ${catMeta.shortLabel} (${deckCount} cartes)`)}
              onPress={startGame}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 28 },
  inner: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  statePage: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 34, paddingBottom: 34 },
  stateInner: { width: '100%', maxWidth: 520, alignSelf: 'center', alignItems: 'center' },
  stateTitle: { color: colors.text, fontSize: 26, lineHeight: 32, fontWeight: '900', textAlign: 'center', letterSpacing: -0.4, marginTop: 8 },
  stateBody: { color: colors.textMuted, fontSize: 14.5, lineHeight: 22, fontWeight: '600', textAlign: 'center', marginTop: 10, maxWidth: 400 },

  setupHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18 },
  setupTitle: { color: colors.text, fontSize: 34, lineHeight: 38, fontWeight: '900', letterSpacing: -0.8, marginTop: 10 },
  setupSub: { color: colors.textMuted, fontSize: 13.5, lineHeight: 20, fontWeight: '600', marginTop: 6, maxWidth: 330 },
  modeRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  modeCard: { flex: 1, backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1.5, borderColor: colors.line, padding: 13, minHeight: 148 },
  modeName: { color: colors.text, fontSize: 15.5, fontWeight: '900', marginTop: 10 },
  modeDesc: { color: colors.textMuted, fontSize: 11.5, lineHeight: 16, fontWeight: '600', marginTop: 3, paddingRight: 18 },
  radioDot: { position: 'absolute', top: 12, right: 12, width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  radioFill: { width: 10, height: 10, borderRadius: 5 },
  chipRow: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  durationChip: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.line, minHeight: 58 },
  durationValue: { color: colors.text, fontSize: 16, fontWeight: '900' },
  durationHint: { color: colors.textMuted, fontSize: 11, fontWeight: '700', marginTop: 2 },
  catWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  catChip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.line, borderRadius: radii.md, paddingVertical: 9, paddingHorizontal: 12, minHeight: 54, width: '48%', flexGrow: 1 },
  catLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '900' },
  catCount: { color: colors.textDim, fontSize: 10.5, fontWeight: '700', marginTop: 1 },
  rulesCard: { marginTop: 14, backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 10 },
  sectionLabel: { color: colors.textMuted, fontSize: 10.5, fontWeight: '900', letterSpacing: 1.3 },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ruleIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: `${colors.cyan}18`, alignItems: 'center', justifyContent: 'center' },
  ruleText: { flex: 1, color: colors.text, fontSize: 13, lineHeight: 18, fontWeight: '600' },

  playWrap: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 },
  playTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  playBadge: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.surface, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, height: 38 },
  playBadgeText: { color: colors.text, fontSize: 13, fontWeight: '900' },
  pauseBtn: { width: 42, height: 42, borderRadius: 15, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  playMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, minHeight: 36, gap: 8 },
  playHint: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  duelScores: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  duelScorePill: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radii.pill, paddingHorizontal: 12, height: 36 },
  duelTeam: { color: colors.textMuted, fontSize: 12, fontWeight: '900' },
  duelScore: { color: colors.text, fontSize: 16, fontWeight: '900' },
  duelVs: { color: colors.textDim, fontSize: 11, fontWeight: '900' },
  comboChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#2B170C', borderWidth: 1, borderColor: `${colors.orange}66`, borderRadius: radii.pill, paddingHorizontal: 10, height: 32 },
  comboChipText: { color: colors.orange, fontSize: 12, fontWeight: '900' },
  timerBlock: { marginTop: 8, alignItems: 'stretch' },
  bigTimer: { fontSize: 44, lineHeight: 48, fontWeight: '900', fontVariant: ['tabular-nums'], textAlign: 'center' },
  bigTimerUnit: { color: colors.textMuted, fontSize: 17, fontWeight: '800' },
  cardStage: { flex: 1, justifyContent: 'center', paddingVertical: 14, minHeight: 290 },
  guessCard: { width: '100%', backgroundColor: colors.paper, borderRadius: 28, paddingVertical: 22, paddingHorizontal: 18, alignItems: 'center', overflow: 'hidden', borderWidth: 3, borderColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 20, shadowOffset: { width: 0, height: 12 }, elevation: 10 },
  cardCatTag: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radii.pill, paddingHorizontal: 11, paddingVertical: 5 },
  cardCatText: { color: '#0B0D18', fontSize: 11, fontWeight: '900', letterSpacing: 0.6, textTransform: 'uppercase' },
  cardAnswer: { color: colors.paperInk, fontSize: 36, lineHeight: 42, fontWeight: '900', textAlign: 'center', letterSpacing: -0.8, marginTop: 14 },
  cardDivider: { height: 2, backgroundColor: 'rgba(26,18,12,0.12)', alignSelf: 'stretch', marginVertical: 16 },
  cardForbiddenHead: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 9 },
  cardForbiddenTitle: { color: '#C22A44', fontSize: 11, fontWeight: '900', letterSpacing: 1.6 },
  forbiddenList: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  forbiddenChip: { borderWidth: 2, borderColor: '#D6455E', borderRadius: radii.sm, paddingHorizontal: 13, paddingVertical: 7, backgroundColor: 'rgba(214,69,94,0.08)' },
  forbiddenText: { color: '#A31F37', fontSize: 15.5, fontWeight: '900', textDecorationLine: 'line-through' },
  playActions: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },

  modalRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22, backgroundColor: 'rgba(2,5,12,0.82)' },
  modalCard: { width: '100%', maxWidth: 400, alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.xl, borderWidth: 1, borderColor: colors.lineStrong, padding: 20, ...elevation.floating },
  modalTitle: { color: colors.text, fontSize: 22, fontWeight: '900', marginTop: 8 },
  modalText: { color: colors.textMuted, fontSize: 13.5, lineHeight: 20, fontWeight: '600', textAlign: 'center', marginTop: 8 },

  handoffScore: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20, alignSelf: 'stretch' },
  handoffTeam: { flex: 1, alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.line, borderRadius: radii.lg, paddingVertical: 13 },
  handoffTeamName: { fontSize: 11, fontWeight: '900', letterSpacing: 1.4 },
  handoffTeamScore: { color: colors.text, fontSize: 32, fontWeight: '900', marginTop: 2 },

  resultCard: { alignSelf: 'stretch', borderRadius: radii.xl, borderWidth: 1.5, padding: 16, marginTop: 18, overflow: 'hidden' },
  resultBig: { color: colors.text, fontSize: 58, lineHeight: 62, fontWeight: '900', letterSpacing: -1 },
  resultLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '900', letterSpacing: 1.6 },
  breakdownTeam: { fontSize: 12.5, fontWeight: '900' },
  breakdownScore: { color: colors.text, fontSize: 12.5, fontWeight: '800' },
  resultRewards: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 },
  playedRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radii.sm, paddingVertical: 9, paddingHorizontal: 11, minHeight: 46 },
  playedIcon: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  playedAnswer: { flex: 1, color: colors.text, fontSize: 13.5, fontWeight: '800' },
  playedTeam: { fontSize: 11, fontWeight: '900' },
});
