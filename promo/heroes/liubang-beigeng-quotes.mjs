// 《峡谷之外》刘邦第三集（“分我一杯羹”，scripts.md 第十篇）的史书原文卡，竖版（liubang-beigeng.mjs）、横版（liubang-beigeng-h.mjs）共用一份。
// on：在哪一段、念到哪几个字时出现（不给字就是这一段一开始）；一直显示到下一张出现，或 off 那一段开始。
// book：卡上标的出处。v 是竖版的字，【】括起来的字用红色突出，/ 是手动换行；h 是横版的字（卡宽，放得下一行就不换）；
// hl 是横版另行排的（一行放不下、自动换行会把词拆开的四张，一行约 17 个字）。
// 去掉【】和 / 后：① 必须和 scripts.md 第十篇“画面”一栏里这一张原文卡的字一模一样（按顺序一张对一张）；
// ② 必须是核实记录里标的那一篇原文里的原话（繁体，照维基文库）。开录前 checkQuotes 自动对照，对不上就停。
// 《吴王濞列传》《史记集解》两张的出处是定稿“画面”一栏写明的；其余各张标的是核实记录里那句原文所在的篇。
const XY = '《史记》项羽本纪原文', GZ = '《史记》高祖本纪原文', WB = '《史记》吴王濞列传原文', JJ = '《史记集解》原文';
const q = (on, book, v, extra = {}) => ({ on, book, v, h: v.replace(/\//g, ''), ...extra });
export const QUOTES = [
  q(['n03', '楚军粮道'], XY, '彭越【數反梁地】，/【絕楚糧食】，項王患之'),
  q(['n04'], XY, '為【高俎】，/置【太公】其上'),
  q(['n05', '“今不急下'], XY, '【今不急下】，/吾【烹太公】'),
  q(['n06'], XY, '【吾翁即若翁】，/必欲烹而翁，/則幸【分我一桮羹】', { hl: '【吾翁即若翁】，必欲烹而翁，/則幸【分我一桮羹】' }),
  q(['n07'], XY, '項王【怒】，【欲殺之】'),
  q(['n08'], XY, '為天下者【不顧家】，/雖殺之【無益】，/秪益禍耳', { off: 'n09', hl: '為天下者【不顧家】，/雖殺之【無益】，秪益禍耳' }),
  q(['n09', '项羽把'], XY, '即【歸漢王父母妻子】。/軍皆呼萬歲', { off: 'n10' }),
  q(['n10', '每五天'], GZ, '高祖【五日一朝】太公，/如【家人父子禮】'),
  q(['n11'], GZ, '今高祖雖子，【人主也】；/太公雖父，【人臣也】', { hl: '今高祖雖子，【人主也】；/太公雖父，【人臣也】' }),
  q(['n12'], GZ, '太公【擁篲】，/【迎門卻行】'),
  q(['n13', '太公说'], GZ, '帝，人主也，/【柰何以我亂天下法】'),
  q(['n14'], GZ, '於是高祖乃尊太公/為【太上皇】', { off: 'n15' }),   // “几年后，未央宫落成”时撤下，露出卡片上的“在位期间”
  q(['n15', '捧起玉杯'], GZ, '高祖【奉玉卮】，/起為【太上皇壽】'),
  q(['n16'], GZ, '始大人常以臣【無賴】，/【不能治產業】，/不如仲力', { hl: '始大人常以臣【無賴】，/【不能治產業】，不如仲力' }),
  q(['n17'], JJ, '【無利入於家】也'),
  q(['n18'], GZ, '今某之業所就/【孰與仲多】'),
  q(['n19'], GZ, '殿上群臣皆【呼萬歲】，/【大笑為樂】', { off: 'n20' }),
  q(['n20', '匈奴一来'], WB, '匈奴攻代，/劉仲【不能堅守】，【棄國亡】', { off: 'n21' }),
];
// 核实记录（从“### 核实记录”往后）里各篇原文所在的行：行首是什么
const PARA = {
  [XY]: ['《项羽本纪》广武这一段原文', '同篇后文（鸿沟）'],
  [GZ]: ['《高祖本纪》六年', '《高祖本纪》七年至十年'],
  [WB]: ['《吴王濞列传》：'],
  [JJ]: ['| 这里的“无赖”'],
};
// sec：scripts.md 第十篇全文。table：表格（“不配地图”之前）；rec：核实记录
export function checkQuotes(table, rec) {
  const want = [...table.matchAll(/原文卡“([^”]+)”/g)].map(m => m[1]);
  const lines = rec.split('\n');
  for (const [book, heads] of Object.entries(PARA)) {
    const text = lines.filter(l => heads.some(h => l.startsWith(h))).join('\n');
    if (!text) { console.error(`scripts.md 第十篇核实记录里找不到${book.replace('原文', '')}的原文段`); process.exit(1); }
    PARA[book].text = text;
  }
  if (want.length !== QUOTES.length) { console.error(`定稿“画面”一栏有 ${want.length} 张原文卡，这里写了 ${QUOTES.length} 张`); process.exit(1); }
  QUOTES.forEach((x, i) => {
    const plain = x.v.replace(/[【】/]/g, '');
    if (plain !== x.h.replace(/[【】]/g, '') || (x.hl && plain !== x.hl.replace(/[【】/]/g, ''))) { console.error('竖版、横版的卡字不一样：' + plain); process.exit(1); }
    if (plain !== want[i]) { console.error(`第 ${i + 1} 张原文卡和定稿“画面”一栏不一样：${plain} ≠ ${want[i]}`); process.exit(1); }
    if (!PARA[x.book].text.includes(plain)) { console.error(`文字卡上的原文在核实记录的${x.book.replace('原文', '')}一段里找不到：` + plain); process.exit(1); }
  });
  console.log(`文字卡 ${QUOTES.length} 张，原文和出处都与定稿、核实记录一致`);
}
