"""Make 4:3 cover clips (1600x1200) for Contra.

The site video sits in a rounded card with a soft shadow on a grey canvas,
so Contra's 4:3 cover crop never cuts off part of the site.

Usage: python3 tools/cover.py videos name1 name2 ...
Source: videos/<name>.mp4, or a URL listed for <name> in tools/covers.txt
("name url" per line). Black bars from screen recordings are trimmed.
Writes videos/<name>-cover.mp4 for each name that does not have one yet.
"""
import os
import re
import subprocess
import sys
import urllib.request

from PIL import Image, ImageDraw, ImageFilter

W, H = 1600, 1200
BOX_W, BOX_H = 1376, 1000
R = 28
MAX_SECONDS = 15


def probe(path, entries):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0',
                                   '-show_entries', entries, '-of', 'csv=p=0', path]).decode()
    return [v for v in re.split(r'[,\n]', out.strip()) if v]


def crop_box(path):
    """Find black bars with cropdetect; returns w:h:x:y or None."""
    res = subprocess.run(['ffmpeg', '-v', 'info', '-ss', '1', '-i', path, '-t', '6',
                          '-vf', 'cropdetect=limit=24:round=2:reset=0', '-f', 'null', '-'],
                         capture_output=True, text=True)
    found = re.findall(r'crop=(\d+:\d+:\d+:\d+)', res.stderr)
    return found[-1] if found else None


def card(tmp, cw, ch):
    bg = Image.new('RGB', (W, H), (0xE7, 0xE5, 0xE0))
    x, y = (W - cw) // 2, (H - ch) // 2
    sh = Image.new('L', (W, H), 0)
    ImageDraw.Draw(sh).rounded_rectangle((x, y + 18, x + cw, y + ch + 18), R, fill=90)
    bg.paste((150, 145, 138), (0, 0), sh.filter(ImageFilter.GaussianBlur(28)))
    bg.save(os.path.join(tmp, 'cover-bg.png'))
    m = Image.new('L', (cw, ch), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, cw - 1, ch - 1), R, fill=255)
    m.save(os.path.join(tmp, 'cover-mask.png'))
    return x, y


def sources():
    path = os.path.join(os.path.dirname(__file__), 'covers.txt')
    out = {}
    if os.path.exists(path):
        for line in open(path):
            parts = line.split()
            if len(parts) == 2 and not line.startswith('#'):
                out[parts[0]] = parts[1]
    return out


def main():
    folder, names = sys.argv[1], sys.argv[2:]
    urls = sources()
    tmp = '/tmp'
    for n in names:
        dst = os.path.join(folder, n + '-cover.mp4')
        if os.path.exists(dst):
            continue
        src = os.path.join(folder, n + '.mp4')
        if not os.path.exists(src):
            if n not in urls:
                print('no source for', n)
                continue
            src = os.path.join(tmp, n + '-src.mp4')
            req = urllib.request.Request(urls[n], headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=300) as r, open(src, 'wb') as f:
                f.write(r.read())
        vw, vh = [int(v) for v in probe(src, 'stream=width,height')[:2]]
        crop = crop_box(src)
        pre = ''
        if crop:
            cw0, ch0, cx0, cy0 = [int(v) for v in crop.split(':')]
            if cw0 >= vw * 0.5 and ch0 >= vh * 0.5 and (cw0, ch0) != (vw, vh):
                pre = f'crop={crop},'
                vw, vh = cw0, ch0
        scale = min(BOX_W / vw, BOX_H / vh)
        cw, ch = int(vw * scale) // 2 * 2, int(vh * scale) // 2 * 2
        x, y = card(tmp, cw, ch)
        d = min(float(probe(src, 'format=duration')[0]), MAX_SECONDS)
        part = dst[:-4] + '.part.mp4'
        fc = ('[2:v]format=gray,loop=-1:1[m];[1:v]loop=-1:1[b];'
              f'[0:v]{pre}scale={cw}:{ch},format=rgba[v];[v][m]alphamerge[c];'
              f'[b][c]overlay={x}:{y},format=yuv420p,trim=duration={d}')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src,
                        '-i', os.path.join(tmp, 'cover-bg.png'), '-i', os.path.join(tmp, 'cover-mask.png'),
                        '-filter_complex', fc, '-r', '30', '-c:v', 'libx264', '-crf', '22',
                        '-preset', 'veryfast', '-movflags', '+faststart', '-an', '-t', str(d), part],
                       check=True)
        os.replace(part, dst)
        print('made', dst, crop or '')


if __name__ == '__main__':
    main()
