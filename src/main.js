import { SPECIES } from './species.js';
import { compile } from './lsystem.js';
import { drawPlant, drawGlows } from './render.js';
import { Scene, darkness, windAt } from './scene.js';
import { makeShade } from './color.js';
import { encodeGarden, decodeGarden, MAX_PLANTS } from './share.js';
import { randomSeed, mulberry32, between } from './rng.js';

const DAY_SECONDS = 240;
const SPEEDS = [1, 8, 40, 0];
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1;

const canvas = document.getElementById('garden');
const ctx = canvas.getContext('2d');
const scene = new Scene();
const $ = (id) => document.getElementById(id);

const state = {
  plants: [],
  selected: 0,
  phase: 0.4,
  speedIndex: 0,
  particles: [],
};

let W = 0;
let H = 0;
let plantScale = 0;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const toolbarTop = document.querySelector('.toolbar').getBoundingClientRect().top;
  scene.resize(W, H, Math.min(H * 0.78, toolbarTop - 28));
  // Plants are sized by the smaller screen dimension so phones aren't swamped.
  plantScale = Math.min(H, W * 0.95);
}

const now = () => performance.now() / 1000;
const easeOut = (k) => 1 - Math.pow(1 - k, 3);

function makePlant(species, x, seed, born = now()) {
  return { species, x, seed, born, c: compile(SPECIES[species], seed) };
}

function addPlant(species, x, seed = randomSeed()) {
  state.plants.push(makePlant(species, x, seed));
  if (state.plants.length > MAX_PLANTS) state.plants.shift();
  sortPlants();
  burst(x * W, scene.groundY(x * W));
  saveHash();
  $('hint').classList.add('faded');
}

// Taller plants go behind shorter ones.
function sortPlants() {
  state.plants.sort((a, b) => SPECIES[b.species].heightFrac - SPECIES[a.species].heightFrac || a.x - b.x);
}

function loadPlants(list, stagger = 0.35) {
  const t = now();
  state.plants = list.map((p, i) => makePlant(p.species, p.x, p.seed, t + i * stagger));
  sortPlants();
}

function surpriseGarden(seed = randomSeed()) {
  const rng = mulberry32(seed);
  const roomy = Math.min(1, W / 1100);
  const count = Math.max(4, Math.round((7 + rng() * 7) * roomy));
  const list = [];
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5 + between(rng, -0.35, 0.35)) / count;
    list.push({ species: Math.floor(rng() * SPECIES.length), x: Math.min(0.98, Math.max(0.02, x)), seed: Math.floor(rng() * 2 ** 32) });
  }
  // Shuffle the planting order so the garden fills in organically.
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  loadPlants(list);
  saveHash();
}

function saveHash() {
  const hash = state.plants.length ? encodeGarden(state.plants) : '';
  history.replaceState(null, '', hash ? `#${hash}` : location.pathname + location.search);
}

// --- particles: planting sparkles and drifting puffgrass seeds --------------

function burst(x, y) {
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI * (0.15 + Math.random() * 0.7);
    const v = 40 + Math.random() * 90;
    state.particles.push({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.8 + Math.random() * 0.5, age: 0 });
  }
}

function releaseSeeds(puffs, wind, dt) {
  if (state.particles.length > 120) return;
  const chance = Math.max(0, wind - 0.12) * dt * 6;
  for (let i = 0; i < puffs.length; i += 3) {
    if (Math.random() < chance) {
      state.particles.push({ kind: 'seed', x: puffs[i], y: puffs[i + 1], vx: 0, vy: -8, life: 6 + Math.random() * 4, age: 0, r: puffs[i + 2] * 0.5, spin: Math.random() * 6 });
    }
  }
}

function updateParticles(dt, t, shade) {
  const ps = state.particles;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.age += dt;
    if (p.age > p.life || p.x > W + 40 || p.y < -40) {
      ps.splice(i, 1);
      continue;
    }
    const k = 1 - p.age / p.life;
    if (p.kind === 'spark') {
      p.vy += 160 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.fillStyle = `rgba(255,240,170,${k.toFixed(3)})`;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    } else {
      const w = windAt(t, p.x);
      p.vx += (w * 260 - p.vx) * dt * 0.8;
      p.vy += (Math.sin(t * 1.3 + p.spin) * 14 - 6 - p.vy) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.strokeStyle = shade('#fffdf4');
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const a = -Math.PI / 2 + (s - 2.5) * 0.35 + Math.sin(t * 2 + p.spin) * 0.2;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * p.r, p.y + Math.sin(a) * p.r);
      }
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y + p.r * 0.8);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

// --- the loop ---------------------------------------------------------------

const glows = [];
const puffs = [];
let last = now();

function frame() {
  const t = now();
  const dt = Math.min(0.05, t - last);
  last = t;
  state.phase = (state.phase + (dt * SPEEDS[state.speedIndex]) / DAY_SECONDS) % 1;

  const dark = darkness(state.phase);
  const shade = makeShade(dark);
  glows.length = 0;

  scene.drawSky(ctx, state.phase, dark, t);
  scene.drawLand(ctx, state.phase, shade);

  for (const p of state.plants) {
    const sp = SPECIES[p.species];
    const age = t - p.born;
    if (age <= 0) continue;
    const growth = easeOut(Math.min(1, age / sp.grow));
    const px = p.x * W;
    const wind = windAt(t, px) * calm;
    puffs.length = 0;
    drawPlant(ctx, p.c, {
      x: px,
      y: scene.groundY(px) + 2,
      height: plantScale * sp.heightFrac * p.c.sizeVar,
      growth,
      t,
      wind,
      night: dark,
      shade,
      glows,
      puffsOut: growth >= 1 ? puffs : null,
    });
    if (puffs.length) releaseSeeds(puffs, wind, dt);
  }

  updateParticles(dt, t, shade);
  scene.drawFireflies(ctx, dark, t, glows);
  drawGlows(ctx, glows);

  requestAnimationFrame(frame);
}

// --- UI ---------------------------------------------------------------------

function buildPalette() {
  const wrap = $('species');
  SPECIES.forEach((sp, i) => {
    const btn = document.createElement('button');
    btn.className = 'seed';
    btn.title = `${sp.name}: ${sp.blurb} (${i + 1})`;
    btn.setAttribute('aria-label', sp.name);
    const thumb = document.createElement('canvas');
    const size = 52;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    thumb.width = size * dpr;
    thumb.height = size * dpr;
    const tctx = thumb.getContext('2d');
    tctx.scale(dpr, dpr);
    const c = compile(sp, 20260 + i * 7);
    const { minX, maxX, minY } = c.bounds;
    const fit = Math.min((size - 8) / -minY, (size - 8) / (maxX - minX));
    drawPlant(tctx, c, { x: size / 2 - ((minX + maxX) / 2) * fit, y: size - 3, height: fit * c.extent, t: 0, wind: 0 });
    const label = document.createElement('span');
    label.textContent = sp.name;
    btn.append(thumb, label);
    btn.addEventListener('click', () => select(i));
    wrap.append(btn);
  });
  select(0);
}

function select(i) {
  state.selected = i;
  [...$('species').children].forEach((b, k) => b.classList.toggle('active', k === i));
}

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 1800);
}

function cycleSpeed() {
  state.speedIndex = (state.speedIndex + 1) % SPEEDS.length;
  const s = SPEEDS[state.speedIndex];
  $('time').textContent = s === 0 ? 'paused' : `time ${s}×`;
}

async function share() {
  const url = `${location.origin}${location.pathname}#${encodeGarden(state.plants, state.phase)}`;
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied. Send it to someone nice.');
  } catch {
    history.replaceState(null, '', url);
    toast('Copy the link from your address bar.');
  }
}

function undo() {
  if (!state.plants.length) return;
  let newest = 0;
  state.plants.forEach((p, i) => {
    if (p.born > state.plants[newest].born) newest = i;
  });
  state.plants.splice(newest, 1);
  saveHash();
}

function clearGarden() {
  state.plants = [];
  saveHash();
  toast('A fresh patch of earth.');
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.clientY < scene.base - plantScale * 0.3) return; // the sky is for looking at
  addPlant(state.selected, Math.min(0.99, Math.max(0.01, e.clientX / W)));
});

$('undo').addEventListener('click', undo);
$('random').addEventListener('click', () => surpriseGarden());
$('clear').addEventListener('click', clearGarden);
$('time').addEventListener('click', cycleSpeed);
$('share').addEventListener('click', share);
// Inside someone else's frame our URL isn't the one the visitor sees, so a
// copied link would lead nowhere useful.
const embedded = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();
if (embedded) $('share').hidden = true;

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= SPECIES.length) select(n - 1);
  else if (e.key === 'z') undo();
  else if (e.key === 'r') surpriseGarden();
  else if (e.key === 'c') clearGarden();
  else if (e.key === 't') cycleSpeed();
  else if (e.key === 's' && !embedded) share();
});

window.addEventListener('resize', resize);

// --- boot -------------------------------------------------------------------

buildPalette();
resize();
const fromHash = decodeGarden(location.hash, SPECIES.length);
if (fromHash.phase !== null) state.phase = fromHash.phase;
if (fromHash.plants.length) loadPlants(fromHash.plants);
else surpriseGarden();

// Handy for poking at things from the console (and for screenshots).
window.whimsy = { state, SPECIES, surpriseGarden, setPhase: (p) => (state.phase = p) };

requestAnimationFrame(frame);
