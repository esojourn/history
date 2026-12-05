// 《峡谷之外》刘邦第六集《番外 · 斩白蛇：一个写进史书的传说》（scripts.md 第十三篇；竖屏 1080×1920）：
//   第一屏标题画面 → 开头游戏图片 → 网站手机画幅录屏（刘邦的人物卡、关系图）+ 史书原文卡、局部地图、观点卡 → 结尾卡。
// 用法：node promo/heroes/liubang-baishe.mjs [--still] [--music <音乐文件>]
//   先做三件事：仓库根目录 npm run build；按 liubang-baishe.yaml 开头的命令配音；node promo/heroes/map.mjs liubang-feng 画地图。
//   --still：不录像，每段结束截一张图到 promo/out/heroes/013-liubang-baishe/stills/，用来检查位置；同时画出各张底图和文字卡。
// 成片：promo/out/heroes/013-liubang-baishe/liubang-baishe.mp4（不进仓库）。第一屏另存为 cover.png。
// 做法照刘邦第五集（liubang-chaoyi.mjs），观点卡照韩信“多多益善”（hanxin-duoduo.mjs），通用的部分在 episode.mjs。旁白文字是定稿，这里只对照检查，不改。
// 番外篇（制作标准第四节第 8 条）：讲的是传说。网站画面上一直在角上标着小字“传说”；《史记》原文卡上方标“传说 · 《史记》所记”。
// 网站条目没有写斩白蛇，也没有芒砀山的条目，故事靠史书原文卡（9 张）；“丰邑西边的大泽”“芒砀山”两句配局部示意图 liubang-feng。
// 顾颉刚那一段用观点卡（深色整块），左上角注明“据顾颉刚《五德终始说下的政治和历史》（1930 年）”，卡上只放定稿旁白里的转述，不标“原文”。
// 结尾卡用 episode.mjs 的新域名、标语和 endContact()（第十二集起，项目方 2026-12-05 定）。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import QRCode from 'qrcode';
import {
  HERE, PROMO, DIST, VW, VH, PAPER, CREDIT, VOLEAD, sleep, loadNarration, requireFiles, serveDist, openPhone,
  makeTimeline, fracBefore, startScreencast, framesToVideo, renderPages, dataUrl, writeSubs, prependCover, copyChecked,
  siteQr, endContact,
} from './episode.mjs';
import { QUOTES, checkQuotes } from './liubang-baishe-quotes.mjs';
import { VIEW_LABEL, VIEW_ITEMS, checkView } from './liubang-baishe-view.mjs';

const OUT = path.join(PROMO, 'out', 'heroes', '013-liubang-baishe');
const WORK = path.join(os.tmpdir(), 'xiagu-liubang-baishe');   // 录屏、开头、正片、成片先写在这里（E 盘直接写会写坏，见 episode.mjs checkVideo）
const VOICE = path.join(OUT, 'voice');
const IMG = path.join(PROMO, 'out', 'heroes', 'img', '149-bigskin-1.jpg');       // 官方图片（默认造型，横版），不进仓库
const IMG_V = path.join(PROMO, 'out', 'heroes', 'img', '149-mobileskin-1.jpg');   // 官方图片（默认造型，竖版），第一屏用
const MAP = path.join(PROMO, 'out', 'heroes', 'maps', 'liubang-feng.png');
const argv = process.argv.slice(2), STILL = argv.includes('--still');
const MUSIC = argv.includes('--music') ? argv[argv.indexOf('--music') + 1] : null;
const COVER_SEC = 1.6;   // 第一屏停留秒数（含 0.4 秒淡入正片）
for (const d of [path.join(OUT, 'stills'), WORK]) fs.mkdirSync(d, { recursive: true });
requireFiles([IMG, IMG_V, MAP, path.join(VOICE, 'timing.json'), path.join(DIST, 'zh', 'index.html')], '见本文件开头的用法');

/* ---------- 旁白、第一屏、片尾小字：对照定稿 ---------- */
// 第十三篇表格后面紧跟“地图：建议用……”
const SHOTS = loadNarration(path.join(HERE, 'liubang-baishe.yaml'), '## 十三、', 13, '\n地图：');
const SEC = (() => { const md = fs.readFileSync(path.join(HERE, 'scripts.md'), 'utf8').replace(/\r\n/g, '\n'), i = md.indexOf('## 十三、'), j = md.indexOf('\n## ', i + 1); return md.slice(i, j < 0 ? undefined : j); })();
const END = '### 核实记录';
const TABLE = SEC.slice(0, SEC.indexOf('\n地图：'));
const notRead = TABLE.split('\n').filter(l => l.startsWith('|') && l.includes('不念')).map(l => l.split('|')[2].trim());
const [TITLE_ROW, SOURCES] = notRead;
if (TITLE_ROW !== '峡谷之外的真实历史 / 斩白蛇 / 一个写进史书的传说 / 番外 · 刘邦') { console.error('scripts.md 第十三篇的第一屏文字变了，先改本脚本的第一屏'); process.exit(1); }
if (!SOURCES || !SOURCES.startsWith('史实核对自：')) { console.error('scripts.md 第十三篇找不到结尾卡上的小字'); process.exit(1); }
if (!TABLE.includes('画面角上一直标着小字“传说”')) { console.error('定稿里“画面角上一直标着小字‘传说’”变了，先改本脚本'); process.exit(1); }
const SHOT = Object.fromEntries(SHOTS.map(s => [s.id, s]));
const VO = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(VOICE, 'timing.json'), 'utf8')).shots.map(s => [s.id, s]));
for (const s of SHOTS) if (!VO[s.id]) { console.error('配音里缺少 ' + s.id + '，改了 liubang-baishe.yaml 要重新配音'); process.exit(1); }

/* ---------- 史书原文卡、观点卡：对照定稿和核实记录 ---------- */
checkQuotes(TABLE, SEC.slice(SEC.indexOf(END)));
checkView(SEC);
// 地图：n04 一开始（“走到丰邑西边的大泽”）到“你们都走吧”那张原文卡；n10 一开始（“芒砀山斩白蛇”）到“西晋的《续汉书》”那张原文卡
const MAPS_ON = [[['n04'], ['n04', '你们都走吧']], [['n10'], ['n10', '西晋的']]];

/* ---------- 打开网站 ---------- */
const { server, base: BASE } = await serveDist();
const ph = await openPhone();
const { browser, page, cdp, tapSel, scrollCard, openCard, closeCard, expectFocus, type } = ph;

// 结尾卡里的手机画面：刘邦的关系图（先截下来，再回到首页开始录）
await page.goto(BASE + '/zh/#person/liu-bang', { waitUntil: 'networkidle' });
await page.waitForSelector('#mseg [data-map]', { timeout: 15000 });
await sleep(1200);
await page.screenshot({ path: path.join(OUT, 'focus.png') });
await page.goto('about:blank');
await page.goto(BASE + '/zh/', { waitUntil: 'networkidle' });
await page.waitForSelector('#mpeople', { timeout: 15000 });
await sleep(1500);

const tl = makeTimeline({ shot: SHOT, vo: VO, still: STILL, stillDir: path.join(OUT, 'stills'), page });
const { mark, snap } = tl;

// 一根手指拖动关系图（同刘邦第五集）
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id, radiusX: 1, radiusY: 1 })) });
async function drag(x0, y0, x1, y1, ms) {
  await touch('touchStart', [[x0, y0]]); await sleep(80);
  const n = Math.max(2, Math.round(ms / 16)), t0 = Date.now();
  for (let i = 1; i <= n; i++) {
    const u = i / n, e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    await touch('touchMove', [[x0 + (x1 - x0) * e, y0 + (y1 - y0) * e]]);
    const due = t0 + (ms * i) / n - Date.now(); if (due > 0) await sleep(due);
  }
  await sleep(220); await touch('touchEnd', []);
}

async function act() {
  // 1. 游戏图片（合成时盖在上面），网站停在全貌
  await mark('n01');

  // 2. “先说清楚……它是个传说”：搜索“刘邦”，点第一条（网站上叫“汉高祖”），展开人物卡
  await mark('n02');
  await sleep(200);
  await tapSel('#mfind'); await sleep(400);
  await type('刘邦', 200);
  await sleep(350); await snap('02a-search');
  await tapSel('.s-row[data-id="liu-bang"]'); await sleep(1000);
  await expectFocus('汉高祖');
  await openCard(); await sleep(150); await snap('02-liubang');

  // 3. 亭长押送役徒：卡片滚到“壮年时做过泗水亭长”
  await mark('n03');
  await sleep(100); await scrollCard('泗水亭长', 1000, 30); await snap('03-tingzhang');

  // 4–7. 地图（丰邑）、放走役徒、斩蛇、老妇人、心独喜：卡片不动，地图和原文卡轮换
  for (const id of ['n04', 'n05', 'n06', 'n07']) { await mark(id); await snap(id.slice(1)); }

  // 8. 起兵当沛公：卡片滚到“立他为沛公”，再收起卡片露出刘邦的关系图（原文卡“幟皆赤”在念到“旗帜全用红色”时出现）
  await mark('n08');
  await sleep(100); await scrollCard('立他为沛公', 900, 30); await sleep(700);
  await closeCard(); await sleep(300); await snap('08-guanxi');

  // 9. “赤帝”改口：关系图上一根手指慢慢往左划，再划回来
  await mark('n09');
  await tl.until(0.15);
  await drag(330, 470, 130, 470, 2600); await sleep(400); await snap('09a');
  await tl.until(0.6);
  await drag(130, 470, 330, 470, 2200); await snap('09');

  // 10–11. 地图（丰邑、芒砀山）、《续汉书》原文卡：网站不动
  for (const id of ['n10', 'n11']) { await mark(id); await snap(id.slice(1)); }

  // 12. 观点卡盖住整个手机画面；13. 结尾卡
  await mark('n12'); await snap('12');
  await mark('n13'); await snap('13');
  await mark(null);
}

/* ---------- 录像 ---------- */
const frames = STILL ? null : await startScreencast(cdp);
tl.t0 = Date.now();
try { await act(); } catch (e) { console.error('录制中断：', e.message); await page.screenshot({ path: path.join(OUT, 'stills', 'error.png') }); await browser.close(); server.close(); process.exit(1); }
const TOTAL = (Date.now() - tl.t0) / 1000;
if (!STILL) await cdp.send('Page.stopScreencast');
await browser.close(); server.close();
const marks = tl.marks, at = tl.at;

/* ---------- 各张底图：用浏览器画（1080×1920） ---------- */
// 录屏放在 (PX, PY)，大小 PW×PH；上方是标题和字幕
const PW = 700, PH = Math.round(PW * VH / VW), PX = (1080 - PW) / 2, PY = 1920 - PH - 50;
const KAI = "'STKaiti','KaiTi',serif";
const TITLE = `<div style="position:absolute;left:0;right:0;top:52px;text-align:center;font:700 38px 'Microsoft YaHei';letter-spacing:6px;color:#8a5a2b">峡谷之外 · 刘邦</div>`;
// 角上的“传说”：番外篇，网站画面上一直标着（在外框这一层，观点卡盖不住；第一屏、开头、结尾卡是整屏的，会盖住它）
const LEGEND_BADGE = `<div style="position:absolute;right:44px;top:44px;padding:4px 14px 6px 20px;border:3px solid #b3392b;border-radius:8px;font:700 34px ${KAI};letter-spacing:8px;color:#b3392b;background:rgba(251,247,238,.85)">传说</div>`;
const qr = await QRCode.toDataURL(siteQr('liu-bang'), { errorCorrectionLevel: 'Q', margin: 2, width: 720, color: { dark: '#1B2A31', light: '#FFFFFF' } });
const red = s => s.replace(/\//g, '<br>').replace(/【/g, '<b style="color:#C4472D">').replace(/】/g, '</b>');
// 文字卡：盖在手机画面上半截（关系图那一块），下半截照常露出网站上的卡片；出处上方一行小字（“传说 · 《史记》所记”等）
const quoteHtml = q => `<body style="background:transparent">
  <div style="position:absolute;left:60px;right:60px;top:${PY + 150}px;padding:34px 48px 46px;border-radius:26px;background:#fbf7ee;border:2px solid #d9cdb4;box-shadow:0 14px 40px rgba(27,42,49,.28)">
    <div style="display:inline-block;padding:3px 16px 5px;border-radius:30px;background:#b3392b;font:400 26px 'Microsoft YaHei';letter-spacing:3px;color:#fff">${q.tag}</div>
    <div style="margin-top:14px;font:700 30px 'Microsoft YaHei';letter-spacing:4px;color:#8a5a2b">${q.book}</div>
    <div style="margin-top:22px;font:400 62px/1.5 ${KAI};color:#1B2A31;letter-spacing:2px">${red(q.v)}</div>
  </div></body>`;
// 地图：只盖住手机画面的上半截，下半截照常露出网站（同韩信第一篇）
const mapHtml = `<body style="background:transparent">
  <img src="${dataUrl(MAP)}" style="position:absolute;left:40px;top:${PY + 90}px;width:1000px;border-radius:26px;box-shadow:0 14px 40px rgba(27,42,49,.28);border:2px solid #d9cdb4"></body>`;
// 观点卡：深色整块，盖住整个手机画面和外框（上方的标题、字幕、角上的“传说”照常）；左上角注明出处。和米色的史书原文卡分开
const VT = 300, VB = 1880;
const gold = s => s.replace(/\//g, '<br>').replace(/【/g, '<span style="color:#f2c96b">').replace(/】/g, '</span>');
const viewHtml = `<body style="background:transparent;font-family:'Microsoft YaHei';color:#f1ece0">
  <div style="position:absolute;left:44px;right:44px;top:${VT}px;height:${VB - VT}px;border-radius:40px;background:#1f2e35;box-shadow:0 18px 50px rgba(27,42,49,.35)">
    <div style="position:absolute;left:44px;top:40px;padding:10px 26px;border-radius:40px;border:2px solid rgba(242,201,107,.65);font-size:30px;letter-spacing:1px;color:#f2c96b">${VIEW_LABEL}</div>
  </div></body>`;
const itemHtml = x => `<body style="background:transparent;font-family:'Microsoft YaHei';color:#f1ece0">
  <div style="position:absolute;left:84px;right:84px;top:${x.top}px;text-align:center;${x.style}">${gold(x.v)}</div></body>`;
// 系列标题（第一屏和开头同一位置）——“朱红印章”刊头（项目方 2026-11-28 选定）
const SERIF = "'Noto Serif SC','Source Han Serif SC','SimSun',serif";
const SERIES = `<div style="position:absolute;left:0;right:0;top:104px;display:flex;justify-content:center;align-items:center;font-family:${SERIF};white-space:nowrap">`
  + `<span style="font-size:66px;font-weight:500;letter-spacing:12px;color:#e8dcc0;text-shadow:0 4px 16px rgba(0,0,0,.6)">峡谷之外的</span>`
  + `<span style="margin-left:8px;padding:6px 10px 8px 22px;background:#b3392b;border-radius:4px;font-size:72px;font-weight:900;letter-spacing:12px;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.35)">真实历史</span></div>`;
const pages = {
  // 第一屏（成片第一帧，也是平台上的预览图）：版式同刘邦前几集。竖版图居中，同一造型的横版图模糊垫底；
  // 大标题分两行“斩白蛇 / 一个写进史书的传说”，后一行金色。前一行只有 3 个字，用大一号的字；后一行 9 个字，用 100 像素才放得下
  cover: `<body style="background:#0d1216;color:#fff;font-family:'Microsoft YaHei'">
    <img src="${dataUrl(IMG)}" style="position:absolute;left:-1000px;top:0;height:1920px;filter:blur(30px) brightness(.55) saturate(.8)">
    <img src="${dataUrl(IMG_V)}" style="position:absolute;left:0;top:300px;width:1080px;
      -webkit-mask-image:linear-gradient(transparent 0,rgba(0,0,0,.55) 110px,#000 300px,#000 900px,transparent 1300px)">
    <div style="position:absolute;left:0;right:0;top:0;height:520px;background:linear-gradient(rgba(13,18,22,.92) 0,rgba(13,18,22,.75) 200px,transparent)"></div>
    <div style="position:absolute;left:0;right:0;top:1100px;bottom:0;background:linear-gradient(transparent,rgba(13,18,22,.9) 300px,#0d1216 520px)"></div>
    ${SERIES}
    <div style="position:absolute;left:0;right:0;top:1300px;text-align:center;font:700 ${KAI};text-shadow:0 6px 30px rgba(0,0,0,.7)">
      <div style="font:700 150px/1.2 ${KAI};letter-spacing:24px;text-indent:24px">斩白蛇</div>
      <div style="margin-top:6px;font:700 100px/1.25 ${KAI};letter-spacing:4px;text-indent:4px;color:#f2c96b">一个写进史书的传说</div></div>
    <div style="position:absolute;left:0;right:0;top:1730px;text-align:center;font-size:36px;letter-spacing:10px;text-indent:10px;color:rgba(241,236,224,.75)">番外 · 刘邦</div>
    <div style="position:absolute;right:30px;bottom:30px;font-size:24px;color:rgba(241,236,224,.7)">${CREDIT}</div>
  </body>`,
  // 手机外框（中间挖空放录屏），角上标“传说”
  frame: `<body style="background:transparent">
    <div style="position:absolute;left:${PX - 16}px;top:${PY - 16}px;width:${PW + 32}px;height:${PH + 32}px;border-radius:64px;
      box-shadow:0 0 0 2000px ${PAPER};border:16px solid #1b2a31;box-sizing:border-box"></div>${TITLE}${LEGEND_BADGE}</body>`,
  // 开头：盖在游戏图片上的字（系列名、这一集的标题、图片出处）；图片本身在合成时放到 y=330–1530
  intro: `<body style="background:transparent;color:#fff;font-family:'Microsoft YaHei'">
    <div style="position:absolute;left:0;right:0;top:330px;height:90px;background:linear-gradient(#0d1216,transparent)"></div>
    <div style="position:absolute;left:0;right:0;top:1370px;height:160px;background:linear-gradient(transparent,#0d1216)"></div>
    ${SERIES}
    <div style="position:absolute;left:0;right:0;top:256px;text-align:center;font:700 46px ${KAI};letter-spacing:6px;text-indent:6px;color:#f1ece0;text-shadow:0 3px 14px rgba(0,0,0,.6)">番外 · 斩白蛇：一个写进史书的传说</div>
    <div style="position:absolute;left:36px;top:1466px;padding:8px 18px;border-radius:8px;background:rgba(0,0,0,.55);font-size:28px;letter-spacing:1px;color:#f1ece0">${CREDIT}</div>
  </body>`,
  // 结尾卡：二维码、网址、标语（endContact）；最下面小字是核实过的史料（只显示、不念）
  end: `<body style="background:${PAPER};font-family:'Microsoft YaHei';color:#1B2A31">${TITLE}
    <div style="position:absolute;left:0;right:0;top:${PY - 60}px;display:flex;flex-direction:column;align-items:center">
      <div style="width:340px;height:690px;border-radius:48px;background:#1B2A31;padding:13px;box-sizing:border-box;box-shadow:0 26px 60px rgba(27,42,49,.3)">
        <img src="${dataUrl(path.join(OUT, 'focus.png'))}" style="width:100%;height:100%;object-fit:cover;object-position:top;border-radius:36px;display:block"></div>
      <div style="margin-top:30px;font:400 108px ${KAI};letter-spacing:.14em;margin-right:-.14em;line-height:1.1">历史长河</div>
      <div style="margin-top:8px;font-size:36px;color:#55676C;letter-spacing:.1em">一张图，看懂各国历史</div>
      ${endContact(qr, '扫码看刘邦的关系图')}
    </div>
    <div style="position:absolute;left:50px;right:50px;bottom:34px;text-align:center;font-size:26px;line-height:1.5;color:#5f6c6f">${SOURCES}</div>
  </body>`,
  mapcard: mapHtml,
  view: viewHtml,
};
QUOTES.forEach((q, i) => { pages['quote' + i] = quoteHtml(q); });
VIEW_ITEMS.forEach((x, i) => { pages['item' + i] = itemHtml(x); });
await renderPages(pages, OUT, ['end', 'cover']);
if (STILL) {
  // 观点卡叠上全部项目，另存一张看全貌
  const ins = ['view.png', ...VIEW_ITEMS.map((_, i) => `item${i}.png`)].map(f => path.join(OUT, f));
  let f = `color=c=0x${PAPER.slice(1)}:s=1080x1920[bg];[bg][0:v]overlay`;
  VIEW_ITEMS.forEach((_, i) => { f += `[s${i}];[s${i}][${i + 1}:v]overlay`; });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...ins.flatMap(x => ['-i', x]), '-filter_complex', f, '-frames:v', '1', path.join(OUT, 'stills', 'view-full.png')]);
  console.log('截图在', path.join(OUT, 'stills'), '；底图、文字卡在', OUT); process.exit(0);
}

console.log(`录制 ${TOTAL.toFixed(1)}s，${frames.length} 帧`);
fs.writeFileSync(path.join(OUT, 'marks.json'), JSON.stringify({ total: TOTAL, marks }, null, 1));
framesToVideo(frames, TOTAL, WORK, 'phone.mp4');

/* ---------- 开头的游戏图片：模糊的同一张图垫底，中间是人物（裁出脸和上身那一块），缓慢推近（同刘邦第一集） ---------- */
const introLen = at('n02') + 0.6, N = Math.round(introLen * 30);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-framerate', '30', '-t', introLen.toFixed(3), '-i', IMG, '-i', path.join(OUT, 'intro.png'), '-filter_complex',
  `[0:v]split[a][b];[a]scale=-2:1920,crop=1080:1920,boxblur=26:4,eq=brightness=-0.3:saturation=0.75[bg];`
  + `[b]crop=794:882:880:0,scale=3176:3528:flags=lanczos,zoompan=z='1+0.1*on/${N}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1200:fps=30[fg];`
  + `[bg][fg]overlay=0:330[c];[c][1:v]overlay=0:0,format=yuv420p`,
  '-t', introLen.toFixed(3), '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', path.join(WORK, 'intro.mp4')]);

/* ---------- 字幕 ---------- */
writeSubs({ marks, shot: SHOT, vo: VO, voiceDir: VOICE, total: TOTAL, outDir: OUT, introId: 'n01' });

/* ---------- 各层（原文卡、地图、观点卡）的出现、消失时间；结尾卡在 n13 一开始淡入 ---------- */
const tOf = ([id, snip]) => (snip ? at(id) + VOLEAD + VO[id].dur * fracBefore(SHOT[id].say, snip) - 0.15 : at(id));
const tEnd = at('n13') - 0.1, tView = at('n12');
// 上半截的卡（地图和原文卡）排成一列：一张接一张，紧接着的交叉淡入淡出；off 的提前撤下；最后一张在观点卡出现时撤下
const upper = [
  ...QUOTES.map((q, i) => ({ png: `quote${i}.png`, a: tOf(q.on), off: q.off && tOf(q.off) - 0.1, log: `${q.book}  ${q.v.replace(/[/【】]/g, '')}` })),
  ...MAPS_ON.map(([on]) => ({ png: 'mapcard.png', a: tOf(on), log: '地图 liubang-feng' })),
].sort((p, q) => p.a - q.a);
const layers = [];
upper.forEach((l, i) => {
  const nx = upper[i + 1], cross = !l.off && !!nx;
  const b = l.off || (nx ? nx.a : tView + 0.2);
  layers.push({ png: l.png, a: l.a, fin: 0.3, o: cross ? b : b - 0.3, fout: 0.3, log: l.log });
});
for (const [, until] of MAPS_ON) { const t = tOf(until); if (!upper.some(l => Math.abs(l.a - t) < 0.01)) { console.error('地图后面接的原文卡对不上'); process.exit(1); } }
layers.push({ png: 'view.png', a: tView, fin: 0.4, o: tEnd + 0.4, fout: 0.1, log: '观点卡' });
VIEW_ITEMS.forEach((x, i) => layers.push({ png: `item${i}.png`, a: x.on ? tOf(x.on) : tView, fin: 0.25, o: tEnd + 0.4, fout: 0.1, log: '  ' + x.v.replace(/[/【】]/g, '') }));
layers.sort((p, q) => p.a - q.a);
fs.writeFileSync(path.join(OUT, 'quotes.txt'), layers.map(l => `${l.a.toFixed(2)} → ${(l.o + l.fout).toFixed(2)}  ${l.log}`).join('\n'));

/* ---------- 合成 ---------- */
// 输入：0 底色，1 录屏，2 外框，3 开头，4 结尾卡，5… 各层，再后是旁白，最后是音乐
const T = TOTAL.toFixed(3), tIntro = at('n02') - 0.15;
const args = ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `color=c=0x${PAPER.slice(1)}:s=1080x1920:r=30:d=${T}`, '-i', path.join(WORK, 'phone.mp4'), '-i', 'frame.png', '-i', path.join(WORK, 'intro.mp4'),
  '-loop', '1', '-framerate', '30', '-t', T, '-i', 'end.png'];
// 每一层只在自己出现的那几秒里解码（setpts 对回总时间轴），同韩信“多多益善”
layers.forEach(l => args.push('-loop', '1', '-framerate', '30', '-t', (l.o + l.fout - l.a + 0.2).toFixed(3), '-i', l.png));
const Q0 = 5, A0 = Q0 + layers.length;
marks.forEach(m => args.push('-i', path.join(VOICE, VO[m.id].file)));
if (MUSIC) args.push('-i', path.resolve(MUSIC));
let vf = `[1:v]scale=${PW}:${PH}:flags=lanczos[ph];[0:v][ph]overlay=${PX}:${PY}[a];[a][2:v]overlay=0:0[b];`
  + `[3:v]format=rgba,fade=out:st=${tIntro.toFixed(3)}:d=0.45:alpha=1[in];[b][in]overlay=0:0:eof_action=pass[q0];`;
layers.forEach((l, i) => {
  vf += `[${Q0 + i}:v]format=rgba,setpts=PTS+${l.a.toFixed(3)}/TB,fade=in:st=${l.a.toFixed(3)}:d=${l.fin}:alpha=1,fade=out:st=${l.o.toFixed(3)}:d=${l.fout}:alpha=1[qq${i}];`
    + `[q${i}][qq${i}]overlay=0:0:eof_action=pass:enable='between(t,${l.a.toFixed(3)},${(l.o + l.fout).toFixed(3)})'[q${i + 1}];`;
});
vf += `[4:v]format=rgba,fade=in:st=${tEnd.toFixed(3)}:d=0.5:alpha=1[end];[q${layers.length}][end]overlay=0:0,subtitles=subs.ass,`
  + `fade=out:st=${(TOTAL - 0.8).toFixed(3)}:d=0.8,format=yuv420p[v]`;
// 旁白：每段在字幕出现后 VOLEAD 秒开始；音乐压低，有人声时再自动让一让（sidechain）
const vo = marks.map((m, i) => `[${A0 + i}:a]aresample=48000,adelay=${Math.round((m.at + VOLEAD) * 1000)}:all=1[v${i}]`);
let af = `;${vo.join(';')};${marks.map((_, i) => `[v${i}]`).join('')}amix=inputs=${marks.length}:normalize=0,apad,atrim=0:${T},asplit=2[narr][key]`;
if (MUSIC) {
  const mi = A0 + marks.length;
  af += `;[${mi}:a]aresample=48000,atrim=0:${T},volume=0.26,afade=in:st=0:d=1,afade=out:st=${(TOTAL - 2.5).toFixed(3)}:d=2.5[mu]`
    + `;[mu][key]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[duck]`
    + `;[narr][duck]amix=inputs=2:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=11[au]`;
} else af += `;[narr]loudnorm=I=-15:TP=-1.5:LRA=11[au]`;
args.push('-filter_complex', vf + af, '-map', '[v]', '-map', '[au]', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
  '-t', T, '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', path.join(WORK, 'body.mp4'));
execFileSync('ffmpeg', args, { cwd: OUT });

/* ---------- 第一屏 ---------- */
const FULL = prependCover({ outDir: OUT, coverPng: 'cover.png', body: path.join(WORK, 'body.mp4'), out: path.join(WORK, 'final.mp4'), total: TOTAL, cover: COVER_SEC });
copyChecked(path.join(WORK, 'final.mp4'), path.join(OUT, 'liubang-baishe.mp4'));
fs.rmSync(WORK, { recursive: true, force: true });
console.log('成片：', path.join(OUT, 'liubang-baishe.mp4'), FULL + 's');
