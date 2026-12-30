import {useLocale} from '../i18n/Locale';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Easing, Pressable, StyleProp, StyleSheet, Text, TextProps, TextStyle,
  View, ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, elevation, gradients, motion, radii, spacing, type } from '../design/tokens';
import { useAppReducedMotion } from '../design/MotionContext';
import { feedbackTap } from '../lib/feedback';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 20, color = colors.text, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<TextStyle> }) {
  const {t}=useLocale();

  return <Ionicons name={name} size={size} color={color} style={style} />;
}

export function Reveal({ children, delay = 0, offset = 16, style }: { children: React.ReactNode; delay?: number; offset?: number; style?: StyleProp<ViewStyle> }) {
  const {t}=useLocale();

  const reduced = useAppReducedMotion();
  const progress = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) { progress.setValue(1); return; }
    const animation = Animated.timing(progress, { toValue: 1, duration: motion.reveal, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [delay, progress, reduced]);
  return (
    <Animated.View style={[style, { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function PressableScale({
  children, onPress, style, accessibilityLabel, accessibilityRole = 'button', disabled = false, scaleTo = 0.97, sound = false, hitSlop,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'link' | 'tab' | 'radio' | 'imagebutton';
  disabled?: boolean;
  scaleTo?: number;
  sound?: boolean;
  hitSlop?: number;
}) {
  const {t}=useLocale();

  const reduced = useAppReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (toValue: number) => {
    if (reduced) return;
    Animated.spring(scale, { toValue, useNativeDriver: true, speed: 32, bounciness: 4 }).start();
  };
  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={t(accessibilityLabel)}
      aria-disabled={disabled}
      disabled={disabled}
      hitSlop={hitSlop}
      onPressIn={() => spring(scaleTo)}
      onPressOut={() => spring(1)}
      onPress={() => { if (disabled) return; if (sound) feedbackTap(); onPress?.(); }}
      style={[style, { transform: [{ scale }] }, disabled && styles.disabled]}
    >
      {children}
    </AnimatedPressable>
  );
}

type Tone = 'brand' | 'cyan' | 'violet' | 'mint' | 'danger' | 'outline' | 'ghost' | 'paper';

const TONES: Record<Tone, { bg: string; edge: string; text: string; border?: string; gradient?: readonly [string, string] | readonly [string, string, string] }> = {
  brand: { bg: colors.orange, edge: colors.orangeDeep, text: colors.textOnBrand, gradient: ['#FF9A4D', '#FF5A1F'] },
  cyan: { bg: colors.cyan, edge: '#0A5C7A', text: '#03151C', gradient: ['#5BE3F5', '#1EA7E0'] },
  violet: { bg: colors.violet, edge: colors.violetDeep, text: '#FFFFFF', gradient: ['#9E85FF', '#6D4DF2'] },
  mint: { bg: colors.good, edge: colors.goodDeep, text: '#03170D', gradient: ['#6CF0AA', '#20BF72'] },
  danger: { bg: colors.bad, edge: colors.badDeep, text: '#FFFFFF', gradient: ['#FF8192', '#F13B58'] },
  outline: { bg: colors.surfaceRaised, edge: '#0A1120', text: colors.text, border: colors.lineStrong },
  ghost: { bg: 'transparent', edge: 'transparent', text: colors.blue },
  paper: { bg: colors.paper, edge: '#C9B79E', text: colors.paperInk },
};

export function ChunkyButton({
  label, onPress, tone = 'brand', icon, rightIcon, size = 'lg', disabled = false, loading = false, fullWidth = true, style, sublabel,
}: {
  label: string;
  onPress: () => void;
  tone?: Tone;
  icon?: IconName;
  rightIcon?: IconName;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  sublabel?: string;
}) {
  const {t}=useLocale();

  const reduced = useAppReducedMotion();
  const press = useRef(new Animated.Value(0)).current;
  const palette = TONES[tone];
  const height = size === 'lg' ? 58 : size === 'md' ? 50 : 42;
  const fontSize = size === 'lg' ? 17 : size === 'md' ? 15 : 13;
  const isDisabled = disabled || loading;
  const depth = tone === 'ghost' || tone === 'outline' ? 3 : 4;
  const animate = (toValue: number) => {
    if (reduced) return;
    Animated.spring(press, { toValue, useNativeDriver: true, speed: 34, bounciness: 5 }).start();
  };
  const handlePress = () => {
    if (isDisabled) return;
    feedbackTap();
    onPress();
  };
  const content = (
    <View style={styles.btnContent}>
      {loading ? (
        <ActivityIndicator color={palette.text} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={size === 'lg' ? 22 : 18} color={palette.text} /> : null}
          <View style={{ alignItems: 'center' }}>
            <Text numberOfLines={1} style={{ color: palette.text, fontSize, fontWeight: '900', letterSpacing: 0.2 }}>{t(label)}</Text>
            {sublabel ? <Text style={{ color: palette.text, fontSize: 11, fontWeight: '700', opacity: 0.76, marginTop: 2 }}>{t(sublabel)}</Text> : null}
          </View>
          {rightIcon ? <Icon name={rightIcon} size={size === 'lg' ? 20 : 17} color={palette.text} /> : null}
        </>
      )}
    </View>
  );
  return (
    <View style={[fullWidth && { alignSelf: 'stretch' }, { opacity: isDisabled ? 0.48 : 1 }, style]}>
      <View style={[styles.btnEdge, { backgroundColor: palette.edge, borderRadius: radii.md, paddingBottom: depth }]}>
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel={t(label)}
          aria-disabled={isDisabled}
          aria-busy={loading}
          disabled={isDisabled}
          onPressIn={() => animate(depth - 1)}
          onPressOut={() => animate(0)}
          onPress={handlePress}
          style={[styles.btnInner, { minHeight: height, borderRadius: radii.md, backgroundColor: palette.bg, borderWidth: palette.border ? 1 : 0, borderColor: palette.border, transform: [{ translateY: press }] }]}
        >
          {t(palette.gradient ? (
            <LinearGradient colors={palette.gradient as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: radii.md }]} />
          ) : null)}
          {t(palette.gradient ? <View pointerEvents="none" style={styles.btnShine} /> : null)}
          {content}
        </AnimatedPressable>
      </View>
    </View>
  );
}

export function ProgressBar({ value, color = colors.orange, gradientColors, height = 8, trackColor = colors.surfaceRaised, style }: {
  value: number; color?: string; gradientColors?: readonly [string, string, ...string[]]; height?: number; trackColor?: string; style?: StyleProp<ViewStyle>;
}) {
  const {t}=useLocale();

  const ratio = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  return (
    <View style={[styles.progressTrack, { height, borderRadius: height / 2, backgroundColor: trackColor }, style]}>
      <View style={{ width: `${ratio * 100}%`, height: '100%', borderRadius: height / 2, overflow: 'hidden' }}>
        {t(gradientColors ? (
          <LinearGradient colors={gradientColors as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        ) : (
          <View style={{ flex: 1, backgroundColor: color }} />
        ))}
      </View>
    </View>
  );
}

export function AnimatedProgressBar({ value, initialValue = 0, color = colors.orange, gradientColors, height = 10, trackColor = colors.surfaceRaised, duration = 900, style }: {
  value: number; initialValue?: number; color?: string; gradientColors?: readonly [string, string, ...string[]]; height?: number; trackColor?: string; duration?: number; style?: StyleProp<ViewStyle>;
}) {
  const {t}=useLocale();

  const reduced = useAppReducedMotion();
  const target = Math.min(1, Math.max(0, value));
  const progress = useRef(new Animated.Value(Math.min(1, Math.max(0, initialValue)))).current;
  useEffect(() => {
    if (reduced) { progress.setValue(target); return; }
    const animation = Animated.timing(progress, { toValue: target, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [duration, progress, reduced, target]);
  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={[styles.progressTrack, { height, borderRadius: height / 2, backgroundColor: trackColor }, style]}>
      <Animated.View style={{ width, height: '100%', borderRadius: height / 2, overflow: 'hidden' }}>
        {t(gradientColors ? (
          <LinearGradient colors={gradientColors as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        ) : (
          <View style={{ flex: 1, backgroundColor: color }} />
        ))}
      </Animated.View>
    </View>
  );
}

const AVATAR_PALETTES: Array<readonly [string, string]> = [
  ['#FF9A4D', '#FF4D6D'], ['#5BE3F5', '#2563EB'], ['#A78BFA', '#EC4899'], ['#6CF0AA', '#0EA5A4'],
  ['#FFD166', '#FF7A1A'], ['#F472B6', '#7C3AED'], ['#60A5FA', '#22D3EE'],
];

export function Avatar({ name, size = 44, ring = false, style }: { name: string; size?: number; ring?: boolean; style?: StyleProp<ViewStyle> }) {
  const {t}=useLocale();

  const palette = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
  }, [name]);
  const initial = (name.trim().slice(0, 1) || '?').toUpperCase();
  return (
    <LinearGradient
      colors={[palette[0], palette[1]]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[{ width: size, height: size, borderRadius: size * 0.36, alignItems: 'center', justifyContent: 'center' }, ring && { borderWidth: 2, borderColor: colors.ink }, style]}
    >
      <Text style={{ color: '#0B0D18', fontSize: size * 0.42, fontWeight: '900' }}>{initial}</Text>
    </LinearGradient>
  );
}

export function IconMedallion({ name, size = 48, accent = colors.orange, iconColor = '#0D0B14', rounded = true, style }: {
  name: IconName; size?: number; accent?: string; iconColor?: string; rounded?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const {t}=useLocale();

  return (
    <View style={[{ width: size, height: size, borderRadius: rounded ? size * 0.34 : size / 2, backgroundColor: `${accent}26`, borderWidth: 1, borderColor: `${accent}55`, alignItems: 'center', justifyContent: 'center' }, style]}>
      <View style={{ width: size * 0.68, height: size * 0.68, borderRadius: rounded ? size * 0.23 : size / 2, backgroundColor: accent, alignItems: 'center', justifyContent: 'center', ...elevation.card, shadowColor: accent }}>
        <Icon name={name} size={size * 0.38} color={iconColor} />
      </View>
    </View>
  );
}

export function Tag({ label, color = colors.textMuted, bg = colors.surfaceRaised, icon, border, style, textStyle }: {
  label: string; color?: string; bg?: string; icon?: IconName; border?: string; style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle>;
}) {
  const {t}=useLocale();

  return (
    <View style={[styles.tag, { backgroundColor: bg, borderColor: border ?? 'transparent' }, style]}>
      {t(icon ? <Icon name={icon} size={12} color={color} /> : null)}
      <Text style={[styles.tagText, { color }, textStyle]}>{t(label)}</Text>
    </View>
  );
}

export function SectionHeader({ title, subtitle, icon, accent = colors.orange, actionLabel, onAction }: {
  title: string; subtitle?: string; icon?: IconName; accent?: string; actionLabel?: string; onAction?: () => void;
}) {
  const {t}=useLocale();

  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {t(icon ? (
          <View style={[styles.sectionIcon, { backgroundColor: `${accent}1F`, borderColor: `${accent}44` }]}>
            <Icon name={icon} size={17} color={accent} />
          </View>
        ) : null)}
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>{t(title)}</Text>
          {subtitle ? <Text style={styles.sectionSubtitle}>{t(subtitle)}</Text> : null}
        </View>
      </View>
      {actionLabel && onAction ? (
        <PressableScale accessibilityRole="button" onPress={onAction} hitSlop={10} style={styles.sectionAction} sound>
          <Text style={styles.sectionActionText}>{t(actionLabel)}</Text>
          <Icon name="chevron-forward" size={14} color={colors.blue} />
        </PressableScale>
      ) : null}
    </View>
  );
}

export function Halftone({ color = colors.ink, opacity = 0.1, rows = 4, cols = 7, size = 4, gap = 9, style }: {
  color?: string; opacity?: number; rows?: number; cols?: number; size?: number; gap?: number; style?: StyleProp<ViewStyle>;
}) {
  const {t}=useLocale();

  return (
    <View pointerEvents="none" style={[{ opacity }, style]}>
      {Array.from({ length: rows }).map((_, row) => (
        <View key={row} style={{ flexDirection: 'row', marginBottom: gap - size }}>
          {Array.from({ length: cols }).map((__, col) => (
            <View key={col} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, marginRight: gap - size, opacity: 1 - col * (0.6 / Math.max(1, cols)) }} />
          ))}
        </View>
      ))}
    </View>
  );
}

export function SpeedLines({ color = colors.orange, opacity = 0.22, style }: { color?: string; opacity?: number; style?: StyleProp<ViewStyle> }) {
  const {t}=useLocale();

  return (
    <View pointerEvents="none" style={[{ position: 'absolute', width: 170, height: 130, opacity }, style]}>
      {[0, 1, 2, 3, 4, 5].map(i => (
        <View key={i} style={{ position: 'absolute', right: -20 + i * 6, top: 10 + i * 17, width: 120 - i * 15, height: i % 2 === 0 ? 4 : 2, borderRadius: 4, backgroundColor: color, transform: [{ rotate: `${-32 + i * 3}deg` }] }} />
      ))}
    </View>
  );
}

export function useCountUp(value: number, duration = 480, delay = 0) {
  const reduced = useAppReducedMotion();
  const [display, setDisplay] = useState(reduced ? value : 0);
  const animated = useRef(new Animated.Value(reduced ? value : 0)).current;
  useEffect(() => {
    if (reduced) { setDisplay(value); animated.setValue(value); return; }
    const listener = animated.addListener(({ value: current }) => setDisplay(Math.round(current)));
    const animation = Animated.timing(animated, { toValue: value, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => { animation.stop(); animated.removeListener(listener); };
  }, [animated, delay, duration, reduced, value]);
  return display;
}

export function Pulse({ children, scaleTo = 1.04, style, active = true }: { children: React.ReactNode; scaleTo?: number; style?: StyleProp<ViewStyle>; active?: boolean }) {
  const {t}=useLocale();

  const reduced = useAppReducedMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced || !active) { pulse.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 760, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 760, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [active, pulse, reduced]);
  return (
    <Animated.View style={[style, { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, scaleTo] }) }] }]}>
      {children}
    </Animated.View>
  );
}

export function AppText({ style, ...props }: TextProps) {
  const {t}=useLocale();

  return <Text {...props} style={[{ color: colors.text, fontSize: type.body }, style]} />;
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const {t}=useLocale();

  return <View style={[{ height: 1, backgroundColor: colors.line }, style]} />;
}

export const screenPadding = spacing.lg;

const styles = StyleSheet.create({
  disabled: { opacity: 0.45 },
  btnEdge: { alignSelf: 'stretch' },
  btnInner: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, overflow: 'hidden' },
  btnContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 4 },
  btnShine: { position: 'absolute', top: 0, left: 0, right: 0, height: '46%', backgroundColor: 'rgba(255,255,255,0.16)', borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  progressTrack: { overflow: 'hidden', width: '100%' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: radii.pill, borderWidth: 1, alignSelf: 'flex-start' },
  tagText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.5, textTransform: 'uppercase' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm, gap: 10 },
  sectionIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  sectionTitle: { color: colors.text, fontSize: 19, fontWeight: '900', letterSpacing: -0.2 },
  sectionSubtitle: { color: colors.textMuted, fontSize: 12, fontWeight: '600', marginTop: 2 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 34, paddingHorizontal: 4 },
  sectionActionText: { color: colors.blue, fontSize: 13, fontWeight: '800' },
});
