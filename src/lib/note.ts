/**
 * A note written for the learner by someone who knows Chinese. The whole note,
 * with any corrected readings, is packed into the link or code itself, so it
 * needs no server and nobody else ever stores it.
 */
import { parseReading } from './phonetics.ts'

export interface Note { from: string; text: string; /** Corrected readings, by position among the Chinese characters */ fixes: Record<number, string> }
export const NOTE_MAX = 500, FROM_MAX = 30
export const NOTE_MARK = '小步:'

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const un64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const pipe = async (u: Uint8Array, by: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([u as BlobPart]).stream().pipeThrough(by as unknown as TransformStream<Uint8Array, Uint8Array>)).arrayBuffer())

export async function packNote(n: Note): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify([1, n.from.trim().slice(0, FROM_MAX), n.text.slice(0, NOTE_MAX), n.fixes]))
  try { const z = await pipe(raw, new CompressionStream('deflate-raw')); if (z.length < raw.length) return '1' + b64(z) } catch { /* older browsers send it unpacked */ }
  return '0' + b64(raw)
}
/** Anything malformed gives null. The text is only ever shown as text. */
export async function openNote(code: string): Promise<Note | null> {
  try {
    // Chat apps add spaces, line breaks, a full-width colon or a full stop.
    const c = code.replace(/^\s*小步\s*[:：]/, '').replace(/\s/g, '').split('%')[0].replace(/[^A-Za-z0-9_-]+$/, ''); if (!/^[01][A-Za-z0-9_-]{4,6000}$/.test(c)) return null
    const u = un64(c.slice(1)), raw = c[0] === '1' ? await pipe(u, new DecompressionStream('deflate-raw')) : u
    if (raw.length > 12_000) return null
    const [v, from, text, fixes] = JSON.parse(new TextDecoder().decode(raw)) as [number, string, string, Record<string, string>]
    if (v !== 1 || typeof from !== 'string' || typeof text !== 'string' || !text.trim()) return null
    const ok: Record<number, string> = {}
    for (const [k, py] of Object.entries(fixes ?? {})) if (/^\d{1,3}$/.test(k) && typeof py === 'string') try { parseReading(py); ok[Number(k)] = py } catch { /* not a reading, so ignored */ }
    return { from: from.trim().slice(0, FROM_MAX), text: text.slice(0, NOTE_MAX), fixes: ok }
  } catch { return null }
}
/** Anything in pasted text that could be a note: a bare code, or a link that holds one. The longest reading comes first. */
export function findCodes(s: string): string[] {
  const m = /(?:小步\s*[:：]|#note\/)\s*([01][A-Za-z0-9_\-\s]{4,7000})/.exec(s); if (!m) return []
  return [...new Set([m[1].replace(/\s/g, ''), m[1].split(/\s/)[0]])]
}

const KEPT = 'xiaobu.notes.v1', MOST = 10
export interface KeptNote { code: string; from: string; start: string; at: number }
/** The last notes opened on this device, newest first. */
export const keptNotes = (): KeptNote[] => { try { const l = JSON.parse(localStorage.getItem(KEPT) ?? '[]'); return Array.isArray(l) ? l.filter((x) => typeof x?.code === 'string' && typeof x.start === 'string').slice(0, MOST) : [] } catch { return [] } }
export function keepNote(code: string, n: Note) {
  const old = keptNotes(), was = old.find((x) => x.code === code)
  try { localStorage.setItem(KEPT, JSON.stringify([{ code, from: n.from, start: n.text.split('\n')[0].slice(0, 40), at: was?.at ?? Date.now() }, ...old.filter((x) => x.code !== code)].slice(0, MOST))) } catch { /* the link still works */ }
}
