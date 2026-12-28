(() => {
const D = window.DATA, S = 3840 / 6334, L = 20, NOMS = D.noms, LAST = NOMS.length - 1, REST = D.others; // REST: the slide with the other nominations
const W = 6334, H = 3563;
const BLACK = '#191919', TEAL = '#80bfb4';
let N = NOMS[0], PINK, WINE, ROSE, HI, RGB; // the nomination on stage and its colours: accent, panel, background, highlight
const rgb = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16));
function use(i) { N = NOMS[i] || i; [PINK, WINE, ROSE, HI] = D.themes[N.th]; RGB = rgb(PINK); }
const cv = document.getElementById('stage'), main = cv.getContext('2d', { alpha: false });
let c = main, Q = 1;

// ---------- helpers: everything is a pure function of time ----------
const hash = (...a) => { let h = 2166136261; for (const v of a) { h ^= Math.round(v * 1000) + 0x9e3779b9; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; } return (h >>> 0) / 4294967296; };
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t, a, b) => cl((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const outE = k => k >= 1 ? 1 : 1 - Math.pow(2, -10 * k);
const inE = k => k <= 0 ? 0 : Math.pow(2, 10 * k - 10);
const ioE = k => k <= 0 ? 0 : k >= 1 ? 1 : k < .5 ? Math.pow(2, 20 * k - 10) / 2 : (2 - Math.pow(2, 10 - 20 * k)) / 2;
const io = k => k * k * (3 - 2 * k);
const back = k => { const s = 1.5, q = k - 1; return 1 + (s + 1) * q * q * q + s * q * q; };
const mod = (a, n) => ((a % n) + n) % n;
const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join()})`; };
const canvas = (w, h) => { const e = document.createElement('canvas'); e.width = w; e.height = h; return e; };
const unit = (x = c) => x.setTransform(S * Q, 0, 0, S * Q, 0, 0);
const px = (x = c) => x.setTransform(Q, 0, 0, Q, 0, 0);
// pixel-snapped box in 3840-space: neighbouring cells never show a hairline
const snap = (x, y, w, h) => { const f = v => Math.round(v * Q) / Q, a = f(x), b = f(y); return [a, b, f(x + w) - a, f(y + h) - b]; };
const rect = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
const P = {}; const path = d => P[d] || (P[d] = new Path2D(d));

// ---------- assets ----------
const img = {};
const load = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => { img[n] = i; ok(); }; i.onerror = () => no(new Error('asset ' + n)); i.src = window.ASSETS[n]; });
const ready = Promise.all(Object.keys(window.ASSETS).map(load));
// source pictures are kept as bitmaps at screen size, plus their true cell averages for the mosaic
const pic = {}, blocks = {};
const cutout = n => { const { x, y, w, h } = n.person, X = Math.floor(x * Q), Y = Math.floor(y * Q), e = canvas(Math.ceil(w * Q) + 2, Math.ceil(h * Q) + 2), g = e.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(pic['n' + n.n], x * Q - X, y * Q - Y, w * Q, h * Q); return e; };
function average(src, w0, h0) { let w = w0 * 32, h = h0 * 32; while (w >= w0) { const k = canvas(w, h), x = k.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); src = k; w /= 2; h /= 2; } return src; }
const shrink = async (n, w, h) => { pic[n] = await createImageBitmap(img[n], { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); delete img[n]; };
const pictures = () => Promise.all(NOMS.flatMap(n => [shrink('n' + n.n, Math.round(n.person.w * Q), Math.round(n.person.h * Q)), ...n.cards.map(async ({ img: k }) => {
  const nx = Math.round(10 * n.wide / 2250); await shrink(k, Math.round(n.wide * S * Q), Math.round(2250 * S * Q)); blocks[k] = [average(pic[k], nx, 20), average(pic[k], Math.round(nx / 2), 10)];
})]));
const layer = (src, w, h) => { const e = canvas(w, h), x = e.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); return e; };

let noisePat;
const noise = (x, y, w, h) => { noisePat = noisePat || main.createPattern(img.noise, 'repeat'); c.save(); px(); c.fillStyle = noisePat; c.fillRect(x * S, y * S, w * S, h * S); c.restore(); };

// ---------- a layer that no longer moves is rasterised once ----------
const common = {}, SHARED = new Set(['logo', 'premium', 'brand', 'top3']); // other layers belong to a nomination and leave the memory with it
function cached(key, x, y, w, h, fn, put) { // box in layout units
  const still = SHARED.has(key) ? common : N.store; let e = still[key];
  if (!e) { const X = Math.floor(x * S * Q), Y = Math.floor(y * S * Q), keep = c; e = still[key] = { X, Y, k: canvas(Math.ceil(w * S * Q) + 2, Math.ceil(h * S * Q) + 2) }; c = e.k.getContext('2d'); c.setTransform(S * Q, 0, 0, S * Q, -X, -Y); fn(); c = keep; }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); if (put) put(e, c); else c.drawImage(e.k, e.X, e.Y); c.restore();
}

// ---------- text from SF glyph outlines ----------
const SYM = ['gt', 'lt', 'eq', 'id'];
function glyph(g, u, x, y, fs, f) { c.save(); c.translate(x, y); c.scale(fs / u, -fs / u); c.fillStyle = f; c.fill(path(g.d)); c.restore(); }
function text(key, x, y, fs, f, fn) {
  const T = D.txt[key];
  T.g.forEach((g, i) => {
    const m = fn ? fn(i, T.g.length) : 1; if (!m) return;
    if (m === 1) return glyph(g, T.u, x + g.x * fs, y, fs, f);
    if (m.sym) { const s = D.txt[SYM[m.sym - 1]], q = s.g[0]; return glyph(q, s.u, x + (g.x + (g.a - q.a) / 2) * fs, y, fs, m.f || PINK); }
    glyph(g, T.u, x + g.x * fs, y + (m.dy || 0) * fs, fs, m.f || f);
  });
}
// terminal-like decode: > < = symbols turn into letters
const decode = (t, t0, step = .05, hold = .28, seed = 1) => i => { const a = t - t0 - i * step; return a < 0 ? 0 : a > hold ? 1 : { sym: 1 + Math.floor(hash(seed, i, Math.floor(a / .07)) * 4) }; };
const undecode = (t, t0, step = .025, hold = .12, seed = 2) => i => { const a = t - t0 - i * step; return a < 0 ? 1 : a > hold ? 0 : { sym: 1 + Math.floor(hash(seed, i, Math.floor(a / .06)) * 4) }; };
const rise = (t, t0, step = .045, dur = .7) => i => { const k = outE(seg(t, t0 + i * step, t0 + i * step + dur)); return k <= 0 ? 0 : k >= 1 ? 1 : { dy: (1 - k) * .95 }; };
function line(key, x, y, fs, f, fn, desc = .14) { c.save(); c.beginPath(); c.rect(x - fs, y - fs, 9 * fs, fs * (1 + desc)); c.clip(); text(key, x, y, fs, f, fn); c.restore(); }

// ---------- background ----------
const pulse = (p, s, d, e) => { const q = mod(p - s, L); return q > d ? 0 : cl(Math.min(q, d - q) / e); };
// a pattern: shapes, their random constants, and sheets in [own colour, highlight, the other pattern's colour]
function pattern(src, id, top, pitch, sx, sy, colors, grain) {
  const B = { id, x: src.x, w: Math.ceil(src.w * S), src, sx, sy, colors, grain, rows: {}, sheets: {} };
  B.items = src.items.map((o, i) => {
    const cx = (o.b[0] + o.b[2]) / 2, cy = (o.b[1] + o.b[3]) / 2, it = { ...o, i, row: Math.floor((cy - top) / pitch), sym: o.b[2] - o.b[0] < 200 && o.m < 5 };
    it.box = !it.sym && o.m === 1 && !/[CQAcqa]/.test(o.d) && (o.d.match(/-?[\d.]+/g) || []).length <= 10 && o.b[2] - o.b[0] > 150 && o.b[3] - o.b[1] > 150;
    it.off = [0, 1].filter(k => hash(i, k, 21, id) < .55).map(k => [hash(i, k, 22, id) * L, .25 + hash(i, k, 23, id) * .9]);
    it.glow = !it.sym && hash(i, 31, id) < .3 ? hash(i, 32, id) * L : -1; it.ph = o.b[0] / 1900 + it.row * .37;
    it.wave = ORIGIN.map(o => front(cx, cy, o) + hash(i, 33, id) * .22); it.h = hash(i, 34, id);
    B.rows[it.row] = B.rows[it.row] || [0, 1].map(k => [hash(it.row, k, 11, id) * L, 1.6 + hash(it.row, k, 12, id) * 3.4, (hash(it.row, k, 13, id) < .5 ? -1 : 1) * (1 + Math.floor(hash(it.row, k, 14, id) * 2)) * pitch]);
    return it;
  });
  return B;
}
function rowShift(row, p) { // a row jumps by whole cells and later returns: zero over the loop
  let s = 0; for (const [st, d, a] of row) { const q = mod(p - st, L); if (q < d) s += a * (q < .55 ? ioE(q / .55) : q > d - .55 ? ioE((d - q) / .55) : 1); } return s;
}
// colour pours out of the spot where the person is assembled; on the closing slide out of the logo
const ORIGIN = [[5000, 3400], [900, 1500]], front = (x, y, o) => .15 + Math.hypot(x - o[0], (y - o[1]) * 1.25) / 6900 * 1.35;
const LOOK = {}, looks = {}; for (const k in D.themes) { const [a, , l, h] = D.themes[k]; LOOK[k] = [l, k === 'pink' ? '#ffd3e1' : mix(l, '#ffffff', .15)]; LOOK[k + '+'] = [h, h]; }
const TH = i => NOMS[i].th;
const TILES = pattern(D.bg, 0, -330, 250, -1, -1, { ...LOOK, teal: [TEAL, TEAL] }, 1); // the pattern of the slides in every theme colour
const GREENS = pattern(D.bg0, 7, -276, 256.6, -1, 1, { teal: [TEAL, TEAL], 'teal+': ['#4fa596', '#3c9a8a'], [TH(0)]: LOOK[TH(0)], [TH(LAST)]: LOOK[TH(LAST)] }, 0);
function measure() { // source boxes on the sheets, in backing pixels
  for (const B of [TILES, GREENS]) for (const it of B.items) {
    const f = v => Math.round(v * S * Q), x = f(it.b[0] - B.x), y = Math.max(0, f(it.b[1])), x1 = f(it.b[2] - B.x), y1 = Math.min(Math.round(2160 * Q), f(it.b[3])); it.s = [x, y, x1 - x, y1 - y];
  }
}
function sheet(B, name) {
  if (B.sheets[name]) return B.sheets[name]; const [solid, sym] = B.colors[name];
  const e = canvas(Math.round(B.w * Q), Math.round(2160 * Q)), keep = c; c = e.getContext('2d');
  c.setTransform(B.sx * S * Q, 0, 0, B.sy * S * Q, B.sx < 0 ? B.src.w * S * Q : 0, (B.src.y + (B.sy < 0 ? B.src.h : 0)) * S * Q);
  for (const it of B.items) if (!it.box) { c.fillStyle = it.sym ? sym : solid; c.fill(path(it.d)); }
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = solid; for (const it of B.items) if (it.box) c.fillRect(...it.s); // whole pixels: no seams between neighbours
  if (B.grain) { px(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = main.createPattern(img.noise, 'repeat'); c.fillRect(0, 0, B.w, 2160); } c = keep; return B.sheets[name] = e;
}
function drawPattern(B, p, own, other, flow) { // flow(item) -> [visibility, share of the other colour]
  const sh = {}, off = Math.round(B.x * S * Q), wide = 3840 * Q, put = (k, a, x, y, w, h, X) => { if (a > .02) { c.globalAlpha = Math.min(1, a); c.drawImage(sheet(B, k), x, y, w, h, X, y, w, h); } };
  c.setTransform(1, 0, 0, 1, 0, 0);
  for (const it of B.items) {
    const [x, y, w, h] = it.s; if (h <= 0) continue;
    const dx = sh[it.row] ?? (sh[it.row] = Math.round(rowShift(B.rows[it.row], p) * S * Q)), X = x + off + dx; if (X > wide || X + w < 0) continue;
    let hot = 0, a = 1, mixed = 0;
    if (flow) { [a, mixed] = flow(it); if (a <= 0) continue; }
    if (it.sym) { const u = mod(p / 2.5 - it.ph, 1); hot = Math.exp(-Math.pow((u - .5) / .16, 2)); }
    else {
      for (const [st, d] of it.off) { const q = mod(p - st, L); if (q < d) a *= (q < .16 || q > d - .16) ? (Math.floor(q / .054) % 2 ? .35 : 1) : 0; }
      if (it.glow >= 0) hot = io(pulse(p, it.glow, 1.8, .5));
    }
    if (a <= 0) continue;
    if (hot < .98 && mixed < .98) put(own, a, x, y, w, h, X);
    if (hot > .02) put(own + '+', a * hot * (1 - mixed), x, y, w, h, X); if (mixed > .02) put(other, a * mixed, x, y, w, h, X);
  }
  c.globalAlpha = 1; unit();
}
const FLOW = 2.6, flick = q => Math.floor(q / .06) % 2 ? .3 : 1;
const paper = () => { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); };
// T: seconds since the change began; from, to: theme names, 'teal' is the opening frame; o: where the wave starts
function background(p, T = 99, from, to = N.th, o = 0) {
  paper(); const A = from === 'teal' ? GREENS : TILES, B = to === 'teal' ? GREENS : TILES;
  if (T >= FLOW) return drawPattern(B, p, to); if (T <= 0) return drawPattern(A, p, from);
  if (A === B) drawPattern(A, p, from, to, it => { const q = T - it.wave[o]; return [q < .02 || q > .5 ? 1 : it.h < .45 ? (q < .16 ? flick(q) : q < .32 + it.h * .3 ? 0 : flick(q)) : 1, io(seg(q, -.05, .3))]; }); // shapes blink over into the new colour
  else { // shapes turn into the new colour as the wave passes, then hand over to the other pattern
    drawPattern(A, p, from, to, it => { const q = T - it.wave[o], end = .34 + it.h * .3; return [q < end ? 1 : q < end + .15 ? flick(q) : 0, io(seg(q, -.05, .32))]; });
    drawPattern(B, p, to, from, it => { const q = T - it.wave[o] - .05 - it.h * .28; return [q < 0 ? 0 : q < .15 ? flick(q) : 1, 1 - io(seg(q, .02, .4))]; });
  }
  // the crest: small mosaic cells flash along the front
  const crest = [new Path2D(), new Path2D(), new Path2D()]; px();
  for (let j = 0; j < 44; j++) for (let i = 0; i < 39; i++) {
    if (hash(i, j, 36) > .3) continue; const X = i * 100 - 69, Y = j * 50 - 38, q = T - front((X + 50) / S, (Y + 25) / S, ORIGIN[o]) - hash(i, j, 37) * .22;
    if (q > -.06 && q < .1) crest[Math.floor(hash(i, j, 38) * 3)].rect(...snap(X, Y, 100, 50));
  }
  const tint = to === 'teal' ? ['#3c9a8a', '#4fa596', TEAL] : [PINK, HI, ROSE]; crest.forEach((k, i) => { c.fillStyle = tint[i]; c.fill(k); }); unit();
}

// ---------- the person: photo + mosaic shimmer ----------
const coarse = NOMS.map(n => { const m = {}; for (const q of n.person.cells) { const o = m[Math.floor((q[0] - 31) / 200) + '_' + Math.floor((q[1] - 12) / 100)] ||= [0, 0]; o[0] += q[2] * q[3]; o[1] += q[3]; } return m; });
// drawn into a layer that lives between frames; a cell is touched only when its look changes
const PL = 1902, PW = 1938, pc = canvas(PW, 2160), pg = pc.getContext('2d'); let seen = [], who;
function person(p, tin, tout) {
  if (tin <= 1 || tout > 1.6) return;
  const back = c, F = N.person, map = coarse[NOMS.indexOf(N)], src = N.fig ||= cutout(N), FX = Math.floor(F.x * Q), FY = Math.floor(F.y * Q); c = pg; if (who !== N) { who = N; seen = []; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, pc.width, pc.height); } c.setTransform(Q, 0, 0, Q, -PL * Q, 0); let n = -1;
  const put = (id, b, fn) => { if (seen[n] === id) return; seen[n] = id; c.clearRect(...b); fn && fn(b); };
  for (const q of F.cells) { n++;
    const [X, Y, g, m, flat, pink] = q, h1 = hash(X, Y, 1), h2 = hash(X, Y, 2);
    let x = X, w = 100, y = Y; if (x < F.x) { w -= F.x - x; x = F.x; } const box = snap(x, y, w, 50);
    const a = tin - (1.1 + (.55 * (1 - Y / 2160) + .45 * h1) * 1.7); if (a < 0) { put('', box); continue; }
    const b = tout - (.12 + (.5 * h2 + .5 * (1 - (X - 2200) / 1640)) * .95); if (b > .3) { put('', box); continue; }
    if (a < .1 || b > .2) { put('f', box, z => { c.globalAlpha = Math.min(1, m * 1.3); rect(...z, h2 < .5 ? PINK : h2 < .8 ? BLACK : ROSE); c.globalAlpha = 1; }); continue; }
    const blocky = b > 0 || a < .4 + h2 * .75;
    let mode = flat || blocky, v = g, al = m, tint = 0;
    if (blocky && a < .3 + h2 * .4) { const o = map[Math.floor((X - 31) / 200) + '_' + Math.floor((Y - 12) / 100)]; v = o[0] / o[1]; }
    // idle shimmer: cells switch state for a moment, the face always stays covered
    for (let k = 0; k < 3; k++) {
      const st = hash(X, Y, k, 41) * L, d = .35 + hash(X, Y, k, 42) * 1.1; if (mod(p - st, L) >= d) continue;
      if (!flat) mode = 1; else if (Y > 1250 && !pink && hash(X, Y, k, 43) < .4) mode = blocky ? 1 : 0; else v *= .78 + .5 * hash(X, Y, k, 44);
    }
    const pos = mod(p, 5) / 5 * 4200 - 500, e = Math.exp(-Math.pow(((X - 2200) * .7 + Y - pos) / 170, 2)) * (.25 + .75 * hash(X, Y, 45));
    if (mode) { v = lerp(v, 255, e * .42); tint = e * .3 * (h1 > .6); const f = `rgba(${Math.round(lerp(v, RGB[0], tint))},${Math.round(lerp(v, RGB[1], tint))},${Math.round(lerp(v, RGB[2], tint))},${al})`; put(f, box, z => rect(...z, f)); }
    else put('p', box, z => c.drawImage(src, Math.round(z[0] * Q) - FX, Math.round(z[1] * Q) - FY, z[2] * Q, z[3] * Q, ...z));
  }
  c = back; px(); c.drawImage(pc, PL, 0, PW, 2160); unit();
}

// ---------- pink squares ----------
const col = i => 200 + i * (4078 + 1694 - N.size) / 2; // left edge of a card, the row spans the same width for every card size
function hop(p, i, amp) { // square snaps to a neighbour cell and back
  let x = 0, y = 0; for (let k = 0; k < 4; k++) {
    const q = mod(p - (k * 5 + 1.1 + i * 1.35), L), d = 1.5; if (q >= d) continue;
    const e = q < .4 ? ioE(q / .4) : q > d - .4 ? ioE((d - q) / .4) : 1, a = Math.floor(hash(i, k, 51) * 4);
    x += [1, -1, 0, 0][a] * e * amp; y += [0, 0, 1, -1][a] * e * amp;
  } return [x, y];
}
function square(x, y, s, k = 1) { if (k <= 0) return; const z = s * k, a = x + (s - z) / 2, b = y + (s - z) / 2; rect(a, b, z, z, PINK); noise(a, b, z, z); }

// ---------- nomination title ----------
const tc = canvas(2700, 1300), tx = tc.getContext('2d');
// box sizes follow the text; long titles are set smaller so that they do not cover the person
for (const n of [...NOMS, REST]) {
  const w = Math.max(D.txt[n.n + '_t1'].w, D.txt[n.n + '_t2'].w), fs = Math.min(800, 3500 / w), f2 = fs * .375, H = 300 + 1.5546 * fs;
  n.big = { x: 200, y: 3363 - H, w: w * fs + 493, h: H, fs, pd: 150 }; n.head = { x: 2258, y: 147, w: w * f2 + 316, h: 200 + 1.5546 * f2, fs: f2, pd: 100 };
  if (!n.cells) n.cells = [n.big, n.head].map((b, set) => { const r = [], X0 = Math.round(b.x * S), Y0 = Math.round(b.y * S) + 20; for (let j = 0; j * 100 < b.h * S; j++) for (let i = 0; i * 200 < b.w * S; i++) { const h = hash(i, j, n.n, set, 60); r.push([X0 + i * 200, Y0 + j * 100, h < .62 ? 0 : .2 + (h - .62) * 1.9]); } return r; });
}
const nomY = () => N.big.y + .5;
function cellMix(q, p, set) { // cell keeps the mockup value at the loop point and changes in between
  const n = 4 + Math.floor(hash(q[0], q[1], set, 61) * 5), d = L / n, f = p / d + hash(q[0], q[1], set, 62), i = Math.floor(f), fr = (f - i) * d;
  const val = j => { j = mod(j, n); if (j === 0) return q[2]; const r = hash(q[0], q[1], set, j, 63); return r < .5 ? 0 : .25 + (r - .5) * 1.25; };
  return fr < .12 ? lerp(val(i - 1), val(i), fr / .12) : val(i);
}
function title(p, k, tin) { // k: 0 = big (slide 1), 1 = header (slides 2, 3)
  const A = N.big, B = N.head, [bx, by, bw, bh, fs, pd] = ['x', 'y', 'w', 'h', 'fs', 'pd'].map(f => lerp(A[f], B[f], k)), t1 = N.n + '_t1', t2 = N.n + '_t2';
  const wipe = outE(seg(tin, 3.1, 3.9)); if (wipe <= 0) return; rect(bx, by, bw * wipe, bh, '#fff');
  const set = k < .5 ? 0 : 1, cells = N.cells[set], hx = (set ? B : A).x, hy = (set ? B : A).y;
  const ox = bx * S - 60, oy = by * S - 60;
  const x = bx + pd, y1 = by + pd + .7046 * fs, y2 = y1 + .85 * fs;
  const glyphs = () => { line(t1, x, y1, fs, BLACK, rise(tin, 3.5)); line(t2, x, y2, fs, BLACK, rise(tin, 3.85), .3); };
  const mv = Math.sin(Math.PI * k), ax = (bx - hx) * S, ay = (by - hy) * S;
  const vs = cells.map(q => { const h = hash(q[0], q[1], 64); let v = lerp(1, cellMix(q, p, set), seg(tin, 4.2 + h * .9, 4.45 + h * .9)); v = Math.max(v, mv * (h < .6 ? .9 : .2)); return Math.round(v * 50) / 50; });
  let g = 0; for (const s of [6.4, 12.9, 17.2]) { const q = mod(p - s, L); if (q < .3 && tin > 6) g = 1 + Math.floor(q / .06) + s * 10; }
  if (tin > 6 && !g && (k === 0 || k === 1)) {
    const f = v => Math.round(v * Q), X = f(ox), Y = f(oy);
    const sheet = col => N.store['title' + k + col] || (N.store['title' + k + col] = (() => { const e = canvas(Math.ceil((bw * S + 130) * Q), Math.ceil((bh * S + 130) * Q)), kk = c; c = e.getContext('2d'); c.setTransform(S * Q, 0, 0, S * Q, -X, -Y); line(t1, x, y1, fs, col, null); line(t2, x, y2, fs, col, null, .3); c = kk; return e; })());
    const bl = sheet(BLACK), pk = sheet(PINK); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bl, X, Y);
    cells.forEach((q, i) => { if (vs[i] <= .01) return; const x0 = f(q[0]), y0 = f(q[1]), w = f(q[0] + 200) - x0, h = f(q[1] + 100) - y0; c.globalAlpha = vs[i]; c.drawImage(pk, x0 - X, y0 - Y, w, h, x0, y0, w, h); });
    c.globalAlpha = 1; return unit();
  }
  const keep = c; c = tx; px(); c.clearRect(0, 0, 2700, 1300); c.setTransform(S * Q, 0, 0, S * Q, -ox * Q, -oy * Q); glyphs();
  px(); c.globalCompositeOperation = 'source-atop';
  cells.forEach((q, i) => { if (vs[i] <= .01) return; c.globalAlpha = vs[i]; c.fillStyle = PINK; c.fillRect(...snap(q[0] + ax - ox, q[1] + ay - oy, 200, 100)); });
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c = keep;
  px();
  // short slice glitch a few times per loop
  if (!g) c.drawImage(tc, ox, oy, 2700, 1300); else for (let i = 0; i < 26; i++) { const y = i * 50, r = hash(i, g, 71), dx = g && r < .35 ? (hash(i, g, 72) - .5) * 150 * lerp(1, .5, k) : 0; c.drawImage(tc, 0, y * Q, 2700 * Q, 50 * Q, ox + dx, oy + y, 2700, 50); }
  unit();
}

// ---------- logos ----------
const BARS = [[0, 181, 1069, 'p1', 164, 150.6], [171, 195, 1308, 'p2', 192, 336.4], [356, 166, 567, 'p3', 164, 486.6]];
function logoAt(x, y, k) {
  c.save(); c.translate(x, y); c.scale(k, k); for (const q of D.logo) { c.fillStyle = q.f; c.fill(path(q.d)); if (q.f === 'white') { c.strokeStyle = q.f; c.lineWidth = 2; c.stroke(path(q.d)); } }
  c.translate(1258, 106); for (const q of D.l26) { c.fillStyle = q.f; c.fill(path(q.d)); } c.restore();
}
function barsAt(x, y, k, out = -9, enter) { // out: seconds since they began to leave; enter: they arrive instead
  c.save(); c.translate(x, y); c.scale(k, k);
  BARS.forEach(([top, h, w, key, fs, base], i) => { const o = ioE(seg(out, .05 + i * .06, .55 + i * .06)); if (enter ? o <= 0 : o >= 1) return; c.save(); c.beginPath(); enter ? c.rect(0, top, w * o, h) : c.rect(w * o, top, w * (1 - o), h); c.clip(); rect(0, top, w, h, BLACK); text(key, 35, base, fs, '#fff'); c.restore(); });
  c.restore();
}
const logo = () => cached('logo', 190, 170, 1880, 620, () => logoAt(200, 180, 1));
const premiumIn = q => q > .8 ? premium(-9) : barsAt(2258, 219, 1, q, 1);
const premium = out => out > 0 ? out < .8 && barsAt(2258, 219, 1, out) : cached('premium', 2250, 210, 1330, 540, () => barsAt(2258, 219, 1));
const K1 = 2.45447, K2 = 2.1114; // scale of the logo and of the bars on the opening frame
function brand(p, T) { // opening frame -> header of the first slide
  if (T <= 0) {
    let g = 0; for (const s of [3.2, 8.7, 14.1, 18.3]) { const q = mod(p - s, L); if (q < .28) g = 1 + Math.floor(q / .067) + s * 10; }
    const all = () => { logoAt(150, 839, K1); barsAt(150, 2311.7, K2); };
    if (!g) return cached('brand', 130, 820, 4640, 2620, all); cached('brand', 130, 820, 4640, 2620, all, (e, x) => {
      const n = 52, h = Math.ceil(e.k.height / n); for (let i = 0; i < n; i++) { const dx = hash(i, g, 75) < .3 ? Math.round((hash(i, g, 76) - .5) * 190 * Q) : 0; if (i * h < e.k.height) x.drawImage(e.k, 0, i * h, e.k.width, Math.min(h, e.k.height - i * h), e.X + dx, e.Y + i * h, e.k.width, Math.min(h, e.k.height - i * h)); }
    }); return;
  }
  const a = ioE(seg(T, .08, 1.08)), b = ioE(seg(T, .3, 1.2)), d = ioE(seg(T, .42, 1.35));
  if (a >= 1) logo(); else logoAt(lerp(150, 200, a), lerp(839, 180, a), lerp(K1, 1, a));
  if (d >= 1) premium(-9); else barsAt(lerp(150, 2258, b), lerp(2311.7, 219, d), lerp(K2, 1, (b + d) / 2));
}

// ---------- cards ----------
const FIT = new DOMMatrix();
const shot = (n, w, h) => N.store[n + 'x' + h] ||= layer(pic[n], w, h); // a photo at the size it stands on the slide
function photo(n, x, y, w, h, k, p, seed, veil) { // k 0..1 reveal: accent -> coarse blocks -> fine blocks -> photo
  if (k <= 0) return; const M = 20, NX = Math.round(10 * w / h);
  const R = v => Math.round(v * S * Q), ww = R(w), hh = R(h), big = R(2250), base = N.cards.length > 1 && hh <= R(N.size) ? shot(n, R(N.size), R(N.size)) : shot(n, R(N.wide), big);
  if (k >= 1) {
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingQuality = 'high'; if (base.height === hh) c.drawImage(base, R(x), R(y)); else c.drawImage(base, x * S * Q, y * S * Q, w * S * Q, h * S * Q); c.restore();
    if (mod(p - 2 - seed * 1.6, 10) / 1.5 >= 1.1) { if (veil > 0) rect(x, y, w, h, `rgba(255,255,255,${veil})`); return; }
  }
  // cells of one kind are filled in a single operation: photo, fine blocks, coarse blocks, accent, dark
  const maps = N.store[n + 'cells'] ||= [base, ...blocks[n]].map(m => [main.createPattern(m, 'no-repeat'), m.width, m.height]), jobs = [0, 1, 2, 3, 4].map(() => new Path2D()), used = [];
  const add = (m, i, j) => { const a = Math.round(i / NX * ww), b = Math.round(j / M * hh); jobs[m].rect(a, b, Math.round((i + 1) / NX * ww) - a, Math.round((j + 1) / M * hh) - b); used[m] = 1; };
  for (let j = 0; j < M; j++) for (let i = 0; i < NX; i++) {
    const a = k - (.45 * hash(seed, i, j) + .55 * (i / NX + j / M) / 2) * .55;
    if (k < 1) { if (a > 0) add(a < .07 ? (hash(seed, i, j, 2) < .7 ? 3 : 4) : a < .22 ? 2 : a < .3 + .14 * hash(seed, i, j, 3) ? 1 : 0, i, j); }
    else { // idle: a diagonal glint of mosaic cells runs over the photo
      const d = mod(p - 2 - seed * 1.6, 10) / 1.5, e = Math.abs((i / NX + j / M) / 2 - (d * 1.3 - .15)); if (d < 1.1 && e < .07 && hash(seed, i, j, 7) < .5) add(1, i, j);
    }
  }
  c.save(); c.setTransform(1, 0, 0, 1, R(x), R(y));
  [0, 1, 2].forEach(m => { if (!used[m]) return; const [pat, a, b] = maps[m]; pat.setTransform(FIT.scale(ww / a, hh / b)); c.imageSmoothingEnabled = !m; c.fillStyle = pat; c.fill(jobs[m]); });
  [PINK, WINE].forEach((e, i) => { if (used[i + 3]) { c.fillStyle = e; c.fill(jobs[i + 3]); } });
  c.restore();
  if (veil > 0) rect(x, y, w, h, `rgba(255,255,255,${veil})`);
}
const cardPhoto = (i, k, p, veil) => photo(N.cards[i].img, col(i) + 150, 1063, N.size, N.size, k, p, i, veil);
function card(i, t, p, veil) {
  if (t > 5 && !veil) { cached(N.n + 'label' + i, col(i) + 140, 1053 + N.size, N.size + 20, N.lab + 20, () => label(i, 5, 0)); return cardPhoto(i, 1, p, 0); }
  label(i, t, veil); cardPhoto(i, seg(t, 1.45 + i * .38, 2.95 + i * .38), p, veil);
}
function label(i, t, veil) {
  const x = col(i) + 150, y = 1063 + N.size, h = N.lab, t0 = 1.45 + i * .38, q = N.cards[i];
  const w = N.size * outE(seg(t, t0 + .55, t0 + 1.25)); if (w <= 0) return;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); rect(x, y, N.size, h, WINE);
  q.lines.forEach((l, j) => line(l, x + 60, y + 260 + j * N.lead * 256, 256, '#fff', rise(t, t0 + .8 + j * .15)));
  if (q.cap) text(q.cap, x + 60, y + 628.8, 128, '#fff', decode(t, t0 + 1.25, .018, .2, 5 + i));
  if (veil > 0) rect(x, y, N.size, h, `rgba(255,255,255,${veil})`); c.restore();
}
const nom = (t, fn) => { const k = N.n + '_nom', y = nomY(); t > 6 ? cached(k, 340, y - 200, 3300, 270, () => text(k, 350, y, 256, BLACK)) : text(k, 350, y, 256, BLACK, fn); };
const top3 = fn => { text('top1', 4000, 461.5, 256, BLACK, fn); text('top2', 4000, 679, 256, BLACK, fn); };

// ---------- full-frame glitch used on the seams ----------
const gc = canvas(3840, 2160), gx = gc.getContext('2d', { alpha: false });
function glitch(t, t0, d, amp, seed) {
  const q = t - t0; if (q < 0 || q >= d) return; const f = Math.floor(q / .067), k = 1 - q / d; px(); gx.setTransform(1, 0, 0, 1, 0, 0); gx.drawImage(cv, 0, 0);
  for (let y = 0; y < 2160; y += 50) if (hash(seed, f, y) < .3 * k + .08) { const dx = Math.round((hash(seed, f, y, 1) - .5) * amp * k); const a = Math.round(y * Q), b = Math.round((y + 50) * Q); c.drawImage(gc, 0, a, gc.width, b - a, Math.round(dx * Q) / Q, a / Q, 3840, (b - a) / Q); }
  for (let i = 0; i < 26 * k; i++) rect(Math.floor(hash(seed, f, i, 2) * 38) * 100 + 31, Math.floor(hash(seed, f, i, 3) * 43) * 50 + 12, 100 * (1 + Math.floor(hash(seed, f, i, 4) * 3)), 50, [PINK, ROSE, BLACK, WINE][Math.floor(hash(seed, f, i, 5) * 4)]);
  unit();
}

// ---------- winner ----------
const roleY = () => 1662 + (N.wl.length - 1) * 460.8 + 377.8;
function panel(t, p, edge) {
  const k = ioE(seg(t, 3.35, 4.35)); if (k <= 0) return; const x = Math.min(350 + N.wide, edge - 4), y = 1063, w = (6134 - x) * k, h = 2250, low = roleY() + 110;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); rect(x, y, 6134 - x, h, WINE);
  for (let j = 0; j < 27; j++) for (let i = 0; i < 21; i++) { // quiet tone-on-tone pixels
    if (hash(i, j, 91) > .42) continue; const X = 6134 - (i + 1) * 168.3, Y = y + h - (j + 1) * 83.33; const e = pulse(p, hash(i, j, 92) * L, 2 + 3 * hash(i, j, 93), .8) * seg(t, 5, 7) * (Y < low ? .25 : 1);
    if (e > 0) rect(X, Y, 168.3, 83.33, `rgba(${RGB.join()},${.34 * io(e) * hash(i, j, 94)})`);
  }
  confetti(t); c.restore();
  if (t > 8) return cached(N.n + 'win', 340 + N.wide + 190, 1150, 3000, roleY() - 1050, () => winner(8));
  winner(t);
}
function winner(t) {
  const x = 350 + N.wide + 200; N.wl.forEach((l, j) => line(l, x, 1662 + j * 460.8, 512, '#fff', rise(t, 4.05 + j * .22, .05, .8)));
  text(N.n + '_role', x, roleY(), 400, '#fff', decode(t, 4.65, .055, .3, 9));
}
function confetti(t) {
  const q = t - 4.1; if (q < 0 || q > 5) return;
  for (let i = 0; i < 110; i++) {
    const a = q - hash(i, 1) * .5; if (a < 0) continue; const an = -Math.PI * (.12 + .76 * hash(i, 2)), v = 1500 + 2300 * hash(i, 3);
    const x = (6484 + N.wide) / 2 + 130 + (hash(i, 4) - .5) * 1800 + Math.cos(an) * v * .55 * a, y = 3350 + Math.sin(an) * v * a + 1150 * a * a, s = 41 * (1 + Math.floor(hash(i, 5) * 3)), f = [PINK, '#fff', ROSE, PINK, '#0ac229'][Math.floor(hash(i, 6) * 5)];
    if (y > 3500) continue; if (hash(i, 7) < .25) { const sy = D.txt[SYM[i % 4]]; glyph(sy.g[0], sy.u, x, y, s * 3, f); } else rect(Math.round(x / 41) * 41, Math.round(y / 41) * 41, s, s, f);
  }
}

// ---------- leaving slide: the previous winner breaks into cells that the wave carries away ----------
const oc = canvas(3840, 2160), ox2 = oc.getContext('2d'); let gone, gonePat;
function freeze(id, fn) { // draws a layer once into a spare canvas; its cells are then filled from it in one operation
  if (gone === id) return; gone = id; const keep = c; c = ox2; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, oc.width, oc.height); unit(); fn(); c = keep; gonePat = main.createPattern(oc, 'no-repeat');
}
const cells = (stay, hot, colors) => { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = gonePat; c.fill(stay); hot.forEach((k, i) => { c.fillStyle = colors[i]; c.fill(k); }); unit(); };
function leave(i, T, p, o) { // i: a nomination or REST
  if (T >= FLOW) return; const now = N, right = i === REST ? 5600 : 4200, flash = [PINK, HI, ROSE];
  freeze('leave' + (NOMS[i] ? i : 'rest'), () => { use(i); i === REST ? restCards(99, p) : winnerSlide(p); use(now); });
  const stay = new Path2D(), hot = flash.map(() => new Path2D()), f = v => Math.round(v * Q);
  for (let j = 0; j < 44; j++) for (let k = 0; k < 39; k++) {
    const X = k * 100 - 69, Y = j * 50 - 38, inside = Y > 900 * S - 50 ? X > 90 && X < 6134 * S : X > 2200 * S && X < right * S && Y > 60 && Y < 830 * S; if (!inside) continue;
    const q = T - front((X + 50) / S, (Y + 25) / S, ORIGIN[o]) - hash(k, j, 39) * .4, x = f(X), y = f(Y), w = f(X + 100) - x, h = f(Y + 50) - y;
    if (q < 0) stay.rect(x, y, w, h); else if (q < .12 && Y > 900 * S) hot[Math.floor(hash(k, j, 40) * 3)].rect(x, y, w, h);
  }
  cells(stay, hot, N === REST ? ['#3c9a8a', '#4fa596', TEAL] : flash);
}
function winnerSlide(p) { // settled, without the background and the logo
  square(200, 913, 600); panel(99, p, 350 + N.wide); photo(N.cards[N.win].img, 350, 1063, N.wide, 2250, 1, p, N.win, 0); title(p, 1, 99);
}

// ---------- the slides ----------
const amp = i => i ? 165 : 82;
function opening(p) { background(p, 99, 'teal', 'teal'); brand(p, 0); }
function titleSlide(n, T, p) { // the colour pours over from the previous slide, then the person and the nomination appear
  if (!n && T <= 0) return opening(p); const t = T + .55;
  background(p, T, n ? TH(n - 1) : 'teal'); if (n) leave(n - 1, T, p, 0);
  person(p, t, -9);
  N.sq.forEach(([x, y, s], i) => { const h = hop(p, i, amp(i)), on = seg(t, 5, 7); square(x + h[0] * on, y + h[1] * on, s, back(seg(t, 2.6 + i * .2, 3.05 + i * .2))); });
  title(p, 0, t); nom(t, decode(t, 3.25)); if (n) { logo(); premiumIn(T - 1.5); } else brand(p, T); glitch(T, .03, .3, 300, 6);
}
function squaresTo(t, p, to) { // to: targets for the first squares, the others vanish
  N.sq.forEach(([x, y, s], i) => { const g = to[i], h = hop(p, i, amp(i)), a = 1 - seg(t, .1, .4); if (!g) return square(x + h[0] * a, y + h[1] * a, s, 1 - ioE(seg(t, .2 + i * .1, .7 + i * .1)));
    const o = [1, 0, 2][i], k = ioE(seg(t, .45 + o * .12, 1.45 + o * .12)), q = hop(p, i, 50), on = seg(t, 5, 7);
    square(lerp(x + h[0] * a, g[0], k) + q[0] * on, lerp(y + h[1] * a, 913, k) + q[1] * on, lerp(s, g[1], k)); });
}
function headIn(t, p) { title(p, ioE(seg(t, .35, 1.4)), 99); if (t < 1.4) text(N.n + '_nom', 350, nomY(), 256, BLACK, undecode(t, .08)); logo(); premium(t); }
function nominees(t, p) {
  background(p); person(p, 99, t); squaresTo(t, p, [0, 1, 2].map(i => [col(i), 300]));
  for (let i = 0; i < 3; i++) card(i, t, p, 0);
  headIn(t, p); if (t > 4) cached('top3', 3990, 250, 1100, 460, () => top3()); else top3(decode(t, 1.45)); glitch(t, .03, .5, 620, 3);
}
function winnerAlone(t, p) { // nominations with a winner only
  background(p); person(p, 99, t); squaresTo(t, p, [[200, 600]]); panel(t, p, 350 + N.wide); photo(N.cards[0].img, 350, 1063, N.wide, 2250, seg(t, 1.35, 3.45), p, 0, 0); headIn(t, p); glitch(t, .03, .5, 620, 3);
}
function crumble(k, fn) { // the losing cards fall apart into mosaic cells, card by card from left to right
  freeze('cards' + N.n, fn); const stay = new Path2D(), hot = [0, 1, 2].map(() => new Path2D()), f = v => Math.round(v * Q), v = 1 - k;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 31; j++) for (let q = 0; q < 13; q++) {
    const X = (col(i) - 80) * S + q * 100, Y = 833 * S + j * 50, at = (.5 * hash(100 + i, q, j) + .5 * q / 13) * .82;
    if (i === N.win && Y < (1063 + N.size) * S - 25) continue; if (X > (col(i) + 150 + N.size) * S || v <= at) continue;
    const x = f(X), y = f(Y), w = f(X + 100) - x, h = f(Y + 50) - y; if (v > at + .14) stay.rect(x, y, w, h); else { const d = hash(100 + i, q, j, 5); hot[d < .6 ? 0 : d < .8 ? 1 : 2].rect(x, y, w, h); }
  }
  cells(stay, hot, [PINK, ROSE, WINE]);
}
const HOPS = [.45, .7, .95, 1.2, 1.5, 1.85, 2.25];
function winnerOfThree(t, p) {
  background(p); const W = N.win;
  const act = i => { let v = 0; HOPS.forEach((s, k) => { const e = HOPS[k + 1] ?? 99; if ((W + k) % 3 === i) v = Math.max(v, Math.min(seg(t, s, s + .1), 1 - seg(t, e, e + .12))); }); return v; };
  const spot = seg(t, .4, .6), gone = seg(t, 2.65, 3.3), g = ioE(seg(t, 2.8, 3.8)), wash = i => .72 * spot * (1 - act(i));
  const h0 = hop(p, W, 50), a0 = act(W) * (1 - g), x0 = col(W), z = lerp(N.size, 2250, g), x = lerp(x0 + 150, 350, g), lab = () => label(W, 99, wash(W));
  const other = i => { const h = hop(p, i, 50), a = act(i); square(col(i) + h[0] - a * 60, 913 + h[1] - a * 60, 300 + a * 60); card(i, 99, p, wash(i)); };
  if (!gone) { for (const i of [0, 1, 2]) if (i !== W) other(i); } else if (gone < 1) crumble(gone, () => { for (const i of [0, 1, 2]) if (i !== W) other(i); if (W) lab(); });
  square(lerp(x0, 200, g) + h0[0] - a0 * 60, 913 + h0[1] - a0 * 60, lerp(300, 600, g) + a0 * 60); if (W ? !gone : t < 3.85) lab();
  panel(t, p, x + z); photo(N.cards[W].img, x, 1063, z, z, 1, p, W, wash(W));
  title(p, 1, 99); logo(); if (t < 3.6) top3(undecode(t, 2.65)); glitch(t, .03, .3, 260, 4); glitch(t, 2.7, .35, 420, 5);
}
const CX = 164.95, CY = 82.475; // 100x50 px mosaic cell in layout units
const TW = 1898, THI = 1140, cellAt = i => [200 + (i % 3) * (TW + 120), 913 + Math.floor(i / 3) * (THI + 120)];
function restCards(t, p) { // header and six captioned panels, without the background and the logo
  title(p, 1, t + 1.5); const side = fn => text('13_side', 4000, 461.5, 256, BLACK, fn); rect(N.head.x + N.head.w - 4, N.head.y, 1300 * outE(seg(t, 1.8, 2.5)), 400, '#fff'); side(t > 4 ? null : decode(t, 2));
  REST.cards.forEach((q, i) => {
    const [x, y] = cellAt(i), t0 = 1.5 + i * .24, h = hop(p, i, 50), on = seg(t, 5, 7), X = x + 150, Y = y + 150, w = TW - 150, H = THI - 150;
    square(x + h[0] * on, y + h[1] * on, 300, back(seg(t, t0, t0 + .45)));
    const k = outE(seg(t, t0 + .25, t0 + 1.05)); if (k <= 0) return; c.save(); c.beginPath(); c.rect(X, Y, w * k, H); c.clip(); rect(X, Y, w, H, WINE);
    for (let b = 0; b < 12; b++) for (let a = 0; a < 11; a++) { // quiet tone-on-tone pixels
      if (hash(a, b, i, 95) > .4) continue; const yy = Y + H - (b + 1) * CY, e = pulse(p, hash(a, b, i, 96) * L, 2 + 3 * hash(a, b, i, 97), .8) * on * (b > 3 ? .3 : 1); if (e > 0) rect(X + w - (a + 1) * CX, yy, CX, CY, `rgba(${RGB.join()},${.4 * io(e) * hash(a, b, i, 98)})`);
    }
    text(q.cap, X + 80, Y + 190, 150, '#fff', t > 6 ? null : decode(t, t0 + .6, .02, .2, 5 + i));
    q.lines.forEach((l, j) => line(l, X + 80, Y + 480 + j * 252, 280, '#fff', t > 6 ? null : rise(t, t0 + .75 + j * .15))); c.restore();
  });
}
function rest(T, p) { background(p, T, TH(LAST), 'teal'); leave(LAST, T, p, 0); restCards(T, p); logo(); glitch(T, .03, .3, 300, 6); }
function closing(T, p) { // back to the opening frame
  if (T >= FLOW + .2) return opening(p); background(p, T, 'teal', 'teal', 1); leave(REST, T, p, 1);
  const a = ioE(seg(T, .7, 1.9)); if (a >= 1) logoAt(150, 839, K1); else if (a <= 0) logo(); else logoAt(lerp(200, 150, a), lerp(180, 839, a), lerp(1, K1, a));
  if (T > 1.5) barsAt(150, 2311.7, K2, T - 1.55, 1); glitch(T, .03, .3, 300, 8);
}

// ---------- the running order ----------
const STEPS = [{ kind: 'opening', n: 0 }]; NOMS.forEach((q, n) => { for (const kind of q.cards.length > 1 ? ['title', 'nominees', 'winner'] : ['title', 'winner']) STEPS.push({ kind, n }); }); STEPS.push({ kind: 'rest', n: LAST }, { kind: 'closing', n: LAST });
// i: step, t: seconds since it was opened, p: position in the ambient loop
function draw(i, t, p) {
  const { kind, n } = STEPS[i]; use(kind === 'rest' || kind === 'closing' ? REST : n); c = main; c.globalAlpha = 1; unit(); p = mod(p, L); if (kind === 'opening' || kind === 'nominees' || t > 4) gone = '';
  kind === 'opening' ? opening(p) : kind === 'title' ? titleSlide(n, t, p) : kind === 'nominees' ? nominees(t, p) : kind === 'winner' ? (N.cards.length > 1 ? winnerOfThree : winnerAlone)(t, p) : kind === 'rest' ? rest(t, p) : closing(t, p);
}
async function prepare(q) {
  Q = q; for (const [e, w, h] of [[pc, PW, 2160], [cv, 3840, 2160], [gc, 3840, 2160], [oc, 3840, 2160], [tc, 2700, 1300]]) { e.width = Math.round(w * q); e.height = Math.round(h * q); }
  measure(); draw(0, 0, 0); await pictures();
}

// ---------- memory: only the open slide and the next one are kept ----------
for (const n of [...NOMS, REST]) n.store = {};
const offstage = fn => { const keep = c; c = gx; unit(); fn(); c = keep; };
let queue = [], middle = -1;
function focus(i) { // called for the open step: drops distant layers and queues what the next nomination needs
  if (middle === i) return; middle = i; queue = []; const near = [...new Set([i, i + 1].filter(k => STEPS[k]).map(k => STEPS[k].n))], n = near[0];
  const themes = new Set(near.flatMap(m => [TH(m), TH(m) + '+'])), first = i === 0, last = i >= STEPS.length - 3, edge = first || last;
  const free = e => { if (e instanceof HTMLCanvasElement) e.width = 0; else if (e?.k) e.k.width = 0; };
  NOMS.forEach((q, m) => { if (near.includes(m)) return; Object.values(q.store).forEach(free); q.store = {}; if (q.fig) { free(q.fig); q.fig = null; } });
  for (const k in TILES.sheets) if (!themes.has(k) && !(k === 'teal' && edge)) { free(TILES.sheets[k]); delete TILES.sheets[k]; }
  if (!edge) for (const k in GREENS.sheets) { free(GREENS.sheets[k]); delete GREENS.sheets[k]; }
  for (const m of near) {
    const q = NOMS[m], add = fn => queue.push(() => { use(m); offstage(fn); }), many = q.cards.length > 1;
    queue.push(() => sheet(TILES, TH(m)), () => sheet(TILES, TH(m) + '+')); add(() => q.fig ||= cutout(q));
    add(() => title(0, 0, 99)); add(() => title(0, 1, 99)); add(() => nom(99)); add(() => panel(99, 0, 350 + q.wide));
    if (many) q.cards.forEach((_, i) => { add(() => card(i, 60, 0, 0)); add(() => cardPhoto(i, .5, 0, 0)); }); add(() => photo(q.cards[q.win].img, 350, 1063, q.wide, 2250, many ? 1 : .5, 0, q.win, 0));
  }
  if (first) queue.push(() => sheet(TILES, 'teal'), () => sheet(GREENS, 'teal'), () => sheet(GREENS, 'teal+'), () => sheet(GREENS, TH(0)));
  if (last) queue.push(() => sheet(TILES, 'teal'), () => sheet(GREENS, 'teal'), () => sheet(GREENS, 'teal+'), () => sheet(GREENS, TH(LAST)));
}
function tidy(ms) { const t = performance.now(); while (queue.length && performance.now() - t < ms) queue.shift()(); return queue.length; } // a slice of the queued work
window.SCENE = { ready, draw, prepare, focus, tidy, steps: STEPS, number: n => NOMS[n].n, loop: L };
})();
