(() => {
// Plays the pre-rendered slides. A clip = the entrance (HOLD seconds) + an ambient loop that ends where it began.
const HOLD = { opening: 0, title: 8, nominees: 8, winner: 9.5, rest: 8, closing: 3 }, STEPS = window.STEPS, END = STEPS.length - 1;
let set = new URLSearchParams(location.search).has('light') ? 'light' : 'clips', step = 0, cur, twin, ahead, token = 0, last = 0, typed = '', timer;
const now = () => performance.now(), hold = i => HOLD[STEPS[i].kind], src = i => `${set}/${String(i).padStart(2, '0')}.mp4`;

// at most three videos exist: the open slide, its twin waiting at the start of the loop, and the next slide
function make(i, at) {
  const v = document.createElement('video'); Object.assign(v, { muted: true, playsInline: true, preload: 'auto', disablePictureInPicture: true, src: src(i) }); v.step = i;
  v.addEventListener('error', () => { if (v.getAttribute('src')) window.PROBLEM = v.src; }); if (at) v.currentTime = at; document.body.prepend(v); return v;
}
function drop(v) { if (!v) return; v.pause(); v.remove(); v.removeAttribute('src'); v.load(); }
const shown = (v, fn) => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(fn) : v.addEventListener('timeupdate', fn, { once: true });
function start(v, then) { shown(v, then); v.play().catch(() => {}); }

function open(i, from = 0) {
  const id = ++token, old = [cur, twin], v = ahead && ahead.step === i && !from ? ahead : make(i, from); if (ahead && ahead !== v) drop(ahead); ahead = twin = null; step = i; cur = v;
  start(v, () => { // the old slide stays on screen until the first frame of the new one is there
    if (id !== token) return; v.style.zIndex = 2; old.forEach(o => o !== v && drop(o)); watch(v, id);
    setTimeout(() => { if (id !== token) return; twin = make(i, hold(i)); if (i < END) ahead = make(i + 1); }, 300);
  }); if (old[0]) old[0].style.zIndex = 1; if (old[1]) old[1].style.zIndex = 0;
}
// near the end of the loop the twin takes over, so there is no pause for seeking
function watch(v, id) {
  const swap = () => {
    if (id !== token || v.swapped) return; const t = twin; if (!t || t.readyState < 3) { if (v.ended) { v.currentTime = hold(v.step); v.play().catch(() => {}); } return; } v.swapped = true;
    start(t, () => { if (id !== token) return; t.style.zIndex = 2; v.style.zIndex = 1; cur = t; twin = v; v.pause(); v.swapped = false; v.currentTime = hold(v.step); watch(t, id); });
  };
  v.onended = swap; if (!v.requestVideoFrameCallback) return;
  const tick = (_, m) => { if (id !== token || cur !== v) return; if (v.duration - m.mediaTime < .04) swap(); else v.requestVideoFrameCallback(tick); }; v.requestVideoFrameCallback(tick);
}

const full = () => document.documentElement.requestFullscreen?.().catch(() => {});
function next() { if (now() - last < 350) return; last = now(); if (step === 0 && !document.fullscreenElement) full(); if (step < END) open(step + 1); } // a double press must not skip a slide
function prev() { if (step > 0) open(step - 1, hold(step - 1)); }
// a typed number opens the title slide of that nomination; 0 is the opening frame
function digit(d) { typed += d; clearTimeout(timer); timer = setTimeout(() => { const n = +typed; typed = ''; const i = n ? STEPS.findIndex(s => (s.kind === 'title' || s.kind === 'rest') && s.n === n) : 0; if (i >= 0) open(i); }, typed === '1' ? 700 : 0); }
const KEYS = { ArrowRight: next, ArrowDown: next, PageDown: next, Space: next, Enter: next, ArrowLeft: prev, ArrowUp: prev, PageUp: prev, Backspace: prev,
  KeyF: () => document.fullscreenElement ? document.exitFullscreen() : full(), KeyR: () => open(step), KeyL: () => { set = set === 'clips' ? 'light' : 'clips'; open(step, hold(step)); }, Home: () => open(0), End: () => open(END) };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const d = /^(?:Digit|Numpad)(\d)$/.exec(e.code), f = d ? () => digit(d[1]) : KEYS[e.code] || KEYS[e.key];
  if (!f) return; e.preventDefault(); if (!e.repeat) f();
});
addEventListener('click', next); addEventListener('contextmenu', e => { e.preventDefault(); prev(); });

// a computer that cannot keep up with 1440p60 gets the 1080p30 set from the next slide on
let seen = {}, bad = 0;
setInterval(() => {
  const q = cur?.getVideoPlaybackQuality?.(); if (!q || document.hidden || set === 'light') return; const o = seen.v === cur ? seen : { t: q.totalVideoFrames, d: q.droppedVideoFrames }; const total = q.totalVideoFrames - o.t, lost = q.droppedVideoFrames - o.d;
  seen = { v: cur, t: q.totalVideoFrames, d: q.droppedVideoFrames }; if (total < 20) return; bad = lost / total > .12 ? bad + 1 : 0;
  if (bad >= 3) { set = 'light'; if (ahead) { drop(ahead); ahead = step < END ? make(step + 1) : null; } }
}, 1000);

let lock; const awake = () => { if (navigator.wakeLock && document.visibilityState === 'visible' && (!lock || lock.released)) navigator.wakeLock.request('screen').then(l => lock = l).catch(() => {}); };
for (const e of ['click', 'keydown']) addEventListener(e, awake); document.addEventListener('visibilitychange', awake); awake();
window.STATS = { get slide() { return STEPS[step].kind + ' ' + STEPS[step].n; }, get set() { return set; }, get cur() { return cur; }, get videos() { return document.querySelectorAll('video').length; } };
open(0);
})();
