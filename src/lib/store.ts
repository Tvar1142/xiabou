/** Learner state: settings, progress, reviews. Saved on this device, and to the artifact's private store when there is one. */
import { create } from 'zustand'
import { cardId, itemById, lessonById, lessonItems, lessons, lexicon } from './content.ts'
import { introduce, isMastered, newCard, schedule, type Card, type Rating } from './srs.ts'
import { addDays, dayKey } from './dates.ts'
import { earned } from './badges.ts'
import type { Question } from './exercises.ts'

export interface Settings {
  zhuyin: boolean
  pinyin: boolean
  english: boolean
  rate: number
  autoplay: boolean
  /** Hear lessons in the recorded Taiwanese voice, when this copy of the app has it */
  recorded: boolean
  /** The device's voice, for everything else: 'auto', 'phone' (name only the language and let the device decide), or a voice id from this device */
  voice: string
  size: number
  face: 'sans' | 'kai'
  goal: 5 | 10 | 15 | 30
  sounds: boolean
  theme: 'system' | 'light' | 'dark'
}
export interface Day { sec: number; xp: number; right: number; total: number; lessons: number; reviews: number; items: number; /** Stories and texts read to the end */ reads?: number }
export interface LessonRecord { best: number; times: number; at: number; how: 'passed' | 'skipped' | 'tested' | 'tried' }
export interface Miss { id: string; n: number; at: number }
/** Ear training, by pair: questions answered, questions right, and the latest score out of ten */
export interface Ear { n: number; right: number; last: number; at: number }
export interface Progress {
  v: 1
  settings: Settings
  started: boolean
  days: Record<string, Day>
  lessons: Record<string, LessonRecord>
  cards: Record<string, Card>
  misses: Record<string, Miss>
  badges: Record<string, number>
  best: { timed: number }
  ear: Record<string, Ear>
  /** Words saved from outside the course, with everything needed to show them again */
  mine: Record<string, { py: string; en: string; note?: string }>
  /** Story episodes finished, by number */
  tales: Record<string, number>
  updatedAt: number
  resetAt: number
}

export const PASS = 0.8
export const defaultSettings: Settings = {
  zhuyin: true, pinyin: false, english: true, rate: 0.85, autoplay: true, recorded: true, voice: 'auto', size: 1, face: 'sans', goal: 10, sounds: true, theme: 'system',
}
export const emptyProgress = (): Progress => ({
  v: 1, settings: { ...defaultSettings }, started: false, days: {}, lessons: {}, cards: {}, misses: {}, badges: {}, best: { timed: 0 }, ear: {}, mine: {}, tales: {}, updatedAt: 0, resetAt: 0,
})
const emptyDay = (): Day => ({ sec: 0, xp: 0, right: 0, total: 0, lessons: 0, reviews: 0, items: 0 })

export interface SessionResult {
  credit: number; total: number; missed: string[]; seen: string[]
  /** Questions missed the first time, with what was chosen. Shown at the end, never saved. */
  wrong?: { q: Question; chose?: string }[]
}

interface Actions {
  set(patch: Partial<Settings>): void
  begin(goal: Settings['goal']): void
  addTime(sec: number): void
  finishLesson(id: string, r: SessionResult): { passed: boolean; accuracy: number; xp: number; first: boolean }
  skipTo(id: string): void
  testOut(ids: string[]): void
  rate(id: string, rating: Rating): void
  addCards(ids: string[]): number
  removeCard(id: string): void
  finishPractice(r: SessionResult, xp: number): void
  recordTimed(score: number): boolean
  recordEar(id: string, right: number, n: number): void
  finishTale(id: number, r: SessionResult): void
  newBadges: string[]
  clearNewBadges(): void
  replace(p: Progress): void
  reset(): void
}
export type State = Progress & Actions

const bump = (days: Record<string, Day>, now: number, f: (d: Day) => void) => {
  const k = dayKey(now); const d = { ...emptyDay(), ...days[k] }; f(d); return { ...days, [k]: d }
}

/** Characters the course has since replaced. A learner's old card moves over with its history. */
const RENAMED: Record<string, string> = { 'c:姐': 'c:姊' }
function renamed(p: Progress): Progress {
  const cards = { ...p.cards }, misses = { ...p.misses }
  for (const [a, b] of Object.entries(RENAMED)) {
    if (cards[a]) { cards[b] ??= { ...cards[a], id: b }; delete cards[a] }
    if (misses[a]) { misses[b] ??= { ...misses[a], id: b }; delete misses[a] }
  }
  return { ...p, cards, misses }
}

export const useStore = create<State>((set, get) => {
  /** All changes go through here so the timestamp and badges stay right. */
  const commit = (patch: Partial<Progress>) => {
    const next = { ...get(), ...patch, updatedAt: Date.now() }
    const fresh = earned(next).filter((b) => !next.badges[b])
    if (fresh.length) {
      const badges = { ...next.badges }; fresh.forEach((b) => { badges[b] = Date.now() })
      set({ ...patch, badges, updatedAt: next.updatedAt, newBadges: [...get().newBadges, ...fresh] })
    } else set({ ...patch, updatedAt: next.updatedAt })
  }
  const withMisses = (misses: Record<string, Miss>, r: SessionResult, now: number) => {
    const out = { ...misses }
    const bad = new Set(r.missed)
    for (const id of bad) out[id] = { id, n: (out[id]?.n ?? 0) + 1, at: now }
    // A clean answer works one earlier miss off the list.
    for (const id of new Set(r.seen)) if (!bad.has(id) && out[id]) { const n = out[id].n - 1; if (n <= 0) delete out[id]; else out[id] = { ...out[id], n } }
    return out
  }
  return {
    ...emptyProgress(),
    newBadges: [],
    set: (patch) => commit({ settings: { ...get().settings, ...patch } }),
    begin: (goal) => commit({ started: true, settings: { ...get().settings, goal } }),
    addTime: (sec) => commit({ days: bump(get().days, Date.now(), (d) => { d.sec += sec }) }),
    finishLesson(id, r) {
      const now = Date.now(), s = get()
      const accuracy = r.total ? r.credit / r.total : 1
      const lesson = lessonById.get(id)!
      const passed = accuracy >= (lesson.pass ?? PASS) - 1e-9
      const old = s.lessons[id]
      const first = old?.how !== 'passed'
      const xp = Math.round(r.credit) * 2 + (passed ? (first ? 20 : 5) : 0) + (accuracy === 1 && r.total > 0 ? 5 : 0)
      const cards = { ...s.cards }
      let added = 0
      if (passed) for (const it of lessonItems(lesson)) if (!cards[it]) { cards[it] = introduce(it, r.missed.includes(it), now); added++ }
      commit({
        cards, misses: withMisses(s.misses, r, now),
        lessons: { ...s.lessons, [id]: { best: Math.max(old?.best ?? 0, accuracy), times: (old?.times ?? 0) + 1, at: now, how: passed || old?.how === 'passed' ? 'passed' : old?.how ?? 'tried' } },
        days: bump(s.days, now, (d) => { d.xp += xp; d.right += r.credit; d.total += r.total; d.items += added; if (passed) d.lessons++; if (lesson.type === 'reading') d.reads = (d.reads ?? 0) + 1 }),
      })
      return { passed, accuracy, xp, first }
    },
    skipTo(id) {
      const s = get(), at = lessons.findIndex((l) => l.id === id), out = { ...s.lessons }
      for (const l of lessons.slice(0, at)) if (!isOpen(out[l.id])) out[l.id] = { best: out[l.id]?.best ?? 0, times: out[l.id]?.times ?? 0, at: Date.now(), how: 'skipped' }
      commit({ lessons: out })
    },
    testOut(ids) {
      const s = get(), now = Date.now(), out = { ...s.lessons }, cards = { ...s.cards }
      for (const id of ids) {
        if (!isOpen(out[id])) out[id] = { best: out[id]?.best ?? 0, times: out[id]?.times ?? 0, at: now, how: 'tested' }
        // Known items enter reviews spread over the next two weeks, so nothing is assumed forever.
        lessonItems(lessonById.get(id)!).forEach((it, i) => { if (!cards[it]) { const c = introduce(it, false, now); const ivl = 4 + (i * 3 + id.length) % 11; cards[it] = { ...c, ivl, due: addDays(now, ivl) } } })
      }
      commit({ lessons: out, cards })
    },
    rate(id, rating) {
      const s = get(), now = Date.now()
      const card = s.cards[id] ?? newCard(id, now)
      commit({
        cards: { ...s.cards, [id]: schedule(card, rating, now) },
        days: bump(s.days, now, (d) => { d.reviews++; d.xp += rating === 1 ? 1 : 2; d.total++; if (rating > 1) d.right++ ; if (!s.cards[id]) d.items++ }),
      })
    },
    addCards(ids) {
      const s = get(), now = Date.now(), cards = { ...s.cards }, mine = { ...s.mine }; let n = 0
      for (const raw of ids) {
        const id = raw.startsWith('w:') ? cardId(raw.slice(2)) : raw
        if (cards[id] || !itemById(id)) continue
        cards[id] = newCard(id, now); n++
        const e = id.startsWith('w:') ? lexicon[id.slice(2)] : undefined
        if (e?.pos === 'x') mine[id.slice(2)] = { py: e.py, en: e.en, note: e.note }
      }
      if (n) commit({ cards, mine, days: bump(s.days, now, (d) => { d.items += n }) })
      return n
    },
    removeCard(id) { const cards = { ...get().cards }, mine = { ...get().mine }; delete cards[id]; delete mine[id.slice(2)]; commit({ cards, mine }) },
    finishPractice(r, xp) {
      const s = get(), now = Date.now()
      commit({ misses: withMisses(s.misses, r, now), days: bump(s.days, now, (d) => { d.xp += xp; d.right += r.credit; d.total += r.total }) })
    },
    recordTimed(score) { const s = get(); if (score <= s.best.timed) return false; commit({ best: { ...s.best, timed: score } }); return true },
    finishTale(id, r) {
      const s = get(), now = Date.now()
      commit({ tales: { ...s.tales, [id]: now }, days: bump(s.days, now, (d) => { d.reads = (d.reads ?? 0) + 1; d.xp += 10; d.right += r.credit; d.total += r.total }) })
    },
    recordEar(id, right, n) { const s = get(), e = s.ear[id]; commit({ ear: { ...s.ear, [id]: { n: (e?.n ?? 0) + n, right: (e?.right ?? 0) + right, last: right / n, at: Date.now() } } }) },
    clearNewBadges: () => set({ newBadges: [] }),
    replace: (p) => {
      p = renamed(p)
      for (const [w, e] of Object.entries(p.mine ?? {})) if (!Object.hasOwn(lexicon, w)) lexicon[w] = { ...e, pos: 'x' }
      set({ ...emptyProgress(), ...p, settings: { ...defaultSettings, ...p.settings }, newBadges: [] })
    },
    reset: () => set({ ...emptyProgress(), started: false, settings: get().settings, resetAt: Date.now(), updatedAt: Date.now(), newBadges: [] }),
  }
})

export const isOpen = (r?: LessonRecord) => !!r && r.how !== 'tried'

export const snapshot = (s: State): Progress => ({
  v: 1, settings: s.settings, started: s.started, days: s.days, lessons: s.lessons, cards: s.cards, misses: s.misses, badges: s.badges, best: s.best, ear: s.ear, mine: s.mine, tales: s.tales,
  updatedAt: s.updatedAt, resetAt: s.resetAt,
})
export { isMastered }
