import { episodes, itemById, lessonItems, lessons, levels, readingCoverage, readings, readingSrcs, vocabItems } from './content.ts'
import { addDays, dayKey, lastDays } from './dates.ts'
import { isDue, isMastered } from './srs.ts'
import type { Episode, Lesson } from './types.ts'
import type { Day, Progress } from './store.ts'

/** A day counts toward the streak when something was finished or reviewed, not just opened. */
const active = (d?: Day) => !!d && (d.lessons > 0 || d.reviews > 0 || d.total > 0)

/**
 * Days in a row, counting back. One missed day in any seven is a rest day: it
 * adds nothing and breaks nothing. Two in a row, or a second within the week, do.
 */
export function streakInfo(days: Record<string, Day>, now: number): { n: number; rested: boolean } {
  let t = now, n = 0, sinceRest = 99, rested = false
  if (!active(days[dayKey(t)])) t = addDays(t, -1) // today is still open
  const yesterday = dayKey(addDays(now, -1))
  for (;;) {
    if (active(days[dayKey(t)])) { n++; sinceRest++ }
    else {
      if (sinceRest < 6 || !active(days[dayKey(addDays(t, -1))])) break
      if (dayKey(t) === yesterday) rested = true
      sinceRest = 0
    }
    t = addDays(t, -1)
  }
  return { n, rested: rested && n > 0 }
}
export const streak = (days: Record<string, Day>, now: number): number => streakInfo(days, now).n
export function bestStreak(days: Record<string, Day>): number {
  let best = 0
  for (const k of Object.keys(days)) if (active(days[k])) { const [y, m, d] = k.split('-').map(Number); best = Math.max(best, streak(days, new Date(y, m - 1, d, 12).getTime())) }
  return best
}
/** Only ever goes up. */
export const daysStudied = (days: Record<string, Day>): number => Object.values(days).filter(active).length

const done = (p: Pick<Progress, 'lessons'>, id: string) => { const r = p.lessons[id]; return !!r && r.how !== 'tried' }
export type LessonState = 'passed' | 'skipped' | 'tested' | 'open' | 'locked'
export function lessonState(p: Pick<Progress, 'lessons'>, i: number): LessonState {
  const r = p.lessons[lessons[i].id]
  if (r && r.how !== 'tried') return r.how as LessonState
  return i === 0 || done(p, lessons[i - 1].id) || i < reached(p) ? 'open' : 'locked'
}
/** How far along the path the learner has got. Texts and conversations are open to everyone, so they don't count. */
function reached(p: Pick<Progress, 'lessons'>): number {
  for (let i = lessons.length - 1; i >= 0; i--) if (lessons[i].type !== 'reading' && lessons[i].type !== 'conversation' && done(p, lessons[i].id)) return i
  return -1
}
/** Lessons added by an update behind where the learner already is. */
export const addedBehind = (p: Pick<Progress, 'lessons'>): Lesson[] => { const at = reached(p); return lessons.filter((l, i) => i < at && !done(p, l.id)) }
/** The next unfinished lesson ahead; then anything added or skipped behind; null when all are done. */
export function nextLesson(p: Pick<Progress, 'lessons'>): Lesson | null {
  const at = reached(p)
  return lessons.find((l, i) => i > at && !done(p, l.id)) ?? addedBehind(p)[0] ?? lessons.find((l) => p.lessons[l.id]?.how === 'skipped') ?? null
}

export function currentLevel(p: Pick<Progress, 'lessons'>) {
  const n = nextLesson(p); return n ? levels.find((l) => l.lessons.some((x) => x.id === n.id))! : levels[levels.length - 1]
}

export function knownIds(p: Pick<Progress, 'cards'>): Set<string> {
  return new Set(Object.values(p.cards).filter((c) => c.reps > 0).map((c) => c.id))
}

export function totals(p: Progress, now: number) {
  const cards = Object.values(p.cards).filter((c) => c.reps > 0 && itemById(c.id))
  const of = (k: string) => cards.filter((c) => c.id.startsWith(k + ':'))
  const words = [...of('w'), ...of('p')]
  const days = Object.values(p.days)
  const right = days.reduce((a, d) => a + d.right, 0), total = days.reduce((a, d) => a + d.total, 0)
  const known = knownIds(p)
  const chars = new Set<string>()
  for (const id of known) if (id[0] === 'c' || id[0] === 'w') for (const c of id.slice(2)) chars.add(c)
  return {
    xp: days.reduce((a, d) => a + d.xp, 0),
    symbols: of('z').length,
    chars: chars.size,
    charCards: of('c').length,
    words: words.length,
    mastered: words.filter(isMastered).length + of('c').filter(isMastered).length,
    vocabTotal: vocabItems.length,
    accuracy: total ? right / total : null,
    due: Object.values(p.cards).filter((c) => isDue(c, now) && itemById(c.id)).length,
    lessonsDone: lessons.filter((l) => p.lessons[l.id]?.how === 'passed').length,
    streak: streak(p.days, now),
    today: p.days[dayKey(now)],
  }
}

/** Share of all characters printed in this app's reading library that the learner has studied. */
export function readingEstimate(p: Pick<Progress, 'cards'>): { pct: number; label: string; next: string } {
  const { pct } = readingCoverage(readings.flatMap(readingSrcs), knownIds(p))
  const bands: [number, string, string][] = [
    [0.02, 'Not reading yet', 'Learn your first characters to start this estimate.'],
    [0.2, 'First characters', 'You can pick out familiar characters on signs.'],
    [0.4, 'Signs and labels', 'You can catch key words on signs and labels.'],
    [0.6, 'Menus and messages', 'You can follow short messages and find dishes on a menu.'],
    [0.75, 'Short stories', 'You can read short stories with a little help.'],
    [2, 'Reading with little help', 'You can read most of this library without Zhuyin.'],
  ]
  const [, label, next] = bands.find(([b]) => pct < b)!
  return { pct, label, next }
}

// ---------- the story and today's plan ----------

export const taleOpen = (p: Pick<Progress, 'lessons'>, e: Episode) => done(p, e.after)
export const nextTale = (p: Pick<Progress, 'lessons' | 'tales'>): Episode | null => episodes.find((e) => !p.tales[e.id]) ?? null

/** Reviews a day that keep pace with one lesson a day, by daily goal in minutes. */
const CAP: Record<number, number> = { 5: 15, 10: 25, 15: 40, 30: 60 }
export interface Plan { back: boolean; cards: number; reviewed: number; cardsDone: boolean; lesson: Lesson | null; lessonDone: boolean; tale: Episode | null; taleDone: boolean; allDone: boolean }
/** A short list for today: reviews first, then one lesson, then an episode of the story if one is open. */
export function todayPlan(p: Progress, now: number): Plan {
  const today = p.days[dayKey(now)], due = Object.values(p.cards).filter((c) => isDue(c, now) && itemById(c.id)).length
  const last = Object.keys(p.days).filter((k) => active(p.days[k]) && k !== dayKey(now)).sort().at(-1)
  const back = !!last && last < dayKey(addDays(now, -4))
  const cap = back ? 10 : CAP[p.settings.goal] ?? 25, reviewed = today?.reviews ?? 0
  const cards = Math.max(0, Math.min(due, cap - reviewed)), lesson = nextLesson(p), t = nextTale(p), tale = t && taleOpen(p, t) ? t : null
  const cardsDone = cards === 0, lessonDone = (today?.lessons ?? 0) > 0 || !lesson, taleDone = (today?.reads ?? 0) > 0 || !tale
  return { back, cards, reviewed, cardsDone, lesson, lessonDone, tale, taleDone, allDone: cardsDone && lessonDone && taleDone }
}

export function week(p: Pick<Progress, 'days'>, now: number) {
  const keys = lastDays(now, 7)
  const days = keys.map((k) => ({ key: k, day: p.days[k] }))
  const sum = (f: (d: Day) => number) => days.reduce((a, x) => a + (x.day ? f(x.day) : 0), 0)
  return { days, minutes: Math.round(sum((d) => d.sec) / 60), xp: sum((d) => d.xp), lessons: sum((d) => d.lessons), reviews: sum((d) => d.reviews), items: sum((d) => d.items), right: sum((d) => d.right), total: sum((d) => d.total) }
}

export const levelProgress = (p: Pick<Progress, 'lessons'>, id: number) => {
  const l = levels.find((x) => x.id === id)!
  return { done: l.lessons.filter((x) => p.lessons[x.id]?.how === 'passed' || p.lessons[x.id]?.how === 'tested').length, total: l.lessons.length }
}
export { lessonItems }
