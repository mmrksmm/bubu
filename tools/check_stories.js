/* For every plan story: which words come later in the plan (to avoid), which are outside the plan,
   and how many words of the story's own lessons it repeats. Run: node tools/check_stories.js */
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
const STORIES = require('./stories_plan.js');
// the most basic words, as in js/session.js
const BASIC = new Set(['的', '了', '是', '我', '你', '妳', '他', '她', '它', '很', '不', '嗎', '呢', '吧', '在', '有', '也', '都', '這', '那',
  '一', '個', '和', '我們', '你們', '他們', '她們', '好', '要', '去', '來', '說', '看', '吃', '喝', '沒', '沒有', '什麼', '誰', '哪', '會', '能', '想', '就', '還', '給', '對', '人']);

Dict.load().then(() => {
  const lessonOf = new Map();
  for (const l of Plan.parse(window.BUBU_PLAN_TEXT)) if (l.num) for (const w of l.words) if (!lessonOf.has(w.hanzi)) lessonOf.set(w.hanzi, l.num);
  const han = t => t.replace(/[^\p{Script=Han}]/gu, '');
  for (const st of STORIES) {
    const [from, to] = st.plan;
    const later = new Map(), outside = new Set(), mine = new Set();
    let n = 0, ok = 0;
    for (const [zh] of st.lines) {
      for (const t of Dict.segment(zh)) {
        const h = t.word ? han(t.text) : '';
        if (!h) continue;
        n++;
        const num = lessonOf.get(h);
        if (BASIC.has(h) || Dict.NAMES[h]) { ok++; continue; }
        if (num !== undefined) {
          if (num <= to) { ok++; if (num >= from) mine.add(h); } else later.set(h, num);
          continue;
        }
        // not in the plan: everyday TOCFL words (Novice–A1) are fine, the rest is reported
        const lv = Dict.lookupRow(h)?.[5] || 9;
        if (lv <= 2 || [...h].every(c => BASIC.has(c) || (lessonOf.get(c) ?? 999) <= to)) ok++; else outside.add(`${h}(${lv})`);
      }
    }
    console.log(`\n${st.title} [${from}–${to}]  known ${Math.round((ok / n) * 100)}%  · words of these lessons: ${mine.size}`);
    if (later.size) console.log('  later in the plan:', [...later].map(([h, k]) => `${h}:${k}`).join(' '));
    if (outside.size) console.log('  outside the plan:', [...outside].join(' '));
  }
});
