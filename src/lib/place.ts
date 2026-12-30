/** Remembers where lessons were left, on this device only. */
import type { Place } from '../components/session'
import { lessons, lexicon } from './content.ts'

const KEY = 'xiaobu.place.v2', WEEK = 7 * 86_400_000, MOST = 3
/** Changes with the content, so a saved place from an older version is never replayed. Raise the first number when questions change shape. */
const STAMP = [3, lessons.length, Object.keys(lexicon).length].join('.')
interface Saved { id: string; at: number; stamp: string; place: Place }

const good = (s: Saved) => s?.stamp === STAMP && Date.now() - s.at < WEEK && !!s.place?.queue?.[s.place.i]
const all = (): Saved[] => { try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(l) ? l.filter(good) : [] } catch { return [] } }
const write = (l: Saved[]) => { try { localStorage.setItem(KEY, JSON.stringify(l)) } catch { /* a convenience only */ } }

/** Keeps the three most recent places. */
export const savePlace = (id: string, place: Place) => write([{ id, at: Date.now(), stamp: STAMP, place }, ...all().filter((s) => s.id !== id)].slice(0, MOST))
export const loadPlace = (id: string): Place | null => all().find((s) => s.id === id)?.place ?? null
export const clearPlace = (id: string) => write(all().filter((s) => s.id !== id))
/** Where each unfinished lesson was left, newest first. */
export const places = (): { id: string; step: number; of: number }[] => all().map((s) => ({ id: s.id, step: s.place.i + 1, of: s.place.queue.length }))
