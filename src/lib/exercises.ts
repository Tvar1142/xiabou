/**
 * Builds exercises from content. The rule that matters most here: a wrong
 * option must be wrong. Every distractor is checked against the answer in the
 * dimension being tested (meaning, sound or shape) before it can be shown.
 */
import twoTonesJson from '../content/two-tones.json' with { type: 'json' }
import earJson from '../content/ear-syllables.json' with { type: 'json' }
import {
  allSentences, blockSentences, characters, charItems, components, componentBy, componentItems, conversations, grammar, earPairs, itemById, joined, lessonItems, levels, lexicon, lookAlikes, miniStories, shortGloss, signs,
  phraseGroups, phraseItems, readings, sentenceGroups, symbolBy, symbols, tones, vocabItems, zhuyinItems,
} from './content.ts'
import { parseReading, TONE_MARK, zhuyinWord, type Syllable, type Tone } from './phonetics.ts'
import { pick, shuffle, type Rng } from './rng.ts'
import { plain, tokenize, words } from './tokens.ts'
import type { EarPair, Item, Lesson, LookAlike, MiniStory, ReadingQuestion, Sentence, Sign } from './types.ts'

export type Face =
  | { t: 'zh'; src: string; help?: boolean }      // Chinese text, help = show Zhuyin
  | { t: 'en'; text: string }
  | { t: 'zy'; py: string }                        // a reading, shown in the learner's phonetic systems
  | { t: 'symbol'; s: string }
  | { t: 'tone'; n: Tone }
  | { t: 'pic'; icon?: string; swatch?: string; en: string }
  | { t: 'word'; w: string; icon?: string }        // word with its Zhuyin and picture
  | { t: 'syl'; z: string; n: Tone }               // a bare syllable in Zhuyin
  | { t: 'sign'; s: Sign }
  | { t: 'comp'; id: string }
export interface Option { id: string; face: Face }

interface Base {
  id: string
  instruction: string
  /** Items this question exercises, for reviews and mistakes */
  items: string[]
  /** Shown after answering */
  reveal?: { src: string; en?: string; why?: string; /** Sounds to play one after the other */ compare?: { z: string; n: Tone; say: string }[] }
}
export interface McQ extends Base {
  kind: 'mc'
  form: string
  prompt: {
    face?: Face; audio?: string; note?: string
    /** Help that stays hidden until asked for */
    peek?: string
    cloze?: { src: string; gap: number; en: string; /** Blank out one character instead of a whole word */ hide?: string }
  }
  options: Option[]
  answer: string
  wide?: boolean
  /** The text a question is about, so it can be looked at again */
  text?: { title: string; lines: string[] }
  /** The same question without sound, for when audio is off or missing */
  silent?: McQ
}
export interface MatchQ extends Base { kind: 'match'; pairs: { id: string; left: Face; right: Face; say?: string }[] }
export interface ArrangeQ extends Base { kind: 'arrange'; en: string; src: string; tiles: string[]; accept: string[][]; audio?: string; silent?: undefined }
export interface BuildQ extends Base { kind: 'build'; src: string; en: string; icon?: string; target: Syllable; tiles: string[]; audio: string; /** Tone already filled in, for the first tries */ toneGiven?: boolean; /** Typed on a Zhuyin keyboard, from memory */ keys?: boolean }
export interface TraceQ extends Base { kind: 'trace'; c: string }
export type Question = McQ | MatchQ | ArrangeQ | BuildQ | TraceQ

let serial = 0
const qid = () => 'q' + ++serial

// ---------- conflict checks ----------

const STOP = new Set(['to', 'the', 'a', 'an', 'of', 'for', 'in', 'at', 'on', 'or', 'and', 'by', 'with', 'is', 'be', 'it', 'one', 'counter', 'color', 'go', 'get', 'have', 'you', 'not', 's', 'i', 'm', 't', 'don', 've', 're', 'll', 'd', 'this', 'that', 'there'])
const NEAR_SYNONYMS: string[][] = [
  ['開心', '快樂', '高興'], ['可是', '但是'], ['想', '想要', '要'], ['看', '看見', '見', '讀', '讀書'], ['說', '說話', '話', '小說'],
  ['學', '讀書', '讀', '學生'], ['走', '走路', '去'], ['回', '回來', '回家', '來'], ['日', '天', '太陽', '白天'], ['好', '很', '好了', '好吃', '好喝', '好看'],
  ['肚子', '餓', '飽'], ['也', '都', '還'], ['土', '土地', '地'], ['家', '家人', '回家'], ['睡', '睡覺', '起床'], ['號', '號碼', '數字'],
  ['傘', '雨傘'], ['生氣', '難過', '緊張', '害怕'], ['店', '書店', '便利商店'], ['車', '公車', '機車', '計程車', '火車'], ['貴', '便宜'],
  ['對不起', '不好意思', '請問', '沒關係'], ['等一下', '等', '一下', '慢慢來'], ['不', '沒', '沒有', '不要', '不會'], ['有', '沒有'],
  ['哪', '哪裡', '哪個', '什麼', '什'], ['嗎', '麼'], ['內用', '外帶'], ['晚', '晚上', '晚安'], ['早', '早上', '早安', '早餐'],
  ['姊', '姐', '姊姊', '小姐', '太太'], ['先生', '爸爸', '太太'], ['多', '很多', '多少'], ['少', '很少', '多少'], ['熱', '燙'], ['冷', '涼快'],
  ['上', '早上', '晚上'], ['分鐘', '小時', '點'], ['風', '颱風'], ['飯', '吃飯', '便當', '滷肉飯'], ['肉', '牛'], ['大', '高'], ['短', '小'],
  ['小', '少'], ['今', '這', '這個'], ['沒關係', '沒問題', '不客氣'], ['漂亮', '好看', '可愛'], ['塊', '元'], ['好', '對'], ['吃', '吃飯'], ['大火', '火'], ['山', '爬山', '上山', '下山'],
]
const synonym = new Map<string, Set<string>>()
for (const g of NEAR_SYNONYMS) for (const a of g) {
  const s = synonym.get(a) ?? new Set(); g.forEach((b) => s.add(b)); synonym.set(a, s)
}

const contentWords = (en: string) => {
  const all = en.toLowerCase().replace(/[’']s\b/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter(Boolean)
  const kept = all.filter((w) => !STOP.has(w))
  // A gloss made only of small words ("one", "not") keeps them, so it can still be compared.
  return new Set((kept.length ? kept : all).map((w) => (w.length > 3 ? w.replace(/(es|s)$/, '') : w)))
}

/** True when two English glosses could both be accepted for one prompt. */
export function sameMeaning(a: { zh: string; en: string }, b: { zh: string; en: string }): boolean {
  if (a.zh === b.zh || a.en === b.en || synonym.get(a.zh)?.has(b.zh)) return true
  const wa = contentWords(a.en), wb = contentWords(b.en)
  for (const w of wa) if (wb.has(w)) return true
  return false
}

const base = (py: string) => py.replace(/[1-5]/g, '')
/** True when two items sound alike even if tones are ignored, so audio could mean either. */
export function sameSound(a: Item, b: Item): boolean {
  return a.zh === b.zh || base(a.py) === base(b.py) || a.say === b.say
}

type Clash = (a: Item, b: Item) => boolean

/**
 * What the learner has met so far. Wrong options come from here first: something
 * never seen before can be ruled out without knowing the answer.
 */
let met = new Set<string>()
export const setMet = (ids: Iterable<string>) => { met = new Set(ids) }

const looks = new Map<string, Set<string>>()
for (const g of lookAlikes) for (const a of g.chars) { const l = looks.get(a) ?? new Set<string>(); g.chars.forEach((b) => b !== a && l.add(b)); looks.set(a, l) }
const lookAlike = (a: Item, b: Item) => a.kind !== 'z' && [...a.zh].some((c) => !b.zh.includes(c) && [...b.zh].some((d) => looks.get(c)?.has(d)))

const twins = new Map<string, Set<string>>()
for (const p of earPairs) if (p.kind === 'sound') for (const [a, b] of [[p.a, p.b], [p.b, p.a]]) twins.set(a, (twins.get(a) ?? new Set<string>()).add(b))

/** Pick n items that clash neither with the answer nor with each other, the most tempting ones first. */
export function distractors(answer: Item, pool: Item[], n: number, clash: Clash, r: Rng, prefer?: (i: Item) => boolean): Item[] {
  const rank = (i: Item) => (met.has(i.id) ? 2.4 : 0) + (lookAlike(answer, i) ? 2.2 : 0) + (twins.get(answer.zh)?.has(i.zh) ? 1.6 : 0) + (prefer?.(i) ? 3 : 0) + r() * 2
  const out: Item[] = []
  for (const { i } of [...new Set(pool)].map((i) => ({ i, k: rank(i) })).sort((a, b) => b.k - a.k)) {
    if (out.length === n) break
    if (i.id !== answer.id && !clash(answer, i) && out.every((o) => o.id !== i.id && !clash(o, i))) out.push(i)
  }
  return out
}

const TWO_TONES = new Set(twoTonesJson.chars)
/** The same word with its last tone changed, only where that is certainly wrong. */
export function otherTone(item: Item, r: Rng): string | null {
  const syl = item.py.split(' '), end = syl[syl.length - 1], t = Number(end.slice(-1))
  if (item.alt || item.kind === 'p' || !(t >= 1 && t <= 4) || TWO_TONES.has(item.zh[item.zh.length - 1])) return null
  return [...syl.slice(0, -1), end.slice(0, -1) + pick([1, 2, 3, 4].filter((x) => x !== t), r)].join(' ')
}

function mc(form: string, instruction: string, item: Item | null, prompt: McQ['prompt'], right: Face, wrong: Face[], r: Rng, more: Partial<McQ> = {}): McQ {
  const opts: Option[] = shuffle([{ id: 'right', face: right }, ...wrong.map((face, i) => ({ id: 'wrong' + i, face }))], r)
  // Ids are renamed after shuffling so nothing on screen hints at the answer.
  const answer = 'o' + opts.findIndex((o) => o.id === 'right')
  return {
    id: qid(), kind: 'mc', form, instruction, items: item ? [item.id] : [], prompt, answer,
    options: opts.map((o, i) => ({ id: 'o' + i, face: o.face })),
    reveal: item && item.kind !== 'z' ? { src: item.src, en: item.en } : undefined, ...more,
  }
}

// ---------- word, character and phrase questions ----------

const zhFace = (i: Item): Face => ({ t: 'zh', src: i.src })
const peers = (item: Item, pool: Item[]): Item[] => {
  const same = pool.filter((p) => p.kind === item.kind && (item.kind !== 'w' || p.pos === item.pos))
  return same.length >= 8 ? same : [...pool.filter((p) => p.kind === item.kind), ...allOfKind(item.kind)]
}
const allOfKind = (k: Item['kind']) => ({ z: zhuyinItems, c: charItems, w: vocabItems, p: phraseItems, k: componentItems })[k]

export const ask = {
  /** Chinese shown, choose the meaning */
  meaning(item: Item, pool: Item[], r: Rng, help = false): McQ {
    const d = distractors(item, peers(item, pool), 3, sameMeaning, r)
    return mc('meaning', item.kind === 'c' ? 'What does this character mean?' : 'What does this mean?', item,
      { face: { t: 'zh', src: item.src, help } }, { t: 'en', text: item.en }, d.map((x) => ({ t: 'en', text: x.en })), r, { wide: true })
  },
  /** English shown, choose the Chinese */
  toChinese(item: Item, pool: Item[], r: Rng): McQ {
    const d = distractors(item, peers(item, pool), 3, sameMeaning, r)
    return mc('to-chinese', 'Which one means this?', item, { face: { t: 'en', text: item.en } }, zhFace(item), d.map(zhFace), r, { wide: item.kind === 'p' })
  },
  /** Chinese shown, choose the reading */
  reading(item: Item, pool: Item[], r: Rng): McQ {
    const len = item.zh.length
    const clash: Clash = (a, b) => sameSound(a, b) || a.py === b.alt || a.alt === b.py
    const d = distractors(item, peers(item, pool), 3, clash, r, (x) => x.zh.length === len)
    const py = d.map((x) => x.py), near = otherTone(item, r)
    // One option is the same word in the wrong tone, so the tone has to be known too.
    if (near && !py.includes(near)) py[2] = near
    return mc('reading', 'How do you say this?', item, { face: { t: 'zh', src: item.src } }, { t: 'zy', py: item.py }, py.map((x) => ({ t: 'zy', py: x })), r)
  },
  /** Sound played, choose the Chinese */
  listen(item: Item, pool: Item[], r: Rng): McQ {
    const clash: Clash = (a, b) => sameSound(a, b)
    const usable = peers(item, pool).filter((x) => x.solo)
    const d = distractors(item, usable, 3, clash, r, (x) => x.zh.length === item.zh.length)
    return mc('listen', 'What did you hear?', item, { audio: item.say }, zhFace(item), d.map(zhFace), r, {
      wide: item.kind === 'p',
      silent: mc('read-zhuyin', 'Which one is said this way?', item, { face: { t: 'zy', py: item.py } }, zhFace(item), d.map(zhFace), r, { wide: item.kind === 'p' }),
    })
  },
  /** Sound played, choose the meaning */
  listenMeaning(item: Item, pool: Item[], r: Rng): McQ {
    const d = distractors(item, peers(item, pool), 3, (a, b) => sameMeaning(a, b) || sameSound(a, b), r)
    const en = d.map((x): Face => ({ t: 'en', text: x.en }))
    return mc('listen-meaning', 'Listen. What does it mean?', item, { audio: item.say }, { t: 'en', text: item.en }, en, r, {
      wide: true, silent: ask.meaning(item, pool, r, true),
    })
  },
  /** Picture shown with its English, choose the word */
  picture(item: Item, pool: Item[], r: Rng): McQ {
    const d = distractors(item, peers(item, pool), 3, (a, b) => sameMeaning(a, b) || (!!a.icon && a.icon === b.icon), r)
    return mc('picture', 'Choose the right word.', item, { face: { t: 'pic', icon: item.icon, swatch: item.swatch, en: item.en } }, zhFace(item), d.map(zhFace), r)
  },
  /** Zhuyin symbol questions */
  symbolSound(item: Item, r: Rng, pool = zhuyinItems): McQ {
    const s = symbolBy.get(item.zh)!
    const d = distractors(item, poolOr(pool, zhuyinItems), 3, () => false, r)
    return mc('symbol-sound', 'What sound does this symbol make?', item, { face: { t: 'symbol', s: s.s } }, { t: 'en', text: s.like },
      d.map((x) => ({ t: 'en', text: symbolBy.get(x.zh)!.like })), r, { wide: true, reveal: { src: '', why: s.sound } })
  },
  symbolListen(item: Item, r: Rng, pool = zhuyinItems): McQ {
    const s = symbolBy.get(item.zh)!
    const d = distractors(item, poolOr(pool.filter((x) => x.solo), zhuyinItems.filter((x) => x.solo)), 3, () => false, r)
    const f = (x: Item): Face => ({ t: 'symbol', s: x.zh })
    return mc('symbol-listen', 'Which symbol did you hear?', item, { audio: item.say }, f(item), d.map(f), r, {
      reveal: { src: '', why: s.sound }, silent: ask.symbolFor(item, r, pool),
    })
  },
  symbolFor(item: Item, r: Rng, pool = zhuyinItems): McQ {
    const s = symbolBy.get(item.zh)!
    const d = distractors(item, poolOr(pool, zhuyinItems), 3, () => false, r)
    return mc('symbol-for', 'Which symbol makes this sound?', item, { face: { t: 'en', text: s.like } }, { t: 'symbol', s: s.s },
      d.map((x) => ({ t: 'symbol', s: x.zh })), r, { reveal: { src: '', why: s.sound } })
  },
  /** Find the word whose Zhuyin contains the symbol, using a different word from the teaching card when there is one. */
  symbolInWord(item: Item, r: Rng): McQ {
    const s = item.zh, shown = symbolBy.get(s)!.ex
    const has = (w: string) => zhuyinWord(lexicon[w].py).includes(s)
    const yes = PICTURED.filter(([w]) => has(w) && w !== shown)
    const [w, icon] = yes.length ? pick(yes, r) : [shown, symbolBy.get(s)!.icon]
    const used = new Set([icon])
    const others = shuffle(PICTURED.filter(([x]) => !has(x)), r).filter(([, i]) => !used.has(i) && used.add(i)).slice(0, 3)
    return mc('symbol-in-word', `Find the word that has ${s} in it.`, item, { face: { t: 'symbol', s } }, { t: 'word', w, icon },
      others.map(([x, i]) => ({ t: 'word', w: x, icon: i })), r, { reveal: { src: w, en: lexicon[w].en } })
  },
  /** A building block, asked either way round */
  component(item: Item, r: Rng): McQ { return (r() < 0.5 ? componentIn(item.zh, r) : null) ?? componentMeaning(item.zh, r) },
}
/** Short words that come with a picture. */
const PICTURED: [string, string][] = [...new Map([...symbols.map((x) => [x.ex, x.icon] as [string, string]), ...vocabItems.filter((v) => v.icon).map((v) => [v.zh, v.icon!] as [string, string])])].filter(([w]) => w.length <= 2)
/** Learners practice mixed sets, so keep only Zhuyin symbols when the options must be symbols. */
const poolOr = (p: Item[], all: Item[]) => { const z = p.filter((x) => x.kind === 'z'); return z.length >= 4 ? z : all }

// ---------- tones ----------

const toneWords = (): { w: string; s: Syllable }[] =>
  [...charItems, ...vocabItems].filter((i) => i.zh.length === 1 && i.solo && !i.alt && i.say === i.zh)
    .map((i) => ({ w: i.zh, s: parseReading(i.py)[0] })).filter((x) => x.s.tone !== 5 && !'一不'.includes(x.w))

/** With `between`, a gentler question: only those two tones are offered. */
export function toneQuestions(n: number, r: Rng, between: [Tone, Tone][] = []): McQ[] {
  const ws = toneWords()
  const out: McQ[] = []
  for (let i = 0; i < n; i++) {
    const two = between.length ? between[i % between.length] : null
    const t = two ? pick(two, r) : (((i % 4) + 1) as Tone)
    const w = pick(ws.filter((x) => x.s.tone === t && !out.some((q) => q.reveal?.src === x.w)), r)
    const faces = (two ?? ([1, 2, 3, 4] as Tone[])).filter((x) => x !== t).map((x): Face => ({ t: 'tone', n: x }))
    const reveal = { src: w.w, en: lexicon[w.w].en, why: `${w.w} has the ${tones[t - 1].name.toLowerCase()}: ${tones[t - 1].shape.toLowerCase()}.` }
    out.push(mc(two ? 'tone-pair' : 'tone-listen', 'Which tone do you hear?', null, { audio: w.w }, { t: 'tone', n: t }, faces, r, {
      reveal,
      silent: mc(two ? 'tone-pair-read' : 'tone-read', 'Which tone is written here?', null, { face: { t: 'zh', src: w.w, help: true } }, { t: 'tone', n: t }, faces, r, { reveal }),
    }))
  }
  return out
}

function toneMarkQuestions(r: Rng): McQ[] {
  return shuffle(tones, r).slice(0, 4).map((t) =>
    mc('tone-mark', `Which mark shows the ${t.name.toLowerCase()}?`, null, { face: { t: 'en', text: t.name }, note: t.shape },
      { t: 'en', text: t.n === 1 ? '(no mark)' : t.mark }, tones.filter((x) => x !== t).map((x) => ({ t: 'en', text: x.n === 1 ? '(no mark)' : x.mark })), r,
      { reveal: { src: t.ex, en: lexicon[t.ex].en, why: t.place } }))
}

// ---------- building syllables ----------

export function buildQuestion(w: string, r: Rng, taught?: string[], more: Partial<BuildQ> = {}): BuildQ {
  const s = parseReading(lexicon[w].py)[0]
  const need = [...s.z]
  const pool = (taught ?? symbols.map((x) => x.s)).filter((x) => !need.includes(x))
  const item = [...vocabItems, ...charItems].find((i) => i.zh === w)
  return {
    id: qid(), kind: 'build', instruction: 'Build the syllable you hear.', items: item ? [item.id] : [], src: w, en: lexicon[w].en, icon: item?.icon,
    target: s, tiles: shuffle([...need, ...shuffle(pool, r).slice(0, Math.max(3, 6 - need.length))], r), audio: w,
    reveal: { src: w, en: lexicon[w].en }, ...more,
  }
}
export const checkBuild = (q: BuildQ, picked: string[], tone: Tone | null) => picked.join('') === q.target.z && tone === q.target.tone
/** Half the credit for the symbols and half for the tone, with a plain account of what went wrong. */
export function gradeBuild(q: BuildQ, picked: string[], tone: Tone | null): { ok: boolean; credit: number; note?: string } {
  if (checkBuild(q, picked, tone)) return { ok: true, credit: 1 }
  const z = picked.join('') === q.target.z, t = tone === q.target.tone && !q.toneGiven
  const name = (n: Tone | null) => (n ? tones[n - 1].name.toLowerCase() : 'no tone')
  return {
    ok: false, credit: z || t ? 0.5 : 0,
    note: z ? `The symbols are right. It has the ${name(q.target.tone)}, and you chose the ${name(tone)}.`
      : `${t ? 'The tone is right. ' : ''}You spelled ${picked.join('')}, and it is ${q.target.z}.`,
  }
}

// ---------- sounds that change when joined ----------

const joinedAll = joined.flatMap((p) => p.items)
/** These two are close to one sound for many people in Taiwan, so they are never set against each other by ear. */
const MERGED = ['ㄧㄣ', 'ㄧㄥ']
export function joinedQuestion(z: string, r: Rng, form: 0 | 1): McQ {
  const it = joinedAll.find((x) => x.z === z)!, e = lexicon[it.ex]
  const reveal = { src: it.ex, en: e.en, why: `${it.z} sounds like “${it.like}”. ${it.note}` }
  const others = shuffle(joinedAll.filter((x) => x.z !== z && (form === 1 || !(MERGED.includes(z) && MERGED.includes(x.z)))), r).slice(0, 3)
  const sym = (x: { z: string }): Face => ({ t: 'symbol', s: x.z })
  if (form === 1) return mc('joined-sound', 'What does this sound like?', null, { face: sym(it) }, { t: 'en', text: it.like }, others.map((x) => ({ t: 'en', text: x.like })), r, { reveal, wide: true })
  return mc('joined-listen', `You’ll hear ${it.ex} (${shortGloss(e.en)}). Which sound is in it?`, null, { audio: it.ex }, sym(it), others.map(sym), r, {
    reveal, silent: mc('joined-for', 'Which one sounds like this?', null, { face: { t: 'en', text: it.like } }, sym(it), others.map(sym), r, { reveal }),
  })
}

// ---------- ear training: two close sounds, one after another ----------

const syll = earJson.chars as Record<string, string>
/** Every pair of real syllables that differ only in this one sound or tone. */
export function earSyllables(p: EarPair): { a: { z: string; n: Tone; say: string }; b: { z: string; n: Tone; say: string } }[] {
  const out: ReturnType<typeof earSyllables> = []
  for (const [k, c] of Object.entries(syll)) {
    const z = k.slice(0, -1), n = Number(k.slice(-1)) as Tone
    let z2 = z, n2 = n
    if (p.kind === 'tone') { if (n !== Number(p.a[0])) continue; n2 = Number(p.b[0]) as Tone }
    else if (p.swap) { if (!z.startsWith(p.swap[0])) continue; z2 = z.replace(p.swap[0], p.swap[1]) }
    else { if (!z.includes(p.a) || /[ㄧㄨㄩ]/.test(z) && 'ㄢㄣㄤㄥ'.includes(p.a)) continue; z2 = z.replace(p.a, p.b) }
    const c2 = syll[z2 + n2]
    if (c2) out.push({ a: { z, n, say: c }, b: { z: z2, n: n2, say: c2 } })
  }
  return out
}
export function earDrill(p: EarPair, r: Rng, n = 10): McQ[] {
  const set = shuffle(earSyllables(p), r)
  // Half of each, in no fixed order, so guessing one side gets half.
  const side = shuffle(Array.from({ length: n }, (_, i) => i % 2 === 0), r)
  return Array.from({ length: n }, (_, i) => {
    const s = set[i % set.length], hit = side[i] ? s.a : s.b, miss = side[i] ? s.b : s.a
    const f = (x: typeof hit): Face => ({ t: 'syl', z: x.z, n: x.n })
    return mc('ear', 'Which one do you hear?', null, { audio: hit.say }, f(hit), [f(miss)], r, { reveal: { src: '', why: p.tip, compare: [hit, miss] } })
  })
}
export const sylText = (z: string, n: Tone) => (n === 5 ? TONE_MARK[5] + z : z + TONE_MARK[n])

// ---------- characters that look alike ----------

export function lookQuestions(g: LookAlike, r: Rng): McQ[] {
  return shuffle(g.use, r).map((u) => mc('look-alike', 'Which character fits?', null, { cloze: { src: u.zh, gap: -1, en: u.en, hide: u.c } }, { t: 'zh', src: u.c },
    g.chars.filter((c) => c !== u.c).map((c) => ({ t: 'zh', src: c })), r, { items: itemById('c:' + u.c) ? ['c:' + u.c] : [], reveal: { src: u.zh, en: u.en, why: g.tip } }))
}

// ---------- signs around town ----------

export function signQuestion(s: Sign, r: Rng): McQ {
  // A sign that would also meet the need can't be offered as wrong.
  const ok = shuffle(signs.filter((x) => x.zh !== s.zh && !(s.group && x.group === s.group) && !sameMeaning({ zh: plain(x.zh), en: x.en }, { zh: plain(s.zh), en: s.en })), r)
  // At least one other sign in the same color, and for a rule another rule, so color never gives it away.
  const rule = (x: Sign) => /^(禁止|請勿|小心)/.test(x.zh)
  const near = ok.filter((x) => x.tone === s.tone && rule(x) === rule(s)), first = near.slice(0, 2)
  const others = [...first, ...ok.filter((x) => !first.includes(x))].slice(0, 3)
  return mc('sign', s.need, null, { note: s.where }, { t: 'sign', s }, others.map((x) => ({ t: 'sign', s: x })), r, { reveal: { src: s.zh, en: s.en, why: s.note } })
}

// ---------- sentences ----------

const key = (s: string) => words(s).map((t) => t.text)
export function arrange(s: Sentence, r: Rng): ArrangeQ {
  const right = key(s.zh)
  let tiles = shuffle(right, r)
  for (let i = 0; i < 6 && tiles.join() === right.join(); i++) tiles = shuffle(right, r)
  return {
    id: qid(), kind: 'arrange', instruction: 'Put the words in order.', items: [], en: s.en, src: s.zh, tiles,
    accept: [right, ...(s.alt ?? []).map(key)], reveal: { src: s.zh, en: s.en },
  }
}
export const checkArrange = (q: ArrangeQ, picked: string[]) => q.accept.some((a) => a.length === picked.length && a.every((w, i) => w === picked[i]))

/** Words that carry meaning visible in the English line, so only one option can fit. */
const CLOZE_POS = new Set(['n', 'v', 'adj', 't', 'num', 'name'])
const CLOZE_SKIP = new Set(['裡', '上', '下', '到', '在', '有', '要', '會', '是', '好', '給', '帶', '前面', '用', '見', '去', '來', '坐', '想', '說', '可以', '睡覺', '睡', '先生', '家', '人', '做', '沒有', '請', '天', '頭', '小時'])

export function clozeGaps(s: { zh: string; en: string }): number[] {
  const t = tokenize(s.zh)
  return t.flatMap((x, i) => {
    if (x.kind !== 'word') return []
    const e = lexicon[x.key]
    if (!CLOZE_POS.has(e.pos) || CLOZE_SKIP.has(x.text)) return []
    // The gap's meaning must appear in the translation, or the choice would be a guess.
    const sent = contentWords(s.en)
    const ok = [...contentWords(e.en)].some((w) => sent.has(w))
    const once = t.filter((y) => y.text === x.text).length === 1
    return ok && once ? [i] : []
  })
}
export function cloze(s: { zh: string; en: string }, r: Rng): McQ | null {
  const gaps = clozeGaps(s)
  if (!gaps.length) return null
  const gap = pick(gaps, r)
  const tok = tokenize(s.zh)
  const w = tok[gap] as { kind: 'word'; key: string; text: string }
  const e = lexicon[w.key]
  const sentence = contentWords(s.en)
  const inSentence = new Set(words(s.zh).map((t) => t.text))
  const answer = { zh: w.text, en: e.en }
  // Wrong options share the part of speech but none of the English line's words.
  const pool = Object.entries(lexicon).filter(([k, v]) => v.pos === e.pos && !k.includes('/') && !inSentence.has(k) && ![...k].some((c) => w.text.includes(c))
    && !sameMeaning(answer, { zh: k, en: v.en }) && ![...contentWords(v.en)].some((x) => sentence.has(x)))
  const d: { zh: string; en: string }[] = []
  for (const [k, v] of shuffle(pool, r)) {
    if (d.length === 3) break
    if (d.every((x) => !sameMeaning(x, { zh: k, en: v.en }))) d.push({ zh: k, en: v.en })
  }
  if (d.length < 3) return null
  return mc('cloze', 'Fill in the missing word.', null, { cloze: { src: s.zh, gap, en: s.en } }, { t: 'zh', src: w.text }, d.map((x) => ({ t: 'zh', src: x.zh })), r,
    { items: itemById('w:' + w.text) ? ['w:' + w.text] : [], reveal: { src: s.zh, en: s.en } })
}

export function sentenceMeaning(s: Sentence, pool: { zh: string; en: string }[], r: Rng, listen = false): McQ {
  const others = shuffle(pool.filter((x) => x.en !== s.en && plain(x.zh) !== plain(s.zh)), r).slice(0, 2)
  const opts = others.map((x): Face => ({ t: 'en', text: x.en }))
  const right: Face = { t: 'en', text: s.en }
  const shown = mc('sentence', 'What does this say?', null, { face: { t: 'zh', src: s.zh } }, right, opts, r, { wide: true, reveal: { src: s.zh, en: s.en } })
  return listen ? { ...mc('sentence-listen', 'Listen. What does it say?', null, { audio: plain(s.zh) }, right, opts, r, { wide: true, reveal: { src: s.zh, en: s.en } }), silent: shown } : shown
}
export function sentenceToChinese(s: Sentence, pool: { zh: string; en: string }[], r: Rng): McQ {
  const others = shuffle(pool.filter((x) => x.en !== s.en && plain(x.zh) !== plain(s.zh)), r).slice(0, 2)
  return mc('sentence-zh', 'Which sentence says this?', null, { face: { t: 'en', text: s.en } }, { t: 'zh', src: s.zh }, others.map((x) => ({ t: 'zh', src: x.zh })), r,
    { wide: true, reveal: { src: s.zh, en: s.en } })
}

/** Authored questions: only the option order changes. */
export function authored(q: ReadingQuestion | { q: string; options: string[]; a: number; why?: string; zh?: boolean; en?: string }, r: Rng, zhOptions = !!q.zh): McQ {
  const face = (o: string): Face => (zhOptions ? { t: 'zh', src: o } : { t: 'en', text: o })
  const promptFace: Face = q.en ? { t: 'zh', src: q.q } : { t: 'en', text: q.q }
  return mc('authored', q.en ? 'Answer the question.' : 'Choose the best answer.', null, { face: promptFace, peek: q.en }, face(q.options[q.a]),
    q.options.filter((_, i) => i !== q.a).map(face), r, { wide: true, reveal: q.why ? { src: '', why: q.why } : undefined })
}

// ---------- components ----------

export function componentMeaning(id: string, r: Rng): McQ {
  const c = componentBy.get(id)!
  const d = shuffle(components.filter((x) => x.id !== id && !sameMeaning({ zh: x.id, en: x.en }, { zh: id, en: c.en })), r).slice(0, 3)
  return mc('component', 'What does this building block mean?', null, { face: { t: 'comp', id } }, { t: 'en', text: c.en },
    d.map((x) => ({ t: 'en', text: x.en })), r, { items: ['k:' + id], reveal: { src: '', why: c.hint } })
}
/** Characters that clearly contain a component, and ones that clearly do not. */
export function componentIn(id: string, r: Rng): McQ | null {
  const yes = characters.filter((c) => c.parts.includes(id) && c.c !== id)
  if (!yes.length) return null
  const right = pick(yes, r)
  const no = shuffle(characters.filter((c) => c.c !== id && c.c !== componentBy.get(id)!.from && !c.parts.includes(id) && !(c.near ?? []).includes(id)), r).slice(0, 3)
  return mc('component-in', `Which character contains ${id} (${componentBy.get(id)!.en})?`, null, { face: { t: 'comp', id } },
    { t: 'zh', src: right.c }, no.map((c) => ({ t: 'zh', src: c.c })), r, { items: ['k:' + id], reveal: { src: right.c, en: right.en, why: right.m } })
}

// ---------- matching ----------

export function match(items: Item[], r: Rng, by: 'en' | 'sound' = 'en'): MatchQ {
  const chosen: Item[] = []
  for (const i of shuffle(items.filter((x) => x.kind !== 'k'), r)) {
    if (chosen.length === 5) break
    if (chosen.every((c) => c.id !== i.id && (i.kind === 'z' || (!sameMeaning(c, i) && !sameSound(c, i))))) chosen.push(i)
  }
  return {
    id: qid(), kind: 'match', instruction: 'Match the pairs.', items: chosen.map((i) => i.id),
    pairs: chosen.map((i) => ({
      id: i.id, say: i.say,
      left: i.kind === 'z' ? { t: 'symbol', s: i.zh } : zhFace(i),
      right: i.kind === 'z' ? { t: 'en', text: symbolBy.get(i.zh)!.like } : by === 'sound' ? { t: 'zy', py: i.py } : { t: 'en', text: i.en },
    })),
  }
}

export const trace = (c: string): TraceQ => ({ id: qid(), kind: 'trace', instruction: 'Trace the character.', items: [], c })

// ---------- whole lessons ----------

export type Step = { kind: 'teach'; what: Teach } | { kind: 'ask'; q: Question }
export type Teach =
  | { t: 'symbol'; s: string } | { t: 'tones' } | { t: 'placement' } | { t: 'blend' } | { t: 'char'; c: string } | { t: 'component'; id: string }
  | { t: 'word'; w: string; cat: string } | { t: 'phrase'; id: string } | { t: 'grammar'; id: string } | { t: 'sentence'; s: Sentence }
  | { t: 'warmup' } | { t: 'joined'; part: number } | { t: 'longer' } | { t: 'story'; s: MiniStory }

const T = (what: Teach): Step => ({ kind: 'teach', what })
const Q = (q: Question | null): Step[] => (q ? [{ kind: 'ask', q }] : [])

/** One mixed question about an item; index i rotates through the forms. */
export function mixed(item: Item, pool: Item[], i: number, r: Rng): McQ {
  if (item.kind === 'k') return ask.component(item, r)
  if (item.kind === 'z') return [ask.symbolSound, ask.symbolFor, item.solo ? ask.symbolListen : ask.symbolSound][i % 3](item, r, pool)
  const forms: ((a: Item, p: Item[], r: Rng) => McQ)[] = [ask.meaning, ask.toChinese]
  if (item.kind !== 'p' && item.pos !== 'part') forms.push(ask.reading)
  if (item.solo) forms.push(ask.listen)
  if (item.icon || item.swatch) forms.push(ask.picture)
  return forms[i % forms.length](item, pool, r)
}

/** Everything taught before a lesson, and in it. */
function metBy(l: Lesson): string[] {
  const out: string[] = []
  for (const x of levels.flatMap((v) => v.lessons)) { out.push(...lessonItems(x)); if (x.id === l.id) break }
  return out
}

export function buildLesson(l: Lesson, r: Rng): Step[] {
  setMet(metBy(l))
  switch (l.type) {
    case 'zhuyin': {
      const items = l.symbols.map((s) => itemById('z:' + s)!)
      const seen = zhuyinItems.slice()
      const out: Step[] = []
      items.forEach((it, i) => {
        out.push(T({ t: 'symbol', s: it.zh }))
        out.push(...Q(ask.symbolInWord(it, r)))
        if (i % 2 === 1) out.push(...Q(it.solo ? ask.symbolListen(it, r, items) : ask.symbolSound(it, r)), ...Q(ask.symbolFor(items[i - 1], r)))
      })
      shuffle(items, r).forEach((it, i) => out.push(...Q(i % 2 ? ask.symbolSound(it, r, seen) : it.solo ? ask.symbolListen(it, r, seen) : ask.symbolFor(it, r, seen))))
      if (items.length >= 4) out.push(...Q(match(items, r)))
      return out
    }
    case 'tones':
      // Listen freely first, then choose between two, and only then between all four.
      return [T({ t: 'tones' }), T({ t: 'warmup' }), ...toneQuestions(4, r, [[1, 4], [2, 4]]).flatMap(Q), T({ t: 'placement' }), ...toneMarkQuestions(r).flatMap(Q),
        ...toneQuestions(2, r, [[2, 3]]).flatMap(Q), ...toneQuestions(4, r).flatMap(Q)]
    case 'joined':
      return [...joined.flatMap((p, i) => [T({ t: 'joined', part: i }), ...shuffle(p.items, r).slice(0, 3).flatMap((x) => Q(joinedQuestion(x.z, r, 1)))]),
        ...shuffle(joinedAll, r).slice(0, 5).flatMap((x) => Q(joinedQuestion(x.z, r, 0)))]
    case 'blend': {
      const upto = levels[0].lessons.slice(0, levels[0].lessons.findIndex((x) => x.id === l.id))
      const taught = upto.flatMap((x) => (x.type === 'zhuyin' ? x.symbols : []))
      const ws = shuffle(l.words, r).sort((a, b) => parseReading(lexicon[a].py)[0].z.length - parseReading(lexicon[b].py)[0].z.length)
      const first = levels[0].lessons.find((x) => x.type === 'blend')!.id === l.id
      return [T({ t: first ? 'blend' : 'longer' }), ...ws.slice(0, 10).flatMap((w, i) => Q(buildQuestion(w, r, taught, { toneGiven: first && i < 5 })))]
    }
    case 'characters': {
      const items = l.chars.map((c) => itemById('c:' + c)!)
      const pool = charItems
      const out: Step[] = []
      items.forEach((it, i) => {
        out.push(T({ t: 'char', c: it.zh }), ...Q(ask.meaning(it, pool, r)))
        if (i > 0) out.push(...Q(ask.toChinese(items[i - 1], items, r)))
      })
      out.push(...Q(match(items, r)))
      shuffle(items, r).forEach((it, i) => out.push(...Q(i % 2 && it.solo ? ask.listen(it, pool, r) : it.pos === 'part' ? ask.meaning(it, pool, r) : ask.reading(it, pool, r))))
      const story = miniStories.find((m) => m.after === l.id)
      if (story) out.push(T({ t: 'story', s: story }), ...Q({ ...authored(story, r), text: { title: 'What you just read', lines: story.lines.map((x) => x.zh) } }))
      out.push(...Q(trace(pick(l.chars, r))))
      return out
    }
    case 'components': {
      const out: Step[] = []
      l.ids.forEach((id, i) => {
        out.push(T({ t: 'component', id }))
        if (i % 2) out.push(...Q(componentMeaning(l.ids[i - 1], r)), ...Q(componentMeaning(id, r)))
      })
      shuffle(l.ids, r).slice(0, 6).forEach((id) => out.push(...Q(componentIn(id, r))))
      return out
    }
    case 'words': {
      const items = l.words.map((w) => itemById('w:' + w)!)
      const out: Step[] = []
      items.forEach((it, i) => {
        out.push(T({ t: 'word', w: it.zh, cat: l.category }))
        if (i % 2) out.push(...Q(items[i - 1].icon || items[i - 1].swatch ? ask.picture(items[i - 1], vocabItems, r) : ask.meaning(items[i - 1], vocabItems, r)), ...Q(ask.meaning(it, vocabItems, r)))
      })
      out.push(...Q(match(items, r)))
      shuffle(items, r).forEach((it, i) => out.push(...Q([ask.toChinese, ask.listen, ask.reading][i % 3](it, vocabItems, r))))
      const ex = items.map((it) => it.example!).filter((e) => clozeGaps(e).length)
      if (ex.length) out.push(...Q(cloze(pick(ex, r), r)))
      return out
    }
    case 'phrases': {
      const items = phraseGroups.find((g) => g.id === l.group)!.phrases.map((p) => itemById('p:' + plain(p.zh))!)
      const out: Step[] = []
      items.forEach((it, i) => {
        out.push(T({ t: 'phrase', id: it.id }))
        if (i % 2) out.push(...Q(ask.meaning(items[i - 1], phraseItems, r)), ...Q(ask.listenMeaning(it, phraseItems, r)))
      })
      out.push(...Q(match(items, r)))
      shuffle(items, r).slice(0, 6).forEach((it, i) => out.push(...Q(i % 2 ? ask.listen(it, phraseItems, r) : ask.toChinese(it, phraseItems, r))))
      return out
    }
    case 'grammar': {
      const g = grammar.find((x) => x.id === l.note)!
      const long = g.examples.filter((e) => words(e.zh).length >= 3)
      return [T({ t: 'grammar', id: g.id }), ...g.checks.flatMap((c) => Q(authored(c, r, true))), ...shuffle(long, r).slice(0, 3).flatMap((e) => Q(arrange(e, r))),
        ...shuffle(g.examples, r).slice(0, 2).flatMap((e) => Q(sentenceMeaning(e, g.examples, r)))]
    }
    case 'sentences': {
      const ss = sentenceGroups.find((g) => g.id === l.group)!.sentences
      return [
        ...ss.flatMap((s, i) => [T({ t: 'sentence', s }), ...Q(i % 2 ? sentenceMeaning(ss[i - 1], allSentences, r) : cloze(s, r))]),
        ...shuffle(ss, r).flatMap((s) => Q(arrange(s, r))),
        ...shuffle(ss, r).slice(0, 4).flatMap((s, i) => Q(i % 2 ? sentenceMeaning(s, allSentences, r, true) : sentenceToChinese(s, allSentences, r))),
      ]
    }
    case 'checkpoint': return checkpoint(l.level, r).flatMap(Q)
    case 'conversation': {
      const c = conversations.find((x) => x.id === l.ref)!, text = { title: c.en, lines: c.lines.map((x) => `${x.who}： ${x.zh}`) }
      return c.questions.flatMap((q) => Q({ ...authored(q, r), text }))
    }
    case 'reading': {
      const t = readings.find((x) => x.id === l.ref)!, text = { title: t.en, lines: blockSentences(t.blocks).map((x) => x.zh) }
      return t.questions.flatMap((q) => Q({ ...authored(q, r), text }))
    }
  }
}

function checkpoint(level: number, r: Rng): Question[] {
  if (level === 2) return shuffle([...charItems, ...shuffle(componentItems, r).slice(0, 8)], r).slice(0, 20).map((it, i) => mixed(it, charItems, i, r))
  if (level === 1) return [...shuffle(zhuyinItems, r).slice(0, 14).map((it, i) => mixed(it, zhuyinItems, i, r)), ...toneQuestions(4, r), ...shuffle(['貓', '狗', '山', '水', '書', '花'], r).slice(0, 2).map((w) => buildQuestion(w, r))]
  return shuffle(vocabItems, r).slice(0, 20).map((it, i) => mixed(it, vocabItems, i, r))
}
