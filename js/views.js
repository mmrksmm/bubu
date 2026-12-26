/* Screens. Each view renders into #app and wires its own events. */
const Views = (() => {
  const { $, $$, esc, icon, toast } = UI;
  const app = () => document.getElementById('app');

  /* ---------- chrome ---------- */
  function topbar() {
    return `<header class="topbar">
      <a class="brand" href="#/">${Art.bubu('calm', 'logo')}<span><span class="han">步步</span> Bùbù</span></a>
      <a class="icon-btn" href="#/settings" aria-label="Настройки">${icon('sliders')}</a>
    </header>`;
  }
  function nav(on) {
    const due = dueCount();
    const tabs = [
      ['today', '#/', 'sun', 'Сегодня'], ['decks', '#/decks', 'cards', 'Колоды'],
      ['dict', '#/dict', 'book', 'Словарь'], ['progress', '#/progress', 'stairs', 'Прогресс'],
    ];
    // on a wide screen the same bar becomes a side menu with the logo and settings
    return `<nav class="nav">
      <a class="nav-brand" href="#/">${Art.bubu('calm', 'logo')}<span><span class="han">步步</span> Bùbù</span></a>
      ${tabs.map(([k, href, ic, label]) =>
      `<a href="${href}" class="${on === k ? 'on' : ''}">${icon(ic)}<span>${label}</span>${k === 'today' && due && on !== 'today' ? '<i class="dot"></i>' : ''}</a>`).join('')}
      <a class="nav-extra ${on === 'settings' ? 'on' : ''}" href="#/settings">${icon('sliders')}<span>Настройки</span></a>
      ${Art.lotus('nav-lotus', 'bouquet')}
    </nav>`;
  }
  function page(on, inner, mood = location.hash.startsWith('#/read') ? 'read' : on) {
    document.body.dataset.page = mood || 'plain';
    app().innerHTML = `${topbar()}<main class="page page-${on}">${inner}</main>${nav(on)}`;
  }

  function dueCount() {
    const until = Store.endOfToday();
    return Store.allWords().filter(w => Store.isDue(w, until)).length;
  }
  function newAvailable() {
    const blocked = Plan.blockedLessons();
    const paused = new Set(Store.decks().flatMap(d => Store.lessonsIn(d.id).filter(l => d.paused || blocked.has(l.id)).map(l => l.id)));
    const left = Math.max(0, Store.settings().newPerDay - Store.newToday());
    const n = Store.allWords().filter(w => w.stage === 0 && !w.suspended && !paused.has(w.lessonId)).length;
    return Math.min(left, n);
  }
  const leeches = () => Store.allWords().filter(w => w.leech && !w.suspended);

  /* ======================= TODAY ======================= */
  function today() {
    document.title = '步步 Bùbù';
    const total = Store.allWords().length;
    if (!total) {
      page('today', `<div class="empty">
        <div class="bubu-stage">${Art.lotus('l', 'lotus-5')}${Art.bubu('wow')}${Art.lotus('r', 'lotus-3')}</div>
        <h1>Привет! Я Бубу</h1>
        <p>Будем учить китайский шаг за шагом. Каждое слово поднимается по лестнице: сначала узнаёшь его, потом слышишь, вспоминаешь и в конце пишешь сама.</p>
        <div class="empty-actions">
          <a class="btn primary lg" href="#/tocfl">${icon('gift')}Взять слова TOCFL</a>
          <button class="btn lg" data-act="new-deck">${icon('plus')}Своя колода</button>
        </div>
      </div>`);
      return;
    }
    const due = dueCount();
    const fresh = newAvailable();
    const hard = leeches().length;
    const conf = Views.confusionPairs().length;
    const streak = Store.streak();
    const doneToday = Store.todayLog().r;
    const mood = due + fresh ? Art.season() : 'sleep';
    const msg = due + fresh
      ? `<span class="hand">${greeting()}</span>Сегодня тебя ждут <mark class="hl">${UI.words(due + fresh)}</mark>. Пойдём?`
      : doneToday
        ? '<span class="hand">Всё сделано!</span>На сегодня всё повторено. Можно отдохнуть или взять новые слова.'
        : '<span class="hand">Тихий день</span>Повторять пока нечего. Добавь слова или открой урок.';
    const week = weekHTML();
    // the lotus of the home screen is typed out of the words you have met: the more you know, the denser it grows
    const known = [...new Set(Store.allWords().filter(w => w.stage > 0).map(w => w.hanzi))];
    const ink = known.join('') || '步步生蓮';
    const lotusText = ink.repeat(Math.ceil(1400 / ink.length)).slice(0, 1400);
    page('today', `<div class="home">
      <div class="hello">
        <div class="word-lotus" aria-hidden="true">${esc(lotusText)}</div>
        <svg class="spray" viewBox="0 0 400 220" aria-hidden="true"><path d="M-10 150C40 70 90 40 120 70s-20 110 30 90 60-140 110-120 10 110 60 90 60-80 90-70"/><path d="M60 200c40-30 70-20 90 0s70 10 100-30 60-30 80-10"/></svg>
        ${Art.charm('star', 'st1')}${Art.charm('star', 'st2')}${Art.charm('heart', 'st3')}
        <span class="hello-note" aria-hidden="true">этот лотос сложен<br>из ${UI.words(known.length)}, которые ты знаешь</span>
        <button class="hello-bubu" data-poke type="button" aria-label="Бубу">${Art.bubu(mood)}</button><div class="bubble">${msg}</div></div>
      <div class="echo" aria-hidden="true"><span>${'I bloom and I bloom · 步步生蓮 · шаг за шагом · '.repeat(8)}</span><span>${'一步一步 · лотос за лотосом · 一步一步 · '.repeat(10)}</span></div>
      <section class="card today-card h-today" data-win="сегодня.lotus">
        <h2>На сегодня</h2>
        <div class="today-nums">
          <div class="num-box"><i>#01</i>${Art.plant(2)}<b>${due}</b><span>повторить</span></div>
          <div class="num-box"><i>#02</i>${Art.plant(0)}<b>${fresh}</b><span>новых слов</span></div>
          <div class="num-box"><i>#03</i>${Art.plant(streak ? Math.min(5, 1 + Math.floor(streak / 2)) : 0)}<b>${streak}</b><span>${UI.plural(streak, 'день', 'дня', 'дней')} подряд</span></div>
        </div>
        ${due + fresh
          ? `<button class="btn primary lg block" data-act="start">${icon('play')}Начать</button>`
          : `<button class="btn lg block" data-act="practice">${icon('flip')}Повторить что-нибудь</button>`}
      </section>
      <div class="h-plan">${planToday()}<div data-home-story></div></div>
      <div class="h-side">${wordOfDay()}
        <div class="section-title week-title"><h2>Неделя</h2><a class="btn ghost sm" href="#/progress">Весь прогресс ${icon('chevron')}</a></div>
        <div class="card flat week-card">${Art.charm('knot', 'week-knot')}${week}</div>
      </div>
      <section class="h-modes">
      <div class="section-title modes-title"><h2>Режимы</h2></div>
      <div class="modes">
        <a class="mode wide blush read-tile" href="#/read"><span class="m-ic">${icon('book')}</span><b>Читать истории</b><span>Истории от первых уроков до B2: читай, слушай, проверяй себя</span>${Art.bubu('read', 'tile-art')}</a>
        <button class="mode wide mint gram-tile" data-act="grammar-drill" hidden><span class="m-ic">${icon('scroll')}</span><b>Грамматика</b><span>Упражнения на правила тех уроков, что ты уже прошла</span>${Art.bubu('study', 'tile-art')}</button>
        <button class="mode wide sky" data-act="phrases"><span class="m-ic">${icon('puzzle')}</span><b>Собери фразу</b><span>Составляй предложения из слов, которые уже знаешь</span>${Art.bubu('think', 'tile-art')}</button>
        <button class="mode vanilla" data-act="quick"><span class="m-ic">${icon('clock')}</span><b>Пять минут</b><span>Только лёгкие упражнения, когда нет сил</span>${Art.bubu('sleep', 'tile-art')}</button>
        <a class="mode pink" href="#/hard"><span class="m-ic">${icon('bandage')}</span><b>Трудные слова</b><span>Те, что забываются чаще всего</span>${hard ? `<span class="badge">${hard}</span>` : ''}${Art.bubu('oops', 'tile-art')}</a>
        <a class="mode mist" href="#/confusion"><span class="m-ic">${icon('twins')}</span><b>Путаница</b><span>Похожие иероглифы парами</span>${conf ? `<span class="badge">${conf}</span>` : ''}${Art.bubu('confused', 'tile-art')}</a>
        <a class="mode sage-soft" href="#/text"><span class="m-ic">${icon('scroll')}</span><b>Из текста</b><span>Вставь абзац и собери слова</span>${Art.plant(3, 'tile-art')}</a>
      </div>
      </section>
      <div class="h-backup">${backupNudge()}</div>
    </div>`);
    Dict.load().then(() => { const t = UI.$('.gram-tile'); if (t && Session.gramOpen().length) t.hidden = false; }).catch(() => {});
    Stories.homeCard().then(html => { const el = UI.$('[data-home-story]'); if (el && html) el.innerHTML = html; }).catch(() => {});
    poke(UI.$('[data-poke]'));
    UI.$$('.wotd [data-say], .today-card [data-say]').forEach(b => b.onclick = () => Speech.speak(b.dataset.say, b.hasAttribute('data-slow')));
  }
  /** Tap Bubu: a little hop and another face, then back to what Bubu was doing. */
  function poke(btn) {
    if (!btn) return;
    const img = UI.$('img', btn), home = img.src;
    const faces = ['wow', 'love', 'proud', 'celebrate', 'listen'];
    let k = 0, t;
    btn.onclick = () => {
      img.src = `images/bubu/bubu-${faces[k++ % faces.length]}.svg`;
      btn.classList.remove('hop');
      void btn.offsetWidth;
      btn.classList.add('hop');
      clearTimeout(t);
      t = setTimeout(() => { if (img.isConnected) img.src = home; }, 1800);
    };
  }

  /** One word per day from your own words, with an easy example. */
  function wordOfDay() {
    if (!Dict.ready()) return '';
    const pool = Store.allWords().filter(w => w.stage > 0 && !w.suspended && Dict.sentences(w.hanzi).length);
    if (!pool.length) return '';
    const key = Store.dayKey();
    let h = 0;
    for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const w = pool[h % pool.length];
    const known = Session.knownWords();
    const ex = Dict.sentences(w.hanzi, zh => Session.fitsYou(zh, w.hanzi, known))[0];
    const say = Speech.available() ? `<button class="icon-btn boxed" data-say="${esc(w.hanzi)}" aria-label="Послушать">${icon('speaker')}</button>` : '';
    return `<section class="card wotd" data-win="слово_дня.txt">
      <span class="hand">слово дня</span>
      <div class="wotd-main"><span class="wotd-han">${UI.hanziHTML(w.hanzi, w.pinyin)}</span>
        <span class="wotd-info"><b>${UI.readingHTML(w.pinyin)}</b><span>${esc(w.translation)}</span></span>${say}</div>
      ${Session.examplesHTML([ex], w.hanzi)}
    </section>`;
  }

  function planToday() {
    const d = Plan.planDeck();
    if (!d) return '';
    const l = Plan.current(d);
    if (!l) return '';
    const ws = Store.wordsIn(l.id);
    const met = ws.filter(w => w.stage > 0).length;
    return `<div class="plan-today-wrap"><a class="card plan-today" href="#/lesson/${l.id}">${Art.plate(l.review ? 5 : UI.growth(ws))}
      <span class="hand">${met && !l.review ? `урок идёт · ${met} из ${ws.length}` : 'сейчас по плану'}</span>
      <b>${esc(l.name)}${l.review ? ' · повторение' : ''}</b>
      <span class="muted small" style="font-weight:700">${l.grammar ? 'Грамматика: ' + esc(l.grammar) : esc(l.note || UI.words(Store.wordsIn(l.id).length))}</span>
      ${icon('chevron')}</a><button class="btn ghost sm plan-change" data-act="pick-current">${icon('pencil')}Сменить урок</button></div>`;
  }
  function greeting() {
    const h = new Date().getHours();
    return h < 5 ? '晚安, полуночница' : h < 12 ? '早安!' : h < 18 ? '午安!' : '晚上好!';
  }
  function weekHTML() {
    const names = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
    const log = Store.log();
    const todayKey = Store.dayKey();
    const base = Store.endOfToday() - Store.DAY / 2;
    let out = '';
    for (let i = 6; i >= 0; i--) {
      const t = base - i * Store.DAY;
      const k = Store.dayKey(t);
      const d = new Date(t);
      out += `<div class="day ${log[k]?.r ? 'lit' : ''} ${k === todayKey ? 'today' : ''}" title="${log[k]?.r || 0} ответов"><span class="ring"><i></i></span><span>${names[d.getDay()]}</span></div>`;
    }
    return `<div class="week">${out}</div>`;
  }
  function backupNudge() {
    const age = UI.backupAge();
    if (Store.stats().words < 20 || (age !== null && age < 10)) return '';
    return `<div class="card tint-butter" style="margin-top:22px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">
      <span style="flex:1;font-weight:700">${icon('download')} ${age === null ? 'Ты ещё ни разу не сохраняла резервную копию.' : `Последняя копия была ${UI.days(age)} назад.`} Слова живут только в этом браузере.</span>
      <button class="btn sm" data-act="backup-now">Скачать копию</button></div>`;
  }

  /* ======================= DECKS ======================= */
  function lessonRow(l, until) {
    const lw = Store.wordsIn(l.id);
    const due = lw.filter(w => Store.isDue(w, until)).length;
    const cur = Plan.current(Store.deck(l.deckId));
    const now = cur && cur.id === l.id;
    const done = l.review && Store.deck(l.deckId)?.plan && Plan.isDone(l);
    const sub = [l.review ? (done ? 'повторение пройдено' : 'повторение') : '', l.grammar ? esc(l.grammar) : ''].filter(Boolean).join(' · ');
    const full = !l.review && lw.length && UI.growth(lw) === 5;
    return `<li><a class="lesson-row ${now ? 'is-today' : ''} ${l.review ? 'is-review' : ''} ${full || done ? 'is-done' : ''}" href="#/lesson/${l.id}">
      ${l.review ? `<span class="plate plate-review">${icon(done ? 'check' : 'flip')}</span>` : Art.plate(UI.growth(lw))}${full || done ? Art.charm('star', 'won') : ''}
      <span class="l-name">${esc(l.name)}${now ? ' <span class="chip today-chip">сейчас</span>' : ''}${sub ? `<small class="l-sub">${sub}</small>` : ''}</span>
      <span class="l-meta">${due ? `<span class="badge">${due}</span>` : ''}${l.review ? '' : lw.length}</span>
      ${l.review ? '' : UI.barHTML(lw)}</a></li>`;
  }
  function decks() {
    document.title = 'Колоды · 步步';
    const list = Store.decks();
    const until = Store.endOfToday();
    const deckHTML = d => {
      const lessons = Store.lessonsIn(d.id);
      const ws = Store.wordsInDeck(d.id);
      const collapsed = lessons.length > 6 && sessionStorage.getItem('bubu.open.' + d.id) !== '1';
      let from = 0;
      if (d.plan) {
        const c = Plan.current(d);
        const ci = c ? lessons.indexOf(c) : lessons.length;
        from = Math.max(0, ci - 2);
      }
      const shown = collapsed ? lessons.slice(from, from + 6) : lessons;
      return `<section class="card deck" data-win="уроки.lst">
        <div class="deck-head">
          <h2>${esc(d.name)}</h2>
          ${d.paused ? `<span class="chip">${icon('pause')}пауза</span>` : ''}
          <span class="chip">${UI.words(ws.length)}</span>
          <button class="icon-btn" data-act="deck-menu" data-id="${d.id}" aria-label="Меню колоды">${icon('dots')}</button>
        </div>
        <ul class="lessons">${shown.map(l => lessonRow(l, until)).join('') || '<li class="muted small" style="padding:6px 0">Пока нет уроков</li>'}</ul>
        ${collapsed ? `<div class="more-row"><button class="btn ghost sm" data-act="expand" data-id="${d.id}">Показать все ${lessons.length} уроков</button></div>` : ''}
        <div class="more-row" style="justify-content:space-between;margin-top:4px">
          <button class="btn ghost sm" data-act="new-lesson" data-id="${d.id}">${icon('plus')}Урок</button>
          ${ws.length ? `<button class="btn ghost sm" data-act="study-deck" data-id="${d.id}">${icon('play')}Учить колоду</button>` : ''}
        </div>
      </section>`;
    };
    page('decks', `
      <div class="page-head"><div style="flex:1"><span class="hand">мои слова</span><h1>Колоды</h1></div>${Art.bubu('water', 'head-bubu')}
        <button class="btn primary" data-act="new-deck">${icon('plus')}Колода</button></div>
      ${Plan.planDeck() ? '' : `<button class="card tint-pink plan-card" data-act="plan-create">${Art.plate(4)}
        <span style="flex:1;text-align:left"><b>Мой план уроков</b><br><span class="muted small" style="font-weight:700">273 урока по 10 слов, с датами, грамматикой и уроками повторения</span></span>${icon('chevron')}</button>`}
      <a class="card ticket tocfl-card" href="#/tocfl">
        <span class="ticket-stub">TOCFL</span>
        <span style="flex:1"><b>Готовые колоды TOCFL</b><br><span class="muted small" style="font-weight:700">Официальный список 8000+ слов по уровням, с переводами</span></span>${icon('chevron')}
      </a>
      ${list.length ? list.map(deckHTML).join('') : `<div class="empty">${Art.bubu('think')}<p>Колод пока нет. Возьми готовую колоду TOCFL или создай свою, например «Мой учебник».</p></div>`}
    `);
  }

  /* ======================= LESSON ======================= */
  /** The lesson's grammar line: its words (tap to open) and the rule itself. */
  function grammarNote(l, ws) {
    const words = Grammar.lessonWords(l.grammar);
    const mine = new Map(Store.allWords().map(w => [w.hanzi, w]));
    const chips = words.map(h => {
      const w = mine.get(h);
      const here = ws.some(x => x.hanzi === h);
      return `<a class="chip han g-chip ${w && w.stage > 0 ? 's' + w.stage : ''}" href="#/word/${encodeURIComponent(h)}">${esc(h)}${here && w && !w.stage ? '<small>в этом уроке</small>' : ''}</a>`;
    }).join('');
    const has = Grammar.forLesson(l.grammar).length;
    return `<div class="grammar-note">
      <p><b>Грамматика:</b> ${esc(l.grammar)}</p>
      ${chips ? `<div class="g-chips">${chips}</div>` : ''}
      <div class="g-actions">
        ${has ? `<button class="btn sm ${l.grammarSeen ? '' : 'primary'}" data-act="lesson-grammar" data-id="${l.id}">${icon('book')}${l.grammarSeen ? 'Правило ещё раз' : 'Разобрать правило'}</button>` : ''}
        ${(window.BUBU_GRAMMAR || []).some(t => String(t.lesson) === l.planKey) ? `<button class="btn sm ${l.grammarSeen ? 'primary' : ''}" data-act="lesson-drill" data-id="${l.id}">${icon('puzzle')}Потренировать</button>` : ''}
      </div>
    </div>`;
  }

  function lesson(id) {
    const l = Store.lesson(id);
    const d = Store.deck(l.deckId);
    const ws = Store.wordsIn(id);
    document.title = `${l.name} · 步步`;
    const counts = [0, 0, 0, 0, 0];
    ws.forEach(w => counts[w.stage]++);
    const until = Store.endOfToday();
    const due = ws.filter(w => Store.isDue(w, until)).length;
    const fresh = ws.filter(w => w.stage === 0 && !w.suspended).length;
    const perDay = Store.settings().newPerDay;
    const left = Math.max(0, perDay - Store.newToday());
    const takeNew = Math.min(fresh, 10, left);
    const openForm = !l.review && (!ws.length || sessionStorage.getItem('bubu.addOpen') === '1');
    page('decks', `
      <a class="crumbs" href="#/decks">${icon('back')}${esc(d.name)}</a>
      <div class="page-head"><div style="flex:1">${d.plan && Plan.current(d)?.id === l.id ? '<span class="hand">сейчас по плану</span>' : ''}<h1>${esc(l.name)}</h1></div>
        <button class="icon-btn" data-act="lesson-menu" data-id="${id}" aria-label="Меню урока">${icon('dots')}</button></div>
      ${d.plan && l.planKey !== 'later' && Plan.current(d)?.id !== l.id ? `<button class="btn sm make-current" data-act="make-current" data-id="${id}">${icon('star')}Сделать этот урок текущим</button>` : ''}
      ${l.grammar || l.note ? `<div class="card flat lesson-note">${l.grammar ? grammarNote(l, ws) : ''}${l.note ? `<p class="muted">${esc(l.note)}</p>` : ''}</div>` : ''}
      ${l.review ? reviewBlock(l) : ''}
      ${l.review ? '' : `<section class="card ladder-card" data-win="лестница">`}
        ${l.review ? '' : `${Art.ladder(counts, UI.STEPS.map(s => s.name))}
        <p class="grow-line">${Art.plate(UI.growth(ws))}<span>Урок вырос на <b>${UI.growthPct(ws)}%</b>. Каждое слово поднимается на ступеньку после двух верных ответов в разные дни.</span></p>
        <div class="lesson-actions">
          <button class="btn primary lg" data-act="study-lesson" data-id="${id}" ${ws.length ? '' : 'disabled'}>${icon('play')}${due || takeNew ? `Учить · ${Math.min(due + takeNew, 99)}` : 'Повторить урок'}</button>
          <a class="btn ${ws.length ? '' : 'disabled'}" href="#/cards/${id}">${icon('cards')}Карточки</a>
          <button class="btn" data-act="lesson-pairs" data-id="${id}" ${ws.length >= 4 ? '' : 'disabled'}>${icon('twins')}Пары</button>
        </div>
        ${fresh && !left ? `<p class="limit-line">${icon('check')}<span>Новых слов сегодня: <b>${perDay} из ${perDay}</b>. Этого достаточно, чтобы они запомнились. Остальные слова урока придут завтра.</span>
          <button class="btn ghost sm" data-act="study-extra" data-id="${id}">${icon('plus')}Всё равно взять ещё 5</button></p>` : ''}
      </section>`}

      <details class="card" style="margin-top:22px" ${openForm ? 'open' : ''} ${l.review ? 'hidden' : ''} data-addbox>
        <summary style="cursor:pointer;font-weight:900;font-size:1.1rem;list-style:none;display:flex;align-items:center;gap:8px">${icon('plus')}Добавить слово</summary>
        <form id="add-form" autocomplete="off" style="margin-top:14px">
          ${UI.wordFields()}
          <div class="form-actions"><button class="btn primary">${icon('plus')}Добавить</button></div>
        </form>
        <div class="add-tools">
          <a class="btn sm" href="#/text/${id}">${icon('scroll')}Из текста</a>
          <button class="btn sm" data-act="add-list" data-id="${id}">${icon('list')}Списком</button>
          <a class="btn sm" href="#/dict">${icon('search')}Найти в словаре</a>
        </div>
      </details>

      <div class="section-title"><h2>Слова</h2><span class="muted small" style="font-weight:800">${UI.words(ws.length)}</span></div>
      <ul class="word-list">${ws.length ? ws.map(w => `<li>
        <button class="word-row ${w.suspended ? 'frozen' : ''}" data-act="edit-word" data-id="${w.id}">
          <span class="w-han">${UI.hanziHTML(w.hanzi, w.pinyin)}</span>
          <span class="w-mid"><span class="w-pin">${UI.readingHTML(w.pinyin) || '<span class="muted">—</span>'}</span><span class="w-tr">${esc(w.translation)}</span></span>
          ${w.suspended ? `<span class="chip">${icon('snow')}</span>` : `<span class="chip s${w.stage}" title="${UI.STEPS[w.stage].name}">${icon(UI.STEPS[w.stage].icon)}</span>`}
          ${w.mark ? `<i class="mark-dot mark-${w.mark}" title="${Plan.MARK_INFO[w.mark].label}"></i>` : ''}
        </button></li>`).join('') : `<li class="muted">${l.review ? 'В уроке повторения нет новых слов.' : 'Здесь появятся слова урока.'}</li>`}</ul>
      ${ws.some(w => w.mark) ? `<div class="mark-legend">${Object.entries(Plan.MARK_INFO).map(([k, v]) => `<span><i class="mark-dot mark-${k}"></i>${v.label}</span>`).join('')}<span class="muted">· для «узнавать» и «доп.» хватает ступеньки «Слышу»</span></div>` : ''}
    `);
    const box = $('[data-addbox]');
    box.addEventListener('toggle', () => sessionStorage.setItem('bubu.addOpen', box.open ? '1' : '0'));
    const form = $('#add-form');
    UI.wireWordForm(form);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const hanzi = data.hanzi.trim();
      if (!hanzi) return;
      if (ws.some(w => w.hanzi === hanzi) && !(await UI.confirm('Такое слово уже есть', `${esc(hanzi)} уже есть в этом уроке. Добавить ещё раз?`, 'Добавить'))) return;
      const w = Store.addWord(id, data);
      sessionStorage.setItem('bubu.addOpen', '1');
      lesson(id);
      $(`[data-id="${w.id}"]`)?.classList.add('fresh');
      $('#add-form [name=hanzi]').focus();
      toast(`Добавлено: ${hanzi}`);
    });
  }

  function reviewBlock(l) {
    const targets = Plan.reviewTargets(l.id);
    const n = targets.reduce((a, t) => a + Store.wordsIn(t.id).length, 0);
    return `<section class="card tint-mint" style="text-align:center">${Art.bubu('water', 'review-bubu')}
      <h2>Урок повторения</h2>
      <p class="muted" style="font-weight:700">${targets.length ? `${targets.map(t => esc(t.name)).join(', ')}: ${UI.words(n)}` : 'Предыдущих уроков пока нет'}</p>
      ${l.done ? `<p class="chip" style="margin:0 auto 6px">${icon('check')}пройдено</p>` : ''}
      ${targets.length ? `<div class="lesson-actions" style="margin-top:8px">
        <button class="btn primary lg" data-act="study-review" data-id="${l.id}">${icon('play')}Повторить</button>
        <button class="btn" data-act="pairs-review" data-id="${l.id}">${icon('twins')}Пары</button>
        <a class="btn" href="#/cards/${l.id}">${icon('cards')}Карточки</a>
      </div>` : ''}
      ${l.done ? '' : `<button class="btn ghost sm" data-act="review-skip" data-id="${l.id}" style="margin-top:10px">Отметить пройденным</button>`}</section>`;
  }

  /* ======================= CARDS (browse) ======================= */
  let cards = null;
  function cardsView(id) {
    const l = Store.lesson(id);
    const ws = l.review ? Plan.reviewTargets(id).flatMap(t => Store.wordsIn(t.id)) : Store.wordsIn(id);
    if (!ws.length) { location.hash = `#/lesson/${id}`; return; }
    if (!cards || cards.id !== id) cards = { id, order: ws.map(w => w.id), i: 0, reverse: localStorage.getItem('bubu.reverse') === '1', shuffled: false };
    cards.order = cards.order.filter(x => Store.word(x));
    drawCard('enter');
  }
  function drawCard(anim) {
    const n = cards.order.length;
    const back = `#/lesson/${cards.id}`;
    if (cards.i >= n) {
      app().innerHTML = `<div class="session"><div class="s-top"><a class="icon-btn" href="${back}" aria-label="Выйти">${icon('close')}</a><div class="s-progress"><div style="width:100%"></div></div><span class="s-count">${n}/${n}</span></div>
        <div class="done"><div class="seal-wrap">${Art.lotus('l', 'lotus-4')}${Art.lotus('r', 'lotus-5')}${Art.seal('完')}</div><h1>Все карточки просмотрены</h1><p class="muted" style="font-weight:700">${UI.words(n)}</p>
        <div class="empty-actions" style="flex-direction:column;align-items:stretch;max-width:320px;margin:20px auto 0">
          <button class="btn primary" data-c="again">${icon('flip')}Ещё раз</button>
          <button class="btn" data-c="shuffle-again">${icon('shuffle')}Вперемешку</button>
          <a class="btn" href="${back}">К уроку</a></div></div></div>`;
      $('[data-c=again]').onclick = () => { cards.i = 0; drawCard('enter'); };
      $('[data-c=shuffle-again]').onclick = () => { shuffleCards(); drawCard('enter'); };
      return;
    }
    const w = Store.word(cards.order[cards.i]);
    const tr = w.translation || '—';
    const front = cards.reverse
      ? `<span class="label">вспомни иероглиф</span><div class="f-tr big">${esc(tr)}</div>`
      : `<span class="label">что это?</span><div class="f-han">${esc(w.hanzi)}</div>`;
    const backFace = `<div class="f-han">${UI.hanziHTML(w.hanzi, w.pinyin)}</div><div class="f-pin">${UI.readingHTML(w.pinyin)}</div><div class="f-tr">${esc(tr)}</div>${w.note ? `<div class="f-note">${esc(w.note)}</div>` : ''}`;
    app().innerHTML = `<div class="session">
      <div class="s-top"><a class="icon-btn" href="${back}" aria-label="Выйти">${icon('close')}</a>
        <div class="s-progress"><div style="width:${(cards.i / n) * 100}%"></div></div><span class="s-count">${cards.i + 1}/${n}</span></div>
      <div class="scene"><div class="flashcard ${anim}" data-c="flip" tabindex="0" role="button" aria-label="Перевернуть">
        <div class="face front">${front}<span class="tap-hint">${icon('hand')}нажми, чтобы перевернуть</span></div>
        <div class="face back">${backFace}</div></div></div>
      <div class="card-controls">
        <button class="icon-btn boxed" data-c="prev" ${cards.i === 0 ? 'disabled' : ''} aria-label="Назад">${icon('back')}</button>
        <button class="btn primary" data-c="flip">${icon('flip')}Перевернуть</button>
        <button class="icon-btn boxed" data-c="next" aria-label="Дальше">${icon('next')}</button>
      </div>
      <div class="card-options">
        ${Speech.available() ? `<button class="btn sm" data-c="say">${icon('speaker')}Послушать</button>` : ''}
        <button class="btn sm ${cards.shuffled ? 'on' : ''}" data-c="shuffle">${icon('shuffle')}Вперемешку</button>
        <button class="btn sm ${cards.reverse ? 'on' : ''}" data-c="dir">${icon('flip')}${cards.reverse ? 'Перевод → иероглиф' : 'Иероглиф → перевод'}</button>
      </div></div>`;
    const flip = () => {
      const c = $('.flashcard');
      c.classList.toggle('flipped');
      if (c.classList.contains('flipped') && Store.settings().autoplay) Speech.speak(w.hanzi);
    };
    $$('[data-c=flip]').forEach(b => b.onclick = flip);
    $('[data-c=prev]').onclick = () => { if (cards.i > 0) { cards.i--; drawCard('enter-back'); } };
    $('[data-c=next]').onclick = () => { cards.i++; drawCard('enter'); };
    $('[data-c=say]')?.addEventListener('click', () => Speech.speak(w.hanzi));
    $('[data-c=shuffle]').onclick = () => { if (cards.shuffled) { const cl = Store.lesson(cards.id); cards.order = (cl.review ? Plan.reviewTargets(cards.id).flatMap(t => Store.wordsIn(t.id)) : Store.wordsIn(cards.id)).map(x => x.id); cards.shuffled = false; cards.i = 0; } else shuffleCards(); drawCard('enter'); };
    $('[data-c=dir]').onclick = () => { cards.reverse = !cards.reverse; localStorage.setItem('bubu.reverse', cards.reverse ? '1' : '0'); drawCard(''); };
    const scene = $('.scene');
    let x0 = null;
    scene.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    scene.addEventListener('touchend', e => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 60) $(dx < 0 ? '[data-c=next]' : '[data-c=prev]')?.click();
    });
  }
  function shuffleCards() {
    const a = cards.order;
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    cards.shuffled = true;
    cards.i = 0;
  }
  document.addEventListener('keydown', e => {
    if (!location.hash.startsWith('#/cards/') || document.querySelector('dialog[open]') || e.target.matches('input,textarea')) return;
    if ((e.key === ' ' || e.key === 'Enter') && !e.target.matches('button,a')) { e.preventDefault(); $('.flashcard')?.click(); }
    else if (e.key === 'ArrowRight') $('[data-c=next]')?.click();
    else if (e.key === 'ArrowLeft') $('[data-c=prev]')?.click();
  });

  /* ======================= DICTIONARY ======================= */
  let lastQuery = '';
  function dict() {
    document.title = 'Словарь · 步步';
    page('dict', `
      <div class="page-head"><div style="flex:1"><span class="hand">найди любое слово</span><h1>Словарь</h1></div>${Art.bubu('read', 'head-bubu')}</div>
      <div class="search-box">${icon('search')}<input class="input" type="search" id="q" placeholder="漢字, pinyin или по-русски" value="${esc(lastQuery)}" autocomplete="off" autocapitalize="off" spellcheck="false" lang="zh-Hant"></div>
      <div id="res"><p class="muted small" style="margin:14px 4px;font-weight:700">Загружаю словарь…</p></div>
    `);
    const q = $('#q');
    if (!lastQuery) q.focus();
    let t;
    const run = async () => {
      const v = q.value.trim();
      lastQuery = v;
      const res = $('#res');
      if (!v) {
        res.innerHTML = `<div class="empty" style="padding-top:30px">${Art.bubu('read')}<p>Ищи по иероглифам (學習), пиньиню (xuexi или xue2xi2) или по-русски (учиться).</p>
          <p class="small" style="margin-top:-8px">Русские переводы: 大БКРС · английские: CC-CEDICT</p></div>`;
        return;
      }
      const ids = Dict.search(v);
      const more = !Dict.extraLoaded ? `<div class="more-row" style="margin-top:14px"><button class="btn sm" id="more-dict">${icon('book')}Искать в большом словаре (англ.)</button></div>` : '';
      res.innerHTML = (ids.length ? resultsHTML(ids) : `<div class="empty">${Art.bubu('confused')}<p>Ничего не нашлось. Попробуй по-другому: иероглифами, пиньинем без тонов или другим русским словом.</p></div>`) + more;
      $('#more-dict')?.addEventListener('click', async e => {
        e.target.closest('button').textContent = 'Загружаю…';
        await Dict.loadExtra();
        run();
      });
    };
    q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 180); });
    Dict.load().then(run).catch(() => { $('#res').innerHTML = '<p class="muted">Не удалось загрузить словарь.</p>'; });
  }
  function resultsHTML(ids) {
    return `<ul class="results">${ids.map(i => {
      const r = Dict.row(i);
      return `<li><a class="result" href="#/word/${encodeURIComponent(r[0])}/${encodeURIComponent(r[2])}">
        <span class="r-han">${UI.hanziHTML(r[0], r[2])}</span>
        <span><span class="r-pin">${UI.readingHTML(r[2])}</span>${r[5] ? `<span class="lvl">TOCFL ${['', 'Н1', 'Н2', 'A1', 'A2', 'B1', 'B2', 'C'][r[5]]}</span>` : ''}${Store.hasHanzi(r[0]) ? `<span class="lvl" style="background:var(--mint)">моё</span>` : ''}
        <span class="r-tr">${Dict.isEnglish(r) ? '<span class="en-tag">EN</span>' : ''}${esc(Dict.meanings(r).join('; '))}</span></span></a></li>`;
    }).join('')}</ul>`;
  }

  /** Big characters on practice paper; under each one its syllable and the shape of its tone. */
  function charTiles(hanzi, pinyin) {
    const chars = [...hanzi];
    const syls = Pinyin.syllables(pinyin).filter(s => s.tone);
    if (chars.length > 4 || chars.length !== syls.length || !chars.every(Dict.isHan)) {
      return `<div class="entry-han">${UI.hanziHTML(hanzi, pinyin)}</div><div class="entry-pin">${UI.pinyinHTML(pinyin)}</div>`;
    }
    const colour = Store.settings().toneColors;
    return `<div class="char-tiles n${chars.length}">${chars.map((c, i) => `<div class="char-tile">
      <span class="ct-box">${Session.miGrid()}<span class="ct-han ${colour ? 't' + syls[i].tone : ''}">${esc(c)}</span></span>
      <span class="ct-pin t${syls[i].tone}">${esc(syls[i].text)}</span>${Art.toneShape(syls[i].tone)}</div>`).join('')}</div>`;
  }

  async function entry(hanzi, pinyin) {
    page('dict', '<p class="muted" style="font-weight:700">Загружаю…</p>');
    await Dict.load();
    let rows = Dict.all(hanzi);
    if (!rows.length) { await Dict.loadExtra(); rows = Dict.all(hanzi); }
    const mine = Store.allWords().filter(w => w.hanzi === hanzi);
    if (!rows.length && !mine.length) { page('dict', `<a class="crumbs" href="#/dict">${icon('back')}Словарь</a><div class="empty">${Art.bubu('oops')}<p>Слова ${esc(hanzi)} нет в словаре.</p></div>`); return; }
    {
      const norm = p => p.toLowerCase().replace(/[^a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/g, '');
      const best = new Map();
      for (const r of rows) {
        const k = norm(r[2]);
        const have = best.get(k);
        if (!have || (!have[3] && r[3]) || (!have[5] && r[5])) best.set(k, r);
      }
      const byText = new Map();
      for (const r of best.values()) {
        const t = (r[3] || r[4] || '').slice(0, 80);
        const have = byText.get(t);
        if (!have || (!have[5] && r[5])) byText.set(t, r);
      }
      rows = [...byText.values()];
    }
    if (pinyin) rows.sort((a, b) => (b[2] === pinyin) - (a[2] === pinyin));
    const main = rows[0] || [hanzi, '', mine[0].pinyin, mine[0].translation, '', 0];
    document.title = `${hanzi} · 步步`;
    const bd = Dict.breakdown(hanzi);
    const ex = Dict.examples(hanzi);
    const exHard = Dict.examples(hanzi, { all: true }).filter(e => !ex.includes(e));
    const zy = window.BUBU_TOCFL?.zhuyin;
    page('dict', `
      <a class="crumbs" href="#/dict">${icon('back')}Словарь</a>
      <section class="card entry-head" data-win="${esc(hanzi)}.dict">
        ${charTiles(main[0], main[2])}
        ${main[1] ? `<div class="entry-simp">упр. ${esc(main[1])}</div>` : ''}
        <div class="entry-zy">${UI.zhuyinHTML(main[2])}</div>
        ${main[5] ? `<div style="margin-top:8px"><span class="lvl" style="margin:0">TOCFL ${window.BUBU_TOCFL?.decks.find(d => d.level === main[5])?.name || ''}</span></div>` : ''}
        <div class="audio-row">
          ${Speech.available() ? `<button class="icon-btn boxed" data-say="${esc(hanzi)}" aria-label="Послушать">${icon('speaker')}</button><button class="icon-btn boxed" data-say="${esc(hanzi)}" data-slow aria-label="Медленно">${icon('snail')}</button>` : ''}
          <button class="btn primary" data-act="add-from-dict">${icon('plus')}${mine.length ? 'Ещё в урок' : 'В урок'}</button>
        </div>
        ${mine.length ? `<p class="small muted" style="margin:10px 0 0;font-weight:700">Уже есть у тебя: ${mine.map(w => `${esc(Store.lesson(w.lessonId)?.name || '')} ${UI.stageChip(w.stage)}`).join(', ')}</p>` : ''}
      </section>
      ${rows.map((r, k) => `<section class="card" style="margin-top:18px">
        ${rows.length > 1 ? `<h2 style="margin-bottom:8px">${UI.pinyinHTML(r[2])}</h2>` : ''}
        ${Dict.isEnglish(r) ? '<p class="small muted" style="font-weight:700"><span class="en-tag">EN</span>Русского перевода пока нет, показываю английский из CC-CEDICT.</p>' : ''}
        <ol class="meanings">${Dict.meanings(r).map(m => `<li>${esc(m)}</li>`).join('')}</ol></section>`).join('')}
      ${bd.length ? `<div class="section-title"><h2>${icon('puzzle')}Разбор</h2>
        <button class="btn ghost sm" data-act="show-strokes">${icon('brush')}Порядок черт</button></div>
        <section class="card"><div class="grid-box" data-strokes hidden style="width:200px;margin-bottom:16px">${Session.miGrid()}<div class="writer"></div></div>${Session.breakdownHTML(bd.length === 1 ? bd : bd)}</section>` : ''}
      ${Grammar.has(hanzi) ? `<div class="section-title"><h2>${icon('book')}Как это работает</h2></div><section class="card">${Grammar.html(hanzi)}</section>` : ''}
      ${ex.length || exHard.length ? `<div class="section-title"><h2>${icon('scroll')}Примеры</h2></div><section class="card">
        ${ex.length ? Session.examplesHTML(ex, hanzi) : '<p class="muted small" style="font-weight:700;margin:0">Простых примеров для этого слова пока нет.</p>'}
        ${exHard.length ? `<details style="margin-top:12px"><summary class="btn ghost sm" style="display:inline-flex">${icon('chevron')}Сложнее (${exHard.length})</summary><div style="margin-top:10px">${Session.examplesHTML(exHard, hanzi)}</div></details>` : ''}
      </section>` : ''}
      <p class="footer-note">Переводы: 大БКРС (bkrs.info) · CC-CEDICT · TOCFL 華語文能力測驗</p>
    `);
    $$('[data-say]').forEach(b => b.onclick = () => Speech.speak(b.dataset.say, b.hasAttribute('data-slow')));
    $('[data-act=add-from-dict]').onclick = async () => {
      const lid = await UI.chooseLesson('Добавить в урок', sessionStorage.getItem('bubu.lastLesson') || '');
      if (!lid) return;
      sessionStorage.setItem('bubu.lastLesson', lid);
      Store.addWord(lid, { hanzi: main[0], pinyin: main[2], translation: Dict.shortMeaning(main) });
      toast(`${main[0]} → ${Store.lesson(lid).name}`);
      entry(hanzi, pinyin);
    };
    $('[data-act=show-strokes]')?.addEventListener('click', () => animateStrokes(hanzi));
  }
  async function animateStrokes(hanzi) {
    const box = $('[data-strokes]');
    if (!box) return;
    box.hidden = false;
    const holder = $('.writer', box);
    for (const ch of [...hanzi].filter(Dict.isHan)) {
      holder.innerHTML = '';
      try {
        const wr = await Strokes.create(holder, ch, { showOutline: true });
        await new Promise(r => wr.animateCharacter({ onComplete: r }));
        await new Promise(r => setTimeout(r, 500));
      } catch { box.hidden = true; toast('Для этого иероглифа нет данных о чертах'); return; }
    }
  }

  /* ======================= TOCFL LIBRARY ======================= */
  const LEVEL_COLORS = ['var(--s0)', 'var(--s1)', 'var(--mint)', 'var(--sky)', 'var(--pink)', 'var(--butter)', 'var(--lilac)'];
  const LEVEL_SHORT = ['Н1', 'Н2', 'A1', 'A2', 'B1', 'B2', 'C'];
  const LEVEL_DESC = [
    'Самые первые слова: числа, семья, «я — ты»',
    'Ещё немного основы перед A1',
    'Band A, уровень 1: простое общение',
    'Band A, уровень 2: бытовые темы',
    'Band B, уровень 3: свободнее о жизни и учёбе',
    'Band B, уровень 4: новости, работа, мнения',
    'Band C: беглый и профессиональный язык',
  ];
  async function tocfl() {
    document.title = 'TOCFL · 步步';
    page('decks', '<p class="muted" style="font-weight:700">Загружаю списки…</p>');
    await Dict.load();
    const T = window.BUBU_TOCFL;
    const have = new Set(Store.decks().map(d => d.tocfl).filter(Boolean));
    page('decks', `
      <a class="crumbs" href="#/decks">${icon('back')}Колоды</a>
      <div class="page-head"><div style="flex:1"><span class="hand">華語文能力測驗</span><h1>Колоды TOCFL</h1></div>${Art.bubu('proud', 'head-bubu')}</div>
      <p class="muted" style="font-weight:600">Официальный список слов 2022 года по уровням. Внутри уровня слова идут от самых частых, по 20 в уроке. Пиньинь тайваньский, иероглифы традиционные.</p>
      ${T.decks.map((d, k) => {
        const rus = d.rows.filter(i => Dict.row(i)[3]).length;
        // the levels grow like the lotus: a seed for the very first words, an open flower for Band C
        return `<div class="card level-card" style="margin-top:16px">
          <span class="level-spec">${Art.plate([0, 1, 2, 3, 4, 5, 5][k])}<span class="level-badge">${LEVEL_SHORT[k]}</span></span>
          <div><b>${esc(d.name)}</b><p>${LEVEL_DESC[k]}</p><p>${UI.words(d.rows.length)} · по-русски ${Math.round((rus / d.rows.length) * 100)}%</p>
          ${have.has(d.level) ? `<span class="chip s1">${icon('check')}есть</span>` : `<button class="btn sm primary" data-level="${d.level}">${icon('plus')}Взять</button>`}</div>
        </div>`;
      }).join('')}
      <p class="footer-note">Источник: 國家華語測驗推動工作委員會 (SC-TOP), 華語八千詞 2022</p>
    `);
    $$('[data-level]').forEach(b => b.onclick = () => addTocflDeck(+b.dataset.level));
  }
  async function addTocflDeck(level) {
    const T = window.BUBU_TOCFL;
    const d = T.decks.find(x => x.level === level);
    const { value, data } = await UI.dialog({
      title: `TOCFL ${d.name}`,
      body: `<p>${UI.words(d.rows.length)}. Новые слова будут приходить каждый день понемногу, по порядку уроков.</p>
        <label class="field"><span>Слов в уроке</span><input name="size" type="number" min="5" max="100" value="20" class="num-input"></label>
        <label class="field"><span>Сколько уроков взять сейчас</span>
          <select name="count"><option value="all">Все (${Math.ceil(d.rows.length / 20)} по 20)</option><option value="5">Первые 5</option><option value="10">Первые 10</option><option value="20">Первые 20</option></select></label>`,
      actions: [UI.CANCEL, { value: 'ok', label: 'Создать колоду', cls: 'primary' }],
    });
    if (value !== 'ok') return;
    const size = Math.max(5, Math.min(100, parseInt(data.size, 10) || 20));
    const lessons = Math.ceil(d.rows.length / size);
    const take = data.count === 'all' ? lessons : Math.min(lessons, parseInt(data.count, 10));
    const deck = Store.addDeck(`TOCFL ${d.name}`, { tocfl: level });
    for (let k = 0; k < take; k++) {
      const l = Store.addLesson(deck.id, `Урок ${k + 1}`);
      Store.addWords(l.id, d.rows.slice(k * size, (k + 1) * size).map(i => {
        const r = Dict.row(i);
        return { hanzi: r[0], pinyin: r[2], translation: Dict.shortMeaning(r) };
      }));
    }
    toast(`Колода готова: ${take} ${UI.plural(take, 'урок', 'урока', 'уроков')}`);
    location.hash = '#/decks';
  }

  /* ======================= ADD FROM TEXT ======================= */
  let textState = { text: '', picked: new Set() };
  async function text(lessonId) {
    document.title = 'Из текста · 步步';
    page(lessonId ? 'decks' : 'today', `
      <a class="crumbs" href="${lessonId ? `#/lesson/${lessonId}` : '#/'}">${icon('back')}${lessonId ? esc(Store.lesson(lessonId)?.name) : 'Сегодня'}</a>
      <div class="page-head"><div style="flex:1"><span class="hand">собери слова</span><h1>Из текста</h1></div>${Art.bubu('study', 'head-bubu')}</div>
      <section class="card">
        <label class="field"><span>Вставь текст на китайском: абзац из учебника, сообщение, новость</span>
          <textarea id="src" rows="5" lang="zh-Hant" style="font-family:var(--han);font-size:1.2rem" placeholder="我今天在學校學了很多新的漢字。">${esc(textState.text)}</textarea></label>
        <div class="form-actions"><button class="btn primary" id="parse">${icon('scroll')}Разобрать</button></div>
      </section>
      <div id="tok-out"></div>
    `);
    const run = async () => {
      textState.text = $('#src').value;
      if (!textState.text.trim()) return;
      $('#tok-out').innerHTML = '<p class="muted" style="font-weight:700;margin:16px">Делю на слова…</p>';
      await Dict.load();
      const toks = Dict.segment(textState.text);
      const words = [...new Set(toks.filter(t => t.word).map(t => t.text))];
      const known = new Set(Store.allWords().map(w => w.hanzi));
      const draw = () => {
        const pickedRows = [...textState.picked].map(h => [h, Dict.lookupRow(h)]);
        $('#tok-out').innerHTML = `
          <div class="section-title"><h2>Нажимай на незнакомые слова</h2></div>
          <section class="card"><div class="tokens">${toks.map(t => t.word
            ? `<button class="tok word ${known.has(t.text) ? 'known' : ''} ${textState.picked.has(t.text) ? 'picked' : ''}" data-w="${esc(t.text)}">${esc(t.text)}</button>`
            : esc(t.text).replace(/\n/g, '<br>')).join('')}</div>
            <p class="small muted" style="margin:10px 0 0;font-weight:700"><span style="border-bottom:2.5px solid var(--mint)">зелёным</span> подчёркнуты слова, которые уже есть у тебя. Найдено слов: ${words.length}.</p>
            <div class="form-actions" style="margin-top:10px;justify-content:flex-start"><button class="btn sm" id="pick-new">${icon('sparkle')}Выбрать все новые</button>${textState.picked.size ? `<button class="btn sm" id="pick-none">Снять выбор</button>` : ''}</div>
          </section>
          ${pickedRows.length ? `<div class="section-title"><h2>Выбрано: ${pickedRows.length}</h2></div>
            <div class="picked-list">${pickedRows.map(([h, r]) => `<div class="picked-item"><span class="han">${UI.hanziHTML(h, r?.[2] || '')}</span>
              <span style="min-width:0"><b>${r ? UI.pinyinHTML(r[2]) : ''}</b><small>${r ? esc(Dict.shortMeaning(r)) : 'нет в словаре'}</small></span>
              <button class="icon-btn" data-un="${esc(h)}" aria-label="Убрать">${icon('close')}</button></div>`).join('')}</div>
            <button class="btn primary lg block" style="margin-top:16px" id="add-picked">${icon('plus')}Добавить ${UI.words(pickedRows.length)} в урок</button>` : ''}`;
        $$('[data-w]').forEach(b => b.onclick = () => {
          const h = b.dataset.w;
          textState.picked.has(h) ? textState.picked.delete(h) : textState.picked.add(h);
          draw();
        });
        $$('[data-un]').forEach(b => b.onclick = () => { textState.picked.delete(b.dataset.un); draw(); });
        $('#pick-new').onclick = () => { words.filter(w => !known.has(w) && !/^[的了是在和我你他她也就都不]$/.test(w)).forEach(w => textState.picked.add(w)); draw(); };
        $('#pick-none')?.addEventListener('click', () => { textState.picked.clear(); draw(); });
        $('#add-picked')?.addEventListener('click', async () => {
          const lid = lessonId || await UI.chooseLesson('Добавить в урок', sessionStorage.getItem('bubu.lastLesson') || '');
          if (!lid) return;
          sessionStorage.setItem('bubu.lastLesson', lid);
          const list = pickedRows.map(([h, r]) => ({ hanzi: r ? r[0] : h, pinyin: r ? r[2] : '', translation: r ? Dict.shortMeaning(r) : '' }));
          Store.addWords(lid, list);
          toast(`Добавлено: ${UI.words(list.length)}`);
          textState = { text: '', picked: new Set() };
          location.hash = `#/lesson/${lid}`;
        });
      };
      draw();
    };
    $('#parse').onclick = run;
    if (textState.text) run();
  }

  /* ======================= ADD AS LIST ======================= */
  async function addList(lessonId) {
    const { value, data } = await UI.dialog({
      title: 'Добавить списком',
      body: `<p>Вставь слова столбиком или через пробел. Пиньинь и перевод я подставлю из словаря. Можно и так: <span class="han">好 хороший</span>.</p>
        <label class="field"><textarea name="list" rows="7" lang="zh-Hant" style="font-family:var(--han);font-size:1.2rem" placeholder="學生&#10;老師&#10;朋友" required></textarea></label>`,
      actions: [UI.CANCEL, { value: 'ok', label: 'Добавить', cls: 'primary' }],
    });
    if (value !== 'ok') return;
    await Dict.load();
    const lines = data.list.split(/\n|[,，、;；]/).map(s => s.trim()).filter(Boolean);
    const items = [];
    for (const line of lines) {
      const m = line.match(/^([\p{Script=Han}]+)\s*(.*)$/u);
      if (!m) continue;
      const parts = m[2] ? [m[1]] : m[1].split(/\s+/);
      for (const h of line.includes(' ') && !m[2] ? line.split(/\s+/) : parts) {
        if (!Dict.hasHan(h)) continue;
        const r = Dict.lookupRow(h);
        items.push({ hanzi: r ? r[0] : h, pinyin: r ? r[2] : '', translation: m[2] && parts.length === 1 ? m[2] : r ? Dict.shortMeaning(r) : '' });
      }
    }
    if (!items.length) { toast('Не нашла иероглифов'); return; }
    Store.addWords(lessonId, items);
    toast(`Добавлено: ${UI.words(items.length)}`);
    lesson(lessonId);
  }

  /* ======================= CONFUSION ======================= */
  function wordInfo(h) {
    const w = Store.allWords().find(x => x.hanzi === h);
    const r = Dict.lookupRow(h);
    return { hanzi: h, pinyin: w?.pinyin || r?.[2] || '', tr: Dict.noHan(w?.translation || (r ? Dict.shortMeaning(r) : '')) };
  }
  /** Pairs worth training: recorded mix-ups plus classic look-alikes among your words. */
  function confusionPairs() {
    const out = new Map();
    Store.confusions().forEach(c => out.set(c.a + '|' + c.b, { a: c.a, b: c.b, n: c.n, recorded: true }));
    if (Dict.ready()) {
      const mineChars = new Set(Store.allWords().filter(w => w.stage > 0).flatMap(w => [...w.hanzi]));
      for (const g of Dict.CONFUSABLE) {
        const have = [...g].filter(c => mineChars.has(c));
        if (!have.length) continue;
        for (const x of have) for (const y of g) {
          if (x === y) continue;
          const [a, b] = [x, y].sort();
          if (!out.has(a + '|' + b)) out.set(a + '|' + b, { a, b, n: 0, both: have.includes(y) });
        }
      }
    }
    return [...out.values()].sort((p, q) => q.n - p.n || (q.both ? 1 : 0) - (p.both ? 1 : 0)).slice(0, 40);
  }
  async function confusion() {
    document.title = 'Путаница · 步步';
    page('today', '<p class="muted" style="font-weight:700">…</p>');
    await Dict.load();
    const pairs = confusionPairs();
    if (pairs.some(p => !Dict.lookupRow(p.a) || !Dict.lookupRow(p.b))) await Dict.loadExtra();
    page('today', `
      <a class="crumbs" href="#/">${icon('back')}Сегодня</a>
      <div class="page-head"><div style="flex:1"><span class="hand">найди отличие</span><h1>Путаница</h1></div>${Art.bubu('confused', 'head-bubu')}</div>
      <p class="muted" style="font-weight:600">Здесь собираются иероглифы, которые ты перепутала в упражнениях, и похожие знаки из твоих слов. Тренируй их парами: смотри на разницу, слушай и выбирай.</p>
      ${pairs.length ? `<button class="btn primary lg block" data-act="drill-all" style="margin:6px 0 20px">${icon('play')}Тренировать все пары</button>
        ${pairs.map((p, k) => {
          const a = wordInfo(p.a), b = wordInfo(p.b);
          return `<section class="card" style="margin-top:16px">
            <div class="pair">
              <div class="side"><span class="han">${UI.hanziHTML(a.hanzi, a.pinyin)}</span><b>${UI.pinyinHTML(a.pinyin)}</b><small>${esc(a.tr)}</small></div>
              <span class="vs">vs</span>
              <div class="side"><span class="han">${UI.hanziHTML(b.hanzi, b.pinyin)}</span><b>${UI.pinyinHTML(b.pinyin)}</b><small>${esc(b.tr)}</small></div>
            </div>
            <div class="form-actions" style="margin-top:12px;justify-content:space-between;align-items:center">
              <span class="small muted" style="font-weight:700">${p.n ? `перепутано ${p.n} ${UI.plural(p.n, 'раз', 'раза', 'раз')}` : 'похожие знаки'}</span>
              <span style="display:flex;gap:8px">${p.recorded ? `<button class="btn sm ghost" data-forget="${k}">Убрать</button>` : ''}<button class="btn sm" data-drill="${k}">${icon('twins')}Тренировать</button></span>
            </div></section>`;
        }).join('')}`
        : `<div class="empty">${Art.bubu('happy')}<p>Пока путаницы нет. Когда в упражнении выберешь похожий иероглиф вместо нужного, пара появится здесь.</p></div>`}
    `);
    const drill = list => {
      const items = [];
      list.forEach(p => {
        const a = wordInfo(p.a), b = wordInfo(p.b);
        items.push({ kind: 'pick-pair', a, b, target: 'a' }, { kind: 'pick-pair', a, b, target: 'b' });
      });
      for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
      Session.start({ mode: 'confusion', items: items.slice(0, 24), back: '#/confusion' });
    };
    $('[data-act=drill-all]')?.addEventListener('click', () => drill(pairs));
    $$('[data-drill]').forEach(b => b.onclick = () => drill([pairs[+b.dataset.drill], pairs[+b.dataset.drill]]));
    $$('[data-forget]').forEach(b => b.onclick = () => { const p = pairs[+b.dataset.forget]; Store.removeConfusion(p.a, p.b); confusion(); });
  }

  /* ======================= HARD WORDS ======================= */
  function hard() {
    document.title = 'Трудные слова · 步步';
    const list = leeches();
    const struggling = Store.allWords().filter(w => !w.leech && w.lapses >= 2 && !w.suspended).sort((a, b) => b.lapses - a.lapses).slice(0, 20);
    page('today', `
      <a class="crumbs" href="#/">${icon('back')}Сегодня</a>
      <div class="page-head"><div style="flex:1"><span class="hand">без паники</span><h1>Трудные слова</h1></div>${Art.bubu('oops', 'head-bubu')}</div>
      <p class="muted" style="font-weight:600">Если слово забылось четыре раза, оно попадает сюда и спускается на ступеньку ниже. Здесь мы разбираем его по частям, придумываем ассоциацию и тренируем лёгкими упражнениями, пока оно не перестанет быть трудным.</p>
      ${list.length ? `<button class="btn primary lg block" data-act="study-hard" style="margin:6px 0 20px">${icon('play')}Разобрать ${UI.words(list.length)}</button>
        <ul class="word-list">${list.map(w => wordRow(w)).join('')}</ul>`
        : `<div class="empty">${Art.bubu('happy')}<p>Трудных слов нет. Так держать!</p></div>`}
      ${struggling.length ? `<div class="section-title"><h2>На грани</h2><span class="small muted" style="font-weight:800">забывались 2–3 раза</span></div><ul class="word-list">${struggling.map(w => wordRow(w)).join('')}</ul>` : ''}
    `);
  }
  function wordRow(w) {
    return `<li><button class="word-row" data-act="edit-word" data-id="${w.id}">
      <span class="w-han">${UI.hanziHTML(w.hanzi, w.pinyin)}</span>
      <span class="w-mid"><span class="w-pin">${UI.readingHTML(w.pinyin)}</span><span class="w-tr">${esc(w.translation)}</span></span>
      <span class="chip">${icon('bandage')}${w.lapses}</span></button></li>`;
  }

  /* ======================= PROGRESS ======================= */
  function progress() {
    document.title = 'Прогресс · 步步';
    const ws = Store.allWords();
    const counts = [0, 0, 0, 0, 0];
    ws.forEach(w => counts[w.stage]++);
    const log = Store.log();
    const streak = Store.streak();
    const totalReviews = Object.values(log).reduce((a, d) => a + (d.r || 0), 0);
    const totalMin = Math.round(Object.values(log).reduce((a, d) => a + (d.s || 0), 0) / 60);
    const learned = ws.filter(w => w.stage >= 2).length;

    // heatmap: last 26 weeks, columns are weeks starting Monday
    const weeks = 26;
    const base = Store.endOfToday() - Store.DAY / 2;
    const todayD = new Date(base);
    const dow = (todayD.getDay() + 6) % 7;
    const start = base - (weeks * 7 - 1 - (6 - dow)) * Store.DAY;
    let cells = '', months = '', lastMonth = -1;
    const max = Math.max(10, ...Object.values(log).map(d => d.r || 0));
    for (let c = 0; c < weeks; c++) {
      const colDate = new Date(start + c * 7 * Store.DAY);
      if (colDate.getMonth() !== lastMonth) {
        months += `<span style="width:${18}px;overflow:visible;white-space:nowrap">${colDate.toLocaleDateString('ru-RU', { month: 'short' }).replace('.', '')}</span>`;
        lastMonth = colDate.getMonth();
      } else months += '<span style="width:18px"></span>';
      for (let r = 0; r < 7; r++) {
        const t = start + (c * 7 + r) * Store.DAY;
        const k = Store.dayKey(t);
        const n = log[k]?.r || 0;
        const lvl = n === 0 ? 0 : n < max * 0.25 ? 1 : n < max * 0.5 ? 2 : n < max * 0.8 ? 3 : 4;
        cells += `<i class="${lvl ? 'h' + lvl : ''} ${k === Store.dayKey() ? 'today' : ''} ${t > base ? 'future' : ''}" title="${new Date(t).toLocaleDateString('ru-RU')}: ${n}"></i>`;
      }
    }
    // forecast next 7 days
    const until0 = Store.endOfToday();
    const fc = [];
    for (let d = 0; d < 7; d++) {
      const from = d === 0 ? -Infinity : until0 + (d - 1) * Store.DAY;
      const to = until0 + d * Store.DAY;
      fc.push(ws.filter(w => !w.suspended && w.stage > 0 && w.due >= from && w.due < to).length);
    }
    const fmax = Math.max(1, ...fc);
    const dn = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
    const byLesson = new Map();
    for (const w of ws) (byLesson.get(w.lessonId) || byLesson.set(w.lessonId, []).get(w.lessonId)).push(w);
    const lessonsWithWords = Store.decks().flatMap(d => Store.lessonsIn(d.id)).map(l => [l, byLesson.get(l.id) || []]).filter(([, lw]) => lw.some(w => w.stage > 0));
    const stick = stickers(byLesson);

    page('progress', `
      <div class="page-head"><div style="flex:1"><span class="hand">шаг за шагом</span><h1>Прогресс</h1></div></div>
      <section class="card summary" data-win="серия">
        <div class="sum-top">
          <div class="sum-streak"><b>${streak}</b><span>${UI.plural(streak, 'день', 'дня', 'дней')} подряд</span></div>
          <div class="strand">${Art.charm('knot', 'strand-knot')}${streak
            ? `<div class="beads">${Array.from({ length: Math.min(streak, 14) }, () => '<span class="ring lit"></span>').join('')}${streak > 14 ? `<small>+${streak - 14}</small>` : ''}</div>`
            : '<p class="small muted">Позанимайся сегодня, и на нитке появится первая бусина</p>'}</div>
        </div>
        <div class="big-stats">
          <div class="stat"><b>${learned}</b><span>слов выучено</span></div>
          <div class="stat"><b>${totalReviews}</b><span>ответов</span></div>
          <div class="stat"><b>${totalMin}</b><span>минут</span></div>
        </div>
      </section>
      <section class="card" data-win="лестница · ${UI.words(ws.length)}">${Art.ladder(counts, UI.STEPS.map(s => s.name))}</section>
      <section class="card heat-card" data-win="календарь"><div class="meadow"><div class="heat-wrap"><div class="months">${months}</div><div class="heat">${cells}</div></div>
        <div class="heat-legend">меньше <i></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i> больше</div></div></section>
      <section class="card" data-win="ближайшая неделя"><div class="forecast">${fc.map((n, d) => `<div class="col ${d === 0 ? 'today' : ''}"><i style="height:${Math.max(4, (n / fmax) * 100)}%"><b>${n}</b></i><span>${d === 0 ? 'сег.' : dn[new Date(base + d * Store.DAY).getDay()]}</span></div>`).join('')}</div></section>
      <section class="card" data-win="наклейки · ${stick.filter(x => x.got).length} из ${stick.length}"><div class="stickers">${stick.map((x, k) => `<div class="sticker ${x.got ? 'got' : ''}" style="--n:${k}" title="${esc(x.how)}">${x.art}<b>${esc(x.name)}</b><small>${esc(x.how)}</small></div>`).join('')}</div></section>
      ${lessonsWithWords.length ? `<section class="card" data-win="сад уроков"><p class="small muted" style="font-weight:700;margin:0 0 10px">Растение растёт, когда слова урока поднимаются по лестнице. Для слов «узнавать» достаточно ступеньки «Слышу». Цветок распускается, когда все слова дошли до своей верхней ступеньки.</p>
          <div class="garden">${lessonsWithWords.slice(0, 60).map(([l, lw]) => `<a href="#/lesson/${l.id}">${Art.plate(UI.growth(lw))}<span>${esc(l.name)}</span><small>${UI.growthPct(lw)}%</small></a>`).join('')}</div></section>` : ''}
    `);
    $('.heat-wrap').scrollLeft = 9999;
  }

  function stickers(byLesson) {
    const ws = Store.allWords();
    if (!byLesson) { byLesson = new Map(); for (const w of ws) (byLesson.get(w.lessonId) || byLesson.set(w.lessonId, []).get(w.lessonId)).push(w); }
    const learned = ws.filter(w => w.stage >= 2).length;
    const met = ws.filter(w => w.stage > 0).length;
    const answers = Object.values(Store.log()).reduce((a, d) => a + (d.r || 0), 0);
    const best = Math.max(Store.streak(), ...Object.keys(Store.log()).length ? [Store.streak()] : [0]);
    const lessons = Store.decks().flatMap(d => Store.lessonsIn(d.id)).filter(l => !l.review);
    const flowers = lessons.filter(l => { const lw = byLesson.get(l.id) || []; return lw.length && UI.growth(lw) === 5; }).length;
    const wrote = ws.some(w => w.stage >= 4);
    const img = src => `<img src="images/${src}" alt="">`;
    return [
      { name: 'Первый шаг', how: 'познакомиться с первым словом', got: met >= 1, art: img('lotus/lotus-1.webp') },
      { name: 'Десяточка', how: '10 слов на ступеньке «Слышу» и выше', got: learned >= 10, art: img('bubu/bubu-proud.svg') },
      { name: 'Полсотни', how: '50 выученных слов', got: learned >= 50, art: img('lotus/lotus-3.webp') },
      { name: 'Сотня', how: '100 выученных слов', got: learned >= 100, art: img('lotus/lotus-4.webp') },
      { name: 'Пятьсот', how: '500 выученных слов', got: learned >= 500, art: img('charms/beads.webp') },
      { name: 'Три фонарика', how: '3 дня подряд', got: best >= 3, art: img('decor/lantern-lit.svg') },
      { name: 'Неделя', how: '7 дней подряд', got: best >= 7, art: img('seals/seal-hao.png') },
      { name: 'Месяц', how: '30 дней подряд', got: best >= 30, art: img('seals/seal-bang.png') },
      { name: 'Каллиграф', how: 'дойти до ступеньки «Пишу»', got: wrote, art: img('bubu/bubu-study.svg') },
      { name: 'Первый цветок', how: 'урок, где все слова наверху', got: flowers >= 1, art: img('lotus/lotus-5.webp') },
      { name: 'Болтушка', how: '500 ответов', got: answers >= 500, art: img('bubu/bubu-listen.svg') },
      { name: 'Марафон', how: '3000 ответов', got: answers >= 3000, art: img('seals/seal-wan.png') },
    ];
  }

  /* ======================= SETTINGS ======================= */
  function settings() {
    document.title = 'Настройки · 步步';
    const s = Store.settings();
    const voices = Speech.list();
    const theme = document.documentElement.dataset.theme || 'auto';
    const seg = (name, val, opts) => `<span class="seg">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${String(val) === String(v) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</span>`;
    const tog = (name, val) => `<input type="checkbox" class="toggle" name="${name}" ${val ? 'checked' : ''}>`;
    const age = UI.backupAge();
    page('', `
      <a class="crumbs" href="#/">${icon('back')}Сегодня</a>
      <div class="page-head"><h1>Настройки</h1>${Art.bubu('think', 'head-bubu')}</div>
      <section class="card" id="set">
        <div class="switch"><div><b>Новых слов в день</b><small>Сколько незнакомых слов приходит каждый день</small></div><input type="number" class="input num-input" name="newPerDay" min="0" max="100" value="${s.newPerDay}"></div>
        <div class="switch"><div><b>Повторений за раз</b><small>Максимум слов в одной сессии</small></div><input type="number" class="input num-input" name="sessionSize" min="5" max="200" value="${s.sessionSize}"></div>
        <div class="switch"><div><b>Чтение</b><small>Пиньинь, чжуинь (ㄅㄆㄇ) или оба</small></div>${seg('phonetic', s.phonetic, [['pinyin', 'pīn'], ['zhuyin', 'ㄅㄆ'], ['both', 'оба']])}</div>
        <div class="switch"><div><b>Цвета тонов</b><small><span class="t1">1</span> <span class="t2">2</span> <span class="t3">3</span> <span class="t4">4</span> <span class="t5">0</span> — красим пиньинь и иероглифы</small></div>${tog('toneColors', s.toneColors)}</div>
        <div class="switch"><div><b>Пропись иероглифов</b><small>На верхней ступеньке рисуешь слово по чертам. Если выключить, вместо прописи будут другие задания</small></div>${tog('writing', s.writing)}</div>
        <div class="switch"><div><b>Упражнения на слух</b><small>${Speech.available() ? 'Нужен голос для китайского в системе' : 'В этом браузере нет китайского голоса, поэтому на слух упражнений не будет'}</small></div>${tog('listening', s.listening)}</div>
        <div class="switch"><div><b>Сразу озвучивать</b><small>Произносить слово, когда показан ответ</small></div>${tog('autoplay', s.autoplay)}</div>
        <div class="switch"><div><b>Звуки ответов</b><small>Тихий звоночек на верный и неверный ответ</small></div>${tog('sounds', s.sounds)}</div>
        <div class="switch"><div><b>Шрифт иероглифов</b><small>Рукописный 楷 красивый, печатный 黑 как в учебниках и на экзамене</small></div>${seg('hanFont', s.hanFont, [['kai', '楷'], ['sans', '黑'], ['serif', '明']])}</div>
        ${voices.length ? `<div class="switch"><div><b>Голос</b><small>Лучше тайваньский (zh-TW)</small></div><select class="input" name="voice" style="max-width:190px">${voices.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === s.voice ? 'selected' : ''}>${esc(v.name)} · ${esc(v.lang)}</option>`).join('')}</select></div>
        <div class="switch"><div><b>Скорость речи</b><small>Улитка всегда говорит медленно</small></div>${seg('rate', s.rate, [[0.75, 'тише'], [0.9, 'норма'], [1.05, 'быстрее']])}</div>` : ''}
        <div class="switch"><div><b>Тема</b><small>Тетрадь днём, ночная тетрадь вечером</small></div>${seg('theme', theme, [['light', 'день'], ['auto', 'авто'], ['dark', 'ночь']])}</div>
      </section>

      <div class="section-title"><h2>${icon('download')}Резервная копия</h2></div>
      <section class="card tint-butter">
        <p style="font-weight:600">Всё хранится только в этом браузере. Если почистить его или сменить телефон, слова пропадут, поэтому иногда сохраняй копию в файл. Последняя копия: <b>${age === null ? 'ещё ни разу' : age === 0 ? 'сегодня' : UI.days(age) + ' назад'}</b>.</p>
        <div class="grid2"><button class="btn" data-act="backup-now">${icon('download')}Скачать</button><button class="btn" id="imp">${icon('upload')}Загрузить</button></div>
        <input type="file" id="imp-file" accept=".json,application/json" hidden>
      </section>

      <div class="section-title"><h2>${icon('calendar')}План уроков</h2></div>
      <section class="card">
        <p style="font-weight:600">${Plan.planDeck() ? 'Колода «Мой план» уже есть. Если план обновился, загрузи новый файл: слова и прогресс сохранятся, новые уроки добавятся, слова переедут туда, куда их поставил новый план.' : 'Можно загрузить свой план уроков в формате «=== УРОК 11 === 04.11.2026» и строками слов.'}</p>
        <div class="grid2">${Plan.planDeck() ? '' : `<button class="btn" data-act="plan-create">${icon('gift')}Встроенный план</button>`}<button class="btn" id="plan-imp">${icon('upload')}Загрузить .txt</button></div>
        <input type="file" id="plan-file" accept=".txt,text/plain" hidden>
      </section>

      <div class="section-title"><h2>${icon('info')}О приложении</h2></div>
      <section class="card credits">
        <p><b>步步 Bùbù</b> — учим китайский шаг за шагом. Нарисовано вручную, работает без интернета и без регистрации.</p>
        <ul>
          <li>Русские переводы и примеры: <b>大БКРС</b>, bkrs.info</li>
          <li>Английские переводы, традиционные и упрощённые формы: <b>CC-CEDICT</b> (CC BY-SA 4.0)</li>
          <li>Список слов TOCFL: <b>SC-TOP 華語八千詞</b> (2022)</li>
          <li>Разбор иероглифов: <b>Make Me a Hanzi</b> · черты: <b>Hanzi Writer</b> (MIT), данные Arphic PL</li>
          <li>Шрифты: <b>LXGW WenKai TC</b> (OFL), Nunito, Unbounded, Marck Script</li>
        </ul>
      </section>
      <p class="footer-note"><button class="btn ghost sm" id="wipe" style="color:var(--danger)">${icon('trash')}Удалить все данные</button></p>
    `);
    const root = $('#set');
    root.addEventListener('change', e => {
      const el = e.target;
      const k = el.name;
      if (k === 'theme') {
        if (el.value === 'auto') { delete document.documentElement.dataset.theme; localStorage.removeItem('bubu.theme'); }
        else { document.documentElement.dataset.theme = el.value; localStorage.setItem('bubu.theme', el.value); }
        return;
      }
      let v = el.type === 'checkbox' ? el.checked : el.value;
      if (k === 'newPerDay' || k === 'sessionSize') v = Math.max(+el.min, Math.min(+el.max, parseInt(v, 10) || 0));
      if (k === 'rate') v = parseFloat(v);
      Store.setSetting(k, v);
      if (k === 'voice' || k === 'rate') Speech.speak('你好，我們開始吧');
      if (k === 'hanFont') App.applyHanFont();
      toast('Сохранено');
    });
    $('#plan-imp').onclick = () => $('#plan-file').click();
    $('#plan-file').onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const r = await Plan.importFile(f);
        toast(`План: ${r.lessons} уроков, новых слов ${r.added}${r.moved ? `, перенесено ${r.moved}` : ''}${r.known ? `. Из прошлых уроков в повторение: ${r.known}` : ''}`);
        location.hash = '#/decks';
      } catch (err) { alert(err.message); }
    };
    $('#imp').onclick = () => $('#imp-file').click();
    $('#imp-file').onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      const { value } = await UI.dialog({
        title: 'Загрузить копию',
        body: '<p>Как поступить с текущими словами?</p>',
        actions: [UI.CANCEL, { value: 'merge', label: 'Добавить к ним' }, { value: 'replace', label: 'Заменить всё', cls: 'primary' }],
      });
      if (value !== 'merge' && value !== 'replace') return;
      try {
        const r = Store.importJSON(await f.text(), value);
        toast(`Загружено: ${UI.words(r.words)}`);
        location.hash = '#/';
      } catch (err) { alert(err.message); }
    };
    $('#wipe').onclick = async () => {
      if (!(await UI.confirm('Удалить всё?', 'Все колоды, слова и прогресс исчезнут. Сначала лучше скачать копию.', 'Удалить всё'))) return;
      localStorage.removeItem('bubu.data.v1');
      location.hash = '#/';
      location.reload();
    };
  }

  return { today, decks, lesson, cardsView, dict, entry, tocfl, text, addList, confusion, confusionPairs, hard, progress, settings, page };
})();
