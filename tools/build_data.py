#!/usr/bin/env python3
"""
Build the data files used by Bùbù (data/*.js) from open sources.

Sources (paths are passed on the command line, see --help):
  --tocfl     tocfl_words.json         TOCFL 2022 word list, one JSON object per line
                                       (github.com/PSeitz/tocfl)
  --bkrs      words.json               BKRS translations + examples for HSK words
                                       (github.com/yungscientist/hanyu-screensaver, Resources/words.json)
  --cedict    all.js                   CC-CEDICT as JSON (github.com/edvardsr/cc-cedict, data/all.js)
  --mmah      dictionary.txt           Make Me a Hanzi character decompositions
  --strokes   hanzi-writer-data dir    per-character stroke JSON (npm: hanzi-writer-data)
  --dabkrs    dabkrs_*.gz (optional)   full BKRS dump from bkrs.info; adds Russian for every word it knows

Output (all plain <script>-loadable JS, so the app also works from file://):
  data/tocfl.js     TOCFL levels and word order for ready-made decks
  data/dict.js      dictionary rows [trad, simp, pinyin, ru, en, level, main]
  data/examples.js  example sentences {trad word: [[zh, pinyin, ru], ...]}
  data/chars.js     character decompositions {char: [ids, radical]}
  data/strokes/XXXX.js  stroke data per character, loaded on demand

Only the Python standard library is used.
"""
import argparse
import gzip
import json
import os
import re
import sys
import unicodedata
from collections import defaultdict

HAN = re.compile(r'[㐀-鿿豈-﫿]')
STROKE_BUNDLES = 64  # must match js/media.js

# ---------------------------------------------------------------- pinyin
TONED = {'a': 'āáǎà', 'e': 'ēéěè', 'i': 'īíǐì', 'o': 'ōóǒò', 'u': 'ūúǔù', 'ü': 'ǖǘǚǜ'}


def mark_syllable(syl, tone):
    s = syl.replace('u:', 'ü').replace('U:', 'Ü').replace('v', 'ü')
    if tone in (0, 5):
        return s
    low = s.lower()
    if 'a' in low:
        i = low.index('a')
    elif 'e' in low:
        i = low.index('e')
    elif 'ou' in low:
        i = low.index('o')
    else:
        i = max((k for k, ch in enumerate(low) if ch in 'aeiouü'), default=-1)
    if i < 0:
        return s
    m = TONED[low[i]][tone - 1]
    if s[i] != low[i]:
        m = m.upper()
    return s[:i] + m + s[i + 1:]


def numbered_to_marked(py):
    out = []
    for tok in py.split():
        m = re.fullmatch(r"([A-Za-zü:]+)([1-5])", tok)
        out.append(mark_syllable(m.group(1), int(m.group(2))) if m else tok)
    # join syllables of one word without spaces, like dictionaries do
    return ''.join(out) if all(re.fullmatch(r"[A-Za-zü:āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜÜ]+", t) for t in out) else ' '.join(out)


# ---------------------------------------------------------------- helpers
def short(text, n):
    text = re.sub(r'\s+', ' ', text).strip()
    return text if len(text) <= n else text[: n - 1].rstrip(' ,;') + '…'


def js_dump(path, var, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf8') as f:
        f.write(f'window.{var}=')
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    print(f'  {path}: {os.path.getsize(path) / 1e6:.2f} MB')


# ---------------------------------------------------------------- loaders
def load_cedict(path):
    raw = open(path, encoding='utf8').read()
    data = json.loads(raw[raw.index('{'):].rstrip().rstrip(';'))
    rows = []
    for e in data['all']:
        trad, simp, py, en = e[0], e[1], e[2], e[3]
        if isinstance(en, list):
            en = '; '.join(x for x in en if isinstance(x, str))
        rows.append((trad, simp, py, en))
    return rows


def load_tocfl(path):
    return [json.loads(line) for line in open(path, encoding='utf8') if line.strip()]


def load_bkrs_hsk(path):
    """{simplified word: {'p': pinyin, 'm': [meanings], 'e': [[zh, py, ru], ...]}}"""
    data = json.load(open(path, encoding='utf8'))
    out = {}
    for system in data['systems'].values():
        for words in system.values():
            for w in words:
                out.setdefault(w['w'], w)
    return out


def load_dabkrs(path):
    """Minimal DSL parser for the full BKRS dump: {simplified: (pinyin, [meanings])}."""
    opener = gzip.open if path.endswith('.gz') else open
    out = {}
    with opener(path, 'rt', encoding='utf8', errors='replace') as f:
        lines = [l.rstrip('\n') for l in f]
    i = 0
    tag = re.compile(r'\[/?[a-z*][^\]]*\]')
    while i < len(lines):
        head = lines[i]
        if head and not head.startswith((' ', '\t', '#')) and HAN.search(head):
            py = lines[i + 1].strip() if i + 1 < len(lines) else ''
            body = []
            j = i + 2
            while j < len(lines) and lines[j].startswith((' ', '\t')):
                body.append(lines[j].strip())
                j += 1
            meanings = []
            for b in body:
                if '[ex]' in b or '[*]' in b:
                    continue
                t = tag.sub('', b).replace('\\[', '[').replace('\\]', ']').strip()
                if re.search('[а-яА-Я]', t):
                    meanings.append(t)
            if meanings and head not in out:
                out[head] = (tag.sub('', py).strip(), meanings[:4])
            i = j
        else:
            i += 1
    return out


# ---------------------------------------------------------------- conversion
class S2T:
    """Simplified → traditional by forward maximum matching on CC-CEDICT words."""

    def __init__(self, cedict, prefer):
        self.word = {}
        self.char = {}
        for trad, simp, py, en in cedict:
            if simp not in self.word or (trad in prefer and self.word[simp] not in prefer):
                self.word[simp] = trad
        for trad, simp, py, en in cedict:
            if len(trad) == 1 and len(simp) == 1 and 'variant' not in en and simp not in self.char:
                self.char[simp] = trad
        self.maxlen = 6

    def __call__(self, text):
        out, i = [], 0
        while i < len(text):
            for n in range(min(self.maxlen, len(text) - i), 0, -1):
                piece = text[i:i + n]
                if piece in self.word:
                    out.append(self.word[piece])
                    i += n
                    break
            else:
                out.append(self.char.get(text[i], text[i]))
                i += 1
        return ''.join(out)


# ---------------------------------------------------------------- main
LEVELS = ['Подготовительный 1', 'Подготовительный 2', 'A1 · 入門級', 'A2 · 基礎級', 'B1 · 進階級', 'B2 · 高階級', 'C · 流利級']


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--tocfl', required=True)
    ap.add_argument('--bkrs', required=True)
    ap.add_argument('--cedict', required=True)
    ap.add_argument('--mmah', required=True)
    ap.add_argument('--strokes', required=True)
    ap.add_argument('--dabkrs')
    ap.add_argument('--meanings', default=os.path.join(os.path.dirname(__file__), 'meanings_ru.tsv'),
                    help='hand-written Russian meanings: word<TAB>pinyin<TAB>meaning')
    ap.add_argument('--hsk-rus', help='learner translations for HSK words (github.com/LiudmilaLV/json_hsk, hsk.json); used as the main meaning on cards')
    ap.add_argument('--basic', default=os.path.join(os.path.dirname(__file__), 'examples_basic.tsv'),
                    help='hand-written simple sentences: word<TAB>sentence<TAB>russian')
    ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'data'))
    a = ap.parse_args()
    out = os.path.abspath(a.out)

    print('loading sources…')
    cedict = load_cedict(a.cedict)
    tocfl = load_tocfl(a.tocfl)
    bkrs = load_bkrs_hsk(a.bkrs)
    full = load_dabkrs(a.dabkrs) if a.dabkrs else {}
    print(f'  cedict {len(cedict)}, tocfl {len(tocfl)}, bkrs-hsk {len(bkrs)}, dabkrs {len(full)}')

    toc_trad = {w['text'] for w in tocfl}
    s2t = S2T(cedict, toc_trad)

    # trad → simp, from CEDICT words and characters
    t2s_word, t2s_char = {}, {}
    for trad, simp, py, en in cedict:
        t2s_word.setdefault(trad, simp)
        if len(trad) == len(simp):
            for x, y in zip(trad, simp):
                t2s_char.setdefault(x, y)

    def t2s(w):
        return t2s_word.get(w) or ''.join(t2s_char.get(c, c) for c in w)

    def ru_for(simp):
        if simp in bkrs:
            return [short(m, 140) for m in bkrs[simp]['m'][:4]]
        if simp in full:
            return [short(m, 140) for m in full[simp][1][:4]]
        return []

    en_by_trad = defaultdict(list)
    for trad, simp, py, en in cedict:
        en_by_trad[trad].append((py, en))

    rows = []          # [trad, simp, pinyin, ru, en, level]
    seen = set()       # (trad, pinyin-without-tones)
    level_of = {}

    def base(py):
        return unicodedata.normalize('NFD', py).encode('ascii', 'ignore').decode().lower().replace(' ', '')

    # 1) TOCFL words first (Taiwan readings)
    toc_order = defaultdict(list)
    for w in tocfl:
        trad, lvl = w['text'], w['tocfl_level']
        if trad in level_of:
            continue
        level_of[trad] = lvl
        simp = t2s(trad)
        ru = ru_for(simp)
        if not ru:
            for alt in w['text_alt']:
                ru = ru_for(t2s(alt))
                if ru:
                    break
        en = ''
        if not ru:
            en = short('; '.join(e for _, e in en_by_trad.get(trad, [])), 120)
        py = w['pinyin']
        rows.append([trad, simp if simp != trad else '', py, '\n'.join(ru), en, lvl])
        seen.add((trad, base(py)))
        freq = (w.get('written_per_million') or 0) + (w.get('spoken_per_million') or 0)
        toc_order[lvl].append((freq, len(rows) - 1, w.get('zhuyin', '')))

    # 2) BKRS HSK words not in TOCFL
    for simp, w in bkrs.items():
        trad = s2t(simp)
        if (trad, base(w['p'])) in seen or trad in level_of:
            continue
        seen.add((trad, base(w['p'])))
        rows.append([trad, simp if simp != trad else '', w['p'], '\n'.join(ru_for(simp)), '', 0])

    # 3) everything else from CEDICT (skip variants and most proper names)
    for trad, simp, py, en in cedict:
        if not HAN.search(trad) or re.search(r'(old |archaic |erhua )?variant of|^surname \w+$', en):
            continue
        mpy = numbered_to_marked(py)
        if (trad, base(mpy)) in seen:
            continue
        if py[:1].isupper() and trad not in level_of and simp not in full and len(trad) > 4:
            continue
        seen.add((trad, base(mpy)))
        ru = ru_for(simp)
        rows.append([trad, simp if simp != trad else '', mpy, '\n'.join(ru), '' if ru else short(en, 120), level_of.get(trad, 0)])

    print(f'  dictionary rows: {len(rows)} ({sum(1 for r in rows if r[3])} with Russian)')

    # ready-made TOCFL decks: per level, most frequent words first
    zhuyin = {}
    decks = []
    for lvl in sorted(toc_order):
        items = sorted(toc_order[lvl], key=lambda x: -x[0])
        decks.append({'level': lvl, 'name': LEVELS[lvl - 1], 'rows': [i for _, i, _ in items]})
        for _, i, zy in items:
            if zy:
                zhuyin[i] = zy

    # examples: pool every BKRS example (converted to traditional), then give each word
    # the easiest sentences that contain it. Difficulty = highest TOCFL level among the
    # other words of the sentence (words outside the TOCFL list count as 8).
    # Slogans and vulgar phrases from the dictionary that do not belong in a study app.
    skip = ('毛主席', '共產主義', '社會主義', '台灣問題', '雞很多', '割靴子', '爆菊花', '黃網站', '太錘子')
    pool = {}
    for simp, w in bkrs.items():
        for zh, py, ru in (w.get('e') or []):
            zt = s2t(zh)
            if re.search(r'[A-Za-z0-9０-９А-Яа-я]', zt) or zt in pool or any(s in zt for s in skip):
                continue
            pool[zt] = (py, short(ru, 160))
    vocab = set(r[0] for r in rows)
    # words used to split sentences: TOCFL words plus multi-character words that have Russian,
    # minus "pronoun + verb" pseudo-words like 我去 that would swallow real words
    seg_vocab = {r[0] for r in rows if r[5]} | {alt for w in tocfl for alt in w['text_alt']} | {r[0] for r in rows if r[3] and len(r[0]) > 1 and r[0][0] not in '我你妳他她它們這那'}
    maxlen = 6
    py_of = {}
    for r in rows:  # TOCFL rows come first, so Taiwan readings win
        py_of.setdefault(r[0], r[2])
    for w in tocfl:
        for alt in w['text_alt']:
            py_of.setdefault(alt, w['pinyin'])
    py_of.update({'了': 'le', '吧': 'ba', '著': 'zhe', '得': 'de', '地': 'de', '個': 'ge'})

    def segment(text):
        out, i = [], 0
        while i < len(text):
            if not HAN.match(text[i]):
                i += 1
                continue
            for n in range(min(maxlen, len(text) - i), 0, -1):
                piece = text[i:i + n]
                if n == 1 or piece in seg_vocab:
                    out.append(piece)
                    i += n
                    break
        return out

    PUNCT = {'，': ',', '。': '.', '！': '!', '？': '?', '、': ',', '：': ':', '；': ';'}

    def sentence_pinyin(text):
        out, i = [], 0
        while i < len(text):
            if not HAN.match(text[i]):
                if text[i] in PUNCT and out:
                    out[-1] += PUNCT[text[i]]
                i += 1
                continue
            for n in range(min(maxlen, len(text) - i), 0, -1):
                piece = text[i:i + n]
                if (piece in seg_vocab and piece in py_of) or n == 1:
                    out.append(py_of.get(piece, piece).replace(' ', ''))
                    i += n
                    break
        return ' '.join(out)

    own = {}
    hand_files = [f for f in (a.basic, os.path.join(os.path.dirname(__file__), 'examples_plan.tsv')) if f and os.path.exists(f)]
    for hand in hand_files:
        for line in open(hand, encoding='utf8'):
            if not line.strip() or line.startswith('#'):
                continue
            word, zt, ru = line.rstrip('\n').split('\t')
            if word not in zt:
                print('  ! example does not contain its word:', word, zt)
                continue
            pool[zt] = (sentence_pinyin(zt), ru)
            own.setdefault(word, set()).add(zt)
    print(f'  hand-written examples: {sum(len(v) for v in own.values())}')

    # difficulty levels: TOCFL words and their variant spellings, plus grammar particles and
    # common surnames that the list leaves out
    diff_level = dict(level_of)
    for w in tocfl:
        for alt in w['text_alt']:
            diff_level.setdefault(alt, w['tocfl_level'])
    for c in '了吧呢啊嗎著的得地喔啦呀':
        diff_level[c] = 1
    for c in '王李張陳林黃':
        diff_level[c] = 1

    def char_level(c):
        return diff_level.get(c, 8)

    by_word = defaultdict(list)
    for zt, (py, ru) in pool.items():
        toks = segment(zt)
        levels = [diff_level[t] if t in diff_level else max((char_level(c) for c in t), default=8) for t in toks]
        for k, t in enumerate(toks):
            others = levels[:k] + levels[k + 1:]
            diff = max(others) if others else 0
            by_word[t].append((0 if zt in own.get(t, ()) else 1, diff, len(zt), zt, py, ru))
    examples = {}
    for trad, items in by_word.items():
        if trad not in vocab:
            continue
        items.sort()
        items.sort(key=lambda x: (x[1] > max(2, level_of.get(trad, 6) + 1), x[0], x[1], x[2]))
        examples[trad] = [[zt, py, ru, diff] for _, diff, _, zt, py, ru in items[:4]]
    print(f'  example pool: {len(pool)} sentences, {len(examples)} words have examples')

    # characters: decomposition for every char used by TOCFL/BKRS rows
    mmah = {}
    for line in open(a.mmah, encoding='utf8'):
        d = json.loads(line)
        mmah[d['character']] = d
    need = set()
    for row in rows:
        if row[5] or row[3]:
            need.update(c for c in row[0] if HAN.match(c))
    chars = {}
    stack = list(need)
    while stack:
        c = stack.pop()
        if c in chars or c not in mmah:
            continue
        d = mmah[c]
        chars[c] = [d.get('decomposition', ''), d.get('radical', '')]
        for comp in d.get('decomposition', ''):
            if HAN.match(comp) and comp not in chars:
                stack.append(comp)

    print('writing…')
    # learner-friendly main meaning (7th column), by simplified form
    if a.hsk_rus:
        learner = {}
        for w in json.load(open(a.hsk_rus, encoding='utf8')):
            rus = (w.get('translations') or {}).get('rus') or []
            if rus:
                learner.setdefault(w['hanzi'], rus[0])
        hit = 0
        for r in rows:
            m = learner.get(r[1] or r[0], '')
            r.append(m)
            hit += bool(m)
        print(f'  learner main meanings: {hit}')
    else:
        for r in rows:
            r.append('')

    # hand-written Russian meanings fill the gaps the dictionaries leave
    if a.meanings and os.path.exists(a.meanings):
        by_word = defaultdict(list)
        for r in rows:
            by_word[r[0]].append(r)
        n_new = 0
        for line in open(a.meanings, encoding='utf8'):
            if not line.strip() or line.startswith('#'):
                continue
            word, py, meaning = line.rstrip('\n').split('\t')
            if by_word.get(word):
                for r in by_word[word]:
                    r[6] = meaning
                    if not r[3]:
                        r[3], r[4] = meaning, ''
            else:
                simp = t2s(word)
                rows.append([word, simp if simp != word else '', py, meaning, '', level_of.get(word, 0), meaning])
                n_new += 1
        print(f'  hand-written meanings applied ({n_new} new words)')

    # core = TOCFL words and everything with Russian; extra = English-only CEDICT rows (loaded on demand)
    core_n = sum(1 for r in rows if r[5] or r[3])
    rows.sort(key=lambda r: 0 if (r[5] or r[3]) else 1)  # stable: keeps TOCFL order first
    js_dump(os.path.join(out, 'dict.js'), 'BUBU_DICT', rows[:core_n])
    js_dump(os.path.join(out, 'dict-extra.js'), 'BUBU_DICT_EXTRA', rows[core_n:])
    js_dump(os.path.join(out, 'tocfl.js'), 'BUBU_TOCFL', {'decks': decks, 'zhuyin': zhuyin})
    js_dump(os.path.join(out, 'examples.js'), 'BUBU_EXAMPLES', examples)
    js_dump(os.path.join(out, 'chars.js'), 'BUBU_CHARS', chars)

    # stroke data in 64 bundles (by code point), so the app stays a few hundred files
    sdir = os.path.join(out, 'strokes')
    os.makedirs(sdir, exist_ok=True)
    for f in os.listdir(sdir):
        if f.endswith('.js'):
            os.unlink(os.path.join(sdir, f))
    bundles = defaultdict(dict)
    for c in sorted(need | set(chars)):
        src = os.path.join(a.strokes, f'{c}.json')
        if os.path.exists(src):
            data = json.load(open(src, encoding='utf8'))
            data.pop('radStrokes', None)
            bundles[ord(c) % STROKE_BUNDLES][c] = data
    for k, group in bundles.items():
        with open(os.path.join(sdir, f's{k:02d}.js'), 'w', encoding='utf8') as f:
            f.write('BUBU_STROKES(' + json.dumps(group, ensure_ascii=False, separators=(',', ':')) + ');\n')
    size = sum(os.path.getsize(os.path.join(sdir, f)) for f in os.listdir(sdir))
    print(f'  strokes: {sum(len(g) for g in bundles.values())} characters in {len(bundles)} files, {size / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())
