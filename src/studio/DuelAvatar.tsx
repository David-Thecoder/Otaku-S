import React, { useId } from 'react';
import type { DuelAvatarSpec } from '../features/duel/engine';

/**
 * 100% original vector avatar (anime-pop bust) drawn with plain SVG paths.
 * No third-party character, font or image is used: hair, eyes, outfit and accessories
 * are all generated from the six indexes of a `DuelAvatarSpec`.
 */
export type AvatarPose = 'idle' | 'happy' | 'victory' | 'cheer' | 'defeat';

export const AVATAR_HAIR_STYLES = ['Spiky héros', 'Bob', 'Queues jumelles', 'Undercut', 'Longue chevelure'] as const;

export const AVATAR_HAIR_COLORS = [
  { name: 'Encre', base: '#343a6b', dark: '#14162e', light: '#7d8ed8' },
  { name: 'Châtaigne', base: '#8f4a29', dark: '#4a2212', light: '#e29a63' },
  { name: 'Sakura', base: '#ff7eb6', dark: '#a1306b', light: '#ffd3e6' },
  { name: 'Océan', base: '#38bdf8', dark: '#145a9c', light: '#c2f0ff' },
  { name: 'Menthe', base: '#4fe39a', dark: '#14764f', light: '#ccffe3' },
  { name: 'Soleil', base: '#ffd23f', dark: '#a36c05', light: '#fff3ad' },
  { name: 'Violette', base: '#a78bfa', dark: '#5636b8', light: '#e6dbff' },
  { name: 'Rubis', base: '#ff4d6d', dark: '#99183a', light: '#ffb8c6' },
] as const;

export const AVATAR_SKINS = [
  { name: 'Porcelaine', base: '#ffe4cc', shade: '#efb596', blush: '#ff8fb5' },
  { name: 'Pêche', base: '#f8c9a2', shade: '#db9769', blush: '#ff7f9f' },
  { name: 'Miel', base: '#d99a6c', shade: '#ae6f43', blush: '#e26a7e' },
  { name: 'Ébène', base: '#96623f', shade: '#6b3f25', blush: '#c4516a' },
] as const;

export const AVATAR_EYES = [
  { name: 'Ambre', iris: '#ff9d2e', dark: '#7d3c00', glow: '#ffe0a3' },
  { name: 'Cyan', iris: '#29c9ff', dark: '#0b538f', glow: '#c9f4ff' },
  { name: 'Émeraude', iris: '#2fd98a', dark: '#0e6440', glow: '#c9ffe4' },
  { name: 'Améthyste', iris: '#a78bfa', dark: '#4526a6', glow: '#e7dcff' },
  { name: 'Rubis', iris: '#ff5d7a', dark: '#8f1a36', glow: '#ffd0d9' },
  { name: 'Or', iris: '#ffd23f', dark: '#8a5d04', glow: '#fff3b0' },
] as const;

export const AVATAR_ACCESSORIES = ['Aucun', 'Étoile', 'Casque', 'Néko', 'Visière', 'Couronne'] as const;

export const AVATAR_OUTFITS = [
  { name: 'Hoodie street', base: '#ff8a3d', dark: '#9c4312', trim: '#ffe3c2', accent: '#2c2f52' },
  { name: 'Uniforme marin', base: '#f4f7ff', dark: '#c9d4ee', trim: '#ff4d6d', accent: '#1b2352' },
  { name: 'Varsity', base: '#1e2a5e', dark: '#0c1334', trim: '#ffda38', accent: '#f7f8ff' },
  { name: 'Cyber', base: '#1c2848', dark: '#090f22', trim: '#39e6ff', accent: '#ff4d9a' },
  { name: 'Idole', base: '#ff5f9e', dark: '#962055', trim: '#ffe27a', accent: '#fff5fb' },
  { name: 'Happi', base: '#263c7a', dark: '#101d47', trim: '#ff6b4a', accent: '#fff3e2' },
] as const;

export type AvatarGroup = {
  key: keyof DuelAvatarSpec;
  label: string;
  options: readonly string[];
  colors?: readonly string[];
};

export const AVATAR_GROUPS: readonly AvatarGroup[] = [
  { key: 'hair', label: 'Coiffure', options: AVATAR_HAIR_STYLES },
  { key: 'hairColor', label: 'Couleur de cheveux', options: AVATAR_HAIR_COLORS.map(item => item.name), colors: AVATAR_HAIR_COLORS.map(item => item.base) },
  { key: 'skin', label: 'Teint', options: AVATAR_SKINS.map(item => item.name), colors: AVATAR_SKINS.map(item => item.base) },
  { key: 'eyes', label: 'Couleur des yeux', options: AVATAR_EYES.map(item => item.name), colors: AVATAR_EYES.map(item => item.iris) },
  { key: 'accessory', label: 'Accessoire', options: AVATAR_ACCESSORIES },
  { key: 'outfit', label: 'Tenue', options: AVATAR_OUTFITS.map(item => item.name), colors: AVATAR_OUTFITS.map(item => item.base) },
];

const OUTLINE = '#171426';

function clampIndex(value: number, length: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(length - 1, Math.max(0, Math.round(value)));
}

export function avatarKey(spec: DuelAvatarSpec): string {
  return [spec.hair, spec.hairColor, spec.skin, spec.eyes, spec.accessory, spec.outfit].join('-');
}

function starPoints(cx: number, cy: number, outer: number, inner: number, points = 5, rotation = -Math.PI / 2): string {
  const coordinates: string[] = [];
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = rotation + (i * Math.PI) / points;
    coordinates.push(`${(cx + Math.cos(angle) * radius).toFixed(2)},${(cy + Math.sin(angle) * radius).toFixed(2)}`);
  }
  return coordinates.join(' ');
}

function sparkPath(cx: number, cy: number, r: number): string {
  const s = r * 0.28;
  return `M${cx} ${cy - r} L${cx + s} ${cy - s} L${cx + r} ${cy} L${cx + s} ${cy + s} L${cx} ${cy + r} L${cx - s} ${cy + s} L${cx - r} ${cy} L${cx - s} ${cy - s} Z`;
}

export interface DuelAvatarProps {
  spec: DuelAvatarSpec;
  size?: number;
  pose?: AvatarPose;
  className?: string;
  /** Accessible name when the avatar is meaningful (omit for decorative duplicates). */
  label?: string;
  decorative?: boolean;
  style?: React.CSSProperties;
}

export function DuelAvatar({ spec, size = 96, pose = 'idle', className, label, decorative = false, style }: DuelAvatarProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const hairIdx = clampIndex(spec.hair, AVATAR_HAIR_STYLES.length);
  const hairColor = AVATAR_HAIR_COLORS[clampIndex(spec.hairColor, AVATAR_HAIR_COLORS.length)];
  const skin = AVATAR_SKINS[clampIndex(spec.skin, AVATAR_SKINS.length)];
  const eye = AVATAR_EYES[clampIndex(spec.eyes, AVATAR_EYES.length)];
  const accessory = clampIndex(spec.accessory, AVATAR_ACCESSORIES.length);
  const outfitIdx = clampIndex(spec.outfit, AVATAR_OUTFITS.length);
  const outfit = AVATAR_OUTFITS[outfitIdx];

  const hairId = `${uid}-hair`;
  const outfitId = `${uid}-outfit`;

  const closedEyes = pose === 'victory'; // winking on the right eye, left stays open
  const brightEyes = pose === 'cheer' || pose === 'happy';
  const sad = pose === 'defeat';
  const grin = pose === 'victory' || pose === 'cheer';
  const raisedArm = pose === 'victory';

  const eyeNode = (cx: number, side: -1 | 1) => {
    const cy = sad ? 60 : 59;
    const closed = closedEyes && side === 1;
    if (closed) {
      return (
        <g key={cx}>
          <path d={`M${cx - 6.6} ${cy + 1} Q${cx} ${cy - 6.2} ${cx + 6.6} ${cy + 1}`} fill="none" stroke={OUTLINE} strokeWidth={3.1} strokeLinecap="round" />
          <path d={`M${cx + 6.2} ${cy - 1.6} l3.4 -1.8`} fill="none" stroke={OUTLINE} strokeWidth={2.4} strokeLinecap="round" />
        </g>
      );
    }
    return (
      <g key={cx}>
        <ellipse cx={cx} cy={cy} rx={6.6} ry={8} fill="#ffffff" stroke={OUTLINE} strokeWidth={2.2} />
        <ellipse cx={cx} cy={cy + (sad ? 1.4 : 0.4)} rx={4.6} ry={5.6} fill={eye.iris} stroke={eye.dark} strokeWidth={1.5} />
        <ellipse cx={cx} cy={cy + (sad ? 1.9 : 0.8)} rx={2.1} ry={2.9} fill="#140f24" />
        <ellipse cx={cx - 1.9} cy={cy - (sad ? 0.6 : 2.6)} rx={brightEyes ? 2.3 : 1.8} ry={brightEyes ? 2.6 : 2} fill="#ffffff" opacity={0.95} />
        <circle cx={cx + 1.8} cy={cy + 2.4} r={0.95} fill="#ffffff" opacity={0.75} />
        {brightEyes ? <circle cx={cx + 2.4} cy={cy - 3.2} r={1.05} fill={eye.glow} /> : null}
        <path d={`M${cx - 6.8} ${cy - 3.6} Q${cx} ${cy - 11.2} ${cx + 6.8} ${cy - 3.6}`} fill="none" stroke={OUTLINE} strokeWidth={2.8} strokeLinecap="round" />
        <path d={`M${cx + side * 6.4} ${cy - 5.4} l${side * 2.8} -1.7`} fill="none" stroke={OUTLINE} strokeWidth={2.3} strokeLinecap="round" />
      </g>
    );
  };

  const hairFront = () => {
    if (hairIdx === 0) {
      return (
        <g>
          <path d="M42 27 L34 9 L51 21 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.3} strokeLinejoin="round" />
          <path d="M52 19 L58 3 L66 20 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.3} strokeLinejoin="round" />
          <path d="M69 22 L85 7 L79 30 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.3} strokeLinejoin="round" />
          <path d="M32 45 L21 33 L35 36 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.3} strokeLinejoin="round" />
          <path d="M88 45 L99 33 L85 36 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.3} strokeLinejoin="round" />
          <path d="M32 52 C28 32 43 17 60 17 C77 17 92 32 88 52 C85 43 81 38 77 35 C67 39 53 39 43 35 C39 38 35 43 32 52 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M40 36 L45 50 L51 36 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.1} strokeLinejoin="round" />
          <path d="M51 36 L57 52 L63 36 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.1} strokeLinejoin="round" />
          <path d="M63 36 L68 50 L74 36 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.1} strokeLinejoin="round" />
          <path d="M73 36 L78 47 L82 38 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.1} strokeLinejoin="round" />
          <path d="M45 27 C52 21 68 21 76 27" fill="none" stroke={hairColor.light} strokeWidth={3.2} strokeLinecap="round" opacity={0.9} />
        </g>
      );
    }
    if (hairIdx === 1) {
      return (
        <g>
          <path d="M34 52 C32 30 45 19 60 19 C75 19 88 30 86 52 L82 47 Q71 43 60 46 Q49 43 38 47 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M35 45 C31 56 32 68 36 80 C36 65 38 54 41 45 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.2} strokeLinejoin="round" />
          <path d="M85 45 C89 56 88 68 84 80 C84 65 82 54 79 45 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.2} strokeLinejoin="round" />
          <path d="M45 29 C53 22 67 22 75 29" fill="none" stroke={hairColor.light} strokeWidth={3.2} strokeLinecap="round" opacity={0.9} />
        </g>
      );
    }
    if (hairIdx === 2) {
      return (
        <g>
          <path d="M33 52 C29 31 44 18 60 18 C76 18 91 31 87 52 C85 43 81 38 77 35 C68 40 52 40 43 35 C39 38 35 44 33 52 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M40 34 C44 42 50 47 56 50 C54 42 54 38 56 34 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.1} strokeLinejoin="round" />
          <path d="M56 34 C62 42 68 46 74 49 C72 41 73 37 76 34 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.1} strokeLinejoin="round" />
          <path d="M74 34 C79 40 82 45 84 52 C88 43 86 36 82 32 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.1} strokeLinejoin="round" />
          <path d="M34 45 C30 57 32 69 36 82 C36 65 38 54 41 45 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.2} strokeLinejoin="round" />
          <path d="M86 45 C90 57 88 69 84 82 C84 65 82 54 79 45 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.2} strokeLinejoin="round" />
          <rect x="32" y="39" width="8" height="4.6" rx="2" fill={outfit.trim} stroke={OUTLINE} strokeWidth={1.6} transform="rotate(-18 36 41)" />
          <rect x="80" y="39" width="8" height="4.6" rx="2" fill={outfit.trim} stroke={OUTLINE} strokeWidth={1.6} transform="rotate(18 84 41)" />
          <path d="M46 28 C53 22 67 22 74 28" fill="none" stroke={hairColor.light} strokeWidth={3} strokeLinecap="round" opacity={0.9} />
        </g>
      );
    }
    if (hairIdx === 3) {
      return (
        <g>
          <path d="M35 46 C31 30 44 16 62 15 C74 15 84 22 87 34 L95 24 L89 41 L88 47 C85 40 81 36 77 34 C68 32 55 34 46 40 C42 42 38 44 35 46 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M43 39 L52 49 L58 34 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.1} strokeLinejoin="round" />
          <path d="M58 34 L64 47 L70 34 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.1} strokeLinejoin="round" />
          <path d="M70 34 L78 47 L83 36 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.1} strokeLinejoin="round" />
          <path d="M35 55 l-1 10 M37 57 l-0.6 7 M86 55 l1 10 M84 57 l0.6 7" fill="none" stroke={hairColor.dark} strokeWidth={2} strokeLinecap="round" opacity={0.55} />
          <path d="M48 27 C55 22 67 22 75 28" fill="none" stroke={hairColor.light} strokeWidth={3.2} strokeLinecap="round" opacity={0.9} />
        </g>
      );
    }
    return (
      <g>
        <path d="M33 52 C29 30 44 17 60 17 C76 17 91 30 87 52 C85 42 80 37 76 34 C68 40 52 40 44 34 C40 37 35 42 33 52 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.5} strokeLinejoin="round" />
        <path d="M34 44 C28 58 30 74 36 93 C36 74 38 58 42 46 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.2} strokeLinejoin="round" />
        <path d="M86 44 C92 58 90 74 84 93 C84 74 82 58 78 46 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.2} strokeLinejoin="round" />
        <path d="M44 35 C46 43 52 47 56 50 C55 42 56 38 58 35 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.1} strokeLinejoin="round" />
        <path d="M58 35 L61 50 L67 35 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.1} strokeLinejoin="round" />
        <path d="M67 35 C70 42 74 46 78 48 C77 41 78 37 80 35 Z" fill={hairColor.base} stroke={hairColor.dark} strokeWidth={2.1} strokeLinejoin="round" />
        <path d="M45 28 C53 21 67 21 75 28" fill="none" stroke={hairColor.light} strokeWidth={3.2} strokeLinecap="round" opacity={0.9} />
      </g>
    );
  };

  const outfitNode = () => {
    const details = () => {
      if (outfitIdx === 0) {
        return (
          <g>
            <path d="M43 95 C49 104 71 104 77 95" fill="none" stroke={outfit.trim} strokeWidth={3.2} strokeLinecap="round" />
            <path d="M55 103 C54 108 53 112 53 116 M65 103 C66 108 67 112 67 116" fill="none" stroke={outfit.trim} strokeWidth={2.2} strokeLinecap="round" />
            <circle cx="53" cy="116.5" r="1.8" fill={outfit.trim} />
            <circle cx="67" cy="116.5" r="1.8" fill={outfit.trim} />
            <path d="M44 119 C49 113 71 113 76 119" fill="none" stroke={outfit.dark} strokeWidth={2.2} strokeLinecap="round" opacity={0.7} />
          </g>
        );
      }
      if (outfitIdx === 1) {
        return (
          <g>
            <path d="M40 94 L60 113 L80 94 L73 91 L60 102 L47 91 Z" fill="#f7f9ff" stroke={OUTLINE} strokeWidth={1.9} strokeLinejoin="round" />
            <path d="M54 104 L60 107.5 L66 104 L69 111 L60 108.5 L51 111 Z" fill={outfit.trim} stroke={OUTLINE} strokeWidth={1.6} strokeLinejoin="round" />
            <circle cx="60" cy="108.2" r="2.4" fill={outfit.trim} stroke={OUTLINE} strokeWidth={1.5} />
          </g>
        );
      }
      if (outfitIdx === 2) {
        return (
          <g>
            <path d="M14 120 C17 106 28 99 41 96 L46 120 Z" fill={outfit.accent} stroke={OUTLINE} strokeWidth={2.3} strokeLinejoin="round" />
            <path d="M106 120 C103 106 92 99 79 96 L74 120 Z" fill={outfit.accent} stroke={OUTLINE} strokeWidth={2.3} strokeLinejoin="round" />
            <path d="M45 93 L60 108 L75 93" fill="none" stroke={outfit.trim} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
            <polygon points={starPoints(60, 113.5, 6.4, 2.8)} fill={outfit.trim} stroke={OUTLINE} strokeWidth={1.5} strokeLinejoin="round" />
          </g>
        );
      }
      if (outfitIdx === 3) {
        return (
          <g>
            <path d="M40 95 L48 88 L60 100 L72 88 L80 95 L74 105 L60 103 L46 105 Z" fill={outfit.dark} stroke={outfit.trim} strokeWidth={2} strokeLinejoin="round" />
            <path d="M60 103 V120" fill="none" stroke={outfit.trim} strokeWidth={2.4} />
            <path d="M36 112 L48 107 M84 112 L72 107" fill="none" stroke={outfit.trim} strokeWidth={2.4} strokeLinecap="round" />
            <circle cx="60" cy="111" r="2.4" fill={outfit.accent} stroke={OUTLINE} strokeWidth={1.3} />
          </g>
        );
      }
      if (outfitIdx === 4) {
        return (
          <g>
            <path d="M42 94 L60 108 L78 94 L72 91 L60 102 L48 91 Z" fill={outfit.accent} stroke={OUTLINE} strokeWidth={1.9} strokeLinejoin="round" />
            <path d="M53 103 L60 105.5 L67 103 L70 110 L60 108 L50 110 Z" fill={outfit.trim} stroke={OUTLINE} strokeWidth={1.6} strokeLinejoin="round" />
            <circle cx="60" cy="106.8" r="2.6" fill={outfit.trim} stroke={OUTLINE} strokeWidth={1.5} />
            <circle cx="60" cy="114" r="1.9" fill={outfit.trim} stroke={OUTLINE} strokeWidth={1.2} />
            <circle cx="60" cy="119" r="1.9" fill={outfit.trim} stroke={OUTLINE} strokeWidth={1.2} />
          </g>
        );
      }
      return (
        <g>
          <path d="M44 92 L66 118 M76 92 L54 118" fill="none" stroke={OUTLINE} strokeWidth={8.4} strokeLinecap="round" />
          <path d="M44 92 L66 118 M76 92 L54 118" fill="none" stroke={outfit.accent} strokeWidth={5} strokeLinecap="round" />
          <path d="M26 115 H94 L98 120 H22 Z" fill={outfit.trim} stroke={OUTLINE} strokeWidth={1.9} strokeLinejoin="round" />
        </g>
      );
    };
    return (
      <g>
        <path d="M14 120 C17 103 35 94 52 92 L60 101 L68 92 C85 94 103 103 106 120 Z" fill={`url(#${outfitId})`} stroke={OUTLINE} strokeWidth={2.6} strokeLinejoin="round" />
        {details()}
      </g>
    );
  };

  const accessoryNode = () => {
    if (accessory === 1) {
      return <polygon points={starPoints(84, 39, 8.2, 3.6, 5, -Math.PI / 2 + 0.25)} fill="#ffda38" stroke="#7a4b00" strokeWidth={1.8} strokeLinejoin="round" />;
    }
    if (accessory === 2) {
      return (
        <g>
          <path d="M27 56 C27 16 93 16 93 56" fill="none" stroke={OUTLINE} strokeWidth={8.5} strokeLinecap="round" />
          <path d="M27 56 C27 16 93 16 93 56" fill="none" stroke="#ffda38" strokeWidth={4.2} strokeLinecap="round" />
          <rect x="17" y="46" width="15" height="25" rx="7" fill="#2a2d52" stroke={OUTLINE} strokeWidth={2.2} />
          <rect x="88" y="46" width="15" height="25" rx="7" fill="#2a2d52" stroke={OUTLINE} strokeWidth={2.2} />
          <circle cx="24.5" cy="58.5" r="3" fill={eye.iris} />
          <circle cx="95.5" cy="58.5" r="3" fill={eye.iris} />
        </g>
      );
    }
    if (accessory === 3) {
      return (
        <g>
          <path d="M31 31 L24 7 L47 20 Z" fill="#2a2d52" stroke={OUTLINE} strokeWidth={2.3} strokeLinejoin="round" />
          <path d="M89 31 L96 7 L73 20 Z" fill="#2a2d52" stroke={OUTLINE} strokeWidth={2.3} strokeLinejoin="round" />
          <path d="M32.5 25 L28.5 13 L40 19.5 Z" fill={eye.iris} />
          <path d="M87.5 25 L91.5 13 L80 19.5 Z" fill={eye.iris} />
          <path d="M28 55 C28 19 92 19 92 55" fill="none" stroke={OUTLINE} strokeWidth={6.8} strokeLinecap="round" />
          <path d="M28 55 C28 19 92 19 92 55" fill="none" stroke="#2a2d52" strokeWidth={3.4} strokeLinecap="round" />
          <rect x="18" y="47" width="13" height="23" rx="6.5" fill="#2a2d52" stroke={OUTLINE} strokeWidth={2.1} />
          <rect x="89" y="47" width="13" height="23" rx="6.5" fill="#2a2d52" stroke={OUTLINE} strokeWidth={2.1} />
          <circle cx="24.5" cy="58.5" r="2.6" fill="#39e6ff" />
          <circle cx="95.5" cy="58.5" r="2.6" fill="#39e6ff" />
        </g>
      );
    }
    if (accessory === 4) {
      return (
        <g>
          <rect x="34" y="50.5" width="52" height="17" rx="8.5" fill="#39d9ff" fillOpacity={0.28} stroke="#8df2ff" strokeWidth={2.4} />
          <path d="M42 55 L51 55" fill="none" stroke="#ffffff" strokeWidth={2.4} strokeLinecap="round" opacity={0.75} />
          <path d="M85 60 L89 60" fill="none" stroke="#8df2ff" strokeWidth={2.4} strokeLinecap="round" />
        </g>
      );
    }
    if (accessory === 5) {
      return (
        <g>
          <path d="M41 24 L37 7 L50 15 L60 3 L70 15 L83 7 L79 24 Z" fill="#ffda38" stroke="#7a4b00" strokeWidth={2.3} strokeLinejoin="round" />
          <circle cx="60" cy="19.5" r="2.6" fill="#ff4d6d" stroke="#7a4b00" strokeWidth={1.2} />
          <circle cx="47" cy="20.5" r="1.9" fill="#39d9ff" />
          <circle cx="73" cy="20.5" r="1.9" fill="#39e08a" />
        </g>
      );
    }
    return null;
  };

  const poseNode = () => {
    if (raisedArm) {
      return (
        <g>
          <path d="M89 108 C101 103 107 88 107 74" fill="none" stroke={OUTLINE} strokeWidth={15.5} strokeLinecap="round" />
          <path d="M89 108 C101 103 107 88 107 74" fill="none" stroke={outfit.base} strokeWidth={10.8} strokeLinecap="round" />
          <path d="M100.5 88 L113.5 84" fill="none" stroke={outfit.trim} strokeWidth={4.2} strokeLinecap="round" />
          <circle cx="107" cy="69" r="5.8" fill={skin.base} stroke={OUTLINE} strokeWidth={2.2} />
          <polygon points={starPoints(109, 48, 11.5, 5)} fill="#ffda38" stroke="#7a4b00" strokeWidth={2.2} strokeLinejoin="round" />
          <circle cx="107" cy="46.5" r="1.9" fill="#ffffff" opacity={0.85} />
          <path d={sparkPath(96, 35, 5)} fill="#fff3ad" />
          <path d={sparkPath(117, 31, 4)} fill="#fff3ad" />
          <path d={sparkPath(88, 50, 3.4)} fill="#ffda38" />
        </g>
      );
    }
    if (pose === 'cheer') {
      return (
        <g>
          <path d={sparkPath(21, 32, 6)} fill="#ffe27a" />
          <path d={sparkPath(101, 27, 5)} fill="#ffe27a" />
          <path d={sparkPath(108, 45, 3.4)} fill="#fff3ad" />
          <path d={sparkPath(17, 48, 3.2)} fill="#fff3ad" />
        </g>
      );
    }
    if (pose === 'happy') {
      return <path d={sparkPath(100, 34, 5)} fill="#ffe27a" />;
    }
    if (sad) {
      return (
        <g>
          <path d="M89 35 C94.5 42 95.5 47 89 49.5 C82.5 47 83.5 42 89 35 Z" fill="#8fe3ff" stroke="#2b7fb8" strokeWidth={1.7} strokeLinejoin="round" />
          <path d={sparkPath(24, 44, 3)} fill="#9fb4e8" opacity={0.8} />
        </g>
      );
    }
    return null;
  };

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className ? `jsq-av ${className}` : 'jsq-av'}
      style={{ display: 'block', flex: 'none', overflow: 'visible', ...style }}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : (label ?? 'Avatar')}
      aria-hidden={decorative ? true : undefined}
      data-avatar={avatarKey(spec)}
      data-pose={pose}
    >
      <defs>
        <linearGradient id={hairId} x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0" stopColor={hairColor.base} />
          <stop offset="1" stopColor={hairColor.dark} />
        </linearGradient>
        <linearGradient id={outfitId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={outfit.base} />
          <stop offset="1" stopColor={outfit.dark} />
        </linearGradient>
      </defs>

      {/* Back hair layer */}
      {hairIdx === 1 ? <path d="M27 62 C22 32 40 14 60 14 C80 14 98 32 93 62 C94 74 90 84 84 89 L36 89 C30 84 26 74 27 62 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.5} strokeLinejoin="round" /> : null}
      {hairIdx === 2 ? (
        <g>
          <circle cx="28" cy="33" r="10.5" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.5} />
          <circle cx="92" cy="33" r="10.5" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.5} />
          <path d="M31 42 C14 48 10 72 20 93 C24 100 35 97 34 85 C28 72 28 58 39 47 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M89 42 C106 48 110 72 100 93 C96 100 85 97 86 85 C92 72 92 58 81 47 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.5} strokeLinejoin="round" />
        </g>
      ) : null}
      {hairIdx === 4 ? <path d="M25 120 L27 58 C22 30 40 14 60 14 C80 14 98 30 93 58 L95 120 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.5} strokeLinejoin="round" /> : null}
      {hairIdx === 0 || hairIdx === 3 ? <path d="M32 56 C30 32 44 18 60 18 C76 18 90 32 88 56 L84 64 H36 Z" fill={`url(#${hairId})`} stroke={hairColor.dark} strokeWidth={2.4} strokeLinejoin="round" /> : null}

      {/* Ears + neck */}
      <ellipse cx="34.5" cy="59" rx="4.3" ry="6.2" fill={skin.base} stroke={OUTLINE} strokeWidth={2} />
      <ellipse cx="85.5" cy="59" rx="4.3" ry="6.2" fill={skin.base} stroke={OUTLINE} strokeWidth={2} />
      <path d="M51 80 H69 V94 H51 Z" fill={skin.shade} stroke={OUTLINE} strokeWidth={2.1} />

      {/* Outfit */}
      {outfitNode()}

      {/* Face */}
      <path d="M34 52 C34 33 45 24 60 24 C75 24 86 33 86 52 C86 67 75 83 60 85 C45 83 34 67 34 52 Z" fill={skin.base} stroke={OUTLINE} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M36.5 67 C42 79 52 84 60 85 C68 84 78 79 83.5 67 C79 78 70 85.5 60 85.5 C50 85.5 41 78 36.5 67 Z" fill={skin.shade} opacity={0.4} />

      {/* Front hair sits under the eyes so lashes stay crisp */}
      {hairFront()}

      <path d="M38 45 Q39 38 44 35" stroke="#fff" strokeOpacity=".25" strokeWidth="2.3" fill="none" strokeLinecap="round"/>
      {pose==='victory'&&<path d="M40 64l-2 5m6-5-2 5m35-5-2 5m6-5-2 5" stroke="#fb6089" strokeWidth="1.4" opacity=".74" strokeLinecap="round"/>}
      {/* Blush */}
      <ellipse cx="42.5" cy="69.5" rx="5.4" ry="2.9" fill={skin.blush} opacity={0.5} />
      <ellipse cx="77.5" cy="69.5" rx="5.4" ry="2.9" fill={skin.blush} opacity={0.5} />

      {/* Eyebrows */}
      {sad ? (
        <g fill="none" stroke={hairColor.dark} strokeWidth={2.2} strokeLinecap="round">
          <path d="M42.5 48.6 Q48 46.2 54.2 45.4" />
          <path d="M65.8 45.4 Q72 46.2 77.5 48.6" />
        </g>
      ) : (
        <g fill="none" stroke={hairColor.dark} strokeWidth={2.3} strokeLinecap="round">
          <path d="M42.5 46.6 Q48.5 45.2 54.6 48.2" />
          <path d="M65.4 48.2 Q71.5 45.2 77.5 46.6" />
        </g>
      )}

      <g className="duel-eyes">
      {/* Eyes */}
      {eyeNode(49, -1)}
      {eyeNode(71, 1)}

      </g>
      {/* Nose */}
      <path d="M60 64.5 Q61.8 66.6 59.6 68" fill="none" stroke={skin.shade} strokeWidth={1.9} strokeLinecap="round" />

      {/* Mouth */}
      {grin ? (
        <g>
          <path d="M51.5 71 Q60 73.4 68.5 71 Q65.5 81 60 81 Q54.5 81 51.5 71 Z" fill="#6b1535" stroke={OUTLINE} strokeWidth={2} strokeLinejoin="round" />
          <path d="M53.6 72 Q60 73.7 66.4 72 L65.2 74.7 Q60 75.9 54.8 74.7 Z" fill="#ffffff" />
          <path d="M55 78 Q60 75.4 65 78 Q62.5 80.8 60 80.8 Q57.5 80.8 55 78 Z" fill="#ff7a9c" />
        </g>
      ) : pose === 'happy' ? (
        <path d="M53.5 72 Q60 74 66.5 72 Q64.5 78.6 60 78.6 Q55.5 78.6 53.5 72 Z" fill="#6b1535" stroke={OUTLINE} strokeWidth={2} strokeLinejoin="round" />
      ) : sad ? (
        <path d="M55 76 Q60 72.4 65 76" fill="none" stroke={OUTLINE} strokeWidth={2.4} strokeLinecap="round" />
      ) : (
        <path d="M54 73 Q60 77.4 66 73" fill="none" stroke={OUTLINE} strokeWidth={2.4} strokeLinecap="round" />
      )}

      {/* Accessories */}
      {accessoryNode()}

      {/* Pose overlays */}
      {poseNode()}
    </svg>
  );
}
