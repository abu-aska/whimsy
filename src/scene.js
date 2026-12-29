// Everything that isn't a plant: sky, sun and moon, stars, hills, wind and
// the little creatures of the night.

import { hexToRgb, mixRgb, css, mixHex } from './color.js';
import { mulberry32 } from './rng.js';

const TAU = Math.PI * 2;

// phase: 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset
const SKY = [
  [0.0, '#0b1026', '#1c2452'],
  [0.2, '#1e2350', '#3d3a6e'],
  [0.25, '#5a4b8a', '#f2a07b'],
  [0.29, '#8fb8de', '#ffd6a5'],
  [0.36, '#6fb3e6', '#d6eef8'],
  [0.5, '#5aa6e0', '#c4e6f6'],
  [0.66, '#6aaee2', '#ffe3b8'],
  [0.72, '#7a6aa8', '#ff9f6b'],
  [0.77, '#3b2c5e', '#b0577e'],
  [0.84, '#141a3c', '#2b2d5e'],
  [1.0, '#0b1026', '#1c2452'],
].map(([p, top, bottom]) => [p, hexToRgb(top), hexToRgb(bottom)]);

export function skyColors(phase) {
  const p = ((phase % 1) + 1) % 1;
  for (let i = 1; i < SKY.length; i++) {
    if (p <= SKY[i][0]) {
      const [p0, t0, b0] = SKY[i - 1];
      const [p1, t1, b1] = SKY[i];
      const k = (p - p0) / (p1 - p0);
      return [mixRgb(t0, t1, k), mixRgb(b0, b1, k)];
    }
  }
  return [SKY[0][1], SKY[0][2]];
}

export const sunHeight = (phase) => -Math.cos(TAU * phase);

const smoothstep = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// 0 in full daylight, 1 in deep night.
export const darkness = (phase) => smoothstep(0.15, -0.3, sunHeight(phase));

export function windAt(t, x) {
  const gust = Math.pow(Math.max(0, Math.sin(t * 0.21 + 1.3)), 6);
  return (
    0.06 +
    0.1 * Math.sin(t * 0.7 + x * 0.003) +
    0.05 * Math.sin(t * 1.9 + x * 0.011) +
    gust * (0.25 + 0.12 * Math.sin(t * 3.1 + x * 0.02))
  );
}

export class Scene {
  constructor() {
    this.W = 0;
    this.H = 0;
    const rng = mulberry32(7);
    this.stars = Array.from({ length: 180 }, () => ({
      x: rng(),
      y: Math.pow(rng(), 1.4) * 0.72,
      r: 0.4 + rng() * 1.1,
      tw: rng() * TAU,
    }));
    this.fireflies = Array.from({ length: 36 }, () => ({
      x: rng(),
      y: 0.45 + rng() * 0.3,
      p: rng() * TAU,
      sp: 0.4 + rng() * 0.8,
    }));
    this.meteor = null;
  }

  // groundBase: where the soil line sits, so the toolbar never hides roots.
  resize(W, H, groundBase = H * 0.78) {
    this.W = W;
    this.H = H;
    this.base = groundBase;
    this.hills = [
      this.makeHill(groundBase - H * 0.18, H * 0.05, 0.0021, 1.7, '#9cc0b3'),
      this.makeHill(groundBase - H * 0.1, H * 0.035, 0.0034, 4.2, '#7aa98a'),
    ];
  }

  makeHill(base, amp, freq, offset, color) {
    const pts = [];
    for (let x = -10; x <= this.W + 10; x += 8) {
      pts.push(x, base + Math.sin(x * freq + offset) * amp + Math.sin(x * freq * 2.7 + offset * 2) * amp * 0.35);
    }
    return { pts, color };
  }

  groundY(x) {
    const H = this.H;
    return this.base + Math.sin(x * 0.0045 + 0.6) * H * 0.018 + Math.sin(x * 0.013) * H * 0.006;
  }

  drawSky(ctx, phase, dark, t) {
    const { W, H } = this;
    const [top, bottom] = skyColors(phase);
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.85);
    g.addColorStop(0, css(top));
    g.addColorStop(1, css(bottom));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    if (dark > 0.02) {
      ctx.fillStyle = '#fffbe8';
      for (const s of this.stars) {
        const a = dark * (0.55 + 0.45 * Math.sin(t * 1.3 + s.tw));
        if (a < 0.03) continue;
        ctx.globalAlpha = a;
        ctx.fillRect(s.x * W, s.y * H, s.r, s.r);
      }
      ctx.globalAlpha = 1;
      this.drawMeteor(ctx, dark, t);
    }

    this.drawBody(ctx, phase, false);
    this.drawBody(ctx, phase + 0.5, true);
  }

  drawBody(ctx, phase, isMoon) {
    const { W, H } = this;
    const h = sunHeight(phase);
    if (h < -0.15) return;
    const x = W / 2 + Math.sin(TAU * (phase - 0.5)) * W * 0.46;
    const y = this.base - H * 0.12 - h * H * 0.55;
    const r = Math.max(14, Math.min(W, H) * (isMoon ? 0.035 : 0.045));
    const warm = 1 - smoothstep(0, 0.45, h);
    const color = isMoon ? '#f4f1de' : mixHex('#fff4c2', '#ffb35c', warm);
    const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 4.5);
    halo.addColorStop(0, isMoon ? 'rgba(244,241,222,0.25)' : 'rgba(255,236,170,0.45)');
    halo.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    if (isMoon) {
      ctx.fillStyle = 'rgba(180,175,160,0.35)';
      for (const [dx, dy, cr] of [[-0.3, -0.2, 0.22], [0.25, 0.3, 0.15], [0.35, -0.35, 0.1]]) {
        ctx.beginPath();
        ctx.arc(x + dx * r, y + dy * r, cr * r, 0, TAU);
        ctx.fill();
      }
    }
  }

  drawMeteor(ctx, dark, t) {
    const { W, H } = this;
    if (!this.meteor && dark > 0.7 && Math.random() < 0.002) {
      this.meteor = { x: Math.random() * W * 0.8, y: Math.random() * H * 0.3, born: t };
    }
    const m = this.meteor;
    if (!m) return;
    const age = t - m.born;
    if (age > 1.1) {
      this.meteor = null;
      return;
    }
    const hx = m.x + age * W * 0.35;
    const hy = m.y + age * H * 0.18;
    const g = ctx.createLinearGradient(hx, hy, hx - W * 0.08, hy - H * 0.04);
    const a = Math.sin((age / 1.1) * Math.PI) * dark;
    g.addColorStop(0, `rgba(255,255,240,${a.toFixed(3)})`);
    g.addColorStop(1, 'rgba(255,255,240,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx - W * 0.08, hy - H * 0.04);
    ctx.stroke();
  }

  drawLand(ctx, phase, shade) {
    const { W, H } = this;
    const [, horizon] = skyColors(phase);
    this.hills.forEach((hill, i) => {
      // Far hills pick up the colour of the air between us and them.
      const haze = i === 0 ? 0.45 : 0.2;
      const base = hexToRgb(hill.color);
      const tinted = mixRgb(base, horizon, haze);
      const hex = '#' + tinted.map((v) => (v | 0).toString(16).padStart(2, '0')).join('');
      ctx.fillStyle = shade(hex);
      ctx.beginPath();
      ctx.moveTo(-10, H);
      for (let k = 0; k < hill.pts.length; k += 2) ctx.lineTo(hill.pts[k], hill.pts[k + 1]);
      ctx.lineTo(W + 10, H);
      ctx.closePath();
      ctx.fill();
    });

    const g = ctx.createLinearGradient(0, this.base - H * 0.04, 0, H);
    g.addColorStop(0, shade('#6a9a4f'));
    g.addColorStop(1, shade('#3f6b3a'));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 6; x += 6) ctx.lineTo(x, this.groundY(x));
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  drawFireflies(ctx, dark, t, glows) {
    if (dark < 0.25) return;
    const { W, H } = this;
    for (const f of this.fireflies) {
      const x = (f.x * W + Math.sin(t * 0.3 * f.sp + f.p) * 60 + Math.sin(t * 0.9 * f.sp + f.p * 2) * 18 + W) % W;
      const y = f.y * H + Math.sin(t * 0.5 * f.sp + f.p * 3) * 30;
      const blink = Math.pow(Math.max(0, Math.sin(t * 1.6 * f.sp + f.p)), 3);
      const a = (dark - 0.25) * 1.33 * blink;
      if (a < 0.02) continue;
      glows.push(x, y, 12, '#d9ff8a', a * 0.9);
      ctx.fillStyle = `rgba(240,255,190,${a.toFixed(3)})`;
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }
}
