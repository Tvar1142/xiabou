import { Pause, Play, Plus, Volume2, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { blockSentences, itemById, lexicon, readingCoverage, readings, readingSrcs } from '../lib/content'
import { knownIds } from '../lib/stats'
import { sayAll, stop, useVoice } from '../lib/speech'
import { useStore } from '../lib/store'
import { plain, words } from '../lib/tokens'
import type { Reading } from '../lib/types'
import { Dock, useStudyTimer } from '../components/session'
import { Btn, Chip, Segmented, Sheet } from '../components/ui'
import { useWord } from '../components/word'
import { SIGN, Zh } from '../components/zh'

type Help = 'all' | 'new' | 'none'
/** Help fades as the library goes on: every word, then only new words, then none. */
export const defaultHelp = (r: Reading, order: number): Help => (r.level === 8 ? 'none' : order < 5 ? 'all' : 'new')

export function Reader({ r, onExit, onNext }: { r: Reading; onExit: () => void; onNext: () => void }) {
  useStudyTimer()
  const set = useStore((s) => s.settings), cards = useStore((s) => s.cards), add = useStore((s) => s.addCards)
  const voice = useVoice((s) => s.status), open = useWord()
  const start = defaultHelp(r, readings.indexOf(r))
  const [help, setHelp] = useState<Help>(!set.zhuyin ? 'none' : start)
  const [en, setEn] = useState(0)
  const [shown, setShown] = useState<Set<number>>(new Set())
  const [now, setNow] = useState(-1)
  const [list, setList] = useState(false)
  const busy = useRef(false)
  const known = useMemo(() => knownIds({ cards }), [cards])
  const isNew = (k: string) => { const t = k.split('/')[0]; return !known.has('w:' + k) && ![...t].every((c) => known.has('c:' + c)) }
  const lines = useMemo(() => blockSentences(r.blocks), [r])
  const fresh = useMemo(() => [...new Set(lines.flatMap((l) => words(l.zh).map((t) => t.key)))].filter((k) => isNew(k) && lexicon[k]?.pos !== 'name' && itemById('w:' + k)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lines, known])
  const zy = help === 'all' ? true : help === 'none' ? false : isNew
  const pin = help !== 'none' && set.pinyin
  const cover = readingCoverage(readingSrcs(r), known)
  const play = async (from = 0, one = false) => {
    if (busy.current && !one) { busy.current = false; stop(); setNow(-1); return }
    busy.current = true
    await sayAll(lines.slice(from, one ? from + 1 : undefined).map((l) => ({ text: plain(l.zh) })), (i) => setNow(i < 0 ? -1 : from + i))
    busy.current = false
  }
  let n = -1
  const listen = (i: number) => voice !== 'none' && <button type="button" className="icon-btn -my-2.5 align-middle" aria-label="Listen to this line" onClick={() => void play(i, true)}><Volume2 size={19} /></button>
  const english = (i: number, text: string) => (en || shown.has(i)) ? <span className="mt-0.5 block text-[1.02rem] text-soft">{text}</span> : null
  const peek = (i: number) => !en && <button type="button" className="-my-2 ml-1 min-h-[40px] rounded-lg px-1.5 align-middle text-[.92rem] font-bold text-soft underline decoration-line underline-offset-4" aria-expanded={shown.has(i)} onClick={() => { const s = new Set(shown); if (s.has(i)) s.delete(i); else s.add(i); setShown(s) }}>{shown.has(i) ? 'Hide' : 'English'}</button>
  return (
    <div className="mx-auto min-h-dvh max-w-[680px] px-5 pb-36">
      <header className="sticky top-0 z-20 -mx-5 bg-bg px-5 pb-3 safe-t">
        <div className="flex items-center gap-2"><button type="button" className="icon-btn -ml-2" aria-label="Back to the library" onClick={onExit}><X size={26} /></button><p className="min-w-0 flex-1 font-bold text-soft">{r.kind}</p>{fresh.length > 0 && <button type="button" className="link" onClick={() => setList(true)}>{fresh.length} new words</button>}</div>
        <div className="mt-1 flex items-center gap-2"><div className="min-w-0 flex-1">
          <Segmented label="Zhuyin help" value={help} onChange={setHelp} options={[{ v: 'all', label: 'Zhuyin' }, { v: 'new', label: 'New only' }, { v: 'none', label: 'None' }]} /></div>
          <Chip on={!!en} onClick={() => setEn(en ? 0 : 1)}>English</Chip>
        </div>
      </header>
      <main className="pt-3">
        <h1 className="leading-tight"><Zh src={r.zh} size={2.3} zhuyin={false} pinyin={false} /></h1>
        <p className="mb-5 mt-1 text-[1.15rem] font-medium text-soft">{r.en}{known.size > 0 && cover.pct > 0 && <>. You’ve studied {Math.round(cover.pct * 100)}% of its characters.</>}</p>
        {r.note && <p className="mb-4 rounded-2xl bg-mist px-4 py-2.5 text-[1rem]">{r.note}</p>}
        <div className="flex flex-col gap-6">
          {r.blocks.map((b, bi) => {
            if (b.t === 'h') { const i = ++n; return <h2 key={bi} className={`-mb-2 ${now === i ? 'rounded-lg bg-blush' : ''}`}><Zh src={b.zh} size={1.9} zhuyin={zy} pinyin={pin} onWord={open} />{listen(i)}{peek(i)}{english(i, b.en)}</h2> }
            if (b.t === 'p') return <div key={bi} className="flex flex-col gap-2">{b.s.map((s) => { const i = ++n; return <p key={i} className={`rounded-xl transition-colors ${now === i ? 'bg-blush' : ''}`}><Zh src={s.zh} size={1.9} zhuyin={zy} pinyin={pin} onWord={open} />{listen(i)}{peek(i)}{english(i, s.en)}</p> })}</div>
            if (b.t === 'signs') return <ul key={bi} className="grid grid-cols-2 gap-3">{b.s.map((s) => { const i = ++n; return <li key={i} className="flex flex-col gap-1"><div className={`grid min-h-[104px] place-items-center rounded-xl p-2 text-center ${SIGN[s.tone]} ${now === i ? 'outline-[3px] outline-offset-2 outline-terra' : ''}`}><span className="sign"><Zh src={s.zh} size={1.75} zhuyin={zy} pinyin={false} onWord={open} /></span></div><div className="flex items-center">{listen(i)}{peek(i)}</div>{english(i, s.en)}</li> })}</ul>
            if (b.t === 'menu') return <ul key={bi} className="card divide-y divide-line px-4 py-1">{b.s.map((s) => { const i = ++n; return <li key={i} className={`flex items-center gap-1 py-2 ${now === i ? 'bg-blush' : ''}`}><div className="min-w-0 flex-1"><Zh src={s.zh} size={1.7} zhuyin={zy} pinyin={pin} onWord={open} />{listen(i)}{peek(i)}{english(i, s.en)}</div><span className="flex-none text-[1.3rem] font-bold tabular-nums">{s.price} <span className="zh text-base">元</span></span></li> })}</ul>
            return <ol key={bi} className="flex flex-col gap-3">{b.s.map((s) => { const i = ++n; return <li key={i} className={`flex ${s.me ? 'justify-end pl-10' : 'pr-10'}`}><div className={`rounded-[20px] px-4 py-2 ${s.me ? 'rounded-br-md bg-mist' : 'rounded-bl-md bg-paper shadow-[var(--shadow)]'} ${now === i ? 'ring-[3px] ring-terra' : ''}`}><p className="zh text-[.95rem] text-soft">{s.who}</p><Zh src={s.zh} size={1.7} zhuyin={zy} pinyin={pin} onWord={open} />{listen(i)}{peek(i)}{english(i, s.en)}</div></li> })}</ol>
          })}
        </div>
        <p className="mt-8 border-t border-line pt-4 text-soft">Tap any word to see how it’s said and what it means.</p>
      </main>
      <Dock><div className="flex gap-2">{voice !== 'none' && <Btn look="plain" className="flex-none px-5" onClick={() => void play()}>{now >= 0 ? <Pause size={20} /> : <Play size={20} />}{now >= 0 ? 'Stop' : 'Listen'}</Btn>}<Btn data-primary="" className="min-w-0 flex-1" onClick={onNext}>Answer questions</Btn></div></Dock>
      <Sheet open={list} onClose={() => setList(false)} title="New words in this text">
        <h2 className="pr-12 text-[1.5rem] font-extrabold leading-tight">New words in this text</h2><p className="text-soft">Words you haven’t studied yet.</p>
        <ul className="mt-3 divide-y divide-line border-y border-line">{fresh.map((k) => <li key={k} className="flex items-center gap-3 py-2"><Zh src={k} size={1.4} zhuyin /><span className="min-w-0 flex-1 text-soft">{lexicon[k].en}</span></li>)}</ul>
        <Btn className="mt-4 w-full" onClick={() => { add(fresh.map((k) => 'w:' + k)); setList(false) }} disabled={fresh.every((k) => cards['w:' + k])}><Plus size={20} /> {fresh.every((k) => cards['w:' + k]) ? 'Already in your reviews' : 'Add all to my reviews'}</Btn>
      </Sheet>
    </div>
  )
}
