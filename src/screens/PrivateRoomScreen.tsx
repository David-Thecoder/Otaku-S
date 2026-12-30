import {useLocale} from '../i18n/Locale';
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Pressable, SafeAreaView, ScrollView, Share, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, elevation, motion, opacity, radii, spacing, type } from '../design/tokens';
import { useReducedMotion } from '../design/useReducedMotion';
import { normalizeRoomCode } from '../features/rooms/roomApi';
import { usePrivateRoom } from '../features/rooms/usePrivateRoom';

type Props = { currentUserId: string; initialRoomId?: string; onBack: () => void; onLeaderboard: (roomId: string) => void; onQuizReady: (sessionId: string, roomId: string) => void };

export function PrivateRoomScreen({ currentUserId, initialRoomId, onBack, onLeaderboard, onQuizReady }: Props) {
  const {t}=useLocale();

  const { room, loading, error, connection, create, join, start, leave, rematch, ready } = usePrivateRoom(initialRoomId);
  const [code, setCode] = useState('');
  const [countdown, setCountdown] = useState<number>();
  const reducedMotion = useReducedMotion();
  const entrance = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) return entrance.setValue(1);
    Animated.timing(entrance, { toValue: 1, duration: motion.reveal, useNativeDriver: true }).start();
  }, [entrance, reducedMotion]);

  useEffect(() => {
    if (room?.status !== 'active' || !room.my_quiz_session_id || countdown !== undefined) return;
    setCountdown(3);
    void AccessibilityInfo.announceForAccessibility('La partie commence dans trois secondes.');
  }, [countdown, room]);

  useEffect(() => {
    if (countdown === undefined || !room?.my_quiz_session_id) return;
    if (countdown === 0) {
      onQuizReady(room.my_quiz_session_id, room.id);
      return;
    }
    const timer = setTimeout(() => setCountdown(value => value === undefined ? undefined : value - 1), 800);
    return () => clearTimeout(timer);
  }, [countdown, onQuizReady, room]);

  const leaveAndReturn = async () => { await leave(); onBack(); };

  if (countdown !== undefined && countdown > 0) return <SafeAreaView style={styles.safe}><View style={styles.countdown}><Text accessibilityLiveRegion="assertive" style={styles.countdownNumber}>{countdown}</Text><Text style={styles.countdownLabel}>{t("Reste concentré. L’arène s’ouvre.")}</Text></View></SafeAreaView>;

  if (!room) return <SafeAreaView style={styles.safe}><StatusBar barStyle="light-content" /><Animated.View style={[styles.landing, { opacity: entrance, transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [reducedMotion ? 0 : 12, 0] }) }] }] }>
    <Pressable accessibilityRole="button" accessibilityLabel={t("Retour à l’accueil")} onPress={onBack} style={styles.back}><Text style={styles.backText}>{t("Retour")}</Text></Pressable>
    <Text style={styles.title}>{t("Joue avec ton cercle.")}</Text><Text style={styles.subtitle}>{t("Crée un salon ou saisis le code reçu. La partie démarre quand tout le monde est prêt.")}</Text>
    <Action label={t("Créer un salon")} onPress={() => void create('medium')} loading={loading} />
    <View style={styles.orRow}><View style={styles.line} /><Text style={styles.or}>{t("ou rejoindre")}</Text><View style={styles.line} /></View>
    <TextInput accessibilityLabel={t("Code du salon à six caractères")} autoCapitalize="characters" maxLength={6} value={code} onChangeText={value => setCode(normalizeRoomCode(value))} placeholder={t("JSQ7K2")} placeholderTextColor={colors.textMuted} style={styles.input} />
    <Action label={t("Rejoindre")} tone="secondary" disabled={loading || code.length !== 6} onPress={() => void join(code)} />
    {t(error ? <InlineError message={error} /> : null)}
  </Animated.View></SafeAreaView>;

  const isHost = room.host_user_id === currentUserId;
  const me = room.participants.find(participant => participant.user_id === currentUserId);
  const allReady = room.participants.length >= 2 && room.participants.every(participant => participant.is_ready);
  const completed = room.status === 'completed';

  return <SafeAreaView style={styles.safe}><StatusBar barStyle="light-content" /><ScrollView contentContainerStyle={styles.page}>
    <View style={styles.topBar}><Pressable accessibilityRole="button" onPress={() => void leaveAndReturn()} hitSlop={10}><Text style={styles.backText}>{t("Quitter")}</Text></Pressable><StatusPill connection={connection} /></View>
    <Text style={styles.roomTitle}>{t(completed ? 'La manche est jouée.' : room.status === 'waiting' ? 'Tout le monde est là ?' : 'Arène ouverte')}</Text>
    <Text style={styles.roomSubtitle}>{t(completed ? 'Compare les scores, puis relance la rivalité.' : 'Un départ synchronisé. Les mêmes questions. Le serveur arbitre.')}</Text>

    <Pressable accessibilityRole="button" accessibilityLabel={t(`Partager le code ${room.code}`)} onPress={() => void Share.share({ message: `Rejoins mon salon Jump Star Quiz : ${room.code}` })} style={styles.codeCard}>
      <Text style={styles.codeLabel}>{t("Code du salon")}</Text><Text style={styles.code}>{room.code}</Text><Text style={styles.share}>{t("Partager l’invitation")}</Text>
    </Pressable>

    <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{t(completed ? 'Classement de la manche' : 'Challengers')}</Text><Text style={styles.count}>{room.participants.length}/{room.max_players}</Text></View>
    {room.participants.map((participant, index) => <View key={participant.user_id} style={[styles.participant, participant.user_id === currentUserId && styles.me]}>
      <Text style={styles.position}>{t(completed ? String(index + 1).padStart(2, '0') : '')}</Text><View style={styles.avatar}><Text style={styles.avatarText}>{participant.username.slice(0, 1).toUpperCase()}</Text></View>
      <View style={styles.playerCopy}><Text numberOfLines={1} style={styles.username}>{participant.username}{t(participant.user_id === currentUserId ? ' · toi' : '')}</Text><Text style={styles.playerMeta}>{t(participant.role === 'host' ? 'Hôte' : participant.finished ? 'Terminé' : participant.is_ready ? 'Prêt' : 'En attente')}</Text></View>
      {completed || participant.finished ? <Text style={styles.score}>{participant.score.toLocaleString('fr-FR')}</Text> : <View accessibilityLabel={t(participant.is_ready ? 'Prêt' : 'Pas encore prêt')} style={[styles.readyDot, !participant.is_ready && styles.notReady]} />}
    </View>)}

    {t(error ? <InlineError message={error} /> : null)}
    {completed ? <><Action label={t(isHost ? 'Lancer la revanche' : 'Voir le classement')} onPress={() => isHost ? void rematch() : onLeaderboard(room.id)} loading={loading} /><Action label={t("Classement complet")} tone="secondary" onPress={() => onLeaderboard(room.id)} /></> : <>
      <Action label={t(me?.is_ready ? 'Je ne suis plus prêt' : 'Je suis prêt')} tone={me?.is_ready ? 'secondary' : 'primary'} onPress={() => void ready(!me?.is_ready)} loading={loading} />
      {isHost ? <Action label={t(allReady ? 'Ouvrir l’arène' : 'En attente des joueurs')} tone="secondary" disabled={!allReady || loading || room.status !== 'waiting'} onPress={() => void start()} /> : <Text accessibilityLiveRegion="polite" style={styles.waitingText}>{t(me?.is_ready ? 'Prêt. L’hôte lancera la partie.' : 'Confirme quand tu es prêt.')}</Text>}
    </>}
  </ScrollView></SafeAreaView>;
}

function StatusPill({ connection }: { connection: 'connecting' | 'live' | 'reconnecting' | 'offline' }) {
  const {t}=useLocale();
 const live = connection === 'live'; return <View style={[styles.status, !live && styles.statusWarn]}><View style={[styles.statusDot, !live && styles.statusDotWarn]} /><Text style={styles.statusText}>{t(live ? 'En direct' : connection === 'offline' ? 'Hors ligne' : 'Reconnexion')}</Text></View>; }
function InlineError({ message }: { message: string }) {
  const {t}=useLocale();
 return <View accessibilityRole="alert" style={styles.errorBox}><Text style={styles.error}>{t(message)}</Text></View>; }
function Action({ label, onPress, tone = 'primary', disabled = false, loading = false }: { label: string; onPress: () => void; tone?: 'primary' | 'secondary'; disabled?: boolean; loading?: boolean }) {
  const {t}=useLocale();
 return <Pressable accessibilityRole="button" aria-disabled={disabled} aria-busy={loading} disabled={disabled || loading} onPress={onPress} style={({ pressed }) => [styles.action, tone === 'secondary' && styles.secondary, pressed && styles.pressed, (disabled || loading) && styles.disabled]}>{loading ? <ActivityIndicator color={tone === 'primary' ? colors.textOnBrand : colors.orange} /> : <Text style={[styles.actionText, tone === 'secondary' && styles.secondaryText]}>{t(label)}</Text>}</Pressable>; }

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg }, landing: { flex: 1, justifyContent: 'center', padding: spacing.lg }, page: { padding: spacing.lg, paddingBottom: spacing.xxl },
  back: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center', marginBottom: spacing.xl }, backText: { color: colors.blue, fontSize: type.body, fontWeight: '800' },
  title: { color: colors.text, fontSize: 40, lineHeight: 45, fontWeight: '900' }, subtitle: { color: colors.textMuted, fontSize: 17, lineHeight: 25, marginTop: spacing.sm, marginBottom: spacing.md },
  action: { minHeight: 58, marginTop: spacing.md, borderRadius: radii.md, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center' }, secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }, actionText: { color: colors.textOnBrand, fontSize: 16, fontWeight: '900' }, secondaryText: { color: colors.text }, pressed: { opacity: opacity.pressed, transform: [{ scale: 0.985 }] }, disabled: { opacity: opacity.disabled },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginVertical: spacing.lg }, line: { height: 1, backgroundColor: colors.line, flex: 1 }, or: { color: colors.textMuted, fontWeight: '700' },
  input: { minHeight: 64, borderRadius: radii.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, color: colors.text, textAlign: 'center', letterSpacing: 7, fontSize: 23, fontWeight: '900' },
  topBar: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, roomTitle: { color: colors.text, fontSize: type.title, lineHeight: 36, fontWeight: '900', marginTop: spacing.md }, roomSubtitle: { color: colors.textMuted, lineHeight: 22, marginTop: spacing.xs },
  status: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, minHeight: 34, borderRadius: radii.pill, backgroundColor: colors.surfaceCool }, statusWarn: { backgroundColor: colors.surfaceWarm }, statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.good, marginRight: 7 }, statusDotWarn: { backgroundColor: colors.warning }, statusText: { color: colors.text, fontSize: 12, fontWeight: '800' },
  codeCard: { marginTop: spacing.lg, padding: spacing.lg, alignItems: 'center', borderRadius: radii.lg, borderWidth: 1, borderColor: colors.orange, backgroundColor: colors.surfaceWarm, ...elevation.floating }, codeLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '800' }, code: { color: colors.text, fontSize: 38, fontWeight: '900', letterSpacing: 8, marginTop: spacing.xs }, share: { color: colors.orange, fontWeight: '800', marginTop: spacing.xs },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xl, marginBottom: spacing.sm }, sectionTitle: { color: colors.text, fontSize: 20, fontWeight: '900' }, count: { color: colors.blue, fontWeight: '900' },
  participant: { minHeight: 70, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, marginBottom: 9, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }, me: { borderColor: colors.blue, backgroundColor: colors.surfaceCool }, position: { width: 24, color: colors.textMuted, fontWeight: '900' }, avatar: { width: 42, height: 42, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised, marginRight: 12 }, avatarText: { color: colors.orange, fontWeight: '900' }, playerCopy: { flex: 1 }, username: { color: colors.text, fontWeight: '800' }, playerMeta: { color: colors.textMuted, fontSize: 12, marginTop: 3 }, score: { color: colors.blue, fontWeight: '900' }, readyDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.good }, notReady: { backgroundColor: colors.line }, waitingText: { color: colors.textMuted, fontWeight: '700', textAlign: 'center', marginTop: spacing.md },
  errorBox: { marginTop: spacing.md, borderRadius: radii.sm, padding: 12, backgroundColor: '#321820' }, error: { color: colors.bad, textAlign: 'center', fontWeight: '700' },
  countdown: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg }, countdownNumber: { color: colors.orange, fontSize: 112, lineHeight: 124, fontWeight: '900', fontVariant: ['tabular-nums'] }, countdownLabel: { color: colors.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
});
