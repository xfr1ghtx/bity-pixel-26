(() => {
const { ready, draw, prepare, focus, tidy, steps, number } = window.SCENE;
const SETTLED = 60, FRAME = 1000 / 30, END = steps.length - 1, SETTLES = { opening: 0, title: 5.3, nominees: 4.3, winner: 7, rest: 5.5, closing: 3 };
let step = 0, t0 = 0, last = 0, typed = '', timer;
const now = () => performance.now() / 1000;
const open = (n, from = 0) => { step = n; t0 = now() - from; };
const full = () => document.documentElement.requestFullscreen?.().catch(() => {});

function next() {
  if (now() - last < .35) return; last = now(); // a double press must not skip a slide
  if (step === 0 && !document.fullscreenElement) full();
  if (step < END) open(step + 1);
}
function prev() { if (step > 0) open(step - 1, SETTLED); }
// a typed number opens the title slide of that nomination; 0 is the opening frame
function digit(d) {
  typed += d; clearTimeout(timer);
  timer = setTimeout(() => { const n = +typed; typed = ''; if (n === 0) return open(0, SETTLED); const i = steps.findIndex(s => s.kind === 'title' && number(s.n) === n); if (i > 0) open(i); }, typed === '1' ? 700 : 0);
}

const KEYS = { ArrowRight: next, ArrowDown: next, PageDown: next, Space: next, Enter: next, ArrowLeft: prev, ArrowUp: prev, PageUp: prev, Backspace: prev,
  KeyF: () => document.fullscreenElement ? document.exitFullscreen() : full(), KeyR: () => open(step), Home: () => open(0, SETTLED), End: () => open(END) };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const d = /^(?:Digit|Numpad)(\d)$/.exec(e.code), f = d ? () => digit(d[1]) : KEYS[e.code] || KEYS[e.key];
  if (!f) return; e.preventDefault(); if (!e.repeat) f();
});
addEventListener('click', next);
addEventListener('contextmenu', e => { e.preventDefault(); prev(); });

// the display must not fall asleep during the ceremony
let lock; const awake = () => { if (navigator.wakeLock && document.visibilityState === 'visible' && (!lock || lock.released)) navigator.wakeLock.request('screen').then(l => lock = l).catch(() => {}); };
for (const e of ['click', 'keydown']) addEventListener(e, awake); document.addEventListener('visibilitychange', awake); awake();

const stats = window.STATS = { frames: 0, ready: 0, get slide() { return `${steps[step].kind} ${number(steps[step].n)}`; } };
let prevF = 0;
function frame(ts) {
  requestAnimationFrame(frame); if (ts - prevF < FRAME - 7) return; prevF = ts; stats.frames++;
  const t = now() - t0; if (t > SETTLES[steps[step].kind]) { focus(step); tidy(4); } // the next slide is prepared in small slices once this one stands still
  draw(step, t, now());
}
// 1920x1080 by default. The opening frame is shown at once; the first nominations are ready before the show starts
const breath = () => new Promise(r => requestAnimationFrame(() => setTimeout(r)));
const WARM = steps.findIndex(s => s.kind === 'nominees');
ready.then(async () => {
  await prepare(window.QUALITY || .5); focus(0); while (tidy(60)) await breath();
  for (const [i, t] of [[1, .6], [1, 3], [2, .7], [2, 3], [2, 4.6], [WARM, 1], [WARM, 2.6], [WARM + 1, 1.3], [WARM + 1, 3], [0, 60]]) { draw(i, t, 0); await breath(); } // every kind of drawing has run once
  focus(0); t0 = now(); step = 0; stats.ready = performance.now(); requestAnimationFrame(frame);
});
})();
