import { useSyncExternalStore } from 'react'
/** Screens live in the address as plain names (#learn, #lesson-z1), so Back works everywhere. */
const read = () => window.location.hash.slice(1) || 'home'
let here = read(), before = ''
window.addEventListener('hashchange', () => { const now = read(); if (now !== here) { before = here; here = now } })
const sub = (f: () => void) => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }
export const useRoute = () => useSyncExternalStore(sub, read)
export function go(to: string, replace = false) {
  if (replace) window.location.replace('#' + to)
  else window.location.hash = to
}
/** Return to the main screen the learner came from. */
export const goBack = (fallback: string) => go(['home', 'learn', 'practice', 'read', 'dictionary'].includes(before) ? before : fallback)
