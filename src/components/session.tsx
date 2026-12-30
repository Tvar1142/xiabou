import { ArrowRight, Check, CircleCheck, CircleX, Delete, Ear, EarOff, Eye, FileText, RotateCcw, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { lexicon, shortGloss, symbolBy, tones } from '../lib/content'
import { checkArrange, gradeBuild, sylText, type ArrangeQ, type BuildQ, type Face, type MatchQ, type McQ, type Question, type Step } from '../lib/exercises'
import { zhuyinWord, type Tone } from '../lib/phonetics'
import { sfx } from '../lib/sfx'
import { canSay, say, stop, useVoice } from '../lib/speech'
import { useStore, type SessionResult } from '../lib/store'
import { plain } from '../lib/tokens'
import { Strokes } from './strokes'
import { TeachCard, ToneCurve } from './teach'
import { Btn, Chip, Pic, Sheet, Speak, Swatch } from './ui'
import { SoundHelp, useWord } from './word'
import { Cell, Reading, SIGN, Zh } from './zh'

/** Counts study time while the screen is visible and the learner is active. */
export function useStudyTimer() {
  const add = useStore((s) => s.addTime)
  useEffect(() => {
    let touched = Date.now(), sec = 0
    const poke = () => { touched = Date.now() }
    const tick = setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - touched < 75_000) { sec++; if (sec >= 15) { add(sec); sec = 0 } } }, 1000)
    window.addEventListener('pointerdown', poke); window.addEventListener('keydown', poke); window.addEventListener('scroll', poke, { passive: true })
    return () => { clearInterval(tick); if (sec) add(sec); window.removeEventListener('pointerdown', poke); window.removeEventListener('keydown', poke); window.removeEventListener('scroll', poke) }
  }, [add])
}

export function FaceView({ f, size = 'opt' }: { f: Face; size?: 'opt' | 'prompt' | 'row' }) {
  const big = size === 'prompt', row = size === 'row'
  switch (f.t) {
    case 'zh': { const n = plain(f.src).length; return <Zh src={f.src} size={row ? 1.5 : big ? (n <= 1 ? 6 : n <= 4 ? (f.help ? 2.5 : 3.4) : n <= 9 ? 2.1 : 1.8) : n <= 2 ? 2.2 : n <= 5 ? 1.75 : 1.5} zhuyin={!!f.help} pinyin={!!f.help && undefined} /> }
    case 'en': return <span className={big ? 'text-[1.65rem] font-extrabold leading-tight' : row ? '' : 'text-[1.15rem] font-medium leading-snug'}>{f.text}</span>
    case 'zy': return <Reading py={f.py} size={big ? 2.2 : row ? 1.2 : 1.4} />
    case 'symbol': return big ? ([...f.s].length > 1 ? <span className="zh grid min-h-[120px] min-w-[150px] place-items-center rounded-[26px] bg-mist px-6 text-[3.4rem] leading-none text-jade-deep">{f.s}</span> : <Cell c={f.s} size={132} />) : <span className={`zh leading-none ${row ? 'text-[1.6rem]' : 'text-[2.2rem]'}`}>{f.s}</span>
    case 'syl': return <span className={`zh leading-none ${row ? 'text-[1.4rem]' : 'text-[1.9rem]'}`}>{sylText(f.z, f.n)}</span>
    case 'comp': return row ? <span className="zh text-[1.6rem]">{f.id}</span> : <Cell c={f.id} size={132} />
    case 'tone': return row ? <span>{tones[f.n - 1].name}</span> : <span className="flex flex-col items-center gap-1"><ToneCurve t={tones[f.n - 1]} w={84} /><span className="text-[1rem] leading-tight">{['1st, high', '2nd, rising', '3rd, low', '4th, falling', 'Neutral'][f.n - 1]}</span></span>
    case 'pic': return row ? <span>{f.en}</span> : <span className="flex flex-col items-center gap-3">{f.icon ? <span className="grid size-28 place-items-center rounded-[30px] bg-mist text-jade-deep"><Pic pic={f.icon} size={70} /></span> : f.swatch ? <Swatch color={f.swatch} size={96} /> : null}<span className="text-[1.35rem] font-bold">{f.en}</span></span>
    case 'word': return row ? <Zh src={f.w} size={1.5} zhuyin pinyin={false} /> : <span className="flex flex-col items-center gap-1.5"><span className="text-jade-deep"><Pic pic={f.icon ?? [...symbolBy.values()].find((s) => s.ex === f.w)!.icon} size={42} /></span><Zh src={f.w} size={2} zhuyin pinyin={false} /></span>
    case 'sign': return row ? <Zh src={f.s.zh} size={1.5} zhuyin={false} pinyin={false} /> : <span className={`sign grid min-h-[92px] w-full place-items-center rounded-xl p-2 ${SIGN[f.s.tone]}`}><Zh src={f.s.zh} size={plain(f.s.zh).length > 3 ? 1.6 : 1.9} zhuyin={false} pinyin={false} /></span>
  }
}
/** What the learner picked, in words, so a miss explains itself. */
const inWords = (f: Face): string | undefined => {
  if (f.t === 'zh') { const e = lexicon[f.src]; return e ? `${plain(f.src)}, ${shortGloss(e.en)}` : plain(f.src) }
  if (f.t === 'symbol') { const s = symbolBy.get(f.s); return s ? `${f.s}, ${s.like}` : f.s }
  if (f.t === 'sign') return `${plain(f.s.zh)}, ${f.s.en}`
  if (f.t === 'word') return `${f.w}, ${zhuyinWord(lexicon[f.w].py)}`
  if (f.t === 'en') return f.text
  if (f.t === 'zy') return zhuyinWord(f.py)
  if (f.t === 'syl') return sylText(f.z, f.n)
  if (f.t === 'tone') return tones[f.n - 1].name.toLowerCase()
}

type Outcome = { ok: boolean; credit: number; note?: string; chose?: string }
/** Everything needed to carry on with a lesson later. */
export interface Place { queue: (Step & { retry?: boolean })[]; i: number; score: SessionResult }
interface RunProps { steps: Step[]; title: string; onExit: () => void; onDone: (r: SessionResult) => void; noRetry?: boolean; timed?: number; from?: Place; onPlace?: (p: Place) => void }

/** Runs any list of steps: lessons, practice, placement. Only first answers are scored; misses come back at the end until answered. */
export function Session({ steps, title, onExit, onDone, noRetry, timed, from, onPlace }: RunProps) {
  useStudyTimer()
  const [queue, setQueue] = useState<(Step & { retry?: boolean })[]>(from?.queue ?? steps)
  const [i, setI] = useState(from?.i ?? 0)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [mute, setMute] = useState(false)
  const [leave, setLeave] = useState(false)
  const voice = useVoice((s) => s.status)
  const score = useRef<SessionResult>(from?.score ?? { credit: 0, total: 0, missed: [], seen: [], wrong: [] })
  const [left, setLeft] = useState(timed ?? 0)
  const finished = useRef(false)
  const step = queue[i]
  const heard = step?.kind !== 'ask' ? undefined : step.q.kind === 'mc' ? step.q.prompt.audio : step.q.kind === 'build' ? step.q.audio : undefined
  const silent = mute || voice === 'none' || (!!heard && !canSay(heard))
  const q = useMemo<Question | null>(() => (step?.kind === 'ask' ? (silent && step.q.kind === 'mc' && step.q.silent ? step.q.silent : step.q) : null), [step, silent])

  const finish = useCallback(() => { if (finished.current) return; finished.current = true; stop(); onDone(score.current) }, [onDone])
  useEffect(() => {
    if (!timed) return
    const t = setInterval(() => setLeft((x) => { if (x <= 1) { clearInterval(t); setTimeout(finish, 0) } return Math.max(0, x - 1) }), 1000)
    return () => clearInterval(t)
  }, [timed, finish])
  useEffect(() => () => stop(), [])
  useEffect(() => { document.getElementById('session-top')?.scrollIntoView({ block: 'start' }) }, [i])

  // Kept after every step, so closing the app never costs more than one question.
  const keep = useRef(onPlace); keep.current = onPlace
  useEffect(() => { if (i > 0) keep.current?.({ queue, i, score: score.current }) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps

  const settle = (o: Outcome) => {
    if (outcome) return
    setOutcome(o)
    if (q && q.kind !== 'trace') {
      sfx(o.ok ? 'right' : 'wrong')
      if (!step.retry) {
        const s = score.current
        s.total++; s.credit += o.credit; s.seen.push(...q.items)
        if (!o.ok && q.kind !== 'match') { s.missed.push(...q.items); (s.wrong ??= []).push({ q, chose: o.note ?? (o.chose && `You chose ${o.chose}.`) }) }
      }
      if (!o.ok && !noRetry && q.kind !== 'match') setQueue((x) => [...x, { ...step, retry: true }])
    }
    if (timed) setTimeout(next, o.ok ? 350 : 1100)
  }
  const missOne = (id: string) => { if (!step.retry) score.current.missed.push(id) }
  const next = () => {
    stop()
    if (i + 1 >= queue.length) { finish(); return }
    setOutcome(null); setI((x) => x + 1)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button,[role=dialog]')) { const b = document.querySelector<HTMLButtonElement>('[data-primary]'); if (b && !b.disabled) { e.preventDefault(); b.click() } }
      if (/^[1-5]$/.test(e.key)) document.querySelectorAll<HTMLButtonElement>('[data-opt]')[Number(e.key) - 1]?.click()
    }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [])
  if (!step) return null
  const hasAudio = (q?.kind === 'mc' && !!q.prompt.audio) || (q?.kind === 'build' && !silent)
  const canMute = hasAudio && (q?.kind === 'build' ? !q.keys : q?.kind === 'mc' && !!q.silent)
  const text = q?.kind === 'mc' ? q.text : undefined
  return (
    <div className="mx-auto flex min-h-dvh max-w-[620px] flex-col px-4">
      <header className="sticky top-0 z-20 flex items-center gap-3 bg-bg py-2 safe-t">
        <button type="button" className="icon-btn -ml-2" aria-label={`Leave ${title}`} onClick={() => (i === 0 && !outcome ? onExit() : setLeave(true))}><X size={26} /></button>
        {timed ? <p className="flex-1 text-center text-[1.3rem] font-extrabold tabular-nums" role="timer">{left} seconds <span className="ml-3 font-medium text-soft">{Math.round(score.current.credit)} right</span></p>
          : <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-mist" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={i}><div className="h-full rounded-full bg-jade transition-[width] duration-300" style={{ width: `${((i + (outcome ? 1 : 0)) / queue.length) * 100}%` }} /></div>}
        <span className="w-8" />
      </header>
      <main id="session-top" key={i} className="a-rise flex flex-1 scroll-mt-20 flex-col py-4 pb-40">
        {step.kind === 'teach' ? <TeachCard what={step.what} /> : q && (
          <>
            {step.retry && <p className="mb-1 flex items-center gap-2 font-bold text-terra"><RotateCcw size={18} /> One more try</p>}
            {q.kind === 'mc' && <Mc key={q.id} q={q} done={!!outcome} fast={!!timed} onAnswer={settle} />}
            {q.kind === 'match' && <Match key={q.id} q={q} silent={silent} onMiss={missOne} onDone={settle} />}
            {q.kind === 'arrange' && <Arrange key={q.id} q={q} done={!!outcome} onAnswer={settle} />}
            {q.kind === 'build' && <Build key={q.id} q={q} silent={silent} done={!!outcome} onAnswer={settle} />}
            {q.kind === 'trace' && <Trace c={q.c} onDone={() => settle({ ok: true, credit: 1 })} />}
          </>
        )}
        {!outcome && q && (canMute || (hasAudio && !timed) || text || (mute && voice !== 'none' && step.kind === 'ask' && (step.q.kind === 'build' || (step.q.kind === 'mc' && step.q.silent)))) && <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6">
          {canMute && <button type="button" className="link inline-flex items-center gap-2" onClick={() => { stop(); setMute(true) }}><EarOff size={18} /> Can’t listen now</button>}
          {hasAudio && !timed && <SoundHelp />}
          {mute && voice !== 'none' && !hasAudio && !text && <button type="button" className="link inline-flex items-center gap-2" onClick={() => setMute(false)}><Ear size={18} /> Use sound again</button>}
          {text && <TextAgain text={text} />}
        </div>}
      </main>
      {step.kind === 'teach' && <Dock><Btn data-primary="" className="w-full" onClick={next}>Continue <ArrowRight size={20} /></Btn></Dock>}
      {q?.kind === 'trace' && <Dock><Btn data-primary="" look={outcome ? 'main' : 'line'} className="w-full" onClick={next}>{outcome ? 'Continue' : 'Skip tracing'}</Btn></Dock>}
      {q && q.kind !== 'trace' && outcome && !timed && <Feedback q={q} o={outcome} onNext={next} />}
      <Sheet open={leave} onClose={() => setLeave(false)} title="Leave this session?">
        <h2 className="pr-10 text-[1.5rem] font-extrabold leading-tight">Leave now?</h2><p className="mt-2">{onPlace ? 'Your place is kept on this device. Open the lesson again to carry on from here.' : 'This session won’t be saved. Your reviews and finished lessons stay as they are.'}</p>
        <div className="mt-5 flex flex-col gap-2"><Btn onClick={() => setLeave(false)}>Keep going</Btn><Btn look="line" onClick={onExit}>Leave</Btn></div>
      </Sheet>
    </div>
  )
}

export function Dock({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg px-4 pt-3 safe-b ${className}`}><div className="mx-auto max-w-[620px]">{children}</div></div>
}

/** The text a question is about, without its translation. */
function TextAgain({ text }: { text: { title: string; lines: string[] } }) {
  const [open, setOpen] = useState(false), pref = useStore((s) => s.settings.zhuyin)
  const [zy, setZy] = useState(pref)
  return (
    <>
      <button type="button" className="link inline-flex items-center gap-2" onClick={() => setOpen(true)}><FileText size={18} /> Show the text</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={text.title} wide>
        <h2 className="pr-12 text-[1.4rem] font-extrabold leading-tight">{text.title}</h2>
        <div className="mt-3"><Chip on={zy} onClick={() => setZy(!zy)}>Zhuyin</Chip></div>
        <div className="mt-3 flex flex-col gap-2">{text.lines.map((l, i) => <p key={i}><Zh src={l} size={1.7} zhuyin={zy} /></p>)}</div>
      </Sheet>
    </>
  )
}

function Feedback({ q, o, onNext }: { q: Exclude<Question, { kind: 'trace' }>; o: Outcome; onNext: () => void }) {
  const open = useWord(), r = q.reveal, ok = o.ok
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => btn.current?.focus({ preventScroll: true }), [])
  const said = o.note ?? (o.chose && !ok ? `You chose ${o.chose}.` : '')
  return (
    <div className={`a-sheet fixed inset-x-0 bottom-0 z-30 rounded-t-[24px] px-4 pt-4 safe-b ${ok ? 'bg-mist' : 'bg-blush'}`} role="status" aria-live="polite">
      <div className="mx-auto flex max-w-[620px] flex-col gap-3">
        <div><p className={`flex items-center gap-2 text-[1.3rem] font-extrabold ${ok ? 'text-jade-deep' : 'text-terra'}`}>{ok ? <CircleCheck size={26} /> : <CircleX size={26} />}{ok ? 'Right' : q.kind === 'match' ? 'Matched, with a few slips' : o.credit > 0 ? 'Half right' : 'Not quite'}</p>
          {said && <p className="mt-0.5">{said}</p>}</div>
        {r && (r.src || r.why || r.compare) && <div className="flex max-h-[34dvh] items-start gap-2 overflow-y-auto">
          <div className="min-w-0 flex-1">{r.src && <Zh src={r.src} size={1.7} zhuyin onWord={open} />}{r.en && <p className="font-medium">{r.en}</p>}
            {r.compare && <div className="flex flex-wrap gap-2">{r.compare.map((c, i) => <button key={i} type="button" onClick={() => void say(c.say)} className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-paper px-4 font-bold"><Ear size={18} className="text-jade-deep" /><span className="zh text-[1.3rem]">{sylText(c.z, c.n)}</span><span className="text-[.95rem] font-medium text-soft">{i ? 'the other one' : 'what you heard'}</span></button>)}</div>}
            {r.why && <p className={r.src || r.compare ? 'mt-1.5' : ''}>{r.why}</p>}</div>
          {r.src && <Speak text={plain(r.src)} />}
        </div>}
        <button ref={btn} type="button" data-primary="" onClick={onNext} className={`btn w-full ${ok ? 'btn-main' : 'bg-terra text-on-terra'}`}>Continue</button>
      </div>
    </div>
  )
}

/** Questions missed the first time, with the right answer and what was chosen. */
export function MissedList({ wrong }: { wrong: NonNullable<SessionResult['wrong']> }) {
  const open = useWord()
  if (!wrong.length) return null
  return (
    <section><h2 className="mb-1 text-[1.15rem] font-bold">Questions to look at again</h2>
      <ul className="divide-y divide-line border-y border-line">{wrong.map(({ q, chose }, k) => {
        const right = q.kind === 'mc' ? q.options.find((o) => o.id === q.answer)!.face : null, src = q.reveal?.src
        return (
          <li key={k} className="flex items-start gap-2 py-3"><div className="min-w-0 flex-1">
            <p className="text-soft">{q.instruction}</p>
            {q.kind === 'mc' && q.prompt.face && q.prompt.face.t !== 'pic' && !(src && q.prompt.face.t === 'zh' && q.prompt.face.src === src) && <p><FaceView f={q.prompt.face} size="row" /></p>}
            {q.kind === 'mc' && q.prompt.cloze && <p>{q.prompt.cloze.en}</p>}
            <div className="mt-1 flex flex-wrap items-center gap-x-3">{src && <Zh src={src} size={1.55} zhuyin onWord={open} />}{right && !(src && (right.t === 'zh' || right.t === 'zy' || right.t === 'word') && q.instruction !== 'Fill in the missing word.') && <span className="font-bold"><FaceView f={right} size="row" /></span>}</div>
            {q.reveal?.en && right?.t !== 'en' && <p>{q.reveal.en}</p>}
            {chose && <p className="text-soft">{chose}</p>}
          </div>{src && <Speak text={plain(src)} />}</li>)
      })}</ul></section>
  )
}

function Mc({ q, done, fast, onAnswer }: { q: McQ; done: boolean; fast: boolean; onAnswer: (o: Outcome) => void }) {
  const [sel, setSel] = useState<string | null>(null), [peek, setPeek] = useState(false)
  const auto = useStore((s) => s.settings.autoplay)
  const p = q.prompt
  useEffect(() => { if (p.audio && auto) { const t = setTimeout(() => void say(p.audio!), 300); return () => clearTimeout(t) } }, [p.audio, auto])
  const submit = (id: string) => { if (done) return; const ok = id === q.answer; onAnswer({ ok, credit: ok ? 1 : 0, chose: ok ? undefined : inWords(q.options.find((o) => o.id === id)!.face) }) }
  const grid = q.wide ? 'grid-cols-1' : 'grid-cols-2'
  return (
    <div className="flex flex-1 flex-col gap-6">
      <h2 className="text-[1.25rem] font-bold leading-tight">{q.instruction}</h2>
      <div className={`flex flex-col items-center justify-center gap-3 text-center ${p.face || p.audio || p.cloze ? 'min-h-[132px]' : ''}`}>
        {p.audio && <Speak text={p.audio} big slow label="Play the sound again" />}
        {p.face && <FaceView f={p.face} size="prompt" />}
        {p.cloze && <><Zh src={p.cloze.src} size={p.cloze.hide ? 2.3 : 1.95} zhuyin={done} gap={done ? undefined : p.cloze.gap} hide={done ? undefined : p.cloze.hide} /><p className="text-[1.15rem] font-medium">{p.cloze.en}</p></>}
        {p.note && <p className="text-soft">{p.note}</p>}
        {p.peek && (peek || done ? <p className="text-soft">{p.peek}</p> : <button type="button" className="link inline-flex items-center gap-2" onClick={() => setPeek(true)}><Eye size={18} /> Show this question in English</button>)}
      </div>
      <div className={`grid gap-2.5 ${grid}`} role="group" aria-label="Choices">
        {q.options.map((o) => {
          const right = done && o.id === q.answer, wrong = done && o.id === sel && !right
          return (
            <button key={o.id} type="button" data-opt="" disabled={done} aria-pressed={sel === o.id} onClick={() => { setSel(o.id); if (fast) submit(o.id) }}
              className={`relative flex min-h-[64px] items-center justify-center rounded-[18px] border-2 px-4 py-2.5 text-center transition-colors ${right ? 'border-jade bg-mist' : wrong ? 'a-shake border-terra bg-blush' : sel === o.id ? 'border-jade bg-paper shadow-[var(--shadow)]' : 'border-line bg-paper'} ${done && !right && !wrong ? 'opacity-55' : ''}`}>
              <FaceView f={o.face} />
              {right && <Check size={20} className="absolute right-2 top-2 text-jade-deep" aria-label="Correct answer" />}{wrong && <X size={20} className="absolute right-2 top-2 text-terra" aria-label="Your answer" />}
            </button>
          )
        })}
      </div>
      {!done && !fast && <Dock><Btn data-primary="" className="w-full" disabled={!sel} onClick={() => sel && submit(sel)}>Check</Btn></Dock>}
    </div>
  )
}

function Match({ q, silent, onMiss, onDone }: { q: MatchQ; silent: boolean; onMiss: (id: string) => void; onDone: (o: Outcome) => void }) {
  const rights = useMemo(() => { const a = q.pairs.map((_, i) => i); return a.map((x) => [x, Math.sin((x + 1) * 99 + q.pairs.length * 7 + q.id.length)] as const).sort((x, y) => x[1] - y[1]).map((x) => x[0]) }, [q])
  const [l, setL] = useState<number | null>(null), [r, setR] = useState<number | null>(null)
  const [ok, setOk] = useState<Set<number>>(new Set()), [bad, setBad] = useState<[number, number] | null>(null)
  const slips = useRef<Set<number>>(new Set())
  const tryPair = (a: number | null, b: number | null) => {
    if (a === null || b === null) return
    if (a === b) {
      const n = new Set(ok).add(a); setOk(n); setL(null); setR(null); sfx('tap')
      if (n.size === q.pairs.length) setTimeout(() => onDone({ ok: slips.current.size === 0, credit: (q.pairs.length - slips.current.size) / q.pairs.length }), 250)
    } else {
      if (!slips.current.has(a)) { slips.current.add(a); onMiss(q.pairs[a].id) }
      setBad([a, b]); setTimeout(() => { setBad(null); setL(null); setR(null) }, 550)
    }
  }
  const cls = (on: boolean, done: boolean, wrong: boolean) => `flex min-h-[62px] w-full items-center justify-center rounded-[18px] border-2 px-3 py-2 text-center transition-colors ${done ? 'border-transparent bg-mist opacity-50' : wrong ? 'a-shake border-terra bg-blush' : on ? 'border-jade bg-paper shadow-[var(--shadow)]' : 'border-line bg-paper'}`
  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-[1.25rem] font-bold leading-tight">{q.instruction}</h2>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
        {q.pairs.map((p, i) => { const j = rights[i]; return [
          <button key={'l' + i} type="button" disabled={ok.has(i) || !!bad} aria-pressed={l === i} className={cls(l === i, ok.has(i), bad?.[0] === i)} onClick={() => { setL(i); if (p.say && !silent && q.pairs[i].right.t !== 'zy') void say(p.say); tryPair(i, r) }}><FaceView f={p.left} /></button>,
          <button key={'r' + i} type="button" disabled={ok.has(j) || !!bad} aria-pressed={r === j} className={cls(r === j, ok.has(j), bad?.[1] === j)} onClick={() => { setR(j); tryPair(l, j) }}><FaceView f={q.pairs[j].right} /></button>] })}
      </div>
    </div>
  )
}

function Arrange({ q, done, onAnswer }: { q: ArrangeQ; done: boolean; onAnswer: (o: Outcome) => void }) {
  const [picked, setPicked] = useState<number[]>([])
  const good = done && checkArrange(q, picked.map((i) => q.tiles[i]))
  const tile = 'zh tile min-h-[54px] rounded-[14px] border-2 px-3.5 leading-none transition-colors'
  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-[1.25rem] font-bold leading-tight">{q.instruction}</h2>
      <p className="text-[1.45rem] font-extrabold leading-snug">{q.en}</p>
      <div className={`flex min-h-[132px] flex-wrap content-start gap-2 rounded-[20px] border-2 border-dashed p-3 ${done ? (good ? 'border-jade bg-mist' : 'border-terra bg-blush') : 'border-rule'}`} aria-label="Your sentence">
        {picked.map((t) => <button key={t} type="button" disabled={done} onClick={() => setPicked(picked.filter((x) => x !== t))} className={`${tile} border-jade bg-paper`}>{q.tiles[t]}</button>)}
        {!picked.length && <span className="self-center text-soft">Tap the words below.</span>}
      </div>
      <div className="flex flex-wrap justify-center gap-2">{q.tiles.map((w, i) => { const used = picked.includes(i); return <button key={i} type="button" disabled={used || done} onClick={() => { sfx('tap'); setPicked([...picked, i]) }} className={`${tile} ${used ? 'border-line bg-transparent text-transparent' : 'border-line bg-paper shadow-[var(--shadow)]'}`} aria-hidden={used}>{w}</button> })}</div>
      {!done && <Dock><Btn data-primary="" className="w-full" disabled={picked.length !== q.tiles.length} onClick={() => { const ok = checkArrange(q, picked.map((i) => q.tiles[i])); onAnswer({ ok, credit: ok ? 1 : 0, note: ok ? undefined : `You put ${picked.map((i) => q.tiles[i]).join(' ')}.` }) }}>Check</Btn></Dock>}
    </div>
  )
}

const TONE_LABEL = ['1st', '2nd', '3rd', '4th', 'neutral']
/** The layout printed on every keyboard sold in Taiwan (大千). Tone keys sit where people really press them. */
const KEYS = [['ㄅ', 'ㄉ', 'ˇ', 'ˋ', 'ㄓ', 'ˊ', '˙', 'ㄚ', 'ㄞ', 'ㄢ', 'ㄦ'], ['ㄆ', 'ㄊ', 'ㄍ', 'ㄐ', 'ㄔ', 'ㄗ', 'ㄧ', 'ㄛ', 'ㄟ', 'ㄣ'], ['ㄇ', 'ㄋ', 'ㄎ', 'ㄑ', 'ㄕ', 'ㄘ', 'ㄨ', 'ㄜ', 'ㄠ', 'ㄤ'], ['ㄈ', 'ㄌ', 'ㄏ', 'ㄒ', 'ㄖ', 'ㄙ', 'ㄩ', 'ㄝ', 'ㄡ', 'ㄥ']]
const ROWS = ['1234567890-', 'qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./']
const KEY_TONE: Record<string, Tone> = { ˊ: 2, ˇ: 3, ˋ: 4, '˙': 5 }

function Build({ q, silent, done, onAnswer }: { q: BuildQ; silent: boolean; done: boolean; onAnswer: (o: Outcome) => void }) {
  const [picked, setPicked] = useState<{ s: string; i: number }[]>([]), [tone, setTone] = useState<Tone | null>(q.toneGiven ? q.target.tone : null)
  const auto = useStore((s) => s.settings.autoplay)
  useEffect(() => { if (!silent && auto && !q.keys) { const t = setTimeout(() => void say(q.audio), 300); return () => clearTimeout(t) } }, [q.audio, q.keys, silent, auto])
  // Without sound the reading is shown for a moment, then has to be remembered.
  const [look, setLook] = useState(true), memory = silent && !q.keys
  useEffect(() => { if (memory && look && !done) { const t = setTimeout(() => setLook(false), 2600); return () => clearTimeout(t) } }, [memory, look, done])
  const text = picked.map((p) => p.s)
  const check = () => onAnswer(gradeBuild(q, text, tone))
  const press = (s: string) => { sfx('tap'); if (KEY_TONE[s]) setTone(KEY_TONE[s]); else if (picked.length < 3) setPicked([...picked, { s, i: -1 }]) }
  // A computer keyboard works too, in the layout printed on keyboards in Taiwan.
  const act = useRef({ press, setTone, back: () => {} }); act.current = { press, setTone, back: () => (tone ? setTone(null) : setPicked(picked.slice(0, -1))) }
  useEffect(() => {
    if (!q.keys || done) return
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const at = ROWS.findIndex((r) => r.includes(e.key.toLowerCase())), sym = at >= 0 && e.key.length === 1 ? KEYS[at][ROWS[at].indexOf(e.key.toLowerCase())] : undefined
      if (sym) { e.preventDefault(); act.current.press(sym) } else if (e.key === ' ') { e.preventDefault(); act.current.setTone(1) } else if (e.key === 'Backspace') { e.preventDefault(); act.current.back() }
    }
    window.addEventListener('keydown', key, true); return () => window.removeEventListener('keydown', key, true)
  }, [q.keys, done])
  return (
    <div className={`flex flex-col ${q.keys ? 'gap-3' : 'gap-5'}`}>
      <h2 className="text-[1.25rem] font-bold leading-tight">{memory ? 'Look, then spell it from memory.' : q.instruction}</h2>
      <div className="flex min-h-[64px] items-center justify-center gap-5">
        {!silent && (q.keys ? <Speak text={q.audio} slow /> : <Speak text={q.audio} big slow />)}
        <div className="text-center">{q.icon && !memory && <span className="text-jade-deep"><Pic pic={q.icon} size={52} className="mx-auto" /></span>}<p className="font-bold">{q.en}</p></div>
        {memory && (look ? <span className="zh text-[1.9rem] leading-none text-jade-deep">{zhuyinWord(lexicon[q.src].py)}</span> : <button type="button" className="link inline-flex items-center gap-2" disabled={done} onClick={() => setLook(true)}><Eye size={18} /> Look again</button>)}
      </div>
      <div className="flex justify-center">
        <span className="cell" style={{ '--c': q.keys ? 'min(148px, 15dvh)' : 'min(148px, 22dvh)' } as React.CSSProperties}>
          <span className="cell-box"><span className="zh">{q.src}</span></span>
          <span className="cell-side"><span className="flex flex-col items-center">
            {tone === 5 && <span className="zh h-5 leading-none">˙</span>}
            {picked.map(({ s }, i) => <button key={i} type="button" disabled={done} aria-label={`Remove ${s}`} onClick={() => setPicked(picked.filter((_, k) => k !== i))} className="zh relative grid h-9 w-10 place-items-center text-[1.7rem] leading-none text-jade-deep">{s}{i === picked.length - 1 && tone && tone > 1 && tone < 5 && <span className="absolute -right-0.5 -top-1 text-[1.5rem]">{tones[tone - 1].mark}</span>}</button>)}
            {!picked.length && <span className="relative h-9 w-7 rounded border-2 border-dashed border-rule">{tone && tone > 1 && tone < 5 && <span className="zh absolute -right-3 -top-1 text-[1.5rem] leading-none text-jade-deep">{tones[tone - 1].mark}</span>}</span>}
          </span></span>
        </span>
      </div>
      {q.keys ? (
        <div className="-mx-2 flex flex-col gap-1.5" role="group" aria-label="Zhuyin keyboard">
          {KEYS.map((row, r) => <div key={r} className="flex justify-center gap-1">{row.map((k) => <button key={k} type="button" disabled={done} onClick={() => press(k)} aria-label={KEY_TONE[k] ? tones[KEY_TONE[k] - 1].name : k} aria-pressed={KEY_TONE[k] ? tone === KEY_TONE[k] : undefined}
            className={`zh grid h-[50px] min-w-0 max-w-[46px] [@media(max-height:720px)]:h-[41px] flex-1 place-items-center rounded-[9px] text-[1.3rem] leading-none ${KEY_TONE[k] ? (tone === KEY_TONE[k] ? 'bg-jade text-on-jade' : 'bg-mist text-jade-deep') : 'bg-paper shadow-[var(--shadow)]'}`}>{k}</button>)}</div>)}
          <div className="flex justify-center gap-1.5 px-1"><button type="button" disabled={done} aria-pressed={tone === 1} onClick={() => { sfx('tap'); setTone(1) }} className={`min-h-[50px] flex-1 rounded-[9px] font-bold leading-tight [@media(max-height:720px)]:min-h-[44px] ${tone === 1 ? 'bg-jade text-on-jade' : 'bg-mist text-jade-deep'}`}>Space: 1st tone, no mark</button>
            <button type="button" disabled={done || (!picked.length && !tone)} aria-label="Delete" onClick={() => (tone ? setTone(null) : setPicked(picked.slice(0, -1)))} className="grid min-h-[50px] w-[72px] [@media(max-height:720px)]:min-h-[44px] place-items-center rounded-[9px] bg-mist text-jade-deep"><Delete size={22} /></button></div>
        </div>
      ) : <>
        <div className="flex flex-wrap justify-center gap-2">{q.tiles.map((s, i) => { const used = picked.some((p) => p.i === i); return <button key={i} type="button" data-tile="" disabled={used || done || picked.length >= 3} onClick={() => { sfx('tap'); setPicked([...picked, { s, i }]) }} className={`zh grid size-14 place-items-center rounded-[14px] border-2 border-line text-[1.8rem] ${used ? 'text-transparent' : 'bg-paper shadow-[var(--shadow)]'}`}>{s}</button> })}</div>
        {q.toneGiven ? <p className="text-center text-soft">The tone is filled in: {tones[q.target.tone - 1].name.toLowerCase()}{q.target.tone === 1 ? ', which has no mark' : ''}.</p>
          : <div className="flex justify-center gap-2" role="radiogroup" aria-label="Tone">{tones.map((t) => <button key={t.n} type="button" role="radio" aria-checked={tone === t.n} disabled={done} onClick={() => setTone(t.n)} aria-label={t.n === 1 ? 'First tone, no mark' : t.name} className={`flex h-[60px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[14px] border-2 ${tone === t.n ? 'border-jade bg-mist' : 'border-line bg-paper'}`}>{t.mark ? <span className="zh text-[1.5rem] leading-none">{t.mark}</span> : <span className="py-[3px] text-[.95rem] font-bold leading-none">no mark</span>}<span className="text-[.9rem] leading-none text-soft">{TONE_LABEL[t.n - 1]}</span></button>)}</div>}
      </>}
      {!done && <Dock><Btn data-primary="" className="w-full" disabled={!picked.length || !tone} onClick={check}>Check</Btn></Dock>}
    </div>
  )
}

function Trace({ c, onDone }: { c: string; onDone: () => void }) {
  return (
    <div className="flex flex-col items-center gap-5">
      <h2 className="self-start text-[1.25rem] font-bold leading-tight">Trace {c} with your finger</h2>
      <p className="self-start text-soft">Optional, and never scored. After two misses a stroke lights up to help.</p>
      <Strokes c={c} mode="trace" size={270} onTraced={onDone} />
    </div>
  )
}
