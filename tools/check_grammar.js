/* Grammar of the plan lessons: which rule explains each «Грамматика» line, and which words
   of its examples come later in the plan (should be known by then). Run: node tools/check_grammar.js */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..') + '/';
global.window = {};
global.Pinyin = require(root + 'js/pinyin.js');
require(root + 'data/dict.js'); require(root + 'data/tocfl.js'); require(root + 'data/plan.js');
global.document = { createElement() { return {}; }, head: { append(s) { s.onload(); } } };
eval(fs.readFileSync(root + 'js/dict.js', 'utf8').replace('const Dict =', 'global.Dict ='));
global.UI = { esc: s => s }; global.Store = { onChange() {}, decks: () => [] };
eval(fs.readFileSync(root + 'js/plan.js', 'utf8').replace('const Plan =', 'global.Plan ='));
eval(fs.readFileSync(root + 'js/grammar.js', 'utf8').replace('const Grammar =', 'global.Grammar ='));
const BASIC = new Set(['的', '了', '是', '我', '你', '妳', '他', '她', '它', '很', '不', '嗎', '呢', '吧', '在', '有', '也', '都', '這', '那',
  '一', '個', '和', '我們', '你們', '他們', '她們', '好', '要', '去', '來', '說', '看', '吃', '喝', '沒', '沒有', '什麼', '誰', '哪', '會', '能', '想', '就', '還', '給', '對', '人']);
Dict.load().then(() => {
  const ls = Plan.parse(window.BUBU_PLAN_TEXT);
  const at = new Map();
  for (const l of ls) for (const w of l.words) if (!at.has(w.hanzi)) at.set(w.hanzi, l.num ?? 999);
  for (const l of ls) for (const h of Grammar.lessonWords(l.grammar)) if ((at.get(h) ?? 999) > l.num) at.set(h, l.num);
  for (const l of ls) {
    if (!l.grammar) continue;
    const notes = Grammar.forLesson(l.grammar);
    console.log(`\n${l.num} ${l.grammar}  →  ${notes.map(i => Grammar.NOTES[i][0]).join(' | ') || 'НЕТ ПРАВИЛА'}`);
    for (const i of notes) for (const [zh] of Grammar.NOTES[i][2]) {
      const late = Dict.segment(zh).filter(t => t.word).map(t => t.text.replace(/[^\p{Script=Han}]/gu, ''))
        .filter(h => h && !BASIC.has(h) && !Dict.NAMES[h] && (at.get(h) ?? 999) > l.num && ![...h].every(c => BASIC.has(c) || (at.get(c) ?? 999) <= l.num));
      if (late.length) console.log(`   ${zh}  позже: ${late.map(h => `${h}:${at.get(h) ?? '—'}`).join(' ')}`);
    }
  }
});

// the drills (tools/grammar_src.js): words that come later in the plan than the drill's lesson
Dict.load().then(() => {
  const ls = Plan.parse(window.BUBU_PLAN_TEXT);
  const at = new Map();
  for (const l of ls) for (const w of l.words) if (!at.has(w.hanzi)) at.set(w.hanzi, l.num ?? 999);
  for (const l of ls) for (const h of Grammar.lessonWords(l.grammar)) if ((at.get(h) ?? 999) > l.num) at.set(h, l.num);
  console.log('\n=== drills ===');
  for (const t of require('./grammar_src.js')) {
    const note = Grammar.NOTES.findIndex(n => n[3][0] === t.note || n[0].startsWith(t.note));
    if (note < 0) console.log(`!! ${t.id}: no rule for «${t.note}»`);
    for (const [src, , wrong] of t.items) {
      const zh = src.replace(/[\[\]]/g, '');
      const late = Dict.segment(zh).filter(x => x.word).map(x => x.text.replace(/[^\p{Script=Han}]/gu, ''))
        .filter(h => h && !BASIC.has(h) && !Dict.NAMES[h] && (at.get(h) ?? 999) > t.lesson && ![...h].every(c => BASIC.has(c) || (at.get(c) ?? 999) <= t.lesson));
      if (late.length) console.log(`${t.lesson} ${zh}  позже: ${late.map(h => `${h}:${at.get(h) ?? '—'}`).join(' ')}`);
    }
  }
});
