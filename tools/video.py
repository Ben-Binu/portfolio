"""Record smooth scroll-through videos of each site, frame by frame.
Time is controlled with Playwright's fake clock, so every frame is perfectly
spaced even when the machine renders slowly (e.g. WebGL in software).
Usage: python tools/video.py <base_url> <out_dir> [page1,page2] [--local]
"""
import sys, os, asyncio, shutil, subprocess
from playwright.async_api import async_playwright

BASE, OUT = sys.argv[1].rstrip('/'), sys.argv[2]
LOCAL = '--local' in sys.argv
SKIP = {'assets', 'tools', 'shots', '_site', 'node_modules'}
ONLY = [a for a in sys.argv[3:] if not a.startswith('--')]
PAGES = ONLY[0].split(',') if ONLY else sorted(
    d for d in os.listdir('.') if d not in SKIP and not d.startswith('.') and os.path.isfile(os.path.join(d, 'index.html')))
PAGES.sort(key=lambda n: n == 'kepler')  # WebGL is slowest: record it last
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
FPS, W, H = 24, 1280, 800
MAX_SECONDS = 30
# elements to click when they scroll into view (shows off the interactive parts)
DEMOS = {
    'kepler': ['[data-v="flyby"]', '[data-v="base"]', '[data-v="suite"]', '.step button[data-d="1"]', '#hold'],
    'brightside': ['.day[data-d="3"]', '.slot:not(:disabled) >> nth=2', '.go'],
    'tidewater': ['.toggle.off'],
    # (selector, seconds to watch afterwards)
    'hollis': [('[data-i="refund"]', 6.5), ('#lim', 1.6), ('#swPause', 1.2)],
    'nook': [('#demoJoin', 4.5), ('#friend', 2.6), ('#friend', 2.6), ('#inviteBtn', 2.0)],
    'ferry': [('.preset[data-n="40"]', 2.4), ('.preset[data-n="2600"]', 2.6), ('.preset[data-n="12000"]', 2.6), ('#yr', 2.2)],
    'sundial': [('#best', 3.0), ('.chip[data-city="Tokyo"]', 1.6), ('#best', 3.0)],
    'halden': [('[data-c="clay"]', 1.6), ('[data-m="nylon"]', 1.4), ('[data-c="ink"]', 1.6), ('[data-s="24"]', 1.6), ('#add', 2.6)],
    'brisk': [('[data-r="7"]', 2.2), ('[data-r="365"]', 2.4), ('#compare', 1.6), ('#compare', 1.6), ('[data-r="30"]', 2.2)],
    'lull': [],
    'kestrel': [('#fin-porcelain', 1.8), ('#fin-cobalt', 1.8), ('[data-gb="256"]', 1.2), ('#reserveBtn', 2.4)],
    'ember': [('#picks [data-add="verde"]', 1.1), ('#picks [data-add="habanero"]', 1.1), ('#picks [data-add="ghost"]', 1.3), ('#s3', 2.0), ('#fMonth', 1.6), ('#add', 3.0)],
    'cobble': [('#mBefore', 1.8), ('#mAfter', 1.8), ('#mSplit', 1.6), ('[data-chg="prices"]', 2.4), ('[data-svc="full"]', 1.2), ('#req', 2.0), ('[data-chg="phone"]', 2.8)],
    'nightjar': [('#next', 2.2), ('#next', 2.2), ('.row[data-st="0"]', 2.4), ('.row[data-st="4"]', 2.6), ('#pick button[data-k="1"]', 1.6), ('#dl', 2.2)],
    'noda': [('[data-b="tonkotsu"]', 1.6), ('[data-t-btn="nori"]', 1.6), ('[data-t-btn="corn"]', 1.6), ('[data-t-btn="menma"]', 1.6), ('#orderBtn', 2.4)],
    'fold': [('.ex[data-i="2"]', 4.5), ('.ex[data-i="1"]', 4.0), ('.tab[data-style="product"]', 1.5), ('.tab[data-style="loud"]', 1.5)],
}
HOLDS = {'kestrel': 2.5, 'ember': 2.5, 'cobble': 2.5, 'nightjar': 3.0, 'noda': 2.5, 'lull': 6.0, 'brisk': 3.0, 'halden': 2.0, 'sundial': 2.5, 'ferry': 2.5, 'loop': 9.0, 'hollis': 6.5, 'fold': 3.5, 'nook': 3.0}  # seconds to watch the hero before scrolling
TOPZ = {'brisk'}  # pages whose demo controls sit at the very top
ZONE = {'kestrel': 0.97, 'ember': 0.97, 'cobble': 0.97, 'nightjar': 0.97, 'noda': 0.97, 'brisk': 0.97, 'halden': 0.97, 'sundial': 0.97, 'ferry': 0.97, 'fold': 0.97, 'nook': 0.97}  # click as soon as the element is this far down the screen
# timed pages (the showreel): fixed size, frame rate and length, no scrolling
REELS = {'reel': {'size': (1920, 1080), 'fps': 30, 'crf': 20}}
os.makedirs(OUT, exist_ok=True)


async def record_reel(b, name, conf):
    w, h = conf['size']
    fps = conf['fps']
    ctx = await b.new_context(viewport={'width': w, 'height': h})
    pg = await ctx.new_page()
    if LOCAL:
        g = {'__name__': 'x', '__file__': os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots.py')}
        sys_argv = sys.argv
        sys.argv = ['x', BASE, '/tmp', '--local']
        exec(open(g['__file__']).read().split('async def main')[0], g)
        sys.argv = sys_argv
        await g['local_routes'](pg)
    await pg.clock.install()
    await pg.goto(f'{BASE}/{name}/?video', wait_until='load')
    for _ in range(240):  # real time: wait for fonts and every screenshot
        if await pg.evaluate('window.REEL_READY === true'):
            break
        await asyncio.sleep(0.25)
    else:
        raise RuntimeError('reel never became ready')
    await pg.clock.pause_at((await pg.evaluate('Date.now()') + 50) / 1000)  # time moves only when we step it
    length = await pg.evaluate('window.REEL_LENGTH')
    frames = f'/tmp/frames-{name}'
    shutil.rmtree(frames, ignore_errors=True)
    os.makedirs(frames)
    total = int(length * fps) + 1
    for n in range(total):
        await pg.clock.run_for(round((n + 1) * 1000 / fps) - round(n * 1000 / fps))
        await pg.evaluate('window.REEL_SYNC ? window.REEL_SYNC() : null')  # step embedded clips to this frame
        await pg.screenshot(path=f'{frames}/{n:05d}.jpg', type='jpeg', quality=92, timeout=180000)
    await ctx.close()
    out = f'{OUT}/{name}.mp4'
    tmp = f'{OUT}/{name}.part.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(fps), '-i', f'{frames}/%05d.jpg',
                    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', str(conf['crf']), '-pix_fmt', 'yuv420p',
                    '-movflags', '+faststart', tmp], check=True)
    os.replace(tmp, out)
    print('video', name, total, 'frames', os.path.getsize(out) // 1024, 'KB')


async def record(b, name):
    if name in REELS:
        return await record_reel(b, name, REELS[name])
    ctx = await b.new_context(viewport={'width': W, 'height': H})
    pg = await ctx.new_page()
    if LOCAL:
        g = {'__name__': 'x', '__file__': os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots.py')}
        sys_argv = sys.argv
        sys.argv = ['x', BASE, '/tmp', '--local']
        exec(open(g['__file__']).read().split('async def main')[0], g)
        sys.argv = sys_argv
        await g['local_routes'](pg)
    await pg.clock.install()
    await pg.goto(f'{BASE}/{name}/?video', wait_until='load')
    await pg.wait_for_timeout(1500)  # real time: let fonts and scripts settle
    await pg.clock.pause_at((await pg.evaluate('Date.now()') + 50) / 1000)  # time moves only when we step it
    frames = f'/tmp/frames-{name}'
    shutil.rmtree(frames, ignore_errors=True)
    os.makedirs(frames)
    def step(i):
        return round((i + 1) * 1000 / FPS) - round(i * 1000 / FPS)
    n = 0
    demo = list(DEMOS.get(name, []))
    pause = 0
    hold = int(FPS * HOLDS.get(name, 3.2))  # watch the intro first
    mx, my = W * 0.62, H * 0.45
    await pg.mouse.move(mx, my)
    while n < FPS * MAX_SECONDS:
        await pg.clock.run_for(step(n))
        await pg.screenshot(path=f'{frames}/{n:05d}.jpg', type='jpeg', quality=88, timeout=180000)
        n += 1
        t = n / FPS
        # gentle mouse drift for parallax and tilt effects
        await pg.mouse.move(mx + 90 * __import__('math').sin(t * 0.9), my + 40 * __import__('math').cos(t * 0.7))
        if hold > 0:
            hold -= 1
            continue
        if pause > 0:
            pause -= 1
            continue
        if demo:
            sel, wait = demo[0] if isinstance(demo[0], tuple) else (demo[0], 0.8)
            el = pg.locator(sel).first
            try:
                box = await el.bounding_box()
            except Exception:
                box = None
            if box and H * (0.0 if name in TOPZ else 0.2) <= box['y'] < H * ZONE.get(name, 0.75):
                try:
                    await el.click(timeout=1000, no_wait_after=True)
                except Exception:
                    pass
                demo.pop(0)
                pause = int(FPS * wait)
                continue
        at_end = await pg.evaluate('innerHeight + scrollY >= document.documentElement.scrollHeight - 4')
        if at_end:
            hold = int(FPS * 1.5)
            if n > FPS * 8:
                for _ in range(hold):
                    await pg.clock.run_for(step(n))
                    await pg.screenshot(path=f'{frames}/{n:05d}.jpg', type='jpeg', quality=88, timeout=180000)
                    n += 1
                break
        await pg.mouse.wheel(0, 34)
    await ctx.close()
    out = f'{OUT}/{name}.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', f'{frames}/%05d.jpg',
                    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p',
                    '-vf', 'scale=1120:-2', '-movflags', '+faststart', out], check=True)
    print('video', name, n, 'frames', os.path.getsize(out) // 1024, 'KB')


async def record_clip(b, name, variant=''):
    """Square 1200x1200 social clip of the page's best moment, if the page offers one (?clip, window.CLIP)."""
    ctx = await b.new_context(viewport={'width': 600, 'height': 600}, device_scale_factor=2)
    pg = await ctx.new_page()
    if LOCAL:
        g = {'__name__': 'x', '__file__': os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots.py')}
        sys_argv = sys.argv
        sys.argv = ['x', BASE, '/tmp', '--local']
        exec(open(g['__file__']).read().split('async def main')[0], g)
        sys.argv = sys_argv
        await g['local_routes'](pg)
    await pg.clock.install()
    await pg.goto(f'{BASE}/{name}/?clip' + (f'&v={variant}' if variant else ''), wait_until='load')
    for _ in range(60):
        if await pg.evaluate('window.CLIP_READY === true'):
            break
        await asyncio.sleep(0.25)
    else:
        await ctx.close()
        return
    await pg.wait_for_timeout(600)
    await pg.clock.pause_at((await pg.evaluate('Date.now()') + 50) / 1000)
    length = await pg.evaluate('window.CLIP_LENGTH || 6')
    await pg.evaluate('window.CLIP()')
    fps = 30
    tag = name + '-square' + (f'-{variant}' if variant else '')
    variants = [] if variant else await pg.evaluate('window.CLIP_VARIANTS || []')
    frames = f'/tmp/clip-{tag}'
    shutil.rmtree(frames, ignore_errors=True)
    os.makedirs(frames)
    total = int(length * fps)
    for n in range(total):
        await pg.clock.run_for(round((n + 1) * 1000 / fps) - round(n * 1000 / fps))
        await pg.evaluate('window.REEL_SYNC ? window.REEL_SYNC() : null')  # step embedded clips to this frame
        await pg.screenshot(path=f'{frames}/{n:05d}.jpg', type='jpeg', quality=92, timeout=180000)
    await ctx.close()
    out = f'{OUT}/{tag}.mp4'
    tmp = f'{OUT}/{tag}.part.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(fps), '-i', f'{frames}/%05d.jpg',
                    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p',
                    '-movflags', '+faststart', tmp], check=True)
    os.replace(tmp, out)
    shutil.copy(f'{frames}/{total - 1:05d}.jpg', f'{OUT}/{tag}.jpg')
    print('clip', tag, total, 'frames', os.path.getsize(out) // 1024, 'KB')
    for v in variants:
        await record_clip(b, name, v)


async def main():
    async with async_playwright() as p:
        kw = {'args': ARGS}
        if os.environ.get('CHROME_PATH'):
            kw['executable_path'] = os.environ['CHROME_PATH']
        b = await p.chromium.launch(**kw)
        for name in PAGES:
            try:
                await record(b, name)
                await record_clip(b, name)
            except Exception as e:  # one slow page must not cost the others their video
                print('video FAILED', name, repr(e)[:300])
        await b.close()

asyncio.run(main())
