// The page around the tank: asks the server, listens to fingers and keys, and keeps the clock running.
import { Tank, World, sizeOf } from './world.js';
import { Stage } from './stage.js';
import * as Art from './art.js';

const $ = (id) => document.getElementById(id), root = document.documentElement;
const feed = location.hash === '#demo' ? 'demo' : root.dataset.feed, calm = matchMedia('(prefers-reduced-motion: reduce)');
const glass = $('glass'), g = glass.getContext('2d', { alpha: false }), world = new World(), stage = new Stage(world);
const keep = { get: (k) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch { /* private window */ } } };
let u = 1, ratio = 1, lean = 0, leanTo = 0, line = 0, hover = null, heard = 0, trouble = false;
let light = keep.get('tank-light') || 'clock', names = keep.get('tank-names') === '1';

// MARK: The glass

function fit() {
  const w = innerWidth, h = innerHeight;
  if (w < 40 || h < 40) return;
  ratio = Math.min(2, devicePixelRatio || 1);
  glass.width = Math.round(w * ratio); glass.height = Math.round(h * ratio);
  // A phone sees what the iPhone app shows. A wide screen gets a wider tank instead of bigger fish.
  u = Math.sqrt(w * h) / (533 + 120 * Math.min(1, Math.max(0, w / h - 0.5)));
  const small = h <= 300;
  world.fill(w / u, h / u, small ? 14 : Math.max(38, 60 / u), 42 + (feed === 'demo' && !small ? 44 / u : 0));
  draw();
}
const mood = () => light === 'clock' ? Art.moodAt(new Date().getHours()) : light;
function draw() {
  const lines = world.tank.lines, now = mood();
  if (root.dataset.mood !== now) root.dataset.mood = now;
  stage.draw(g, { u, ratio, mood: now, lean, line: heard ? lines[line % lines.length] : 'One moment…', names, hover });
}
let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!calm.matches) { lean += (leanTo - lean) * Math.min(1, dt * 3); world.step(dt); if (pointer) hover = world.at(...pointer)?.c.name ?? sleeper(...pointer); draw() }
  requestAnimationFrame(frame);
}
/** For people who want less motion: let everything arrive at once, and show that. */
function settle() { if (!calm.matches) return; for (let i = 0; i < 400; i++) world.step(0.05); draw() }

// MARK: News

function tell(file) {
  const tank = new Tank(file);
  heard = Date.now(); trouble = false;
  world.update(tank);
  settle(); say(); who();
}
function say() {
  const { running, asleep, crashed, hidden } = world.tank, dead = crashed.length ? `${crashed.length} belly-up` : '';
  const text = trouble ? (heard ? `No answer since ${new Date(heard).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'No answer from your server yet')
    : !heard ? 'Looking for your server…' : [`${running.length + hidden} swimming`, asleep.length && `${asleep.length} asleep`, dead].filter(Boolean).join(', ');
  if ($('state').textContent !== text) $('state').textContent = text;
  document.title = trouble ? 'No answer · Nyx Tank' : dead ? `${dead} · Nyx Tank` : 'Nyx Tank';
  glass.setAttribute('aria-label', `Fish tank. ${text}`);
}
async function listen() {
  if (!document.hidden) {
    try {
      const reply = await fetch(feed, { cache: 'no-store', signal: AbortSignal.timeout(9000) });
      if (!reply.ok) throw new Error(`the server said ${reply.status}`);
      tell(await reply.json());
    } catch (e) { console.warn('no fish:', e.message); trouble = true; say() }
  }
  setTimeout(listen, 5000);
}

// MARK: Who is here

const panel = $('who');
function portrait(c) {
  const is = document.createElement('canvas'), p = is.getContext('2d'); is.width = 104; is.height = 60; p.scale(2, 2); p.translate(26, 15);
  if (c === world.tank.whale) { Art.whaleTail(p, 18); Art.whaleBody(p, 18); return is }
  const awake = c.state === 'running', s = awake ? Math.min(14, (6 + 5.4 * Math.log10(c.mb + 1)) * 0.72) : 10, dead = c.state === 'crashed', ink = awake ? Art.inkOf(c) : dead ? Art.DEAD : Art.SLEEPING;
  if (dead) p.scale(1, -1);
  Art.fishTail(p, s, ink); Art.fishBody(p, s, ink, c.mb > 30, awake ? 'awake' : dead ? 'dead' : 'asleep');
  return is;
}
let shown = '';
function who() {
  if (panel.hidden) return;
  const { running, asleep, crashed, hidden } = world.tank, key = JSON.stringify([running.map((c) => [c.name, sizeOf(c)]), asleep, crashed]);
  if (key === shown) return;
  shown = key;
  const at = panel.scrollTop, focus = panel.contains(document.activeElement) ? document.activeElement.dataset.name : null, parts = [];
  for (const [title, list] of [['Belly-up', crashed], [`${running.length + hidden} swimming${hidden ? `, the biggest ${running.length} shown` : ''}`, running], [`${asleep.length} asleep`, asleep]]) {
    if (!list.length) continue;
    const h = document.createElement('h2'); h.textContent = title; parts.push(h);
    for (const c of list) {
      const b = document.createElement('button'), n = document.createElement('b'), m = document.createElement('i');
      b.type = 'button'; b.dataset.name = c.name; n.textContent = c.name; m.textContent = c.state === 'running' ? sizeOf(c) : '';
      b.append(portrait(c), n, m); parts.push(b);
    }
  }
  panel.replaceChildren(...parts); panel.scrollTop = at;
  if (focus) [...panel.querySelectorAll('button')].find((b) => b.dataset.name === focus)?.focus();
}
panel.onclick = (e) => { const b = e.target.closest('button'); if (b) { world.pick(b.dataset.name, 6); draw() } };
function open(yes) { panel.hidden = !yes; $('list').setAttribute('aria-expanded', yes); shown = ''; who() }

// MARK: Fingers and keys

let pointer = null;
const spot = (e) => [e.clientX / u, e.clientY / u];
const sleeper = (x, y) => y < world.ground - 12 ? null : world.tank.asleep.find((c, i) => i < world.beds.length && Math.abs(world.bed(i).x - x) < 15)?.name ?? null;
glass.onpointermove = (e) => {
  if (e.pointerType !== 'mouse') return;
  pointer = spot(e); leanTo = (e.clientX / innerWidth - 0.5) * 1.2;
  hover = world.at(...pointer)?.c.name ?? sleeper(...pointer);
  glass.style.cursor = hover ? 'pointer' : 'default';
  if (calm.matches) draw();
};
glass.onpointerleave = () => { pointer = hover = null; leanTo = 0 };
glass.onclick = (e) => {
  const [x, y] = spot(e), { k, w, ground } = world, f = world.at(x, y), low = sleeper(x, y);
  if (y > ground - 74 * k && x > w - 90 * k) { line++; world.news = null }
  else if (Math.abs(x - w * 0.4) < 26 * k && y > ground - 42 * k) open(panel.hidden);
  else if (f) { world.pick(f.c.name); f.fright = 0.7 }
  else if (low) world.pick(low);
  else world.food(x, y);
  if (calm.matches) draw();
};

const LIGHTS = {
  clock: ['by the clock', 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'], day: ['day', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.600 17.600 19 19M19 5l-1.400 1.400M6.400 17.600 5 19'],
  dusk: ['dusk', 'M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5M9.500 6.500 12 9l2.500-2.500M4 11l1.500 1M20 11l-1.500 1'], night: ['night', 'M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z'],
};
function buttons() {
  const [text, path] = LIGHTS[light] ?? LIGHTS[light = 'clock'];
  $('light').querySelector('path').setAttribute('d', path); $('light').setAttribute('aria-label', `Light: ${text}`); $('light').title = `Light: ${text} (L)`;
  $('names').setAttribute('aria-pressed', names);
  if (calm.matches) draw();
}
const act = {
  light() { const all = Object.keys(LIGHTS); light = all[(all.indexOf(light) + 1) % all.length]; keep.set('tank-light', light); buttons() },
  names() { names = !names; keep.set('tank-names', names ? '1' : '0'); buttons() },
  list() { open(panel.hidden) },
  full() { (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()).catch(() => {}) },
};
for (const id in act) $(id).onclick = act[id];
if (!document.fullscreenEnabled) $('full').hidden = true;
onkeydown = (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape' && !panel.hidden) { open(false); $('list').focus() }
  ({ l: act.light, n: act.names, w: act.list, f: $('full').hidden ? null : act.full })[e.key.toLowerCase()]?.();
};
setInterval(() => { if (!hover) line++ }, 12000); // the crab has more to tell

// MARK: Off we go

onresize = fit; calm.onchange = settle;
fit(); buttons(); requestAnimationFrame(frame);
if (feed === 'demo') { $('demo').hidden = false; (await import('./demo.js')).start(tell, $('demo')) } else listen();
