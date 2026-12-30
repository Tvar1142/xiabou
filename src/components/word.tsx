import { Check, Plus } from 'lucide-react'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { cardId, charBy, componentBy, examplesFor, itemById, lexicon, symbolBy } from '../lib/content'
import { otherReadings } from '../lib/bigdict'
import { pinyinWord, zhuyinWord } from '../lib/phonetics'
import { knownIds } from '../lib/stats'
import { useStore } from '../lib/store'
import { say as sayAloud, useVoice } from '../lib/speech'
import { Strokes } from './strokes'
import { Btn, Pic, Sheet, Speak } from './ui'
import { Cells, Reading, Zh } from './zh'

const Ctx = createContext<(key: string) => void>(() => {})
/** Open the word card for any word in the app. */
export const useWord = () => useContext(Ctx)

export function WordProvider({ children }: { children: ReactNode }) {
  const [key, setKey] = useState<string | null>(null)
  return (
    <Ctx.Provider value={setKey}>
      {children}
      <Sheet open={!!key} onClose={() => setKey(null)} title="Word details">{key && <WordCard key={key} w={key} />}</Sheet>
    </Ctx.Provider>
  )
}

/** A translation that respects the Show English setting: when it is off, it waits for a tap. */
export function En({ children, className = '' }: { children: string; className?: string }) {
  const on = useStore((s) => s.settings.english), [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [children])
  if (on || open) return <span className={`block ${className}`}>{children}</span>
  return <button type="button" className="link !min-h-[40px] text-[1rem]" onClick={() => setOpen(true)}>Show English</button>
}

const POS: Record<string, string> = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb', t: 'time word', m: 'measure word', num: 'number', pron: 'pronoun', conj: 'linking word', prep: 'preposition', part: 'particle', ph: 'phrase', name: 'name', x: 'from the big dictionary' }

export function WordCard({ w }: { w: string }) {
  const open = useWord()
  const e = lexicon[w]
  const text = w.split('/')[0]
  const chars = [...text]
  const [draw, setDraw] = useState<string | null>(null)
  const cards = useStore((s) => s.cards), add = useStore((s) => s.addCards), remove = useStore((s) => s.removeCard)
  const c = chars.length === 1 ? charBy.get(text) : undefined
  const id = w.includes('/') ? 'w:' + w : cardId(w)
  const has = !!cards[id]
  const say = c?.say ?? text
  if (!e) return null
  const ex = examplesFor(w, 3), also = chars.length === 1 ? otherReadings(text, e.py) : [], note = also.length && e.note?.startsWith('Also read') ? '' : e.note
  return (
    <div className="flex flex-col gap-5 pt-1">
      <div className="flex flex-col items-center gap-3 pt-6 text-center">
        <Cells word={w} size={chars.length > 4 ? 54 : chars.length > 2 ? 68 : 92} zhuyin />
        <div className="flex items-center gap-1"><span className="text-lg font-medium text-soft">{pinyinWord(e.py)}</span><Speak text={say} slow /></div>
        <p className="text-[1.45rem] font-bold leading-tight">{c?.en ?? e.en}</p>
        <p className="-mt-2 text-soft">{POS[e.pos]}{say !== text && <>, heard here in <span className="zh">{say}</span></>}</p>
      </div>
      {(note || e.alt) && <div className="rounded-2xl bg-mist px-4 py-3">{note && <p>{note}</p>}{e.alt && <p>Textbooks often print <span className="zh whitespace-nowrap">{zhuyinWord(e.alt)}</span>, with one syllable read lightly.</p>}</div>}
      {also.length > 0 && <div><h3 className="font-bold">Also read</h3><ul>{also.map((r) => <li key={r.py}><span className="zh mr-2 text-[1.15rem]">{zhuyinWord(r.py)}</span><span className="text-soft">{r.en}</span></li>)}</ul></div>}
      {c && <Parts c={text} />}
      {ex.length > 0 && <section><h3 className="mb-1 font-bold">In a sentence</h3><ul className="divide-y divide-line">{ex.map((s) => <li key={s.zh} className="flex items-start gap-2 py-2"><div className="min-w-0 flex-1"><Zh src={s.zh} size={1.4} /><En className="text-soft">{s.en}</En></div><Speak text={s.zh.replace(/\s|\/[a-z]+/g, '')} /></li>)}</ul></section>}
      <section>
        <h3 className="mb-2 font-bold">Stroke order</h3>
        <div className="flex flex-wrap gap-2">{[...new Set(chars)].map((x) => <button key={x} type="button" aria-pressed={draw === x} onClick={() => setDraw(draw === x ? null : x)} className={`zh min-h-[48px] min-w-[48px] rounded-[6px] border-2 text-[1.6rem] ${draw === x ? 'border-jade bg-mist' : 'border-rule'}`}>{x}</button>)}</div>
        {draw && <div className="mt-3"><Strokes c={draw} mode="watch" size={190} /></div>}
      </section>
      {chars.length > 1 && chars.some((x) => charBy.has(x)) && <section><h3 className="mb-2 font-bold">Characters inside</h3><div className="flex flex-wrap gap-2">{[...new Set(chars)].filter((x) => charBy.has(x)).map((x) => <button key={x} type="button" onClick={() => open(x)} className="flex min-h-[44px] items-center gap-2 rounded-xl bg-mist px-3"><span className="zh text-xl">{x}</span><span>{charBy.get(x)!.en}</span></button>)}</div></section>}
      {itemById(id) && <Btn look={has ? 'line' : 'plain'} onClick={() => (has ? remove(id) : add([id]))}>{has ? <><Check size={20} /> In your reviews. Tap to remove</> : <><Plus size={20} /> Add to my reviews</>}</Btn>}
    </div>
  )
}

export function Parts({ c }: { c: string }) {
  const e = charBy.get(c)
  if (!e) return null
  return (
    <section className="flex flex-col gap-3">
      <div><h3 className="font-bold">Memory aid</h3><p>{e.m}</p></div>
      {e.parts.length > 0 && <ul className="flex flex-wrap gap-2">{e.parts.map((p) => <li key={p} className="flex items-center gap-2 rounded-xl border border-line px-3 py-1.5"><span className="zh text-2xl text-jade-deep">{p}</span><span className="text-soft">{componentBy.get(p)!.en}</span></li>)}</ul>}
    </section>
  )
}

/** Example word for a symbol: picture, word with Zhuyin, meaning. */
export function ExampleWord({ s }: { s: string }) {
  const sym = symbolBy.get(s)!, e = lexicon[sym.ex]
  return (
    <div className="flex items-center gap-4">
      <span className="grid size-[76px] flex-none place-items-center rounded-[20px] bg-mist text-jade-deep"><Pic pic={sym.icon} size={46} /></span>
      <div className="min-w-0 flex-1"><Zh src={sym.ex} size={1.9} zhuyin /><p className="text-soft">{e.en}</p></div>
      <Speak text={sym.ex} label={`Listen to ${sym.ex}`} />
    </div>
  )
}
export function VoiceNotice() {
  const { status, name } = useVoice()
  if (status === 'taiwan' || status === 'checking') return null
  return (
    <div className="rounded-2xl bg-blush px-4 py-3" role="status">
      {status === 'none' && <><p className="font-bold">No Mandarin voice on this device</p><p>Listening exercises turn into reading ones, so you can still finish every lesson. To add a voice on an iPhone: Settings, Accessibility, Spoken Content (or Read & Speak), Voices, Chinese (Taiwan). On Android or Windows, add Chinese (Taiwan) in the text-to-speech settings.</p></>}
      {status === 'other' && <><p className="font-bold">Using a voice that isn’t Taiwanese</p><p>{name} will read aloud. A few words will sound different from the Zhuyin shown, such as 垃圾 and 星期. Add a Chinese (Taiwan) voice in your device’s speech settings for the right accent.</p></>}
      {status === 'unknown' && <><p className="font-bold">Can’t tell which voice will play</p><p>Your browser doesn’t list its voices. If you hear nothing, choose “Can’t listen now” in an exercise and it will switch to reading.</p></>}
    </div>
  )
}
/** One place to sort out missing sound. It reports what the phone did, so the fix is never a guess. */
export function SoundHelp() {
  const { status, name, last } = useVoice()
  const [open, setOpen] = useState(false)
  const said = last === 'failed' ? 'The phone refused to play the last word.' : last === 'played' ? 'The phone says it played the last word.' : 'Nothing has been played yet.'
  return (
    <>
      <button type="button" className="link" onClick={() => setOpen(true)}>Can’t hear it?</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Fix the sound">
        <h2 className="pr-12 text-[1.5rem] font-extrabold leading-tight">Can’t hear anything?</h2>
        <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5">
          <li>Turn off silent mode (the switch or Action button on the side of an iPhone).</li>
          <li>Turn the volume up <b>while a word is playing</b>.</li>
          <li>Disconnect Bluetooth headphones or speakers you aren’t using.</li>
          <li>Open this page in Safari or Chrome instead of inside another app.</li>
        </ol>
        <Btn className="mt-4 w-full" disabled={status === 'none'} onClick={() => void sayAloud('你好，很高興認識你。')}>Play a test sentence</Btn>
        <div className="mt-4 rounded-2xl bg-mist px-4 py-3" aria-live="polite"><p className="font-bold">Sound check</p><p className="first-letter:uppercase">{status === 'none' ? 'no Mandarin voice found' : status === 'unknown' || status === 'checking' ? 'the phone doesn’t say' : name}{status === 'taiwan' ? ' (Taiwan)' : ''}</p><p>{said}</p></div>
        <p className="mt-3 text-soft">You can still study without sound. Choose “Can’t listen now” in a listening question and it becomes a reading one.</p>
      </Sheet>
    </>
  )
}
export { Reading, knownIds }
