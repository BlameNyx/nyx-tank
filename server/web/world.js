// Who lives in the tank, and how they swim. The same rules as Shared/Tank.swift, Shared/Layout.swift and App/World.swift.
import { Dice, inkOf } from './art.js';

const K = 1.24, clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x)), any = (lo, hi) => lo + Math.random() * (hi - lo);

const container = (name, mb, state) => ({ name, mb, state, family: name.split('-').find(Boolean) ?? name });
export function sizeOf(c) {
  if (c.mb >= 1000) return `${(c.mb / 1024).toFixed(1)} GB`;
  return c.mb >= 1 ? `${Math.round(c.mb)} MB` : `${Math.round(c.mb * 1024)} KB`;
}

/** What the server says, made into fish. Anything odd in there is left out. */
export class Tank {
  constructor(file = {}) {
    const tidy = (names, state) => [...new Set((Array.isArray(names) ? names : []).map((n) => String(n).slice(0, 40)))].sort().map((n) => container(n, 0, state));
    this.running = Object.entries(file.running ?? {}).map(([name, mb]) => container(name.slice(0, 40), clamp(Number(mb) || 0, 0, 1e6), 'running'))
      .sort((a, b) => b.mb - a.mb || (a.name < b.name ? -1 : 1));
    this.hidden = Math.max(0, this.running.length - 90); // a tank this size is full
    this.running.length = Math.min(90, this.running.length);
    this.asleep = tidy(file.asleep, 'asleep');
    this.crashed = tidy(file.crashed, 'crashed');
    const [first, second] = this.running;
    // The whale is whoever eats at least twice as much as the next one.
    this.whale = first && (!second || first.mb >= second.mb * 2) ? first : null;
  }
  get all() { return [...this.running, ...this.crashed, ...this.asleep] }

  /** What the crab has to say. Bad news first, and then nothing else. */
  get lines() {
    const { running, asleep, crashed, whale } = this, count = this.all.length + this.hidden;
    if (crashed.length) return [crashed.length === 1 ? `${crashed[0].name} is belly-up` : `${crashed.length} are belly-up`];
    if (!running.length) return ['Nobody home'];
    const out = [`${count} containers. One user.`], total = running.reduce((n, c) => n + c.mb, 0), tiny = running.at(-1);
    const share = whale && total ? Math.round(whale.mb / total * 100) : 0;
    if (share >= 15) out.push(`${whale.name} ate ${share}% of the food`);
    if (tiny.mb > 0 && tiny.mb < 1) out.push(`${tiny.name} lives on ${sizeOf(tiny)}`);
    if (total >= 1024) out.push(`${(total / 1024).toFixed(1)} GB of fish in here`);
    if (asleep.length > 1) out.push(`${asleep.length} asleep. Let them.`);
    const families = new Map();
    for (const c of running) families.set(c.family, (families.get(c.family) ?? 0) + 1);
    const [big] = [...families].filter(([, n]) => n > 2).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    if (big) out.push(`${big[0]} is a family of ${big[1]}`);
    return out;
  }
}

export class World {
  k = K; w = 0; h = 0; time = 0;
  tank = new Tank(); fish = []; flakes = []; bubbles = [];
  picked = null; news = null;
  #pickedUntil = 0; #newsUntil = 0; #filled = false;

  who(name) { return this.fish.find((f) => f.c.name === name) }

  /** `top` is where the water begins, `deep` how much sand there is. */
  fill(w, h, top, deep) {
    const rx = this.w ? w / this.w : 1, ry = this.h ? h / this.h : 1;
    Object.assign(this, { w, h, top, ground: h - deep });
    for (const f of this.fish) { f.x *= rx; f.y *= ry }
    const roles = this.#roles();
    for (const r of roles) { const f = this.who(r.c.name); if (f) Object.assign(f, { home: r.home, goal: r.s, s: r.s }) }
    const spot = (list, f) => Math.max(0, list.findIndex((c) => c.name === f.c.name));
    for (const f of this.fish) if (f.goingTo) f.goingTo = f.fate === 'sleeps' ? this.bed(spot(this.tank.asleep, f)) : this.shallows(spot(this.tank.crashed, f));
    this.bubbles = Array.from({ length: Math.round(26 * Math.max(1, w / 500)) }, () => ({ x: any(0, w), y: any(top, this.ground), r: any(1.4, 5), sway: any(0, 6) }));
    this.most = this.bubbles.length;
  }

  // MARK: Who swims where

  #roles() {
    const { tank, w: W } = this, whale = tank.whale;
    const small = tank.running.filter((c) => c !== whale && c.mb < 12)
      .sort((a, b) => a.family === b.family ? (a.name < b.name ? -1 : 1) : a.family < b.family ? -1 : 1);
    const crowd = tank.running.length - small.length + Math.ceil(small.length / 4);
    const k = K * clamp(Math.sqrt(26 / Math.max(1, crowd)), 0.62, 1.2);
    const length = (mb) => (6 + 5.4 * Math.log10(mb + 1)) * k;
    const member = (c) => ({ c, x: 0, y: 0, s: c === whale ? 50 * Math.min(k, K) : length(c.mb), ink: inkOf(c), striped: c.mb > 30 });

    // Bigger ones swim alone, small ones in fours with their family.
    const groups = tank.running.filter((c) => c === whale || c.mb >= 12).map((c) => {
      const m = member(c);
      return { id: c.name, members: [m], w: m.s * 3.2, h: m.s * (c === whale ? 1.5 : 2.1), isWhale: c === whale };
    });
    for (let i = 0; i < small.length; i += 4) {
      const list = small.slice(i, i + 4).map(member), dice = new Dice(Dice.seed(list[0].c.name)), s = Math.max(...list.map((m) => m.s));
      const spots = [[1.5, -0.2], [-1.2, -1.15], [-1.5, 1.05], [-4.1, 0.1]];
      list.forEach((m, j) => {
        const dx = (dice.next() - 0.5) * 0.7, dy = (dice.next() - 0.5) * 0.5;
        m.x = (spots[j][0] + dx + (list.length > 1 ? 1.3 : -1.5)) * s; m.y = (spots[j][1] + dy) * s;
      });
      groups.push({ id: list[0].c.name, members: list, w: s * (list.length > 1 ? 9.6 : 3.9), h: s * 4.9 });
    }

    // One lane each, from the top down. Names decide, so a fish keeps its lane when its memory changes.
    const golden = (i) => (i * 0.6180339887 + 0.31) % 1, lo = this.top + 6 * k, hi = this.ground - 12 * k;
    const lanes = groups.filter((g) => !g.isWhale).sort((a, b) => a.id < b.id ? -1 : 1);
    lanes.map((g, i) => [golden(i), g]).sort((a, b) => a[0] - b[0]).forEach(([, g], row) => {
      const dice = new Dice(Dice.seed(g.id) ^ 0x9e37), reach = Math.max(4, W / 2 - g.w * 0.46);
      g.cy = lo + g.h / 4 + (hi - lo - g.h / 2) * (row + 0.5) / lanes.length;
      g.X = reach * (0.62 + 0.38 * dice.next()); dice.next(); dice.next(); dice.next();
      g.cx = W / 2 + (dice.next() - 0.5) * 2 * Math.max(0, reach - g.X);
      g.phase = row * 2.39996 + (dice.next() - 0.5) * 0.8;
    });
    for (const g of groups) if (g.isWhale) Object.assign(g, { cx: W / 2, cy: lo + (hi - lo) * 0.38, X: Math.max(4, W / 2 - g.w * 0.36), phase: 2.2 });

    return groups.flatMap((g) => g.members.map((m) => {
      const tall = m.s * (g.isWhale ? 1.5 : 2.1), boss = g.members[0], y = clamp(g.cy, this.top + tall, this.ground - tall);
      return {
        c: m.c, s: m.s, isWhale: !!g.isWhale, ink: m.ink, striped: m.striped, x: g.cx + g.X * Math.cos(g.phase) + m.x, y: y + m.y, home: y,
        heading: Math.sin(g.phase) > 0 ? -1 : 1, leader: m === boss ? null : boss.c.name, place: { x: (m.x - boss.x) * 1.2, y: (m.y - boss.y) * 1.2 },
      };
    }));
  }

  #born(r) {
    return {
      ...r, goal: r.s, vx: 0, vy: 0, facing: r.heading, beat: any(0, 6), wag: 0, gulp: 0, fright: 0, roll: 0, gone: 0, entering: false,
      fate: 'stays', goingTo: null, cruise: r.isWhale ? 11 : 14 + 90 / (r.s + 4) + any(0, 8),
      get w() { return this.s * (this.isWhale ? 3 : 3.2) }, get h() { return this.s * (this.isWhale ? 1.5 : 2.1) },
    };
  }

  /** Where the sleepers lie: left of the little server first, then between it and the crab. */
  get beds() {
    const step = 27 * K, out = [];
    for (let x = 24 * K; x < this.w * 0.4 - 34 * K; x += step) out.push(x);
    for (let x = this.w * 0.4 + 44 * K; x < this.w - 100 * K; x += step) out.push(x);
    return out;
  }
  bed(i) { const b = this.beds; return { x: b[Math.min(i, b.length - 1)] ?? 24 * K, y: this.ground + 3 } }
  /** Where the unlucky ones float. */
  shallows(i) { return { x: this.w * [0.24, 0.41, 0.58, 0.75, 0.9, 0.32, 0.5, 0.67, 0.83, 0.14][Math.min(i, 9)], y: this.top + 13 } }

  // MARK: News from the server

  /** Fish grow and shrink, new ones swim in, stopped ones go to sleep and crashed ones float up. */
  update(tank) {
    const old = this.tank, first = !this.#filled, words = [];
    this.tank = tank; this.#filled = true;
    if (first) { this.fish = this.#roles().map((r) => this.#born(r)); return }
    const known = new Set(old.all.map((c) => c.name)), was = (list, name) => list.findIndex((c) => c.name === name);
    for (const r of this.#roles()) {
      const { name } = r.c, f = this.who(name);
      if (f) {
        // Everyone keeps their lane, so the tank stays calm. Only who left the school or became the whale finds a new one.
        if (f.isWhale !== r.isWhale || !f.leader !== !r.leader || f.fate !== 'stays') f.home = r.home;
        if (f.isWhale !== r.isWhale) f.cruise = r.isWhale ? 11 : 14 + 90 / (r.s + 4);
        if (f.fate !== 'stays') { Object.assign(f, { fate: 'stays', gone: 0, goingTo: null }); words.push(`${name} is back`) }
        Object.assign(f, { c: r.c, goal: r.s, leader: r.leader, place: r.place, isWhale: r.isWhale, striped: r.striped });
        continue;
      }
      const n = this.#born(r), slept = was(old.asleep, name), died = was(old.crashed, name);
      if (slept >= 0) { Object.assign(n, this.bed(slept)); n.y -= n.h * 0.3; words.push(`${name} woke up`) }
      else if (died >= 0) { Object.assign(n, this.shallows(died), { roll: 1 }); words.push(`${name} is back`) }
      else { n.x = n.heading > 0 ? -n.w : this.w + n.w; n.entering = true; if (!known.has(name)) words.push(`${name} moved in`) }
      n.s = r.s * 0.5;
      this.fish.push(n);
    }
    const swimming = new Set(tank.running.map((c) => c.name));
    for (const f of this.fish) {
      const { name } = f.c;
      if (swimming.has(name)) continue;
      const slept = was(tank.asleep, name), died = was(tank.crashed, name);
      f.leader = null;
      if (slept >= 0) { if (f.fate !== 'sleeps') words.push(`${name} went to sleep`); f.fate = 'sleeps'; f.goingTo = this.bed(slept) }
      else if (died >= 0) { f.fate = 'floats'; f.goingTo = this.shallows(died) }
      else { if (f.fate !== 'leaves') words.push(`${name} moved out`); f.fate = 'leaves'; f.heading = f.x > this.w / 2 ? 1 : -1 }
    }
    // Someone crashed: then the crab's own line says it, for as long as it's true.
    if (tank.crashed.length) this.news = null;
    else if (words.length) { this.news = words.length === 1 ? words[0] : `${words[0]}, and ${words.length - 1} more`; this.#newsUntil = this.time + 9 }
  }

  // MARK: Fingers

  /** Who is at this place, if anyone. */
  at(x, y) {
    const gap = (f) => Math.hypot(Math.max(0, Math.abs(f.x - x) - f.s), Math.max(0, Math.abs(f.y - y) - f.s * 0.5));
    let best = null, near = 12;
    for (const f of this.fish) if (gap(f) < near) { near = gap(f); best = f }
    return best;
  }
  pick(name, long = 4) { this.picked = name; this.#pickedUntil = this.time + long }
  food(x, y) {
    if (y < this.top - 10 || y > this.ground) return;
    for (let i = 0; i < 5; i++) this.flakes.push({ x: x + any(-16, 16), y: y + any(-8, 8), sway: any(0, 6), fall: any(14, 24), age: 0, hunters: [] });
    this.flakes.splice(0, this.flakes.length - 60);
  }

  // MARK: One frame

  step(dt) {
    this.time += dt;
    if (this.time > this.#pickedUntil) this.picked = null;
    if (this.time > this.#newsUntil) this.news = null;
    this.#feed(dt);
    for (const f of this.fish) f.fate === 'stays' ? this.#swim(f, dt) : this.#go(f, dt);
    this.fish = this.fish.filter((f) => f.gone < 1);
    this.#rise(dt);
  }

  #swim(f, dt) {
    const t = this.time, edge = f.s * 1.3, flake = this.flakes.find((j) => j.hunters.includes(f)), boss = f.leader && this.who(f.leader);
    let wx = f.heading * f.cruise, wy = (f.home + Math.sin(t * 0.7 + f.beat) * 7 * K - f.y) * 0.8, grip = 2.2;
    if (flake) { // dinner
      const dx = flake.x - f.x - f.facing * f.s * 0.6, dy = flake.y - f.y, far = Math.max(1, Math.hypot(dx, dy)), speed = f.isWhale ? 46 : 105;
      wx = dx / far * speed; wy = dy / far * speed; grip = 4;
      if (Math.hypot(flake.x - f.x, flake.y - f.y) < f.s + 5) {
        this.flakes.splice(this.flakes.indexOf(flake), 1); f.gulp = 1;
        this.bubbles.push({ x: f.x + f.facing * f.s, y: f.y - 2, r: any(1.5, 3), sway: t });
      }
    } else if (boss?.fate === 'stays') {
      wx = boss.vx + (boss.x + f.place.x * boss.facing - f.x) * 1.4;
      wy = boss.vy + (boss.y + f.place.y + Math.sin(t * 1.3 + f.beat) * 2.5 - f.y) * 1.4;
      const fast = Math.hypot(wx, wy); if (fast > 95) { wx *= 95 / fast; wy *= 95 / fast }
      f.heading = boss.heading;
    } else {
      if (f.x > this.w - edge) f.heading = -1; else if (f.x < edge) f.heading = 1; else if (Math.random() < dt / 22) f.heading *= -1;
      wx = f.heading * f.cruise * (f.entering ? 2.4 : 1);
    }
    if (f.fright > 0) { f.fright -= dt; wx = f.facing * 190; grip = 7 }
    const climb = f.isWhale ? 40 : 70;
    this.#move(f, wx, clamp(wy, -climb, climb), grip, dt);
    if (f.entering) f.entering = f.x < f.s * 1.2 || f.x > this.w - f.s * 1.2;
    else f.x = clamp(f.x, f.s * 1.15, this.w - f.s * 1.15);
    f.y = clamp(f.y, this.top + (f.roll > 0 ? 0 : f.h * 0.4), this.ground - f.h * 0.3);
    f.roll = Math.max(0, f.roll - dt * 0.9);
  }

  /** Its last way, for now. */
  #go(f, dt) {
    if (f.fate === 'leaves') {
      this.#move(f, f.heading * 95, 0, 2, dt);
      if (f.x < -f.w || f.x > this.w + f.w) f.gone = 1;
      return;
    }
    const floats = f.fate === 'floats', dx = f.goingTo.x - f.x, dy = f.goingTo.y + (floats ? f.h * 0.1 : -f.h * 0.22) - f.y, far = Math.hypot(dx, dy);
    if (floats) f.roll = Math.min(1, f.roll + dt * 0.8);
    const speed = Math.min(floats ? 62 : 70, far * 1.6) / Math.max(1, far);
    this.#move(f, dx * speed, dy * speed, floats ? 1.2 : 2.4, dt, !floats); // a crashed one moves no fin
    if (far < 14) f.gone += dt * 1.4;
  }

  #move(f, wx, wy, grip, dt, swims = true) {
    const e = Math.min(1, dt * grip);
    f.vx += (wx - f.vx) * e; f.vy += (wy - f.vy) * e;
    f.x += f.vx * dt; f.y += f.vy * dt;
    f.s += (f.goal - f.s) * Math.min(1, dt * 1.1);
    f.gulp = Math.max(0, f.gulp - dt * 2.4);
    if (!swims) return;
    const look = f.vx > 4 ? 1 : f.vx < -4 ? -1 : f.facing >= 0 ? 1 : -1;
    f.facing += (look - f.facing) * Math.min(1, dt * (f.isWhale ? 3.2 : 8));
    f.wag += dt * (f.isWhale ? 1.9 : 4 + Math.hypot(f.vx, f.vy) * 0.16);
  }

  #feed(dt) {
    for (const j of this.flakes) {
      j.age += dt;
      if (j.y < this.ground - 2) { j.y += j.fall * dt; j.x += Math.sin(this.time * 2 + j.sway) * 9 * dt }
      j.hunters = j.hunters.filter((f) => f.fate === 'stays');
      if (j.hunters.length || j.age <= 0.25) continue;
      const busy = new Set(this.flakes.flatMap((o) => o.hunters)), far = (f) => Math.hypot(f.x - j.x, f.y - j.y);
      j.hunters = this.fish.filter((f) => !busy.has(f) && f.fate === 'stays').sort((a, b) => far(a) - far(b)).slice(0, 2);
    }
    this.flakes = this.flakes.filter((j) => j.age <= 25);
  }

  #rise(dt) {
    for (const b of this.bubbles) { b.y -= (13 + b.r * 4) * dt; b.x += Math.sin(this.time * 1.6 + b.sway) * 6 * dt }
    this.bubbles = this.bubbles.filter((b) => b.y >= this.top);
    while (this.bubbles.length < this.most) this.bubbles.push({ x: Math.random() < 0.5 ? this.w * 0.4 + any(-8, 8) : any(0, this.w), y: this.ground - any(0, 30), r: any(1.4, 5), sway: any(0, 6) });
  }
}
