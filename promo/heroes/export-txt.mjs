// 《峡谷之外》每一期出一份 txt，放在成片旁边，发布时直接复制用。格式是项目方 2026-11-26 在 lanling.txt 上改定的：
//
//   《峡谷之外的真实历史》二：兰陵王 - 一句“家事”，一杯毒酒      ← 系列名 + 第几篇 + 人物 - 副标题
//   （空行）
//   https://lishi.ybzx.vip/zh/#person/gao-changgong     ← 网站上这个人物的网址
//   （空行）
//   旁白，一段一行，不编号、不写画面                   ← 只要念的；第一屏标题等“不念”的不放
//   （空行）
//   史实核对自：……                                   ← 结尾卡上的小字
//   （空行）
//   查过的原文：                                       ← 核实记录里的书目清单（带链接）；逐条对照表不放
//   · ……
//
// 内容全部取自 scripts.md 对应的那一篇（以 scripts.md 为准，txt 只是导出，不要手改）。
// 用法：node promo/heroes/export-txt.mjs            给已出成片的每一期导出
//       node promo/heroes/export-txt.mjs lanling2   只导出某一期（没出成片也照样导出）
// 出文件：promo/out/heroes/<编号>-<期>/<期>.txt，如 002-lanling/lanling.txt（UTF-8 带 BOM，Windows 换行，记事本直接能看）；
//         同时出一份不带任何网址的 <期>-nourl.txt（没有网站网址那一行，书目只留书名篇名），配打码版成片用
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..', '..');
const OUT = path.join(HERE, '..', 'out', 'heroes');
const SITE = 'https://lishi.ybzx.vip/zh/#person/';

// 每一期：对应 scripts.md 里的第几篇（按“## 一、”这样的序号找）、成片目录（三位编号 = 篇序）、
// 网站上的人物编号（与结尾二维码指向的一致）。新增一期就在这里加一行。
const EPISODES = {
  hanxin: { no: '一', dir: '001-hanxin', person: 'han-xin' },
  lanling: { no: '二', dir: '002-lanling', person: 'gao-changgong' },
  shangguan: { no: '三', dir: '003-shangguan', person: 'shangguan-waner' },
  lanling2: { no: '四', dir: '004-lanling2', person: 'gao-changgong' },
  'lanling-song': { no: '五', dir: '005-lanling-song', person: 'gao-changgong' },
  'hanxin-kuaxia': { no: '六', dir: '006-hanxin-kuaxia', person: 'han-xin' },
  'hanxin-duoduo': { no: '七', dir: '007-hanxin-duoduo', person: 'han-xin' },
  'liubang-pengcheng': { no: '八', dir: '008-liubang-pengcheng', person: 'liu-bang' },
  'liubang-baideng': { no: '九', dir: '009-liubang-baideng', person: 'liu-bang' },
  'liubang-beigeng': { no: '十', dir: '010-liubang-beigeng', person: 'liu-bang' },
  'liubang-chaoyi': { no: '十二', dir: '012-liubang-chaoyi', person: 'liu-bang' },
  'liubang-baishe': { no: '十三', dir: '013-liubang-baishe', person: 'liu-bang' },
  'shangguan-muzhi': { no: '十四', dir: '014-shangguan-muzhi', person: 'shangguan-waner' },
  'shangguan-pingshi': { no: '十五', dir: '015-shangguan-pingshi', person: 'shangguan-waner' },
};

const md = fs.readFileSync(path.join(HERE, 'scripts.md'), 'utf8').replace(/\r\n/g, '\n');

function section(no) {
  const lines = md.split('\n');
  const start = lines.findIndex((l) => l.startsWith(`## ${no}、`));
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && (l.startsWith('## ') || l.trim() === '---'));
  if (end < 0) end = lines.length;
  return lines.slice(start, end);
}

// 行内的 Markdown 记号去掉，链接留下文字和网址
const inline = (s) => s
  .replace(/\*\*(.+?)\*\*/g, '$1')
  .replace(/`([^`]+)`/g, '$1')
  .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1（$2）')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1（promo/heroes/$2）')
  .replace(/<(https?:[^>]+)>/g, '$1');

const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => inline(c.trim()));

function exportOne(id) {
  const { no, person } = EPISODES[id];
  const sec = section(no);
  if (!sec) throw new Error(`scripts.md 里找不到第${no}篇（${id}）`);

  // 标题：“## 二、《兰陵王：一句“家事”，一杯毒酒》” → “《峡谷之外的真实历史》二：兰陵王 - 一句“家事”，一杯毒酒”
  const m = sec[0].match(/^##\s+\S+?、《(.+)》\s*$/);
  if (!m) throw new Error(`第${no}篇标题认不出：${sec[0]}`);
  const k = m[1].indexOf('：');
  const title = k < 0 ? m[1] : `${m[1].slice(0, k)} - ${m[1].slice(k + 1)}`;

  // 讲稿表：第一张“画面 | 旁白”表
  const t0 = sec.findIndex((l) => /^\|\s*画面\s*\|\s*旁白/.test(l));
  if (t0 < 0) throw new Error(`第${no}篇没有“画面 | 旁白”表`);
  let t1 = t0 + 2;
  while (t1 < sec.length && sec[t1].startsWith('|')) t1++;
  const rows = sec.slice(t0 + 2, t1).map(cells);
  const spoken = rows.filter(([scene]) => !scene.includes('不念')).map(([, say]) => say);
  const endNote = rows.find(([scene]) => scene.includes('结尾卡上的小字'));
  if (!endNote) throw new Error(`第${no}篇没有“结尾卡上的小字”一行`);

  // 核实记录里的“查过的原文：”书目清单（到下一张表或下一个小标题为止）
  const v = sec.findIndex((l) => /^#{3,}\s+核实记录/.test(l));
  const s0 = v < 0 ? -1 : sec.findIndex((l, i) => i > v && l.trim() === '查过的原文：');
  if (s0 < 0) throw new Error(`第${no}篇的核实记录里没有“查过的原文：”清单，先在 scripts.md 里补上`);
  const books = [];
  for (let i = s0 + 1; i < sec.length && !sec[i].startsWith('|') && !sec[i].startsWith('#'); i++) {
    if (/^\s*- /.test(sec[i])) books.push(inline(sec[i]).replace(/^\s*- /, '· '));
  }
  if (!books.length) throw new Error(`第${no}篇“查过的原文：”下面是空的`);

  const L = [
    `《峡谷之外的真实历史》${no}：${title}`, '',
    SITE + person, '',
    ...spoken, '',
    endNote[1], '',
    '查过的原文：', '',
    ...books, '',
  ];
  const dir = path.join(OUT, EPISODES[id].dir);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${id}.txt`);
  fs.writeFileSync(file, '﻿' + L.join('\r\n') + '\r\n', 'utf8');
  console.log(`导出 ${path.relative(ROOT, file)}（旁白 ${spoken.length} 段，书目 ${books.length} 种）`);

  // 不带网址的另一稿（项目方 2026-12-01 要求，配打码版成片用）：去掉网站网址那一行，
  // 其余各行里的网址也去掉——书目只留书名篇名；番外篇“全曲：网址”整句去掉。
  const N = [L[0], '', ...L.slice(4).map(stripUrls)];
  const left = N.filter((l) => /https?:\/\/|www\.|\b[\w-]+\.(?:cn|com|org|net|jp)\b/i.test(l));
  if (left.length) throw new Error(`第${no}篇去网址后还有网址：\n${left.join('\n')}`);
  const fileN = path.join(dir, `${id}-nourl.txt`);
  fs.writeFileSync(fileN, '﻿' + N.join('\r\n') + '\r\n', 'utf8');
  console.log(`导出 ${path.relative(ROOT, fileN)}（不带网址）`);
}

function stripUrls(line) {
  // 网址里可能有汉字和英文括号（维基文库的路径，如“史記_(維基文庫點校本)/卷092”），
  // 所以网址到空白或中文标点（全角括号、冒号、逗号等）为止；后面紧跟的说明照留，
  // 如“卷八 网址（维基文库标注……）”→“卷八（维基文库标注……）”
  const URL = 'https?:\\/\\/[^\\s（），：；。、“”]+';
  let s = line
    .replace(new RegExp(`（\\s*${URL}\\s*）`, 'g'), '')                          // “文字（网址）”
    .replace(new RegExp(`\\s*${URL}(?:\\s(?=[\\u4e00-\\u9fff]))?`, 'g'), '')     // 裸网址，连同后面隔开汉字的空格
    .replace(/）与（/g, '；')   // “列表 网址1（说明1）与 网址2（说明2）”去掉网址后并成一个括号
    .trimEnd();
  // 两个网址用顿号隔开（“网址1、网址2”，第九篇三家注那一行）：网址去掉后行尾剩一个顿号，去掉
  if (s !== line.trimEnd()) s = s.replace(/、$/, '');
  // 网址去掉后句子停在冒号上（“全曲：”），把这一小句整个去掉，补上句号（本来就以冒号结尾的“查过的原文：”不动）
  if (s !== line.trimEnd() && /[：:]$/.test(s)) {
    const k = Math.max(s.lastIndexOf('，'), s.lastIndexOf('；'), s.lastIndexOf('。'));
    s = (k < 0 ? '' : s.slice(0, k)) + '。';
  }
  return s;
}

const want = process.argv.slice(2);
for (const id of want.length ? want : Object.keys(EPISODES)) {
  if (!EPISODES[id]) { console.error(`不认识的期：${id}（可选：${Object.keys(EPISODES).join('、')}）`); process.exitCode = 1; continue; }
  const d = path.join(OUT, EPISODES[id].dir);
  const hasVideo = fs.existsSync(d) && fs.readdirSync(d).some((f) => f.endsWith('.mp4'));
  if (!want.length && !hasVideo) { console.log(`跳过 ${id}：还没出成片`); continue; }
  exportOne(id);
}
