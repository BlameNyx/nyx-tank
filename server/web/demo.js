// A server that doesn't exist: made-up containers, and things that happen to them.
const file = {
  running: {
    browser: 1290, 'home-hub': 430, adblock: 142, movies: 124, 'movies-subs': 118, mail: 74, lab: 72, bridge: 66, sensors: 63, money: 57, tunnel: 49,
    panel: 41, 'shop-crm': 28, relay: 27, 'shop-web': 19, chat: 14, proxy: 14, names: 13, 'tv-remote': 9, agent: 8, waker: 7, scripts: 6, 'school-api': 5,
    car: 5, 'shop-chat': 3.5, 'music-sync': 3, 'shop-api': 2.6, photos: 2.4, forms: 2.2, solver: 1.9, sorter: 1.3, calendar: 1.2, school: 0.9, music: 0.7,
    game: 0.6, search: 0.5, draft: 0.05,
  },
  asleep: ['blocks-1', 'blocks-2', 'console'], crashed: [],
};

export function start(tell, bar) {
  const { running, asleep, crashed } = file, was = { 'blocks-1': 900, 'blocks-2': 640, console: 22 };
  const take = (list, name) => list.splice(list.indexOf(name), 1);
  const stop = (name, list) => { if (name in running) { was[name] = running[name]; delete running[name]; list.push(name) } };
  const run = (name) => { for (const list of [asleep, crashed]) if (list.includes(name)) { take(list, name); running[name] = was[name] } };
  const one = () => { const all = Object.keys(running).filter((n) => running[n] > 12 && n !== 'browser'); return all[Math.floor(Math.random() * all.length)] };
  const news = () => tell(structuredClone(file));

  // Until somebody takes over, small things happen by themselves.
  const story = [() => stop('mail', crashed), () => run('mail'), () => run('blocks-1'), () => stop('car', asleep), () => stop('blocks-1', asleep), () => run('car')];
  let next = 0, mine = false;
  setInterval(() => {
    if (!mine) story[next++ % story.length]();
    for (const n in running) running[n] *= 0.98 + Math.random() * 0.04;
    news();
  }, 11000);
  bar.onclick = (e) => {
    const what = e.target.dataset.do, name = one();
    if (!what) return;
    mine = true;
    if (what === 'wake') [...asleep, ...crashed].forEach(run); else if (name) stop(name, what === 'crash' ? crashed : asleep);
    news();
  };
  news();
}
