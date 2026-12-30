/** The big offline dictionary: loaded only when someone reads their own text or searches past the course words. */
import otherJson from '../content/other-readings.json' with { type: 'json' }
import { lexicon } from './content.ts'
import { inContext } from './context.ts'
import { pinyinKey, zhuyinKey, zhuyinWord } from './phonetics.ts'
import type { LexEntry } from './types.ts'
import type { Token } from './tokens.ts'

/** [numbered pinyin, meaning, frequency as a power of two, other readings] */
export type Row = [string, string, number, string?]
export type Big = Record<string, Row>

let cache: Promise<Big> | null = null
export const loadBig = (): Promise<Big> => (cache ??= fetch(`${import.meta.env.BASE_URL}data/dict.json`)
  .then((r) => { if (!r.ok) throw new Error('dictionary'); return r.json() }).then((d: { words: Big }) => d.words).catch((e) => { cache = null; throw e }))

/** Course words keep their own entry. Anything else comes from the big dictionary, with 臺 read as 台 if needed. */
export function entryOf(w: string, big: Big): LexEntry | undefined {
  if (Object.hasOwn(lexicon, w)) return lexicon[w]
  const row = Object.hasOwn(big, w) ? big[w] : undefined
  if (row) return { py: row[0], pos: 'x', en: row[1], note: row[3] }
  if (w.includes('臺')) return entryOf(w.replaceAll('臺', '台'), big)
  return undefined
}
/** Makes words available to every screen, so they show Zhuyin and open a word card like any other. */
export const register = (w: string, e: LexEntry) => { if (!Object.hasOwn(lexicon, w)) lexicon[w] = e }

const LONGEST = 7, TOTAL = 24, UNKNOWN = 34
const own = new Map(Object.keys(lexicon).filter((k) => !k.includes('/') && k.length > 1).map((k) => [k, 11]))
/** Cuts a run of characters into the most likely words, by how common each word is. */
export function segment(run: string, big: Big): string[] {
  const c = [...run], best = [0], from = [0]
  for (let i = 1; i <= c.length; i++) {
    best[i] = Infinity
    for (let k = 1; k <= Math.min(LONGEST, i); k++) {
      const w = c.slice(i - k, i).join(''), key = w.replaceAll('臺', '台')
      const f = Math.max(Object.hasOwn(big, key) ? big[key][2] : 0, own.get(key) ?? 0, k === 1 && Object.hasOwn(lexicon, key) ? 8 : 0)
      if (!f && k > 1) continue
      const cost = best[i - k] + (f ? TOTAL - f : UNKNOWN)
      if (cost < best[i]) { best[i] = cost; from[i] = i - k }
    }
  }
  const out: string[] = []
  for (let i = c.length; i > 0; i = from[i]) out.unshift(c.slice(from[i], i).join(''))
  return out
}

const others = otherJson as Record<string, { py: string; en: string }[]>
/** The other ways a character is read, for the word card. */
export const otherReadings = (w: string, py: string) => (others[w.split('/')[0]] ?? []).filter((r) => r.py !== py)
/** Every reading a word could have if one of its characters is read another way. */
export const altReadings = (w: string, py: string): { py: string; en: string }[] => {
  const syl = py.split(' ')
  return [...w].flatMap((c, i) => (others[c] ?? []).filter((r) => r.py !== syl[i]).map((r) => ({ py: [...syl.slice(0, i), r.py, ...syl.slice(i + 1)].join(' '), en: w.length === 1 ? r.en : `${c}: ${r.en}` })))
}
/** A word read another way than usual gets its own entry, such as 還/huanb. */
function special(w: string, py: string): string {
  const key = `${w}/${py.split(' ').map((s) => s.slice(0, -1).replace('ü', 'v') + 'abcde'[Number(s.slice(-1)) - 1]).join('')}`
  if (!Object.hasOwn(lexicon, key)) lexicon[key] = { py, pos: 'x', en: others[w]?.find((r) => r.py === py)?.en ?? lexicon[w]?.en ?? '' }
  return key
}

/** Zhuyin used as chat shorthand, and number slang, as seen in LINE messages. */
const CHAT: [RegExp, string, string][] = [
  [/ㄉ/, 'ㄉ', '的'], [/ㄅ/, 'ㄅ', '吧'], [/ㄋ/, 'ㄋ', '呢, or 你'], [/ㄇ/, 'ㄇ', '嗎'], [/ㄚ/, 'ㄚ', '啊'], [/ㄌ/, 'ㄌ', '了'], [/ㄏㄏ/, 'ㄏㄏ', 'heh heh'], [/ㄎㄎ/, 'ㄎㄎ', 'a chuckle'], [/ㄟ/, 'ㄟ', '欸, hey'],
  [/484/, '484', '是不是, “isn’t it?”'], [/881/, '881', 'bye-bye'], [/\b87\b/, '87', '白痴, a teasing “idiot”'], [/\+1/, '+1', '“me too”, or “count me in”'], [/\b94\b/, '94', '就是, “exactly”'], [/\bqq\b/i, 'QQ', 'crying eyes'], [/\bxd+\b/i, 'XD', 'laughing hard'],
]
export const chatNotes = (text: string) => CHAT.filter(([r]) => r.test(text)).map(([, k, en]) => ({ k, en }))
const LINK = /(?:https?:\/\/|www\.)[^\s\u3000-\u9fff]+/g

export interface Sent { /** What to read aloud: links are left out */ text: string; tokens: Token[] }
/** Text as the learner pasted it, in paragraphs of sentences, with every known word registered. */
export function prepare(text: string, big: Big, fixes: Record<number, string> = {}): { paras: Sent[][]; words: string[]; unknown: string[] } {
  const words = new Set<string>(), unknown = new Set<string>()
  const links: string[] = []
  let han = 0
  const sentence = (s: string): Sent => {
    const tokens = (s.match(/[\u3400-\u9fff]+|[^\u3400-\u9fff]+/g) ?? []).flatMap((run): Token[] => {
      if (!/[\u3400-\u9fff]/.test(run)) return run.split(/(\ue000\d+\ue001)/).filter(Boolean).map((x) => ({ kind: 'other', text: x.replace(/\ue000(\d+)\ue001/, (_, k) => links[Number(k)]) }))
      return segment(run, big).map((w) => { const at = han; han += [...w].length; return { kind: 'word', key: w, text: w, at } })
    })
    const chosen = inContext(tokens.map((t) => t.text))
    tokens.forEach((t, i) => {
      if (t.kind !== 'word') return
      const e = entryOf(t.text, big)
      if (!e) { [...t.text].forEach((x) => unknown.add(x)); return }
      register(t.text, e)
      const mine = fixes[t.at!], py = mine && mine.split(' ').length === [...t.text].length ? mine : chosen[i]
      if (py && py !== e.py) t.key = special(t.text, py)
      else words.add(t.text)
    })
    return { text: s.replace(/\ue000\d+\ue001/g, ''), tokens }
  }
  // Links are set aside first, so a "?" inside one doesn't end the sentence.
  const paras = text.replace(/\r/g, '').replace(LINK, (l) => `\ue000${links.push(l) - 1}\ue001`).split(/\n+/).map((p) => p.trim()).filter(Boolean)
    .map((p) => (p.match(/[^。！？!?]+[。！？!?]*[」』”）)]*|[。！？!?]+/g) ?? [p]).map(sentence))
  return { paras, words: [...words], unknown: [...unknown] }
}

let keys: { w: string; en: string; first: string; py: string; zy: string; f: number }[] | null = null
/** Search beyond the course words. Best matches first, common words before rare ones. */
export function searchBig(q: string, big: Big, n = 30): string[] {
  const raw = q.trim().toLowerCase(); if (!raw) return []
  keys ??= Object.entries(big).filter(([w]) => !Object.hasOwn(lexicon, w) || lexicon[w].pos === 'x').map(([w, r]) => {
    const en = r[1].toLowerCase(); return { w, en, first: en.split(/[;,(]/)[0].trim().replace(/^to /, ''), py: pinyinKey(r[0]), zy: zhuyinKey(zhuyinWord(r[0])), f: r[2] }
  })
  const han = /[\u3400-\u9fff]/.test(raw), bpmf = /[\u3105-\u3129]/.test(raw)
  const kz = bpmf ? zhuyinKey(raw) : '', kp = !han && !bpmf ? pinyinKey(raw) : '', word = new RegExp(`\\b${raw.replace(/[^a-z0-9 ]/g, '.')}\\b`)
  const hits: [number, string][] = []
  for (const k of keys) {
    let s = 0
    if (han) s = k.w === raw ? 100 : k.w.startsWith(raw) ? 60 : k.w.includes(raw) ? 45 : 0
    else if (bpmf) s = k.zy === kz ? 100 : k.zy.startsWith(kz) ? 45 : 0
    else {
      if (kp.length > 1) s = k.py === kp ? 80 : kp.length > 3 && k.py.startsWith(kp) ? 30 : 0
      if (raw.length > 1) s = Math.max(s, k.en === raw ? 103 : k.first === raw ? 95 : word.test(k.en) ? 50 : 0)
    }
    if (s) hits.push([s + k.f, k.w])
  }
  return hits.sort((a, b) => b[0] - a[0]).slice(0, n).map((h) => h[1])
}
