/**
 * Design tokens. A warm, festive "village fair" palette (maroon, marigold, indigo, leaf green on
 * parchment), high contrast for outdoor sunlight on 5-inch screens (BRD Art and audio). Every touch
 * target is at least 48 dp (NFR-Accessibility). Poppins covers Devanagari and Latin (OFL licence,
 * android/app/src/main/assets/fonts).
 */
export const colors = {
  background: '#FFF4DE',
  backgroundDeep: '#FBE6BF',
  surface: '#FFFDF8',
  ink: '#2B1D14',
  inkMuted: '#6B5444',
  inkOnDark: '#FFFFFF',
  primary: '#B3261E',
  primaryDark: '#7A1712',
  secondary: '#2E3A87',
  secondaryDark: '#1C2456',
  marigold: '#F4A300',
  marigoldDark: '#B87500',
  leaf: '#2F7D32',
  leafDark: '#1D5220',
  border: '#2B1D14',
  boardCell: '#FFFDF7',
  boardFrame: '#8B4A1C',
  seat: {
    red: '#D32F2F',
    green: '#2E7D32',
    yellow: '#F2A900',
    blue: '#1E5BB8',
  },
  seatDark: {
    red: '#8E1B1B',
    green: '#1B4F1E',
    yellow: '#9A6B00',
    blue: '#123A75',
  },
  highlight: '#FFE14D',
  danger: '#C62828',
} as const;

export const fonts = {
  medium: 'Poppins-Medium',
  semibold: 'Poppins-SemiBold',
  bold: 'Poppins-Bold',
  extrabold: 'Poppins-ExtraBold',
} as const;

export const spacing = { xs: 4, s: 8, m: 16, l: 24, xl: 32 } as const;

export const radii = { s: 10, m: 16, l: 22, round: 999 } as const;

export const sizes = {
  minTouch: 48,
  bigButtonHeight: 76,
  dice: 92,
  buttonDepth: 6,
} as const;

/** Text styles. Custom fonts carry their own weight, so no fontWeight is set (Android). */
export const typography = {
  display: { fontFamily: fonts.extrabold, fontSize: 44, lineHeight: 60 },
  title: { fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 44 },
  heading: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 32 },
  body: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 26 },
  caption: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  button: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 28 },
} as const;

/** A darker shade for 3D button edges and shadows. */
export const shade = {
  primary: colors.primaryDark,
  secondary: colors.secondaryDark,
  marigold: colors.marigoldDark,
  leaf: colors.leafDark,
} as const;

/** Board and table looks the player can pick in Settings (all free; no paid cosmetics here). */
export interface BoardLook {
  readonly frame: string;
  readonly frameEdge: string;
  readonly cell: string;
  readonly table: string;
  readonly star: string;
}

export const BOARD_LOOKS = {
  classic: {
    frame: colors.boardFrame,
    frameEdge: colors.border,
    cell: colors.boardCell,
    table: colors.background,
    star: colors.marigold,
  },
  royal: {
    frame: '#26307A',
    frameEdge: '#F4A300',
    cell: '#FFFDF8',
    table: '#E9EBFA',
    star: '#F4A300',
  },
  festive: {
    frame: '#9C1D3A',
    frameEdge: '#F4A300',
    cell: '#FFF8E8',
    table: '#FFE7BF',
    star: '#E8590C',
  },
} as const satisfies Record<string, BoardLook>;

/** Accent colours of the home-screen mode tiles. */
export const tileColors = {
  online: { face: '#1E5BB8', edge: '#123A75' },
  friends: { face: '#2F7D32', edge: '#1D5220' },
  computer: { face: '#B3261E', edge: '#7A1712' },
  local: { face: '#7B3FA0', edge: '#4E2368' },
  team: { face: '#E8590C', edge: '#9C3A06' },
  snakes: { face: '#0E8A7E', edge: '#085A52' },
} as const;
