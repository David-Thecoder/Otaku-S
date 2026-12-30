import {useLocale} from '../i18n/Locale';
import React, { useMemo } from 'react';
import { SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, elevation, radii } from '../design/tokens';
import {
  AnimatedProgressBar, Avatar, ChunkyButton, Halftone, Icon, IconMedallion, IconName, ProgressBar, Reveal, SectionHeader, Tag,
} from '../components/ui';
import { useRetention } from '../features/retention/RetentionProvider';

export function ProfileScreen({ onOpenSettings, onOpenLeaderboard }: { onOpenSettings: () => void; onOpenLeaderboard?: () => void }) {
  const {t}=useLocale();

  const retention = useRetention();
  const { state, player, levelInfo, rank, badges, streakStatus, dailyReward } = retention;

  const unlockedBadges = badges.filter(b => b.unlocked);
  const accuracy = useMemo(() => {
    const total = state.stats.correctAnswers + state.stats.wrongAnswers;
    return total > 0 ? Math.round((state.stats.correctAnswers / total) * 100) : 0;
  }, [state.stats.correctAnswers, state.stats.wrongAnswers]);

  const stats: Array<{ icon: IconName; label: string; value: string; accent: string }> = [
    { icon: 'game-controller', label: 'Parties jouées', value: String(state.stats.quizzes), accent: colors.orange },
    { icon: 'ribbon', label: 'Quiz sans faute', value: String(state.stats.perfectQuizzes), accent: colors.gold },
    { icon: 'checkmark-done', label: 'Bonnes réponses', value: String(state.stats.correctAnswers), accent: colors.good },
    { icon: 'speedometer', label: 'Précision globale', value: `${accuracy}%`, accent: colors.blue },
    { icon: 'trophy', label: 'Meilleur score', value: state.stats.bestScore.toLocaleString('fr-FR'), accent: colors.gold },
    { icon: 'flame', label: 'Meilleure série quiz', value: `×${state.stats.bestStreak}`, accent: colors.orange },
    { icon: 'albums', label: 'Cartes Guess Up', value: String(state.stats.guessCards), accent: colors.cyan },
    { icon: 'chatbubbles', label: 'Messages au village', value: String(state.stats.messages), accent: colors.blue },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <View style={styles.inner}>
          {/* Hero */}
          <Reveal>
            <LinearGradient colors={['#1C2F5C', '#2B1B50', '#3A142B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
              <Halftone color={colors.violet} opacity={0.14} rows={6} cols={7} style={{ position: 'absolute', right: -8, top: -6, transform: [{ rotate: '10deg' }] }} />
              <View style={styles.heroTop}>
                <Avatar name={state.profile.name} size={68} ring />
                <View style={{ flex: 1, marginLeft: 13 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Icon name={rank.icon as IconName} size={13} color={rank.accent} />
                    <Text style={[styles.rankTitle, { color: rank.accent }]}>{t(rank.title)}</Text>
                  </View>
                  <Text style={styles.name} numberOfLines={1}>{state.profile.name}</Text>
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 7, flexWrap: 'wrap' }}>
                    <Tag label={t(`Niveau ${levelInfo.level}`)} color={colors.gold} bg="rgba(6,10,20,0.5)" border={`${colors.gold}55`} icon="star" />
                    <Tag label={t(player.isDemo ? 'Découverte' : 'Compétitif')} color={player.isDemo ? colors.cyan : colors.good} bg="rgba(6,10,20,0.5)" border={player.isDemo ? `${colors.cyan}55` : `${colors.good}55`} icon={(player.isDemo ? 'sparkles' : 'radio') as IconName} />
                  </View>
                </View>
              </View>

              <View style={styles.xpBox}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 7 }}>
                  <Text style={styles.xpValue}>{state.xp.toLocaleString('fr-FR')} {t("XP")}</Text>
                  <Text style={styles.xpHint}>{levelInfo.xpToNext} {t("XP avant le niveau ")}{levelInfo.level + 1}</Text>
                </View>
                <AnimatedProgressBar value={levelInfo.ratio} initialValue={0} gradientColors={['#FFE08A', '#FF8C42', '#FF4D6D']} height={11} trackColor="rgba(4,8,18,0.55)" />
              </View>

              <View style={styles.walletRow}>
                <View style={styles.walletTile}>
                  <View style={[styles.walletIcon, { backgroundColor: `${colors.cyan}22` }]}><Icon name="diamond" size={16} color={colors.cyan} /></View>
                  <View><Text style={styles.walletValue}>{state.gems.toLocaleString('fr-FR')}</Text><Text style={styles.walletLabel}>{t("Gemmes")}</Text></View>
                </View>
                <View style={styles.walletTile}>
                  <View style={[styles.walletIcon, { backgroundColor: `${colors.orange}22` }]}><Icon name="flame" size={16} color={colors.orange} /></View>
                  <View><Text style={styles.walletValue}>{streakStatus.current} {t("j")}</Text><Text style={styles.walletLabel}>{t("Série · record ")}{streakStatus.best}</Text></View>
                </View>
                <View style={styles.walletTile}>
                  <View style={[styles.walletIcon, { backgroundColor: '#9BD8FF22' }]}><Icon name="snow" size={16} color="#9BD8FF" /></View>
                  <View><Text style={styles.walletValue}>{streakStatus.freezes}</Text><Text style={styles.walletLabel}>{t("Gels de série")}</Text></View>
                </View>
              </View>
            </LinearGradient>
          </Reveal>

          {dailyReward.canClaim ? (
            <Reveal delay={60} style={{ marginTop: 10 }}>
              <View style={styles.dailyNudge}>
                <Icon name="gift" size={18} color={colors.gold} />
                <Text style={styles.dailyNudgeText}>{t("Cadeau du jour ")}{dailyReward.dayNumber} {t("à récupérer sur l’accueil.")}</Text>
              </View>
            </Reveal>
          ) : null}

          {/* Quests quick link? Leaderboard CTA */}
          {onOpenLeaderboard ? (
            <Reveal delay={80} style={{ marginTop: 12 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}><ChunkyButton label={t("Classements")} icon="podium" tone="outline" size="md" onPress={onOpenLeaderboard} /></View>
                <View style={{ flex: 1 }}><ChunkyButton label={t("Réglages")} icon="settings" tone="outline" size="md" onPress={onOpenSettings} /></View>
              </View>
            </Reveal>
          ) : (
            <View style={{ marginTop: 12 }}><ChunkyButton label={t("Réglages")} icon="settings" tone="outline" size="md" onPress={onOpenSettings} /></View>
          )}

          {/* Stats */}
          <Reveal delay={110} style={{ marginTop: 20 }}>
            <SectionHeader title={t("Tes statistiques")} subtitle={t("Le reflet de ton grind depuis le premier jour")} icon="stats-chart" accent={colors.blue} />
            <View style={styles.statGrid}>
              {stats.map(stat => (
                <View key={stat.label} style={styles.statCard}>
                  <View style={[styles.statIcon, { backgroundColor: `${stat.accent}1C`, borderColor: `${stat.accent}3A` }]}>
                    <Icon name={stat.icon} size={15} color={stat.accent} />
                  </View>
                  <Text style={styles.statValue} numberOfLines={1}>{stat.value}</Text>
                  <Text style={styles.statLabel} numberOfLines={1}>{t(stat.label)}</Text>
                </View>
              ))}
            </View>
          </Reveal>

          {/* Badges */}
          <Reveal delay={150} style={{ marginTop: 20 }}>
            <SectionHeader
              title={t("Badges")}
              subtitle={t(`${unlockedBadges.length} sur ${badges.length} débloqués · chaque badge offre des gemmes`)}
              icon="medal"
              accent={colors.gold}
            />
            <View style={styles.badgeGrid}>
              {badges.map(badge => (
                <View key={badge.id} style={[styles.badgeCard, badge.unlocked ? { borderColor: `${badge.accent}55`, backgroundColor: `${badge.accent}0D` } : { opacity: 0.9 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <IconMedallion name={badge.icon as IconName} size={42} accent={badge.unlocked ? badge.accent : '#3A4A66'} iconColor={t(badge.unlocked ? '#0B0D18' : '#0B0F1A')} />
                    {badge.unlocked ? (
                      <Tag label={t("Débloqué")} color={badge.accent} bg={`${badge.accent}18`} border={`${badge.accent}44`} icon="checkmark-circle" />
                    ) : (
                      <View style={styles.lockPill}><Icon name="lock-closed" size={11} color={colors.textDim} /><Text style={styles.lockText}>{badge.rarity}</Text></View>
                    )}
                  </View>
                  <Text style={styles.badgeName} numberOfLines={1}>{badge.name}</Text>
                  <Text style={styles.badgeDesc} numberOfLines={2}>{t(badge.unlocked ? badge.description : badge.hint)}</Text>
                  {badge.unlocked ? (
                    <Text style={[styles.badgeReward, { color: badge.accent }]}>+{badge.gemReward} {t("gemmes remportées")}</Text>
                  ) : (
                    <View style={{ marginTop: 8 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text style={styles.badgeProgressLabel}>{t("Progression")}</Text>
                        <Text style={styles.badgeProgressLabel}>{Math.floor(badge.progress)}/{badge.target}</Text>
                      </View>
                      <ProgressBar value={badge.ratio} color={badge.accent} height={6} />
                    </View>
                  )}
                </View>
              ))}
            </View>
          </Reveal>

          <View style={styles.footer}>
            <Icon name="information-circle" size={14} color={colors.textDim} />
            <Text style={styles.footerText}>
              {t("Série, objectifs, badges et gemmes sont gérés par la couche engagement locale. Les scores, XP et rangs officiels restent calculés côté serveur en mode compétitif.")}</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 30 },
  inner: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  hero: { borderRadius: radii.xl, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', padding: 16, overflow: 'hidden', ...elevation.card },
  heroTop: { flexDirection: 'row', alignItems: 'center' },
  rankTitle: { fontSize: 11.5, fontWeight: '900', letterSpacing: 0.4, textTransform: 'uppercase' },
  name: { color: colors.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.4, marginTop: 2 },
  xpBox: { marginTop: 14, backgroundColor: 'rgba(5,9,20,0.42)', borderRadius: radii.md, padding: 11, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  xpValue: { color: colors.gold, fontSize: 15, fontWeight: '900' },
  xpHint: { color: 'rgba(230,236,250,0.7)', fontSize: 11.5, fontWeight: '700' },
  walletRow: { flexDirection: 'row', gap: 8, marginTop: 11 },
  walletTile: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(5,9,20,0.42)', borderRadius: radii.md, padding: 9, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  walletIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  walletValue: { color: colors.text, fontSize: 14.5, fontWeight: '900' },
  walletLabel: { color: colors.textMuted, fontSize: 9.5, fontWeight: '700', marginTop: 1 },
  dailyNudge: { flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#2B2110', borderWidth: 1, borderColor: `${colors.gold}55`, borderRadius: radii.md, paddingHorizontal: 12, paddingVertical: 10 },
  dailyNudgeText: { color: '#FFE7B8', fontSize: 12.5, fontWeight: '700', flex: 1 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  statCard: { width: '48%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radii.md, borderWidth: 1, borderColor: colors.line, padding: 12, minHeight: 98 },
  statIcon: { width: 28, height: 28, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  statValue: { color: colors.text, fontSize: 21, fontWeight: '900' },
  statLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '700', marginTop: 2 },
  badgeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  badgeCard: { width: '48%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: 12, minHeight: 152 },
  lockPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surfaceRaised, borderRadius: radii.pill, paddingHorizontal: 8, paddingVertical: 4 },
  lockText: { color: colors.textDim, fontSize: 9.5, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.5 },
  badgeName: { color: colors.text, fontSize: 14, fontWeight: '900', marginTop: 10 },
  badgeDesc: { color: colors.textMuted, fontSize: 11.5, lineHeight: 16, fontWeight: '600', marginTop: 3 },
  badgeReward: { fontSize: 11, fontWeight: '900', marginTop: 8 },
  badgeProgressLabel: { color: colors.textDim, fontSize: 10, fontWeight: '800' },
  footer: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 20, paddingHorizontal: 4 },
  footerText: { flex: 1, color: colors.textDim, fontSize: 11, lineHeight: 16, fontWeight: '600' },
});
