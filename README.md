# 小步 (Xiǎobù)

A web app that teaches complete beginners to read Taiwanese Mandarin in Traditional Chinese, from the 37 Zhuyin symbols to whole stories. React, TypeScript, Tailwind CSS. No account, no server, no paid services.

## Run it

Needs Node 22.18 or newer.

```
npm install
npm run dev        # work on it
npm run build      # finished site in dist/
npm run preview    # look at the finished site
```

## Put it online and install it on a phone

The site has to be served over https before a phone will install it. GitHub Pages is free for public repositories.

1. Push this folder to a GitHub repository, on a branch called `main`.
2. In the repository, open Settings, Pages, and set Source to **GitHub Actions**.
3. Every push now checks the content, runs the tests, builds and publishes. The address appears in the Actions tab.
4. On an iPhone, open that address in Safari, tap Share, then Add to Home Screen. On Android, use Install app in Chrome's menu.

After the first visit it works offline: lessons, fonts, stroke order and the recorded voice are all stored on the device. The recordings arrive in the background during that first visit, so give it a minute on wifi. Pasted text is read by the phone's own Taiwanese voice, which works offline when it is installed.

## What is inside

| Level | Content today |
| --- | --- |
| 1 Zhuyin | 37 symbols, 5 tones, joining sounds, sounds that change |
| 2 First characters | 110 characters, 24 components, 21 mini-stories |
| 3 Everyday words | 200 words in 15 topics |
| 4 Simple phrases | 53 phrases, 8 grammar notes across levels 3 to 5 |
| 5 Full sentences | 30 sentences |
| 6 Conversations | 10 conversations |
| 7 Guided reading | 10 readings |
| 8 On your own | 3 longer readings, shown without Zhuyin or English |

Outside the path there is a 12-episode story that opens as characters are learned, an ear trainer, a Zhuyin keyboard, look-alikes, street signs, a reader for any pasted text, and notes that friends can write.

The long-term target of 1,500 to 2,000 characters needs more content, not more code.

## Add lessons

All teaching content is JSON in `src/content`. Nothing in it is code.

| File | Holds |
| --- | --- |
| `lexicon.json` | (Built from `authoring/lexicon.tsv` by `authoring/build_lexicon.py`.) Every word, with numbered Pinyin, part of speech and meaning. Zhuyin and accented Pinyin are both derived from this one reading, so they cannot disagree. |
| `zhuyin.json`, `tones.json`, `components.json`, `characters.json` | Levels 1 and 2 |
| `vocabulary.json`, `phrases.json`, `grammar.json`, `sentences.json` | Levels 3 to 5 |
| `conversations.json`, `readings.json` | Levels 6 to 8 |
| `mini-stories.json`, `episodes.json` | Short stories. `after` names the lesson that opens each one, and `validate` rejects any character not taught by then |
| `joined.json`, `ear-pairs.json`, `lookalikes.json`, `signs.json`, `real-life.json` | Combined sounds and the extra practice |
| `other-readings.json` | Characters with more than one reading, for the word card and pasted text |
| `course.json` | The path: which lessons exist and in what order |

Rules for writing content:

- Put a space between words: `"我 想 喝 水。"`. Each word becomes tappable.
- Every word must be in `lexicon.json`. If one spelling has two readings, add a second entry such as `地/de` and use that spelling in the sentence.
- For a sentence with more than one natural word order, list the others under `alt`. The ordering exercise accepts all of them.
- In a question, `a` is the number of the right option, counting from 0. Options are shuffled on screen.
- Add the lesson to `course.json` with a new `id`. Never rename an existing id: learners' progress is stored under it.

Then check it:

```
npm run validate   # characters, readings, translations, references
npm test           # builds every exercise many times and checks each has one right answer
```

`validate` stops on Simplified characters, Mainland terms, unknown words and broken references. It compares readings with `scripts/reference/readings.json`, which covers the words in the app now. A new word it does not know is listed under "Worth a look", for you to check by hand.

New characters display right away in the device's own font. To give them the app's fonts and stroke order, follow the notes at the top of `scripts/build-assets.py`.

## The voice

Lessons are read by recordings in `public/audio`, made in advance with [BreezyVoice](https://github.com/mtkresearch/BreezyVoice), a Taiwanese Mandarin speech model from MediaTek Research. The voices are synthetic, not copies of real people. Conversations use a woman and a man.

To record words and sentences you have added, open the repository's Actions tab, choose **Record the voice**, and press Run workflow. Only new ones are recorded, and the site is published again afterwards.

- `scripts/voice/clips.mjs` lists everything the app says, with its exact reading.
- `scripts/voice/record.py` records each one several times. It keeps a take only if a speech recognizer hears the right syllables and, for a single character, its pitch has the shape of the right tone.
- `scripts/voice/merge.py` packs them. `scripts/voice/report.json` lists what was recorded and what is missing. Anything missing is read by the phone's own voice.

## The big dictionary

`public/data/dict.json` holds about 31,000 words for pasted text and for searches beyond the course. It is built by `scripts/build-dictionary.mjs` (the notes at the top say from what). To correct a reading or a meaning, or to add a word, edit `scripts/reference/dictionary-fixes.tsv` and build it again. `src/lib/context.ts` chooses between readings by the words around a character, and `tests/reader-cases.txt` lists sentences it must get right.

## How it is put together

- `src/lib/exercises.ts` builds questions. A wrong option is checked against the answer in whatever is being tested (meaning, sound or shape) before it can appear.
- `src/lib/srs.ts` is the review scheduler, modeled on Anki's: Again, Hard, Good, Easy, with learning steps, ease and lapses.
- `src/lib/store.ts` and `storage.ts` keep progress in the browser's local storage. Settings has export and import. A place in an unfinished lesson and pasted text stay on the device and are not exported.
- `src/lib/speech.ts` plays a recording when there is one (`src/lib/clips.ts` finds it) and otherwise uses the device's speech voices. There it picks a Taiwanese voice, falls back to another Mandarin voice with a notice, never uses Cantonese, and turns listening questions into reading ones when there is no voice.
- `tests/walk.py`, `tests/features.py` and `tests/voice.py` play the whole app in a real browser (Python with Playwright).

## Pronunciation choices

- Readings follow everyday speech in Taiwan, checked against the Ministry of Education's dictionaries. Where textbooks print a neutral tone that people usually say in full (早上, 漂亮), the word card mentions both.
- 不 and 一 are written with their dictionary tones, as Taiwanese textbooks do. The tone lesson explains how they shift.
