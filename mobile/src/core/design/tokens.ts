/**
 * Design tokens. High contrast for outdoor sunlight on 5-inch screens (BRD Art and audio);
 * every touch target is at least 48 dp (NFR-Accessibility).
 */
export const colors = {
  background: '#FFF6E5',
  surface: '#FFFFFF',
  ink: '#2B2118',
  inkMuted: '#5C4A3A',
  primary: '#B23A1E',
  primaryInk: '#FFFFFF',
  secondary: '#1F5C99',
  secondaryInk: '#FFFFFF',
  border: '#2B2118',
  boardCell: '#FFFDF7',
  seat: {
    red: '#D32F2F',
    green: '#2E7D32',
    yellow: '#F9A825',
    blue: '#1565C0',
  },
  highlight: '#FFEB3B',
} as const;

export const spacing = { xs: 4, s: 8, m: 16, l: 24, xl: 32 } as const;

export const sizes = {
  minTouch: 48,
  bigButtonHeight: 72,
  dice: 88,
} as const;

export const typography = {
  title: { fontSize: 32, fontWeight: '800' as const },
  heading: { fontSize: 22, fontWeight: '700' as const },
  body: { fontSize: 18, fontWeight: '500' as const },
  button: { fontSize: 20, fontWeight: '700' as const },
} as const;
