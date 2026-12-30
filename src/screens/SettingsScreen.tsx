import {useLocale} from '../i18n/Locale';
import {LanguagePicker} from '../i18n/Locale';
import React, { useState } from 'react';
import { Modal, Platform, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { colors, elevation, radii } from '../design/tokens';
import { Avatar, ChunkyButton, Icon, IconName, PressableScale, SectionHeader, Tag } from '../components/ui';
import { useRetention } from '../features/retention/RetentionProvider';
import { playSfx } from '../lib/feedback';

interface Props {
  onBack: () => void;
  onSignOut?: () => void;
}

const REMINDER_TIMES = ['18:00', '19:00', '20:00', '21:00', '22:00'];

function ToggleRow({ icon, accent, title, subtitle, value, onChange }: {
  icon: IconName; accent: string; title: string; subtitle: string; value: boolean; onChange: (next: boolean) => void;
}) {
  const {t}=useLocale();

  return (
    <View style={styles.toggleRow}>
      <View style={[styles.toggleIcon, { backgroundColor: `${accent}1C`, borderColor: `${accent}3A` }]}>
        <Icon name={icon} size={17} color={accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.toggleTitle}>{t(title)}</Text>
        <Text style={styles.toggleSub}>{t(subtitle)}</Text>
      </View>
      <Switch
        accessibilityLabel={t(title)}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.surfaceRaised, true: accent }}
        thumbColor={t(value ? '#FFFFFF' : '#8DA0BF')}
        ios_backgroundColor={colors.surfaceRaised}
      />
    </View>
  );
}

export function SettingsScreen({ onBack, onSignOut }: Props) {
  const {t}=useLocale();

  const retention = useRetention();
  const { state, player, levelInfo, rank, updateSettings, rename, resetProgress, notify } = retention;
  const [nameDraft, setNameDraft] = useState(state.profile.name);
  const [showReset, setShowReset] = useState(false);
  const settings = state.settings;

  const saveName = () => {
    if (rename(nameDraft)) {
      setNameDraft(nameDraft.trim().replace(/\s+/g, ' ').slice(0, 20));
      notify('Pseudo mis à jour', { message: 'Ton nouveau nom brille déjà dans le village.', tone: 'success', icon: 'create' });
    } else {
      notify('Pseudo invalide', { message: 'Choisis entre 1 et 20 caractères.', tone: 'warn' });
    }
  };

  const toggle = (key: keyof typeof settings, value: boolean) => {
    updateSettings({ [key]: value } as any);
    if (key === 'sound' && value) playSfx('tap');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.inner}>
          <View style={styles.topBar}>
            <PressableScale accessibilityRole="button" accessibilityLabel={t("Retour")} onPress={onBack} sound style={styles.backBtn}>
              <Icon name="chevron-back" size={22} color={colors.text} />
            </PressableScale>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>{t("CONFIGURATION")}</Text>
              <Text style={styles.title}>{t("Réglages")}</Text>
            </View>
          </View>

          {/* Profile */}
          <View style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name={state.profile.name} size={54} ring />
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{t("Ton identité de challenger")}</Text>
                <Text style={styles.cardSub}>{t("Niveau ")}{levelInfo.level} · {t(rank.title)} · {state.xp.toLocaleString('fr-FR')} {t("XP")}</Text>
              </View>
            </View>
            <Text style={styles.label}>{t("PSEUDO (20 CARACTÈRES MAX)")}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                accessibilityLabel={t("Modifier mon pseudo")}
                value={nameDraft}
                onChangeText={setNameDraft}
                maxLength={20}
                placeholder={t("Ton pseudo")}
                placeholderTextColor={colors.textDim}
                onSubmitEditing={saveName}
                style={[styles.input, { flex: 1 }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Enregistrer le pseudo")}
                onPress={saveName}
                style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.85 }]}
              >
                <Icon name="save" size={18} color="#04121F" />
                <Text style={styles.saveBtnText}>{t("OK")}</Text>
              </Pressable>
            </View>
          </View>

          {/* Feedback */}
          <View style={{ marginTop: 20 }}>
            <SectionHeader title={t("Retour de jeu")} subtitle={t("Sons, vibrations et animations")} icon="pulse" accent={colors.orange} />
            <View style={styles.card}>
              {Platform.OS !== 'web'&&<View style={{padding:14,gap:10}}>
                <Text style={styles.toggleTitle}>{t('Langue du jeu')}</Text>
                <View style={{flexDirection:'row',gap:12}}>{(['fr','en'] as const).map(language=>
                  <Pressable key={language} accessibilityRole="button" accessibilityState={{selected:settings.language===language}}
                    onPress={()=>updateSettings({language})} style={{padding:12,borderRadius:12,backgroundColor:settings.language===language?colors.blue:colors.surfaceRaised}}>
                    <Text style={{color:colors.text,fontWeight:'800'}}>{language==='fr'?'Français':'English'}</Text>
                  </Pressable>)}</View>
              </View>}
              {Platform.OS === 'web' && <>
                <LanguagePicker/>
                <ToggleRow icon="musical-notes" accent={colors.cyan} title={t("Musique")} subtitle={t("Deux ambiances originales pour le salon et les défis")} value={settings.music} onChange={next => toggle('music', next)} />
                <label style={{display:'flex',color:'white',alignItems:'center',gap:16,padding:12}}>
                  {t("Volume")}<input aria-label={t("Volume de la musique")} type="range" min="1" max="100" value={settings.volume} disabled={!settings.music}
                    onChange={e => updateSettings({ volume: Number(e.target.value) })} style={{minWidth:0,flex:1,accentColor:colors.cyan}} />
                  {settings.volume} %
                </label>
              </>}
              <ToggleRow icon="volume-high" accent={colors.orange} title={t("Sons du jeu")} subtitle={t("Réponses, coffres et passages de niveau")} value={settings.sound} onChange={next => toggle('sound', next)} />
              <View style={styles.hr} />
              <ToggleRow icon="phone-portrait" accent={colors.cyan} title={t("Vibrations")} subtitle={t("Retour haptique sur mobile (réponses, récompenses)")} value={settings.haptics} onChange={next => toggle('haptics', next)} />
              <View style={styles.hr} />
              <ToggleRow icon="moon" accent={colors.violet} title={t("Réduire les animations")} subtitle={t("Coupe confettis, pulsations et translations")} value={settings.reduceMotion} onChange={next => toggle('reduceMotion', next)} />
              <View style={styles.hr} />
              <ToggleRow icon="notifications" accent={colors.gold} title={t("Rappels quotidiens")} subtitle={t("Rappel in-app à l’ouverture · notifications push à venir")} value={settings.notifications} onChange={next => toggle('notifications', next)} />
              <View style={[styles.reminderBlock, !settings.notifications && { opacity: 0.5 }]}>
                <Text style={styles.label}>{t("HEURE CONSEILLÉE POUR TON RAPPEL")}</Text>
                <View style={styles.timeRow}>
                  {REMINDER_TIMES.map(time => {
                    const active = settings.reminderTime === time;
                    return (
                      <Pressable
                        key={time}
                        accessibilityRole="radio"
                        aria-checked={active}
                        aria-disabled={!settings.notifications}
                        accessibilityLabel={t(`Rappel à ${time}`)}
                        disabled={!settings.notifications}
                        onPress={() => { playSfx('tap'); updateSettings({ reminderTime: time }); notify('Heure de rappel enregistrée', { message: `On te soufflera de revenir à ${time} pour garder ta flamme.`, tone: 'info', icon: 'time' }); }}
                        style={[styles.timeChip, active && { borderColor: colors.gold, backgroundColor: `${colors.gold}1C` }]}
                      >
                        <Text style={[styles.timeChipText, active && { color: colors.gold }]}>{time}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          </View>

          {/* Data & account */}
          <View style={{ marginTop: 20 }}>
            <SectionHeader title={t("Données & compte")} subtitle={t("Transparence sur ce qui est local et ce qui est officiel")} icon="shield-checkmark" accent={colors.good} />
            <View style={styles.card}>
              <View style={styles.infoRow}>
                <View style={[styles.infoIcon, { backgroundColor: player.isDemo ? `${colors.cyan}1C` : `${colors.good}1C` }]}>
                  <Icon name={player.isDemo ? 'sparkles' : 'cloud-done'} size={18} color={player.isDemo ? colors.cyan : colors.good} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.toggleTitle}>{t(player.isDemo ? 'Mode Découverte' : 'Mode compétitif (Supabase)')}</Text>
                  <Text style={styles.toggleSub}>
                    {t(player.isDemo
                      ? 'Progression, série et badge stockés sur cet appareil. Quiz, Guess Up, village et classements simulés localement.'
                      : 'Session Supabase active. Scores, XP et rangs officiels calculés par les Edge Functions ; série, objectifs et badges stockés localement.')}
                  </Text>
                </View>
              </View>
              <View style={styles.hr} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Réinitialiser ma progression locale")}
                onPress={() => setShowReset(true)}
                style={({ pressed }) => [styles.actionRow, pressed && { opacity: 0.8 }]}
              >
                <View style={[styles.infoIcon, { backgroundColor: `${colors.bad}1C` }]}><Icon name="trash" size={18} color={colors.bad} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.toggleTitle, { color: '#FFB3BE' }]}>{t("Réinitialiser ma progression locale")}</Text>
                  <Text style={styles.toggleSub}>{t("Efface XP local, gemmes, série, objectifs et badges de cet appareil.")}</Text>
                </View>
                <Icon name="chevron-forward" size={17} color={colors.textDim} />
              </Pressable>
              {onSignOut ? (
                <>
                  <View style={styles.hr} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t(player.isDemo ? 'Changer de profil' : 'Se déconnecter')}
                    onPress={onSignOut}
                    style={({ pressed }) => [styles.actionRow, pressed && { opacity: 0.8 }]}
                  >
                    <View style={[styles.infoIcon, { backgroundColor: `${colors.blue}1C` }]}><Icon name={player.isDemo ? 'swap-horizontal' : 'log-out'} size={18} color={colors.blue} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.toggleTitle}>{t(player.isDemo ? 'Changer de profil / quitter le Mode Découverte' : 'Se déconnecter')}</Text>
                      <Text style={styles.toggleSub}>{t(player.isDemo ? 'Ta progression locale est conservée pour quand tu reviens.' : 'Tu pourras te reconnecter à tout moment.')}</Text>
                    </View>
                    <Icon name="chevron-forward" size={17} color={colors.textDim} />
                  </Pressable>
                </>
              ) : null}
            </View>
          </View>

          {/* About */}
          <View style={styles.about}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
              <Icon name="star" size={14} color={colors.orange} />
              <Text style={styles.aboutTitle}>{t("Jump Star Quiz · v3 « Sakura Arcade »")}</Text>
            </View>
            <Text style={styles.aboutText}>
              {t("Design, mascotte Hoshi et cartes Guess Up originales. Aucune image ou musique sous licence n’est embarquée. ")}{t(player.isDemo ? '' : 'Les règles de score officielles restent côté serveur.')}
            </Text>
            <Tag label={t("Scores officiels : Edge Functions")} color={colors.textMuted} bg={colors.surface} border={colors.line} icon="server" style={{ alignSelf: 'center', marginTop: 9 }} />
          </View>
        </View>
      </ScrollView>

      <Modal visible={showReset} transparent animationType="fade" onRequestClose={() => setShowReset(false)} statusBarTranslucent>
        <View style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowReset(false)} accessibilityLabel={t("Fermer")} />
          <View style={styles.modalCard} accessibilityViewIsModal>
            <View style={[styles.modalIcon, { backgroundColor: `${colors.bad}1C`, borderColor: `${colors.bad}55` }]}>
              <Icon name="warning" size={26} color={colors.bad} />
            </View>
            <Text style={styles.modalTitle}>{t("Tout réinitialiser ?")}</Text>
            <Text style={styles.modalText}>{t("XP local, gemmes, série, objectifs du jour et badges seront effacés sur cet appareil. Cette action est irréversible.")}</Text>
            <View style={{ alignSelf: 'stretch', gap: 9, marginTop: 16 }}>
              <ChunkyButton label={t("Oui, repartir de zéro")} icon="trash" tone="danger" onPress={() => { setShowReset(false); resetProgress(); }} />
              <ChunkyButton label={t("Annuler")} tone="outline" size="md" onPress={() => setShowReset(false)} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 36 },
  inner: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 14 },
  backBtn: { width: 42, height: 42, borderRadius: 15, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { color: colors.orange, fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  title: { color: colors.text, fontSize: 27, fontWeight: '900', letterSpacing: -0.5, marginTop: 1 },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: 14 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  cardSub: { color: colors.textMuted, fontSize: 12, fontWeight: '600', marginTop: 3, lineHeight: 17 },
  label: { color: colors.textDim, fontSize: 10, fontWeight: '900', letterSpacing: 1.2, marginTop: 13, marginBottom: 7 },
  input: { minHeight: 50, borderRadius: radii.md, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.line, color: colors.text, paddingHorizontal: 14, fontSize: 15.5, fontWeight: '700' },
  saveBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.cyan, borderRadius: radii.md, paddingHorizontal: 14, minHeight: 50 },
  saveBtnText: { color: '#04121F', fontSize: 13.5, fontWeight: '900' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, minHeight: 62 },
  toggleIcon: { width: 38, height: 38, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  toggleTitle: { color: colors.text, fontSize: 14.5, fontWeight: '900' },
  toggleSub: { color: colors.textMuted, fontSize: 11.5, lineHeight: 16, fontWeight: '600', marginTop: 2 },
  hr: { height: 1, backgroundColor: colors.line, marginVertical: 2 },
  reminderBlock: { borderTopWidth: 1, borderTopColor: colors.line, marginTop: 4, paddingTop: 2 },
  timeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  timeChip: { paddingHorizontal: 13, height: 40, borderRadius: radii.pill, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  timeChipText: { color: colors.textMuted, fontSize: 13, fontWeight: '900' },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, paddingVertical: 6 },
  infoIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, minHeight: 62 },
  about: { marginTop: 22, paddingHorizontal: 8 },
  aboutTitle: { color: colors.text, fontSize: 13, fontWeight: '900' },
  aboutText: { color: colors.textDim, fontSize: 11.5, lineHeight: 17, fontWeight: '600', textAlign: 'center', marginTop: 6 },
  modalRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22, backgroundColor: 'rgba(2,5,12,0.82)' },
  modalCard: { width: '100%', maxWidth: 400, alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.xl, borderWidth: 1, borderColor: colors.lineStrong, padding: 20, ...elevation.floating },
  modalIcon: { width: 62, height: 62, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  modalTitle: { color: colors.text, fontSize: 22, fontWeight: '900', marginTop: 12 },
  modalText: { color: colors.textMuted, fontSize: 13.5, lineHeight: 20, fontWeight: '600', textAlign: 'center', marginTop: 8 },
});
