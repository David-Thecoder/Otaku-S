import {useLocale} from '../i18n/Locale';
import React, { useMemo, useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, elevation, radii } from '../design/tokens';
import { Confetti } from '../components/Confetti';
import { Mascot, type MascotMood } from '../components/Mascot';
import {
  AnimatedProgressBar, Avatar, ChunkyButton, Halftone, Icon, IconMedallion, IconName, Reveal, Tag, useCountUp,
} from '../components/ui';
import { difficultyLabel } from '../features/quiz/presentation';
import { buildQuizShareText, getResultIdentity } from '../features/quiz/resultCopy';
import type { Difficulty, QuizResult } from '../features/quiz/types';
import type { CompletionSummary } from '../features/retention/engine';
import { getLevelInfo } from '../features/retention/engine';
import { useRetention } from '../features/retention/RetentionProvider';
import { shareText } from '../lib/share';

interface Props {
  result: QuizResult;
  summary?: CompletionSummary | null;
  difficulty?: Difficulty;
  onReplay: () => void;
  onRematch?: () => void;
  onGoHome?: () => void;
  onOpenLeaderboard?: () => void;
}

export function QuizResultScreen({ result, summary, difficulty, onReplay, onRematch, onGoHome, onOpenLeaderboard }: Props) {
  const {t}=useLocale();

  const { score, progression, leaderboard, badges_unlocked: serverBadges = [] } = result;
  const retention = useRetention();
  const [sharing, setSharing] = useState(false);
  const totalQuestions = score.correct_answers + score.wrong_answers;

  const identity = useMemo(() => getResultIdentity({
    accuracyRate: score.accuracy_rate,
    correctAnswers: score.correct_answers,
    totalQuestions,
    bestStreak: score.best_streak,
    totalPoints: score.total_points,
    isOfficial: score.is_official,
    fairPlayStatus: score.fair_play_status,
  }), [score.accuracy_rate, score.best_streak, score.correct_answers, score.fair_play_status, score.is_official, score.total_points, totalQuestions]);

  const displayedScore = useCountUp(score.total_points, 760, 140);
  const rankGain = leaderboard?.previous_general_rank && leaderboard?.general_rank ? Math.max(0, leaderboard.previous_general_rank - leaderboard.general_rank) : 0;

  const mood: MascotMood = !score.is_official ? 'sad' : score.accuracy_rate >= 80 ? 'hype' : score.accuracy_rate >= 50 ? 'happy' : 'thinking';

  const xp = useMemo(() => {
    if (summary) {
      const info = getLevelInfo(summary.xpAfter);
      return { levelBefore: summary.levelBefore, levelAfter: summary.levelAfter, xpGain: summary.xpGain, xpAfter: summary.xpAfter, ratio: info.ratio, xpToNext: info.xpToNext, gemsGain: summary.gemsGain };
    }
    if (progression) {
      const info = getLevelInfo(progression.xp);
      return {
        levelBefore: progression.previous_level ?? info.level,
        levelAfter: progression.level ?? info.level,
        xpGain: progression.xp_gained,
        xpAfter: progression.xp,
        ratio: info.ratio,
        xpToNext: info.xpToNext,
        gemsGain: 0,
      };
    }
    return null;
  }, [progression, summary]);

  const handleShare = async () => {
    setSharing(true);
    const message = buildQuizShareText({
      accuracyRate: score.accuracy_rate,
      correctAnswers: score.correct_answers,
      totalQuestions,
      bestStreak: score.best_streak,
      totalPoints: score.total_points,
      isOfficial: score.is_official,
      fairPlayStatus: score.fair_play_status,
      score: score.total_points,
      userName: retention.state.profile.name,
    });
    const outcome = await shareText(message);
    setSharing(false);
    if (outcome === 'copied') retention.notify('Résultat copié !', { message: 'Colle-le dans ta story ou ton groupe.', tone: 'success', icon: 'copy' });
    else if (outcome === 'shared') retention.notify('Résultat partagé !', { message: 'Tes rivaux sont prévenus.', tone: 'success', icon: 'share-social' });
  };

  const accent = identity.accent;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          {/* Identity / Wrapped card */}
          <Reveal>
            <View style={[styles.identityShadow, { shadowColor: accent }]}>
              <LinearGradient colors={['#16254A', '#251B4F', '#34152D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.identityCard, { borderColor: `${accent}66` }]}>
                <Confetti burstKey={t(`result-${score.quiz_session_id ?? score.total_points}-${score.correct_answers}`)} count={t(score.is_official ? 42 : 0)} />
                <Halftone color={accent} opacity={0.14} rows={8} cols={8} style={{ position: 'absolute', right: -10, top: -6, transform: [{ rotate: '10deg' }] }} />
                <View style={styles.identityHead}>
                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', flex: 1 }}>
                    <Tag label={t("Partie terminée")} color={accent} bg={`${accent}1F`} border={`${accent}55`} icon="ribbon" />
                    {t(difficulty ? <Tag label={difficultyLabel(difficulty)} color={colors.text} bg="rgba(6,10,20,0.5)" border={colors.lineStrong} /> : null)}
                    {!score.is_official ? <Tag label={t("Non officiel")} color={colors.warning} bg="rgba(6,10,20,0.5)" border={`${colors.warning}66`} icon="shield-half" /> : null}
                  </View>
                  <Mascot size={92} mood={mood} bob={false} />
                </View>

                <Text style={styles.scoreValue}>{displayedScore.toLocaleString('fr-FR')}</Text>
                <Text style={styles.scoreUnit}>{t("POINTS")}</Text>

                <View style={styles.identityBadge}>
                  <IconMedallion name={identity.icon as IconName} size={52} accent={accent} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.identityTitle}>{t(identity.title)}</Text>
                    <Text style={styles.identitySub}>{t(identity.subtitle)}</Text>
                  </View>
                </View>

                <View style={styles.chipRow}>
                  <Tag label={t(`${score.correct_answers}/${totalQuestions} bonnes réponses`)} color={colors.text} bg="rgba(6,10,20,0.5)" border={colors.lineStrong} icon="checkmark-circle" />
                  <Tag label={t(`Précision ${score.accuracy_rate}%`)} color={colors.blue} bg="rgba(6,10,20,0.5)" border={`${colors.blue}55`} icon="speedometer" />
                  <Tag label={t(`Série max ×${score.best_streak}`)} color={colors.orange} bg="rgba(6,10,20,0.5)" border={`${colors.orange}55`} icon="flame" />
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("Partager mon résultat")}
                  onPress={() => void handleShare()}
                  disabled={sharing}
                  style={({ pressed }) => [styles.shareBtn, pressed && { opacity: 0.85 }]}
                >
                  <Icon name="share-social" size={17} color={colors.text} />
                  <Text style={styles.shareText}>{t(sharing ? 'Préparation…' : 'Partager mon résultat')}</Text>
                </Pressable>
              </LinearGradient>
            </View>
          </Reveal>

          {!score.is_official ? (
            <Reveal delay={60}>
              <View style={styles.unofficial} accessibilityRole="alert">
                <Icon name="shield-half" size={19} color={colors.warning} />
                <Text style={styles.unofficialText}>
                  {t("Fair Play · ")}{t(score.fair_play_status === 'cancelled' ? 'manche annulée (3 sorties en arrière-plan).' : 'manche sous observation (2 sorties en arrière-plan).')} {t("Ce score reste hors classement et ne fait pas avancer ta série.")}</Text>
              </View>
            </Reveal>
          ) : null}

          {/* Rewards */}
          {summary && !summary.fairPlayBlocked && xp ? (
            <Reveal delay={90} style={{ marginTop: 12 }}>
              <View style={styles.rewardStrip}>
                <RewardTile icon="flash" accent={colors.blue} label={t("XP gagné")} value={t(`+${xp.xpGain}`)} />
                <RewardTile icon="diamond" accent={colors.cyan} label={t("Gemmes")} value={t(`+${xp.gemsGain}`)} />
                <RewardTile icon="flame" accent={colors.orange} label={t("Série")} value={t(summary.streakOutcome?.increased ? `${summary.streakBefore} → ${summary.streakAfter}` : `${summary.streakAfter} j`)} />
              </View>
            </Reveal>
          ) : null}

          {/* Level / XP card */}
          {xp ? (
            <Reveal delay={120} style={{ marginTop: 12 }}>
              <View style={styles.card}>
                <View style={styles.xpHead}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <IconMedallion name="star" size={42} accent={colors.gold} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{t("Niveau ")}{xp.levelAfter}{t(xp.levelAfter > xp.levelBefore ? ' · niveau supérieur !' : '')}</Text>
                      <Text style={styles.cardSub}>{Math.round(xp.ratio * 100)} {t("% du niveau · ")}{xp.xpToNext} {t("XP avant le suivant")}</Text>
                    </View>
                  </View>
                  <Text style={styles.xpGain}>+{xp.xpGain} {t("XP")}</Text>
                </View>
                <AnimatedProgressBar value={xp.ratio} initialValue={Math.max(0, xp.ratio - Math.min(0.3, xp.xpGain / 1000))} gradientColors={['#FFE08A', '#FF8C42', '#FF4D6D']} height={12} duration={1000} style={{ marginTop: 12 }} />
                <Text style={styles.xpHint}>{xp.xpAfter.toLocaleString('fr-FR')} {t("XP au total · ")}{retention.badges.filter(b => b.unlocked).length}/{retention.badges.length} {t("badges débloqués")}</Text>
              </View>
            </Reveal>
          ) : null}

          {/* New badges & quests */}
          {summary && summary.newBadges.length > 0 ? (
            <Reveal delay={150} style={{ marginTop: 12 }}>
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>{t("BADGES DÉBLOQUÉS")}</Text>
                <View style={{ gap: 8, marginTop: 10 }}>
                  {summary.newBadges.map(badge => (
                    <View key={badge.id} style={styles.badgeRow}>
                      <IconMedallion name={badge.icon as IconName} size={38} accent={badge.accent} />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={styles.badgeName}>{badge.name}</Text>
                        <Text style={styles.badgeDesc}>{t(badge.description)}</Text>
                      </View>
                      <Tag label={t(`+${badge.gemReward}`)} color={colors.cyan} bg={`${colors.cyan}14`} border={`${colors.cyan}44`} icon="diamond" />
                    </View>
                  ))}
                </View>
              </View>
            </Reveal>
          ) : null}

          {summary && summary.completedQuests.length > 0 ? (
            <Reveal delay={170} style={{ marginTop: 12 }}>
              <View style={[styles.card, { borderColor: `${colors.good}55` }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon name="checkmark-done" size={18} color={colors.good} />
                  <Text style={[styles.cardTitle, { fontSize: 14 }]}>{t("Objectifs terminés · récompenses à récupérer")}</Text>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 9 }}>
                  {summary.completedQuests.map(quest => (
                    <Tag key={quest.id} label={t(quest.title)} color={quest.accent} bg={`${quest.accent}14`} border={`${quest.accent}44`} icon="checkmark-circle" />
                  ))}
                </View>
              </View>
            </Reveal>
          ) : null}

          {/* Breakdown */}
          <Reveal delay={180} style={{ marginTop: 12 }}>
            <View style={styles.card}>
              <Text style={styles.sectionLabel}>{t("DÉTAIL DU SCORE")}</Text>
              <View style={{ marginTop: 8, gap: 9 }}>
                <ResultRow label={t("Réponses justes")} value={score.base_points_total} />
                <ResultRow label={t("Bonus rapidité (temps serveur)")} value={score.speed_bonus_total} bonus />
                <ResultRow label={t("Bonus de série")} value={score.streak_bonus_total} bonus />
                <View style={styles.divider} />
                <ResultRow label={t("Total")} value={score.total_points} strong />
              </View>
            </View>
          </Reveal>

          <Reveal delay={210} style={{ marginTop: 12 }}>
            <View style={styles.statGrid}>
              <StatCard icon="speedometer" label={t("PRÉCISION")} value={t(`${score.accuracy_rate}%`)} accent={colors.good} />
              <StatCard icon="stopwatch" label={t("TEMPS MOYEN")} value={t(`${score.average_time.toFixed(1)} s`)} accent={colors.blue} />
              <StatCard icon="flame" label={t("MEILLEURE SÉRIE")} value={t(`×${score.best_streak}`)} accent={colors.orange} />
              <StatCard icon="close-circle" label={t("ERREURS")} value={String(score.wrong_answers)} accent={colors.bad} />
            </View>
          </Reveal>

          {leaderboard?.general_rank ? (
            <Reveal delay={240} style={{ marginTop: 12 }}>
              <LinearGradient colors={['#2B1F0B', '#1C1508']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, { borderColor: `${colors.gold}55` }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <IconMedallion name="podium" size={46} accent={colors.gold} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sectionLabel}>{t("CLASSEMENT GÉNÉRAL")}</Text>
                    <Text style={styles.rank}>#{leaderboard.general_rank}</Text>
                    {t(leaderboard.message ? <Text style={styles.cardSub}>{leaderboard.message}</Text> : null)}
                  </View>
                  {rankGain > 0 ? <Tag label={t(`+${rankGain} places`)} color={colors.good} bg={`${colors.good}18`} border={`${colors.good}55`} icon="trending-up" /> : null}
                </View>
              </LinearGradient>
            </Reveal>
          ) : null}

          {serverBadges.length > 0 ? (
            <View style={[styles.card, { marginTop: 12 }]}>
              <Text style={styles.sectionLabel}>{t("BADGES DU SERVEUR")}</Text>
              {serverBadges.map(badge => (
                <Text key={badge.id} style={styles.badgeName}>• {badge.name}</Text>
              ))}
            </View>
          ) : null}

          {/* Actions */}
          <Reveal delay={260} style={{ marginTop: 18, gap: 10 }}>
            <ChunkyButton label={t(onRematch ? 'Lancer la revanche' : 'Rejouer')} icon={onRematch ? 'people' : 'refresh'} onPress={onRematch ?? onReplay} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {onOpenLeaderboard ? (
                <View style={{ flex: 1 }}>
                  <ChunkyButton label={t("Classement")} icon="podium" tone="outline" size="md" onPress={onOpenLeaderboard} />
                </View>
              ) : null}
              {onGoHome ? (
                <View style={{ flex: 1 }}>
                  <ChunkyButton label={t("Accueil")} icon="home" tone="outline" size="md" onPress={onGoHome} />
                </View>
              ) : null}
            </View>
          </Reveal>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function RewardTile({ icon, accent, label, value }: { icon: IconName; accent: string; label: string; value: string }) {
  const {t}=useLocale();

  return (
    <View style={[styles.rewardTile, { borderColor: `${accent}44` }]}>
      <View style={[styles.rewardIcon, { backgroundColor: `${accent}1F` }]}>
        <Icon name={icon} size={17} color={accent} />
      </View>
      <Text style={[styles.rewardValue, { color: accent }]} numberOfLines={1}>{value}</Text>
      <Text style={styles.rewardLabel}>{t(label)}</Text>
    </View>
  );
}

function StatCard({ icon, label, value, accent }: { icon: IconName; label: string; value: string; accent: string }) {
  const {t}=useLocale();

  return (
    <View style={styles.statCard}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name={icon} size={13} color={accent} />
        <Text style={styles.statLabel}>{t(label)}</Text>
      </View>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function ResultRow({ label, value, bonus = false, strong = false }: { label: string; value: number; bonus?: boolean; strong?: boolean }) {
  const {t}=useLocale();

  return (
    <View style={styles.row}>
      <Text style={[styles.rowText, strong && styles.strong]}>{t(label)}</Text>
      <Text style={[styles.rowValue, bonus && styles.accent, strong && styles.strong]}>{t(bonus ? '+' : '')}{value.toLocaleString('fr-FR')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 36 },
  content: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  identityShadow: { borderRadius: radii.xl, shadowOpacity: 0.3, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 9 },
  identityCard: { borderRadius: radii.xl, borderWidth: 1.5, padding: 18, overflow: 'hidden' },
  identityHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 },
  scoreValue: { color: colors.text, fontSize: 64, lineHeight: 68, fontWeight: '900', letterSpacing: -1.5, marginTop: 2 },
  scoreUnit: { color: colors.textMuted, fontSize: 12, fontWeight: '900', letterSpacing: 3, marginTop: -4 },
  identityBadge: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(5,9,20,0.46)', borderRadius: radii.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', padding: 11, marginTop: 14 },
  identityTitle: { color: colors.text, fontSize: 19, lineHeight: 24, fontWeight: '900', letterSpacing: -0.2 },
  identitySub: { color: colors.textMuted, fontSize: 12.5, lineHeight: 18, fontWeight: '600', marginTop: 3 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: radii.md, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', marginTop: 14 },
  shareText: { color: colors.text, fontSize: 14, fontWeight: '900' },

  unofficial: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, backgroundColor: '#2B2110', borderColor: `${colors.warning}66`, borderWidth: 1, borderRadius: radii.md, padding: 12, marginTop: 12 },
  unofficialText: { flex: 1, color: '#FFE4B5', fontSize: 12.5, lineHeight: 18, fontWeight: '600' },

  rewardStrip: { flexDirection: 'row', gap: 8 },
  rewardTile: { flex: 1, alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderRadius: radii.md, paddingVertical: 11, paddingHorizontal: 6, ...elevation.card },
  rewardIcon: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  rewardValue: { fontSize: 16, fontWeight: '900', marginTop: 6 },
  rewardLabel: { color: colors.textMuted, fontSize: 10.5, fontWeight: '800', marginTop: 1 },

  card: { backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: 14 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  cardSub: { color: colors.textMuted, fontSize: 12, fontWeight: '600', marginTop: 2, lineHeight: 16 },
  sectionLabel: { color: colors.textMuted, fontSize: 10.5, fontWeight: '900', letterSpacing: 1.3 },
  xpHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  xpGain: { color: colors.blue, fontSize: 17, fontWeight: '900' },
  xpHint: { color: colors.textDim, fontSize: 11.5, fontWeight: '700', marginTop: 8 },
  badgeRow: { flexDirection: 'row', alignItems: 'center' },
  badgeName: { color: colors.text, fontSize: 14, fontWeight: '900' },
  badgeDesc: { color: colors.textMuted, fontSize: 11.5, fontWeight: '600', marginTop: 2, lineHeight: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowText: { color: colors.textMuted, fontSize: 14, fontWeight: '700' },
  rowValue: { color: colors.text, fontSize: 15, fontWeight: '800' },
  accent: { color: colors.orange },
  strong: { color: colors.text, fontSize: 17, fontWeight: '900' },
  divider: { height: 1, backgroundColor: colors.line },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  statCard: { width: '48%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radii.md, padding: 13, borderWidth: 1, borderColor: colors.line },
  statLabel: { color: colors.textMuted, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  statValue: { color: colors.text, fontSize: 21, fontWeight: '900', marginTop: 7 },
  rank: { color: colors.gold, fontSize: 30, fontWeight: '900', marginTop: 2 },
});
