// 《峡谷之外》每一期另出两张平台封面：4:3（1440×1080）和 3:4（1080×1440）。项目方 2026-12-02 要求，以后每一期都要。
// 用法：node promo/heroes/covers.mjs [期名 …]       不带参数就出下面 EPISODES 里的全部
//   例：node promo/heroes/covers.mjs hanxin-duoduo
// 输出：promo/out/heroes/<编号>-<期名>/cover-4x3.png、cover-3x4.png（不进仓库）。
// 版式照这一期成片的第一屏：
//   4:3 照横版第一屏——官方横版图放大到画面等高，人物偏右，左边压暗放字；
//   3:4 照竖版第一屏——官方竖版图居中，同一造型的横版图模糊垫底，字在下方。
// 字一律和这一期第一屏相同（系列刊头“峡谷之外的 真实历史”、两行大标题、人物名、图片出处）。
// 新增一期：在 EPISODES 里加一行（编号目录、英雄编号、两行标题、人物名；脸的位置不对再调 faceX）。
// 先在系统临时目录画好，再复制到 E 盘并逐字节核对（这台电脑在 E 盘写大文件出过静默损坏）。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { chromium } from 'playwright-core';
import { PROMO, CHROME, CREDIT, dataUrl } from './episode.mjs';

const EPISODES = {
  // faceX：人物的脸在官方横版图（1920×882）上的横坐标，4:3 封面按它把脸放到画面右侧约 72% 处
  'hanxin-duoduo': { dir: '007-hanxin-duoduo', hero: 150, lines: ['多多益善', '兵越多，越难带'], name: '韩信', faceX: 1300 },
  'liubang-pengcheng': { dir: '008-liubang-pengcheng', hero: 149, lines: ['保护队友的刘邦', '把自己孩子推下车'], name: '刘邦', faceX: 1270 },
  'liubang-baideng': { dir: '009-liubang-baideng', hero: 149, lines: ['刘邦冲在最前面', '被围了七天'], name: '刘邦', faceX: 1270 },
  'liubang-beigeng': { dir: '010-liubang-beigeng', hero: 149, lines: ['“分我一杯羹”', '原来是指自己亲爹'], name: '刘邦', faceX: 1270 },
  // 刘邦第五集的平台封面项目方选了网站关系图的另一稿（covers-site.mjs 出，A 稿）；这一行出的是游戏图版本，跑完要再跑 covers-site.mjs
  'liubang-chaoyi': { dir: '012-liubang-chaoyi', hero: 149, lines: ['功臣喝醉砍柱子', '一个儒生来立规矩'], name: '刘邦', faceX: 1270 },
};

const KAI = "'STKaiti','KaiTi',serif";
const SERIF = "'Noto Serif SC','Source Han Serif SC','SimSun',serif";
const IMGDIR = path.join(PROMO, 'out', 'heroes', 'img');

// 系列刊头（朱红印章）：同第一屏
const series = (style, a, b) => `<div style="position:absolute;${style};display:flex;align-items:center;font-family:${SERIF};white-space:nowrap">`
  + `<span style="font-size:${a}px;font-weight:500;letter-spacing:12px;color:#e8dcc0;text-shadow:0 4px 16px rgba(0,0,0,.6)">峡谷之外的</span>`
  + `<span style="margin-left:8px;padding:6px 10px 8px 22px;background:#b3392b;border-radius:4px;font-size:${b}px;font-weight:900;letter-spacing:12px;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.35)">真实历史</span></div>`;
// 大标题字号：最长一行放进 width 宽（每字占 字号+字距）
const fit = (lines, width, max, gap) => Math.min(max, Math.floor(width / Math.max(...lines.map(l => l.length)) - gap));
const title = lines => `${lines[0]}<br><span style="color:#f2c96b">${lines[1]}</span>`;

function landscape(ep) { // 4:3，1440×1080
  const W = 1440, H = 1080, IW = Math.round(1920 * H / 882);
  const left = Math.round(ep.faceX * H / 882 - W * 0.72);          // 横图左移多少，脸落在画面 72% 处
  const size = fit(ep.lines, 780, 104, 6);
  return { W, H, html: `<body style="background:#0d1216;color:#fff;font-family:'Microsoft YaHei';overflow:hidden">
    <img src="${dataUrl(path.join(IMGDIR, ep.hero + '-bigskin-1.jpg'))}" style="position:absolute;left:-${left}px;top:0;width:${IW}px;height:${H}px">
    <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(13,18,22,.95) 0,rgba(13,18,22,.85) 46%,rgba(13,18,22,0) 74%)"></div>
    ${series('left:90px;top:110px', 54, 58)}
    <div style="position:absolute;left:84px;top:330px;font:700 ${size}px/1.3 ${KAI};letter-spacing:6px;white-space:nowrap;text-shadow:0 6px 30px rgba(0,0,0,.7)">${title(ep.lines)}</div>
    <div style="position:absolute;left:96px;top:${330 + Math.round(size * 1.3 * 2) + 36}px;font-size:36px;letter-spacing:10px;color:rgba(241,236,224,.75)">${ep.name}</div>
    <div style="position:absolute;right:24px;bottom:20px;padding:6px 14px;border-radius:6px;background:rgba(0,0,0,.55);font-size:24px;letter-spacing:1px;color:rgba(241,236,224,.9)">${CREDIT}</div>
  </body>` };
}

function portrait(ep) { // 3:4，1080×1440
  const W = 1080, H = 1440;
  const size = fit(ep.lines, 900, 120, 6);
  const top = 1000, nameTop = top + Math.round(size * 1.26 * 2) + 30;
  return { W, H, html: `<body style="background:#0d1216;color:#fff;font-family:'Microsoft YaHei';overflow:hidden">
    <img src="${dataUrl(path.join(IMGDIR, ep.hero + '-bigskin-1.jpg'))}" style="position:absolute;left:-760px;top:0;height:${H}px;filter:blur(30px) brightness(.55) saturate(.8)">
    <img src="${dataUrl(path.join(IMGDIR, ep.hero + '-mobileskin-1.jpg'))}" style="position:absolute;left:0;top:150px;width:${W}px;
      -webkit-mask-image:linear-gradient(transparent 0,rgba(0,0,0,.55) 90px,#000 240px,#000 720px,transparent 1000px)">
    <div style="position:absolute;left:0;right:0;top:0;height:380px;background:linear-gradient(rgba(13,18,22,.92) 0,rgba(13,18,22,.7) 160px,transparent)"></div>
    <div style="position:absolute;left:0;right:0;top:780px;bottom:0;background:linear-gradient(transparent,rgba(13,18,22,.9) 220px,#0d1216 400px)"></div>
    ${series('left:0;right:0;top:70px;justify-content:center', 60, 66)}
    <div style="position:absolute;left:0;right:0;top:${top}px;text-align:center;font:700 ${size}px/1.26 ${KAI};letter-spacing:6px;text-indent:6px;white-space:nowrap;text-shadow:0 6px 30px rgba(0,0,0,.7)">${title(ep.lines)}</div>
    <div style="position:absolute;left:0;right:0;top:${nameTop}px;text-align:center;font-size:36px;letter-spacing:10px;text-indent:10px;color:rgba(241,236,224,.75)">${ep.name}</div>
    <div style="position:absolute;right:28px;bottom:24px;font-size:24px;color:rgba(241,236,224,.7)">${CREDIT}</div>
  </body>` };
}

const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
function copyVerified(src, dest) {
  for (let i = 0; i < 3; i++) { fs.copyFileSync(src, dest); if (sha(dest) === sha(src)) return; console.log('复制后核对不一致，重试：' + dest); }
  throw new Error('复制三次都核对不一致：' + dest);
}

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(EPISODES);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xiagu-covers-'));
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
try {
  for (const n of names) {
    const ep = EPISODES[n];
    if (!ep) throw new Error(`没有这一期：${n}（可选：${Object.keys(EPISODES).join('、')}）`);
    for (const img of ['bigskin', 'mobileskin']) {
      const f = path.join(IMGDIR, `${ep.hero}-${img}-1.jpg`);
      if (!fs.existsSync(f)) throw new Error('缺官方图片：' + f + '（收集办法见 README“五、素材”）');
    }
    const outDir = path.join(PROMO, 'out', 'heroes', ep.dir);
    fs.mkdirSync(outDir, { recursive: true });
    for (const [suffix, make] of [['4x3', landscape], ['3x4', portrait]]) {
      const { W, H, html } = make(ep);
      const page = await browser.newPage({ viewport: { width: W, height: H } });
      await page.setContent(`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}</style>${html}`);
      await page.waitForTimeout(400);
      const t = path.join(tmp, `${n}-${suffix}.png`);
      await page.screenshot({ path: t });
      await page.close();
      const dest = path.join(outDir, `cover-${suffix}.png`);
      copyVerified(t, dest);
      console.log(`${dest}（${W}×${H}）`);
    }
  }
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
