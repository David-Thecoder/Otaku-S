import {useLocale} from '../i18n/Locale';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, elevation, radii } from '../design/tokens';
import { useAppReducedMotion } from '../design/MotionContext';
import type { Celebration, Reward } from '../features/retention/engine';
import { feedbackLevelUp, feedbackReward, feedbackTap, haptics, playSfx } from '../lib/feedback';
import { Confetti } from './Confetti';
import { ChunkyButton, Halftone, Icon, IconMedallion, IconName } from './ui';

const CTA_LABEL: Record<Celebration['kind'], string> = {
  level_up: 'Continuer l’aventure',
  streak: 'Garder la flamme',
  badge: 'Trop fort !',
  daily: 'Ouvrir mon butin',
  quest_claim: 'Encaisser',
};

// Eight orbiting sparks sit around the medallion (offsets from the 172×172 stage centre).
const SPARK_COLORS = [colors.gold, colors.cyan, '#FFFFFF', colors.pink, colors.gold, '#A78BFA', '#FFFFFF', colors.orange];

function rewardChips(reward?: Reward) {
  if (!reward) return [] as Array<{ icon: IconName; label: string; color: string }>;
  const chips: Array<{ icon: IconName; label: string; color: string }> = [];
  if (reward.xp) chips.push({ icon: 'flash', label: `+${reward.xp} XP`, color: colors.blue });
  if (reward.gems) chips.push({ icon: 'diamond', label: `+${reward.gems} gemmes`, color: colors.cyan });
  if (reward.freezes) chips.push({ icon: 'snow', label: `+${reward.freezes} gel${reward.freezes > 1 ? 's' : ''}`, color: '#9BD8FF' });
  return chips;
}

export function RewardModal({ celebration, onClose }: { celebration?: Celebration; onClose: () => void }) {
  const {t}=useLocale();

  const reduced = useAppReducedMotion();
  // pop: card entrance · hero: medallion overshoot · burst: one-shot ray/halo explosion
  // spin: slow ray orbit · halo: repeating ring pulse · chips: staggered reward pills
  const pop = useRef(new Animated.Value(0)).current;
  const hero = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const halo = useRef(new Animated.Value(0)).current;
  const chips = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!celebration) return undefined;
    if (celebration.kind === 'level_up') feedbackLevelUp();
    else if (celebration.kind === 'streak') { playSfx('chest'); haptics.success(); }
    else if (celebration.kind === 'badge') { playSfx('reward'); haptics.success(); }
    else { playSfx('chest'); haptics.success(); }

    pop.setValue(reduced ? 1 : 0);
    hero.setValue(reduced ? 1 : 0);
    burst.setValue(reduced ? 1 : 0);
    spin.setValue(0);
    halo.setValue(0);
    chips.setValue(reduced ? 1 : 0);
    if (reduced) return undefined;

    // The card lands first, then the medallion pops with a bigger spring while the ray burst
    // opens behind it. Reward pills slide in last so the eye reads badge → title → loot.
    const opening = Animated.parallel([
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 13, bounciness: 9 }),
      Animated.spring(hero, { toValue: 1, useNativeDriver: true, speed: 10, bounciness: 14, delay: 120 }),
      Animated.timing(burst, { toValue: 1, duration: 620, delay: 80, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(chips, { toValue: 1, duration: 480, delay: 300, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }),
    ]);
    opening.start();

    const spinLoop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 18000, easing: Easing.linear, useNativeDriver: true }));
    const haloLoop = Animated.loop(Animated.sequence([
      Animated.timing(halo, { toValue: 1, duration: 1250, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(halo, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    spinLoop.start();
    haloLoop.start();
    return () => { opening.stop(); spinLoop.stop(); haloLoop.stop(); };
  }, [burst, celebration, chips, halo, hero, pop, reduced, spin]);

  if (!celebration) return null;
  const loot = rewardChips(celebration.reward);
  const accent = celebration.accent || colors.orange;
  const iconName = (celebration.icon || 'star') as IconName;

  const heroScale = hero.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const heroRotate = hero.interpolate({ inputRange: [0, 1], outputRange: ['-18deg', '0deg'] });
  const sparkScale = hero.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] });
  const raysScale = burst.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.35, 1.1, 1] });
  const raysOpacity = burst.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 0.85, 0.62] });
  const rayRotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const haloScale = halo.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.46] });
  const haloOpacity = halo.interpolate({ inputRange: [0, 0.18, 1], outputRange: [0, 0.7, 0] });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root} accessibilityViewIsModal>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t("Fermer la récompense")} />
        <Animated.View style={[styles.cardWrap, {
          opacity: pop,
          transform: [
            { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }) },
            { translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [36, 0] }) },
          ],
        }]}
        >
          <View style={[styles.card, { borderColor: `${accent}77`, shadowColor: accent }]}>
            <LinearGradient colors={[`${accent}33`, colors.surface, colors.surface]} locations={[0, 0.5, 1]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
            <Halftone color={accent} opacity={0.12} rows={5} cols={7} size={4} gap={10} style={{ position: 'absolute', right: -6, top: -4, transform: [{ rotate: '8deg' }] }} />
            <Confetti burstKey={celebration.id} count={30} style={{ top: -20 }} />
            <Text style={[styles.eyebrow, { color: accent }]}>{t(celebration.eyebrow)}</Text>

            {/* Unlock stage: rotating burst + pulsing halo + spring medallion + orbiting sparks */}
            <View style={styles.stage}>
              <View style={styles.heroCore}>
                <Animated.View pointerEvents="none" style={[styles.rayHub, { opacity: raysOpacity, transform: [{ rotate: rayRotate }, { scale: raysScale }] }]}>
                  {Array.from({ length: 12 }).map((_, i) => (
                    <View
                      key={i}
                      style={[
                        styles.ray,
                        i % 2 === 0 ? styles.rayLong : styles.rayShort,
                        {
                          backgroundColor: i % 2 === 0 ? accent : i % 3 === 0 ? colors.gold : '#FFFFFF',
                          opacity: i % 2 === 0 ? 0.16 : 0.08,
                          transform: [{ rotate: `${i * 30}deg` }],
                        },
                      ]}
                    />
                  ))}
                </Animated.View>
                {SPARK_COLORS.map((color, i) => {
                  const angle = (i * 45 - 90) * Math.PI / 180;
                  return (
                    <Animated.View
                      key={i}
                      pointerEvents="none"
                      style={[
                        styles.spark,
                        i % 2 === 0 && styles.sparkBig,
                        {
                          left: 86 + Math.cos(angle) * 84 - (i % 2 === 0 ? 5 : 3.5),
                          top: 86 + Math.sin(angle) * 84 - (i % 2 === 0 ? 5 : 3.5),
                          backgroundColor: color,
                          opacity: hero,
                          transform: [{ scale: sparkScale }],
                        },
                      ]}
                    />
                  );
                })}
                <Animated.View pointerEvents="none" style={[styles.ringHalo, { borderColor: accent, opacity: haloOpacity, transform: [{ scale: haloScale }] }]} />
                <Animated.View style={{ transform: [{ scale: heroScale }, { rotate: heroRotate }] }}>
                  <View style={[styles.ring, { borderColor: `${accent}66`, backgroundColor: `${accent}1A` }]}>
                    <View style={[styles.ringInner, { borderColor: `${accent}40` }]}>
                      <IconMedallion name={iconName} size={100} accent={accent} iconColor="#0A0D16" />
                    </View>
                  </View>
                </Animated.View>
              </View>
            </View>

            <Text style={styles.title}>{t(celebration.title)}</Text>
            <Text style={styles.subtitle}>{t(celebration.subtitle)}</Text>
            {loot.length > 0 ? (
              <View style={styles.rewards}>
                {loot.map((chip, index) => {
                  const start = index * 0.18;
                  const enter = chips.interpolate({ inputRange: [start, start + 0.5], outputRange: [0, 1], extrapolate: 'clamp' });
                  const lift = chips.interpolate({ inputRange: [start, start + 0.6], outputRange: [14, 0], extrapolate: 'clamp' });
                  return (
                    <Animated.View
                      key={chip.label}
                      style={[styles.rewardChip, { borderColor: `${chip.color}55`, backgroundColor: `${chip.color}1A`, opacity: enter, transform: [{ translateY: lift }, { scale: enter }] }]}
                    >
                      <Icon name={chip.icon} size={16} color={chip.color} />
                      <Text style={[styles.rewardText, { color: chip.color }]}>{t(chip.label)}</Text>
                    </Animated.View>
                  );
                })}
              </View>
            ) : null}
            <View style={{ alignSelf: 'stretch', marginTop: 20 }}>
              <ChunkyButton label={CTA_LABEL[celebration.kind]} icon="sparkles" onPress={onClose} />
            </View>
            <Text style={styles.footnote}>{t("Ajouté à ton profil · garde le rythme")}</Text>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(2,5,12,0.82)' },
  cardWrap: { width: '100%', maxWidth: 420 },
  card: {
    borderRadius: 30, borderWidth: 1.5, paddingHorizontal: 22, paddingTop: 26, paddingBottom: 18,
    alignItems: 'center', overflow: 'hidden', backgroundColor: colors.surface, ...elevation.floating,
  },
  stage: { height: 184, alignItems: 'center', justifyContent: 'center', marginTop: 2, marginBottom: 6 },
  heroCore: { width: 172, height: 172, alignItems: 'center', justifyContent: 'center' },
  rayHub: { position: 'absolute', left: 86, top: 86, width: 0, height: 0 },
  ray: { position: 'absolute', height: 26, borderRadius: 13 },
  rayLong: { width: 252, left: -126, top: -13 },
  rayShort: { width: 206, left: -103, top: -13 },
  spark: { position: 'absolute', width: 7, height: 7, borderRadius: 4 },
  sparkBig: { width: 10, height: 10, borderRadius: 5 },
  ringHalo: { position: 'absolute', width: 144, height: 144, borderRadius: 72, borderWidth: 2.5 },
  ring: { width: 136, height: 136, borderRadius: 68, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  ringInner: { width: 116, height: 116, borderRadius: 58, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  eyebrow: { fontSize: 11, fontWeight: '900', letterSpacing: 2.2, textTransform: 'uppercase', textAlign: 'center' },
  title: { color: colors.text, fontSize: 28, lineHeight: 34, fontWeight: '900', textAlign: 'center', letterSpacing: -0.5 },
  subtitle: { color: colors.textMuted, fontSize: 14, lineHeight: 21, fontWeight: '600', textAlign: 'center', marginTop: 8, maxWidth: 320 },
  rewards: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 16 },
  rewardChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: 13, paddingVertical: 8 },
  rewardText: { fontSize: 14, fontWeight: '900' },
  footnote: { color: colors.textDim, fontSize: 11, fontWeight: '700', marginTop: 12 },
});
