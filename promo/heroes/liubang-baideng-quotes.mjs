// 《峡谷之外》刘邦第二集（白登之围，scripts.md 第九篇）的史书原文卡，竖版（liubang-baideng.mjs）、横版（liubang-baideng-h.mjs）共用一份。
// on：在哪一段、念到哪几个字时出现（不给字就是这一段一开始）；一直显示到下一张出现，或 off 那一段开始。
// book：卡上标的出处。v 是竖版的字，【】括起来的字用红色突出，/ 是手动换行；h 是横版的字（卡宽，放得下一行就不换）；hl 是横版另行排的（只有最后一张）。
// 去掉【】和 / 后，必须是核实记录里标的那一篇原文里的原话（繁体，照维基文库），开录前 checkQuotes 自动对照。
// 每张卡的原文照 scripts.md 第九篇“画面”一栏。大雾那张标《韩信卢绾列传》，是定稿写明的；其余各张标的是核实记录里那句原文所在的篇。
// “后人的理解是……”一段、“就是他……”一段不配原文卡（定稿写明）。
const GZ = '《史记》高祖本纪原文', LJ = '《史记》刘敬叔孙通列传原文', XN = '《史记》匈奴列传原文', CP = '《史记》陈丞相世家原文',
  FL = '《史记》樊郦滕灌列传原文', HX = '《史记》韩信卢绾列传原文';
const q = (on, book, v, extra = {}) => ({ on, book, v, h: v.replace(/\//g, ''), ...extra });
export const QUOTES = [
  q(['n03', '《史记》说'], GZ, '會天寒，/士卒【墮指者什二三】'),
  q(['n04', '匈奴把壮士'], LJ, '匈奴【匿其壯士肥牛馬】，/【但見老弱】及羸畜'),
  q(['n05'], LJ, '使者【十輩】來，/皆言匈奴【可擊】'),
  q(['n06', '来姓娄'], LJ, '本言都秦地者婁敬，/『【婁】』者乃『【劉】』也'),
  q(['n07'], LJ, '此必欲【見短】，【伏奇兵】以爭利。/愚以為匈奴【不可擊】也'),
  q(['n08', '骂他'], LJ, '【齊虜】！以口舌得官，/今乃【妄言沮吾軍】'),
  q(['n09'], LJ, '【械系】敬【廣武】', { off: 'n10' }),
  q(['n10', '匈奴精兵'], XN, '高帝【先至平城】，步兵未盡到，/冒頓縱精兵【四十萬騎】/圍高帝於【白登】，【七日】', { off: 'n11' }),
  q(['n11', '是什么计策'], CP, '【其計祕，世莫得聞】'),
  q(['n12'], FL, '高帝出【欲馳】，嬰【固徐行】，/弩皆【持滿外向】，卒得脫'),
  q(['n13', '另一篇提到'], HX, '時【天大霧】，/漢使人往來，【胡不覺】', { off: 'n14' }),
  q(['n16', '“吾不用'], LJ, '【吾不用公言】，以困平城。/吾皆已【斬】前使十輩/言可擊者矣', { off: 'n17' }),
  q(['n17', '封了侯'], LJ, '乃【封】敬二千戶，為關內侯，/號為【建信侯】', { low: true, hl: '乃【封】敬二千戶，/為關內侯，/號為【建信侯】' }),   // hl：横版这一张放在左上、卡窄，分三行
];
// 核实记录（从“### 核实记录”往后）里各篇原文所在的行：行首是什么
const PARA = {
  [GZ]: ['《高祖本纪》：'],
  [LJ]: ['《刘敬叔孙通列传》这一段原文', '同传前文（赐姓）'],
  [XN]: ['《匈奴列传》这一段原文'],
  [CP]: ['《陈丞相世家》：'],
  [FL]: ['《樊郦滕灌列传》：'],
  [HX]: ['《韩信卢绾列传》：'],
};
export function checkQuotes(rec) {
  const lines = rec.split('\n');
  for (const [book, heads] of Object.entries(PARA)) {
    const text = lines.filter(l => heads.some(h => l.startsWith(h))).join('\n');
    if (!text) { console.error(`scripts.md 第九篇核实记录里找不到${book.replace('原文', '')}的原文段`); process.exit(1); }
    PARA[book].text = text;
  }
  for (const x of QUOTES) {
    const plain = x.v.replace(/[【】/]/g, '');
    if (plain !== x.h.replace(/[【】]/g, '') || (x.hl && plain !== x.hl.replace(/[【】/]/g, ''))) { console.error('竖版、横版的卡字不一样：' + plain); process.exit(1); }
    if (!PARA[x.book].text.includes(plain)) { console.error(`文字卡上的原文在核实记录的${x.book.replace('原文', '')}一段里找不到：` + plain); process.exit(1); }
  }
  console.log(`文字卡 ${QUOTES.length} 张，原文和出处都与核实记录一致`);
}
