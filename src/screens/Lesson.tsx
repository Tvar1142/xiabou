import { ArrowRight, Pause, Play, Volume2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { conversations, itemById, lessonById, lessonItems, lessons, levelOf, readings, symbolBy } from '../lib/content'
import { buildLesson } from '../lib/exercises'
import { clearPlace, loadPlace, savePlace } from '../lib/place'
import { go } from '../lib/route'
import { sayAll, stop, useVoice } from '../lib/speech'
import { sfx } from '../lib/sfx'
import { badgeBy } from '../lib/badges'
import { PASS, useStore, type SessionResult } from '../lib/store'
import { plain } from '../lib/tokens'
import type { Conversation, Lesson } from '../lib/types'
import { Dock, MissedList, Session, useStudyTimer } from '../components/session'
import { Btn, Chip, Pic, Speak } from '../components/ui'
import { useWord } from '../components/word'
import { Zh } from '../components/zh'
import { Reader } from './Reader'
import { X } from 'lucide-react'
import { Scene, levelScene } from '../components/scenes'

export function LessonScreen({ id }: { id: string }) {
  const lesson = lessonById.get(id)
  const [saved, setSaved] = useState(() => (lesson ? loadPlace(id) : null))
  const [phase, setPhase] = useState<'resume' | 'open' | 'questions' | 'result'>(saved ? 'resume' : lesson && (lesson.type === 'conversation' || lesson.type === 'reading') ? 'open' : 'questions')
  const [round, setRound] = useState(0)
  const [result, setResult] = useState<(ReturnType<ReturnType<typeof useStore.getState>['finishLesson']> & { r: SessionResult }) | null>(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const steps = useMemo(() => (lesson ? buildLesson(lesson, Math.random) : []), [lesson, round])
  const finishLesson = useStore((s) => s.finishLesson)
  if (!lesson) return <Missing />
  const first = lesson.type === 'conversation' || lesson.type === 'reading' ? 'open' : 'questions'
  const back = () => { stop(); go(lesson.type === 'reading' ? 'read' : 'learn') }
  if (phase === 'resume' && saved) return (
    <main className="mx-auto max-w-[480px] px-5 py-24">
      <h1 className="text-[2rem] font-extrabold leading-tight">{lesson.title}</h1>
      <p className="mt-2 text-[1.1rem]">You stopped at step {saved.i + 1} of {saved.queue.length}. Your answers so far are kept.</p>
      <div className="mt-6 flex flex-col gap-2"><Btn data-primary="" onClick={() => setPhase('questions')}>Continue where you stopped <ArrowRight size={20} className="flex-none" /></Btn><Btn look="line" onClick={() => { clearPlace(id); setSaved(null); setPhase(first) }}>Start over</Btn><button type="button" className="link mt-1" onClick={back}>{lesson.type === 'reading' ? 'Back to the library' : 'Back to the path'}</button></div>
    </main>
  )
  if (phase === 'open' && lesson.type === 'conversation') return <Talk c={conversations.find((x) => x.id === lesson.ref)!} onExit={back} onNext={() => { stop(); setPhase('questions') }} />
  if (phase === 'open' && lesson.type === 'reading') return <Reader r={readings.find((x) => x.id === lesson.ref)!} onExit={back} onNext={() => { stop(); setPhase('questions') }} />
  if (phase === 'questions') return <Session key={round} steps={steps} title={lesson.title} from={saved ?? undefined} onPlace={(p) => savePlace(id, p)} onExit={back} onDone={(r) => { clearPlace(id); setSaved(null); const f = finishLesson(id, r); if (f.passed) sfx('done'); setResult({ ...f, r }); setPhase('result') }} />
  return <Result lesson={lesson} res={result!} onAgain={() => { setRound(round + 1); setPhase(first) }} onExit={back} />
}

export function Missing() {
  return <main className="mx-auto max-w-[480px] px-5 py-24 text-center"><h1 className="text-2xl font-extrabold">This page doesn’t exist</h1><p className="mt-2 text-soft">The lesson may have been renamed.</p><Btn className="mt-6" onClick={() => go('home')}>Go home</Btn></main>
}

export function NewBadges() {
  const fresh = useStore((s) => s.newBadges)
  if (!fresh.length) return null
  return <ul className="flex flex-col gap-2">{fresh.map((b) => { const x = badgeBy.get(b)!; return <li key={b} className="flex items-center gap-4 rounded-[20px] bg-blush px-4 py-3"><span className="text-terra"><Pic pic={x.icon} size={40} /></span><div><p className="font-extrabold leading-tight">New badge: {x.en}</p><p className="text-soft">{x.how}</p></div></li> })}</ul>
}

function Result({ lesson, res, onAgain, onExit }: { lesson: Lesson; res: { passed: boolean; accuracy: number; xp: number; first: boolean; r: SessionResult }; onAgain: () => void; onExit: () => void }) {
  const i = lessons.findIndex((l) => l.id === lesson.id), next = lessons[i + 1]
  const clear = useStore((s) => s.clearNewBadges), open = useWord()
  const items = lessonItems(lesson).map((x) => itemById(x)!)
  const missed = new Set(res.r.missed)
  const pct = Math.round(res.accuracy * 100), need = Math.round((lesson.pass ?? PASS) * 100)
  const leave = (to: () => void) => { clear(); to() }
  return (
    <div className="mx-auto flex min-h-dvh max-w-[620px] flex-col pb-44">
      <div className="overflow-hidden min-[660px]:mt-6 min-[660px]:rounded-[26px]"><Scene name={levelScene[levelOf.get(lesson.id)!.id - 1]} className="h-[30dvh] max-h-[260px]" /></div>
      <main className="flex flex-col gap-5 px-5 pt-6">
        <div><h1 className="text-[2rem] font-extrabold leading-tight">{res.passed ? (pct === 100 ? 'Every answer right' : 'Lesson complete') : pct >= 60 ? 'Almost there' : 'This one needs another look'}</h1>
          <p className="mt-1 text-[1.1rem]">{res.passed ? `You got ${pct}% on the first try and earned ${res.xp} XP.` : pct >= 60 ? `You got ${pct}%. You need ${need}% to open the next lesson. Going through it once more usually does it.` : `You got ${pct}% this time, and ${need}% opens the next lesson. Read through what went wrong below, then take it slowly.`}</p></div>
        <NewBadges />
        {items.length > 0 && res.passed && <section><h2 className="mb-1 font-bold">{res.first ? 'Added to your reviews' : 'In this lesson'}</h2><ul className="divide-y divide-line border-y border-line">{items.map((x) => <li key={x.id} className="flex items-center gap-3 py-2"><Zh src={x.src} size={1.6} zhuyin={x.kind !== 'z'} onWord={x.kind === 'z' || x.kind === 'k' ? undefined : open} /><span className="min-w-0 flex-1 text-soft">{x.kind === 'z' ? symbolBy.get(x.zh)!.like : x.en}</span>{missed.has(x.id) && <span className="flex-none text-[.95rem] font-bold text-terra">Coming back soon</span>}{x.kind !== 'k' && (x.solo || x.kind !== 'z') && <Speak text={x.say} />}</li>)}</ul></section>}
        <MissedList wrong={res.r.wrong ?? []} />
      </main>
      <Dock><div className="flex flex-col gap-2">
        {res.passed && next ? <Btn data-primary="" onClick={() => leave(() => go('lesson-' + next.id, true))}>Next: {next.title} <ArrowRight size={20} className="flex-none" /></Btn> : !res.passed ? <Btn data-primary="" onClick={() => leave(onAgain)}>Try again</Btn> : null}
        <Btn look="line" onClick={() => leave(onExit)}>{lesson.type === 'reading' ? 'Back to the library' : 'Back to the path'}</Btn>
      </div></Dock>
    </div>
  )
}

const PITCH = [1.08, 0.9, 1, 0.96]
function Talk({ c, onExit, onNext }: { c: Conversation; onExit: () => void; onNext: () => void }) {
  useStudyTimer()
  const set = useStore((s) => s.settings), voice = useVoice((s) => s.status), open = useWord()
  const [zy, setZy] = useState(set.zhuyin ? 1 : 0), [en, setEn] = useState(set.english ? 1 : 0)
  const [now, setNow] = useState(-1)
  const playing = useRef(false)
  const people = [...new Set(c.lines.map((l) => l.who))]
  const pitch = (w: string) => PITCH[people.indexOf(w) % PITCH.length]
  const mine = (w: string, me?: boolean) => me ?? people.indexOf(w) % 2 === 1
  const play = async (from = 0, one = false) => {
    if (playing.current && !one) { playing.current = false; stop(); setNow(-1); return }
    playing.current = true
    await sayAll(c.lines.slice(from, one ? from + 1 : undefined).map((l) => ({ text: plain(l.zh), pitch: pitch(l.who) })), (i) => setNow(i < 0 ? -1 : from + i))
    playing.current = false
  }
  return (
    <div className="mx-auto min-h-dvh max-w-[620px] px-4 pb-36">
      <header className="sticky top-0 z-20 -mx-4 bg-bg px-4 pb-3 safe-t">
        <div className="flex items-center gap-2"><button type="button" className="icon-btn -ml-2" aria-label="Back to the path" onClick={onExit}><X size={26} /></button><h1 className="min-w-0 flex-1 text-[1.35rem] font-extrabold leading-tight">{c.en}</h1></div>
        <div className="mt-2 flex items-center gap-2"><span className="text-soft">Show</span><Chip on={!!zy} onClick={() => setZy(zy ? 0 : 1)}>Zhuyin</Chip><Chip on={!!en} onClick={() => setEn(en ? 0 : 1)}>English</Chip></div>
      </header>
      <main>
        <p className="mb-4 flex items-center gap-3 text-soft"><span className="text-jade-deep"><Pic pic={c.icon} size={36} /></span>{c.setting} Tap a word for its meaning, or the speaker to hear a line.</p>
        <ol className="flex flex-col gap-3">{c.lines.map((l, i) => { const m = mine(l.who, l.me); return (
          <li key={i} className={`flex ${m ? 'justify-end pl-8' : 'justify-start pr-8'}`}><div className={`rounded-[20px] px-4 py-2.5 transition-shadow ${m ? 'rounded-br-md bg-mist' : 'rounded-bl-md bg-paper shadow-[var(--shadow)]'} ${now === i ? 'ring-[3px] ring-terra' : ''}`}>
            <p className="flex items-center gap-1 text-[.95rem] font-bold text-soft"><span className="zh">{l.who}</span>{voice !== 'none' && <button type="button" className="icon-btn -my-2" aria-label={`Listen to line ${i + 1}`} onClick={() => void play(i, true)}><Volume2 size={19} /></button>}</p>
            <Zh src={l.zh} size={1.7} zhuyin={!!zy} onWord={open} />{!!en && <p className="mt-0.5 text-soft">{l.en}</p>}
          </div></li>) })}</ol>
      </main>
      <Dock><div className="flex gap-2">{voice !== 'none' && <Btn look="plain" className="flex-none px-5" onClick={() => void play()}>{now >= 0 ? <Pause size={20} /> : <Play size={20} />}{now >= 0 ? 'Stop' : 'Play all'}</Btn>}<Btn data-primary="" className="min-w-0 flex-1" onClick={onNext}>Answer questions</Btn></div></Dock>
    </div>
  )
}
