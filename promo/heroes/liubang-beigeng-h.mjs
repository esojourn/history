// 《峡谷之外》刘邦第三集·横版（1920×1080）《“分我一杯羹”，原来是指自己亲爹》：内容、旁白、配音、史书原文卡与竖版（liubang-beigeng.mjs）相同，网站画面换成桌面版。
// 用法：node promo/heroes/liubang-beigeng-h.mjs [--still] [--music <音乐文件>]
//   先做两件事：仓库根目录 npm run build；配音沿用竖版的（promo/out/heroes/010-liubang-beigeng/voice/，见 liubang-beigeng.yaml 开头）。
//   --still：不录像，每段结束截一张图到 promo/out/heroes/010-liubang-beigeng/h/stills/，同时画出第一屏、原文卡、结尾卡，用来检查位置。
// 成片：promo/out/heroes/010-liubang-beigeng/liubang-beigeng-h.mp4（不进仓库）；中间文件都在 promo/out/heroes/010-liubang-beigeng/h/，不碰竖版的文件。
// 视频文件先在系统临时目录里生成，最后复制过来并整段解码检查（E 盘直接写会写坏，见 episode.mjs 的 checkVideo）。
// 做法同刘邦第一、二集横版：桌面版网站、假鼠标、一镜到底；游戏图片、原文卡、结尾卡是合成时盖上去的。
// 原文卡盖在左边的时间轴上，右边的人物卡照常露出。旁白、原文都是定稿，这里只对照检查，不改。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import QRCode from 'qrcode';
import {
  HERE, PROMO, DIST, PAPER, CREDIT, VOLEAD, sleep, loadNarration, requireFiles, serveDist, openDesktop, DW as W, DH as H,
  makeTimeline, fracBefore, startScreencast, framesToVideo, renderPages, dataUrl, writeSubs, prependCover, copyChecked,
} from './episode.mjs';
import { QUOTES, checkQuotes } from './liubang-beigeng-quotes.mjs';

const SRC = path.join(PROMO, 'out', 'heroes', '010-liubang-beigeng');
const OUT = path.join(SRC, 'h');
const VOICE = path.join(SRC, 'voice');   // 竖版做好的配音，直接复用
const IMG = path.join(PROMO, 'out', 'heroes', 'img', '149-bigskin-1.jpg');   // 官方图片（默认造型，横版 1920×882），不进仓库
const FINAL = path.join(SRC, 'liubang-beigeng-h.mp4');
const WORK = path.join(os.tmpdir(), 'xiagu-liubang-beigeng-h');
const argv = process.argv.slice(2), STILL = argv.includes('--still');
const MUSIC = argv.includes('--music') ? argv[argv.indexOf('--music') + 1] : null;
const URL_QR = 'https://lishi.alz-ai.cn/zh/#person/liu-bang', URL_SHOW = 'lishi.alz-ai.cn';
const COVER_SEC = 1.6;   // 第一屏停留秒数（含 0.4 秒淡入正片），同竖版
for (const d of [path.join(OUT, 'stills'), WORK]) fs.mkdirSync(d, { recursive: true });
requireFiles([IMG, path.join(VOICE, 'timing.json'), path.join(DIST, 'zh', 'index.html')], '见本文件开头的用法');

/* ---------- 旁白、第一屏、片尾小字：对照定稿 ---------- */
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

/* ---------- 史书原文的文字卡：与竖版同一套（liubang-beigeng-quotes.mjs），横版用一行的写法（h） ---------- */
checkQuotes(TABLE, SEC.slice(SEC.indexOf(END)));

/* ---------- 打开网站（桌面版） ---------- */
const { server, base: BASE } = await serveDist();
const dk = await openDesktop();
const { browser, page, cdp, cursor, glide, click, clickSel, bar, wheel, scrollCard, pointAt, expectSel, type } = dk;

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
// 时间轴上点某人的生卒条（露在外面的那一段靠左处）
async function clickBar(id, ms = 900) {
  const b = await bar(id); if (b.x2 - b.x1 < 40) throw new Error(id + ' 的生卒条在屏幕外');
  await click(b.x1 + Math.min(80, (b.x2 - b.x1) / 2), b.y, ms); await sleep(800);
  await expectSel('person/' + id);
}
// 在右边卡片里点事件“楚汉相争”
async function clickChuhan() {
  await scrollCard('sel:[data-goe="chuhan"]', 700, 380); await sleep(150);
  await clickSel('#detail [data-goe="chuhan"]', 90, 600); await sleep(800);
  await expectSel('event/chuhan');
}
const onScreen = id => page.evaluate(id => !!document.querySelector(`#river [data-p="${id}"]`), id);
const THREE = ['liu-bang', 'xiang-yu', 'liu-pi'], THREE_N = ['汉高祖', '项羽', '刘濞'];

async function act() {
  // 1. 游戏图片（合成时盖在上面），网站停在全貌
  await mark('n01');

  // 2. 搜索“刘邦”，点第一条（网站上叫“汉高祖”）；在时间轴上点吕后，卡片滚到“楚汉相争时”，鼠标指着“扣在军中作人质”
  await mark('n02');
  await cursor(true); await sleep(200);
  await clickSel('#find', null, 600); await sleep(300);
  await type('刘邦', 200);
  await sleep(350); await snap('02a-search');
  await clickSel('.search .s-row[data-id="liu-bang"]', 110, 450); await sleep(1100);
  await expectSel('person/liu-bang');
  await dk.measure();
  await sleep(200);
  await clickBar('lv-zhi', 800);
  await sleep(150); await scrollCard('楚汉相争时', 1000, 60); await pointAt('扣在军中作人质', 700); await snap('02-lvhou');

  // 3. 广武对峙：在时间轴上点汉高祖，卡片里点事件“楚汉相争”，卡片滚到“刘邦退守荥阳、成皋”，鼠标指着“相持两年多”
  await mark('n03');
  await clickBar('liu-bang', 800);
  await clickChuhan();
  await sleep(150); await scrollCard('刘邦退守荥阳', 1000, 60); await pointAt('相持两年多', 700); await snap('03-chuhan');

  // 4. 高俎：卡片不动，原文卡
  await mark('n04'); await snap('04');

  // 5. 人物卡：项羽。在时间轴上点项羽，卡片滚到“项羽在彭城大败汉军”，鼠标指着“把刘邦困在荥阳、成皋一带”
  await mark('n05');
  await clickBar('xiang-yu', 800);
  await sleep(150); await scrollCard('项羽在彭城大败汉军', 1000, 60); await pointAt('把刘邦困在荥阳、成皋一带', 700); await snap('05-xiangyu');

  // 6–8. 杯羹、项羽大怒、项伯劝阻：网站上没有，卡片不动，原文卡轮换
  for (const id of ['n06', 'n07', 'n08']) { await mark(id); await snap(id.slice(1)); }

  // 9. 鸿沟：在项羽的卡片里点事件“楚汉相争”，卡片滚到“双方约定中分天下”，鼠标指着“以鸿沟为界”
  await mark('n09');
  await clickChuhan();
  await sleep(150); await scrollCard('双方约定中分天下', 1000, 60); await pointAt('以鸿沟为界', 700); await snap('09-honggou');

  // 10. 当了皇帝：在时间轴上点汉高祖，卡片滚到“击灭项羽于垓下”，鼠标指着“即皇帝位”
  await mark('n10');
  await clickBar('liu-bang', 800);
  await sleep(150); await scrollCard('击灭项羽于垓下', 1000, 60); await pointAt('即皇帝位', 700); await snap('10-huangdi');

  // 11–14. 家令、拥篲、扶起、太上皇：网站上没有，卡片不动，原文卡轮换
  for (const id of ['n11', 'n12', 'n13', 'n14']) { await mark(id); await snap(id.slice(1)); }

  // 15. 未央宫祝寿：卡片滚到“在位期间”
  await mark('n15');
  await sleep(150); await scrollCard('在位期间', 1000, 60); await pointAt('在位期间', 700); await snap('15');

  // 16–19. 祝寿的话、“无赖”的古注、“孰与仲多”、群臣大笑：网站上没有，卡片不动，原文卡轮换
  for (const id of ['n16', 'n17', 'n18', 'n19']) { await mark(id); await snap(id.slice(1)); }

  // 20. 人物卡：刘濞（刘仲的儿子）。时间轴上看得到就点，看不到就搜索“刘濞”；鼠标指着“兄长”
  await mark('n20');
  {
    let ok = false;
    try { const b = await bar('liu-pi'); ok = b.x2 - b.x1 >= 40; } catch (_) { ok = false; }
    if (ok) await clickBar('liu-pi', 800);
    else {
      await clickSel('#find', null, 600); await sleep(300);
      await type('刘濞', 180); await sleep(300);
      await clickSel('.search .s-row[data-id="liu-pi"]', 110, 450); await sleep(1100);
      await expectSel('person/liu-pi');
    }
  }
  await sleep(150); await scrollCard('兄长', 900, 60); await pointAt('兄长', 700); await snap('20-liupi');

  // 21. 关系图：在时间轴上点汉高祖，刘邦、项羽、刘濞三人同屏；鼠标先指“叔侄”，再指“争天下”
  await mark('n21');
  await clickBar('liu-bang', 900);
  {
    const has = await Promise.all(THREE.map(onScreen));
    const miss = THREE_N.filter((_, i) => !has[i]); if (miss.length) throw new Error('关系图上没有：' + miss.join('、'));
    const r = await Promise.all(THREE.map(id => bar(id)));
    r.forEach((b, i) => { if (b.x2 - b.x1 < 60 || b.y < 105 || b.y > H - 50) console.log('注意：同屏那一幕', THREE_N[i], '露得不全', JSON.stringify(b)); });
  }
  await snap('21a');
  await tl.until(0.2);
  for (const t of ['叔侄', '争天下']) {
    const p = await dk.labelPt(t);
    if (p) { await glide(p[0] + 40, p[1] + 4, 800); await sleep(1100); } else console.log('注意：时间轴上找不到“' + t + '”');
  }
  await snap('21-sanren');

  // 22. 结尾卡（合成时盖在上面）
  await mark('n22');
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
const qr = await QRCode.toDataURL(URL_QR, { errorCorrectionLevel: 'Q', margin: 2, width: 720, color: { dark: '#1B2A31', light: '#FFFFFF' } });
const SHADE = `<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(13,18,22,.94) 0,rgba(13,18,22,.8) 36%,rgba(13,18,22,0) 62%)"></div>`;
// 系列标题——“朱红印章”刊头（项目方 2026-11-28 选定）
const SERIF = "'Noto Serif SC','Source Han Serif SC','SimSun',serif";
const SERIES = `<div style="position:absolute;left:108px;top:128px;display:flex;align-items:center;font-family:${SERIF};white-space:nowrap">`
  + `<span style="font-size:58px;font-weight:500;letter-spacing:12px;color:#e8dcc0;text-shadow:0 4px 16px rgba(0,0,0,.6)">峡谷之外的</span>`
  + `<span style="margin-left:8px;padding:6px 10px 8px 22px;background:#b3392b;border-radius:4px;font-size:62px;font-weight:900;letter-spacing:12px;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.35)">真实历史</span></div>`;
const CREDIT_TAG = `<div style="position:absolute;right:30px;bottom:24px;font-size:24px;letter-spacing:1px;color:rgba(241,236,224,.85)">${CREDIT}</div>`;
// 文字卡：盖在左边的时间轴上（顶栏、右边的人物卡照常露出），底下留给字幕。
const quoteHtml = q => `<body style="background:transparent">
  <div style="position:absolute;left:90px;width:${q.low ? 640 : DX - 180}px;top:${q.low ? 320 : 200}px;box-sizing:border-box;padding:46px 60px 54px;border-radius:26px;background:#fbf7ee;border:2px solid #d9cdb4;box-shadow:0 14px 40px rgba(27,42,49,.28)">
    <div style="font:700 32px 'Microsoft YaHei';letter-spacing:4px;color:#8a5a2b">${q.book}</div>
    <div style="margin-top:26px;font:400 66px/1.55 ${KAI};color:#1B2A31;letter-spacing:3px">${(q.hl ? q.hl.replace(/\//g, '<br>') : q.h).replace(/【/g, '<b style="color:#C4472D">').replace(/】/g, '</b>')}</div>
  </div></body>`;
const pages = {
  // 第一屏：横图铺满，人物偏右，左边压暗放字；大标题分两行“‘分我一杯羹’ / 原来是指自己亲爹”，后一行金色（同竖版）。
  // 一行 8 个字，同刘邦第一集横版用 104 像素，最长一行右端在 x 990 左右，不压脸
  cover: `<body style="background:#0d1216;color:#fff;font-family:'Microsoft YaHei';overflow:hidden">
    <img src="${dataUrl(IMG)}" style="position:absolute;left:-${IMGX}px;top:0;height:${H}px">${SHADE}
    ${SERIES}
    <div style="position:absolute;left:100px;top:330px;font:700 104px/1.3 ${KAI};letter-spacing:6px;text-shadow:0 6px 30px rgba(0,0,0,.7)">“分我一杯羹”<br><span style="color:#f2c96b">原来是指自己亲爹</span></div>
    <div style="position:absolute;left:112px;top:660px;font-size:36px;letter-spacing:10px;color:rgba(241,236,224,.75)">刘邦</div>
    ${CREDIT_TAG}
  </body>`,
  // 开头：盖在推近的游戏图片上的字。系列标题、出处和第一屏同一位置；大字换成一行集标题，下方留给第一句旁白的字幕
  intro: `<body style="background:transparent;color:#fff;font-family:'Microsoft YaHei'">${SHADE}
    <div style="position:absolute;left:0;right:0;bottom:0;height:260px;background:linear-gradient(transparent,rgba(13,18,22,.8))"></div>
    ${SERIES}
    <div style="position:absolute;left:110px;top:262px;font:700 52px ${KAI};letter-spacing:6px;color:#f1ece0;text-shadow:0 3px 14px rgba(0,0,0,.6)">“分我一杯羹”，原来是指自己亲爹</div>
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
const LAST = 'n22';
const tOf = ([id, snip]) => (snip ? at(id) + VOLEAD + VO[id].dur * fracBefore(SHOT[id].say, snip) - 0.15 : at(id));
const qt = QUOTES.map((q, i) => {
  const a = tOf(q.on), nx = QUOTES[i + 1];
  const b = q.off ? at(q.off) - 0.1 : nx ? tOf(nx.on) : at(LAST) - 0.1;
  return { a, b, cross: !q.off && !!nx };
});
fs.writeFileSync(path.join(OUT, 'quotes.txt'), QUOTES.map((q, i) => `${qt[i].a.toFixed(2)} → ${qt[i].b.toFixed(2)}  ${q.book}  ${q.h}`).join('\n'));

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
