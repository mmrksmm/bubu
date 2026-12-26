/* Boot, routing and global actions. */
(() => {
  const { $, esc, icon, toast } = UI;
  const app = document.getElementById('app');

  /* ---------- global click actions (data-act) ---------- */
  const actions = {
    async 'new-deck'() {
      const name = await UI.askName('Новая колода', '', 'Мой учебник, Сериалы…');
      if (!name) return;
      const d = Store.addDeck(name);
      const l = Store.addLesson(d.id, 'Урок 1');
      location.hash = `#/lesson/${l.id}`;
    },
    async 'new-lesson'(id) {
      const n = Store.lessonsIn(id).length + 1;
      const name = await UI.askName('Новый урок', `Урок ${n}`);
      if (name) location.hash = `#/lesson/${Store.addLesson(id, name).id}`;
    },
    expand(id) { sessionStorage.setItem('bubu.open.' + id, '1'); route(); },
    async 'deck-menu'(id) {
      const d = Store.deck(id);
      const { value } = await UI.dialog({
        title: d.name,
        body: `<div class="menu-list">
          <button class="btn" value="rename">${icon('pencil')}Переименовать</button>
          <button class="btn" value="pause">${icon(d.paused ? 'play' : 'pause')}${d.paused ? 'Снова давать новые слова' : 'Пауза: не давать новые слова'}</button>
          <button class="btn" value="up">${icon('upload')}Выше в списке</button>
          <button class="btn danger" value="delete" formnovalidate>${icon('trash')}Удалить колоду</button></div>`,
      });
      if (value === 'rename') {
        const name = await UI.askName('Переименовать колоду', d.name);
        if (name) Store.updateDeck(id, { name });
      } else if (value === 'pause') {
        Store.updateDeck(id, { paused: !d.paused });
        toast(d.paused ? 'Новые слова снова приходят' : 'Новые слова на паузе, повторения идут');
      } else if (value === 'up') Store.moveDeck(id, -1);
      else if (value === 'delete') {
        const n = Store.wordsInDeck(id).length;
        if (!(await UI.confirm('Удалить колоду?', `«${esc(d.name)}» со всеми уроками и ${UI.words(n)} удалится насовсем.`))) return;
        Store.deleteDeck(id);
        toast('Колода удалена');
      }
      route();
    },
    async 'lesson-menu'(id) {
      const l = Store.lesson(id);
      const inPlan = Store.deck(l.deckId)?.plan && l.planKey !== 'later';
      const { value } = await UI.dialog({
        title: l.name,
        body: `<div class="menu-list">
          ${inPlan && Plan.current(Store.deck(l.deckId))?.id !== id ? `<button class="btn" value="current">${icon('star')}Сделать текущим уроком</button>` : ''}
          <button class="btn" value="rename">${icon('pencil')}Переименовать</button>
          <button class="btn" value="freeze">${icon('snow')}Заморозить все слова</button>
          <button class="btn" value="unfreeze">${icon('sun')}Разморозить все слова</button>
          <button class="btn danger" value="delete">${icon('trash')}Удалить урок</button></div>`,
      });
      if (value === 'current') {
        await Plan.chooseCurrentDialog(id);
      } else if (value === 'rename') {
        const name = await UI.askName('Переименовать урок', l.name);
        if (name) Store.renameLesson(id, name);
      } else if (value === 'freeze' || value === 'unfreeze') {
        Store.wordsIn(id).forEach(w => Store.patchWord(w.id, { suspended: value === 'freeze' }));
        toast(value === 'freeze' ? 'Урок заморожен' : 'Урок разморожен');
      } else if (value === 'delete') {
        const n = Store.wordsIn(id).length;
        if (!(await UI.confirm('Удалить урок?', `«${esc(l.name)}» и ${UI.words(n)} в нём удалятся насовсем.`))) return;
        const deckId = l.deckId;
        Store.deleteLesson(id);
        toast('Урок удалён');
        location.hash = '#/decks';
        return;
      }
      route();
    },
    'edit-word'(id) { UI.editWord(id, route); },
    'add-list'(id) { Views.addList(id); },
    'backup-now'() { UI.downloadBackup(); route(); },
    async start() { await Dict.load().catch(() => {}); if (!Session.start({ mode: 'daily' })) toast('На сегодня всё повторено'); },
    async practice() {
      await Dict.load().catch(() => {});
      if (!Session.start({ mode: 'quick' })) toast('Сначала выучи несколько слов');
    },
    async quick() {
      await Dict.load().catch(() => {});
      if (!Session.start({ mode: 'quick' })) toast('Сначала выучи несколько слов: пять минут работают с уже знакомыми');
    },
    async 'lesson-grammar'(id) { await Grammar.showLesson(id); route(); },
    async 'lesson-drill'(id) {
      await Dict.load().catch(() => {});
      const l = Store.lesson(id);
      if (!l.grammarSeen) await Grammar.showLesson(id);
      if (!Session.startGrammar({ lesson: +l.planKey, back: `#/lesson/${id}` })) toast('Для этого урока пока нет упражнений');
    },
    async 'grammar-drill'() {
      await Dict.load().catch(() => {});
      if (!Session.startGrammar({ back: '#/' })) toast('Упражнения по грамматике откроются с уроками плана');
    },
    async 'study-lesson'(id) {
      await Dict.load().catch(() => {});
      // the lesson's grammar comes first, once, so it is not missed
      const l = Store.lesson(id);
      if (l && l.grammar && !l.grammarSeen && Grammar.forLesson(l.grammar).length) await Grammar.showLesson(id);
      if (!Session.start({ mode: 'lesson', lessonId: id, practice: true, back: `#/lesson/${id}` })) toast('В уроке нет слов для занятия');
    },
    async 'study-extra'(id) {
      await Dict.load().catch(() => {});
      if (!Session.start({ mode: 'lesson', lessonId: id, extraNew: 5, back: `#/lesson/${id}` })) toast('В уроке больше нет новых слов');
    },
    async 'study-deck'(id) {
      await Dict.load().catch(() => {});
      if (!Session.start({ mode: 'lesson', deckId: id, practice: true, back: '#/decks' })) toast('Здесь пока нечего повторять');
    },
    async 'lesson-pairs'(id) {
      await Dict.load().catch(() => {});
      if (!Session.startPairs(id)) toast('Нужно хотя бы 4 слова');
    },
    'plan-create'() { Plan.startDialog(); },
    async 'study-review'(id) {
      await Dict.load().catch(() => {});
      const ids = Plan.reviewTargets(id).map(l => l.id);
      if (!Session.start({ mode: 'lesson', lessonIds: ids, practice: true, reviewLessonId: id, back: `#/lesson/${id}` })) toast('Здесь пока нечего повторять');
    },
    async 'make-current'(id) { if (await Plan.chooseCurrentDialog(id)) route(); },
    async 'pick-current'() { if (await Plan.pickCurrentDialog()) route(); },
    'review-skip'(id) { Plan.markReviewDone(id); toast('Урок повторения отмечен'); route(); },
    async 'phrases'() {
      await Dict.load().catch(() => {});
      if (!Session.startPhrases()) toast('Сначала выучи несколько слов: фразы собираются из знакомых');
    },
    async 'pairs-review'(id) {
      await Dict.load().catch(() => {});
      if (!Session.startPairs(id)) toast('Нужно хотя бы 4 слова');
    },
    async 'study-hard'() {
      await Dict.load().catch(() => {});
      Session.start({ mode: 'hard', back: '#/hard' });
    },
  };

  app.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || !app.contains(el)) return;
    const fn = actions[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el.dataset.id); }
  });

  /* ---------- router ---------- */
  function route() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    const [view, a, b] = parts;
    if (Session.active()) Session.stop();
    document.body.classList.remove('in-session');
    if (view === 'lesson' && Store.lesson(a)) return Views.lesson(a);
    if (view === 'cards' && Store.lesson(a)) return Views.cardsView(a);
    if (view === 'decks') return Views.decks();
    if (view === 'dict') return Views.dict();
    if (view === 'word' && a) return Views.entry(a, b);
    if (view === 'tocfl') return Views.tocfl();
    if (view === 'text') return Views.text(a && Store.lesson(a) ? a : null);
    if (view === 'confusion') return Views.confusion();
    if (view === 'read') return a ? Stories.read(+a) : Stories.list();
    if (view === 'hard') return Views.hard();
    if (view === 'progress') return Views.progress();
    if (view === 'settings') return Views.settings();
    if (view && view !== '') history.replaceState(null, '', '#/');
    Views.today();
  }
  /** Character font: handwritten kai (default), print sans or book serif — loaded only when chosen. */
  function applyHanFont() {
    const f = Store.settings().hanFont || 'kai';
    document.documentElement.dataset.han = f;
    const fam = { sans: 'Noto+Sans+TC:wght@400;500', serif: 'Noto+Serif+TC:wght@400;500' }[f];
    if (fam && !document.querySelector(`link[data-font="${f}"]`)) {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = `https://fonts.googleapis.com/css2?family=${fam}&display=swap`;
      l.dataset.font = f;
      document.head.append(l);
    }
  }
  applyHanFont();
  window.App = { route, applyHanFont };
  // once: plan lessons in their order (lessons 1–8 loaded later used to land at the end)
  if (!localStorage.getItem('bubu.migr.order1')) {
    const known = Plan.tidy();
    localStorage.setItem('bubu.migr.order1', '1');
    if (known) setTimeout(() => UI.toast(`Уроки плана по порядку. Слова прошлых уроков в повторении: ${known}`), 600);
  }
  let turning;
  window.addEventListener('hashchange', () => {
    window.scrollTo(0, 0);
    document.body.classList.add('turning'); // the new page slides in once
    clearTimeout(turning);
    turning = setTimeout(() => document.body.classList.remove('turning'), 350);
    route();
  });
  route();

  // warm up the dictionary in the background so sessions have distractors and examples
  function migrateMeanings() {
    if (localStorage.getItem('bubu.migr.main2')) return;
    let n = 0;
    for (const w of Store.allWords()) {
      if (!w.translation || !(/[;]|\bразг\.|[a-zāáǎàēéěèīíǐìōóǒòūúǔù]{2,}/i.test(w.translation) || /\p{Script=Han}/u.test(w.translation))) continue;
      const r = Dict.lookupRow(w.hanzi, w.pinyin);
      const m = Dict.noHan(r ? Dict.shortMeaning(r) : Dict.cleanMain(w.translation));
      if (m && m !== w.translation) { Store.patchWord(w.id, { translation: m }); n++; }
    }
    localStorage.setItem('bubu.migr.main2', '1');
    if (n) console.info('meanings simplified:', n);
  }
  /** Meanings that were made clearer later (與 was a bare «и», same as 和). Only untouched translations are changed. */
  function migrateMeanings3() {
    if (localStorage.getItem('bubu.migr.main3')) return;
    const OLD = { '與': ['и'] };
    for (const w of Store.allWords()) {
      if (OLD[w.hanzi]?.includes((w.translation || '').trim())) Store.patchWord(w.id, { translation: Dict.MAIN[w.hanzi] });
    }
    localStorage.setItem('bubu.migr.main3', '1');
  }

  /* ---------- tap a Chinese word: its reading and meaning ----------
     Examples, rules, the dictionary, the word of the day; in a session the new-word card and the answer sheet.
     Never in the text of an exercise itself: it would give the answer away. */
  const NO_PEEK = 'a, button, input, textarea, select, label, .rw, .peek-pop, .word-pop, .tile, .opt, [data-act], [data-say]';
  let peekEl = null, peekY = 0;
  function closePeek() {
    peekEl?.remove();
    peekEl = null;
    try { CSS.highlights?.delete('peek'); } catch { /* old browser */ }
  }
  function caretAt(x, y) {
    if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); return p && { node: p.offsetNode, offset: p.offset }; }
    if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); return r && { node: r.startContainer, offset: r.startOffset }; }
    return null;
  }
  /** The nearest block around a text node: a sentence may be split by a highlighted word inside it. */
  function blockOf(node) {
    let el = node.parentElement;
    while (el && el.parentElement && getComputedStyle(el).display.startsWith('inline')) el = el.parentElement;
    return el;
  }
  /** Text nodes of a block with their offsets in its whole text. */
  function textMap(block) {
    const out = [];
    let pos = 0;
    const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) { out.push({ n, from: pos }); pos += n.data.length; }
    return { out, text: out.map(x => x.n.data).join('') };
  }
  function rangeOf(map, from, to) {
    const r = document.createRange();
    const at = k => { const x = map.out.findLast(m => m.from <= k) || map.out[0]; return [x.n, Math.min(k - x.from, x.n.data.length)]; };
    r.setStart(...at(from));
    r.setEnd(...at(to));
    return r;
  }
  function entryOf(h) {
    const own = Dict.NAMES[h] || Dict.WORDS[h];
    if (own) return { h, py: own[0], ru: own[1] };
    const r = Dict.lookupRow(h);
    return r ? { h, py: r[2], ru: Dict.shortMeaning(r) } : null;
  }
  document.addEventListener('click', async e => {
    if (peekEl && peekEl.contains(e.target)) return;
    closePeek();
    if (e.target.closest(NO_PEEK)) return;
    if (document.body.classList.contains('in-session') && !e.target.closest('.sheet, .intro-card, dialog[open]')) return;
    const root = e.target.closest('dialog[open]') || e.target.closest('#app');
    if (!root || window.getSelection()?.toString()) return;
    const c = caretAt(e.clientX, e.clientY);
    if (!c || c.node.nodeType !== 3 || !root.contains(c.node)) return;
    const data = c.node.data;
    const han = i => i >= 0 && i < data.length && Dict.isHan(data[i]);
    // the caret lands before or after the character that was tapped
    const cands = [c.offset, c.offset - 1].filter(han);
    let at = -1;
    for (const k of cands) {
      const r = document.createRange();
      r.setStart(c.node, k); r.setEnd(c.node, k + 1);
      const b = r.getBoundingClientRect();
      if (e.clientX >= b.left - 3 && e.clientX <= b.right + 3 && e.clientY >= b.top - 3 && e.clientY <= b.bottom + 3) { at = k; break; }
    }
    if (at < 0) return;
    if (!Dict.ready()) await Dict.load().catch(() => {});
    if (!Dict.ready()) return;
    const block = blockOf(c.node);
    const map = textMap(block);
    const g = map.out.find(m => m.n === c.node).from + at;
    // the word around the tapped character, as the dictionary splits the sentence
    let pos = 0, tok = null;
    for (const t of Dict.segment(map.text)) {
      if (g >= pos && g < pos + t.text.length) { tok = { ...t, from: pos }; break; }
      pos += t.text.length;
    }
    let from = g, to = g + 1, word = map.text[g];
    if (tok?.word && /^\p{Script=Han}+$/u.test(tok.text) && entryOf(tok.text)) { from = tok.from; to = tok.from + tok.text.length; word = tok.text; }
    const en = entryOf(word);
    if (!en) return;
    const range = rangeOf(map, from, to);
    try { if (window.Highlight && CSS.highlights) CSS.highlights.set('peek', new Highlight(range)); } catch { /* old browser */ }
    const b = range.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'peek-pop';
    el.innerHTML = `<div class="pk-top"><b class="han">${UI.esc(en.h)}</b><span class="pk-py">${UI.readingHTML(en.py)}</span></div>
      <div class="pk-ru">${UI.esc(en.ru || '—')}</div>
      <div class="pk-act">${Speech.available() ? `<button type="button" class="icon-btn boxed" data-pk="say" aria-label="Послушать">${icon('speaker')}</button>` : ''}
        ${document.body.classList.contains('in-session') ? '' : `<a class="btn sm ghost" href="#/word/${encodeURIComponent(en.h)}" data-pk="dict">${icon('search')}В словаре</a>`}</div>`;
    (root.matches('dialog') ? root : document.body).append(el);
    const w = el.offsetWidth, hgt = el.offsetHeight;
    const left = Math.max(8, Math.min(innerWidth - w - 8, b.left + b.width / 2 - w / 2));
    const below = b.bottom + 8 + hgt < innerHeight - 8;
    el.style.left = left + 'px';
    el.style.top = (below ? b.bottom + 8 : Math.max(8, b.top - hgt - 8)) + 'px';
    peekEl = el;
    peekY = scrollY;
    el.querySelector('[data-pk=say]')?.addEventListener('click', () => Speech.speak(en.h));
    el.querySelector('[data-pk=dict]')?.addEventListener('click', () => { root.matches('dialog') && root.close(); closePeek(); });
  });
  window.addEventListener('scroll', () => { if (peekEl && Math.abs(scrollY - peekY) > 40) closePeek(); }, { passive: true });
  window.addEventListener('hashchange', closePeek);

  const idle = window.requestIdleCallback || (fn => setTimeout(fn, 800));
  idle(() => Dict.load().then(() => {
    migrateMeanings();
    migrateMeanings3();
    // once: words saved with an odd meaning (百 «Байсэ», 碗 «плошка») get the plain one
    if (!localStorage.getItem('bubu.migr.main5')) {
      const OLD = { '百': 'Байсэ', '碗': 'плошка', '喔': 'oh', '還好': 'not bad', '噢': 'oh', '張': 'слово для объектов с плоской поверхностью стол', '哇': 'вау! ого! звукоподр. плачу ребёнка', '大人': 'Вы', '告訴': 'проинформировать', '棒': 'палка', '夢': 'мечта', '條': 'линия', '種': 'тип', '倍': 'удваиваться', '遍': 'повсюду', '支': 'ставить подпорки', '陰': 'инь', '伯母': 'тётка', '孫子': 'дети и внуки', '價值': 'величина', '記憶': 'вспоминать', '作業': 'домашняя работа/задание', '除': 'искоренять', '段': 'параграф', '台': 'башня', '數': 'число', '越': 'перейти через', '號': 'число', '分': 'делить', '點': 'немного', '先生': 'господин', '人家': 'местоимение другой человек', '公共汽車': 'общественный автобус', '面積': 'поверхность', '帥': 'красивый', };
      for (const w of Store.allWords()) {
        if (OLD[w.hanzi] && (w.translation || '').trim() === OLD[w.hanzi]) Store.patchWord(w.id, { translation: Dict.MAIN[w.hanzi] });
      }
      localStorage.setItem('bubu.migr.main5', '1');
    }
    // once: words saved with an empty or broken meaning get a clean one
    if (!localStorage.getItem('bubu.migr.main4')) {
      for (const w of Store.allWords()) {
        const t = (w.translation || '').trim();
        if (Dict.MAIN[w.hanzi] && (!t || /^[.…]/.test(t) || t === '—')) Store.patchWord(w.id, { translation: Dict.MAIN[w.hanzi] });
      }
      localStorage.setItem('bubu.migr.main4', '1');
    }
    // once: words named in a lesson's grammar line go into that lesson
    if (!localStorage.getItem('bubu.migr.grammar1')) {
      const d = Plan.planDeck();
      const cur = d && Plan.current(d);
      if (cur && !d.currentKey) Store.updateDeck(d.id, { currentKey: cur.planKey }); // new words in earlier lessons must not pull the plan back
      const n = d ? Plan.grammarWords(d) : 0;
      localStorage.setItem('bubu.migr.grammar1', '1');
      if (n) UI.toast(`Слова из грамматики уроков добавлены в уроки: ${n}`);
    }
    if (!Session.active() && !document.querySelector('dialog[open]') && (/^#\/?$/.test(location.hash) || !location.hash)) Views.today();
  }).catch(() => {}));

  // offline support when served over http(s)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
