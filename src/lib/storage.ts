/**
 * Where progress lives. Always localStorage on this device. When the app runs
 * as a claude.ai artifact it is also kept in the viewer's own private record,
 * which follows them between phone and computer.
 */
import { create } from 'zustand'
import { dayKey } from './dates.ts'
import { emptyProgress, snapshot, useStore, type Progress } from './store.ts'

const KEY = 'xiaobu.progress.v1'
export const inArtifact = import.meta.env.MODE === 'artifact'

type Claude = { use(name: string): Promise<any> }
const claude = (): Claude | undefined => (window as unknown as { claude?: Claude }).claude

export function parseProgress(raw: unknown): Progress | null {
  if (!raw || typeof raw !== 'object') return null
  const p = raw as Partial<Progress>
  if (p.v !== 1 || typeof p.lessons !== 'object' || typeof p.cards !== 'object' || typeof p.days !== 'object') return null
  return { ...emptyProgress(), ...p, settings: { ...emptyProgress().settings, ...p.settings } }
}

/** Combine two copies of the same learner's progress without losing work from either. */
export function merge(a: Progress, b: Progress): Progress {
  const resetAt = Math.max(a.resetAt, b.resetAt)
  if (a.updatedAt < resetAt && a.resetAt < resetAt) return b
  if (b.updatedAt < resetAt && b.resetAt < resetAt) return a
  const [neu, old] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a]
  const both = <T,>(x: Record<string, T>, y: Record<string, T>, f: (p: T, q: T) => T) => {
    const out = { ...x }; for (const k in y) out[k] = k in out ? f(out[k], y[k]) : y[k]; return out
  }
  const rank = { tried: 0, skipped: 1, tested: 2, passed: 3 }
  return {
    ...neu, resetAt, started: a.started || b.started,
    days: both(neu.days, old.days, (p, q) => (Object.fromEntries(Object.keys({ ...q, ...p }).map((k) => [k, Math.max(p[k as keyof typeof p] ?? 0, q[k as keyof typeof q] ?? 0)])) as unknown as typeof p)),
    lessons: both(neu.lessons, old.lessons, (p, q) => ({ best: Math.max(p.best, q.best), times: Math.max(p.times, q.times), at: Math.max(p.at, q.at), how: rank[p.how] >= rank[q.how] ? p.how : q.how })),
    cards: both(neu.cards, old.cards, (p, q) => (p.last >= q.last ? p : q)),
    badges: both(neu.badges, old.badges, Math.min), best: { timed: Math.max(a.best.timed, b.best.timed) },
    mine: { ...old.mine, ...neu.mine },
    tales: both(neu.tales, old.tales, Math.min),
    ear: both(neu.ear, old.ear, (p, q) => (p.n >= q.n ? p : q)),
  }
}

const readLocal = (): Progress | null => { try { const s = localStorage.getItem(KEY); return s ? parseProgress(JSON.parse(s)) : null } catch { return null } }
let localOk = true
const writeLocal = (p: Progress) => { try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { localOk = false } }
export const localStorageWorks = () => localOk

/** Where progress is really being kept. It only says "account" after a save there has worked: someone who opened a shared link keeps theirs in the browser. */
export const useSavedIn = create<{ place: 'device' | 'account' }>(() => ({ place: 'device' }))

let doc: any = null
let writing = false, again = false, seenRemote = false
async function writeCloud() {
  if (!doc || !seenRemote) return
  if (writing) { again = true; return }
  writing = true
  try { await doc.set({ json: JSON.stringify(snapshot(useStore.getState())) }); useSavedIn.setState({ place: 'account' }) }
  catch { useSavedIn.setState({ place: 'device' }) /* kept in the browser; tried again on the next change */ }
  writing = false
  if (again) { again = false; void writeCloud() }
}

async function connectCloud() {
  const c = claude(); if (!c) return
  try {
    const [db, user] = await Promise.all([c.use('db'), c.use('user')])
    if (!db || !user) return
    const id = await user.id(); if (!id) return
    doc = db.doc(`data/users/${id}/progress`)
    const snap = await doc.get()
    if (!snap.exists && snap.metadata?.fromCache) return
    if (snap.exists) {
      const remote = parseProgress(JSON.parse(snap.data().json))
      if (remote) {
        const local = snapshot(useStore.getState())
        // A brand new device has nothing to add, so take the saved copy as it is.
        const next = local.updatedAt === 0 ? remote : merge(local, remote)
        useStore.getState().replace(next); writeLocal(next)
      }
    }
    seenRemote = true
    await writeCloud()
  } catch { doc = null }
}

export const saved = { ready: false }
export async function initStorage(): Promise<void> {
  const local = readLocal()
  if (local) useStore.getState().replace(local)
  let t1: ReturnType<typeof setTimeout> | undefined, t2: ReturnType<typeof setTimeout> | undefined
  let last = useStore.getState().updatedAt
  const flush = () => { clearTimeout(t1); clearTimeout(t2); writeLocal(snapshot(useStore.getState())); void writeCloud() }
  useStore.subscribe((s) => {
    if (s.updatedAt === last) return
    last = s.updatedAt
    clearTimeout(t1); t1 = setTimeout(() => writeLocal(snapshot(useStore.getState())), 150)
    clearTimeout(t2); t2 = setTimeout(() => void writeCloud(), 2500)
  })
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush() })
  window.addEventListener('pagehide', flush)
  if (!inArtifact) { try { void navigator.storage?.persist?.() } catch { /* optional */ } return }
  // Wait briefly for the saved copy so a returning learner on a new device is not shown the welcome screen.
  const cloud = connectCloud()
  if (!local) await Promise.race([cloud, new Promise((r) => setTimeout(r, 3500))])
}

export async function exportProgress(): Promise<'saved' | 'copied' | 'cancelled' | 'failed'> {
  const text = JSON.stringify(snapshot(useStore.getState()), null, 1)
  const filename = `xiaobu-progress-${dayKey(Date.now())}.json`
  if (inArtifact) {
    const d = await claude()?.use('downloads').catch(() => null)
    // A refusal here is the learner pressing Cancel, so nothing should be copied behind their back.
    if (d) { try { await d.save({ filename, data: new Blob([text], { type: 'application/json' }) }); return 'saved' } catch { return 'cancelled' } }
  } else {
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
      const a = document.createElement('a'); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 5000); return 'saved'
    } catch { /* fall through */ }
  }
  try { await navigator.clipboard.writeText(text); return 'copied' } catch { return 'failed' }
}
export function importProgress(text: string): boolean {
  try {
    const p = parseProgress(JSON.parse(text)); if (!p) return false
    useStore.getState().replace({ ...p, updatedAt: Date.now(), resetAt: useStore.getState().resetAt }); writeLocal(snapshot(useStore.getState())); void writeCloud(); return true
  } catch { return false }
}
