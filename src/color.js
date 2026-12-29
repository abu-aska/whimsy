const rgbCache = new Map();

export function hexToRgb(hex) {
  let rgb = rgbCache.get(hex);
  if (!rgb) {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, rgb);
  }
  return rgb;
}

export const mixRgb = (a, b, k) => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];

export const css = ([r, g, b], alpha = 1) =>
  alpha >= 1
    ? `rgb(${r | 0},${g | 0},${b | 0})`
    : `rgba(${r | 0},${g | 0},${b | 0},${alpha.toFixed(3)})`;

export const mixHex = (a, b, k) => css(mixRgb(hexToRgb(a), hexToRgb(b), k));

const NIGHT = hexToRgb('#161c3d');

// Returns a memoised function that tints a hex colour towards night blue.
export function makeShade(darkness, strength = 0.72) {
  const k = darkness * strength;
  const memo = new Map();
  return (hex) => {
    let out = memo.get(hex);
    if (!out) {
      out = css(mixRgb(hexToRgb(hex), NIGHT, k));
      memo.set(hex, out);
    }
    return out;
  };
}
