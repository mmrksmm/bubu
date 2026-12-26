/* Data layer: decks, lessons, words, review log and settings in localStorage,
   with JSON export/import for backups. Also the spaced-repetition maths. */
const Store = (() => {
  const KEY = 'bubu.data.v1';
  const VERSION = 2;
  const DAY = 86400000;
  const DAY_START_HOUR = 4; // a "day" starts at 4am, so late-night study counts for the evening

  const DEFAULT_SETTINGS = {
    newPerDay: 10,
    sessionSize: 30,
    phonetic: 'pinyin',     // 'pinyin' | 'zhuyin' | 'both'
    toneColors: true,
    writing: true,          // stroke-drawing exercises on the top step
    listening: true,        // audio exercises
    autoplay: true,         // speak the word when it is revealed
    voice: '',
    rate: 0.9,
    sounds: true,           // soft chime on answers
    hanFont: 'kai',         // 'kai' handwritten · 'sans' print · 'serif' book
  };

  let state = load();
  const listeners = new Set();

  /* ---------- time ---------- */
  function dayKey(ts = Date.now()) {
    const d = new Date(ts - DAY_START_HOUR * 3600000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  /** Timestamp of the start of the next study day. */
  function endOfToday(ts = Date.now()) {
    const d = new Date(ts - DAY_START_HOUR * 3600000);
    d.setHours(0, 0, 0, 0);
    return d.getTime() + DAY + DAY_START_HOUR * 3600000;
  }
  /** Due timestamp N study days from today (start of that day). */
  function daysFromToday(n) { return endOfToday() + (n - 1) * DAY; }

  /* ---------- persistence ---------- */
  function blank() {
    return {
      version: VERSION, decks: [], lessons: [], words: [], log: {}, confusions: [],
      settings: { ...DEFAULT_SETTINGS }, meta: { created: Date.now(), lastBackup: null },
    };
  }

  function uid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  function isValid(d) {
    return d && typeof d === 'object' && Array.isArray(d.decks) && Array.isArray(d.lessons) && Array.isArray(d.words);
  }

  function upgradeWord(w) {
    w.pinyin ??= '';
    w.translation ??= '';
    w.note ??= '';
    w.created ??= Date.now();
    w.stage ??= 0;       // 0 new · 1 recognise · 2 hear · 3 recall · 4 write
    w.streak ??= 0;      // correct answers in a row on the current step
    w.due ??= 0;
    w.interval ??= 0;    // days
    w.ease ??= 2.5;
    w.reps ??= 0;
    w.lapses ??= 0;
    w.suspended ??= false;
    w.leech ??= false;
    w.seen ??= null;     // when it was introduced
    w.last ??= null;
    w.cap ??= 4;         // highest step this word needs (2 for "recognise only" words)
    w.mark ??= null;     // plan mark: active / recognize / extra
    delete w.srs;
    return w;
  }

  function upgrade(d) {
    d.version = VERSION;
    d.meta = Object.assign({ created: Date.now(), lastBackup: null }, d.meta || {});
    d.settings = Object.assign({ ...DEFAULT_SETTINGS }, d.settings || {});
    d.log ??= {};
    d.confusions ??= [];
    d.decks.forEach(dk => { dk.paused ??= false; });
    d.words.forEach(upgradeWord);
    return d;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (isValid(d)) return upgrade(d);
      }
    } catch (e) {
      console.warn('Не удалось прочитать данные', e);
    }
    return blank();
  }

  let saveTimer = null;
  function save(now = false) {
    clearTimeout(saveTimer);
    const write = () => {
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
      } catch (e) {
        alert('Не получилось сохранить данные в браузере. Скачай резервную копию в настройках, чтобы ничего не потерять.');
      }
    };
    if (now) write(); else saveTimer = setTimeout(write, 120);
    listeners.forEach(fn => fn());
  }
  window.addEventListener('pagehide', () => { if (saveTimer) { clearTimeout(saveTimer); localStorage.setItem(KEY, JSON.stringify(state)); } });

  const byId = (arr, id) => arr.find(x => x.id === id) || null;

  /* ---------- settings ---------- */
  const settings = () => state.settings;
  function setSetting(k, v) { state.settings[k] = v; save(); }

  /* ---------- decks ---------- */
  const decks = () => state.decks;
  const deck = id => byId(state.decks, id);
  function addDeck(name, extra = {}) {
    const d = { id: uid(), name: name.trim(), created: Date.now(), paused: false, ...extra };
    state.decks.push(d);
    save();
    return d;
  }
  function updateDeck(id, fields) { const d = deck(id); if (d) { Object.assign(d, fields); save(); } }
  function deleteDeck(id) {
    const lessonIds = new Set(state.lessons.filter(l => l.deckId === id).map(l => l.id));
    state.words = state.words.filter(w => !lessonIds.has(w.lessonId));
    state.lessons = state.lessons.filter(l => l.deckId !== id);
    state.decks = state.decks.filter(d => d.id !== id);
    save();
  }
  function moveDeck(id, dir) {
    const i = state.decks.findIndex(d => d.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= state.decks.length) return;
    [state.decks[i], state.decks[j]] = [state.decks[j], state.decks[i]];
    save();
  }

  /* ---------- lessons ---------- */
  const lessonsIn = deckId => state.lessons.filter(l => l.deckId === deckId);
  const lesson = id => byId(state.lessons, id);
  function addLesson(deckId, name, extra = {}) {
    const l = { id: uid(), deckId, name: name.trim(), created: Date.now(), ...extra };
    state.lessons.push(l);
    save();
    return l;
  }
  /** Put a deck's lessons in order (rank: lesson → number); other decks keep their places. */
  function sortLessons(deckId, rank) {
    const slots = [], ls = [];
    state.lessons.forEach((l, i) => { if (l.deckId === deckId) { slots.push(i); ls.push(l); } });
    const sorted = ls.map((l, i) => [l, i]).sort((x, y) => (rank(x[0]) - rank(y[0])) || (x[1] - y[1])).map(x => x[0]);
    if (sorted.every((l, i) => l === ls[i])) return false;
    slots.forEach((at, i) => { state.lessons[at] = sorted[i]; });
    save();
    return true;
  }
  function updateLesson(id, fields) { const l = lesson(id); if (l) { Object.assign(l, fields); save(); } }
  function renameLesson(id, name) { const l = lesson(id); if (l) { l.name = name.trim(); save(); } }
  function deleteLesson(id) {
    state.words = state.words.filter(w => w.lessonId !== id);
    state.lessons = state.lessons.filter(l => l.id !== id);
    save();
  }

  /* ---------- words ---------- */
  const allWords = () => state.words;
  const wordsIn = lessonId => state.words.filter(w => w.lessonId === lessonId);
  const wordsInDeck = deckId => {
    const ids = new Set(lessonsIn(deckId).map(l => l.id));
    return state.words.filter(w => ids.has(w.lessonId));
  };
  const word = id => byId(state.words, id);
  const hasHanzi = hanzi => state.words.some(w => w.hanzi === hanzi);
  function clean(fields) {
    const out = {};
    if ('hanzi' in fields) out.hanzi = String(fields.hanzi || '').trim();
    if ('pinyin' in fields) out.pinyin = Pinyin.normalize(fields.pinyin);
    if ('translation' in fields) out.translation = String(fields.translation || '').trim();
    if ('note' in fields) out.note = String(fields.note || '').trim();
    return out;
  }
  function addWord(lessonId, fields, opts = {}) {
    const w = upgradeWord({ id: uid(), lessonId, hanzi: '', ...clean(fields) });
    state.words.push(w);
    if (!opts.silent) save();
    return w;
  }
  function addWords(lessonId, list) {
    const out = list.map(f => addWord(lessonId, f, { silent: true }));
    save();
    return out;
  }
  function updateWord(id, fields) { const w = word(id); if (w) { Object.assign(w, clean(fields)); save(); } }
  function patchWord(id, fields) { const w = word(id); if (w) { Object.assign(w, fields); save(); } }
  function deleteWord(id) { state.words = state.words.filter(w => w.id !== id); save(); }
  function resetWord(id) {
    const w = word(id);
    if (!w) return;
    Object.assign(w, { stage: 0, streak: 0, due: 0, interval: 0, ease: 2.5, reps: 0, lapses: 0, leech: false, seen: null, last: null });
    save();
  }

  /* ---------- spaced repetition on top of the ladder ----------
     The ladder decides WHICH exercise a word gets (by its step);
     SM-2 decides WHEN. Each step caps the interval, so a word
     has to climb before it can rest for long. */
  const STEP_CAP = [0, 2, 5, 14, 3650];   // max interval in days per step
  const STEP_NEED = [1, 2, 2, 2, 0];      // correct answers in a row to climb from this step

  /** quality: 0 = wrong, 3 = hard, 4 = good, 5 = easy. Returns {climbed, dropped}. */
  function review(id, quality, opts = {}) {
    const w = word(id);
    if (!w) return {};
    const now = Date.now();
    const before = w.stage;
    const ok = quality >= 3;
    w.last = now;
    if (!w.seen) w.seen = now;

    if (!ok) {
      w.lapses++;
      w.reps = 0;
      w.streak = 0;
      w.interval = 0;
      w.ease = Math.max(1.3, w.ease - 0.2);
      w.stage = Math.max(1, w.stage - 1);
      w.due = now; // comes back today
      if (w.lapses >= 4 && !w.leech) w.leech = true;
    } else {
      w.ease = Math.max(1.3, w.ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
      w.reps++;
      if (!opts.practice) {
        let next = w.reps === 1 ? 1 : w.reps === 2 ? 3 : Math.round(Math.max(1, w.interval) * w.ease);
        if (quality === 3) next = Math.max(1, Math.round(next * 0.6));
        if (quality === 5) next = Math.round(next * 1.3);
        const capped = w.stage >= (w.cap ?? 4) ? 4 : Math.max(1, w.stage);
        w.interval = Math.min(next, STEP_CAP[capped] || next);
        w.due = daysFromToday(w.interval);
      }
      w.streak++;
      if (w.stage < Math.min(4, w.cap ?? 4) && w.streak >= STEP_NEED[w.stage]) {
        w.stage++;
        w.streak = 0;
      }
      if (w.leech && opts.leechMode && w.streak >= 1 && w.stage >= 2) w.leech = false;
    }
    logToday(ok, before === 0);
    save();
    return { climbed: w.stage > before, dropped: w.stage < before, from: before, to: w.stage };
  }

  /** Word introduced (intro card seen): step 0 → 1, asked again within this session. */
  function introduce(id) {
    const w = word(id);
    if (!w) return;
    if (w.stage === 0) { w.stage = 1; w.streak = 0; }
    w.seen = w.seen || Date.now();
    w.due = Date.now();
    const d = todayLog();
    d.n++;
    save();
  }

  /** "I already know this": skip the first steps, check again in a week. */
  function markKnown(id) {
    const w = word(id);
    if (!w) return;
    Object.assign(w, { stage: Math.min(w.cap ?? 4, 3), streak: 0, reps: 2, interval: 7, seen: w.seen || Date.now(), last: Date.now(), due: daysFromToday(7) });
    save();
  }

  function postpone(id, days) {
    const w = word(id);
    if (!w) return;
    if (w.stage === 0) w.stage = 1;
    w.due = daysFromToday(days);
    w.interval = Math.max(w.interval, days);
    w.suspended = false;
    save();
  }

  function isDue(w, until = endOfToday()) {
    return !w.suspended && w.stage > 0 && w.due < until;
  }

  /* ---------- daily log ---------- */
  function todayLog() {
    const k = dayKey();
    return (state.log[k] ??= { r: 0, c: 0, n: 0, s: 0 });
  }
  function logToday(ok) {
    const d = todayLog();
    d.r++;
    if (ok) d.c++;
  }
  function addStudyTime(seconds) {
    todayLog().s += Math.round(seconds);
    save();
  }
  const log = () => state.log;
  function streak() {
    let n = 0;
    const t = endOfToday() - DAY / 2;
    // today counts if done; if not done yet, the streak is still alive from yesterday
    for (let i = 0; i < 4000; i++) {
      const k = dayKey(t - i * DAY);
      if (state.log[k]?.r) n++;
      else if (i > 0) break;
    }
    return n;
  }
  const newToday = () => state.log[dayKey()]?.n || 0;

  /* ---------- confusions ---------- */
  function addConfusion(a, b) {
    if (!a || !b || a === b) return;
    const [x, y] = [a, b].sort();
    const c = state.confusions.find(p => p.a === x && p.b === y);
    if (c) { c.n++; c.t = Date.now(); } else state.confusions.push({ a: x, b: y, n: 1, t: Date.now() });
    save();
  }
  const confusions = () => state.confusions;
  function removeConfusion(a, b) {
    state.confusions = state.confusions.filter(p => !(p.a === a && p.b === b));
    save();
  }

  /* ---------- backup ---------- */
  function exportJSON() {
    state.meta.lastBackup = Date.now();
    save(true);
    return JSON.stringify(state);
  }
  const lastBackup = () => state.meta.lastBackup;

  function importJSON(text, mode) {
    let d;
    try { d = JSON.parse(text); } catch { throw new Error('Это не JSON-файл.'); }
    if (!isValid(d)) throw new Error('В файле нет колод, уроков и слов. Это точно резервная копия 步步?');
    d = upgrade(d);
    if (mode === 'replace') {
      state = d;
      save(true);
      return { decks: d.decks.length, lessons: d.lessons.length, words: d.words.length };
    }
    const added = { decks: 0, lessons: 0, words: 0 };
    for (const k of ['decks', 'lessons', 'words']) {
      const have = new Set(state[k].map(x => x.id));
      for (const item of d[k]) if (!have.has(item.id)) { state[k].push(item); added[k]++; }
    }
    for (const [k, v] of Object.entries(d.log)) {
      const cur = state.log[k];
      if (!cur) state.log[k] = v;
      else for (const f of ['r', 'c', 'n', 's']) cur[f] = Math.max(cur[f] || 0, v[f] || 0);
    }
    save(true);
    return added;
  }

  const stats = () => ({ decks: state.decks.length, lessons: state.lessons.length, words: state.words.length });
  const onChange = fn => listeners.add(fn);

  return {
    DAY, dayKey, endOfToday, daysFromToday,
    settings, setSetting,
    decks, deck, addDeck, updateDeck, deleteDeck, moveDeck,
    lessonsIn, lesson, addLesson, sortLessons, updateLesson, renameLesson, deleteLesson,
    allWords, wordsIn, wordsInDeck, word, hasHanzi, addWord, addWords, updateWord, patchWord, deleteWord, resetWord,
    review, introduce, markKnown, postpone, isDue,
    todayLog, addStudyTime, log, streak, newToday,
    addConfusion, confusions, removeConfusion,
    exportJSON, importJSON, lastBackup, stats, onChange,
  };
})();
