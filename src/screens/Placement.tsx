import { ArrowRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { levels } from '../lib/content'
import { lessonsThrough, placementStages } from '../lib/practice'
import { go } from '../lib/route'
import { nextLesson } from '../lib/stats'
import { PASS, useStore } from '../lib/store'
import { Dock, Session } from '../components/session'
import { Scene } from '../components/scenes'
import { Btn } from '../components/ui'

/** Four short stages. Passing one tests out of the levels it covers; the test stops at the first miss of 80%. */
export function Placement() {
  const stages = useMemo(() => placementStages(Math.random), [])
  const [at, setAt] = useState(-1), [through, setThrough] = useState(0), [end, setEnd] = useState(false), [pct, setPct] = useState(0)
  const testOut = useStore((s) => s.testOut), started = useStore((s) => s.started), begin = useStore((s) => s.begin), goal = useStore((s) => s.settings.goal), clear = useStore((s) => s.clearNewBadges)
  const state = useStore()
  const stop = (lv: number) => { if (lv) testOut(lessonsThrough(lv)); if (!started) begin(goal); setEnd(true) }
  if (end) {
    const next = nextLesson(state), lv = levels.find((l) => l.id === through + 1) ?? levels[levels.length - 1]
    return <Page scene={through >= 5 ? 'market' : 'peak'}>
      <h1 className="text-[2rem] font-extrabold leading-tight">{through === 0 ? 'Start from the first step' : `Start at Level ${lv.id}: ${lv.en}`}</h1>
      <p className="mt-2 text-[1.1rem]">{through === 0 ? 'Zhuyin is the key to everything after it, and if you already speak Mandarin it goes fast.' : `You already know what ${through === 1 ? 'Level 1 teaches' : `Levels 1 to ${through} teach`}. Those items are in your reviews, spread over the next two weeks, so gaps will show themselves.`}{pct > 0 && ` Your last section came to ${pct}%.`}</p>
      <Dock><div className="flex flex-col gap-2">{next && <Btn data-primary="" onClick={() => { clear(); go('lesson-' + next.id, true) }}>Begin {next.title} <ArrowRight size={20} className="flex-none" /></Btn>}<Btn look="line" onClick={() => { clear(); go('home', true) }}>Go to home</Btn></div></Dock>
    </Page>
  }
  if (at < 0) return <Page scene="tea">
    <h1 className="text-[2rem] font-extrabold leading-tight">Placement test</h1><p className="mt-2 text-[1.1rem]">For people who speak some Mandarin but can’t read it yet. Up to four short sections. It ends as soon as a section gets hard.</p>
    <ol className="mt-5 divide-y divide-line border-y border-line">{stages.map((s) => <li key={s.id} className="py-3"><b className="block leading-tight">{s.title}</b><span className="text-soft">{s.about}</span></li>)}</ol>
    <Dock><div className="flex flex-col gap-2"><Btn data-primary="" onClick={() => setAt(0)}>Start the test</Btn><Btn look="line" onClick={() => go(started ? 'learn' : 'home')}>Not now</Btn></div></Dock>
  </Page>
  const st = stages[at]
  return <Session key={st.id} title={st.title} steps={st.questions.map((q) => ({ kind: 'ask', q }))} noRetry onExit={() => stop(through)} onDone={(r) => {
    const acc = r.total ? r.credit / r.total : 0; setPct(Math.round(acc * 100))
    if (acc < PASS) { stop(through); return }
    setThrough(st.unlocks)
    if (at + 1 < stages.length) setAt(at + 1); else { stop(st.unlocks) }
  }} />
}
function Page({ scene, children }: { scene: string; children: React.ReactNode }) {
  return <div className="mx-auto min-h-dvh max-w-[620px] pb-44"><div className="overflow-hidden min-[660px]:mt-6 min-[660px]:rounded-[26px]"><Scene name={scene} className="h-[30dvh] max-h-[260px]" /></div><main className="px-5 pt-6">{children}</main></div>
}
