import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import { allSentences, categories, charBy, charItems, componentItems, components, corpus, earPairs, itemById, joined, lessons, lexicon, lookAlikes, phraseItems, shortGloss, signs, vocabItems, zhuyinItems } from '../src/lib/content'
import { ask, buildLesson, buildQuestion, checkArrange, checkBuild, cloze, componentIn, earDrill, gradeBuild, joinedQuestion, lookQuestions, match, otherTone, sameMeaning, setMet, signQuestion, sameSound, type McQ, type Question } from '../src/lib/exercises'
import { buildPractice, decks, fixedOrder, placementStages } from '../src/lib/practice'
import { parseReading, zhuyinLine } from '../src/lib/phonetics'
import { search } from '../src/lib/search'
import { seeded } from '../src/lib/rng'
import { words } from '../src/lib/tokens'

const label = (f: any) => JSON.stringify(f)
function checkMc(q: McQ) {
  const ids = q.options.map((o) => o.id)
  expect(new Set(ids).size).toBe(ids.length)
  expect(ids.filter((i) => i === q.answer)).toHaveLength(1)
  // No two options look the same, so no wrong option can look right.
  const faces = q.options.map((o) => label(o.face))
  expect(new Set(faces).size, q.form + faces.join('|')).toBe(faces.length)
  const least = /^(ear|tone-pair|look-alike)/.test(q.form) ? 2 : q.form === 'authored' || q.form.startsWith('sentence') ? 3 : 4
  expect(q.options.length, q.form).toBeGreaterThanOrEqual(least)
  if (q.silent) checkMc(q.silent)
}
function checkQ(q: Question) {
  if (q.kind === 'mc') checkMc(q)
  if (q.kind === 'arrange') {
    expect(q.accept.length).toBeGreaterThan(0)
    for (const a of q.accept) { expect([...a].sort()).toEqual([...q.tiles].sort()); expect(checkArrange(q, a)).toBe(true) }
    const wrong = [...q.accept[0]].reverse()
    if (!q.accept.some((a) => a.join() === wrong.join())) expect(checkArrange(q, wrong)).toBe(false)
    expect(checkArrange(q, q.accept[0].slice(1))).toBe(false)
  }
  if (q.kind === 'build') {
    for (const s of q.target.z) expect(q.tiles).toContain(s)
    expect(checkBuild(q, [...q.target.z], q.target.tone)).toBe(true)
    expect(checkBuild(q, [...q.target.z], q.target.tone === 1 ? 2 : 1)).toBe(false)
    expect(checkBuild(q, [...q.target.z], null)).toBe(false)
  }
  if (q.kind === 'match') {
    expect(q.pairs.length).toBeGreaterThanOrEqual(3)
    expect(new Set(q.pairs.map((p) => label(p.left))).size).toBe(q.pairs.length)
    expect(new Set(q.pairs.map((p) => label(p.right))).size).toBe(q.pairs.length)
  }
}

describe('every lesson, many shuffles', () => {
  for (const l of lessons) it(l.id, () => {
    for (let s = 0; s < 25; s++) {
      const steps = buildLesson(l, seeded(s * 977 + 1))
      const qs = steps.filter((x) => x.kind === 'ask')
      expect(qs.length).toBeGreaterThan(l.type === 'conversation' ? 1 : 2)
      qs.forEach((x) => checkQ(x.q))
    }
  })
})

describe('distractors never fit the prompt', () => {
  const all = [...charItems, ...vocabItems, ...phraseItems]
  const byZh = (src: string, kind: string) => all.find((i) => i.src === src && i.kind === kind)!
  it('meaning and to-chinese', () => {
    for (const it0 of all) for (let s = 0; s < 8; s++) {
      const r = seeded(s + 5)
      const q = ask.toChinese(it0, all, r)
      for (const o of q.options) if (o.id !== q.answer) expect(sameMeaning(it0, byZh((o.face as any).src, it0.kind)), it0.zh).toBe(false)
      const m = ask.meaning(it0, all, r)
      for (const o of m.options) if (o.id !== m.answer) expect((o.face as any).text).not.toBe(it0.en)
    }
  })
  it('listening options never sound like the answer', () => {
    for (const it0 of all.filter((i) => i.solo)) for (let s = 0; s < 8; s++) {
      const q = ask.listen(it0, all, seeded(s + 9))
      for (const o of q.options) if (o.id !== q.answer) expect(sameSound(it0, byZh((o.face as any).src, it0.kind)), it0.zh).toBe(false)
    }
  })
  it('reading options never include an accepted reading', () => {
    for (const it0 of [...charItems, ...vocabItems]) for (let s = 0; s < 8; s++) {
      const q = ask.reading(it0, all, seeded(s + 3))
      for (const o of q.options) if (o.id !== q.answer) {
        expect((o.face as any).py).not.toBe(it0.py); expect((o.face as any).py).not.toBe(it0.alt)
      }
    }
  })
  it('symbol-in-word has exactly one word with the symbol', () => {
    for (const z of zhuyinItems) for (let s = 0; s < 10; s++) {
      const q = ask.symbolInWord(z, seeded(s))
      const hits = q.options.filter((o) => parseReading(lexicon[(o.face as any).w].py).some((x) => x.z.includes(z.zh)))
      expect(hits.map((h) => h.id)).toEqual([q.answer])
    }
  })
  it('component questions have exactly one match', () => {
    for (const c of components) for (let s = 0; s < 20; s++) {
      const q = componentIn(c.id, seeded(s))
      expect(q, c.id).not.toBeNull()
      const hits = q!.options.filter((o) => charBy.get((o.face as any).src)!.parts.includes(c.id))
      expect(hits.map((h) => h.id)).toEqual([q!.answer])
    }
  })
  it('cloze: only the answer matches the English line', () => {
    let made = 0
    for (const s of corpus) for (let k = 0; k < 4; k++) {
      const q = cloze(s, seeded(k)); if (!q) continue
      made++; checkMc(q)
      const gapWord = (q.options.find((o) => o.id === q.answer)!.face as any).src
      for (const o of q.options) if (o.id !== q.answer) {
        const w = (o.face as any).src
        expect(sameMeaning({ zh: gapWord, en: lexicon[gapWord].en }, { zh: w, en: lexicon[w].en })).toBe(false)
        expect(words(s.zh).map((t) => t.text)).not.toContain(w)
      }
    }
    expect(made).toBeGreaterThan(300)
  })
})

describe('practice and placement', () => {
  it('every deck works in every mode, even tiny ones', () => {
    for (const d of [...decks, { id: 'tiny', items: vocabItems.slice(0, 2) }]) for (const m of ['quiz', 'listen', 'match', 'build', 'type', 'look', 'signs', 'arrange', 'cloze', 'timed'] as const)
      for (let s = 0; s < 4; s++) {
        const pool = d.items.length < 5 && m === 'match' ? [...d.items, ...vocabItems.slice(10, 20)] : d.items
        const qs = buildPractice(m, pool, seeded(s), 10)
        expect(qs.length, d.id + m).toBeGreaterThan(0); qs.forEach(checkQ)
      }
  })
  it('mixed sets of symbols, characters, words and phrases', () => {
    const all = [...zhuyinItems, ...componentItems, ...charItems, ...vocabItems, ...phraseItems]
    for (let s = 0; s < 120; s++) {
      const r = seeded(s), pool = [...all].sort(() => r() - 0.5).slice(0, 5 + (s % 40))
      for (const m of ['quiz', 'listen', 'match', 'build', 'type', 'look', 'signs', 'arrange', 'cloze', 'mistakes'] as const) buildPractice(m, pool, r, 10).forEach(checkQ)
    }
  })
  it('placement', () => { for (let s = 0; s < 40; s++) placementStages(seeded(s)).forEach((st) => { expect(st.questions.length).toBeGreaterThanOrEqual(8); st.questions.forEach(checkQ) }) })
  it('free-order sentences are kept out of ordering practice', () => {
    expect(fixedOrder('我 每天 學 中文。')).toBe(false); expect(fixedOrder('我 喜歡 台灣。')).toBe(true)
    expect(fixedOrder('她 不 吃 肉。')).toBe(false); expect(fixedOrder('我 會 說 中文。')).toBe(false)
  })
})

describe('added after the first review', () => {
  const ref = JSON.parse(fs.readFileSync(new URL('../scripts/reference/readings.json', import.meta.url), 'utf8')) as Record<string, Record<string, string[]>>
  it('a wrong-tone option is never a reading any reference accepts', () => {
    let made = 0
    for (const i of [...charItems, ...vocabItems]) for (let s = 0; s < 6; s++) {
      const py = otherTone(i, seeded(s)); if (!py) continue
      made++; const z = parseReading(py).map(zhuyinLine)
      expect(ref[i.zh]?.[z.join(' ')], i.zh + py).toBeUndefined(); expect(ref[i.zh.slice(-1)]?.[z[z.length - 1]], i.zh + py).toBeUndefined()
    }
    expect(made).toBeGreaterThan(400)
  })
  it('wrong options come from what has been taught, when there is enough of it', () => {
    const l = lessons.filter((x) => x.type === 'characters')[8], taught = new Set(lessons.slice(0, lessons.indexOf(l) + 1).flatMap((x) => (x.type === 'characters' ? x.chars : [])))
    let hit = 0, all = 0
    for (let s = 0; s < 20; s++) for (const x of buildLesson(l, seeded(s))) if (x.kind === 'ask' && x.q.kind === 'mc' && x.q.form === 'to-chinese') for (const o of x.q.options) { all++; if (taught.has((o.face as any).src)) hit++ }
    expect(hit / all).toBeGreaterThan(0.95)
  })
  it('ear drills play one of two different real syllables, evenly', () => {
    for (const p of earPairs) for (let s = 0; s < 10; s++) {
      const qs = earDrill(p, seeded(s)); expect(qs).toHaveLength(10); qs.forEach(checkMc)
      const side = qs.map((q) => { const f = q.options.find((o) => o.id === q.answer)!.face as any; return p.kind === 'tone' ? String(f.n) === p.a[0] : p.swap ? f.z.startsWith(p.swap[0]) : f.z.includes(p.a) })
      expect(side.filter(Boolean)).toHaveLength(5)
      for (const q of qs) expect(q.prompt.audio).toBe(q.reveal!.compare![0].say)
    }
  })
  it('joined sounds, look-alikes and signs have one right answer', () => {
    for (let s = 0; s < 20; s++) {
      joined.flatMap((p) => p.items).forEach((x) => { checkMc(joinedQuestion(x.z, seeded(s), 0)); checkMc(joinedQuestion(x.z, seeded(s), 1)) })
      lookAlikes.forEach((g) => lookQuestions(g, seeded(s)).forEach((q) => { checkMc(q); expect(q.options.filter((o) => q.prompt.cloze!.src.includes((o.face as any).src))).toHaveLength(1) }))
      signs.forEach((x) => { const q = signQuestion(x, seeded(s)); checkMc(q); for (const o of q.options) if (o.id !== q.answer && x.group) expect((o.face as any).s.group).not.toBe(x.group) })
    }
  })
  it('building gives half credit and says which half was wrong', () => {
    const q = buildQuestion('馬', seeded(1)), z = [...q.target.z]
    expect(gradeBuild(q, z, 3)).toEqual({ ok: true, credit: 1 })
    expect(gradeBuild(q, z, 1)).toMatchObject({ ok: false, credit: 0.5 }); expect(gradeBuild(q, z, 1).note).toContain('symbols are right')
    expect(gradeBuild(q, ['ㄇ'], 3)).toMatchObject({ ok: false, credit: 0.5 }); expect(gradeBuild(q, ['ㄇ'], 1)).toMatchObject({ ok: false, credit: 0 })
    expect(gradeBuild({ ...q, toneGiven: true }, ['ㄇ'], 3).credit).toBe(0)
  })
  it('practice only asks for symbols already studied', () => {
    const some = zhuyinItems.filter((i) => 'ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄚㄛㄜㄧㄨㄩ'.includes(i.zh)), ok = new Set(some.map((i) => i.zh))
    setMet([]); for (let s = 0; s < 10; s++) for (const q of buildPractice('build', some, seeded(s))) if (q.kind === 'build') for (const c of [...q.target.z, ...q.tiles]) expect(ok.has(c), q.src + c).toBe(true)
  })
  it('short glosses keep their brackets, and other names can be searched', () => {
    expect(shortGloss('to be (is, am, are)')).toBe('to be (is, am, are)'); expect(shortGloss('mom, mother')).toBe('mom')
    expect(search('bathroom')[0].key).toBe('廁所'); expect(search('bubble tea')[0].key).toContain('奶茶')
  })
})

describe('sizes promised in the brief', () => {
  it('has the initial content', () => {
    expect(zhuyinItems).toHaveLength(37); expect(charItems.length).toBeGreaterThanOrEqual(100)
    expect(vocabItems.length).toBeGreaterThanOrEqual(150); expect(phraseItems.length).toBeGreaterThanOrEqual(50)
    expect(allSentences).toHaveLength(30); expect(categories).toHaveLength(15)
    expect(itemById('w:朋友')?.py).toBe('peng2 you3')
  })
  it('match never repeats', () => { for (let s = 0; s < 60; s++) checkQ(match(vocabItems, seeded(s))) })
})
