import {useLocale} from '../i18n/Locale';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing } from '../design/tokens';
import { useAppReducedMotion } from '../design/MotionContext';
import { Icon, IconName } from './ui';

export function SheetModal({
  visible, onClose, title, subtitle, icon, accent = colors.orange, children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: IconName;
  accent?: string;
  children: React.ReactNode;
}) {
  const {t}=useLocale();

  const reduced = useAppReducedMotion();
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) return;
    anim.setValue(reduced ? 1 : 0);
    if (reduced) return;
    const animation = Animated.timing(anim, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [anim, reduced, visible]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <Pressable accessibilityLabel={t("Fermer")} onPress={onClose} style={StyleSheet.absoluteFill} />
        <Animated.View style={[styles.sheet, {
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [reduced ? 0 : 70, 0] }) }],
        }]}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
              {t(icon ? (
                <View style={[styles.icon, { backgroundColor: `${accent}22`, borderColor: `${accent}55` }]}>
                  <Icon name={icon} size={20} color={accent} />
                </View>
              ) : null)}
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{t(title)}</Text>
                {subtitle ? <Text style={styles.subtitle}>{t(subtitle)}</Text> : null}
              </View>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t("Fermer")} onPress={onClose} hitSlop={12} style={styles.close}>
              <Icon name="close" size={20} color={colors.textMuted} />
            </Pressable>
          </View>
          <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(2,5,12,0.72)' },
  sheet: {
    maxHeight: '88%', backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderWidth: 1, borderColor: colors.lineStrong, borderBottomWidth: 0, paddingTop: 10,
  },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 4, backgroundColor: colors.lineStrong, marginBottom: 10 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: 10 },
  icon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  title: { color: colors.text, fontSize: 21, fontWeight: '900', letterSpacing: -0.2 },
  subtitle: { color: colors.textMuted, fontSize: 13, fontWeight: '600', marginTop: 3, lineHeight: 18 },
  close: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: spacing.lg, paddingBottom: 32, paddingTop: 4, gap: 12 },
});
