import {useLocale} from '../i18n/Locale';
import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, elevation, radii } from '../design/tokens';
import { useAppReducedMotion } from '../design/MotionContext';
import { feedbackTap } from '../lib/feedback';
import { Icon, IconName } from './ui';

export type TabId = 'home' | 'guessup' | 'community' | 'profile';

const TABS: Array<{ id: TabId; label: string; icon: IconName; activeIcon: IconName; accent: string }> = [
  { id: 'home', label: 'Accueil', icon: 'home', activeIcon: 'home', accent: colors.orange },
  { id: 'guessup', label: 'Guess Up', icon: 'game-controller', activeIcon: 'game-controller', accent: colors.cyan },
  { id: 'community', label: 'Village', icon: 'chatbubbles', activeIcon: 'chatbubbles', accent: colors.blue },
  { id: 'profile', label: 'Profil', icon: 'person', activeIcon: 'person', accent: colors.violet },
];

export function BottomTab({ active, onChange, badges }: { active: TabId; onChange: (tab: TabId) => void; badges?: Partial<Record<TabId, string>> }) {
  const {t}=useLocale();

  const reduced = useAppReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduced) return;
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.97, duration: 90, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, speed: 30, bounciness: 8, useNativeDriver: true }),
    ]).start();
  }, [active, reduced, scale]);

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.bar}>
        {TABS.map(tab => {
          const selected = active === tab.id;
          return (
            <Pressable
              key={tab.id}
              accessibilityRole="tab"
              aria-selected={selected}
              accessibilityLabel={t(badges?.[tab.id] ? `${tab.label}, ${badges[tab.id]} notification${badges[tab.id] === '1' ? '' : 's'}` : tab.label)}
              onPress={() => { if (!selected) feedbackTap(); onChange(tab.id); }}
              style={styles.tab}
            >
              {t(selected ? (
                <LinearGradient colors={[`${tab.accent}33`, `${tab.accent}0A`]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
              ) : null)}
              {t(selected ? <View style={[styles.indicator, { backgroundColor: tab.accent, shadowColor: tab.accent }]} /> : null)}
              <View style={styles.iconWrap}>
                <Icon name={tab.icon} size={22} color={selected ? tab.accent : colors.textDim} />
                {t(badges?.[tab.id] ? (
                  <View style={styles.badge}><Text style={styles.badgeText}>{badges[tab.id]}</Text></View>
                ) : null)}
              </View>
              <Text style={[styles.label, selected && { color: colors.text }]}>{t(tab.label)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 10, paddingTop: 6, paddingBottom: 8, backgroundColor: colors.bg },
  bar: {
    flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radii.lg,
    borderWidth: 1, borderColor: colors.line, padding: 6, gap: 2, ...elevation.floating,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: radii.md, overflow: 'hidden', minHeight: 58 },
  indicator: { position: 'absolute', top: 0, width: 26, height: 3, borderRadius: 3, shadowOpacity: 0.8, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  iconWrap: { position: 'relative' },
  label: { color: colors.textDim, fontSize: 11, fontWeight: '800', marginTop: 3, letterSpacing: 0.2 },
  badge: {
    position: 'absolute', top: -5, right: -14, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9,
    backgroundColor: colors.pink, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.surface,
  },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' },
});
