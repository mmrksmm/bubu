/* Shared UI helpers: escaping, toasts, dialogs, tone colouring, word forms. */
const UI = (() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = Art.icon;

  const STEPS = [
    { name: 'Новое', icon: 'seed', hint: 'знакомлюсь' },
    { name: 'Узнаю', icon: 'eye', hint: 'вижу и понимаю' },
    { name: 'Слышу', icon: 'ear', hint: 'узнаю на слух' },
    { name: 'Вспоминаю', icon: 'bulb', hint: 'вспоминаю сама' },
    { name: 'Пишу', icon: 'brush', hint: 'знаю полностью' },
  ];

  function plural(n, one, few, many) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }
  const words = n => `${n} ${plural(n, 'слово', 'слова', 'слов')}`;
  const days = n => `${n} ${plural(n, 'день', 'дня', 'дней')}`;

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  /* ---------- pinyin / zhuyin / tones ---------- */
  function pinyinHTML(pinyin) {
    return Pinyin.syllables(pinyin)
      .map(s => (s.tone ? `<span class="t${s.tone}">${esc(s.text)}</span>` : esc(s.text)))
      .join('');
  }
  function zhuyinHTML(pinyin) {
    return Pinyin.syllables(pinyin).filter(s => s.tone)
      .map(s => `<span class="t${s.tone}">${esc(Pinyin.toZhuyin(s.text))}</span>`).join(' ');
  }
  /** Reading according to settings: pinyin, zhuyin or both. */
  function readingHTML(pinyin, cls = '') {
    if (!pinyin) return '';
    const mode = Store.settings().phonetic;
    if (mode === 'zhuyin') return `<span class="${cls}">${zhuyinHTML(pinyin)}</span>`;
    if (mode === 'both') return `<span class="${cls}">${pinyinHTML(pinyin)}</span> <span class="entry-zy">${zhuyinHTML(pinyin)}</span>`;
    return `<span class="${cls}">${pinyinHTML(pinyin)}</span>`;
  }
  const isHan = c => /\p{Script=Han}/u.test(c);
  /** Colour each character by its tone (when the syllable count matches). */
  function hanziHTML(hanzi, pinyin, colour = true) {
    if (!colour || !Store.settings().toneColors) return esc(hanzi);
    const syls = Pinyin.syllables(pinyin).filter(s => s.tone);
    const chars = [...hanzi];
    if (!syls.length || chars.filter(isHan).length !== syls.length) return esc(hanzi);
    let k = 0;
    return chars.map(c => (isHan(c) ? `<span class="t${syls[k++].tone}">${esc(c)}</span>` : esc(c))).join('');
  }

  function stageChip(stage) {
    const s = STEPS[stage] || STEPS[0];
    return `<span class="chip s${stage}">${icon(s.icon)}${s.name}</span>`;
  }

  function barHTML(ws) {
    const n = ws.length || 1;
    const counts = [0, 0, 0, 0, 0];
    ws.forEach(w => counts[w.stage || 0]++);
    return `<div class="bar" role="img" aria-label="${STEPS.map((s, i) => `${s.name}: ${counts[i]}`).join(', ')}">${
      counts.slice(1).map((c, i) => c ? `<span style="width:${(c / n) * 100}%;background:var(--s${i + 1})"></span>` : '').join('')}</div>`;
  }
  /** 0..5 growth level for a set of words (for the plant pot). */
  function growth(ws) {
    const live = ws.filter(w => !w.suspended);
    if (!live.length || live.every(w => !w.stage)) return 0;
    // each word counts by how far it climbed towards its own top step (4, or 2 for "recognise" words)
    const p = live.reduce((a, w) => a + Math.min(1, (w.stage || 0) / (w.cap || 4)), 0) / live.length;
    if (p >= 0.999) return 5;
    return Math.min(4, 1 + Math.floor(p * 4));
  }
  /** Share of the way to the full flower, 0..100. */
  function growthPct(ws) {
    const live = ws.filter(w => !w.suspended);
    if (!live.length) return 0;
    return Math.round(100 * live.reduce((a, w) => a + Math.min(1, (w.stage || 0) / (w.cap || 4)), 0) / live.length);
  }

  /* ---------- dialogs ---------- */
  function dialog({ title, body = '', actions = [], onOpen, cls = '' }) {
    return new Promise(resolve => {
      const d = document.createElement('dialog');
      d.className = 'dlg ' + cls;
      d.innerHTML = `<form method="dialog">
        <button class="icon-btn" value="cancel" formnovalidate aria-label="Закрыть" style="position:absolute;top:12px;right:12px">${icon('close')}</button>
        <h3>${esc(title)}</h3>
        <div class="dlg-body">${body}</div>
        ${actions.length ? `<div class="dlg-actions">${actions.map(a => a === '|' ? '<span class="spacer"></span>' :
          `<button value="${a.value}" class="btn ${a.cls || ''}" ${a.novalidate ? 'formnovalidate' : ''}>${a.icon ? icon(a.icon) : ''}${esc(a.label)}</button>`).join('')}</div>` : ''}
      </form>`;
      document.body.append(d);
      d.addEventListener('close', () => {
        const data = Object.fromEntries(new FormData(d.querySelector('form')));
        d.remove();
        resolve({ value: d.returnValue, data });
      });
      d.showModal();
      onOpen?.(d);
    });
  }
  const CANCEL = { value: 'cancel', label: 'Отмена', novalidate: true };

  async function askName(title, initial = '', placeholder = '') {
    const { value, data } = await dialog({
      title,
      body: `<label class="field"><input name="name" required maxlength="80" autocomplete="off"
               value="${esc(initial)}" placeholder="${esc(placeholder)}" autofocus></label>`,
      actions: [CANCEL, { value: 'ok', label: 'Сохранить', cls: 'primary' }],
    });
    return value === 'ok' && data.name.trim() ? data.name.trim() : null;
  }

  async function confirm(title, text, okLabel = 'Удалить', cls = 'primary') {
    const { value } = await dialog({ title, body: `<p>${text}</p>`, actions: [CANCEL, { value: 'ok', label: okLabel, cls }] });
    return value === 'ok';
  }

  /** Pick a lesson (optionally create a new one). Resolves lesson id or null. */
  async function chooseLesson(title = 'В какой урок?', preselect = '') {
    const decks = Store.decks();
    const opts = decks.map(d => `<optgroup label="${esc(d.name)}">${Store.lessonsIn(d.id).map(l =>
      `<option value="${l.id}" ${l.id === preselect ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</optgroup>`).join('');
    const { value, data } = await dialog({
      title,
      body: `${decks.length ? `<label class="field"><span>Урок</span><select name="lesson">${opts}<option value="__new">Новый урок…</option></select></label>` : '<input type="hidden" name="lesson" value="__new">'}
        <div data-new ${decks.length ? 'hidden' : ''}>
          <label class="field"><span>Колода</span><input name="deck" list="deck-list" maxlength="80" placeholder="Мои слова" value="${esc(decks[0]?.name || 'Мои слова')}">
          <datalist id="deck-list">${decks.map(d => `<option value="${esc(d.name)}">`).join('')}</datalist></label>
          <label class="field"><span>Название урока</span><input name="lname" maxlength="80" placeholder="Урок 1"></label>
        </div>`,
      actions: [CANCEL, { value: 'ok', label: 'Выбрать', cls: 'primary' }],
      onOpen: d => {
        const sel = $('select', d);
        const box = $('[data-new]', d);
        const sync = () => { if (sel) box.hidden = sel.value !== '__new'; };
        sel?.addEventListener('change', sync);
        sync();
      },
    });
    if (value !== 'ok') return null;
    if (data.lesson && data.lesson !== '__new') return data.lesson;
    const dname = (data.deck || 'Мои слова').trim();
    let deck = Store.decks().find(d => d.name === dname) || Store.addDeck(dname);
    const lname = (data.lname || '').trim() || `Урок ${Store.lessonsIn(deck.id).length + 1}`;
    return Store.addLesson(deck.id, lname).id;
  }

  /* ---------- word form with dictionary autofill ---------- */
  function wordFields(w = {}) {
    return `
      <label class="field"><span>Иероглифы</span>
        <input class="han-input" name="hanzi" required maxlength="40" lang="zh-Hant" autocomplete="off" value="${esc(w.hanzi)}" placeholder="好">
        <div class="suggest" data-suggest></div></label>
      <div class="row2">
        <label class="field"><span>Пиньинь</span>
          <input name="pinyin" data-pinyin maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(w.pinyin)}" placeholder="hao3 или hǎo">
          <div class="hint"></div></label>
        <label class="field"><span>Перевод</span>
          <input name="translation" maxlength="200" autocomplete="off" value="${esc(w.translation)}" placeholder="хороший"></label>
      </div>
      <label class="field"><span>Моя ассоциация</span>
        <textarea name="note" maxlength="500" rows="2" placeholder="女 женщина + 子 ребёнок: мама с малышом — это хорошо">${esc(w.note)}</textarea></label>`;
  }

  /** Wire pinyin preview and dictionary suggestions inside a form. */
  function wireWordForm(root, { autofill = true } = {}) {
    const hanzi = $('[name=hanzi]', root);
    const py = $('[name=pinyin]', root);
    const tr = $('[name=translation]', root);
    const hint = py.parentElement.querySelector('.hint');
    const sug = $('[data-suggest]', root);
    const preview = () => {
      const v = py.value.trim();
      hint.innerHTML = v ? `<span class="preview">${pinyinHTML(/\d/.test(v) ? Pinyin.normalize(v) : v)}</span>` : 'Можно цифрами: ni3 hao3';
    };
    py.addEventListener('input', preview);
    preview();
    if (!autofill) return;
    Dict.load().catch(() => {});
    let userEdited = { py: !!py.value, tr: !!tr.value };
    py.addEventListener('input', () => { userEdited.py = true; });
    tr.addEventListener('input', () => { userEdited.tr = true; });
    const fill = r => {
      if (!userEdited.py || !py.value) py.value = r[2];
      if (!userEdited.tr || !tr.value) tr.value = Dict.shortMeaning(r);
      userEdited = { py: true, tr: true };
      preview();
    };
    hanzi.addEventListener('input', () => {
      const h = hanzi.value.trim();
      sug.innerHTML = '';
      if (!h || !Dict.ready()) return;
      const rows = Dict.all(h);
      if (!rows.length) return;
      // auto-fill with the best guess if fields are still empty
      if (!py.value && !tr.value) { fill(Dict.lookupRow(h)); userEdited = { py: false, tr: false }; }
      if (rows.length > 1 || rows[0][0] !== h) {
        sug.innerHTML = rows.slice(0, 4).map((r, i) => `<button type="button" data-i="${i}"><span class="han">${esc(r[0])}</span><b>${esc(r[2])}</b> — ${esc(Dict.shortMeaning(r, 50))}</button>`).join('');
        $$('button', sug).forEach(b => b.onclick = () => { userEdited = { py: false, tr: false }; py.value = ''; tr.value = ''; fill(rows[+b.dataset.i]); hanzi.value = rows[+b.dataset.i][0]; sug.innerHTML = ''; });
      }
    });
  }

  /* ---------- word dialog (edit, schedule, freeze, delete) ---------- */
  async function editWord(id, after) {
    const w = Store.word(id);
    if (!w) return;
    const due = w.stage > 0 && !w.suspended ? (w.due <= Date.now() ? 'сегодня' : new Date(w.due).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })) : '';
    const lessons = Store.decks().flatMap(d => Store.lessonsIn(d.id).map(l => `<option value="${l.id}" ${l.id === w.lessonId ? 'selected' : ''}>${esc(d.name)} · ${esc(l.name)}</option>`)).join('');
    const { value, data } = await dialog({
      title: 'Слово',
      body: `<div class="word-stats">${stageChip(w.stage)}${w.suspended ? `<span class="chip">${icon('snow')}заморожено</span>` : ''}
          ${w.leech ? `<span class="chip s3">${icon('bandage')}трудное</span>` : ''}${due ? `<span class="chip">${icon('calendar')}${due}</span>` : ''}</div>
        ${wordFields(w)}
        <label class="field"><span>Урок</span><select name="lesson">${lessons}</select></label>
        <div class="menu-list" style="margin-top:4px">
          <button class="btn sm" value="later" formnovalidate>${icon('calendar')}Показать через N дней…</button>
          <button class="btn sm" value="freeze" formnovalidate>${icon('snow')}${w.suspended ? 'Разморозить' : 'Заморозить (не показывать)'}</button>
          <button class="btn sm" value="dict" formnovalidate>${icon('book')}Открыть в словаре</button>
          <button class="btn sm" value="reset" formnovalidate>${icon('seed')}Начать сначала</button>
        </div>`,
      actions: [{ value: 'delete', label: 'Удалить', cls: 'danger', novalidate: true, icon: 'trash' }, '|', { value: 'save', label: 'Сохранить', cls: 'primary' }],
      onOpen: d => wireWordForm(d, { autofill: false }),
    });
    if (value === 'save') {
      Store.updateWord(id, data);
      if (data.lesson && data.lesson !== w.lessonId) Store.patchWord(id, { lessonId: data.lesson });
      toast('Сохранено');
    } else if (value === 'delete') {
      if (!(await confirm('Удалить слово?', `<span class="han" style="font-size:1.4em">${esc(w.hanzi)}</span> исчезнет вместе с прогрессом.`))) return;
      Store.deleteWord(id);
      toast('Слово удалено');
    } else if (value === 'freeze') {
      Store.patchWord(id, { suspended: !w.suspended });
      toast(w.suspended ? 'Слово снова в повторениях' : 'Заморожено');
    } else if (value === 'reset') {
      if (!(await confirm('Начать слово сначала?', 'Слово вернётся на ступеньку «Новое».', 'Сбросить'))) return;
      Store.resetWord(id);
      toast('Прогресс сброшен');
    } else if (value === 'later') {
      const r = await dialog({
        title: 'Когда показать?',
        body: `<div class="empty-actions" style="justify-content:flex-start">${[1, 3, 7, 14, 30].map(n => `<button class="btn sm" value="${n}" formnovalidate>${days(n)}</button>`).join('')}</div>
          <label class="field" style="margin-top:14px"><span>Или своё число дней</span><input name="n" type="number" min="1" max="3650" inputmode="numeric" class="num-input"></label>`,
        actions: [CANCEL, { value: 'custom', label: 'Готово', cls: 'primary' }],
      });
      const n = r.value === 'custom' ? parseInt(r.data.n, 10) : parseInt(r.value, 10);
      if (n > 0) { Store.postpone(id, n); toast(`Покажу через ${days(n)}`); }
      else return;
    } else if (value === 'dict') {
      location.hash = `#/word/${encodeURIComponent(w.hanzi)}`;
      return;
    } else return;
    after?.();
  }

  /* ---------- backup ---------- */
  function downloadBackup() {
    const blob = new Blob([Store.exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `bubu-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Копия скачана');
  }
  function backupAge() {
    const t = Store.lastBackup();
    return t ? Math.floor((Date.now() - t) / Store.DAY) : null;
  }

  return {
    $, $$, esc, icon, STEPS, plural, words, days, toast,
    pinyinHTML, zhuyinHTML, readingHTML, hanziHTML, stageChip, barHTML, growth, growthPct,
    dialog, CANCEL, askName, confirm, chooseLesson, wordFields, wireWordForm, editWord,
    downloadBackup, backupAge,
  };
})();
