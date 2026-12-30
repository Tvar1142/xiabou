/**
 * Pinyin <-> Zhuyin. Content files store numbered pinyin ("ni3 hao3");
 * everything shown on screen is derived from it here, so the two systems
 * can never disagree with each other.
 */

export type Tone = 1 | 2 | 3 | 4 | 5
export interface Syllable {
  /** Zhuyin symbols without the tone mark, e.g. "ㄏㄠ" */
  z: string
  tone: Tone
  /** Pinyin without tone, e.g. "hao" */
  base: string
}

export const TONE_MARK: Record<Tone, string> = { 1: '', 2: 'ˊ', 3: 'ˇ', 4: 'ˋ', 5: '˙' }

const INITIALS: [string, string][] = [
  ['zh', 'ㄓ'], ['ch', 'ㄔ'], ['sh', 'ㄕ'], ['b', 'ㄅ'], ['p', 'ㄆ'], ['m', 'ㄇ'], ['f', 'ㄈ'],
  ['d', 'ㄉ'], ['t', 'ㄊ'], ['n', 'ㄋ'], ['l', 'ㄌ'], ['g', 'ㄍ'], ['k', 'ㄎ'], ['h', 'ㄏ'],
  ['j', 'ㄐ'], ['q', 'ㄑ'], ['x', 'ㄒ'], ['r', 'ㄖ'], ['z', 'ㄗ'], ['c', 'ㄘ'], ['s', 'ㄙ'],
]

const FINALS: Record<string, string> = {
  a: 'ㄚ', o: 'ㄛ', e: 'ㄜ', ê: 'ㄝ', ai: 'ㄞ', ei: 'ㄟ', ao: 'ㄠ', ou: 'ㄡ', an: 'ㄢ', en: 'ㄣ', ang: 'ㄤ', eng: 'ㄥ', er: 'ㄦ',
  i: 'ㄧ', ia: 'ㄧㄚ', ie: 'ㄧㄝ', iao: 'ㄧㄠ', iu: 'ㄧㄡ', ian: 'ㄧㄢ', in: 'ㄧㄣ', iang: 'ㄧㄤ', ing: 'ㄧㄥ', iong: 'ㄩㄥ', io: 'ㄧㄛ', iai: 'ㄧㄞ',
  u: 'ㄨ', ua: 'ㄨㄚ', uo: 'ㄨㄛ', uai: 'ㄨㄞ', ui: 'ㄨㄟ', uan: 'ㄨㄢ', un: 'ㄨㄣ', uang: 'ㄨㄤ', ueng: 'ㄨㄥ', ong: 'ㄨㄥ',
  ü: 'ㄩ', üe: 'ㄩㄝ', üan: 'ㄩㄢ', ün: 'ㄩㄣ',
}

const ZERO: Record<string, string> = {
  yi: 'i', ya: 'ia', ye: 'ie', yao: 'iao', you: 'iu', yan: 'ian', yin: 'in', yang: 'iang', ying: 'ing', yong: 'iong', yo: 'io', yai: 'iai',
  wu: 'u', wa: 'ua', wo: 'uo', wai: 'uai', wei: 'ui', wan: 'uan', wen: 'un', wang: 'uang', weng: 'ueng',
  yu: 'ü', yue: 'üe', yuan: 'üan', yun: 'ün',
}

/** Convert one numbered pinyin syllable. Throws on anything that is not a real syllable shape. */
export function parseSyllable(raw: string): Syllable {
  const m = /^([a-zü ê]+)([1-5])$/.exec(raw)
  if (!m) throw new Error(`Not a numbered pinyin syllable: "${raw}"`)
  const base = m[1]
  const tone = Number(m[2]) as Tone
  if (base in ZERO) return { z: FINALS[ZERO[base]], tone, base }
  if (base in FINALS && /^[aoeê]/.test(base)) return { z: FINALS[base], tone, base }
  const hit = INITIALS.find(([p]) => base.startsWith(p))
  if (!hit) throw new Error(`Unknown syllable: "${raw}"`)
  const [ini, sym] = hit
  let fin = base.slice(ini.length)
  if (fin === 'i' && 'ㄓㄔㄕㄖㄗㄘㄙ'.includes(sym)) return { z: sym, tone, base }
  if ('ㄐㄑㄒ'.includes(sym) && fin.startsWith('u')) fin = 'ü' + fin.slice(1)
  if (!(fin in FINALS)) throw new Error(`Unknown final "${fin}" in "${raw}"`)
  return { z: sym + FINALS[fin], tone, base }
}

export function parseReading(py: string): Syllable[] {
  return py.trim().split(/\s+/).map(parseSyllable)
}

/** Zhuyin as written on one line: neutral-tone dot first, other marks last. */
export function zhuyinLine(s: Syllable): string {
  return s.tone === 5 ? '˙' + s.z : s.z + TONE_MARK[s.tone]
}

const VOWELS: Record<string, string> = { a: 'āáǎàa', e: 'ēéěèe', i: 'īíǐìi', o: 'ōóǒòo', u: 'ūúǔùu', ü: 'ǖǘǚǜü', ê: 'ê̄ếê̌ềê' }

/** Pinyin with a tone mark on the right vowel: "hao3" -> "hǎo" */
export function pinyinMark(s: Syllable): string {
  const b = s.base
  let i = b.search(/[ae]/)
  if (i < 0) i = b.includes('ou') ? b.indexOf('o') : -1
  if (i < 0) for (let k = b.length - 1; k >= 0; k--) if (b[k] in VOWELS) { i = k; break }
  if (i < 0 || s.tone === 5) return b
  return b.slice(0, i) + VOWELS[b[i]][s.tone - 1] + b.slice(i + 1)
}

export function pinyinWord(py: string): string {
  const parts = parseReading(py).map(pinyinMark)
  // An apostrophe keeps syllables apart when the next one starts with a vowel.
  return parts.reduce((acc, p) => acc + (acc && /^[aāáǎàoōóǒòeēéěè]/.test(p) ? '’' : '') + p, '')
}

export function zhuyinWord(py: string): string {
  return parseReading(py).map(zhuyinLine).join(' ')
}

const strip = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u0304\u030c]/g, '').normalize('NFC')

/** Loose key for searching by pinyin: no tones, spaces, or apostrophes; v = ü. */
export function pinyinKey(s: string): string {
  return strip(s.toLowerCase()).replace(/[1-5\s’']/g, '').replace(/v/g, 'ü').replace(/u:/g, 'ü')
}

/** Loose key for searching by Zhuyin: symbols only. ㄧ and the look-alikes 一 and 丨 count as the same. */
export function zhuyinKey(s: string): string {
  return s.replace(/[一丨]/g, 'ㄧ').replace(/[^\u3105-\u3129]/g, '')
}
