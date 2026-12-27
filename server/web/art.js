// Every creature is drawn by code, facing right, with the middle of its body at 0,0.
// The shapes and numbers of Shared/Art.swift and Shared/Ink.swift, with more light on them: a browser has room for that.

export class Dice { // the same name always lands on the same color and lane
  constructor(seed) { this.state = seed >>> 0 }
  next() { this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0; return this.state / 4294967296 }
  static seed(text) { let h = 5381; for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0; return h }
}

const rgb = (hex) => [hex >> 16 & 255, hex >> 8 & 255, hex & 255];
export const css = (hex, a = 1) => `rgba(${rgb(hex)},${a})`;
const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return x.reduce((n, v, i) => n * 256 + Math.round(v + (y[i] - v) * k), 0) };
const WHITE = 0xffffff, DEEP = 0x0c447c, PUPIL = 0x042c53;
export const SLEEPING = 0xa9afb8, DEAD = 0x9aa1ab;
const FAMILIES = [0xf0997b, 0xfac775, 0x5dcaa5, 0xed93b1, 0xafa9ec, 0xc0dd97];
export const inkOf = (c) => FAMILIES[Dice.seed(c.family) % FAMILIES.length];

export const MOODS = {
  day: { water: [0x6fbdf2, 0x2e86d6, 0x185fa5, 0x0c447c], beam: [0xffffff, 0.24], sand: [0xfbdca0, 0xe2a559], air: [0x8fd0fa, 0xe3f5ff], edge: 0xffffff },
  dusk: { water: [0xf2a07a, 0xa8567e, 0x3b3f86, 0x1a2a5e], beam: [0xffc48c, 0.28], sand: [0xeebf94, 0xa9745f], air: [0xf6a5a0, 0xffe3b8], edge: 0xfff1d6 },
  night: { water: [0x2c5c93, 0x123a6b, 0x0b274c, 0x071a35], beam: [0x96cdff, 0.2], sand: [0x8f97b5, 0x4a5272], air: [0x0a1836, 0x2f5d96], edge: 0xa9d4ff },
};
export const moodAt = (hour) => hour >= 7 && hour < 16 ? 'day' : hour === 6 || hour >= 16 && hour < 19 ? 'dusk' : 'night';

/** A picture of w by h, with 0,0 in its middle. */
export function picture(w, h, scale, draw) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * scale)); c.height = Math.max(1, Math.ceil(h * scale));
  const g = c.getContext('2d');
  g.scale(scale, scale); g.translate(w / 2, h / 2);
  draw(g);
  return c;
}

/** A path in units of s. */
function pen(s, ...steps) {
  const p = new Path2D();
  for (const [how, ...at] of steps) p[{ m: 'moveTo', l: 'lineTo', q: 'quadraticCurveTo', c: 'bezierCurveTo' }[how]](...at.map((n) => n * s));
  return p;
}
const fill = (g, ink, path) => { g.fillStyle = typeof ink === 'number' ? css(ink) : ink; g.fill(path) };
const stroke = (g, ink, width, path) => { g.strokeStyle = typeof ink === 'number' ? css(ink) : ink; g.lineWidth = width; g.lineCap = 'round'; g.stroke(path) };
const oval = (g, x, y, a, b, ink) => { const p = new Path2D(); p.ellipse(x, y, a, b, 0, 0, 7); fill(g, ink, p) };
const box = (g, x, y, w, h, r, ink) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); fill(g, ink, p) };
const inside = (g, path, work) => { g.save(); g.clip(path); work(); g.restore() };
function fade(g, stops, from, to) {
  const f = g.createLinearGradient(0, from, 0, to);
  for (const [at, ink] of stops) f.addColorStop(at, ink);
  return f;
}

export function fishTail(g, s, ink) {
  const dark = mix(ink, DEEP, 0.28), tail = pen(s, ['m', -0.7, 0], ['q', -1.05, -0.18, -1.52, -0.62], ['q', -1.2, 0, -1.52, 0.62], ['q', -1.05, 0.18, -0.7, 0]);
  const f = g.createLinearGradient(-1.52 * s, 0, -0.7 * s, 0); f.addColorStop(0, css(mix(ink, WHITE, 0.2))); f.addColorStop(1, css(dark));
  fill(g, f, tail);
  inside(g, tail, () => { for (const y of [-0.4, -0.15, 0.15, 0.4]) stroke(g, css(DEEP, 0.16), 0.035 * s, pen(s, ['m', -0.75, y * 0.1], ['l', -1.55, y])) });
}

/** Two strokes where the eye was. */
function crossed(g, x, y, e, width) {
  for (const q of [-1, 1]) stroke(g, 0x27303d, width, pen(1, ['m', x - e, y - q * e], ['l', x + e, y + q * e]));
}

/** `mind` is 'awake', 'asleep' or 'dead'. */
export function fishBody(g, s, ink, striped, mind = 'awake') {
  const awake = mind === 'awake';
  const dark = mix(ink, DEEP, 0.28), back = pen(s, ['m', 0.3, -0.45], ['q', -0.1, -0.98, -0.56, -0.8], ['q', -0.42, -0.5, -0.5, -0.3]);
  fill(g, fade(g, [[0, css(mix(ink, WHITE, 0.12))], [1, css(dark)]], -0.9 * s, -0.35 * s), back);
  inside(g, back, () => { for (const x of [0.1, -0.1, -0.3]) stroke(g, css(DEEP, 0.16), 0.035 * s, pen(s, ['m', x, -0.4], ['l', x - 0.3, -0.95])) });
  const body = pen(s, ['m', 1, 0.03], ['c', 0.66, -0.76, -0.42, -0.7, -0.92, -0.04], ['c', -0.42, 0.66, 0.62, 0.74, 1, 0.03]);
  fill(g, fade(g, [[0, css(mix(ink, DEEP, 0.2))], [0.34, css(ink)], [0.6, css(ink)], [1, css(mix(ink, WHITE, 0.62))]], -0.56 * s, 0.56 * s), body);
  inside(g, body, () => {
    if (striped) for (const x of [0.2, -0.32]) stroke(g, css(WHITE, 0.55), 0.15 * s, pen(s, ['m', x, -1], ['q', x + 0.16, 0, x, 1]));
    stroke(g, css(WHITE, 0.4), 0.07 * s, pen(s, ['m', 0.68, -0.4], ['c', 0.4, -0.55, -0.1, -0.5, -0.45, -0.33])); // light from above
    if (awake) oval(g, 0.52 * s, 0.17 * s, 0.12 * s, 0.07 * s, css(0xff6f7d, 0.42));
  });
  fill(g, dark, pen(s, ['m', 0.12, 0.1], ['q', -0.3, 0.1, -0.42, 0.46], ['q', -0.02, 0.5, 0.12, 0.1]));
  if (awake) stroke(g, mix(ink, PUPIL, 0.6), Math.max(0.6, 0.045 * s), pen(s, ['m', 0.9, 0.13], ['q', 0.82, 0.19, 0.74, 0.15]));
  const e = Math.max(1.5, 0.18 * s);
  if (awake) {
    oval(g, 0.56 * s, -0.14 * s, e, e, WHITE);
    oval(g, 0.56 * s + e * 0.24, -0.14 * s, e * 0.62, e * 0.62, PUPIL);
    oval(g, 0.56 * s + e * 0.42, -0.14 * s - e * 0.26, e * 0.22, e * 0.22, WHITE);
  } else if (mind === 'dead') crossed(g, 0.56 * s, -0.14 * s, e * 0.8, Math.max(1.3, 0.085 * s));
  else {
    const lid = new Path2D(); lid.arc(0.56 * s, -0.2 * s, e * 0.9, 0.2 * Math.PI, 0.8 * Math.PI);
    stroke(g, 0x2f3a48, 1.2, lid);
  }
}

/** The same color without its color. */
const pale = (hex, dead) => { if (!dead) return hex; const [r, g, b] = rgb(hex), n = Math.round(0.3 * r + 0.55 * g + 0.15 * b); return n * 65536 + n * 256 + Math.min(255, n + 6) };

export function whaleTail(g, s, dead = false) {
  fill(g, pale(0x6fa9e2, dead), pen(s, ['m', -0.7, -0.08], ['q', -1.02, -0.12, -1.34, -0.42], ['q', -1.3, -0.12, -1.12, 0], ['q', -1.32, 0.1, -1.38, 0.34], ['q', -1, 0.22, -0.7, 0.16]));
}

export function whaleBody(g, s, dead = false) {
  const ink = (hex, a = 1) => css(pale(hex, dead), a);
  const body = pen(s, ['m', 1, 0.02], ['c', 0.98, -0.62, -0.3, -0.66, -1.04, -0.03], ['c', -0.5, 0.56, 0.86, 0.62, 1, 0.02]);
  fill(g, fade(g, [[0, ink(0x5b97d8)], [0.45, ink(0x8fc0f2)], [1, ink(0x9ccaf6)]], -0.5 * s, 0.45 * s), body);
  inside(g, body, () => {
    stroke(g, css(WHITE, 0.32), 0.05 * s, pen(s, ['m', 0.75, -0.33], ['c', 0.4, -0.52, -0.2, -0.45, -0.6, -0.24]));
    for (const [x, y, r] of [[0.1, -0.24, 0.03], [-0.02, -0.17, 0.02], [0.2, -0.16, 0.018], [-0.42, -0.14, 0.024], [-0.32, -0.2, 0.016]]) oval(g, x * s, y * s, r * s, r * s, css(WHITE, 0.4));
    fill(g, ink(0xe6f1fb), pen(s, ['m', 1.1, 0.06], ['q', 0.2, 0.2, -0.9, 0.12], ['l', -0.9, 1], ['l', 1.1, 1]));
    for (let i = 0; i < 6; i++) { const x = 0.72 - i * 0.15; stroke(g, ink(0x378add, 0.38), 1, pen(s, ['m', x, 0.2], ['q', x - 0.06, 0.34, x - 0.16, 0.5])) }
  });
  fill(g, ink(0x378add), pen(s, ['m', 0.22, 0.18], ['q', -0.06, 0.3, -0.2, 0.62], ['q', 0.12, 0.56, 0.4, 0.2]));
  if (!dead) oval(g, 0.6 * s, 0.07 * s, 0.07 * s, 0.035 * s, css(0xff6f7d, 0.4));
  if (dead) crossed(g, 0.66 * s, -0.04 * s, 0.06 * s, Math.max(1.3, 0.032 * s));
  else { oval(g, 0.66 * s, -0.04 * s, 0.062 * s, 0.062 * s, PUPIL); oval(g, 0.675 * s, -0.06 * s, 0.02 * s, 0.02 * s, WHITE) }
  stroke(g, ink(0x378add), Math.max(0.9, 0.028 * s), pen(s, ['m', 0.97, 0.1], ['q', 0.84, 0.16, 0.74, 0.1]));
}

/** Three blades that grow out of the middle of the lower edge. */
export function plant(g, h, a, b, seed) {
  const dice = new Dice(seed), y = h / 2;
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 6, tall = h * (0.62 + 0.38 * dice.next()), bend = (dice.next() - 0.5) * 16, w = 4 + dice.next() * 2;
    const ink = i % 2 ? a : b;
    fill(g, fade(g, [[0, css(mix(ink, 0xb9f5a8, 0.45))], [0.45, css(ink)], [1, css(mix(ink, PUPIL, 0.45))]], y - tall, y), pen(1, ['m', x - w / 2, y], ['c', x - w / 2 + bend, y - tall * 0.4, x - w / 2 - bend, y - tall * 0.7, x + bend * 0.5, y - tall],
      ['c', x + w / 2 - bend + 2, y - tall * 0.66, x + w / 2 + bend + 1, y - tall * 0.36, x + w / 2, y]));
  }
}

/** Other tanks have a castle. This one has a little server. */
export function server(g) {
  box(g, -19, -23, 38, 50, 5, fade(g, [[0, css(0x46566d)], [0.25, css(0x2f3c4f)], [1, css(0x1d2634)]], -23, 27));
  for (const x of [-15.5, 1.5]) {
    box(g, x, -17, 14, 33, 2.5, 0x3a485c);
    for (let i = 0; i < 4; i++) box(g, x + 3, -13 + i * 3, 8, 1.2, 0.4, 0x56677f);
  }
  oval(g, -12, -23, 9, 3, 0x1d9e75);
  oval(g, -19, -10, 2.5, 6, 0x1d9e75);
}

export function crab(g) {
  for (const q of [-1, 1]) {
    for (const k of [0, 5, 10]) stroke(g, 0x993c1d, 2.5, pen(1, ['m', q * 12, 2], ['q', q * (19 + k * 0.4), -1 + k * 0.5, q * (22 + k * 0.4), 4 + k]));
    stroke(g, 0xd85a30, 3, pen(1, ['m', q * 14, -3], ['l', q * 21, -8]));
    // The claw is a round shape with a wedge missing at the top.
    const claw = pen(1, ['m', q * 23, -12]), up = q > 0 ? -0.46 : -0.54;
    claw.arc(q * 23, -12, 6.8, (up + 0.12) * Math.PI, (up + 1.88) * Math.PI); claw.closePath();
    fill(g, 0xd85a30, claw);
  }
  oval(g, 0, 0, 17, 11, fade(g, [[0, css(0xf28a5e)], [0.5, css(0xdf6237)], [1, css(0xb8431c)]], -11, 11));
  oval(g, 0, 3.4, 12, 5, css(0xffa27c, 0.55));
  for (const q of [-9.5, 9.5]) oval(g, q, 1.5, 2.6, 1.5, css(0xff5a6e, 0.55));
  for (const q of [-5, 5]) { oval(g, q, -12, 3.6, 3.6, WHITE); oval(g, q + 0.6, -12, 1.8, 1.8, PUPIL) }
  stroke(g, 0x7a2b12, 1.3, pen(1, ['m', -4, 1], ['q', 0, 4, 4, 1]));
}

/** A shaft of light with soft sides, bright at the top, gone at the bottom. */
export function beam(g, w, h, [hex, a]) {
  const n = 9;
  g.fillStyle = fade(g, [[0, css(hex, a / n)], [0.2, css(hex, a / n)], [0.5, css(hex, a / n * 0.42)], [0.9, css(hex, 0)], [1, css(hex, 0)]], -h / 2, h / 2);
  for (let i = 1; i <= n; i++) {
    const q = w * i / n;
    g.fill(pen(1, ['m', -q * 0.03, -h / 2], ['l', q * 0.03, -h / 2], ['l', q / 2, h / 2], ['l', -q / 2, h / 2]));
  }
}

const wave = (x, shift = 0) => 2.6 * Math.sin(x / 13 + shift) + 1.2 * Math.sin(x / 29 + shift * 2);

/** The air above the water, down to its wavy edge. `top` is how much of it is in sight. */
export function surface(g, w, h, mood, top) {
  const p = new Path2D(), line = new Path2D(), low = h / 2 - 6;
  p.moveTo(-w / 2, -h / 2); line.moveTo(-w / 2, low + wave(-w / 2));
  for (let x = -w / 2; x <= w / 2; x += 3) { p.lineTo(x, low + wave(x)); line.lineTo(x, low + wave(x)) }
  p.lineTo(w / 2, -h / 2);
  fill(g, fade(g, [[0, css(mood.air[0])], [1, css(mood.air[1])]], low - top, low), p);
  stroke(g, css(mood.edge, 0.9), 1.6, line);
}

/** A second, see-through wave just below the edge. */
export function swell(g, w, h, mood) {
  const p = new Path2D(); p.moveTo(-w / 2, -h / 2);
  for (let x = -w / 2; x <= w / 2; x += 3) p.lineTo(x, h / 2 - 8 + 1.7 * wave(x * 0.8, 1.9));
  p.lineTo(w / 2, -h / 2);
  g.fillStyle = fade(g, [[0, css(mood.edge, 0.34)], [1, css(mood.edge, 0.1)]], -h / 2, h / 2); g.fill(p);
}

/** What is in the air: the sun and clouds, or the moon and stars. The light comes from `x`. */
export function sky(g, w, h, name, x) {
  const dice = new Dice(77), r = Math.min(11, h * 0.24), y = -h / 2 + Math.min(h * 0.44, 24), glow = g.createRadialGradient(x, y, 0, x, y, r * 3.4);
  const hex = { day: 0xfff3c4, dusk: 0xffe08a, night: 0xdcecff }[name];
  glow.addColorStop(0, css(hex, name === 'night' ? 0.5 : 0.9)); glow.addColorStop(1, css(hex, 0));
  g.fillStyle = glow; g.fillRect(x - r * 3.4, -h / 2, r * 6.8, h);
  if (name === 'night') for (let i = 0; i < w / 14; i++) { const a = dice.next(), b = dice.next(), c = dice.next(); oval(g, (a - 0.5) * w, -h / 2 + b * h * 0.72, 0.35 + c * 0.65, 0.35 + c * 0.65, css(WHITE, 0.35 + 0.6 * c)) }
  oval(g, x, y, r, r, name === 'night' ? 0xf4f0dc : name === 'dusk' ? 0xfff0bd : 0xffe58a);
  if (name === 'night') for (const [a, b, c] of [[-0.35, -0.2, 0.2], [0.3, 0.3, 0.26], [0.25, -0.42, 0.13]]) oval(g, x + a * r, y + b * r, c * r, c * r, css(0xc9c6b4, 0.7));
  else for (let i = 0; i < Math.max(2, w / 210); i++) {
    const at = (dice.next() - 0.5) * w, low = -h / 2 + (0.3 + dice.next() * 0.35) * h, k = Math.min(1.1, h / 44) * (0.6 + dice.next() * 0.5);
    if (Math.abs(at - x) < 50 || Math.abs(at) > w / 2 - 175) continue; // not under the title or the buttons
    const cloud = new Path2D();
    for (const [a, b, c] of [[-13, 1, 5.5], [-5, -3, 7.5], [5, -1.5, 6.5], [13, 1.5, 5]]) { cloud.moveTo(at + (a + c) * k, low + b * k); cloud.arc(at + a * k, low + b * k, c * k, 0, 7) }
    cloud.roundRect(at - 18 * k, low + 0.5 * k, 36 * k, 6 * k, 3 * k);
    fill(g, css(WHITE, name === 'dusk' ? 0.42 : 0.8), cloud);
  }
}

/** Far hills with weed on them. The further away, the more they are the color of the water. */
export function hills(g, w, h, mood, far) {
  const dice = new Dice(far ? 5 : 21), a = far ? 0.36 : 0.5, ink = mix(mood.water[far ? 2 : 3], far ? mood.water[3] : 0x04102a, a), p = new Path2D(), step = far ? 74 : 52;
  const high = (x) => h / 2 - h * (far ? 0.42 : 0.3) * (1 + 0.42 * Math.sin(x / (far ? 97 : 61) + 1) + 0.3 * Math.sin(x / (far ? 41 : 27))) ;
  p.moveTo(-w / 2, h / 2); for (let x = -w / 2; x <= w / 2 + 4; x += 4) p.lineTo(x, high(x)); p.lineTo(w / 2 + 4, h / 2);
  for (let x = -w / 2 + 10; x < w / 2; x += step * (0.5 + dice.next())) {
    const y = Math.max(high(x - 10), high(x), high(x + 10)) + 6, tall = h * (0.12 + 0.24 * dice.next()), kind = dice.next();
    if (kind < 0.6) for (let i = -1; i < 2; i++) { const bend = (dice.next() - 0.5) * 14, t = tall * (1 - Math.abs(i) * 0.3), at = x + i * 7; p.moveTo(at - 3, y); p.quadraticCurveTo(at - 4 + bend, y - t * 0.5, at + bend * 0.4, y - t); p.quadraticCurveTo(at + 4 + bend, y - t * 0.5, at + 3, y) }
    else { p.moveTo(x + tall * 0.36, y); p.arc(x, y, tall * 0.36, 0, 2 * Math.PI) }
  }
  g.fillStyle = fade(g, [[0, css(ink, 0.95)], [1, css(mix(ink, mood.water[2], far ? 0.55 : 0.3), 0.95)]], -h / 2, h / 2); g.fill(p);
}

const CORALS = [0xe8708c, 0xf0925f, 0xa886dd, 0xe9b04f, 0xd86aa8];
/** Something colorful that stands on the lower edge. A little of the water is in its color, so the fish stay in front. */
export function coral(g, h, kind, n, mood) {
  const ink = mix(CORALS[n % CORALS.length], mood.water[3], 0.34), light = mix(ink, WHITE, 0.3), dark = mix(ink, PUPIL, 0.35), y = h / 2, dice = new Dice(n * 31 + 7);
  const shade = fade(g, [[0, css(light)], [0.5, css(ink)], [1, css(dark)]], -h / 2, h / 2);
  if (kind === 0) { // branches
    const grow = (x, y0, turn, long, thick) => {
      const x1 = x + Math.sin(turn) * long, y1 = y0 - Math.cos(turn) * long;
      stroke(g, shade, thick, pen(1, ['m', x, y0], ['l', x1, y1]));
      if (long > h * 0.1) for (const q of [-1, 1]) grow(x1, y1, turn + q * (0.36 + dice.next() * 0.25), long * (0.66 + dice.next() * 0.1), thick * 0.76);
    };
    grow(0, y, 0, h * 0.27, h * 0.11);
  } else if (kind === 1) { // tubes
    for (const [x, t] of [[-0.24, 0.66], [0.24, 0.55], [0, 0.92]]) {
      const w = h * 0.2; box(g, x * h - w / 2, y - t * h, w, t * h + 6, w * 0.45, shade); oval(g, x * h, y - t * h + w * 0.28, w * 0.34, w * 0.18, dark);
    }
  } else { // a round one with a pattern
    const dome = new Path2D(); dome.ellipse(0, y, h * 0.62, h * 0.72, 0, Math.PI, 0); fill(g, shade, dome);
    inside(g, dome, () => { for (let i = 0; i < 5; i++) stroke(g, css(light, 0.55), h * 0.045, pen(h, ['m', -0.7, 0.42 - i * 0.17], ['c', -0.3, 0.2 - i * 0.17, -0.2, 0.62 - i * 0.17, 0, 0.4 - i * 0.17], ['c', 0.2, 0.2 - i * 0.17, 0.4, 0.6 - i * 0.17, 0.7, 0.34 - i * 0.17])) });
  }
}

export function rock(g, h, n, mood) {
  const dice = new Dice(n * 13 + 3), a = mix(0x7d8798, mood.water[2], 0.42), p = new Path2D(), y = h / 2, w = h * (1 + dice.next() * 0.5), q = dice.next() * 0.3;
  p.moveTo(-w, y + 4); p.bezierCurveTo(-w * 1.02, y - h * 0.5, -w * (0.7 - q), y - h * 0.95, -w * 0.1, y - h * 0.92); p.bezierCurveTo(w * (0.5 + q), y - h * 0.9, w * 0.98, y - h * 0.45, w, y + 4);
  fill(g, fade(g, [[0, css(mix(a, WHITE, 0.28))], [0.35, css(a)], [1, css(mix(a, PUPIL, 0.5))]], -h / 2, h / 2), p);
  inside(g, p, () => oval(g, -w * 0.3, y - h * 0.84, w * 0.36, h * 0.13, css(0x3fae7c, 0.5)));
}

export function sand(g, w, h, [a, b]) {
  const p = new Path2D(), crest = new Path2D(), dice = new Dice(9), top = (x) => -h / 2 + 7 + 4 * Math.sin(x / 30) + 2 * Math.sin(x / 11 + 1);
  p.moveTo(-w / 2, h / 2); crest.moveTo(-w / 2, top(0) + 1);
  for (let x = 0; x <= w + 4; x += 4) { p.lineTo(x - w / 2, top(x)); crest.lineTo(x - w / 2, top(x) + 1) }
  p.lineTo(w / 2 + 4, h / 2);
  g.fillStyle = fade(g, [[0, css(mix(a, WHITE, 0.16))], [0.3, css(a)], [1, css(b)]], -h / 2, h / 2); g.fill(p);
  inside(g, p, () => {
    stroke(g, css(WHITE, 0.3), 2, crest);
    for (let i = 0; i < w * h / 700; i++) { // ripples
      const x = (dice.next() - 0.5) * w, y = -h / 2 + 18 + dice.next() * (h - 20), l = 14 + dice.next() * 26;
      stroke(g, css(b, 0.26), 1.4, pen(1, ['m', x - l, y], ['q', x - l / 2, y - 3, x, y], ['q', x + l / 2, y + 3, x + l, y]));
    }
    for (let i = 0; i < w * h / 420; i++) { // pebbles
      const x = (dice.next() - 0.5) * w, y = -h / 2 + 20 + dice.next() * (h - 22), r = 0.7 + dice.next() ** 3 * 3, c = dice.next();
      oval(g, x, y + r * 0.35, r * 1.35, r * 0.8, css(PUPIL, 0.16)); oval(g, x, y, r * 1.3, r * 0.8, mix(b, c > 0.5 ? WHITE : DEEP, 0.18 + c * 0.2));
    }
    for (let x = -w / 2 + 70; x < w / 2 - 120; x += 150 + dice.next() * 130) { // a starfish here, a shell there
      const y = -h / 2 + 24 + dice.next() * Math.max(0, h * 0.35 - 14), turn = dice.next() * 6, r = 5.5 + dice.next() * 2;
      g.save(); g.translate(x, y); g.scale(1, 0.72);
      if (dice.next() > 0.45) {
        const star = new Path2D(); for (let i = 0; i < 10; i++) { const q = turn + i * Math.PI / 5, l = i % 2 ? r * 0.48 : r; star.lineTo(Math.cos(q) * l, Math.sin(q) * l) } star.closePath();
        g.lineJoin = 'round'; g.lineWidth = 2.6; const ink = css(mix(0xec7a56, b, 0.25)); g.strokeStyle = g.fillStyle = ink; g.stroke(star); g.fill(star);
        for (let i = 0; i < 5; i++) { const q = turn + i * 2 * Math.PI / 5; oval(g, Math.cos(q) * r * 0.5, Math.sin(q) * r * 0.5, 0.8, 0.8, css(WHITE, 0.6)) }
      } else {
        const shell = new Path2D(); shell.moveTo(0, r * 0.8); shell.arc(0, 0, r, 0.8 * Math.PI, 0.2 * Math.PI); shell.closePath(); fill(g, mix(0xffe3dc, b, 0.2), shell);
        for (const q of [-0.6, -0.2, 0.2, 0.6]) stroke(g, css(0xc97f78, 0.6), 0.8, pen(1, ['m', 0, r * 0.7], ['l', q * r, -r * Math.sqrt(1 - q * q) * 0.9]));
      }
      g.restore();
    }
  });
}

/** Light that dances on the sand. It fits onto itself at both sides. */
export function dance(g, w, h) {
  for (let i = 0; i < 4; i++) {
    const p = new Path2D(), y = -h / 2 + h * (i + 0.6) / 4.4, n = 3 + i % 2 * 2, at = (x) => y + Math.sin((x / w * n + i * 0.37) * 2 * Math.PI) * h * 0.1 + Math.sin((x / w * (n + 4) + i * 0.6) * 2 * Math.PI) * h * 0.045;
    p.moveTo(-w / 2, at(-w / 2)); for (let x = -w / 2; x <= w / 2; x += 3) p.lineTo(x, at(x));
    stroke(g, css(WHITE, 0.05), 6, p); stroke(g, css(WHITE, 0.075), 2, p);
  }
}

export function bubble(g, r) {
  const f = g.createRadialGradient(r * 0.2, r * 0.25, r * 0.2, 0, 0, r);
  f.addColorStop(0, css(WHITE, 0.03)); f.addColorStop(0.75, css(WHITE, 0.14)); f.addColorStop(1, css(WHITE, 0.6));
  oval(g, 0, 0, r, r, f); oval(g, -r * 0.36, -r * 0.4, r * 0.24, r * 0.18, css(WHITE, 0.95));
}

/** The water itself, a bit darker in the corners. */
export function water(g, w, h, mood) {
  g.fillStyle = fade(g, [0, 0.12, 0.5, 1].map((at, i) => [at, css(mood.water[i])]), -h / 2, h / 2); g.fillRect(-w / 2, -h / 2, w, h);
  const far = Math.hypot(w, h) / 2, dim = g.createRadialGradient(0, -h * 0.12, far * 0.45, 0, -h * 0.12, far * 1.1);
  dim.addColorStop(0, css(0x020b1c, 0)); dim.addColorStop(1, css(0x020b1c, 0.4)); g.fillStyle = dim; g.fillRect(-w / 2, -h / 2, w, h);
}
