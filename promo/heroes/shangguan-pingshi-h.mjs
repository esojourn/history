// 《峡谷之外》第十五篇·横版（1920×1080）《上官婉儿：满朝诗人的裁判》：
//   内容、旁白、配音、正史/张说原序/南宋笔记原文卡（13 张）与竖版（shangguan-pingshi.mjs）相同，网站画面换成桌面版。
// 用法：node promo/heroes/shangguan-pingshi-h.mjs [--still] [--music <音乐文件>]
//   先做两件事：仓库根目录 npm run build；配音沿用竖版的（promo/out/heroes/015-shangguan-pingshi/voice/，见 shangguan-pingshi.yaml 开头）。
//   --still：不录像，每段结束截一张图到 promo/out/heroes/015-shangguan-pingshi/h/stills/，同时画出第一屏、原文卡、结尾卡，用来检查位置。
// 成片：promo/out/heroes/015-shangguan-pingshi/shangguan-pingshi-h.mp4（不进仓库）；中间文件都在 promo/out/heroes/015-shangguan-pingshi/h/，不碰竖版的文件。
// 视频文件先在系统临时目录里生成，最后复制过来并整段解码检查（E 盘直接写会写坏，见 episode.mjs 的 checkVideo）。
// 做法同第十四篇横版（shangguan-muzhi-h.mjs）：桌面版网站、假鼠标、一镜到底；游戏图片、原文卡、结尾卡是合成时盖上去的。
// 原文卡盖在左边的时间轴上，右边的人物卡照常露出。旁白、原文都是定稿，这里只对照检查，不改。
// 结尾卡用 episode.mjs 的新域名、标语和 endContact()；n13 展示时间轴上五人同屏，念到“历史长河”时结尾卡淡入（同竖版）。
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
import { QUOTES, checkQuotes } from './shangguan-pingshi-quotes.mjs';

const SRC = path.join(PROMO, 'out', 'heroes', '015-shangguan-pingshi');
const OUT = path.join(SRC, 'h');
const VOICE = path.join(SRC, 'voice');   // 竖版做好的配音，直接复用
const IMG = path.join(PROMO, 'out', 'heroes', 'img', '513-bigskin-1.jpg');   // 官方图片（默认造型，横版 1920×882），不进仓库
const FINAL = path.join(SRC, 'shangguan-pingshi-h.mp4');
const WORK = path.join(os.tmpdir(), 'xiagu-shangguan-pingshi-h');
const argv = process.argv.slice(2), STILL = argv.includes('--still');
const MUSIC = argv.includes('--music') ? argv[argv.indexOf('--music') + 1] : null;
const COVER_SEC = 1.6;   // 第一屏停留秒数（含 0.4 秒淡入正片），同竖版
for (const d of [path.join(OUT, 'stills'), WORK]) fs.mkdirSync(d, { recursive: true });
requireFiles([IMG, path.join(VOICE, 'timing.json'), path.join(DIST, 'zh', 'index.html')], '见本文件开头的用法');

/* ---------- 旁白、第一屏、片尾小字：对照定稿 ---------- */
const SHOTS = loadNarration(path.join(HERE, 'shangguan-pingshi.yaml'), '## 十五、', 13, '不配地图');
const SEC = (() => {
  const md = fs.readFileSync(path.join(HERE, 'scripts.md'), 'utf8').replace(/\r\n/g, '\n');
  const i = md.indexOf('## 十五、'), j = md.indexOf('\n---', i);
  return md.slice(i, j < 0 ? undefined : j);
})();
const END = '### 核实记录';
const TABLE = SEC.slice(0, SEC.indexOf('不配地图'));
const notRead = TABLE.split('\n').filter(l => l.startsWith('|') && l.includes('不念')).map(l => l.split('|')[2].trim());
const [TITLE_ROW, SOURCES] = notRead;
if (TITLE_ROW !== '峡谷之外的真实历史 / 满朝诗人的裁判 / 上官婉儿') {
  console.error('scripts.md 第十五篇的第一屏文字变了，先改本脚本的第一屏');
  process.exit(1);
}
if (!SOURCES || !SOURCES.startsWith('史实核对自：')) {
  console.error('scripts.md 第十五篇找不到结尾卡上的小字');
  process.exit(1);
}
const SHOT = Object.fromEntries(SHOTS.map(s => [s.id, s]));
const VO = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(VOICE, 'timing.json'), 'utf8')).shots.map(s => [s.id, s]));
for (const s of SHOTS) if (!VO[s.id]) { console.error('配音里缺少 ' + s.id + '，改了 shangguan-pingshi.yaml 要重新配音'); process.exit(1); }

/* ---------- 正史、张说原序与南宋笔记原文卡：与竖版同一套（shangguan-pingshi-quotes.mjs），横版用一行的写法（h / hl） ---------- */
checkQuotes(TABLE, SEC.slice(SEC.indexOf(END)));

/* ---------- 打开网站（桌面版） ---------- */
const { server, base: BASE } = await serveDist();
const dk = await openDesktop();
const { browser, page, cdp, cursor, glide, clickSel, bar, scrollCard, pointAt, expectSel, type } = dk;

// 结尾卡里的电脑画面：上官婉儿的关系图（先截下来，再回到首页开始录）
await page.goto(BASE + '/zh/#person/shangguan-waner', { waitUntil: 'networkidle' });
await page.waitForSelector('#river [data-p="shangguan-waner"]', { timeout: 15000 });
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

async function glideBar(id, ms = 550) {
  let b = null; try { b = await bar(id); } catch (_) { b = null; }
  if (!b || b.x2 - b.x1 < 40 || b.y < 105 || b.y > H - 60) { console.log('注意：时间轴上看不全 ' + id); return; }
  await glide(b.x1 + Math.min(120, (b.x2 - b.x1) / 2), b.y, ms);
}

async function act() {
  // 1. 游戏图片（合成时盖在上面），网站停在全貌
  await mark('n01');

  // 2. 搜索“上官婉儿”，点第一条，鼠标指着开头简介
  await mark('n02');
  await cursor(true); await sleep(200);
  await clickSel('#find', null, 600); await sleep(300);
  await type('上官婉儿', 180);
  await sleep(350); await snap('02a-search');
  await clickSel('.search .s-row[data-id="shangguan-waner"]', 110, 450); await sleep(1100);
  await expectSel('person/shangguan-waner');
  await dk.measure();
  await sleep(200);
  await pointAt('上官仪的孙女', 650); await snap('02-waner');

  // 3–6. 扩建修文馆、二十四学士、代笔唱和、第其甲乙：卡片滚到“劝中宗扩大修文馆”并依次指向对应语句
  await mark('n03');
  await sleep(150); await scrollCard('劝中宗扩大修文馆', 700, 60); await pointAt('劝中宗扩大修文馆', 650); await snap('03-xiuwen');
  await mark('n04');
  await sleep(150); await pointAt('延揽文学之士', 600); await snap('04-xueshi');
  await mark('n05');
  await sleep(150); await pointAt('常代帝后与群臣唱和', 600); await snap('05-daibi');
  await mark('n06');
  await sleep(150); await pointAt('评定诗文的高下', 600); await snap('06-jiayi');

  // 7–8. 昆明池彩楼评诗（4 张南宋笔记原文卡）
  await mark('n07'); await snap('07-kunming');
  await mark('n08'); await snap('08-shensong');

  // 9. 正史评价两分（《资治通鉴》与《新唐书》）
  await mark('n09'); await snap('09-pingjia');

  // 10. 710 年死在李隆基刀下、玄宗收编文集二十卷：先指着时间轴上的唐玄宗与卡片里“斩于旗下”
  await mark('n10');
  await glideBar('li-longji', 550); await sleep(200);
  await scrollCard('把她斩于旗下，年四十七', 750, 60); await pointAt('斩于旗下', 600); await snap('10-xuanzong');

  // 11. 张说原序与太平公主：指着卡片里的“也与太平公主交好”
  await mark('n11');
  await sleep(150); await pointAt('也与太平公主交好', 650); await snap('11-taiping');

  // 12. 撤卡：二十卷文集失传、《全唐诗》存三十二首，卡片滚回开头露出“唐代女官、诗人”
  await mark('n12');
  await sleep(150); await scrollCard(null, 800); await pointAt('上官仪的孙女', 650); await snap('12-waner');

  // 13. 关系图：鼠标依次滑过武则天、唐中宗、太平公主、唐玄宗的生卒条；念到“历史长河”时结尾卡淡入
  await mark('n13');
  await glideBar('wu-zetian', 500); await sleep(120);
  await glideBar('li-xian', 500); await sleep(120);
  await glideBar('taiping-gongzhu', 500); await sleep(120);
  await glideBar('li-longji', 500); await sleep(120);
  await glideBar('shangguan-waner', 450); await snap('13-graph');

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
// 官方横版图 1920×882，放大到 1080 高（2351 宽），右移 IMGL=240：上官婉儿的脸在画面约 x 1250（六成五处），左边压暗放字，字不压脸
const IMGL = 240, IMGW = Math.round(1920 * H / 882), DX = dk.detailX;
// 加 SimSun / SimSun-ExtB 兜底，确保“讜”“裒”“嶠”等繁体字绝不缺字
const KAI = "'STKaiti','KaiTi','SimSun','SimSun-ExtB',serif";
const qr = await QRCode.toDataURL(siteQr('shangguan-waner'), { errorCorrectionLevel: 'Q', margin: 2, width: 720, color: { dark: '#1B2A31', light: '#FFFFFF' } });
const SHADE = `<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(13,18,22,.94) 0,rgba(13,18,22,.82) 38%,rgba(13,18,22,0) 64%)"></div>`;
const SERIF = "'Noto Serif SC','Source Han Serif SC','SimSun',serif";
const SERIES = `<div style="position:absolute;left:108px;top:128px;display:flex;align-items:center;font-family:${SERIF};white-space:nowrap">`
  + `<span style="font-size:58px;font-weight:500;letter-spacing:12px;color:#e8dcc0;text-shadow:0 4px 16px rgba(0,0,0,.6)">峡谷之外的</span>`
  + `<span style="margin-left:8px;padding:6px 10px 8px 22px;background:#b3392b;border-radius:4px;font-size:62px;font-weight:900;letter-spacing:12px;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.35)">真实历史</span></div>`;
const CREDIT_TAG = `<div style="position:absolute;right:30px;bottom:24px;font-size:24px;letter-spacing:1px;color:rgba(241,236,224,.85)">${CREDIT}</div>`;
// 文字卡：盖在左边的时间轴上（顶栏、右边的人物卡照常露出），底下留给字幕；南宋笔记卡带朱红徽标区分“南宋笔记 · 正史未载”。
const quoteHtml = q => {
  const txt = q.hl || q.h;
  const lines = txt.split('/');
  const maxL = Math.max(...lines.map(s => [...s.replace(/[【】]/g, '')].length));
  const fs = lines.length >= 4 ? 52 : (maxL >= 18 ? 54 : maxL >= 15 ? 58 : (lines.length >= 3 ? 60 : 66));
  const lh = lines.length >= 4 ? 1.46 : 1.54;
  const header = q.note
    ? `<div style="display:flex;align-items:center;gap:16px;flex-wrap:nowrap">
        <span style="flex:none;padding:4px 14px 5px;border-radius:6px;background:#b3392b;color:#fff;font:700 22px 'Microsoft YaHei';letter-spacing:2px;white-space:nowrap">南宋笔记 · 正史未载</span>
        <span style="font:700 26px 'Microsoft YaHei';letter-spacing:1px;color:#8a5a2b;white-space:nowrap">${q.book}</span>
      </div>`
    : `<div style="${q.book.length > 15 ? "font:700 30px 'Microsoft YaHei';letter-spacing:2px;color:#8a5a2b;white-space:nowrap" : "font:700 32px 'Microsoft YaHei';letter-spacing:4px;color:#8a5a2b"}">${q.book}</div>`;
  const border = q.note ? '2px solid #cfa598' : '2px solid #d9cdb4';
  return `<body style="background:transparent">
  <div style="position:absolute;left:90px;width:${DX - 180}px;top:200px;box-sizing:border-box;padding:42px 56px 48px;border-radius:26px;background:#fbf7ee;border:${border};box-shadow:0 14px 40px rgba(27,42,49,.28)">
    ${header}
    <div style="margin-top:22px;font:400 ${fs}px/${lh} ${KAI};color:#1B2A31;letter-spacing:3px">${txt.replace(/\//g, '<br>').replace(/【/g, '<b style="color:#C4472D">').replace(/】/g, '</b>')}</div>
  </div></body>`;
};
const pages = {
  // 第一屏：横图铺满且右移 240 像素，人物的脸和执笔手偏右（x≈1250），左边压暗放字；单行大字“满朝诗人的裁判”（7 个字，114 像素，“裁判”金色，右缘约 x 960，不压脸），小字“上官婉儿”
  cover: `<body style="background:#0d1216;color:#fff;font-family:'Microsoft YaHei';overflow:hidden">
    <img src="${dataUrl(IMG)}" style="position:absolute;left:${IMGL}px;top:0;height:${H}px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 280px)">${SHADE}
    ${SERIES}
    <div style="position:absolute;left:104px;top:385px;font:700 114px/1.24 ${KAI};letter-spacing:6px;text-shadow:0 6px 30px rgba(0,0,0,.7);white-space:nowrap">满朝诗人的<span style="color:#f2c96b">裁判</span></div>
    <div style="position:absolute;left:112px;top:590px;font-size:38px;letter-spacing:12px;color:rgba(241,236,224,.78)">上官婉儿</div>
    ${CREDIT_TAG}
  </body>`,
  // 开头：盖在推近的游戏图片上的字。系列标题、出处和第一屏同一位置；大字换成一行集标题，下方留给第一句旁白的字幕
  intro: `<body style="background:transparent;color:#fff;font-family:'Microsoft YaHei'">${SHADE}
    <div style="position:absolute;left:0;right:0;bottom:0;height:260px;background:linear-gradient(transparent,rgba(13,18,22,.8))"></div>
    ${SERIES}
    <div style="position:absolute;left:110px;top:262px;font:700 52px ${KAI};letter-spacing:5px;color:#f1ece0;text-shadow:0 3px 14px rgba(0,0,0,.6)">上官婉儿：满朝诗人的裁判</div>
    ${CREDIT_TAG}
  </body>`,
  // 结尾卡：左边电脑画面（上官婉儿的关系图），右边二维码、网址、标语（endContact）；下面小字是核实过的史料（只显示、不念）
  end: `<body style="background:radial-gradient(circle at 30% 40%,#f7f3ea 0,${PAPER} 55%,#e4dccb 100%);font-family:'Microsoft YaHei';color:#1B2A31">
    <div style="position:absolute;left:0;right:0;top:44px;text-align:center;font:700 34px 'Microsoft YaHei';letter-spacing:6px;color:#8a5a2b">峡谷之外 · 上官婉儿</div>
    <div style="position:absolute;left:110px;top:150px;width:900px;height:506px;padding:14px;border-radius:22px;background:#1B2A31;box-shadow:0 26px 60px rgba(27,42,49,.3)">
      <img src="${dataUrl(path.join(OUT, 'focus.png'))}" style="width:100%;height:100%;display:block;border-radius:10px"></div>
    <div style="position:absolute;left:500px;top:684px;width:120px;height:26px;background:#1B2A31;border-radius:0 0 8px 8px"></div>
    <div style="position:absolute;left:1110px;top:150px">
      <div style="font:400 112px ${KAI};letter-spacing:.14em;line-height:1.1">历史长河</div>
      <div style="margin-top:10px;font-size:36px;color:#55676C;letter-spacing:.1em">一张图，看懂各国历史</div>
      ${endContact(qr, '扫码看婉儿的关系图', 40)}
    </div>
    <div style="position:absolute;left:40px;right:40px;top:792px;text-align:center;font-size:21px;line-height:1.48;color:#5f6c6f">${SOURCES}</div>
  </body>`,
};
QUOTES.forEach((q, i) => { pages['quote' + i] = quoteHtml(q); });
await renderPages(pages, OUT, ['end', 'cover'], W, H);
if (STILL) { console.log('截图在', path.join(OUT, 'stills'), '；底图、文字卡在', OUT); process.exit(0); }

console.log(`录制 ${TOTAL.toFixed(1)}s，${frames.length} 帧`);
fs.writeFileSync(path.join(OUT, 'marks.json'), JSON.stringify({ total: TOTAL, marks }, null, 1));
framesToVideo(frames, TOTAL, WORK, 'screen.mp4', W, H);

/* ---------- 开头的游戏图片：铺满画面（位置同第一屏，右移 IMGL），朝人物的脸缓慢推近 ---------- */
const introLen = at('n02') + 0.6, N = Math.round(introLen * 30);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-framerate', '30', '-t', introLen.toFixed(3), '-i', IMG, '-i', path.join(OUT, 'intro.png'), '-filter_complex',
  `[0:v]scale=${IMGW}:${H}:flags=lanczos,pad=${IMGW + IMGL}:${H}:${IMGL}:0:color=0x0d1216,crop=${W}:${H}:0:0,scale=${W * 2}:${H * 2}:flags=lanczos,`
  + `zoompan=z='1+0.08*on/${N}':x='iw*0.65-(iw/zoom*0.65)':y='ih*0.30-(ih/zoom*0.30)':d=1:s=${W}x${H}:fps=30[fg];`
  + `[fg][1:v]overlay=0:0,format=yuv420p`,
  '-t', introLen.toFixed(3), '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', path.join(WORK, 'intro.mp4')]);

/* ---------- 字幕：断句和对时同竖版；横版放在画面下方正中 ---------- */
writeSubs({ marks, shot: SHOT, vo: VO, voiceDir: VOICE, total: TOTAL, outDir: OUT, introId: 'n01', landscape: true });

/* ---------- 文字卡的出现、消失时间（同竖版） ---------- */
const tOf = ([id, snip]) => (snip ? at(id) + VOLEAD + VO[id].dur * fracBefore(SHOT[id].say, snip) - 0.15 : at(id));
const tEnd = tOf(['n13', '历史长河']);
const qt = QUOTES.map((q, i) => {
  const a = tOf(q.on), nx = QUOTES[i + 1];
  const b = q.off ? tOf(q.off) - 0.1 : nx ? tOf(nx.on) : tEnd;
  return { a, b, cross: !q.off && !!nx };
});
fs.writeFileSync(path.join(OUT, 'quotes.txt'), QUOTES.map((q, i) => `${qt[i].a.toFixed(2)} → ${qt[i].b.toFixed(2)}  ${q.book}  ${q.h}`).join('\n'));

/* ---------- 合成 ---------- */
// 输入：0 录屏，1 开头，2 结尾卡，3… 文字卡，再后是旁白，最后是音乐
const T = TOTAL.toFixed(3), tIntro = at('n02') - 0.15;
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
