import {useLocale} from '../i18n/Locale';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, elevation } from '../design/tokens';
import { useAppReducedMotion } from '../design/MotionContext';
import { Icon } from './ui';

export type MascotMood = 'chill' | 'happy' | 'hype' | 'sad' | 'thinking' | 'fire';

/**
 * Hoshi — original star-sprite mascot built from primitives only.
 * No copyrighted anime art or remote assets: it stays crisp at every size and ships offline.
 */
export function Mascot({ size = 112, mood = 'chill', bob = true, style }: { size?: number; mood?: MascotMood; bob?: boolean; style?: any }) {
  const {t}=useLocale();

  const reduced = useAppReducedMotion();
  const float = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced || !bob) { float.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [bob, float, reduced]);

  const orb = size * 0.78;
  const eyeW = orb * 0.1;
  const eyeH = orb * 0.15;
  const happyEyes = mood === 'happy';
  const hype = mood === 'hype' || mood === 'fire';
  const sad = mood === 'sad';
  const thinking = mood === 'thinking';
  const translateY = float.interpolate({ inputRange: [0, 1], outputRange: [0, -Math.max(4, size * 0.045)] });

  const renderEye = (side: 'left' | 'right') => {
    const sideStyle = side === 'left' ? { left: orb * 0.19 } : { right: orb * 0.19 };
    if (happyEyes) {
      return <View key={side} style={[styles.happyEye, { width: eyeW * 1.7, height: eyeH * 0.8, top: orb * 0.37, ...sideStyle, borderTopWidth: Math.max(2.5, orb * 0.032), borderLeftWidth: Math.max(2.5, orb * 0.032), borderRightWidth: Math.max(2.5, orb * 0.032) }]} />;
    }
    const squint = thinking && side === 'right';
    const slant = hype ? (side === 'left' ? '18deg' : '-18deg') : '0deg';
    return (
      <View key={side} style={[{ position: 'absolute', top: orb * 0.35, flexDirection: 'row', alignItems: 'flex-end' }, sideStyle]}>
        <View style={[styles.eye, { width: squint ? eyeW * 1.8 : eyeW, height: squint ? Math.max(2.5, orb * 0.028) : eyeH, borderRadius: eyeW, transform: [{ rotate: slant }] }, hype && { backgroundColor: colors.textOnBrand }]} />
        {t(sad ? <View style={[styles.brow, { width: eyeW * 1.9, marginBottom: orb * 0.02, transform: [{ rotate: side === 'left' ? '24deg' : '-24deg' }] }]} /> : null)}
      </View>
    );
  };

  const renderMouth = () => {
    if (mood === 'hype' || mood === 'fire') {
      return (
        <View style={[styles.openMouth, { width: orb * 0.24, height: orb * 0.18, bottom: orb * 0.17, borderRadius: orb * 0.1 }]}>
          <View style={{ width: '55%', height: '34%', borderRadius: 99, backgroundColor: '#FF7A9A', alignSelf: 'center', marginTop: '32%' }} />
        </View>
      );
    }
    if (sad) {
      return <View style={[styles.frown, { width: orb * 0.2, height: orb * 0.09, bottom: orb * 0.19, borderTopWidth: Math.max(2.5, orb * 0.032), borderLeftWidth: Math.max(2.5, orb * 0.032), borderRightWidth: Math.max(2.5, orb * 0.032) }]} />;
    }
    if (thinking) {
      return <View style={{ position: 'absolute', bottom: orb * 0.21, alignSelf: 'center', width: orb * 0.1, height: Math.max(3, orb * 0.035), borderRadius: 99, backgroundColor: colors.textOnBrand }} />;
    }
    return <View style={[styles.smile, { width: orb * 0.22, height: orb * 0.12, bottom: orb * 0.17, borderBottomWidth: Math.max(2.5, orb * 0.034), borderLeftWidth: Math.max(2.5, orb * 0.034), borderRightWidth: Math.max(2.5, orb * 0.034) }]} />;
  };

  return (
    <View style={[{ width: size, height: size * 1.12, alignItems: 'center', justifyContent: 'flex-end' }, style]} pointerEvents="none">
      <View style={[styles.glow, { width: orb * 1.35, height: orb * 1.35, borderRadius: orb, bottom: 0 }]} />
      <Animated.View style={{ alignItems: 'center', transform: [{ translateY }] }}>
        <View style={{ marginBottom: -size * 0.06, zIndex: 3 }}>
          <Icon name="star" size={size * 0.28} color={colors.gold} />
        </View>
        <LinearGradient
          colors={t(mood === 'sad' ? ['#8EA2C9', '#5A6FA3'] : mood === 'fire' ? ['#FFD166', '#FF5A1F'] : ['#FFC078', '#FF5E7D'])}
          start={{ x: 0.15, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={[styles.orb, { width: orb, height: orb, borderRadius: orb * 0.48, borderWidth: Math.max(2, orb * 0.025) }]}
        >
          <View style={[styles.highlight, { width: orb * 0.34, height: orb * 0.14, top: orb * 0.09, left: orb * 0.16, borderRadius: orb }]} />
          {renderEye('left')}
          {renderEye('right')}
          <View style={[styles.blush, { width: orb * 0.13, height: orb * 0.07, left: orb * 0.11, top: orb * 0.53 }]} />
          <View style={[styles.blush, { width: orb * 0.13, height: orb * 0.07, right: orb * 0.11, top: orb * 0.53 }]} />
          {renderMouth()}
          {t(hype ? (
            <>
              <View style={[styles.spark, { left: -size * 0.02, top: orb * 0.08, width: size * 0.06, height: size * 0.06, transform: [{ rotate: '20deg' }] }]} />
              <View style={[styles.spark, { right: -size * 0.01, top: orb * 0.22, width: size * 0.045, height: size * 0.045, transform: [{ rotate: '-15deg' }] }]} />
            </>
          ) : null)}
        </LinearGradient>
        <View style={[styles.hand, { width: orb * 0.17, height: orb * 0.17, left: -orb * 0.04, bottom: orb * 0.12, backgroundColor: mood === 'sad' ? '#7B8FBA' : '#FF9A6B' }]} />
        <View style={[styles.hand, { width: orb * 0.17, height: orb * 0.17, right: -orb * 0.04, bottom: orb * 0.12, backgroundColor: mood === 'sad' ? '#7B8FBA' : '#FF7E85' }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', backgroundColor: 'rgba(255,107,26,0.16)', ...elevation.glowOrange, opacity: 0.8 },
  orb: { alignItems: 'center', justifyContent: 'center', borderColor: 'rgba(255,240,220,0.55)', overflow: 'visible', ...elevation.glowOrange },
  highlight: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.24)', transform: [{ rotate: '-12deg' }] },
  eye: { backgroundColor: '#130D1A' },
  happyEye: { position: 'absolute', borderColor: '#130D1A', borderBottomWidth: 0, borderTopLeftRadius: 99, borderTopRightRadius: 99 },
  brow: { height: 3, borderRadius: 3, backgroundColor: '#130D1A' },
  blush: { position: 'absolute', borderRadius: 99, backgroundColor: 'rgba(255,77,154,0.42)' },
  smile: { position: 'absolute', borderColor: '#130D1A', borderTopWidth: 0, borderBottomLeftRadius: 99, borderBottomRightRadius: 99 },
  frown: { position: 'absolute', borderColor: '#130D1A', borderBottomWidth: 0, borderTopLeftRadius: 99, borderTopRightRadius: 99 },
  openMouth: { position: 'absolute', backgroundColor: '#23121F', overflow: 'hidden' },
  hand: { position: 'absolute', borderRadius: 99, borderWidth: 1.5, borderColor: 'rgba(19,13,26,0.35)' },
  spark: { position: 'absolute', backgroundColor: colors.gold, borderRadius: 3 },
});
