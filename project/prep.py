"""Turns source/ into assets/: python3 prep.py. Texts, colours, nominees and winners live here. All names and nominations are invented."""
import json, pathlib, re, numpy as np
from PIL import Image, ImageDraw
from fontTools.pens.svgPathPen import SVGPathPen
import uharfbuzz as hb
R = pathlib.Path(__file__).parent; SRC, OUT = R / 'source', R / 'assets'; S = 3840 / 6334
THEMES = {  # accent, dark panel, light background, highlight
    'red': ('#ff5533', '#863013', '#ffbfb3', '#ff8a73'), 'blue': ('#3399ff', '#104070', '#b3d9ff', '#73b9ff'), 'cyan': ('#00c0e8', '#137386', '#b3f0ff', '#5cd8f2'),
    'pink': ('#df1f5f', '#851339', '#ffccdd', '#f77fa8'), 'orange': ('#ff9500', '#805500', '#ffe6b3', '#ffbe5c'), 'green': ('#0ac229', '#268613', '#bfffb3', '#62de70'),
    'teal': ('#1fa58f', '#0b5c50', '#80bfb4', '#4fa596')}  # the opening frame and the slide with the other nominations
FULL = ('cover',)
# squares and person: [x, y, size...] on the poster; a wide slide shows the poster shifted by 3741 units
NOMS = [
 dict(n=1, th='red', title='БАГОЛОВ|ГОДА', nom='НОМИНАЦИЯ ТЕСТИРОВЩИКОВ', sq=[(1058,748,500),(460,2545,400),(1910,1954,250)], person=(-105,50,2731,4096), cards=[('ЛЕВ|КЕШИН', FULL)], win=0),
 dict(n=2, th='blue', title='КОФЕМАН|ГОДА', nom='НОМИНАЦИЯ КОФЕЙНОГО УГЛА', sq=[(1500,565,500),(450,1815,350),(1799,3165,300)], person=(-60,176,2518,3777), cards=[('АЛИСА|БАЙТОВА', FULL)], win=0),
 dict(n=3, th='cyan', title='СПРИНТЕР|ГОДА', nom='НОМИНАЦИЯ НОЧНОЙ СМЕНЫ', sq=[(896,790,500),(1597,1787,400),(260,2440,400)], person=(-62,0,2518,3777), cards=[('МАКС|ПИКСЕЛЕВ', FULL)], win=0),
 dict(n=4, th='cyan', title='МЕМОДЕЛ|ГОДА', nom='НОМИНАЦИЯ ОБЩЕГО ЧАТА', sq=[(1259,938,500),(1159,2038,250),(360,2440,400)], person=(102,0,2518,3777), cards=[('ИГНАТ|СОКЕТОВ', FULL)], win=0),
 dict(n=5, th='pink', title='ДОКЛАДЧИК|ГОДА', nom='НОМИНАЦИЯ', sq=[(913,574,600),(660,2350,500),(1959,1751,350)], person=(-74,0,2667,4000), cards=[('ФЁДОР|ЛАГОВ', FULL), ('ЗЛАТА|КУРСОРОВА', FULL), ('ТИМУР|РЕНДЕРОВ', FULL)], win=0, one=1),
 dict(n=6, th='orange', title='НАСТАВНИК|ГОДА', nom='НОМИНАЦИЯ', sq=[(1259,568,550),(260,2761,400),(1709,1917,250),(760,1418,250)], person=(-74,-132,2667,4000), cards=[('МАЙЯ|ВИДЖЕТОВА', FULL), ('ПЛАТОН|ТОКЕНОВ', FULL), ('МАРК|ФРЕЙМОВ', FULL)], win=2),
 dict(n=7, th='green', title='ПОЛУНОЧНИК|ГОДА', nom='НОМИНАЦИЯ', sq=[(1084,592,350),(335,1392,450),(1984,2392,250)], person=(-149,42,2667,4000), cards=[('ЕВА|СКРИПТОВА', FULL), ('ГЛЕБ|ПАРСЕРОВ', FULL), ('НИКА|ШЕЙДЕРОВА', FULL)], win=0),
 dict(n=8, th='red', title='БАГ|ГОДА', nom='НОМИНАЦИЯ', sq=[(359,782,800),(258,2381,300),(1559,1731,500)], person=(-600,-18,4000,3799), cards=[('РОДИОН|ХЕШИН', FULL, 'ИСТОРИЯ ПРО ДЕПЛОЙ В ПЯТНИЦУ'), ('ВАРЯ|ПАТЧЕВА', FULL, 'ИСТОРИЯ ПРО ЛИШНЮЮ ЗАПЯТУЮ'), ('ЯКОВ|КОМПИЛОВ', FULL, 'ИСТОРИЯ ПРО ТЕСТ НА ПРОДЕ')], win=1, size=1555, lab=695),
 dict(n=9, th='pink', title='ОПТИМИ—|ЗАТОР ГОДА', nom='НОМИНАЦИЯ', sq=[(828,774,300),(1628,1374,600),(129,2274,400)], person=(-105,-26,2667,4000), cards=[('СЕВА|СТЕКОВ', FULL), ('РИТА|ЛОГГЕРОВА', FULL), ('АРСЕНИЙ|ДЕБАГОВ', FULL)], win=2),
 dict(n=10, th='orange', title='ПОЛИГЛОТ|ГОДА', nom='НОМИНАЦИЯ', sq=[(709,802,450),(159,2351,400),(1859,1900,350)], person=(-341,51,3200,3601), cards=[('АГАТА|ПИТОНОВА', FULL), ('ЭРИК РАСТОВ', FULL), ('ОСКАР|ДЖАВА—|СКРИПТОВ', FULL)], win=0, size=1476, lab=774),
 dict(n=11, th='blue', title='АРХИ—|ТЕКТОР ГОДА', nom='НОМИНАЦИЯ', sq=[(760,773,500),(1661,1573,200),(460,2315,400)], person=(-340,245,3200,3957), cards=[('МОДУЛЕВА|ИННА|ГРАФОВНА', FULL), ('СЕРВЕРОВ|КИРИЛЛ|ШЛЮЗОВИЧ', FULL), ('БЛОКОВА|АСЯ|ДОМЕНОВНА', FULL)], win=1, size=1476, lab=774),
 dict(n=12, th='green', title='КОМАНДА|ГОДА', nom='НОМИНАЦИЯ', sq=[(1775,1070,350),(225,1220,400),(425,2420,600),(1125,470,200),(1431,2020,200)], person=(-1085,170,4020,4000), cards=[('КОМАНДА|404', FULL)], win=0, wide=3000, role='ПОБЕДИТЕЛИ'),
]
OTHERS = [('БРАУЗЕР ГОДА', 'ПИКСЕЛЬФОКС'), ('ГОРЯЧАЯ КЛАВИША ГОДА', 'CTRL + Z'), ('ОШИБКА ГОДА', '404'), ('НАПИТОК ГОДА', 'ФИЛЬТР-КОФЕ'), ('ОТМАЗКА ГОДА', 'У МЕНЯ|РАБОТАЕТ'), ('КОММИТ ГОДА', 'FIX FINAL 2')]  # winners shown on one slide

base = json.loads((SRC / 'base.js').read_text()[len('window.DATA='):-1])
D = {k: base[k] for k in ('bg', 'bg0', 'logo', 'l26')}; D['themes'] = THEMES
face = hb.Face(hb.Blob.from_file_path('/System/Library/Fonts/SFNS.ttf'))
def text(t, wg):  # SF Pro Compressed, letter spacing -2%
    f = hb.Font(face); f.set_variations({'wdth': 50, 'wght': wg, 'opsz': 96}); u = face.upem
    b = hb.Buffer(); b.add_str(t); b.guess_segment_properties(); hb.shape(f, b, {'kern': True}); x = 0; g = []
    for i, p in zip(b.glyph_infos, b.glyph_positions):
        assert i.codepoint, f'no glyph in {t}'
        pen = SVGPathPen(None); f.draw_glyph_with_pen(i.codepoint, pen); g.append({'d': pen.getCommands(), 'x': round(x / u, 5), 'a': p.x_advance / u}); x += p.x_advance - .02 * u
    return {'g': g, 'w': x / u, 'u': u}
T = D['txt'] = {k: base['txt'][k] for k in ('p1', 'p2', 'p3', 'top1', 'top2', 'gt', 'lt', 'eq', 'id')}

def crop(im, spec):
    w, h = im.size
    if spec[0] == 'box': b = spec[1:]
    else: b = None
    if b: return [max(0, b[0] * w), max(0, b[1] * h), min(w, b[2] * w), min(h, b[3] * h)]
    return None
def photo(src, spec, W, H, name):
    im = Image.open(src).convert('RGB'); b = crop(im, spec)
    if not b:  # cover
        w, h = im.size; k = min(w / W, h / H); b = [(w - W * k) / 2, (h - H * k) / 2, (w + W * k) / 2, (h + H * k) / 2]
    b = [max(0, b[0]), max(0, b[1]), min(im.width, b[2]), min(im.height, b[3])]; k = min(1, 1400 / H); im.resize((round(W * k), round(H * k)), Image.LANCZOS, box=b).save(OUT / name, quality=90)

fr = lambda v: v - np.floor(v)
def hash21(x, y):  # the dissolve hash of the Pixelate effect in the mockup
    a = np.array([x, y, x]) * .1031; a = fr(a); a += (a * (np.array([a[1], a[2], a[0]]) + 33.33)).sum(); return float(fr((a[0] + a[1]) * a[2]))
def bug(w, h):  # the vector bug, the only guest that is not a portrait, in greys
    pts, sub, cur = [], [], (0, 0); K = 2
    for c, a in re.findall('([MLQCZ])([^MLQCZ]*)', (SRC / '8_person.path').read_text()):
        v = [float(x) * S * K for x in a.split()]; q = list(zip(v[::2], v[1::2]))
        if c == 'M': sub = [q[0]]; pts.append(sub)
        elif c == 'L': sub.append(q[0])
        elif c in 'CQ':
            P = [cur] + q; n = len(P) - 1; B = [1, 3, 3, 1] if n == 3 else [1, 2, 1]
            sub += [tuple(sum(B[i] * (1 - t) ** (n - i) * t ** i * P[i][d] for i in range(n + 1)) for d in (0, 1)) for t in np.linspace(0, 1, 40)[1:]]
        if q: cur = q[-1]
    m = Image.new('L', (w * K, h * K)); [ImageDraw.Draw(m).polygon(z, fill=255) for z in pts if len(z) > 2]; m = np.asarray(m.resize((w, h), Image.LANCZOS)) / 255.
    y, x = np.mgrid[0:h, 0:w]; g = 150 + 55 * np.sin((x * .8 + y * 1.3) / 330) - 45 * ((x // 700 + y // 400) % 2); g = np.where((x * .22 + y) % 620 < 60, g - 45, g)
    return np.clip(g, 60, 225), m
def person(n, box):
    x, y, w, h = box; X0, Y0 = (3741 + x) * S, y * S; pw, ph = round(w * S), round(h * S)
    if n == 8: g, al = bug(pw, ph); return place(n, g, al, X0, Y0, pw, ph)
    im = Image.open(SRC / f'{n}_person').convert('RGBA'); iw, ih = im.size; k = max(pw / iw, ph / ih); cw, ch = pw / k, ph / k
    b = (max(0, (iw - cw) / 2), max(0, (ih - ch) / 2), min(iw, (iw + cw) / 2), min(ih, (ih + ch) / 2))
    a = np.asarray(im.resize((pw, ph), Image.LANCZOS, box=b)).astype(float) / 255
    lin = np.where(a[..., :3] <= .04045, a[..., :3] / 12.92, ((a[..., :3] + .055) / 1.055) ** 2.4); lum = lin @ [.2126, .7152, .0722]
    v = np.clip(lum, 0, 1) ** 1.65; g = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055) * 255; al = a[..., 3]  # Duotone effect
    return place(n, g, al, X0, Y0, pw, ph)
def place(n, g, al, X0, Y0, pw, ph):
    L = max(0, (1905 if n == 8 else 2020) - round(X0)); x0 = round(X0) + L; y0 = max(0, round(Y0)); g, al = g[y0 - round(Y0):, L:], al[y0 - round(Y0):, L:]
    g, al = g[:2160 - y0, :3840 - x0], al[:2160 - y0, :3840 - x0]
    q = Image.fromarray(np.dstack([g, g, g, al * 255]).clip(0, 255).astype('uint8'), 'RGBA'); q.save(OUT / f'n{n}.webp', quality=88, method=4)
    cx, cy = X0 + pw / 2, Y0 + ph / 2; rad = .75 * max(pw, ph); ox, oy = round(cx) % 100, round(cy) % 50; R_ = []; H, W = al.shape
    for j in range(-1, 44):
        for i in range(18, 39):
            X, Y = ox + i * 100, oy + j * 50; a0, a1, b0, b1 = max(X - x0, 0), min(X - x0 + 100, W), max(Y - y0, 0), min(Y - y0 + 50, H)
            if a1 <= a0 or b1 <= b0: continue
            A = al[b0:b1, a0:a1]; m = A.sum() / 5000
            if m < .03: continue
            if n == 12 and i < 24:  # the group is wider than the slide: its left edge crumbles instead of being cut
                if hash21(i * 3 + 1, j * 7 + 2) > (X - x0 + 60) / 420: continue
            lx, ly = X + 50 - cx, Y + 25 - cy; d = min(1, (lx * lx + ly * ly) ** .5 / rad); f = min(1, max(0, (d - .5) / .5)); f = f * f * (3 - 2 * f)
            flat = (n == 12 and i < 24) or hash21(round(ly), round(-lx)) >= .25 + .75 * f
            v = (g[b0:b1, a0:a1] * A).sum() / A.sum(); v = min(235, max(40, v + (hash21(round(lx) + 7, round(ly)) - .5) * 90)) if n == 8 else v
            R_.append([X, Y, round(v), round(float(m), 3), int(flat), 0])
    return {'x': x0, 'y': y0, 'w': W, 'h': H, 'cells': R_}

D['noms'] = []; missing = []
for N in NOMS:
    n = N['n']; k = f'{n}_'; o = {'n': n, 'th': N['th'], 'win': N['win'], 'size': N.get('size', 1694), 'lab': N.get('lab', 556), 'wide': N.get('wide', 2250), 'cards': [], 'person': None, 'sq': [[3741 + a, b, c] for a, b, c in N['sq']]}
    for i, t in enumerate(N['title'].split('|')): T[f'{k}t{i + 1}'] = text(t, 1000)
    T[k + 'nom'] = text(N['nom'], 1000); T[k + 'role'] = text(N.get('role', 'ПОБЕДИТЕЛЬ'), 410)
    for i, c in enumerate(N['cards']):
        ls = c[0].split('|'); src = SRC / f'{n}_c{i + 1}'; q = {'lines': [], 'img': f'n{n}c{i + 1}' if src.exists() else None}
        for j, t in enumerate(ls): q['lines'].append(f'{k}c{i}{j}'); T[q['lines'][-1]] = text(t, 650)
        if len(c) > 2: q['cap'] = f'{k}c{i}cap'; T[q['cap']] = text(c[2], 410)
        if src.exists(): photo(src, c[1], N.get('wide', 2250), 2250, q['img'] + '.jpg')
        else: missing.append(src.name)
        o['cards'].append(q)
    o['lead'] = .9 if any(set('ДЦЩ') & set(l) for c in N['cards'] for l in c[0].split('|')[:-1]) else .85  # room for the feet of the letters
    o['wl'] = o['cards'][N['win']]['lines']
    if N.get('one'): T[k + 'w'] = text(' '.join(N['cards'][N['win']][0].split('|')), 650); o['wl'] = [k + 'w']
    if n == 8 or (SRC / f'{n}_person').exists(): o['person'] = person(n, N['person'])
    else: missing.append(f'{n}_person')
    D['noms'].append(o)
T['13_t1'], T['13_t2'], T['13_side'] = text('ОСТАЛЬНЫЕ', 1000), text('НОМИНАЦИИ', 1000), text('ПОБЕДИТЕЛИ', 650)
D['others'] = {'n': 13, 'th': 'teal', 'cards': []}
for i, (a, b) in enumerate(OTHERS):
    T[f'13_n{i}'] = text(a, 410); ls = b.split('|'); D['others']['cards'].append({'cap': f'13_n{i}', 'lines': [f'13_w{i}{j}' for j in range(len(ls))]})
    for j, l in enumerate(ls): T[f'13_w{i}{j}'] = text(l, 650)
(OUT / 'noise.png').write_bytes((SRC / 'noise.png').read_bytes())
(OUT / 'data.js').write_text('window.DATA=' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';')
print('title widths', {N['n']: round(max(T[f"{N['n']}_t{i}"]['w'] for i in (1, 2)), 2) for N in NOMS}); print('missing', missing)
