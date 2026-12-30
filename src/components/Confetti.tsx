import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '../design/tokens';
import { useAppReducedMotion } from '../design/MotionContext';

const CONFETTI_COLORS = [colors.orange, colors.gold, colors.cyan, colors.pink, colors.violet, colors.good, '#FFFFFF'];

function seeded(seed: number) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

/** Lightweight celebratory burst. Trigger by changing burstKey; skipped for reduced motion. */
export function Confetti({ burstKey, count = 26, colors: palette = CONFETTI_COLORS, style }: {
  burstKey: number | string; count?: number; colors?: string[]; style?: StyleProp<ViewStyle>;
}) {
  const reduced = useAppReducedMotion();
  const seed = typeof burstKey === 'number' ? burstKey * 97 + 13 : String(burstKey).split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 7);
  const particles = useMemo(() => {
    const rand = seeded(seed * 31 + 11);
    return Array.from({ length: count }, (_, index) => {
      const angle = (-Math.PI / 2) + (rand() - 0.5) * Math.PI * 1.5;
      const distance = 90 + rand() * 170;
      return {
        id: index,
        dx: Math.cos(angle) * distance,
        dy: Math.sin(angle) * distance + 60 + rand() * 90,
        rotation: (rand() > 0.5 ? 1 : -1) * (180 + rand() * 520),
        size: 6 + rand() * 7,
        width: rand() > 0.55 ? 5 + rand() * 4 : 9 + rand() * 8,
        color: palette[Math.floor(rand() * palette.length)],
        round: rand() > 0.68,
        delay: Math.floor(rand() * 160),
        duration: 760 + Math.floor(rand() * 520),
      };
    });
  }, [count, palette, seed]);

  const values = useRef<Animated.Value[]>([]);
  if (values.current.length !== particles.length) {
    values.current = particles.map(() => new Animated.Value(0));
  }

  useEffect(() => {
    if (reduced) return;
    values.current.forEach(value => value.setValue(0));
    const animations = particles.map((particle, index) => Animated.timing(values.current[index], {
      toValue: 1, duration: particle.duration, delay: particle.delay, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }));
    Animated.parallel(animations).start();
    return () => animations.forEach(animation => animation.stop());
  }, [burstKey, particles, reduced]);

  if (reduced) return null;

  return (
    <View pointerEvents="none" style={[styles.layer, style]}>
      {particles.map((particle, index) => {
        const progress = values.current[index];
        if (!progress) return null;
        return (
          <Animated.View
            key={particle.id}
            style={{
              position: 'absolute', left: '50%', top: '46%',
              width: particle.width, height: particle.size,
              borderRadius: particle.round ? 99 : 2,
              backgroundColor: particle.color,
              opacity: progress.interpolate({ inputRange: [0, 0.08, 0.72, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, particle.dx] }) },
                { translateY: progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, particle.dy * 0.8, particle.dy] }) },
                { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${particle.rotation}deg`] }) },
                { scale: progress.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.4, 1.15, 0.85] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, overflow: 'visible', zIndex: 30 },
});
