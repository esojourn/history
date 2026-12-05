// 《峡谷之外》刘邦第六集（《番外 · 斩白蛇：一个写进史书的传说》，scripts.md 第十三篇）的史书原文卡，竖版（liubang-baishe.mjs）、横版（liubang-baishe-h.mjs）共用一份。
// on：在哪一段、念到哪几个字时出现（不给字就是这一段一开始）；一直显示到下一张出现，或 off（同样写 [段, 字]）那一刻撤下。
// book：卡上标的出处；tag：出处上方的一行小字（番外篇：《史记》里的传说标“传说 · 《史记》所记”，见第十三篇“性质”一条）。
// v 是竖版的字，【】括起来的字用红色突出，/ 是手动换行；h 是横版的字（卡宽，放得下一行就不换）；hl 是横版另行排的。
// 去掉【】和 / 后：① 必须和 scripts.md 第十三篇“画面”一栏里这一张卡的字一模一样（按顺序一张对一张；那一栏写作“原文卡“…””或“换卡“…””）；
// ② 必须能在第十三篇核实记录里、这一张出处对应的那一段原样找到（繁体）：
//    《史记》查“《高祖本纪》这一段原文”和“同篇，立为沛公之后”两段（维基文库点校本），
//    《汉书·郊祀志》查核实表里《郊祀志》赞的那一格，《续汉书·郡国志》查核实表里《后汉书·郡国志二》那一格（ctext）。
// 开录前 checkQuotes 自动对照，对不上就停。9 张：《史记》7 张、《汉书·郊祀志》1 张、《续汉书·郡国志》1 张。
const SJ = '《史记》高祖本纪原文', HS = '《汉书·郊祀志》赞语原文', XHS = '《续汉书·郡国志》原文';
const LEGEND = '传说 · 《史记》所记';
const q = (on, v, extra = {}) => ({ on, book: SJ, tag: LEGEND, v, h: v.replace(/\//g, ''), ...extra });
export const QUOTES = [
  q(['n03'], '高祖以【亭長】為縣/【送徒酈山】，/徒多道亡', { hl: '高祖以【亭長】為縣【送徒酈山】，/徒多道亡' }),
  q(['n04', '你们都走吧'], '公等皆去，/吾亦【從此逝矣】！'),
  q(['n05'], '前有【大蛇當徑】，/願還'),
  q(['n05', '刘邦醉醺醺地说'], '壯士行，【何畏】！'),
  q(['n06'], '吾子，【白帝子】也，/化為蛇，當道，/今為【赤帝子】斬之，/故哭', { hl: '吾子，【白帝子】也，化為蛇，當道，/今為【赤帝子】斬之，故哭' }),
  q(['n07'], '高祖乃【心獨喜】，/自負。/諸從者【日益畏之】', { hl: '高祖乃【心獨喜】，自負。/諸從者【日益畏之】' }),
  q(['n08', '旗帜全用红色'], '【幟皆赤】。/由所殺蛇白帝子，/殺者【赤帝子】，/故上赤', { off: ['n09'], hl: '【幟皆赤】。由所殺蛇白帝子，/殺者【赤帝子】，故上赤' }),
  q(['n09', '东汉的'], '故高祖始起，/【神母夜號】，/著【赤帝之符】', { book: HS, tag: '后人的解释 · 东汉《汉书》', off: ['n10'], hl: '故高祖始起，【神母夜號】，/著【赤帝之符】' }),
  q(['n10', '西晋的'], '西有大澤，/【高祖斬白蛇於此】', { book: XHS, tag: '地点 · 西晋《续汉书》' }),
];
// 每种出处在核实记录里该去哪一段找原文
function sourceText(rec, book) {
  const cut = (a, b) => { const i = rec.indexOf(a), j = rec.indexOf(b, i + 1); if (i < 0 || j < 0) { console.error('核实记录里找不到：' + a); process.exit(1); } return rec.slice(i, j); };
  if (book === SJ) return cut('《高祖本纪》这一段原文', '《汉书·高帝纪》同一段');
  const cell = mark => rec.split('\n').filter(l => l.startsWith('|')).flatMap(l => l.split('|')).filter(c => c.includes(mark)).join('\n');
  if (book === HS) return cell('《郊祀志》赞：');
  if (book === XHS) return cell('《后汉书·郡国志二》');
  console.error('不认识的出处：' + book); process.exit(1);
}
// table：第十三篇表格（“地图：”之前）；rec：核实记录（从“### 核实记录”往后）
export function checkQuotes(table, rec) {
  const want = [...table.matchAll(/(?:原文卡|换卡)“([^”]+)”/g)].map(m => m[1]);
  if (want.length !== QUOTES.length) { console.error(`定稿“画面”一栏有 ${want.length} 张原文卡，这里写了 ${QUOTES.length} 张`); process.exit(1); }
  QUOTES.forEach((x, i) => {
    const plain = x.v.replace(/[【】/]/g, '');
    if (plain !== x.h.replace(/[【】]/g, '') || (x.hl && plain !== x.hl.replace(/[【】/]/g, ''))) { console.error('竖版、横版的卡字不一样：' + plain); process.exit(1); }
    if (plain !== want[i]) { console.error(`第 ${i + 1} 张原文卡和定稿“画面”一栏不一样：${plain} ≠ ${want[i]}`); process.exit(1); }
    if (!sourceText(rec, x.book).includes(plain)) { console.error(`文字卡上的原文在核实记录的 ${x.book} 里找不到：` + plain); process.exit(1); }
  });
  // 定稿注明《汉书》那张卡上标“《汉书·郊祀志》赞语”
  if (!table.includes('卡上标“《汉书·郊祀志》赞语”')) { console.error('定稿里《汉书》那张卡的标注变了，先改本文件的 HS'); process.exit(1); }
  console.log(`文字卡 ${QUOTES.length} 张，原文与定稿、核实记录一致（《史记》${QUOTES.filter(x => x.book === SJ).length} 张、《汉书》1 张、《续汉书》1 张）`);
}
