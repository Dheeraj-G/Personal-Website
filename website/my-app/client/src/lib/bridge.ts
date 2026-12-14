// Pixel-art arched footbridge over a dark lake, drawn on the same 6px cell grid
// as the blossom scene. The crown of the bridge peeks up into the bottom of the
// hero; beneath it, moonlight ripples drift down the water and fade out.
// Returns a cleanup function that stops the animation and removes listeners.

type RGB = [number, number, number];
type Cell = { color: RGB; glyph?: string };
type BridgeCell = { c: number; r: number; y: number; color: RGB };

const CELL = 6;
const GAP = 1;

const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const noise = (x: number, y: number) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return (hash(ix, iy) * (1 - sx) + hash(ix + 1, iy) * sx) * (1 - sy) +
    (hash(ix, iy + 1) * (1 - sx) + hash(ix + 1, iy + 1) * sx) * sy;
};

// Night-time take on the painted bridge: muted sage greens, lit from the moon (upper right).
const BLACK: RGB = [0, 0, 0];
const RAIL_L: RGB = [138, 178, 150];
const RAIL: RGB = [92, 132, 110];
const RAIL_D: RGB = [50, 80, 66];
const DECK_L: RGB = [112, 152, 128];
const DECK: RGB = [74, 110, 92];
const DECK_D: RGB = [34, 54, 46];
const LEAF: RGB = [86, 120, 78];
const MOONLIT: RGB = [236, 228, 204];
const WATER: RGB = [70, 108, 100];
// Foliage on the left bank, after the painting's willows and reeds, in moonlight.
const LEAF_D: RGB = [20, 38, 22];
const LEAF_M: RGB = [44, 76, 38];
const LEAF_G: RGB = [76, 112, 52];
const LEAF_L: RGB = [146, 172, 92];
const LEAF_Y: RGB = [176, 184, 100];
const REED_L: RGB = [160, 182, 108];
const BARK_DD: RGB = [28, 18, 13];
const BARK: RGB = [52, 34, 24];
const BARK_L: RGB = [110, 80, 58];
const BARK_H: RGB = [160, 126, 94];
const BLOSSOM_H: RGB = [246, 246, 242];
const BLOSSOM: RGB = [218, 218, 214];
const BLOSSOM_D: RGB = [112, 116, 116];
// Neutral grey center and stamens (no yellow).
const BLOSSOM_C: RGB = [176, 178, 176];
const STAMEN_D: RGB = [92, 94, 94];

// Water lilies: pads lit by the moon, a few with small pale pink-white flowers.
const PAD_D: RGB = [24, 48, 32];
const PAD: RGB = [44, 82, 52];
const PAD_L: RGB = [96, 134, 86];
// Flower palettes (highlight, body, base blush, shadow), echoing the painting's
// mix of white, pink and pale yellow lilies.
type LilyPalette = { H: RGB; L: RGB; P: RGB; D: RGB };
export const LILY_PALETTES: LilyPalette[] = [
  { H: [252, 248, 246], L: [238, 230, 232], P: [214, 186, 198], D: [140, 128, 136] }, // white
  { H: [252, 240, 244], L: [240, 212, 224], P: [222, 140, 172], D: [150, 98, 122] },  // blush pink
  { H: [250, 224, 234], L: [232, 170, 196], P: [200, 98, 140], D: [128, 64, 96] },    // deep pink
  { H: [252, 248, 226], L: [240, 230, 186], P: [214, 196, 132], D: [142, 128, 84] },  // pale yellow
  { H: [248, 236, 246], L: [226, 208, 232], P: [184, 150, 196], D: [118, 96, 130] },  // lilac
];
const RIPPLE: RGB = [170, 186, 176];
const CATTAIL: RGB = [104, 66, 40];
const CATTAIL_L: RGB = [150, 104, 64];
const CATTAIL_D: RGB = [62, 38, 24];
const CATTAIL_SPIKE: RGB = [170, 150, 104];
const SOFT_GLYPHS = ':=+*';
// The heron (a grey heron in moonlight): blue-grey back and wings, a white head and
// neck streaked black down the front, a black stripe running back from the eye into
// a long crest, black shoulder patches, pale breast plumes, a yellow dagger bill and
// long yellowish legs.
const HERON_BACK_L: RGB = [178, 190, 204];
const HERON_BACK: RGB = [132, 144, 160];
const HERON_BACK_D: RGB = [86, 96, 112];
const HERON_FLIGHT: RGB = [76, 84, 100];
const HERON_WHITE: RGB = [232, 232, 226];
const HERON_PALE: RGB = [196, 200, 204];
const HERON_BLACK: RGB = [62, 66, 80];
const HERON_STREAK: RGB = [84, 88, 102];
const HERON_BILL: RGB = [222, 182, 82];
const HERON_BILL_D: RGB = [150, 120, 60];
const HERON_EYE: RGB = [240, 214, 110];
const HERON_LEG: RGB = [150, 134, 88];
const HERON_LEG_D: RGB = [104, 92, 62];
// Pixel-art flowers sitting on the pads (bottom row rests on the pad).
export const LILY_SPRITES: string[][] = [
  [ // open crown
    '..1.1..',
    '.12121.',
    '1223221',
    '.23332.',
    '..545..',
  ],
  [ // wide star bloom
    '...1.1...',
    '1.12321.1',
    '.1223221.',
    '..23332..',
    '...545...',
  ],
  [ // tight bud
    '.1.',
    '121',
    '232',
    '.5.',
  ],
  [ // half-open cup
    '.1...1.',
    '.21.12.',
    '1223221',
    '.23332.',
    '..555..',
  ],
];

type Lily = {
  x: number; y: number; vx: number; vy: number; R: number;
  notch: number; spin: number; flower: boolean; seed: number;
  // Lilies drifting out from under the bridge start in its shadow and brighten
  // as they come out; this is the y they started at (or -1 if they came in from a side).
  emerge: number;
  // A lily left by a visitor carries their note; `born` (ms) fades in a newly planted one.
  note?: LilyNote;
  born?: number;
};

export type LilyNote = { id: number; name: string; note: string; sprite: number; palette: number; createdAt: string };
// The page reacts to the pond: hovering the heron or a visitor's lily, and clicking the heron.
export type PondHover = { kind: 'heron' } | { kind: 'note'; note: LilyNote };
export type BridgeHooks = {
  onHover?: (hover: PondHover | null, x: number, y: number, pinned: boolean) => void;
  onHeronClick?: () => void;
};
export type BridgeControl = (() => void) & {
  // Visitors' lilies to float on the pond (the viewer's own first, if they have one).
  setNotes: (notes: LilyNote[]) => void;
  // The heron sets a newly left lily on the water in front of it.
  plantNote: (note: LilyNote) => void;
  // Whether the heron can be clicked (off once the pond is full, for visitors
  // who haven't left a lily).
  setHeronOpen: (open: boolean) => void;
};

// Sprite and palette are packed into a lily's seed the same way drawLily reads them.
const noteSeed = (n: LilyNote) => n.sprite + n.palette * LILY_SPRITES.length + LILY_SPRITES.length * LILY_PALETTES.length * (Math.abs(n.id) % 40);

// The pond's starting lilies, each with a piece of advice. Negative ids keep them
// apart from visitors' lilies, which come from the database.
const advice = (id: number, note: string, sprite: number, palette: number): LilyNote =>
  ({ id, name: '', note, sprite, palette, createdAt: '' });
export const DEFAULT_LILIES: LilyNote[] = [
  advice(-1, 'Everything worth doing is hard.', 0, 0),
  advice(-2, 'This too shall pass.', 1, 1),
  advice(-3, "What you're not changing you're choosing.", 2, 4),
  advice(-4, 'Everyone is willing to help you.', 3, 3),
  advice(-5, 'The best time to jump is when you are most scared.', 1, 2),
]

// A still picture of a lily, for choosing one: the pad and flower on the cell grid.
export function drawLilyPreview(cv: HTMLCanvasElement, sprite: number, palette: number, cell = 8) {
  const g = cv.getContext('2d');
  if (!g) return;
  const cols = 15, rows = 10, d = devicePixelRatio || 1;
  cv.width = cols * cell * d; cv.height = rows * cell * d;
  cv.style.width = `${cols * cell}px`; cv.style.height = `${rows * cell}px`;
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, cols * cell, rows * cell);
  const cells = new Map<number, RGB>();
  const cx = cols / 2, cy = 7, R = 6.6, ry = 2.6;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const dx = (c + .5 - cx) / R, dy = (r + .5 - cy) / ry, dd = Math.hypot(dx, dy);
    if (dd > 1) continue;
    const a = Math.atan2(dy, dx) - .6;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < .32 && dd > .2) continue;
    let col = mix(PAD, PAD_L, clamp(dx * .35 - dy * .45 + .15, 0, 1) * .8);
    col = mix(col, PAD_D, clamp(dy * .5, 0, .5));
    cells.set(r * cols + c, col);
  }
  const sp = LILY_SPRITES[sprite % LILY_SPRITES.length], pal = LILY_PALETTES[palette % LILY_PALETTES.length];
  const shades: Record<string, RGB> = { '1': pal.H, '2': pal.L, '3': mix(pal.L, pal.P, .45), '4': pal.P, '5': pal.D };
  const h = sp.length, w = sp[0].length, x0 = Math.round(cx - w / 2), y0 = 7 - h;
  sp.forEach((line, j) => line.split('').forEach((ch, i) => {
    if (ch === '.') return;
    const side = (i - (w - 1) / 2) / w, col = shades[ch];
    cells.set((y0 + j) * cols + x0 + i, side > 0 ? mix(col, pal.H, side * .5) : mix(col, pal.D, -side * .35));
  }));
  cells.forEach(([r, gg, b], k) => {
    g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`;
    g.fillRect((k % cols) * cell + .5, Math.floor(k / cols) * cell + .5, cell - 1, cell - 1);
  });
}

type Reed = { x: number; y: number; h: number; lean: number; curve: number; ph: number; tall: boolean; front?: boolean };

// `lilyCv` is an optional fixed, viewport-sized canvas for the lilies that drift
// further down the page than the bridge canvas reaches.
export function startBridge(wrap: HTMLElement, cv: HTMLCanvasElement, hero: HTMLElement, lilyCv?: HTMLCanvasElement, hooks: BridgeHooks = {}): BridgeControl {
  const ctx = cv.getContext('2d')!;
  const octx = lilyCv ? lilyCv.getContext('2d') : null;
  let VW = 0, VH = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = 0, Hc = 0, cols = 0, rows = 0, archCx = 0;
  let waterTop = 0, mirrorY = 0, moonX = 0, moonR = 0;
  let bridge: BridgeCell[] = [];
  let veg: BridgeCell[] = [];
  let tree: BridgeCell[] = [];
  // Where the small tree's branches leave the trunk, and how far they reach (for its sway).
  let treeAnchorY = 0, treeReach = 1;
  let reeds: Reed[] = [];
  let frontLeaves: BridgeCell[] = [];

  const layout = () => {
    const heroH = hero.clientHeight;
    W = wrap.clientWidth;
    // Same scale and moon placement as the blossom scene, so the reflection lines up.
    const SC = clamp(Math.min(W / 680, heroH / 460), .6, 2.2);
    moonR = 165 * SC;
    // The moon itself sits at the right edge, but its brightest reflection on the
    // water is a quarter of the way in from the right.
    moonX = W * .75;

    const cx = W * .5;
    archCx = cx;
    const sag = W * .085;
    const railGap = clamp(W * .1, 52, 150);
    const railT = clamp(W * .012, 8, 16);
    const deckT = clamp(W * .022, 14, 30);
    const postW = clamp(W * .011, 8, 14);
    const capH = CELL;
    // Headroom above the bridge (transparent, over the hero) so the branch on the
    // left can rise without being clipped.
    const headroom = CELL * 20;
    const crown = headroom + CELL + capH;
    const arch = (x: number) => crown + sag * ((x - cx) / (W * .5)) ** 2;

    // Only the very top of the arch overlaps the hero. Keep the overlap on the
    // page's cell grid so bridge cells line up with the falling petals.
    const peek = crown + railT + CELL * 2;
    const top = Math.floor((heroH - peek) / CELL) * CELL;
    const edgeBottom = crown + sag * 1.1 + railGap + deckT;
    const lake = Math.max(320, innerHeight * .6);
    Hc = Math.ceil((edgeBottom + lake) / CELL) * CELL;
    wrap.style.marginTop = `${top - heroH}px`;
    wrap.style.height = `${Hc}px`;
    // Where the bridge's deck ends (from the top of this wrapper), so the petals can fade out below it.
    wrap.dataset.deckBottom = String(edgeBottom);

    const d = devicePixelRatio || 1;
    cv.width = Math.round(W * d);
    cv.height = Math.round(Hc * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    cols = Math.ceil(W / CELL);
    rows = Math.round(Hc / CELL);

    waterTop = crown + railGap + deckT + sag * .3;
    mirrorY = crown + sag + railGap + deckT;

    const map = new Map<number, BridgeCell>();
    const set = (c: number, r: number, color: RGB) => {
      if (c < 0 || c >= cols || r < 0 || r >= rows) return;
      // Painterly texture: nudge some cells toward leaf green or moonlight.
      const h = hash(c * 1.7, r * 2.3);
      if (h < .12) color = mix(color, LEAF, .35);
      else if (h > .95) color = mix(color, MOONLIT, .18);
      map.set(r * cols + c, { c, r, y: (r + .5) * CELL, color });
    };
    const band = (c: number, y0: number, y1: number, shade: (q: number) => RGB) => {
      for (let r = Math.floor(y0 / CELL); r * CELL < y1; r++) {
        const y = (r + .5) * CELL;
        if (y < y0 || y >= y1) continue;
        set(c, r, shade((y - y0) / (y1 - y0)));
      }
    };

    for (let c = 0; c < cols; c++) {
      const x = (c + .5) * CELL, yT = arch(x);
      // Moonlight catches the right-hand side a little more.
      const lit = clamp((x - cx) / W, 0, .5) * .3;
      band(c, yT, yT + railT, q => mix(mix(RAIL_L, MOONLIT, lit), RAIL_D, q * .8));
      band(c, yT + railGap * .48, yT + railGap * .48 + railT * .75, q => mix(RAIL, RAIL_D, q * .7));
      band(c, yT + railGap, yT + railGap + deckT, q =>
        q < .3 ? mix(DECK_L, MOONLIT, lit) : q > .8 ? DECK_D : mix(DECK, DECK_D, (q - .3) * .6));
    }

    const spacing = Math.max(110, W / 4.2);
    for (let k = -6; k <= 6; k++) {
      const px = cx + (k + .5) * spacing;
      if (px < -postW || px > W + postW) continue;
      const yT = arch(px), y0 = yT - capH, y1 = yT + railGap + deckT * .5;
      for (let c = Math.floor((px - postW / 2) / CELL); c * CELL < px + postW / 2; c++) {
        const side = clamp(((c + .5) * CELL - (px - postW / 2)) / postW, 0, 1);
        band(c, y0, y1, q => q < .06 ? RAIL_L : mix(mix(RAIL_D, RAIL_L, side), DECK_D, q * .35));
      }
    }
    bridge = Array.from(map.values());

    // ---- Banks: wispy plants rising out of the water behind both ends of the bridge ----
    const rnd = (i: number, k: number) => hash(i * 9.13 + k * 1.7, k * 3.1 + 11.3);
    const bankY = waterTop + railGap * .35;
    const tallest = railGap * 1.15 + deckT;
    const vmap = new Map<number, BridgeCell>();
    reeds = [];

    const setV = (x: number, y: number, color: RGB) => {
      const c = Math.floor(x / CELL), r = Math.floor(y / CELL);
      if (c >= 0 && c < cols && r >= 0 && r < rows) vmap.set(r * cols + c, { c, r, y: (r + .5) * CELL, color });
    };

    // Thin branches poking in from the left edge just above the plants, like the
    // cherry branch above, with a few white blossoms that stay put.
    // Every branch, twig and blossom is built as its own set of cells first, so
    // nothing gets drawn where it would touch a different feature.
    type Piece = Map<number, RGB>;
    const owner = new Map<number, string>();
    const touches = (piece: Piece, allowed: string, margin = 1) => {
      for (const key of Array.from(piece.keys())) {
        const c = key % cols, r = Math.floor(key / cols);
        for (let dr = -margin; dr <= margin; dr++) for (let dc = -margin; dc <= margin; dc++) {
          const o = owner.get((r + dr) * cols + c + dc);
          if (o !== undefined && o !== allowed) return true;
        }
      }
      return false;
    };
    const commit = (piece: Piece, id: string) => piece.forEach((color, key) => {
      const c = key % cols, r = Math.floor(key / cols);
      owner.set(key, id);
      vmap.set(key, { c, r, y: (r + .5) * CELL, color });
    });

    const stroke = (pt: (q: number) => [number, number], len: number, r0: number, r1: number): Piece => {
      const piece: Piece = new Map();
      for (let k = 0; k <= len; k += 2) {
        const q = k / len, [x, y] = pt(q), rad = r0 + (r1 - r0) * q;
        for (let r = Math.floor((y - rad) / CELL); r * CELL <= y + rad; r++) {
          for (let c = Math.floor((x - rad) / CELL); c * CELL <= x + rad; c++) {
            if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
            const cx = (c + .5) * CELL, cy = (r + .5) * CELL;
            const R = Math.max(rad, CELL * .55);
            if (Math.hypot(cx - x, cy - y) > R) continue;
            // Rounded shading: moonlit top edge, mid tone, then a deep shadow underneath.
            const v = clamp((cy - y) / R, -1, 1);
            let col = v < -.45 ? mix(BARK_H, BARK_L, (v + 1) / .55)
              : v < .25 ? mix(BARK_L, BARK, (v + .45) / .7)
              : mix(BARK, BARK_DD, (v - .25) / .75);
            // Bark texture: a few knots and darker flecks.
            const h = hash(c * 3.3, r * 5.1);
            if (h < .12) col = mix(col, BARK_DD, .45);
            else if (h > .94 && v < 0) col = mix(col, BARK_H, .35);
            piece.set(r * cols + c, col);
          }
        }
      }
      return piece;
    };
    // A quadratic curve set by its angles: leaves at `startDeg` above horizontal
    // and arrives at the tip at `endDeg` (negative dips below level).
    const angled = (x0: number, y0: number, reach: number, startDeg: number, endDeg: number, ctrl = .45) => {
      const a = reach * ctrl, ts = Math.tan(startDeg * Math.PI / 180), te = Math.tan(endDeg * Math.PI / 180);
      const cx = x0 + a, cy = y0 - a * ts, x1 = x0 + reach, y1 = cy - (reach - a) * te;
      return (q: number): [number, number] => {
        const u = 1 - q;
        return [u * u * x0 + 2 * u * q * cx + q * q * x1, u * u * y0 + 2 * u * q * cy + q * q * y1];
      };
    };
    const blossom = (fx: number, fy: number, size: number, i: number): Piece => {
      const piece: Piece = new Map();
      const R = CELL * (1.6 + rnd(i, 31) * .5) * size, rot = rnd(i, 32) * 6.28;
      for (let r = Math.floor((fy - R) / CELL); r * CELL <= fy + R; r++) {
        for (let c = Math.floor((fx - R) / CELL); c * CELL <= fx + R; c++) {
          const dx = (c + .5) * CELL - fx, dy = (r + .5) * CELL - fy, rr = Math.hypot(dx, dy);
          const th = Math.atan2(dy, dx) + rot, lobe = Math.abs(Math.cos(2.5 * th));
          const Rt = R * (.55 + .45 * lobe ** .6);
          if (rr > Rt) continue;
          const q = rr / R;
          let col: RGB;
          if (q < .2) col = BLOSSOM_C;
          else if (q < .36 && hash(c * 7.7, r * 3.9) < .45) col = STAMEN_D;
          else {
            // Moonlight from the upper right: lit petals glow, the far side falls into shade.
            const rl = rr || 1, light = (dx / rl) * .6 + (dy / rl) * -.8;
            const petal = (hash(i * 13 + Math.round(th / (Math.PI * 2 / 5)), 41) - .5) * .18;
            col = light > 0 ? mix(BLOSSOM, BLOSSOM_H, light * .7) : mix(BLOSSOM, BLOSSOM_D, -light * .7 * q + .18);
            // Creases between petals and a soft shadow toward the center and rim.
            col = mix(col, BLOSSOM_D, clamp((1 - lobe) * .45 + petal + (q < .4 ? (.4 - q) * .9 : 0), 0, .7));
            if (rr > Rt - CELL * .6) col = mix(col, BLOSSOM_D, .35);
          }
          if (c >= 0 && c < cols && r >= 0 && r < rows) piece.set(r * cols + c, col);
        }
      }
      return piece;
    };

    type Spec = { id: string; along: (q: number) => [number, number]; len: number; thick: number;
      twigs: [number, number, number][]; extra: number[]; size: number };
    const grow = (specs: Spec[]) => {
      // Twigs may join their own branch but must stay clear of any other branch.
      const flowers: [number, number, number, string][] = [];
      specs.forEach(b => {
        flowers.push([...b.along(1), b.size, b.id]);
        b.twigs.forEach(([at, dir, tl]) => {
          const [x0, y0] = b.along(at), L = b.len * tl;
          const pt = (q: number): [number, number] => [x0 + q * L * .75, y0 + dir * q * L * .45 - q * q * L * .1];
          const piece = stroke(pt, L, CELL * .6 * b.thick, CELL * .3);
          if (touches(piece, b.id)) return;
          commit(piece, b.id);
          flowers.push([...pt(1), b.size, b.id]);
        });
        b.extra.forEach(at => flowers.push([...b.along(at), b.size, b.id]));
      });
      // A blossom may sit on its own branch, but never touches another blossom or branch.
      flowers.forEach(([fx, fy, size, parent], i) => {
        const piece = blossom(fx, fy, size, i);
        if (!touches(piece, parent)) commit(piece, `f${i}`);
      });
    };

    // Main branch: rises steeply and levels off above the bridge rail. Both branches
    // enter just off the left edge so the point where they part is out of view.
    const reachB = clamp(W * .14, 95, 230);
    const x0b = -CELL * 4, y0b = arch(0) - CELL * 3;
    treeAnchorY = y0b; treeReach = reachB;
    const main: Spec = { id: 'main', // Leaves steeply (~75°) and dips 20° below level at the tip.
      along: angled(x0b, y0b, reachB, 75, -20, .16), len: reachB, thick: 1,
      twigs: [[.4, 1, .3], [.62, 1, .22], [.78, -1, .2]], extra: [.55], size: 1 };
    commit(stroke(main.along, main.len, CELL * 1.3, CELL * .3), 'main');

    // A sliver of the trunk, two cells thick, peeking in at the left edge beneath
    // the main branch and running down behind the plants.
    {
      let q = 0;
      while (q < 1 && main.along(q)[0] < CELL * 1.5) q += .005;
      const trunkTop = main.along(q)[1], trunk: Piece = new Map();
      const rTop = Math.floor(trunkTop / CELL), rBottom = Math.ceil((bankY + CELL) / CELL) - 1;
      let shown = 0;
      for (let r = rTop; r <= rBottom; r++) {
        if (r < 0 || r >= rows) continue;
        // Just under the branch it is one cell wide, then two, flaring at the base.
        const fromBottom = rBottom - r;
        const width = shown < 3 ? 1 : fromBottom < 3 ? 4 : fromBottom < 7 ? 3 : 2;
        if (!owner.has(r * cols)) shown++;
        for (let c = 0; c < width; c++) {
          // Lit on the right (toward the moon), shadowed on the left.
          // Kept darker than the branch: the trunk sits back in shadow.
          let col = c === width - 1 && c > 0 ? mix(BARK, BARK_L, .35) : mix(BARK, BARK_DD, .6);
          const h = hash(c * 5.3, r * 2.7);
          if (h < .18) col = mix(col, BARK_DD, .5);
          else if (h > .93 && c === width - 1 && c > 0) col = mix(col, BARK_L, .4);
          trunk.set(r * cols + c, col);
        }
      }
      trunk.forEach((color, key) => { if (!owner.has(key)) { owner.set(key, 'main'); vmap.set(key, { c: key % cols, r: Math.floor(key / cols), y: (Math.floor(key / cols) + .5) * CELL, color }); } });
    }

    // Smaller branch from nearly the same spot: leaves at 70°, ends at 40°.
    // Start it as close as possible above the main branch without touching it.
    const reachS = reachB * .32;
    let small: Spec | null = null;
    for (let off = CELL * 3; off <= CELL * 24 && !small; off += CELL) {
      const along = angled(x0b, y0b - off, reachS, 70, 40);
      const body = stroke(along, reachS, CELL * 1.3 * .75, CELL * .3);
      if (touches(body, 'small', 2)) continue;
      commit(body, 'small');
      small = { id: 'small', along, len: reachS, thick: .75, twigs: [[.55, -1, .3]], extra: [], size: .8 };
    }
    grow(small ? [main, small] : [main]);

    const bank = (side: 1 | -1, amount: number, seed: number) => {
      const reach = clamp(W * .13, 80, 220) * (.6 + amount * .4);
      const toX = (d: number) => side === 1 ? d : W - d;
      // Sparse, dark haze of leaves behind the blades: thinning toward the bridge,
      // the top and the waterline, so the plants read as airy rather than a solid mass.
      for (let r = Math.floor((bankY - tallest) / CELL); r * CELL < bankY + CELL * 2; r++) {
        for (let c = 0; c * CELL < reach; c++) {
          const d = (c + .5) * CELL, x = toX(d), y = (r + .5) * CELL;
          if (y < 0) continue;
          const nx = d / reach, up = (bankY - y) / tallest;
          const top = (1 - nx ** 1.4) * (.55 + .45 * noise(x / 26, 3 + seed)) * (.7 + amount * .3);
          if (up > top || nx >= 1) continue;
          const base = clamp((up + .06) * 5, 0, 1);
          const density = (.32 + .3 * noise(x / 14 + 2, y / 14)) * (1 - nx * .7) * base * (1 - (up / top) ** 3) * amount;
          const cc = Math.floor(x / CELL);
          if (hash(cc * 2.7, r * 1.9) > density) continue;
          const q = noise(x / 9 + 5, y / 9);
          let col = mix(LEAF_D, LEAF_M, q);
          if (hash(cc * 4.1, r * 2.9) < .06) col = mix(col, LEAF_L, .45);
          // The lowest leaves sink into the dark water.
          col = mix(BLACK, col, clamp(up * 6 + .35, .35, 1));
          // The tree stays in front of this haze (the blades are still drawn over both).
          if (cc >= 0 && cc < cols && !vmap.has(r * cols + cc)) vmap.set(r * cols + cc, { c: cc, r, y, color: col });
        }
      }

      // Thin blades and reeds rooted at uneven depths in the water, swaying a little.
      const count = Math.round(clamp(reach / 6, 14, 36) * amount);
      for (let i = 0; i < count; i++) {
        const k = i + seed * 100, xf = rnd(k, 1) ** 1.3, tall = rnd(k, 6) < .35;
        reeds.push({
          x: toX(xf * reach),
          y: bankY + CELL * (rnd(k, 2) * 4 - 1.5),
          h: tallest * (tall ? .6 + rnd(k, 3) * .4 : .2 + rnd(k, 3) * .35) * (1 - xf * .45) * (.75 + amount * .25),
          lean: (rnd(k, 4) - .45) * .35 * side,
          curve: (rnd(k, 7) - .3) * 1.2 * side,
          ph: rnd(k, 5) * 6.28,
          tall,
        });
      }
    };
    bank(1, 1, 0);
    bank(-1, .6, 1);

    // A few clumps in front of the bridge at both ends, rooted in the water just
    // below the deck so their leaves and blades cover the bottom of it.
    frontLeaves = [];
    const fmap = new Map<number, BridgeCell>();
    const clump = (xc: number, span: number, seed: number) => {
      const rootY = arch(xc) + railGap + deckT + CELL * 1.5;
      const hMax = deckT + railGap * .45;
      // Low leafy mass hugging the waterline.
      for (let r = Math.floor((rootY - hMax * .7) / CELL); r * CELL < rootY + CELL; r++) {
        for (let c = Math.floor((xc - span) / CELL); c * CELL < xc + span; c++) {
          if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
          const x = (c + .5) * CELL, y = (r + .5) * CELL;
          const nx = (x - xc) / span, up = (rootY - y) / (hMax * .7);
          const top = (1 - nx * nx) * (.55 + .45 * noise(x / 18, 7 + seed));
          if (up > top || up < -.15) continue;
          if (hash(c * 3.3 + seed, r * 1.7) > .78 * (1 - (up / top) ** 2.5)) continue;
          let col = mix(LEAF_D, LEAF_M, noise(x / 8 + seed, y / 8));
          if (hash(c * 5.1, r * 2.2 + seed) < .1) col = mix(col, LEAF_L, .5);
          col = mix(col, MOONLIT, clamp(nx, 0, 1) * up * .12);
          col = mix(BLACK, col, clamp(up * 4 + .4, .4, 1));
          fmap.set(r * cols + c, { c, r, y, color: col });
        }
      }
      // Blades rising out of the clump.
      const n = Math.round(span / 7);
      for (let i = 0; i < n; i++) {
        const k = i + seed * 50, f = rnd(k, 1) * 2 - 1, tall = rnd(k, 6) < .4;
        reeds.push({
          x: xc + f * span * .8,
          y: rootY + CELL * (rnd(k, 2) * 2 - .5),
          h: hMax * (tall ? .75 + rnd(k, 3) * .35 : .35 + rnd(k, 3) * .35) * (1 - Math.abs(f) * .35),
          lean: (rnd(k, 4) - .5) * .4 + f * .15,
          curve: (rnd(k, 7) - .5) * 1.2,
          ph: rnd(k, 5) * 6.28,
          tall,
          front: true,
        });
      }
    };
    const span = clamp(W * .05, 34, 80);
    // Hug the screen edges, where the bridge meets the sides of the page.
    clump(span * .45, span, 21);
    clump(W - span * .4, span * .85, 22);
    frontLeaves = Array.from(fmap.values());
    // The tree (branches, blossoms, trunk) is drawn in front of the plants; the
    // leafy haze stays behind them.
    const all = Array.from(vmap.values());
    tree = all.filter(v => owner.has(v.r * cols + v.c));
    veg = all.filter(v => !owner.has(v.r * cols + v.c));

  };

  const draw = (t: number) => {
    ctx.clearRect(0, 0, W, Hc);
    const cells = new Map<number, Cell>();
    // The water's ripples and reflection fade out before the About line, leaving a
    // clear black margin above it.
    const aboutClear = aboutTop - ABOUT_PAD;
    const waterEnd = aboutClear > waterTop + CELL * 10 ? Math.min(Hc, aboutClear) : Hc;
    const span = waterEnd - waterTop;

    // Faint, wobbling reflection of the bridge, broken up by the water.
    for (const b of bridge) {
      const yr = 2 * mirrorY - b.y;
      if (yr < waterTop || yr >= waterEnd) continue;
      const r = Math.floor(yr / CELL), f = (yr - waterTop) / span, fade = (1 - f) ** 2;
      if (hash(b.c, Math.floor(r * .5 + t * 1.5)) < .4) continue;
      const c = b.c + Math.round(Math.sin(r * .45 + t * 1.3) * 1.2);
      if (c < 0 || c >= cols) continue;
      cells.set(r * cols + c, { color: mix(BLACK, b.color, .2 * fade) });
    }

    // Broken reflections of the plant blades just below where they meet the water.
    reeds.forEach((reed, i) => {
      const len = reed.h * .45;
      for (let k = CELL; k <= len; k += CELL) {
        const y = reed.y + k, r = Math.floor(y / CELL);
        if (r >= rows || hash(i * 3 + r, Math.floor(t * 2)) < .35) continue;
        const x = reed.x + reed.lean * -k + Math.sin(r * .6 + t * 1.4) * CELL * .8;
        const c = Math.floor(x / CELL);
        if (c < 0 || c >= cols) continue;
        cells.set(r * cols + c, { color: mix(BLACK, LEAF_G, .32 * (1 - k / len)) });
      }
    });

    // Moonlight ripples: horizontal streaks that travel down the lake, brightest
    // in a column under the moon, and fading the further down they get.
    const r0 = Math.floor(waterTop / CELL);
    for (let r = r0; r < rows; r++) {
      const y = (r + .5) * CELL, f = (y - waterTop) / span;
      if (f >= 1) break;
      const fade = (1 - f) ** 1.6;
      if (fade < .02) continue;
      const p = r - t * 1.1;
      const sig = moonR * .7 + f * W * .35;
      for (let c = 0; c < cols; c++) {
        const x = (c + .5) * CELL;
        const moon = Math.exp(-(((x - moonX) / sig) ** 2));
        const n = noise(c / 11 + Math.sin(p * .45) * .6, p / 1.2);
        // .755 (was .7) shows about 25% fewer ripple cells.
        const th = .755 - moon * .22;
        if (n < th) continue;
        const I = (n - th) / (1 - th) * (.25 + .75 * moon) * fade;
        if (I < .03) continue;
        const base = mix(WATER, MOONLIT, moon);
        cells.set(r * cols + c, { color: mix(BLACK, base, clamp(I * 1.5, 0, 1)), glyph: I < .22 ? '-' : undefined });
      }
    }

    // Plants first so the bridge is drawn in front of them.
    // Lilies float on the water: over the ripples, behind the plants, tree and bridge.
    // The text can reach up over the lake, so lilies here dim near it too.
    const putLake = (c: number, r: number, color: RGB, glyph?: string) => { if (r < rows) cells.set(r * cols + c, { color: dimmed(c, r, color), glyph }); };
    for (const l of lilies) drawLilyRipple(l, t, putLake);
    // Reeds sway at sub-cell positions: the cell a blade segment covers most is solid,
    // and a neighbor it partly covers gets a dim glyph (only where nothing else is
    // drawn), so swaying blades flicker gently at their edges instead of hopping.
    const fringe = new Map<number, Cell>();
    // Lilies and the plants along the screen edges, sorted by depth on the water.
    drawWaterLife(t, putLake, (c, r, color, glyph) => { if (r < rows) fringe.set(r * cols + c, { color: dimmed(c, r, color), glyph }); }, 0, Hc);
    for (const v of veg) cells.set(v.r * cols + v.c, { color: v.color });
    const softSet = (x: number, y: number, color: RGB) => {
      const fx = x / CELL - .5, fy = y / CELL - .5, c0 = Math.floor(fx), r0 = Math.floor(fy), ax = fx - c0, ay = fy - r0;
      const opts: [number, number, number][] = [[c0, r0, (1 - ax) * (1 - ay)], [c0 + 1, r0, ax * (1 - ay)], [c0, r0 + 1, (1 - ax) * ay], [c0 + 1, r0 + 1, ax * ay]];
      let best = opts[0];
      for (const o of opts) if (o[2] > best[2]) best = o;
      for (const o of opts) {
        const [c, r, w] = o;
        if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
        if (o === best) cells.set(r * cols + c, { color });
        else if (w > .22) fringe.set(r * cols + c, { color: mix(BLACK, color, .25 + w * .7), glyph: SOFT_GLYPHS[Math.floor(hash(c, r) * SOFT_GLYPHS.length)] });
      }
    };
    const drawReed = (reed: Reed) => {
      const sway = Math.sin(t * .9 + reed.ph) * CELL * (reed.tall ? 1 : .6);
      for (let k = 0; k <= reed.h; k += CELL * .8) {
        const q = k / reed.h;
        const x = reed.x + reed.lean * k + reed.curve * q * q * reed.h * .25 + sway * q * q, y = reed.y - k;
        // Dark where the blade leaves the water, lighter toward a moonlit tip.
        let col = q > .75 ? mix(LEAF_G, REED_L, (q - .75) * 4) : mix(LEAF_D, LEAF_G, q / .75);
        if (q < .12) col = mix(BLACK, col, .45 + q * 4);
        softSet(x, y, col);
      }
    };
    reeds.forEach(reed => { if (!reed.front) drawReed(reed); });
    // The small tree sways gently: the trunk stays put and the branches move more
    // toward their tips, drawn with the same soft sub-cell edges as everything else.
    const gustT = Math.sin(t * .7) * .7 + Math.sin(t * .31 + 1.3) * .3;
    for (const v of tree) {
      const x = (v.c + .5) * CELL, y = v.y;
      const k = y > treeAnchorY + CELL ? 0 : clamp(Math.hypot(x, y - treeAnchorY) / treeReach, 0, 1) ** 1.5;
      const ox = gustT * CELL * 1.1 * k, oy = (-gustT * .25 + Math.sin(t * 1.1 + x * .02) * .2) * CELL * k;
      softSet(x + ox, y + oy, v.color);
    }
    for (const b of bridge) cells.set(b.r * cols + b.c, { color: b.color });
    // Foreground clumps overlap the bottom of the bridge at both ends.
    for (const v of frontLeaves) cells.set(v.r * cols + v.c, { color: v.color });
    reeds.forEach(reed => { if (reed.front) drawReed(reed); });

    // Fringe glyphs only fill cells nothing solid was drawn in.
    fringe.forEach((v, k) => { if (!cells.has(k)) cells.set(k, v); });
    paint(ctx, cells, 0);
  };

  const paint = (g: CanvasRenderingContext2D, cells: Map<number, Cell>, top: number) => {
    g.font = `bold ${CELL + 3}px ui-monospace,Menlo,Consolas,monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    cells.forEach((cell, key) => {
      const x = key % cols, y = Math.floor(key / cols), [cr, cg, cb] = cell.color;
      g.fillStyle = `rgb(${cr | 0},${cg | 0},${cb | 0})`;
      if (cell.glyph) g.fillText(cell.glyph, (x + .5) * CELL, top + (y + .5) * CELL);
      else g.fillRect(x * CELL + GAP / 2, top + y * CELL + GAP / 2, CELL - GAP, CELL - GAP);
    });
  };

  // ---- Water lilies ----
  // Positions are in the bridge canvas's coordinates, extended down the page.
  // The pond holds exactly one lily per note: the starting advice plus one for each
  // visitor who has left one. Nothing new appears on its own. A lily that drifts off
  // the bottom of the page comes back out from under the bridge, and one that drifts
  // off a side comes back in from the other side, so the same lilies keep circling.
  let lilies: Lily[] = [];
  let notes: LilyNote[] = [...DEFAULT_LILIES];
  const pageBottom = () => document.documentElement.scrollHeight - (wrap.getBoundingClientRect().top + scrollY);
  const lilyR = (l: Lily) => l.R * (1 + clamp((l.y - waterTop) / 700, 0, 1) * .5);
  const drift = () => (Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 12);
  const lilyFor = (n: LilyNote, x: number, y: number, vx: number, vy: number, emerge: number): Lily => ({
    x, y, vx, vy, emerge, note: n, seed: noteSeed(n),
    // Each note always gets the same size of pad.
    R: CELL * (3.4 + ((Math.abs(n.id) * 7919) % 100) / 50),
    notch: Math.random() * 6.28,
    spin: (Math.random() - .5) * .06,
    flower: true,
  });
  // Anywhere on the water below the bridge.
  const anywhere = (n: LilyNote) => {
    const y = waterTop + 60 + Math.random() * Math.max(0, pageBottom() - waterTop - 120);
    return lilyFor(n, Math.random() * W, y, drift(), 4 + Math.random() * 4, -1);
  };
  const seedLilies = () => { lilies = notes.map(anywhere); };
  // Back to the top: out of the shadow under the arch, drifting toward the viewer.
  const backToTop = (l: Lily) => {
    l.x = archCx + (Math.random() - .5) * W * .4;
    l.y = l.emerge = waterTop + CELL;
    l.vx = (Math.random() - .5) * 14;
    l.vy = 22 + Math.random() * 10;
  };

  const updateLilies = (dt: number, t: number) => {
    const bottom = pageBottom();
    for (const l of lilies) {
      l.vy += (6 - l.vy) * Math.min(1, dt * .12);
      l.x += (l.vx + Math.sin(t * .5 + l.seed) * 4) * dt;
      l.y += l.vy * dt;
      l.notch += l.spin * dt;
    }
    // Gently push apart any pads that drift into each other.
    for (let i = 0; i < lilies.length; i++) for (let j = i + 1; j < lilies.length; j++) {
      const a = lilies[i], b = lilies[j], dx = b.x - a.x, dy = (b.y - a.y) / .42;
      const d = Math.hypot(dx, dy) || 1, min = (lilyR(a) + lilyR(b)) * 1.15 + CELL;
      if (d >= min) continue;
      const push = (min - d) * .5 * Math.min(1, dt * 2), ux = dx / d, uy = dy / d * .42;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
    }
    for (const l of lilies) {
      const R = lilyR(l);
      if (l.y > bottom + R * 2) backToTop(l);
      else if (l.x < -CELL * 14 && l.vx < 0) l.x = W + CELL * 12;
      else if (l.x > W + CELL * 14 && l.vx > 0) l.x = -CELL * 12;
    }
  };

  // ---- The heron ----
  // One heron wades about the lake, in page coordinates like the lilies. It tours
  // the whole lake, working its way down the page to the bottom and then back up,
  // walking from spot to spot, stopping to look around, dipping its beak into the
  // water to feed, and flying when it wants to go somewhere farther off. Now and then
  // it comes to whatever part of the page is being read. It prefers the open water
  // beside the text.
  type HeronState = 'stand' | 'walk' | 'look' | 'forage' | 'fly';
  type HeronRing = { x: number; y: number; t0: number; size: number; life: number };
  const heron = {
    x: 0, y: 0, dir: 1 as 1 | -1, head: 1 as 1 | -1, state: 'stand' as HeronState,
    tx: 0, ty: 0, timer: 1.5, phase: 0, neck: 0, alt: 0, fx: 0, fy: 0,
    strike: -10, flap: 0, ready: false, tour: 1, step: 0, idleRing: 0,
    rings: [] as HeronRing[],
  };
  const heronRing = (x: number, y: number, size: number, life = 3.2) => {
    heron.rings.push({ x, y, t0: now(), size, life });
    if (heron.rings.length > 24) heron.rings.shift();
  };
  const heronBounds = () => {
    const top = wrap.getBoundingClientRect().top;
    return { lo: waterTop + CELL * 16, hi: pageBottom() - CELL * 10, v0: -top, v1: innerHeight - top };
  };
  const pickHeronTarget = () => {
    const c = heron, { lo, hi, v0, v1 } = heronBounds();
    if (hi <= lo) return;
    const inA = Math.max(lo, v0 + CELL * 18), inB = Math.min(hi, v1 - CELL * 6);
    const offscreen = c.y < v0 - 60 || c.y > v1 + 60;
    let ty: number;
    if (offscreen && inB > inA && Math.random() < .3) {
      // Come and visit the part of the page being read.
      ty = inA + Math.random() * (inB - inA);
    } else {
      // Carry on the tour: a little further down (or up), turning at the ends.
      ty = c.y + c.tour * (90 + Math.random() * 300) + (Math.random() - .5) * 80;
      if (ty >= hi) { ty = hi - Math.random() * 60; c.tour = -1; }
      if (ty <= lo) { ty = lo + Math.random() * 60; c.tour = 1; }
    }
    let textL = Infinity, textR = -Infinity;
    for (const b of textBoxes) if (b.b > ty - 200 && b.t < ty + 200) { textL = Math.min(textL, b.l); textR = Math.max(textR, b.r); }
    const left = textL - CELL * 6, right = textR + CELL * 6, edge = CELL * 8;
    const opts: [number, number][] = [];
    if (left - edge > CELL * 6) opts.push([edge, left]);
    if (W - edge - right > CELL * 6) opts.push([right, W - edge]);
    let tx: number;
    if (opts.length && Math.random() < .7) {
      const [a, b] = opts[Math.floor(Math.random() * opts.length)];
      tx = a + Math.random() * (b - a);
    } else tx = edge + Math.random() * (W - edge * 2);
    c.tx = tx; c.ty = ty; c.fx = c.x; c.fy = c.y;
    const far = Math.hypot(tx - c.x, ty - c.y);
    c.state = far > 420 || (far > 240 && Math.random() < .2) ? 'fly' : 'walk';
    if (c.state === 'fly') heronRing(c.x, c.y, 2.2, 2.8);
    if (Math.abs(tx - c.x) > CELL) c.dir = tx > c.x ? 1 : -1;
    c.head = c.dir;
  };
  const updateHeron = (dt: number, t: number) => {
    const c = heron;
    if (!c.ready) {
      const { lo, hi } = heronBounds();
      c.x = W * .72; c.y = clamp(waterTop + CELL * 30, lo, Math.max(lo, hi));
      c.ready = true;
    }
    c.rings = c.rings.filter(r => t - r.t0 < r.life);
    const ease = (to: number, rate: number) => { c.neck += (to - c.neck) * Math.min(1, dt * rate); };
    if (c.state === 'walk' || c.state === 'fly') {
      const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
      const speed = c.state === 'fly' ? 160 : 26;
      const step = Math.min(d, speed * dt);
      if (d > .5) { c.x += dx / d * step; c.y += dy / d * step; }
      ease(c.state === 'fly' ? 0 : .12, 3);
      if (c.state === 'walk') {
        c.phase += step / (CELL * 3) * Math.PI;
        // Each footfall sends out a ring.
        const s = Math.floor(c.phase / Math.PI);
        if (s !== c.step) {
          c.step = s;
          const side = s % 2 ? 1 : -1;
          heronRing(c.x + c.dir * CELL * 2.4 * .6 + side * CELL * 1.1, c.y, 1.5);
        }
      } else {
        // Rise after take-off and settle again before landing.
        const done = Math.hypot(c.x - c.fx, c.y - c.fy);
        c.alt = CELL * 10 * clamp(Math.min(done, d) / 90, 0, 1);
        c.flap += dt * 5.5;
      }
      if (d <= .5) {
        if (c.state === 'fly') heronRing(c.x, c.y, 2.4, 2.8);
        c.alt = 0; c.state = 'stand'; c.timer = 1 + Math.random() * 2.5;
        c.phase = Math.round(c.phase / Math.PI) * Math.PI;
      }
      return;
    }
    // Standing still, the legs still send out a faint ring now and then.
    c.idleRing -= dt;
    if (c.idleRing <= 0) { heronRing(c.x, c.y, 1, 2.6); c.idleRing = 1.4 + Math.random() * 1.2; }
    c.timer -= dt;
    if (c.state === 'stand') {
      ease(0, 2);
      if (c.timer <= 0) {
        const r = Math.random();
        if (r < .38) { c.state = 'forage'; c.timer = 2.5 + Math.random() * 3; }
        else if (r < .56) { c.state = 'look'; c.timer = 2 + Math.random() * 2; }
        else pickHeronTarget();
      }
    } else if (c.state === 'look') {
      ease(-.1, 2);
      // Turns its head one way, then the other.
      c.head = Math.sin(c.timer * 2.2 + c.x) > 0 ? c.dir : (-c.dir as 1 | -1);
      if (c.timer <= 0) { c.head = c.dir; c.state = 'stand'; c.timer = .8 + Math.random(); }
    } else if (c.state === 'forage') {
      // Lowers its neck toward the water, then stabs at something now and then.
      const jab = Math.max(0, Math.sin(t * 2.3 + c.x)) ** 8;
      ease(.72 + jab * .28, jab > .3 ? 12 : 3);
      if (c.neck > .97 && t - c.strike > 1) {
        c.strike = t;
        const u = CELL * 2.4;
        heronRing(c.x + c.dir * u * 9.5, c.y, 1.8, 3.4);
      }
      if (c.timer <= 0) { c.state = 'stand'; c.timer = 1 + Math.random() * 2; }
    }
  };

  // Faint rings spreading out from each pad, strongest on the side it is moving away from.
  const drawLilyRipple = (l: Lily, t: number, put: (c: number, r: number, color: RGB, glyph?: string) => void) => {
    const R = lilyR(l), ry = R * .42, bright = l.emerge < 0 ? 1 : clamp((l.y - l.emerge) / 70, 0, 1);
    if (bright <= 0) return;
    const sp = Math.hypot(l.vx, l.vy) || 1, ux = l.vx / sp, uy = l.vy / sp;
    for (let ring = 0; ring < 2; ring++) {
      const p = (t * .45 + l.seed * .13 + ring * .5) % 1, k = 1.12 + p * .75, fade = (1 - p) * .45 * bright;
      const steps = Math.ceil(R * k * 1.2);
      for (let i = 0; i < steps; i++) {
        const a = i / steps * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const behind = .35 + .65 * Math.max(0, -(ca * ux + sa * uy));
        const c = Math.floor((l.x + ca * R * k) / CELL), r = Math.floor((l.y + sa * ry * k) / CELL);
        if (c < 0 || c >= cols || r < 0 || hash(c * 1.3 + ring, r * 2.1 + l.seed) < .3) continue;
        put(c, r, mix(BLACK, RIPPLE, fade * behind), '-');
      }
    }
  };

  // Lilies are re-rasterized every frame from their exact (sub-cell) position, so as
  // one drifts only a few edge cells change at a time instead of the whole lily
  // hopping a cell at once. Each cell is sampled at four points: cells only partly
  // covered become soft glyphs (or blend into the pad), which hides the stepping.
  const EDGE_GLYPHS = ':=+*';
  const SUB = [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]];
  const drawLily = (l: Lily, put: (c: number, r: number, color: RGB, glyph?: string) => void) => {
    const R = lilyR(l), ry = R * .42;
    const bright = (l.emerge < 0 ? 1 : clamp((l.y - l.emerge) / 70, 0, 1)) * (l.born ? clamp((performance.now() - l.born) / 1400, 0, 1) : 1);
    if (bright <= 0) return;

    // Pad: an ellipse with a notch, lit from the upper right.
    const padIn = (x: number, y: number) => {
      const dx = (x - l.x) / R, dy = (y - l.y) / ry, d = Math.hypot(dx, dy);
      if (d > 1) return false;
      const a = Math.atan2(dy, dx) - l.notch;
      return !(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < .32 && d > .2);
    };
    const padColor = (x: number, y: number) => {
      const dx = (x - l.x) / R, dy = (y - l.y) / ry, d = Math.min(1, Math.hypot(dx, dy));
      const a = Math.atan2(dy, dx) - l.notch;
      let col = mix(PAD, PAD_L, clamp(dx * .35 - dy * .45 + .15, 0, 1) * .8);
      col = mix(col, PAD_D, clamp(dy * .5, 0, .5));
      if (d > .82) col = mix(col, PAD_L, .3);
      // Faint veins radiating from the center of the pad (they turn with it).
      if (d > .3 && Math.abs(Math.sin((a + l.seed) * 3)) < .14) col = mix(col, PAD_D, .45);
      return col;
    };

    // Flower: the hand-drawn sprite, placed at the lily's exact position and sampled
    // rather than snapped to whole cells. 1 petal tips (moonlit), 2 petals,
    // 3 inner petals, 4 blush at the base, 5 shadowed base.
    let flowerAt: ((x: number, y: number) => RGB | null) | null = null;
    let fTop = Infinity;
    if (l.flower) {
      const sprite = LILY_SPRITES[l.seed % LILY_SPRITES.length];
      const pal = LILY_PALETTES[Math.floor(l.seed / LILY_SPRITES.length) % LILY_PALETTES.length];
      const shades: Record<string, RGB> = {
        '1': pal.H, '2': pal.L, '3': mix(pal.L, pal.P, .45), '4': pal.P, '5': pal.D,
      };
      const h = sprite.length, w = sprite[0].length;
      const fx0 = l.x - R * .05 - w * CELL / 2, fy0 = l.y - ry * .15 - (h - .5) * CELL;
      fTop = fy0;
      flowerAt = (x, y) => {
        const i = Math.floor((x - fx0) / CELL), j = Math.floor((y - fy0) / CELL);
        if (i < 0 || j < 0 || i >= w || j >= h) return null;
        const ch = sprite[j][i];
        if (ch === '.') return null;
        // Moonlight from the right: right-hand petals a touch brighter, left darker.
        const side = (i - (w - 1) / 2) / w;
        const col = shades[ch];
        return side > 0 ? mix(col, pal.H, side * .5) : mix(col, pal.D, -side * .35);
      };
    }

    const r0 = Math.floor(Math.min(l.y - ry, fTop) / CELL), r1 = Math.floor((l.y + ry) / CELL);
    const c0 = Math.floor((l.x - R) / CELL), c1 = Math.floor((l.x + R) / CELL);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (c < 0 || c >= cols || r < 0) continue;
      const x = (c + .5) * CELL, y = (r + .5) * CELL;
      let pCov = 0, fCov = 0, fr = 0, fg = 0, fb = 0;
      for (const [ox, oy] of SUB) {
        const sx = x + ox * CELL, sy = y + oy * CELL;
        if (padIn(sx, sy)) pCov++;
        const f = flowerAt?.(sx, sy);
        if (f) { fCov++; fr += f[0]; fg += f[1]; fb += f[2]; }
      }
      if (!pCov && !fCov) continue;
      const glyph = EDGE_GLYPHS[Math.floor(hash(c, r) * EDGE_GLYPHS.length)];
      if (fCov) {
        const fcol: RGB = [fr / fCov, fg / fCov, fb / fCov];
        if (fCov === 4) put(c, r, mix(BLACK, fcol, bright));
        // Partly over the pad: blend the petal into the leaf instead of leaving a hole.
        else if (pCov) put(c, r, mix(BLACK, mix(padColor(x, y), fcol, fCov / 4 + .15), bright));
        else put(c, r, mix(BLACK, fcol, bright * (.55 + .1 * fCov)), glyph);
      } else if (pCov === 4) {
        put(c, r, mix(BLACK, padColor(x, y), bright));
      } else {
        put(c, r, mix(BLACK, padColor(x, y), bright * (.55 + .1 * pCov)), glyph);
      }
    }
  };

  // Lilies (and their ripples) darken around and behind the page's text so they
  // don't compete with it. Text boxes are kept in this canvas's coordinates.
  let textBoxes: { l: number; t: number; r: number; b: number }[] = [];
  let aboutTop = 0;
  let aboutBox: { l: number; t: number; r: number; b: number } | null = null;
  const TEXT_PAD = CELL * 10;
  // Around the About line the water is completely black for this margin, then
  // eases back.
  const ABOUT_PAD = CELL * 8;
  const refreshText = () => {
    const top = wrap.getBoundingClientRect().top;
    const about = document.querySelector('#about p');
    if (about) {
      const range = document.createRange();
      range.selectNodeContents(about);
      const box = range.getBoundingClientRect();
      aboutTop = box.top - top;
      aboutBox = { l: box.left, t: box.top - top, r: box.right, b: box.bottom - top };
    }
    textBoxes = Array.from(document.querySelectorAll('.blossom-content h2, .blossom-content h3, .blossom-content p, .blossom-content .blossom-meta'))
      .map(el => {
        // Measure the text itself, not the full width of its block.
        const range = document.createRange();
        range.selectNodeContents(el);
        const b = range.getBoundingClientRect();
        return { l: b.left, t: b.top - top, r: b.right, b: b.bottom - top };
      })
      .filter(b => b.r > b.l);
    // The page can grow or shrink after load (fonts, content moving), so rebuild the
    // edge plants to fit it.
  };
  const textDim = (c: number, r: number) => {
    const x = (c + .5) * CELL, y = (r + .5) * CELL;
    let d = Infinity;
    for (const b of textBoxes) {
      const dx = Math.max(b.l - x, 0, x - b.r), dy = Math.max(b.t - y, 0, y - b.b);
      d = Math.min(d, Math.hypot(dx, dy));
      if (d === 0) break;
    }
    // Stay fully dark for a little margin around the text before easing back.
    const k = clamp((d - CELL * 2) / TEXT_PAD, 0, 1), s = k * k * (3 - 2 * k);
    // Behind text a lily keeps 18% of its brightness, easing back to full nearby.
    let f = .18 + .82 * s;
    if (aboutBox) {
      const dx = Math.max(aboutBox.l - x, 0, x - aboutBox.r), dy = Math.max(aboutBox.t - y, 0, y - aboutBox.b);
      const k2 = clamp((Math.hypot(dx, dy) - ABOUT_PAD) / TEXT_PAD, 0, 1);
      f = Math.min(f, k2 * k2 * (3 - 2 * k2));
    }
    return f;
  };
  const dimmed = (c: number, r: number, color: RGB): RGB => {
    const f = textDim(c, r);
    return f >= 1 ? color : mix(BLACK, color, f);
  };

  const drawWaterLife = (t: number, solid: (c: number, r: number, color: RGB, glyph?: string) => void,
    fringe: (c: number, r: number, color: RGB, glyph: string) => void, vy0: number, vy1: number) => {
    const drawHeronRings = () => {
      for (const ring of heron.rings) {
        const age = t - ring.t0;
        if (age < 0) continue;
        const k = age / ring.life, fade = (1 - k) ** 1.4;
        for (let n = 0; n < 2; n++) {
          // A second, fainter ring follows the first.
          const R = CELL * ring.size * (1.2 + age * 4 - n * 2.6);
          if (R <= CELL * .8) continue;
          const steps = Math.ceil(R * .9 / CELL) * 2 + 8;
          for (let i = 0; i < steps; i++) {
            const a = i / steps * Math.PI * 2;
            const x = ring.x + Math.cos(a) * R, y = ring.y + CELL * .4 + Math.sin(a) * R * .3;
            const cc = Math.floor(x / CELL), r = Math.floor(y / CELL);
            if (cc < 0 || cc >= cols || r < 0) continue;
            // Brighter on the side facing the moon, and broken up a little.
            if (hash(cc * 1.7 + n, r + ring.t0) < .18) continue;
            const lit = .7 + .3 * Math.max(0, Math.cos(a + .6));
            fringe(cc, r, mix(BLACK, RIPPLE, .95 * fade * lit * (n ? .6 : 1)), n || k > .5 ? '-' : '=');
          }
        }
      }
    };

    const drawHeron = () => {
      const c = heron, u = CELL * 2.4, d = c.dir, X = c.x, Y = c.y;
      const wading = c.alt < 1;
      // The same wind that sways the tree and plants lifts the heron's plumes.
      const gust = Math.sin(t * .7) * .7 + Math.sin(t * .31 + 1.3) * .3;
      // Drawn like the swaying plants and tree: each point lands on the cell it covers
      // most, and neighbors it partly covers get a dim glyph, so the heron glides
      // between cells instead of hopping. Its cells are gathered first so it can get a
      // thin dark outline that keeps it apart from the ripples and plants behind it.
      const own = new Map<number, RGB>();
      const edge = new Map<number, [RGB, string]>();
      const softOwn = (x: number, y: number, col: RGB) => {
        const fx = x / CELL - .5, fy = y / CELL - .5, c0 = Math.floor(fx), r0 = Math.floor(fy), ax = fx - c0, ay = fy - r0;
        const opts: [number, number, number][] = [[c0, r0, (1 - ax) * (1 - ay)], [c0 + 1, r0, ax * (1 - ay)], [c0, r0 + 1, (1 - ax) * ay], [c0 + 1, r0 + 1, ax * ay]];
        let best = opts[0];
        for (const o of opts) if (o[2] > best[2]) best = o;
        for (const o of opts) {
          const [cc, r, w] = o;
          if (cc < 0 || cc >= cols || r < 0) continue;
          const k = r * cols + cc;
          if (o === best) own.set(k, col);
          else if (w > .22 && !edge.has(k)) edge.set(k, [mix(BLACK, col, .25 + w * .7), SOFT_GLYPHS[Math.floor(hash(cc, r) * SOFT_GLYPHS.length)]]);
        }
      };
      // While wading, everything above the water is mirrored below it, broken up.
      const pt = (x: number, y: number, col: RGB) => {
        softOwn(x, y, col);
        if (!wading) return;
        const k = Y - y;
        if (k <= 0 || k > u * 10) return;
        const r = Math.floor((Y + k * .9) / CELL);
        if (hash(Math.floor(x / CELL) * 3.1 + r, Math.floor(t * 2.5)) < .35) return;
        const cc = Math.floor((x + Math.sin(r * .9 + t * 1.6) * CELL * .8) / CELL);
        if (cc >= 0 && cc < cols) fringe(cc, r, mix(BLACK, col, .3 * (1 - k / (u * 10))), '-');
      };
      const line = (x0: number, y0: number, x1: number, y1: number, col: (q: number) => RGB, stepK = .5) => {
        const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (CELL * stepK)));
        for (let i = 0; i <= n; i++) { const q = i / n; pt(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, col(q)); }
      };
      // A curved line through a control point, for plumes, neck and wings.
      const curve = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, col: (q: number) => RGB, stepK = .5) => {
        const n = Math.max(3, Math.ceil((Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy)) / (CELL * stepK)));
        for (let i = 0; i <= n; i++) {
          const q = i / n, a = 1 - q;
          pt(a * a * x0 + 2 * a * q * cx + q * q * x1, a * a * y0 + 2 * a * q * cy + q * q * y1, col(q));
        }
      };
      // The body: a long teardrop tipped up at the front. Blue-grey above, lit by
      // the moon along the back, paler at the breast, with layered wing coverts,
      // dark folded flight feathers at the rear and a black patch at the shoulder.
      const body = (bx: number, by: number, rx: number, ry: number, tilt: number, folded: boolean) => {
        const ca = Math.cos(tilt), sa = Math.sin(tilt);
        const at = (lx: number, ly: number): [number, number] => [bx + (lx * ca - ly * sa) * d, by + lx * sa + ly * ca];
        for (let ly = -ry; ly <= ry; ly += CELL * .5) for (let lx = -rx; lx <= rx; lx += CELL * .5) {
          // Narrower toward the tail.
          const taper = lx < 0 ? 1 + lx / rx * .35 : 1;
          if ((lx / rx) ** 2 + (ly / (ry * taper)) ** 2 > 1) continue;
          const v = (ly / (ry * taper) + 1) / 2, front = lx / rx;
          let col = v < .3 ? mix(HERON_BACK_L, HERON_BACK, v / .3) : mix(HERON_BACK, HERON_BACK_D, (v - .3) / .7);
          if (front > .25 && v > .45) col = mix(HERON_PALE, HERON_BACK, clamp((v - .45) * 1.2 - (front - .25), 0, .8));
          // The belly is white below the breast; a dark stripe runs along the flank.
          if (front > -.1 && v > .82) col = mix(HERON_WHITE, HERON_PALE, (1 - front) * .5);
          if (folded && front > -.45 && front < .6 && Math.abs(v - .7) < .07) col = HERON_BLACK;
          // A little feather texture, so the grey isn't flat.
          const [x, y] = at(lx, ly);
          pt(x, y, mix(col, hash(Math.floor(x / CELL), Math.floor(y / CELL)) < .5 ? HERON_BACK_D : HERON_BACK_L, .08));
        }
        if (!folded) return;
        // Short grey tail feathers under the folded wing.
        for (let j = 0; j < 2; j++) {
          const [x0, y0] = at(-rx * .8, ry * (.25 + j * .25)), [x1, y1] = at(-rx * 1.1, ry * (.55 + j * .3));
          line(x0, y0, x1, y1, () => mix(HERON_BACK, HERON_BACK_D, .3 + j * .3));
        }
        // Rows of wing coverts, each feather a light body with a dark scalloped tip.
        for (let j = 0; j < 5; j++) {
          const ly = -ry * .6 + j * CELL * .65, x0 = rx * .5 - j * u * .3, x1 = -rx * .75;
          for (let lx = x0, k = 0; lx >= x1; lx -= CELL * .5, k++) {
            const [x, y] = at(lx, ly + Math.sin(k * .9 + j) * CELL * .15);
            pt(x, y, (k + j) % 3 === 2 ? HERON_BACK_D : mix(HERON_BACK_L, HERON_BACK, .2 + j * .17));
          }
        }
        // Dark flight feathers folded along the rear, reaching past the tail.
        for (let j = 0; j < 3; j++) {
          const [x0, y0] = at(-rx * .2, ry * (.05 + j * .25)), [x1, y1] = at(-rx * 1.25, ry * (.3 + j * .2));
          line(x0, y0, x1, y1, q => mix(HERON_BACK_D, HERON_FLIGHT, .4 + q * .6));
        }
        // Long pale plumes off the back, drooping over the tail and lifting in the wind.
        for (let j = 0; j < 3; j++) {
          const [x0, y0] = at(rx * .1 - j * u * .4, -ry * .85);
          const [x1, y1] = at(-rx * 1.35 - j * u * .2, -ry * .1 + j * CELL * .4);
          const lift = gust * CELL * (1.2 + j * .3);
          curve(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2 - CELL * 1.2 - lift * .5, x1 - lift * .3 * d, y1 - lift, q => mix(HERON_BACK_L, HERON_PALE, q * .6));
        }
        // The black shoulder patch where the wing meets the breast.
        for (const [lx, ly] of [[.7, .15], [.62, .35], [.78, .3], [.68, .5], [.56, .2]] as [number, number][]) {
          const [x, y] = at(rx * lx, ry * ly);
          pt(x, y, HERON_BLACK);
        }
      };
      // The head: a white face and crown, a black stripe running back from above the
      // eye into a crest of long plumes that sway, a yellow eye with a dark pupil,
      // yellow skin in front of the eye, and the dagger bill: upper and lower halves
      // meeting at a sharp tip, with the gape line between them at the base.
      const head = (hx: number, hy: number, ang: number, hd: number) => {
        for (let oy = -u * .55; oy <= u * .55; oy += CELL * .45) for (let ox = -u * .85; ox <= u * .8; ox += CELL * .45) {
          if ((ox / (u * .85)) ** 2 + (oy / (u * .55)) ** 2 > 1) continue;
          pt(hx + ox * hd, hy - u * .3 + oy, oy > u * .25 ? HERON_PALE : HERON_WHITE);
        }
        for (const off of [0, CELL * .45]) line(hx + u * .5 * hd, hy - u * .62 + off, hx - u * .95 * hd, hy - u * .68 + off, () => HERON_BLACK, .45);
        pt(hx + u * .4 * hd, hy - u * .32, HERON_EYE);
        pt(hx + u * .4 * hd + CELL * .5 * hd, hy - u * .32, HERON_BLACK);
        pt(hx + u * .68 * hd, hy - u * .28, mix(HERON_BILL, HERON_WHITE, .45));
        const sway = gust * CELL * 1.6;
        for (let j = 0; j < 3; j++) {
          const sx = hx - u * .9 * hd, sy = hy - u * (.68 - j * .12);
          const len = u * (2.8 - j * .6);
          curve(sx, sy, sx - len * .5 * hd, sy - CELL * .4 + j * CELL * .5, sx - len * hd - sway * .4 * hd, sy + CELL * (.8 + j * 1.1) - sway * .5,
            q => mix(HERON_BLACK, HERON_STREAK, q * .6), .45);
        }
        const bx = Math.cos(ang) * hd, by = Math.sin(ang), px = -by * hd, py = bx * hd;
        const L = u * 3.1, ox = hx + u * .72 * hd, oy = hy - u * .42, depth = u * .42;
        for (let f = 0; f <= 1.001; f += .25) {
          const x0 = ox + px * depth * f, y0 = oy + py * depth * f;
          const gape = Math.abs(f - .5) < .01;
          line(x0, y0, ox + bx * L, oy + by * L, q => {
            if (gape && q < .4) return HERON_BILL_D;
            const base = mix(HERON_BILL_D, HERON_BILL, Math.min(1, q * 1.8));
            return f > .5 ? mix(base, HERON_BILL_D, .3) : f === 0 ? mix(base, HERON_WHITE, .15) : base;
          }, .45);
        }
      };

      if (wading) {
        const bob = Math.abs(Math.sin(c.phase)) * u * .25;
        // Long legs bending backward at the ankle; feathered at the top. The stepping
        // foot lifts and swings forward. Below the water they bend and fade.
        const hipX = X - u * .4 * d, hipY = Y - u * 6.4 + bob;
        for (const s of [1, -1]) {
          const sw = Math.sin(c.phase) * s, lift = Math.max(0, Math.cos(c.phase) * s) * u * 1.4 * (c.state === 'walk' ? 1 : 0);
          const footX = X + (sw * 1.3 + s * .55) * u * d, footY = Y - lift;
          const kneeX = (hipX + footX) / 2 - u * .5 * d, kneeY = (hipY + footY) / 2 + u * .3;
          // Feathered thigh, bare shin, a knobbly joint, then the scaled lower leg.
          line(hipX, hipY, kneeX, kneeY, q => q < .3 ? HERON_BACK_D : HERON_LEG);
          line(hipX + CELL * .5 * d, hipY, hipX + (kneeX - hipX) * .35 + CELL * .5 * d, hipY + (kneeY - hipY) * .35, () => HERON_BACK);
          pt(kneeX, kneeY, mix(HERON_LEG, HERON_WHITE, .25));
          pt(kneeX - CELL * .5 * d, kneeY, mix(HERON_LEG, HERON_LEG_D, .3));
          line(kneeX, kneeY, footX, footY, q => Math.floor(q * 12) % 2 ? mix(HERON_LEG, HERON_LEG_D, q) : mix(HERON_LEG, HERON_LEG_D, .35 + q * .5));
          // Long toes spread when the foot is lifted clear of the water.
          if (lift > u * .4) {
            line(footX, footY, footX + u * .9 * d, footY + u * .35, () => HERON_LEG_D);
            line(footX, footY, footX + u * .3 * d, footY + u * .6, () => HERON_LEG_D);
            line(footX, footY, footX - u * .6 * d, footY + u * .2, () => HERON_LEG_D);
          }
          if (lift < u * .3) {
            for (let k = 1; k <= 3; k++) {
              const cc = Math.floor((footX - k * CELL * .3 * d + Math.sin(t * 2 + k) * CELL * .5) / CELL), r = Math.floor((Y + k * CELL) / CELL);
              if (cc >= 0 && cc < cols) fringe(cc, r, mix(BLACK, HERON_LEG, .4 / k), ':');
            }
            // The water bunches up against each leg.
            for (let k = -1; k <= 1; k++) {
              const cc = Math.floor((footX + k * CELL) / CELL), r = Math.floor((Y + CELL * .4) / CELL);
              if (cc >= 0 && cc < cols) fringe(cc, r, mix(BLACK, RIPPLE, k ? .35 : .5), '-');
            }
          }
        }
        const bx = X - u * .3 * d, by = Y - u * 7.9 + bob;
        const n = clamp(c.neck, -.2, 1);
        // Feeding, the body tips forward too.
        body(bx, by, u * 3.2, u * 1.35, -.32 + n * .3, true);
        // The neck: a tight S at rest, stretching down to the water to feed. White
        // at the back, with a column of black streaks down the front.
        const sx = bx + u * 2.4 * d, sy = by - u * 1.1 + n * u * .5;
        const hx = X + u * (2.6 + n * 4.6) * d, hy = Y + bob * (1 - n) - u * (14.4 - n * 13.6);
        // At rest the neck juts forward from the shoulders, kinks back, then forward
        // again to the head; feeding, it straightens out toward the water.
        const rest = 1 - clamp(n * 1.6, 0, 1);
        const k1x = sx + u * (1 + rest * 1.8) * d, k1y = sy - u * (.6 + n * .4);
        const k2x = hx - u * (rest * 2.6 - (1 - rest) * .6) * d, k2y = hy + u * (1 + rest * 1.6);
        const m = Math.max(8, Math.ceil(Math.hypot(hx - sx, hy - sy) * 1.4 / (CELL * .45)));
        for (let i = 0; i <= m; i++) {
          const q = i / m, a = 1 - q;
          // A cubic curve gives the heron's S-shaped neck.
          const x = a * a * a * sx + 3 * a * a * q * k1x + 3 * a * q * q * k2x + q * q * q * hx;
          const y = a * a * a * sy + 3 * a * a * q * k1y + 3 * a * q * q * k2y + q * q * q * hy;
          // Thick at the shoulders, slimmer up toward the head. The back of the neck is
          // soft grey-white, the middle white, and two rows of dark streaks run down
          // the front.
          const w = u * (q < .25 ? .55 : .55 - (q - .25) * .25);
          pt(x - w * d, y, mix(HERON_PALE, HERON_WHITE, .2 + q * .6));
          pt(x, y, HERON_WHITE);
          pt(x + w * d, y + CELL * .15, q > .12 && q < .85 && i % 2 ? HERON_STREAK : mix(HERON_WHITE, HERON_PALE, .3));
          if (q > .2 && q < .7 && i % 3 === 0) pt(x + w * .45 * d, y, mix(HERON_STREAK, HERON_PALE, .35));
        }
        // Pale plumes hanging from the base of the neck over the breast.
        for (let j = 0; j < 3; j++) {
          const x0 = sx + u * (.5 + j * .15) * d, y0 = sy + u * (.2 + j * .2);
          const sway = gust * CELL * (.8 + j * .3);
          curve(x0, y0, x0 + u * .5 * d + sway * .3, y0 + u * .9, x0 + u * .1 * d + sway, y0 + u * (1.6 + j * .3), q => mix(HERON_WHITE, HERON_PALE, q), .45);
        }
        const hd = c.state === 'look' ? c.head : d;
        head(hx, hy, .18 + n * 1.2, hd);
      } else {
        // In flight a heron pulls its neck back into its shoulders, trails its legs
        // far behind, and beats broad, bowed wings slowly: grey coverts in front,
        // black flight feathers along the trailing edge.
        const bx = X, by = Y - u * 8.2 - c.alt, f = Math.sin(c.flap);
        body(bx, by, u * 2.8, u * 1, 0, false);
        // Neck tucked in a low bulge under the head.
        curve(bx + u * 2 * d, by - u * .2, bx + u * 3.6 * d, by + u * 1.3, bx + u * 3 * d, by - u * .9, q => mix(HERON_PALE, HERON_WHITE, q));
        head(bx + u * 3.2 * d, by - u * 1.1, .06, d);
        line(bx - u * 2.4 * d, by + u * .4, bx - u * 7.2 * d, by + u * .9, () => HERON_LEG);
        line(bx - u * 7.2 * d, by + u * .9, bx - u * 7.9 * d, by + u * .6, () => HERON_LEG_D);
        for (const side of [1, -1]) {
          const reach = side === 1 ? 1 : .7, rootX = bx + u * .6 * d, rootY = by - u * .5;
          for (let s = 0; s < 8; s++) {
            const span = u * (6.2 - Math.abs(s - 2.5) * .5) * reach;
            const tipX = rootX - u * (-.6 + s * .75) * d, tipY = rootY - f * side * span + Math.abs(f) * u * .8;
            const midX = (rootX + tipX) / 2 - u * .3 * d, midY = (rootY + tipY) / 2 - side * u * .5 * Math.sign(f || 1);
            curve(rootX - u * s * .45 * d, rootY, midX, midY, tipX, tipY, q => {
              if (s >= 5 || q > .7) return mix(HERON_FLIGHT, HERON_BACK_D, side === 1 ? .2 : 0);
              return mix(HERON_BACK_L, HERON_BACK, q + (side === 1 ? 0 : .5));
            }, .45);
          }
        }
        // Its shadow skims the water below.
        for (let k = -4; k <= 4; k++) {
          const cc = Math.floor((X + k * CELL) / CELL), r = Math.floor((Y + CELL * .5) / CELL);
          if (cc >= 0 && cc < cols && hash(cc, r + Math.floor(t * 3)) > .4) fringe(cc, r, mix(BLACK, RIPPLE, .2), '-');
        }
      }
      own.forEach((col, k) => {
        const cc = k % cols, r = Math.floor(k / cols);
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nc = cc + ox, nr = r + oy, nk = nr * cols + nc;
          if (nc >= 0 && nc < cols && nr >= 0 && !own.has(nk) && !edge.has(nk)) solid(nc, nr, BLACK);
        }
      });
      edge.forEach(([col, g], k) => { if (!own.has(k)) solid(k % cols, Math.floor(k / cols), col, g); });
      own.forEach((col, k) => solid(k % cols, Math.floor(k / cols), col));
    };

    // ---- Cattail bundles ----
    // Five short, full bundles of cattails in the empty space beside the text, as far
    // apart as possible: alternating left and right, evenly spaced from the About
    // heading down to the bottom of the page. Drawn like the other swaying plants:
    // soft sub-cell edges, moving more toward their tips in the same wind as the tree.
    const soft = (x: number, y: number, color: RGB) => {
      const fx = x / CELL - .5, fy = y / CELL - .5, c0 = Math.floor(fx), r0 = Math.floor(fy), ax = fx - c0, ay = fy - r0;
      const opts: [number, number, number][] = [[c0, r0, (1 - ax) * (1 - ay)], [c0 + 1, r0, ax * (1 - ay)], [c0, r0 + 1, (1 - ax) * ay], [c0 + 1, r0 + 1, ax * ay]];
      let best = opts[0];
      for (const o of opts) if (o[2] > best[2]) best = o;
      for (const o of opts) {
        const [c, r, w] = o;
        if (c < 0 || c >= cols || r < 0) continue;
        if (o === best) solid(c, r, color);
        else if (w > .22) fringe(c, r, mix(BLACK, color, .25 + w * .7), SOFT_GLYPHS[Math.floor(hash(c, r) * SOFT_GLYPHS.length)]);
      }
    };
    const gust = Math.sin(t * .7) * .7 + Math.sin(t * .31 + 1.3) * .3;
    const drawBundle = (bx: number, by: number, seed: number) => {
      const H = CELL * (14 + hash(seed, 1) * 3);
      const n = 22 + Math.floor(hash(seed, 2) * 6);
      // Leaf blades first (behind), then the stalks with their brown heads in front.
      const parts = Array.from({ length: n }, (_, i) => ({ i, head: hash(seed, i * 3 + 5) < .32 }))
        .sort((a, b) => Number(a.head) - Number(b.head));
      for (const { i, head } of parts) {
        const r = (k: number) => hash(seed * 7.3 + i * 1.7, k);
        const dx = (r(1) - .5) * CELL * 9;
        const h = H * (head ? .75 + r(2) * .3 : .45 + r(2) * .55);
        const lean = dx / CELL * .06 + (r(3) - .5) * .14;
        // Blades arch outward and droop a little at the tip; stalks stay straight.
        const arch = head ? 0 : Math.sign(dx || 1) * (.35 + r(4) * .6);
        const ph = r(5) * 6.28;
        const sway = (gust * .75 + Math.sin(t * .9 + ph) * .25) * CELL * (head ? 1.1 : 1.5);
        const headStart = h * .62, headEnd = h * .88;
        for (let k = 0; k <= h; k += CELL * .7) {
          const q = k / h;
          const x = bx + dx + lean * k + arch * q * q * h * .55 + sway * q * q;
          const y = by - k + (head ? 0 : Math.abs(arch) * q ** 3 * h * .25);
          if (head && k >= headStart && k <= headEnd) {
            // The brown seed head: two cells wide, moonlit on its right side.
            const hq = (k - headStart) / (headEnd - headStart);
            const shade = mix(CATTAIL_D, CATTAIL, clamp(Math.sin(hq * Math.PI) * 1.4, 0, 1));
            soft(x - CELL * .45, y, shade);
            soft(x + CELL * .45, y, mix(shade, CATTAIL_L, .55));
          } else if (head && k > headEnd) {
            soft(x, y, mix(CATTAIL_SPIKE, LEAF_G, .2));
          } else {
            // Dark where it leaves the water, lighter toward a moonlit tip.
            let col = head ? mix(LEAF_D, LEAF_G, q * 1.2) : (q > .7 ? mix(LEAF_G, REED_L, (q - .7) * 2.5) : mix(LEAF_D, LEAF_G, q / .7));
            if (q < .1) col = mix(BLACK, col, .45 + q * 5);
            soft(x, y, col);
          }
        }
      }
      // A broken, wobbling reflection below the waterline, and ripples around the base.
      for (let k = CELL; k <= H * .5; k += CELL) {
        const y = by + k, r = Math.floor(y / CELL);
        for (let j = -4; j <= 4; j++) {
          if (hash(seed * 3 + r + j, Math.floor(t * 2)) < .35) continue;
          const c = Math.floor((bx + j * CELL + Math.sin(r * .7 + t * 1.4 + seed) * CELL * .7) / CELL);
          if (c >= 0 && c < cols) fringe(c, r, mix(BLACK, LEAF_G, .3 * (1 - k / (H * .5))), '-');
        }
      }
      for (let j = -8; j <= 8; j++) {
        const c = Math.floor((bx + j * CELL) / CELL), r = Math.floor((by + CELL * (1.3 + Math.abs(j) * .12)) / CELL);
        if (c >= 0 && c < cols && hash(c + seed, r + Math.floor(t * 1.2)) > .4) fringe(c, r, mix(BLACK, RIPPLE, .3 * (1 - Math.abs(j) / 9)), '-');
      }
    };
    const bundles: [number, number][] = [];
    {
      // The first bundle stands clear of the black margin around the About line
      // (a bundle reaches about 17 cells up from its base).
      const aboutClearBelow = aboutBox ? aboutBox.b + ABOUT_PAD + TEXT_PAD * .5 + CELL * 17 : aboutTop + CELL * 12;
      const y0 = Math.max(waterTop + CELL * 30, aboutClearBelow), y1 = pageBottom() - CELL * 8;
      if (y1 > y0) for (let i = 0; i < 5; i++) {
        const y = y0 + (y1 - y0) * i / 4, left = i % 2 === 0;
        // The empty margin beside the text at this height.
        let textL = Infinity, textR = -Infinity;
        for (const b of textBoxes) if (b.b > y - 220 && b.t < y + 120) { textL = Math.min(textL, b.l); textR = Math.max(textR, b.r); }
        if (textL === Infinity) for (const b of textBoxes) { textL = Math.min(textL, b.l); textR = Math.max(textR, b.r); }
        if (textL === Infinity) { textL = W * .2; textR = W * .8; }
        const room = left ? textL : W - textR;
        if (room < CELL * 14) continue;
        const off = clamp(room * .45, CELL * 7, room - CELL * 8);
        bundles.push([left ? off : W - off, y]);
      }
    }

    // Plants and lilies share the water: whatever sits lower on the page (nearer the
    // viewer) is drawn in front, so lilies drift among the plants rather than over them.
    const items: [number, () => void][] = [];
    bundles.forEach(([x, y], i) => {
      if (y - CELL * 20 > vy1 || y + CELL * 12 < vy0) return;
      items.push([y, () => drawBundle(x, y, i * 17 + 3)]);
    });
    drawHeronRings();
    if (heron.ready && heron.y - CELL * 64 < vy1 && heron.y + CELL * 20 > vy0) items.push([heron.y, drawHeron]);
    for (const l of lilies) {
      const R = lilyR(l);
      if (l.y - R * 2 > vy1 || l.y + R < vy0) continue;
      items.push([l.y + R * .42, () => drawLily(l, solid)]);
    }
    items.sort((a, b) => a[0] - b[0]);
    for (const [, fn] of items) fn();
  };

  // Lilies below the bridge canvas go on the fixed overlay, on the same cell grid.
  const drawLilyOverlay = () => {
    if (!octx) return;
    octx.clearRect(0, 0, VW, VH);
    const top = wrap.getBoundingClientRect().top, cells = new Map<number, Cell>();
    const put = (c: number, r: number, color: RGB, glyph?: string) => {
      const sy = top + r * CELL;
      if (r >= rows && sy > -CELL && sy < VH) cells.set(r * cols + c, { color: dimmed(c, r, color), glyph });
    };
    const t = reduce ? 0 : now();
    // Ripples first, so no lily's ripple is drawn over another lily.
    for (const l of lilies) drawLilyRipple(l, t, put);
    const fringe = new Map<number, Cell>();
    drawWaterLife(t, put, (c, r, color, glyph) => {
      const sy = top + r * CELL;
      if (r >= rows && sy > -CELL && sy < VH) fringe.set(r * cols + c, { color: dimmed(c, r, color), glyph });
    }, -top - CELL, VH - top + CELL);
    fringe.forEach((v, k) => { if (!cells.has(k)) cells.set(k, v); });
    paint(octx, cells, top);
  };
  const sizeOverlay = () => {
    if (!lilyCv || !octx) return;
    const d = devicePixelRatio || 1;
    VW = innerWidth; VH = innerHeight;
    lilyCv.width = Math.round(VW * d); lilyCv.height = Math.round(VH * d);
    octx.setTransform(d, 0, 0, d, 0, 0);
  };

  const start = performance.now();
  const now = () => (performance.now() - start) / 1000;

  layout();
  sizeOverlay();
  refreshText();
  seedLilies();
  updateHeron(0, 0);
  draw(0);
  drawLilyOverlay();

  let rt: ReturnType<typeof setTimeout> | undefined;
  const onResize = () => {
    clearTimeout(rt);
    rt = setTimeout(() => { layout(); sizeOverlay(); refreshText(); draw(reduce ? 0 : now()); drawLilyOverlay(); }, 120);
  };
  addEventListener('resize', onResize);
  // With motion reduced there is no loop, so redraw the overlay as the page scrolls.
  const onScroll = () => { if (reduce) drawLilyOverlay(); };
  addEventListener('scroll', onScroll, { passive: true });

  // Text can shift after load (fonts, the content being pulled up), so re-measure now and then.
  const textTimer = setInterval(refreshText, 500);

  // ---- Pointing at the pond ----
  // The canvases ignore the pointer (so the text stays selectable), so the pond
  // hit-tests the pointer itself: the heron, and lilies that carry a visitor's note.
  // Pointing right at the text doesn't count, and neither do links or buttons.
  const pondAt = (cx: number, cy: number, target: EventTarget | null): PondHover | null => {
    if (target instanceof Element && target.closest('a, button, input, textarea, select, label, .lily-dialog, .lily-tip')) return null;
    const top = wrap.getBoundingClientRect().top, x = cx, y = cy - top;
    // Right on top of the words the pointer is for reading, not the pond.
    if (textDim(Math.floor(x / CELL), Math.floor(y / CELL)) < .2) return null;
    if (heron.ready && heronOpen) {
      const u = CELL * 2.4, bodyY = heron.y - heron.alt;
      if (Math.abs(x - heron.x) < u * 5.5 && y > bodyY - u * 16 && y < heron.y + u * .8) return { kind: 'heron' };
    }
    let best: Lily | null = null, bestD = Infinity;
    for (const l of lilies) {
      if (!l.note) continue;
      const R = lilyR(l), ry = R * .42;
      const dx = (x - l.x) / R, dy = (y - (l.y - ry * .6)) / (ry * 2.2);
      const d = Math.hypot(dx, dy);
      if (d < 1.1 && d < bestD) { best = l; bestD = d; }
    }
    return best ? { kind: 'note', note: best.note! } : null;
  };
  let heronOpen = true;
  const setHeronOpen = (open: boolean) => { heronOpen = open; };
  let pointer: { x: number; y: number; target: EventTarget | null } | null = null;
  let hovered: PondHover | null = null, pinned = false;
  const sameHover = (a: PondHover | null, b: PondHover | null) =>
    a?.kind === b?.kind && (a?.kind !== 'note' || (b?.kind === 'note' && a.note.id === b.note.id));
  const updateHover = () => {
    if (!pointer || pinned) return;
    const h = pondAt(pointer.x, pointer.y, pointer.target);
    document.body.style.cursor = h ? 'pointer' : '';
    if (!sameHover(h, hovered) || h) hooks.onHover?.(h, pointer.x, pointer.y, false);
    hovered = h;
  };
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    pointer = { x: e.clientX, y: e.clientY, target: e.target };
    if (pinned) { pinned = false; }
    updateHover();
  };
  const onPointerLeave = () => {
    pointer = null;
    if (hovered && !pinned) { hovered = null; document.body.style.cursor = ''; hooks.onHover?.(null, 0, 0, false); }
  };
  const onClick = (e: MouseEvent) => {
    if (e.target instanceof Element && e.target.closest('.lily-dialog')) return;
    const h = pondAt(e.clientX, e.clientY, e.target);
    if (h?.kind === 'heron') { pinned = false; hooks.onHover?.(null, 0, 0, false); hooks.onHeronClick?.(); return; }
    // A tap on a lily pins its note open (there's no hover on a touch screen);
    // a tap anywhere else closes it.
    if (h) { pinned = true; hovered = h; hooks.onHover?.(h, e.clientX, e.clientY, true); return; }
    if (pinned || hovered) { pinned = false; hovered = null; hooks.onHover?.(null, 0, 0, false); }
  };
  addEventListener('pointermove', onPointerMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onPointerLeave);
  addEventListener('click', onClick);
  // The pond moves under a still pointer too.
  const hoverTimer = setInterval(updateHover, 120);

  // Visitors' lilies join the starting ones: one lily each, placed anywhere on the
  // water the first time they're seen. Lilies already on the pond stay where they are.
  const setNotes = (list: LilyNote[]) => {
    const seen = new Set<number>();
    notes = [...DEFAULT_LILIES, ...list].filter(n => !seen.has(n.id) && !!seen.add(n.id));
    const onPond = new Map(lilies.map(l => [l.note!.id, l]));
    lilies = notes.map(n => onPond.get(n.id) ?? anywhere(n));
  };
  const plantNote = (n: LilyNote) => {
    notes = [...notes.filter(o => o.id !== n.id), n];
    lilies = lilies.filter(l => l.note?.id !== n.id);
    const u = CELL * 2.4, top = wrap.getBoundingClientRect().top;
    // Set down in front of the heron if it's on screen; otherwise somewhere the
    // visitor can see it, beside the text.
    const heronVisible = heron.y > -top + CELL * 20 && heron.y < innerHeight - top - CELL * 4;
    let x = clamp(heron.x + heron.dir * u * 7, CELL * 8, W - CELL * 8), y = heron.y + CELL * 2;
    if (!heronVisible) {
      let textL = W * .2;
      for (const b of textBoxes) textL = Math.min(textL, b.l);
      x = clamp(textL / 2, CELL * 8, W - CELL * 8);
      y = -top + innerHeight * .6;
    }
    const l = lilyFor(n, x, y, heron.dir * 8, 4, -1);
    l.born = performance.now();
    lilies.push(l);
    // The heron lowers its head as if setting the lily down, and the water rings.
    if (heron.state !== 'fly') { heron.state = 'forage'; heron.timer = 2.2; }
    heronRing(x, y, 2.4, 3.6);
    heronRing(x, y, 1.4, 2.8);
  };

  let raf = 0, last = 0, lastDraw = 0;
  const tick = (ms: number) => {
    raf = requestAnimationFrame(tick);
    // Lilies move a little every frame (not in 20fps steps), and the overlay is
    // repainted every frame so they stay locked to the page while it scrolls.
    const dt = last ? Math.min(.1, (ms - last) / 1000) : 1 / 60;
    last = ms;
    const t = now();
    updateLilies(dt, t);
    updateHeron(dt, t);
    drawLilyOverlay();
    // The lake and bridge are heavier to paint, so they redraw at about 30fps.
    if (ms - lastDraw < 33) return;
    lastDraw = ms;
    const box = wrap.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) return;
    draw(t);
  };
  if (!reduce) raf = requestAnimationFrame(tick);

  const stop = () => {
    cancelAnimationFrame(raf);
    clearTimeout(rt);
    clearInterval(textTimer);
    clearInterval(hoverTimer);
    removeEventListener('resize', onResize);
    removeEventListener('scroll', onScroll);
    removeEventListener('pointermove', onPointerMove);
    document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    removeEventListener('click', onClick);
    document.body.style.cursor = '';
  };
  return Object.assign(stop, { setNotes, plantNote, setHeronOpen });
}
