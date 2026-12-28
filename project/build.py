"""python3 build.py
project/live.html   draws the slides in real time; render.mjs turns it into clips
presentation.html   the show itself: plays clips/ (2560x1440, 60 fps) or light/ (1920x1080, 30 fps)"""
import base64, json, pathlib
R = pathlib.Path(__file__).parent; A = R / 'assets'
noms = json.loads((A / 'data.js').read_text()[len('window.DATA='):-1])['noms']
files = ['noise.png'] + [f'n{n["n"]}.webp' for n in noms] + [f'{c["img"]}.jpg' for n in noms for c in n['cards']]
mime = {'png': 'image/png', 'webp': 'image/webp', 'jpg': 'image/jpeg'}
img = ','.join(f'{f.split(".")[0]}:"data:{mime[f.split(".")[1]]};base64,{base64.b64encode((A / f).read_bytes()).decode()}"' for f in files)
html = f'''<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Битый пиксель 26</title>
<style>
html,body{{margin:0;height:100%;background:#fff;overflow:hidden;cursor:none}}
#stage{{position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;display:block}}
</style>
</head>
<body>
<canvas id="stage" width="1920" height="1080"></canvas>
<script>window.ASSETS={{{img}}};</script>
<script>{(A / 'data.js').read_text()}</script>
<script>{(A / 'scene.js').read_text()}</script>
<script>{(R / 'player.js').read_text()}</script>
</body>
</html>
'''
(R / 'live.html').write_text(html)
steps = [('opening', 1)] + [(k, n['n']) for n in noms for k in (('title', 'nominees', 'winner') if len(n['cards']) > 1 else ('title', 'winner'))] + [('rest', 13), ('closing', 0)]
show = f'''<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Битый пиксель 26</title>
<style>
html,body{{margin:0;height:100%;background:#fff;overflow:hidden;cursor:none}}
video{{position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;display:block;z-index:0}}
</style>
</head>
<body>
<script>window.STEPS={json.dumps([{'kind': k, 'n': n} for k, n in steps])};</script>
<script>{(R / 'clips.js').read_text()}</script>
</body>
</html>
'''
(R.parent / 'presentation.html').write_text(show); print(len(steps), 'slides')
