// 《峡谷之外》刘邦第六集·横版（1920×1080）《番外 · 斩白蛇：一个写进史书的传说》：内容、旁白、配音、史书原文卡、地图、观点卡与竖版（liubang-baishe.mjs）相同，网站画面换成桌面版。
// 用法：node promo/heroes/liubang-baishe-h.mjs [--still] [--music <音乐文件>]
//   先做三件事：仓库根目录 npm run build；配音沿用竖版的（promo/out/heroes/013-liubang-baishe/voice/，见 liubang-baishe.yaml 开头）；node promo/heroes/map.mjs liubang-feng 画地图。
//   --still：不录像，每段结束截一张图到 promo/out/heroes/013-liubang-baishe/h/stills/，同时画出第一屏、原文卡、观点卡、结尾卡，用来检查位置。
// 成片：promo/out/heroes/013-liubang-baishe/liubang-baishe-h.mp4（不进仓库）；中间文件都在 promo/out/heroes/013-liubang-baishe/h/，不碰竖版的文件。
// 视频文件先在系统临时目录里生成，最后复制过来并整段解码检查（E 盘直接写会写坏，见 episode.mjs 的 checkVideo）。
// 做法同刘邦第五集横版（liubang-chaoyi-h.mjs）：桌面版网站、假鼠标、一镜到底；游戏图片、原文卡、地图、观点卡、结尾卡是合成时盖上去的。
// 原文卡、地图、观点卡盖在左边的时间轴上，右边的人物卡照常露出。番外篇：画面左下角一直标着小字“传说”（同竖版）。
// 旁白、原文都是定稿，这里只对照检查，不改。结尾卡用 episode.mjs 的新域名、标语和 endContact()。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import QRCode from 'qrcode';
import {
  HERE, PROMO, DIST, PAPER, CREDIT, VOLEAD, sleep, loadNarration, requireFiles, serveDist, openDesktop, DW as W, DH as H,
  makeTimeline, fracBefore, startScreencast, framesToVideo, renderPages, dataUrl, writeSubs, prependCover, copyChecked,
  siteQr, endContact,
} from './episode.mjs';
import { QUOTES, checkQuotes } from './liubang-baishe-quotes.mjs';
import { VIEW_LABEL, VIEW_ITEMS, checkView } from './liubang-baishe-view.mjs';

const SRC = path.join(PROMO, 'out', 'heroes', '013-liubang-baishe');
const OUT = path.join(SRC, 'h');
const VOICE = path.join(SRC, 'voice');   // 竖版做好的配音，直接复用
const IMG = path.join(PROMO, 'out', 'heroes', 'img', '149-bigskin-1.jpg');   // 官方图片（默认造型，横版 1920×882），不进仓库
const MAP = path.join(PROMO, 'out', 'heroes', 'maps', 'liubang-feng.png');
const FINAL = path.join(SRC, 'liubang-baishe-h.mp4');
const WORK = path.join(os.tmpdir(), 'xiagu-liubang-baishe-h');
const argv = process.argv.slice(2), STILL = argv.includes('--still');
const MUSIC = argv.includes('--music') ? argv[argv.indexOf('--music') + 1] : null;
const COVER_SEC = 1.6;   // 第一屏停留秒数（含 0.4 秒淡入正片），同竖版
for (const d of [path.join(OUT, 'stills'), WORK]) fs.mkdirSync(d, { recursive: true });
requireFiles([IMG, MAP, path.join(VOICE, 'timing.json'), path.join(DIST, 'zh', 'index.html')], '见本文件开头的用法');

/* ---------- 旁白、第一屏、片尾小字：对照定稿 ---------- */
const SHOTS = loadNarration(path.join(HERE, 'liubang-baishe.yaml'), '## 十三、', 13, '\n地图：');
const SEC = (() => { const md = fs.readFileSync(path.join(HERE, 'scripts.md'), 'utf8').replace(/\r\n/g, '\n'), i = md.indexOf('## 十三、'), j = md.indexOf('\n## ', i + 1); return md.slice(i, j < 0 ? undefined : j); })();
const END = '### 核实记录';
const TABLE = SEC.slice(0, SEC.indexOf('\n地图：'));
const notRead = TABLE.split('\n').filter(l => l.startsWith('|') && l.includes('不念')).map(l => l.split('|')[2].trim());
const [TITLE_ROW, SOURCES] = notRead;
if (TITLE_ROW !== '峡谷之外的真实历史 / 斩白蛇 / 一个写进史书的传说 / 番外 · 刘邦') { console.error('scripts.md 第十三篇的第一屏文字变了，先改本脚本的第一屏'); process.exit(1); }
if (!SOURCES || !SOURCES.startsWith('史实核对自：')) { console.error('scripts.md 第十三篇找不到结尾卡上的小字'); process.exit(1); }
const SHOT = Object.fromEntries(SHOTS.map(s => [s.id, s]));
const VO = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(VOICE, 'timing.json'), 'utf8')).shots.map(s => [s.id, s]));
for (const s of SHOTS) if (!VO[s.id]) { console.error('配音里缺少 ' + s.id + '，改了 liubang-baishe.yaml 要重新配音'); process.exit(1); }

/* ---------- 史书原文卡、观点卡：与竖版同一套（liubang-baishe-quotes.mjs、liubang-baishe-view.mjs），横版用一行的写法 ---------- */
checkQuotes(TABLE, SEC.slice(SEC.indexOf(END)));
checkView(SEC);
const MAPS_ON = [[['n04'], ['n04', '你们都走吧']], [['n10'], ['n10', '西晋的']]];   // 同竖版

/* ---------- 打开网站（桌面版） ---------- */
const { server, base: BASE } = await serveDist();
const dk = await openDesktop();
const { browser, page, cdp, cursor, glide, clickSel, bar, scrollCard, pointAt, expectSel, type } = dk;

// 结尾卡里的电脑画面：刘邦（网站上叫“汉高祖”）的关系图（先截下来，再回到首页开始录）
await page.goto(BASE + '/zh/#person/liu-bang', { waitUntil: 'networkidle' });
await page.waitForSelector('#river [data-p="liu-bang"]', { timeout: 15000 });
await sleep(1500);
await cursor(false);
await page.screenshot({ path: path.join(OUT, 'focus.png') });
await page.goto('about:blank');
await page.goto(BASE + '/zh/', { waitUntil: 'networkidle' });
await page.waitForSelector('#river g', { timeout: 15000 });
await sleep(1500);
await cursor(false);

const tl = makeTimeline({ shot: SHOT, vo: VO, still: STILL, stillDir: path.join(OUT, 'stills'), page });
const { mark, snap } = tl;
const PEOPLE = ['xiao-he', 'fan-kuai', 'cao-shen', 'zhou-bo', 'lv-zhi'];   // n09 鼠标在时间轴上走一遍的人（看得到的才去）

async function act() {
  // 1. 游戏图片（合成时盖在上面），网站停在全貌
  await mark('n01');

  // 2. “先说清楚……它是个传说”：搜索“刘邦”，点第一条（网站上叫“汉高祖”）
  await mark('n02');
  await cursor(true); await sleep(200);
  await clickSel('#find', null, 600); await sleep(300);
  await type('刘邦', 200);
  await sleep(350); await snap('02a-search');
  await clickSel('.search .s-row[data-id="liu-bang"]', 110, 450); await sleep(1100);
  await expectSel('person/liu-bang');
  await dk.measure();
  await sleep(200); await snap('02-liubang');

  // 3. 亭长押送役徒：鼠标指着卡片上的“泗水亭长”
  await mark('n03');
  await sleep(150); await pointAt('泗水亭长', 800); await snap('03-tingzhang');

  // 4–7. 地图（丰邑）、放走役徒、斩蛇、老妇人、心独喜：网站不动，地图和原文卡轮换
  for (const id of ['n04', 'n05', 'n06', 'n07']) { await mark(id); await snap(id.slice(1)); }

  // 8. 起兵当沛公：鼠标指着“立他为沛公”
  await mark('n08');
  await sleep(150); await pointAt('立他为沛公', 800); await snap('08-peigong');

  // 9. “赤帝”改口：鼠标在时间轴上依次移到萧何、樊哙、曹参、周勃、吕后的生卒条上
  await mark('n09');
  await tl.until(0.1);
  for (const id of PEOPLE) {
    let b = null; try { b = await bar(id); } catch (_) { b = null; }
    if (!b || b.x2 - b.x1 < 40 || b.y < 105 || b.y > H - 60) { console.log('注意：时间轴上看不全 ' + id); continue; }
    await glide(b.x1 + Math.min(120, (b.x2 - b.x1) / 2), b.y, 900); await sleep(1200);
  }
  await snap('09');

  // 10–13. 地图、《续汉书》原文卡、观点卡、结尾卡：网站不动
  for (const id of ['n10', 'n11', 'n12', 'n13']) { await mark(id); await snap(id.slice(1)); }
  await mark(null);
}

/* ---------- 录像 ---------- */
const frames = STILL ? null : await startScreencast(cdp, W, H);
tl.t0 = Date.now();
try { await act(); } catch (e) { console.error('录制中断：', e.message); await page.screenshot({ path: path.join(OUT, 'stills', 'error.png') }); await browser.close(); server.close(); process.exit(1); }
const TOTAL = (Date.now() - tl.t0) / 1000;
if (!STILL) await cdp.send('Page.stopScreencast');
await browser.close(); server.close();
const marks = tl.marks, at = tl.at;

/* ---------- 各张底图：用浏览器画（1920×1080） ---------- */
// 官方横版图 1920×882，放大到 1080 高（2351 宽），左移 IMGX：刘邦的脸在原图 x 1270 一带，左移后在画面约 x 1330，左边压暗放字（同第一集横版）
const IMGX = 230, IMGW = Math.round(1920 * H / 882), DX = dk.detailX;
const KAI = "'STKaiti','KaiTi',serif";
const qr = await QRCode.toDataURL(siteQr('liu-bang'), { errorCorrectionLevel: 'Q', margin: 2, width: 720, color: { dark: '#1B2A31', light: '#FFFFFF' } });
const SHADE = `<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(13,18,22,.94) 0,rgba(13,18,22,.8) 36%,rgba(13,18,22,0) 62%)"></div>`;
// 系列标题——“朱红印章”刊头（项目方 2026-11-28 选定）
const SERIF = "'Noto Serif SC','Source Han Serif SC','SimSun',serif";
const SERIES = `<div style="position:absolute;left:108px;top:128px;display:flex;align-items:center;font-family:${SERIF};white-space:nowrap">`
  + `<span style="font-size:58px;font-weight:500;letter-spacing:12px;color:#e8dcc0;text-shadow:0 4px 16px rgba(0,0,0,.6)">峡谷之外的</span>`
  + `<span style="margin-left:8px;padding:6px 10px 8px 22px;background:#b3392b;border-radius:4px;font-size:62px;font-weight:900;letter-spacing:12px;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.35)">真实历史</span></div>`;
const CREDIT_TAG = `<div style="position:absolute;right:30px;bottom:24px;font-size:24px;letter-spacing:1px;color:rgba(241,236,224,.85)">${CREDIT}</div>`;
// 文字卡：盖在左边的时间轴上（顶栏、右边的人物卡照常露出），底下留给字幕；出处上方一行小字（“传说 · 《史记》所记”等）。
const quoteHtml = q => `<body style="background:transparent">
  <div style="position:absolute;left:90px;width:${DX - 180}px;top:200px;box-sizing:border-box;padding:46px 60px 54px;border-radius:26px;background:#fbf7ee;border:2px solid #d9cdb4;box-shadow:0 14px 40px rgba(27,42,49,.28)">
    <div style="display:inline-block;padding:3px 16px 5px;border-radius:30px;background:#b3392b;font:400 26px 'Microsoft YaHei';letter-spacing:3px;color:#fff">${q.tag}</div>
    <div style="margin-top:14px;font:700 32px 'Microsoft YaHei';letter-spacing:4px;color:#8a5a2b">${q.book}</div>
    <div style="margin-top:26px;font:400 66px/1.55 ${KAI};color:#1B2A31;letter-spacing:3px">${(q.hl ? q.hl.replace(/\//g, '<br>') : q.h).replace(/【/g, '<b style="color:#C4472D">').replace(/】/g, '</b>')}</div>
  </div></body>`;
// 地图：盖在左边的时间轴上（同韩信第一篇横版）
const mapHtml = `<body style="background:transparent">
  <img src="${dataUrl(MAP)}" style="position:absolute;left:${Math.round((DX - 1080) / 2)}px;top:84px;width:1080px;border-radius:22px;box-shadow:0 14px 40px rgba(27,42,49,.22);border:2px solid #d9cdb4"></body>`;
// 观点卡：深色整块，盖住左边的时间轴；左上角注明出处，不标“原文”（同竖版）
const VL = 90, VW_ = DX - 180, VT = 150, VB = 900;
const gold = s => s.replace(/【/g, '<span style="color:#f2c96b">').replace(/】/g, '</span>');
const viewHtml = `<body style="background:transparent;font-family:'Microsoft YaHei';color:#f1ece0">
  <div style="position:absolute;left:${VL}px;width:${VW_}px;top:${VT}px;height:${VB - VT}px;border-radius:30px;background:#1f2e35;box-shadow:0 18px 50px rgba(27,42,49,.35)">
    <div style="position:absolute;left:40px;top:30px;padding:8px 24px;border-radius:40px;border:2px solid rgba(242,201,107,.65);font-size:28px;letter-spacing:1px;color:#f2c96b">${VIEW_LABEL}</div>
  </div></body>`;
const itemHtml = x => `<body style="background:transparent;font-family:'Microsoft YaHei';color:#f1ece0">
  <div style="position:absolute;left:${VL + 30}px;width:${VW_ - 60}px;top:${x.hTop}px;text-align:center;white-space:nowrap;${x.hStyle}">${gold(x.v.replace(/\//g, ''))}</div></body>`;
// 左下角的“传说”（番外篇，网站画面上一直标着；放在时间轴左下的空处，不压人物卡和底下的图例；第一屏、开头、结尾卡盖住它）
const badgeHtml = `<body style="background:transparent"><div style="position:absolute;left:28px;bottom:64px;padding:4px 14px 6px 20px;border:3px solid #b3392b;border-radius:8px;font:700 32px ${KAI};letter-spacing:8px;color:#b3392b;background:rgba(251,247,238,.9)">传说</div></body>`;
const pages = {
  mapcard: mapHtml,
  view: viewHtml,
  badge: badgeHtml,
  // 第一屏：横图铺满，人物偏右，左边压暗放字；大标题分两行“斩白蛇 / 一个写进史书的传说”，后一行金色（同竖版）。
  // 后一行 9 个字，用 96 像素，右端在 x 1000 左右，不压脸；前一行只有 3 个字，用大一号的字
  cover: `<body style="background:#0d1216;color:#fff;font-family:'Microsoft YaHei';overflow:hidden">
    <img src="${dataUrl(IMG)}" style="position:absolute;left:-${IMGX}px;top:0;height:${H}px">${SHADE}
    ${SERIES}
    <div style="position:absolute;left:100px;top:300px;text-shadow:0 6px 30px rgba(0,0,0,.7)">
      <div style="font:700 140px/1.2 ${KAI};letter-spacing:22px">斩白蛇</div>
      <div style="margin-top:6px;font:700 96px/1.25 ${KAI};letter-spacing:4px;color:#f2c96b">一个写进史书的传说</div></div>
    <div style="position:absolute;left:112px;top:670px;font-size:36px;letter-spacing:10px;color:rgba(241,236,224,.75)">番外 · 刘邦</div>
    ${CREDIT_TAG}
  </body>`,
  // 开头：盖在推近的游戏图片上的字。系列标题、出处和第一屏同一位置；大字换成一行集标题，下方留给第一句旁白的字幕
  intro: `<body style="background:transparent;color:#fff;font-family:'Microsoft YaHei'">${SHADE}
    <div style="position:absolute;left:0;right:0;bottom:0;height:260px;background:linear-gradient(transparent,rgba(13,18,22,.8))"></div>
    ${SERIES}
    <div style="position:absolute;left:110px;top:262px;font:700 52px ${KAI};letter-spacing:6px;color:#f1ece0;text-shadow:0 3px 14px rgba(0,0,0,.6)">番外 · 斩白蛇：一个写进史书的传说</div>
    ${CREDIT_TAG}
  </body>`,
  // 结尾卡：左边电脑画面（刘邦的关系图），右边二维码、网址、标语（endContact）；下面小字是核实过的史料（只显示、不念）
  end: `<body style="background:radial-gradient(circle at 30% 40%,#f7f3ea 0,${PAPER} 55%,#e4dccb 100%);font-family:'Microsoft YaHei';color:#1B2A31">
    <div style="position:absolute;left:0;right:0;top:44px;text-align:center;font:700 34px 'Microsoft YaHei';letter-spacing:6px;color:#8a5a2b">峡谷之外 · 刘邦</div>
    <div style="position:absolute;left:110px;top:150px;width:900px;height:506px;padding:14px;border-radius:22px;background:#1B2A31;box-shadow:0 26px 60px rgba(27,42,49,.3)">
      <img src="${dataUrl(path.join(OUT, 'focus.png'))}" style="width:100%;height:100%;display:block;border-radius:10px"></div>
    <div style="position:absolute;left:500px;top:684px;width:120px;height:26px;background:#1B2A31;border-radius:0 0 8px 8px"></div>
    <div style="position:absolute;left:1110px;top:150px">
      <div style="font:400 112px ${KAI};letter-spacing:.14em;line-height:1.1">历史长河</div>
      <div style="margin-top:10px;font-size:36px;color:#55676C;letter-spacing:.1em">一张图，看懂各国历史</div>
      ${endContact(qr, '扫码看刘邦的关系图', 40)}
    </div>
    <div style="position:absolute;left:60px;right:60px;top:800px;text-align:center;font-size:26px;line-height:1.5;color:#5f6c6f">${SOURCES}</div>
  </body>`,
};
QUOTES.forEach((q, i) => { pages['quote' + i] = quoteHtml(q); });
VIEW_ITEMS.forEach((x, i) => { pages['item' + i] = itemHtml(x); });
await renderPages(pages, OUT, ['end', 'cover'], W, H);
if (STILL) {
  const ins = ['view.png', ...VIEW_ITEMS.map((_, i) => `item${i}.png`)].map(f => path.join(OUT, f));
  let f = `color=c=0x${PAPER.slice(1)}:s=${W}x${H}[bg];[bg][0:v]overlay`;
  VIEW_ITEMS.forEach((_, i) => { f += `[s${i}];[s${i}][${i + 1}:v]overlay`; });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...ins.flatMap(x => ['-i', x]), '-filter_complex', f, '-frames:v', '1', path.join(OUT, 'stills', 'view-full.png')]);
  console.log('截图在', path.join(OUT, 'stills'), '；底图、文字卡在', OUT); process.exit(0);
}

console.log(`录制 ${TOTAL.toFixed(1)}s，${frames.length} 帧`);
fs.writeFileSync(path.join(OUT, 'marks.json'), JSON.stringify({ total: TOTAL, marks }, null, 1));
framesToVideo(frames, TOTAL, WORK, 'screen.mp4', W, H);

/* ---------- 开头的游戏图片：铺满画面（位置同第一屏），朝人物的脸缓慢推近 ---------- */
const introLen = at('n02') + 0.6, N = Math.round(introLen * 30);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-framerate', '30', '-t', introLen.toFixed(3), '-i', IMG, '-i', path.join(OUT, 'intro.png'), '-filter_complex',
  `[0:v]scale=${IMGW}:${H}:flags=lanczos,crop=${W}:${H}:${IMGX}:0,scale=${W * 2}:${H * 2}:flags=lanczos,`
  + `zoompan=z='1+0.08*on/${N}':x='iw*0.69-(iw/zoom*0.69)':y='ih*0.27-(ih/zoom*0.27)':d=1:s=${W}x${H}:fps=30[fg];`
  + `[fg][1:v]overlay=0:0,format=yuv420p`,
  '-t', introLen.toFixed(3), '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', path.join(WORK, 'intro.mp4')]);

/* ---------- 字幕：断句和对时同竖版；横版放在画面下方正中 ---------- */
writeSubs({ marks, shot: SHOT, vo: VO, voiceDir: VOICE, total: TOTAL, outDir: OUT, introId: 'n01', landscape: true });

/* ---------- 各层（原文卡、地图、观点卡）的出现、消失时间：同竖版 ---------- */
const tOf = ([id, snip]) => (snip ? at(id) + VOLEAD + VO[id].dur * fracBefore(SHOT[id].say, snip) - 0.15 : at(id));
const tEnd = at('n13') - 0.1, tView = at('n12');
const upper = [
  ...QUOTES.map((q, i) => ({ png: `quote${i}.png`, a: tOf(q.on), off: q.off && tOf(q.off) - 0.1, log: `${q.book}  ${q.h.replace(/[【】]/g, '')}` })),
  ...MAPS_ON.map(([on]) => ({ png: 'mapcard.png', a: tOf(on), log: '地图 liubang-feng' })),
].sort((p, q) => p.a - q.a);
const layers = [];
upper.forEach((l, i) => {
  const nx = upper[i + 1], cross = !l.off && !!nx;
  const b = l.off || (nx ? nx.a : tView + 0.2);
  layers.push({ png: l.png, a: l.a, fin: 0.3, o: cross ? b : b - 0.3, fout: 0.3, log: l.log });
});
layers.push({ png: 'view.png', a: tView, fin: 0.4, o: tEnd + 0.4, fout: 0.1, log: '观点卡' });
VIEW_ITEMS.forEach((x, i) => layers.push({ png: `item${i}.png`, a: x.on ? tOf(x.on) : tView, fin: 0.25, o: tEnd + 0.4, fout: 0.1, log: '  ' + x.v.replace(/[/【】]/g, '') }));
layers.sort((p, q) => p.a - q.a);
fs.writeFileSync(path.join(OUT, 'quotes.txt'), layers.map(l => `${l.a.toFixed(2)} → ${(l.o + l.fout).toFixed(2)}  ${l.log}`).join('\n'));

/* ---------- 合成 ---------- */
// 输入：0 录屏，1 开头，2 结尾卡，3 角上的“传说”，4… 各层，再后是旁白，最后是音乐
const T = TOTAL.toFixed(3), tIntro = at('n02') - 0.15;
const args = ['-y', '-loglevel', 'error', '-i', path.join(WORK, 'screen.mp4'), '-i', path.join(WORK, 'intro.mp4'),
  '-loop', '1', '-framerate', '30', '-t', T, '-i', 'end.png', '-loop', '1', '-framerate', '30', '-t', T, '-i', 'badge.png'];
layers.forEach(l => args.push('-loop', '1', '-framerate', '30', '-t', (l.o + l.fout - l.a + 0.2).toFixed(3), '-i', l.png));
const Q0 = 4, A0 = Q0 + layers.length;
marks.forEach(m => args.push('-i', path.join(VOICE, VO[m.id].file)));
if (MUSIC) args.push('-i', path.resolve(MUSIC));
let vf = `[0:v]fps=30,format=yuv420p[a0];[a0][3:v]overlay=0:0[a];`
  + `[1:v]format=rgba,fade=out:st=${tIntro.toFixed(3)}:d=0.45:alpha=1[in];[a][in]overlay=0:0:eof_action=pass[q0];`;
layers.forEach((l, i) => {
  vf += `[${Q0 + i}:v]format=rgba,setpts=PTS+${l.a.toFixed(3)}/TB,fade=in:st=${l.a.toFixed(3)}:d=${l.fin}:alpha=1,fade=out:st=${l.o.toFixed(3)}:d=${l.fout}:alpha=1[qq${i}];`
    + `[q${i}][qq${i}]overlay=0:0:eof_action=pass:enable='between(t,${l.a.toFixed(3)},${(l.o + l.fout).toFixed(3)})'[q${i + 1}];`;
});
vf += `[2:v]format=rgba,fade=in:st=${tEnd.toFixed(3)}:d=0.5:alpha=1[end];[q${layers.length}][end]overlay=0:0,subtitles=subs.ass,`
  + `fade=out:st=${(TOTAL - 0.8).toFixed(3)}:d=0.8,format=yuv420p[v]`;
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
copyChecked(path.join(WORK, 'final.mp4'), FINAL);
fs.rmSync(WORK, { recursive: true, force: true });
console.log('成片：', FINAL, FULL + 's');
