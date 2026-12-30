import {useLocale} from '../i18n/Locale';
﻿import React, { useMemo, useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, elevation, radii, spacing } from '../design/tokens';
import type { Difficulty } from '../features/quiz/types';
import { useRetention } from '../features/retention/RetentionProvider';
import { useAppReducedMotion } from '../design/MotionContext';
import { Mascot, type MascotMood } from '../components/Mascot';
import {
  AnimatedProgressBar, Avatar, ChunkyButton, Halftone, Icon, IconMedallion, IconName, PressableScale, Pulse, Reveal,
  SectionHeader, SpeedLines, Tag,
} from '../components/ui';
import { DEMO_ONLINE_COUNT, SEED_MESSAGES } from '../features/demo/communitySeed';
import { countCards } from '../features/guessup/deck';
import type { Quest, Reward } from '../features/retention/engine';
import { playSfx } from '../lib/feedback';

interface Props {
  onStartQuiz: (difficulty: Difficulty) => void;
  onStartDaily?: () => void;
  onOpenRoom: () => void;
  onOpenLeaderboard: () => void;
  onOpenSettings: () => void;
  onOpenCommunity: () => void;
  onOpenGuessUp: () => void;
}

const DIFFICULTIES: Array<{ id: Difficulty; label: string; points: number; icon: IconName; accent: string; hint: string }> = [
  { id: 'easy', label: 'Facile', points: 100, icon: 'leaf', accent: colors.good, hint: 'Échauffement' },
  { id: 'medium', label: 'Moyen', points: 150, icon: 'flame', accent: colors.orange, hint: 'Le standard' },
  { id: 'hard', label: 'Difficile', points: 250, icon: 'skull', accent: colors.pink, hint: 'Pour les boss' },
  { id:'hyper',label:'Hyper difficile',points:350,icon:'flash',accent:colors.orange,hint:'Précision maximale' },
  { id:'ultra',label:'Ultra',points:500,icon:'planet',accent:colors.violet,hint:'Expert' },
  { id:'chaotic',label:'Chaotic',points:700,icon:'nuclear',accent:colors.pink,hint:'Le défi ultime' },
];

function rewardGlyph(reward: Reward, index: number): { icon: IconName; text: string } {
  if (index === 6) return { icon: 'gift', text: 'Max' };
  if (reward.freezes) return { icon: 'snow', text: `+${reward.freezes}` };
  if (reward.xp) return { icon: 'flash', text: `+${reward.xp}` };
  return { icon: 'diamond', text: `+${reward.gems ?? 0}` };
}

export function HomeScreen({ onStartQuiz, onStartDaily, onOpenRoom, onOpenLeaderboard, onOpenSettings, onOpenCommunity, onOpenGuessUp }: Props) {
  const {t}=useLocale();

  const retention = useRetention();
  const {
    state, player, levelInfo, rank, streakStatus, week, dailyReward, quests, reduceMotion,
  } = retention;
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const selected = DIFFICULTIES.find(d => d.id === difficulty) ?? DIFFICULTIES[1];
  const reduced = useAppReducedMotion();

  const mood: MascotMood = useMemo(() => {
    if (streakStatus.atRisk) return 'thinking';
    if (streakStatus.current >= 3) return 'fire';
    if (streakStatus.activeToday) return 'happy';
    return 'chill';
  }, [streakStatus.activeToday, streakStatus.atRisk, streakStatus.current]);

  const heroLine = streakStatus.atRisk
    ? 'Ta flamme t’attend !'
    : streakStatus.activeToday
      ? 'Journée validée, enchaîne !'
      : 'Prêt·e à enflammer l’arène ?';
  const claimedCount = dailyReward.canClaim ? dailyReward.dayIndex : dailyReward.activeIndex + 1;
  const milestone = streakStatus.nextMilestone;
  const milestoneProgress = milestone ? Math.min(1, streakStatus.current / milestone.days) : 1;
  const readyQuests = quests.filter(q => !q.claimed && q.progress >= q.target).length;
  const latestSeed = SEED_MESSAGES.filter(m => m.channel === 'general').slice(-1)[0];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        {/* ── Top bar ─────────────────────────────────────────────── */}
        <Reveal style={styles.topBar}>
          <View style={styles.identity}>
            <Avatar name={state.profile.name} size={42} ring />
            <View style={{ flex: 1 }}>
              <Text style={styles.hello} numberOfLines={1}>{t("Salut, ")}{state.profile.name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                <Icon name={rank.icon as IconName} size={12} color={rank.accent} />
                <Text style={[styles.rankText, { color: rank.accent }]} numberOfLines={1}>{t(rank.title)}</Text>
              </View>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={[styles.streakPill, streakStatus.atRisk && { borderColor: colors.warning }]}>
              <Icon name="flame" size={15} color={streakStatus.activeToday ? colors.orange : colors.warning} />
              <Text style={styles.streakPillText}>{streakStatus.current}</Text>
            </View>
            <PressableScale accessibilityRole="button" accessibilityLabel={t("Ouvrir les réglages")} onPress={onOpenSettings} sound style={styles.iconBtn}>
              <Icon name="settings" size={19} color={colors.textMuted} />
            </PressableScale>
          </View>
        </Reveal>

        {/* ── Hero ────────────────────────────────────────────────── */}
        <Reveal delay={40}>
          <View style={styles.heroShadow}>
            <LinearGradient colors={['#1C2F5C', '#2B1B50', '#3A142B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
              <Halftone color="#FFFFFF" opacity={0.08} rows={7} cols={7} style={{ position: 'absolute', right: -6, top: -8, transform: [{ rotate: '12deg' }] }} />
              <SpeedLines color={colors.orange} opacity={0.22} style={{ left: -34, bottom: -20 }} />
              <View style={styles.heroTop}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    <Tag label={t(player.isDemo ? 'Mode Découverte' : 'Compétitif live')} color={player.isDemo ? colors.cyan : colors.good} bg="rgba(6,10,20,0.45)" border={player.isDemo ? `${colors.cyan}55` : `${colors.good}55`} icon={(player.isDemo ? 'sparkles' : 'radio') as IconName} />
                    <Tag label={t(`Niv. ${levelInfo.level}`)} color={colors.gold} bg="rgba(6,10,20,0.45)" border={`${colors.gold}44`} icon="star" />
                  </View>
                  <Text style={styles.heroTitle}>{heroLine}</Text>
                  <Text style={styles.heroSub}>{t("10 questions · 30 s · ")}{t(selected.label)} = {selected.points} {t("pts par bonne réponse")}</Text>
                </View>
                <View style={styles.mascotSlot}>
                  <Pulse active={streakStatus.atRisk || streakStatus.current >= 3} scaleTo={1.035}>
                    <Mascot size={108} mood={mood} />
                  </Pulse>
                </View>
              </View>

              <View style={styles.xpBlock}>
                <View style={styles.xpRow}>
                  <Text style={styles.xpLabel}>{state.xp.toLocaleString('fr-FR')} {t("XP")}</Text>
                  <Text style={styles.xpNext}>{levelInfo.xpToNext} {t("XP avant le niveau ")}{levelInfo.level + 1}</Text>
                </View>
                <AnimatedProgressBar value={levelInfo.ratio} initialValue={Math.max(0, levelInfo.ratio - 0.16)} gradientColors={['#FFE08A', '#FF8C42', '#FF4D6D']} height={11} trackColor="rgba(4,8,18,0.55)" />
                <Text style={styles.xpFoot}>{t("Progression du niveau · rang actuel : ")}{t(rank.title)}</Text>
              </View>

              <View style={styles.diffRow} accessibilityRole="radiogroup">
                {DIFFICULTIES.map(item => {
                  const active = difficulty === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="radio"
                      aria-checked={active}
                      accessibilityLabel={t(`Difficulté ${item.label}, ${item.points} points par bonne réponse`)}
                      onPress={() => { playSfx('tap'); setDifficulty(item.id); }}
                      style={[styles.diffChip, active && { borderColor: item.accent, backgroundColor: `${item.accent}26` }]}
                    >
                      <Icon name={item.icon} size={14} color={active ? item.accent : colors.textMuted} />
                      <View>
                        <Text style={[styles.diffLabel, active && { color: colors.text }]}>{t(item.label)}</Text>
                        <Text style={styles.diffPts}>{item.points} {t("pts · ")}{t(item.hint)}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              <ChunkyButton
                label={t("Lancer la partie")}
                icon="flash"
                rightIcon="arrow-forward"
                onPress={() => onStartQuiz(difficulty)}
                style={{ marginTop: 14 }}
              />

              {/* Daily rush: the same curated 10-question mix for everyone today (demo backend). */}
              {onStartDaily ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("Lancer le défi du jour, 10 questions mixtes, la même série pour tout le monde aujourd’hui")}
                  onPress={() => { playSfx('tap'); onStartDaily(); }}
                  style={({ pressed }) => [styles.dailyRush, pressed && { transform: [{ scale: 0.98 }] }]}
                >
                  <IconMedallion name="calendar" size={36} accent={colors.cyan} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dailyRushTitle}>{t("Défi du jour · Otaku Rush")}</Text>
                    <Text style={styles.dailyRushSub}>{t("La même série pour tous aujourd’hui · 10 questions mixtes")}</Text>
                  </View>
                  <Icon name="arrow-forward" size={18} color={colors.cyan} />
                </Pressable>
              ) : null}
            </LinearGradient>
          </View>
        </Reveal>

        {/* ── Streak ──────────────────────────────────────────────── */}
        <Reveal delay={80}>
          <View style={[styles.card, streakStatus.atRisk && { borderColor: `${colors.warning}88` }]}>
            <View style={styles.streakHead}>
              <View style={styles.streakLeft}>
                <Pulse active={!streakStatus.activeToday} scaleTo={1.08}>
                  <View style={[styles.flameBadge, !streakStatus.activeToday && { backgroundColor: `${colors.warning}22`, borderColor: `${colors.warning}66` }]}>
                    <Icon name="flame" size={24} color={streakStatus.activeToday ? colors.orange : colors.warning} />
                  </View>
                </Pulse>
                <View>
                  <Text style={styles.streakNumber}>{streakStatus.current} <Text style={styles.streakUnit}>{t("jour")}{t(streakStatus.current > 1 ? 's' : '')} {t("de suite")}</Text></Text>
                  <Text style={styles.streakSub}>
                    {t(streakStatus.activeToday ? 'Flamme entretenue aujourd’hui. Reviens demain !' : streakStatus.atRisk ? 'Dernière chance : joue aujourd’hui pour ne pas perdre ta flamme.' : 'Lance une partie pour allumer ta flamme.')}
                  </Text>
                </View>
              </View>
              <View style={styles.freezeChip}>
                <Icon name="snow" size={13} color="#9BD8FF" />
                <Text style={styles.freezeText}>{streakStatus.freezes}</Text>
              </View>
            </View>
            <View style={styles.weekRow}>
              {week.map(day => (
                <View key={day.key} style={styles.dayCol}>
                  <Text style={[styles.dayLabel, day.today && { color: colors.orange }]}>{t(day.label)}</Text>
                  <View style={[styles.dayDot, day.active && styles.dayDotActive, day.today && !day.active && styles.dayDotToday, day.future && { opacity: 0.45 }]}>
                    {t(day.active ? <Icon name="checkmark" size={14} color="#08130D" /> : <Text style={[styles.dayNum, day.today && { color: colors.orange }]}>{day.dateNumber}</Text>)}
                  </View>
                </View>
              ))}
            </View>
            {milestone ? (
              <View style={{ marginTop: 12 }}>
                <View style={styles.milestoneRow}>
                  <Text style={styles.milestoneLabel}>{t("Cap vers ")}{milestone.days} {t("jours")}</Text>
                  <Text style={styles.milestoneReward}>+{milestone.reward.gems} {t("gemmes")}{t(milestone.reward.freezes ? ` · +${milestone.reward.freezes} gel` : '')}</Text>
                </View>
                <AnimatedProgressBar value={milestoneProgress} initialValue={0} gradientColors={['#FFD166', '#FF6B1A']} height={8} />
              </View>
            ) : (
              <Tag label={t("Palier légendaire atteint")} color={colors.gold} bg={`${colors.gold}18`} border={`${colors.gold}44`} icon="trophy" style={{ marginTop: 12 }} />
            )}
          </View>
        </Reveal>

        {/* ── Daily reward ────────────────────────────────────────── */}
        <Reveal delay={120}>
          <View style={styles.card}>
            <View style={styles.dailyHead}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
                <IconMedallion name="gift" size={38} accent={colors.gold} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{t("Cadeau quotidien")}</Text>
                  <Text style={styles.cardSub}>{t(dailyReward.canClaim ? `Jour ${dailyReward.dayNumber} prêt à ouvrir` : 'Coffre ouvert · reviens demain')}</Text>
                </View>
              </View>
              {dailyReward.canClaim ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(`Récupérer le cadeau du jour ${dailyReward.dayNumber}`)}
                  onPress={() => { if (retention.claimDaily()) playSfx('reward'); }}
                  style={({ pressed }) => [styles.claimBtn, pressed && { transform: [{ scale: 0.96 }] }]}
                >
                  <Icon name="gift" size={15} color="#231604" />
                  <Text style={styles.claimBtnText}>{t("Ouvrir")}</Text>
                </Pressable>
              ) : (
                <Tag label={t("À demain")} color={colors.good} bg={`${colors.good}14`} border={`${colors.good}44`} icon="checkmark-circle" />
              )}
            </View>
            <View style={styles.dailyRow}>
              {dailyReward.days.map((day, index) => {
                const done = index < claimedCount;
                const active = index === dailyReward.activeIndex;
                const glyph = rewardGlyph(day.reward, index);
                const accent = index === 6 ? colors.gold : day.reward.xp ? colors.blue : day.reward.freezes ? '#9BD8FF' : colors.cyan;
                return (
                  <View key={day.day} style={[styles.dailyCell, active && { borderColor: accent, backgroundColor: `${accent}1C` }, done && { backgroundColor: `${colors.good}14`, borderColor: `${colors.good}44` }]}>
                    <Text style={[styles.dailyDay, active && { color: accent }]}>{t("J")}{day.day}</Text>
                    <Icon name={done ? 'checkmark-circle' : glyph.icon} size={17} color={done ? colors.good : accent} />
                    <Text style={styles.dailyVal} numberOfLines={1}>{t(done ? 'OK' : glyph.text)}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </Reveal>

        {/* ── Modes ───────────────────────────────────────────────── */}
        <Reveal delay={160} style={{ marginTop: spacing.lg }}>
          <SectionHeader title={t("Choisis ton terrain de jeu")} subtitle={t("Solo, entre amis ou contre le village")} icon="game-controller" accent={colors.cyan} />
          <View style={styles.modeGrid}>
            <PressableScale onPress={onOpenGuessUp} sound accessibilityLabel={t("Ouvrir Guess Up")} style={{ flex: 1 }}>
              <LinearGradient colors={['#0E2B44', '#0C2036']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.modeCard, { borderColor: `${colors.cyan}55` }]}>
                <SpeedLines color={colors.cyan} opacity={0.2} style={{ right: -40, top: -20 }} />
                <IconMedallion name="game-controller" size={44} accent={colors.cyan} />
                <Text style={styles.modeTitle}>{t("Guess Up")}</Text>
                <Text style={styles.modeSub}>{t("Fais deviner sans dire les mots interdits.")}</Text>
                <Tag label={t(`Hors ligne · ${countCards('all')} cartes`)} color={colors.cyan} bg={`${colors.cyan}14`} border={`${colors.cyan}33`} style={{ marginTop: 10 }} />
              </LinearGradient>
            </PressableScale>
            <PressableScale onPress={onOpenRoom} sound accessibilityLabel={t("Ouvrir un salon privé")} style={{ flex: 1 }}>
              <LinearGradient colors={['#231A52', '#1A1438']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.modeCard, { borderColor: `${colors.violet}66` }]}>
                <View style={{ position: 'absolute', right: -12, top: -12, opacity: 0.7 }}>
                  <Avatar name="Mira" size={42} />
                </View>
                <IconMedallion name="people" size={44} accent={colors.violet} />
                <Text style={styles.modeTitle}>{t("Salon privé")}</Text>
                <Text style={styles.modeSub}>{t("Un code, tes amis, les mêmes questions.")}</Text>
                <Tag label={t(player.isDemo ? 'Simulation locale' : 'Temps réel')} color="#C4B5FD" bg="rgba(139,108,255,0.16)" border="rgba(139,108,255,0.36)" style={{ marginTop: 10 }} />
              </LinearGradient>
            </PressableScale>
          </View>

          <PressableScale onPress={onOpenLeaderboard} sound accessibilityLabel={t("Ouvrir les classements")} style={{ marginTop: 10 }}>
            <LinearGradient colors={['#2B1F0B', '#1C1508']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.leaderCard}>
              <IconMedallion name="podium" size={46} accent={colors.gold} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.modeTitle}>{t("Classements")}</Text>
                <Text style={styles.modeSub}>{t("Mira-chan mène la semaine avec 4 210 pts. À toi de grimper.")}</Text>
              </View>
              <View style={styles.chevronCirc}><Icon name="chevron-forward" size={18} color={colors.gold} /></View>
            </LinearGradient>
          </PressableScale>
        </Reveal>

        {/* ── Quests ──────────────────────────────────────────────── */}
        <Reveal delay={200} style={{ marginTop: spacing.lg }}>
          <SectionHeader
            title={t("Objectifs du jour")}
            subtitle={t(readyQuests > 0 ? `${readyQuests} récompense${readyQuests > 1 ? 's' : ''} à récupérer !` : '3 missions fraîches · se renouvellent à minuit')}
            icon="checkmark-done"
            accent={colors.good}
            actionLabel={t(readyQuests > 0 ? undefined : undefined)}
          />
          <View style={{ gap: 9 }}>
            {quests.map((quest, index) => (
              <QuestCard key={quest.id} quest={quest} index={index} onClaim={() => { retention.claimQuestById(quest.id); }} />
            ))}
          </View>
        </Reveal>

        {/* ── Community teaser ────────────────────────────────────── */}
        <Reveal delay={240} style={{ marginTop: spacing.lg }}>
          <PressableScale onPress={onOpenCommunity} sound accessibilityLabel={t("Rejoindre le village")}>
            <LinearGradient colors={['#0E233B', '#111A36', '#1B1640']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.communityCard}>
              <View style={styles.communityHead}>
                <View style={styles.avatarStack}>
                  {['Mira-chan', 'Kaito', 'Yuki_0w0'].map((name, i) => (
                    <Avatar key={name} name={name} size={34} ring style={{ marginLeft: i === 0 ? 0 : -11 }} />
                  ))}
                </View>
                <View style={styles.onlineDot} />
                <Text style={styles.onlineText}>{DEMO_ONLINE_COUNT.toLocaleString('fr-FR')} {t("otakus en ligne")}</Text>
                <View style={{ flex: 1 }} />
                <Icon name="chevron-forward" size={18} color={colors.blue} />
              </View>
              <Text style={styles.communityTitle}>{t("Le Village est en feu")}</Text>
              <Text style={styles.communitySnippet} numberOfLines={2}>
                {t(latestSeed ? `${latestSeed.authorName} : « ${latestSeed.body} »` : 'Viens discuter animes, théories et memes.')}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 11 }}>
                <Tag label={t("5 salons")} color={colors.blue} bg="rgba(56,189,248,0.12)" border="rgba(56,189,248,0.3)" icon="chatbubbles" />
                <Tag label={t("Spoilers floutés")} color={colors.pink} bg="rgba(255,77,154,0.12)" border="rgba(255,77,154,0.3)" icon="eye-off" />
                <Tag label={t("Soirée openings vendredi")} color={colors.gold} bg="rgba(255,209,102,0.12)" border="rgba(255,209,102,0.3)" icon="calendar" />
              </View>
            </LinearGradient>
          </PressableScale>
        </Reveal>

        <View style={styles.footerNote}>
          <Icon name="shield-checkmark" size={14} color={colors.textDim} />
          <Text style={styles.footerNoteText}>
            {t(player.isDemo
              ? 'Mode Découverte : progression enregistrée sur cet appareil, classements simulés. Les règles de score reproduisent celles du serveur officiel.'
              : 'Scores, XP et rangs officiels calculés côté serveur. Cette couche locale gère séries, objectifs et badges.')}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function QuestCard({ quest, index, onClaim }: { quest: Quest; index: number; onClaim: () => void }) {
  const {t}=useLocale();

  const complete = quest.progress >= quest.target;
  const ratio = Math.min(1, quest.progress / quest.target);
  const accent = quest.accent;
  return (
    <View style={[styles.questCard, complete && !quest.claimed && { borderColor: `${accent}88` }, quest.claimed && { opacity: 0.72 }]}>
      <View style={[styles.questIcon, { backgroundColor: `${accent}1C`, borderColor: `${accent}44` }]}>
        <Icon name={quest.icon as IconName} size={19} color={accent} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.questTop}>
          <Text style={styles.questTitle} numberOfLines={1}>{t(quest.title)}</Text>
          <Text style={[styles.questProgressText, complete && { color: accent }]}>{Math.min(quest.progress, quest.target)}/{quest.target}</Text>
        </View>
        <Text style={styles.questHint}>{t(quest.hint)}</Text>
        <View style={{ marginTop: 7 }}>
          <AnimatedProgressBar value={ratio} initialValue={0} color={accent} height={6} duration={600} />
        </View>
      </View>
      <View style={styles.questRight}>
        {quest.claimed ? (
          <View style={styles.claimedBox}>
            <Icon name="checkmark-circle" size={20} color={colors.good} />
            <Text style={styles.claimedText}>{t("Pris")}</Text>
          </View>
        ) : complete ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(`Récupérer la récompense : ${quest.title}`)}
            onPress={onClaim}
            style={({ pressed }) => [styles.claimBtn, { backgroundColor: accent }, pressed && { transform: [{ scale: 0.95 }] }]}
          >
            <Text style={[styles.claimBtnText, { color: '#08110C' }]}>{t("Prendre")}</Text>
          </Pressable>
        ) : (
          <View style={styles.questReward}>
            <Icon name="flash" size={11} color={colors.blue} />
            <Text style={styles.questRewardText}>+{quest.reward.xp}</Text>
            <Icon name="diamond" size={11} color={colors.cyan} />
            <Text style={styles.questRewardText}>+{quest.reward.gems}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { paddingHorizontal: spacing.md, paddingTop: 12, paddingBottom: 28 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: 10 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  hello: { color: colors.text, fontSize: 16, fontWeight: '900' },
  rankText: { fontSize: 11.5, fontWeight: '800' },
  streakPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.surfaceWarm, borderWidth: 1, borderColor: `${colors.orange}55`, borderRadius: radii.pill, paddingHorizontal: 11, height: 36 },
  streakPillText: { color: colors.text, fontSize: 15, fontWeight: '900' },
  iconBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },

  heroShadow: { borderRadius: radii.xl, backgroundColor: '#1B2550', shadowColor: '#FF6B1A', shadowOpacity: 0.22, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 8 },
  hero: { borderRadius: radii.xl, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', padding: 16, overflow: 'hidden' },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  heroTitle: { color: colors.text, fontSize: 25, lineHeight: 30, fontWeight: '900', letterSpacing: -0.5, marginTop: 11 },
  heroSub: { color: 'rgba(230,236,250,0.78)', fontSize: 12.5, fontWeight: '700', lineHeight: 18, marginTop: 7, maxWidth: 240 },
  mascotSlot: { width: 108, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  xpBlock: { marginTop: 12, backgroundColor: 'rgba(5,9,20,0.42)', borderRadius: radii.md, padding: 11, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  xpRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 7, gap: 8 },
  xpLabel: { color: colors.gold, fontSize: 14, fontWeight: '900' },
  xpNext: { color: 'rgba(230,236,250,0.72)', fontSize: 11.5, fontWeight: '700' },
  xpFoot: { color: 'rgba(230,236,250,0.6)', fontSize: 11, fontWeight: '600', marginTop: 7 },
  dailyRush: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, minHeight: 52, paddingVertical: 8, paddingHorizontal: 10, borderRadius: radii.md, borderWidth: 1, borderColor: 'rgba(89,222,255,0.4)', backgroundColor: 'rgba(6,12,26,0.5)' },
  dailyRushTitle: { color: colors.text, fontSize: 14, fontWeight: '900', letterSpacing: -0.1 },
  dailyRushSub: { color: 'rgba(230,236,250,0.66)', fontSize: 11, fontWeight: '600', marginTop: 1, lineHeight: 15 },
  diffRow: { flexDirection: 'row', gap: 6, marginTop: 12 },
  diffChip: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(5,9,20,0.42)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: radii.sm, paddingVertical: 8, paddingHorizontal: 7, minHeight: 48 },
  diffLabel: { color: colors.textMuted, fontSize: 12.5, fontWeight: '900' },
  diffPts: { color: 'rgba(230,236,250,0.55)', fontSize: 9.5, fontWeight: '700', marginTop: 1 },

  card: { marginTop: 12, backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: 14, ...elevation.card },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  cardSub: { color: colors.textMuted, fontSize: 12, fontWeight: '600', marginTop: 2 },

  streakHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  streakLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11 },
  flameBadge: { width: 46, height: 46, borderRadius: 16, backgroundColor: `${colors.orange}22`, borderWidth: 1, borderColor: `${colors.orange}66`, alignItems: 'center', justifyContent: 'center' },
  streakNumber: { color: colors.text, fontSize: 20, fontWeight: '900' },
  streakUnit: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  streakSub: { color: colors.textMuted, fontSize: 11.5, lineHeight: 16, fontWeight: '600', marginTop: 3, maxWidth: 230 },
  freezeChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#0E2740', borderWidth: 1, borderColor: '#1E4C74', borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 5 },
  freezeText: { color: '#CDEBFF', fontSize: 12.5, fontWeight: '900' },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, gap: 4 },
  dayCol: { alignItems: 'center', gap: 5, flex: 1 },
  dayLabel: { color: colors.textDim, fontSize: 10.5, fontWeight: '800' },
  dayDot: { width: 34, height: 34, borderRadius: 13, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  dayDotActive: { backgroundColor: colors.good, borderColor: colors.good },
  dayDotToday: { borderColor: colors.orange, borderWidth: 1.5 },
  dayNum: { color: colors.textMuted, fontSize: 12, fontWeight: '800' },
  milestoneRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8 },
  milestoneLabel: { color: colors.text, fontSize: 12, fontWeight: '800' },
  milestoneReward: { color: colors.gold, fontSize: 11.5, fontWeight: '800' },

  dailyHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dailyRow: { flexDirection: 'row', gap: 5, marginTop: 12 },
  dailyCell: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 7, borderRadius: radii.sm, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.line, minHeight: 62 },
  dailyDay: { color: colors.textMuted, fontSize: 9.5, fontWeight: '900' },
  dailyVal: { color: colors.textMuted, fontSize: 8.5, fontWeight: '800' },
  claimBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.gold, borderRadius: radii.pill, paddingHorizontal: 14, minHeight: 40 },
  claimBtnText: { color: '#231604', fontSize: 13, fontWeight: '900' },

  modeGrid: { flexDirection: 'row', gap: 10 },
  modeCard: { borderRadius: radii.lg, borderWidth: 1, padding: 13, minHeight: 168, overflow: 'hidden' },
  modeTitle: { color: colors.text, fontSize: 17, fontWeight: '900', marginTop: 10 },
  modeSub: { color: colors.textMuted, fontSize: 12, lineHeight: 17, fontWeight: '600', marginTop: 4 },
  leaderCard: { flexDirection: 'row', alignItems: 'center', borderRadius: radii.lg, borderWidth: 1, borderColor: `${colors.gold}44`, padding: 13 },
  chevronCirc: { width: 34, height: 34, borderRadius: 17, backgroundColor: `${colors.gold}1A`, alignItems: 'center', justifyContent: 'center' },

  questCard: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: colors.surface, borderRadius: radii.md, borderWidth: 1, borderColor: colors.line, padding: 11 },
  questIcon: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  questTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  questTitle: { color: colors.text, fontSize: 13.5, fontWeight: '900', flex: 1 },
  questProgressText: { color: colors.textMuted, fontSize: 11.5, fontWeight: '900' },
  questHint: { color: colors.textMuted, fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  questRight: { alignItems: 'center', justifyContent: 'center', minWidth: 62 },
  questReward: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', gap: 2, maxWidth: 60 },
  questRewardText: { color: colors.textMuted, fontSize: 10, fontWeight: '800', marginRight: 2 },
  claimedBox: { alignItems: 'center', gap: 2 },
  claimedText: { color: colors.good, fontSize: 10, fontWeight: '800' },

  communityCard: { borderRadius: radii.lg, borderWidth: 1, borderColor: `${colors.blue}44`, padding: 14, overflow: 'hidden' },
  communityHead: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  avatarStack: { flexDirection: 'row', alignItems: 'center', marginRight: 2 },
  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.good },
  onlineText: { color: colors.good, fontSize: 11.5, fontWeight: '800' },
  communityTitle: { color: colors.text, fontSize: 18, fontWeight: '900', marginTop: 11 },
  communitySnippet: { color: colors.textMuted, fontSize: 12.5, lineHeight: 18, fontWeight: '600', marginTop: 4 },

  footerNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 20, paddingHorizontal: 4 },
  footerNoteText: { flex: 1, color: colors.textDim, fontSize: 11, lineHeight: 16, fontWeight: '600' },
});
