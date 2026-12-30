export const colors = {
  bg: '#060A14',
  bgDeep: '#03060D',
  surface: '#0E1628',
  surfaceRaised: '#15213A',
  surfaceSoft: '#111C31',
  surfaceGlass: '#101A2E',
  surfaceWarm: '#2B170C',
  surfaceCool: '#0C2440',
  surfacePink: '#2A1126',
  surfaceViolet: '#1B1640',
  text: '#F7F8FC',
  textMuted: '#9AA9C5',
  textDim: '#697A98',
  textOnBrand: '#160D05',
  orange: '#FF6B1A',
  orangeHot: '#FF8C42',
  orangePressed: '#D9550F',
  orangeDeep: '#8E3307',
  blue: '#38BDF8',
  cyan: '#22D3EE',
  violet: '#8B6CFF',
  violetDeep: '#4A35B8',
  pink: '#FF4D9A',
  pinkDeep: '#A11C5B',
  gold: '#FFD166',
  goldDeep: '#9C6A08',
  good: '#3CE08A',
  goodDeep: '#116B3E',
  bad: '#FF5D73',
  badDeep: '#8C1D32',
  warning: '#FFB547',
  line: '#22314B',
  lineStrong: '#34496B',
  overlay: 'rgba(2, 5, 12, 0.78)',
  paper: '#FFF6E9',
  paperInk: '#1A120C',
  // Compatibility aliases retained while older screens migrate.
  card: '#0E1628',
  card2: '#15213A',
  ink: '#F7F8FC',
  muted: '#9AA9C5',
} as const;

export const gradients = {
  brand: ['#FF8C42', '#FF4D6D'] as const,
  sunrise: ['#FFB347', '#FF6B1A', '#FF3D7F'] as const,
  hero: ['#12213D', '#1B1640', '#2B1128'] as const,
  night: ['#0E1628', '#0A1020'] as const,
  cyan: ['#22D3EE', '#2563EB'] as const,
  violet: ['#8B6CFF', '#FF4D9A'] as const,
  gold: ['#FFE08A', '#FFB020'] as const,
  mint: ['#5CF2A5', '#16A36A'] as const,
  danger: ['#FF7A8A', '#E6294A'] as const,
} as const;

export const spacing = {
  xxs: 4, xs: 8, sm: 12, md: 16, lg: 24, xl: 32, xxl: 40,
  small: 8, medium: 16, large: 24,
} as const;

export const radii = {
  xs: 8, sm: 12, md: 18, lg: 24, xl: 30, pill: 999,
  small: 12, medium: 18, large: 24,
} as const;

export const type = {
  micro: 10, label: 12, caption: 13, body: 16, subheading: 18, heading: 22,
  title: 30, display: 44, hero: 56, score: 68,
} as const;

export const motion = {
  instant: 90, press: 140, feedback: 220, reveal: 320, quick: 140, enter: 320, slow: 520,
  easing: { out: [0.16, 1, 0.3, 1] as const, spring: [0.34, 1.56, 0.64, 1] as const },
} as const;

export const opacity = { disabled: 0.42, muted: 0.68, pressed: 0.92, ghost: 0.08 } as const;

export const elevation = {
  floating: {
    shadowColor: '#000', shadowOpacity: 0.28, shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 }, elevation: 8,
  },
  card: {
    shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 }, elevation: 5,
  },
  glowOrange: {
    shadowColor: '#FF6B1A', shadowOpacity: 0.45, shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 }, elevation: 9,
  },
  glowCyan: {
    shadowColor: '#22D3EE', shadowOpacity: 0.4, shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 }, elevation: 8,
  },
} as const;
