"""Record smooth scroll-through videos of each site, frame by frame.
Time is controlled with Playwright's fake clock, so every frame is perfectly
spaced even when the machine renders slowly (e.g. WebGL in software).
Usage: python tools/video.py <base_url> <out_dir> [page1,page2]
"""
import sys, os, asyncio, shutil, subprocess, math
from playwright.async_api import async_playwright

BASE, OUT = sys.argv[1].rstrip('/'), sys.argv[2]
SKIP = {'assets', 'tools', 'shots', 'videos', '_site', 'node_modules'}
ONLY = [a for a in sys.argv[3:] if not a.startswith('--')]
PAGES = ONLY[0].split(',') if ONLY else sorted(
    d for d in os.listdir('.') if d not in SKIP and not d.startswith('.') and os.path.isfile(os.path.join(d, 'index.html')))
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
FPS, W, H = 24, 1280, 800
MAX_SECONDS = 22
# elements to click when they scroll into view (shows off the interactive parts)
DEMOS = {
    'kepler': ['[data-v="flyby"]', '[data-v="base"]', '[data-v="suite"]', '.step button[data-d="1"]', '#hold'],
    'brightside': ['.day[data-d="3"]', '.slot:not(:disabled) >> nth=2', '.go'],
    'tidewater': ['.toggle.off'],
}
os.makedirs(OUT, exist_ok=True)


def step(i):
    return round((i + 1) * 1000 / FPS) - round(i * 1000 / FPS)


async def record(b, name):
    ctx = await b.new_context(viewport={'width': W, 'height': H})
    pg = await ctx.new_page()
    await pg.clock.install()
    await pg.goto(f'{BASE}/{name}/', wait_until='load')
    await pg.wait_for_timeout(1500)  # real time: let fonts and scripts settle
    frames = f'/tmp/frames-{name}'
    shutil.rmtree(frames, ignore_errors=True)
    os.makedirs(frames)
    n = 0
    demo = list(DEMOS.get(name, []))
    pause = 0
    hold = int(FPS * 3.2)  # watch the intro first
    mx, my = W * 0.62, H * 0.45
    await pg.mouse.move(mx, my)
    while n < FPS * MAX_SECONDS:
        await pg.clock.run_for(step(n))
        await pg.screenshot(path=f'{frames}/{n:05d}.jpg', type='jpeg', quality=88)
        n += 1
        t = n / FPS
        await pg.mouse.move(mx + 90 * math.sin(t * 0.9), my + 40 * math.cos(t * 0.7))
        if hold > 0:
            hold -= 1
            continue
        if pause > 0:
            pause -= 1
            continue
        if demo:
            el = pg.locator(demo[0]).first
            try:
                box = await el.bounding_box()
            except Exception:
                box = None
            if box and H * 0.2 < box['y'] < H * 0.75:
                try:
                    await el.click(timeout=1000, no_wait_after=True)
                except Exception:
                    pass
                demo.pop(0)
                pause = int(FPS * 0.8)
                continue
        at_end = await pg.evaluate('innerHeight + scrollY >= document.documentElement.scrollHeight - 4')
        if at_end and n > FPS * 8:
            for _ in range(int(FPS * 1.5)):
                await pg.clock.run_for(step(n))
                await pg.screenshot(path=f'{frames}/{n:05d}.jpg', type='jpeg', quality=88)
                n += 1
            break
        await pg.mouse.wheel(0, 34)
    await ctx.close()
    out = f'{OUT}/{name}.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', f'{frames}/%05d.jpg',
                    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p',
                    '-vf', 'scale=1120:-2', '-movflags', '+faststart', out], check=True)
    print('video', name, n, 'frames', os.path.getsize(out) // 1024, 'KB')


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=ARGS)
        for name in PAGES:
            await record(b, name)
        await b.close()

asyncio.run(main())
