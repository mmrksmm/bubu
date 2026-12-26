/* Dictionary: lazy-loaded data (TOCFL, BKRS translations, CEDICT, examples, decompositions),
   search, text segmentation and character breakdowns. */
const Dict = (() => {
  let rows = null;            // [trad, simp, pinyin, ru, en, level, main meaning for learners]
  let index = null;           // Map hanzi (trad + simp) → [row indexes]
  let pyIndex = null;         // plain pinyin without tones/spaces per row
  let ruIndex = null;         // lower-cased Russian per row
  let extraLoaded = false;
  let loading = null;
  const loaders = {};

  /** Load a data script once (works from file:// too, unlike fetch). */
  function loadScript(src) {
    return (loaders[src] ??= new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { delete loaders[src]; reject(new Error('Не удалось загрузить ' + src)); };
      document.head.append(s);
    }));
  }

  function buildIndex(from) {
    for (let i = from; i < rows.length; i++) {
      const r = rows[i];
      for (const k of r[1] ? [r[0], r[1]] : [r[0]]) {
        const a = index.get(k);
        if (a) a.push(i); else index.set(k, [i]);
      }
      pyIndex[i] = Pinyin.plain(r[2]).replace(/[^a-zü]/g, '').replace(/ü/g, 'v');
      ruIndex[i] = (r[3] || '').toLowerCase().replace(/ё/g, 'е');
      mainIndex[i] = '';
    }
  }
  /** Lowercased main meaning per row and frequency rank of TOCFL words (filled after load). */
  let mainIndex = [];
  const freq = new Map();
  const charLevel = new Map();
  /** TOCFL level of a word, or an estimate from its characters for words outside the list. */
  function levelOf(r) {
    if (r[5]) return r[5];
    const ls = [...r[0]].map(c => charLevel.get(c) || 7);
    return ls.length ? ls.reduce((a, b) => a + b, 0) / ls.length + 0.5 : 7;
  }
  let mainBuilt = 0;
  /** Main meanings are only needed for Russian search, so they are prepared on the first one. */
  function ensureMain() {
    for (; mainBuilt < rows.length; mainBuilt++) mainIndex[mainBuilt] = shortMeaning(rows[mainBuilt]).toLowerCase().replace(/ё/g, 'е');
  }

  function load() {
    if (rows) return Promise.resolve();
    return (loading ??= Promise.all([
      loadScript('data/dict.js'), loadScript('data/tocfl.js'), loadScript('data/examples.js'), loadScript('data/chars.js'),
      loadScript('data/grammar.js').catch(() => {}), loadScript('data/stories.js').catch(() => {}),
    ]).then(() => {
      rows = window.BUBU_DICT;
      index = new Map();
      pyIndex = new Array(rows.length);
      ruIndex = new Array(rows.length);
      mainIndex = new Array(rows.length);
      buildIndex(0);
      for (const r of rows) if (r[5] && [...r[0]].length === 1 && !charLevel.has(r[0])) charLevel.set(r[0], r[5]);
      (window.BUBU_TOCFL?.decks || []).forEach(d => d.rows.forEach((ri, k) => freq.set(ri, k)));
    }));
  }

  async function loadExtra() {
    await load();
    if (extraLoaded) return;
    await loadScript('data/dict-extra.js');
    if (extraLoaded) return;
    const from = rows.length;
    for (const r of window.BUBU_DICT_EXTRA) rows.push(r);
    pyIndex.length = ruIndex.length = mainIndex.length = rows.length;
    buildIndex(from);

    extraLoaded = true;
  }

  const ready = () => !!rows;
  const row = i => rows?.[i];
  const isHan = c => /\p{Script=Han}/u.test(c);
  const hasHan = s => /\p{Script=Han}/u.test(s);

  /* ---------- helpers on rows ---------- */
  /* One main meaning for cards and tests: no synonym lists, no labels, no stray pinyin.
     "хороший; приятный; красивый" → "хороший", "разг. nǎi, něi какой?, который?" → "какой?" */
  const LABELS = /(^|[\s,;])(разг|книжн|уст|устар|вежл|перен|сокр|диал|ист|грам|прост|бран|полит|эк|мед|спорт|муз|кит|офиц|арх|стар|старин|см|тж|также|напр|сущ|гл|прил|нареч|счётн|счетн|сч|сл|усил|шутл|ирон|пренебр|обр|собир|сочет|в сочет|форма|вм|ср|т\.\s*е|лит|поэт|бот|зоол|хим|физ|мат|тех|геогр|рел|будд|даос|миф|воен|юр|фин|комп|ласк|диал)\.(?=[\s,;]|$)/gi;
  function cleanMain(text) {
    if (!text) return '';
    let t = String(text).split('\n')[0]
      .replace(/\([^)]*\)|\[[^\]]*\]|«[^»]*»?/g, ' ').replace(/[([].*$/, ' ')
      .replace(LABELS, '$1 ')
      .replace(/[A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÜ':]+/g, ' ')
      .replace(/\p{Script=Han}+/gu, ' ');
    const chunks = t.split(';').map(x => x.trim()).filter(x => /[а-яё0-9]/i.test(x));
    if (!chunks.length) return '';
    const parts = chunks[0].split(/,\s*/).map(x => x.trim()).filter(x => /[а-яё0-9]/i.test(x));
    const pick = parts.find(x => /[а-яё]/i.test(x)) || parts[0] || '';
    return pick.replace(/\s+/g, ' ').replace(/^[-–—:,.!\s]+|[-–—:,;.\s]+$/g, '').trim();
  }
  // hand-picked main meanings for the most frequent function words, where dictionaries give long grammar notes
  const MAIN = {
    // the dictionary has no clean meaning for these (empty, or a gloss like «… … только»)
    '太好了': 'отлично!, здорово!', '只是': 'просто, всего лишь; только', '真是': 'действительно; ну и …!', '只有': 'только, лишь; только если',
    // the learner meaning is odd here (百 «Байсэ», 碗 «плошка», 喔 «oh»): a plain everyday one instead
    '百': 'сто', '碗': 'миска, пиала', '喔': 'о! (удивление, понимание)', '還好': 'нормально, ничего', '噢': 'ох, ой', '張': 'счётное слово для плоских предметов (листы, билеты, столы)', '哇': 'вау!, ого!', '大人': 'взрослый', '告訴': 'сказать, сообщить', '棒': 'отличный, классный', '夢': 'сон; мечта', '條': 'счётное слово для длинных предметов (дороги, рыбы)', '種': 'вид, сорт', '倍': 'раз (вдвое, втрое)', '遍': 'раз (от начала до конца)', '支': 'счётное слово для ручек, палочек', '陰': 'пасмурный', '伯母': 'тётя (вежливо о старшей женщине)', '孫子': 'внук', '價值': 'ценность, стоимость', '記憶': 'память', '作業': 'домашнее задание', '除': 'кроме', '段': 'отрезок, абзац', '台': 'счётное слово для машин и техники', '數': 'считать; число', '越': 'чем … тем (越…越); переходить', '號': 'номер; число (дата)', '分': 'минута; делить', '點': 'час (о времени); заказать', '先生': 'господин; муж', '人家': 'другие люди', '公共汽車': 'автобус', '面積': 'площадь', '帥': 'красивый (о парне)', 
    '牛肉麵': 'лапша с говядиной', '不得不': 'приходится, вынужден', '此': 'это, этот (книжное)', '親': 'родной; лично',
    '的': 'частица принадлежности', '了': 'частица завершённости', '著': 'частица длительности', '過': 'частица опыта',
    '得': 'частица степени', '地': 'земля', '把': 'частица объекта (выносит его вперёд)', '被': 'частица пассива',
    '嗎': 'вопросительная частица', '呢': 'а …? (частица)', '吧': 'давай', '啊': 'ах (частица)', '可': 'можно', '與': 'и, с (книжное)',
    '該': 'следует, должен', '就': 'тогда, сразу', '還': 'ещё', '讓': 'позволять', '上': 'на', '下': 'под',
    '在': 'находиться в', '是': 'быть, являться', '都': 'все, всё', '也': 'тоже', '很': 'очень', '和': 'и', '跟': 'с, вместе с', '給': 'давать',
    '對': 'правильно', '個': 'счётное слово «штука»', '這': 'этот', '那': 'тот', '哪': 'какой?', '會': 'уметь', '能': 'мочь',
    '要': 'хотеть', '想': 'хотеть', '沒': 'не (в прошлом)', '沒有': 'нет', '有': 'иметь', '才': 'только тогда',
    '從': 'от, из', '到': 'до', '往': 'в сторону', '向': 'к, по направлению к', '比': 'по сравнению с', '最': 'самый', '更': 'ещё более',
    '太': 'слишком', '真': 'по-настоящему', '只': 'только', '再': 'снова, ещё раз', '又': 'опять', '已經': 'уже', '一': 'один', '不': 'не',
    '就是': 'именно', '而': 'а, и', '所以': 'поэтому', '因為': 'потому что', '如果': 'если', '但是': 'но', '可是': 'но', '然後': 'потом',
    '起來': 'вставать', '出來': 'выходить', '下去': 'спускаться', '過來': 'подходить', '一點': 'немного', '一下': 'разок, немного',
    '什麼': 'что', '怎麼': 'как', '怎麼樣': 'как?', '為什麼': 'почему', '誰': 'кто', '多少': 'сколько', '幾': 'сколько (до 10)',
    '它': 'оно (не о людях)', '他': 'он', '她': 'она', '我': 'я', '你': 'ты', '妳': 'ты (к девушке)', '們': 'суффикс множ. числа', '自己': 'сам, себя',
    '事': 'дело', '事情': 'дело', '東西': 'вещь', '時候': 'время, когда', '樣子': 'вид, облик', '意思': 'значение', '地方': 'место',
    '天': 'день', '大家': 'все', '一定': 'обязательно', '可能': 'возможно', '應該': 'следует', '必須': 'обязательно нужно',
    '呀': 'ой', '美國': 'Америка', '有點': 'немного', '乾': 'сухой', '還要': 'ещё и', '後': 'после', '前': 'перед',
    '時': 'время', '不錯': 'неплохо', '計畫': 'план', '聽說': 'говорят, что', '那樣': 'так, такой', '以後': 'после',
    '從來': 'никогда', '不用': 'не нужно', '肯定': 'точно, наверняка', '最後': 'в конце', '完全': 'полностью', '還是': 'или',
    '行': 'можно, ладно', '吃': 'есть, кушать', '工作': 'работа', '愛': 'любить', '希望': 'надеяться', '帶': 'брать с собой',
    '感覺': 'чувствовать', '小時': 'час', '名字': 'имя', '而且': 'к тому же', '確定': 'уверенный', '送': 'дарить', '請': 'пожалуйста',
    '身上': 'на себе, при себе', '麻煩': 'беспокоить', '所': 'место', '真的': 'правда', '當': 'быть, становиться', '覺得': 'считать',
    '至少': 'хотя бы', '結婚': 'жениться, выйти замуж', '女士': 'госпожа', '好': 'хороший', '家': 'дом, семья', '台灣': 'Тайвань', '臺灣': 'Тайвань', '台北': 'Тайбэй', '臺北': 'Тайбэй', '中國': 'Китай', '中文': 'китайский язык', '拿': 'брать', '打': 'бить', '做': 'делать', '弄': 'делать, возиться', '搞': 'делать, заниматься', '算': 'считать',
  };
  /* A few more everyday senses for words whose single main meaning hides how they are really used.
     Shown as «также: …» on the cards only; tests keep the main meaning. */
  const ALSO = {
    '可': 'ведь, же: усиливает фразу (你可來了！ Наконец-то пришла!)', '就': 'именно; уже (раньше, чем ждали)', '才': 'только (позже, чем ждали); всего лишь',
    '還': 'всё ещё; ещё и', '與': 'с (кем-то), по отношению к', '而': 'а, но (книжное)', '要': 'нужно; собираться (сделать)', '想': 'думать; скучать по',
    '會': 'будет, наверное (о будущем)', '能': 'можно (разрешение)', '對': 'для, по отношению к (對我來說)', '給': 'для, кому-то (給你打電話)',
    '跟': 'и (между людьми: 我跟你)', '在': 'в, на; сейчас делает (在吃)', '過': 'проходить; когда-то делал (去過)', '得': 'нужно (děi)',
    '意思': 'интерес (有意思 интересно)', '讓': 'заставлять; пусть', '到': 'приходить, достигать', '都': 'уже (都十點了)', '好': 'хорошо; очень (好冷)',
    '看': 'по-моему (我看)', '打': 'звонить (打電話); играть (打球)', '上': 'подниматься; прошлый (上個月)', '下': 'спускаться; следующий (下個月)',
    '就是': 'то есть; просто', '還是': 'всё-таки; лучше (還是走吧)', '把': 'горсть, ручка; счётное для стульев', '被': 'одеяло', '著': 'попадать (zháo)',
    '了': 'уже, теперь (в конце фразы)', '吧': 'наверное, да? (在家吧？)', '呢': 'а как же …?; ведь', '啊': 'ведь, же (смягчает фразу)', '又': 'и ещё, к тому же',
    '再': 'потом, затем (吃了再走)', '也': 'даже (一點也不)', '真': 'настоящий', '太': 'очень (太好了)', '只': 'счётное для животных (zhī)',
    '該': 'этот (книжное)', '行': 'идти; ряд (háng)', '當': 'когда (當…的時候)', '算': 'считаться; ладно уж (算了)', '可能': 'возможный',
    '樣子': 'похоже, будто', '東西': 'вещь, штука; еда (吃東西)', '事': 'случай, происшествие', '家': 'специалист (作家 писатель)', '從來': 'всегда (從來都)',
    '覺得': 'чувствовать', '感覺': 'ощущение', '帶': 'вести (кого-то); пояс', '送': 'провожать', '請': 'приглашать; угощать', '麻煩': 'хлопоты',
  };
  const also = h => ALSO[h] || '';
  /** Grammar words (particles, conjunctions, modal and function adverbs): learnt better from sentences than from translations. */
  const FUNC_WORDS = new Set(['的', '了', '著', '過', '得', '地', '把', '被', '嗎', '呢', '吧', '啊', '呀', '可', '與', '而', '就', '才', '還', '再', '又',
    '都', '也', '很', '太', '真', '更', '最', '只', '在', '跟', '和', '給', '對', '讓', '從', '到', '往', '向', '比', '會', '能', '要', '想', '可以', '應該',
    '該', '一定', '可能', '已經', '就是', '還是', '而且', '所以', '因為', '如果', '但是', '可是', '然後', '不過', '只是', '其實', '另外', '並', '卻', '竟然',
    '恐怕', '難道', '原來', '終於', '一直', '總是', '常常', '馬上', '剛', '剛才', '才能', '至少', '從來', '本來', '而已', '一下', '一點', '有點', '吧', '著呢']);
  function isFunctionWord(h) {
    if (FUNC_WORDS.has(h)) return true;
    const r = lookupRow(h);
    if (!r) return false;
    const t = ((r[6] || '') + ' ' + (r[3] || '').split('\n')[0]).toLowerCase();
    return /(частица|\(союз\)|\(предлог\)|служебн|модальн|послелог|^союз|^предлог)/.test(t);
  }
  /** Full, natural sentences for cards: "Я пойду прямо сейчас." rather than dictionary phrases like 自由讓與. */
  // a careful translation starts with a capital letter; dictionary phrases ("вот это здорово!, вот подвезло!") do not
  const isSentence = e => /^[«"]?[А-ЯЁ]/.test(e[2] || '') && !/!,/.test(e[2]) && !/\.\.\.|…/.test(e[0]);
  function sentences(hanzi, fits) {
    const ex = examples(hanzi).filter(e => e[0].includes(hanzi) && isSentence(e));
    if (!fits) return ex;
    return ex.map((e, i) => [e, (fits(e[0]) ? 0 : 10) + (e[3] || 0) + i / 100]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  }

  /* Every sentence of the corpus where the word stands as a word of its own (not only the few filed under it):
     gives exercises far more sentences to choose from. */
  let corpus = null;
  const withCache = new Map();
  function sentencesWith(hanzi) {
    if (withCache.has(hanzi)) return withCache.get(hanzi);
    if (!corpus) {
      const seen = new Set();
      corpus = [];
      const add = e => { if (!seen.has(e[0]) && isSentence(e)) { seen.add(e[0]); corpus.push(e); } };
      for (const list of Object.values(window.BUBU_EXAMPLES || {})) list.forEach(add);
      // lines of the stories and of the grammar drills: written for a learner, so they come first
      const own = [];
      for (const st of window.BUBU_STORIES || []) for (const [zh, py, ru] of st.lines) own.push([zh, py, ru, 1]);
      for (const t of window.BUBU_GRAMMAR || []) for (const [zh, py, ru] of t.items) own.push([zh, py, ru, 1]);
      const before = corpus.length;
      own.forEach(add);
      corpus = [...corpus.slice(before), ...corpus.slice(0, before)];
    }
    const out = corpus.filter(e => e[0].includes(hanzi) && segment(e[0]).some(t => t.word && t.text === hanzi));
    withCache.set(hanzi, out);
    return out;
  }

  /** Text safe for tests: no Chinese characters (they would give the answer away). */
  function noHan(t) {
    return String(t || '').replace(/[(（][^)）]*\p{Script=Han}[^)）]*[)）]/gu, '').replace(/\p{Script=Han}+/gu, '').replace(/\s{2,}/g, ' ').replace(/\s+([,;.!?])/g, '$1').replace(/[—–-]\s*$/, '').trim();
  }
  function shortMeaning(r) {
    if (!r) return '';
    if (MAIN[r[0]]) return MAIN[r[0]];
    const learner = cleanMain(r[6]);
    if (learner) return learner;
    for (const line of (r[3] || '').split('\n')) { const m = cleanMain(line); if (m) return m; }
    return englishMain(r[4], 0);
  }
  /* CEDICT often says "variant of 臺灣|台湾[Tai2 wan1]" or "see 差點": follow the reference. */
  function englishMain(en, depth) {
    const first = (en || '').split(/;\s*/)[0];
    const ref = first.match(/^(?:old |archaic |erhua )?(?:variant of|see(?: also)?|same as|abbr\. for|also written) (\p{Script=Han}+)/u);
    if (ref && depth < 2) {
      const t = lookupRow(ref[1]);
      if (t) return t[3] || t[6] ? shortMeaning(t) : englishMain(t[4], depth + 1);
    }
    if (ref) return '';
    return first.replace(/\p{Script=Han}+(\|\p{Script=Han}+)?/gu, '').replace(/\[[^\]]*\]/g, '').replace(/\s*\([^)]*\)/g, '').replace(/\s{2,}/g, ' ').trim();
  }
  const meanings = r => (r[3] ? r[3].split('\n') : r[4] ? r[4].split(/;\s*/).slice(0, 5) : []);
  const isEnglish = r => !r[3] && !!r[4];

  function score(r, i) {
    // everyday words first: lower TOCFL level, then more frequent, then words with Russian, then short words
    let s = 900 - levelOf(r) * 110 + (r[3] ? 60 : 0) - r[0].length * 12;
    const f = i == null ? undefined : freq.get(i);
    if (f !== undefined) s += Math.max(0, 100 - f / 10);
    return s;
  }

  /* Everyday reading of characters that have several (和 is hé, not hàn) when no pinyin is given. */
  const PREFER = { '和': 'he', '著': 'zhe', '得': 'de', '了': 'le', '長': 'chang', '行': 'xing', '還': 'hai', '為': 'wei', '都': 'dou', '覺': 'jue',
    '樂': 'le', '重': 'zhong', '好': 'hao', '只': 'zhi', '少': 'shao', '便': 'bian', '要': 'yao', '會': 'hui', '種': 'zhong', '數': 'shu', '空': 'kong',
    '中': 'zhong', '看': 'kan', '差': 'cha', '發': 'fa', '假': 'jia', '相': 'xiang', '分': 'fen', '當': 'dang', '應': 'ying', '地': 'di', '過': 'guo',
    '沒': 'mei', '個': 'ge', '的': 'de', '那': 'na', '哪': 'na', '說': 'shuo', '大': 'da', '一': 'yi', '不': 'bu', '教': 'jiao', '睡覺': 'shuijiao' };
  /** Best dictionary row for a word (trad or simplified). */
  function lookup(hanzi, pinyin) {
    if (!rows) return null;
    const ids = index.get(hanzi);
    if (!ids) return null;
    let best = null, bs = -1e9;
    const want = pinyin ? Pinyin.plain(pinyin).replace(/[^a-zü]/g, '') : '';
    for (const i of ids) {
      const r = rows[i];
      let s = score(r);
      if (want && Pinyin.plain(r[2]).replace(/[^a-zü]/g, '') === want) s += 5000;
      if (r[0] === hanzi) s += 500;
      if (!want && PREFER[hanzi] && Pinyin.plain(r[2]) === PREFER[hanzi]) s += 3000;
      if (s > bs) { bs = s; best = i; }
    }
    return best;
  }
  const lookupRow = (h, p) => { const i = lookup(h, p); return i == null ? null : rows[i]; };
  const all = hanzi => (index?.get(hanzi) || []).map(i => rows[i]);

  /* ---------- search ---------- */
  function search(q, limit = 60) {
    if (!rows) return [];
    q = q.trim();
    if (!q) return [];
    const out = [];
    const push = (i, s) => out.push([i, s]);

    if (hasHan(q)) {
      const exact = index.get(q) || [];
      exact.forEach(i => push(i, 1e6 + score(rows[i], i)));
      const seen = new Set(exact);
      for (let i = 0; i < rows.length && out.length < 600; i++) {
        if (seen.has(i)) continue;
        const r = rows[i];
        const pos = Math.min(...[r[0].indexOf(q), r[1] ? r[1].indexOf(q) : -1].filter(x => x >= 0), Infinity);
        if (pos !== Infinity) push(i, (pos === 0 ? 5000 : 2000) + score(r, i) - r[0].length * 20);
      }
    } else if (/[а-яё]/i.test(q)) {
      ensureMain();
      const ql = q.toLowerCase().replace(/ё/g, 'е');
      const re = new RegExp('(^|[\\s,;(«"-])' + ql.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      for (let i = 0; i < rows.length; i++) {
        const t = ruIndex[i];
        const m = mainIndex[i];
        if (!t && !m) continue;
        const pos = Math.min(...[t.indexOf(ql), m ? m.indexOf(ql) : -1].filter(x => x >= 0), Infinity);
        if (pos === Infinity) continue;
        const first = t.split('\n')[0];
        const main = mainIndex[i] || '';
        let s = score(rows[i], i);
        // the word's main meaning matters most: «привет» → 你好 before words that only mention it
        if (main === ql || main.startsWith(ql + ',') || main.startsWith(ql + ' (')) s += 10000;
        else if (re.test(main)) s += 6000;
        else if (first === ql || first.startsWith(ql + ',') || first.startsWith(ql + ';')) s += 3000;
        else if (re.test(first)) s += 1500;
        else if (re.test(t)) s += 600;
        s -= Math.min(pos, 200);
        push(i, s);
      }
    } else {
      const toned = /[1-5]|[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i.test(q);
      const wantMarked = toned ? Pinyin.normalize(q).toLowerCase().replace(/\s+/g, '') : '';
      const p = Pinyin.plain(Pinyin.normalize(q)).replace(/[^a-zü]/g, '').replace(/ü/g, 'v');
      if (!p) return [];
      for (let i = 0; i < rows.length; i++) {
        const t = pyIndex[i];
        if (!t || !t.startsWith(p)) continue;
        let s = score(rows[i], i) + (t === p ? 3000 : 1000 - (t.length - p.length) * 40);
        if (wantMarked && rows[i][2].toLowerCase().replace(/\s+/g, '') .startsWith(wantMarked)) s += 2000;
        push(i, s);
      }
    }
    out.sort((a, b) => b[1] - a[1]);
    const seen = new Set();
    const res = [];
    for (const [i] of out) {
      const r = rows[i];
      const key = r[0] + '|' + r[2].toLowerCase().replace(/[^a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/g, '');
      const same = r[0] + '#' + (r[3] || r[4] || '').slice(0, 80); // two readings with one identical translation
      if (seen.has(key) || seen.has(same)) continue;
      seen.add(key);
      seen.add(same);
      res.push(i);
      if (res.length >= limit) break;
    }
    return res;
  }

  /* ---------- segmentation (forward maximum matching) ---------- */
  // everyday words missing from the core dictionary; without them 不知道 would split as 不知 + 道
  // names and places from the stories: [pinyin, Russian]
  const NAMES = {
    '小美': ['Xiǎoměi', 'Сяомэй (имя)'], '九份': ['Jiǔfèn', 'Цзюфэнь (горный городок)'], '瑞芳': ['Ruìfāng', 'Жуйфан (город)'],
    '士林': ['Shìlín', 'Шилинь (район Тайбэя)'], '淡水': ['Dànshuǐ', 'Даньшуй (городок у моря)'], '台南': ['Táinán', 'Тайнань (город)'],
    '台北': ['Táiběi', 'Тайбэй'], '台語': ['Táiyǔ', 'тайваньский язык'], '悠遊卡': ['Yōuyóukǎ', 'проездная карта Тайбэя'],
    '健保卡': ['jiànbǎokǎ', 'карточка медстраховки'], '俄文': ['Éwén', 'русский язык'], '芋圓': ['yùyuán', 'шарики из таро'], '學姊': ['xuéjiě', 'старшекурсница'],
  };
  // everyday words missing from the core dictionary: [pinyin, Russian]
  const WORDS = {
    '不知道': ['bù zhīdào', 'не знать'], '不認識': ['bú rènshì', 'не знать (кого-то)'], '不喜歡': ['bù xǐhuān', 'не нравится'],
    '每天': ['měi tiān', 'каждый день'], '那天': ['nà tiān', 'в тот день'], '這天': ['zhè tiān', 'в этот день'], '找不到': ['zhǎobúdào', 'не найти'],
  };
  const SEG_EXTRA = new Set(['沒關係', '不客氣', ...Object.keys(WORDS), ...Object.keys(NAMES)]);
  // rare words that swallow common ones: 看台|灣 instead of 看|台灣, 都會 "metropolis" instead of 都|會
  const SEG_SKIP = new Set(['看台', '都會']);
  // a word that must not be taken when the next character belongs to the following word: 十分|鐘 → 十|分鐘
  const SEG_NOT_BEFORE = { '十分': '鐘', '天天': '氣', '在家': '鄉', '回信': '封', '在世': '界', '老公': '寓', '紅燈': '籠', '一家': '人', '天上': '班', '把手': '機錶套', '最好': '吃喝看聽玩' };
  function segment(text) {
    const chars = [...text];
    const out = [];
    let i = 0, plain = '';
    const flush = () => { if (plain) { out.push({ text: plain }); plain = ''; } };
    while (i < chars.length) {
      if (!isHan(chars[i])) { plain += chars[i++]; continue; }
      flush();
      let found = null;
      for (let n = Math.min(8, chars.length - i); n >= 1; n--) {
        const piece = chars.slice(i, i + n).join('');
        if (n > 1 && !chars.slice(i, i + n).every(isHan)) continue;
        if (SEG_NOT_BEFORE[piece] && SEG_NOT_BEFORE[piece].includes(chars[i + n])) continue;
        if ((index?.has(piece) && !SEG_SKIP.has(piece)) || SEG_EXTRA.has(piece)) { found = piece; break; }
      }
      const w = found || chars[i];
      out.push({ text: w, word: true, row: found ? lookup(found) : null });
      i += [...w].length;
    }
    flush();
    return out;
  }

  /* ---------- examples ---------- */
  /** Examples sorted from easiest. Each is [zh, pinyin, ru, level]; level = hardest other word (TOCFL 1–7, 8 = outside the list).
      By default only sentences no harder than the word's own level + 1 are returned. */
  function examples(hanzi, { all = false } = {}) {
    const ex = window.BUBU_EXAMPLES?.[hanzi] || [];
    if (all) return ex;
    const lvl = lookupRow(hanzi)?.[5] || 6;
    return ex.filter(e => (e[3] ?? 0) <= Math.max(2, lvl + 1));
  }

  /* ---------- character breakdown ---------- */
  // Russian names for components that are rarely words on their own (radical forms etc.)
  const COMP = {
    '亻': 'человек', '人': 'человек', '入': 'входить', '儿': 'ноги, сын', '彳': 'шаг', '辶': 'идти, путь', '⻌': 'идти, путь', '廴': 'шагать',
    '氵': 'вода', '水': 'вода', '冫': 'лёд', '火': 'огонь', '灬': 'огонь', '扌': 'рука', '手': 'рука', '又': 'рука, снова',
    '寸': 'вершок, рука', '爫': 'когти', '⺈': 'нож', '刂': 'нож', '刀': 'нож', '忄': 'сердце', '心': 'сердце', '⺗': 'сердце',
    '讠': 'речь', '訁': 'речь', '言': 'речь', '口': 'рот', '囗': 'ограда', '宀': 'крыша', '冖': 'покров', '广': 'навес', '厂': 'утёс',
    '艹': 'трава', '⺾': 'трава', '竹': 'бамбук', '⺮': 'бамбук', '木': 'дерево', '禾': 'злаки', '米': 'рис', '糹': 'шёлк, нить',
    '纟': 'шёлк, нить', '糸': 'шёлк, нить', '釒': 'металл', '钅': 'металл', '金': 'золото, металл', '飠': 'еда', '饣': 'еда', '食': 'еда',
    '礻': 'алтарь, дух', '示': 'показывать, алтарь', '衤': 'одежда', '衣': 'одежда', '阝': 'холм / город', '⻏': 'город', '⻖': 'холм',
    '月': 'луна / плоть', '⺼': 'плоть', '日': 'солнце', '目': 'глаз', '罒': 'сеть', '⺲': 'сеть', '耂': 'старый', '疒': 'болезнь',
    '尸': 'тело', '彡': 'узор, волосы', '犭': 'зверь', '豸': 'зверь', '牜': 'корова', '牛': 'корова', '王': 'нефрит, ван', '⺩': 'нефрит',
    '玉': 'нефрит', '钅': 'металл', '车': 'повозка', '車': 'повозка', '貝': 'раковина, деньги', '贝': 'раковина, деньги', '頁': 'голова',
    '页': 'голова', '足': 'нога', '⻊': 'нога', '走': 'идти', '雨': 'дождь', '⻗': 'дождь', '門': 'дверь', '门': 'дверь', '戶': 'дверь',
    '户': 'дверь', '女': 'женщина', '子': 'ребёнок', '土': 'земля', '士': 'учёный, воин', '山': 'гора', '石': 'камень', '田': 'поле',
    '力': 'сила', '工': 'работа', '大': 'большой', '小': 'маленький', '⺌': 'маленький', '⺍': 'маленький', '一': 'один', '二': 'два',
    '十': 'десять', '八': 'восемь', '丷': 'восемь', '丶': 'точка', '丿': 'откидная черта', '乙': 'изгиб', '乚': 'крюк', '亅': 'крюк',
    '丨': 'вертикаль', '亠': 'крышка', '冂': 'рамка', '凵': 'ящик', '匚': 'короб', '卜': 'гадать', '卩': 'печать', '⺋': 'печать',
    '厶': 'личный', '夂': 'идти медленно', '夕': 'вечер', '幺': 'крошечный', '弓': 'лук', '戈': 'алебарда', '斤': 'топор', '方': 'квадрат',
    '欠': 'зевать, недоставать', '止': 'стоп', '歹': 'смерть', '殳': 'оружие', '毛': 'шерсть', '气': 'пар', '爪': 'когти', '父': 'отец',
    '片': 'щепка', '犬': 'собака', '瓦': 'черепица', '甘': 'сладкий', '生': 'жить', '用': 'использовать', '白': 'белый', '皮': 'кожа',
    '皿': 'чаша', '矢': 'стрела', '立': 'стоять', '缶': 'кувшин', '网': 'сеть', '羊': 'баран', '⺶': 'баран', '羽': 'перо', '老': 'старый',
    '而': 'и, но', '耳': 'ухо', '肉': 'мясо', '臣': 'чиновник', '自': 'сам', '至': 'достигать', '舌': 'язык', '舟': 'лодка', '色': 'цвет',
    '虍': 'тигр', '虫': 'насекомое', '血': 'кровь', '行': 'идти', '西': 'запад', '覀': 'накрывать', '見': 'видеть', '见': 'видеть',
    '角': 'рог', '谷': 'долина', '豆': 'бобы', '赤': 'красный', '身': 'тело', '辛': 'горький', '辰': 'утро', '酉': 'кувшин вина',
    '里': 'деревня', '長': 'длинный', '长': 'длинный', '隹': 'короткохвостая птица', '青': 'зелёный, синий', '非': 'не', '面': 'лицо',
    '革': 'кожа', '音': 'звук', '風': 'ветер', '风': 'ветер', '飛': 'летать', '首': 'голова', '香': 'аромат', '馬': 'лошадь', '马': 'лошадь',
    '骨': 'кость', '高': 'высокий', '鬼': 'дух', '魚': 'рыба', '鱼': 'рыба', '鳥': 'птица', '鸟': 'птица', '黑': 'чёрный', '鼻': 'нос',
    '齒': 'зуб', '龍': 'дракон', '巾': 'платок', '干': 'щит, сухой', '己': 'сам', '已': 'уже', '巳': 'змея (знак)', '彐': 'свинья (голова)',
    '⺕': 'рука', '廾': 'две руки', '弋': 'стрела', '攵': 'бить, действие', '攴': 'бить', '文': 'письмо', '斗': 'ковш', '无': 'нет',
    '曰': 'говорить', '比': 'сравнивать', '氏': 'род', '爻': 'пересечение', '爿': 'доска', '牙': 'зуб', '玄': 'тёмный', '瓜': 'дыня',
    '疋': 'штука ткани', '癶': 'шагать', '矛': 'копьё', '禸': 'след', '穴': 'пещера', '聿': 'кисть', '臼': 'ступа', '艮': 'стойкий',
    '襾': 'накрывать', '谷': 'долина', '豕': 'свинья', '邑': 'город', '采': 'собирать', '阜': 'холм', '隶': 'догонять', '韋': 'кожа',
    '韭': 'лук-порей', '鬥': 'бороться', '鬯': 'вино', '鬲': 'котёл', '麥': 'пшеница', '麻': 'конопля', '黃': 'жёлтый', '黍': 'просо',
    '黹': 'вышивка', '黽': 'лягушка', '鼎': 'треножник', '鼓': 'барабан', '鼠': 'мышь', '齊': 'ровный', '龜': 'черепаха', '龠': 'флейта',
    '兀': 'высокий и плоский', '屮': 'росток', '川': 'река', '巛': 'река', '工': 'работа', '尢': 'хромой', '夊': 'идти медленно',
    '儿': 'ноги', '几': 'столик', '匕': 'ложка', '勹': 'обёртывать', '冖': 'покров', '凡': 'обычный', '乃': 'и вот', '也': 'тоже',
    '亡': 'погибать', '才': 'талант', '及': 'достигать', '于': 'в, на', '兑': 'обменивать', '各': 'каждый', '令': 'приказ', '今': 'сейчас',
    '者': 'тот, кто', '圭': 'нефритовая табличка', '寺': 'храм', '肖': 'похожий', '咅': 'плевать', '是': 'быть', '舛': 'противоречие',
  };

  /** IDS string → list of component characters (skips structure symbols ⿰⿱… and unknowns). */
  function parts(ch) {
    const d = window.BUBU_CHARS?.[ch];
    if (!d || !d[0]) return [];
    return [...d[0]].filter(c => !/[⿰-⿻？]/.test(c) && c !== ch);
  }
  const radical = ch => window.BUBU_CHARS?.[ch]?.[1] || '';

  function compMeaning(c) {
    if (COMP[c]) return COMP[c];
    const r = lookupRow(c);
    return r ? shortMeaning(r, 26) : '';
  }

  /** For each character of a word: [{ch, pinyin, meaning, parts:[{ch, meaning}]}] */
  function breakdown(word) {
    return [...word].filter(isHan).map(ch => {
      const r = lookupRow(ch);
      return {
        ch,
        pinyin: r ? r[2] : '',
        meaning: r ? shortMeaning(r, 40) : '',
        parts: parts(ch).map(p => ({ ch: p, meaning: compMeaning(p) })),
      };
    });
  }

  /* ---------- similar-looking characters ---------- */
  // classic confusable groups (traditional forms)
  const CONFUSABLE = [
    '已己巳', '買賣', '未末', '土士', '人入八', '天夫夭', '日曰', '甲由申田', '刀力', '大太犬', '王玉主', '侯候', '鳥烏島',
    '戊戌戍戎', '千干于午牛', '斤斥', '析折', '晴睛清請情精', '辦辨辯瓣', '問間聞閒', '休體', '住往注', '旦且', '今令', '免兔',
    '叫叶', '活話', '冒昌', '早旱', '白百自', '目且', '貝見', '兩雨', '找我', '那哪', '他她它', '的得地', '再在', '做作',
    '紅江', '對樹', '幾機', '說話', '讀賣續', '時詩', '等待', '朋明', '喝渴', '睡錘', '晚免', '張長', '還環', '進近', '洗先',
    '坐座', '帶常', '電雷', '題提', '後候', '慢漫', '跑抱', '熱熟', '聽廳', '準淮', '歲成', '母每', '風鳳', '房防訪放',
  ];
  function confusableGroupsFor(hanzi) {
    return CONFUSABLE.filter(g => [...hanzi].some(c => g.includes(c)));
  }

  return {
    load, loadExtra, ready, row, lookup, lookupRow, all, search, segment, examples,
    shortMeaning, cleanMain, MAIN, NAMES, WORDS, noHan, also, isFunctionWord, isSentence, sentences, sentencesWith, meanings, isEnglish, breakdown, parts, radical, compMeaning, CONFUSABLE, confusableGroupsFor,
    isHan, hasHan, loadScript,
    get size() { return rows ? rows.length : 0; },
    get extraLoaded() { return extraLoaded; },
  };
})();
