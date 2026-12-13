/**
 * Geometry of the Chaupal emblem (docs/redesign/assets/logo/emblem.js): an original crest of a
 * village chaupal pavilion dome (chhatri) with a kalash finial, a cornice set with the four seat
 * colours, sun rays, the चौपाल wordmark in gold with a maroon edge, and a maroon ribbon. Units are
 * the emblem's 300 × 186 view box.
 */

export const EMBLEM_WIDTH = 300;
export const EMBLEM_HEIGHT = 186;
/** Extra room above the view box when the sun rays are drawn (they reach 28 units higher). */
export const RAYS_TOP = 28;

/**
 * चौपाल in Poppins ExtraBold 66, shaped with HarfBuzz (CanvasKit) and turned into outlines once,
 * so the wordmark looks the same on every phone and needs no font loading. Centred on x = 150 with
 * its baseline at y = 146. To make it again, see scripts/wordmark/README.md.
 */
export const WORDMARK_PATH =
  'M101.56 107.06L95.82 107.06L95.82 146L83.87 146L83.87 136.36Q82.02 138.61 79.15 139.76Q76.28 140.92 72.72 140.92Q68.95 140.92 65.92 139.43Q62.88 137.95 61.13 135.18Q59.38 132.4 59.38 128.58Q59.38 124.55 61.96 121.78L53.91 121.78L53.91 112.47L78.46 112.47L78.46 121.78L75.55 121.78Q73.44 121.78 71.99 123.03Q70.54 124.29 70.54 126.4Q70.54 128.64 72.19 129.86Q73.84 131.08 76.41 131.08Q80.04 131.02 81.96 128.41Q83.87 125.8 83.87 121.38L83.87 107.06L49.62 107.06L49.62 97.16L101.56 97.16L101.56 107.06ZM123.14 97.16L123.14 107.06L117.4 107.06L117.4 146L105.52 146L105.52 107.06L99.71 107.06L99.71 97.16L106.38 97.16L104.79 96.24Q101.95 94.59 100.73 94.06Q99.51 93.53 98.16 93.4Q96.81 93.27 93.24 93.27L89.48 93.27L89.48 85.87L92.98 85.87Q96.48 85.87 98.09 86.01Q99.71 86.14 101.23 86.8Q102.75 87.46 104.79 89.04Q102.75 85.74 101 84.26Q99.25 82.77 97.7 82.41Q96.15 82.05 93.51 82.05L89.48 82.05L89.48 74.65L93.18 74.65Q98.98 74.65 101.89 75.88Q104.79 77.1 107.86 81.52Q110.93 85.94 116.74 97.16L123.14 97.16ZM168.28 107.06L162.54 107.06L162.54 146L150.66 146L150.66 132.87Q147.3 136.23 141.29 136.23Q136.47 136.23 133.11 133.99Q129.74 131.74 128.02 127.85Q126.31 123.96 126.31 119.01L126.31 107.06L121.29 107.06L121.29 97.16L168.28 97.16L168.28 107.06ZM150.66 107.06L138.25 107.06L138.25 119.01Q138.25 122.24 139.77 124.25Q141.29 126.27 144.39 126.27Q147.43 126.27 149.04 124.29Q150.66 122.31 150.66 119.34L150.66 107.06ZM172.24 146L172.24 107.06L166.44 107.06L166.44 97.16L189.87 97.16L189.87 107.06L184.12 107.06L184.12 146L172.24 146ZM238.71 107.06L238.71 113.59Q242.2 115.51 244.28 119.1Q246.36 122.7 246.36 127.92Q246.36 132.87 244.32 136.69Q242.27 140.52 238.31 142.7Q234.35 144.88 228.81 144.88L226.5 144.75L226.5 134.45L228.28 134.58Q230.92 134.58 232.57 132.87Q234.22 131.15 234.22 128.11Q234.22 125.47 232.9 123.89Q231.58 122.31 229.2 122.31Q226.56 122.31 225.34 124.15Q224.12 126 224.12 128.71L224.12 130.49L214.29 130.49L214.29 128.71Q214.29 125.94 213.1 124.12Q211.91 122.31 209.27 122.31Q206.83 122.31 205.51 123.86Q204.19 125.41 204.19 128.11Q204.19 131.15 205.84 132.87Q207.49 134.58 210.13 134.58L211.91 134.45L211.91 144.75L209.6 144.88Q204.06 144.88 200.1 142.7Q196.14 140.52 194.09 136.69Q192.04 132.87 192.04 127.92Q192.04 122.57 194.19 118.94Q196.33 115.31 199.86 113.56Q203.4 111.81 207.49 111.81Q215.67 111.81 219.1 118.68L219.3 118.68Q221.68 113.66 227.02 112.27L227.02 107.06L188.02 107.06L188.02 97.16L250.39 97.16L250.39 107.06L238.71 107.06Z';

/** Vertical extent of the wordmark, for its top-to-bottom gold gradient. */
export const WORDMARK_TOP = 75;
export const WORDMARK_BOTTOM = 146;

export const DOME_PATH = 'M116 60C116 40 133 33 141 22h18c8 11 25 18 25 38z';
export const FINIAL_PATH = 'M143 20c0-5 3-7.5 7-7.5s7 2.5 7 7.5z';
export const RIBS_PATH = 'M131 58c1-12 6-22 12-30M169 58c-1-12-6-22-12-30M150 22v36';
export const UNDERSIDE_PATH = 'M112 72h76l-6 9h-64z';
export const RIBBON_PATH = 'M80 156h140v24H80z';
export const RIBBON_TAILS_PATH = 'M72 160h-14l7 9-7 9h22zM228 160h14l-7 9 7 9h-22z';
/** Where the ribbon's words sit (the words themselves come from the locale files). */
export const RIBBON_TEXT = { x: 80, y: 156, width: 140, height: 24, fontSize: 13.5 } as const;

/** The four seat-coloured gems on the cornice, left to right. */
export const GEMS: readonly { x: number; color: string }[] = [
  { x: 122, color: '#D32F2F' },
  { x: 140, color: '#2E7D32' },
  { x: 160, color: '#F2A900' },
  { x: 178, color: '#1E5BB8' },
];

export interface Ray {
  readonly path: string;
  readonly opacity: number;
  readonly width: number;
}

/** Thirteen sun rays fanning out above the dome, alternately strong and faint. */
export function sunRays(): Ray[] {
  return Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI + ((i + 0.5) * Math.PI) / 13;
    const point = (r: number) =>
      `${(150 + r * Math.cos(a)).toFixed(1)} ${(64 + r * Math.sin(a)).toFixed(1)}`;
    return {
      path: `M${point(44)}L${point(92)}`,
      opacity: i % 2 ? 0.35 : 0.7,
      width: i % 2 ? 3 : 5,
    };
  });
}
