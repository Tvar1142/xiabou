import { ArrowLeft, ArrowRight, Eraser, Layers, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { characters, charItems, itemById, lexicon, phraseItems, symbolBy, vocabItems, zhuyinItems, examplesFor, lookup } from '../lib/content'
import type { Step } from '../lib/exercises'
import { buildPractice, decks, type Mode } from '../lib/practice'
import { shuffle } from '../lib/rng'
import { go } from '../lib/route'
import { canSpeak, hasRecording, say } from '../lib/speech'
import { newCard, preview, type Rating } from '../lib/srs'
import { knownIds, todayPlan, totals } from '../lib/stats'
import { useStore, type SessionResult } from '../lib/store'
import type { Item } from '../lib/types'
import { Dock, MissedList, Session, useStudyTimer } from '../components/session'
import { Strokes } from '../components/strokes'
import { Btn, Chip, Pic, Speak, Swatch } from '../components/ui'
import { En, useWord } from '../components/word'
import { Cell, Cells, Reading, Zh } from '../components/zh'
import { NewBadges } from './Lesson'
import { X } from 'lucide-react'

type From = 'mine' | 'zhuyin' | 'chars' | 'words' | 'phrases'
const SETS: Record<Exclude<From, 'mine'>, { label: string; items: Item[] }> = {
  zhuyin: { label: 'Zhuyin', items: zhuyinItems }, chars: { label: 'Characters', items: charItems }, words: { label: 'Words', items: vocabItems }, phrases: { label: 'Phrases', items: phraseItems },
}
const mineOf = (cards: ReturnType<typeof useStore.getState>['cards']) => [...knownIds({ cards })].map(itemById).filter((x): x is Item => !!x)

interface Game { mode: Mode | 'ear' | 'trace'; en: string; about: string; icon: string; sets: From[] }
const GAMES: { title: string; games: Game[] }[] = [
  { title: 'Sounds', games: [
    { mode: 'ear', en: 'Ear trainer', about: 'Tell close sounds and tones apart', icon: 'ear', sets: ['mine'] },
    { mode: 'listen', en: 'Listening', about: 'Hear it, then find it', icon: 'headphone', sets: ['mine', 'zhuyin', 'chars', 'words', 'phrases'] },
    { mode: 'build', en: 'Build syllables', about: 'Spell what you hear in Zhuyin', icon: 'brick', sets: ['mine'] },
    { mode: 'type', en: 'Zhuyin keyboard', about: 'Type characters the way Taiwan does', icon: 'keyboard', sets: ['mine'] },
  ] },
  { title: 'Characters and words', games: [
    { mode: 'quiz', en: 'Quick quiz', about: 'Ten mixed questions', icon: 'memo', sets: ['mine', 'zhuyin', 'chars', 'words', 'phrases'] },
    { mode: 'match', en: 'Matching pairs', about: 'Characters with meanings and sounds', icon: 'puzzle-piece', sets: ['mine', 'zhuyin', 'chars', 'words', 'phrases'] },
    { mode: 'look', en: 'Look-alikes', about: '買 or 賣? 大, 天 or 太?', icon: 'eyes', sets: ['mine'] },
    { mode: 'timed', en: 'Timed challenge', about: 'As many as you can in 60 seconds', icon: 'stopwatch', sets: ['mine', 'zhuyin', 'chars', 'words'] },
    { mode: 'trace', en: 'Trace characters', about: 'Stroke by stroke, never scored', icon: 'writing-hand', sets: ['mine'] },
  ] },
  { title: 'Out in Taiwan', games: [
    { mode: 'signs', en: 'Street signs', about: 'Find the sign you need', icon: 'motorway', sets: ['mine'] },
    { mode: 'arrange', en: 'Sentence builder', about: 'Put words in order', icon: 'railway-track', sets: ['mine'] },
    { mode: 'cloze', en: 'Fill in the blank', about: 'Find the missing word', icon: 'magnifying-glass-tilted-left', sets: ['mine'] },
  ] },
]

export function Practice() {
  const s = useStore(), t = totals(s, Date.now()), today = todayPlan(s, Date.now()).cards, extra = t.due - today
  const mine = useMemo(() => mineOf(s.cards), [s.cards])
  const [from, setFrom] = useState<From>(mine.length >= 8 ? 'mine' : 'zhuyin')
  const misses = Object.values(s.misses).filter((m) => itemById(m.id)).length
  const nextDue = Object.values(s.cards).filter((c) => c.due > Date.now()).sort((a, b) => a.due - b.due)[0]
  return (
    <div className="mx-auto max-w-[760px] px-4 pb-8 min-[900px]:pt-6">
      <header className="pb-4 safe-t"><h1 className="text-[1.9rem] font-extrabold leading-tight">Practice</h1></header>
      <section className={`rounded-[24px] p-5 ${today ? 'bg-jade text-on-jade' : 'bg-mist'}`}>
        <h2 className="text-[1.5rem] font-extrabold leading-tight">{today ? `${today} ${today === 1 ? 'card' : 'cards'} to review today` : t.due ? 'Today’s reviews are done' : 'Nothing to review right now'}</h2>
        <p className={today ? 'opacity-90' : 'text-soft'}>{today ? `Flashcards you’re just about to forget, in the right order.${extra > 0 ? ` ${extra} more can wait.` : ''}` : t.due ? `${t.due} more ${t.due === 1 ? 'card is' : 'cards are'} waiting if you feel like it. They’ll keep.` : nextDue ? `Your next review is ${when(nextDue.due)}.` : 'Finish a lesson and its cards will show up here when it’s time.'}</p>
        {today > 0 ? <button type="button" data-primary="" className="btn mt-4 bg-paper text-jade-deep" onClick={() => go('cards-today')}><Layers size={20} /> Start review</button> : t.due > 0 && <Btn look="line" className="mt-4" onClick={() => go('cards-due')}><Layers size={20} /> Review more</Btn>}
      </section>
      <button type="button" disabled={!misses} onClick={() => go('drill-mistakes')} className="mt-3 flex min-h-[68px] w-full items-center gap-4 rounded-[20px] bg-blush px-5 py-3 text-left disabled:bg-transparent disabled:outline-2 disabled:-outline-offset-2 disabled:outline-line">
        <RotateCcw size={24} className="flex-none text-terra" /><span className="min-w-0 flex-1"><b className="block leading-tight">Your missed questions</b><span className="text-soft">{misses ? `${misses} ${misses === 1 ? 'item' : 'items'} you’ve slipped on. Clean answers clear them.` : 'None right now. Anything you miss gathers here.'}</span></span>{misses > 0 && <ArrowRight size={22} className="flex-none text-terra" />}
      </button>
      <section className="mt-8"><h2 className="text-[1.3rem] font-extrabold">Exercises</h2><p className="text-soft">Choose what to practice with.</p>
        <div className="no-bar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Practice with">
          {mine.length >= 8 && <Chip on={from === 'mine'} onClick={() => setFrom('mine')}>What I’ve learned</Chip>}
          {(Object.keys(SETS) as (keyof typeof SETS)[]).map((k) => <Chip key={k} on={from === k} onClick={() => setFrom(k)}>{SETS[k].label}</Chip>)}
        </div>
        {GAMES.map((sec) => <div key={sec.title} className="mt-6"><h3 className="text-[1.1rem] font-bold text-soft">{sec.title}</h3>
          <ul className="grid gap-x-8 min-[620px]:grid-cols-2">{sec.games.map((g) => { const fixed = g.sets.length === 1; const set = fixed ? 'mine' : g.sets.includes(from) ? from : 'words'; return (
            <li key={g.mode} className="border-b border-line"><button type="button" onClick={() => go(g.mode === 'ear' || g.mode === 'trace' ? g.mode : `drill-${g.mode}-${set}`)} className="flex min-h-[78px] w-full items-center gap-4 py-2 text-left"><span className="grid size-14 flex-none place-items-center rounded-2xl bg-mist text-jade-deep"><Pic pic={g.icon} size={34} /></span><span className="min-w-0 flex-1"><b className="block text-[1.12rem] leading-tight">{g.en}</b><span className="text-soft">{g.about}{g.mode === 'timed' && s.best.timed > 0 && `. Best: ${s.best.timed}`}</span></span></button></li>) })}</ul></div>)}
      </section>
      <section className="mt-8"><h2 className="text-[1.3rem] font-extrabold">Flashcard decks</h2><p className="text-soft">Study any set, in any order. Cards you rate join your reviews.</p>
        <ul className="mt-3 grid grid-cols-2 gap-3 min-[620px]:grid-cols-3">{decks.map((d) => { const n = d.items.filter((i) => s.cards[i.id]?.reps).length; return <li key={d.id}><button type="button" onClick={() => go('cards-' + d.id)} className="card flex h-full w-full flex-col items-start gap-1 p-4 text-left"><span className="text-jade-deep"><Pic pic={d.icon} size={34} /></span><b className="leading-tight">{d.en}</b><span className="mt-auto text-[.95rem] text-soft tabular-nums">{n} of {d.items.length} studied</span></button></li> })}</ul>
      </section>
    </div>
  )
}
const when = (t: number) => { const m = Math.round((t - Date.now()) / 60000); if (m < 60) return `in ${Math.max(1, m)} min`; const a = new Date(), b = new Date(t); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); const d = Math.round((+b - +a) / 86400000); return d === 0 ? 'later today' : d === 1 ? 'tomorrow' : `in ${d} days` }

export function Drill({ mode, from }: { mode: Mode; from: string }) {
  const s = useStore.getState()
  const finish = useStore((x) => x.finishPractice), record = useStore((x) => x.recordTimed), clear = useStore((x) => x.clearNewBadges)
  const [round, setRound] = useState(0)
  const [end, setEnd] = useState<{ r: SessionResult; xp: number; best: boolean } | null>(null)
  const steps = useMemo<Step[]>(() => {
    const mine = mineOf(s.cards)
    const pool = mode === 'mistakes' ? Object.values(s.misses).sort((a, b) => b.n - a.n).map((m) => itemById(m.id)).filter((x): x is Item => !!x).slice(0, 15)
      : from !== 'mine' && from in SETS ? SETS[from as keyof typeof SETS].items : mine.length >= 5 ? mine : charItems.slice(0, 20)
    return buildPractice(mode, pool, Math.random, mode === 'timed' ? 80 : mode === 'mistakes' ? Math.min(12, Math.max(4, pool.length)) : 10).map((q) => ({ kind: 'ask', q }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, from, round])
  const exit = () => { clear(); go('practice') }
  if (!steps.length) return <main className="mx-auto max-w-[480px] px-5 py-24 text-center"><h1 className="text-2xl font-extrabold">Nothing here to practice</h1><p className="mt-2 text-soft">You have no missed questions right now.</p><Btn className="mt-6" onClick={exit}>Back to practice</Btn></main>
  if (!end) return <Session key={round} steps={steps} title="Practice" timed={mode === 'timed' ? 60 : undefined} noRetry={mode === 'timed'} onExit={exit} onDone={(r) => { const xp = Math.round(r.credit) * 2; const right = Math.round(r.credit); finish(r, xp); setEnd({ r, xp, best: mode === 'timed' && record(right) }) }} />
  const pct = end.r.total ? Math.round((end.r.credit / end.r.total) * 100) : 0
  return (
    <div className="mx-auto max-w-[560px] px-5 pb-44 pt-20">
      <h1 className="text-[2rem] font-extrabold leading-tight">{mode === 'timed' ? `${Math.round(end.r.credit)} right in 60 seconds` : `${pct}% right on the first try`}</h1>
      <p className="mt-2 text-[1.1rem]">{end.best ? 'That’s your best score so far. ' : mode === 'timed' ? `Your best is ${useStore.getState().best.timed}. ` : ''}You earned {end.xp} XP.</p>
      <div className="mt-5"><NewBadges /></div>
      <div className="mt-6"><MissedList wrong={end.r.wrong ?? []} /></div>
      <Dock><div className="flex flex-col gap-2"><Btn data-primary="" onClick={() => { clear(); setEnd(null); setRound(round + 1) }}>Go again</Btn><Btn look="line" onClick={exit}>Back to practice</Btn></div></Dock>
    </div>
  )
}

/** Anki-style flashcards with four ratings. */
export function Cards({ deck }: { deck: string }) {
  useStudyTimer()
  const rate = useStore((s) => s.rate), clear = useStore((s) => s.clearNewBadges), remove = useStore((s) => s.removeCard)
  const auto = useStore((s) => s.settings.autoplay), pinyin = useStore((s) => s.settings.pinyin)
  const d = decks.find((x) => x.id === deck)
  const [queue, setQueue] = useState<string[]>(() => {
    const c = useStore.getState().cards, now = Date.now()
    if (deck === 'due' || deck === 'today') return Object.values(c).filter((x) => x.due <= now && itemById(x.id)).sort((a, b) => a.due - b.due).slice(0, deck === 'today' ? Math.max(1, todayPlan(useStore.getState(), now).cards) : 60).map((x) => x.id)
    // Unseen cards first, then whichever is due soonest.
    return shuffle(d?.items ?? [], Math.random).sort((a, b) => (c[a.id]?.due ?? 0) - (c[b.id]?.due ?? 0)).slice(0, 20).map((i) => i.id)
  })
  const [flip, setFlip] = useState(false), [done, setDone] = useState(0)
  const [total] = useState(queue.length)
  const id = queue[0], it = id ? itemById(id) : undefined
  const card = useStore((s) => (id ? s.cards[id] : undefined))
  const now = Date.now()
  const exit = () => { clear(); go(deck === 'today' ? 'home' : 'practice') }
  const answer = (r: Rating) => {
    if (!it || !flip) return
    rate(id, r); setFlip(false)
    const c = useStore.getState().cards[id]
    // Learning cards come back later in this sitting, as in Anki.
    const again = c.state !== 'review' && r < 3
    setQueue((q) => { const rest = q.slice(1); if (again) rest.splice(Math.min(rest.length, r === 1 ? 3 : 6), 0, id); return rest })
    if (!again) setDone((x) => x + 1)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { if (!flip) { e.preventDefault(); show() } } else if (flip && /^[1-4]$/.test(e.key)) answer(Number(e.key) as Rating) }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  })
  const show = () => { setFlip(true); if (auto && it && canSpeak() && (it.solo || !'zk'.includes(it.kind) || (it.kind === 'z' && hasRecording(it.say)))) void say(it.say) }
  if (!it) return (
    <main className="mx-auto max-w-[520px] px-5 pb-40 pt-24">
      <h1 className="text-[2rem] font-extrabold leading-tight">{total ? 'Review finished' : 'Nothing is due'}</h1>
      <p className="mt-2 text-[1.1rem]">{total ? `You went through ${done} ${done === 1 ? 'card' : 'cards'}. Each will come back just before you’d forget it.` : 'Come back later, or study any deck in the meantime.'}</p>
      <div className="mt-5"><NewBadges /></div>
      <Dock><Btn data-primary="" className="w-full" onClick={exit}>{deck === 'today' ? 'Back home' : 'Back to practice'}</Btn></Dock>
    </main>
  )
  const p = preview(card ?? newCard(id, now), now)
  const ex = it.example ?? (it.kind === 'c' ? examplesFor(it.zh, 1)[0] : undefined)
  return (
    <div className="mx-auto flex min-h-dvh max-w-[620px] flex-col px-4 pb-40">
      <header className="flex items-center gap-3 py-2 safe-t"><button type="button" className="icon-btn -ml-2" aria-label="Leave review" onClick={exit}><X size={26} /></button><div className="h-2.5 flex-1 overflow-hidden rounded-full bg-mist"><div className="h-full rounded-full bg-jade transition-[width]" style={{ width: `${(done / Math.max(1, done + queue.length)) * 100}%` }} /></div><span className="min-w-8 text-right text-soft tabular-nums">{queue.length}</span></header>
      <button type="button" onClick={() => !flip && show()} aria-label={flip ? undefined : 'Show answer'} disabled={flip} className="card mt-2 flex flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
        <CardFace it={it} flip={flip} />
        {!flip && <span className="mt-4 text-soft">{it.kind === 'k' ? 'What does this building block mean?' : it.kind === 'z' ? 'Say the sound, then tap.' : 'Think of the sound and meaning, then tap.'}</span>}
        {flip && <span className="a-rise flex w-full flex-col items-center gap-3">
          {it.kind === 'k' ? <><span className="text-[1.7rem] font-extrabold leading-tight">{it.en}</span><span>{it.note}</span><span className="flex flex-wrap justify-center gap-2">{characters.filter((c) => c.parts.includes(it.zh) && c.c !== it.zh).slice(0, 4).map((c) => <Cell key={c.c} c={c.c} size={56} />)}</span></> : it.kind === 'z' ? <><span className="text-[1.6rem] font-extrabold leading-tight">{symbolBy.get(it.zh)!.like}</span><span>{it.en}</span>{pinyin && <span className="text-soft">Pinyin {symbolBy.get(it.zh)!.py}</span>}<Zh src={symbolBy.get(it.zh)!.ex} size={1.8} zhuyin /></> : <><Reading py={it.py} size={1.2} both /><span className="text-[1.7rem] font-extrabold leading-tight">{it.en}</span></>}
          {it.icon && it.kind === 'w' && <span className="text-jade-deep"><Pic pic={it.icon} size={52} /></span>}{it.swatch && <Swatch color={it.swatch} size={48} />}
          {ex && <span className="mt-1 w-full border-t border-line pt-3"><Zh src={ex.zh} size={1.5} /><En className="text-soft">{ex.en}</En></span>}
        </span>}
      </button>
      {flip && <div className="flex justify-between pt-1">{it.kind === 'k' ? <span /> : <Speak text={it.kind === 'z' && !it.solo && !hasRecording(it.say) ? symbolBy.get(it.zh)!.ex : it.say} slow />}{card && <button type="button" className="icon-btn" aria-label="Remove this card from my reviews" onClick={() => { remove(id); setQueue((q) => q.slice(1)); setFlip(false) }}><Trash2 size={20} /></button>}</div>}
      <Dock>{!flip ? <Btn data-primary="" className="w-full" onClick={show}>Show answer</Btn> : <div className="grid grid-cols-4 gap-2" role="group" aria-label="How well did you know it?">{([[1, 'Again', 'bg-blush text-terra'], [2, 'Hard', 'bg-mist text-jade-deep'], [3, 'Good', 'bg-jade text-on-jade'], [4, 'Easy', 'bg-mist text-jade-deep']] as const).map(([r, l, c]) => <button key={r} type="button" onClick={() => answer(r)} className={`flex min-h-[64px] flex-col items-center justify-center rounded-[16px] font-bold leading-tight ${c}`}>{l}<span className="text-[.88rem] font-medium opacity-85">{p[r]}</span></button>)}</div>}</Dock>
    </div>
  )
}
function CardFace({ it, flip }: { it: Item; flip: boolean }) {
  if (it.kind === 'z' || it.kind === 'k') return <Cell c={it.zh} size={150} />
  if (it.kind === 'p') return <Zh src={it.src} size={it.zh.length > 6 ? 2.1 : 2.8} zhuyin={flip} pinyin={false} />
  if (it.kind === 'c') return <Cell c={it.zh} py={it.py} size={170} zhuyin={flip} />
  return <Cells word={it.zh} size={it.zh.length > 3 ? 66 : it.zh.length > 2 ? 82 : 108} zhuyin={flip} />
}

export function TraceScreen() {
  useStudyTimer()
  const cards = useStore((s) => s.cards), open = useWord()
  const mine = characters.filter((c) => cards['c:' + c.c]?.reps)
  const list = mine.length ? mine : characters.slice(0, 20)
  const [i, setI] = useState(0), [msg, setMsg] = useState('')
  const c = list[i % list.length]
  return (
    <div className="mx-auto max-w-[620px] px-4 pb-36">
      <header className="flex items-center gap-2 py-2 safe-t"><button type="button" className="icon-btn -ml-2" aria-label="Back to practice" onClick={() => go('practice')}><ArrowLeft size={26} /></button><h1 className="text-[1.4rem] font-extrabold">Trace characters</h1></header>
      <main className="flex flex-col items-center gap-5 pt-3">
        <div className="flex items-center gap-4"><button type="button" onClick={() => open(c.c)} aria-label={`Details for ${c.c}`}><Cell c={c.c} py={lookup(c.c)!.py} size={76} zhuyin /></button><p className="text-[1.3rem] font-extrabold leading-tight">{c.en}</p><Speak text={c.say ?? c.c} /></div>
        <Strokes key={c.c} c={c.c} mode="trace" size={290} onTraced={(n) => setMsg(n === 0 ? 'Every stroke right.' : `Done, with ${n} ${n === 1 ? 'slip' : 'slips'}.`)} />
        <p aria-live="polite" className="min-h-6 font-bold text-jade-deep">{msg || <span className="font-medium text-soft"><Eraser size={0} />Draw each stroke in order. Hints appear after two misses.</span>}</p>
      </main>
      <Dock><Btn data-primary="" className="w-full" onClick={() => { setMsg(''); setI(i + 1) }}>Next character <ArrowRight size={20} /></Btn></Dock>
    </div>
  )
}
export { lexicon }
