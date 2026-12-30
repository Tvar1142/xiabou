import { ArrowLeft, Pause, Pencil, PenLine, Play, Plus, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { chatNotes, loadBig, prepare, type Big } from '../lib/bigdict'
import { findCodes, keptNotes, openNote } from '../lib/note'
import { cardId, charBy, itemById, lexicon, shortGloss } from '../lib/content'
import { go } from '../lib/route'
import { canSay, sayAll, stop, useVoice } from '../lib/speech'
import { knownIds } from '../lib/stats'
import { useStore } from '../lib/store'
import { Dock, useStudyTimer } from '../components/session'
import { Btn, Segmented, Sheet } from '../components/ui'
import { useWord } from '../components/word'
import { Reading, Zh } from '../components/zh'

const KEY = 'xiaobu.text.v1', MOST = 3000
const EXAMPLE = '明天下午三點在捷運站出口見，好嗎？\n記得帶悠遊卡和雨傘，氣象預報說會下雨。\n我們先去夜市吃牛肉麵，再去喝杯咖啡吧！'
const read = () => { try { return localStorage.getItem(KEY) ?? '' } catch { return '' } }

/** Paste anything written in Traditional Chinese and read it with help. The text never leaves the device. */
export function MyText() {
  useStudyTimer()
  const [text, setText] = useState(read), [mode, setMode] = useState<'edit' | 'read'>('edit')
  const [big, setBig] = useState<Big | null>(null), [failed, setFailed] = useState(false)
  useEffect(() => { try { localStorage.setItem(KEY, text) } catch { /* only a convenience */ } }, [text])
  const [notes] = useState(keptNotes), [broken, setBroken] = useState(false)
  /** A pasted note opens as a note. */
  const tryNote = async (v: string) => {
    const codes = findCodes(v); setBroken(false); if (!codes.length) return
    for (const c of codes) if (await openNote(c)) { setText(''); go('note/' + c); return }
    setBroken(true)
  }
  const load = () => { setFailed(false); loadBig().then(setBig, () => setFailed(true)) }
  useEffect(load, [])
  const han = (text.match(/[\u3400-\u9fff]/g) ?? []).length
  if (mode === 'read' && big) return <ReadText text={text} big={big} title="Your text" onBack={() => go('read')} onEdit={() => { stop(); setMode('edit') }} />
  return (
    <main className="mx-auto max-w-[680px] px-4 pb-40">
      <header className="flex items-center gap-2 pb-2 safe-t"><button type="button" className="icon-btn -ml-2" aria-label="Back to the library" onClick={() => go('read')}><ArrowLeft size={26} /></button><h1 className="text-[1.6rem] font-extrabold leading-tight">Read your own text</h1></header>
      <p>Paste a message, a post, a menu or a news story. Every word gets its Zhuyin and a meaning you can tap. It works offline, and your text stays on this device.</p>
      <label htmlFor="own-text" className="mb-1.5 mt-5 block font-bold">Text in Traditional Chinese</label>
      <textarea id="own-text" lang="zh-Hant-TW" value={text} maxLength={MOST} onChange={(e) => { setText(e.target.value); void tryNote(e.target.value) }} rows={9} placeholder="在這裡貼上文字" className="zh w-full rounded-[18px] border-2 border-line bg-paper p-4 text-[1.35rem] leading-relaxed outline-none focus:border-jade" />
      <div className="mt-1 flex items-center justify-between gap-3"><span className="text-soft tabular-nums">{text.length >= MOST ? `${MOST} characters is the most it can take at once.` : han ? `${han} Chinese ${han === 1 ? 'character' : 'characters'}` : ''}</span>
        {text ? <button type="button" className="link" onClick={() => setText('')}>Clear</button> : <button type="button" className="link" onClick={() => setText(EXAMPLE)}>Try an example</button>}</div>
      <button type="button" onClick={() => go('write')} className="mt-6 flex min-h-[72px] w-full items-center gap-4 rounded-[20px] bg-mist px-5 py-3 text-left"><PenLine size={26} className="flex-none text-jade-deep" /><span><b className="block leading-tight">Write a note for someone learning</b><span className="text-soft">They get it with Zhuyin. A note you’ve been sent can be pasted above.</span></span></button>
      {broken && <p className="mt-3 rounded-2xl bg-blush px-4 py-3" role="status">This looks like a note, but part of its code is missing. Ask for it to be sent again.</p>}
      {notes.length > 0 && <section className="mt-6"><h2 className="mb-1 font-bold">Notes you’ve been sent</h2><ul className="divide-y divide-line border-y border-line">{notes.map((x) => <li key={x.code}><button type="button" onClick={() => go('note/' + x.code)} className="flex min-h-[60px] w-full items-center gap-3 py-2 text-left"><span className="min-w-0 flex-1"><b className="block leading-tight">{x.from || 'Someone'}</b><span className="zh block truncate text-soft">{x.start}</span></span><span className="flex-none text-[.95rem] text-soft">{new Date(x.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span></button></li>)}</ul></section>}
      {failed && <div className="mt-4 rounded-2xl bg-blush px-4 py-3" role="status"><p className="font-bold">The big dictionary didn’t load</p><p>Check your connection, then try again. After that it works offline.</p><Btn look="line" className="mt-2" onClick={load}>Try again</Btn></div>}
      <Dock><Btn data-primary="" className="w-full" disabled={!han || !big} onClick={() => setMode('read')}>{big || failed ? 'Read it with Zhuyin' : 'Loading the dictionary…'}</Btn></Dock>
    </main>
  )
}

type Help = 'all' | 'new' | 'none'
const NONE = {}
export function ReadText({ text, big, fixes = NONE, title, onBack, onEdit }: { text: string; big: Big; fixes?: Record<number, string>; title: string; onBack: () => void; onEdit?: () => void }) {
  const { paras, words, unknown } = useMemo(() => prepare(text, big, fixes), [text, big, fixes]), slang = chatNotes(text)
  const cards = useStore((s) => s.cards), add = useStore((s) => s.addCards), voice = useVoice((s) => s.device), open = useWord()
  const [help, setHelp] = useState<Help>('all'), [list, setList] = useState(false), [now, setNow] = useState(-1)
  const busy = useRef(false)
  useEffect(() => () => stop(), [])
  const known = useMemo(() => knownIds({ cards }), [cards])
  const isNew = (k: string) => !known.has('w:' + k) && ![...k.split('/')[0]].every((c) => known.has('c:' + c))
  const fresh = useMemo(() => words.filter((w) => isNew(w) && lexicon[w].pos !== 'part').sort((a, b) => (big[b]?.[2] ?? 11) - (big[a]?.[2] ?? 11)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [words, known])
  const zy = help === 'all' ? true : help === 'none' ? false : isNew
  const flat = paras.flat()
  const play = async (from = 0, one = false) => {
    if (busy.current && !one) { busy.current = false; stop(); setNow(-1); return }
    busy.current = true
    await sayAll(flat.slice(from, one ? from + 1 : undefined).map((s) => ({ text: s.text })), (i) => setNow(i < 0 ? -1 : from + i))
    busy.current = false
  }
  let n = -1
  return (
    <div className="mx-auto min-h-dvh max-w-[680px] px-5 pb-36">
      <header className="sticky top-0 z-20 -mx-5 bg-bg px-5 pb-3 safe-t">
        <div className="flex items-center gap-2"><button type="button" className="icon-btn -ml-2" aria-label="Back" onClick={onBack}><ArrowLeft size={26} /></button><p className={`min-w-0 flex-1 truncate font-bold ${onEdit ? 'text-soft' : 'text-[1.2rem]'}`}>{title}</p>{onEdit && <button type="button" className="link inline-flex items-center gap-1.5" onClick={onEdit}><Pencil size={17} /> Change</button>}</div>
        <div className="mt-1"><Segmented label="Zhuyin help" value={help} onChange={setHelp} options={[{ v: 'all', label: 'Zhuyin' }, { v: 'new', label: 'New only' }, { v: 'none', label: 'None' }]} /></div>
      </header>
      <main className="flex flex-col gap-5 pt-3">
        {paras.map((p, pi) => <div key={pi} className="flex flex-col gap-1.5">{p.map((s) => { const i = ++n; return <p key={i} className={`rounded-xl transition-colors ${now === i ? 'bg-blush' : ''}`}><Zh src={s.text} tokens={s.tokens} size={1.9} zhuyin={zy} pinyin={help === 'none' ? false : undefined} onWord={open} />{canSay(s.text) && <button type="button" className="icon-btn -my-2.5 align-middle" aria-label="Listen to this sentence" onClick={() => void play(i, true)}><Volume2 size={19} /></button>}</p> })}</div>)}
        {slang.length > 0 && <div className="rounded-2xl bg-mist px-4 py-3"><p className="font-bold">Chat shorthand here</p><ul>{slang.map((x) => <li key={x.k}><span className="zh mr-1.5 text-[1.15rem]">{x.k}</span>{x.en}</li>)}</ul></div>}
        {unknown.length > 0 && <p className="rounded-2xl bg-blush px-4 py-3">Not in the dictionary: <span className="zh text-[1.2rem]">{unknown.slice(0, 20).join(' ')}</span>. If there are many, the text may be in Simplified characters.</p>}
        <p className="border-t border-line pt-4 text-[.98rem] text-soft">Zhuyin is added word by word, so a character with several readings can come out wrong now and then. Tap a word to see its other readings. Meanings come from CC-CEDICT (CC BY-SA 4.0), readings from McBopomofo.</p>
      </main>
      <Dock><div className="flex gap-2">{voice !== 'none' && <Btn look="plain" className="flex-none px-5" onClick={() => void play()}>{now >= 0 ? <Pause size={20} /> : <Play size={20} />}{now >= 0 ? 'Stop' : 'Listen'}</Btn>}<Btn data-primary="" className="min-w-0 flex-1" disabled={!fresh.length} onClick={() => setList(true)}>{fresh.length ? `${fresh.length} new ${fresh.length === 1 ? 'word' : 'words'}` : 'You know every word here'}</Btn></div></Dock>
      <Sheet open={list} onClose={() => setList(false)} title="New words in your text" wide>
        <h2 className="pr-12 text-[1.5rem] font-extrabold leading-tight">New words in your text</h2><p className="text-soft">The most common ones first. Add the ones worth keeping.</p>
        <ul className="mt-3 divide-y divide-line border-y border-line">{fresh.map((k) => { const has = !!cards[cardId(k)]; return <li key={k} className="flex items-center gap-3 py-2"><Zh src={k} size={1.6} zhuyin={false} pinyin={false} /><span className="min-w-0 flex-1 leading-snug"><Reading py={lexicon[k].py} size={1} /><span className="block text-soft">{shortGloss(charBy.get(k)?.en ?? lexicon[k].en)}</span></span>
          <button type="button" disabled={has || !itemById(cardId(k))} aria-label={has ? `${k} is in your reviews` : `Add ${k} to my reviews`} onClick={() => add([cardId(k)])} className={`flex min-h-[44px] flex-none items-center gap-1 rounded-xl px-3 font-bold ${has ? 'text-soft' : 'bg-mist text-jade-deep'}`}>{has ? 'Added' : <><Plus size={18} /> Add</>}</button></li> })}</ul>
      </Sheet>
    </div>
  )
}
