"""python3 portraits.py: draws the invented people of the show into source/ (needs rsvg-convert).
Nobody here is real: every face is put together from random parts, the same seed gives the same person."""
import pathlib, random, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
SRC = pathlib.Path(__file__).parent / 'source'
SKIN = [('#f6d3bd', '#dea78c', '#b9785f'), ('#f0c3a4', '#d3966f', '#a86a48'), ('#e2ab84', '#bf8058', '#8f5836'), ('#b97b52', '#925835', '#683a20'), ('#8a5636', '#673c23', '#452513')]  # light, shade, line
HAIR = [('#2a211f', '#4a3a35'), ('#4b2f22', '#75503b'), ('#7a4a2b', '#a87047'), ('#b9854c', '#dcb177'), ('#a4472a', '#cf6f48'), ('#1d1d26', '#3d3f55'), ('#d9c29a', '#f1e2c4')]  # colour, shine
CLOTH = [('#23262f', '#3a3f4d'), ('#e9e6e0', '#ffffff'), ('#2f5d8c', '#4d82b8'), ('#8c2f45', '#b84d66'), ('#2f6b55', '#4b9379'), ('#c98a2b', '#e6b05a'), ('#6b5a8e', '#8f7db5'), ('#70757f', '#969ca8')]  # colour, light
BACK = [('#2f7a4d', '#1c4f31'), ('#c9d3dc', '#93a3b3'), ('#d9863f', '#9c4f1c'), ('#4a6fa5', '#263f66'), ('#b23a55', '#6d1d31'), ('#e3d6c1', '#b59f7e'), ('#3b3f52', '#1e2030'), ('#79a8a3', '#436b67')]
FACE = 'M-120,-60 C-124,28 -106,96 -60,140 C-30,167 30,167 60,140 C106,96 124,28 120,-60 C116,-165 60,-192 0,-192 C-60,-192 -116,-165 -120,-60Z'
BODY = 'M-72,190 C-110,246 -240,252 -300,326 C-345,392 -362,640 -384,1700 L384,1700 C362,640 345,392 300,326 C240,252 110,246 72,190Z'
P = lambda d, f, e='': f'<path d="{d}" fill="{f}" {e}/>'
L = lambda d, s, w, e='': f'<path d="{d}" fill="none" stroke="{s}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {e}/>'
def grad(i, a, b, d='x1="0" y1="0" x2="1" y2="1"'): return f'<linearGradient id="{i}" {d}><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>'

def hair(kind, r, u):  # -> behind the body, over the face
    H, S = f'url(#h{u})', f'url(#s{u})'; back = front = ''
    if kind == 'short':
        front = P('M-130,-20 C-160,-150 -112,-246 6,-246 C120,-244 158,-150 130,-20 C126,-66 118,-98 98,-122 C40,-92 -44,-96 -78,-138 C-104,-108 -124,-72 -130,-20Z', H) + L('M-86,-178 C-40,-222 40,-222 84,-184', S, 13)
    elif kind == 'quiff':
        front = P('M-128,-24 C-150,-120 -140,-190 -96,-222 C-60,-280 90,-296 132,-214 C156,-160 146,-90 128,-24 C124,-72 116,-104 100,-126 C52,-142 -30,-124 -84,-156 C-108,-120 -122,-80 -128,-24Z', H) + L('M-74,-196 C-20,-250 70,-252 108,-196', S, 15) + L('M-64,-172 C-10,-214 60,-214 100,-164', S, 7)
    elif kind == 'fringe':
        front = P('M-134,10 C-168,-150 -120,-250 0,-250 C122,-250 168,-150 134,10 C130,-40 122,-66 112,-84 C96,-52 74,-50 60,-86 C40,-48 6,-46 -8,-88 C-30,-48 -58,-48 -70,-86 C-90,-50 -112,-50 -118,-60 C-128,-40 -130,-20 -134,10Z', H) + L('M-92,-160 C-46,-216 46,-218 92,-164', S, 14)
    elif kind == 'buzz':
        front = P('M-122,-54 C-134,-150 -90,-212 0,-212 C90,-212 134,-150 122,-54 C112,-104 92,-134 60,-146 C20,-156 -20,-156 -60,-146 C-92,-134 -112,-104 -122,-54Z', H, 'opacity=".9"')
    elif kind == 'curly':
        ring = [(r.uniform(-1, 1) * 9 + 142 * __import__('math').cos(a), -72 + r.uniform(-1, 1) * 9 + 150 * __import__('math').sin(a), r.uniform(44, 58)) for a in [3.0 + k * .272 for k in range(13)]]
        back = ''.join(f'<circle cx="{x:.0f}" cy="{y + 60:.0f}" r="{q + 8:.0f}" fill="{H}"/>' for x, y, q in ring) + ''.join(f'<circle cx="{s * 146}" cy="{y}" r="50" fill="{H}"/>' for s in (-1, 1) for y in (0, 64))
        front = ''.join(f'<circle cx="{x * .84:.0f}" cy="{y * .9 - 18:.0f}" r="{q:.0f}" fill="{H}"/>' for x, y, q in ring[1:-1]) + ''.join(L(f'M{x * .84 - 20:.0f},{y * .9 - 26:.0f} q18,-26 40,-6', S, 7, 'opacity=".7"') for x, y, q in ring[2:-2])
    elif kind in ('long', 'wavy', 'bob'):
        y = {'long': 520, 'wavy': 380, 'bob': 150}[kind]; w = {'long': 172, 'wavy': 196, 'bob': 164}[kind]
        side = lambda s: f'C{s * w},{y * .25:.0f} {s * (w + (24 if kind == "wavy" else 0))},{y * .5:.0f} {s * (w - 14)},{y * .72:.0f} C{s * (w - 30)},{y * .9:.0f} {s * (w - 20)},{y} {s * (w - 60)},{y}'
        back = P(f'M0,-252 C-150,-250 -168,-120 -150,-20 {side(-1)} L{w - 60},{y} C{w - 20},{y} {w - 30},{y * .9:.0f} {w - 14},{y * .72:.0f} C{w + (24 if kind == "wavy" else 0)},{y * .5:.0f} {w},{y * .25:.0f} 150,-20 C168,-120 150,-250 0,-252Z', H)
        part = r.choice((-34, 0, 38))
        front = P(f'M{part},-206 C{part - 60},-150 -104,-120 -116,30 C-120,90 -128,120 -146,150 C-168,40 -176,-240 0,-252 C176,-240 168,40 146,150 C128,120 120,90 116,30 C104,-120 {part + 60},-150 {part},-206Z', H)
        front += L(f'M{part - 24},-222 C-92,-196 -134,-120 -138,-10', S, 9) + L(f'M{part + 24},-222 C92,-196 134,-120 138,-10', S, 9)
    elif kind == 'bun':
        back = f'<circle cx="0" cy="-268" r="66" fill="{H}"/>' + L('M-36,-290 C-10,-318 24,-314 40,-288', S, 9)
        front = P('M-126,-10 C-152,-150 -110,-242 0,-242 C110,-242 152,-150 126,-10 C120,-90 80,-150 0,-158 C-80,-150 -120,-90 -126,-10Z', H) + L('M-60,-170 C-40,-200 -20,-216 -4,-224', S, 8) + L('M60,-170 C40,-200 20,-216 4,-224', S, 8)
    elif kind == 'beanie':
        front = P('M-128,14 C-136,-30 -132,-60 -124,-84 L124,-84 C132,-60 136,-30 128,14 C122,-30 116,-60 104,-84 L-104,-84 C-116,-60 -122,-30 -128,14Z', H) + P('M-140,-96 C-160,-250 -70,-292 0,-292 C70,-292 160,-250 140,-96Z', f'url(#a{u})') + P('M-146,-132 h292 q12,0 12,14 v38 q0,14 -12,14 h-292 q-12,0 -12,-14 v-38 q0,-14 12,-14Z', f'url(#a{u})') + ''.join(L(f'M{x},-122 v46', '#000', 4, 'opacity=".16"') for x in range(-130, 140, 26))
    return back, front

def figure(u, sex, seed):
    r = random.Random(seed); sk, sh, ln = r.choice(SKIN[:4] if r.random() < .9 else SKIN); hc = r.choice(HAIR); cc = r.choice(CLOTH); ac = r.choice([c for c in CLOTH if c != cc])
    kind = r.choice(['long', 'wavy', 'bob', 'bun', 'long', 'curly'] if sex == 'f' else ['short', 'quiff', 'fringe', 'short', 'buzz', 'curly', 'beanie']); wear = r.choice(['tee', 'blazer', 'hoodie', 'shirt', 'turtle', 'sweater'])
    glasses, beard, arms = r.random() < .36, sex == 'm' and r.random() < .34, r.random() < .55; eye = r.choice(['#4b3222', '#3f6b8a', '#5b7347', '#2c211b', '#7a5a34']); wd = .86 if sex == 'f' else 1.
    defs = grad(f'k{u}', sk, sh, 'x1=".2" y1=".1" x2="1" y2=".8"') + grad(f'h{u}', hc[0], hc[0]) + grad(f's{u}', hc[1], hc[1]) + grad(f'c{u}', cc[1], cc[0], 'x1="0" y1="0" x2=".9" y2=".45"') + grad(f'a{u}', ac[1], ac[0]) + f'<clipPath id="f{u}"><path d="{FACE}"/></clipPath><clipPath id="b{u}"><path d="{BODY}"/></clipPath><radialGradient id="r{u}"><stop offset="0" stop-color="#e0604f" stop-opacity=".34"/><stop offset="1" stop-color="#e0604f" stop-opacity="0"/></radialGradient>'
    C, K = f'url(#c{u})', f'url(#k{u})'; back, front = hair(kind, r, u); dark = '#000'
    # clothes
    b = P(BODY, C)
    neck = P('M-56,90 C-56,170 -62,196 -86,222 C-50,286 50,286 86,222 C62,196 56,170 56,90Z', K) + P('M-56,110 C-30,176 40,180 56,120 L58,168 C40,214 -30,214 -58,160Z', ln, 'opacity=".42"')
    if wear == 'tee': top = neck + L('M-92,216 C-60,296 60,296 92,216', C, 20) + L('M-92,226 C-60,308 60,308 92,226', dark, 4, 'opacity=".22"')
    elif wear == 'sweater': top = neck + L('M-92,212 C-60,284 60,284 92,212', C, 34) + ''.join(L(f'M{x},{252 + (1 - (x / 80) ** 2) * 28:.0f} v22', dark, 3, 'opacity=".2"') for x in range(-72, 80, 18))
    elif wear == 'turtle': top = P('M-56,90 L56,90 L62,150 L-62,150Z', ln) + P('M-74,142 C-40,164 40,164 74,142 C78,190 88,226 112,252 C50,300 -50,300 -112,252 C-88,226 -78,190 -74,142Z', C) + L('M-74,170 C-40,192 40,192 76,170', dark, 5, 'opacity=".2"') + L('M-108,252 C-50,296 50,296 108,252', dark, 5, 'opacity=".22"')
    elif wear == 'hoodie': top = neck + P('M-94,196 C-190,220 -196,300 -120,330 C-60,350 -20,350 0,330 C-50,316 -90,270 -94,196Z', C) + P('M94,196 C190,220 196,300 120,330 C60,350 20,350 0,330 C50,316 90,270 94,196Z', C) + L('M-94,200 C-90,270 -50,316 0,330 C50,316 90,270 94,200', dark, 6, 'opacity=".28"') + L('M-172,262 C-150,310 -90,344 0,336 C90,344 150,310 172,262', dark, 5, 'opacity=".22"') + L('M-34,330 C-38,390 -30,430 -36,476', '#f2efe9', 9) + L('M34,330 C38,384 32,418 36,452', '#f2efe9', 9)
    elif wear == 'shirt': top = neck + L('M0,300 V1700', dark, 5, 'opacity=".22"') + ''.join(f'<circle cx="0" cy="{y}" r="8" fill="{dark}" opacity=".35"/>' for y in range(360, 1700, 120)) + P('M-88,196 C-120,220 -128,250 -122,286 L-58,344 L0,292 C-46,276 -78,240 -88,196Z', C) + P('M88,196 C120,220 128,250 122,286 L58,344 L0,292 C46,276 78,240 88,196Z', C) + L('M-122,286 L-58,344 L0,292 L58,344 L122,286', dark, 5, 'opacity=".28"')
    else:
        inner = f'url(#a{u})'; top = P('M-92,210 L0,760 L92,210Z', inner) + neck + L('M-92,214 C-60,290 60,290 92,214', inner, 16) + P('M-88,196 C-140,226 -156,262 -160,300 L-190,372 L-128,398 L0,800 C-20,640 -60,420 -100,270Z', C) + P('M88,196 C140,226 156,262 160,300 L190,372 L128,398 L0,800 C20,640 60,420 100,270Z', C) + L('M-88,200 L-100,270 C-60,420 -20,640 0,800 M88,200 L100,270 C60,420 20,640 0,800 M0,800 V1700', dark, 6, 'opacity=".32"') + L('M-160,300 L-190,372 L-128,398 L0,800 M160,300 L190,372 L128,398 L0,800', dark, 4, 'opacity=".25"') + f'<circle cx="16" cy="852" r="11" fill="{dark}" opacity=".4"/>'
    shade = f'<g clip-path="url(#b{u})">' + P('M130,180 C250,300 240,700 250,1700 L420,1700 L420,180Z', dark, 'opacity=".13"') + L('M-236,470 C-246,640 -262,900 -270,1700', dark, 8, 'opacity=".22"') + L('M236,470 C246,640 262,900 270,1700', dark, 8, 'opacity=".26"') + '</g>'
    if arms:  # folded arms
        hand = lambda x, y, s: P(f'M{x},{y} c{s * 40},-34 {s * 96},-30 {s * 118},-4 c{s * 10},18 {s * 4},38 {s * -10},50 c{s * -30},20 {s * -76},20 {s * -108},8Z', K) + ''.join(L(f'M{x + s * 58},{y - 8 + k * 17} l{s * 48},{3 + k * 2}', ln, 4, 'opacity=".5"') for k in (0, 1, 2))
        shade += P('M-372,610 C-330,700 -150,742 160,706 L190,604 C60,640 -120,620 -262,520Z', C) + L('M-372,630 C-320,712 -150,744 160,708', dark, 7, 'opacity=".3"') + hand(168, 632, 1) + P('M372,600 C340,700 160,776 -150,742 L-176,640 C-40,668 130,640 262,512Z', C) + L('M-176,640 C-40,668 130,640 262,512', dark, 6, 'opacity=".34"') + L('M372,616 C340,712 160,780 -150,744', dark, 7, 'opacity=".34"') + hand(-158, 668, -1)
    body = f'<g transform="translate(0 {0 if wd == 1 else 10}) scale({wd} 1)">{b}{shade}</g><g transform="scale({.92 if wd < 1 else 1} 1)">{top}</g>' if not arms else f'<g transform="scale({wd} 1)">{b}</g><g transform="scale({.92 if wd < 1 else 1} 1)">{top}</g><g transform="scale({wd} 1)">{shade}</g>'
    # face
    f = ''.join(f'<ellipse cx="{s * 122}" cy="2" rx="21" ry="37" fill="{K}"/>' + L(f'M{s * 126},-16 C{s * 136},-2 {s * 130},14 {s * 122},20', ln, 4, 'opacity=".5"') for s in (-1, 1)) + P(FACE, K)
    f += f'<g clip-path="url(#f{u})">' + P('M44,-200 C116,-120 92,60 24,170 L160,180 L160,-200Z', sh, 'opacity=".55"') + P('M-130,-200 H130 V-96 C60,-126 -60,-126 -130,-84Z', ln, 'opacity=".22"') + ''.join(f'<ellipse cx="{x}" cy="52" rx="44" ry="34" fill="url(#r{u})"/>' for x in (-70, 70)) + '</g>'
    if beard: f += P('M-119,-6 C-108,40 -92,58 -60,62 C-30,58 -22,66 0,68 C22,66 30,58 60,62 C92,58 108,40 119,-6 C120,70 96,130 58,156 C28,176 -28,176 -58,156 C-96,130 -120,70 -119,-6Z', hc[0], 'opacity=".93"')
    look = r.choice((-3, 0, 3)); lid = hc[0] if hc[0] not in ('#d9c29a', '#b9854c') else '#7b5a38'
    for s in (-1, 1):
        x = s * 48
        f += f'<clipPath id="e{u}{s + 1}"><path d="M{x - 27},-4 C{x - 14},-25 {x + 14},-25 {x + 27},-4 C{x + 14},11 {x - 14},11 {x - 27},-4Z"/></clipPath><g clip-path="url(#e{u}{s + 1})"><rect x="{x - 30}" y="-30" width="60" height="50" fill="#fbf7f3"/><circle cx="{x + look}" cy="-7" r="13.5" fill="{eye}"/><circle cx="{x + look}" cy="-7" r="6.5" fill="#14100e"/><circle cx="{x + look - 5}" cy="-12" r="3.6" fill="#fff"/><rect x="{x - 30}" y="-30" width="60" height="13" fill="#000" opacity=".14"/></g>'
        f += L(f'M{x - 28},-4 C{x - 14},-26 {x + 14},-26 {x + 28},-4', '#2a1b16', 6.5 if sex == 'f' else 4.5) + (L(f'M{x + s * 26},-6 l{s * 10},-9', '#2a1b16', 5) if sex == 'f' else '') + L(f'M{x - s * 30},-46 C{x - s * 8},-60 {x + s * 16},-60 {x + s * 34},-44', lid, 8 if sex == 'f' else 12)
    f += L('M-6,-2 C-12,28 -24,40 -17,52 C-8,61 8,61 18,52', ln, 5.5, 'opacity=".62"')
    if sex == 'f': lip = r.choice(['#b94a55', '#c5695f', '#a23b4b']); f += P('M-36,93 C-20,82 -8,82 0,87 C8,82 20,82 36,93 C20,116 -20,116 -36,93Z', lip) + L('M-36,93 C-14,99 14,99 36,93', '#6c2430', 3.5)
    else: f += L('M-38,92 C-18,108 18,108 40,90', '#7e3b32', 6.5) + L('M-14,118 C-4,122 6,122 14,118', ln, 4, 'opacity=".4"')
    if glasses:
        g = r.choice(['round', 'square']); col = r.choice(['#1c1c22', '#6b4a2a', '#b98d3a'])
        f += ''.join((f'<circle cx="{s * 50}" cy="-4" r="40" ' if g == 'round' else f'<rect x="{s * 52 - 42}" y="-36" width="84" height="64" rx="14" ') + f'fill="#dff1ff" fill-opacity=".16" stroke="{col}" stroke-width="7"/>' + L(f'M{s * 91},-10 L{s * 121},-16', col, 7) for s in (-1, 1)) + L('M-11,-8 C-6,-16 6,-16 11,-8', col, 7)
    return defs, f'{P("M0,0", "none")}{back}{body}{f}{front}'

def scene(r, w, h):  # a quiet out-of-focus background
    a, b = r.choice(BACK); s = f'<radialGradient id="bg" cx=".38" cy=".3" r=".95"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></radialGradient><filter id="bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="{w * .014:.0f}"/></filter><rect width="{w}" height="{h}" fill="url(#bg)"/>'
    k = r.choice(['plain', 'bokeh', 'window', 'shelf'])
    if k == 'bokeh': s += '<g filter="url(#bl)">' + ''.join(f'<circle cx="{r.uniform(0, w):.0f}" cy="{r.uniform(0, h * .8):.0f}" r="{r.uniform(.03, .1) * w:.0f}" fill="#fff" opacity="{r.uniform(.07, .24):.2f}"/>' for _ in range(16)) + '</g>'
    if k == 'window': s += '<g filter="url(#bl)" opacity=".42">' + ''.join(f'<rect x="{w * (.05 + .24 * i):.0f}" y="{h * (.06 + .34 * j):.0f}" width="{w * .2:.0f}" height="{h * .3:.0f}" fill="#fff"/>' for i in range(4) for j in range(2)) + '</g>'
    if k == 'shelf': s += '<g filter="url(#bl)" opacity=".5">' + ''.join(f'<rect x="{x}" y="{h * (.05 + .3 * j) + r.uniform(0, .07) * h:.0f}" width="{w * .032:.0f}" height="{h * .23:.0f}" fill="{r.choice(CLOTH)[r.randint(0, 1)]}"/>' for j in range(3) for x in range(0, w, int(w * .042))) + ''.join(f'<rect y="{h * (.34 + .3 * j):.0f}" width="{w}" height="{h * .02:.0f}" fill="#000" opacity=".5"/>' for j in range(3)) + '</g>'
    return s
def png(name, w, h, inner):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{inner}</svg>'; subprocess.run(['rsvg-convert', '-o', str(SRC / name)], input=svg.encode(), check=True)
def card(name, sex, seed):
    r = random.Random(seed + 7000); d, g = figure('p', sex, seed); png(name, 1400, 1400, f'{scene(r, 1400, 1400)}<defs>{d}</defs><g transform="translate({700 + r.randint(-50, 50)} 590) rotate({r.uniform(-2.5, 2.5):.1f}) scale(1.62)">{g}</g>')
def cutout(name, sex, seed, w, h): d, g = figure('p', sex, seed); k = min(w / 800, h / 1200); png(name, w, h, f'<defs>{d}</defs><g transform="translate({w * .5:.0f} {k * 330:.0f}) scale({k:.3f})">{g}</g>')
def group(name, w, h, back, seed):
    r = random.Random(seed); s = scene(r, w, h) if back else ''; k = w / 2000; n = 0
    for row, (cnt, y, off) in enumerate([(5, .25, 0), (4, .5, .5)] if back else [(4, .16, 0), (3, .4, .5)]):
        for i in range(cnt):
            n += 1; d, g = figure(f'g{n}', 'fm'[(i + row) % 2], seed * 100 + n); s += f'<defs>{d}</defs><g transform="translate({w * (i + off + .5) / (5 if back else 4):.0f} {h * y + r.uniform(-.02, .02) * h:.0f}) scale({k * (.66 if back else .92) * (1 + .12 * row):.3f})">{g}</g>'
    png(name, w, h, s)

# name of the picture: (woman or man, seed)
CARDS = {'1_c1': ('m', 11), '2_c1': ('f', 12), '3_c1': ('m', 13), '4_c1': ('m', 14), '5_c1': ('m', 15), '5_c2': ('f', 16), '5_c3': ('m', 17), '6_c1': ('f', 68), '6_c2': ('m', 19), '6_c3': ('m', 20), '7_c1': ('f', 21), '7_c2': ('m', 22), '7_c3': ('f', 23),
         '8_c1': ('m', 24), '8_c2': ('f', 25), '8_c3': ('m', 26), '9_c1': ('m', 27), '9_c2': ('f', 28), '9_c3': ('m', 29), '10_c1': ('f', 30), '10_c2': ('m', 31), '10_c3': ('m', 32), '11_c1': ('f', 33), '11_c2': ('m', 34), '11_c3': ('f', 35)}
PEOPLE = {1: ('f', 41, 2731, 4096), 2: ('f', 42, 2518, 3777), 3: ('f', 43, 2518, 3777), 4: ('m', 44, 2518, 3777), 5: ('m', 45, 2667, 4000), 6: ('f', 46, 2667, 4000), 7: ('m', 47, 2667, 4000), 9: ('m', 49, 2667, 4000), 10: ('m', 50, 3200, 3601), 11: ('m', 51, 3200, 3957)}
if __name__ == '__main__':
    with ThreadPoolExecutor(4) as ex:
        jobs = [ex.submit(card, k, *v) for k, v in CARDS.items()] + [ex.submit(cutout, f'{n}_person', *v) for n, v in PEOPLE.items()] + [ex.submit(group, '12_c1', 2000, 1500, 1, 7), ex.submit(group, '12_person', 4020, 4000, 0, 8)]
        [j.result() for j in jobs]
    print(len(jobs), 'pictures')
