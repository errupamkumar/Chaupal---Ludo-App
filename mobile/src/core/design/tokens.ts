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
  /** Light and deep ends of each seat's gradient (standing pawns, mini boards). */
  seatLight: {
    red: '#FF8A7A',
    green: '#7BD17F',
    yellow: '#FFDC70',
    blue: '#7DB0F5',
  },
  seatDeep: {
    red: '#8E1C1C',
    green: '#174D1A',
    yellow: '#A87400',
    blue: '#0F3A7A',
  },
  highlight: '#FFE14D',
  danger: '#C62828',
  /** The 3D edge under a white dice. */
  diceEdge: '#D9C7A5',
  /** "Coming soon" tiles: parchment face, pale edge, muted ink (one look for every locked item). */
  soon: { face: '#FBE6BF', edge: '#D9C7A5', ink: '#6B5444' },
  /** Evening sky of the Home hero, the welcome and the game tables (top to horizon). */
  sky: {
    top: '#1E2560',
    middle: '#3B2366',
    low: '#8E2A44',
    horizon: '#D9622B',
    /** Bottom of the game table, where the sky has not reached the sunset yet. */
    table: '#4A2350',
  },
  /**
   * "Glass-lite" on the dark sky: a semi-transparent white fill, a light edge and a thin inner
   * highlight. Never a live blur (too heavy for 2 GB phones).
   */
  glass: {
    fillTop: 'rgba(255,255,255,0.18)',
    fillBottom: 'rgba(255,255,255,0.06)',
    edge: 'rgba(255,255,255,0.35)',
    shine: 'rgba(255,255,255,0.45)',
    activeFill: 'rgba(255,225,77,0.25)',
  },
} as const;

export const fonts = {
  medium: 'Poppins-Medium',
  semibold: 'Poppins-SemiBold',
  bold: 'Poppins-Bold',
  extrabold: 'Poppins-ExtraBold',
} as const;

export const spacing = { xs: 4, s: 8, m: 16, l: 24, xl: 32 } as const;

/** Corners: 16 for cards and rows, 20 for buttons, 22 for big panels; pills are fully round. */
export const radii = { s: 10, m: 16, button: 20, l: 22, round: 999 } as const;

export const sizes = {
  minTouch: 48,
  /** Main buttons are 56–76 dp tall. */
  buttonHeight: 56,
  bigButtonHeight: 76,
  dice: 92,
  /** The player's own dice in a table dock, and everyone else's. */
  diceMine: 76,
  diceOther: 58,
  /** The darker edge under every 3D button, and how far the face sinks when pressed. */
  buttonDepth: 6,
  pressDepth: 5,
  /** Ink outline of buttons, cards and tiles. */
  outline: 2.5,
} as const;

/** Text styles. Custom fonts carry their own weight, so no fontWeight is set (Android). */
export const typography = {
  display: { fontFamily: fonts.extrabold, fontSize: 44, lineHeight: 60 },
  title: { fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 44 },
  heading: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 32 },
  body: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 26 },
  caption: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  button: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 28 },
  /** The चौपाल wordmark when it is set as text. */
  wordmark: { fontFamily: fonts.extrabold, fontSize: 48, lineHeight: 64 },
  /** The welcome greeting ("नमस्ते, रमेश!"). */
  greeting: { fontFamily: fonts.extrabold, fontSize: 40, lineHeight: 56 },
  /** Tile titles and setting rows. */
  label: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 22 },
  /** The short line under a tile title (12 SemiBold, full opacity). */
  small: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16 },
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

/**
 * Accent colours of the online home tiles. The four offline tiles take the four seat colours, so
 * together they look like the homes of a Ludo board.
 */
export const tileColors = {
  online: { face: '#7B3FA0', edge: '#4E2368' },
  friends: { face: '#0E8A7E', edge: '#085A52' },
} as const;
