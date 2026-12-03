// 《峡谷之外》刘邦第三集《“分我一杯羹”，原来是指自己亲爹》（scripts.md 第十篇；竖屏 1080×1920）：
//   第一屏标题画面 → 开头游戏图片 → 网站手机画幅录屏（人物卡、事件卡、关系图）+ 史书原文的文字卡 → 结尾卡。不配地图。
// 用法：node promo/heroes/liubang-beigeng.mjs [--still] [--music <音乐文件>]
//   先做两件事：仓库根目录 npm run build；按 liubang-beigeng.yaml 开头的命令配音。
//   --still：不录像，每段结束截一张图到 promo/out/heroes/010-liubang-beigeng/stills/，用来检查位置；同时画出各张底图和文字卡。
// 成片：promo/out/heroes/010-liubang-beigeng/liubang-beigeng.mp4（不进仓库）。第一屏另存为 cover.png。
// 做法照刘邦第一、二集（liubang-pengcheng.mjs 和第二集的脚本），通用的部分在 episode.mjs。旁白文字是定稿，这里只对照检查，不改。
// 网站上刘邦叫“汉高祖”；太公、项伯、刘仲网站上没有条目，杯羹、拥篲、祝寿、刘仲弃国网站上都没有写（条目不改），
// 这几句画面靠史书原文的文字卡。卡上的原文与 scripts.md 第十篇“画面”一栏、核实记录里的原文逐字一致（开录前自动对照，连出处是哪一篇也对照）。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import QRCode from 'qrcode';
import {
  HERE, PROMO, DIST, VW, VH, PAPER, CREDIT, VOLEAD, sleep, loadNarration, requireFiles, serveDist, openPhone,
  makeTimeline, fracBefore, startScreencast, framesToVideo, renderPages, dataUrl, writeSubs, prependCover, copyChecked,
} from './episode.mjs';
import { QUOTES, checkQuotes } from './liubang-beigeng-quotes.mjs';

const OUT = path.join(PROMO, 'out', 'heroes', '010-liubang-beigeng');
const WORK = path.join(os.tmpdir(), 'xiagu-liubang-beigeng');   // 录屏、开头、正片、成片先写在这里（E 盘直接写会写坏，见 episode.mjs checkVideo）
const VOICE = path.join(OUT, 'voice');
const IMG = path.join(PROMO, 'out', 'heroes', 'img', '149-bigskin-1.jpg');       // 官方图片（默认造型，横版），不进仓库
const IMG_V = path.join(PROMO, 'out', 'heroes', 'img', '149-mobileskin-1.jpg');   // 官方图片（默认造型，竖版），第一屏用
const argv = process.argv.slice(2), STILL = argv.includes('--still');
const MUSIC = argv.includes('--music') ? argv[argv.indexOf('--music') + 1] : null;
// 结尾卡的二维码直接打开刘邦（网站上叫“汉高祖”）的关系图；卡上显示的网址仍是首页
const URL_QR = 'https://lishi.alz-ai.cn/zh/#person/liu-bang', URL_SHOW = 'lishi.alz-ai.cn';
const COVER_SEC = 1.6;   // 第一屏停留秒数（含 0.4 秒淡入正片）
for (const d of [path.join(OUT, 'stills'), WORK]) fs.mkdirSync(d, { recursive: true });
requireFiles([IMG, IMG_V, path.join(VOICE, 'timing.json'), path.join(DIST, 'zh', 'index.html')], '见本文件开头的用法');

/* ---------- 旁白、第一屏、片尾小字：对照定稿 ---------- */
// 第十篇表格后面紧跟“不配地图。”
const SHOTS = loadNarration(path.join(HERE, 'liubang-beigeng.yaml'), '## 十、', 22, '不配地图');
const SEC = (() => { const md = fs.readFileSync(path.join(HERE, 'scripts.md'), 'utf8').replace(/\r\n/g, '\n'), i = md.indexOf('## 十、'), j = md.indexOf('\n---', i); return md.slice(i, j < 0 ? undefined : j); })();
const END = '### 核实记录';
const TABLE = SEC.slice(0, SEC.indexOf('不配地图'));
const notRead = TABLE.split('\n').filter(l => l.startsWith('|') && l.includes('不念')).map(l => l.split('|')[2].trim());
const [TITLE_ROW, SOURCES] = notRead;
if (TITLE_ROW !== '峡谷之外的真实历史 / “分我一杯羹” / 原来是指自己亲爹 / 刘邦') { console.error('scripts.md 第十篇的第一屏文字变了，先改本脚本的第一屏'); process.exit(1); }
if (!SOURCES || !SOURCES.startsWith('史实核对自：')) { console.error('scripts.md 第十篇找不到结尾卡上的小字'); process.exit(1); }
const SHOT = Object.fromEntries(SHOTS.map(s => [s.id, s]));
const VO = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(VOICE, 'timing.json'), 'utf8')).shots.map(s => [s.id, s]));
for (const s of SHOTS) if (!VO[s.id]) { console.error('配音里缺少 ' + s.id + '，改了 liubang-beigeng.yaml 要重新配音'); process.exit(1); }

/* ---------- 史书原文的文字卡 ---------- */
// 原文卡与横版（liubang-beigeng-h.mjs）同一套，写在 liubang-beigeng-quotes.mjs 里；开录前对照定稿和核实记录，对不上就停。
checkQuotes(TABLE, SEC.slice(SEC.indexOf(END)));

/* ---------- 打开网站 ---------- */
const { server, base: BASE } = await serveDist();
const ph = await openPhone();
const { browser, page, cdp, tapSel, tapPerson, scrollCard, openCard, closeCard, expectFocus, type } = ph;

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

async function goEvent(id, name) {
  await openCard();
  await scrollCard(`sel:[data-goe="${id}"]`, 500, 200); await sleep(150);
  await tapSel(`#msheet [data-goe="${id}"]`); await sleep(1000);
  await expectFocus(name);
  await openCard();
}
// 收起卡片，在关系图上点某人，再展开卡片
async function goPerson(id, name) {
  await closeCard(); await sleep(150);
  await tapPerson(id); await sleep(1000);
  await expectFocus(name);
  await openCard(); await sleep(150);
}
// 关系图上几个人的那一条
const bars = ids => page.evaluate(ids => ids.map(id => { const g = document.querySelector(`#mpeople [data-p="${id}"] rect`); return g ? g.getBoundingClientRect().toJSON() : null; }), ids);
const onScreen = b => b && b.x >= 0 && b.right <= VW;
// 一根手指拖动关系图：从 (x0,y0) 匀速划到 (x1,y1)，停一下再松手（同刘邦第一集）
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
const THREE = ['liu-bang', 'xiang-yu', 'liu-pi'], THREE_N = ['汉高祖', '项羽', '刘濞'];

async function act() {
  // 1. 游戏图片（合成时盖在上面），网站停在全貌
  await mark('n01');

  // 2. 搜索“刘邦”，点第一条（网站上叫“汉高祖”）；在他的关系图上点吕后，卡片滚到“楚汉相争时，项羽把刘邦的父母妻子扣在军中作人质”
  await mark('n02');
  await sleep(200);
  await tapSel('#mfind'); await sleep(400);
  await type('刘邦', 200);
  await sleep(350); await snap('02a-search');
  await tapSel('.s-row[data-id="liu-bang"]'); await sleep(1000);
  await expectFocus('汉高祖');
  await sleep(300);
  await goPerson('lv-zhi', '吕后');
  await scrollCard('楚汉相争时', 1200, 30); await snap('02-lvhou');

  // 3. 广武对峙：回到汉高祖，点事件“楚汉相争”，卡片滚到“刘邦退守荥阳、成皋……相持两年多”
  await mark('n03');
  await goPerson('liu-bang', '汉高祖');
  await goEvent('chuhan', '楚汉相争'); await sleep(150);
  await scrollCard('刘邦退守荥阳', 1000, 30); await snap('03-chuhan');

  // 4. 高俎：卡片不动，文字卡
  await mark('n04'); await snap('04');

  // 5. 人物卡：项羽。在楚汉相争的关系图上点项羽，卡片滚到“项羽在彭城大败汉军”（文字卡念到“今不急下”才出现）
  await mark('n05');
  await goPerson('xiang-yu', '项羽');
  await scrollCard('项羽在彭城大败汉军', 1000, 30); await snap('05-xiangyu');

  // 6–8. 杯羹、项羽大怒、项伯劝阻：网站上没有，卡片不动，文字卡轮换
  for (const id of ['n06', 'n07', 'n08']) { await mark(id); await snap(id.slice(1)); }

  // 9. 鸿沟：回到事件“楚汉相争”，卡片滚到“汉四年（前 203 年），双方约定中分天下，以鸿沟为界”
  await mark('n09');
  await goEvent('chuhan', '楚汉相争'); await sleep(150);
  await scrollCard('双方约定中分天下', 1000, 30); await snap('09-honggou');

  // 10. 当了皇帝：在关系图上点汉高祖，卡片滚到“汉五年（前 202 年）击灭项羽于垓下，同年二月甲午即皇帝位”
  await mark('n10');
  await goPerson('liu-bang', '汉高祖');
  await scrollCard('击灭项羽于垓下', 1000, 30); await snap('10-huangdi');

  // 11–14. 家令、拥篲、扶起、太上皇：网站上没有，卡片不动，文字卡轮换
  for (const id of ['n11', 'n12', 'n13', 'n14']) { await mark(id); await snap(id.slice(1)); }

  // 15. 未央宫祝寿：卡片滚到“在位期间”（文字卡念到“捧起玉杯”才出现）
  await mark('n15');
  await sleep(100); await scrollCard('在位期间', 1000, 30); await snap('15');

  // 16–19. 祝寿的话、“无赖”的古注、“孰与仲多”、群臣大笑：网站上没有，卡片不动，文字卡轮换
  for (const id of ['n16', 'n17', 'n18', 'n19']) { await mark(id); await snap(id.slice(1)); }

  // 20. 人物卡：刘濞（刘仲的儿子）。他在刘邦的关系图上能点到就点，点不到（在屏幕外）就搜索“刘濞”；
  //     卡片滚到“汉高祖刘邦兄长……的儿子”（文字卡念到“匈奴一来”才出现）
  await mark('n20');
  await closeCard(); await sleep(150);
  {
    const [lp] = await bars(['liu-pi']);
    if (lp && lp.x >= 10 && lp.right <= VW - 10) { await tapPerson('liu-pi'); await sleep(1000); }
    else {
      await tapSel('#mfind'); await sleep(350);
      await type('刘濞', 180); await sleep(300);
      await tapSel('.s-row[data-id="liu-pi"]'); await sleep(1000);
    }
  }
  await expectFocus('刘濞');
  await openCard(); await sleep(150);
  await scrollCard('兄长', 900, 60); await snap('20-liupi');

  // 21. 关系图：在刘濞的关系图上点汉高祖，收起卡片。刘邦的关系图有 17 人，手机上一屏只放得下十来条（同刘邦第一集），
  //     汉高祖在最左，刘濞、项羽在右边，三人放不进一屏；所以先停在汉高祖，再一根手指慢慢往左划，顺着连线露出刘濞（“叔侄”）、项羽（“争天下”）
  await mark('n21');
  await goPerson('liu-bang', '汉高祖');
  await closeCard(); await sleep(200);
  {
    const r = await bars(THREE);
    const miss = THREE_N.filter((_, i) => !r[i]); if (miss.length) throw new Error('刘邦的关系图上没有：' + miss.join('、'));
    console.log('三人位置：', r.map((b, i) => THREE_N[i] + ' ' + Math.round(b.x) + '–' + Math.round(b.right)).join('，'));
  }
  await snap('21a');
  await tl.until(0.15);
  {
    const r = await bars(THREE);
    const right = Math.max(...r.map(b => b.right));
    const need = right - (VW - 30);   // 划到最右边的那个人露出右边 30 像素以内
    if (need > 4) { await drag(330, 470, 330 - need, 470, 1600); await sleep(400); }
    const r2 = await bars(THREE);
    r2.slice(1).forEach((b, i) => { if (!onScreen(b)) console.log('注意：划完以后' + THREE_N[i + 1] + '不全在屏幕上', JSON.stringify(b)); });
  }
  await snap('21-sanren');

  // 22. 结尾卡（合成时盖在上面）
  await mark('n22');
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
const qr = await QRCode.toDataURL(URL_QR, { errorCorrectionLevel: 'Q', margin: 2, width: 720, color: { dark: '#1B2A31', light: '#FFFFFF' } });
// 文字卡：一般盖在手机画面上半截（关系图那一块），下半截照常露出网站上的卡片；
// 最后一张（low）放在下半截，露出上面三人同屏的关系图
const quoteHtml = q => `<body style="background:transparent">
  <div style="position:absolute;left:60px;right:60px;top:${q.low ? PY + 1060 : PY + 170}px;padding:40px 48px 46px;border-radius:26px;background:#fbf7ee;border:2px solid #d9cdb4;box-shadow:0 14px 40px rgba(27,42,49,.28)">
    <div style="font:700 30px 'Microsoft YaHei';letter-spacing:4px;color:#8a5a2b">${q.book}</div>
    <div style="margin-top:22px;font:400 62px/1.5 ${KAI};color:#1B2A31;letter-spacing:2px">${q.v.replace(/\//g, '<br>').replace(/【/g, '<b style="color:#C4472D">').replace(/】/g, '</b>')}</div>
  </div></body>`;
// 系列标题（第一屏和开头同一位置）——“朱红印章”刊头（项目方 2026-11-28 选定）
const SERIF = "'Noto Serif SC','Source Han Serif SC','SimSun',serif";
const SERIES = `<div style="position:absolute;left:0;right:0;top:104px;display:flex;justify-content:center;align-items:center;font-family:${SERIF};white-space:nowrap">`
  + `<span style="font-size:66px;font-weight:500;letter-spacing:12px;color:#e8dcc0;text-shadow:0 4px 16px rgba(0,0,0,.6)">峡谷之外的</span>`
  + `<span style="margin-left:8px;padding:6px 10px 8px 22px;background:#b3392b;border-radius:4px;font-size:72px;font-weight:900;letter-spacing:12px;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.35)">真实历史</span></div>`;
const pages = {
  // 第一屏（成片第一帧，也是平台上的预览图）：版式同刘邦第一集。竖版图居中，同一造型的横版图模糊垫底；
  // 大标题分两行“‘分我一杯羹’ / 原来是指自己亲爹”，后一行金色。一行 8 个字，同刘邦第一集用 112 像素
  cover: `<body style="background:#0d1216;color:#fff;font-family:'Microsoft YaHei'">
    <img src="${dataUrl(IMG)}" style="position:absolute;left:-1000px;top:0;height:1920px;filter:blur(30px) brightness(.55) saturate(.8)">
    <img src="${dataUrl(IMG_V)}" style="position:absolute;left:0;top:300px;width:1080px;
      -webkit-mask-image:linear-gradient(transparent 0,rgba(0,0,0,.55) 110px,#000 300px,#000 900px,transparent 1300px)">
    <div style="position:absolute;left:0;right:0;top:0;height:520px;background:linear-gradient(rgba(13,18,22,.92) 0,rgba(13,18,22,.75) 200px,transparent)"></div>
    <div style="position:absolute;left:0;right:0;top:1100px;bottom:0;background:linear-gradient(transparent,rgba(13,18,22,.9) 300px,#0d1216 520px)"></div>
    ${SERIES}
    <div style="position:absolute;left:0;right:0;top:1340px;text-align:center;font:700 112px/1.26 ${KAI};letter-spacing:6px;text-indent:6px;text-shadow:0 6px 30px rgba(0,0,0,.7)">“分我一杯羹”<br><span style="color:#f2c96b">原来是指自己亲爹</span></div>
    <div style="position:absolute;left:0;right:0;top:1720px;text-align:center;font-size:36px;letter-spacing:10px;text-indent:10px;color:rgba(241,236,224,.75)">刘邦</div>
    <div style="position:absolute;right:30px;bottom:30px;font-size:24px;color:rgba(241,236,224,.7)">${CREDIT}</div>
  </body>`,
  // 手机外框（中间挖空放录屏）
  frame: `<body style="background:transparent">
    <div style="position:absolute;left:${PX - 16}px;top:${PY - 16}px;width:${PW + 32}px;height:${PH + 32}px;border-radius:64px;
      box-shadow:0 0 0 2000px ${PAPER};border:16px solid #1b2a31;box-sizing:border-box"></div>${TITLE}</body>`,
  // 开头：盖在游戏图片上的字（系列名、这一集的标题、图片出处）；图片本身在合成时放到 y=330–1530
  intro: `<body style="background:transparent;color:#fff;font-family:'Microsoft YaHei'">
    <div style="position:absolute;left:0;right:0;top:330px;height:90px;background:linear-gradient(#0d1216,transparent)"></div>
    <div style="position:absolute;left:0;right:0;top:1370px;height:160px;background:linear-gradient(transparent,#0d1216)"></div>
    ${SERIES}
    <div style="position:absolute;left:0;right:0;top:256px;text-align:center;font:700 46px ${KAI};letter-spacing:6px;text-indent:6px;color:#f1ece0;text-shadow:0 3px 14px rgba(0,0,0,.6)">“分我一杯羹”，原来是指自己亲爹</div>
    <div style="position:absolute;left:36px;top:1466px;padding:8px 18px;border-radius:8px;background:rgba(0,0,0,.55);font-size:28px;letter-spacing:1px;color:#f1ece0">${CREDIT}</div>
  </body>`,
  // 结尾卡：二维码、网址；最下面小字是核实过的史料（只显示、不念）
  end: `<body style="background:${PAPER};font-family:'Microsoft YaHei';color:#1B2A31">${TITLE}
    <div style="position:absolute;left:0;right:0;top:${PY - 60}px;display:flex;flex-direction:column;align-items:center">
      <div style="width:340px;height:690px;border-radius:48px;background:#1B2A31;padding:13px;box-sizing:border-box;box-shadow:0 26px 60px rgba(27,42,49,.3)">
        <img src="${dataUrl(path.join(OUT, 'focus.png'))}" style="width:100%;height:100%;object-fit:cover;object-position:top;border-radius:36px;display:block"></div>
      <div style="margin-top:30px;font:400 108px ${KAI};letter-spacing:.14em;margin-right:-.14em;line-height:1.1">历史长河</div>
      <div style="margin-top:8px;font-size:36px;color:#55676C;letter-spacing:.1em">一张图，看懂各国历史</div>
      <div style="display:flex;align-items:center;gap:36px;margin-top:30px">
        <div style="width:250px;height:250px;padding:10px;background:#fff;border-radius:16px;box-shadow:0 10px 30px rgba(27,42,49,.18);box-sizing:border-box"><img src="${qr}" style="width:100%;height:100%;display:block"></div>
        <div style="font-size:50px;font-weight:700">${URL_SHOW}<div style="margin-top:14px;font-size:30px;font-weight:400;color:#55676C;letter-spacing:.06em">扫码看刘邦的关系图</div>
          <div style="display:inline-block;margin-top:20px;padding:8px 22px;border-radius:40px;background:#C4472D;color:#fff;font-size:26px;font-weight:400;letter-spacing:.08em">电脑手机都能看 · 免费开放</div></div>
      </div>
    </div>
    <div style="position:absolute;left:50px;right:50px;bottom:40px;text-align:center;font-size:27px;line-height:1.5;color:#5f6c6f">${SOURCES}</div>
  </body>`,
};
QUOTES.forEach((q, i) => { pages['quote' + i] = quoteHtml(q); });
await renderPages(pages, OUT, ['end', 'cover']);
if (STILL) { console.log('截图在', path.join(OUT, 'stills'), '；底图、文字卡在', OUT); process.exit(0); }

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

/* ---------- 文字卡的出现、消失时间 ---------- */
const LAST = 'n22';
const tOf = ([id, snip]) => (snip ? at(id) + VOLEAD + VO[id].dur * fracBefore(SHOT[id].say, snip) - 0.15 : at(id));
const qt = QUOTES.map((q, i) => {
  const a = tOf(q.on), nx = QUOTES[i + 1];
  const b = q.off ? at(q.off) - 0.1 : nx ? tOf(nx.on) : at(LAST) - 0.1;
  return { a, b, cross: !q.off && !!nx };   // cross：紧接着下一张，和下一张交叉淡入淡出
});
fs.writeFileSync(path.join(OUT, 'quotes.txt'), QUOTES.map((q, i) => `${qt[i].a.toFixed(2)} → ${qt[i].b.toFixed(2)}  ${q.book}  ${q.v.replace(/\//g, '')}`).join('\n'));

/* ---------- 合成 ---------- */
// 输入：0 底色，1 录屏，2 外框，3 开头，4 结尾卡，5… 文字卡，再后是旁白，最后是音乐
const T = TOTAL.toFixed(3), tEnd = at(LAST) - 0.1, tIntro = at('n02') - 0.15;
const args = ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `color=c=0x${PAPER.slice(1)}:s=1080x1920:r=30:d=${T}`, '-i', path.join(WORK, 'phone.mp4'), '-i', 'frame.png', '-i', path.join(WORK, 'intro.mp4'),
  '-loop', '1', '-framerate', '30', '-t', T, '-i', 'end.png'];
QUOTES.forEach((_, i) => args.push('-loop', '1', '-framerate', '30', '-t', T, '-i', `quote${i}.png`));
const Q0 = 5, A0 = Q0 + QUOTES.length;
marks.forEach(m => args.push('-i', path.join(VOICE, VO[m.id].file)));
if (MUSIC) args.push('-i', path.resolve(MUSIC));
let vf = `[1:v]scale=${PW}:${PH}:flags=lanczos[ph];[0:v][ph]overlay=${PX}:${PY}[a];[a][2:v]overlay=0:0[b];`
  + `[3:v]format=rgba,fade=out:st=${tIntro.toFixed(3)}:d=0.45:alpha=1[in];[b][in]overlay=0:0:eof_action=pass[q0];`;
QUOTES.forEach((_, i) => {
  const { a, b, cross } = qt[i];
  // 紧接下一张的：在下一张淡入的同时淡出（两张卡高矮不一，不淡出的话旧卡的下沿会露出来）
  const outF = `,fade=out:st=${(cross ? b : b - 0.3).toFixed(3)}:d=0.3:alpha=1`;
  vf += `[${Q0 + i}:v]format=rgba,fade=in:st=${a.toFixed(3)}:d=0.3:alpha=1${outF}[qq${i}];`
    + `[q${i}][qq${i}]overlay=0:0:enable='between(t,${a.toFixed(3)},${(cross ? b + 0.3 : b).toFixed(3)})'[q${i + 1}];`;
});
vf += `[4:v]format=rgba,fade=in:st=${tEnd.toFixed(3)}:d=0.5:alpha=1[end];[q${QUOTES.length}][end]overlay=0:0,subtitles=subs.ass,`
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
copyChecked(path.join(WORK, 'final.mp4'), path.join(OUT, 'liubang-beigeng.mp4'));
fs.rmSync(WORK, { recursive: true, force: true });
console.log('成片：', path.join(OUT, 'liubang-beigeng.mp4'), FULL + 's');
