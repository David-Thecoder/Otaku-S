import {useLocale} from '../i18n/Locale';
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { colors, elevation, radii } from '../design/tokens';
import { Icon, IconName } from './ui';

export type ToastTone = 'success' | 'info' | 'warn' | 'reward';

export interface ToastItem {
  id: string;
  title: string;
  message?: string;
  tone: ToastTone;
  icon?: IconName;
}

const TONE: Record<ToastTone, { accent: string; bg: string; icon: IconName }> = {
  success: { accent: colors.good, bg: '#0D2B20', icon: 'checkmark-circle' },
  info: { accent: colors.blue, bg: '#0E233B', icon: 'information-circle' },
  warn: { accent: colors.warning, bg: '#2B2110', icon: 'warning' },
  reward: { accent: colors.gold, bg: '#2B1E0B', icon: 'gift' },
};

function ToastCard({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: string) => void }) {
  const {t}=useLocale();

  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(progress, { toValue: 1, useNativeDriver: true, speed: 22, bounciness: 7 }).start();
  }, [progress]);
  const conf = TONE[toast.tone];
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[styles.toastWrap, {
        opacity: progress,
        transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-26, 0] }) }, { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
      }]}
    >
      <Pressable onPress={() => onDismiss(toast.id)} style={[styles.toast, { backgroundColor: conf.bg, borderColor: `${conf.accent}66`, shadowColor: conf.accent }]}>
        <View style={[styles.iconBox, { backgroundColor: conf.accent }]}>
          <Icon name={toast.icon ?? conf.icon} size={18} color="#09101C" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t(toast.title)}</Text>
          {t(toast.message ? <Text style={styles.message}>{toast.message}</Text> : null)}
        </View>
        <Icon name="close" size={16} color={colors.textDim} />
      </Pressable>
    </Animated.View>
  );
}

export function ToastHost({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: string) => void }) {
  const {t}=useLocale();

  return (
    <View pointerEvents="box-none" style={styles.host}>
      {toasts.map(toast => <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute', left: 12, right: 12, zIndex: 900, elevation: 30,
    top: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 10 : 54,
    alignItems: 'center', gap: 8,
  },
  toastWrap: { width: '100%', maxWidth: 460 },
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 11, paddingLeft: 11, paddingRight: 13,
    borderRadius: radii.md, borderWidth: 1, ...elevation.floating,
  },
  iconBox: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 14, fontWeight: '900' },
  message: { color: colors.textMuted, fontSize: 12, fontWeight: '600', marginTop: 2, lineHeight: 16 },
});
