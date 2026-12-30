import { beforeEach, describe, expect, it } from 'vitest'
import { lessons, lessonItems } from '../src/lib/content'
import { addDays, dayKey } from '../src/lib/dates'
import { addedBehind, bestStreak, daysStudied, lessonState, nextLesson, nextTale, readingEstimate, streak, streakInfo, todayPlan, totals, week } from '../src/lib/stats'
import { emptyProgress, snapshot, useStore } from '../src/lib/store'
import { merge, parseProgress } from '../src/lib/storage'

const st = () => useStore.getState()
const res = (credit: number, total: number, missed: string[] = []) => ({ credit, total, missed, seen: [] })
beforeEach(() => st().replace(emptyProgress()))

describe('unlocking', () => {
  it('needs 80 percent', () => {
    expect(lessonState(st(), 0)).toBe('open'); expect(lessonState(st(), 1)).toBe('locked')
    expect(st().finishLesson('z1', res(7, 10)).passed).toBe(false)
    expect(lessonState(st(), 0)).toBe('open'); expect(lessonState(st(), 1)).toBe('locked')
    expect(Object.keys(st().cards)).toHaveLength(0)
    expect(st().finishLesson('z1', res(8, 10)).passed).toBe(true)
    expect(lessonState(st(), 1)).toBe('open'); expect(Object.keys(st().cards)).toHaveLength(4)
  })
  it('a later poor score never undoes a pass', () => {
    st().finishLesson('z1', res(10, 10)); st().finishLesson('z1', res(1, 10))
    expect(st().lessons.z1.how).toBe('passed'); expect(st().lessons.z1.best).toBe(1)
  })
  it('skipping opens the target without claiming lessons were passed', () => {
    st().skipTo('c1'); expect(lessonState(st(), lessons.findIndex((l) => l.id === 'c1'))).toBe('open'); expect(lessonState(st(), 0)).toBe('skipped')
    expect(totals(st(), Date.now()).lessonsDone).toBe(0); expect(nextLesson(st())!.id).toBe('c1')
  })
  it('testing out adds reviews spread over days', () => {
    st().testOut(['z1', 'z2']); const due = Object.values(st().cards).map((c) => c.due); expect(due).toHaveLength(8)
    expect(Math.min(...due)).toBeGreaterThan(Date.now()); expect(new Set(due.map(dayKey)).size).toBeGreaterThan(2)
  })
})
describe('progress starts empty and only counts real work', () => {
  it('zero everywhere', () => {
    const t = totals(st(), Date.now()); expect([t.xp, t.chars, t.words, t.streak, t.due, t.lessonsDone]).toEqual([0, 0, 0, 0, 0, 0]); expect(t.accuracy).toBeNull()
    expect(st().badges).toEqual({}); expect(readingEstimate(st()).pct).toBe(0)
  })
  it('badges arrive once', () => {
    st().finishLesson('z1', res(10, 10)); expect(st().newBadges.sort()).toEqual(['first', 'perfect']); st().clearNewBadges()
    st().finishLesson('z2', res(10, 10)); expect(st().newBadges).toEqual([])
  })
  it('misses are counted and worked off', () => {
    st().finishPractice({ credit: 0, total: 2, missed: ['c:我', 'c:我'], seen: ['c:我'] }, 0); expect(st().misses['c:我'].n).toBe(1)
    st().finishPractice({ credit: 1, total: 1, missed: [], seen: ['c:我'] }, 0); expect(st().misses['c:我']).toBeUndefined()
  })
  it('finishing everything leaves no next lesson and full coverage of items', () => {
    lessons.forEach((l) => st().finishLesson(l.id, res(1, 1))); expect(nextLesson(st())).toBeNull()
    expect(Object.keys(st().cards).length).toBe(new Set(lessons.flatMap(lessonItems)).size); expect(readingEstimate(st()).pct).toBeGreaterThan(0.6)
  })
})
describe('streaks', () => {
  const now = new Date(2026, 11, 29, 15).getTime(), d = { sec: 60, xp: 5, right: 1, total: 1, lessons: 1, reviews: 0, items: 0 }
  it('counts back from today or yesterday', () => {
    const days = { [dayKey(now)]: d, [dayKey(addDays(now, -1))]: d, [dayKey(addDays(now, -2))]: d, [dayKey(addDays(now, -4))]: d }
    expect(streak(days, now)).toBe(4); expect(bestStreak(days)).toBe(4); expect(daysStudied(days)).toBe(4) // one rest day is forgiven
    const { [dayKey(now)]: _, ...rest } = days; expect(streak(rest, now)).toBe(3); expect(streakInfo({ [dayKey(addDays(now, -2))]: d }, now)).toEqual({ n: 1, rested: true }); expect(streak({ [dayKey(addDays(now, -3))]: d }, now)).toBe(0)
  })
  it('only one rest day in seven', () => {
    const on = (...ago: number[]) => Object.fromEntries(ago.map((n) => [dayKey(addDays(now, -n)), d]))
    expect(streak(on(0, 1, 3, 4, 6, 7), now)).toBe(4); expect(streak(on(0, 1, 3, 4, 5, 6, 7, 8, 10), now)).toBe(9); expect(streak(on(0, 3), now)).toBe(1)
  })
  it('opening the app without studying does not count', () => { expect(streak({ [dayKey(now)]: { ...d, lessons: 0, total: 0 } }, now)).toBe(0) })
  it('week has seven days ending today', () => { const w = week({ days: { [dayKey(now)]: d } }, now); expect(w.days).toHaveLength(7); expect(w.days[6].key).toBe('2026-12-29'); expect(w.lessons).toBe(1) })
})
describe('today, updates and the story', () => {
  it('a lesson added behind the learner is offered, never forced', () => {
    lessons.slice(0, 40).filter((l) => l.id !== 'z15').forEach((l) => st().finishLesson(l.id, res(1, 1)))
    expect(nextLesson(st())!.id).toBe(lessons[40].id); expect(addedBehind(st()).map((l) => l.id)).toEqual(['z15']); expect(lessonState(st(), lessons.findIndex((l) => l.id === 'z15'))).toBe('open')
  })
  it('reading ahead in the library does not move the path', () => { st().finishLesson('z1', res(1, 1)); st().finishLesson('r-my-cat', res(1, 1)); expect(nextLesson(st())!.id).toBe('z2'); expect(addedBehind(st())).toEqual([]) })
  it('the tones lesson passes at 65 percent, others at 80', () => { expect(st().finishLesson('z5', res(7, 10)).passed).toBe(true); expect(st().finishLesson('z6', res(7, 10)).passed).toBe(false) })
  it('the plan puts reviews first, caps them, and starts small after a break', () => {
    const now = Date.now(); let p = todayPlan(st(), now); expect([p.cards, p.lesson!.id, p.tale, p.allDone]).toEqual([0, 'z1', null, false])
    st().testOut(lessons.slice(0, 40).map((l) => l.id)); const later = addDays(now, 30); p = todayPlan(st(), later); expect(p.cards).toBe(25); expect(p.tale!.id).toBe(1)
    st().finishPractice(res(1, 1), 1); expect(todayPlan(st(), later)).toMatchObject({ back: true, cards: 10 })
    st().finishTale(1, res(1, 1)); expect(nextTale(st())!.id).toBe(2); expect(todayPlan(st(), now).taleDone).toBe(true)
  })
  it('an old card for 姐 becomes 姊, and a saved single character uses its own card', () => {
    const p = emptyProgress(); p.cards['c:姐'] = { ...({ id: 'c:姐', reps: 3, state: 'review', ease: 2.5, ivl: 9, due: 1, last: 1, lapses: 0 } as any) }; st().replace(p)
    expect(st().cards['c:姐']).toBeUndefined(); expect(st().cards['c:姊'].ivl).toBe(9)
    expect(st().addCards(['w:人'])).toBe(1); expect(st().cards['c:人']).toBeDefined()
  })
})
describe('saving', () => {
  it('round trips and rejects junk', () => {
    st().finishLesson('z1', res(10, 10)); const p = parseProgress(JSON.parse(JSON.stringify(snapshot(st()))))!; expect(p.lessons.z1.how).toBe('passed')
    expect(parseProgress({})).toBeNull(); expect(parseProgress('x')).toBeNull()
  })
  it('merging two devices keeps both, and a reset wins over older data', () => {
    st().finishLesson('z1', res(10, 10)); const a = snapshot(st()); st().replace(emptyProgress()); st().finishLesson('z2', res(9, 10)); const b = snapshot(st())
    const m = merge(a, b); expect(Object.keys(m.lessons).sort()).toEqual(['z1', 'z2']); expect(Object.keys(m.cards)).toHaveLength(8)
    const wiped = { ...emptyProgress(), resetAt: Date.now() + 5, updatedAt: Date.now() + 5 }; expect(Object.keys(merge(wiped, a).lessons)).toHaveLength(0); expect(Object.keys(merge(a, wiped).lessons)).toHaveLength(0)
  })
})
