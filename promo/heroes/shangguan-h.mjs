// 《峡谷之外》第三篇·横版（1920×1080）《上官婉儿：替仇人执笔》：内容、旁白、配音、史书原文卡与竖版（shangguan.mjs）相同，网站画面换成桌面版。
// 用法：node promo/heroes/shangguan-h.mjs [--still] [--music <音乐文件>]
//   先做两件事：仓库根目录 npm run build；配音沿用竖版的（promo/out/heroes/003-shangguan/voice/，见 shangguan.yaml 开头）。
//   --still：不录像，每段结束截一张图到 promo/out/heroes/003-shangguan/h/stills/，同时画出第一屏、原文卡、结尾卡，用来检查位置。
// 成片：promo/out/heroes/003-shangguan/shangguan-h.mp4（不进仓库）；中间文件都在 promo/out/heroes/003-shangguan/h/，不碰竖版的文件。
// 视频文件先在系统临时目录里生成，最后复制过来并整段解码检查（E 盘直接写会写坏，见 episode.mjs 的 checkVideo）。
// 做法同刘邦第五集横版（liubang-chaoyi-h.mjs）：桌面版网站、假鼠标、一镜到底；游戏图片、原文卡、结尾卡是合成时盖上去的。
// 原文卡盖在左边的时间轴上，右边的人物卡照常露出。旁白、原文都是定稿，这里只对照检查，不改。
// 结尾卡用 episode.mjs 的新域名、标语和 endContact()；n17 的画面是时间轴上五人同屏，念到“历史长河”时结尾卡才淡入（同竖版）。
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
import { QUOTES, checkQuotes } from './shangguan-quotes.mjs';

const SRC = path.join(PROMO, 'out', 'heroes', '003-shangguan');
const OUT = path.join(SRC, 'h');
const VOICE = path.join(SRC, 'voice');   // 竖版做好的配音，直接复用
const IMG = path.join(PROMO, 'out', 'heroes', 'img', '513-bigskin-1.jpg');   // 官方图片（默认造型，横版 1920×882），不进仓库
const FINAL = path.join(SRC, 'shangguan-h.mp4');
const WORK = path.join(os.tmpdir(), 'xiagu-shangguan-h');
const argv = process.argv.slice(2), STILL = argv.includes('--still');
const MUSIC = argv.includes('--music') ? argv[argv.indexOf('--music') + 1] : null;
const COVER_SEC = 1.6;   // 第一屏停留秒数（含 0.4 秒淡入正片），同竖版
for (const d of [path.join(OUT, 'stills'), WORK]) fs.mkdirSync(d, { recursive: true });
requireFiles([IMG, path.join(VOICE, 'timing.json'), path.join(DIST, 'zh', 'index.html')], '见本文件开头的用法');

/* ---------- 旁白、第一屏、片尾小字：对照定稿 ---------- */
const SHOTS = loadNarration(path.join(HERE, 'shangguan.yaml'), '## 三、', 17, '不配地图');
const SEC = (() => { const md = fs.readFileSync(path.join(HERE, 'scripts.md'), 'utf8').replace(/\r\n/g, '\n'), i = md.indexOf('## 三、'), j = md.indexOf('\n---', i); return md.slice(i, j < 0 ? undefined : j); })();
const END = '### 核实记录';
const TABLE = SEC.slice(0, SEC.indexOf('不配地图'));
const notRead = TABLE.split('\n').filter(l => l.startsWith('|') && l.includes('不念')).map(l => l.split('|')[2].trim());
const [TITLE_ROW, SOURCES] = notRead;
if (TITLE_ROW !== '峡谷之外的真实历史 / 替仇人执笔 / 上官婉儿') { console.error('scripts.md 第三篇的第一屏文字变了，先改本脚本的第一屏'); process.exit(1); }
if (!SOURCES || !SOURCES.startsWith('史实核对自：')) { console.error('scripts.md 第三篇找不到结尾卡上的小字'); process.exit(1); }
const SHOT = Object.fromEntries(SHOTS.map(s => [s.id, s]));
const VO = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(VOICE, 'timing.json'), 'utf8')).shots.map(s => [s.id, s]));
for (const s of SHOTS) if (!VO[s.id]) { console.error('配音里缺少 ' + s.id + '，改了 shangguan.yaml 要重新配音'); process.exit(1); }

/* ---------- 史书原文的文字卡：与竖版同一套（shangguan-quotes.mjs），横版用一行的写法（h / hl） ---------- */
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
const { mark, until, snap } = tl;
const RELATED = ['wu-zetian', 'li-xian', 'taiping-gongzhu', 'li-longji'], RELATED_N = ['武则天', '唐中宗', '太平公主', '唐玄宗'];

// 卡片里点开事件“唐隆政变”
async function goEvent(id, ms = 600) {
  await scrollCard(`sel:[data-goe="${id}"]`, 450, 380); await sleep(150);
  await clickSel(`#detail [data-goe="${id}"]`, 90, ms); await sleep(750);
  await expectSel('event/' + id);
}
// 从事件卡返回刚才的人物
async function back(id) {
  await scrollCard(null, 300); await sleep(100);
  await clickSel('#detail .d-back', 50, 500); await sleep(750);
  await expectSel('person/' + id);
}
// 时间轴上某条连线标注（如“掌管诏命”）的屏幕坐标
const labelPt = text => page.evaluate(t => {
  const e = [...document.querySelectorAll('#river tspan.rl')].find(x => x.textContent === t);
  if (!e) return null;
  const r = e.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2];
}, text);

async function act() {
  // 1. 游戏图片（合成时盖在上面），网站停在全貌
  await mark('n01');

  // 2. 搜索“上官婉儿”，点第一条，鼠标指着“上官仪的孙女”
  await mark('n02');
  await cursor(true); await sleep(200);
  await clickSel('#find', null, 600); await sleep(300);
  await type('上官婉儿', 180);
  await sleep(350); await snap('02a-search');
  await clickSel('.search .s-row[data-id="shangguan-waner"]', 110, 450); await sleep(1100);
  await expectSel('person/shangguan-waner');
  await dk.measure();
  await sleep(200);
  await pointAt('上官仪的孙女', 700); await snap('02-waner');

  // 3. 关系图：聚焦武则天，鼠标滑到时间轴上武则天的生卒条
  await mark('n03');
  { const b = await bar('wu-zetian'); await glide(b.x1 + Math.min(120, (b.x2 - b.x1) / 2), b.y, 700); }
  await sleep(200); await snap('03-wuzetian');

  // 4–6. 祖父上官仪商量废后、草诏、被诬陷处死：鼠标指着人物卡上的“起草废黜武后的诏书被杀”，原文卡轮换
  await mark('n04');
  await sleep(150); await scrollCard('麟德元年', 800, 60); await pointAt('起草废黜武后的诏书被杀', 700); await snap('04-zhuazi');
  await mark('n05'); await snap('05');
  await mark('n06'); await snap('06');

  // 7. 襁褓中随母入宫服役：鼠标指着“当时还在襁褓中”
  await mark('n07');
  await sleep(150); await pointAt('当时还在襁褓中', 700); await snap('07-qiangbao');

  // 8. 十四岁被召见：鼠标指着“十四岁时被武则天召见”
  await mark('n08');
  await sleep(150); await pointAt('十四岁时被武则天召见', 700); await snap('08-shisi');

  // 9. 掌管诏书：指着“起草和掌管诏命”；念到“当年害死”时原文卡撤下，鼠标滑到时间轴上“掌管诏命”连线
  await mark('n09');
  await sleep(150); await pointAt('起草和掌管诏命', 700); await snap('09a-zhaoming');
  await until(fracBefore(SHOT.n09.say, '当年害死') - 0.04);
  {
    const pt = await labelPt('掌管诏命');
    if (pt) await glide(pt[0], pt[1], 700);
    else { const b = await bar('wu-zetian'); await glide(b.x1 + 80, b.y, 700); }
  }
  await sleep(200); await snap('09b-link');

  // 10. 唐中宗即位封昭容：卡片滚到“中宗复位后”，指着“被封为昭容”
  await mark('n10');
  await sleep(150); await scrollCard('中宗复位后', 800, 60); await pointAt('被封为昭容', 700); await snap('10-zhaorong');

  // 11. 710 年中宗去世，起草遗诏：点开事件“唐隆政变”，指着“起草遗诏”
  await mark('n11');
  await goEvent('tanglong-zhengbian', 550);
  await sleep(150); await pointAt('起草遗诏', 650); await snap('11-tanglong');

  // 12. 韦氏一党删掉相王辅政：指着“条文也被删去”
  await mark('n12');
  await sleep(150); await pointAt('条文也被删去', 650); await snap('12-shandiao');

  // 13. 同一个月李隆基起兵（撤卡）：卡片滚到“相王的第三子临淄王李隆基”，指着“临淄王李隆基”
  await mark('n13');
  await sleep(150); await scrollCard('相王的第三子临淄王李隆基', 800, 60); await pointAt('相王的第三子临淄王李隆基', 650); await snap('13-qibing');

  // 14–15. 持烛迎接、刘幽求说情、斩于旗下：卡片滚到“上官婉儿出迎时也被斩于旗下”
  await mark('n14');
  await sleep(150); await scrollCard('上官婉儿出迎时也被斩于旗下', 800, 60); await pointAt('上官婉儿出迎时', 650); await snap('14-chizhu');
  await mark('n15');
  await sleep(150); await pointAt('斩于旗下', 600); await snap('15-zhan');

  // 16. 2013 年出土墓志（撤卡）：返回上官婉儿人物卡，滚到“2013 年，她的墓志”并指着
  await mark('n16');
  await back('shangguan-waner');
  await sleep(150); await scrollCard('2013 年，她的墓志', 800, 60); await pointAt('2013 年，她的墓志', 650); await snap('16-muzhi');

  // 17. 关系图：鼠标依次滑过武则天、唐中宗、太平公主、唐玄宗的生卒条；念到“历史长河”时结尾卡淡入
  await mark('n17');
  await snap('17a');
  for (const [i, id] of RELATED.entries()) {
    let b = null; try { b = await bar(id); } catch (_) { b = null; }
    if (!b || b.x2 - b.x1 < 40 || b.y < 105 || b.y > H - 60) { console.log('注意：时间轴上看不全' + RELATED_N[i]); continue; }
    await glide(b.x1 + Math.min(120, (b.x2 - b.x1) / 2), b.y, 450); await sleep(150);
  }
  await snap('17-graph');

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
// 官方横版图 1920×882，放大到 1080 高（2351 宽），右移 IMGL=240：上官婉儿的脸在原图 x 825 一带，右移后在画面约 x 1250（六成五处），左边压暗放字，字不压脸
const IMGL = 240, IMGW = Math.round(1920 * H / 882), DX = dk.detailX;
const KAI = "'STKaiti','KaiTi',serif";
const qr = await QRCode.toDataURL(siteQr('shangguan-waner'), { errorCorrectionLevel: 'Q', margin: 2, width: 720, color: { dark: '#1B2A31', light: '#FFFFFF' } });
const SHADE = `<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(13,18,22,.94) 0,rgba(13,18,22,.82) 36%,rgba(13,18,22,0) 62%)"></div>`;
const SERIF = "'Noto Serif SC','Source Han Serif SC','SimSun',serif";
const SERIES = `<div style="position:absolute;left:108px;top:128px;display:flex;align-items:center;font-family:${SERIF};white-space:nowrap">`
  + `<span style="font-size:58px;font-weight:500;letter-spacing:12px;color:#e8dcc0;text-shadow:0 4px 16px rgba(0,0,0,.6)">峡谷之外的</span>`
  + `<span style="margin-left:8px;padding:6px 10px 8px 22px;background:#b3392b;border-radius:4px;font-size:62px;font-weight:900;letter-spacing:12px;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.35)">真实历史</span></div>`;
const CREDIT_TAG = `<div style="position:absolute;right:30px;bottom:24px;font-size:24px;letter-spacing:1px;color:rgba(241,236,224,.85)">${CREDIT}</div>`;
// 文字卡：盖在左边的时间轴上（顶栏、右边的人物卡照常露出），底下留给字幕。
const quoteHtml = q => `<body style="background:transparent">
  <div style="position:absolute;left:90px;width:${DX - 180}px;top:200px;box-sizing:border-box;padding:46px 60px 54px;border-radius:26px;background:#fbf7ee;border:2px solid #d9cdb4;box-shadow:0 14px 40px rgba(27,42,49,.28)">
    <div style="font:700 32px 'Microsoft YaHei';letter-spacing:4px;color:#8a5a2b">${q.book}</div>
    <div style="margin-top:26px;font:400 ${q.hl && q.hl.split('/').length >= 3 ? 60 : 66}px/1.55 ${KAI};color:#1B2A31;letter-spacing:3px">${(q.hl ? q.hl.replace(/\//g, '<br>') : q.h).replace(/【/g, '<b style="color:#C4472D">').replace(/】/g, '</b>')}</div>
  </div></body>`;
const pages = {
  // 第一屏：横图铺满且右移 240 像素，人物的脸和执笔手偏右，左边压暗放字；大标题“替仇人执笔”（5 个字，150 像素，“执笔”金色），小字“上官婉儿”
  cover: `<body style="background:#0d1216;color:#fff;font-family:'Microsoft YaHei';overflow:hidden">
    <img src="${dataUrl(IMG)}" style="position:absolute;left:${IMGL}px;top:0;height:${H}px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 280px)">${SHADE}
    ${SERIES}
    <div style="position:absolute;left:104px;top:370px;font:700 150px/1.24 ${KAI};letter-spacing:12px;text-shadow:0 6px 30px rgba(0,0,0,.7)">替仇人<span style="color:#f2c96b">执笔</span></div>
    <div style="position:absolute;left:112px;top:605px;font-size:38px;letter-spacing:12px;color:rgba(241,236,224,.78)">上官婉儿</div>
    ${CREDIT_TAG}
  </body>`,
  // 开头：盖在推近的游戏图片上的字。系列标题、出处和第一屏同一位置；大字换成一行集标题，下方留给第一句旁白的字幕
  intro: `<body style="background:transparent;color:#fff;font-family:'Microsoft YaHei'">${SHADE}
    <div style="position:absolute;left:0;right:0;bottom:0;height:260px;background:linear-gradient(transparent,rgba(13,18,22,.8))"></div>
    ${SERIES}
    <div style="position:absolute;left:110px;top:262px;font:700 54px ${KAI};letter-spacing:6px;color:#f1ece0;text-shadow:0 3px 14px rgba(0,0,0,.6)">上官婉儿：替仇人执笔</div>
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
    <div style="position:absolute;left:60px;right:60px;top:800px;text-align:center;font-size:25px;line-height:1.5;color:#5f6c6f">${SOURCES}</div>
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
const tEnd = tOf(['n17', '历史长河']);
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
