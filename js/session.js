/* Study session: builds a queue and runs ladder exercises.
   Kinds by step: 0 intro · 1 mcq-meaning / pairs · 2 listen-hanzi / tone · 3 mcq-hanzi / recall / cloze · 4 write */
const Session = (() => {
  const { $, $$, esc, icon, toast } = UI;
  const app = () => document.getElementById('app');

  let S = null; // current session

  /* ---------- helpers ---------- */
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pickOne = a => a[Math.floor(Math.random() * a.length)];
  const trOf = w => Dict.noHan(w.translation || (Dict.ready() ? Dict.shortMeaning(Dict.lookupRow(w.hanzi, w.pinyin)) : '')) || '—';
  const plainPy = p => Pinyin.plain(p).replace(/[^a-zü]/g, '');

  function lessonOrder() {
    const order = new Map();
    const blocked = Plan.blockedLessons(); // a plan deck gives new words only from its current lesson
    let k = 0;
    Store.decks().forEach(d => Store.lessonsIn(d.id).forEach(l => order.set(l.id, { k: k++, paused: d.paused || blocked.has(l.id) })));
    return order;
  }

  /* ---------- queue building ---------- */
  function build(opts) {
    const st = Store.settings();
    const until = Store.endOfToday();
    let pool = Store.allWords();
    if (opts.lessonId) pool = pool.filter(w => w.lessonId === opts.lessonId);
    if (opts.lessonIds) { const ids = new Set(opts.lessonIds); pool = pool.filter(w => ids.has(w.lessonId)); }
    if (opts.deckId) { const ids = new Set(Store.lessonsIn(opts.deckId).map(l => l.id)); pool = pool.filter(w => ids.has(w.lessonId)); }
    const order = lessonOrder();
    const items = [];

    if (opts.mode === 'hard') {
      pool.filter(w => w.leech && !w.suspended).slice(0, st.sessionSize).forEach(w => items.push({ id: w.id, kind: 'recap' }));
      return shuffle(items);
    }
    if (opts.mode === 'quick') {
      const learned = pool.filter(w => w.stage > 0 && !w.suspended);
      const due = learned.filter(w => Store.isDue(w, until)).sort((a, b) => a.due - b.due);
      const rest = practiceOrder(learned.filter(w => !Store.isDue(w, until)), 60);
      [...due, ...rest].slice(0, 60).forEach(w => items.push({ id: w.id, practice: !Store.isDue(w, until) }));
      return items;
    }

    const due = pool.filter(w => Store.isDue(w, until)).sort((a, b) => a.due - b.due).slice(0, st.sessionSize);
    const lessonMode = !!(opts.lessonId || opts.deckId || opts.lessonIds);
    // the daily limit holds everywhere: on the home screen, in a lesson and in "Ещё немного"
    const left = Math.max(0, st.newPerDay - Store.newToday());
    const newLimit = opts.extraNew ? opts.extraNew : lessonMode ? Math.min(10, left) : left;
    const waiting = pool.filter(w => w.stage === 0 && !w.suspended && (lessonMode || !order.get(w.lessonId)?.paused))
      .sort((a, b) => (order.get(a.lessonId)?.k ?? 0) - (order.get(b.lessonId)?.k ?? 0) || a.created - b.created);
    const fresh = waiting.slice(0, newLimit);
    if (waiting.length && !newLimit && (lessonMode || opts.practice)) items.limitHit = true;

    due.forEach(w => items.push({ id: w.id }));
    // spread new words through the reviews
    fresh.forEach((w, i) => {
      const at = Math.min(items.length, Math.round(((i + 1) * items.length) / (fresh.length + 1)) + i);
      items.splice(at, 0, { id: w.id });
    });

    if (!items.length && opts.practice) {
      practiceOrder(pool.filter(w => w.stage > 0 && !w.suspended), Math.min(st.sessionSize, 15)).forEach(w => items.push({ id: w.id, practice: true }));
    }
    // grammar comes along: in review lessons more of it, in a lesson its own grammar, in daily reviews a little
    if (Dict.ready() && gTopics().length && items.length >= 4) {
      const open = gramOpen();
      if (opts.reviewLessonId) {
        const rl = +(Store.lesson(opts.reviewLessonId)?.planKey || 0);
        const near = open.filter(t => t.lesson <= rl && t.lesson >= rl - 6);
        mixIn(items, gramItems(near.length ? near : open, 5));
      } else if (opts.lessonId) {
        const l = Store.lesson(opts.lessonId);
        const own = l?.grammarSeen ? open.filter(t => String(t.lesson) === l.planKey) : [];
        mixIn(items, gramItems(own, 2));
      } else if (!lessonMode) {
        const st2 = gStats();
        const due = open.filter(t => !t.items.some(it => (st2[it[0]]?.last || 0) > Date.now() - Store.DAY));
        mixIn(items, gramItems(due.length ? due : [], items.length >= 8 ? 2 : 1));
      }
    }
    return items;
  }

  /** Practice without changing the schedule: words met in the last days first (they need it most), then the weakest. */
  function practiceOrder(ws, n) {
    const recent = Date.now() - 3 * Store.DAY;
    const fresh = ws.filter(w => (w.seen || 0) > recent).sort((a, b) => b.seen - a.seen);
    const older = ws.filter(w => !((w.seen || 0) > recent)).sort((a, b) => a.stage - b.stage || (a.last || 0) - (b.last || 0));
    return shuffle([...fresh, ...older].slice(0, n));
  }

  /* ---------- choosing an exercise ---------- */
  const NO_AUDIO = 'bubu.noAudioUntil';
  function audioMuted() { try { return +(localStorage.getItem(NO_AUDIO) || 0) > Date.now(); } catch { return false; } }
  const NO_WRITE = 'bubu.noWriteUntil';
  function writingMuted() { try { return +(localStorage.getItem(NO_WRITE) || 0) > Date.now(); } catch { return false; } }
  /** Speak automatically only when listening is possible right now. */
  const autoSay = (text, slow) => { if (Store.settings().autoplay && !audioMuted()) Speech.speak(text, slow); };

  function pickKind(w, item) {
    if (item.kind) return item.kind;
    // no clean meaning to choose from: ask for the character instead
    if (w.stage <= 1 && w.stage > 0 && !goodTr(trOf(w))) return 'pinyin-hanzi';
    const st = Store.settings();
    const audio = st.listening && Speech.available() && !audioMuted();
    const syl = Pinyin.tones(w.pinyin).length;
    const toneOk = syl >= 1 && syl <= 4 && syl === [...w.hanzi].filter(Dict.isHan).length;
    // particles, conjunctions and modal words are learnt from whole sentences, not from a one-word translation
    const func = Dict.ready() && Dict.isFunctionWord(w.hanzi);
    const sense = () => (item.sx ??= senseFor(w) || false);
    if (S.mode === 'quick') {
      if (func && sense()) return 'sense';
      const k = ['mcq-meaning'];
      if (w.stage >= 2 && audio) k.push('listen-hanzi');
      if (sense()) k.push(audio && w.stage >= 2 ? 'sense-listen' : 'sense');
      return pickOne(k);
    }
    switch (w.stage) {
      case 0: return 'intro';
      case 1: return sense() ? (func ? 'sense' : pickOne(['mcq-meaning', 'sense'])) : 'mcq-meaning';
      case 2: {
        const k = [audio ? 'listen-hanzi' : 'pinyin-hanzi'];
        if (toneOk && !func) k.push('tone');
        if ((item.b ??= buildFor(w)) && w.cap !== 2) k.push(audio ? 'build-listen' : 'build');
        if (sense()) k.push(audio ? 'sense-listen' : 'sense');
        return pickOne(k);
      }
      case 3: {
        const k = func ? [] : ['mcq-hanzi', 'recall'];
        if (clozeFor(w)) k.push('cloze', ...(func ? ['cloze'] : []));
        if ((item.b ??= buildFor(w))) k.push('build', 'build');
        if (func && sense()) k.push(audio ? 'sense-listen' : 'sense');
        return k.length ? pickOne(k) : 'mcq-hanzi';
      }
      default: {
        const chars = [...w.hanzi].filter(Dict.isHan);
        const k = [];
        if (st.writing && !writingMuted() && chars.length && chars.length <= 4) k.push('write', 'write');
        if ((item.b ??= buildFor(w))) k.push('build', ...(audio ? ['build-listen'] : []));
        return k.length ? pickOne(k) : pickOne(['recall', 'mcq-hanzi']);
      }
    }
  }

  /* ---------- distractors ---------- */
  function candidates(w) {
    const mine = Store.allWords().filter(x => x.hanzi !== w.hanzi && x.id !== w.id)
      .map(x => ({ hanzi: x.hanzi, pinyin: x.pinyin, tr: trOf(x), lesson: x.lessonId, word: x }));
    if (mine.length >= 40 || !Dict.ready()) return mine;
    // top up with TOCFL words of a similar level
    const extra = [];
    const tocfl = window.BUBU_TOCFL;
    if (tocfl) {
      const deck = tocfl.decks[Math.min(tocfl.decks.length - 1, 3)];
      for (const i of deck.rows.slice(0, 400)) {
        const r = Dict.row(i);
        if (r && r[0] !== w.hanzi) extra.push({ hanzi: r[0], pinyin: r[2], tr: Dict.noHan(Dict.shortMeaning(r)) });
      }
    }
    return mine.concat(extra);
  }

  /* Two meanings "clash" when they share a word or are synonyms (опять / снова).
     A clashing option would also be a right answer, so it is never offered as a wrong one. */
  const SYN = [
    ['опять', 'снова', 'ещё раз', 'вновь', 'повторно'], ['очень', 'весьма', 'крайне', 'чрезвычайно', 'сильно', 'слишком'],
    ['говорить', 'сказать', 'разговаривать', 'рассказывать', 'произносить', 'сообщать'], ['смотреть', 'глядеть', 'видеть', 'посмотреть', 'увидеть', 'читать'],
    ['хотеть', 'желать', 'хотеться', 'надеяться'], ['мочь', 'можно', 'уметь', 'суметь', 'способный'], ['но', 'однако', 'зато'], ['тоже', 'также', 'и'],
    ['думать', 'считать', 'полагать', 'чувствовать', 'находить'], ['красивый', 'прекрасный', 'симпатичный', 'хорошенький', 'красота'],
    ['хороший', 'хорошо', 'неплохо', 'отличный', 'прекрасно'], ['быстрый', 'быстро', 'скорый', 'скоро', 'скорее'], ['большой', 'крупный', 'огромный'],
    ['маленький', 'небольшой', 'мелкий', 'малыш'], ['идти', 'ходить', 'пойти', 'уходить', 'ехать', 'отправляться'], ['приходить', 'прийти', 'приезжать', 'прибывать'],
    ['время', 'час', 'пора', 'период'], ['все', 'всё', 'каждый', 'весь'], ['дом', 'квартира', 'жильё', 'комната', 'семья'], ['друг', 'приятель', 'товарищ'],
    ['сейчас', 'теперь', 'ныне'], ['потом', 'затем', 'после', 'позже', 'позднее'], ['всегда', 'постоянно', 'всё время', 'вечно'],
    ['немного', 'чуть-чуть', 'слегка', 'немножко', 'несколько'], ['понимать', 'знать', 'понять', 'узнать'], ['работа', 'работать', 'труд', 'дело', 'занятие'],
    ['учиться', 'изучать', 'учить', 'заниматься'], ['давать', 'дать', 'дарить', 'отдавать'], ['брать', 'взять', 'получать'], ['есть', 'кушать', 'питаться', 'еда'],
    ['спрашивать', 'спросить', 'вопрос'], ['радостный', 'весёлый', 'счастливый', 'довольный', 'рад', 'радоваться'], ['грустный', 'печальный', 'тоскливый'],
    ['трудный', 'сложный', 'тяжёлый', 'трудно'], ['лёгкий', 'простой', 'легко'], ['может быть', 'возможно', 'наверное', 'вероятно', 'пожалуй', 'кажется'],
    ['конечно', 'разумеется'], ['обязательно', 'непременно', 'наверняка', 'точно', 'определённо'], ['надо', 'нужно', 'следует', 'должен', 'необходимо', 'требоваться'],
    ['начинать', 'начать', 'начало'], ['заканчивать', 'закончить', 'кончать', 'завершить', 'конец'], ['помогать', 'помочь', 'помощь'],
    ['почему', 'зачем', 'отчего'], ['где', 'куда', 'откуда'], ['так', 'такой', 'таким образом', 'настолько'], ['уже', 'уж'], ['ещё', 'всё ещё', 'пока'],
    ['вещь', 'предмет', 'штука'], ['место', 'местность', 'пункт'], ['любить', 'нравиться', 'любовь'], ['бояться', 'страх', 'опасаться'],
    ['помнить', 'вспоминать', 'запоминать'], ['забывать', 'забыть'], ['покупать', 'купить'], ['продавать', 'продать'], ['жить', 'проживать', 'жизнь'],
    ['ребёнок', 'дитя', 'малыш', 'дети'], ['мать', 'мама'], ['отец', 'папа'], ['говорят', 'слышать', 'слышно'], ['кстати', 'между прочим'],
  ].map(g => g.map(x => x.replace(/ё/g, 'е')));
  const STOP = new Set(['в', 'на', 'и', 'с', 'к', 'по', 'о', 'не', 'для', 'за', 'из', 'от', 'до', 'что', 'это', 'как', 'же', 'ли', 'бы', 'то', 'а', 'у', 'со', 'частица']);
  function meaningBits(t) {
    const norm = String(t || '').toLowerCase().replace(/ё/g, 'е').replace(/\([^)]*\)/g, ' ');
    const phrases = norm.split(/[,;/]+/).map(x => x.replace(/[^а-яa-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
    const words = phrases.flatMap(p => p.split(' ')).filter(x => x.length > 2 && !STOP.has(x));
    return { phrases, words };
  }
  function clash(a, b) {
    if (!a || !b) return false;
    const A = meaningBits(a), B = meaningBits(b);
    if (A.phrases.some(p => B.phrases.includes(p))) return true;
    if (A.words.some(x => B.words.includes(x) || B.words.some(y => x.length > 4 && y.length > 4 && x.slice(0, 5) === y.slice(0, 5)))) return true;
    return SYN.some(g => g.some(x => A.phrases.includes(x) || A.words.includes(x)) && g.some(x => B.phrases.includes(x) || B.words.includes(x)));
  }

  /** A meaning fit to be an answer option: not empty, not a dictionary fragment like «… … только» or a long note. */
  const goodTr = t => !!t && t !== '—' && !/^[\s.…,;:–—-]/.test(t) && !/…\s*…/.test(t) && [...t].length <= 40;
  function distract(w, n, scoreFn, keyFn) {
    const wtr = trOf(w);
    const seen = new Set([keyFn({ hanzi: w.hanzi, pinyin: w.pinyin, tr: wtr })]);
    const scored = candidates(w).map(c => [c, scoreFn(c) + Math.random() * 2]).sort((a, b) => b[1] - a[1]);
    const out = [];
    for (const [c, sc] of scored) {
      if (sc === -Infinity) continue;
      const k = keyFn(c);
      if (!k || seen.has(k) || k === '—' || !goodTr(c.tr)) continue;
      if (clash(c.tr, wtr) || out.some(o => clash(o.tr, c.tr))) continue;
      seen.add(k);
      out.push(c);
      if (out.length >= n) break;
    }
    return out;
  }

  const len = s => [...s].length;
  function compSet(h) {
    const s = new Set();
    [...h].forEach(c => { s.add(c); Dict.parts(c).forEach(p => s.add(p)); });
    return s;
  }
  const meaningDistractors = w => distract(w, 3,
    c => (c.lesson === w.lessonId ? 3 : 0) + (len(c.hanzi) === len(w.hanzi) ? 1 : 0),
    c => c.tr.toLowerCase());
  function lookDistractors(w) {
    const mine = compSet(w.hanzi);
    return distract(w, 3, c => {
      let s = len(c.hanzi) === len(w.hanzi) ? 3 : 0;
      for (const x of compSet(c.hanzi)) if (mine.has(x)) s += 2;
      if (c.lesson === w.lessonId) s += 1;
      return s;
    }, c => c.hanzi);
  }
  /** How a word sounds, tones included: 在 and 再 are both "zai4". */
  const soundKey = py => Pinyin.syllables(py || '').filter(x => x.tone).map(x => Pinyin.plain(x.text) + (x.tone === 5 ? 0 : x.tone)).join(' ');
  function soundDistractors(w, byEar = false) {
    const p = plainPy(w.pinyin);
    const key = soundKey(w.pinyin);
    const first = Pinyin.syllables(w.pinyin).find(s => s.tone)?.text;
    return distract(w, 3, c => {
      // by ear, a word that sounds exactly the same can't be told apart: never offer it
      if (byEar && key && soundKey(c.pinyin) === key) return -Infinity;
      let s = len(c.hanzi) === len(w.hanzi) ? 2 : 0;
      if (plainPy(c.pinyin) === p) s += 5;
      if (first && Pinyin.plain(Pinyin.syllables(c.pinyin).find(x => x.tone)?.text || '') === Pinyin.plain(first)) s += 2;
      return s;
    }, c => c.hanzi);
  }

  /* Sentences rotate: the ones you have not seen for longest come first, so an answer cannot be
     remembered from the sentence itself. Every sentence of the corpus with the word counts, not only its own few. */
  const SEEN = 'bubu.sentSeen';
  let seenMap = null;
  function sentSeen() {
    if (!seenMap) { try { seenMap = JSON.parse(localStorage.getItem(SEEN) || '{}') || {}; } catch { seenMap = {}; } }
    return seenMap;
  }
  function markSent(zh) {
    const m = sentSeen();
    m[zh] = Date.now();
    const keys = Object.keys(m);
    if (keys.length > 3000) keys.sort((a, b) => m[a] - m[b]).slice(0, keys.length - 2500).forEach(k => delete m[k]);
    try { localStorage.setItem(SEEN, JSON.stringify(m)); } catch { /* private mode */ }
  }
  /** Never shown first, then the longest ago; a little shuffled within a few hours. */
  function freshFirst(list) {
    const m = sentSeen();
    return list.map(e => [e, (m[e[0]] || 0) + Math.random() * 4 * 3600e3]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  }
  /** The word's own examples and every corpus sentence where it stands as a word. */
  function sentencePool(w) {
    const seen = new Set(), out = [];
    for (const e of [...Dict.examples(w.hanzi), ...Dict.sentencesWith(w.hanzi)]) {
      if (seen.has(e[0]) || !e[0].includes(w.hanzi)) continue;
      seen.add(e[0]);
      out.push(e);
    }
    return out;
  }

  function clozeFor(w) {
    if (!Dict.ready()) return null;
    const known = knownWords();
    const ex = sentencePool(w).filter(e => e[0].length > w.hanzi.length && e[0].length <= 26 && fitsYou(e[0], w.hanzi, known));
    // whole sentences first; a dictionary phrase («夠朋友») only when there is nothing else
    const full = ex.filter(Dict.isSentence);
    return full.length ? freshFirst(full)[0] : ex.length ? freshFirst(ex)[0] : null;
  }

  /* Sentences for building and gap-filling must use only words you already know
     (or the most basic function words), so nothing like 過黃河 shows up. */
  const BASIC = new Set(['的', '了', '是', '我', '你', '妳', '他', '她', '它', '很', '不', '嗎', '呢', '吧', '在', '有', '也', '都', '這', '那',
    '一', '個', '和', '我們', '你們', '他們', '她們', '好', '要', '去', '來', '說', '看', '吃', '喝', '沒', '沒有', '什麼', '誰', '哪', '會', '能', '想', '就', '還', '給', '對', '人']);
  function knownWords() {
    const set = new Set(BASIC);
    for (const x of Store.allWords()) if (x.stage > 0) set.add(x.hanzi);
    return set;
  }
  const fitsYou = (zh, target, known = knownWords()) => !unknownIn(zh, target, known).length;
  /** Words of the sentence you do not know yet. */
  function unknownIn(zh, target, known = knownWords()) {
    const han = t => t.replace(/[^\p{Script=Han}]/gu, '');
    // cut the word itself out first, so 真的 or 這些 count even when the dictionary would split them
    const rest = target ? zh.split(target).join('，') : zh;
    return Dict.segment(rest).filter(t => t.word).filter(t => !(() => {
      const h = han(t.text);
      if (!h || h === target || known.has(h)) return true;
      // 不知道 and 沒去 are fine when 知道 and 去 are known; 在家 when 在 and 家 are
      if (/^[不沒]/.test(h) && known.has(h.slice(1))) return true;
      return [...h].length === 2 && [...h].every(c => known.has(c));
    })()).map(t => han(t.text));
  }

  /** Example sentence cut into word tiles (punctuation sticks to the tile before it). */
  function tokensOf(zh) {
    const out = [];
    for (const t of Dict.segment(zh)) {
      if (t.word) out.push(t.text);
      else if (t.text.trim() && out.length) out[out.length - 1] += t.text.trim();
    }
    return out;
  }
  /* "Пойми фразу": a sentence made of words you know → which translation is right?
     Wrong options are translations of other sentences you could read, preferably sharing words with this one. */
  let poolCache = null;
  function sensePool(known) {
    if (poolCache && poolCache.size === known.size) return poolCache.list;
    const seen = new Set(), list = [];
    for (const h of known) {
      for (const e of Dict.sentences(h).slice(0, 4)) {
        if (seen.has(e[0]) || !e[2] || !fitsYou(e[0], h, known)) continue;
        seen.add(e[0]);
        list.push(e);
      }
    }
    poolCache = { size: known.size, list };
    return list;
  }
  const normRu = t => String(t || '').toLowerCase().replace(/ё/g, 'е').replace(/[^а-яa-z0-9]+/g, ' ').trim();
  function senseFor(w) {
    if (!Dict.ready()) return null;
    const known = knownWords();
    const ex = sentencePool(w).filter(e => e[2] && Dict.isSentence(e) && e[0].length <= 30 && fitsYou(e[0], w.hanzi, known));
    if (!ex.length) return null;
    const e = freshFirst(ex)[0];
    const mine = new Set([...e[0]].filter(Dict.isHan));
    const right = normRu(e[2]);
    const pool = sensePool(known).filter(o => o[0] !== e[0] && normRu(o[2]) !== right)
      .map(o => [o, [...new Set([...o[0]].filter(Dict.isHan))].filter(c => mine.has(c)).length + Math.random() * 1.5])
      .sort((a, b) => b[1] - a[1]);
    const wrong = [];
    for (const [o] of pool) {
      if (wrong.some(x => normRu(x[2]) === normRu(o[2]))) continue;
      wrong.push(o);
      if (wrong.length >= 3) break;
    }
    if (wrong.length < 2) return null;
    return { ex: e, opts: shuffle([{ label: e[2], right: true }, ...wrong.map(o => ({ label: o[2], ex: o }))]) };
  }

  function buildFor(w) {
    if (!Dict.ready()) return null;
    const known = knownWords();
    const ex = sentencePool(w).filter(e => e[2] && fitsYou(e[0], w.hanzi, known));
    // real sentences ("Он бегает быстро.") before dictionary phrases ("можно догнать")
    const full = e => /[。？！?!]$/.test(e[0]) || /^[А-ЯЁ]/.test(e[2]);
    for (const e of freshFirst(ex.filter(e => full(e) && !/\.\.\.|…/.test(e[0])))) {
      const toks = tokensOf(e[0]);
      if (toks.length >= 3 && toks.length <= 8 && new Set(toks).size === toks.length) return { ex: e, toks };
    }
    return null;
  }

  function toneOptions(w) {
    const t = Pinyin.tones(w.pinyin);
    const key = a => a.join('');
    const opts = new Map([[key(t), t]]);
    let guard = 0;
    while (opts.size < 4 && guard++ < 60) {
      const v = t.slice();
      const i = Math.floor(Math.random() * v.length);
      v[i] = [1, 2, 3, 4][Math.floor(Math.random() * 4)];
      if (guard > 20 && v.length > 1) v[(i + 1) % v.length] = [1, 2, 3, 4, 5][Math.floor(Math.random() * 5)];
      opts.set(key(v), v);
    }
    return shuffle([...opts.values()]);
  }

  /* ---------- session lifecycle ---------- */
  function start(opts = {}) {
    const items = opts.items || build(opts);
    if (!items.length) return false;
    if (items.limitHit) {
      const n = Store.settings().newPerDay;
      toast(`Новые слова на сегодня закончились (${n} из ${n}). Сейчас закрепим выученные`);
    }
    S = {
      mode: opts.mode || 'daily', opts, items, i: 0, started: Date.now(), answered: 0, correct: 0,
      firstTry: new Map(), climbed: new Map(), requeued: new Map(), lastSaved: Date.now(),
      endsAt: opts.mode === 'quick' ? Date.now() + 5 * 60000 : null, timer: null,
      back: opts.back || '#/',
    };
    document.body.classList.add('in-session');
    if (S.endsAt) S.timer = setInterval(tick, 500);
    render();
    return true;
  }

  function tick() {
    const el = $('.timer b');
    if (!S || !S.endsAt) return;
    const left = Math.max(0, S.endsAt - Date.now());
    if (el) el.textContent = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`;
  }

  function saveTime() {
    if (!S) return;
    const now = Date.now();
    Store.addStudyTime(Math.min(600, (now - S.lastSaved) / 1000));
    S.lastSaved = now;
  }

  function stop() {
    if (!S) return;
    saveTime();
    clearInterval(S.timer);
    S = null;
    document.body.classList.remove('in-session');
    Speech.available() && speechSynthesis.cancel();
  }
  const active = () => !!S;

  async function quit() {
    const back = S?.back || '#/';
    if (S && S.answered > 0 && S.i < S.items.length) {
      if (!(await UI.confirm('Закончить сейчас?', 'Всё, что ты уже ответила, сохранено.', 'Закончить'))) return;
    }
    stop();
    goBack(back);
  }
  function goBack(back) {
    if (location.hash === back || (back === '#/' && !location.hash)) App.route();
    else location.hash = back;
  }

  /* ---------- rendering ---------- */
  function top() {
    const n = S.items.length;
    const pct = S.endsAt ? Math.min(100, ((Date.now() - S.started) / (S.endsAt - S.started)) * 100) : (S.i / n) * 100;
    return `<div class="s-top">
      <button class="icon-btn" data-s="quit" aria-label="Закончить">${icon('close')}</button>
      <div class="s-progress"><div style="width:${pct}%"></div></div>
      ${S.endsAt ? `<span class="timer">${icon('clock')}<b>5:00</b></span>` : `<span class="s-count">${Math.min(S.i + 1, n)}/${n}</span>`}
    </div>`;
  }

  function kindLabel(kind) {
    return {
      intro: ['seed', 'Новое слово'], recap: ['bandage', 'Вспомним вместе'], 'mcq-meaning': ['eye', 'Что это значит?'],
      pairs: ['twins', 'Найди пары'], 'listen-hanzi': ['ear', 'Что прозвучало?'], 'pinyin-hanzi': ['ear', 'Как это пишется?'],
      tone: ['ear', 'Какие тоны?'], 'mcq-hanzi': ['bulb', 'Вспомни иероглиф'], recall: ['bulb', 'Вспомни сама'],
      cloze: ['bulb', 'Вставь слово'], write: ['brush', 'Напиши иероглиф'], 'pick-pair': ['twins', 'Найди отличие'],
      build: ['puzzle', 'Собери фразу'], 'build-listen': ['ear', 'Собери, что услышала'],
      sense: ['scroll', 'Пойми фразу'], 'sense-listen': ['ear', 'Пойми на слух'], 'gram-gap': ['book', 'Вставь слово'],
    }[kind] || ['star', ''];
  }

  function audioBtns(text, big = false) {
    if (!Speech.available()) return '';
    return big
      ? `<button class="icon-btn boxed listen-big" data-say="${esc(text)}" aria-label="Послушать">${icon('speaker')}</button>
         <button class="icon-btn boxed" data-say="${esc(text)}" data-slow aria-label="Медленно">${icon('snail')}</button>`
      : `<button class="icon-btn boxed" data-say="${esc(text)}" aria-label="Послушать">${icon('speaker')}</button>
         <button class="icon-btn boxed" data-say="${esc(text)}" data-slow aria-label="Медленно">${icon('snail')}</button>`;
  }

  function render() {
    if (!S) return;
    if (S.endsAt && Date.now() >= S.endsAt && S.answered > 0) return finish();
    if (S.i >= S.items.length) return finish();
    const item = S.items[S.i];
    const w = Store.word(item.id);
    const free = item.kind === 'pick-pair' || item.kind === 'pairs' || !!item.gram;
    if (!w && !free) { S.i++; return render(); }
    const kind = free ? item.kind : pickKind(w, item);
    item.kind = kind;
    const html = (R[kind] || R['mcq-meaning'])(w, item);
    // a renderer may fall back to a simpler exercise: label what is really shown
    const [ic, label] = item.gram ? [kindLabel(item.kind)[0], `Грамматика · ${kindLabel(item.kind)[1]}`] : kindLabel(item.kind);
    const head = `${top()}<div class="ex" data-kind="${item.kind}"><div class="ex-kind">${icon(ic)}${label}</div>`;
    app().innerHTML = `<div class="session">${head}${html}</div></div>`;
    tick();
    wireCommon();
    R[item.kind + ':after']?.(w, item);
  }

  function wireCommon() {
    $$('[data-say]', app()).forEach(b => b.onclick = e => { e.stopPropagation(); Speech.speak(b.dataset.say, b.hasAttribute('data-slow')); });
    $('[data-s=quit]', app())?.addEventListener('click', quit);
  }

  function optionsHTML(opts, cls = '', render = o => esc(o.label)) {
    return `<div class="options ${cls}">${opts.map((o, i) =>
      `<button class="opt ${o.han ? 'han-opt' : ''}" data-opt="${i}"><span class="key">${i + 1}</span>${render(o)}</button>`).join('')}</div>`;
  }

  function wireOptions(opts, onPick) {
    const box = $('.options', app());
    $$('.opt', box).forEach(b => b.onclick = () => {
      if (box.classList.contains('locked')) return;
      box.classList.add('locked');
      const i = +b.dataset.opt;
      const ok = opts[i].right;
      b.classList.add(ok ? 'right' : 'wrong');
      if (!ok) $$('.opt', box).forEach((x, k) => { if (opts[k].right) x.classList.add('right'); else if (x !== b) x.classList.add('dim'); });
      onPick(ok, opts[i]);
    });
  }

  /* ---------- feedback sheet ---------- */
  /** One easy example for the answer sheet (skips the one already shown in the exercise). */
  function sheetExample(w, skip) {
    if (!w || !Dict.ready()) return '';
    const known = knownWords();
    const ex = Dict.sentences(w.hanzi, zh => fitsYou(zh, w.hanzi, known)).filter(e => e[0] !== skip && e[0].length <= 24);
    return ex.length ? `<div class="sheet-ex">${examplesHTML([ex[0]], w.hanzi)}</div>` : '';
  }

  function sheet(w, ok, extra = '', opts = {}) {
    if (!S) return;
    const res = S.lastResult || {};
    if (!extra && !opts.noExample) extra = sheetExample(w);
    if (w && Grammar.has(w.hanzi)) extra += `<button class="btn sm rule-btn" data-s="rule">${icon('book')}Правило: как работает ${esc(w.hanzi)}</button>`;
    combo(ok);
    const climbed = ok && res.climbed ? `<span class="climb">${icon('stairs')}${UI.STEPS[res.to].name}</span>` : '';
    const moods = ok ? (res.climbed ? ['proud'] : S.combo >= 5 ? ['celebrate', 'love'] : ['happy', 'wow', 'proud']) : ['oops', 'confused', 'think'];
    const praise = ok ? pickOne(['Верно!', 'Умница!', 'Так держать!', '好！', 'Отлично!', 'Да-да!']) : pickOne(['Почти!', 'Не страшно', 'Запомним вместе']);
    const el = document.createElement('div');
    el.className = `sheet ${ok ? 'ok' : 'bad'}`;
    el.innerHTML = `<div class="sheet-in">
      ${Art.bubu(pickOne(moods))}
      <div class="verdict">${praise} ${climbed}${S.combo >= 3 && ok ? `<span class="combo-chip">${S.combo} подряд</span>` : ''}</div>
      ${w ? `<div class="ans"><span class="han">${UI.hanziHTML(w.hanzi, w.pinyin)}</span>${UI.readingHTML(w.pinyin)}<span class="tr">${esc(trOf(w))}</span></div>` : '<div></div>'}
      ${extra}
      <div class="sheet-actions">
        ${w ? audioBtns(w.hanzi) : ''}
        <button class="btn primary lg" data-s="next">Дальше ${icon('next')}</button>
      </div></div>`;
    app().append(el);
    $$('[data-say]', el).forEach(b => b.onclick = () => Speech.speak(b.dataset.say, b.hasAttribute('data-slow')));
    $('[data-s=rule]', el)?.addEventListener('click', () => Grammar.show(w.hanzi));
    $('[data-s=next]', el).onclick = next;
    $('[data-s=next]', el).focus({ preventScroll: true });
    if (w) autoSay(w.hanzi);
    if (ok) Art.petals(res.climbed ? 22 : 9);
  }

  /* answers in a row and soft sounds */
  let actx = null;
  function chime(ok) {
    if (!Store.settings().sounds) return;
    try {
      actx ??= new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime;
      const notes = ok ? [659.3, 880, 1318.5] : [329.6, 261.6];
      notes.forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t + i * 0.09);
        g.gain.linearRampToValueAtTime(ok ? 0.12 : 0.08, t + i * 0.09 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.45);
        o.connect(g).connect(actx.destination);
        o.start(t + i * 0.09);
        o.stop(t + i * 0.09 + 0.5);
      });
    } catch { /* no audio */ }
  }
  function combo(ok) {
    S.combo = ok ? (S.combo || 0) + 1 : 0;
    S.bestCombo = Math.max(S.bestCombo || 0, S.combo);
    chime(ok);
  }

  function next() {
    if (!S) return;
    S.i++;
    if (Date.now() - S.lastSaved > 60000) saveTime();
    render();
    window.scrollTo(0, 0);
  }

  /** Record an answer. quality 0..5. */
  function grade(w, quality, item) {
    if (!S) return {};
    const ok = quality >= 3;
    S.answered++;
    if (!S.firstTry.has(w.id)) { S.firstTry.set(w.id, ok); if (ok) S.correct++; }
    const res = Store.review(w.id, quality, { practice: item.practice, leechMode: S.mode === 'hard' });
    S.lastResult = res;
    if (res.climbed) S.climbed.set(w.id, res.to);
    if (!ok) requeue(w, item);
    return res;
  }

  function requeue(w, item) {
    if (S.mode === 'pairs') return;
    const n = S.requeued.get(w.id) || 0;
    if (n >= 2) return;
    S.requeued.set(w.id, n + 1);
    const at = Math.min(S.items.length, S.i + 3 + Math.floor(Math.random() * 3));
    S.items.splice(at, 0, { id: w.id, practice: item.practice, kind: S.mode === 'hard' ? 'mcq-meaning' : undefined });
  }

  /* ---------- exercise renderers ---------- */
  const R = {};

  // Step 0: meet the word
  R.intro = R.recap = (w, item) => {
    const bd = Dict.ready() ? Dict.breakdown(w.hanzi) : [];
    const known = knownWords();
    // only whole sentences on the card, the easiest and made of words you know first
    const ex = Dict.ready() ? Dict.sentences(w.hanzi, zh => fitsYou(zh, w.hanzi, known)).slice(0, 2) : [];
    const func = Dict.ready() && Dict.isFunctionWord(w.hanzi);
    const more = Dict.ready() ? Dict.also(w.hanzi) : '';
    const rule = Grammar.has(w.hanzi) ? `<h4>${icon('book')}Как это работает</h4>${Grammar.html(w.hanzi)}` : '';
    return `<div class="card intro-card framed">
        <div class="p-han">${UI.hanziHTML(w.hanzi, w.pinyin)}</div>
        <div class="p-pin">${UI.readingHTML(w.pinyin)}</div>
        <div class="p-tr">${esc(trOf(w))}</div>
        ${more ? `<div class="p-also"><span>также</span> ${esc(more)}</div>` : ''}
        ${func ? `<div class="func-note">${icon('scroll')}Служебное слово: его смысл виден только во фразе. Читай примеры, перевод тут лишь подсказка.</div>` : ''}
        <div class="audio-row">${audioBtns(w.hanzi)}<button class="icon-btn boxed" data-s="strokes" aria-label="Порядок черт">${icon('brush')}</button></div>
        <div class="grid-box" data-strokes hidden style="margin-top:14px;width:180px">${miGrid()}<div class="writer"></div></div>
        ${ex.length ? `<div class="intro-ex">${examplesHTML(ex, w.hanzi)}</div>` : ''}
        <div class="intro-more">
          ${func ? rule : ''}
          ${bd.some(b => b.parts.length) ? `<h4>${icon('puzzle')}Из чего состоит</h4>${breakdownHTML(bd)}` : ''}
          <h4>${icon('bulb')}Моя ассоциация</h4>
          <label class="field" style="margin:0"><textarea data-note rows="2" placeholder="Придумай историю: из каких частей иероглиф и что они делают вместе?">${esc(w.note)}</textarea></label>
          ${func ? '' : rule}
        </div>
      </div>
      <div class="intro-actions">
        ${item.kind === 'intro' ? `<button class="btn lg" data-s="known">${icon('star')}Уже знаю</button>` : ''}
        <button class="btn primary lg" data-s="got">${item.kind === 'recap' ? 'Вспомнила, дальше' : 'Запомнила'} ${icon('check')}</button>
      </div>`;
  };
  R['intro:after'] = R['recap:after'] = (w, item) => {
    setTimeout(() => autoSay(w.hanzi), 250);
    const note = $('[data-note]', app());
    note.addEventListener('change', () => Store.updateWord(w.id, { note: note.value }));
    $('[data-s=strokes]', app()).onclick = async () => {
      const box = $('[data-strokes]', app());
      box.hidden = false;
      const holder = $('.writer', box);
      holder.innerHTML = '';
      const chars = [...w.hanzi].filter(Dict.isHan);
      for (const ch of chars) {
        if (!$('[data-strokes]', app())) return;
        holder.innerHTML = '';
        try {
          const wr = await Strokes.create(holder, ch, { showCharacter: false, showOutline: true });
          await new Promise(r => wr.animateCharacter({ onComplete: r }));
          await new Promise(r => setTimeout(r, 500));
        } catch { box.hidden = true; toast('Для этого иероглифа нет данных о чертах'); return; }
      }
    };
    $('[data-s=known]', app())?.addEventListener('click', () => {
      if (note.value !== w.note) Store.updateWord(w.id, { note: note.value });
      Store.markKnown(w.id);
      toast('Отлично! Проверю это слово через неделю');
      next();
    });
    $('[data-s=got]', app()).onclick = () => {
      if (note.value !== w.note) Store.updateWord(w.id, { note: note.value });
      if (item.kind === 'intro') {
        Store.introduce(w.id);
        // check it again a few cards later
        const at = Math.min(S.items.length, S.i + 3);
        const sx = senseFor(w);
        S.items.splice(at + 1, 0, sx && (Dict.isFunctionWord(w.hanzi) || Math.random() < 0.4) ? { id: w.id, kind: 'sense', sx } : { id: w.id, kind: 'mcq-meaning' });
      } else {
        S.items.splice(Math.min(S.items.length, S.i + 2) + 1, 0, { id: w.id, kind: w.stage >= 2 ? 'mcq-hanzi' : 'mcq-meaning' });
      }
      next();
    };
  };

  // Step 1: hanzi → meaning
  R['mcq-meaning'] = (w, item) => {
    const opts = shuffle([{ label: trOf(w), right: true }, ...meaningDistractors(w).map(c => ({ label: c.tr, c }))]);
    item.opts = opts;
    return `<div class="card prompt"><div class="p-han">${esc(w.hanzi)}</div></div>${optionsHTML(opts)}`;
  };
  R['mcq-meaning:after'] = (w, item) => wireOptions(item.opts, (ok, o) => {
    if (!ok && o.c?.hanzi) Store.addConfusion(w.hanzi, o.c.hanzi);
    grade(w, ok ? 4 : 0, item);
    sheet(w, ok);
  });

  // Step 2: listen → hanzi (or read pinyin → hanzi)
  R['listen-hanzi'] = R['pinyin-hanzi'] = (w, item) => {
    const byEar = item.kind === 'listen-hanzi';
    const key = soundKey(w.pinyin);
    const opts = shuffle([{ label: w.hanzi, han: true, right: true },
      ...soundDistractors(w, byEar).map(c => ({ label: c.hanzi, han: true, c, right: byEar && !!key && soundKey(c.pinyin) === key }))]);
    item.opts = opts;
    const prompt = item.kind === 'listen-hanzi'
      ? `<div class="card prompt"><div class="audio-row" style="margin:0">${audioBtns(w.hanzi, true)}</div><div class="p-sub">Нажми, чтобы послушать ещё раз</div></div>
         <button class="btn ghost sm cant-listen" data-s="noaudio">${icon('close')}Сейчас не могу слушать</button>`
      : `<div class="card prompt"><div class="p-tr">${UI.readingHTML(w.pinyin)}</div><div class="p-sub">${esc(trOf(w))}</div></div>`;
    return prompt + optionsHTML(opts, 'two', o => `<span class="o-han">${esc(o.label)}</span>`);
  };
  R['listen-hanzi:after'] = R['pinyin-hanzi:after'] = (w, item) => {
    if (item.kind === 'listen-hanzi') setTimeout(() => Speech.speak(w.hanzi), 200);
    $('[data-s=noaudio]', app())?.addEventListener('click', () => {
      try { localStorage.setItem(NO_AUDIO, String(Date.now() + 60 * 60000)); } catch {}
      Speech.available() && speechSynthesis.cancel();
      toast('Хорошо, час без заданий на слух');
      delete item.kind;
      delete item.opts;
      render();
    });
    wireOptions(item.opts, (ok, o) => {
      if (!ok) Store.addConfusion(w.hanzi, o.label);
      grade(w, ok ? 4 : 0, item);
      sheet(w, ok);
    });
  };

  // Step 2: tones
  R.tone = (w, item) => {
    const right = Pinyin.tones(w.pinyin).join('');
    const opts = toneOptions(w).map(t => ({ tones: t, right: t.join('') === right }));
    item.opts = opts;
    const plain = Pinyin.syllables(w.pinyin).filter(s => s.tone).map(s => Pinyin.plain(s.text)).join(' ');
    return `<div class="card prompt">
        <div class="p-han">${esc(w.hanzi)}</div><div class="p-pin">${esc(plain)}</div>
        <div class="audio-row">${audioBtns(w.hanzi)}</div></div>
      ${optionsHTML(opts, 'two', o => `<span class="tone-opt" style="display:inline-flex">${o.tones.map(t => `<span class="t${t}">${Art.toneShape(t)}</span>`).join('')}</span>`)}`;
  };
  R['tone:after'] = (w, item) => wireOptions(item.opts, ok => { grade(w, ok ? 4 : 0, item); sheet(w, ok); });

  // Step 3: meaning → hanzi
  R['mcq-hanzi'] = (w, item) => {
    const opts = shuffle([{ label: w.hanzi, han: true, right: true }, ...lookDistractors(w).map(c => ({ label: c.hanzi, han: true, c }))]);
    item.opts = opts;
    return `<div class="card prompt"><div class="p-tr">${esc(trOf(w))}</div>${notHint(w)}</div>
      ${optionsHTML(opts, 'two', o => `<span class="o-han">${esc(o.label)}</span>`)}`;
  };
  R['mcq-hanzi:after'] = (w, item) => wireOptions(item.opts, (ok, o) => {
    if (!ok) Store.addConfusion(w.hanzi, o.label);
    grade(w, ok ? 4 : 0, item);
    sheet(w, ok);
  });

  // Step 3: recall with self-grading
  /** Your other words with the same meaning (和 and 與 are both «и»): named in prompts so the answer is never a guess. */
  function twins(w) {
    const t = trOf(w);
    return Store.allWords().filter(x => x.id !== w.id && x.hanzi !== w.hanzi && x.stage > 0 && clash(trOf(x), t)).map(x => x.hanzi).slice(0, 3);
  }
  const notHint = w => { const t = twins(w); return t.length ? `<div class="p-sub not-hint">не ${t.map(esc).join(', ')}</div>` : ''; };
  R.recall = w => `<div class="card prompt">
      <div class="p-tr">${esc(trOf(w))}</div>${notHint(w)}
      <div class="p-sub">Вспомни, как это пишется и читается</div>
      <div data-reveal hidden style="margin-top:16px"><div class="p-han">${UI.hanziHTML(w.hanzi, w.pinyin)}</div><div class="p-pin">${UI.readingHTML(w.pinyin)}</div></div>
    </div>
    <div data-step1><button class="btn primary lg block" data-s="show">Показать ответ</button></div>
    <div data-step2 hidden class="recall-grades">
      <button class="opt" data-q="0"><span class="key">1</span>Не помню</button>
      <button class="opt" data-q="3"><span class="key">2</span>С трудом</button>
      <button class="opt" data-q="4"><span class="key">3</span>Помню</button>
      <button class="opt" data-q="5"><span class="key">4</span>Легко</button>
    </div>`;
  R['recall:after'] = (w, item) => {
    $('[data-s=show]', app()).onclick = () => {
      $('[data-reveal]', app()).hidden = false;
      $('[data-step1]', app()).hidden = true;
      $('[data-step2]', app()).hidden = false;
      autoSay(w.hanzi);
    };
    $$('[data-q]', app()).forEach(b => b.onclick = () => {
      const q = +b.dataset.q;
      grade(w, q, item);
      if (q === 0) sheet(w, false);
      else { combo(true); if (S.lastResult?.climbed) toast(`Поднялось: ${UI.STEPS[S.lastResult.to].name}`); next(); }
    });
  };

  // Step 3: cloze
  R.cloze = (w, item) => {
    const ex = clozeFor(w);
    if (!ex) { item.kind = 'mcq-hanzi'; return R['mcq-hanzi'](w, item); }
    const [zh, , ru] = ex;
    const opts = shuffle([{ label: w.hanzi, han: true, right: true }, ...lookDistractors(w).map(c => ({ label: c.hanzi, han: true, c }))]);
    item.opts = opts;
    item.ex = ex;
    return `<div class="card prompt" style="text-align:left">
      <div class="cloze">${esc(zh).split(esc(w.hanzi)).join('<span class="blank"></span>')}</div>
      <div class="p-sub">${esc(ru)}</div></div>
      ${optionsHTML(opts, 'two', o => `<span class="o-han">${esc(o.label)}</span>`)}`;
  };
  R['cloze:after'] = (w, item) => {
    if (!item.opts) return R['mcq-hanzi:after'](w, item);
    markSent(item.ex[0]);
    wireOptions(item.opts, (ok, o) => {
      if (!ok) Store.addConfusion(w.hanzi, o.label);
      grade(w, ok ? 4 : 0, item);
      sheet(w, ok, `<div class="sheet-ex">${examplesHTML([item.ex], w.hanzi)}</div>`);
    });
  };

  /* A built sentence is right when it is the sentence, or the same words with the time word
     moved to the front or after the subject (今天我… = 我今天…): both orders are correct Chinese. */
  const TIME = new Set(['今天', '明天', '昨天', '現在', '晚上', '早上', '下午', '上午', '中午', '以前', '以後', '後來', '每天', '週末', '剛才', '最近', '等一下', '今年', '明年', '去年', '那天', '這時候']);
  function sameSentence(mine, toks) {
    const han = x => x.replace(/[^\p{Script=Han}]/gu, '');
    const a = mine.map(han), b = toks.map(han);
    if (a.join('') === b.join('')) return true;
    if (a.length !== b.length || a.slice(2).join('') !== b.slice(2).join('')) return false;
    return a[0] === b[1] && a[1] === b[0] && (TIME.has(a[0]) || TIME.has(a[1]));
  }

  // Build the sentence from word tiles (from its translation, or by ear)
  R.build = R['build-listen'] = (w, item) => {
    const b = item.b || buildFor(w);
    if (!b) { item.kind = 'mcq-hanzi'; return R['mcq-hanzi'](w, item); }
    item.b = b;
    const listen = item.kind === 'build-listen';
    const heard = new Set(listen ? b.toks.map(t => soundKey(Dict.lookupRow(t.replace(/[^\p{Script=Han}]/gu, ''))?.[2])).filter(Boolean) : []);
    const extra = (item.gram ? gItem(item)[4] : candidates(w).filter(c => c.word && c.word.stage > 0 && !heard.has(soundKey(c.pinyin))).map(c => c.hanzi))
      .filter(h => !b.toks.some(t => t.includes(h)) && [...h].length <= 2);
    const tiles = shuffle([...b.toks, ...(extra.length && b.toks.length < 7 ? [pickOne(extra)] : [])]);
    item.tiles = tiles;
    return `<div class="card prompt build-prompt">
        ${listen
          ? `<div class="audio-row" style="margin:0">${audioBtns(b.ex[0], true)}</div>
             <div class="p-sub" data-hint hidden>${esc(b.ex[2])}</div><button class="btn ghost sm" data-s="hint">${icon('eye')}Показать перевод</button>`
          : `<div class="p-tr">${esc(b.ex[2].replace(/\s*[(\[][^)\]]*[)\]]/g, ''))}</div><div class="p-sub">Собери это по-китайски</div>`}
      </div>
      <div class="build-answer" data-answer></div>
      <div class="build-tiles">${tiles.map((t, k) => `<button class="tile" data-k="${k}">${esc(t)}</button>`).join('')}</div>
      <button class="btn primary lg block" data-s="check" disabled>Проверить</button>`;
  };
  R['build:after'] = R['build-listen:after'] = (w, item) => {
    if (!item.tiles) return R['mcq-hanzi:after'](w, item);
    markSent(item.b.ex[0]);
    if (item.kind === 'build-listen') setTimeout(() => Speech.speak(item.b.ex[0]), 250);
    const ans = $('[data-answer]', app());
    const picked = [];
    const draw = () => {
      ans.innerHTML = picked.length
        ? picked.map((k, j) => `<button class="tile in" data-j="${j}">${esc(item.tiles[k])}</button>`).join('')
        : '<span class="build-placeholder">Нажимай на слова по порядку</span>';
      $$('.build-tiles .tile', app()).forEach(b => b.classList.toggle('used', picked.includes(+b.dataset.k)));
      $('[data-s=check]', app()).disabled = !picked.length;
    };
    draw();
    $$('.build-tiles .tile', app()).forEach(b => b.onclick = () => {
      const k = +b.dataset.k;
      if (picked.includes(k) || b.disabled) return;
      picked.push(k);
      draw();
    });
    ans.onclick = e => {
      const b = e.target.closest('[data-j]');
      if (!b || b.disabled) return;
      picked.splice(+b.dataset.j, 1);
      draw();
    };
    const hintBtn = $('[data-s=hint]', app());
    if (hintBtn) hintBtn.onclick = () => { $('[data-hint]', app()).hidden = false; hintBtn.hidden = true; };
    $('[data-s=check]', app()).onclick = () => {
      const han = x => x.replace(/[^\p{Script=Han}]/gu, '');
      const mine = picked.map(k => item.tiles[k]);
      // fewer words than the sentence has: not a mistake yet, a word is missing (被 in a passive, say)
      if (mine.length < item.b.toks.length) {
        toast(`Во фразе ${item.b.toks.length} ${UI.plural(item.b.toks.length, 'слово', 'слова', 'слов')}, а у тебя ${mine.length}. Чего-то не хватает`);
        return;
      }
      const ok = sameSentence(mine, item.b.toks);
      $$('.tile', app()).forEach(b => { b.disabled = true; });
      $('[data-s=check]', app()).disabled = true;
      ans.classList.add(ok ? 'right' : 'wrong');
      if (item.gram) return gramDone(item, ok);
      grade(w, ok ? 4 : 0, item);
      sheet(w, ok, `<div class="sheet-ex">${examplesHTML([item.b.ex], w.hanzi)}</div>`);
    };
  };

  // Understand a whole sentence (read it, or only hear it)
  R.sense = R['sense-listen'] = (w, item) => {
    const sx = item.sx || senseFor(w);
    if (!sx) { item.kind = 'mcq-meaning'; return R['mcq-meaning'](w, item); }
    item.sx = sx;
    item.opts = sx.opts;
    const [zh, py] = sx.ex;
    const listen = item.kind === 'sense-listen';
    const text = `<div class="sense-zh" ${listen ? 'data-text hidden' : ''}>${readHTML(zh, w ? w.hanzi : gItem(item)[3])}</div>
      <div class="p-pin sense-py" data-py hidden>${esc(py)}</div>`;
    return `<div class="card prompt sense-card">
        ${listen ? `<div class="audio-row" style="margin:0 0 8px">${audioBtns(zh, true)}</div>` : ''}
        ${text}
        <div class="sense-tools">
          ${listen ? `<button class="btn ghost sm" data-s="text">${icon('eye')}Показать текст</button>` : audioBtns(zh)}
          <button class="btn ghost sm" data-s="py">пиньинь</button>
        </div>
        <div class="p-sub">${listen ? 'Что ты услышала?' : 'Какой перевод верный?'}</div>
      </div>
      ${listen ? `<button class="btn ghost sm cant-listen" data-s="noaudio">${icon('close')}Сейчас не могу слушать</button>` : ''}
      ${optionsHTML(sx.opts, 'sense-opts')}`;
  };
  R['sense:after'] = R['sense-listen:after'] = (w, item) => {
    if (!item.sx) return R['mcq-meaning:after'](w, item);
    const zh = item.sx.ex[0];
    markSent(zh);
    if (item.kind === 'sense-listen') setTimeout(() => Speech.speak(zh), 250);
    $('[data-s=py]', app()).onclick = e => { $('[data-py]', app()).hidden = false; e.currentTarget.hidden = true; };
    const tb = $('[data-s=text]', app());
    if (tb) tb.onclick = () => { $('[data-text]', app()).hidden = false; tb.hidden = true; };
    $('[data-s=noaudio]', app())?.addEventListener('click', () => {
      try { localStorage.setItem(NO_AUDIO, String(Date.now() + 60 * 60000)); } catch {}
      Speech.available() && speechSynthesis.cancel();
      toast('Хорошо, час без заданий на слух');
      if (item.gram) { item.kind = 'gram-gap'; delete item.opts; return render(); }
      item.kind = 'sense';
      render();
    });
    wireOptions(item.opts, ok => {
      $('[data-text]', app())?.removeAttribute('hidden');
      $('[data-py]', app())?.removeAttribute('hidden');
      $$('.sense-tools [data-s]', app()).forEach(x => { x.hidden = true; });
      if (item.gram) return gramDone(item, ok);
      grade(w, ok ? 4 : 0, item);
      sheet(w, ok, `<div class="sheet-ex">${examplesHTML([item.sx.ex], w.hanzi)}</div>`);
    });
  };

  // Grammar: which word fits the gap (the translation decides)
  R['gram-gap'] = (w, item) => {
    const [zh, , ru, ans, wrong, at] = gItem(item);
    item.opts = shuffle([{ label: ans, han: true, right: true }, ...wrong.map(x => ({ label: x, han: true }))]);
    return `<div class="card prompt" style="text-align:left">
      <div class="cloze">${esc(zh.slice(0, at))}<span class="blank"></span>${esc(zh.slice(at + ans.length))}</div>
      <div class="p-sub">${esc(ru)}</div></div>
      ${optionsHTML(item.opts, '', o => `<span class="o-han">${esc(o.label)}</span>`)}`;
  };
  R['gram-gap:after'] = (w, item) => {
    markSent(gItem(item)[0]);
    wireOptions(item.opts, ok => gramDone(item, ok));
  };

  // Step 4: write it stroke by stroke
  R.write = w => {
    const chars = [...w.hanzi].filter(Dict.isHan);
    return `<div class="card prompt" style="padding:18px">
        <div class="p-tr">${esc(trOf(w))}</div><div class="p-pin">${UI.readingHTML(w.pinyin)}</div>${notHint(w)}
        <div class="write-row">${chars.map((c, i) => `<span class="slot ${i === 0 ? 'now' : ''}" data-slot="${i}"></span>`).join('')}</div>
        <div class="grid-box">${miGrid()}<div class="writer"></div></div>
      </div>
      <div class="grid2"><button class="btn" data-s="hint">${icon('eye')}Подсказка</button><button class="btn" data-s="giveup">Не помню</button></div>
      <button class="btn ghost sm cant-listen" data-s="nowrite" style="margin-top:12px">${icon('close')}Сегодня без прописи</button>`;
  };
  R['write:after'] = async (w, item) => {
    const chars = [...w.hanzi].filter(Dict.isHan);
    const holder = $('.writer', app());
    let mistakes = 0, hints = 0, idx = 0, writer = null, gaveUp = false;
    const mine = S;
    const finishWrite = () => {
      if (S !== mine) return;
      const per = (mistakes + hints * 3) / chars.length;
      const q = gaveUp ? 0 : per === 0 ? 5 : per <= 2 ? 4 : per <= 4 ? 3 : 0;
      grade(w, q, item);
      sheet(w, q >= 3);
    };
    const startChar = async () => {
      holder.innerHTML = '';
      $$('[data-slot]', app()).forEach((s, i) => { s.classList.toggle('now', i === idx); });
      try {
        writer = await Strokes.create(holder, chars[idx], { hintAfter: 3 });
      } catch {
        // no stroke data: fall back to self-graded recall
        item.kind = 'recall';
        app().querySelector('.ex').outerHTML = `<div class="ex"><div class="ex-kind">${icon('bulb')}Вспомни сама</div>${R.recall(w)}</div>`;
        wireCommon();
        return R['recall:after'](w, item);
      }
      writer.quiz({
        onMistake: () => { mistakes++; },
        onComplete: () => {
          const slot = $(`[data-slot="${idx}"]`, app());
          if (slot) { slot.textContent = chars[idx]; slot.classList.remove('now'); slot.classList.add('filled'); }
          idx++;
          if (idx < chars.length) setTimeout(startChar, 450);
          else setTimeout(finishWrite, 350);
        },
      });
    };
    $('[data-s=nowrite]', app()).onclick = () => {
      try { localStorage.setItem(NO_WRITE, String(Store.endOfToday())); } catch {}
      writer?.cancelQuiz?.();
      toast('Хорошо, сегодня без прописи. Выключить совсем можно в настройках');
      delete item.kind;
      delete item.b;
      render();
    };
    $('[data-s=hint]', app()).onclick = () => { hints++; writer?.highlightStroke?.(writer._quiz?._currentStrokeIndex ?? 0); writer?.showOutline(); };
    $('[data-s=giveup]', app()).onclick = async () => {
      if (gaveUp) return;
      gaveUp = true;
      writer?.cancelQuiz();
      $$('.grid2 .btn', app()).forEach(b => b.disabled = true);
      for (let k = idx; k < chars.length; k++) {
        holder.innerHTML = '';
        try {
          const wr = await Strokes.create(holder, chars[k], { showOutline: true });
          await new Promise(r => wr.animateCharacter({ onComplete: r }));
        } catch { /* ignore */ }
      }
      finishWrite();
    };
    startChar();
  };

  // Confusion drill: which of the two?
  R['pick-pair'] = (w, item) => {
    const { a, b, target } = item;
    const t = target === 'a' ? a : b;
    const opts = shuffle([{ label: a.hanzi, han: true, right: target === 'a' }, { label: b.hanzi, han: true, right: target === 'b' }]);
    item.opts = opts;
    return `<div class="card prompt">
        <div class="p-tr">${esc(t.tr)}</div><div class="p-pin">${UI.readingHTML(t.pinyin)}</div>
        <div class="audio-row">${audioBtns(t.hanzi)}</div></div>
      ${optionsHTML(opts, 'two', o => `<span class="o-han" style="font-size:3rem">${esc(o.label)}</span>`)}`;
  };
  R['pick-pair:after'] = (w, item) => wireOptions(item.opts, ok => {
    S.answered++;
    if (ok) S.correct++;
    const t = item.target === 'a' ? item.a : item.b;
    const o = item.target === 'a' ? item.b : item.a;
    const word = Store.allWords().find(x => x.hanzi === t.hanzi);
    S.lastResult = {};
    sheet(word || { hanzi: t.hanzi, pinyin: t.pinyin, translation: t.tr }, ok,
      `<div style="grid-column:1/-1" class="small muted">А <span class="han" style="font-size:1.3em">${esc(o.hanzi)}</span> — ${esc(o.pinyin)}, ${esc(o.tr)}</div>`);
  });

  // Matching game: 4 characters ↔ 4 meanings
  R.pairs = (w, item) => {
    const ws = item.group.map(id => Store.word(id)).filter(Boolean);
    item.ws = ws;
    const left = shuffle(ws.map(x => ({ id: x.id, label: x.hanzi, han: true })));
    const right = shuffle(ws.map(x => ({ id: x.id, label: trOf(x) })));
    return `<p class="muted" style="font-weight:700;margin:0 0 12px">Соедини иероглиф с переводом</p>
      <div class="pairs">${left.map((l, i) => `<button class="opt han-opt" data-l="${l.id}"><span class="o-han">${esc(l.label)}</span></button><button class="opt" data-r="${right[i].id}">${esc(right[i].label)}</button>`).join('')}</div>`;
  };
  R['pairs:after'] = (w, item) => {
    let sel = null;
    const missed = new Set();
    let left = item.ws.length;
    const box = $('.pairs', app());
    box.addEventListener('click', e => {
      const b = e.target.closest('.opt');
      if (!b || b.classList.contains('gone')) return;
      if (!sel || (sel.dataset.l && b.dataset.l) || (sel.dataset.r && b.dataset.r)) {
        sel?.classList.remove('sel');
        sel = b;
        b.classList.add('sel');
        if (b.dataset.l && !audioMuted()) Speech.speak(Store.word(b.dataset.l)?.hanzi);
        return;
      }
      const a = sel; sel = null;
      a.classList.remove('sel');
      const idA = a.dataset.l || a.dataset.r, idB = b.dataset.l || b.dataset.r;
      if (idA === idB) {
        [a, b].forEach(x => { x.classList.add('right'); setTimeout(() => x.classList.add('gone'), 380); });
        if (--left === 0) setTimeout(() => {
          item.ws.forEach(x => grade(x, missed.has(x.id) ? 0 : 4, { ...item, practice: true }));
          S.lastResult = {};
          sheet(null, missed.size === 0, `<div style="grid-column:1/-1;font-weight:700">${missed.size ? `Ошибок: ${missed.size}` : 'Все пары с первого раза'}</div>`);
        }, 420);
      } else {
        const hanziId = a.dataset.l || b.dataset.l;
        missed.add(hanziId);
        [a, b].forEach(x => { x.classList.add('wrong'); setTimeout(() => x.classList.remove('wrong'), 400); });
      }
    });
  };

  /* ---------- shared bits ---------- */
  /** A sentence cut into words you can tap for pinyin and meaning. */
  function readHTML(zh, mark) {
    if (!Dict.ready()) return esc(zh);
    const out = [];
    for (const t of Dict.segment(zh)) {
      if (t.word && Dict.hasHan(t.text)) out.push(`<span class="rw ${mark && t.text === mark ? 'mark' : ''}" data-rw="${esc(t.text)}">${esc(t.text)}</span>`);
      // punctuation stays on the line of the word before it
      else if (out.length && /^[，。？！：、」』,.?!:)\s]/.test(t.text)) out[out.length - 1] = `<span class="nw">${out[out.length - 1]}${esc(t.text)}</span>`;
      else out.push(esc(t.text));
    }
    return out.join('');
  }
  function wireRead(root, onWord) {
    root.querySelectorAll('[data-rw]').forEach(el => el.onclick = e => {
      e.stopPropagation();
      const h = el.dataset.rw;
      const mine = Store.allWords().find(x => x.hanzi === h);
      const r = Dict.lookupRow(h);
      const name = Dict.NAMES[h] || Dict.WORDS[h];
      const py = mine?.pinyin || name?.[0] || r?.[2] || '';
      const tr = mine ? trOf(mine) : name ? name[1] : r ? Dict.noHan(Dict.shortMeaning(r)) : '';
      root.querySelectorAll('.rw.on').forEach(x => x.classList.remove('on'));
      el.classList.add('on');
      if (onWord) onWord(h, py, tr, el);
      else toast(`${h} · ${py}${tr ? ' — ' + tr : ''}`);
      if (!audioMuted()) Speech.speak(h);
    });
  }
  function miGrid() {
    return '<svg class="mi" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 50h100M50 0v100M0 0l100 100M100 0L0 100"/></svg>';
  }
  function breakdownHTML(bd) {
    return bd.map(b => `<div class="char-block">
      ${bd.length > 1 ? `<h3><span class="han">${esc(b.ch)}</span><span>${[b.pinyin, b.meaning].filter(Boolean).map(esc).join(' · ')}</span></h3>` : ''}
      <div class="parts">${b.parts.length ? b.parts.map((p, i) => `${i ? '<span class="plus-sign">+</span>' : ''}<div class="part"><span class="pt-han">${esc(p.ch)}</span><div><b>${esc(p.meaning || '—')}</b></div></div>`).join('') : '<span class="muted small">Это простой знак: он сам по себе ключ.</span>'}</div>
    </div>`).join('');
  }
  function examplesHTML(ex, word) {
    const lv = ['', 'Н1', 'Н2', 'A1', 'A2', 'B1', 'B2', 'C', 'C+'];
    const audio = zh => Speech.available() ? `<span class="ex-audio">
        <button type="button" class="icon-btn boxed" data-say="${esc(zh)}" aria-label="Послушать пример">${icon('speaker')}</button>
        <button type="button" class="icon-btn boxed" data-say="${esc(zh)}" data-slow aria-label="Медленно">${icon('snail')}</button></span>` : '';
    return `<ul class="examples">${ex.map(([zh, py, ru, l]) => `<li>${audio(zh)}<div class="ex-zh">${esc(zh).split(esc(word)).join(`<mark>${esc(word)}</mark>`)}${l ? `<span class="lvl">${lv[l]}</span>` : ''}</div><div class="ex-py">${esc(py)}</div><div class="ex-ru">${esc(ru)}</div></li>`).join('')}</ul>`;
  }

  /* ---------- grammar drills (data/grammar.js) ----------
     Topics open with the plan: the lesson whose «Грамматика» line they train has been reached
     (for the current lesson, once its rule was read). They do not touch the word schedule. */
  const GKEY = 'bubu.gram';
  const gTopics = () => window.BUBU_GRAMMAR || [];
  const gTopic = item => gTopics().find(t => t.id === item.gram.t);
  const gItem = item => gTopic(item).items[item.gram.i];
  function gStats() { try { return JSON.parse(localStorage.getItem(GKEY) || '{}') || {}; } catch { return {}; } }
  /** Topics you have reached. */
  function gramOpen() {
    const d = Plan.planDeck();
    if (!d) return gTopics().filter(t => t.items.some(it => Store.allWords().some(w => w.hanzi === it[3] && w.stage > 0)));
    const cur = Plan.current(d);
    if (!cur) return gTopics();
    const now = /^\d+$/.test(cur.planKey || '') ? +cur.planKey : 0;
    const seen = l => !!Store.lessonsIn(d.id).find(x => x.planKey === String(l))?.grammarSeen;
    return gTopics().filter(t => t.lesson < now || (t.lesson === now && seen(t.lesson)));
  }
  /** n drills from these topics: sentences not seen for longest first, mistakes sooner, topics mixed. */
  function gramItems(topics, n) {
    if (!topics.length || !n) return [];
    const st = gStats();
    const audio = Store.settings().listening && Speech.available() && !audioMuted();
    const known = knownWords();
    const all = topics.flatMap(t => t.items.map((it, i) => {
      const s = st[it[0]] || {};
      return { t, i, it, score: (s.last || 0) - (s.bad || 0) * 2 * Store.DAY + Math.random() * 6 * 3600e3 };
    })).sort((a, b) => a.score - b.score);
    const out = [];
    const perTopic = new Map();
    const cap = Math.max(2, Math.ceil(n / topics.length) + 1);
    for (const x of all) {
      if (out.length >= n) break;
      if ((perTopic.get(x.t.id) || 0) >= cap) continue;
      perTopic.set(x.t.id, (perTopic.get(x.t.id) || 0) + 1);
      const [zh, , , ans] = x.it;
      // building or hearing a sentence needs all its words; filling the gap only the grammar
      // one new word is fine for building (the translation is there), hearing needs all of them
      const unknown = unknownIn(zh, ans, known).length;
      const fits = !unknown;
      const toks = unknown <= 1 ? tokensOf(zh) : [];
      const canBuild = toks.length >= 3 && toks.length <= 8 && new Set(toks).size === toks.length;
      const others = x.t.items.filter(o => o[2] !== x.it[2]);
      const r = Math.random();
      const item = { gram: { t: x.t.id, i: x.i }, practice: true };
      if (canBuild && r < 0.3) Object.assign(item, { kind: audio && fits && r < 0.1 ? 'build-listen' : 'build', b: { ex: [zh, x.it[1], x.it[2]], toks } });
      else if (fits && audio && others.length >= 2 && r < 0.45) {
        const wrong = shuffle(others.slice()).slice(0, 3);
        item.kind = 'sense-listen';
        item.sx = { ex: [zh, x.it[1], x.it[2]], opts: shuffle([{ label: x.it[2], right: true }, ...wrong.map(o => ({ label: o[2] }))]) };
      } else item.kind = 'gram-gap';
      out.push(item);
    }
    return shuffle(out);
  }
  /** Drills mixed into a list of items, not in the first three. */
  function mixIn(items, drills) {
    drills.forEach(d => items.splice(Math.min(items.length, 3 + Math.floor(Math.random() * Math.max(1, items.length - 2))), 0, d));
    return items;
  }
  function gramDone(item, ok) {
    if (!S) return;
    const [zh, py, ru, ans, , ] = gItem(item);
    S.answered++;
    const key = 'g:' + zh;
    if (!S.firstTry.has(key)) { S.firstTry.set(key, ok); if (ok) S.correct++; }
    const st = gStats();
    const s = st[zh] || (st[zh] = { n: 0, bad: 0 });
    s.n++; s.last = Date.now();
    s.bad = ok ? Math.max(0, (s.bad || 0) - 1) : (s.bad || 0) + 1;
    try { localStorage.setItem(GKEY, JSON.stringify(st)); } catch { /* private mode */ }
    if (!ok && !item.again) S.items.splice(Math.min(S.items.length, S.i + 3 + Math.floor(Math.random() * 2)), 0, { gram: item.gram, kind: 'gram-gap', again: true, practice: true });
    S.lastResult = {};
    const t = gTopic(item);
    const note = Grammar.NOTES.findIndex(n => n[3][0] === t.note || n[0].startsWith(t.note));
    sheet(null, ok, `<div class="sheet-ex">${examplesHTML([[zh, py, ru, 0]], ans)}</div>
      ${note >= 0 ? `<button class="btn sm rule-btn" data-s="grule">${icon('book')}Правило: ${esc(t.title)}</button>` : ''}`);
    $('.sheet [data-s=grule]', app())?.addEventListener('click', () => Grammar.show(Grammar.NOTES[note][3][0], note));
  }
  /** A session of drills only: the grammar of one lesson, or everything you have reached. */
  function startGrammar({ lesson, back = '#/' } = {}) {
    // a lesson's own topic, mixed with others you have reached: otherwise the answer would always be the same word
    const own = lesson ? gTopics().filter(t => t.lesson === lesson) : gramOpen();
    const others = lesson ? gramOpen().filter(t => t.lesson !== lesson) : [];
    const items = shuffle([...gramItems(own, others.length ? 6 : 8), ...gramItems(others, others.length ? 3 : 0)]);
    return start({ mode: 'grammar', items, back, gLesson: lesson });
  }

  /* ---------- the end ---------- */
  function finish() {
    const s = S;
    const total = s.firstTry.size || s.answered;
    const acc = total ? Math.round((s.correct / total) * 100) : 100;
    const mins = Math.max(1, Math.round((Date.now() - s.started) / 60000));
    const climbed = [...s.climbed.entries()].map(([id, to]) => [Store.word(id), to]).filter(x => x[0]);
    const back = s.back;
    const mode = s.mode;
    const opts = s.opts;
    if (opts.reviewLessonId) Store.updateLesson(opts.reviewLessonId, { done: Date.now() });
    stop();
    const ch = acc >= 90 ? '棒' : acc >= 70 ? '好' : '加';
    app().innerHTML = `<div class="session"><div class="done">
      <div class="seal-wrap">${Art.lotus('l', 'lotus-4')}${Art.lotus('r', 'lotus-5')}${Art.bubu(acc >= 90 ? 'celebrate' : acc >= 70 ? 'proud' : 'love', 'done-bubu')}${Art.seal(ch)}</div>
      <h1>${acc >= 90 ? 'Блестяще!' : acc >= 70 ? 'Хорошая работа!' : 'Ты молодец, что занималась!'}</h1>
      <p class="muted" style="font-weight:700">${mode === 'quick' ? 'Пять минут прошли' : 'Сессия закончена'} · серия ${UI.days(Store.streak())}${s.bestCombo >= 3 ? ` · ${s.bestCombo} верных подряд` : ''}</p>
      <div class="stat-row">
        <div class="stat"><b>${total}</b><span>${UI.plural(total, 'задание', 'задания', 'заданий')}</span></div>
        <div class="stat"><b>${acc}%</b><span>верно сразу</span></div>
        <div class="stat"><b>${mins}</b><span>${UI.plural(mins, 'минута', 'минуты', 'минут')}</span></div>
      </div>
      ${climbed.length ? `<h2 style="margin-bottom:10px">Поднялись по лестнице</h2><div class="climbed">${climbed.map(([w, to]) => `<span class="chip s${to}"><span class="han">${esc(w.hanzi)}</span>${icon(UI.STEPS[to].icon)}</span>`).join('')}</div>` : ''}
      <div class="empty-actions" style="flex-direction:column;align-items:stretch;max-width:340px;margin:0 auto">
        <button class="btn primary lg" data-done>Готово</button>
        ${mode !== 'confusion' && mode !== 'story' ? `<button class="btn" data-again>${icon('flip')}Ещё немного</button>` : ''}
      </div>
    </div></div>`;
    Art.petals(acc >= 70 ? 40 : 18);
    $('[data-done]', app()).onclick = () => goBack(back);
    $('[data-again]', app())?.addEventListener('click', () => {
      if (mode === 'grammar') { if (!startGrammar({ lesson: opts.gLesson, back })) goBack(back); return; }
      if (!start({ ...opts, items: undefined, extraNew: undefined, practice: true })) {
        if (!start({ ...opts, mode: 'quick' })) { toast('На сегодня всё повторено'); goBack(back); }
      }
    });
  }

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', e => {
    if (!S || document.querySelector('dialog[open]')) return;
    if (e.target.matches('input, textarea, select')) return;
    const sheetEl = $('.sheet', app());
    if (e.key === 'Escape') { quit(); return; }
    if (sheetEl && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); next(); return; }
    if (/^[1-4]$/.test(e.key)) {
      const b = $(`.opt[data-opt="${+e.key - 1}"]`, app()) || $$('.recall-grades:not([hidden]) .opt', app())[+e.key - 1];
      b?.click();
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && !e.target.matches('button')) {
      const b = $('[data-s=show]:not([hidden])', app()) || $('[data-s=got]', app());
      if (b && b.offsetParent) { e.preventDefault(); b.click(); }
    }
  });

  /** "Phrases": build sentences with words you already know. */
  function startPhrases() {
    const audio = Store.settings().listening && Speech.available() && !audioMuted();
    const items = [];
    for (const w of shuffle(Store.allWords().filter(x => x.stage > 0 && !x.suspended))) {
      const b = buildFor(w);
      if (!b) continue;
      items.push({ id: w.id, b, practice: true, kind: audio && items.length % 3 === 2 ? 'build-listen' : 'build' });
      if (items.length >= 10) break;
    }
    return start({ mode: 'phrases', items, back: '#/' });
  }

  /** Matching game over a lesson: rounds of 4 words. */
  function startPairs(lessonId) {
    const l = Store.lesson(lessonId);
    const src = l?.review ? Plan.reviewTargets(lessonId).flatMap(t => Store.wordsIn(t.id)) : Store.wordsIn(lessonId);
    const ids = shuffle(src.filter(w => !w.suspended).map(w => w.id));
    const items = [];
    for (let i = 0; i + 4 <= ids.length && items.length < 5; i += 4) items.push({ kind: 'pairs', group: ids.slice(i, i + 4), id: ids[i] });
    return start({ mode: 'pairs', items, back: `#/lesson/${lessonId}` });
  }

  return { start, startPairs, startPhrases, startGrammar, gramOpen, stop, active, build, breakdownHTML, examplesHTML, miGrid, quit, clash, audioMuted, readHTML, wireRead, knownWords, fitsYou, BASIC };
})();
