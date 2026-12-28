// Pre-renders slides to clips: node render.mjs <chrome-headless-shell> <port> <first> <last>
// A clip = the entrance (HOLD[kind] seconds) + one 20 s ambient loop that ends exactly where it began.
import { spawn } from 'node:child_process'; import { mkdtempSync, mkdirSync, renameSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const [bin, port, first, last] = process.argv.slice(2), root = join(dirname(fileURLToPath(import.meta.url)), '..'), FPS = 60, QUALITY = 2 / 3 /* 2560x1440 */, LOOP = 20, HOLD = { opening: 0, title: 8, nominees: 8, winner: 9.5, rest: 8, closing: 3 };
mkdirSync(join(root, 'clips'), { recursive: true });
const ch = spawn(bin, ['--headless', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'clips'))}`, '--window-size=1920,1080', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms)); let tabs; for (let i = 0; i < 60; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(150); } }
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const wait = {};
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) wait[d.id]?.(d.result); };
const cmd = (method, params = {}) => new Promise(r => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
const ev = async e => { const r = await cmd('Runtime.evaluate', { expression: e, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description); return r.result?.value; };
await cmd('Page.enable'); await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `window.QUALITY=${QUALITY}` }); await cmd('Page.navigate', { url: 'file://' + encodeURI(join(root, 'project', 'live.html')) });
for (let i = 0; i < 100 && !(await ev('!!(window.STATS&&STATS.ready)')); i++) await sleep(200);
await ev('window.requestAnimationFrame=()=>0'); await sleep(100); const kinds = JSON.parse(await ev('JSON.stringify(SCENE.steps.map(s=>s.kind))'));
for (let s = +first; s <= Math.min(+last, kinds.length - 1); s++) {
  const hold = HOLD[kinds[s]], n = Math.round((hold + LOOP) * FPS), out = join(root, 'clips', `${String(s).padStart(2, '0')}.mp4`), tmp = out.replace('.mp4', '.part.mp4'), began = Date.now();
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', FPS, '-i', '-', '-vf', 'scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-refs', '3', '-bf', '2', '-crf', '16', '-maxrate', '30M', '-bufsize', '30M', '-profile:v', 'high', '-level', '5.1', '-g', FPS * 2, '-force_key_frames', String(hold), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-threads', '2', '-movflags', '+faststart', '-an', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => ff.on('close', c => c ? no(Error('ffmpeg ' + c)) : ok())); await ev(`SCENE.focus(${s})`);
  for (let i = 0; i < n; i++) { const b = await ev(`SCENE.draw(${s},${i / FPS},${i / FPS}),stage.toDataURL('image/jpeg',.97)`); if (!ff.stdin.write(Buffer.from(b.slice(23), 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await done; renameSync(tmp, out); console.log(s, kinds[s], n, 'frames', ((Date.now() - began) / 1000).toFixed(1) + ' s');
}
ch.kill(); process.exit(0);
