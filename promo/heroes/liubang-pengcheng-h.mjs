// 《峡谷之外》刘邦彭城一篇·横版（1920×1080）《保护队友的刘邦，把自己孩子推下车》：内容、旁白、配音、史书原文卡与竖版（liubang-pengcheng.mjs）相同，网站画面换成桌面版。
// 用法：node promo/heroes/liubang-pengcheng-h.mjs [--still] [--music <音乐文件>]
//   先做两件事：仓库根目录 npm run build；配音沿用竖版的（promo/out/heroes/008-liubang-pengcheng/voice/，见 liubang-pengcheng.yaml 开头）。
//   --still：不录像，每段结束截一张图到 promo/out/heroes/008-liubang-pengcheng/h/stills/，同时画出第一屏、原文卡、结尾卡，用来检查位置。
// 成片：promo/out/heroes/008-liubang-pengcheng/liubang-pengcheng-h.mp4（不进仓库）；中间文件都在 promo/out/heroes/008-liubang-pengcheng/h/，不碰竖版的文件。
// 视频文件先在系统临时目录里生成，最后复制过来并整段解码检查（E 盘直接写会偶尔写坏，见 episode.mjs 的 checkVideo）。
// 做法同韩信“胯下之辱”横版（hanxin-kuaxia-h.mjs）、“多多益善”横版（hanxin-duoduo-h.mjs）：桌面版网站、假鼠标、一镜到底；
// 游戏图片、原文卡、结尾卡是合成时盖上去的。原文卡盖在左边的时间轴上，右边的人物卡照常露出。旁白、原文都是定稿，这里只对照检查，不改。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import QRCode from 'qrcode';
import {
  HERE, PROMO, DIST, PAPER, CREDIT, VOLEAD, sleep, loadNarration, requireFiles, serveDist, openDesktop, DW as W, DH as H,
  makeTimeline, fracBefore, startScreencast, framesToVideo, renderPages, dataUrl, writeSubs, prependCover, copyChecked,
} from './episode.mjs';

const SRC = path.join(PROMO, 'out', 'heroes', '008-liubang-pengcheng');
const OUT = path.join(SRC, 'h');
const VOICE = path.join(SRC, 'voice');   // 竖版做好的配音，直接复用
const IMG = path.join(PROMO, 'out', 'heroes', 'img', '149-bigskin-1.jpg');   // 官方图片（默认造型，横版 1920×882），不进仓库
const FINAL = path.join(SRC, 'liubang-pengcheng-h.mp4');
const WORK = path.join(os.tmpdir(), 'xiagu-liubang-pengcheng-h');
const argv = process.argv.slice(2), STILL = argv.includes('--still');
const MUSIC = argv.includes('--music') ? argv[argv.indexOf('--music') + 1] : null;
const URL_QR = 'https://lishi.alz-ai.cn/zh/#person/liu-bang', URL_SHOW = 'lishi.alz-ai.cn';
const COVER_SEC = 1.6;   // 第一屏停留秒数（含 0.4 秒淡入正片），同竖版
for (const d of [path.join(OUT, 'stills'), WORK]) fs.mkdirSync(d, { recursive: true });
requireFiles([IMG, path.join(VOICE, 'timing.json'), path.join(DIST, 'zh', 'index.html')], '见本文件开头的用法');

/* ---------- 旁白、第一屏、片尾小字：对照定稿 ---------- */
// 第八篇“地图：不配”写在表格前面，所以用表格后面的“### 核实记录”截出表格
const END = '### 核实记录';
const SHOTS = loadNarration(path.join(HERE, 'liubang-pengcheng.yaml'), '## 八、', 14, END);
const SEC = (() => { const md = fs.readFileSync(path.join(HERE, 'scripts.md'), 'utf8').replace(/\r\n/g, '\n'), i = md.indexOf('## 八、'), j = md.indexOf('\n---', i); return md.slice(i, j < 0 ? undefined : j); })();
const notRead = SEC.slice(0, SEC.indexOf(END)).split('\n').filter(l => l.startsWith('|') && l.includes('不念')).map(l => l.split('|')[2].trim());
const [TITLE_ROW, SOURCES] = notRead;
if (TITLE_ROW !== '峡谷之外的真实历史 / 保护队友的刘邦 / 把自己孩子推下车 / 刘邦') { console.error('scripts.md 第八篇的第一屏文字变了，先改本脚本的第一屏'); process.exit(1); }
if (!SOURCES || !SOURCES.startsWith('史实核对自：')) { console.error('scripts.md 第八篇找不到结尾卡上的小字'); process.exit(1); }
const SHOT = Object.fromEntries(SHOTS.map(s => [s.id, s]));
const VO = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(VOICE, 'timing.json'), 'utf8')).shots.map(s => [s.id, s]));
for (const s of SHOTS) if (!VO[s.id]) { console.error('配音里缺少 ' + s.id + '，改了 liubang-pengcheng.yaml 要重新配音'); process.exit(1); }

/* ---------- 史书原文的文字卡 ---------- */
// 原文卡与竖版（liubang-pengcheng.mjs）同一套，出现时机也相同；横版卡宽，原文都放得下一行，去掉了竖版的手动换行（/）。
// on：在哪一段、念到哪几个字时出现（不给字就是这一段一开始）；一直显示到下一张出现，或 off 那一段开始。
// book：卡上标的书名。text 里【】括起来的字用红色突出，/ 是手动换行；去掉【】和 / 后必须是核实记录里那一篇的原话（单引号换成了双引号）。
// 每张卡的原文照 scripts.md 第八篇“画面”一栏；最后一段“推孩子下车的是刘邦……”是归纳，不配原文卡。
const XY = '《史记》项羽本纪原文', FL = '《史记》樊郦滕灌列传原文';
const QUOTES = [
  { on: ['n03'], book: XY, text: '收其【货宝美人】，【日置酒高会】' },
  { on: ['n04'], book: XY, text: '自以【精兵三万人】' },
  { on: ['n04', '到中午'], book: XY, text: '【日中】，【大破汉军】', off: 'n05' },
  { on: ['n05', '河水都被'], book: XY, text: '睢水为之【不流】', off: 'n06' },
  { on: ['n06', '忽然西北'], book: XY, text: '于是【大风从西北而起】', off: 'n07' },
  { on: ['n07', '半路上'], book: XY, text: '汉王道逢得【孝惠、鲁元】，【乃载行】' },
  { on: ['n08', '把两个孩子'], book: XY, text: '【推堕】孝惠、鲁元【车下】' },
  { on: ['n09', '跳下车'], book: XY, text: '滕公常下【收载之】。【如是者三】' },
  { on: ['n10'], book: XY, text: '【虽急不可以驱，柰何弃之？】' },
  { on: ['n11', '刘邦气得'], book: FL, text: '汉王怒，行【欲斩婴者十余】', off: 'n12' },
  { on: ['n12', '赏给他'], book: FL, text: '乃赐婴县北第第一，曰“【近我】”', off: 'n13' },
];
{
  // 核实记录里两段原文：《项羽本纪》一段、《樊郦滕灌列传》一段（各占一行）。卡上的字要在标的那一篇里找得到
  const rec = SEC.slice(SEC.indexOf(END)).replace(/[‘’]/g, m => (m === '‘' ? '“' : '”')).split('\n');
  const para = { [XY]: rec.filter(l => l.startsWith('《项羽本纪》这一段原文')).join('\n'), [FL]: rec.filter(l => l.startsWith('《樊郦滕灌列传》')).join('\n') };
  if (!para[XY] || !para[FL]) { console.error('scripts.md 第八篇核实记录里找不到《项羽本纪》或《樊郦滕灌列传》的原文段'); process.exit(1); }
  for (const q of QUOTES) {
    const plain = q.text.replace(/[【】/]/g, '');
    if (!para[q.book].includes(plain)) { console.error(`文字卡上的原文在核实记录的${q.book.replace('原文', '')}一段里找不到：` + plain); process.exit(1); }
  }
  console.log(`文字卡 ${QUOTES.length} 张，原文和出处都与核实记录一致`);
}

/* ---------- 打开网站（桌面版） ---------- */
const { server, base: BASE } = await serveDist();
const dk = await openDesktop();
const { browser, page, cdp, cursor, glide, click, clickSel, bar, wheel, link, scrollCard, pointAt, expectSel, type } = dk;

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
// 从事件卡返回：卡片回到开头，点左上角“返回”
async function back(id) {
  await scrollCard(null, 300); await sleep(100);
  await clickSel('#detail .d-back', 50, 500); await sleep(750);
  await expectSel('person/' + id);
}
// 时间轴上点某人的生卒条（露在外面的那一段靠左处）
async function clickBar(id, ms = 900) {
  const b = await bar(id); if (b.x2 - b.x1 < 40) throw new Error(id + ' 的生卒条在屏幕外');
  await click(b.x1 + Math.min(80, (b.x2 - b.x1) / 2), b.y, ms); await sleep(800);
  await expectSel('person/' + id);
}
// 刘邦的关系图上要有吕后、刘盈（汉惠帝）、项羽；没有就停（网站数据不在这里改）
async function checkGraph() {
  const has = await page.evaluate(ids => ids.map(id => !!document.querySelector(`#river [data-p="${id}"]`)), ['lv-zhi', 'liu-ying', 'xiang-yu']);
  const miss = ['吕后', '汉惠帝', '项羽'].filter((_, i) => !has[i]);
  if (miss.length) throw new Error('刘邦的关系图上没有：' + miss.join('、'));
}
const FOUR = ['liu-bang', 'lv-zhi', 'liu-ying', 'xiang-yu'], FOUR_N = ['汉高祖', '吕后', '汉惠帝', '项羽'];

async function act() {
  // 1. 游戏图片（合成时盖在上面），网站停在全貌
  await mark('n01');

  // 2. 搜索“刘邦”，点第一条（网站上叫“汉高祖”）：时间轴飞到秦汉之际，右边出人物卡；
  //    在卡片里点事件“楚汉相争”，卡片滚到“汉二年春，刘邦率诸侯军东进……攻入彭城”，鼠标指着
  await mark('n02');
  await cursor(true); await sleep(200);
  await clickSel('#find', null, 600); await sleep(300);
  await type('刘邦', 200);
  await sleep(350); await snap('02a-search');
  await clickSel('.search .s-row[data-id="liu-bang"]', 110, 450); await sleep(1100);
  await expectSel('person/liu-bang');
  await dk.measure();
  await checkGraph();
  await sleep(300);
  await scrollCard('sel:[data-goe="chuhan"]', 700, 380); await sleep(150);
  await clickSel('#detail [data-goe="chuhan"]', 90, 600); await sleep(800);
  await expectSel('event/chuhan');
  await sleep(150); await scrollCard('汉二年春', 1100, 60); await pointAt('攻入彭城', 700); await snap('02-chuhan');

  // 3–4. 财宝美人、三万精兵：卡片不动，原文卡轮换
  await mark('n03'); await snap('03');
  await mark('n04'); await snap('04');

  // 5. 睢水：鼠标指着“被挤入睢水而死的就有十余万人”
  await mark('n05');
  await sleep(150); await pointAt('被挤入睢水而死', 800); await snap('05-suishui');
  // 6. 大风：卡片不动
  await mark('n06'); await snap('06');

  // 7. 人物卡：吕后。返回汉高祖，在时间轴上点吕后，卡片滚到“生惠帝和鲁元公主。楚汉相争时，项羽把刘邦的父母妻子扣在军中作人质”
  await mark('n07');
  await back('liu-bang');
  await clickBar('lv-zhi', 900);
  await sleep(200); await scrollCard('生惠帝和鲁元公主', 1100, 60); await pointAt('扣在军中作人质', 700); await snap('07-lvhou');

  // 8–11. 推下车、滕公抱回、“柰何弃之”、十几次要杀他：网站上没有，卡片不动，原文卡轮换
  await mark('n08'); await snap('08');
  await mark('n09'); await snap('09');
  await mark('n10'); await snap('10');
  await mark('n11'); await snap('11');

  // 12. 人物卡：刘盈（网站上叫“汉惠帝”）。在吕后的时间轴上点汉惠帝，鼠标指着“汉高祖刘邦与吕后之子”
  await mark('n12');
  await sleep(150);
  await clickBar('liu-ying', 900);
  await sleep(200); await pointAt('汉高祖刘邦与吕后之子', 700); await snap('12-huidi');

  // 13. 在汉惠帝的时间轴上点汉高祖：刘邦、吕后、汉惠帝、项羽在同一屏，连线都连在他身上；
  //     滚轮略放大，鼠标依次指吕后、汉惠帝、项羽三条线
  await mark('n13');
  await sleep(150);
  await clickBar('liu-bang', 900);
  await checkGraph();
  { const ps = await Promise.all(['lv-zhi', 'liu-ying', 'xiang-yu'].map(id => link(id)));
    const cx = ps.reduce((s, p) => s + p[0], 0) / 3, cy = ps.reduce((s, p) => s + p[1], 0) / 3;
    await glide(cx, cy, 700); await sleep(100); await wheel(-140, 1000); }
  await sleep(150);
  for (const id of ['lv-zhi', 'liu-ying', 'xiang-yu']) { const p = await link(id); await glide(p[0], p[1], 650); await sleep(350); }
  {
    const r = await Promise.all(FOUR.map(id => bar(id)));
    r.forEach((b, i) => { if (b.x2 - b.x1 < 60 || b.y < 120 || b.y > H - 60) console.log('注意：同屏那一幕', FOUR_N[i], '露得不全', JSON.stringify(b)); });
  }
  await snap('13-siren');

  // 14. 结尾卡（合成时盖在上面）
  await mark('n14');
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
// 官方横版图 1920×882，放大到 1080 高（2351 宽），左移 IMGX：刘邦的脸在原图 x 1270 一带，左移后在画面约 x 1330，左边压暗放字
const IMGX = 230, IMGW = Math.round(1920 * H / 882), DX = dk.detailX;
const KAI = "'STKaiti','KaiTi',serif";
const qr = await QRCode.toDataURL(URL_QR, { errorCorrectionLevel: 'Q', margin: 2, width: 720, color: { dark: '#1B2A31', light: '#FFFFFF' } });
const SHADE = `<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(13,18,22,.94) 0,rgba(13,18,22,.8) 36%,rgba(13,18,22,0) 62%)"></div>`;
// 系列标题（第一屏和开头同一位置）——“朱红印章”刊头，项目方 2026-11-28 从三种样张里选定：
// 系列名用宋体（主标题是楷体），“峡谷之外的”浅米色，“真实历史”白字反衬在朱红色的印章块里。
// 这样系列名和主标题字体、处理方式都不同，一眼分得出哪个是系列、哪个是这一集
const SERIF = "'Noto Serif SC','Source Han Serif SC','SimSun',serif";
const SERIES = `<div style="position:absolute;left:108px;top:128px;display:flex;align-items:center;font-family:${SERIF};white-space:nowrap">`
  + `<span style="font-size:58px;font-weight:500;letter-spacing:12px;color:#e8dcc0;text-shadow:0 4px 16px rgba(0,0,0,.6)">峡谷之外的</span>`
  + `<span style="margin-left:8px;padding:6px 10px 8px 22px;background:#b3392b;border-radius:4px;font-size:62px;font-weight:900;letter-spacing:12px;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.35)">真实历史</span></div>`;
const CREDIT_TAG = `<div style="position:absolute;right:30px;bottom:24px;font-size:24px;letter-spacing:1px;color:rgba(241,236,224,.85)">${CREDIT}</div>`;
// 文字卡：盖在左边的时间轴上（顶栏、右边的人物卡照常露出），底下留给字幕
const quoteHtml = q => `<body style="background:transparent">
  <div style="position:absolute;left:90px;width:${DX - 180}px;top:${q.top || 200}px;box-sizing:border-box;padding:46px 60px 54px;border-radius:26px;background:#fbf7ee;border:2px solid #d9cdb4;box-shadow:0 14px 40px rgba(27,42,49,.28)">
    <div style="font:700 32px 'Microsoft YaHei';letter-spacing:4px;color:#8a5a2b">${q.book}</div>
    <div style="margin-top:26px;font:400 66px/1.55 ${KAI};color:#1B2A31;letter-spacing:3px">${q.text.replace(/\//g, '<br>').replace(/【/g, '<b style="color:#C4472D">').replace(/】/g, '</b>')}</div>
  </div></body>`;
const pages = {
  // 第一屏：照样张 title-h.png。横图铺满，人物偏右，左边压暗放字；大标题分两行“保护队友的刘邦 / 把自己孩子推下车”，后一行金色（同竖版）。
  // 一行 8 个字，字号从 124 改为 104 像素，最长一行右端在 x 980 左右，不压脸
  cover: `<body style="background:#0d1216;color:#fff;font-family:'Microsoft YaHei';overflow:hidden">
    <img src="${dataUrl(IMG)}" style="position:absolute;left:-${IMGX}px;top:0;height:${H}px">${SHADE}
    ${SERIES}
    <div style="position:absolute;left:100px;top:330px;font:700 104px/1.3 ${KAI};letter-spacing:6px;text-shadow:0 6px 30px rgba(0,0,0,.7)">保护队友的刘邦<br><span style="color:#f2c96b">把自己孩子推下车</span></div>
    <div style="position:absolute;left:112px;top:640px;font-size:36px;letter-spacing:10px;color:rgba(241,236,224,.75)">刘邦</div>
    ${CREDIT_TAG}
  </body>`,
  // 开头：盖在推近的游戏图片上的字。系列标题、出处和第一屏同一位置；大字换成一行集标题，下方留给第一句旁白的字幕
  intro: `<body style="background:transparent;color:#fff;font-family:'Microsoft YaHei'">${SHADE}
    <div style="position:absolute;left:0;right:0;bottom:0;height:260px;background:linear-gradient(transparent,rgba(13,18,22,.8))"></div>
    ${SERIES}
    <div style="position:absolute;left:110px;top:262px;font:700 52px ${KAI};letter-spacing:6px;color:#f1ece0;text-shadow:0 3px 14px rgba(0,0,0,.6)">保护队友的刘邦，把自己孩子推下车</div>
    ${CREDIT_TAG}
  </body>`,
  // 结尾卡：左边电脑画面（刘邦的关系图），右边二维码和网址；下面小字是核实过的史料（只显示、不念）
  end: `<body style="background:radial-gradient(circle at 30% 40%,#f7f3ea 0,${PAPER} 55%,#e4dccb 100%);font-family:'Microsoft YaHei';color:#1B2A31">
    <div style="position:absolute;left:0;right:0;top:44px;text-align:center;font:700 34px 'Microsoft YaHei';letter-spacing:6px;color:#8a5a2b">峡谷之外 · 刘邦</div>
    <div style="position:absolute;left:110px;top:150px;width:900px;height:506px;padding:14px;border-radius:22px;background:#1B2A31;box-shadow:0 26px 60px rgba(27,42,49,.3)">
      <img src="${dataUrl(path.join(OUT, 'focus.png'))}" style="width:100%;height:100%;display:block;border-radius:10px"></div>
    <div style="position:absolute;left:500px;top:684px;width:120px;height:26px;background:#1B2A31;border-radius:0 0 8px 8px"></div>
    <div style="position:absolute;left:1110px;top:150px">
      <div style="font:400 112px ${KAI};letter-spacing:.14em;line-height:1.1">历史长河</div>
      <div style="margin-top:10px;font-size:36px;color:#55676C;letter-spacing:.1em">一张图，看懂各国历史</div>
      <div style="display:flex;align-items:center;gap:36px;margin-top:40px">
        <div style="width:250px;height:250px;padding:10px;background:#fff;border-radius:16px;box-shadow:0 10px 30px rgba(27,42,49,.18);box-sizing:border-box"><img src="${qr}" style="width:100%;height:100%;display:block"></div>
        <div style="font-size:50px;font-weight:700">${URL_SHOW}<div style="margin-top:14px;font-size:30px;font-weight:400;color:#55676C;letter-spacing:.06em">扫码看刘邦的关系图</div>
          <div style="display:inline-block;margin-top:20px;padding:8px 22px;border-radius:40px;background:#C4472D;color:#fff;font-size:26px;font-weight:400;letter-spacing:.08em">电脑手机都能看 · 免费开放</div></div>
      </div>
    </div>
    <div style="position:absolute;left:60px;right:60px;top:800px;text-align:center;font-size:26px;line-height:1.5;color:#5f6c6f">${SOURCES}</div>
  </body>`,
};
QUOTES.forEach((q, i) => { pages['quote' + i] = quoteHtml(q); });
await renderPages(pages, OUT, ['end', 'cover'], W, H);
if (STILL) { console.log('截图在', path.join(OUT, 'stills'), '；底图、文字卡在', OUT); process.exit(0); }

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

/* ---------- 文字卡的出现、消失时间（同竖版） ---------- */
const LAST = 'n14';
const tOf = ([id, snip]) => (snip ? at(id) + VOLEAD + VO[id].dur * fracBefore(SHOT[id].say, snip) - 0.15 : at(id));
const qt = QUOTES.map((q, i) => {
  const a = tOf(q.on), nx = QUOTES[i + 1];
  const b = q.off ? at(q.off) - 0.1 : nx ? tOf(nx.on) : at(LAST) - 0.1;
  return { a, b, cross: !q.off && !!nx };
});
fs.writeFileSync(path.join(OUT, 'quotes.txt'), QUOTES.map((q, i) => `${qt[i].a.toFixed(2)} → ${qt[i].b.toFixed(2)}  ${q.book}  ${q.text.replace(/\//g, '')}`).join('\n'));

/* ---------- 合成 ---------- */
// 输入：0 录屏，1 开头，2 结尾卡，3… 文字卡，再后是旁白，最后是音乐
const T = TOTAL.toFixed(3), tEnd = at(LAST) - 0.1, tIntro = at('n02') - 0.15;
const args = ['-y', '-loglevel', 'error', '-i', path.join(WORK, 'screen.mp4'), '-i', path.join(WORK, 'intro.mp4'),
  '-loop', '1', '-framerate', '30', '-t', T, '-i', 'end.png'];
QUOTES.forEach((_, i) => args.push('-loop', '1', '-framerate', '30', '-t', T, '-i', `quote${i}.png`));
const Q0 = 3, A0 = Q0 + QUOTES.length;
marks.forEach(m => args.push('-i', path.join(VOICE, VO[m.id].file)));
if (MUSIC) args.push('-i', path.resolve(MUSIC));
let vf = `[0:v]fps=30,format=yuv420p[a];`
  + `[1:v]format=rgba,fade=out:st=${tIntro.toFixed(3)}:d=0.45:alpha=1[in];[a][in]overlay=0:0:eof_action=pass[q0];`;
QUOTES.forEach((_, i) => {
  const { a, b, cross } = qt[i];
  // 紧接下一张的：在下一张淡入的同时淡出（两张卡高矮不一，不淡出的话旧卡的下沿会露出来）
  const outF = `,fade=out:st=${(cross ? b : b - 0.3).toFixed(3)}:d=0.3:alpha=1`;
  vf += `[${Q0 + i}:v]format=rgba,fade=in:st=${a.toFixed(3)}:d=0.3:alpha=1${outF}[qq${i}];`
    + `[q${i}][qq${i}]overlay=0:0:enable='between(t,${a.toFixed(3)},${(cross ? b + 0.3 : b).toFixed(3)})'[q${i + 1}];`;
});
vf += `[2:v]format=rgba,fade=in:st=${tEnd.toFixed(3)}:d=0.5:alpha=1[end];[q${QUOTES.length}][end]overlay=0:0,subtitles=subs.ass,`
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
