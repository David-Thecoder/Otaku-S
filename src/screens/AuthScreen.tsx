import {useLocale} from '../i18n/Locale';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radii, spacing } from '../design/tokens';
import { Mascot } from '../components/Mascot';
import { ChunkyButton, Halftone, Icon, Reveal, SpeedLines, Tag } from '../components/ui';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const PSEUDOS = ['SoraKun', 'Mira-chan', 'NekoJack', 'Yuki_0w0', 'Ren.exe', 'Hoshi'];
const PERKS: Array<{ icon: React.ComponentProps<typeof Icon>['name']; label: string; accent: string }> = [
  { icon: 'flash', label: 'Quiz chrono justes & rapides', accent: colors.orange },
  { icon: 'flame', label: 'Série quotidienne à entretenir', accent: colors.gold },
  { icon: 'game-controller', label: 'Guess Up hors ligne entre amis', accent: colors.cyan },
  { icon: 'chatbubbles', label: 'Village façon Discord', accent: colors.blue },
];

export function AuthScreen({ onEnterDemo, liveEnabled = isSupabaseConfigured }: { onEnterDemo: (name: string) => void; liveEnabled?: boolean }) {
  const {t}=useLocale();

  const [demoName, setDemoName] = useState('');
  const [showLive, setShowLive] = useState(false);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string>();
  const suggestion = useMemo(() => PSEUDOS[Math.floor(Math.random() * PSEUDOS.length)], []);

  const enterDemo = () => {
    onEnterDemo(demoName.trim() || 'Challenger');
  };

  const submitLive = async () => {
    if (!liveEnabled) { setMessage('Le mode compétitif n’est pas configuré sur cette installation.'); return; }
    if (!email.trim() || password.length < 8) { setMessage('Utilise un email valide et au moins 8 caractères.'); return; }
    setLoading(true); setMessage(undefined);
    const result = mode === 'signin'
      ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
      : await supabase.auth.signUp({ email: email.trim(), password });
    setLoading(false);
    if (result.error) setMessage(result.error.message);
    else if (mode === 'signup' && !result.data.session) setMessage('Vérifie ta boîte mail pour confirmer ton compte.');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.inner}>
          <LinearGradient colors={['#1B1640', '#2B1128', colors.bg]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.backdrop} pointerEvents="none">
            <Halftone color={colors.violet} opacity={0.16} rows={8} cols={9} style={{ position: 'absolute', right: -10, top: 0, transform: [{ rotate: '10deg' }] }} />
            <SpeedLines color={colors.orange} opacity={0.18} style={{ left: -30, top: 30 }} />
          </LinearGradient>

          <Reveal style={styles.hero}>
            <View style={styles.logoRow}>
              <View style={styles.logoMark}><Icon name="star" size={15} color="#0B0D18" /></View>
              <Text style={styles.logoText}>{t("JUMP STAR QUIZ")}</Text>
            </View>
            <View style={styles.mascotWrap}>
              <Mascot size={150} mood="hype" />
              <View style={styles.bubble}>
                <Text style={styles.bubbleText}>{t("« Prêt·e à faire trembler le classement ? »")}</Text>
              </View>
            </View>
            <Text style={styles.title}>{t("Ton quiz otaku,")}{t('\n')}{t("ta série, ton village.")}</Text>
            <Text style={styles.subtitle}>{t("Des parties chrono, une flamme à ne pas perdre et des rivaux qui n’attendent que toi.")}</Text>
          </Reveal>

          <Reveal delay={90} style={styles.perks}>
            {PERKS.map(perk => (
              <View key={perk.label} style={styles.perk}>
                <View style={[styles.perkIcon, { backgroundColor: `${perk.accent}1F`, borderColor: `${perk.accent}44` }]}>
                  <Icon name={perk.icon} size={15} color={perk.accent} />
                </View>
                <Text style={styles.perkText}>{t(perk.label)}</Text>
              </View>
            ))}
          </Reveal>

          <Reveal delay={160} style={styles.demoCard}>
            <View style={styles.demoHeader}>
              <Tag label={t("Mode Découverte")} color={colors.cyan} bg={`${colors.cyan}18`} border={`${colors.cyan}55`} icon="sparkles" />
              <Text style={styles.demoHint}>{t("Hors ligne · sans inscription")}</Text>
            </View>
            <Text style={styles.demoTitle}>{t("Choisis ton pseudo et entre dans l’arène.")}</Text>
            <TextInput
              accessibilityLabel={t("Pseudo de challenger")}
              value={demoName}
              onChangeText={setDemoName}
              maxLength={20}
              placeholder={t(`Ex. ${suggestion}`)}
              placeholderTextColor={colors.textDim}
              returnKeyType="go"
              onSubmitEditing={enterDemo}
              style={styles.input}
            />
            <ChunkyButton label={t("Entrer en Mode Découverte")} icon="rocket" rightIcon="arrow-forward" onPress={enterDemo} />
            <Text style={styles.finePrint}>{t("Ta progression locale est conservée sur cet appareil. Les classements affichés sont simulés.")}</Text>
          </Reveal>

          <Pressable accessibilityRole="button" onPress={() => setShowLive(value => !value)} style={styles.liveToggle} hitSlop={8}>
            <Icon name={showLive ? 'chevron-up' : 'chevron-down'} size={16} color={colors.blue} />
            <Text style={styles.liveToggleText}>{t(showLive ? 'Masquer le mode compétitif' : 'J’ai un compte compétitif (Supabase)')}</Text>
          </Pressable>

          {showLive ? (
            <View style={styles.liveCard}>
              {!liveEnabled ? (
                <View style={styles.offlineBox}>
                  <Icon name="cloud-offline" size={18} color={colors.warning} />
                  <Text style={styles.offlineText}>{t("Classements en direct inactifs : ajoute tes clés Supabase dans .env pour activer les scores officiels. Le Mode Découverte reste 100 % jouable.")}</Text>
                </View>
              ) : null}
              <Text style={styles.label}>{t("EMAIL")}</Text>
              <TextInput accessibilityLabel={t("Adresse email")} autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder={t("toi@exemple.com")} placeholderTextColor={colors.textDim} style={styles.input} />
              <Text style={styles.label}>{t("MOT DE PASSE")}</Text>
              <TextInput accessibilityLabel={t("Mot de passe")} autoComplete={t(mode === 'signin' ? 'current-password' : 'new-password')} secureTextEntry value={password} onChangeText={setPassword} placeholder={t("8 caractères minimum")} placeholderTextColor={colors.textDim} style={styles.input} />
              {message ? <Text accessibilityLiveRegion="polite" style={styles.message}>{t(message)}</Text> : null}
              <ChunkyButton
                label={t(mode === 'signin' ? 'Se connecter' : 'Créer mon compte')}
                tone="cyan"
                icon={mode === 'signin' ? 'log-in' : 'person-add'}
                loading={loading}
                disabled={!liveEnabled}
                onPress={() => void submitLive()}
              />
              <Pressable accessibilityRole="button" onPress={() => { setMode(value => value === 'signin' ? 'signup' : 'signin'); setMessage(undefined); }} style={styles.switch}>
                <Text style={styles.switchText}>{t(mode === 'signin' ? 'Nouveau challenger ? Créer un compte' : 'Déjà membre ? Se connecter')}</Text>
              </Pressable>
            </View>
          ) : null}

          <Text style={styles.footer}>{t("Aucune image sous licence · mascotte et emblèmes originaux · fait pour les otakus exigeants.")}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: 18, paddingBottom: 36 },
  inner: { width: '100%', maxWidth: 520, alignSelf: 'center' },
  backdrop: { position: 'absolute', left: -spacing.lg, right: -spacing.lg, top: -18, height: 470, borderBottomLeftRadius: 44, borderBottomRightRadius: 44, overflow: 'hidden' },
  hero: { alignItems: 'flex-start' },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoMark: { width: 28, height: 28, borderRadius: 10, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: colors.orange, fontSize: 13, fontWeight: '900', letterSpacing: 2.6 },
  mascotWrap: { alignSelf: 'center', alignItems: 'center', marginTop: 10, marginBottom: 6 },
  bubble: { backgroundColor: 'rgba(14,22,40,0.86)', borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radii.md, paddingHorizontal: 12, paddingVertical: 7, marginTop: 2 },
  bubbleText: { color: colors.text, fontSize: 12.5, fontWeight: '700' },
  title: { color: colors.text, fontSize: 36, lineHeight: 42, fontWeight: '900', letterSpacing: -0.8, marginTop: 14 },
  subtitle: { color: colors.textMuted, fontSize: 15.5, lineHeight: 23, fontWeight: '600', marginTop: 10, maxWidth: 440 },
  perks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(14,22,40,0.82)', borderWidth: 1, borderColor: colors.line, borderRadius: radii.pill, paddingVertical: 6, paddingLeft: 6, paddingRight: 12 },
  perkIcon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  perkText: { color: colors.text, fontSize: 12, fontWeight: '800' },
  demoCard: { marginTop: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radii.lg, padding: 18, gap: 12, shadowColor: colors.orange, shadowOpacity: 0.14, shadowRadius: 22, shadowOffset: { width: 0, height: 10 } },
  demoHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  demoHint: { color: colors.textDim, fontSize: 11, fontWeight: '700' },
  demoTitle: { color: colors.text, fontSize: 18, fontWeight: '900', lineHeight: 24 },
  input: { minHeight: 54, borderRadius: radii.md, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.line, color: colors.text, paddingHorizontal: 16, fontSize: 16, fontWeight: '700' },
  finePrint: { color: colors.textDim, fontSize: 11.5, lineHeight: 16, fontWeight: '600', textAlign: 'center' },
  liveToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 48, marginTop: 10 },
  liveToggleText: { color: colors.blue, fontSize: 13.5, fontWeight: '800' },
  liveCard: { backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 9, marginTop: 2 },
  offlineBox: { flexDirection: 'row', gap: 9, backgroundColor: '#2B2110', borderRadius: radii.md, padding: 11, borderWidth: 1, borderColor: '#5A4315' },
  offlineText: { flex: 1, color: '#FFE2B0', fontSize: 12, lineHeight: 18, fontWeight: '600' },
  label: { color: colors.textMuted, fontSize: 10, fontWeight: '900', letterSpacing: 1.2, marginTop: 4 },
  message: { color: colors.orange, fontSize: 13, fontWeight: '700', lineHeight: 18 },
  switch: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  switchText: { color: colors.blue, fontWeight: '800', fontSize: 13 },
  footer: { color: colors.textDim, fontSize: 11, textAlign: 'center', lineHeight: 16, marginTop: 22, fontWeight: '600' },
});
