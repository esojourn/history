"""给每支成片另出一稿“打码版”：结尾卡上的二维码、网址、“扫码看…”和网址下面那颗朱红小标签打上马赛克
（第十一集以前写的是“电脑手机都能看 · 免费开放”，第十二集起是“历史.永不止息.VIP”，找的都是那块朱红底，与文字无关）。

用法（仓库根目录）：
    python promo/heroes/mosaic-end.py            # 全部成片
    python promo/heroes/mosaic-end.py lanling2   # 只出文件名里含 lanling2 的
    python promo/heroes/mosaic-end.py --check    # 只找位置、截检查图，不出片

做法：
1. 打码范围从这一期的结尾卡图片 end.png（竖版在 <期>/end.png，横版在 <期>/h/end.png）里找：
   先找网址下面那块朱红小标签的底色（#C4472D），再找它左边的白色二维码卡片，
   范围 = 二维码卡片左上角到朱红底右边，四周各放宽 PAD 像素。
2. 结尾卡出现的时刻从成片里找：逐帧把这块范围和 end.png 比，结尾卡淡入（0.5 秒）完成的那一帧往前推 0.5 秒，
   再提前 2 帧，从那里一直打到片尾。
3. 只重编码画面（libx264 crf 18，同原片），声音原样复制。成片放在原片旁边，文件名加 -mosaic。
   先写到系统临时目录，完整解码检查、复制后核对校验值，才算出好（原因见 main 里的注释）。
"""
import subprocess, sys, os, shutil, tempfile, hashlib
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'out', 'heroes')
# (成片, 结尾卡图片)
VIDEOS = [
    ('001-hanxin/hanxin.mp4', '001-hanxin/end.png'),
    ('001-hanxin/hanxin-landscape.mp4', '001-hanxin/h/end.png'),
    ('002-lanling/lanling.mp4', '002-lanling/end.png'),
    ('002-lanling/lanling-h.mp4', '002-lanling/h/end.png'),
    ('003-shangguan/shangguan.mp4', '003-shangguan/end.png'),
    ('003-shangguan/shangguan-h.mp4', '003-shangguan/h/end.png'),
    ('004-lanling2/lanling2.mp4', '004-lanling2/end.png'),
    ('004-lanling2/lanling2-h.mp4', '004-lanling2/h/end.png'),
    ('005-lanling-song/lanling-song.mp4', '005-lanling-song/end.png'),
    ('005-lanling-song/lanling-song-h.mp4', '005-lanling-song/h/end.png'),
    ('006-hanxin-kuaxia/hanxin-kuaxia.mp4', '006-hanxin-kuaxia/end.png'),
    ('006-hanxin-kuaxia/hanxin-kuaxia-h.mp4', '006-hanxin-kuaxia/h/end.png'),
    ('007-hanxin-duoduo/hanxin-duoduo.mp4', '007-hanxin-duoduo/end.png'),
    ('007-hanxin-duoduo/hanxin-duoduo-h.mp4', '007-hanxin-duoduo/h/end.png'),
    ('008-liubang-pengcheng/liubang-pengcheng.mp4', '008-liubang-pengcheng/end.png'),
    ('008-liubang-pengcheng/liubang-pengcheng-h.mp4', '008-liubang-pengcheng/h/end.png'),
    ('009-liubang-baideng/liubang-baideng.mp4', '009-liubang-baideng/end.png'),
    ('009-liubang-baideng/liubang-baideng-h.mp4', '009-liubang-baideng/h/end.png'),
    ('010-liubang-beigeng/liubang-beigeng.mp4', '010-liubang-beigeng/end.png'),
    ('010-liubang-beigeng/liubang-beigeng-h.mp4', '010-liubang-beigeng/h/end.png'),
    ('012-liubang-chaoyi/liubang-chaoyi.mp4', '012-liubang-chaoyi/end.png'),
    ('012-liubang-chaoyi/liubang-chaoyi-h.mp4', '012-liubang-chaoyi/h/end.png'),
    ('013-liubang-baishe/liubang-baishe.mp4', '013-liubang-baishe/end.png'),
    ('013-liubang-baishe/liubang-baishe-h.mp4', '013-liubang-baishe/h/end.png'),
    ('014-shangguan-muzhi/shangguan-muzhi.mp4', '014-shangguan-muzhi/end.png'),
    ('014-shangguan-muzhi/shangguan-muzhi-h.mp4', '014-shangguan-muzhi/h/end.png'),
    ('015-shangguan-pingshi/shangguan-pingshi.mp4', '015-shangguan-pingshi/end.png'),
    ('015-shangguan-pingshi/shangguan-pingshi-h.mp4', '015-shangguan-pingshi/h/end.png'),
]
PAD = 24      # 打码范围四周放宽的像素
BLOCK = 28    # 马赛克格子边长（像素）。二维码一格约 7 像素，28 像素一格扫不出来，网址也认不出
FPS = 30
CHECK_DIR = os.path.join(ROOT, 'tmp', 'mosaic-check')


def find_box(end_png):
    im = np.asarray(Image.open(end_png).convert('RGB')).astype(int)
    H, W, _ = im.shape
    # 朱红底：颜色接近 #C4472D，且一行里连续占 250 像素以上
    red = (abs(im[..., 0] - 0xC4) < 30) & (abs(im[..., 1] - 0x47) < 30) & (abs(im[..., 2] - 0x2D) < 30)
    rows = np.where(red.sum(1) >= 250)[0]
    # 中间隔着白字，相隔 30 像素以内的行算一组；朱红底高 40–80 像素（网站画面里的红条矮得多）
    groups, g = [], []
    for r in rows:
        if g and r - g[-1] > 30:
            groups.append(g); g = []
        g.append(r)
    if g: groups.append(g)
    groups = [g for g in groups if 40 <= g[-1] - g[0] <= 80]
    if len(groups) != 1:
        raise RuntimeError(f'{end_png}: 没找到唯一的朱红小标签（找到 {len(groups)} 处）')
    py0, py1 = groups[0][0], groups[0][-1]
    # 取朱红底最上面几行（字还没开始），里面最长的一段连续红色；横版网站画面左边有一道朱红竖线，要排除
    top = red[py0:py0 + 4].any(0).astype(np.int8)
    edges = np.flatnonzero(np.diff(np.concatenate([[0], top, [0]])))
    runs = list(zip(edges[::2], edges[1::2]))
    px0, px1 = max(runs, key=lambda r: r[1] - r[0])
    px1 -= 1
    # 二维码卡片：朱红底左边 0–450 像素内的纯白块
    white = (im.min(2) >= 250)
    x_lo = max(0, px0 - 450)
    band = white[max(0, py0 - 400):min(H, py1 + 300), x_lo:px0 - 10]
    ys, xs = np.where(band)
    if len(ys) == 0:
        raise RuntimeError(f'{end_png}: 没找到二维码卡片')
    # 只取最集中的那一大块：按列、行统计，白像素多于 100 的才算卡片
    cx = np.where(band.sum(0) > 100)[0]
    cy = np.where(band.sum(1) > 100)[0]
    qx0, qx1 = x_lo + cx.min(), x_lo + cx.max()
    qy0, qy1 = max(0, py0 - 400) + cy.min(), max(0, py0 - 400) + cy.max()
    x0, y0 = max(0, qx0 - PAD), max(0, min(qy0, py0) - PAD)
    x1, y1 = min(W, max(px1, qx1) + PAD), min(H, max(qy1, py1) + PAD)
    # 宽高取 BLOCK 的整数倍，格子整齐
    w = -(-(x1 - x0) // BLOCK) * BLOCK
    h = -(-(y1 - y0) // BLOCK) * BLOCK
    x0 = min(x0, W - w); y0 = min(y0, H - h)
    return x0, y0, w, h


def decode_errors(mp4):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp4, '-f', 'null', '-'], capture_output=True, text=True, errors='replace')
    return len(p.stderr.strip().splitlines())


def md5(path):
    h = hashlib.md5()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def duration(mp4):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4])
    return float(out)


def find_start(mp4, end_png, box):
    """结尾卡开始淡入的时刻（秒）。"""
    x, y, w, h = box
    ref = np.asarray(Image.open(end_png).convert('L')).astype(int)[y:y + h, x:x + w]
    dur = duration(mp4)
    t_from = max(0.0, dur - 40)
    p = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t_from:.3f}', '-i', mp4, '-vf', f'crop={w}:{h}:{x}:{y},format=gray',
                        '-f', 'rawvideo', '-'], capture_output=True, check=True)
    frames = np.frombuffer(p.stdout, np.uint8).reshape(-1, h, w).astype(int)
    diff = np.array([np.abs(f - ref).mean() for f in frames])
    # 片尾 0.8 秒整体淡出，不算；之前的稳定段就是结尾卡
    n_out = int(0.9 * FPS)
    steady = np.median(diff[-n_out - 2 * FPS:-n_out])
    ok = diff <= steady + 2.0
    i = len(diff) - n_out - 1
    while i > 0 and ok[i - 1]:
        i -= 1
    t_done = t_from + i / FPS          # 淡入完成（差不多）
    t0 = t_done - 0.5 - 2 / FPS        # 淡入开始，再提前 2 帧
    before = diff[max(0, i - int(0.5 * FPS) - 5)]
    return t0, steady, before, dur


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    check_only = '--check' in sys.argv
    os.makedirs(CHECK_DIR, exist_ok=True)
    for mp4_rel, end_rel in VIDEOS:
        if args and not any(a in mp4_rel for a in args):
            continue
        mp4, end_png = os.path.join(ROOT, mp4_rel), os.path.join(ROOT, end_rel)
        box = find_box(end_png)
        t0, steady, before, dur = find_start(mp4, end_png, box)
        x, y, w, h = box
        name = os.path.splitext(os.path.basename(mp4))[0]
        print(f'{mp4_rel}: 范围 x={x} y={y} {w}×{h}，从 {t0:.2f} 秒打到片尾 {dur:.2f} 秒'
              f'（结尾卡稳定时差值 {steady:.1f}，淡入前 {before:.1f}）', flush=True)
        # 检查图：结尾卡上画出范围
        im = Image.open(end_png).convert('RGB'); d = ImageDraw.Draw(im)
        d.rectangle([x, y, x + w - 1, y + h - 1], outline=(255, 0, 0), width=4)
        im.save(os.path.join(CHECK_DIR, f'{name}-box.png'))
        if check_only:
            continue
        out = os.path.join(os.path.dirname(mp4), f'{name}-mosaic.mp4')
        vf = (f'[0:v]split[a][b];[b]crop={w}:{h}:{x}:{y},scale={w // BLOCK}:{h // BLOCK}:flags=area,'
              f'scale={w}:{h}:flags=neighbor[m];[a][m]overlay={x}:{y}:enable=\'gte(t,{t0:.3f})\',format=yuv420p[v]')
        # 2026-12-01 第一次出片时，直接写到 E 盘的文件有一半中间出现几 MB 的全零段（ffmpeg 不报错，播放会花屏）。
        # 所以先写到系统临时目录，完整解码一遍没有错误，再复制过去并核对校验值；不对就重来，最多 3 次。
        tmp = os.path.join(tempfile.gettempdir(), f'{name}-mosaic.mp4')
        for attempt in range(1, 4):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp4, '-filter_complex', vf, '-map', '[v]', '-map', '0:a',
                            '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-c:a', 'copy', '-movflags', '+faststart', tmp],
                           check=True)
            if decode_errors(tmp):
                print(f'  第 {attempt} 次：临时文件解码有错，重出', flush=True); continue
            shutil.copyfile(tmp, out)
            if md5(out) != md5(tmp) or decode_errors(out):
                print(f'  第 {attempt} 次：复制过去的文件不对，重出', flush=True); continue
            os.remove(tmp)
            print(f'  → {os.path.relpath(out, ROOT)}（已完整解码检查）', flush=True)
            break
        else:
            raise RuntimeError(f'{out}: 3 次都没出好')


if __name__ == '__main__':
    main()
