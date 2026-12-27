// Draws one moment of the world. The picture of App/Stage.swift, with more to see behind the fish.
import * as Art from './art.js';
import { sizeOf } from './world.js';

const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';

export class Stage {
  #props = null; #key = ''; #look = new WeakMap();
  constructor(world) { this.world = world }

  /** The pictures that don't belong to a fish, drawn once per light and size. */
  #make(name, px) {
    const key = [name, px, this.world.w, this.world.h, this.world.top].join();
    if (key === this.#key) return this.#props;
    this.#key = key;
    const { w: W, h: H, k, ground, top } = this.world, high = Math.min(H * 0.44, W * 0.5), deep = H - ground, mood = Art.MOODS[name], beam = { w: H * 0.17, h: Math.hypot(W * 0.62, H * 1.2) };
    const tiles = Math.max(1, Math.round(W / 364)), spots = [0.05, 0.13, 0.3, 0.55, 0.95, 0.66], heights = [104, 64, 50, 84, 118, 72], plants = [];
    for (let n = 0; n < tiles * 6; n++) {
      const i = n % 6, tile = Math.floor(n / 6), h = heights[(i + tile * 2) % 6] * k * (tiles > 1 ? 0.85 : 1), even = n % 2 === 0;
      plants.push({ h, x: W * (tile + spots[i]) / tiles, is: Art.picture(60, h, px, (g) => Art.plant(g, h, even ? 0x0f6e56 : 0x1d9e75, even ? 0x26b587 : 0x0f6e56, 31 + n * 7)) });
    }
    const reef = [];
    for (let n = 0; n < tiles * 5; n++) { // rocks and corals, never behind the server or the crab
      const x = W * (n + 0.35 + 0.4 * ((n * 0.618) % 1)) / (tiles * 5), h = [44, 30, 26, 38, 22][n % 5] * k * (tiles > 1 ? 0.95 : 0.8), kind = [0, 3, 2, 1, 3][n % 5];
      if (Math.abs(x - W * 0.4) < 52 * k || x > W - 84 * k) continue;
      reef.push({ x, h, is: Art.picture(h * 3.2, h + 16, px, (g) => { g.translate(0, -8); if (kind === 3) Art.rock(g, h, n, mood); else Art.coral(g, h, kind, n, mood) }) });
    }
    const still = (s, ink, mind) => (g) => { Art.fishTail(g, s, ink); Art.fishBody(g, s, ink, false, mind) };
    return this.#props = {
      mood, deep, beam, plants, reef, high,
      water: Art.picture(W, H, Math.min(1, px), (g) => Art.water(g, W, H, mood)),
      far: Art.picture(W + 60, high, Math.min(1, px), (g) => Art.hills(g, W + 60, high, mood, true)),
      near: Art.picture(W + 60, high * 0.68, Math.min(1.5, px), (g) => Art.hills(g, W + 60, high * 0.68, mood, false)),
      sky: Art.picture(W, top, px, (g) => Art.sky(g, W, top, name, W * 0.06)),
      swell: Art.picture(W * 1.2, 26, px, (g) => Art.swell(g, W * 1.2, 26, mood)),
      dance: Art.picture(260, deep, Math.min(1.5, px), (g) => Art.dance(g, 260, deep)),
      bubble: Art.picture(20, 20, px, (g) => Art.bubble(g, 9)),
      ray: Art.picture(beam.w, beam.h, Math.min(1, px), (g) => Art.beam(g, beam.w, beam.h, mood.beam)),
      sand: Art.picture(W + 40, deep + 8, px, (g) => Art.sand(g, W + 40, deep + 8, mood.sand)),
      surface: Art.picture(W * 1.2, 160, px, (g) => Art.surface(g, W * 1.2, 160, mood, top)),
      server: Art.picture(52 * k, 64 * k, px, (g) => { g.scale(k, k); Art.server(g) }),
      crab: Art.picture(64 * k, 46 * k, px, (g) => { g.scale(k, k); g.translate(0, 3); Art.crab(g) }),
      sleeper: Art.picture(40 * k, 24 * k, px, still(10 * k, Art.SLEEPING, 'asleep')),
      floater: Art.picture(66 * k, 40 * k, px, (g) => { g.scale(1, -1); still(17 * k, Art.DEAD, 'dead')(g) }),
    };
  }

  /** `u` is how many pixels of the page one step in the world is, `lean` where the pointer is, -1 to 1. */
  draw(g, { u, ratio, mood, lean, line, names, hover }) {
    const { world } = this, { w: W, h: H, k, time: t, ground, top } = world, px = u * ratio, props = this.#make(mood, px), { high } = props;
    Object.assign(this, { g, u, lean, px });
    g.setTransform(px, 0, 0, px, 0, 0);
    g.drawImage(props.water, 0, 0, W, H);
    g.drawImage(props.far, -30 - lean * 2, ground + 12 - high, W + 60, high);

    g.save(); // light
    g.globalCompositeOperation = 'lighter';
    g.translate(W * 0.56 + lean * 26, -H * 0.14);
    for (let i = 0; i < 22; i++) {
      const turn = i / 22 * 2 * Math.PI + Math.sin(i * 2.7) * 0.08 + t * 2 * Math.PI / 190;
      if (Math.cos(turn) <= 0.5) continue; // the others shine up into the air
      const w = props.beam.w * (0.5 + 0.5 * (i * 7 % 5) / 4);
      g.save(); g.rotate(turn - lean * 0.1); g.globalAlpha = 0.75 + 0.25 * Math.sin(t * 0.6 + i * 1.9);
      g.drawImage(props.ray, -w / 2, 0, w, props.beam.h); g.restore();
    }
    g.restore();

    g.drawImage(props.near, -30 - lean * 4, ground + 14 - high * 0.68, W + 60, high * 0.68);
    for (let i = 0, n = Math.round(W / 16); i < n; i++) { // specks that float in the light
      const deep = 0.4 + (i * 0.618) % 1 * 0.6, x = ((i * 137.5 + t * (2 + deep * 4) - lean * 14 * deep) % W + W) % W, y = top + (i * 71.3 + Math.sin(t * 0.3 + i) * 9 + t * 1.3 * deep) % (ground - top);
      g.globalAlpha = 0.14 + 0.26 * (0.5 + 0.5 * Math.sin(t * 0.8 + i * 2.4)); this.#dot(x, y, deep * 1.1, deep * 1.1, '#e9f6ff');
    }
    g.globalAlpha = 1;
    for (const r of props.reef) g.drawImage(r.is, r.x - r.h * 1.6 - lean * 5, ground + 8 - r.h, r.h * 3.2, r.h + 16);

    props.plants.forEach((p, i) => { // blades bend with the water: the higher up, the further they go
      g.save(); g.transform(1, 0, -(Math.sin(t * 0.8 + i * 1.7) * 0.07 + lean * 0.12), 1, p.x - lean * 6, ground + 12);
      g.drawImage(p.is, -30, -p.h, 60, p.h); g.restore();
    });
    g.save(); g.translate(W * 0.4 - lean * 5, ground - 12 * k); g.rotate(-0.1);
    this.#put(props.server, 0, 0);
    if (t % 1.6 < 0.9) this.#dot(11 * k, 9 * k, 2, 2, world.tank.crashed.length ? '#ff6b5e' : '#7cf5b9');
    g.restore();

    for (const f of world.fish) if (!f.isWhale) this.#fish(f);
    for (const f of world.fish) if (f.isWhale) this.#fish(f);
    for (const f of world.flakes) { g.save(); g.translate(f.x, f.y); g.rotate(f.age * 1.4 + f.sway); this.#dot(0, 0, 3, 2, '#e8764e'); g.restore() }

    const { crashed, asleep } = world.tank, there = (c) => world.who(c.name)?.gone ?? 1;
    const floating = crashed.slice(0, 10).map((c, i) => {
      const at = world.shallows(i), x = at.x + Math.sin(t * 0.4 + i) * 8, y = at.y + Math.sin(t * 1.2 + i) * 2;
      g.save(); g.globalAlpha = there(c); g.translate(x, y); g.rotate(Math.sin(t + i) * 0.06); this.#put(props.floater, 0, 0); g.restore();
      return { c, x, y };
    });

    for (const b of world.bubbles) {
      const x = b.x - lean * b.r;
      const r = b.r * 10 / 9; g.drawImage(props.bubble, x - r, b.y - r, r * 2, r * 2);
    }

    g.drawImage(props.sand, -20 - lean * 8, ground - 8, W + 40, props.deep + 10);
    g.save(); g.beginPath(); g.rect(0, ground + 9, W, props.deep); g.clip(); g.globalCompositeOperation = 'lighter';
    for (const [speed, a] of [[7, 0.8], [-5, 0.55]]) {
      g.globalAlpha = a * (0.8 + 0.2 * Math.sin(t * 0.7 + speed));
      for (let x = ((t * speed - lean * 8) % 260 + 260) % 260 - 260; x < W; x += 260) g.drawImage(props.dance, x, ground + 9, 260, props.deep);
    }
    g.restore();
    const lying = asleep.slice(0, world.beds.length).map((c, i) => {
      const x = world.bed(i).x - lean * 8, y = world.bed(i).y + Math.sin(t * 0.9 + i) * 0.8, up = (t * 0.22 + i * 0.37) % 1;
      g.save(); g.globalAlpha = there(c); this.#put(props.sleeper, x, y);
      g.globalAlpha *= Math.min(1, up * 5, (1 - up) * 2.2); g.fillStyle = Art.css(0xe6f1fb, 0.9);
      const zx = x + (6 + Math.sin(up * 7) * 2.5) * k, zy = y - (4 + up * 26) * k;
      g.font = `700 ${11 * k}px ${FONT}`; g.fillText('z', zx, zy); g.font = `700 ${15 * k}px ${FONT}`; g.fillText('z', zx + 8 * k, zy - 10 * k);
      g.restore();
      return { c, x, y };
    });

    g.drawImage(props.swell, -W * 0.1 + Math.sin(t * 0.4 + 2) * 22, top - 14, W * 1.2, 26);
    g.save(); // the water's edge
    g.translate(W / 2 + Math.sin(t * 0.55) * 14, top); g.rotate(Math.sin(t * 0.9) * 0.003);
    g.drawImage(props.surface, -W * 0.6, -154, W * 1.2, 160); g.restore();
    g.drawImage(props.sky, 0, 0, W, top);

    // The crab, and what it says.
    const x = W - 48 * k + Math.sin(t * 0.35) * 9 - lean * 9, y = ground + 4;
    this.#put(props.crab, x, y - 1 - Math.abs(Math.sin(t * 5)) * Math.abs(Math.cos(t * 0.35)) * 1.6);

    // Names: the crashed ones always, the others when somebody asks.
    const over = (f) => f.y - f.s * (f.isWhale ? 0.52 : 0.9);
    if (names) for (const f of world.fish) if (f.fate === 'stays') this.#name(f.c.name, f.x, f.y + f.s * (f.isWhale ? 0.55 : 0.75));
    for (const { c, x, y } of floating) if (there(c) > 0.5) this.#name(c.name, x, y + 15 * k);
    if (names) for (const { c, x, y } of lying) this.#name(c.name, x, y + 9 * k);
    this.#say(world.news ?? line, x, y - 20 * k, '#0c447c', '#fff');
    for (const name of new Set([hover, world.picked])) {
      const f = name && world.who(name);
      if (f && f.gone < 0.5) this.#say(`${name} · ${sizeOf(f.c)}`, f.x - lean * f.s * 0.35, over(f), '#fff', Art.css(0x042c53, 0.9));
      const low = name && lying.find((l) => l.c.name === name);
      if (low && !f) this.#say(`${name} · asleep`, low.x, low.y - 10 * k, '#fff', Art.css(0x042c53, 0.9));
    }
  }

  #put(is, x, y) { const w = is.width / this.px, h = is.height / this.px; this.g.drawImage(is, x - w / 2, y - h / 2, w, h) }
  #dot(x, y, a, b, ink) { const { g } = this; g.fillStyle = ink; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill() }

  #pictures(f) {
    const had = this.#look.get(f), s = f.goal, dead = f.fate === 'floats', ink = dead ? Art.DEAD : f.ink, mind = dead ? 'dead' : 'awake';
    if (had && had.px === this.px && had.isWhale === f.isWhale && had.striped === f.striped && had.dead === dead && Math.abs(s / had.s - 1) < 0.05) return had;
    const w = s * (f.isWhale ? 3 : 3.2), h = s * (f.isWhale ? 1.5 : 2.1), draw = (work) => Art.picture(w, h, this.px, work);
    const now = {
      px: this.px, s, isWhale: f.isWhale, striped: f.striped, dead,
      body: draw((g) => f.isWhale ? Art.whaleBody(g, s, dead) : Art.fishBody(g, s, ink, f.striped, mind)), tail: draw((g) => f.isWhale ? Art.whaleTail(g, s, dead) : Art.fishTail(g, s, ink)),
    };
    this.#look.set(f, now);
    return now;
  }

  #fish(f) {
    const { g, lean } = this, { body, tail } = this.#pictures(f), edge = (x) => Math.abs(x) < 0.12 ? (x < 0 ? -0.12 : 0.12) : x, big = 1 + 0.16 * Math.sin(f.gulp * Math.PI);
    g.save();
    g.globalAlpha = Math.max(0, 1 - f.gone);
    g.translate(f.x - lean * f.s * 0.35, f.y);
    g.rotate(Math.atan2(f.vy, Math.max(18, Math.abs(f.vx))) * 0.55 * (f.facing >= 0 ? 1 : -1) * (1 - f.roll));
    // Turning is a scale from 1 through 0 to -1, as if it swam around. So is rolling over on its back.
    g.scale(edge(f.facing) * big, edge(Math.cos(f.roll * Math.PI)) * big);
    g.save();
    if (f.isWhale) { g.translate(-0.7 * f.s, 0); g.transform(1, Math.sin(f.wag) * 0.22, 0, 1, 0, 0); g.translate(0.7 * f.s, 0) } // up and down
    else { g.translate(-0.72 * f.s, 0); g.scale(0.8 + 0.24 * Math.sin(f.wag * 2), 1); g.translate(0.72 * f.s, 0) } // to and fro
    g.drawImage(tail, -f.w / 2, -f.h / 2, f.w, f.h);
    g.restore();
    g.drawImage(body, -f.w / 2, -f.h / 2, f.w, f.h);
    g.restore();
  }

  #name(text, x, y) {
    const { g, u, world } = this, size = 12 / u;
    g.font = `600 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'top';
    const w = g.measureText(text).width + size * 1.1, at = Math.min(Math.max(x, w / 2 + 4), world.w - w / 2 - 4);
    g.fillStyle = Art.css(0x042c53, 0.72); g.beginPath(); g.roundRect(at - w / 2, y, w, size * 1.5, size * 0.75); g.fill();
    g.fillStyle = '#fff'; g.fillText(text, at, y + size * 0.27);
    g.textAlign = 'start'; g.textBaseline = 'alphabetic';
  }

  /** A speech bubble whose tail ends at x, y. It stays inside the glass. */
  #say(text, x, y, ink, paper) {
    const { g, u, world } = this;
    let size = (15 + Math.min(4, Math.max(0, u - 1) * 4)) / u;
    g.font = `600 ${size}px ${FONT}`;
    const room = world.w - 60 / u, wide = g.measureText(text).width;
    if (wide > room) { size *= room / wide; g.font = `600 ${size}px ${FONT}` }
    const w = g.measureText(text).width + size * 1.7, h = size * 2.1, m = 12 / u, tip = size * 0.6;
    const left = Math.min(Math.max(x - w / 2, m), world.w - m - w), tx = Math.min(Math.max(x, left + size * 1.2), left + w - size * 1.2), b = y - tip;
    g.fillStyle = paper; g.beginPath(); g.roundRect(left, b - h, w, h, size);
    g.moveTo(tx + tip, b - 0.5); g.lineTo(tx, b + tip); g.lineTo(tx - tip, b - 0.5); g.closePath(); g.fill();
    g.fillStyle = ink; g.textBaseline = 'middle'; g.fillText(text, left + size * 0.85, b - h / 2 + size * 0.06); g.textBaseline = 'alphabetic';
  }
}
