/** Recorded speech: small MP3 clips packed into a few files, found by the text they say. */

/** Punctuation and spaces don't change a clip, so they don't take part in finding it. */
export const clipKey = (text: string): string => text.replace(/\/[a-z]+/g, '').replace(/[^\u3400-\u9fff\u3105-\u3129A-Za-z0-9]/g, '')

/** Conversation lines recorded a second time by the man. */
export const manKey = (text: string): string => 'man' + clipKey(text)

interface Index { v: string; packs: string[]; clips: Record<string, [number, number, number]> }
let index: Index | null = null, asked: Promise<boolean> | null = null
const packs = new Map<number, Promise<ArrayBuffer>>(), urls = new Map<string, string>()

/** Looks for recordings once. False when this copy of the app has none, or they can't be reached. */
export function loadClips(): Promise<boolean> {
  return (asked ??= fetch(`${import.meta.env.BASE_URL}audio/index.json`).then((r) => { if (!r.ok || !/json/.test(r.headers.get('content-type') ?? 'json')) throw new Error('none'); return r.json() })
    .then((i: Index) => { index = i?.clips ? i : null; return !!index }).catch(() => { asked = null; return false }))
}
export const hasClip = (text: string): boolean => !!index && Object.hasOwn(index.clips, clipKey(text))
export const clipCount = () => (index ? Object.keys(index.clips).length : 0)

/** An address an audio element can play, or null when there is no clip or it can't be fetched. */
export async function clipUrl(text: string): Promise<string | null> {
  const k = clipKey(text); if (!index || !Object.hasOwn(index.clips, k)) return null
  const had = urls.get(k); if (had) return had
  const [p, at, len] = index.clips[k]
  if (!packs.has(p)) packs.set(p, fetch(`${import.meta.env.BASE_URL}audio/${index.packs[p]}`).then((r) => { if (!r.ok) throw new Error('pack'); return r.arrayBuffer() }))
  if (packs.size > 8) packs.delete(packs.keys().next().value!)
  try {
    const url = URL.createObjectURL(new Blob([(await packs.get(p)!).slice(at, at + len)], { type: 'audio/mpeg' })); urls.set(k, url)
    if (urls.size > 300) { const [old, u] = urls.entries().next().value!; urls.delete(old); URL.revokeObjectURL(u) }
    return url
  } catch { packs.delete(p); return null }
}

/**
 * The installed copy keeps every recording for offline use. They arrive quietly, one pack at a time, once the page is
 * idle, into the store the service worker answers from. A phone that is saving data keeps packs only as they are used.
 */
export async function keepClips(): Promise<void> {
  const save = (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData
  if (save || !('serviceWorker' in navigator) || !(await loadClips())) return
  await navigator.serviceWorker.ready
  const store = await caches.open('voice'), want = index!.packs.map((p) => new URL(`${import.meta.env.BASE_URL}audio/${p}`, document.baseURI).href)
  for (const old of await store.keys()) if (!want.includes(old.url)) await store.delete(old)
  for (const url of want) {
    if (await store.match(url)) continue
    try { const r = await fetch(url, { priority: 'low' } as RequestInit); if (r.ok) await store.put(url, r) } catch { return }
    await new Promise((r) => setTimeout(r, 400))
  }
}
