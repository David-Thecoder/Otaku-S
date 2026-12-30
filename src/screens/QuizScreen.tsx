import {useLocale} from '../i18n/Locale';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, elevation, radii } from '../design/tokens';
import { Confetti } from '../components/Confetti';
import { Mascot, type MascotMood } from '../components/Mascot';
import {
  ChunkyButton, Halftone, Icon, IconName, PressableScale, ProgressBar, Pulse, Reveal, Tag, useCountUp,
} from '../components/ui';
import { liveQuizBackend } from '../features/quiz/backends';
import { difficultyLabel, timerTone } from '../features/quiz/presentation';
import type { AnswerFeedback, Difficulty, Option, QuizBackend, QuizQuestion } from '../features/quiz/types';
import { useQuizFlowController } from '../features/quiz/useQuizFlowController';
import type { CompletionSummary } from '../features/retention/engine';
import { useRetention } from '../features/retention/RetentionProvider';
import { useAppReducedMotion } from '../design/MotionContext';
import { feedbackCorrect, feedbackTick, feedbackWrong, haptics, playSfx } from '../lib/feedback';
import { QuizResultScreen } from './QuizResultScreen';

interface Props {
  daily?: boolean;
  difficulty?: Difficulty;
  sessionId?: string;
  backend?: QuizBackend;
  onExit: () => void;
  onOpenLeaderboard?: () => void;
  onRematch?: () => void;
  onGoHome?: () => void;
}

const OPTION_LETTERS: Option[] = ['A', 'B', 'C', 'D'];

export function QuizScreen({ difficulty = 'medium', daily = false, sessionId, backend = liveQuizBackend, onExit, onOpenLeaderboard, onRematch, onGoHome }: Props) {
  const {t}=useLocale();

  const quiz = useQuizFlowController(difficulty, sessionId, { backend });
  const retention = useRetention();
  const reduced = useAppReducedMotion();
  const scrollRef = useRef<ScrollView>(null);
  const appliedRef = useRef<string | undefined>(undefined);
  const handledFeedbackRef = useRef<string | undefined>(undefined);
  const lastFairPlayRef = useRef(0);
  const [summary, setSummary] = useState<CompletionSummary | null>(null);
  const [burst, setBurst] = useState(0);
  const [showExit, setShowExit] = useState(false);
  const { start } = quiz;

  useEffect(() => { void start(); }, [start]);

  // Apply the official (or simulated-official) result to the local engagement layer exactly once per session.
  useEffect(() => {
    const result = quiz.result;
    if (!result) return;
    const key = result.score.quiz_session_id ?? `quiz-${result.score.total_points}-${result.score.correct_answers}-${result.score.best_streak}`;
    if (appliedRef.current === key) return;
    appliedRef.current = key;
    setSummary(retention.completeQuiz(result, difficulty));
  }, [difficulty, quiz.result, retention]);

  // Emotional feedback: sound, haptics, confetti burst.
  useEffect(() => {
    const { phase, feedback, question } = quiz;
    if (!question || !feedback) return;
    const isResultPhase = phase === 'feedback' || phase === 'timeout';
    if (!isResultPhase) return;
    const key = `${question.question_id}:${phase}`;
    if (handledFeedbackRef.current === key) return;
    handledFeedbackRef.current = key;
    if (feedback.is_correct) {
      feedbackCorrect();
      setBurst(value => value + 1);
    } else {
      feedbackWrong();
    }
  }, [quiz]);

  useEffect(() => {
    const { phase, secondsLeft, question } = quiz;
    if (phase !== 'question' || secondsLeft > 3 || secondsLeft <= 0) return;
    feedbackTick();
  }, [quiz.phase, quiz.secondsLeft]);

  // Fair Play warning toast when a strike is recorded.
  useEffect(() => {
    if (quiz.fairPlayCount > lastFairPlayRef.current) {
      lastFairPlayRef.current = quiz.fairPlayCount;
      haptics.warning();
      retention.notify(`Fair Play · sortie ${quiz.fairPlayCount}/3`, {
        message: quiz.fairPlayCount >= 2 ? 'Encore une sortie et la manche sera annulée.' : 'Reste dans l’app pendant la partie pour garder ton score officiel.',
        tone: 'warn',
        icon: 'shield-half',
      });
    }
  }, [quiz.fairPlayCount, retention]);

  // Keep the feedback panel and CTA visible on small screens.
  useEffect(() => {
    if (quiz.phase === 'feedback' || quiz.phase === 'timeout') {
      const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: !reduced }), 90);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [quiz.phase, quiz.question?.question_id, reduced]);

  const replay = useCallback(() => {
    appliedRef.current = undefined;
    handledFeedbackRef.current = undefined;
    lastFairPlayRef.current = 0;
    setSummary(null);
    setBurst(0);
    void start();
  }, [start]);

  if (quiz.phase === 'finished' && quiz.result) {
    return (
      <QuizResultScreen
        result={quiz.result}
        summary={summary}
        difficulty={difficulty}
        onReplay={replay}
        onRematch={onRematch}
        onGoHome={onGoHome}
        onOpenLeaderboard={onOpenLeaderboard}
      />
    );
  }

  if (Platform.OS === 'web' && quiz.question && !['loading','idle','error'].includes(quiz.phase)) {
    const { Play } = require('../studio/Play') as typeof import('../studio/Play');
    return <Play quiz={quiz} onExit={onExit} daily={daily} />;
  }

  if (quiz.phase === 'loading' || quiz.phase === 'idle') {
    const finishing = Boolean(appliedRef.current || quiz.score > 0);
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="light-content" />
        <View style={styles.stateWrap}>
          <Mascot size={132} mood="thinking" />
          <Text style={styles.stateTitle}>{t(finishing ? 'Calcul du score…' : 'Préparation de l’arène…')}</Text>
          <Text style={styles.stateBody}>{t(finishing ? 'Le serveur additionne réponses, rapidité et séries.' : 'On mélange les questions et on cale le chrono.')}</Text>
          <View style={styles.loaderTrack}><ActivityIndicator color={colors.orange} /><Text style={styles.loaderText}>{t("Connexion au chrono")}</Text></View>
        </View>
      </SafeAreaView>
    );
  }

  if (quiz.phase === 'error') {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="light-content" />
        <View style={styles.stateWrap}>
          <Mascot size={132} mood="sad" />
          <Text style={styles.stateTitle}>{t("La partie s’est interrompue")}</Text>
          <Text style={styles.stateBody}>{quiz.error ?? 'Impossible de charger la question.'}</Text>
          <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 8, width: '100%', maxWidth: 360 }}>
            <ChunkyButton label={t("Réessayer")} icon="refresh" onPress={() => void quiz.start()} />
            <ChunkyButton label={t("Retour")} icon="arrow-back" tone="outline" onPress={onExit} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (!quiz.question) return null;

  const q = quiz.question;
  const options: Array<[Option, string]> = [['A', q.option_a], ['B', q.option_b], ['C', q.option_c], ['D', q.option_d]];
  const locked = quiz.phase !== 'question';
  const showFeedback = (quiz.phase === 'feedback' || quiz.phase === 'timeout' || quiz.phase === 'advancing') && Boolean(quiz.feedback);
  const tone = timerTone(quiz.secondsLeft);
  const toneColor = tone === 'danger' ? colors.bad : tone === 'warning' ? colors.warning : colors.blue;
  const isLast = q.question_order === quiz.questionCount;
  const correctText = q[`option_${(quiz.feedback?.correct_option ?? 'A').toLowerCase()}` as 'option_a' | 'option_b' | 'option_c' | 'option_d'];
  const currentCardFeedback: AnswerFeedback | undefined = quiz.feedback;
  const combo = currentCardFeedback?.streak_bonus ? Math.round(currentCardFeedback.streak_bonus / 50) * 2 + 1 : 0;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView ref={scrollRef} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.content}>
          {/* Header */}
          <View style={styles.topBar}>
            <PressableScale accessibilityRole="button" accessibilityLabel={t("Quitter la partie")} onPress={() => setShowExit(true)} sound style={styles.exitBtn}>
              <Icon name="close" size={20} color={colors.textMuted} />
            </PressableScale>
            <View style={{ flex: 1 }}>
              <View style={styles.topMeta}>
                <Text style={styles.topTitle}>{t("Question ")}{q.question_order} {t("sur ")}{quiz.questionCount}</Text>
                <Text style={[styles.topDifficulty, daily && { color: colors.cyan }]}>{t(daily ? 'Défi du jour' : difficultyLabel(q.difficulty))}</Text>
              </View>
              <View style={styles.segments} accessibilityLabel={t(`Progression ${q.question_order} sur ${quiz.questionCount}`)}>
                {Array.from({ length: quiz.questionCount }).map((_, index) => {
                  const position = index + 1;
                  const done = position < q.question_order;
                  const current = position === q.question_order;
                  const good = current && showFeedback && currentCardFeedback?.is_correct;
                  const bad = current && showFeedback && currentCardFeedback && !currentCardFeedback.is_correct;
                  return (
                    <View
                      key={index}
                      style={[
                        styles.segment,
                        done && styles.segmentDone,
                        current && { backgroundColor: `${colors.orange}66` },
                        good && { backgroundColor: colors.good },
                        bad && { backgroundColor: colors.bad },
                      ]}
                    />
                  );
                })}
              </View>
            </View>
            <View style={styles.scoreChip}>
              <Icon name="flash" size={14} color={colors.gold} />
              <Text style={styles.scoreChipText}>{quiz.score.toLocaleString('fr-FR')}</Text>
            </View>
          </View>

          {/* Meta row: theme, difficulty, fair play */}
          <View style={styles.metaRow}>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', flex: 1 }}>
              <Tag label={q.theme.replace(/_/g, ' ')} color={colors.cyan} bg={`${colors.cyan}14`} border={`${colors.cyan}3A`} icon="pricetag" />
            </View>
            <View style={styles.fairPlay} accessibilityLabel={t(`Fair Play, ${quiz.fairPlayCount} sortie sur 3`)}>
              <Icon name="shield-checkmark" size={13} color={quiz.fairPlayCount >= 2 ? colors.warning : colors.textMuted} />
              <Text style={[styles.fairText, quiz.fairPlayCount >= 2 && { color: colors.warning }]}>{t("Fair Play")}</Text>
              {[0, 1, 2].map(index => (
                <View key={index} style={[styles.fairDot, index < quiz.fairPlayCount && styles.fairDotOn]} />
              ))}
            </View>
          </View>

          {/* Timer */}
          <View style={styles.timerRow}>
            <Pulse active={tone === 'danger' && quiz.phase === 'question'} scaleTo={1.06}>
              <View style={[styles.timerPill, { borderColor: toneColor, backgroundColor: tone === 'danger' ? '#341622' : tone === 'warning' ? '#30240F' : '#0F223D' }]}>
                <Icon name="stopwatch" size={18} color={toneColor} />
                <Text style={[styles.timerValue, { color: tone === 'normal' ? colors.text : toneColor }]}>{quiz.secondsLeft}</Text>
                <Text style={styles.timerUnit}>{t("sec")}</Text>
              </View>
            </Pulse>
            <View style={{ flex: 1 }}>
              <ProgressBar value={quiz.secondsLeft / 30} color={toneColor} height={9} trackColor="rgba(255,255,255,0.07)" />
              <Text style={styles.timerHint}>
                {t(showFeedback && currentCardFeedback?.is_correct ? `+${currentCardFeedback.speed_bonus} pts de rapidité (temps serveur)` : 'Le bonus rapidité = secondes restantes côté serveur')}
              </Text>
            </View>
          </View>

          {/* Question card */}
          <View style={styles.questionShadow}>
            <LinearGradient colors={['#17284A', '#141B36', '#1B1638']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.questionCard}>
              <Halftone color={colors.orange} opacity={0.12} rows={5} cols={6} style={{ position: 'absolute', right: -4, bottom: -4, transform: [{ rotate: '-8deg' }] }} />
              <Confetti burstKey={t(`${q.question_id}-${burst}`)} count={t(showFeedback && quiz.feedback?.is_correct ? 34 : 0)} />
              <Reveal key={q.question_id}>
                <Text style={styles.questionIndex}>{t("QUESTION ")}{String(q.question_order).padStart(2, '0')}</Text>
                <Text style={styles.questionText}>{t(q.question_text)}</Text>
              </Reveal>
            </LinearGradient>
          </View>

          {/* Answers */}
          <View accessibilityRole="radiogroup" style={styles.answers}>
            {options.map(([letter, label]) => {
              const isCorrectOption = showFeedback && quiz.feedback?.correct_option === letter;
              const isWrongPick = showFeedback && !quiz.feedback?.is_correct && quiz.selectedOption === letter;
              const isSelected = quiz.selectedOption === letter;
              const isSubmittingThis = quiz.phase === 'submitting' && isSelected;
              const dimmed = showFeedback && !isCorrectOption && !isWrongPick;
              return (
                <PressableScale
                  key={letter}
                  accessibilityRole="radio"
                  accessibilityLabel={t(`Réponse ${letter}, ${label}`)}
                  disabled={locked}
                  scaleTo={0.98}
                  sound={false}
                  onPress={() => void quiz.choose(letter)}
                  style={[
                    styles.answer,
                    isSelected && quiz.phase === 'submitting' && { borderColor: colors.blue, backgroundColor: '#132843' },
                    isCorrectOption && styles.answerGood,
                    isWrongPick && styles.answerBad,
                    dimmed && { opacity: 0.5 },
                  ]}
                >
                  <View style={[styles.letterBox, isCorrectOption && { backgroundColor: colors.good }, isWrongPick && { backgroundColor: colors.bad }, isSubmittingThis && { backgroundColor: colors.blue }]}>
                    {t(isSubmittingThis ? (
                      <ActivityIndicator size="small" color="#06121F" />
                    ) : isCorrectOption ? (
                      <Icon name="checkmark" size={20} color="#06170D" />
                    ) : isWrongPick ? (
                      <Icon name="close" size={20} color="#FFFFFF" />
                    ) : (
                      <Text style={styles.letterText}>{letter}</Text>
                    ))}
                  </View>
                  <Text style={[styles.answerText, isCorrectOption && { color: '#D9FFE9' }, isWrongPick && { color: '#FFE0E5' }]}>{t(label)}</Text>
                  {t(isCorrectOption ? <Icon name="checkmark-circle" size={20} color={colors.good} /> : null)}
                  {t(isWrongPick ? <Icon name="close-circle" size={20} color={colors.bad} /> : null)}
                </PressableScale>
              );
            })}
          </View>

          {quiz.phase === 'submitting' ? (
            <View style={styles.serverRow} accessibilityLiveRegion="polite">
              <ActivityIndicator color={colors.blue} size="small" />
              <Text style={styles.serverText}>{t("Validation serveur…")}</Text>
            </View>
          ) : null}

          {/* Timeout awaiting server acknowledgement */}
          {quiz.phase === 'timeout' && !quiz.feedback ? (
            <View style={styles.serverRow} accessibilityLiveRegion="polite">
              <ActivityIndicator color={colors.orange} size="small" />
              <Text style={styles.serverText}>{t("Temps écoulé · vérification du chrono serveur…")}</Text>
            </View>
          ) : null}

          {/* Feedback panel */}
          {showFeedback && quiz.feedback ? (
            <View
              accessibilityLiveRegion="polite"
              style={[styles.feedbackCard, quiz.feedback.is_correct ? { borderColor: `${colors.good}88`, backgroundColor: '#0B2419' } : { borderColor: `${colors.bad}77`, backgroundColor: '#2A1119' }]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Mascot size={58} mood={quiz.feedback.is_correct ? 'hype' : 'sad'} bob={false} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.feedbackTitle, { color: quiz.feedback.is_correct ? colors.good : '#FFB3BE' }]}>
                    {t(quiz.phase === 'timeout' ? 'Temps écoulé !' : quiz.feedback.is_correct ? (isLast ? 'Sans faute, dernière ligne droite !' : 'Bonne réponse !') : 'Raté, mais tu sais maintenant !')}
                  </Text>
                  <Text style={styles.feedbackSub}>
                    {t(quiz.feedback.is_correct
                      ? quiz.feedback.message
                      : `La bonne réponse était ${quiz.feedback.correct_option} · ${correctText}`)}
                  </Text>
                  {t(!quiz.feedback.is_correct && quiz.feedback.message ? (
                    <Text style={styles.feedbackInsight}>{quiz.feedback.message}</Text>
                  ) : null)}
                </View>
              </View>

              {quiz.feedback.is_correct ? (
                <View style={styles.breakdown}>
                  <Tag label={t(`+${quiz.feedback.base_points} base`)} color={colors.blue} bg="rgba(6,10,20,0.5)" border={`${colors.blue}55`} icon="checkmark-circle" />
                  <Tag label={t(`+${quiz.feedback.speed_bonus} rapidité`)} color={colors.cyan} bg="rgba(6,10,20,0.5)" border={`${colors.cyan}55`} icon="stopwatch" />
                  {quiz.feedback.streak_bonus > 0 ? (
                    <Tag label={t(`+${quiz.feedback.streak_bonus} série${combo ? ` ×${combo}` : ''}`)} color={colors.orange} bg="rgba(6,10,20,0.5)" border={`${colors.orange}66`} icon="flame" />
                  ) : null}
                  <View style={styles.totalPill}>
                    <Text style={styles.totalPillText}>+{quiz.feedback.total_points} {t("pts")}</Text>
                  </View>
                </View>
              ) : (
                <View style={styles.breakdown}>
                  <Tag label={t("Série remise à zéro")} color={colors.textMuted} bg="rgba(6,10,20,0.5)" border={colors.lineStrong} icon="flame-outline" />
                  <Tag label={t("0 pt sur cette question")} color={colors.textMuted} bg="rgba(6,10,20,0.5)" border={colors.lineStrong} />
                </View>
              )}

              <View style={{ marginTop: 12 }}>
                <ChunkyButton
                  label={t(isLast ? 'Voir mes résultats' : 'Question suivante')}
                  icon={isLast ? 'trophy' : 'arrow-forward'}
                  tone={quiz.feedback.is_correct ? 'mint' : 'brand'}
                  loading={quiz.phase === 'advancing'}
                  onPress={() => { if (!isLast) playSfx('whoosh'); void quiz.next(); }}
                />
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Exit confirmation */}
      <Modal visible={showExit} transparent animationType="fade" onRequestClose={() => setShowExit(false)} statusBarTranslucent>
        <View style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowExit(false)} accessibilityLabel={t("Fermer")} />
          <View style={styles.modalCard} accessibilityViewIsModal>
            <Mascot size={78} mood="thinking" bob={false} />
            <Text style={styles.modalTitle}>{t("Quitter la partie ?")}</Text>
            <Text style={styles.modalText}>
              {t("Cette manche ne sera pas comptée : ni score, ni XP, ni flamme pour aujourd’hui. Le chrono continue de tourner côté serveur.")}</Text>
            <View style={{ alignSelf: 'stretch', gap: 9, marginTop: 16 }}>
              <ChunkyButton label={t("Continuer à jouer")} icon="play" onPress={() => setShowExit(false)} />
              <ChunkyButton label={t("Quitter la manche")} icon="exit" tone="outline" size="md" onPress={() => { setShowExit(false); onExit(); }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export function QuizScoreBadge({ value }: { value: number }) {
  const {t}=useLocale();

  const display = useCountUp(value, 400);
  return <Text style={styles.scoreChipText}>{display.toLocaleString('fr-FR')}</Text>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 34 },
  content: { width: '100%', maxWidth: 620, alignSelf: 'center' },

  stateWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 8 },
  stateTitle: { color: colors.text, fontSize: 25, fontWeight: '900', textAlign: 'center', marginTop: 10, letterSpacing: -0.3 },
  stateBody: { color: colors.textMuted, fontSize: 14.5, lineHeight: 22, textAlign: 'center', fontWeight: '600', maxWidth: 330 },
  loaderTrack: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 14, backgroundColor: colors.surface, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, paddingVertical: 9 },
  loaderText: { color: colors.textMuted, fontSize: 12.5, fontWeight: '800' },

  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  exitBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  topMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6, gap: 8 },
  topTitle: { color: colors.text, fontSize: 13.5, fontWeight: '900' },
  topDifficulty: { color: colors.textMuted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 },
  segments: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 7, borderRadius: 4, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.line },
  segmentDone: { backgroundColor: colors.orange, borderColor: colors.orange },
  scoreChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radii.pill, paddingHorizontal: 11, height: 36, minWidth: 72, justifyContent: 'center' },
  scoreChipText: { color: colors.text, fontSize: 13.5, fontWeight: '900' },

  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 14 },
  fairPlay: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 6 },
  fairText: { color: colors.textMuted, fontSize: 10.5, fontWeight: '800' },
  fairDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.lineStrong },
  fairDotOn: { backgroundColor: colors.warning, borderColor: colors.warning },

  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, marginBottom: 12 },
  timerPill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderRadius: radii.md, paddingHorizontal: 13, height: 50 },
  timerValue: { fontSize: 24, fontWeight: '900', fontVariant: ['tabular-nums'], minWidth: 32, textAlign: 'center' },
  timerUnit: { color: colors.textMuted, fontSize: 11, fontWeight: '800' },
  timerHint: { color: colors.textDim, fontSize: 10.5, fontWeight: '700', marginTop: 6, lineHeight: 14 },

  questionShadow: { borderRadius: radii.lg, shadowColor: colors.orange, shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
  questionCard: { minHeight: 138, justifyContent: 'center', borderRadius: radii.lg, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', padding: 18, overflow: 'hidden' },
  questionIndex: { color: colors.orange, fontSize: 10.5, fontWeight: '900', letterSpacing: 1.8, marginBottom: 7 },
  questionText: { color: colors.text, fontSize: 21, lineHeight: 29, fontWeight: '900', letterSpacing: -0.2 },

  answers: { gap: 9, marginTop: 13 },
  answer: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: colors.surface, borderRadius: radii.md, paddingVertical: 10, paddingHorizontal: 11, borderWidth: 1.5, borderColor: colors.line },
  answerGood: { borderColor: colors.good, backgroundColor: '#0E2A1E' },
  answerBad: { borderColor: colors.bad, backgroundColor: '#2E1420' },
  letterBox: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  letterText: { color: colors.orange, fontSize: 16, fontWeight: '900' },
  answerText: { color: colors.text, flex: 1, fontSize: 15.5, lineHeight: 21, fontWeight: '700' },

  serverRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12 },
  serverText: { color: colors.textMuted, fontSize: 12.5, fontWeight: '700' },

  feedbackCard: { marginTop: 13, borderRadius: radii.lg, borderWidth: 1.5, padding: 13 },
  feedbackTitle: { fontSize: 17, fontWeight: '900', letterSpacing: -0.2 },
  feedbackSub: { color: colors.textMuted, fontSize: 12.5, lineHeight: 18, fontWeight: '600', marginTop: 3 },
  feedbackInsight: { color: '#FFD6DC', fontSize: 12.5, lineHeight: 18, fontWeight: '700', marginTop: 4 },
  breakdown: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, alignItems: 'center' },
  totalPill: { backgroundColor: colors.gold, borderRadius: radii.pill, paddingHorizontal: 11, paddingVertical: 5 },
  totalPillText: { color: '#231604', fontSize: 12.5, fontWeight: '900' },

  modalRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22, backgroundColor: 'rgba(2,5,12,0.82)' },
  modalCard: { width: '100%', maxWidth: 400, alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.xl, borderWidth: 1, borderColor: colors.lineStrong, padding: 20, ...elevation.floating },
  modalTitle: { color: colors.text, fontSize: 22, fontWeight: '900', marginTop: 8, textAlign: 'center' },
  modalText: { color: colors.textMuted, fontSize: 13.5, lineHeight: 20, fontWeight: '600', textAlign: 'center', marginTop: 8 },
});
