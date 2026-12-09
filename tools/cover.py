"""Make 4:3 cover clips (1600x1200) for Contra from 16:10 site videos.

The site video sits in a rounded card on a soft grey canvas, so the 4:3
cover crop never cuts off the headline.

Usage: python3 tools/cover.py videos name1 name2 ...
Writes videos/<name>-cover.mp4 for each name that does not have one yet.
"""
import os
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFilter

W, H = 1600, 1200
CW, CH = 1376, 860
R = 28


def assets(tmp):
    bg = Image.new('RGB', (W, H), (0xE7, 0xE5, 0xE0))
    x, y = (W - CW) // 2, (H - CH) // 2
    sh = Image.new('L', (W, H), 0)
    ImageDraw.Draw(sh).rounded_rectangle((x, y + 18, x + CW, y + CH + 18), R, fill=90)
    bg.paste((150, 145, 138), (0, 0), sh.filter(ImageFilter.GaussianBlur(28)))
    bg.save(os.path.join(tmp, 'cover-bg.png'))
    m = Image.new('L', (CW, CH), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, CW - 1, CH - 1), R, fill=255)
    m.save(os.path.join(tmp, 'cover-mask.png'))
    return x, y


def duration(path):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                                   '-of', 'csv=p=0', path])
    return float(out.strip())


def main():
    folder, names = sys.argv[1], sys.argv[2:]
    tmp = '/tmp'
    x, y = assets(tmp)
    for n in names:
        src = os.path.join(folder, n + '.mp4')
        dst = os.path.join(folder, n + '-cover.mp4')
        if not os.path.exists(src) or os.path.exists(dst):
            continue
        d = duration(src)
        part = dst[:-4] + '.part.mp4'
        fc = ('[2:v]format=gray,loop=-1:1[m];[1:v]loop=-1:1[b];'
              f'[0:v]scale={CW}:{CH},format=rgba[v];[v][m]alphamerge[c];'
              f'[b][c]overlay={x}:{y},format=yuv420p,trim=duration={d}')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src,
                        '-i', os.path.join(tmp, 'cover-bg.png'), '-i', os.path.join(tmp, 'cover-mask.png'),
                        '-filter_complex', fc, '-r', '30', '-c:v', 'libx264', '-crf', '22',
                        '-preset', 'veryfast', '-movflags', '+faststart', '-an', '-t', str(d), part],
                       check=True)
        os.replace(part, dst)
        print('made', dst)


if __name__ == '__main__':
    main()
