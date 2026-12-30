/** Spaced repetition in the style of Anki's SM-2 scheduler. Pure functions; all times in ms. */
export type Rating = 1 | 2 | 3 | 4 // Again, Hard, Good, Easy
export interface Card {
  id: string
  state: 'new' | 'learning' | 'review' | 'relearning'
  due: number
  /** Interval in days once in review */
  ivl: number
  ease: number
  step: number
  reps: number
  lapses: number
  last: number
  added: number
}

const MIN = 60_000
export const DAY = 86_400_000
const LEARN = [1 * MIN, 10 * MIN]
const RELEARN = [10 * MIN]
const MAX_IVL = 3650
/** An interval this long counts as mastered, the same line Anki draws for "mature". */
export const MASTERED_DAYS = 21

export const newCard = (id: string, now: number): Card =>
  ({ id, state: 'new', due: now, ivl: 0, ease: 2.5, step: 0, reps: 0, lapses: 0, last: 0, added: now })

/** Day-scale reviews come due at the start of the local day, so a whole day's cards arrive together. */
function dueInDays(now: number, days: number): number {
  const d = new Date(now)
  d.setHours(4, 0, 0, 0)
  if (new Date(now).getHours() < 4) d.setDate(d.getDate() - 1)
  d.setDate(d.getDate() + days)
  return d.getTime()
}

export function schedule(card: Card, rating: Rating, now: number): Card {
  const c: Card = { ...card, last: now, reps: card.reps + 1 }
  const graduate = (days: number): Card => ({ ...c, state: 'review', step: 0, ivl: days, due: dueInDays(now, days) })

  if (c.state === 'new' || c.state === 'learning') {
    if (rating === 4) return graduate(4)
    if (rating === 1) return { ...c, state: 'learning', step: 0, due: now + LEARN[0] }
    if (rating === 2) return { ...c, state: 'learning', due: now + (c.step === 0 ? 6 * MIN : LEARN[c.step]) }
    const step = c.state === 'new' ? 1 : c.step + 1
    return step < LEARN.length ? { ...c, state: 'learning', step, due: now + LEARN[step] } : graduate(1)
  }
  if (c.state === 'relearning') {
    if (rating === 1) return { ...c, due: now + RELEARN[0] }
    if (rating === 2) return { ...c, due: now + 15 * MIN }
    return graduate(rating === 4 ? c.ivl + 1 : Math.max(1, c.ivl))
  }
  // review
  if (rating === 1) {
    return { ...c, state: 'relearning', lapses: c.lapses + 1, ease: Math.max(1.3, c.ease - 0.2), ivl: 1, step: 0, due: now + RELEARN[0] }
  }
  const late = Math.max(0, Math.floor((now - card.due) / DAY))
  const hard = Math.max(c.ivl + 1, Math.round(c.ivl * 1.2))
  const good = Math.max(hard + 1, Math.round((c.ivl + late / 2) * c.ease))
  const easy = Math.max(good + 1, Math.round((c.ivl + late) * c.ease * 1.3))
  const ivl = Math.min(MAX_IVL, rating === 2 ? hard : rating === 3 ? good : easy)
  const ease = Math.max(1.3, c.ease + (rating === 2 ? -0.15 : rating === 4 ? 0.15 : 0))
  return { ...c, ivl, ease, due: dueInDays(now, ivl) }
}

/** What each button would do, for showing under it: "10 min", "4 days" */
export function preview(card: Card, now: number): Record<Rating, string> {
  const f = (r: Rating) => {
    const n = schedule(card, r, now)
    return n.state === 'review' ? span(n.ivl) : `${Math.round((n.due - now) / MIN)} min`
  }
  return { 1: f(1), 2: f(2), 3: f(3), 4: f(4) }
}
function span(d: number): string {
  if (d < 31) return d === 1 ? '1 day' : `${d} days`
  if (d < 365) return `${(d / 30.4).toFixed(d < 100 ? 1 : 0)} mo`
  return `${(d / 365).toFixed(1)} yr`
}

/** Card state after a lesson. First-try correct items come back tomorrow, missed ones in ten minutes. */
export function introduce(id: string, missed: boolean, now: number): Card {
  const c = newCard(id, now)
  return missed
    ? { ...c, state: 'learning', step: 1, reps: 1, last: now, due: now + LEARN[1] }
    : { ...c, state: 'review', reps: 1, last: now, ivl: 1, due: dueInDays(now, 1) }
}

export const isDue = (c: Card, now: number) => c.due <= now
export const isMastered = (c: Card) => c.state === 'review' && c.ivl >= MASTERED_DAYS
