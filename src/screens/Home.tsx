import { ArrowRight, Check, Flame, Settings as Cog } from 'lucide-react'
import { levelOf, levels, lessons } from '../lib/content'
import { places } from '../lib/place'
import { go } from '../lib/route'
import { currentLevel, daysStudied, lessonState, levelProgress, streakInfo, todayPlan, totals, week, type Plan } from '../lib/stats'
import { useStore } from '../lib/store'
import { RealLife } from '../components/real'
import { Scene } from '../components/scenes'
import { Bar, Btn, Ring } from '../components/ui'
import { useWord } from '../components/word'
import { Cells } from '../components/zh'
import { NewBadges } from './Lesson'

const greeting = () => { const h = new Date().getHours(); return h >= 5 && h < 11 ? '早安' : h >= 11 && h < 18 ? '午安' : '晚安' }

export function Home() {
  const s = useStore(), now = Date.now(), open = useWord()
  const t = totals(s, now), w = week(s, now), level = currentLevel(s), lp = levelProgress(s, level.id), plan = todayPlan(s, now), st = streakInfo(s.days, now), days = daysStudied(s.days)
  const goal = s.settings.goal, sec = t.today?.sec ?? 0, min = Math.floor(sec / 60)
  const hi = greeting()
  return (
    <div className="pb-8">
      <div className="relative">
        <Scene name="home" className="h-[clamp(230px,36dvh,340px)] min-[900px]:mt-6 min-[900px]:rounded-[28px]" />
        <button type="button" onClick={() => go('prefs')} aria-label="Settings" className="icon-btn absolute right-3 top-[max(.6rem,env(safe-area-inset-top))] bg-paper/80 min-[900px]:hidden"><Cog size={23} /></button>
        <button type="button" onClick={() => open(hi)} aria-label={`${hi}. Tap to see what it means`} className="absolute left-5 top-[max(1.2rem,env(safe-area-inset-top))] rounded-[4px] shadow-[var(--shadow)] min-[900px]:top-12 min-[900px]:left-8"><Cells word={hi} size={76} zhuyin /></button>
      </div>
      <div className="relative z-10 -mt-7 px-4 min-[900px]:px-0">
        <Today plan={plan} />
      </div>
      <div className="mt-6 grid gap-6 px-4 min-[900px]:grid-cols-2 min-[900px]:px-8">
        <div className="flex flex-col gap-6">
          <NewBadges />
          <section className="flex items-center gap-5" aria-label="Streak and minutes">
            <Ring value={sec / (goal * 60)} label={`${min} of ${goal} minutes today`}><span className="text-[1.6rem] font-extrabold tabular-nums">{min}</span><span className="block text-[.85rem] text-soft">of {goal} min</span></Ring>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-[1.3rem] font-extrabold leading-tight"><Flame size={24} className={t.streak ? 'text-terra' : 'text-sage'} />{t.streak === 0 ? (days ? 'Start a new streak today' : 'No streak yet') : t.streak === 1 ? '1 day streak' : `${t.streak} day streak`}</p>
              {st.rested && <p className="mt-0.5 font-medium">Yesterday was a rest day. Your streak is safe.</p>}
              <p className="mt-0.5 text-soft">{sec >= goal * 60 ? 'Today’s goal is done.' : t.today?.lessons || t.today?.reviews || t.today?.reads ? `${Math.max(1, Math.ceil(goal - sec / 60))} more ${Math.ceil(goal - sec / 60) === 1 ? 'minute' : 'minutes'} to reach today’s goal.` : 'Finish a lesson, a review or a story to count today.'}{days > 1 && ` ${days} days studied in all.`}</p>
            </div>
          </section>
        </div>
        <div className="flex flex-col gap-6">
          <section><div className="mb-2 flex items-baseline justify-between gap-3"><h2 className="text-[1.15rem] font-bold">Level {level.id} of {levels.length}: {level.en}</h2><span className="flex-none text-soft tabular-nums">{lp.done} of {lp.total}</span></div><Bar value={lp.done / lp.total} label="Level progress" /></section>
          <WeekBars w={w} goal={goal} />
          <RealLife />
          <Btn look="plain" className="w-full" onClick={() => go('progress')}>See all progress</Btn>
        </div>
      </div>
      <p className="sr-only">{lessons.filter((_, i) => lessonState(s, i) === 'open').length} lessons open</p>
    </div>
  )
}

/** One clear thing to do next, and the short list it belongs to. */
function Today({ plan: p }: { plan: Plan }) {
  const left = p.lesson && places().find((x) => x.id === p.lesson!.id)
  const rows: { done: boolean; what: string; sub: string; to: string; go: string }[] = []
  if (p.cards || !p.cardsDone) rows.push({ done: false, what: `${p.cards} ${p.cards === 1 ? 'review' : 'reviews'}`, sub: 'Cards you’re about to forget', to: 'cards-today', go: `Review ${p.cards} ${p.cards === 1 ? 'card' : 'cards'}` })
  else if (p.reviewed) rows.push({ done: true, what: `${p.reviewed} ${p.reviewed === 1 ? 'review' : 'reviews'}`, sub: 'Done for today', to: 'practice', go: '' })
  if (p.lesson) rows.push({ done: p.lessonDone, what: p.lessonDone ? 'One lesson' : p.lesson.title, sub: p.lessonDone ? `Next: ${p.lesson.title}` : left ? `Level ${levelOf.get(p.lesson.id)!.id}. You stopped at step ${left.step} of ${left.of}.` : `Level ${levelOf.get(p.lesson.id)!.id}, ${levelOf.get(p.lesson.id)!.en}. ${p.lesson.sub}`, to: 'lesson-' + p.lesson.id, go: left ? 'Continue the lesson' : 'Start the lesson' })
  if (p.tale) rows.push({ done: p.taleDone, what: p.taleDone ? 'One short read' : `Story, episode ${p.tale.id}`, sub: p.taleDone ? `Next: episode ${p.tale.id}` : p.tale.en, to: 'tale-' + p.tale.id, go: `Read episode ${p.tale.id}` })
  const next = rows.find((r) => !r.done), more = rows.find((r) => r.to.startsWith('lesson')) ?? rows[0]
  return (
    <section className="rounded-[24px] bg-jade p-5 text-on-jade shadow-[var(--shadow)] min-[900px]:mx-8" aria-label="Today">
      <h1 className="text-[1.75rem] font-extrabold leading-tight">{!p.lesson && !rows.length ? 'You’ve finished every lesson' : !next ? 'Done for today' : p.back ? 'Welcome back. Let’s start small.' : 'Today'}</h1>
      {rows.length > 0 ? <ul className="mt-2">{rows.map((r) => <li key={r.to}><button type="button" onClick={() => go(r.to)} className="flex min-h-[60px] w-full items-center gap-3 py-1.5 text-left"><span className={`grid size-7 flex-none place-items-center rounded-full border-2 border-current ${r === next ? '' : 'opacity-70'}`}>{r.done && <Check size={17} strokeWidth={3} aria-label="Done" />}</span><span className="min-w-0 flex-1"><b className="block text-[1.15rem] leading-tight">{r.what}</b><span className="block leading-snug opacity-85">{r.sub}</span></span></button></li>)}</ul>
        : <p className="opacity-90">Keep your reviews going and reread the library without help.</p>}
      {next ? <button type="button" data-primary="" onClick={() => go(next.to)} className="btn mt-3 w-full bg-paper text-jade-deep min-[560px]:w-auto min-[560px]:px-10">{next.go} <ArrowRight size={21} /></button>
        : more ? <button type="button" onClick={() => go(more.to)} className="btn mt-3 w-full border-2 border-current min-[560px]:w-auto min-[560px]:px-10">Do a little more</button>
          : <button type="button" onClick={() => go('read')} className="btn mt-4 bg-paper text-jade-deep">Open the library</button>}
    </section>
  )
}

export function WeekBars({ w, goal }: { w: ReturnType<typeof week>; goal: number }) {
  const top = Math.max(goal * 60, ...w.days.map((d) => d.day?.sec ?? 0))
  return (
    <section aria-label="This week">
      <div className="flex items-baseline justify-between gap-3"><h2 className="text-[1.15rem] font-bold">Last 7 days</h2><span className="text-soft tabular-nums">{w.minutes} {w.minutes === 1 ? 'minute' : 'minutes'}</span></div>
      <div className="relative mt-3 grid h-[92px] grid-cols-7 items-end gap-2" role="img" aria-label={w.days.map((d) => `${label(d.key)}: ${Math.round((d.day?.sec ?? 0) / 60)} minutes`).join(', ')}>
        <div className="absolute inset-x-0 border-t border-dashed border-sage" style={{ bottom: `${(goal * 60 / top) * 100}%` }} />
        {w.days.map((d) => { const sec = d.day?.sec ?? 0; return <div key={d.key} className={`relative rounded-t-[6px] ${sec >= goal * 60 ? 'bg-jade' : sec ? 'bg-sage' : 'bg-line'}`} style={{ height: sec ? `${Math.max(5, (sec / top) * 100)}%` : '3px' }} /> })}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-2 text-center text-[.9rem] text-soft">{w.days.map((d, i) => <span key={d.key} className={i === 6 ? 'font-bold text-ink' : ''}>{i === 6 ? 'Today' : label(d.key)}</span>)}</div>
      <p className="mt-2 text-soft">{w.lessons} {w.lessons === 1 ? 'lesson' : 'lessons'}, {w.reviews} {w.reviews === 1 ? 'review' : 'reviews'}, {w.items} new {w.items === 1 ? 'item' : 'items'}. The dashed line is your daily goal.</p>
    </section>
  )
}
const label = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short' }) }
