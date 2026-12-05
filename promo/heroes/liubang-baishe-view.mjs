// 《峡谷之外》刘邦第六集（斩白蛇，番外）里讲顾颉刚看法的观点卡，竖版（liubang-baishe.mjs）、横版（liubang-baishe-h.mjs）共用。
// 做法照韩信“多多益善”的观点卡（hanxin-duoduo.mjs）：深色整块，左上角注明出处，要点念到一项跳出一项。不能标成“原文”。
// 顾颉刚（1893–1980）的书还在版权期内：卡上只放定稿旁白里的转述，没有他的原话。
// v：卡上的字，【】金色，/ 换行；去掉【】和 / 后必须在 scripts.md 第十三篇里找得到（checkView 开录前对照，找不到就停）。
// on：念到哪几个字时跳出（都在 n12 这一段；不写就是观点卡一出现就有）。top、style 是竖版的位置和字样；横版每项排成一行（去掉 /），位置和字样是 hTop、hStyle。
const KAI = "'STKaiti','KaiTi',serif";
export const VIEW_LABEL = '据顾颉刚《五德终始说下的政治和历史》（1930 年）';
export const VIEW_ITEMS = [
  { v: '是真有其事，/还是编出来的？', top: 470, style: `font:700 76px/1.4 ${KAI};letter-spacing:4px;color:#d9d2c0`,
    hTop: 270, hStyle: `font:700 66px/1.3 ${KAI};letter-spacing:4px;color:#d9d2c0` },
  { on: ['n12', '近代学者'], v: '近代学者/【顾颉刚】认为', top: 760, style: `font:700 64px/1.5 ${KAI};letter-spacing:6px`,
    hTop: 400, hStyle: `font:700 52px/1.3 ${KAI};letter-spacing:6px` },
  { on: ['n12', '这是西汉末年'], v: '【西汉末年】/为了说汉朝是“火德”/编出来的', top: 1000, style: `font:700 70px/1.45 ${KAI};letter-spacing:4px`,
    hTop: 510, hStyle: `font:700 60px/1.3 ${KAI};letter-spacing:3px` },
  { on: ['n12', '《史记》里这一段'], v: '《史记》里这一段/是后人【塞进去的】', top: 1330, style: `font:700 64px/1.45 ${KAI};letter-spacing:4px`,
    hTop: 620, hStyle: `font:700 60px/1.3 ${KAI};letter-spacing:3px` },
  { on: ['n12', '这是他的看法'], v: '这是他的看法，/史书本身没有交代真假', top: 1600, style: `font-size:46px;line-height:1.5;letter-spacing:3px;color:#d9d2c0`,
    hTop: 770, hStyle: `font-size:40px;line-height:1.4;letter-spacing:3px;color:#d9d2c0` },
];
// sec：scripts.md 第十三篇全文
export function checkView(sec) {
  const label = VIEW_LABEL;
  if (!sec.includes(`观点卡：“${label}”`)) { console.error('观点卡的出处在 scripts.md 第十三篇“画面”一栏里找不到：' + label); process.exit(1); }
  const miss = VIEW_ITEMS.map(x => x.v.replace(/[【】/]/g, '')).filter(s => !sec.includes(s));
  if (miss.length) { console.error('观点卡上的字在 scripts.md 第十三篇里找不到：' + miss.join('、')); process.exit(1); }
  console.log(`观点卡 1 张、跳出的项目 ${VIEW_ITEMS.length} 个，字都在定稿里`);
}
