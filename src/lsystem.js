// Stochastic L-systems, plus a "compiler" that walks the resulting string once
// with a turtle and bakes it into a flat list of drawing ops. All randomness
// (rule choice, angle jitter, step jitter, ornament colours) happens here, so
// rendering is a cheap, deterministic replay that only adds wind.

import { mulberry32, spread, pick, between } from './rng.js';

export const FWD = 0;
export const TURN = 1;
export const PUSH = 2;
export const POP = 3;
export const LEAF = 4;
export const BLOOM = 5;
export const LANTERN = 6;
export const PUFF = 7;

export const MAX_LENGTH = 24000;

// A rule is either a replacement string or a list of [weight, replacement].
export function choose(options, rng) {
  let total = 0;
  for (const [w] of options) total += w;
  let x = rng() * total;
  for (const [w, str] of options) {
    x -= w;
    if (x < 0) return str;
  }
  return options[options.length - 1][1];
}

export function expand(axiom, rules, iterations, rng, maxLength = MAX_LENGTH) {
  let current = axiom;
  for (let i = 0; i < iterations; i++) {
    const out = [];
    for (const ch of current) {
      const rule = rules[ch];
      if (rule === undefined) out.push(ch);
      else if (typeof rule === 'string') out.push(rule);
      else out.push(choose(rule, rng));
    }
    const next = out.join('');
    if (next.length > maxLength) break; // stop growing rather than explode
    current = next;
  }
  return current;
}

const DEG = Math.PI / 180;

export function compile(species, seed) {
  const rng = mulberry32(seed);
  const mirror = rng() < 0.5 ? -1 : 1;

  let str = expand(species.axiom, species.rules, species.iterations, rng);
  if (species.terminals) str = expand(str, species.terminals, 1, rng, Infinity);

  const angle = species.angle * DEG;
  const angle2 = (species.angle2 ?? species.angle / 3) * DEG;
  const angleJitter = (species.angleJitter ?? 0) * DEG;
  const wobble = (species.wobble ?? species.angle2 ?? species.angle / 3) * DEG;
  const stepJitter = species.stepJitter ?? 0.15;
  const shrink = species.shrink ?? 0.8;

  const ops = [];
  const stack = [];
  let x = 0;
  let y = 0;
  let heading = -Math.PI / 2; // straight up (canvas y grows downwards)
  let dist = 0;
  let depth = 0;
  let scale = 1;
  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxDist = 0;

  const turn = (a) => {
    ops.push({ t: TURN, a });
    heading += a;
  };

  for (const ch of str) {
    switch (ch) {
      case 'F':
      case 'G': {
        const len = scale * (1 + spread(rng, stepJitter));
        ops.push({ t: FWD, len, d: dist, depth, w: 0 });
        dist += len;
        x += Math.cos(heading) * len;
        y += Math.sin(heading) * len;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (dist > maxDist) maxDist = dist;
        break;
      }
      case '+': turn(mirror * (angle + spread(rng, angleJitter))); break;
      case '-': turn(-mirror * (angle + spread(rng, angleJitter))); break;
      case '(': turn(mirror * angle2); break;
      case ')': turn(-mirror * angle2); break;
      case '~': turn(spread(rng, wobble)); break;
      case '>': scale *= shrink; break;
      case '[':
        stack.push([x, y, heading, dist, depth, scale]);
        depth++;
        ops.push({ t: PUSH });
        break;
      case ']':
        if (!stack.length) break;
        [x, y, heading, dist, depth, scale] = stack.pop();
        ops.push({ t: POP });
        break;
      case 'L':
        ops.push({ t: LEAF, d: dist, a: (rng() < 0.5 ? -1 : 1) * between(rng, 0.45, 1.0), s: between(rng, 0.7, 1.25) });
        break;
      case 'O':
        ops.push({ t: BLOOM, d: dist, s: between(rng, 0.75, 1.2), c: pick(rng, species.bloom ?? ['#ffffff']) });
        break;
      case '*':
        ops.push({ t: LANTERN, d: dist, s: between(rng, 0.8, 1.2), c: pick(rng, species.lantern ?? ['#ffc857']) });
        break;
      case 'P':
        ops.push({ t: PUFF, d: dist, s: between(rng, 0.8, 1.2) });
        break;
      default:
        break; // other letters are grammar-only
    }
  }

  // Width: thinner with each branching level and towards the tips.
  const taper = species.taper ?? 0.7;
  for (const op of ops) {
    if (op.t !== FWD) continue;
    const along = maxDist > 0 ? op.d / maxDist : 0;
    op.w = species.width * Math.pow(taper, op.depth) * (1 - 0.6 * along);
  }

  const height = -minY;
  const extent = Math.max(height, (maxX - minX) * 0.55, 1e-6);

  return {
    species,
    seed,
    ops,
    maxDist: Math.max(maxDist, 1e-6),
    extent,
    bounds: { minX, maxX, minY },
    sizeVar: between(rng, 0.82, 1.15),
    stem: species.stem,
    leaf: pick(rng, species.leaf ?? ['#6fbf73']),
    length: str.length,
  };
}
