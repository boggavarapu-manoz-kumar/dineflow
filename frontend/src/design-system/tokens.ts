export const colors = {
  ivory: '#FAF7F2',
  cream: '#F3ECE1',
  surface: '#FFFFFF',
  charcoal: '#1A1816',
  nearBlack: '#100F0E',
  inkPrimary: '#100F0E',
  inkSecondary: '#56514B',
  inkMuted: '#766F66',
  inkOnDark: '#FAF7F2',
  inkOnDarkMuted: '#B8B0A4',
  accent: '#D94E28',
  accentHover: '#BD3E1C',
  accentSoft: '#FCECE6',
  accentBorder: '#F2C4B4',
  borderSubtle: '#EAE2D6',
  borderStrong: '#D6CBB9',
} as const;

export const motionTokens = {
  duration: {
    fast: 0.16,
    base: 0.32,
    slow: 0.54,
  },
  ease: {
    editorial: [0.22, 1, 0.36, 1] as [number, number, number, number],
    standard: [0.2, 0, 0, 1] as [number, number, number, number],
  },
} as const;

export const layoutWidths = {
  narrow: '48rem',
  default: '75rem',
  wide: '85rem',
} as const;

export const breakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1440,
} as const;
