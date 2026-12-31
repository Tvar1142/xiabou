import { afterEach, describe, expect, it, vi } from 'vitest'
import fs from 'node:fs'
import { clipKey, manKey } from '../src/lib/clips.ts'
import { conversations, isMan, symbols } from '../src/lib/content.ts'
import { clipRate } from '../src/lib/speech.ts'

const file = new URL('../public/audio/index.json', import.meta.url)
const index = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as { packs: string[]; clips: Record<string, [number, number, number]> }) : null

describe('recorded voice', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

  it('finds a clip whatever the punctuation, and keeps the man’s lines apart', () => {
    expect(clipKey('你好，很高興認識你。')).toBe('你好很高興認識你')
    expect(clipKey('地/de')).toBe('地')
    expect(clipKey('ㄇㄞ4')).toBe('ㄇㄞ4')
    expect(manKey('謝謝！')).not.toBe(clipKey('謝謝！'))
  })

  it('plays recordings at their own pace by default, slower for the snail', () => {
    expect(clipRate(0.85)).toBe(1)
    expect(clipRate(0.85, true)).toBeLessThan(0.75)
    expect(clipRate(0.5, true)).toBeGreaterThanOrEqual(0.55)
    expect(clipRate(1.2)).toBeLessThanOrEqual(1.45)
  })

  it('gives every conversation two voices', () => {
    for (const c of conversations) {
      const people = [...new Set(c.lines.map((l) => l.who))]
      expect(new Set(people.map((p) => isMan(p, people))).size, c.en).toBe(2)
    }
  })

  it('cuts exactly the bytes of one clip out of its pack, and gives nothing for unknown text', async () => {
    const pack = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), blobs: Blob[] = []
    vi.stubGlobal('fetch', async (u: string) => (u.endsWith('index.json') ? new Response(JSON.stringify({ v: 'x', packs: ['p.mp3'], clips: { 你好: [0, 2, 3] } }), { headers: { 'content-type': 'application/json' } }) : new Response(pack)))
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (b: Blob) => { blobs.push(b); return 'blob:' + blobs.length }, revokeObjectURL: () => {} }))
    vi.resetModules()
    const c = await import('../src/lib/clips.ts')
    expect(c.hasClip('你好')).toBe(false)
    expect(await c.loadClips()).toBe(true)
    expect(await c.clipUrl('你好！')).toBe('blob:1')
    expect([...new Uint8Array(await blobs[0].arrayBuffer())]).toEqual([3, 4, 5])
    expect(await c.clipUrl('再見')).toBeNull()
  })

  it('does without recordings when a server answers with a page instead', async () => {
    vi.stubGlobal('fetch', async () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }))
    vi.resetModules()
    expect(await (await import('../src/lib/clips.ts')).loadClips()).toBe(false)
  })

  it.runIf(index)('has packs that hold every clip they promise', () => {
    const size = index!.packs.map((p) => fs.statSync(new URL('../public/audio/' + p, import.meta.url)).size)
    for (const [k, [p, at, n]] of Object.entries(index!.clips)) expect(n > 700 && at + n <= size[p], k).toBe(true)
    // A few gaps are fine, since the device's voice fills them. Many would mean the recording went wrong.
    expect(symbols.filter((s) => s.solo && !(clipKey(s.say) in index!.clips)).length).toBeLessThan(4)
  })
})
