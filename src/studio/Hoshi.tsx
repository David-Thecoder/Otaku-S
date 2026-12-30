import React, { useEffect, useRef } from 'react';
import { motion, useAnimationControls } from 'framer-motion';
import type { MascotMood } from '../components/Mascot';

export type HoshiMood = MascotMood;

type Props = {
  mood?: HoshiMood;
  size?: number;
  still?: boolean;
  bob?: boolean;
  /** Changing this value replays the reaction animation (e.g. each answered question). */
  reactKey?: string | number;
  className?: string;
};

const INK = '#130D1A';

/**
 * Hoshi — the original star-sprite mascot from the mobile app, rebuilt in DOM/CSS for the
 * web Studio so the home lobby and the quiz feedback can show the same character (and its
 * reactions) as the React Native screens. No external art: vector shapes only.
 */
export function Hoshi({ mood = 'chill', size = 84, still = false, bob = true, reactKey, className }: Props) {
  const orb = size * 0.78;
  const eyeW = orb * 0.1;
  const eyeH = orb * 0.15;
  const controls = useAnimationControls();
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    if (still) return;
    const hype = mood === 'hype' || mood === 'fire';
    if (hype) {
      void controls.start({
        scale: [1, 1.14, 0.95, 1.05, 1],
        y: [0, -orb * 0.2, 0, -orb * 0.05, 0],
        rotate: [0, -6, 5, -2, 0],
        transition: { duration: 0.62, ease: 'easeOut' },
      });
    } else if (mood === 'sad') {
      void controls.start({
        x: [0, -orb * 0.06, orb * 0.06, -orb * 0.035, 0],
        rotate: [0, -4, 4, -2, 0],
        y: [0, orb * 0.03, 0],
        transition: { duration: 0.46, ease: 'easeOut' },
      });
    } else if (mood === 'happy') {
      void controls.start({ scale: [1, 1.09, 1], y: [0, -orb * 0.08, 0], transition: { duration: 0.5, ease: 'easeOut' } });
    } else if (mood === 'thinking') {
      void controls.start({ rotate: [0, -5, 4, 0], transition: { duration: 0.5, ease: 'easeOut' } });
    } else {
      void controls.start({ scale: [1, 1.04, 1], transition: { duration: 0.4, ease: 'easeOut' } });
    }
  }, [mood, reactKey, still, controls, orb]);

  const sad = mood === 'sad';
  const hype = mood === 'hype' || mood === 'fire';
  const happy = mood === 'happy';
  const thinking = mood === 'thinking';

  const orbBackground = sad
    ? 'linear-gradient(135deg, #8EA2C9, #5A6FA3)'
    : mood === 'fire'
      ? 'linear-gradient(135deg, #FFD166, #FF5A1F)'
      : 'linear-gradient(135deg, #FFC078 0%, #FF8A70 48%, #FF5E7D 100%)';

  const eye = (side: 'left' | 'right') => {
    const position: React.CSSProperties = side === 'left' ? { left: orb * 0.19 } : { right: orb * 0.19 };
    if (happy) {
      return (
        <span
          key={side}
          className="jsq-hoshi-eye happy"
          style={{
            ...position,
            top: orb * 0.37,
            width: eyeW * 1.7,
            height: eyeH * 0.8,
            borderTopWidth: Math.max(2.5, orb * 0.032),
            borderLeftWidth: Math.max(2.5, orb * 0.032),
            borderRightWidth: Math.max(2.5, orb * 0.032),
          }}
        />
      );
    }
    const squint = thinking && side === 'right';
    const slant = hype ? (side === 'left' ? '18deg' : '-18deg') : '0deg';
    return (
      <span key={side} className="jsq-hoshi-eye-wrap" style={{ top: orb * 0.35, ...position }}>
        <span
          className="jsq-hoshi-eye"
          style={{
            width: squint ? eyeW * 1.8 : eyeW,
            height: squint ? Math.max(2.5, orb * 0.028) : eyeH,
            borderRadius: 99,
            transform: `rotate(${slant})`,
          }}
        />
        {sad ? (
          <span
            className="jsq-hoshi-brow"
            style={{
              width: eyeW * 1.9,
              height: Math.max(2.5, orb * 0.03),
              marginBottom: orb * 0.02,
              transform: `rotate(${side === 'left' ? '24deg' : '-24deg'})`,
            }}
          />
        ) : null}
      </span>
    );
  };

  const stroke = Math.max(2.5, orb * 0.032);
  const mouth = hype ? (
    <span className="jsq-hoshi-mouth open" style={{ width: orb * 0.24, height: orb * 0.18, bottom: orb * 0.17, borderRadius: orb * 0.1 }}>
      <span style={{ display: 'block', width: '55%', height: '34%', borderRadius: 99, background: '#FF7A9A', marginTop: '32%' }} />
    </span>
  ) : sad ? (
    <span
      className="jsq-hoshi-mouth frown"
      style={{ width: orb * 0.2, height: orb * 0.09, bottom: orb * 0.19, borderTopWidth: stroke, borderLeftWidth: stroke, borderRightWidth: stroke }}
    />
  ) : thinking ? (
    <span className="jsq-hoshi-mouth dash" style={{ width: orb * 0.1, height: Math.max(3, orb * 0.035), bottom: orb * 0.21 }} />
  ) : (
    <span
      className="jsq-hoshi-mouth smile"
      style={{ width: orb * 0.22, height: orb * 0.12, bottom: orb * 0.17, borderBottomWidth: Math.max(2.5, orb * 0.034), borderLeftWidth: Math.max(2.5, orb * 0.034), borderRightWidth: Math.max(2.5, orb * 0.034) }}
    />
  );

  return (
    <span
      className={`jsq-hoshi jsq-hoshi--alive${still ? ' still' : ''}${className ? ` ${className}` : ''}`}
      style={{ width: size, height: size * 1.12 }}
      data-mood={mood}
      aria-hidden="true"
    >
      <span className="jsq-hoshi-glow" style={{ width: orb * 1.35, height: orb * 1.35, borderRadius: orb }} />
      <motion.span className="jsq-hoshi-motion" animate={controls}>
        <span
          className="jsq-hoshi-float"
          style={{ ['--jsq-bob' as string]: `${-Math.max(4, size * 0.045)}px`, animationPlayState: bob ? undefined : 'paused' }}
        >
          <span className="jsq-hoshi-star" style={{ marginBottom: -size * 0.06, zIndex: 3 }}>
            <svg viewBox="0 0 24 24" width={size * 0.3} height={size * 0.3} aria-hidden="true">
              <path d="M12 1.8l3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.6 5.8 20.9 7 14 2 9.1l6.9-1z" fill="#FFD447" stroke="#FFB01F" strokeWidth="1" strokeLinejoin="round" />
            </svg>
          </span>
          <span
            className="jsq-hoshi-orb"
            style={{ width: orb, height: orb, borderRadius: orb * 0.48, borderWidth: Math.max(2, orb * 0.025), background: orbBackground }}
          >
            <span className="jsq-hoshi-shine" style={{ width: orb * 0.34, height: orb * 0.14, top: orb * 0.09, left: orb * 0.16, borderRadius: orb }} />
            {eye('left')}
            {eye('right')}
            <span className="jsq-hoshi-blush" style={{ width: orb * 0.13, height: orb * 0.07, left: orb * 0.11, top: orb * 0.53 }} />
            <span className="jsq-hoshi-blush" style={{ width: orb * 0.13, height: orb * 0.07, right: orb * 0.11, top: orb * 0.53 }} />
            {mouth}
            {hype ? (
              <>
                <span className="jsq-hoshi-spark" style={{ left: -size * 0.02, top: orb * 0.08, width: size * 0.06, height: size * 0.06, transform: 'rotate(20deg)' }} />
                <span className="jsq-hoshi-spark" style={{ right: -size * 0.01, top: orb * 0.22, width: size * 0.045, height: size * 0.045, transform: 'rotate(-15deg)' }} />
              </>
            ) : null}
          </span>
          <span
            className="jsq-hoshi-hand"
            style={{ width: orb * 0.17, height: orb * 0.17, left: -orb * 0.04, bottom: orb * 0.12, background: sad ? '#7B8FBA' : '#FF9A6B' }}
          />
          <span
            className="jsq-hoshi-hand"
            style={{ width: orb * 0.17, height: orb * 0.17, right: -orb * 0.04, bottom: orb * 0.12, background: sad ? '#7B8FBA' : '#FF7E85' }}
          />
        </span>
      </motion.span>
    </span>
  );
}
