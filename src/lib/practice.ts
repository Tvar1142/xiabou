/** Practice sessions and the placement test, built from the same question makers as lessons. */
import { allSentences, categories, characters, charItems, componentItems, corpus, lessons, levels, lookAlikes, signs, phraseItems, vocabItems, zhuyinItems } from './content.ts'
import { arrange, ask, buildQuestion, cloze, lookQuestions, match, mixed, sentenceMeaning, setMet, signQuestion, toneQuestions, type Question } from './exercises.ts'
import { parseReading } from './phonetics.ts'
import { pick, shuffle, type Rng } from './rng.ts'
import { words } from './tokens.ts'
import type { Item } from './types.ts'

export type Mode = 'quiz' | 'listen' | 'match' | 'build' | 'type' | 'look' | 'signs' | 'arrange' | 'cloze' | 'timed' | 'mistakes'

export function buildPractice(mode: Mode, pool: Item[], r: Rng, n = 10): Question[] {
  setMet(pool.map((i) => i.id))
  // Building blocks only suit the mixed quizzes.
  if (!['quiz', 'timed', 'mistakes'].includes(mode)) { const p = pool.filter((i) => i.kind !== 'k'); pool = p.length >= 5 ? p : charItems.slice(0, 20) }
  const some = (k: number) => {
    const s = shuffle(pool, r); const out: Item[] = []
    while (s.length && out.length < k) out.push(...s.slice(0, k - out.length))
    return out
  }
  switch (mode) {
    case 'quiz': case 'timed': case 'mistakes':
      return some(n).map((it, i) => mixed(it, pool, i + Math.floor(r() * 5), r))
    case 'listen': {
      const ok = pool.filter((i) => i.solo)
      const src = ok.length ? ok : zhuyinItems.filter((i) => i.solo)
      const s = shuffle(src, r)
      return Array.from({ length: n }, (_, i) => {
        const it = s[i % s.length]
        return it.kind === 'z' ? ask.symbolListen(it, r, pool) : i % 3 === 2 ? ask.listenMeaning(it, pool, r) : ask.listen(it, pool, r)
      })
    }
    case 'match': return Array.from({ length: 4 }, (_, i) => match(pool, r, i % 2 && pool.some((p) => p.kind !== 'z') ? 'sound' : 'en'))
    case 'build': case 'type': {
      const syms = new Set(pool.filter((i) => i.kind === 'z').map((i) => i.zh))
      const known = new Set(pool.filter((i) => i.kind !== 'z').flatMap((i) => [...i.zh]))
      const ws = shuffle([...new Map([...charItems, ...vocabItems].filter((i) => i.zh.length === 1 && i.solo && i.pos !== 'part' && i.say === i.zh).map((w) => [w.zh, w])).values()], r)
      // Typing asks for a reading from memory, so it needs characters already studied. Building only needs the symbols.
      const fit = mode === 'type' ? ws.filter((w) => known.has(w.zh)) : ws.filter((w) => [...parseReading(w.py)[0].z].every((s) => syms.has(s)))
      // With too few characters studied, the first ones in the course stand in.
      const early = ws.filter((w) => charItems.slice(0, 20).some((c) => c.zh === w.zh))
      return (fit.length >= 5 ? fit : mode === 'type' ? [...fit, ...early.filter((w) => !fit.includes(w))] : ws).slice(0, n).map((w) => buildQuestion(w.zh, r, syms.size >= 10 ? [...syms] : undefined, mode === 'type' ? { keys: true, instruction: 'Type how you say this.' } : {}))
    }
    case 'look': {
      // Groups with the most familiar characters come first.
      const known = new Set(pool.flatMap((i) => [...i.zh]))
      const gs = shuffle(lookAlikes, r).map((g) => ({ g, k: g.chars.filter((c) => known.has(c)).length / g.chars.length })).sort((a, b) => b.k - a.k).slice(0, 5)
      return gs.flatMap(({ g }) => lookQuestions(g, r)).slice(0, n + 2)
    }
    case 'signs': return shuffle(signs, r).slice(0, n).map((s) => signQuestion(s, r))
    case 'arrange': return shuffle(sentencePool(pool, 3), r).slice(0, n).map((s) => arrange(s, r))
    case 'cloze': return shuffle(sentencePool(pool, 3), r).map((s) => cloze(s, r)).filter((q) => q !== null).slice(0, n)
  }
}

/** Sentences the learner has the best chance of reading, topped up with the easiest others. */
function sentencePool(pool: Item[], min: number): { zh: string; en: string; alt?: string[] }[] {
  const known = new Set(pool.filter((i) => i.kind !== 'z').flatMap((i) => [...i.zh]))
  const all = [...allSentences, ...categories.flatMap((c) => c.words.map((w) => ({ zh: w.zh, en: w.en })))].filter((s) => {
    const k = words(s.zh).length; return k >= min && k <= 9
  })
  // Only authored course sentences list every accepted word order, so others are used when their order is fixed.
  const safe = all.filter((s) => 'alt' in s || allSentences.includes(s) || fixedOrder(s.zh))
  const score = (s: { zh: string }) => { const c = words(s.zh).flatMap((w) => [...w.text]); return c.filter((x) => known.has(x)).length / c.length }
  return safe.map((s) => ({ s, k: score(s) })).sort((a, b) => b.k - a.k).slice(0, 40).map((x) => x.s)
}

const MOVABLE = new Set(['中午', '下午', '每天', '週末', '夏天', '冬天', '以前', '以後', '常常', '早餐', '一點', '一半', '我們', '現在', '有時候', '先'])
/** Days, months, parts of the day: they can stand before or after the subject. */
const TIME = /^(今|明|昨|早上|晚上|星期|週|禮拜)|[年月號點]$|(分鐘|小時)$/
/** No time word, comma or "and": such a sentence has one natural order. */
export function fixedOrder(zh: string): boolean {
  if (/[，、]/.test(zh)) return false
  const w = words(zh).map((t) => t.text)
  // Negatives and 會 are often said topic first in Taiwan (肉她不吃), so more than one order can be right.
  return !w.some((x) => MOVABLE.has(x) || TIME.test(x)) && new Set(w).size === w.length && !w.some((x) => ['先', '不', '沒', '沒有', '會', '不會', '不要', '別', '過', '都'].includes(x))
}

// ---------- placement test ----------

export interface Stage { id: string; title: string; about: string; unlocks: number; questions: Question[] }

export function placementStages(r: Rng): Stage[] {
  setMet([])
  const z = shuffle(zhuyinItems, r)
  const listenable = z.filter((i) => i.solo)
  const c = shuffle(charItems.filter((i) => i.pos !== 'part'), r)
  const v = shuffle(vocabItems, r)
  const s = shuffle(allSentences, r)
  return [
    { id: 'zhuyin', title: 'Zhuyin symbols', about: 'The sound symbols ㄅㄆㄇㄈ', unlocks: 1,
      questions: [...listenable.slice(0, 5).map((i) => ask.symbolListen(i, r)), ...toneQuestions(1, r), buildQuestion(pick(['貓', '狗', '山', '書'], r), r), buildQuestion(pick(['水', '花', '牛', '茶'], r), r)] },
    { id: 'chars', title: 'Common characters', about: 'Single characters such as 我 and 水', unlocks: 2,
      questions: c.slice(0, 10).map((i, k) => (k % 2 ? ask.toChinese(i, charItems, r) : ask.meaning(i, charItems, r))) },
    { id: 'words', title: 'Everyday words', about: 'Words such as 捷運 and 早餐', unlocks: 3,
      questions: v.slice(0, 10).map((i, k) => (k % 2 ? ask.toChinese(i, vocabItems, r) : ask.meaning(i, vocabItems, r))) },
    { id: 'sentences', title: 'Phrases and sentences', about: 'Whole lines of text', unlocks: 5,
      questions: [...shuffle(phraseItems, r).slice(0, 4).map((i) => ask.meaning(i, phraseItems, r)), ...s.slice(0, 6).map((x) => sentenceMeaning(x, allSentences, r))] },
  ]
}

/** Lessons to mark as tested out after passing a stage. */
export const lessonsThrough = (level: number) => levels.filter((l) => l.id <= level).flatMap((l) => l.lessons.map((x) => x.id))

// ---------- decks ----------

export interface Deck { id: string; en: string; zh: string; icon: string; items: Item[] }
export const decks: Deck[] = [
  { id: 'zhuyin', en: 'Zhuyin symbols', zh: '注音符號', icon: 'speaking-head', items: zhuyinItems },
  { id: 'parts', en: 'Building blocks', zh: '部件', icon: 'puzzle-piece', items: componentItems },
  { id: 'chars', en: `${characters.length} first characters`, zh: '基本漢字', icon: 'memo', items: charItems },
  ...categories.map((c) => ({ id: 'cat-' + c.id, en: c.en, zh: c.zh, icon: c.icon, items: c.words.map((w) => vocabItems.find((i) => i.zh === w.w)!) })),
  { id: 'phrases', en: 'Everyday phrases', zh: '常用句', icon: 'speech-balloon', items: phraseItems },
]
export { corpus, lessons }
