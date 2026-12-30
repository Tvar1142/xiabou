import { Check, ChevronDown, FastForward, Lock, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { categories, conversations, lessons, levels } from '../lib/content'
import { go } from '../lib/route'
import { places } from '../lib/place'
import { addedBehind, currentLevel, lessonState, levelProgress, nextLesson, type LessonState } from '../lib/stats'
import { PASS, useStore } from '../lib/store'
import type { Lesson } from '../lib/types'
import { levelScene, Scene } from '../components/scenes'
import { Bar, Btn, Pic, Sheet } from '../components/ui'

const glyph = (l: Lesson): { zh?: string; pic?: string } => {
  switch (l.type) {
    case 'zhuyin': return { zh: l.symbols[0] }
    case 'tones': return { zh: 'ˇ' }
    case 'blend': return { zh: '拼' }
    case 'joined': return { zh: 'ㄧㄢ' }
    case 'characters': return { zh: l.chars[0] }
    case 'components': return { zh: l.ids[0] }
    case 'words': return { pic: categories.find((c) => c.id === l.category)!.icon }
    case 'phrases': return { pic: 'speech-balloon' }
    case 'grammar': return { zh: '法' }
    case 'sentences': return { zh: '句' }
    case 'conversation': return { pic: conversations.find((c) => c.id === l.ref)!.icon }
    case 'reading': return { pic: 'open-book' }
    case 'checkpoint': return { pic: 'triangular-flag' }
  }
}
// The trail winds: each stone sits a little to the side of the last.
const SHIFT = [0, 34, 58, 64, 46, 16]
const ROW = 92, STONE = 66

export function Learn() {
  const s = useStore()
  const cur = currentLevel(s), next = nextLesson(s)
  const added = new Set(addedBehind(s).map((x) => x.id)), left = new Map(places().map((x) => [x.id, x]))
  const [openLv, setOpenLv] = useState<number>(cur.id)
  const [ask, setAsk] = useState<Lesson | null>(null)
  const here = useRef<HTMLLIElement>(null)
  useEffect(() => { here.current?.scrollIntoView({ block: 'center' }) }, [])
  const tap = (l: Lesson, st: LessonState) => (st === 'locked' ? setAsk(l) : go('lesson-' + l.id))
  return (
    <div className="mx-auto max-w-[680px] pb-8 min-[900px]:pt-6">
      <header className="flex items-end justify-between gap-3 px-4 pb-4 safe-t"><h1 className="text-[1.9rem] font-extrabold leading-tight">Your path</h1><button type="button" className="link" onClick={() => go('chart')}>Zhuyin chart</button></header>
      {added.size > 0 && <p className="mx-4 mb-4 rounded-2xl bg-blush px-4 py-3">{added.size === 1 ? 'A new lesson was' : `${added.size} new lessons were`} added earlier on the path. Try {added.size === 1 ? 'it' : 'them'} any time. Your place hasn’t moved.</p>}
      <div className="flex flex-col gap-4 px-4">
        {levels.map((lv, li) => {
          const p = levelProgress(s, lv.id), on = openLv === lv.id
          return (
            <section key={lv.id} className="overflow-hidden rounded-[24px] bg-paper shadow-[var(--shadow)]">
              <h2><button type="button" aria-expanded={on} onClick={() => setOpenLv(on ? 0 : lv.id)} className="block w-full text-left">
                <Scene name={levelScene[li]} className={on ? 'h-[150px]' : 'h-[84px]'} />
                <span className="flex items-center gap-3 px-5 pt-3 pb-1"><span className="min-w-0 flex-1"><span className="block text-[1.35rem] font-extrabold leading-tight">Level {lv.id}: {lv.en}</span><span className="block text-soft"><span className="zh">{lv.zh}</span></span></span><ChevronDown size={24} className={`flex-none text-soft transition-transform ${on ? 'rotate-180' : ''}`} /></span>
              </button></h2>
              <div className="flex items-center gap-3 px-5 pb-4"><Bar value={p.done / p.total} label={`Level ${lv.id} progress`} className="flex-1" /><span className="text-[.95rem] text-soft tabular-nums">{p.done} of {p.total}</span></div>
              {on && <div className="px-5 pb-5">
                <p className="mb-3 text-soft">{lv.goal}</p>
                {lv.id === 8 && <p className="mb-3 rounded-2xl bg-mist px-4 py-2.5">This level has three longer texts today. It’s built to grow: more readings can be added to the library later.</p>}
                <ol className="relative" style={{ height: lv.lessons.length * ROW }}>
                  <svg aria-hidden="true" className="absolute left-0 top-0" width={STONE + 70} height={lv.lessons.length * ROW}>
                    <path d={trail(lv.lessons.length)} fill="none" stroke="var(--sage)" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 13" />
                  </svg>
                  {lv.lessons.map((l, i) => {
                    const idx = lessons.indexOf(l), st = lessonState(s, idx), g = glyph(l), isNext = next?.id === l.id
                    const rec = s.lessons[l.id]
                    return (
                      <li key={l.id} ref={isNext ? here : undefined} className="absolute left-0 right-0" style={{ top: i * ROW, height: ROW }}>
                        <button type="button" onClick={() => tap(l, st)} className="group flex h-full w-full items-center gap-4 text-left" style={{ paddingLeft: SHIFT[i % SHIFT.length] }}>
                          <span className={`relative grid flex-none place-items-center transition-transform group-active:scale-95 ${stone(st, isNext)}`} style={{ width: STONE, height: STONE - 4, borderRadius: PEBBLE[i % PEBBLE.length] }}>
                            {g.zh ? <span className="zh text-[1.75rem] leading-none">{g.zh}</span> : <Pic pic={g.pic!} size={34} />}
                            {st !== 'open' && <span className={`absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full ${st === 'locked' ? 'bg-line text-soft' : 'bg-paper text-jade-deep shadow-[var(--shadow)]'}`}>{st === 'locked' ? <Lock size={13} /> : st === 'skipped' ? <FastForward size={13} /> : <Check size={15} strokeWidth={3} />}</span>}
                          </span>
                          <span className="min-w-0 flex-1"><span className={`block text-[1.12rem] font-bold leading-tight ${st === 'locked' ? 'text-soft' : ''}`}>{l.title}</span><span className="block truncate text-[.98rem] text-soft">{left.has(l.id) ? `Stopped at step ${left.get(l.id)!.step} of ${left.get(l.id)!.of}` : st === 'passed' ? `Best ${Math.round(rec.best * 100)}%` : st === 'skipped' ? 'Skipped' : st === 'tested' ? 'Tested out' : rec?.how === 'tried' ? `${Math.round(rec.best * 100)}%, needs ${Math.round((l.pass ?? PASS) * 100)}%` : l.sub}</span></span>
                          {isNext ? <span className="flex-none rounded-full bg-terra px-3.5 py-1.5 font-bold text-on-terra">{left.has(l.id) ? 'Continue' : rec ? 'Retry' : 'Start'}</span> : added.has(l.id) && <span className="flex-none rounded-full bg-blush px-3 py-1 font-bold text-terra">New</span>}
                        </button>
                      </li>
                    )
                  })}
                </ol>
              </div>}
            </section>
          )
        })}
        <Btn look="line" onClick={() => go('placement')}>Already speak Mandarin? Take the placement test</Btn>
      </div>
      <Sheet open={!!ask} onClose={() => setAsk(null)} title="Lesson locked">{ask && <>
        <h2 className="pr-12 text-[1.5rem] font-extrabold leading-tight">{ask.title}</h2>
        <p className="mt-2">This opens once you pass the lesson before it, usually with 80%. You can also jump straight here. Lessons you pass over will be marked as skipped, and you can go back to them any time.</p>
        <div className="mt-5 flex flex-col gap-2">{next && next.id !== ask.id && <Btn onClick={() => { setAsk(null); go('lesson-' + next.id) }}><Play size={19} /> Do “{next.title}” first</Btn>}<Btn look="line" onClick={() => { s.skipTo(ask.id); const id = ask.id; setAsk(null); go('lesson-' + id) }}><FastForward size={19} /> Skip ahead to this lesson</Btn></div>
      </>}</Sheet>
    </div>
  )
}
const PEBBLE = ['48% 52% 46% 54% / 54% 48% 52% 46%', '52% 48% 55% 45% / 46% 54% 46% 54%', '46% 54% 50% 50% / 52% 46% 54% 48%', '54% 46% 48% 52% / 48% 52% 50% 50%']
const stone = (st: LessonState, next: boolean) => next ? 'bg-paper text-terra border-[4px] border-terra' : st === 'passed' || st === 'tested' ? 'bg-jade text-on-jade' : st === 'skipped' ? 'border-[3px] border-dashed border-sage bg-paper text-jade-deep' : st === 'open' ? 'border-[3px] border-jade bg-paper text-jade-deep' : 'bg-mist text-soft'
function trail(n: number) {
  const p = Array.from({ length: n }, (_, i) => [SHIFT[i % SHIFT.length] + STONE / 2, i * ROW + ROW / 2])
  return p.map(([x, y], i) => (i === 0 ? `M${x} ${y}` : `C${p[i - 1][0]} ${y - ROW / 2} ${x} ${y - ROW / 2} ${x} ${y}`)).join('')
}
