// Replays a compiled plant onto a canvas: growth reveals it outward from the
// root, wind bends each segment a little more the further it is from the root.

import { FWD, TURN, PUSH, POP, LEAF, BLOOM, LANTERN, PUFF } from './lsystem.js';

const identity = (c) => c;

export function drawPlant(ctx, c, opts) {
  const {
    x: rootX,
    y: rootY,
    height,
    growth = 1,
    t = 0,
    wind = 0,
    night = 0,
    shade = identity,
    glows = null,
    puffsOut = null,
  } = opts;

  const sp = c.species;
  const s = height / c.extent;
  const front = growth * c.maxDist * 1.001;
  const bendK = (wind * sp.flex * 2) / (c.maxDist * c.maxDist);
  const ornamentRamp = c.maxDist * 0.08;
  const flutter = 0.08 + Math.min(0.5, Math.abs(wind) * 1.5);

  const buckets = new Map();
  const leaves = [];
  const blooms = [];
  const lanterns = [];
  const puffs = [];
  const stack = [];
  let x = rootX;
  let y = rootY;
  let a = -Math.PI / 2;

  const ops = c.ops;
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    switch (op.t) {
      case FWD: {
        // Anything at or past the growth front is invisible, and so is
        // everything descending from it, so we can simply not move.
        if (op.d >= front) break;
        a += bendK * op.len * op.d;
        const remaining = front - op.d;
        const len = (remaining < op.len ? remaining : op.len) * s;
        const nx = x + Math.cos(a) * len;
        const ny = y + Math.sin(a) * len;
        const w = Math.max(0.7, op.w * height);
        const key = Math.min(60, Math.round(w * 2)) / 2;
        let arr = buckets.get(key);
        if (!arr) buckets.set(key, (arr = []));
        arr.push(x, y, nx, ny);
        x = nx;
        y = ny;
        break;
      }
      case TURN:
        a += op.a;
        break;
      case PUSH:
        stack.push(x, y, a);
        break;
      case POP:
        a = stack.pop();
        y = stack.pop();
        x = stack.pop();
        break;
      case LEAF:
        if (op.d < front) {
          const k = Math.min(1, (front - op.d) / ornamentRamp);
          const sway = Math.sin(t * 2.3 + op.d * 0.9 + rootX * 0.05) * flutter;
          leaves.push(x, y, a + op.a + sway, op.s * k);
        }
        break;
      case BLOOM:
        if (op.d < front) blooms.push(x, y, op.s * Math.min(1, (front - op.d) / ornamentRamp), op.c);
        break;
      case LANTERN:
        if (op.d < front) lanterns.push(x, y, op.s * Math.min(1, (front - op.d) / ornamentRamp), op.c);
        break;
      case PUFF:
        if (op.d < front) puffs.push(x, y, op.s * Math.min(1, (front - op.d) / ornamentRamp));
        break;
    }
  }

  // Stems, thickest first so twigs sit on top.
  ctx.lineCap = 'round';
  ctx.strokeStyle = shade(c.stem);
  const keys = [...buckets.keys()].sort((p, q) => q - p);
  for (const key of keys) {
    const seg = buckets.get(key);
    ctx.lineWidth = key;
    ctx.beginPath();
    for (let i = 0; i < seg.length; i += 4) {
      ctx.moveTo(seg[i], seg[i + 1]);
      ctx.lineTo(seg[i + 2], seg[i + 3]);
    }
    ctx.stroke();
  }

  if (leaves.length) {
    const base = (sp.leafSize ?? 0.04) * height;
    ctx.fillStyle = shade(c.leaf);
    ctx.beginPath();
    for (let i = 0; i < leaves.length; i += 4) {
      const lx = leaves[i];
      const ly = leaves[i + 1];
      const ang = leaves[i + 2];
      const size = base * leaves[i + 3];
      if (size < 0.4) continue;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const tx = lx + dx * size;
      const ty = ly + dy * size;
      const mx = lx + dx * size * 0.5;
      const my = ly + dy * size * 0.5;
      const wid = size * 0.42;
      ctx.moveTo(lx, ly);
      ctx.quadraticCurveTo(mx - dy * wid, my + dx * wid, tx, ty);
      ctx.quadraticCurveTo(mx + dy * wid, my - dx * wid, lx, ly);
    }
    ctx.fill();
  }

  if (blooms.length) {
    const base = (sp.bloomSize ?? 0.04) * height;
    for (let i = 0; i < blooms.length; i += 4) {
      const bx = blooms[i];
      const by = blooms[i + 1];
      const r = base * blooms[i + 2];
      if (r < 0.5) continue;
      ctx.fillStyle = shade(blooms[i + 3]);
      ctx.beginPath();
      const spin = bx * 0.13 + t * 0.15;
      for (let p = 0; p < 5; p++) {
        const pa = spin + (p * Math.PI * 2) / 5;
        const px = bx + Math.cos(pa) * r * 0.55;
        const py = by + Math.sin(pa) * r * 0.55;
        ctx.moveTo(px + r * 0.45, py);
        ctx.arc(px, py, r * 0.45, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.fillStyle = shade('#fff1a8');
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (lanterns.length) {
    const base = (sp.lanternSize ?? 0.04) * height;
    for (let i = 0; i < lanterns.length; i += 4) {
      const lx = lanterns[i];
      const ly = lanterns[i + 1];
      const size = base * lanterns[i + 2];
      if (size < 0.5) continue;
      const swing = wind * 0.9 + Math.sin(t * 1.7 + lx * 0.07) * 0.06;
      const string = size * 1.1;
      const ex = lx + Math.sin(swing) * string;
      const ey = ly + Math.cos(swing) * string;
      ctx.strokeStyle = shade(c.stem);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      const cy = ey + size * 0.5;
      // Lanterns are luminous, so they only take half the night tint.
      ctx.fillStyle = night > 0.05 ? lanterns[i + 3] : shade(lanterns[i + 3]);
      ctx.beginPath();
      ctx.ellipse(ex, cy, size * 0.4, size * 0.55, -swing, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shade('#5b3a29');
      ctx.fillRect(ex - size * 0.18, ey - 0.5, size * 0.36, size * 0.12);
      if (glows) glows.push(ex, cy, size * (2.2 + night * 2.5), lanterns[i + 3], 0.08 + night * 0.55);
    }
  }

  if (puffs.length) {
    const base = (sp.puffSize ?? 0.06) * height;
    ctx.strokeStyle = shade('#fffdf4');
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let i = 0; i < puffs.length; i += 3) {
      const px = puffs[i];
      const py = puffs[i + 1];
      const r = base * puffs[i + 2] * 0.5;
      if (r < 0.5) continue;
      for (let k = 0; k < 14; k++) {
        const ang = (k / 14) * Math.PI * 2 + px;
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(ang) * r, py + Math.sin(ang) * r);
      }
      if (puffsOut && puffs[i + 2] >= 0.8) puffsOut.push(px, py, r);
    }
    ctx.stroke();
    ctx.fillStyle = shade('#ffffff');
    ctx.beginPath();
    for (let i = 0; i < puffs.length; i += 3) {
      const r = base * puffs[i + 2] * 0.5;
      if (r < 0.5) continue;
      ctx.moveTo(puffs[i] + r * 0.22, puffs[i + 1]);
      ctx.arc(puffs[i], puffs[i + 1], r * 0.22, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

export function drawGlows(ctx, glows) {
  if (!glows.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < glows.length; i += 5) {
    const gx = glows[i];
    const gy = glows[i + 1];
    const r = glows[i + 2];
    const color = glows[i + 3];
    const alpha = glows[i + 4];
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
  }
  ctx.restore();
}
