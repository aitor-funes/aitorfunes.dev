"""
Share images (Open Graph, 1200x630) for every page and language.

    pip install playwright && python -m playwright install chromium
    python scripts/make_og.py          # from the project root

Reads each case study's frontmatter from src/content/proyectos/{es,en}/*.mdx and writes
public/og/<lang>-home.png and public/og/<lang>-<slug>.png. Run it again after adding or
renaming a project. Uses the brand emblem, fonts and dark tokens; the chip is the only accent.
"""
import asyncio
import html
import pathlib
import re

from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'og'
FONTS = {
    'inter': ROOT / 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
    'mono': ROOT / 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2',
}
EMBLEM = ROOT / 'public/emblem/af-01.svg'
AF = 'M108.02,137.25 L93.87,137.25 L88.51,119.82 L62.19,119.82 L56.84,137.25 L41.00,137.25 L58.91,82.24 L78.40,62.75 L85.45,62.75 L108.02,132.08 L108.02,62.75 L145.28,62.75 L159.00,76.58 L122.92,76.58 L122.92,92.65 L154.47,92.65 L154.47,106.48 L122.92,106.48 L122.92,137.25 L109.71,137.25Z M75.15,77.07 L66.24,106.38 L84.37,106.38 L75.46,77.07Z'

HOME = {
    'es': {'kicker': 'Aitor Funes · desarrollo a medida', 'title': 'Webs, apps y sistemas a medida', 'text': 'El portfolio de Aitor Funes: proyectos reales para negocios de mi zona y proyectos propios.'},
    'en': {'kicker': 'Aitor Funes · custom development', 'title': 'Websites, apps and systems, made to measure', 'text': "Aitor Funes's portfolio: real projects for local businesses and my own projects."},
}
STATUS = {'es': {'en producción': 'en uso'}, 'en': {'en producción': 'in use', 'en desarrollo': 'in development', 'publicado': 'published'}}


def frontmatter(path: pathlib.Path) -> dict:
    fm = path.read_text(encoding='utf-8').split('---')[1]
    data = {}
    for line in fm.splitlines():
        m = re.match(r'^(\w+):\s*(.*)$', line)
        if m:
            data[m.group(1)] = m.group(2).strip().strip('"')
    return data


def page(kicker: str, title: str, text: str, code: str | None, domain: str, image: pathlib.Path | None = None) -> str:
    e = html.escape
    ghost = f'<div class="ghost">{e(code)}</div>' if code else ''
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face {{ font-family: I; src: url('{FONTS['inter'].as_uri()}') format('woff2'); font-weight: 100 900; }}
@font-face {{ font-family: M; src: url('{FONTS['mono'].as_uri()}') format('woff2'); font-weight: 500; }}
* {{ box-sizing: border-box; margin: 0; }}
body {{ width: 1200px; height: 630px; background: #0a0a0b; color: #f2f2f0; font-family: I; position: relative; overflow: hidden; }}
.grid {{ position: absolute; inset: -40%; background-image: linear-gradient(rgb(74 74 80 / .28) 1px, transparent 1px), linear-gradient(90deg, rgb(74 74 80 / .28) 1px, transparent 1px);
  background-size: 64px 64px; transform: perspective(900px) rotateX(58deg) translateY(18%); mask-image: radial-gradient(ellipse 55% 50% at 60% 45%, #000 15%, transparent 75%); }}
.ghost {{ position: absolute; left: 56px; top: 18px; font: 500 190px/1 M; color: transparent; -webkit-text-stroke: 1.5px #2a2a2e; letter-spacing: -.02em; }}
.frame {{ position: absolute; inset: 28px; border: 1px solid #2a2a2e;
  clip-path: polygon(18px 0, 100% 0, 100% calc(100% - 18px), calc(100% - 18px) 100%, 0 100%, 0 18px); }}
.text {{ position: absolute; left: 72px; bottom: 120px; width: 700px; display: flex; flex-direction: column; gap: 18px; }}
.kicker {{ font: 500 20px M; color: #a8a8ad; letter-spacing: .04em; }}
h1 {{ font-size: 64px; font-weight: 500; letter-spacing: -.035em; line-height: 1.02; }}
p {{ font-size: 26px; line-height: 1.4; color: #a8a8ad; }}
.cover {{ position: absolute; right: 40px; top: 50%; transform: translateY(-50%); width: 470px; height: 420px; object-fit: contain; filter: drop-shadow(0 24px 30px rgb(0 0 0 / .5)); }}
.cover ~ .text {{ width: 610px; }}
.emblem {{ position: absolute; right: 64px; top: 50%; transform: translateY(-52%); height: 440px; }}
.foot {{ position: absolute; left: 72px; right: 72px; bottom: 56px; display: flex; justify-content: space-between; align-items: center; font: 500 20px M; color: #a8a8ad; }}
.foot svg {{ height: 22px; fill: #f2f2f0; }}
.brand {{ display: flex; align-items: center; gap: 14px; color: #f2f2f0; }}
</style></head><body>
<div class="grid"></div>{ghost}<div class="frame"></div>
<img class="{'cover' if image else 'emblem'}" src="{(image or EMBLEM).as_uri()}">
<div class="text"><span class="kicker">{e(kicker)}</span><h1>{e(title)}</h1><p>{e(text)}</p></div>
<div class="foot"><span class="brand"><svg viewBox="38 60 124 80"><path fill-rule="evenodd" d="{AF}"/></svg>Aitor Funes</span><span>{e(domain)}</span></div>
</body></html>"""


async def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = []
    for lang in ('es', 'en'):
        h = HOME[lang]
        jobs.append((f'{lang}-home', page(h['kicker'], h['title'], h['text'], None, 'aitorfunes.dev' + ('/en' if lang == 'en' else ''))))
        for f in sorted((ROOT / 'src/content/proyectos' / lang).glob('*.mdx')):
            d = frontmatter(f)
            if d.get('placeholder') == 'true' or d.get('hidden') == 'true':
                continue
            status = STATUS[lang].get(d.get('status', ''), d.get('status', ''))
            kicker = ' · '.join(x for x in (d.get('code'), d.get('client'), status) if x)
            cover = (f.parent / d['cover']).resolve() if d.get('cover') else None
            jobs.append((f'{lang}-{f.stem}', page(kicker, d['title'], d.get('summary', ''), d.get('code'), 'aitorfunes.dev', cover)))
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1200, 'height': 630})
        for name, doc in jobs:
            tmp = OUT / f'.{name}.html'
            tmp.write_text(doc, encoding='utf-8')
            await pg.goto(tmp.as_uri())
            await pg.wait_for_timeout(300)
            await pg.screenshot(path=str(OUT / f'{name}.png'))
            tmp.unlink()
            print('og', name)
        await b.close()


asyncio.run(main())
