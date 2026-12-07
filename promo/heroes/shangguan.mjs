// 《峡谷之外》第三篇《上官婉儿：替仇人执笔》（scripts.md 第三篇；竖屏 1080×1920）：
//   第一屏标题画面 → 开头游戏图片 → 网站手机画幅录屏（上官婉儿的人物卡、关系图、事件“唐隆政变”）+ 史书原文卡 → 结尾卡。不配地图。
// 用法：node promo/heroes/shangguan.mjs [--still] [--music <音乐文件>]
//   先做两件事：仓库根目录 npm run build；按 shangguan.yaml 开头的命令配音。
//   --still：不录像，每段结束截一张图到 promo/out/heroes/003-shangguan/stills/，用来检查位置；同时画出各张底图和文字卡。
// 成片：promo/out/heroes/003-shangguan/shangguan.mp4（不进仓库）。第一屏另存为 cover.png。
// 做法照刘邦第五集（liubang-chaoyi.mjs），通用的部分在 episode.mjs。旁白文字是定稿，这里只对照检查，不改。
// 网站上没有上官仪的条目，讲祖父那一段画面停在上官婉儿的人物卡和关系图上，靠史书原文卡（共 13 张）。
// 结尾卡用 episode.mjs 的新域名、标语和 endContact()；n17 的画面是上官婉儿的关系图（五人同屏），念到“历史长河”时结尾卡才淡入。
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
import { QUOTES, checkQuotes } from './shangguan-quotes.mjs';

const OUT = path.join(PROMO, 'out', 'heroes', '003-shangguan');
const WORK = path.join(os.tmpdir(), 'xiagu-shangguan');   // 录屏、开头、正片、成片先写在这里（E 盘直接写会写坏，见 episode.mjs checkVideo）
const VOICE = path.join(OUT, 'voice');
const IMG = path.join(PROMO, 'out', 'heroes', 'img', '513-bigskin-1.jpg');       // 官方图片（默认造型，横版 1920×882），不进仓库
const IMG_V = path.join(PROMO, 'out', 'heroes', 'img', '513-mobileskin-1.jpg');   // 官方图片（默认造型，竖版 727×1071），第一屏用
const argv = process.argv.slice(2), STILL = argv.includes('--still');
const MUSIC = argv.includes('--music') ? argv[argv.indexOf('--music') + 1] : null;
const COVER_SEC = 1.6;   // 第一屏停留秒数（含 0.4 秒淡入正片）
for (const d of [path.join(OUT, 'stills'), WORK]) fs.mkdirSync(d, { recursive: true });
requireFiles([IMG, IMG_V, path.join(VOICE, 'timing.json'), path.join(DIST, 'zh', 'index.html')], '见本文件开头的用法');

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

// 原文卡与横版（shangguan-h.mjs）同一套，写在 shangguan-quotes.mjs 里；开录前对照定稿和核实记录，对不上就停。
checkQuotes(TABLE, SEC.slice(SEC.indexOf(END)));

/* ---------- 打开网站 ---------- */
const { server, base: BASE } = await serveDist();
const ph = await openPhone();
const { browser, page, cdp, tapSel, scrollCard, openCard, closeCard, expectFocus, type } = ph;

// 结尾卡里的手机画面：上官婉儿的关系图（先截下来，再回到首页开始录）
await page.goto(BASE + '/zh/#person/shangguan-waner', { waitUntil: 'networkidle' });
await page.waitForSelector('#mseg [data-map]', { timeout: 15000 });
await sleep(1200);
await page.screenshot({ path: path.join(OUT, 'focus.png') });
await page.goto('about:blank');
await page.goto(BASE + '/zh/', { waitUntil: 'networkidle' });
await page.waitForSelector('#mpeople', { timeout: 15000 });
await sleep(1500);

const tl = makeTimeline({ shot: SHOT, vo: VO, still: STILL, stillDir: path.join(OUT, 'stills'), page });
const { mark, until, snap } = tl;

// 卡片里点开事件“唐隆政变”
async function goEvent(id, name) {
  await openCard();
  await scrollCard(`sel:[data-goe="${id}"]`, 500, 200); await sleep(150);
  await tapSel(`#msheet [data-goe="${id}"]`); await sleep(1000);
  await expectFocus(name);
  await openCard();
}
// 从事件卡返回刚才的人物
async function back(name) {
  await scrollCard(null, 400); await sleep(150);
  await tapSel('#msheet .d-back'); await sleep(1100);
  await expectFocus(name);
}

async function act() {
  // 1. 游戏图片（合成时盖在上面），网站停在全貌
  await mark('n01');

  // 2. 搜索“上官婉儿”，点第一条，展开人物卡停在开头（可见“上官婉儿是宰相上官仪的孙女”）
  await mark('n02');
  await sleep(200);
  await tapSel('#mfind'); await sleep(400);
  await type('上官婉儿', 180);
  await sleep(350); await snap('02a-search');
  await tapSel('.s-row[data-id="shangguan-waner"]'); await sleep(1000);
  await expectFocus('上官婉儿');
  await openCard(); await sleep(200); await snap('02-waner');

  // 3. 关系图：收起卡片，露出上官婉儿与武则天、唐中宗、太平公主、唐玄宗的关系图
  await mark('n03');
  await sleep(150); await closeCard(); await sleep(300); await snap('03-graph');

  // 4–6. 祖父上官仪商量废后、草诏、被诬陷处死：展开卡片滚到“麟德元年”，原文卡轮换
  await mark('n04');
  await openCard(); await sleep(150);
  await scrollCard('麟德元年', 900, 30); await snap('04-zhuazi');
  await mark('n05'); await snap('05');
  await mark('n06'); await snap('06');

  // 7. 襁褓中随母入宫服役：卡片滚到“随母亲郑氏没入宫中”
  await mark('n07');
  await sleep(100); await scrollCard('随母亲郑氏没入宫中', 800, 30); await snap('07-qiangbao');

  // 8. 十四岁被召见：卡片滚到“她在宫中长大”
  await mark('n08');
  await sleep(100); await scrollCard('她在宫中长大', 800, 30); await snap('08-shisi');

  // 9. 掌管诏书：卡片滚到“为武则天起草和掌管诏命”；念到“当年害死”时原文卡撤下，同步收起卡片露出关系图上的“掌管诏命”连线
  await mark('n09');
  await sleep(100); await scrollCard('为武则天起草和掌管诏命', 800, 30); await snap('09a-zhaoming');
  await until(fracBefore(SHOT.n09.say, '当年害死') - 0.04);
  await closeCard(); await sleep(200); await snap('09b-link');

  // 10. 唐中宗即位封昭容：展开卡片滚到“中宗复位后”
  await mark('n10');
  await openCard(); await sleep(150);
  await scrollCard('中宗复位后', 900, 30); await snap('10-zhaorong');

  // 11. 710 年中宗去世，起草遗诏：点开事件“唐隆政变”，卡片停在开头
  await mark('n11');
  await goEvent('tanglong-zhengbian', '唐隆政变');
  await sleep(150); await snap('11-tanglong');

  // 12. 韦氏一党删掉相王辅政：卡片滚到“原定由相王李旦参与辅政的条文也被删去”
  await mark('n12');
  await sleep(100); await scrollCard('原定由相王李旦参与辅政', 800, 30); await snap('12-shandiao');

  // 13. 同一个月李隆基起兵（撤卡）：卡片滚到“相王的第三子临淄王李隆基”
  await mark('n13');
  await sleep(100); await scrollCard('相王的第三子临淄王李隆基', 900, 30); await snap('13-qibing');

  // 14–15. 持烛迎接、刘幽求说情、斩于旗下：卡片滚到“上官婉儿出迎时也被斩于旗下”
  await mark('n14');
  await sleep(100); await scrollCard('上官婉儿出迎时也被斩于旗下', 900, 30); await snap('14-chizhu');
  await mark('n15'); await snap('15');

  // 16. 2013 年出土墓志（撤卡）：回到上官婉儿人物卡，滚到“2013 年，她的墓志”
  await mark('n16');
  await back('上官婉儿');
  await openCard(); await sleep(150);
  await scrollCard('2013 年，她的墓志', 900, 30); await snap('16-muzhi');

  // 17. 关系图：收起卡片，露出上官婉儿与武则天、唐中宗、太平公主、唐玄宗五人同屏；念到“历史长河”时结尾卡淡入
  await mark('n17');
  await closeCard(); await sleep(300); await snap('17-graph');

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
const PW = 700, PH = Math.round(PW * VH / VW), PX = (1080 - PW) / 2, PY = 1920 - PH - 50;
const KAI = "'STKaiti','KaiTi',serif";
const TITLE = `<div style="position:absolute;left:0;right:0;top:52px;text-align:center;font:700 38px 'Microsoft YaHei';letter-spacing:6px;color:#8a5a2b">峡谷之外 · 上官婉儿</div>`;
const qr = await QRCode.toDataURL(siteQr('shangguan-waner'), { errorCorrectionLevel: 'Q', margin: 2, width: 720, color: { dark: '#1B2A31', light: '#FFFFFF' } });
// 文字卡：盖在手机画面上半截（关系图那一块），下半截照常露出网站上的卡片
const quoteHtml = q => `<body style="background:transparent">
  <div style="position:absolute;left:60px;right:60px;top:${PY + 150}px;padding:38px 46px 44px;border-radius:26px;background:#fbf7ee;border:2px solid #d9cdb4;box-shadow:0 14px 40px rgba(27,42,49,.28)">
    <div style="font:700 30px 'Microsoft YaHei';letter-spacing:4px;color:#8a5a2b">${q.book}</div>
    <div style="margin-top:20px;font:400 ${q.v.split('/').length >= 5 ? 54 : 62}px/1.48 ${KAI};color:#1B2A31;letter-spacing:2px">${q.v.replace(/\//g, '<br>').replace(/【/g, '<b style="color:#C4472D">').replace(/】/g, '</b>')}</div>
  </div></body>`;
// 系列标题——“朱红印章”刊头（项目方 2026-11-28 选定）
const SERIF = "'Noto Serif SC','Source Han Serif SC','SimSun',serif";
const SERIES = `<div style="position:absolute;left:0;right:0;top:104px;display:flex;justify-content:center;align-items:center;font-family:${SERIF};white-space:nowrap">`
  + `<span style="font-size:66px;font-weight:500;letter-spacing:12px;color:#e8dcc0;text-shadow:0 4px 16px rgba(0,0,0,.6)">峡谷之外的</span>`
  + `<span style="margin-left:8px;padding:6px 10px 8px 22px;background:#b3392b;border-radius:4px;font-size:72px;font-weight:900;letter-spacing:12px;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.35)">真实历史</span></div>`;
const pages = {
  // 第一屏（成片第一帧，也是平台上的预览图）：竖版图居中，横版图模糊垫底；大标题“替仇人执笔”（5 个字，单行 154 像素，“执笔”金色），小字“上官婉儿”
  cover: `<body style="background:#0d1216;color:#fff;font-family:'Microsoft YaHei'">
    <img src="${dataUrl(IMG)}" style="position:absolute;left:-760px;top:0;height:1920px;filter:blur(30px) brightness(.55) saturate(.8)">
    <img src="${dataUrl(IMG_V)}" style="position:absolute;left:0;top:260px;width:1080px;
      -webkit-mask-image:linear-gradient(transparent 0,rgba(0,0,0,.55) 100px,#000 280px,#000 940px,transparent 1340px)">
    <div style="position:absolute;left:0;right:0;top:0;height:520px;background:linear-gradient(rgba(13,18,22,.92) 0,rgba(13,18,22,.75) 200px,transparent)"></div>
    <div style="position:absolute;left:0;right:0;top:1120px;bottom:0;background:linear-gradient(transparent,rgba(13,18,22,.9) 280px,#0d1216 500px)"></div>
    ${SERIES}
    <div style="position:absolute;left:0;right:0;top:1430px;text-align:center;font:700 154px/1.22 ${KAI};letter-spacing:14px;text-indent:14px;text-shadow:0 6px 30px rgba(0,0,0,.7)">替仇人<span style="color:#f2c96b">执笔</span></div>
    <div style="position:absolute;left:0;right:0;top:1675px;text-align:center;font-size:38px;letter-spacing:12px;text-indent:12px;color:rgba(241,236,224,.78)">上官婉儿</div>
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
    <div style="position:absolute;left:0;right:0;top:256px;text-align:center;font:700 48px ${KAI};letter-spacing:6px;text-indent:6px;color:#f1ece0;text-shadow:0 3px 14px rgba(0,0,0,.6)">上官婉儿：替仇人执笔</div>
    <div style="position:absolute;left:36px;top:1466px;padding:8px 18px;border-radius:8px;background:rgba(0,0,0,.55);font-size:28px;letter-spacing:1px;color:#f1ece0">${CREDIT}</div>
  </body>`,
  // 结尾卡：二维码、网址、标语（endContact）；最下面小字是核实过的史料（只显示、不念）
  end: `<body style="background:${PAPER};font-family:'Microsoft YaHei';color:#1B2A31">${TITLE}
    <div style="position:absolute;left:0;right:0;top:${PY - 60}px;display:flex;flex-direction:column;align-items:center">
      <div style="width:340px;height:690px;border-radius:48px;background:#1B2A31;padding:13px;box-sizing:border-box;box-shadow:0 26px 60px rgba(27,42,49,.3)">
        <img src="${dataUrl(path.join(OUT, 'focus.png'))}" style="width:100%;height:100%;object-fit:cover;object-position:top;border-radius:36px;display:block"></div>
      <div style="margin-top:30px;font:400 108px ${KAI};letter-spacing:.14em;margin-right:-.14em;line-height:1.1">历史长河</div>
      <div style="margin-top:8px;font-size:36px;color:#55676C;letter-spacing:.1em">一张图，看懂各国历史</div>
      ${endContact(qr, '扫码看婉儿的关系图')}
    </div>
    <div style="position:absolute;left:50px;right:50px;bottom:34px;text-align:center;font-size:25px;line-height:1.48;color:#5f6c6f">${SOURCES}</div>
  </body>`,
};
QUOTES.forEach((q, i) => { pages['quote' + i] = quoteHtml(q); });
await renderPages(pages, OUT, ['end', 'cover']);
if (STILL) { console.log('截图在', path.join(OUT, 'stills'), '；底图、文字卡在', OUT); process.exit(0); }

console.log(`录制 ${TOTAL.toFixed(1)}s，${frames.length} 帧`);
fs.writeFileSync(path.join(OUT, 'marks.json'), JSON.stringify({ total: TOTAL, marks }, null, 1));
framesToVideo(frames, TOTAL, WORK, 'phone.mp4');

/* ---------- 开头的游戏图片：模糊的同一张图垫底，中间是人物（裁出脸、执笔手和上身），缓慢推近 ---------- */
const introLen = at('n02') + 0.6, N = Math.round(introLen * 30);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-framerate', '30', '-t', introLen.toFixed(3), '-i', IMG, '-i', path.join(OUT, 'intro.png'), '-filter_complex',
  `[0:v]split[a][b];[a]scale=-2:1920,crop=1080:1920,boxblur=26:4,eq=brightness=-0.3:saturation=0.75[bg];`
  + `[b]crop=794:882:540:0,scale=3176:3528:flags=lanczos,zoompan=z='1+0.1*on/${N}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1200:fps=30[fg];`
  + `[bg][fg]overlay=0:330[c];[c][1:v]overlay=0:0,format=yuv420p`,
  '-t', introLen.toFixed(3), '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', path.join(WORK, 'intro.mp4')]);

/* ---------- 字幕 ---------- */
writeSubs({ marks, shot: SHOT, vo: VO, voiceDir: VOICE, total: TOTAL, outDir: OUT, introId: 'n01' });

/* ---------- 文字卡的出现、消失时间；结尾卡在 n17 念到“历史长河”时淡入 ---------- */
const tOf = ([id, snip]) => (snip ? at(id) + VOLEAD + VO[id].dur * fracBefore(SHOT[id].say, snip) - 0.15 : at(id));
const tEnd = tOf(['n17', '历史长河']);
const qt = QUOTES.map((q, i) => {
  const a = tOf(q.on), nx = QUOTES[i + 1];
  const b = q.off ? tOf(q.off) - 0.1 : nx ? tOf(nx.on) : tEnd;
  return { a, b, cross: !q.off && !!nx };
});
fs.writeFileSync(path.join(OUT, 'quotes.txt'), QUOTES.map((q, i) => `${qt[i].a.toFixed(2)} → ${qt[i].b.toFixed(2)}  ${q.book}  ${q.v.replace(/\//g, '')}`).join('\n'));

/* ---------- 合成 ---------- */
// 输入：0 底色，1 录屏，2 外框，3 开头，4 结尾卡，5… 文字卡，再后是旁白，最后是音乐
const T = TOTAL.toFixed(3), tIntro = at('n02') - 0.15;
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
  const outF = `,fade=out:st=${(cross ? b : b - 0.3).toFixed(3)}:d=0.3:alpha=1`;
  vf += `[${Q0 + i}:v]format=rgba,fade=in:st=${a.toFixed(3)}:d=0.3:alpha=1${outF}[qq${i}];`
    + `[q${i}][qq${i}]overlay=0:0:enable='between(t,${a.toFixed(3)},${(cross ? b + 0.3 : b).toFixed(3)})'[q${i + 1}];`;
});
vf += `[4:v]format=rgba,fade=in:st=${tEnd.toFixed(3)}:d=0.5:alpha=1[end];[q${QUOTES.length}][end]overlay=0:0,subtitles=subs.ass,`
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
copyChecked(path.join(WORK, 'final.mp4'), path.join(OUT, 'shangguan.mp4'));
fs.rmSync(WORK, { recursive: true, force: true });
console.log('成片：', path.join(OUT, 'shangguan.mp4'), FULL + 's');
