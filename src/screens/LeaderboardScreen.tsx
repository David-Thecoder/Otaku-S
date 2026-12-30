import {useLocale} from '../i18n/Locale';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, elevation, radii } from '../design/tokens';
import { Mascot } from '../components/Mascot';
import {
  Avatar, ChunkyButton, Halftone, Icon, IconMedallion, IconName, PressableScale, Reveal, Tag,
} from '../components/ui';
import { buildDemoLeaderboard } from '../features/demo/demoLeaderboard';
import { getLeaderboard } from '../features/quiz/quizApi';
import type { LeaderboardEntry, LeaderboardResponse, LeaderboardType } from '../features/quiz/types';
import { supabase } from '../lib/supabase';
import { feedbackTap } from '../lib/feedback';

interface Props {
  universeId?: string;
  roomId?: string;
  initialType?: LeaderboardType;
  demo?: boolean;
  demoBestScore?: number;
  playerName?: string;
  onBack?: () => void;
}

const TABS: Array<{ type: LeaderboardType; label: string; icon: IconName }> = [
  { type: 'general', label: 'Général', icon: 'earth' },
  { type: 'universe', label: 'Univers', icon: 'planet' },
  { type: 'weekly', label: 'Hebdo', icon: 'calendar' },
  { type: 'session', label: 'Session', icon: 'people' },
  { type: 'all_time', label: 'All-time', icon: 'trophy' },
];

const PODIUM_META: Record<number, { label: string; accent: string; height: number; icon: IconName }> = {
  1: { label: '1er', accent: colors.gold, height: 108, icon: 'trophy' },
  2: { label: '2e', accent: '#C7D2E5', height: 82, icon: 'medal' },
  3: { label: '3e', accent: '#E08B5B', height: 66, icon: 'ribbon' },
};

export function LeaderboardScreen({ universeId, roomId, initialType = 'weekly', demo = false, demoBestScore = 0, playerName = 'Toi', onBack }: Props) {
  const {t}=useLocale();

  const [type, setType] = useState<LeaderboardType>(initialType);
  const [data, setData] = useState<LeaderboardResponse>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);

  const isDisabled = useCallback((tab: LeaderboardType) => {
    if (tab === 'universe') return demo || !universeId;
    if (tab === 'session') return demo || !roomId;
    return false;
  }, [demo, roomId, universeId]);

  const load = useCallback(async () => {
    setLoading(true); setError(undefined);
    if (demo) {
      setData(buildDemoLeaderboard(type, demoBestScore, playerName));
      setLoading(false);
      return;
    }
    try { setData(await getLeaderboard(type, { universeId, roomId })); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Impossible de charger le classement.'); }
    finally { setLoading(false); }
  }, [demo, demoBestScore, playerName, roomId, type, universeId]);

  useEffect(() => { void load(); }, [load]);

  // If the caller asked for a tab unavailable in this context, fall back once.
  useEffect(() => {
    if (isDisabled(type)) setType('weekly');
  }, [isDisabled, type]);

  useEffect(() => {
    // Postgres Changes is enough for V1 rooms; move to Broadcast near 3k concurrent subscribers.
    if (demo || type !== 'session' || !roomId) return;
    const channel = supabase.channel(`room-score:${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scores', filter: `room_id=eq.${roomId}` }, () => { void load(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [demo, load, roomId, type]);

  const entries = data?.entries ?? [];
  const podium = useMemo(() => {
    const first = entries.find(e => e.rank === 1);
    const second = entries.find(e => e.rank === 2);
    const third = entries.find(e => e.rank === 3);
    return [second, first, third].filter(Boolean) as LeaderboardEntry[];
  }, [entries]);
  const rest = entries.filter(e => e.rank > 3);
  const meId = data?.me?.user_id;
  const meEntry = entries.find(e => e.user_id === meId);
  const leader = entries[0];
  const leaderGap = leader && meEntry && meEntry.rank > 1 ? leader.score - meEntry.score : 0;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <View style={styles.inner}>
          <View style={styles.topBar}>
            {onBack ? (
              <PressableScale accessibilityRole="button" accessibilityLabel={t("Retour")} onPress={onBack} sound style={styles.backBtn}>
                <Icon name="chevron-back" size={21} color={colors.text} />
              </PressableScale>
            ) : <View style={{ width: 42 }} />}
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>{t("HALL DES LÉGENDES")}</Text>
              <Text style={styles.title}>{t("Classements")}</Text>
            </View>
            <View style={[styles.modeTag, demo && { borderColor: `${colors.cyan}55`, backgroundColor: `${colors.cyan}14` }]}>
              <Icon name={demo ? 'sparkles' : 'cloud-done'} size={13} color={demo ? colors.cyan : colors.good} />
              <Text style={[styles.modeTagText, demo && { color: colors.cyan }]}>{t(demo ? 'Simulation locale' : 'Officiel')}</Text>
            </View>
          </View>

          {/* Tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} accessibilityRole="tablist">
            {TABS.map(tab => {
              const active = type === tab.type;
              const disabled = isDisabled(tab.type);
              return (
                <Pressable
                  key={tab.type}
                  accessibilityRole="tab"
                  aria-selected={active}
                  aria-disabled={disabled}
                  accessibilityLabel={t(`Classement ${tab.label}`)}
                  disabled={disabled}
                  onPress={() => { feedbackTap(); setType(tab.type); }}
                  style={[styles.tab, active && styles.tabActive, disabled && styles.disabled]}
                >
                  <Icon name={tab.icon} size={14} color={active ? colors.orange : colors.textMuted} />
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>{t(tab.label)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {demo ? (
            <View style={styles.demoNotice}>
              <Icon name="information-circle" size={15} color={colors.cyan} />
              <Text style={styles.demoNoticeText}>
                {t("Classement simulé pour le Mode Découverte (scores d’entraînement). Ton meilleur score local : ")}{demoBestScore.toLocaleString('fr-FR')} {t("pts.")}</Text>
            </View>
          ) : null}

          {t(loading ? <ActivityIndicator style={styles.loader} color={colors.orange} size="large" /> : null)}

          {error ? (
            <View style={styles.message}>
              <Mascot size={96} mood="sad" />
              <Text style={styles.error}>{error}</Text>
              <View style={{ width: 200 }}><ChunkyButton label={t("Réessayer")} icon="refresh" size="sm" onPress={() => void load()} /></View>
            </View>
          ) : null}

          {!loading && !error && entries.length === 0 ? (
            <View style={styles.message}>
              <Mascot size={104} mood="thinking" />
              <Text style={styles.emptyTitle}>{t("Le podium attend son premier héros")}</Text>
              <Text style={styles.empty}>{t("Aucun score officiel pour le moment. Lance une partie et inscris ton nom en haut de l’affiche.")}</Text>
            </View>
          ) : null}

          {!loading && !error && entries.length > 0 ? (
            <>
              {/* Podium */}
              <Reveal>
                <LinearGradient colors={['#1C2F5C', '#2B1B50', '#3A142B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.podiumCard}>
                  <Halftone color={colors.gold} opacity={0.1} rows={6} cols={8} style={{ position: 'absolute', right: -8, top: -6, transform: [{ rotate: '10deg' }] }} />
                  <View style={styles.podiumHead}>
                    <IconMedallion name="podium" size={42} accent={colors.gold} />
                    <View style={{ flex: 1, marginLeft: 11 }}>
                      <Text style={styles.podiumTitle}>{t(type === 'weekly' ? 'Top de la semaine' : type === 'all_time' ? 'Légendes de toujours' : 'Top du village')}</Text>
                      <Text style={styles.podiumSub}>{t(leader ? `${leader.username} mène avec ${leader.score.toLocaleString('fr-FR')} pts` : 'Aucun leader')}</Text>
                    </View>
                  </View>

                  <View style={styles.podiumRow}>
                    {podium.map(entry => {
                      const rank = entry.rank;
                      const meta = PODIUM_META[rank] ?? PODIUM_META[3];
                      const mine = entry.user_id === meId;
                      return (
                        <View key={entry.user_id} style={styles.podiumCol}>
                          <View style={[styles.podiumAvatarWrap, { borderColor: meta.accent }, mine && { borderColor: colors.blue }]}>
                            <Avatar name={entry.username} size={rank === 1 ? 60 : 48} ring={rank === 1} />
                            {t(rank === 1 ? (
                              <View style={[styles.crown, { backgroundColor: meta.accent }]}>
                                <Icon name="star" size={12} color="#231604" />
                              </View>
                            ) : null)}
                          </View>
                          <Text style={styles.podiumName} numberOfLines={1}>{entry.username}{t(mine ? ' · toi' : '')}</Text>
                          <Text style={[styles.podiumScore, { color: meta.accent }]}>{entry.score.toLocaleString('fr-FR')}</Text>
                          <LinearGradient
                            colors={[`${meta.accent}55`, `${meta.accent}14`]}
                            start={{ x: 0.5, y: 0 }}
                            end={{ x: 0.5, y: 1 }}
                            style={[styles.podiumBlock, { height: meta.height, borderColor: `${meta.accent}66` }]}
                          >
                            <Icon name={meta.icon} size={18} color={meta.accent} />
                            <Text style={[styles.podiumRank, { color: meta.accent }]}>{t(meta.label)}</Text>
                          </LinearGradient>
                        </View>
                      );
                    })}
                  </View>
                </LinearGradient>
              </Reveal>

              {/* Me summary */}
              {data?.me && meEntry ? (
                <Reveal delay={60} style={{ marginTop: 12 }}>
                  <View style={styles.meCard}>
                    <View style={styles.meRankBox}>
                      <Text style={styles.meRank}>#{data.me.rank}</Text>
                      <Text style={styles.meRankLabel}>{t("TA PLACE")}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.meTitle}>{t(data.me.rank === 1 ? 'Tu domines le village. Défends ton trône !' : 'Prochain objectif')}</Text>
                      <Text style={styles.meText}>
                        {t(data.me.rank === 1
                          ? 'Tout le monde vise ta place. Enchaîne les bonnes réponses pour garder ton avance.'
                          : data.me.points_to_next
                            ? `${data.me.points_to_next.toLocaleString('fr-FR')} pts pour dépasser le rang #${data.me.rank - 1}.`
                            : 'Défends ta place.')}
                        {t(leaderGap > 0 && data.me.rank > 1 ? ` Il reste ${leaderGap.toLocaleString('fr-FR')} pts avant le sommet.` : '')}
                      </Text>
                    </View>
                  </View>
                </Reveal>
              ) : data?.me === undefined && demo ? (
                <Reveal delay={60} style={{ marginTop: 12 }}>
                  <View style={styles.noScoreCard}>
                    <Icon name="flag" size={18} color={colors.warning} />
                    <Text style={styles.noScoreText}>{t("Termine une partie en Mode Découverte pour intégrer le classement simulé.")}</Text>
                  </View>
                </Reveal>
              ) : null}

              {/* Rest of the list */}
              {t(rest.length > 0 ? (
                <View style={{ marginTop: 14, gap: 8 }}>
                  {rest.map((entry, index) => (
                    <Reveal key={entry.user_id} delay={Math.min(240, 60 + index * 28)}>
                      <LeaderRow entry={entry} mine={entry.user_id === meId} />
                    </Reveal>
                  ))}
                </View>
              ) : null)}
            </>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function LeaderRow({ entry, mine }: { entry: LeaderboardEntry; mine: boolean }) {
  const {t}=useLocale();

  return (
    <View style={[styles.entry, mine && styles.entryMe]}>
      <Text style={[styles.entryRank, mine && { color: colors.blue }]}>{String(entry.rank).padStart(2, '0')}</Text>
      <Avatar name={entry.username} size={40} ring={mine} />
      <View style={{ flex: 1, marginLeft: 11 }}>
        <Text style={styles.entryName} numberOfLines={1}>{entry.username}{t(mine ? ' · toi' : '')}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
          <Icon name="flash" size={11} color={colors.textDim} />
          <Text style={styles.entryMeta}>{t("Score de la période")}</Text>
        </View>
      </View>
      {mine ? <Tag label={t("Toi")} color={colors.blue} bg={`${colors.blue}18`} border={`${colors.blue}55`} /> : null}
      <Text style={[styles.entryScore, mine && { color: colors.blue }]}>{entry.score.toLocaleString('fr-FR')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 36 },
  inner: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 42, height: 42, borderRadius: 15, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { color: colors.gold, fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  title: { color: colors.text, fontSize: 27, fontWeight: '900', letterSpacing: -0.5, marginTop: 1 },
  modeTag: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: `${colors.good}14`, borderWidth: 1, borderColor: `${colors.good}44`, borderRadius: radii.pill, paddingHorizontal: 10, height: 32 },
  modeTagText: { color: colors.good, fontSize: 11, fontWeight: '900' },

  tabs: { gap: 8, paddingVertical: 14 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, height: 42, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  tabActive: { borderColor: colors.orange, backgroundColor: colors.surfaceWarm },
  tabText: { color: colors.textMuted, fontWeight: '800', fontSize: 13 },
  tabTextActive: { color: colors.orange },
  disabled: { opacity: 0.35 },

  demoNotice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#0E233B', borderRadius: radii.md, borderWidth: 1, borderColor: `${colors.cyan}3A`, padding: 11, marginBottom: 12 },
  demoNoticeText: { flex: 1, color: '#BFE6FF', fontSize: 12, lineHeight: 17, fontWeight: '600' },

  loader: { marginTop: 40 },
  message: { alignItems: 'center', gap: 10, paddingVertical: 30, paddingHorizontal: 18 },
  error: { color: colors.bad, textAlign: 'center', fontSize: 14, fontWeight: '700' },
  emptyTitle: { color: colors.text, fontSize: 19, fontWeight: '900', textAlign: 'center', marginTop: 4 },
  empty: { color: colors.textMuted, textAlign: 'center', fontSize: 13.5, lineHeight: 20, fontWeight: '600' },

  podiumCard: { borderRadius: radii.xl, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', padding: 16, overflow: 'hidden', ...elevation.card },
  podiumHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  podiumTitle: { color: colors.text, fontSize: 18, fontWeight: '900', letterSpacing: -0.2 },
  podiumSub: { color: 'rgba(230,236,250,0.75)', fontSize: 12, fontWeight: '700', marginTop: 2 },
  podiumRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  podiumCol: { flex: 1, alignItems: 'center' },
  podiumAvatarWrap: { borderRadius: 999, borderWidth: 2, padding: 2, position: 'relative' },
  crown: { position: 'absolute', top: -11, alignSelf: 'center', width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#231604' },
  podiumName: { color: colors.text, fontSize: 12.5, fontWeight: '900', marginTop: 7, maxWidth: '100%' },
  podiumScore: { fontSize: 13, fontWeight: '900', marginTop: 1, marginBottom: 7 },
  podiumBlock: { width: '100%', borderTopLeftRadius: 14, borderTopRightRadius: 14, borderWidth: 1, borderBottomWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 3, paddingTop: 8 },
  podiumRank: { fontSize: 15, fontWeight: '900', letterSpacing: 0.4 },

  meCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surfaceCool, borderRadius: radii.lg, borderWidth: 1, borderColor: `${colors.blue}55`, padding: 13 },
  meRankBox: { alignItems: 'center', justifyContent: 'center', backgroundColor: `${colors.blue}18`, borderRadius: radii.md, borderWidth: 1, borderColor: `${colors.blue}44`, paddingHorizontal: 10, paddingVertical: 8, minWidth: 64 },
  meRank: { color: colors.blue, fontSize: 23, fontWeight: '900' },
  meRankLabel: { color: colors.blue, fontSize: 8.5, fontWeight: '900', letterSpacing: 1 },
  meTitle: { color: colors.text, fontSize: 14.5, fontWeight: '900' },
  meText: { color: colors.textMuted, fontSize: 12, lineHeight: 17, fontWeight: '600', marginTop: 3 },
  noScoreCard: { flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#2B2110', borderRadius: radii.md, borderWidth: 1, borderColor: `${colors.warning}55`, padding: 12 },
  noScoreText: { flex: 1, color: '#FFE4B5', fontSize: 12.5, lineHeight: 18, fontWeight: '600' },

  entry: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, backgroundColor: colors.surface, borderRadius: radii.md, borderWidth: 1, borderColor: colors.line },
  entryMe: { borderColor: `${colors.blue}77`, backgroundColor: '#0F223D' },
  entryRank: { width: 28, color: colors.textMuted, fontWeight: '900', fontSize: 14 },
  entryName: { color: colors.text, fontSize: 15, fontWeight: '800' },
  entryMeta: { color: colors.textDim, fontSize: 10.5, fontWeight: '700' },
  entryScore: { color: colors.text, fontWeight: '900', fontSize: 15.5, marginLeft: 4 },
});
