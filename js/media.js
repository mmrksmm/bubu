/* Speech (Web Speech API, Taiwan Mandarin preferred) and stroke drawing (Hanzi Writer). */
const Speech = (() => {
  const synth = window.speechSynthesis;
  let voices = [];

  function refresh() {
    if (!synth) return;
    voices = synth.getVoices().filter(v => {
      const l = v.lang.toLowerCase().replace('_', '-');
      // zh-HK / yue are Cantonese — not useful for Mandarin
      return (l.startsWith('zh') || l.startsWith('cmn')) && !l.includes('hk') && !l.includes('yue') && !/cantonese|粵|粤/i.test(v.name);
    });
    // Taiwan first, then any Mandarin
    voices.sort((a, b) => rank(b) - rank(a));
  }
  function rank(v) {
    const l = v.lang.toLowerCase();
    return (l.includes('tw') ? 10 : 0) + (v.localService ? 1 : 0) + (/natural|neural|online/i.test(v.name) ? 2 : 0);
  }
  if (synth) {
    refresh();
    synth.addEventListener?.('voiceschanged', refresh);
  }

  const available = () => !!synth && voices.length > 0;
  const list = () => voices;

  function pick() {
    const want = Store.settings().voice;
    return voices.find(v => v.voiceURI === want) || voices[0];
  }

  function speak(text, slow = false, onEnd = null) {
    if (!available() || !text) return false;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = pick();
    u.voice = v;
    u.lang = v.lang;
    u.rate = slow ? 0.55 : Store.settings().rate || 0.9;
    if (onEnd) { u.onend = () => onEnd(true); u.onerror = () => onEnd(false); }
    synth.speak(u);
    return true;
  }

  return { speak, available, list, refresh };
})();

const Strokes = (() => {
  const BUNDLES = 64; // must match tools/build_data.py
  const cache = {};
  // data/strokes/sNN.js calls this with a group of characters
  window.BUBU_STROKES = group => Object.assign(cache, group);

  async function load(ch) {
    if (cache[ch]) return cache[ch];
    const k = String(ch.codePointAt(0) % BUNDLES).padStart(2, '0');
    await Dict.loadScript(`data/strokes/s${k}.js`);
    if (!cache[ch]) throw new Error('no stroke data');
    return cache[ch];
  }

  async function lib() {
    if (window.HanziWriter) return window.HanziWriter;
    await Dict.loadScript('vendor/hanzi-writer.min.js');
    return window.HanziWriter;
  }

  async function has(ch) {
    try { await load(ch); return true; } catch { return false; }
  }

  function colors() {
    const cs = getComputedStyle(document.documentElement);
    return {
      ink: cs.getPropertyValue('--ink').trim() || '#3d2c2a',
      tomato: cs.getPropertyValue('--tomato').trim() || '#ec6446',
      faint: cs.getPropertyValue('--paper-2').trim() || '#f3e8d6',
      mint: cs.getPropertyValue('--t2').trim() || '#2b9563',
    };
  }

  /** Create a writer inside el. mode: 'show' (animate) | 'quiz'. */
  async function create(el, ch, opts = {}) {
    const HW = await lib();
    const size = el.clientWidth || 260;
    const c = colors();
    return HW.create(el, ch, {
      width: size, height: size, padding: Math.round(size * 0.06),
      showCharacter: opts.showCharacter ?? false,
      showOutline: opts.showOutline ?? false,
      strokeColor: c.ink, radicalColor: c.tomato, outlineColor: c.faint,
      highlightColor: c.tomato, drawingColor: c.ink, drawingWidth: Math.max(14, size / 16),
      strokeAnimationSpeed: 1.4, delayBetweenStrokes: 180,
      showHintAfterMisses: opts.hintAfter ?? 3, highlightOnComplete: true,
      charDataLoader: (char, onLoad, onError) => { load(char).then(onLoad, onError); },
    });
  }

  return { load, has, create, lib };
})();
