/* Pinyin utilities: numbered → tone marks, splitting into syllables with tones. */
const Pinyin = (() => {
  const MARKS = { '\u0304': 1, '\u0301': 2, '\u030C': 3, '\u0300': 4 };
  const DIAERESIS = '\u0308';
  const TONED = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', 'ü': 'ǖǘǚǜ' };

  /** Put a tone mark on one syllable: ("hao", 3) → "hǎo". */
  function markSyllable(syl, tone) {
    const s = syl.replace(/u:/gi, m => (m[0] === 'U' ? 'Ü' : 'ü')).replace(/v/g, 'ü').replace(/V/g, 'Ü');
    if (!tone || tone === 5 || tone === 0) return s;
    const low = s.toLowerCase();
    let idx = -1;
    if (low.includes('a')) idx = low.indexOf('a');
    else if (low.includes('e')) idx = low.indexOf('e');
    else if (low.includes('ou')) idx = low.indexOf('o');
    else {
      for (let i = low.length - 1; i >= 0; i--) {
        if ('aeiouü'.includes(low[i])) { idx = i; break; }
      }
    }
    if (idx < 0) return s;
    let mark = TONED[low[idx]][tone - 1];
    if (s[idx] !== low[idx]) mark = mark.toUpperCase();
    return s.slice(0, idx) + mark + s.slice(idx + 1);
  }

  /** "ni3 hao3" / "ni3hao3" / "lv4" → "nǐ hǎo" / "nǐhǎo" / "lǜ". Already-marked text passes through. */
  function normalize(text) {
    return String(text || '')
      .trim()
      .replace(/([a-zA-ZüÜ:]+)([0-5])/g, (_, syl, t) => markSyllable(syl, +t))
      .replace(/\s+/g, ' ');
  }

  // A syllable = optional initial + final. Alternation order matters (longer finals first).
  const SYL_RE = /(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:iang|iong|uang|ang|eng|ing|ong|ian|iao|uai|uan|üan|ai|ei|ao|ou|an|en|in|un|ün|ia|ie|iu|ua|uo|ui|üe|ue|er|a|o|e|i|u|ü)/y;

  /**
   * Split marked pinyin into pieces: [{text, tone}] where tone is 1–5 for syllables
   * and null for anything else (spaces, punctuation, unknown letters).
   */
  function syllables(text) {
    const chars = [];
    for (const c of String(text || '').normalize('NFD')) {
      const last = chars[chars.length - 1];
      if (MARKS[c] && last) { last.tone = MARKS[c]; last.orig += c; continue; }
      if (c === DIAERESIS && last) { last.base = 'ü'; last.orig += c; continue; }
      const low = c.toLowerCase();
      chars.push({ orig: c, base: low.length === 1 ? low : '?', tone: 0 });
    }
    const base = chars.map(c => c.base).join('');
    const out = [];
    let sep = '';
    let i = 0;
    while (i < base.length) {
      SYL_RE.lastIndex = i;
      const m = SYL_RE.exec(base);
      if (m && m[0].length) {
        if (sep) { out.push({ text: sep.normalize('NFC'), tone: null }); sep = ''; }
        const seg = chars.slice(i, i + m[0].length);
        out.push({
          text: seg.map(c => c.orig).join('').normalize('NFC'),
          tone: Math.max(...seg.map(c => c.tone)) || 5,
        });
        i += m[0].length;
      } else {
        sep += chars[i].orig;
        i++;
      }
    }
    if (sep) out.push({ text: sep.normalize('NFC'), tone: null });
    return out;
  }

  /* ---------- zhuyin (bopomofo) ---------- */
  const ZY_INIT = { b: 'ㄅ', p: 'ㄆ', m: 'ㄇ', f: 'ㄈ', d: 'ㄉ', t: 'ㄊ', n: 'ㄋ', l: 'ㄌ', g: 'ㄍ', k: 'ㄎ', h: 'ㄏ',
    j: 'ㄐ', q: 'ㄑ', x: 'ㄒ', zh: 'ㄓ', ch: 'ㄔ', sh: 'ㄕ', r: 'ㄖ', z: 'ㄗ', c: 'ㄘ', s: 'ㄙ' };
  const ZY_FINAL = { a: 'ㄚ', o: 'ㄛ', e: 'ㄜ', ai: 'ㄞ', ei: 'ㄟ', ao: 'ㄠ', ou: 'ㄡ', an: 'ㄢ', en: 'ㄣ', ang: 'ㄤ', eng: 'ㄥ',
    er: 'ㄦ', i: 'ㄧ', u: 'ㄨ', 'ü': 'ㄩ', ia: 'ㄧㄚ', ie: 'ㄧㄝ', iao: 'ㄧㄠ', iu: 'ㄧㄡ', ian: 'ㄧㄢ', in: 'ㄧㄣ',
    iang: 'ㄧㄤ', ing: 'ㄧㄥ', iong: 'ㄩㄥ', ua: 'ㄨㄚ', uo: 'ㄨㄛ', uai: 'ㄨㄞ', ui: 'ㄨㄟ', uan: 'ㄨㄢ', un: 'ㄨㄣ',
    uang: 'ㄨㄤ', ong: 'ㄨㄥ', 'üe': 'ㄩㄝ', 'üan': 'ㄩㄢ', 'ün': 'ㄩㄣ' };
  const ZY_YW = { yi: 'i', ya: 'ia', ye: 'ie', yao: 'iao', you: 'iu', yan: 'ian', yin: 'in', yang: 'iang', ying: 'ing',
    yong: 'iong', yu: 'ü', yue: 'üe', yuan: 'üan', yun: 'ün', wu: 'u', wa: 'ua', wo: 'uo', wai: 'uai', wei: 'ui',
    wan: 'uan', wen: 'un', wang: 'uang', weng: 'ong' };
  const ZY_TONE = { 1: '', 2: 'ˊ', 3: 'ˇ', 4: 'ˋ', 5: '' };

  /** Strip tone marks: "Nǚ'ér" → "nüer". */
  function plain(text) {
    return String(text || '').normalize('NFD').replace(/[\u0300-\u0304\u030C]/g, '').normalize('NFC').toLowerCase();
  }

  function syllableToZhuyin(text, tone) {
    let s = plain(text);
    let out = '';
    if (s === 'er') out = 'ㄦ';
    else if (ZY_YW[s]) out = ZY_FINAL[ZY_YW[s]] || '';
    else {
      const m = s.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])?(.*)$/);
      const ini = m[1] || '';
      let fin = m[2];
      if ('jqx'.includes(ini) && ini && fin.startsWith('u')) fin = 'ü' + fin.slice(1);
      if (['zh', 'ch', 'sh', 'r', 'z', 'c', 's'].includes(ini) && fin === 'i') fin = '';
      if (fin && !ZY_FINAL[fin]) return text; // unknown: leave as is
      out = (ZY_INIT[ini] || '') + (fin ? ZY_FINAL[fin] : '');
    }
    if (!out) return text;
    return tone === 5 ? '˙' + out : out + ZY_TONE[tone];
  }

  function toZhuyin(pinyin) {
    return syllables(pinyin).filter(s => s.tone).map(s => syllableToZhuyin(s.text, s.tone)).join(' ');
  }

  /** Tone sequence of a word, e.g. "nǐ hǎo" → [3, 3]. */
  function tones(pinyin) {
    return syllables(pinyin).filter(s => s.tone).map(s => s.tone);
  }

  return { normalize, syllables, markSyllable, plain, toZhuyin, tones };
})();

if (typeof module !== 'undefined') module.exports = Pinyin;
