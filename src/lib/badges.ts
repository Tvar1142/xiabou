/** Badges are pure functions of saved progress, so none can appear without being earned. */
import { characters, conversations, levels, readings, symbols } from './content.ts'
import { bestStreak } from './stats.ts'
import type { Progress } from './store.ts'

export interface Badge { id: string; en: string; zh: string; how: string; icon: string; test: (p: Progress) => boolean }
const studied = (p: Progress, k: string) => Object.values(p.cards).filter((c) => c.reps > 0 && c.id.startsWith(k + ':')).length
const passed = (p: Progress, ids: string[]) => ids.filter((id) => p.lessons[id]?.how === 'passed').length
const reviews = (p: Progress) => Object.values(p.days).reduce((a, d) => a + d.reviews, 0)

export const badges: Badge[] = [
  { id: 'first', en: 'First step', zh: '第一步', how: 'Finish one lesson', icon: 'footprints', test: (p) => Object.values(p.lessons).some((l) => l.how === 'passed') },
  { id: 'perfect', en: 'No mistakes', zh: '滿分', how: 'Finish a lesson with every answer right', icon: 'hundred-points', test: (p) => Object.values(p.lessons).some((l) => l.how === 'passed' && l.best === 1) },
  { id: 'zhuyin', en: 'All 37 symbols', zh: '注音達人', how: `Study all ${symbols.length} Zhuyin symbols`, icon: 'speaking-head', test: (p) => studied(p, 'z') >= symbols.length },
  { id: 'chars10', en: 'Ten characters', zh: '十個字', how: 'Study 10 characters', icon: 'memo', test: (p) => studied(p, 'c') >= 10 },
  { id: 'chars50', en: 'Fifty characters', zh: '五十個字', how: 'Study 50 characters', icon: 'writing-hand', test: (p) => studied(p, 'c') >= 50 },
  { id: 'charsAll', en: 'Every first character', zh: '一百一十個字', how: `Study all ${characters.length} characters in Level 2`, icon: 'scroll', test: (p) => studied(p, 'c') >= characters.length },
  { id: 'words50', en: 'Fifty words', zh: '五十個詞', how: 'Study 50 words', icon: 'speech-balloon', test: (p) => studied(p, 'w') >= 50 },
  { id: 'words150', en: '150 words', zh: '一百五十個詞', how: 'Study 150 words', icon: 'books', test: (p) => studied(p, 'w') >= 150 },
  { id: 'streak3', en: 'Three days', zh: '連續三天', how: 'Study 3 days in a row', icon: 'seedling', test: (p) => bestStreak(p.days) >= 3 },
  { id: 'streak7', en: 'One week', zh: '連續一週', how: 'Study 7 days in a row', icon: 'herb', test: (p) => bestStreak(p.days) >= 7 },
  { id: 'streak30', en: 'One month', zh: '連續一個月', how: 'Study 30 days in a row', icon: 'deciduous-tree', test: (p) => bestStreak(p.days) >= 30 },
  { id: 'reviews100', en: '100 reviews', zh: '複習一百次', how: 'Rate 100 flashcards', icon: 'card-index-dividers', test: (p) => reviews(p) >= 100 },
  { id: 'timed15', en: 'Quick eyes', zh: '眼明手快', how: 'Score 15 in the timed challenge', icon: 'stopwatch', test: (p) => p.best.timed >= 15 },
  { id: 'talk', en: 'First conversation', zh: '第一次對話', how: 'Finish a Level 6 conversation', icon: 'waving-hand', test: (p) => passed(p, conversations.map((c) => 'd-' + c.id)) >= 1 },
  { id: 'story', en: 'First reading', zh: '第一次閱讀', how: 'Finish a reading', icon: 'open-book', test: (p) => passed(p, readings.map((r) => 'r-' + r.id)) >= 1 },
  { id: 'summit', en: 'The summit', zh: '登頂', how: 'Finish every Level 8 reading', icon: 'snow-capped-mountain', test: (p) => passed(p, levels[7].lessons.map((l) => l.id)) === levels[7].lessons.length },
]
export const badgeBy = new Map(badges.map((b) => [b.id, b]))
export const earned = (p: Progress) => badges.filter((b) => b.test(p)).map((b) => b.id)
