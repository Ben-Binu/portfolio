"""Record smooth, professional scroll-through videos of live sites by URL.

Time is controlled frame by frame (Playwright clock), so page animations
and the scroll stay perfectly smooth whatever the machine speed.

Usage: python3 tools/ext.py OUTDIR name=url [name=url ...]
Writes OUTDIR/ext-<name>.mp4 (1440x900, 30 fps) and OUTDIR/ext-<name>.txt
(the page title and final URL, so we can see which site is which).
"""
import asyncio
import math
import os
import shutil
import subprocess
import sys

from playwright.async_api import async_playwright

W, H, FPS = 1440, 900, 30
HOLD_START = 1.6      # seconds on the hero before moving
STOP = 1.0            # pause at each screen
MOVE = 1.15           # seconds to travel one screen
MAX_STOPS = 7         # keep videos around 18-22 s
HOLD_END = 1.2


def ease(t):
    return 0.5 - 0.5 * math.cos(math.pi * t)


async def record(b, out, name, url):
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1)
    pg = await ctx.new_page()
    await pg.clock.install()
    try:
        await pg.goto(url, wait_until='load', timeout=60000)
    except Exception as e:  # noqa: BLE001
        print('skip', name, e)
        await ctx.close()
        return
    await asyncio.sleep(3)  # real time for fonts, images and intro scripts
    title = await pg.title()
    with open(f'{out}/ext-{name}.txt', 'w') as f:
        f.write(f'{title}\n{pg.url}\n')
    await pg.evaluate("document.documentElement.style.scrollBehavior='auto';document.body&&(document.body.style.scrollBehavior='auto')")
    await pg.clock.pause_at((await pg.evaluate('Date.now()') + 50) / 1000)
    page_h = await pg.evaluate('Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)')
    maxy = max(0, page_h - H)
    step = H * 0.82
    stops = [0]
    while stops[-1] < maxy and len(stops) < MAX_STOPS + 1:
        stops.append(min(maxy, stops[-1] + step))
    if maxy > stops[-1]:
        stops[-1] = maxy  # always reach the footer
    # timeline: list of (duration, from_y, to_y)
    plan = [(HOLD_START, 0, 0)]
    for a, z in zip(stops, stops[1:]):
        plan.append((MOVE * min(1.6, max(0.7, (z - a) / step)), a, z))
        plan.append((STOP, z, z))
    plan[-1] = (HOLD_END, stops[-1], stops[-1])
    frames = f'/tmp/ext-{name}'
    shutil.rmtree(frames, ignore_errors=True)
    os.makedirs(frames)
    n = 0
    for dur, a, z in plan:
        count = max(1, round(dur * FPS))
        for i in range(count):
            y = a + (z - a) * ease((i + 1) / count)
            await pg.evaluate(f'window.scrollTo(0,{y:.1f}); window.dispatchEvent(new Event("scroll"))')
            await pg.clock.run_for(round((n + 1) * 1000 / FPS) - round(n * 1000 / FPS))
            await pg.screenshot(path=f'{frames}/{n:05d}.jpg', type='jpeg', quality=90, timeout=120000)
            n += 1
    await ctx.close()
    dst = f'{out}/ext-{name}.mp4'
    part = f'{out}/ext-{name}.part.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', f'{frames}/%05d.jpg',
                    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p',
                    '-movflags', '+faststart', part], check=True)
    os.replace(part, dst)
    shutil.rmtree(frames, ignore_errors=True)
    print('made', dst, n, 'frames', title)


async def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    jobs = [a.split('=', 1) for a in sys.argv[2:]]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, url in jobs:
            if os.path.exists(f'{out}/ext-{name}.mp4'):
                continue
            try:
                await record(b, out, name, url)
            except Exception as e:  # noqa: BLE001
                print('failed', name, e)
        await b.close()


if __name__ == '__main__':
    asyncio.run(main())
