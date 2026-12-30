/**
 * Builds public/data/dict.json, the big offline dictionary behind "Read your own text".
 *
 *   node scripts/build-dictionary.mjs <folder>
 *
 * <folder> must hold:
 *   cedict.json        CC-CEDICT, via npm package cedict-json (CC BY-SA 4.0): meanings
 *   BPMFBase.txt       McBopomofo (MIT): Taiwanese readings of single characters
 *   BPMFMappings.txt   McBopomofo (MIT): Taiwanese readings of words
 *   phrase.occ         McBopomofo (MIT): how often each word is used
 *
 * Each entry is word: [numbered pinyin, meaning, frequency (log2), other readings?].
 */
import fs from 'node:fs'
import path from 'node:path'
import { parseReading, parseSyllable, zhuyinLine } from '../src/lib/phonetics.ts'

const dir = process.argv[2]; if (!dir) { console.error('Usage: node scripts/build-dictionary.mjs <folder>'); process.exit(1) }
const lines = (f) => fs.readFileSync(path.join(dir, f), 'utf8').split('\n')
const LEAST = 16, LONGEST = 6, HAN = /^[\u3400-\u9fff]+$/

const occ = new Map(lines('phrase.occ').map((l) => l.split(/\s+/)).filter((a) => a.length >= 2).map(([w, n]) => [w, Number(n)]))
const ced = new Map()
for (const e of JSON.parse(fs.readFileSync(path.join(dir, 'cedict.json'), 'utf8'))) if (HAN.test(e.traditional)) { const l = ced.get(e.traditional) ?? []; l.push(e); ced.set(e.traditional, l) }

const fix = (p) => p.toLowerCase().replace(/u:/g, 'ü').replace(/v/g, 'ü').replace(/\br5\b/g, 'er5')
const zy = (p) => { try { return parseReading(fix(p)).map(zhuyinLine).join(' ') } catch { return null } }
// Zhuyin back to pinyin, learned from every syllable CC-CEDICT uses.
const back = new Map()
for (const l of ced.values()) for (const e of l) for (const s of fix(e.pinyin).split(' ')) { const b = s.slice(0, -1); if (!back.has(b)) try { back.set(b, parseSyllable(b + '1').z) } catch { back.set(b, null) } }
const z2p = new Map(); for (const [b, z] of back) if (z && !z2p.has(z)) z2p.set(z, b)
const toPy = (line) => { const out = []; for (const s of line.split(' ')) { const t = s.includes('˙') ? 5 : s.includes('ˊ') ? 2 : s.includes('ˇ') ? 3 : s.includes('ˋ') ? 4 : 1; const b = z2p.get(s.replace(/[ˊˇˋ˙]/g, '')); if (!b) return null; out.push(b + t) } return out.join(' ') }
const norm = (s) => s.split(' ').map((x) => (x.endsWith('˙') ? '˙' + x.slice(0, -1) : x)).join(' ')

const said = new Map()
for (const f of ['BPMFMappings.txt']) for (const l of lines(f)) { const [w, ...r] = l.trim().split(/\s+/); if (!w || !HAN.test(w) || r.length !== [...w].length) continue; const x = said.get(w) ?? []; x.push(norm(r.join(' '))); said.set(w, x) }
const single = new Map()
for (const l of lines('BPMFBase.txt')) { const [w, r] = l.trim().split(/\s+/); if (w && [...w].length === 1 && HAN.test(w)) { const x = single.get(w) ?? []; x.push(norm(r)); single.set(w, x) } }
// How often each character is read each way, counted over common words.
const votes = new Map()
for (const [w, rs] of said) { const n = occ.get(w) ?? 0; if (n > 0 && rs.length) { const syl = rs[0].split(' '); [...w].forEach((c, i) => { const m = votes.get(c) ?? new Map(); m.set(syl[i], (m.get(syl[i]) ?? 0) + n); votes.set(c, m) }) } }

const tidy = (g) => g.replace(/([\u3400-\u9fff]+)\|[\u3400-\u9fff]+/g, '$1').replace(/\[([a-z0-9: ü]+)\]/gi, '').replace(/\(idiom\);?\s*/i, '').replace(/\(bound form\)\s*/g, '').replace(/\s*\((Taiwan|also) pr\.[^)]*\)/gi, '').replace(/\s+/g, ' ').trim()
const DROP = /^(CL:|see [\u3400-\u9fff]|Taiwan pr\.|also pr\.|also written|surname |variant of|old variant|used in |\(bound form\)$|Japanese variant|erhua variant|abbr\. (for|of)|colloquial pr|\((slang|vulgar|archaic|old|derog)[^)]*\)|Kangxi radical)/i
const meaning = (entries, deep = true) => {
  const all = entries.flatMap((e) => e.english.map(tidy)), good = all.filter((g) => !DROP.test(g))
  // "variant of 臺灣" helps nobody, so give the meaning of the word it points to.
  if (!good.length && deep) { const to = all.map((g) => /(?:variant of|^see|^used in) ([\u3400-\u9fff]+)/.exec(g)?.[1]).find((w) => w && ced.has(w)); if (to) { const m = meaning(ced.get(to), false); return all.some((g) => /^used in/.test(g)) ? `(part of ${to}) ${m}` : m } }
  let out = ''
  for (const g of new Set((good.length ? good : all).filter((x) => !/^CL:/.test(x)))) { if (out && out.length + g.length > 64) break; out += (out ? '; ' : '') + g }
  return out.length > 110 ? out.slice(0, 108).replace(/[\s,;]+\S*$/, '') + '…' : out
}
const flat = (z) => z.replace(/[ˊˇˋ˙]/g, '')

/** Alone in a sentence these are nearly always the light particle. */
const LIGHT = { 得: '˙ㄉㄜ', 著: '˙ㄓㄜ', 了: '˙ㄌㄜ', 的: '˙ㄉㄜ' }
const fixes = new Map(fs.readFileSync(new URL('reference/dictionary-fixes.tsv', import.meta.url), 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => { const [w, p, e] = l.split('\t'); return [w, { py: p === '-' ? null : p, en: e === '-' ? null : e }] }))
/** 不 and 一 keep their dictionary tones, as in the lessons; speech changes them by itself. 們 is always light, and 那 is never 哪. */
const policy = (w, py) => py.split(' ').map((s, i) => { const c = [...w][i]; return c === '不' && s === 'bu2' ? 'bu4' : c === '一' && /^yi[24]$/.test(s) ? 'yi1' : c === '們' ? 'men5' : c === '那' && s === 'na3' ? 'na4' : s }).join(' ')
/** Joined-up chunks from the frequency list that hide a real word boundary. */
const SKIP = new Set(['得很', '人心', '路上'])
const dict = {}; let guessed = 0
for (const [w, all] of ced) {
  const len = [...w].length, n = occ.get(w) ?? 0
  if (SKIP.has(w)) continue
  if (len > LONGEST || (len > 1 ? n < LEAST : n < 1)) continue
  const rows = all.map((e) => ({ e, z: zy(e.pinyin), name: /^[A-Z]/.test(e.pinyin) })).filter((x) => x.z)
  const plain = rows.filter((x) => !x.name), use = plain.length ? plain : rows
  if (!use.length) continue
  const tw = all.flatMap((e) => e.english).map((g) => /Taiwan pr\. \[([^\]]+)\]/.exec(g)?.[1]).find(Boolean), twz = tw ? zy(tw) : null
  const cand = [...new Set(len === 1 ? single.get(w) ?? [] : said.get(w) ?? [])]
  let z
  if (LIGHT[w]) z = LIGHT[w]
  else if (len === 1) { const v = [...(votes.get(w) ?? new Map())].filter(([r]) => cand.includes(r)).sort((a, b) => b[1] - a[1])[0]?.[0]; z = v ?? (cand.length === 1 ? cand[0] : cand.find((c) => use.some((x) => x.z === c)) ?? cand[0] ?? twz ?? use[0].z) }
  else if (!cand.length) { z = twz ?? use[0].z; guessed++ }
  else if (cand.length === 1) z = cand[0]
  else {
    // Everyday Taiwanese speech keeps the full tone where the Mainland reads a syllable lightly.
    const c0 = use[0].z, full = c0.includes('˙') && !/[子頭們麼的了著嗎呢吧]$/.test(w) ? cand.find((c) => flat(c) === flat(c0) && !c.includes('˙')) : null
    z = (twz && cand.includes(twz) ? twz : null) ?? full ?? (cand.includes(c0) ? c0 : cand[0])
  }
  const py = toPy(z) ?? fix(use[0].e.pinyin); if (!zy(py)) continue
  const same = use.filter((x) => flat(x.z) === flat(z)), mine = same.filter((x) => x.z === z)
  // The lightly read entry holds the everyday meaning: 東西 is "thing" before it is "east and west".
  const light = len > 1 ? same.filter((x) => x.z !== z && x.z.includes('˙')) : []
  const en = meaning((light.length ? [...light, ...mine] : mine.length ? mine : same.length ? same : use).map((x) => x.e)); if (!en) continue
  const row = [py, en, Math.max(1, Math.round(Math.log2(n + 1)))]
  if (len === 1) { const other = use.filter((x) => x.z !== z && cand.includes(x.z) && (votes.get(w)?.get(x.z) ?? 0) > 200).slice(0, 2).map((x) => `${x.z}: ${meaning([x.e])}`).filter((x) => !x.endsWith(': ')); if (other.length) row.push('Also read ' + other.join(' / ')) }
  row[0] = policy(w, row[0])
  const x = fixes.get(w); if (x) { row[0] = x.py ?? row[0]; row[1] = x.en ?? row[1]; if (x.py && x.en) row[2] = Math.max(row[2], 11) }
  dict[w] = row
}
// Words the sources lack: modern, Taiwanese, or too new for them.
let added = 0
for (const [w, x] of fixes) if (!dict[w] && x.py && x.en) { if (parseReading(x.py).length !== [...w].length) throw new Error(`${w}: reading has the wrong length`); dict[w] = [x.py, x.en, Math.max(11, Math.round(Math.log2((occ.get(w) ?? 0) + 1)))]; added++ }
const out = new URL('../public/data/dict.json', import.meta.url)
fs.writeFileSync(out, JSON.stringify({ about: 'Meanings: CC-CEDICT (CC BY-SA 4.0). Readings and word frequency: McBopomofo (MIT). This file is shared under CC BY-SA 4.0.', words: dict }))
console.log(`${Object.keys(dict).length} words, ${added} added by hand, ${guessed} without a Taiwanese reading on file, ${Math.round(fs.statSync(out).size / 1024)} KB`)
