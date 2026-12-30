import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

type FeedbackConfig = { sound: boolean; haptics: boolean };
type SfxName = 'tap' | 'correct' | 'wrong' | 'reward' | 'levelUp' | 'tick' | 'whoosh' | 'chest';

let config: FeedbackConfig = { sound: true, haptics: true };
let audioContext: { currentTime: number; destination: unknown; createOscillator: () => any; createGain: () => any; state?: string; resume?: () => Promise<void> } | null = null;

export function configureFeedback(next: Partial<FeedbackConfig>) {
  config = { ...config, ...next };
}

const NOTES: Record<SfxName, Array<{ f: number; at: number; dur: number; type?: OscillatorType; gain?: number }>> = {
  tap: [{ f: 520, at: 0, dur: 0.045, gain: 0.035 }],
  tick: [{ f: 900, at: 0, dur: 0.035, gain: 0.03 }],
  whoosh: [{ f: 240, at: 0, dur: 0.12, type: 'triangle', gain: 0.04 }, { f: 480, at: 0.05, dur: 0.12, type: 'triangle', gain: 0.035 }],
  correct: [{ f: 659.25, at: 0, dur: 0.11 }, { f: 880, at: 0.075, dur: 0.16 }, { f: 1318.5, at: 0.15, dur: 0.2, gain: 0.045 }],
  wrong: [{ f: 233, at: 0, dur: 0.14, type: 'sawtooth', gain: 0.03 }, { f: 164.8, at: 0.11, dur: 0.2, type: 'sawtooth', gain: 0.03 }],
  reward: [{ f: 523.25, at: 0, dur: 0.1 }, { f: 659.25, at: 0.08, dur: 0.1 }, { f: 783.99, at: 0.16, dur: 0.12 }, { f: 1046.5, at: 0.26, dur: 0.24, gain: 0.05 }],
  chest: [{ f: 392, at: 0, dur: 0.09, type: 'triangle' }, { f: 587.33, at: 0.07, dur: 0.11, type: 'triangle' }, { f: 880, at: 0.16, dur: 0.22, gain: 0.05 }],
  levelUp: [{ f: 440, at: 0, dur: 0.1 }, { f: 554.37, at: 0.09, dur: 0.1 }, { f: 659.25, at: 0.18, dur: 0.1 }, { f: 880, at: 0.27, dur: 0.2 }, { f: 1108.73, at: 0.4, dur: 0.32, gain: 0.05 }],
};

function getAudioContext() {
  if (Platform.OS !== 'web' || typeof globalThis === 'undefined') return null;
  try {
    const Ctor = (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext;
    if (!Ctor) return null;
    if (!audioContext) audioContext = new Ctor() as typeof audioContext;
    if (audioContext?.state === 'suspended') void audioContext.resume?.();
    return audioContext;
  } catch {
    return null;
  }
}

export function playSfx(name: SfxName) {
  if (!config.sound) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    for (const note of NOTES[name]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type ?? 'sine';
      osc.frequency.setValueAtTime(note.f, ctx.currentTime + note.at);
      const level = note.gain ?? 0.04;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + note.at);
      gain.gain.exponentialRampToValueAtTime(level, ctx.currentTime + note.at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + note.at + note.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + note.at);
      osc.stop(ctx.currentTime + note.at + note.dur + 0.02);
    }
  } catch {
    // Sound is progressive enhancement only.
  }
}

function canHaptic() {
  return config.haptics && Platform.OS !== 'web';
}

export const haptics = {
  light() { if (canHaptic()) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined); },
  medium() { if (canHaptic()) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined); },
  heavy() { if (canHaptic()) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined); },
  success() { if (canHaptic()) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); },
  warning() { if (canHaptic()) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined); },
  error() { if (canHaptic()) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined); },
};

export function feedbackTap() { playSfx('tap'); haptics.light(); }
export function feedbackCorrect() { playSfx('correct'); haptics.success(); }
export function feedbackWrong() { playSfx('wrong'); haptics.error(); }
export function feedbackReward() { playSfx('reward'); haptics.success(); }
export function feedbackLevelUp() { playSfx('levelUp'); haptics.heavy(); }
export function feedbackTick() { playSfx('tick'); haptics.light(); }
