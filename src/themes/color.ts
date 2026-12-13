/**
 * Colour maths for the theme (docs/foundations.md 3.9): read CSS tokens as real
 * colours, rotate hues in OKLCH, and move a colour's lightness until it meets
 * a WCAG 2 ratio and an APCA Lc target on a given background.
 * Pure functions apart from readToken, which needs the DOM.
 */

export interface Rgba {
  r: number; // 0–255
  g: number;
  b: number;
  a: number; // 0–1
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function toHex({ r, g, b, a }: Rgba): string {
  const h = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}${a < 1 ? h(a * 255) : ''}`;
}

/** Puts a translucent colour over an opaque background. */
export function over(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a;
  return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 };
}

let probe: HTMLElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;

/**
 * Resolves a CSS custom property (including color-mix() values) to RGBA by
 * letting the browser compute it and painting one pixel with the result.
 */
export function readToken(name: string): Rgba {
  if (!probe) {
    probe = document.createElement('i');
    probe.style.display = 'none';
    document.body.append(probe);
    ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  }
  probe.style.color = `var(${name})`;
  const css = getComputedStyle(probe).color;
  ctx!.clearRect(0, 0, 1, 1);
  ctx!.fillStyle = '#000';
  ctx!.fillStyle = css;
  ctx!.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx!.getImageData(0, 0, 1, 1).data;
  return { r, g, b, a: Math.round((a / 255) * 100) / 100 };
}

/* sRGB <-> OKLCH (Björn Ottosson's OKLab) */
const lin = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
// Clamped first: rotated hues can fall outside sRGB, and a negative base would give NaN.
const gam = (v: number) => {
  const c = clamp(v, 0, 1);
  return 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
};

export function toOklch({ r, g, b }: Rgba): [number, number, number] {
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, Bb), (Math.atan2(Bb, A) * 180) / Math.PI];
}

export function fromOklch([L, C, H]: [number, number, number]): Rgba {
  const h = (H * Math.PI) / 180;
  const A = C * Math.cos(h);
  const B = C * Math.sin(h);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return {
    r: gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    a: 1,
  };
}

export function rotateHue(c: Rgba, degrees: number): Rgba {
  const [L, C, H] = toOklch(c);
  return fromOklch([L, C, H + degrees]);
}

/* Contrast */
function luminance({ r, g, b }: Rgba) {
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function wcag(fg: Rgba, bg: Rgba): number {
  const a = luminance(fg) + 0.05;
  const b = luminance(bg) + 0.05;
  return Math.max(a, b) / Math.min(a, b);
}

/** APCA Lc (0.0.98G constants), as an absolute value. */
export function apca(fg: Rgba, bg: Rgba): number {
  const y = ({ r, g, b }: Rgba) => {
    const v = 0.2126729 * (r / 255) ** 2.4 + 0.7151522 * (g / 255) ** 2.4 + 0.072175 * (b / 255) ** 2.4;
    return v < 0.022 ? v + (0.022 - v) ** 1.414 : v;
  };
  const yt = y(fg);
  const yb = y(bg);
  if (Math.abs(yb - yt) < 0.0005) return 0;
  if (yb > yt) {
    const s = (yb ** 0.56 - yt ** 0.57) * 1.14;
    return s < 0.1 ? 0 : (s - 0.027) * 100;
  }
  const s = (yb ** 0.65 - yt ** 0.62) * 1.14;
  return s > -0.1 ? 0 : -(s + 0.027) * 100;
}

export interface Target {
  ratio: number;
  lc: number;
}

/**
 * Keeps the hue and chroma, and moves lightness away from the background in
 * small steps until both targets pass (or lightness runs out).
 */
export function ensureContrast(c: Rgba, bg: Rgba, target: Target): Rgba {
  const solid = c.a < 1 ? over(c, bg) : c;
  const passes = (x: Rgba) => wcag(x, bg) >= target.ratio && apca(x, bg) >= target.lc;
  if (passes(solid)) return solid;
  const [L, C, H] = toOklch(solid);
  const darker = toOklch(bg)[0] > 0.5;
  for (let i = 1; i <= 60; i++) {
    const next = fromOklch([clamp(L + (darker ? -0.01 : 0.01) * i, 0, 1), C, H]);
    if (passes(next)) return next;
  }
  return fromOklch([darker ? 0.15 : 0.95, C, H]);
}
