// The Ark mark, copied point for point from the master drawing of the app icon (1024 × 1024, one shape in one colour).
// Units here: the bar is 1 wide, the whole mark 4 wide, y pointing down as in SVG.
export type Point = readonly [number, number];

const LEFT = 156, TOP = 243, BAR = 178;
const pts = (master: Point[]): readonly Point[] => master.map(([x, y]) => [(x - LEFT) / BAR, (y - TOP) / BAR] as Point);

/** The mark's outer edge and its window: what every flat drawing of it uses. */
export const OUTLINE = pts([[330, 243], [720, 243], [868, 391], [868, 604], [694, 604], [694, 781], [304, 781], [156, 633], [156, 420], [330, 420]]);
export const WINDOW = pts([[340, 428], [684, 428], [684, 596], [340, 596]]);

/** The same mark as two slabs that lock around the window, for 3D: the top and right bars, and those turned 180°. */
export const UPPER = pts([[330, 243], [720, 243], [868, 391], [868, 604], [684, 604], [684, 428], [330, 428]]);
export const LOWER: readonly Point[] = pts([[694, 781], [304, 781], [156, 633], [156, 420], [340, 420], [340, 596], [694, 596]]);

export const WIDTH = (868 - LEFT) / BAR;
export const HEIGHT = (781 - TOP) / BAR;

const toPath = (pts: readonly Point[], s = 1) =>
  'M' + pts.map(([x, y]) => `${+(x * s).toFixed(3)} ${+(y * s).toFixed(3)}`).join('L') + 'Z';

/** The mark as one SVG path. The window is cut out with fill-rule="evenodd". */
export const MARK = toPath(OUTLINE) + toPath(WINDOW);

/** The mark as a CSS clip, in shares of the box it is put on: for a picture that is seen through the logo. */
export const windowClip = `polygon(evenodd,${[...OUTLINE, OUTLINE[0], ...WINDOW, WINDOW[0]].map(([x, y]) => `${+((x / WIDTH) * 100).toFixed(3)}% ${+((y / HEIGHT) * 100).toFixed(3)}%`).join()})`;

/** Even-odd point-in-polygon test, used to rasterise the mark into text. */
export function inside(pts: readonly Point[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/**
 * The mark drawn in characters. `glyphs` fills the shape in reading order,
 * so the mark is literally written in the word it stands for.
 */
export function asciiMark(cols: number, glyphs: string, aspect = 0.5): string {
  const rows = Math.round(cols * (HEIGHT / WIDTH) * aspect);
  const chars = [...glyphs];
  let n = 0;
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      const x = ((c + 0.5) / cols) * WIDTH;
      const y = ((r + 0.5) / rows) * HEIGHT;
      line += inside(OUTLINE, x, y) && !inside(WINDOW, x, y) ? chars[n++ % chars.length] : ' ';
    }
    lines.push(line.replace(/\s+$/, ''));
  }
  return lines.join('\n');
}
