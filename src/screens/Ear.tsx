import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { earPairs } from '../lib/content'
import { earDrill, sylText, earSyllables, type Step } from '../lib/exercises'
import { go } from '../lib/route'
import { say, sayAll, useVoice } from '../lib/speech'
import { useStore, type SessionResult } from '../lib/store'
import type { EarPair } from '../lib/types'
import { Dock, Session } from '../components/session'
import { ToneCurve } from '../components/teach'
import { Btn } from '../components/ui'
import { VoiceNotice } from '../components/word'
import { tones } from '../lib/content'
import { Missing, NewBadges } from './Lesson'

const Side = ({ p, s, w = 46 }: { p: EarPair; s: 'a' | 'b'; w?: number }) => (p.kind === 'tone' ? <ToneCurve t={tones[Number(p[s][0]) - 1]} w={w} /> : <span className="zh text-[1.9rem] leading-none">{p[s]}</span>)

export function EarList() {
  const ear = useStore((s) => s.ear), voice = useVoice((s) => s.status)
  return (
    <main className="mx-auto max-w-[760px] px-4 pb-10">
      <header className="flex items-center gap-2 pb-2 safe-t"><button type="button" className="icon-btn -ml-2" aria-label="Back to practice" onClick={() => go('practice')}><ArrowLeft size={26} /></button><h1 className="text-[1.6rem] font-extrabold leading-tight">Ear trainer</h1></header>
      <p className="mb-4">Two sounds that are easy to mix up, ten times. Hearing the difference comes with practice, so a low score at first is normal.</p>
      {voice === 'none' && <div className="mb-4"><VoiceNotice /></div>}
      {(['tone', 'sound'] as const).map((k) => <section key={k} className="mb-7"><h2 className="mb-1 text-[1.25rem] font-extrabold">{k === 'tone' ? 'Tones' : 'Sounds'}</h2>
        <ul className="grid gap-x-8 min-[620px]:grid-cols-2">{earPairs.filter((p) => p.kind === k).map((p) => { const e = ear[p.id]; return (
          <li key={p.id} className="border-b border-line"><button type="button" disabled={voice === 'none'} onClick={() => go('ear-' + p.id)} className="flex min-h-[78px] w-full items-center gap-4 py-2 text-left disabled:opacity-55">
            <span className="flex w-[112px] flex-none items-center justify-center gap-2.5 rounded-2xl bg-mist py-3 text-jade-deep"><Side p={p} s="a" /><Side p={p} s="b" /></span>
            <span className="min-w-0 flex-1"><b className="block leading-tight">{p.kind === 'tone' ? `${p.a.slice(0, 3)} or ${p.b.slice(0, 3)} tone` : `${p.a} or ${p.b}`}</b><span className="block text-[.98rem] leading-snug text-soft">{e ? `Last time ${Math.round(e.last * 10)} of 10` : p.tip}</span></span></button></li>) })}</ul></section>)}
    </main>
  )
}

export function Ear({ id }: { id: string }) {
  const p = earPairs.find((x) => x.id === id), voice = useVoice((s) => s.status)
  const record = useStore((s) => s.recordEar), finish = useStore((s) => s.finishPractice), clear = useStore((s) => s.clearNewBadges)
  const [phase, setPhase] = useState<'intro' | 'drill' | 'end'>('intro'), [round, setRound] = useState(0), [res, setRes] = useState<{ right: number; xp: number } | null>(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const steps = useMemo<Step[]>(() => (p ? earDrill(p, Math.random).map((q) => ({ kind: 'ask', q })) : []), [p, round])
  // Two pairs to compare before starting, chosen once so they don't change under a finger.
  const shown = useMemo(() => (p ? earSyllables(p).sort(() => Math.random() - 0.5).slice(0, 3) : []), [p])
  if (!p) return <Missing />
  const exit = () => { clear(); go('ear') }
  if (phase === 'drill') return <Session key={round} steps={steps} title="Ear trainer" noRetry onExit={exit} onDone={(r: SessionResult) => { const right = Math.round(r.credit), xp = right * 2; record(p.id, right, r.total); finish({ ...r, missed: [], seen: [] }, xp); setRes({ right, xp }); setPhase('end') }} />
  const name = p.kind === 'tone' ? `${p.a.slice(0, 3)} or ${p.b.slice(0, 3)} tone` : `${p.a} or ${p.b}`
  const next = earPairs[(earPairs.indexOf(p) + 1) % earPairs.length]
  return (
    <main className="mx-auto max-w-[560px] px-5 pb-44">
      <header className="flex items-center gap-2 pb-3 safe-t"><button type="button" className="icon-btn -ml-2" aria-label="Back to the ear trainer" onClick={exit}><ArrowLeft size={26} /></button><p className="font-bold text-soft">Ear trainer</p></header>
      {phase === 'end' && res ? <>
        <h1 className="text-[2rem] font-extrabold leading-tight">{res.right} of 10 right</h1>
        <p className="mt-2 text-[1.1rem]">{res.right >= 9 ? 'You hear this one clearly.' : res.right >= 7 ? 'Mostly there. One more round will settle it.' : 'Close to guessing is where everyone starts. Compare the two below, slowly, then go again.'} You earned {res.xp} XP.</p>
        <div className="mt-5"><NewBadges /></div>
      </> : <><h1 className="text-[2rem] font-extrabold leading-tight">{name}</h1><p className="mt-2 text-[1.15rem]">{p.tip}</p></>}
      {voice === 'none' && <div className="mt-4"><VoiceNotice /></div>}
      <h2 className="mb-2 mt-6 font-bold">Compare them</h2>
      <ul className="flex flex-col gap-3">{shown.map((x) => <li key={x.a.z + x.a.n} className="card flex items-center gap-2 p-3">{[x.a, x.b].map((y) => <button key={y.z + y.n} type="button" onClick={() => void say(y.say)} aria-label={`Hear ${sylText(y.z, y.n)}`} className="flex min-h-[64px] flex-1 items-center justify-center rounded-2xl bg-mist"><span className="zh text-[1.7rem] leading-none text-jade-deep">{sylText(y.z, y.n)}</span></button>)}
        <button type="button" className="link flex-none px-2" onClick={() => void sayAll([{ text: x.a.say }, { text: x.b.say }], () => {})}>Both</button></li>)}</ul>
      <Dock><div className="flex flex-col gap-2">{phase === 'end' ? <><Btn data-primary="" onClick={() => { clear(); setRound(round + 1); setPhase('drill') }}>Go again</Btn><Btn look="line" onClick={() => { clear(); go('ear-' + next.id, true) }}>Next pair <ArrowRight size={20} /></Btn></> : <Btn data-primary="" disabled={voice === 'none'} onClick={() => setPhase('drill')}>Start ten questions</Btn>}</div></Dock>
    </main>
  )
}
