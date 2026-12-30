import { ArrowLeft, Check, Lock } from 'lucide-react'
import { useMemo, useState } from 'react'
import { episodes, lessonById } from '../lib/content'
import { authored, type Step } from '../lib/exercises'
import { go } from '../lib/route'
import { sfx } from '../lib/sfx'
import { taleOpen } from '../lib/stats'
import { useStore } from '../lib/store'
import { Dock, MissedList, Session } from '../components/session'
import { Btn, Pic } from '../components/ui'
import type { SessionResult } from '../lib/store'
import { Missing, NewBadges } from './Lesson'

export const TALE = { zh: '小黑有兩個家', en: 'Xiaohei Has Two Homes', about: 'A story in 12 short episodes about a cat with a secret. Each one uses only what you’ve been taught.' }

export function TaleList() {
  const s = useStore()
  return (
    <main className="mx-auto max-w-[680px] px-4 pb-10">
      <header className="flex items-center gap-2 pb-2 safe-t"><button type="button" className="icon-btn -ml-2" aria-label="Back to the library" onClick={() => go('read')}><ArrowLeft size={26} /></button><h1 className="text-[1.6rem] font-extrabold leading-tight">{TALE.en}</h1></header>
      <p className="zh text-[1.5rem]">{TALE.zh}</p><p className="mb-4 mt-1">{TALE.about}</p>
      <ol className="divide-y divide-line border-y border-line">{episodes.map((e) => { const read = !!s.tales[e.id], open = read || taleOpen(s, e); return (
        <li key={e.id}><button type="button" disabled={!open} onClick={() => go('tale-' + e.id)} className="flex min-h-[80px] w-full items-center gap-4 py-2.5 text-left">
          <span className={`grid size-14 flex-none place-items-center rounded-2xl ${open ? 'bg-blush text-terra' : 'bg-mist text-soft'}`}>{open ? <Pic pic={e.pic} size={34} /> : <Lock size={20} />}</span>
          <span className="min-w-0 flex-1"><b className={`block leading-tight ${open ? '' : 'text-soft'}`}>{e.id}. {open ? e.en : 'Episode ' + e.id}</b>{open ? <span className="zh text-soft">{e.zh.replace(/\s/g, '')}</span> : <span className="text-soft">Opens after the lesson “{lessonById.get(e.after)!.title}”</span>}</span>
          {read && <Check size={20} className="flex-none text-jade" aria-label="Read" />}</button></li>) })}</ol>
    </main>
  )
}

export function Tale({ id }: { id: number }) {
  const e = episodes.find((x) => x.id === id), finish = useStore((s) => s.finishTale), clear = useStore((s) => s.clearNewBadges)
  const [end, setEnd] = useState<SessionResult | null>(null)
  const steps = useMemo<Step[]>(() => (e ? [{ kind: 'teach', what: { t: 'story', s: e } }, { kind: 'ask', q: { ...authored({ q: e.q, options: e.options, a: e.a, why: e.why }, Math.random), text: { title: e.en, lines: e.lines.map((l) => l.zh) } } }] : []), [e])
  const s = useStore()
  if (!e || (!s.tales[e.id] && !taleOpen(s, e))) return <Missing />
  if (!end) return <Session steps={steps} title={e.en} onExit={() => go('tales')} onDone={(r) => { finish(e.id, r); sfx('done'); setEnd(r) }} />
  const next = episodes.find((x) => x.id === e.id + 1), open = next && (!!s.tales[next.id] || taleOpen(s, next))
  return (
    <main className="mx-auto max-w-[560px] px-5 pb-44 pt-20">
      <span className="grid size-24 place-items-center rounded-[28px] bg-blush text-terra"><Pic pic={e.pic} size={60} /></span>
      <h1 className="mt-5 text-[2rem] font-extrabold leading-tight">You read episode {e.id}</h1>
      <p className="mt-2 text-[1.1rem]">{!next ? 'That’s the whole story, in Chinese. Go back to episode 1 and see how easy it looks now.' : open ? 'The next one is open.' : `The next one opens after the lesson “${lessonById.get(next.after)!.title}”.`}</p>
      <div className="mt-5"><NewBadges /></div><div className="mt-5"><MissedList wrong={end.wrong ?? []} /></div>
      <Dock><div className="flex flex-col gap-2">{open && <Btn data-primary="" onClick={() => { clear(); go('tale-' + next.id, true) }}>Read episode {next.id}</Btn>}<Btn look={open ? 'line' : 'main'} onClick={() => { clear(); go('home') }}>Back home</Btn></div></Dock>
    </main>
  )
}
