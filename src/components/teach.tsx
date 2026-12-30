import { useEffect, useState } from 'react'
import { charBy, componentBy, grammar, itemById, joined, lexicon, shortGloss, symbolBy, tones, vocabItems, characters } from '../lib/content'
import type { Teach } from '../lib/exercises'
import { canSpeak, hasRecording, say, sayAll, useVoice } from '../lib/speech'
import { useStore } from '../lib/store'
import { plain, tokenize } from '../lib/tokens'
import type { Episode, MiniStory, Sentence, ToneInfo } from '../lib/types'
import { Strokes } from './strokes'
import { Btn, Chip, Pic, Speak, Swatch } from './ui'
import { En, ExampleWord, Parts, useWord } from './word'
import { Cell, Cells, Reading, Zh } from './zh'

const useAuto = (text: string | null) => {
  const auto = useStore((s) => s.settings.autoplay)
  useEffect(() => { if (auto && text && canSpeak()) { const t = setTimeout(() => void say(text), 250); return () => clearTimeout(t) } }, [text, auto])
}

export function TeachCard({ what }: { what: Teach }) {
  switch (what.t) {
    case 'symbol': return <SymbolCard s={what.s} />
    case 'tones': return <TonesCard />
    case 'placement': return <PlacementCard />
    case 'blend': return <BlendCard />
    case 'char': return <CharCard c={what.c} />
    case 'component': return <ComponentCard id={what.id} />
    case 'word': return <WordTeach w={what.w} />
    case 'phrase': return <PhraseTeach id={what.id} />
    case 'grammar': return <GrammarTeach id={what.id} />
    case 'sentence': return <SentenceTeach s={what.s} />
    case 'warmup': return <WarmupCard />
    case 'joined': return <JoinedCard part={what.part} />
    case 'longer': return <LongerCard />
    case 'story': return <StoryCard s={what.s} />
  }
}

export function SymbolCard({ s }: { s: string }) {
  const x = symbolBy.get(s)!, pinyin = useStore((q) => q.settings.pinyin)
  const alone = x.solo || hasRecording(x.say)
  useAuto(alone ? x.say : x.ex)
  return (
    <div className="flex flex-col items-center gap-5">
      <Cell c={s} size={148} />
      {alone ? <Speak text={x.say} big label={`Hear ${s}`} /> : <p className="text-center text-soft">This sound is hard to say alone. Listen to it in the word below.</p>}
      <div className="max-w-[36ch] text-center"><p className="text-[1.5rem] font-extrabold leading-tight">{x.like}</p><p className="mt-1.5 text-[1.1rem]">{x.sound}</p></div>
      <div className="w-full border-y border-line py-4"><ExampleWord s={s} /></div>
      <p className="self-stretch"><b>Memory aid. </b>{x.tip}</p>
      {pinyin && <p className="self-stretch text-soft">In Pinyin, the spelling system with roman letters, this sound is written <b className="text-ink">{x.py}</b>.</p>}
    </div>
  )
}

export function ToneCurve({ t, w = 92 }: { t: ToneInfo; w?: number }) {
  const pts = t.contour.map(([x, y]) => [10 + x * 0.8, 50 - y * 8] as const)
  const d = pts.length < 3 ? `M${pts.map((p) => p.join(' ')).join('L')}` : `M${pts[0].join(' ')}C${pts[1].join(' ')} ${pts[2].join(' ')} ${pts[3].join(' ')}`
  return (
    <svg viewBox="0 0 100 52" width={w} height={w * 0.52} aria-hidden="true" className="flex-none">
      {[10, 26, 42].map((y) => <path key={y} d={`M4 ${y}h92`} stroke="var(--line)" strokeWidth="1.500" />)}
      <path d={d} fill="none" stroke="var(--terra)" strokeWidth="6" strokeLinecap="round" />
    </svg>
  )
}

function TonesCard() {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-[1.7rem] font-extrabold leading-tight">Same syllable, five tones</h2>
      <p>In Mandarin, the pitch of your voice is part of the word. Say <b>ma</b> five ways and you get five different words.</p>
      <ul className="divide-y divide-line border-y border-line">
        {tones.map((t) => (
          <li key={t.n} className="flex items-center gap-3 py-3">
            <Cell c={t.ex} py={lexicon[t.ex].py} size={62} zhuyin />
            <div className="min-w-0 flex-1"><p className="font-bold leading-tight">{t.shape}</p><p className="text-[.98rem] leading-snug text-soft">{lexicon[t.ex].en}. {t.feel}</p></div>
            <div className="flex flex-col items-center"><ToneCurve t={t} w={64} /><Speak text={t.n === 5 ? '好嗎' : t.ex} label={`Hear the ${t.name.toLowerCase()}`} /></div>
          </li>
        ))}
      </ul>
      <p className="text-soft">The neutral tone needs a syllable in front of it, so you’ll hear it in 好嗎 (okay?).</p>
    </div>
  )
}

function PlacementCard() {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-[1.7rem] font-extrabold leading-tight">Where the tone mark goes</h2>
      <div className="flex flex-wrap justify-center gap-4">{['貓', '魚', '狗', '蛋', '嗎'].map((c, i) => <figure key={c} className="flex w-[104px] flex-col items-center gap-2 text-center"><Cell c={c} py={lexicon[c].py} size={78} zhuyin /><figcaption className="text-[.98rem] leading-snug text-soft">{['1st: no mark', '2nd: right side', '3rd: right side', '4th: right side', 'Neutral: dot on top'][i]}</figcaption></figure>)}</div>
      <p>In Taiwan, Zhuyin stands in a column to the right of the character. You read it from top to bottom. The tone mark sits to the right of the last symbol.</p>
      <p>Only the neutral tone is different. Its dot goes on top, before the first symbol.</p>
      <div className="rounded-2xl bg-mist px-4 py-3"><p><b>A habit you’ll hear.</b> Two third tones in a row: the first one rises. 你好 is written ㄋㄧˇ ㄏㄠˇ but sounds like ㄋㄧˊ ㄏㄠˇ. 不 and 一 also shift depending on what follows. The writing never changes, and your ear will pick it up.</p></div>
    </div>
  )
}

/** Free listening before any question about tones. */
function WarmupCard() {
  const voice = useVoice((s) => s.status), ma = tones.slice(0, 4)
  const pairs = [[1, 4, 'Level, then falling'], [2, 4, 'Rising, then falling'], [2, 3, 'Rising, then low']] as const
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-[1.7rem] font-extrabold leading-tight">{voice === 'none' ? 'Hum the shapes' : 'Listen first'}</h2>
      <p>{voice === 'none' ? 'This device has no Mandarin voice, so follow the lines with your own. Hum each shape, then say “ma” on it.' : 'Tap these as often as you like and follow the line with your finger. Nothing is scored here.'}</p>
      <div className="grid grid-cols-2 gap-3">{ma.map((t) => <button key={t.n} type="button" onClick={() => void say(t.ex)} aria-label={`Hear the ${t.name.toLowerCase()}`} className="card flex min-h-[128px] flex-col items-center justify-center gap-1.5 p-3"><ToneCurve t={t} w={104} /><b className="leading-tight">{t.name}</b><span className="text-[.98rem] leading-tight text-soft">{t.shape}</span></button>)}</div>
      {voice !== 'none' && <><p className="font-bold">Now hear two together</p>
        <div className="flex flex-col gap-2">{pairs.map(([a, b, l]) => <button key={l} type="button" onClick={() => void sayAll([{ text: tones[a - 1].ex }, { text: tones[b - 1].ex }], () => {})} className="flex min-h-[60px] items-center gap-3 rounded-2xl border-2 border-line bg-paper px-4 text-left"><ToneCurve t={tones[a - 1]} w={58} /><ToneCurve t={tones[b - 1]} w={58} /><span className="min-w-0 flex-1 font-medium leading-tight">{l}</span></button>)}</div></>}
    </div>
  )
}

function Parted({ rows }: { rows: [string, string[]][] }) {
  return <>{rows.map(([w, parts]) => (
    <div key={w} className="flex items-center gap-1.5 border-t border-line pt-4">
      {parts.map((p, i) => <span key={i} className="flex items-center gap-1.5">{i > 0 && <span className="text-soft">+</span>}<span className="zh grid size-10 place-items-center rounded-xl bg-mist text-[1.35rem]">{p}</span></span>)}
      <span className="text-soft">=</span><Cell c={w} py={lexicon[w].py} size={66} zhuyin /><span className="-mr-2 ml-auto"><Speak text={w} /></span>
    </div>))}</>
}
function BlendCard() {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-[1.7rem] font-extrabold leading-tight">Slide the sounds together</h2>
      <p>A syllable is one to three symbols, read top to bottom in one breath, plus a tone.</p>
      <Parted rows={[['馬', ['ㄇ', 'ㄚ', 'ˇ']], ['花', ['ㄏ', 'ㄨ', 'ㄚ']], ['我', ['ㄨ', 'ㄛ', 'ˇ']]]} />
      <p className="text-soft">The order never changes: an initial (ㄇ), then a medial (ㄧ ㄨ ㄩ), then a final (ㄚ). Any of them can be missing.</p>
      <p>For the first few, the tone is filled in for you.</p>
    </div>
  )
}
function LongerCard() {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-[1.7rem] font-extrabold leading-tight">Every kind of syllable</h2>
      <p>You know all 37 symbols now. The longest syllables have three, and they’re still one quick beat.</p>
      <Parted rows={[['鳥', ['ㄋ', 'ㄧ', 'ㄠˇ']], ['水', ['ㄕ', 'ㄨ', 'ㄟˇ']], ['天', ['ㄊ', 'ㄧ', 'ㄢ']]]} />
      <p>Some symbols are a whole syllable alone. 吃 (eat) is just <b className="zh">ㄔ</b>, and 四 (four) is just <b className="zh">ㄙˋ</b>.</p>
      <p>Listen for the start, then the end, then the tone. Playing it slowly helps.</p>
    </div>
  )
}
function JoinedCard({ part }: { part: number }) {
  const p = joined[part]
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-[1.7rem] font-extrabold leading-tight">{p.part}</h2>
      <p>{p.about}</p>
      <ul className="divide-y divide-line border-y border-line">{p.items.map((x) => <li key={x.z} className="flex items-center gap-4 py-3">
        <span className="zh grid size-[72px] flex-none place-items-center rounded-[18px] bg-mist text-[1.7rem] leading-none text-jade-deep">{x.z}</span>
        <div className="min-w-0 flex-1"><p className="text-[1.15rem] font-bold leading-tight">{x.like}</p><p className="mt-0.5 leading-snug text-soft">{x.note}</p></div>
        <div className="flex flex-none flex-col items-center"><Zh src={x.ex} size={1.6} zhuyin pinyin={false} /><Speak text={x.ex} label={`Listen to ${x.ex}`} /></div>
      </li>)}</ul>
    </div>
  )
}
/** A few lines made only of characters taught so far. Help stays off unless asked for. */
function StoryCard({ s }: { s: MiniStory & Partial<Episode> }) {
  const [zy, setZy] = useState(false), [en, setEn] = useState<Set<number>>(new Set()), open = useWord()
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4"><span className="grid size-[84px] flex-none place-items-center rounded-[24px] bg-blush text-terra"><Pic pic={s.pic} size={52} /></span>{s.id ? <div><p className="text-soft">Episode {s.id}</p><h2 className="leading-tight"><Zh src={s.zh!} size={1.9} zhuyin={zy} pinyin={false} /></h2><p className="font-bold">{s.en}</p></div> : <div><h2 className="text-[1.7rem] font-extrabold leading-tight">You can read this now</h2><p className="text-soft">Every character here is one you’ve learned.</p></div>}</div>
      <ul className="divide-y divide-line border-y border-line">{s.lines.map((l, i) => <li key={i} className="flex items-start gap-1 py-3.5"><div className="min-w-0 flex-1"><Zh src={l.zh} size={s.id ? 1.9 : 2.1} zhuyin={zy} onWord={open} />
        {en.has(i) ? <p className="mt-1 text-soft">{l.en}</p> : <button type="button" className="link block !min-h-[40px] text-[1rem]" onClick={() => setEn(new Set(en).add(i))}>Check the meaning</button>}</div><Speak text={plain(l.zh)} label={`Listen to line ${i + 1}`} /></li>)}</ul>
      <div className="flex items-center gap-3"><Chip on={zy} onClick={() => setZy(!zy)}>Zhuyin</Chip><p className="text-soft">Try it without first.</p></div>
    </div>
  )
}

export function CharCard({ c }: { c: string }) {
  const e = charBy.get(c)!, py = lexicon[c].py
  const [draw, setDraw] = useState(false)
  const open = useWord()
  useAuto(e.say ?? c)
  return (
    <div className="flex flex-col items-center gap-5">
      {draw ? <Strokes c={c} mode="watch" size={196} /> : <Cell c={c} py={py} size={168} zhuyin />}
      <div className="flex items-center gap-1"><Reading py={py} size={1.25} both /><Speak text={e.say ?? c} slow /><button type="button" className="link px-2" onClick={() => setDraw(!draw)}>{draw ? 'Show character' : 'Stroke order'}</button></div>
      <p className="text-center text-[1.6rem] font-extrabold leading-tight">{e.en}</p>
      <div className="w-full"><Parts c={c} /></div>
      <ul className="w-full divide-y divide-line border-y border-line">{e.words.filter((w) => w !== c).map((w) => <li key={w} className="flex items-center gap-3 py-2"><Zh src={w} size={1.75} zhuyin onWord={open} /><span className="min-w-0 flex-1 text-soft">{lexicon[w].en}</span><Speak text={w} /></li>)}</ul>
    </div>
  )
}

export function ComponentCard({ id }: { id: string }) {
  const c = componentBy.get(id)!
  const inside = characters.filter((x) => x.parts.includes(id) && x.c !== id).slice(0, 6)
  return (
    <div className="flex flex-col items-center gap-5">
      <Cell c={id} size={140} />
      <p className="text-center text-[1.6rem] font-extrabold leading-tight">{c.en}</p>
      <p className="max-w-[38ch] text-center">{c.hint}</p>
      <div className="w-full border-t border-line pt-4"><p className="mb-3 font-bold">You’ll find it in</p><ul className="grid grid-cols-3 gap-3">{inside.map((x) => <li key={x.c} className="flex flex-col items-center gap-1 text-center"><Cell c={x.c} size={62} /><span className="text-[.95rem] leading-tight text-soft">{x.en}</span></li>)}</ul></div>
    </div>
  )
}

function WordTeach({ w }: { w: string }) {
  const it = vocabItems.find((i) => i.zh === w)!
  const open = useWord()
  useAuto(w)
  return (
    <div className="flex flex-col items-center gap-5">
      {it.icon ? <span className="grid size-28 place-items-center rounded-[30px] bg-mist text-jade-deep"><Pic pic={it.icon} size={70} /></span> : it.swatch ? <Swatch color={it.swatch} size={96} /> : null}
      <Cells word={w} size={w.length > 3 ? 70 : w.length > 2 ? 82 : 100} zhuyin />
      <div className="flex items-center gap-1"><Reading py={it.py} size={1.2} both /><Speak text={w} slow /></div>
      <p className="text-center text-[1.6rem] font-extrabold leading-tight">{it.en}</p>
      {it.note && <p className="max-w-[40ch] text-center text-soft">{it.note}</p>}
      <div className="flex w-full items-start gap-2 border-t border-line pt-4"><div className="min-w-0 flex-1"><Zh src={it.example!.zh} size={1.65} onWord={open} active={w} /><En className="mt-1 text-soft">{it.example!.en}</En></div><Speak text={plain(it.example!.zh)} label="Listen to the example" /></div>
    </div>
  )
}

function PhraseTeach({ id }: { id: string }) {
  const it = itemById(id)!; const open = useWord()
  useAuto(it.say)
  return (
    <div className="flex flex-col items-center gap-5 pt-4 text-center">
      <Zh src={it.src} size={it.zh.length > 6 ? 2.1 : 2.8} zhuyin onWord={open} />
      <Speak text={it.say} big slow />
      <En className="text-[1.6rem] font-extrabold leading-tight">{it.en}</En>
      {it.note && <p className="max-w-[42ch] rounded-2xl bg-mist px-4 py-3 text-left">{it.note}</p>}
      <p className="text-soft">Tap a word to see what it means.</p>
    </div>
  )
}

function GrammarTeach({ id }: { id: string }) {
  const g = grammar.find((x) => x.id === id)!; const open = useWord()
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-[1.8rem] font-extrabold leading-tight">{g.title}</h2>
      <p className="text-[1.25rem] font-medium leading-snug text-jade-deep">{g.point}</p>
      {g.body.map((b) => <p key={b}>{b}</p>)}
      <ul className="divide-y divide-line border-y border-line">{g.examples.map((e) => <li key={e.zh} className="flex items-center gap-2 py-3"><div className="min-w-0 flex-1"><Zh src={e.zh} size={1.7} onWord={open} /><En className="text-soft">{e.en}</En></div><Speak text={plain(e.zh)} /></li>)}</ul>
    </div>
  )
}

function SentenceTeach({ s }: { s: Sentence }) {
  const open = useWord(), english = useStore((q) => q.settings.english)
  useAuto(plain(s.zh))
  return (
    <div className="flex flex-col gap-5 pt-2">
      <Zh src={s.zh} size={2.1} onWord={open} />
      <Speak text={plain(s.zh)} big slow />
      <En className="text-[1.35rem] font-bold leading-snug">{s.en}</En>
      <ul className="flex flex-wrap gap-2">{tokenize(s.zh).filter((t) => t.kind === 'word').map((t, i) => <li key={i}><button type="button" onClick={() => open(t.key)} className="flex min-h-[48px] items-center gap-2 rounded-xl bg-mist px-3 text-left leading-tight"><span className="zh text-[1.35rem]">{t.text}</span>{english && <span className="text-soft">{s.gloss?.[t.text] ?? shortGloss(lexicon[t.key].en)}</span>}</button></li>)}</ul>
    </div>
  )
}
export { Btn }
