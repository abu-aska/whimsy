// A garden fits in a URL fragment:
//   #g=<species>.<x>.<seed>~<species>.<x>.<seed>…&t=<phase in hundredths>
// x is quantised to 0..1295 (two base-36 digits), seed is base 36.

export const X_STEPS = 1295;
export const MAX_PLANTS = 48;

export function encodeGarden(plants, phase = null) {
  const g = plants
    .map((p) => [p.species.toString(36), Math.round(clamp01(p.x) * X_STEPS).toString(36), (p.seed >>> 0).toString(36)].join('.'))
    .join('~');
  let hash = `g=${g}`;
  if (phase !== null && Number.isFinite(phase)) hash += `&t=${Math.round((((phase % 1) + 1) % 1) * 100)}`;
  return hash;
}

export function decodeGarden(hash, speciesCount) {
  const params = new Map();
  for (const part of String(hash ?? '').replace(/^#/, '').split('&')) {
    const eq = part.indexOf('=');
    if (eq > 0) params.set(part.slice(0, eq), part.slice(eq + 1));
  }

  const plants = [];
  const g = params.get('g');
  if (g) {
    for (const item of g.split('~')) {
      const bits = item.split('.');
      if (bits.length !== 3 || bits.some((b) => !/^[0-9a-z]+$/.test(b))) continue;
      const species = parseInt(bits[0], 36);
      const xq = parseInt(bits[1], 36);
      const seed = parseInt(bits[2], 36);
      if (species >= speciesCount || xq > X_STEPS || seed > 0xffffffff) continue;
      plants.push({ species, x: xq / X_STEPS, seed: seed >>> 0 });
      if (plants.length >= MAX_PLANTS) break;
    }
  }

  let phase = null;
  const t = params.get('t');
  if (t !== undefined && /^\d{1,2}$/.test(t)) phase = parseInt(t, 10) / 100;

  return { plants, phase };
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
