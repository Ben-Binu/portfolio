"""Make portfolio screenshots of every site folder (any folder with an index.html).
Usage: python tools/shots.py <base_url> <out_dir>
"""
import sys, os, asyncio
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw

BASE, OUT = sys.argv[1].rstrip('/'), sys.argv[2]
SKIP = {'assets', 'tools', 'shots', '_site'}
PAGES = sorted(d for d in os.listdir('.') if d not in SKIP and not d.startswith('.') and os.path.isfile(os.path.join(d, 'index.html')))
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
os.makedirs(OUT, exist_ok=True)


async def grab(b, url, path, w, h, scale=1, full=False):
    pg = await b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=scale)
    await pg.goto(url, wait_until='networkidle')
    await pg.wait_for_timeout(4800)
    await pg.screenshot(path=path, full_page=full, timeout=120000)
    await pg.close()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=ARGS)
        for n in PAGES:
            try:
                await grab(b, f'{BASE}/{n}/?shot', f'/tmp/{n}-cover.png', 1600, 1200)
                await grab(b, f'{BASE}/{n}/?shot', f'/tmp/{n}-full.png', 1600, 1200, full=True)
                await grab(b, f'{BASE}/{n}/?shot', f'/tmp/{n}-mobile.png', 390, 844, scale=2)
            except Exception as e:  # one slow page should never stop the whole deploy
                print('shot FAILED', n, repr(e)[:200])
                continue

            c = Image.open(f'/tmp/{n}-cover.png').convert('RGB')
            c.resize((1440, 1080), Image.LANCZOS).save(f'{OUT}/{n}-1-cover.jpg', quality=82, optimize=True)
            f = Image.open(f'/tmp/{n}-full.png').convert('RGB')
            w, h = f.size
            rest = f.crop((0, 1100, w, h))
            rest = rest.resize((1200, int(rest.size[1] * 1200 / w)), Image.LANCZOS)
            rest.save(f'{OUT}/{n}-2-page.jpg', quality=76, optimize=True)
            mob = Image.open(f'/tmp/{n}-mobile.png').convert('RGB')
            mm = mob.resize((int(390 * 1.15), int(844 * 1.15)), Image.LANCZOS)
            bg = Image.new('RGB', (1440, 1080), c.getpixel((20, 300)))
            x, y = (1440 - mm.size[0]) // 2, (1080 - mm.size[1]) // 2
            ImageDraw.Draw(bg).rounded_rectangle((x - 14, y - 14, x + mm.size[0] + 14, y + mm.size[1] + 14), radius=48, fill=(10, 20, 18))
            mask = Image.new('L', mm.size, 0)
            ImageDraw.Draw(mask).rounded_rectangle((0, 0) + mm.size, radius=36, fill=255)
            bg.paste(mm, (x, y), mask)
            bg.save(f'{OUT}/{n}-3-mobile.jpg', quality=82, optimize=True)
            print('shot', n)
        await b.close()

asyncio.run(main())
