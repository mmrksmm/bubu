/* Reading mode: stories from Novice to B2 (data/stories.js, built by tools/build_stories.js),
   a reader where every word can be tapped, and a short check after each story. */
const Stories = (() => {
  const { $, $$, esc, icon, toast } = UI;
  const han = t => t.replace(/[^\p{Script=Han}]/gu, '');
  const LEVELS = [
    ['Novice', 'Первые шаги', 'Самые первые уроки: короткие фразы и диалоги.'],
    ['A1', 'A1 · Начальный', 'Истории подлиннее о повседневной жизни.'],
    ['A2', 'A2 · Базовый', 'Тайвань вокруг: ночной рынок, тайфун, врач.'],
    ['B1', 'B1 · Средний', 'Длинные тексты: квартира, поездка, собеседование.'],
    ['B2', 'B2 · Продвинутый', 'Настоящие рассказы с чувствами и мыслями.'],
  ];

  const all = () => window.BUBU_STORIES || [];

  /* ---------- stories that follow the lesson plan ---------- */
  /** Number of the current plan lesson, or null without a plan. */
  function planNow() {
    const d = Plan.planDeck();
    const l = d && Plan.current(d);
    return l && /^\d+$/.test(l.planKey || '') ? +l.planKey : null;
  }
  /** Your words from the story's lessons (to repeat them while reading). */
  function planWords(st) {
    const d = Plan.planDeck();
    if (!d || !st.plan) return [];
    const [from, to] = st.plan;
    // the most basic and grammar words (的, 我, 就…) are everywhere: only words with their own meaning count
    return Store.lessonsIn(d.id).filter(l => +l.planKey >= from && +l.planKey <= to).flatMap(l => Store.wordsIn(l.id))
      .filter(w => !Session.BASIC.has(w.hanzi) && !Dict.isFunctionWord(w.hanzi));
  }
  /** "open": its lessons are behind you; "now": you are inside them; "later": still ahead. */
  function planState(st, now = planNow()) {
    if (!st.plan || now === null) return 'open';
    return now > st.plan[1] ? 'open' : now >= st.plan[0] ? 'now' : 'later';
  }
  /** A plan story that has just become readable and is not read yet (for the home screen). */
  function freshPlanStory() {
    const now = planNow();
    if (now === null) return null;
    const done = doneMap();
    const i = all().findIndex(st => st.plan && planState(st, now) === 'open' && done[st.title] === undefined);
    return i < 0 ? null : { st: all()[i], i };
  }
  async function ready() {
    await Dict.load().catch(() => {});
    await Dict.loadScript('data/stories.js').catch(() => {});
  }

  /* ---------- what is known ---------- */
  function tokens(st) {
    const out = [];
    for (const [zh] of st.lines) for (const t of Dict.segment(zh)) { const h = t.word ? han(t.text) : ''; if (h) out.push(h); }
    return out;
  }
  // 台灣 and 臺灣 are the same word
  const isKnown = (h, known) => known.has(h) || known.has(h.replace(/台/g, '臺')) || known.has(h.replace(/臺/g, '台')) || !!Dict.NAMES[h] || (/^[不沒]/.test(h) && known.has(h.slice(1)));
  /** Share of the story's words you already know, and the different words still new to you. */
  function knownShare(st, known = Session.knownWords()) {
    const toks = tokens(st);
    const ok = toks.filter(h => isKnown(h, known)).length;
    const fresh = [...new Set(toks.filter(h => !isKnown(h, known)))];
    return { pct: toks.length ? Math.round((ok / toks.length) * 100) : 0, fresh, chars: st.lines.reduce((a, l) => a + han(l[0]).length, 0) };
  }

  /* ---------- small per-device memory ---------- */
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const doneMap = () => get('bubu.storiesDone', {});    // title → best score in the check, in %
  const prefs = () => ({ py: false, tr: false, ...get('bubu.storyPrefs', {}) });
  const setPref = (k, v) => put('bubu.storyPrefs', { ...prefs(), [k]: v });

  /* ---------- list ---------- */
  async function list() {
    document.title = 'Читать · 步步';
    await ready();
    const known = Session.knownWords();
    const done = doneMap();
    const rows = all().map((st, i) => ({ st, i, ...knownShare(st, known) }));
    const now = planNow();
    const planRows = rows.filter(r => r.st.plan);
    const levelRows = rows.filter(r => !r.st.plan);
    const next = planRows.find(r => planState(r.st, now) === 'open' && done[r.st.title] === undefined)
      || levelRows.find(r => r.pct >= 80 && done[r.st.title] === undefined) || levelRows.find(r => done[r.st.title] === undefined);
    Views.page('today', `
      <a class="crumbs" href="#/">${icon('back')}Сегодня</a>
      <div class="page-head"><div style="flex:1"><span class="hand">истории</span><h1>Читать</h1></div></div>
      <p class="muted story-lead">Истории от первых уроков до B2. Процент показывает, сколько слов ты уже знаешь, и он растёт вместе с тобой. Когда знакомо 80% и больше, читается легко. Остальные истории пусть будут целью.</p>
      ${next ? `<a class="card story-next" href="#/read/${next.i}">${Art.bubu('read')}<span><span class="hand">почитай сегодня</span><b class="han">${esc(next.st.title)}</b><small>${esc(next.st.ru)} · знакомо ${next.pct}%</small></span>${icon('chevron')}</a>` : ''}
      ${planRows.length ? `<div class="section-title story-level"><h2>По твоему плану</h2>${now !== null ? `<span class="lvl-avg">ты на уроке ${now}</span>` : ''}</div>
        <p class="muted small story-about">История на каждые 20–30 уроков, из тех слов, что ты в них учила. Дошла до конца отрезка, и история открылась: читай и повторяй.</p>
        <div class="story-list">${planRows.filter((r, k) => planState(r.st, now) !== 'later' || k === planRows.findIndex(x => planState(x.st, now) === 'later')).map(r => row(r, done, planState(r.st, now))).join('')}</div>
        ${planRows.filter(r => planState(r.st, now) === 'later').length > 1 ? `<details class="story-more"><summary>${icon('chevron')}Ещё ${planRows.filter(r => planState(r.st, now) === 'later').length - 1} ${UI.plural(planRows.filter(r => planState(r.st, now) === 'later').length - 1, 'история', 'истории', 'историй')} впереди</summary>
          <div class="story-list">${planRows.filter(r => planState(r.st, now) === 'later').slice(1).map(r => row(r, done, 'later')).join('')}</div></details>` : ''}` : ''}
      ${LEVELS.map(([lv, name, about]) => {
        const rs = levelRows.filter(r => (r.st.level || 'Novice') === lv);
        if (!rs.length) return '';
        const avg = Math.round(rs.reduce((a, r) => a + r.pct, 0) / rs.length);
        return `<div class="section-title story-level"><h2>${esc(name)}</h2><span class="lvl-avg">знакомо ~${avg}%</span></div>
          <p class="muted small story-about">${esc(about)}</p>
          <div class="story-list">${rs.map(r => row(r, done)).join('')}</div>`;
      }).join('')}`);
  }
  function row({ st, i, pct, fresh, chars }, done, state = 'open') {
    const score = done[st.title];
    const tag = st.plan ? `<span class="plan-tag ${state}">уроки ${st.plan[0]}–${st.plan[1]}${state === 'later' ? ` · откроется после урока ${st.plan[1]}` : state === 'now' ? ' · ты сейчас здесь' : score === undefined ? ' · можно читать' : ''}</span>` : '';
    // the lotus on the right grows with how much of the story you can already read
    const bloom = state === 'later' ? 0 : pct >= 90 ? 5 : pct >= 80 ? 4 : pct >= 65 ? 3 : pct >= 50 ? 2 : pct >= 30 ? 1 : 0;
    return `<a class="card story-row ${pct >= 80 || (st.plan && state === 'open') ? 'fits' : ''} ${state === 'later' ? 'ahead' : ''}" href="#/read/${i}">
      ${Art.plate(bloom, 'story-plate')}${tag}<span class="story-han">${esc(st.title)}</span>
      <span class="story-info"><b>${esc(st.ru)}</b><small>${st.lines.length} ${UI.plural(st.lines.length, 'фраза', 'фразы', 'фраз')} · ${chars} ${UI.plural(chars, 'иероглиф', 'иероглифа', 'иероглифов')} · знакомо ${pct}%${fresh.length ? ` · новых слов ${fresh.length}` : ''}</small></span>
      ${score !== undefined ? `<span class="story-done" title="Проверка: ${score}%">${score >= 75 ? icon('check') : `<b>${score}%</b>`}</span>` : ''}
      <span class="story-bar"><i style="width:${pct}%"></i></span>
    </a>`;
  }

  /* ---------- reader ---------- */
  async function read(i) {
    await ready();
    const st = all()[i];
    if (!st) { location.hash = '#/read'; return; }
    document.title = st.title + ' · 步步';
    const info = knownShare(st);
    const audio = Speech.available();
    const pf = prefs();
    Views.page('today', `
      <a class="crumbs" href="#/read">${icon('back')}Все истории</a>
      <div class="page-head"><div style="flex:1"><span class="hand">${st.plan ? `уроки ${st.plan[0]}–${st.plan[1]}` : esc(LEVELS.find(l => l[0] === (st.level || 'Novice'))?.[1] || '')} · знакомо ${info.pct}%</span><h1 class="han story-title">${esc(st.title)}</h1></div></div>
      <div class="story-tools">
        ${audio ? `<button class="btn sm" data-r="all">${icon('speaker')}Слушать всё</button>` : ''}
        <button class="btn sm sw-btn ${pf.py ? 'on' : ''}" data-r="py" aria-pressed="${pf.py}"><span class="tg"></span>Пиньинь</button>
        <button class="btn sm sw-btn ${pf.tr ? 'on' : ''}" data-r="tr" aria-pressed="${pf.tr}"><span class="tg"></span>Перевод</button>
      </div>
      ${st.plan && planState(st) === 'later' ? `<p class="plan-ahead">${icon('clock')}Эта история для уроков ${st.plan[0]}–${st.plan[1]}. Сейчас в ней много незнакомого, но заглянуть можно.</p>` : ''}
      ${st.plan && planWords(st).length ? `<p class="plan-legend"><span class="rw rep">подчёркнуты</span> слова уроков ${st.plan[0]}–${st.plan[1]}: повтори их в тексте</p>` : ''}
      <section class="card story ${pf.py ? 'show-py' : ''} ${pf.tr ? 'show-tr' : ''}" data-story>
        ${st.lines.map(([zh, py, ru], k) => `<div class="story-line" data-line="${k}">
          <div class="sl-zh">${Session.readHTML(zh)}</div>
          <div class="sl-py">${esc(py)}</div>
          <div class="sl-ru">${esc(ru)}</div>
          <div class="sl-tools">
            ${audio ? `<button class="icon-btn" data-say="${esc(zh)}" aria-label="Послушать">${icon('speaker')}</button>` : ''}
            <button class="icon-btn" data-peek="${k}" aria-label="Подсмотреть пиньинь и перевод">${icon('eye')}</button>
          </div>
        </div>`).join('')}
      </section>
      <div class="story-end">
        <button class="btn primary lg" data-r="check">${icon('star')}Проверь себя</button>
        ${all()[i + 1] ? `<a class="btn lg" href="#/read/${i + 1}">Следующая ${icon('next')}</a>` : ''}
      </div>
      <div class="word-pop" data-pop hidden></div>`);

    const box = $('[data-story]');
    const pop = $('[data-pop]');
    const reps = new Set(planWords(st).map(w => w.hanzi));
    $$('.rw', box).forEach(el => { if (reps.has(el.dataset.rw)) el.classList.add('rep'); });
    $$('[data-say]', box).forEach(b => b.onclick = () => Speech.speak(b.dataset.say));
    // the eye peeks at one line: pinyin and translation, then hides them again
    $$('[data-peek]', box).forEach(b => b.onclick = () => {
      const line = b.closest('.story-line');
      line.classList.toggle('peek');
      b.classList.toggle('on', line.classList.contains('peek'));
    });
    const toggle = (key, cls) => e => {
      const on = !box.classList.contains(cls);
      box.classList.toggle(cls, on);
      e.currentTarget.classList.toggle('on', on);
      e.currentTarget.setAttribute('aria-pressed', on);
      setPref(key, on);
      toast(key === 'py' ? (on ? 'Пиньинь показан' : 'Пиньинь скрыт: читай по иероглифам') : (on ? 'Перевод показан' : 'Перевод скрыт'));
    };
    $('[data-r=py]').onclick = toggle('py', 'show-py');
    $('[data-r=tr]').onclick = toggle('tr', 'show-tr');

    // read the whole story aloud, line after line
    let playing = false;
    const allBtn = $('[data-r=all]');
    const lines = $$('.story-line', box);
    const stopAll = () => { playing = false; lines.forEach(x => x.classList.toggle('now', false)); if (allBtn) allBtn.innerHTML = `${icon('speaker')}Слушать всё`; };
    allBtn?.addEventListener('click', () => {
      if (playing) { speechSynthesis.cancel(); stopAll(); return; }
      playing = true;
      allBtn.innerHTML = `${icon('close')}Стоп`;
      const go = k => {
        if (!playing || !document.body.contains(box)) return;
        lines.forEach(x => x.classList.toggle('now', +x.dataset.line === k));
        if (k >= st.lines.length) { stopAll(); return; }
        lines[k].scrollIntoView({ block: 'center', behavior: 'smooth' });
        Speech.speak(st.lines[k][0], false, ok => (ok ? setTimeout(() => go(k + 1), 350) : stopAll()));
      };
      go(0);
    });

    // a tapped word shows its reading and meaning, and can go into a lesson
    const showWord = (h, py, tr) => {
      const mine = Store.allWords().find(x => x.hanzi === h);
      pop.hidden = false;
      pop.innerHTML = `<div class="wp-in">
        <span class="wp-han han">${esc(h)}</span>
        <span class="wp-info"><b>${UI.pinyinHTML(py)}</b><span>${esc(tr || '…')}</span></span>
        ${mine ? `<span class="chip s${mine.stage}">${esc(UI.STEPS[mine.stage].name)}</span>` : Dict.NAMES[h] ? '' : `<button class="btn sm" data-add>${icon('plus')}В урок</button>`}
        <button class="icon-btn" data-close aria-label="Закрыть">${icon('close')}</button></div>`;
      $('[data-close]', pop).onclick = () => { pop.hidden = true; $$('.rw.on', box).forEach(x => x.classList.toggle('on', false)); };
      $('[data-add]', pop)?.addEventListener('click', async () => {
        const lid = await UI.chooseLesson('Добавить в урок', sessionStorage.getItem('bubu.lastLesson') || '');
        if (!lid) return;
        sessionStorage.setItem('bubu.lastLesson', lid);
        const r = Dict.lookupRow(h);
        Store.addWords(lid, [{ hanzi: r ? r[0] : h, pinyin: r ? r[2] : py, translation: r ? Dict.shortMeaning(r) : tr }]);
        toast(`${h} добавлено в «${Store.lesson(lid)?.name || 'урок'}»`);
        pop.hidden = true;
      });
      // rare words are only in the big dictionary: fetch it once and fill in the meaning
      if (!tr && !Dict.extraLoaded) Dict.loadExtra().then(() => {
        const r = Dict.lookupRow(h);
        if (r && !pop.hidden && $('.wp-han', pop)?.textContent === h) showWord(h, py || r[2], Dict.noHan(Dict.shortMeaning(r)));
      }).catch(() => {});
      else if (!tr) $('.wp-info span', pop).textContent = 'нет в словаре';
    };
    Session.wireRead(box, showWord);
    $('[data-r=check]').onclick = () => { if (Speech.available()) speechSynthesis.cancel(); playing = false; check(i); };
    window.addEventListener('hashchange', () => { playing = false; }, { once: true });
  }

  /* ---------- "Проверь себя": which translation fits this line? ---------- */
  const shuffle = a => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  function check(i) {
    const st = all()[i];
    const n = Math.min(st.lines.length, st.lines.length >= 10 ? 5 : 4);
    const picks = shuffle(st.lines.map((l, k) => k)).slice(0, n).sort((a, b) => a - b);
    const qs = picks.map(k => {
      const others = shuffle(st.lines.map((l, j) => j).filter(j => j !== k && st.lines[j][2] !== st.lines[k][2])).slice(0, 2);
      return { k, opts: shuffle([{ ru: st.lines[k][2], right: true }, ...others.map(j => ({ ru: st.lines[j][2] }))]) };
    });
    let q = 0, right = 0;
    const draw = () => {
      if (q >= qs.length) return finishCheck();
      const { k, opts } = qs[q];
      Views.page('today', `
        <a class="crumbs" href="#/read/${i}">${icon('back')}${esc(st.title)}</a>
        <div class="page-head"><div style="flex:1"><span class="hand">проверь себя · ${q + 1} из ${qs.length}</span><h1>Что здесь сказано?</h1></div></div>
        <section class="card prompt sense-card"><div class="sense-zh">${Session.readHTML(st.lines[k][0])}</div>
          <div class="p-sub">Пиньинь и перевод скрыты. Если слово незнакомо, нажми на него.</div></section>
        <div class="options sense-opts check-opts">${opts.map((o, j) => `<button class="opt" data-o="${j}"><span class="key">${j + 1}</span>${esc(o.ru)}</button>`).join('')}</div>
        <div class="check-next" hidden><button class="btn primary lg block" data-next>Дальше ${icon('next')}</button></div>
        <div class="word-pop" data-pop hidden></div>`);
      const pop = $('[data-pop]');
      Session.wireRead($('.sense-card'), (h, py, tr) => {
        pop.hidden = false;
        pop.innerHTML = `<div class="wp-in"><span class="wp-han han">${esc(h)}</span><span class="wp-info"><b>${UI.pinyinHTML(py)}</b><span>${esc(tr || 'нет в словаре')}</span></span><button class="icon-btn" data-close aria-label="Закрыть">${icon('close')}</button></div>`;
        $('[data-close]', pop).onclick = () => { pop.hidden = true; };
      });
      $$('[data-o]').forEach(b => b.onclick = () => {
        const box = $('.check-opts');
        if (box.classList.contains('locked')) return;
        box.classList.add('locked');
        const ok = opts[+b.dataset.o].right;
        if (ok) right++;
        b.classList.add(ok ? 'right' : 'wrong');
        $$('[data-o]').forEach((x, j) => { if (opts[j].right) x.classList.add('right'); else if (x !== b) x.classList.add('dim'); });
        $('.sense-card .p-sub').textContent = st.lines[k][1];
        if (Speech.available() && !Session.audioMuted()) Speech.speak(st.lines[k][0]);
        $('.check-next').hidden = false;
        $('[data-next]').onclick = () => { q++; draw(); window.scrollTo(0, 0); };
      });
    };
    const finishCheck = () => {
      const pct = Math.round((right / qs.length) * 100);
      const done = doneMap();
      done[st.title] = Math.max(done[st.title] ?? 0, pct);
      put('bubu.storiesDone', done);
      const fresh = knownShare(st).fresh.filter(h => !Store.allWords().some(w => w.hanzi === h) && Dict.lookupRow(h));
      const inText = new Set(tokens(st));
      const again = planWords(st).filter(w => inText.has(w.hanzi) && w.stage > 0 && !w.suspended);
      Views.page('today', `<div class="done story-done-page">
        <div class="seal-wrap">${Art.lotus('l', 'lotus-4')}${Art.lotus('r', 'lotus-5')}${Art.seal(pct >= 80 ? '棒' : pct >= 50 ? '好' : '加')}</div>
        <h1>${pct >= 80 ? 'Ты всё поняла!' : pct >= 50 ? 'Хорошо читаешь!' : 'Почитай ещё разок'}</h1>
        <p class="muted" style="font-weight:700">${right} из ${qs.length} верно · «${esc(st.ru)}»</p>
        ${again.length ? `<div class="card flat story-fresh"><b>Слова уроков ${st.plan[0]}–${st.plan[1]} в этой истории: ${again.length}</b>
          <div class="fresh-words">${again.slice(0, 16).map(w => `<span class="chip han s${w.stage}">${esc(w.hanzi)}</span>`).join('')}</div>
          <button class="btn sm primary" data-again>${icon('flip')}Повторить эти слова</button></div>` : ''}
        ${fresh.length ? `<div class="card flat story-fresh"><b>Новые слова из этой истории</b>
          <div class="fresh-words">${fresh.slice(0, 12).map(h => `<span class="chip han">${esc(h)}</span>`).join('')}</div>
          <button class="btn sm" data-addfresh>${icon('plus')}Добавить их в урок</button></div>` : ''}
        <div class="empty-actions" style="flex-direction:column;align-items:stretch;max-width:340px;margin:18px auto 0">
          ${all()[i + 1] ? `<a class="btn primary lg" href="#/read/${i + 1}">Следующая история ${icon('next')}</a>` : ''}
          <a class="btn" href="#/read/${i}">${icon('flip')}Перечитать</a>
          <a class="btn ghost" href="#/read">Все истории</a>
        </div></div>`);
      if (pct >= 50) Art.petals(pct >= 80 ? 30 : 14);
      $('[data-again]')?.addEventListener('click', () => {
        const items = shuffle(again.slice()).slice(0, 20).map(w => ({ id: w.id, practice: true }));
        Session.start({ mode: 'story', items, back: '#/read' });
      });
      $('[data-addfresh]')?.addEventListener('click', async () => {
        const lid = await UI.chooseLesson('Добавить в урок', sessionStorage.getItem('bubu.lastLesson') || '');
        if (!lid) return;
        sessionStorage.setItem('bubu.lastLesson', lid);
        const list = fresh.slice(0, 12).map(h => { const r = Dict.lookupRow(h); return { hanzi: r[0], pinyin: r[2], translation: Dict.shortMeaning(r) }; });
        Store.addWords(lid, list);
        toast(`Добавлено: ${UI.words(list.length)}`);
        $('[data-addfresh]').disabled = true;
      });
    };
    draw();
  }

  /** Card on the home screen when the plan opens a new story. */
  async function homeCard() {
    if (!Plan.planDeck()) return '';
    await Dict.loadScript('data/stories.js').catch(() => {});
    const f = freshPlanStory();
    if (!f) return '';
    return `<a class="card story-next home-story" href="#/read/${f.i}">${Art.bubu('read')}<span><span class="hand">новая история по плану</span><b class="han">${esc(f.st.title)}</b><small>${esc(f.st.ru)} · из слов уроков ${f.st.plan[0]}–${f.st.plan[1]}</small></span>${icon('chevron')}</a>`;
  }

  return { list, read, knownShare, homeCard };
})();
