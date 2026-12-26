# Bùbù 步步

An app for learning Chinese words in traditional characters, for Russian speakers preparing for TOCFL, the Taiwanese exam of Chinese as a foreign language.

Try it: https://mmrksmm.github.io/bubu/ (the interface is in Russian)

![Home screen. The lotus is made of the words you already know](docs/home.jpg)

步步 means "step by step". A flashcard usually asks one question: do you remember this word? In Bùbù a word climbs five steps, and each step has its own kind of exercise.

| Step | What you do |
|---|---|
| New | look at the parts of each character, hear the word, see the stroke order |
| Recognise | see the characters and choose the meaning |
| Hear | listen and choose the characters |
| Recall | remember the word from its meaning |
| Write | write it stroke by stroke |

I made it for my own study. The idea, the learning method and the design are mine, and AI assistants helped me build it.

The lotuses come from 步步生蓮, an old phrase about a lotus growing at every step. Each lesson grows from a seed to an open flower, and the big lotus on the home screen is put together from the words you already know.

## What is inside

- The TOCFL word list, about 14,000 words from Novice to C, in lessons of 20. The most frequent words come first. Readings are the Taiwanese ones, in pinyin and zhuyin.
- A dictionary you can search by characters, by pinyin (`xuexi` or `xue2xi2`) or in Russian.
- 32 short stories, many of them about life in Taiwan. Each one shows how many of its words you already know.
- Grammar notes and drills for words like 就 and 才 that a translation doesn't explain.
- Practice for characters you mix up, such as 買 and 賣. The app remembers your own mistakes and shows those pairs again.

![Progress page. A seed becomes an open lotus as words climb the five steps](docs/progress.jpg)

![Dictionary entry for 學習 with the parts of each character](docs/word.jpg)

The progress in the screenshots is sample data.

## Decisions

- A word's step limits how long it can rest. The dates come from the SM-2 algorithm, but a word you can only recognise returns within 2 days and one you can hear within 5. Only the last step has no short limit.
- Wrong answers are never synonyms of the right one, so you don't lose a point for a fair answer.
- Example sentences are sorted by the level of their other words, and beginners get the easy ones.
- There are no accounts. Progress stays in the browser, and you can save it to a file and load it on another device.

## Run it

It is plain JavaScript with no build step and nothing to install.

```bash
python -m http.server 8000
# open http://localhost:8000
```

After the first visit it also works offline and can be added to a phone's home screen. Audio uses the Chinese voice of your system.

## Code

- `js/store.js` holds the words, the schedule and backups
- `js/session.js` builds a study session and all the exercises
- `js/dict.js` does the search and splits sentences into words
- `js/plan.js` and `js/stories.js` run the lesson plan and the reader
- `tools/build_data.py` builds `data/` from the sources below, using only the Python standard library. How to run it is written at the top of the file
- `tools/check_grammar.js` and `tools/check_stories.js` list words that appear before the lesson that teaches them

## Sources

- Russian translations and most examples: [大БКРС](https://bkrs.info), a community dictionary that allows any use
- English definitions: [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict), CC BY-SA 4.0. The entries in `data/` stay under that licence
- TOCFL word list: published by [SC-TOP](https://tocfl.edu.tw), taken from [PSeitz/tocfl](https://github.com/PSeitz/tocfl)
- Short Russian meanings: [LiudmilaLV/json_hsk](https://github.com/LiudmilaLV/json_hsk), originally from chineseplus.club
- Parts of characters: [Make Me a Hanzi](https://github.com/skishore/makemeahanzi)
- Stroke order: [Hanzi Writer](https://github.com/chanind/hanzi-writer) (MIT) and its data (Arphic Public License, in `data/strokes/ARPHICPL.TXT`)
- Lotus pictures and backgrounds: generated with Gemini. Bubu and the icons are drawn in code, in `tools/`
