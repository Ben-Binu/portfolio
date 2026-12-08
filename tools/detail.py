"""Detail shots: frame each square interaction clip as a rounded card on a calm 5:4 canvas.
The look follows the most-viewed Contra posts: one interaction, high resolution,
plain background, about 16 seconds (the clip plays twice).
Usage: python tools/detail.py <videos_dir> [name1,name2]
"""
import os, sys, subprocess
from PIL import Image, ImageDraw, ImageFilter

DIR = sys.argv[1]
ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 else None
W, H, CARD, R = 2000, 1600, 1200, 56
BG = (231, 229, 224)
X0, Y0 = (W - CARD) // 2, (H - CARD) // 2


def assets():
    bg, mask = '/tmp/detail-bg.png', '/tmp/detail-mask.png'
    if not os.path.exists(bg):
        m = Image.new('L', (CARD * 2, CARD * 2), 0)  # draw big, scale down: smooth corners
        ImageDraw.Draw(m).rounded_rectangle([0, 0, CARD * 2 - 1, CARD * 2 - 1], R * 2, fill=255)
        m = m.resize((CARD, CARD), Image.LANCZOS)
        m.save(mask)
        canvas = Image.new('RGB', (W, H), BG)
        sh = Image.new('L', (W, H), 0)
        sh.paste(m, (X0, Y0 + 36))
        sh = sh.filter(ImageFilter.GaussianBlur(46)).point(lambda v: int(v * 0.30))
        canvas.paste(Image.new('RGB', (W, H), (20, 18, 16)), (0, 0), sh)
        canvas.save(bg)
    return bg, mask


def make(name):
    src = os.path.join(DIR, f'{name}-square.mp4')
    out = os.path.join(DIR, f'{name}-detail.mp4')
    if not os.path.exists(src):
        return
    bg, mask = assets()
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src],
                               capture_output=True, text=True, check=True).stdout.strip()) * 2
    tmp = out.replace('.mp4', '.part.mp4')
    graph = (f"[1:v]scale={CARD}:{CARD},format=rgba[c];[2:v]format=gray[m];[c][m]alphamerge[card];"
             f"[0:v][card]overlay={X0}:{Y0},format=yuv420p")
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error',
                    '-loop', '1', '-framerate', '30', '-t', f'{dur:.3f}', '-i', bg,
                    '-stream_loop', '1', '-i', src,
                    '-loop', '1', '-framerate', '30', '-t', f'{dur:.3f}', '-i', mask,
                    '-filter_complex', graph, '-t', f'{dur:.3f}', '-r', '30',
                    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-movflags', '+faststart', tmp], check=True)
    os.replace(tmp, out)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', '2', '-i', out, '-frames:v', '1', '-q:v', '3',
                    out.replace('.mp4', '.jpg')], check=True)
    print('detail', name, f'{dur:.1f}s', os.path.getsize(out) // 1024, 'KB')


names = ONLY or sorted({f[:-len('-square.mp4')] for f in os.listdir(DIR) if f.endswith('-square.mp4')})
for n in names:
    if ONLY or not os.path.exists(os.path.join(DIR, f'{n}-detail.mp4')):
        try:
            make(n)
        except Exception as e:
            print('detail FAILED', n, repr(e)[:200])
