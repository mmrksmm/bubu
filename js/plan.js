/* Personal lesson plan: parses the "словарный план по урокам" text format and turns it into a deck.
   Format of a lesson:
     === УРОК 11 === 04.11.2026 (Wed)
     Грамматика: 想 / 要 / 會 / 能 / 可以 в длинных фразах
       夜裡  yèlǐ  (L3, #108) 🟢
   Lessons without words are review lessons. Marks: 🟢 learn actively · 🟡 recognise · 🔵 extra.
   🟡 and 🔵 words stop at the "hear" step of the ladder: recognising them is enough. */
const Plan = (() => {
  const MARKS = { '🟢': 'active', '🟡': 'recognize', '🔵': 'extra' };
  const MARK_INFO = {
    active: { label: 'учить активно', color: 'var(--sage)' },
    recognize: { label: 'узнавать', color: '#e9c46a' },
    extra: { label: 'дополнительно', color: 'var(--sky)' },
  };
  const CAP = { active: 4, recognize: 2, extra: 2 };

  function parse(text) {
    const lessons = [];
    let cur = null;
    for (const raw of String(text).split(/\r?\n/)) {
      const line = raw.replace(/\s+$/, '');
      let m = line.match(/^===\s*УРОК\s+(\d+)\s*===\s*(\d{1,2})\.(\d{1,2})\.(\d{4})?/i);
      if (m) {
        cur = { num: +m[1], date: m[4] ? `${m[4]}-${m[3].padStart(2, '0')}-${m[2].padStart(2, '0')}` : null, grammar: '', note: '', words: [] };
        lessons.push(cur);
        continue;
      }
      if (/^===\s*ПОЗЖЕ/i.test(line)) {
        cur = { num: null, later: true, date: null, grammar: '', note: line.replace(/=+/g, '').trim(), words: [] };
        lessons.push(cur);
        continue;
      }
      if (!cur) continue;
      if (/^Всего слов в плане/i.test(line)) { cur = null; continue; }
      m = line.match(/^\s+(\S+)\s{2,}(.+?)\s{2,}\((?:L(\d))?[^)]*?(?:#(\d+))?[^)]*\)\s*(🟢|🟡|🔵)?\s*$/u);
      if (m && /\p{Script=Han}/u.test(m[1])) {
        cur.words.push({ hanzi: m[1], pinyin: m[2].trim(), level: m[3] ? +m[3] : null, rank: m[4] ? +m[4] : null, mark: MARKS[m[5]] || 'active' });
        continue;
      }
      m = line.match(/^Грамматика:\s*(.+)$/);
      if (m) { cur.grammar = m[1].trim(); continue; }
      if (/^\s+\S/.test(line) && !/^\s+•/.test(line)) cur.note = (cur.note ? cur.note + ' ' : '') + line.trim();
    }
    return lessons.filter(l => l.words.length || l.note || l.grammar);
  }

  const planDeck = () => Store.decks().find(d => d.plan);

  /** Best pinyin: the dictionary's Taiwan reading when it is the same syllables, otherwise the plan's own. */
  function wordFields(w) {
    const r = Dict.lookupRow(w.hanzi, w.pinyin);
    const same = r && Pinyin.plain(r[2]).replace(/[^a-zü]/g, '') === Pinyin.plain(w.pinyin).replace(/[^a-zü]/g, '');
    return { hanzi: w.hanzi, pinyin: same || (r && !w.pinyin) ? r[2] : w.pinyin, translation: r ? Dict.shortMeaning(r) : (Dict.MAIN[w.hanzi] || '') };
  }

  const lessonName = l => l.later ? 'Позже · узкие темы' : `Урок ${l.num}`;
  const todayISO = () => Store.dayKey();

  /** Index of the lesson scheduled for today (or the next one). */
  function todayIndex(lessons) {
    const t = todayISO();
    const i = lessons.findIndex(l => l.date && l.date >= t);
    return i < 0 ? lessons.length - 1 : i;
  }

  /**
   * Create or update the plan deck. Words already in the deck keep their progress
   * and only move to the lesson the new plan puts them in.
   * opts.startFrom: lesson index; words before it go straight into reviews (already learned elsewhere).
   */
  function apply(lessons, opts = {}) {
    let deck = planDeck();
    const fresh = !deck;
    const before = fresh ? null : current(deck);
    if (!deck) deck = Store.addDeck('Мой план', { plan: true, schedule: true });
    const existing = new Map(Store.wordsInDeck(deck.id).map(w => [w.hanzi, w]));
    const byNum = new Map(Store.lessonsIn(deck.id).map(l => [l.planKey, l]));
    let added = 0, moved = 0, n = 0;
    lessons.forEach((pl, idx) => {
      const key = pl.later ? 'later' : String(pl.num);
      let lesson = byNum.get(key);
      const meta = { planKey: key, date: pl.date, grammar: pl.grammar, note: pl.note, review: !pl.words.length };
      if (!lesson) lesson = Store.addLesson(deck.id, lessonName(pl), meta);
      else Store.updateLesson(lesson.id, meta);
      const toAdd = [];
      for (const w of pl.words) {
        const have = existing.get(w.hanzi);
        if (have) {
          if (have.fromGrammar) continue; // stays in the lesson whose grammar needs it
          if (have.lessonId !== lesson.id) moved++;
          Store.patchWord(have.id, { lessonId: lesson.id, mark: w.mark, cap: CAP[w.mark] });
          continue;
        }
        toAdd.push({ ...wordFields(w), w });
        existing.set(w.hanzi, true);
      }
      if (toAdd.length) {
        const made = Store.addWords(lesson.id, toAdd.map(({ w, ...f }) => f));
        made.forEach((nw, k) => {
          const mark = toAdd[k].w.mark;
          const patch = { mark, cap: CAP[mark] };
          if (fresh && opts.startFrom != null && idx < opts.startFrom && !pl.later) {
            // learned before (in Anki or class): start on the first steps, reviews spread over two weeks
            Object.assign(patch, { stage: 1, seen: Date.now(), reps: 1, interval: 1, due: Store.daysFromToday(n++ % 14) });
          }
          Store.patchWord(nw.id, patch);
        });
        added += made.length;
      }
    });
    Store.sortLessons(deck.id, rankOf);
    const grammar = grammarWords(deck);
    // a new plan started further on: grammar words of the lessons before count as learned too
    const start = fresh && opts.startFrom != null && lessons[opts.startFrom];
    const known = fresh ? (start && !start.later ? settle(deck, { planKey: String(start.num) }, true) : 0) : settle(deck, before);
    return { deck, added, moved, fresh, known, grammar };
  }

  /** Plan order: numbered lessons by number, then «Позже», then lessons you added yourself. */
  const rankOf = l => /^\d+$/.test(l.planKey || '') ? +l.planKey : l.planKey === 'later' ? 1e9 : 1e9 + 1;
  /**
   * Lessons added to the plan before the one you are on (e.g. lessons you did before the app)
   * are already behind you: their new words count as learned, reviews spread over two weeks.
   * The current lesson stays where it was.
   */
  function settle(deck, cur, withGrammar = false) {
    if (!cur || !/^\d+$/.test(cur.planKey || '')) return 0;
    if (!deck.currentKey && !withGrammar) Store.updateDeck(deck.id, { currentKey: cur.planKey });
    let n = 0;
    for (const l of Store.lessonsIn(deck.id)) {
      if (!/^\d+$/.test(l.planKey || '') || +l.planKey >= +cur.planKey) continue;
      for (const w of Store.wordsIn(l.id)) {
        if (w.stage || w.seen || w.suspended || (w.fromGrammar && !withGrammar)) continue;
        Store.patchWord(w.id, { stage: 1, seen: Date.now(), reps: 1, interval: 1, due: Store.daysFromToday(n++ % 14) });
      }
    }
    return n;
  }
  /**
   * Words named in a lesson's «Грамматика» line (因為…所以, 正在, 往…) belong to that lesson:
   * a word that is missing from the plan is added to it, one the plan has only later is moved to it
   * (keeping its progress). Returns how many words were added or moved.
   */
  function grammarWords(deck) {
    const ls = Store.lessonsIn(deck.id);
    const pos = new Map(ls.map((l, i) => [l.id, i]));
    const mine = new Map(Store.wordsInDeck(deck.id).map(w => [w.hanzi, w]));
    let n = 0;
    ls.forEach((l, i) => {
      if (!l.grammar || l.planKey === 'later') return;
      const add = [];
      for (const h of Grammar.lessonWords(l.grammar)) {
        const w = mine.get(h);
        if (w && pos.get(w.lessonId) <= i) continue;
        if (w) { Store.patchWord(w.id, { lessonId: l.id, fromGrammar: true }); n++; continue; }
        if (!Dict.lookupRow(h)) continue;
        add.push(wordFields({ hanzi: h, pinyin: '' }));
        mine.set(h, { lessonId: l.id });
      }
      if (add.length) Store.addWords(l.id, add).forEach(w => { Store.patchWord(w.id, { mark: 'active', cap: CAP.active, fromGrammar: true }); n++; });
    });
    return n;
  }

  /** Fix a plan deck made before lessons were kept in order (lessons 1–8 ended up last). */
  function tidy() {
    const deck = planDeck();
    if (!deck) return 0;
    const known = settle(deck, current(deck));
    Store.sortLessons(deck.id, rankOf);
    return known;
  }

  /** Bundled plan text (data/plan.js) */
  async function bundled() {
    await Dict.loadScript('data/plan.js');
    return parse(window.BUBU_PLAN_TEXT || '');
  }

  /* ---------- progress instead of dates ----------
     A lesson with words is done when every word has been met (or frozen).
     A review lesson is done when its review was finished, skipped,
     or any later lesson has already been started. */
  const lessonOrder = deck => Store.lessonsIn(deck.id).filter(l => l.planKey !== 'later');
  function started(l) { return Store.wordsIn(l.id).some(w => w.stage > 0); }
  function wordsDone(l) {
    const ws = Store.wordsIn(l.id);
    return ws.length > 0 && ws.every(w => w.stage > 0 || w.suspended);
  }
  /** The lesson to do now: the first one that is not finished. */
  let ver = 0;
  const memo = new Map();
  Store.onChange(() => { ver++; });
  function current(deck = planDeck()) {
    if (!deck) return null;
    const m = memo.get(deck.id);
    if (m && m.ver === ver) return m.value;
    const value = computeCurrent(deck);
    memo.set(deck.id, { ver, value });
    return value;
  }
  function computeCurrent(deck) {
    const ls = lessonOrder(deck);
    // a lesson you picked yourself is where the plan continues from
    const from = Math.max(0, deck.currentKey ? ls.findIndex(l => l.planKey === deck.currentKey) : 0);
    let lastStarted = -1;
    ls.forEach((l, i) => { if (i >= from && !l.review && started(l)) lastStarted = i; });
    for (let i = from; i < ls.length; i++) {
      const l = ls[i];
      if (l.review) { if (!l.done && i > lastStarted) return l; }
      else if (!wordsDone(l)) return l;
    }
    return null;
  }
  const isDone = l => l.review ? !!l.done || (() => { const c = current(Store.deck(l.deckId)); if (!c) return true; const ls = lessonOrder(Store.deck(l.deckId)); return ls.indexOf(l) < ls.indexOf(c); })() : wordsDone(l);
  /** Lessons that must not hand out new words yet (everything after the current one). */
  function blockedLessons() {
    const out = new Set();
    for (const d of Store.decks()) {
      if (!d.plan || !d.schedule) continue;
      const c = current(d);
      const ls = Store.lessonsIn(d.id);
      if (!c) { ls.filter(l => l.planKey === 'later').forEach(l => out.add(l.id)); continue; }
      const ci = ls.indexOf(c);
      ls.forEach((l, i) => { if (i > ci || l.planKey === 'later') out.add(l.id); });
    }
    return out;
  }
  function markReviewDone(id) { Store.updateLesson(id, { done: Date.now() }); }

  /**
   * Make a lesson the current one. Words from this lesson on that were only marked
   * "already learned" when the plan was created (and never answered since) become new again.
   * Words you have already practised keep their progress.
   */
  function setCurrent(lessonId, { resetUnpractised = true } = {}) {
    const l = Store.lesson(lessonId);
    const deck = Store.deck(l.deckId);
    const ls = lessonOrder(deck);
    const at = ls.indexOf(l);
    let reset = 0;
    ls.forEach((x, i) => {
      if (i < at) return;
      if (x.review && x.done) Store.updateLesson(x.id, { done: null });
      if (!resetUnpractised) return;
      for (const w of Store.wordsIn(x.id)) {
        if (w.stage > 0 && !w.last) { Store.resetWord(w.id); reset++; }
      }
    });
    Store.updateDeck(deck.id, { currentKey: l.planKey });
    return { reset };
  }

  async function chooseCurrentDialog(lessonId) {
    const l = Store.lesson(lessonId);
    const deck = Store.deck(l.deckId);
    const ls = lessonOrder(deck);
    const at = ls.indexOf(l);
    const unpractised = ls.slice(at).flatMap(x => Store.wordsIn(x.id)).filter(w => w.stage > 0 && !w.last).length;
    const { value, data } = await UI.dialog({
      title: `Сделать «${l.name}» текущим?`,
      body: `<p>План продолжится с этого урока: новые слова будут приходить отсюда, а на главной будет этот урок.</p>
        ${unpractised ? `<label class="radio"><input type="checkbox" name="reset" checked> <span>Слова с этого урока и дальше, которые были отмечены как пройденные при создании плана, но ты их ещё ни разу не повторяла (${UI.words(unpractised)}), снова сделать новыми</span></label>
        <p class="small" style="margin-top:6px">Слова, которые ты уже повторяла, сохранят свой прогресс.</p>` : ''}`,
      actions: [UI.CANCEL, { value: 'ok', label: 'Сделать текущим', cls: 'primary' }],
    });
    if (value !== 'ok') return false;
    const r = setCurrent(lessonId, { resetUnpractised: !!data.reset });
    UI.toast(r.reset ? `Теперь «${l.name}». Снова новые: ${UI.words(r.reset)}` : `Теперь текущий урок — «${l.name}»`);
    return true;
  }

  /** Pick the current lesson from a list (from the home screen). */
  async function pickCurrentDialog() {
    const deck = planDeck();
    if (!deck) return false;
    const ls = lessonOrder(deck);
    const cur = current(deck);
    const { value, data } = await UI.dialog({
      title: 'Какой урок сейчас?',
      body: `<label class="field"><span>Урок</span><select name="lesson">${ls.map(x =>
        `<option value="${x.id}" ${cur && cur.id === x.id ? 'selected' : ''}>${esc(x.name)}${x.review ? ' · повторение' : ''}</option>`).join('')}</select></label>`,
      actions: [UI.CANCEL, { value: 'ok', label: 'Дальше', cls: 'primary' }],
    });
    if (value !== 'ok' || !data.lesson) return false;
    return chooseCurrentDialog(data.lesson);
  }

  /** Lesson ids of the 3 lessons with words before a review lesson. */
  function reviewTargets(lessonId) {
    const l = Store.lesson(lessonId);
    const all = Store.lessonsIn(l.deckId);
    const i = all.findIndex(x => x.id === lessonId);
    return all.slice(0, i).filter(x => !x.review).slice(-3);
  }

  async function startDialog() {
    await Dict.load();
    const lessons = await bundled();
    if (!lessons.length) { UI.toast('План не найден'); return; }
    const ti = todayIndex(lessons);
    const words = lessons.reduce((a, l) => a + l.words.length, 0);
    const numbered = lessons.filter(l => !l.later);
    const { value, data } = await UI.dialog({
      title: 'Мой план уроков',
      body: `<p>${lessons.length} уроков, ${UI.words(words)}. Уроки идут по порядку, по 10 слов. Следующий урок открывается, когда пройден предыдущий, без привязки к датам. Уроки повторения собирают слова трёх предыдущих.</p>
        <label class="field"><span>С какого урока начинаешь?</span>
          <select name="from">${numbered.map((l, i) => `<option value="${i}" ${i === Math.min(ti, numbered.length - 1) ? 'selected' : ''}>${esc(lessonName(l))}${l.words.length ? '' : ' · повторение'}</option>`).join('')}</select></label>
        <p class="small" style="margin-top:-6px">Слова уроков до выбранного попадут в повторение понемногу каждый день, как уже знакомые.</p>
        <label class="switch" style="border:0;padding-bottom:0"><span><b>Новые слова только из текущего урока</b><small>Пока урок не пройден, следующий не начнётся</small></span><input type="checkbox" class="toggle" name="schedule" checked></label>`,
      actions: [UI.CANCEL, { value: 'ok', label: 'Создать колоду', cls: 'primary' }],
    });
    if (value !== 'ok') return;
    const r = apply(lessons, { startFrom: parseInt(data.from, 10) || 0 });
    Store.updateDeck(r.deck.id, { schedule: !!data.schedule });
    UI.toast(`Готово: ${UI.words(r.added)}`);
    location.hash = '#/decks';
  }

  async function importFile(file) {
    await Dict.load();
    const lessons = parse(await file.text());
    if (!lessons.length) throw new Error('Не нашла в файле уроков. Строки уроков должны выглядеть так: «=== УРОК 11 === 04.11.2026».');
    const had = !!planDeck();
    const r = apply(lessons, { startFrom: had ? null : todayIndex(lessons) });
    return { ...r, lessons: lessons.length };
  }

  const esc = s => UI.esc(s);
  function fmtDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' });
  }

  return { parse, apply, bundled, startDialog, importFile, todayIndex, reviewTargets, planDeck, fmtDate, MARK_INFO, CAP,
    current, isDone, blockedLessons, tidy, grammarWords, markReviewDone, setCurrent, chooseCurrentDialog, pickCurrentDialog };
})();
