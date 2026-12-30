/** Loads the lesson JSON and builds lookup tables. No teaching content lives in code. */
import lexiconJson from '../content/lexicon.json' with { type: 'json' }
import zhuyinJson from '../content/zhuyin.json' with { type: 'json' }
import tonesJson from '../content/tones.json' with { type: 'json' }
import componentsJson from '../content/components.json' with { type: 'json' }
import charactersJson from '../content/characters.json' with { type: 'json' }
import vocabularyJson from '../content/vocabulary.json' with { type: 'json' }
import phrasesJson from '../content/phrases.json' with { type: 'json' }
import grammarJson from '../content/grammar.json' with { type: 'json' }
import sentencesJson from '../content/sentences.json' with { type: 'json' }
import conversationsJson from '../content/conversations.json' with { type: 'json' }
import readingsJson from '../content/readings.json' with { type: 'json' }
import storiesJson from '../content/mini-stories.json' with { type: 'json' }
import joinedJson from '../content/joined.json' with { type: 'json' }
import pairsJson from '../content/ear-pairs.json' with { type: 'json' }
import lookJson from '../content/lookalikes.json' with { type: 'json' }
import signsJson from '../content/signs.json' with { type: 'json' }
import episodesJson from '../content/episodes.json' with { type: 'json' }
import realJson from '../content/real-life.json' with { type: 'json' }
import courseJson from '../content/course.json' with { type: 'json' }
import type {
  Block, Category, CharEntry, Component, Conversation, EarPair, Episode, GrammarNote, Item, JoinedPart, Lesson, Level, LexEntry, LookAlike, MiniStory, PhraseGroup, Reading, RealThing,
  Sentence, SentenceGroup, Sign, Symbol, ToneInfo,
} from './types.ts'
import { hanChars, plain, tokenize, words } from './tokens.ts'

export const lexicon = lexiconJson as Record<string, LexEntry>
export const symbols = zhuyinJson as Symbol[]
export const tones = tonesJson as unknown as ToneInfo[]
export const components = componentsJson as Component[]
export const characters = charactersJson as CharEntry[]
export const categories = vocabularyJson as Category[]
export const phraseGroups = phrasesJson as PhraseGroup[]
export const grammar = grammarJson as GrammarNote[]
export const sentenceGroups = sentencesJson as SentenceGroup[]
export const conversations = conversationsJson as Conversation[]
export const readings = readingsJson as unknown as Reading[]
export const miniStories = storiesJson as MiniStory[]
export const joined = joinedJson as JoinedPart[]
export const earPairs = pairsJson as EarPair[]
export const lookAlikes = lookJson as LookAlike[]
export const signs = signsJson as Sign[]
export const episodes = episodesJson as Episode[]
export const realThings = realJson as RealThing[]
export const levels = (courseJson as unknown as { levels: Level[] }).levels
export const lessons: Lesson[] = levels.flatMap((l) => l.lessons)
export const levelOf = new Map<string, Level>(levels.flatMap((l) => l.lessons.map((x) => [x.id, l] as const)))
export const lessonById = new Map(lessons.map((l) => [l.id, l]))

export const symbolBy = new Map(symbols.map((s) => [s.s, s]))
export const charBy = new Map(characters.map((c) => [c.c, c]))
export const componentBy = new Map(components.map((c) => [c.id, c]))

/** Bound or many-sounding characters that a speech voice may misread in isolation. */
const NOT_SOLO = new Set(['麼', '們', '什', '長', '還', '和', '倒', '空', '台', '喂', '地', '個', '會', '那', '哪', '都', '看看', '掰掰', '中', '為'])

export function lookup(key: string): LexEntry | undefined {
  return lexicon[key]
}

/** Reading of a run of text: whole word if listed, else character by character. */
export function readingOf(src: string): string {
  return words(src).map((t) => lexicon[t.key]?.py ?? '').join(' ').trim()
}

function wordItem(w: string, extra: Partial<Item> = {}): Item {
  const e = lexicon[w]
  return {
    id: 'w:' + w, kind: 'w', zh: w.split('/')[0], src: w, py: e.py, alt: e.alt, en: e.pos === 'x' ? shortGloss(e.en) : e.en, pos: e.pos, say: w.split('/')[0], note: e.note,
    solo: e.pos !== 'part' && !NOT_SOLO.has(w), ...extra,
  }
}

export const zhuyinItems: Item[] = symbols.map((s) => ({
  id: 'z:' + s.s, kind: 'z', zh: s.s, src: s.s, py: '', en: s.sound, say: s.say, solo: s.solo, icon: s.icon,
}))
export const charItems: Item[] = characters.map((c) => {
  const e = lexicon[c.c]
  return {
    id: 'c:' + c.c, kind: 'c', zh: c.c, src: c.c, py: e.py, alt: e.alt, en: c.en, pos: e.pos, say: c.say ?? c.c,
    solo: !c.say && e.pos !== 'part' && !NOT_SOLO.has(c.c), note: e.note,
  }
})
export const vocabItems: Item[] = categories.flatMap((cat) =>
  cat.words.map((v) => wordItem(v.w, { icon: v.icon, swatch: v.swatch, example: { zh: v.zh, en: v.en } })))
export const phraseItems: Item[] = phraseGroups.flatMap((g) =>
  g.phrases.map((p) => ({
    id: 'p:' + plain(p.zh), kind: 'p' as const, zh: plain(p.zh), src: p.zh, py: readingOf(p.zh), en: p.en, say: plain(p.zh), solo: true, note: p.note,
  })))

export const componentItems: Item[] = components.map((k) => ({ id: 'k:' + k.id, kind: 'k', zh: k.id, src: k.id, py: '', en: k.en, say: k.from, solo: false, note: k.hint }))

const taught = new Map<string, Item>([...componentItems, ...zhuyinItems, ...charItems, ...vocabItems, ...phraseItems].map((i) => [i.id, i]))

/** Any item by id. Dictionary words outside the lessons can be studied too. */
export function itemById(id: string): Item | undefined {
  const hit = taught.get(id)
  if (hit) return hit
  if (id.startsWith('w:') && lexicon[id.slice(2)]) return wordItem(id.slice(2))
  return undefined
}

const MEN = new Set(['大衛', '老闆', '阿明', '阿傑', '站員', '小宇'])
/** Who gets the man's voice in a conversation. Where nobody's part says so, the second person does, so the two are easy to tell apart. */
export const isMan = (who: string, people: string[]): boolean => MEN.has(who) || (!people.some((p) => MEN.has(p)) && people.indexOf(who) % 2 === 1)

export const allSentences: Sentence[] = sentenceGroups.flatMap((g) => g.sentences)

/** Every full sentence in the app, used for example lookups. */
export const corpus: { zh: string; en: string }[] = (() => {
  const seen = new Set<string>()
  const out: { zh: string; en: string }[] = []
  const add = (x: { zh: string; en: string }) => {
    const k = plain(x.zh)
    if (!seen.has(k)) { seen.add(k); out.push({ zh: x.zh, en: x.en }) }
  }
  categories.forEach((c) => c.words.forEach(add))
  allSentences.forEach(add)
  grammar.forEach((g) => g.examples.forEach(add))
  phraseGroups.forEach((g) => g.phrases.forEach(add))
  lookAlikes.forEach((l) => l.use.forEach(add))
  episodes.forEach((e) => e.lines.forEach(add))
  conversations.forEach((c) => c.lines.forEach(add))
  readings.forEach((r) => blockSentences(r.blocks).forEach(add))
  return out
})()

export function blockSentences(blocks: Block[]): { zh: string; en: string }[] {
  return blocks.flatMap((b) => (b.t === 'h' ? [{ zh: b.zh, en: b.en }] : b.s.map((x) => ({ zh: x.zh, en: x.en }))))
}

const usage = new Map<string, { zh: string; en: string }[]>()
for (const s of corpus) for (const k of new Set(words(s.zh).map((t) => t.key))) {
  const l = usage.get(k); if (l) l.push(s); else usage.set(k, [s])
}

/** Up to n short sentences that use a word. */
export function examplesFor(key: string, n = 2, not?: string): { zh: string; en: string }[] {
  const skip = not ? plain(not) : ''
  return (usage.get(key) ?? [])
    .filter((s) => plain(s.zh) !== skip && plain(s.zh) !== key)
    .sort((a, b) => a.zh.length - b.zh.length)
    .slice(0, n)
}

/** First meaning only, without cutting a bracket in half: "to be (is, am, are)" stays whole. */
export function shortGloss(en: string): string {
  let depth = 0
  for (let i = 0; i < en.length; i++) {
    if (en[i] === '(') depth++; else if (en[i] === ')') depth--
    else if (!depth && (en[i] === ';' || en[i] === ',')) return en.slice(0, i)
  }
  return en
}

/** Review id for a word: a single character that has its own lesson keeps one card, however it was added. */
export const cardId = (w: string): string => (charBy.has(w) && !vocabItems.some((v) => v.zh === w) ? 'c:' + w : 'w:' + w)

/** Words that first appear in the course sentences and have no lesson of their own. */
const sentenceWords = new Map<string, string[]>()
{
  const had = new Set([...vocabItems.map((v) => v.zh), ...charItems.map((x) => x.zh)])
  for (const l of lessons) if (l.type === 'sentences') {
    const out: string[] = []
    for (const s of sentenceGroups.find((g) => g.id === l.group)!.sentences) for (const w of words(s.zh)) {
      if (!had.has(w.text) && ['n', 'v', 'adj', 't', 'adv', 'conj', 'prep', 'm'].includes(lexicon[w.key].pos)) { had.add(w.text); out.push('w:' + w.key) }
    }
    sentenceWords.set(l.id, out)
  }
}

/** Item ids a lesson introduces into reviews. */
export function lessonItems(l: Lesson): string[] {
  switch (l.type) {
    case 'zhuyin': return l.symbols.map((s) => 'z:' + s)
    case 'characters': return l.chars.map((c) => 'c:' + c)
    case 'words': return l.words.map((w) => 'w:' + w)
    case 'sentences': return sentenceWords.get(l.id) ?? []
    case 'components': return l.ids.map((k) => 'k:' + k)
    case 'phrases': return phraseGroups.find((g) => g.id === l.group)!.phrases.map((p) => 'p:' + plain(p.zh))
    default: return []
  }
}

/** Words known to a learner, given the set of item ids they have studied. */
export function readingCoverage(srcs: string[], known: Set<string>): { pct: number; chars: number } {
  const knownChars = new Set<string>()
  for (const id of known) if (!'zk'.includes(id[0])) for (const c of id.slice(2)) knownChars.add(c)
  let hit = 0, all = 0
  for (const s of srcs) for (const c of hanChars(s)) { all++; if (knownChars.has(c)) hit++ }
  return { pct: all ? hit / all : 0, chars: all }
}

export const readingSrcs = (r: Reading) => blockSentences(r.blocks).map((s) => s.zh)
export { tokenize }
