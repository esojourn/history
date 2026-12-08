// 平台封面的另一稿（参考，供项目方挑选）：不用游戏图片，画面用网站界面——刘邦的关系图（A）或刘邦的人物介绍卡（B）。
// 项目方 2026-12-05 选定 A（关系图）做第十二篇的平台封面：脚本最后把 A 的 4:3、3:4 复制成 012-liubang-chaoyi/cover-4x3.png、cover-3x4.png
// （逐字节核对）。原来用游戏图的两张改名为 cover-4x3-game.png、cover-3x4-game.png 留着；视频第一屏没有换。
// 注意：covers.mjs 里也有这一期，再跑 covers.mjs liubang-chaoyi 会用游戏图的版本盖掉，要再跑一次本脚本。
// 第十三篇（斩白蛇）起，项目方要求平台封面都按 A 稿做：只出 A，四种尺寸。新增一期在下面 EPISODES 里加一行。
// 用法：node promo/heroes/covers-site.mjs [期名]   （先在仓库根目录 npm run build；不写期名就全部重出）
// 输出：promo/out/heroes/<成片目录>/cover-alt/ 下各稿各四种尺寸（第十二篇 A、B 共 8 张，第十三篇起只有 A 的 4 张）
//   3x4（1080×1440）、4x3（1440×1080）、9x16（1080×1920，同竖版第一屏）、16x9（1920×1080，同横版第一屏）。
// 字同这一期第一屏：系列刊头“峡谷之外的 真实历史”（朱红印章）、两行大标题（后一行朱红）、小字人物名。大标题字号按最长一行自动缩小，不压手机。
// 网站画面是现场截的图（手机 390×844、3 倍清晰度；电脑 1920×1080、1.5 倍），截完先存在同一目录的 shot-*.png。
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { PROMO, CHROME, PAPER, sleep, serveDist, dataUrl } from './episode.mjs';

// dir：成片目录；person：网站人物编号；lines：两行大标题（或 inline：[前半, 红字后半] 单行大标题）；name：小字人物名；descA/descB：4:3 左栏说明；variants：出哪几稿（A 关系图，B 人物介绍卡）
const EPISODES = {
  'liubang-chaoyi': { dir: '012-liubang-chaoyi', person: 'liu-bang', lines: ['功臣喝醉砍柱子', '一个儒生来立规矩'], name: '刘邦', descA: '网站上刘邦的关系图：<br>萧何、韩信、樊哙、周勃、曹参……', descB: '网站上刘邦的人物介绍', variants: ['A', 'B'] },
  'liubang-baishe': { dir: '013-liubang-baishe', person: 'liu-bang', lines: ['斩白蛇', '一个写进史书的传说'], name: '番外 · 刘邦', descA: '网站上刘邦的关系图：<br>萧何、韩信、樊哙、周勃、曹参……', descB: '网站上刘邦的人物介绍', variants: ['A'] },
  shangguan: { dir: '003-shangguan', person: 'shangguan-waner', inline: ['替仇人', '执笔'], name: '上官婉儿', descA: '网站上上官婉儿的关系图：<br>武则天、唐中宗、太平公主、唐玄宗', descB: '网站上上官婉儿的人物介绍', variants: ['A'] },
  'shangguan-muzhi': { dir: '014-shangguan-muzhi', person: 'shangguan-waner', lines: ['史书和墓志', '两个完全不同的人'], name: '上官婉儿', descA: '网站上上官婉儿的关系图：<br>武则天、唐中宗、太平公主、唐玄宗', descB: '网站上上官婉儿的人物介绍', variants: ['A'] },
  'shangguan-pingshi': { dir: '015-shangguan-pingshi', person: 'shangguan-waner', inline: ['满朝诗人的', '裁判'], name: '上官婉儿', descA: '网站上上官婉儿的关系图：<br>武则天、唐中宗、太平公主、唐玄宗', descB: '网站上上官婉儿的人物介绍', variants: ['A'] },
};
const want = process.argv.slice(2);
for (const k of want) if (!EPISODES[k]) { console.error('没有这一期：' + k); process.exit(1); }
const todo = Object.entries(EPISODES).filter(([k]) => !want.length || want.includes(k));
const OUT = path.join(PROMO, 'out', 'heroes', 'tmp', 'covers-site-shots');   // 网站截图（按人物分别保存）
fs.mkdirSync(OUT, { recursive: true });

/* ---------- 截网站（按本次用到的人物分别截） ---------- */
const persons = [...new Set(todo.map(([, ep]) => ep.person))];
const needCard = p => todo.some(([, ep]) => ep.person === p && ep.variants.includes('B'));
const shotPath = (p, kind) => path.join(OUT, `shot-${p}-${kind}.png`);
const { server, base } = await serveDist();
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none'] });
for (const person of persons) {
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'zh-CN' });
    await ctx.addInitScript(() => { try { localStorage.setItem('fz', '1'); } catch (_) {} });
    await ctx.route(/googletagmanager|google-analytics/, r => r.abort());
    const p = await ctx.newPage();
    await p.goto(base + '/zh/#person/' + person, { waitUntil: 'networkidle' });
    await p.waitForSelector('#mseg [data-map]', { timeout: 15000 }); await sleep(1500);
    await p.screenshot({ path: shotPath(person, 'phone-graph') });
    if (needCard(person)) {
      // 展开卡片（半屏），停在开头：名字、生卒、一句话简介和第一段
      await p.locator('#msheet .mgrip').first().click(); await sleep(800);
      await p.evaluate(() => { document.querySelector('#msheet').scrollTop = 0; }); await sleep(300);
      await p.screenshot({ path: shotPath(person, 'phone-card') });
    }
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1.5, locale: 'zh-CN' });
    await ctx.addInitScript(() => { try { localStorage.setItem('fz', '1.3'); } catch (_) {} });
    await ctx.route(/googletagmanager|google-analytics/, r => r.abort());
    const p = await ctx.newPage();
    await p.goto(base + '/zh/#person/' + person, { waitUntil: 'networkidle' });
    await p.waitForSelector(`#river [data-p="${person}"]`, { timeout: 15000 }); await sleep(1800);
    await p.screenshot({ path: shotPath(person, 'desktop') });
    await ctx.close();
  }
}
server.close();

/* ---------- 排版 ---------- */
const KAI = "'STKaiti','KaiTi',serif", SERIF = "'Noto Serif SC','Source Han Serif SC','SimSun',serif";
let EP, D;   // 每一期在下面循环里设
// 系列刊头：浅底上用深色版——“峡谷之外的”深棕，“真实历史”白字朱红方块（同第一屏的朱红印章）
const series = (fs1, fs2) => `<div style="display:flex;align-items:center;font-family:${SERIF};white-space:nowrap">
  <span style="font-size:${fs1}px;font-weight:600;letter-spacing:.18em;color:#6b4a2a">峡谷之外的</span>
  <span style="margin-left:8px;padding:.08em .14em .12em .32em;background:#b3392b;border-radius:4px;font-size:${fs2}px;font-weight:900;letter-spacing:.18em;color:#fff;box-shadow:0 6px 18px rgba(120,40,30,.25)">真实历史</span></div>`;
// 大标题：px 是想要的字号；给了 maxW 就按最长一行缩到放得下（字宽约 1.06 个字号，含字间距）
const title = (px, align = 'left', maxW = 0) => {
  if (EP.inline) {
    const n = [...EP.inline.join('')].length;
    if (maxW) px = Math.min(px, Math.floor(maxW / (n * 1.1)));
    return `<div style="font:700 ${px}px/1.24 ${KAI};letter-spacing:.08em;color:#1B2A31;text-align:${align}">${EP.inline[0]}<span style="color:#b3392b">${EP.inline[1]}</span></div>`;
  }
  const n = Math.max(...EP.lines.map(l => [...l].length));
  if (maxW) px = Math.min(px, Math.floor(maxW / (n * 1.06)));
  return `<div style="font:700 ${px}px/1.28 ${KAI};letter-spacing:.06em;color:#1B2A31;text-align:${align}">${EP.lines[0]}<br><span style="color:#b3392b">${EP.lines[1]}</span></div>`;
};
const name = (px, align = 'left') => `<div style="font:400 ${px}px 'Microsoft YaHei';letter-spacing:.3em;color:#55676C;text-align:${align}">${EP.name}</div>`;
// 手机外框：宽 w，屏幕里放截图（按宽铺满，露出 h 高；h 不要超过 w×844/390，否则左右会被裁掉）。
// pos：截图从顶上（top，关系图）还是从底下（bottom，介绍卡）开始露
const phone = (src, w, h, pos = 'top') => `<div style="width:${w}px;height:${h}px;padding:${Math.round(w * .035)}px;border-radius:${Math.round(w * .11)}px;background:#1B2A31;box-sizing:border-box;box-shadow:0 30px 70px rgba(27,42,49,.32)">
  <img src="${src}" style="width:100%;height:100%;object-fit:cover;object-position:${pos};border-radius:${Math.round(w * .08)}px;display:block"></div>`;
// 电脑外框（16:9 的 A 用）
const laptop = (src, w) => `<div style="position:relative;width:${w}px">
  <div style="padding:${Math.round(w * .016)}px;border-radius:${Math.round(w * .022)}px;background:#1B2A31;box-shadow:0 30px 70px rgba(27,42,49,.32)">
    <img src="${src}" style="width:100%;display:block;border-radius:${Math.round(w * .008)}px"></div>
  <div style="margin:0 auto;width:${Math.round(w * .14)}px;height:${Math.round(w * .028)}px;background:#1B2A31;border-radius:0 0 10px 10px"></div></div>`;
const bg = `background:radial-gradient(circle at 70% 35%,#f8f4eb 0,${PAPER} 55%,#e2d9c6 100%)`;
const page = (w, h, body) => ({ w, h, html: `<html><body style="margin:0;width:${w}px;height:${h}px;overflow:hidden;position:relative;${bg};font-family:'Microsoft YaHei'">${body}</body></html>` });

const make = (shot, isGraph) => { const pos = isGraph ? 'top' : 'bottom', one = !!EP.inline; return {
  // 3:4：上面字，下面手机（露出上半截，下沿出画）
  '3x4': page(1080, 1440, `
    <div style="position:absolute;left:0;right:0;top:80px;display:flex;justify-content:center">${series(54, 58)}</div>
    <div style="position:absolute;left:0;right:0;top:${one ? 235 : 210}px">${title(one ? 144 : 100, 'center', 1000)}</div>
    <div style="position:absolute;left:0;right:0;top:${one ? 445 : 480}px">${name(34, 'center')}</div>
    <div style="position:absolute;left:${(1080 - 560) / 2}px;top:${one ? 540 : 570}px">${phone(shot, 560, 1000, pos)}</div>`),
  // 4:3：左边字，右边手机
  '4x3': page(1440, 1080, `
    <div style="position:absolute;left:96px;top:150px">${series(50, 54)}</div>
    <div style="position:absolute;left:92px;top:${one ? 320 : 300}px">${title(one ? 132 : 92, 'left', 760)}</div>
    <div style="position:absolute;left:100px;top:${one ? 515 : 560}px">${name(34)}</div>
    <div style="position:absolute;left:100px;top:${one ? 600 : 640}px;width:560px;font-size:28px;line-height:1.6;color:#55676C">${isGraph ? EP.descA : EP.descB}</div>
    <div style="position:absolute;left:880px;top:80px">${phone(shot, 470, 1010, pos)}</div>`),
  // 9:16：同竖版第一屏的尺寸，上面字，下面手机
  '9x16': page(1080, 1920, `
    <div style="position:absolute;left:0;right:0;top:110px;display:flex;justify-content:center">${series(62, 68)}</div>
    <div style="position:absolute;left:0;right:0;top:${one ? 310 : 270}px">${title(one ? 154 : 112, 'center', 1000)}</div>
    <div style="position:absolute;left:0;right:0;top:${one ? 545 : 580}px">${name(36, 'center')}</div>
    <div style="position:absolute;left:${(1080 - 640) / 2}px;top:${one ? 660 : 690}px">${phone(shot, 640, 1300, pos)}</div>`),
  // 16:9：同横版第一屏的尺寸，左边字；右边 A 是电脑版网站（时间轴上的关系 + 人物卡），B 是手机介绍卡
  '16x9': page(1920, 1080, `
    <div style="position:absolute;left:100px;top:170px">${series(50, 54)}</div>
    <div style="position:absolute;left:96px;top:${one ? 345 : 320}px">${title(one ? 144 : 96, 'left', 880)}</div>
    <div style="position:absolute;left:104px;top:${one ? 560 : 590}px">${name(34)}</div>
    ${isGraph ? `<div style="position:absolute;left:1010px;top:270px">${laptop(D, 840)}</div>`
              : `<div style="position:absolute;left:1280px;top:60px">${phone(shot, 470, 1010, pos)}</div>`}`),
}; };

const b2 = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb', '--font-render-hinting=none'] });
for (const [, ep] of todo) {
  EP = ep;
  const G = dataUrl(shotPath(ep.person, 'phone-graph'));
  const C = ep.variants.includes('B') ? dataUrl(shotPath(ep.person, 'phone-card')) : null;
  D = dataUrl(shotPath(ep.person, 'desktop'));
  const dir = path.join(PROMO, 'out', 'heroes', ep.dir), alt = path.join(dir, 'cover-alt');
  fs.mkdirSync(alt, { recursive: true });
  const all = { A: () => make(G, true), B: () => make(C, false) };
  for (const v of ep.variants) for (const [k, { w, h, html }] of Object.entries(all[v]())) {
    const p = await b2.newPage({ viewport: { width: w, height: h } });
    await p.setContent(html, { waitUntil: 'load' }); await sleep(300);
    const f = path.join(alt, `cover-${v}-${k}.png`);
    await p.screenshot({ path: f }); await p.close();
    console.log(f, `${w}×${h}`);
  }
  // A 稿的 4:3、3:4 就是这一期的平台封面
  for (const k of ['4x3', '3x4']) {
    const src = path.join(alt, `cover-A-${k}.png`), dst = path.join(dir, `cover-${k}.png`);
    fs.copyFileSync(src, dst);
    if (!fs.readFileSync(src).equals(fs.readFileSync(dst))) { console.error('复制后对不上：' + dst); process.exit(1); }
    console.log('平台封面（A 稿）→', dst);
  }
}
await b2.close(); await browser.close();
