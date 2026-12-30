import {useLocale} from '../i18n/Locale';
﻿import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, elevation, radii } from '../design/tokens';
import { Mascot } from '../components/Mascot';
import {
  Avatar, ChunkyButton, Halftone, Icon, IconMedallion, PressableScale, Pulse, Reveal, Tag,
} from '../components/ui';
import { useRetention } from '../features/retention/RetentionProvider';
import { feedbackTap, haptics, playSfx } from '../lib/feedback';
import { shareText } from '../lib/share';

interface Props {
  onBack: () => void;
  onStartQuiz: () => void;
}

type Phase = 'landing' | 'lobby' | 'countdown';

interface Participant {
  id: string;
  name: string;
  level: number;
  ready: boolean;
  host?: boolean;
  me?: boolean;
}

const FRIENDS: Array<{ id: string; name: string; level: number; readyDelay: number }> = [
  { id: 'mira', name: 'Mira-chan', level: 7, readyDelay: 1500 },
  { id: 'sora', name: 'Kaito', level: 4, readyDelay: 1900 },
  { id: 'yuki', name: 'Yuki_0w0', level: 3, readyDelay: 2400 },
];

function makeCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 3; i += 1) suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `JSQ${suffix}`;
}

export function DemoRoomScreen({ onBack, onStartQuiz }: Props) {
  const {t}=useLocale();

  const retention = useRetention();
  const { state, levelInfo } = retention;
  const [phase, setPhase] = useState<Phase>('landing');
  const [role, setRole] = useState<'host' | 'guest'>('host');
  const [code, setCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [codeDraft, setCodeDraft] = useState('');
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [countdown, setCountdown] = useState(3);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const autoStartedRef = useRef(false);

  useEffect(() => {
    const timers = timersRef.current;
    return () => { timers.forEach(clearTimeout); };
  }, []);

  const schedule = useCallback((fn: () => void, delay: number) => {
    const timer = setTimeout(fn, delay);
    timersRef.current.push(timer);
    return timer;
  }, []);

  const me: Participant = useMemo(() => ({ id: 'me', name: state.profile.name, level: levelInfo.level, ready: false, me: true, host: role === 'host' }), [levelInfo.level, role, state.profile.name]);

  const createRoom = () => {
    feedbackTap();
    setRole('host');
    setCode(makeCode());
    setCodeDraft('');
    setParticipants([{ ...me, host: true }]);
    setPhase('lobby');
    FRIENDS.forEach((friend, index) => {
      schedule(() => {
        setParticipants(prev => prev.some(p => p.id === friend.id) ? prev : [...prev, { id: friend.id, name: friend.name, level: friend.level, ready: false }]);
        feedbackTap();
      }, 650 + index * 750);
      schedule(() => {
        setParticipants(prev => prev.map(p => (p.id === friend.id ? { ...p, ready: true } : p)));
        playSfx('tap');
      }, 650 + index * 750 + friend.readyDelay);
    });
  };

  const joinRoom = () => {
    if (joinCode.length !== 6) return;
    feedbackTap();
    setRole('guest');
    setCode(joinCode);
    setJoinCode('');
    autoStartedRef.current = false;
    setParticipants([
      { id: 'mira', name: 'Mira-chan', level: 7, ready: true, host: true },
      { id: 'sora', name: 'Kaito', level: 4, ready: true },
      { ...me, host: false },
    ]);
    setPhase('lobby');
  };

  const toggleReady = () => {
    feedbackTap();
    haptics.light();
    setParticipants(prev => prev.map(p => (p.me ? { ...p, ready: !p.ready } : p)));
  };

  const allReady = participants.length >= 2 && participants.every(p => p.ready);
  const myReady = Boolean(participants.find(p => p.me)?.ready);

  // Guest flow: the simulated host launches the arena once everyone (including you) is ready.
  useEffect(() => {
    if (phase !== 'lobby' || role !== 'guest' || !allReady || autoStartedRef.current) return;
    autoStartedRef.current = true;
    const timer = setTimeout(() => {
      setCountdown(3);
      setPhase('countdown');
    }, 1300);
    timersRef.current.push(timer);
    return () => clearTimeout(timer);
  }, [allReady, phase, role]);

  const startCountdown = () => {
    if (!allReady) return;
    playSfx('reward');
    haptics.success();
    setCountdown(3);
    setPhase('countdown');
  };

  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdown <= 0) {
      const timer = setTimeout(() => onStartQuiz(), 700);
      return () => clearTimeout(timer);
    }
    playSfx('tick');
    const timer = setTimeout(() => setCountdown(value => value - 1), 850);
    return () => clearTimeout(timer);
  }, [countdown, onStartQuiz, phase]);

  const copyInvite = async () => {
    const outcome = await shareText(`Rejoins mon salon Jump Star Quiz (Mode Découverte) : code ${code}`);
    if (outcome === 'copied' || outcome === 'shared') retention.notify('Invitation prête !', { message: `Code du salon : ${code}`, tone: 'success', icon: 'copy' });
  };

  const leave = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    setPhase('landing');
    setParticipants([]);
    setCodeDraft('');
  };

  if (phase === 'countdown') {
    const label = countdown > 0 ? String(countdown) : 'GO !';
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="light-content" />
        <LinearGradient colors={['#1C2F5C', '#2B1B50', '#3A142B']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.countdownWrap}>
          <Mascot size={146} mood="hype" />
          <Text accessibilityLiveRegion="assertive" style={styles.countdownNumber}>{t(label)}</Text>
          <Text style={styles.countdownLabel}>{t(countdown > 0 ? 'Tout le monde est prêt. L’arène s’ouvre.' : 'À toi de jouer !')}</Text>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 14 }}>
            {participants.map(p => <Avatar key={p.id} name={p.name} size={34} ring />)}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'lobby') {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="light-content" />
        <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
          <View style={styles.inner}>
            <View style={styles.topBar}>
              <PressableScale accessibilityRole="button" accessibilityLabel={t("Quitter le salon")} onPress={leave} sound style={styles.backChip}>
                <Icon name="chevron-back" size={18} color={colors.text} />
                <Text style={styles.backChipText}>{t("Quitter")}</Text>
              </PressableScale>
              <Tag label={t("Salon simulé · hors ligne")} color={colors.cyan} bg={`${colors.cyan}14`} border={`${colors.cyan}44`} icon="cloud-offline" />
            </View>

            <Text style={styles.title}>{t(allReady ? 'Tout le monde est prêt !' : role === 'host' ? 'Ton salon est ouvert.' : 'Bienvenue dans le salon !')}</Text>
            <Text style={styles.subtitle}>
              {t(role === 'host'
                ? 'Tes amis arrivent et se préparent. Lance l’arène quand tout le monde est prêt : mêmes questions, même chrono.'
                : 'Mira-chan t’a invité·e. Mets-toi prêt : l’hôte lance la partie dès que tout le monde est prêt.')}
            </Text>

            <LinearGradient colors={['#2B1F0B', '#1C1508']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.codeCard}>
              <Text style={styles.codeLabel}>{t("CODE DU SALON")}</Text>
              <Text style={styles.code} accessibilityLabel={t(`Code du salon ${code.split('').join(' ')}`)}>{code}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <Pressable accessibilityRole="button" accessibilityLabel={t("Copier l’invitation")} onPress={() => void copyInvite()} style={({ pressed }) => [styles.codeBtn, pressed && { opacity: 0.85 }]}>
                  <Icon name="copy" size={15} color="#231604" />
                  <Text style={styles.codeBtnText}>{t("Copier l’invitation")}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={t("Partager le code")} onPress={() => void copyInvite()} style={({ pressed }) => [styles.codeBtnGhost, pressed && { opacity: 0.85 }]}>
                  <Icon name="share-social" size={15} color={colors.gold} />
                </Pressable>
              </View>
            </LinearGradient>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t("Challengers")}</Text>
              <Text style={styles.count}>{participants.length}/6</Text>
            </View>
            <View style={{ gap: 8 }}>
              {participants.map(p => (
                <View key={p.id} style={[styles.playerRow, p.me && { borderColor: `${colors.blue}77`, backgroundColor: '#0F223D' }]}>
                  <Avatar name={p.name} size={42} />
                  <View style={{ flex: 1, marginLeft: 11 }}>
                    <Text style={styles.playerName} numberOfLines={1}>{p.name}{t(p.me ? ' · toi' : '')}</Text>
                    <Text style={styles.playerMeta}>{t("Niveau ")}{p.level} · {t(p.host ? 'Hôte' : p.ready ? 'Prêt·e' : 'Se prépare…')}</Text>
                  </View>
                  {p.ready ? (
                    <View style={styles.readyPill}>
                      <Icon name="checkmark-circle" size={14} color={colors.good} />
                      <Text style={styles.readyPillText}>{t("Prêt")}</Text>
                    </View>
                  ) : (
                    <View style={styles.waitingPill}>
                      <Pulse active scaleTo={1.3}><View style={styles.waitingDot} /></Pulse>
                      <Text style={styles.waitingPillText}>{t("En attente")}</Text>
                    </View>
                  )}
                </View>
              ))}
            </View>

            <View style={{ gap: 10, marginTop: 18 }}>
              <ChunkyButton
                label={t(myReady ? 'Je ne suis plus prêt·e' : 'Je suis prêt·e')}
                icon={myReady ? 'close-circle' : 'checkmark-circle'}
                tone={myReady ? 'outline' : 'mint'}
                onPress={toggleReady}
              />
              {role === 'host' ? (
                <ChunkyButton
                  label={t(allReady ? 'Ouvrir l’arène' : 'En attente des joueurs…')}
                  icon={allReady ? 'flash' : 'hourglass'}
                  disabled={!allReady}
                  onPress={startCountdown}
                />
              ) : (
                <Text style={styles.guestHint}>{t(myReady ? 'Prêt·e ! Mira-chan lance l’arène…' : 'Confirme quand tu es prêt·e, l’hôte s’occupe du reste.')}</Text>
              )}
            </View>

            <View style={styles.noteRow}>
              <Icon name="information-circle" size={14} color={colors.textDim} />
              <Text style={styles.noteText}>{t("Simulation locale : joueurs, préparation et départ simulés. En mode compétitif, le serveur vérifie la présence et la préparation de chaque joueur avant de lancer la partie.")}</Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.landingPage} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.inner}>
          <PressableScale accessibilityRole="button" accessibilityLabel={t("Retour")} onPress={onBack} sound style={styles.backChip}>
            <Icon name="chevron-back" size={18} color={colors.text} />
            <Text style={styles.backChipText}>{t("Retour")}</Text>
          </PressableScale>

          <Reveal style={{ alignItems: 'center', marginTop: 8 }}>
            <Mascot size={118} mood="hype" />
            <Tag label={t("Mode Découverte · salon simulé")} color={colors.violet} bg={`${colors.violet}18`} border={`${colors.violet}55`} icon="people" style={{ marginTop: 8 }} />
            <Text style={styles.landingTitle}>{t("Joue avec ton cercle.")}</Text>
            <Text style={styles.landingSub}>{t("Crée un salon et invite tes amis avec un code, ou rejoins-les. La partie démarre quand tout le monde est prêt.")}</Text>
          </Reveal>

          <Reveal delay={80} style={{ marginTop: 20, gap: 10 }}>
            <ChunkyButton label={t("Créer un salon")} icon="add-circle" onPress={createRoom} />
            <View style={styles.orRow}>
              <View style={styles.orLine} /><Text style={styles.orText}>{t("ou rejoindre avec un code")}</Text><View style={styles.orLine} />
            </View>
            <TextInput
              accessibilityLabel={t("Code du salon à six caractères")}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={6}
              value={joinCode}
              onChangeText={value => setJoinCode(value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              placeholder={t("DEMO42")}
              placeholderTextColor={colors.textDim}
              style={styles.codeInput}
              onSubmitEditing={joinRoom}
            />
            <ChunkyButton label={t("Rejoindre le salon")} icon="enter" tone="violet" disabled={joinCode.length !== 6} onPress={joinRoom} />
          </Reveal>

          <View style={styles.demoHintCard}>
            <IconMedallion name="people" size={40} accent={colors.violet} />
            <View style={{ flex: 1, marginLeft: 11 }}>
              <Text style={styles.demoHintTitle}>{t("Des amis simulés t’attendent")}</Text>
              <Text style={styles.demoHintText}>{t("Mira-chan, Kaito et Yuki_0w0 rejoignent le salon, se préparent et lancent la partie avec toi. Aucun serveur requis.")}</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 34 },
  landingPage: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 34 },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  backChip: { flexDirection: 'row', alignItems: 'center', gap: 3, alignSelf: 'flex-start', height: 40, paddingLeft: 6, paddingRight: 12, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  backChipText: { color: colors.text, fontSize: 13, fontWeight: '800' },
  title: { color: colors.text, fontSize: 28, lineHeight: 34, fontWeight: '900', letterSpacing: -0.6, marginTop: 16 },
  subtitle: { color: colors.textMuted, fontSize: 13.5, lineHeight: 20, fontWeight: '600', marginTop: 7 },
  codeCard: { marginTop: 16, borderRadius: radii.lg, borderWidth: 1, borderColor: `${colors.gold}55`, padding: 15, alignItems: 'center', ...elevation.card },
  codeLabel: { color: colors.textMuted, fontSize: 10, fontWeight: '900', letterSpacing: 1.6 },
  code: { color: colors.gold, fontSize: 38, fontWeight: '900', letterSpacing: 7, marginTop: 4 },
  codeBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.gold, borderRadius: radii.pill, height: 40, paddingHorizontal: 14 },
  codeBtnText: { color: '#231604', fontSize: 12.5, fontWeight: '900' },
  codeBtnGhost: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(6,10,20,0.45)', borderWidth: 1, borderColor: `${colors.gold}55` },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 9 },
  sectionTitle: { color: colors.text, fontSize: 19, fontWeight: '900' },
  count: { color: colors.blue, fontSize: 14, fontWeight: '900' },
  playerRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radii.md, paddingHorizontal: 11, paddingVertical: 9, minHeight: 64 },
  playerName: { color: colors.text, fontSize: 14.5, fontWeight: '900' },
  playerMeta: { color: colors.textMuted, fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  readyPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: `${colors.good}18`, borderWidth: 1, borderColor: `${colors.good}55`, borderRadius: radii.pill, paddingHorizontal: 9, height: 30 },
  readyPillText: { color: colors.good, fontSize: 11.5, fontWeight: '900' },
  waitingPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.line, borderRadius: radii.pill, paddingHorizontal: 9, height: 30 },
  waitingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.warning },
  waitingPillText: { color: colors.textMuted, fontSize: 11.5, fontWeight: '800' },
  guestHint: { color: colors.textMuted, fontSize: 12.5, fontWeight: '700', textAlign: 'center', lineHeight: 18 },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 16, paddingHorizontal: 2 },
  noteText: { flex: 1, color: colors.textDim, fontSize: 11, lineHeight: 16, fontWeight: '600' },

  landingTitle: { color: colors.text, fontSize: 31, lineHeight: 37, fontWeight: '900', letterSpacing: -0.7, marginTop: 14, textAlign: 'center' },
  landingSub: { color: colors.textMuted, fontSize: 14, lineHeight: 21, fontWeight: '600', marginTop: 9, textAlign: 'center', maxWidth: 360 },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 4 },
  orLine: { height: 1, backgroundColor: colors.line, flex: 1 },
  orText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  codeInput: { minHeight: 60, borderRadius: radii.md, borderWidth: 1.5, borderColor: colors.lineStrong, backgroundColor: colors.surface, color: colors.text, textAlign: 'center', letterSpacing: 8, fontSize: 23, fontWeight: '900' },
  demoHintCard: { flexDirection: 'row', alignItems: 'center', marginTop: 22, backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: 13 },
  demoHintTitle: { color: colors.text, fontSize: 14, fontWeight: '900' },
  demoHintText: { color: colors.textMuted, fontSize: 11.5, lineHeight: 16, fontWeight: '600', marginTop: 3 },

  countdownWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  countdownNumber: { color: colors.orange, fontSize: 118, lineHeight: 126, fontWeight: '900', fontVariant: ['tabular-nums'], textShadowColor: 'rgba(255,107,26,0.5)', textShadowRadius: 24 },
  countdownLabel: { color: colors.text, fontSize: 18, fontWeight: '800', textAlign: 'center', marginTop: 4 },
});
