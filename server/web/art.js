// Every creature is drawn by code, facing right, with the middle of its body at 0,0.
// The same shapes and numbers as Shared/Art.swift and Shared/Ink.swift.

export class Dice { // the same name always lands on the same color and lane
  constructor(seed) { this.state = seed >>> 0 }
  next() { this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0; return this.state / 4294967296 }
  static seed(text) { let h = 5381; for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0; return h }
}

const rgb = (hex) => [hex >> 16 & 255, hex >> 8 & 255, hex & 255];
export const css = (hex, a = 1) => `rgba(${rgb(hex)},${a})`;
const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return x.reduce((n, v, i) => n * 256 + Math.round(v + (y[i] - v) * k), 0) };
const WHITE = 0xffffff, DEEP = 0x0c447c, PUPIL = 0x042c53;
export const SLEEPING = 0xa9afb8;
const FAMILIES = [0xf0997b, 0xfac775, 0x5dcaa5, 0xed93b1, 0xafa9ec, 0xc0dd97];
export const inkOf = (c) => FAMILIES[Dice.seed(c.family) % FAMILIES.length];

export const MOODS = {
  day: { water: [0x6fbdf2, 0x2e86d6, 0x185fa5, 0x0c447c], beam: [0xffffff, 0.15], sand: [0xfad48f, 0xe9b261], surface: 0xbfe3fb },
  dusk: { water: [0xf2a07a, 0xa8567e, 0x3b3f86, 0x1a2a5e], beam: [0xffc48c, 0.19], sand: [0xe9b98c, 0xb98468], surface: 0xffd9b8 },
  night: { water: [0x2c5c93, 0x123a6b, 0x0b274c, 0x071a35], beam: [0x96cdff, 0.13], sand: [0x8b8fa0, 0x5e657c], surface: 0x7fb2de },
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
  fill(g, mix(ink, DEEP, 0.28), pen(s, ['m', -0.7, 0], ['q', -1.05, -0.18, -1.52, -0.62], ['q', -1.2, 0, -1.52, 0.62], ['q', -1.05, 0.18, -0.7, 0]));
}

export function fishBody(g, s, ink, striped, awake = true) {
  const dark = mix(ink, DEEP, 0.28);
  fill(g, dark, pen(s, ['m', 0.3, -0.45], ['q', -0.1, -0.98, -0.56, -0.8], ['q', -0.42, -0.5, -0.5, -0.3]));
  const body = pen(s, ['m', 1, 0.03], ['c', 0.66, -0.76, -0.42, -0.7, -0.92, -0.04], ['c', -0.42, 0.66, 0.62, 0.74, 1, 0.03]);
  fill(g, ink, body);
  inside(g, body, () => {
    oval(g, 0.1 * s, 0.62 * s, 1.05 * s, 0.46 * s, mix(ink, WHITE, 0.42));
    if (striped) for (const x of [0.2, -0.32]) stroke(g, css(WHITE, 0.55), 0.15 * s, pen(s, ['m', x, -1], ['q', x + 0.16, 0, x, 1]));
  });
  fill(g, dark, pen(s, ['m', 0.12, 0.1], ['q', -0.3, 0.1, -0.42, 0.46], ['q', -0.02, 0.5, 0.12, 0.1]));
  const e = Math.max(1.5, 0.18 * s);
  if (awake) {
    oval(g, 0.56 * s, -0.14 * s, e, e, WHITE);
    oval(g, 0.56 * s + e * 0.28, -0.14 * s, e * 0.55, e * 0.55, PUPIL);
  } else {
    const lid = new Path2D(); lid.arc(0.56 * s, -0.2 * s, e * 0.9, 0.2 * Math.PI, 0.8 * Math.PI);
    stroke(g, 0x2f3a48, 1.2, lid);
  }
}

export function whaleTail(g, s) {
  fill(g, 0x6fa9e2, pen(s, ['m', -0.7, -0.08], ['q', -1.02, -0.12, -1.34, -0.42], ['q', -1.3, -0.12, -1.12, 0], ['q', -1.32, 0.1, -1.38, 0.34], ['q', -1, 0.22, -0.7, 0.16]));
}

export function whaleBody(g, s) {
  const body = pen(s, ['m', 1, 0.02], ['c', 0.98, -0.62, -0.3, -0.66, -1.04, -0.03], ['c', -0.5, 0.56, 0.86, 0.62, 1, 0.02]);
  fill(g, 0x85b7eb, body);
  inside(g, body, () => {
    fill(g, 0xe6f1fb, pen(s, ['m', 1.1, 0.06], ['q', 0.2, 0.2, -0.9, 0.12], ['l', -0.9, 1], ['l', 1.1, 1]));
    for (let i = 0; i < 6; i++) { const x = 0.72 - i * 0.15; stroke(g, css(0x378add, 0.38), 1, pen(s, ['m', x, 0.2], ['q', x - 0.06, 0.34, x - 0.16, 0.5])) }
  });
  fill(g, 0x378add, pen(s, ['m', 0.22, 0.18], ['q', -0.06, 0.3, -0.2, 0.62], ['q', 0.12, 0.56, 0.4, 0.2]));
  oval(g, 0.66 * s, -0.04 * s, 0.062 * s, 0.062 * s, PUPIL);
  oval(g, 0.675 * s, -0.06 * s, 0.02 * s, 0.02 * s, WHITE);
  stroke(g, 0x378add, Math.max(0.9, 0.028 * s), pen(s, ['m', 0.97, 0.1], ['q', 0.84, 0.16, 0.74, 0.1]));
}

/** Three blades that grow out of the middle of the lower edge. */
export function plant(g, h, a, b, seed) {
  const dice = new Dice(seed), y = h / 2;
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 6, tall = h * (0.62 + 0.38 * dice.next()), bend = (dice.next() - 0.5) * 16, w = 4 + dice.next() * 2;
    fill(g, i % 2 ? a : b, pen(1, ['m', x - w / 2, y], ['c', x - w / 2 + bend, y - tall * 0.4, x - w / 2 - bend, y - tall * 0.7, x + bend * 0.5, y - tall],
      ['c', x + w / 2 - bend + 2, y - tall * 0.66, x + w / 2 + bend + 1, y - tall * 0.36, x + w / 2, y]));
  }
}

/** Other tanks have a castle. This one has a little server. */
export function server(g) {
  box(g, -19, -23, 38, 50, 5, 0x2b3646);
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
  oval(g, 0, 0, 17, 11, 0xd85a30);
  oval(g, 0, 3.4, 12, 5, 0xe8764e);
  for (const q of [-5, 5]) { oval(g, q, -12, 3.6, 3.6, WHITE); oval(g, q + 0.6, -12, 1.8, 1.8, PUPIL) }
  stroke(g, 0x7a2b12, 1.3, pen(1, ['m', -4, 1], ['q', 0, 4, 4, 1]));
}

/** A shaft of light, bright at the top, gone at the bottom. */
export function beam(g, w, h, [hex, a]) {
  const p = pen(1, ['m', -w * 0.03, -h / 2], ['l', w * 0.03, -h / 2], ['l', w / 2, h / 2], ['l', -w / 2, h / 2]);
  g.fillStyle = fade(g, [[0, css(hex, a)], [0.2, css(hex, a)], [0.85, css(hex, 0)], [1, css(hex, 0)]], -h / 2, h / 2);
  g.fill(p);
}

/** The water's top edge. What is above the line is air. */
export function surface(g, w, h, ink) {
  const p = new Path2D(); p.moveTo(-w / 2, -h / 2);
  for (let x = -w / 2; x <= w / 2; x += 3) p.lineTo(x, h / 2 - 6 + 2.6 * Math.sin(x / 13) + 1.2 * Math.sin(x / 29));
  p.lineTo(w / 2, -h / 2); fill(g, css(ink, 0.9), p);
}

export function sand(g, w, h, [a, b]) {
  const p = new Path2D(); p.moveTo(-w / 2, h / 2);
  for (let x = 0; x <= w + 4; x += 4) p.lineTo(x - w / 2, -h / 2 + 7 + 4 * Math.sin(x / 30) + 2 * Math.sin(x / 11 + 1));
  p.lineTo(w / 2 + 4, h / 2);
  g.fillStyle = fade(g, [[0, css(a)], [1, css(b)]], -h / 2, h / 2); g.fill(p);
}

export function water(g, w, h, mood) {
  g.fillStyle = fade(g, [0, 0.12, 0.5, 1].map((at, i) => [at, css(mood.water[i])]), 0, h);
  g.fillRect(0, 0, w, h);
}
