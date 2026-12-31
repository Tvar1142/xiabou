/**
 * Lists everything the app says aloud, each with its exact reading, for record.py.
 *   node scripts/voice/clips.mjs > clips.json          everything
 *   node scripts/voice/clips.mjs --new > clips.json    only what is missing or weak
 */
import fs from 'node:fs'
import { allSentences, blockSentences, conversations, isMan, lessons, lexicon, readings, symbols, tones } from '../../src/lib/content.ts'
import { buildLesson } from '../../src/lib/exercises.ts'
import { clipKey, manKey } from '../../src/lib/clips.ts'
import { seeded } from '../../src/lib/rng.ts'
import { parseReading } from '../../src/lib/phonetics.ts'
import { plain, tokenize } from '../../src/lib/tokens.ts'

const load = (f) => JSON.parse(fs.readFileSync(new URL(`../../src/content/${f}.json`, import.meta.url), 'utf8'))
const out = new Map(), clash = []
/** Headings and titles, which are never spoken */
const skipped = []
const zy = (py) => parseReading(py).map((s) => s.z + s.tone)
function add(kind, text, reading) {
  const key = clipKey(text); if (!key) return
  const was = out.get(key)
  if (was) { if (was.zy.join() !== reading.join()) clash.push(`${text}: ${was.zy.join(' ')} / ${reading.join(' ')}`); return }
  out.set(key, { key, kind: [...key].length === 1 ? 'char' : kind, text, zy: reading })
}
const line = (kind, src) => {
  if (!/[\u3400-\u9fff]/.test(src)) return
  const r = []
  for (const t of tokenize(src)) if (t.kind === 'word') { const e = lexicon[t.key]; if (!e) { skipped.push(plain(src)); return } r.push(...zy(e.py)) }
  add(kind, plain(src), r)
}

// The Zhuyin symbols, each by the character that stands for its sound. Sounds with no such character are spelled out.
const SYMBOL = { 訥: 'ㄋㄜ1', 勒: 'ㄌㄜ1', 西: 'ㄒㄧ1', 知: 'ㄓ1', 思: 'ㄙ1', 衣: 'ㄧ1', 迂: 'ㄩ1', 兒: 'ㄦ2', 啊: 'ㄚ1', 喔: 'ㄛ1', ㄝ: 'ㄝ1', ㄟ: 'ㄟ1', ㄥ: 'ㄥ1' }
for (const s of symbols) if (SYMBOL[s.say]) add('char', s.say, [SYMBOL[s.say]])
// Characters the sound chart and ear trainer play come first: there, one exact reading is the whole point.
for (const [k, c] of Object.entries(load('ear-syllables').chars)) add('char', c, [k])
for (const [w, e] of Object.entries(lexicon)) if (!w.includes('/')) add('word', w, zy(e.py))
for (const [k, c] of Object.entries(load('syllables'))) add('char', c, [k])
for (const s of symbols) { if (lexicon[s.ex]) line('word', s.ex) }
for (const t of tones) line('word', t.n === 5 ? '好 嗎' : t.ex)
const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'zh' && typeof v === 'string') line('sentence', v); else walk(v) } }
for (const f of ['grammar', 'sentences', 'phrases', 'conversations', 'readings', 'mini-stories', 'episodes', 'lookalikes', 'signs']) walk(load(f))
allSentences.forEach((s) => line('sentence', s.zh)); readings.forEach((r) => blockSentences(r.blocks).forEach((s) => line('sentence', s.zh)))
for (const s of ['你好，很 高興 認識 你。', '你好，我 今天 想 喝 珍珠奶茶。']) line('sentence', s) // sound tests

// Characters read the same way share one recording, found by the character or by its sound (ㄇㄞ4).
const list = [], bySound = new Map()
for (const c of out.values()) {
  if (c.kind !== 'char') { list.push({ kind: c.kind, keys: [c.key], text: c.text, zy: c.zy }); continue }
  const z = c.zy[0]; let s = bySound.get(z)
  if (!s) { s = { kind: 'char', keys: [z], text: c.key, zy: [z] }; bySound.set(z, s); list.push(s) }
  s.keys.push(c.key)
}
for (const k of Object.keys(load('syllables'))) if (!bySound.has(k)) { const s = { kind: 'char', keys: [k], text: load('syllables')[k], zy: [k] }; bySound.set(k, s); list.push(s) }
// The man's lines in conversations
const said = new Map(list.flatMap((c) => c.keys.map((k) => [k, c])))
for (const c of conversations) { const people = [...new Set(c.lines.map((l) => l.who))]; for (const l of c.lines) if (isMan(l.who, people)) { const k = manKey(plain(l.zh)), s = said.get(clipKey(plain(l.zh))); if (!said.has(k)) { const m = { ...s, keys: [k], voice: 'male_zh' }; said.set(k, m); list.push(m) } } }
// Nothing a lesson plays may be missing from the list
const lost = new Set(); let turn = 0
const need = (o) => { if (Array.isArray(o)) o.forEach(need); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if ((k === 'say' || k === 'audio') && typeof v === 'string' && v) { const c = said.get(clipKey(v)); if (c) c.at ??= turn++; else lost.add(v) } else need(v) } }
for (const l of lessons) for (let seed = 0; seed < 3; seed++) need(buildLesson(l, seeded(seed)))
for (const c of conversations) for (const l of c.lines) for (const k of [clipKey(plain(l.zh)), manKey(plain(l.zh))]) if (said.has(k)) said.get(k).at ??= turn++
// In the order lessons use them, so a new learner's first lessons need only the first pack
list.sort((a, b) => (a.at ?? 1e9) - (b.at ?? 1e9)); list.forEach((c) => delete c.at)
// With --new, only what has no recording yet, or one that could be better
const file = new URL('report.json', import.meta.url), report = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).clips : {}
const done = process.argv.includes('--new') && fs.existsSync('public/audio/index.json') ? JSON.parse(fs.readFileSync('public/audio/index.json', 'utf8')).clips : {}
const weak = (c) => { const s = report[c.keys[0]]?.score; return s !== undefined && s < (c.kind === 'char' ? 0.5 : 1) }
process.stdout.write(JSON.stringify(list.filter((c) => !c.keys.some((k) => done[k]) || weak(c)).map((c) => (c.keys.some((k) => done[k]) ? { ...c, have: report[c.keys[0]].score } : c))))
if (lost.size) console.error(`Played in lessons but not listed: ${[...lost].join('、')}`)
const n = (k) => list.filter((x) => x.kind === k).length
console.error(`${list.length} clips: ${n('char')} characters, ${n('word')} words, ${n('sentence')} sentences. ${clash.length} spellings with a second reading keep the first. Not spoken: ${skipped.join('、')}`)
if (process.argv.includes('--clashes')) console.error(clash.join('\n'))
