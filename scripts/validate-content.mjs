/**
 * Checks every content file. Run with: npm run validate
 *
 * Readings are compared with two Taiwanese sources saved in scripts/reference:
 *   moe     Ministry of Education, Revised Mandarin Dictionary and Concised Dictionary
 *   common  McBopomofo's word list, which records everyday Taiwanese pronunciation
 */
import fs from 'node:fs'
import { parseReading, zhuyinLine } from '../src/lib/phonetics.ts'
import { plain, tokenize, words } from '../src/lib/tokens.ts'

const root = new URL('..', import.meta.url), read = (f) => fs.readFileSync(new URL(f, root), 'utf8'), load = (n) => JSON.parse(read(`src/content/${n}.json`))
const errors = [], notes = []
const err = (m) => errors.push(m)
const lex = load('lexicon'), zy = load('zhuyin'), tones = load('tones'), comps = load('components'), chars = load('characters'), vocab = load('vocabulary'), phrases = load('phrases')
const grammar = load('grammar'), sentences = load('sentences'), talks = load('conversations'), texts = load('readings'), course = load('course'), syll = load('syllables'), icons = load('icons.gen')
const stories = load('mini-stories'), joined = load('joined'), pairs = load('ear-pairs'), looks = load('lookalikes'), signs = load('signs'), episodes = load('episodes'), real = load('real-life'), ears = load('ear-syllables').chars, others = load('other-readings')
const ref = JSON.parse(read('scripts/reference/readings.json')), strokes = JSON.parse(read('public/data/strokes.json'))
const SIMPLIFIED = new Set(read('scripts/reference/simplified-only.txt'))
const MAINLAND = ['地鐵', '出租車', '自行車', '公交', '土豆', '菠蘿', '視頻', '軟件', '硬件', '早上好', '晚上好', '下午好', '酸奶', '西紅柿', '打印', '鼠標', '網絡', '信息', '盒飯', '方便麵', '空調', '幼兒園', '冰激凌', '服務員', '立馬', '小夥伴', '屏幕', '充電寶', '短信', '互聯網', '短視頻', '酒店', '摩托', '打車', '埋單', '發票抬頭']

// 1. Readings
let moe = 0, common = 0, parts = 0
for (const [key, e] of Object.entries(lex)) {
  const w = key.split('/')[0]
  let line; try { line = parseReading(e.py).map(zhuyinLine) } catch (x) { err(`${key}: ${x.message}`); continue }
  if (line.length !== [...w].length) err(`${key}: ${line.length} syllables for ${[...w].length} characters`)
  if (e.alt) { const a = parseReading(e.alt).map(zhuyinLine).join(' '); if (!ref[w]?.[a]) err(`${key}: alternative reading ${a} not in the reference`) }
  const hit = ref[w]?.[line.join(' ')]
  if (hit) { hit.includes('moe') ? moe++ : common++; if (!hit.includes('moe') && Object.values(ref[w]).some((s) => s.includes('moe')) && !e.alt) notes.push(`${key} ${line.join(' ')}: everyday reading; the ministry lists ${Object.entries(ref[w]).filter(([, s]) => s.includes('moe')).map(([z]) => z).join(' or ')}`); continue }
  // Compounds and names missing from both sources: check each character's reading.
  const bad = [...w].filter((c, i) => !ref[c]?.[line[i]])
  if (bad.length) notes.push(`${key} ${line.join(' ')}: please check ${bad.join('')} by hand`); else parts++
  if (ref[w]) notes.push(`${key}: reading ${line.join(' ')} differs from ${Object.keys(ref[w]).join(' or ')}`)
}
for (const [k, c] of Object.entries(syll)) { const t = ' ˊˇˋ'[k.at(-1) - 1].trim(); if (!ref[c]?.[k.slice(0, -1) + t]) err(`syllable table: ${c} is not read ${k}`) }

// 2. Every sentence uses known words, Traditional characters and Taiwanese vocabulary
const lines = [], add = (where, zh) => lines.push([where, zh])
zy.forEach((z) => add('zhuyin', z.ex)); tones.forEach((t) => add('tones', t.ex)); chars.forEach((c) => { add('characters', c.c); c.words.forEach((w) => add('characters ' + c.c, w)); if (c.say) add('characters', c.say) })
vocab.forEach((v) => v.words.forEach((w) => { add(v.id, w.w); add(v.id, w.zh); if (!words(w.zh).some((t) => t.key === w.w)) err(`${v.id}: the example for ${w.w} doesn’t use it`) }))
phrases.forEach((g) => g.phrases.forEach((p) => add(g.id, p.zh))); grammar.forEach((g) => { g.examples.forEach((e) => add(g.id, e.zh)); g.checks.forEach((c) => c.options.forEach((o) => add(g.id, o))) })
sentences.forEach((g) => g.sentences.forEach((s) => { add(g.id, s.zh); const sort = (x) => words(x).map((t) => t.text).sort().join(); (s.alt ?? []).forEach((a) => { if (sort(a) !== sort(s.zh)) err(`${s.zh}: alternative order uses different words`) }) }))
talks.forEach((t) => t.lines.forEach((l) => { add(t.id, l.zh); add(t.id, l.who) }))
texts.forEach((r) => { r.blocks.forEach((b) => (b.t === 'h' ? [b] : b.s).forEach((x) => { add(r.id, x.zh); if (x.who) add(r.id, x.who); if (!x.en) err(`${r.id}: missing translation`) })); r.questions.forEach((q) => { if (q.zh) q.options.forEach((o) => add(r.id, o)); if (q.en) add(r.id, q.q) }) })
stories.forEach((m) => m.lines.forEach((l) => { add('story after ' + m.after, l.zh); if (!l.en) err(`story after ${m.after}: missing translation`) }))
joined.forEach((p) => p.items.forEach((x) => add('joined', x.ex))); signs.forEach((s) => add('signs', s.zh))
episodes.forEach((e) => { add('episodes', e.zh); e.lines.forEach((l) => { add('episode ' + e.id, l.zh); if (!l.en) err(`episode ${e.id}: missing translation`) }) }); real.forEach((r) => r.lines.forEach((l) => add('real-life', l)))
for (const [c, rs] of Object.entries(others)) for (const r of rs) if (!parseReading(r.py)) err(`other readings ${c}`)
looks.forEach((g) => { g.chars.forEach((c) => { if (!lex[c] && !Object.keys(lex).some((w) => w.includes(c))) err(`look-alike ${c} is in no word`) }); g.use.forEach((u) => { add('look-alikes', u.zh); if (!u.zh.includes(u.c)) err(`look-alikes: ${u.zh} doesn’t use ${u.c}`); g.chars.forEach((c) => { if (c !== u.c && u.zh.includes(c)) err(`look-alikes: ${u.zh} gives away ${c}`) }) }) })
for (const [where, zh] of lines) {
  for (const t of tokenize(zh)) if (t.kind === 'word' && !lex[t.key]) err(`${where}: “${t.key}” is not in lexicon.json (in ${zh})`)
}
const everything = ['lexicon', 'zhuyin', 'tones', 'components', 'characters', 'vocabulary', 'phrases', 'grammar', 'sentences', 'conversations', 'readings', 'course', 'mini-stories', 'joined', 'ear-pairs', 'lookalikes', 'signs', 'episodes', 'real-life', 'other-readings'].map((n) => [n, read(`src/content/${n}.json`)])
for (const [n, s] of everything) {
  for (const c of new Set(s)) if (SIMPLIFIED.has(c)) err(`${n}: Simplified character ${c}`)
  for (const m of MAINLAND) if (plain(s).includes(m)) err(`${n}: Mainland term ${m}`)
}

// 3. Structure
const uniq = (xs, what) => { const s = new Set(); xs.forEach((x) => { if (s.has(x)) err(`${what}: ${x} appears twice`); s.add(x) }) }
uniq(chars.map((c) => c.c), 'characters'); uniq(vocab.flatMap((v) => v.words.map((w) => w.w)), 'vocabulary'); uniq(phrases.flatMap((g) => g.phrases.map((p) => plain(p.zh))), 'phrases'); uniq(zy.map((z) => z.s), 'zhuyin')
const lessons = course.levels.flatMap((l) => l.lessons); uniq(lessons.map((l) => l.id), 'lesson id')
const cid = new Set(comps.map((c) => c.id))
chars.forEach((c) => { [...c.parts, ...(c.near ?? [])].forEach((p) => { if (!cid.has(p) && !['人'].includes(p)) err(`${c.c}: unknown component ${p}`) }); if (!strokes[c.c]) err(`${c.c}: no stroke order`) })
const has = (xs, x, what) => { if (!xs.includes(x)) err(`course: ${what} ${x} does not exist`) }
for (const l of lessons) {
  if (!/^[a-z0-9-]+$/.test(l.id)) err(`lesson id ${l.id}: use a-z, 0-9 and hyphens`)
  if (l.type === 'zhuyin') l.symbols.forEach((s) => has(zy.map((z) => z.s), s, 'symbol'))
  if (l.type === 'characters') l.chars.forEach((c) => has(chars.map((x) => x.c), c, 'character'))
  if (l.type === 'components') l.ids.forEach((c) => has([...cid], c, 'component'))
  if (l.type === 'words') l.words.forEach((w) => has(vocab.find((v) => v.id === l.category)?.words.map((x) => x.w) ?? [], w, 'word'))
  if (l.type === 'blend') l.words.forEach((w) => { if ([...w].length !== 1 || !lex[w]) err(`course: blend word ${w}`) })
  if (l.type === 'phrases') has(phrases.map((p) => p.id), l.group, 'phrase group'); if (l.type === 'grammar') has(grammar.map((g) => g.id), l.note, 'grammar note'); if (l.type === 'sentences') has(sentences.map((g) => g.id), l.group, 'sentence group')
  if (l.type === 'conversation') has(talks.map((t) => t.id), l.ref, 'conversation'); if (l.type === 'reading') has(texts.map((t) => t.id), l.ref, 'reading')
}
const taught = (t, f) => new Set(lessons.filter((l) => l.type === t).flatMap(f))
const all = (xs, set, what) => xs.forEach((x) => { if (!set.has(x)) err(`${what} ${x} is never taught in a lesson`) })
all(zy.map((z) => z.s), taught('zhuyin', (l) => l.symbols), 'symbol'); all(chars.map((c) => c.c), taught('characters', (l) => l.chars), 'character'); all(vocab.flatMap((v) => v.words.map((w) => w.w)), taught('words', (l) => l.words), 'word')
all(talks.map((t) => t.id), taught('conversation', (l) => l.ref), 'conversation'); all(texts.map((t) => t.id), taught('reading', (l) => l.ref), 'reading')
// Mini-stories may only use characters taught by the lesson they follow.
const seen = new Set()
for (const l of lessons) {
  if (l.type === 'characters') l.chars.forEach((c) => seen.add(c))
  const m = stories.find((s) => s.after === l.id); if (!m) continue
  for (const c of new Set(m.lines.flatMap((x) => [...plain(x.zh)]).filter((c) => /[\u3400-\u9fff]/.test(c)))) if (!seen.has(c)) err(`story after ${l.id}: ${c} hasn’t been taught yet`)
}
// Story episodes: every character has been met in some lesson before the one that opens them.
{
  const met = new Set(), take = (zh) => { for (const c of plain(zh)) met.add(c) }, open = new Map()
  for (const l of lessons) {
    if (l.type === 'characters') l.chars.forEach(take)
    if (l.type === 'words') l.words.forEach(take)
    if (l.type === 'phrases') phrases.find((g) => g.id === l.group).phrases.forEach((p) => take(p.zh))
    if (l.type === 'sentences') sentences.find((g) => g.id === l.group).sentences.forEach((s) => take(s.zh))
    if (l.type === 'grammar') grammar.find((g) => g.id === l.note).examples.forEach((e) => take(e.zh))
    open.set(l.id, new Set(met))
  }
  for (const e of episodes) {
    if (!open.has(e.after)) { err(`episode ${e.id}: no lesson ${e.after}`); continue }
    const bad = [...new Set([...plain(e.zh + e.lines.map((l) => l.zh).join(''))])].filter((c) => /[\u3400-\u9fff]/.test(c) && !open.get(e.after).has(c))
    if (bad.length) err(`episode ${e.id}: not taught yet: ${bad.join('')}`)
  }
  uniq(episodes.map((e) => e.id), 'episodes')
}
for (const [k, c] of Object.entries(ears)) { const t = ' ˊˇˋ'[k.at(-1) - 1].trim(); if (ref[c] && !ref[c][k.slice(0, -1) + t]) err(`ear trainer: ${c} is not read ${k}`) }
stories.forEach((m) => { if (!lessons.some((l) => l.id === m.after)) err(`story after ${m.after}: no such lesson`); if (!icons[m.pic]) err(`picture ${m.pic} is missing; run npm run assets`) })
const same = (x) => words(x).map((t) => t.text).sort().join()
grammar.forEach((g) => g.examples.forEach((e) => (e.alt ?? []).forEach((a) => { if (same(a) !== same(e.zh)) err(`${e.zh}: alternative order uses different words`) })))
sentences.forEach((g) => g.sentences.forEach((s) => Object.keys(s.gloss ?? {}).forEach((k) => { if (!words(s.zh).some((t) => t.text === k)) err(`${s.zh}: gloss for ${k}, which isn’t in the sentence`) })))
zy.forEach((z) => { if (!z.like) err(`${z.s}: no English anchor`) }); uniq(zy.map((z) => z.like), 'English anchors')
joined.forEach((p) => p.items.forEach((x) => { if (!zhuyinLine(parseReading(lex[x.ex].py)[0]).includes(x.z)) err(`joined: ${x.ex} doesn’t contain ${x.z}`) }))
for (const p of pairs) {
  let n = 0
  for (const k of Object.keys(ears)) { const z = k.slice(0, -1), t = k.at(-1); if (p.kind === 'tone' ? t === p.a[0] && ears[z + p.b[0]] : p.swap ? z.startsWith(p.swap[0]) && ears[z.replace(...p.swap) + t] : z.includes(p.a) && !(/[ㄧㄨㄩ]/.test(z) && 'ㄢㄣㄤㄥ'.includes(p.a)) && ears[z.replace(p.a, p.b) + t]) n++ }
  if (n < 10) err(`ear pair ${p.id}: only ${n} syllables to compare`)
}
uniq(signs.map((s) => s.zh), 'signs'); signs.forEach((s) => { if (!s.need || !s.where) err(`sign ${s.zh}: needs a situation`) })
for (const q of [...stories, ...episodes, ...grammar.flatMap((g) => g.checks), ...talks.flatMap((t) => t.questions), ...texts.flatMap((t) => t.questions)]) { if (!(q.a in q.options)) err(`question “${q.q}”: answer number is out of range`); uniq(q.options, `question “${q.q}” options`) }
for (const e of episodes) if (!icons[e.pic]) err(`picture ${e.pic} is missing; run npm run assets`)
for (const x of [...zy, ...real, ...vocab, ...vocab.flatMap((v) => v.words), ...talks]) if (x.icon && !icons[x.icon]) err(`picture ${x.icon} is missing; run npm run assets`)

console.log(`${Object.keys(lex).length} words: ${moe} match the ministry’s dictionaries, ${common} match everyday Taiwanese usage, ${parts} compounds and names checked character by character.`)
console.log(`${zy.length} symbols, ${tones.length} tones, ${chars.length} characters, ${vocab.flatMap((v) => v.words).length} vocabulary words, ${phrases.flatMap((p) => p.phrases).length} phrases, ${sentences.flatMap((s) => s.sentences).length} sentences, ${talks.length} conversations, ${texts.length} readings, ${stories.length} mini-stories, ${episodes.length} story episodes, ${pairs.length} ear pairs, ${looks.length} look-alike sets, ${signs.length} signs, ${lessons.length} lessons, ${Object.keys(syll).length} syllables.`)
if (notes.length) console.log('\nWorth a look:\n' + notes.map((n) => '  ' + n).join('\n'))
if (errors.length) { console.error('\nErrors:\n' + errors.map((e) => '  ' + e).join('\n')); process.exit(1) }
console.log('\nAll content checks passed.')
