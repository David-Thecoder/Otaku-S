import {useLocale} from '../i18n/Locale';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radii } from '../design/tokens';
import { Avatar, Icon, IconMedallion, IconName, PressableScale, Pulse, Tag } from '../components/ui';
import {
  COMMUNITY_CHANNELS, SIMULATED_REPLIES, buildSeedMessages,
  type CommunityChannelId, type CommunityMessage, type CommunityRole,
} from '../features/demo/communitySeed';
import { useRetention } from '../features/retention/RetentionProvider';
import { useAppReducedMotion } from '../design/MotionContext';
import { festivalAt, eventGoal, eventReward, type Festival } from '../features/arcade/decks';
import { feedbackTap, haptics, playSfx } from '../lib/feedback';

const QUICK_REACTIONS = ['🔥', '😂', '❤️', '👏', '👀', '🎮', '🧠', '💡'];

const ROLE_META: Record<CommunityRole, { label: string; color: string; bg: string }> = {
  host: { label: 'Hôte', color: '#FFD166', bg: 'rgba(255,209,102,0.14)' },
  modo: { label: 'Modo', color: '#FF4D9A', bg: 'rgba(255,77,154,0.14)' },
  senpai: { label: 'Senpai', color: '#22D3EE', bg: 'rgba(34,211,238,0.14)' },
  membre: { label: 'Membre', color: '#9AA9C5', bg: 'rgba(154,169,197,0.12)' },
};

function buildInitialMessages(now: number): Record<CommunityChannelId, CommunityMessage[]> {
  const result = {} as Record<CommunityChannelId, CommunityMessage[]>;
  for (const channel of COMMUNITY_CHANNELS) result[channel.id] = buildSeedMessages(channel.id, now);
  return result;
}

function formatRelative(createdAt: number, now: number): string {
  const minutes = Math.max(0, Math.round((now - createdAt) / 60000));
  if (minutes < 1) return 'à l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return 'hier';
}

/** One hidden spoiler span. Rendered as nested Text so it flows inline with the message. */
function SpoilerSpan({ text }: { text: string }) {
  const {t}=useLocale();

  const [revealed, setRevealed] = useState(false);
  return (
    <Text
      accessibilityRole="button"
      accessibilityLabel={t(revealed ? `Spoiler révélé : ${text}` : 'Spoiler masqué, appuie pour révéler')}
      onPress={() => { if (!revealed) { playSfx('tap'); haptics.light(); setRevealed(true); } }}
      style={revealed ? styles.spoilerRevealed : styles.spoilerHidden}
    >
      {t(revealed ? ` ${text} ` : '  Spoiler · toucher pour révéler  ')}
    </Text>
  );
}

/** Renders message text with ||spoiler|| markup hidden behind a tap-to-reveal veil. */
function RichBody({ body }: { body: string }) {
  const {t}=useLocale();

  const nodes: React.ReactNode[] = [];
  const regex = /\|\|([\s\S]+?)\|\|/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = regex.exec(body)) !== null) {
    if (match.index > last) nodes.push(body.slice(last, match.index));
    nodes.push(<SpoilerSpan key={`sp-${index}`} text={match[1]} />);
    index += 1;
    last = regex.lastIndex;
  }
  if (last < body.length) nodes.push(body.slice(last));
  return <Text style={styles.msgBody}>{nodes}</Text>;
}

export function CommunityScreen({onFestival}:{onFestival?:(event:Festival)=>void} = {}) {
  const {t}=useLocale();

  const event = festivalAt(new Date());
  const retention = useRetention();
  const reduced = useAppReducedMotion();
  const { state, levelInfo } = retention;
  const [channel, setChannel] = useState<CommunityChannelId>('general');
  const [messagesByChannel, setMessagesByChannel] = useState<Record<CommunityChannelId, CommunityMessage[]>>(() => buildInitialMessages(Date.now()));
  const [draft, setDraft] = useState('');
  const [pickerFor, setPickerFor] = useState<string>();
  const [typing, setTyping] = useState<{ channel: CommunityChannelId; name: string } | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const timeoutsRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const replyIndexRef = useRef<Record<CommunityChannelId, number>>({ general: 0, theories: 0, memes: 0, entraide: 0, events: 0 });
  const now = Date.now();

  const activeChannel = COMMUNITY_CHANNELS.find(c => c.id === channel) ?? COMMUNITY_CHANNELS[0];
  const messages = messagesByChannel[channel];

  useEffect(() => {
    const timeouts = timeoutsRef.current;
    return () => { timeouts.forEach(clearTimeout); };
  }, []);

  // Keep the newest message / typing indicator in view.
  useEffect(() => {
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: !reduced }), 70);
    return () => clearTimeout(timer);
  }, [channel, messages.length, typing?.name, reduced]);

  const selectChannel = (id: CommunityChannelId) => {
    if (id === channel) return;
    feedbackTap();
    setChannel(id);
    setPickerFor(undefined);
    setDraft('');
  };

  const toggleReaction = useCallback((messageId: string, emoji: string) => {
    const existing = messagesByChannel[channel].find(message => message.id === messageId);
    const adding = !(existing?.reactions[emoji] ?? []).includes('me');
    setMessagesByChannel(prev => ({
      ...prev,
      [channel]: prev[channel].map(message => {
        if (message.id !== messageId) return message;
        const current = message.reactions[emoji] ?? [];
        const nextUsers = current.includes('me') ? current.filter(user => user !== 'me') : [...current, 'me'];
        const reactions = { ...message.reactions };
        if (nextUsers.length === 0) delete reactions[emoji]; else reactions[emoji] = nextUsers;
        return { ...message, reactions };
      }),
    }));
    if (adding) {
      feedbackTap();
      retention.toggleReaction();
    }
  }, [channel, messagesByChannel, retention]);

  const sendMessage = () => {
    const body = draft.trim();
    if (!body) return;
    const targetChannel = channel;
    const mine: CommunityMessage = {
      id: `me-${Date.now()}`,
      channel: targetChannel,
      authorId: 'me',
      authorName: state.profile.name,
      authorLevel: levelInfo.level,
      role: 'membre',
      body: body.slice(0, 280),
      createdAt: Date.now(),
      reactions: {},
      mine: true,
    };
    setMessagesByChannel(prev => ({ ...prev, [targetChannel]: [...prev[targetChannel], mine] }));
    setDraft('');
    setPickerFor(undefined);
    playSfx('whoosh');
    haptics.light();
    retention.sendCommunityMessage();

    const pool = SIMULATED_REPLIES[targetChannel];
    const reply = pool[replyIndexRef.current[targetChannel] % pool.length];
    replyIndexRef.current[targetChannel] += 1;
    setTyping({ channel: targetChannel, name: reply.authorName });
    const timer = setTimeout(() => {
      setMessagesByChannel(prev => ({
        ...prev,
        [targetChannel]: [
          ...prev[targetChannel],
          {
            id: `sim-${Date.now()}`,
            channel: targetChannel,
            authorId: reply.authorId,
            authorName: reply.authorName,
            authorLevel: reply.authorLevel,
            role: reply.role,
            body: reply.body,
            createdAt: Date.now(),
            reactions: reply.reaction ? { [reply.reaction]: ['mira'] } : {},
          },
        ],
      }));
      setTyping(current => (current && current.channel === targetChannel && current.name === reply.authorName ? null : current));
      feedbackTap();
    }, 2000);
    timeoutsRef.current.push(timer);
  };


  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <View style={styles.inner}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>{t("COMMUNAUTÉ")}</Text>
            <Text style={styles.title}>{t("Le Village")}</Text>
          </View>
          <View style={styles.onlinePill}>
            <Pulse active scaleTo={1.35}>
              <View style={styles.onlineDot} />
            </Pulse>
            <Text style={styles.onlineText}>{t("Simulation locale")}</Text>
          </View>
        </View>

        {/* Channels */}
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.channelRow}>
            {COMMUNITY_CHANNELS.map(item => {
              const active = item.id === channel;
              const unread = item.id === 'events' && !!onFestival && state.journal?.festival?.id !== event.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="tab"
                  aria-selected={active}
                  accessibilityLabel={t(`Salon ${item.label}`)}
                  onPress={() => selectChannel(item.id)}
                  style={[styles.channelChip, active && { borderColor: item.accent, backgroundColor: `${item.accent}1E` }]}
                >
                  <Icon name={item.icon as IconName} size={15} color={active ? item.accent : colors.textMuted} />
                  <Text style={[styles.channelChipText, active && { color: colors.text }]}>{t(item.label)}</Text>
                  {t(unread ? <View style={[styles.unreadDot, { backgroundColor: item.accent }]} /> : null)}
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={styles.channelDesc}>
            <Icon name={activeChannel.spoiler ? 'eye-off' : 'chatbubble-ellipses'} size={13} color={activeChannel.accent} />
            <Text style={styles.channelDescText} numberOfLines={2}>{t(activeChannel.description)}</Text>
          </View>
        </View>

        {/* Messages */}
        <ScrollView
          ref={scrollRef}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {onFestival&&<LinearGradient colors={['#2B1A5C', '#3A1540']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.eventCard}>
            <View style={styles.eventTop}>
              <IconMedallion name="calendar" size={42} accent={colors.gold} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Tag label={'Festival · jusqu’au '+event.end.toLocaleDateString('fr-FR',{day:'numeric',month:'short'})} color={colors.gold} bg="rgba(6,10,20,0.4)" border={`${colors.gold}55`} icon="megaphone" />
                <Text style={styles.eventTitle}>{t(event.title)}</Text>
              </View>
            </View>
            <Text style={styles.eventDesc}>{t("7 questions sans chrono. Obtiens ")}{eventGoal} {t("bonnes réponses pour gagner ")}{eventReward} {t("gemmes une fois cette semaine.")}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Jouer le festival")}
              onPress={()=>onFestival(event)}
              style={({ pressed }) => [styles.eventBtn, pressed && { transform: [{ scale: 0.97 }] }]}
            >
              <Icon name="play" size={16} color="#231604" />
              <Text style={styles.eventBtnText}>{t("Jouer le festival")}</Text>
            </Pressable>
          </LinearGradient>}

          <View style={styles.channelIntro}>
            <View style={[styles.channelIntroIcon, { backgroundColor: `${activeChannel.accent}1E` }]}>
              <Icon name={activeChannel.icon as IconName} size={18} color={activeChannel.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.channelIntroTitle}>#{t(activeChannel.label)}</Text>
              <Text style={styles.channelIntroSub}>{t("Bienvenue dans le salon · messages simulés localement en Mode Découverte.")}</Text>
            </View>
          </View>

          {messages.map((message, index) => {
            const previous = messages[index - 1];
            const grouped = Boolean(previous && previous.authorId === message.authorId && message.createdAt - previous.createdAt < 5 * 60000 && !message.mine);
            return (
              <MessageRow
                key={message.id}
                message={t(message)}
                grouped={grouped}
                now={now}
                pickerOpen={pickerFor === message.id}
                onTogglePicker={() => setPickerFor(current => (current === message.id ? undefined : message.id))}
                onReact={emoji => { toggleReaction(message.id, emoji); setPickerFor(undefined); }}
              />
            );
          })}

          {typing && typing.channel === channel ? (
            <View style={styles.typingRow} accessibilityLiveRegion="polite">
              <Avatar name={typing.name} size={30} />
              <View style={styles.typingBubble}>
                <Pulse active scaleTo={1.2}><View style={styles.typingDot} /></Pulse>
                <Pulse active scaleTo={1.2}><View style={[styles.typingDot, { opacity: 0.7 }]} /></Pulse>
                <Pulse active scaleTo={1.2}><View style={[styles.typingDot, { opacity: 0.45 }]} /></Pulse>
                <Text style={styles.typingText}>{typing.name} {t("écrit…")}</Text>
              </View>
            </View>
          ) : null}
        </ScrollView>

        {/* Composer */}
        <View style={styles.composer}>
          <Avatar name={state.profile.name} size={34} />
          <View style={styles.inputWrap}>
            <TextInput
              accessibilityLabel={t(`Écrire un message dans le salon ${activeChannel.label}`)}
              value={draft}
              onChangeText={setDraft}
              placeholder={t(`Écris dans #${activeChannel.label}…`)}
              placeholderTextColor={colors.textDim}
              style={styles.input}
              multiline
              maxLength={280}
              onSubmitEditing={() => sendMessage()}
              blurOnSubmit={false}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Envoyer le message")}
            aria-disabled={draft.trim().length === 0}
            disabled={draft.trim().length === 0}
            onPress={t(sendMessage)}
            style={[styles.sendBtn, draft.trim().length === 0 && { opacity: 0.4 }]}
          >
            <Icon name="send" size={18} color="#04121F" />
          </Pressable>
        </View>
        <Text style={styles.composerHint}>{t("Spoilers entre ||doubles barres|| · sois bienveillant·e · max 280 caractères")}</Text>
      </View>
    </SafeAreaView>
  );
}

function MessageRow({
  message, grouped, now, pickerOpen, onTogglePicker, onReact,
}: {
  message: CommunityMessage;
  grouped: boolean;
  now: number;
  pickerOpen: boolean;
  onTogglePicker: () => void;
  onReact: (emoji: string) => void;
}) {
  const {t}=useLocale();

  const role = message.role ? ROLE_META[message.role] : undefined;
  const reactions = Object.entries(message.reactions).filter(([, users]) => users.length > 0);
  return (
    <View style={[styles.msgRow, message.mine && styles.msgRowMine, grouped && { marginTop: -4 }]}>
      {t(grouped ? (
        <View style={{ width: 38, alignItems: 'center' }}>
          <Text style={styles.groupedTime}>{formatRelative(message.createdAt, now).replace('il y a ', '')}</Text>
        </View>
      ) : (
        <Avatar name={message.authorName} size={38} />
      ))}
      <View style={{ flex: 1 }}>
        {!grouped ? (
          <View style={styles.msgHead}>
            <Text style={[styles.authorName, { color: role?.color ?? '#C9D6EE' }]} numberOfLines={1}>{message.authorName}</Text>
            {role && message.role !== 'membre' ? (
              <View style={[styles.roleBadge, { backgroundColor: role.bg }]}>
                <Text style={[styles.roleBadgeText, { color: role.color }]}>{t(role.label)}</Text>
              </View>
            ) : null}
            {message.mine ? (
              <View style={[styles.roleBadge, { backgroundColor: 'rgba(60,224,138,0.14)' }]}>
                <Text style={[styles.roleBadgeText, { color: colors.good }]}>{t("Toi")}</Text>
              </View>
            ) : (
              <Text style={styles.levelText}>{t("Nv ")}{message.authorLevel}</Text>
            )}
            <Text style={styles.timeText}>· {formatRelative(message.createdAt, now)}</Text>
          </View>
        ) : null}

        <RichBody body={message.body} />

        <View style={styles.reactionRow}>
          {reactions.map(([emoji, users]) => {
            const mine = users.includes('me');
            return (
              <Pressable
                key={emoji}
                accessibilityRole="button"
                accessibilityLabel={t(`Réaction ${emoji}, ${users.length} personne${users.length > 1 ? 's' : ''}${mine ? ', dont toi' : ''}`)}
                aria-selected={mine}
                onPress={() => onReact(emoji)}
                style={[styles.reactionPill, mine && { borderColor: colors.cyan, backgroundColor: `${colors.cyan}22` }]}
              >
                <Text style={styles.reactionEmoji}>{emoji}</Text>
                <Text style={[styles.reactionCount, mine && { color: colors.cyan }]}>{users.length}</Text>
              </Pressable>
            );
          })}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(pickerOpen ? 'Fermer les réactions' : 'Ajouter une réaction')}
            onPress={onTogglePicker}
            style={[styles.reactionPill, styles.reactionAdd, pickerOpen && { borderColor: colors.blue, backgroundColor: `${colors.blue}1E` }]}
          >
            <Icon name={pickerOpen ? 'close' : 'add'} size={14} color={pickerOpen ? colors.blue : colors.textMuted} />
          </Pressable>
        </View>

        {pickerOpen ? (
          <View style={styles.picker}>
            {QUICK_REACTIONS.map(emoji => (
              <Pressable
                key={emoji}
                accessibilityRole="button"
                accessibilityLabel={t(`Réagir avec ${emoji}`)}
                onPress={() => onReact(emoji)}
                style={({ pressed }) => [styles.pickerItem, pressed && { transform: [{ scale: 1.15 }] }]}
              >
                <Text style={{ fontSize: 19 }}>{emoji}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  inner: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, gap: 10 },
  eyebrow: { color: colors.blue, fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  title: { color: colors.text, fontSize: 25, fontWeight: '900', letterSpacing: -0.5, marginTop: 2 },
  onlinePill: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(60,224,138,0.1)', borderWidth: 1, borderColor: 'rgba(60,224,138,0.3)', borderRadius: radii.pill, paddingHorizontal: 11, height: 34 },
  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.good },
  onlineText: { color: colors.good, fontSize: 11.5, fontWeight: '900' },

  channelRow: { paddingHorizontal: 16, gap: 7, paddingBottom: 8, paddingTop: 2 },
  channelChip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 12, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  channelChipText: { color: colors.textMuted, fontSize: 13, fontWeight: '800' },
  unreadDot: { width: 6, height: 6, borderRadius: 3, marginLeft: 1 },
  channelDesc: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingBottom: 8 },
  channelDescText: { flex: 1, color: colors.textMuted, fontSize: 12, fontWeight: '600' },

  list: { flex: 1 },
  listContent: { paddingHorizontal: 12, paddingBottom: 16, gap: 8 },

  eventCard: { borderRadius: radii.lg, borderWidth: 1, borderColor: 'rgba(255,209,102,0.32)', padding: 13 },
  eventTop: { flexDirection: 'row', alignItems: 'center' },
  eventTitle: { color: colors.text, fontSize: 17, fontWeight: '900', marginTop: 6 },
  eventDesc: { color: '#D6C9F5', fontSize: 12.5, lineHeight: 18, fontWeight: '600', marginTop: 9 },
  eventBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.gold, borderRadius: radii.pill, paddingHorizontal: 14, height: 40, marginTop: 11 },
  eventBtnJoined: { backgroundColor: 'rgba(6,10,20,0.45)', borderWidth: 1, borderColor: 'rgba(60,224,138,0.45)' },
  eventBtnText: { color: '#231604', fontSize: 13, fontWeight: '900' },

  channelIntro: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingHorizontal: 2 },
  channelIntroIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  channelIntroTitle: { color: colors.text, fontSize: 15, fontWeight: '900' },
  channelIntroSub: { color: colors.textDim, fontSize: 11.5, fontWeight: '600', marginTop: 2, lineHeight: 15 },

  msgRow: { flexDirection: 'row', gap: 10, paddingVertical: 8, paddingHorizontal: 8, borderRadius: radii.md },
  msgRowMine: { backgroundColor: 'rgba(56,189,248,0.06)', borderWidth: 1, borderColor: 'rgba(56,189,248,0.16)' },
  groupedTime: { color: colors.textDim, fontSize: 9, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  msgHead: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 3 },
  authorName: { fontSize: 13.5, fontWeight: '900', maxWidth: 150 },
  roleBadge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  roleBadgeText: { fontSize: 9.5, fontWeight: '900', letterSpacing: 0.4, textTransform: 'uppercase' },
  levelText: { color: colors.textDim, fontSize: 10, fontWeight: '800' },
  timeText: { color: colors.textDim, fontSize: 10.5, fontWeight: '600' },
  msgBody: { color: '#DCE5F7', fontSize: 14, lineHeight: 21, fontWeight: '500' },
  spoilerHidden: { color: '#0B1120', backgroundColor: '#1B2740', fontWeight: '900', borderRadius: 6, overflow: 'hidden', fontSize: 12, letterSpacing: 0.4 },
  spoilerRevealed: { color: '#FFE4B5', backgroundColor: 'rgba(255,181,71,0.16)', fontWeight: '700', borderRadius: 4 },

  reactionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8, alignItems: 'center' },
  reactionPill: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 30, paddingHorizontal: 9, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  reactionEmoji: { fontSize: 13 },
  reactionCount: { color: colors.textMuted, fontSize: 11.5, fontWeight: '900' },
  reactionAdd: { paddingHorizontal: 8, backgroundColor: 'transparent', borderStyle: 'dashed' },
  picker: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 8, backgroundColor: colors.surfaceRaised, borderRadius: radii.md, borderWidth: 1, borderColor: colors.lineStrong, padding: 6, alignSelf: 'flex-start' },
  pickerItem: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },

  typingRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 8, paddingVertical: 6 },
  typingBubble: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.surface, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 11, height: 34 },
  typingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.blue },
  typingText: { color: colors.textMuted, fontSize: 11.5, fontWeight: '700', marginLeft: 4 },

  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 9, paddingBottom: 5, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg },
  inputWrap: { flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radii.lg, paddingHorizontal: 13, paddingVertical: 5, minHeight: 44, justifyContent: 'center' },
  input: { color: colors.text, fontSize: 14.5, fontWeight: '600', maxHeight: 96, paddingTop: 7, paddingBottom: 7 },
  sendBtn: { width: 44, height: 44, borderRadius: 16, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  composerHint: { color: colors.textDim, fontSize: 10, fontWeight: '600', textAlign: 'center', paddingBottom: 7, paddingHorizontal: 12 },
});
