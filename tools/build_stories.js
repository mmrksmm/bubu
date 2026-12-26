/* Builds data/stories.js from tools/stories_src.js and tools/stories_plan.js, and data/grammar.js from
   tools/grammar_src.js: adds pinyin from the dictionary (with tone changes of 不 and 一) where a line has
   no hand-written pinyin.
   Run after the dictionary data: node tools/build_stories.js [--report] */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..') + '/';
global.window = {};
global.Pinyin = require(root + 'js/pinyin.js');
require(root + 'data/dict.js'); require(root + 'data/dict-extra.js'); require(root + 'data/tocfl.js'); require(root + 'data/examples.js');
global.document = { createElement() { return {}; }, head: { append(s) { s.onload(); } } };
eval(fs.readFileSync(root + 'js/dict.js', 'utf8').replace('const Dict =', 'global.Dict ='));
// general stories by level, then the ones that follow the lesson plan
const SRC = [...require('./stories_src.js'), ...require('./stories_plan.js')];
const report = process.argv.includes('--report');

// words whose reading in these stories differs from the dictionary's first choice, and names
const OV = {
  '了': 'le', '著': 'zhe', '得': 'de', '的': 'de', '個': 'ge', '吧': 'ba', '嗎': 'ma', '呢': 'ne', '啊': 'a', '喔': 'o', '喂': 'wéi',
  '地': 'de', '們': 'men', '一下': 'yíxià', '一點': 'yìdiǎn', '一點點': 'yìdiǎndiǎn', '一定': 'yídìng', '一直': 'yìzhí', '一起': 'yìqǐ',
  '一共': 'yígòng', '一邊': 'yìbiān', '不知道': 'bù zhīdào', '不用': 'búyòng', '不錯': 'búcuò', '不見不散': 'bú jiàn bú sàn',
  '小美': 'Xiǎoměi', '淡水': 'Dànshuǐ', '士林': 'Shìlín', '九份': 'Jiǔfèn', '瑞芳': 'Ruìfāng', '台南': 'Táinán', '台北': 'Táiběi',
  '台灣': 'Táiwān', '台語': 'Táiyǔ', '美國': 'Měiguó', '還': 'hái', '還是': 'háishì', '還有': 'hái yǒu', '都': 'dōu', '長大': 'zhǎngdà',
  '睡著': 'shuìzháo', '看著': 'kànzhe', '拉著': 'lāzhe', '抓著': 'zhuāzhe', '聊著': 'liáozhe', '寫著': 'xiězhe', '笑著': 'xiàozhe',
  '覺得': 'juéde', '為什麼': 'wèishénme', '什麼': 'shénme', '東西': 'dōngxi', '謝謝': 'xièxie', '媽媽': 'māma', '爸爸': 'bàba',
  '奶奶': 'nǎinai', '先生': 'xiānshēng', '時候': 'shíhòu', '告訴': 'gàosù', '起來': 'qǐlái', '過來': 'guòlái', '出來': 'chūlái',
  '下來': 'xiàlái', '大概': 'dàgài', '好吃': 'hǎochī', '好喝': 'hǎohē', '好幾': 'hǎojǐ', '只好': 'zhǐhǎo', '只要': 'zhǐyào',
  '要': 'yào', '會': 'huì', '行': 'xíng', '長': 'cháng', '為': 'wèi', '少': 'shǎo', '好': 'hǎo', '看': 'kàn', '中': 'zhōng',
  '多': 'duō', '大': 'dà', '那': 'nà', '哪': 'nǎ', '空': 'kòng', '有空': 'yǒu kòng', '一句': 'yí jù', '一口': 'yì kǒu', '一步': 'yí bù',
  '一年': 'yì nián', '一封': 'yì fēng', '一篇': 'yì piān', '一群': 'yì qún', '一塊': 'yí kuài', '一道': 'yí dào', '一盆': 'yì pén',
  '一壺': 'yì hú', '一幅': 'yì fú', '一碗': 'yì wǎn', '一杯': 'yì bēi', '一張': 'yì zhāng', '一條': 'yì tiáo', '一位': 'yí wèi',
  '一隻': 'yì zhī', '一間': 'yì jiān', '一家': 'yì jiā', '一天': 'yì tiān', '一刻': 'yí kè', '一個': 'yí ge', '一百': 'yìbǎi',
  '一大串': 'yí dà chuàn', '一大袋': 'yí dà dài', '一早': 'yìzǎo', '十幾': 'shí jǐ', '一個人': 'yí ge rén', '每一攤': 'měi yì tān',
  '一進': 'yí jìn', '星期': 'xīngqí', '藥': 'yào', '樂': 'lè', '好了': 'hǎo le', '在家': 'zài jiā', '都會': 'dōu huì',
  '等一下': 'děng yíxià', '這時候': 'zhè shíhou', '那時候': 'nà shíhou', '不大': 'bú dà', '不見': 'bú jiàn', '一句話': 'yí jù huà',
  '看看': 'kànkan', '聽聽': 'tīngting', '得到': 'de dào', '中文': 'Zhōngwén', '牛肉麵': 'niúròumiàn',
};
const PUN = { '，': ',', '。': '.', '？': '?', '！': '!', '：': ':', '、': ',', '「': '«', '」': '»', '；': ';' };
const EXTRA = new Map();
for (const r of window.BUBU_DICT_EXTRA || []) if (!EXTRA.has(r[0])) EXTRA.set(r[0], r[2]);
/** TOCFL writes "ān jìng": one word is one block, with ’ before a, e, o (kě’ài). */
const joinSyl = p => p.trim().split(/\s+/).reduce((a, x) => a + (a && /^[aeoāáǎàēéěèōóǒò]/i.test(x) ? '’' : '') + x, '');
const sylTone = py => (Pinyin.syllables(py || '').find(s => s.tone) || {}).tone || 0;

function pinyinOf(zh, ov = {}) {
  const toks = Dict.segment(zh);
  // segmentation and readings from the core dictionary (as in the app); rare characters from the big one
  const dictPy = h => { const p = Dict.lookupRow(h)?.[2] || EXTRA.get(h); return p ? joinSyl(p) : '?'; };
  const words = toks.map(t => (t.word ? (ov[t.text] || OV[t.text] || Dict.NAMES[t.text]?.[0] || Dict.WORDS[t.text]?.[0] || dictPy(t.text)) : null));
  const NUM = /^[一二三四五六七八九十百千兩]+$/;
  const out = [];
  const flagged = [];
  toks.forEach((t, k) => {
    if (!t.word) {
      const p = [...t.text].map(c => PUN[c] ?? c).join('');
      out.push({ p, punct: true });
      return;
    }
    let p = words[k];
    const next = words.slice(k + 1).find(x => x !== null);
    const nextTok = toks.slice(k + 1).find(x => x.word)?.text;
    const nt = nextTok?.startsWith('個') ? 4 : sylTone(next);
    const prev = toks[k - 1]?.text || '';
    // 不 before a 4th tone is bú; in "好不好" it is light: bu
    if (t.text === '不' && prev && prev === nextTok) p = 'bu';
    else if (/^不/.test(t.text) && !OV[t.text] && /^bù/.test(p)) {
      const second = Pinyin.syllables(p).filter(x => x.tone)[1];
      if ((second ? second.tone : nt) === 4) p = p.replace(/^bù/, 'bú');
    }
    // 個人 after a number or 這/那 is "ge rén", not gèrén "personal"
    if (t.text === '個人' && /[一二三四五六七八九十兩這那每幾]$/.test(prev)) p = 'ge rén';
    if (t.text === '一' && next && !/[第十]$/.test(toks[k - 1]?.text || '')) p = nt === 4 ? 'yí' : nt ? 'yì' : 'yī';
    if (p === '?' && /\p{Script=Han}/u.test(t.text)) flagged.push(`${t.text}=?`);
    // numbers are written together: 三十五 sānshíwǔ
    if (NUM.test(t.text) && out.length && out[out.length - 1].num) { out[out.length - 1].p += p; return; }
    // 們 is written together with its word: wǒmen, dàrénmen
    if (t.text === '們' && out.length && !out[out.length - 1].punct) { out[out.length - 1].p += p; return; }
    out.push({ p, num: NUM.test(t.text) });
  });
  let s = '';
  for (const o of out) {
    if (o.punct) { s += o.p.replace(/[,.?!:;»]/g, m => m + ' ').replace(/«/g, ' «'); continue; }
    s += (s && !/[\s«]$/.test(s) ? ' ' : '') + o.p;
  }
  s = s.replace(/\s+([,.?!:;»])/g, '$1').replace(/«\s+/g, '«').replace(/\s+/g, ' ').trim();
  // capital letter at the start of every sentence and after a colon or opening quote
  s = s.replace(/(^|[.?!:]\s+|«)([a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü])/g, (m, a, c) => a + c.toUpperCase());
  return { s, flagged };
}

Dict.load().then(() => {
  const out = SRC.map(st => ({
    level: st.level || 'Plan', plan: st.plan, title: st.title, ru: st.ru,
    lines: st.lines.map(([zh, ru, hand]) => {
      const g = pinyinOf(zh);
      if (report && !hand) console.log(`${zh}\n   ${g.s}${g.flagged.length ? '   ⚑ ' + g.flagged.join(' ') : ''}`);
      return [zh, hand || g.s, ru];
    }),
  }));
  const js = `/* Generated by tools/build_stories.js from tools/stories_src.js */\nwindow.BUBU_STORIES = ${JSON.stringify(out)};\n`;
  fs.writeFileSync(root + 'data/stories.js', js);
  console.log(`stories: ${out.length}, lines: ${out.reduce((a, s) => a + s.lines.length, 0)}`);

  // in the drills 過 is always the light «опыт» guo; 完了 here is 完 + 了
  const GRAMMAR_OV = { '過': 'guo', '完了': 'wán le', '再說': 'zài shuō', '請坐': 'qǐng zuò' };
  // grammar drills: [full sentence, pinyin, translation, answer, wrong options]
  const topics = require('./grammar_src.js').map(t => ({
    ...t,
    items: t.items.map(([src, ru, wrong, hand]) => {
      const m = src.match(/\[([^\]]+)\]/);
      if (!m) throw new Error('no [answer] in ' + src);
      const zh = src.replace(/[\[\]]/g, '');
      const g = pinyinOf(zh, GRAMMAR_OV);
      if (report && !hand) console.log(`${zh}\n   ${g.s}${g.flagged.length ? '   ⚑ ' + g.flagged.join(' ') : ''}`);
      return [zh, hand || g.s, ru, m[1], wrong, m.index];
    }),
  }));
  fs.writeFileSync(root + 'data/grammar.js', `/* Generated by tools/build_stories.js from tools/grammar_src.js */\nwindow.BUBU_GRAMMAR = ${JSON.stringify(topics)};\n`);
  console.log(`grammar topics: ${topics.length}, sentences: ${topics.reduce((a, t) => a + t.items.length, 0)}`);
});
