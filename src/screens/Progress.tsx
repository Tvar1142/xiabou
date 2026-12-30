import { ArrowLeft } from 'lucide-react'
import { badges } from '../lib/badges'
import { characters, levels, symbols } from '../lib/content'
import { decks } from '../lib/practice'
import { go } from '../lib/route'
import { isMastered } from '../lib/srs'
import { bestStreak, daysStudied, levelProgress, readingEstimate, totals, week } from '../lib/stats'
import { useStore } from '../lib/store'
import { RealLife } from '../components/real'
import { Bar, Pic } from '../components/ui'
import { WeekBars } from './Home'

export function ProgressScreen() {
  const s = useStore(), t = totals(s, Date.now()), est = readingEstimate(s), w = week(s, Date.now())
  const facts: [string, string][] = [
    [String(t.chars), t.chars === 1 ? 'character learned' : 'characters learned'], [String(t.words), t.words === 1 ? 'word or phrase learned' : 'words and phrases learned'], [String(t.mastered), 'mastered'],
    [t.accuracy === null ? '–' : `${Math.round(t.accuracy * 100)}%`, 'of answers right'], [String(t.xp), 'XP earned'], [String(daysStudied(s.days)), daysStudied(s.days) === 1 ? 'day studied' : 'days studied'], [String(bestStreak(s.days)), bestStreak(s.days) === 1 ? 'day, longest streak' : 'days, longest streak'],
  ]
  return (
    <div className="mx-auto max-w-[760px] px-4 pb-10 min-[900px]:pt-6">
      <header className="flex items-center gap-2 pb-4 safe-t"><button type="button" className="icon-btn -ml-2" aria-label="Back to home" onClick={() => go('home')}><ArrowLeft size={26} /></button><h1 className="text-[1.9rem] font-extrabold leading-tight">Your progress</h1></header>
      <section className="rounded-[24px] bg-jade p-5 text-on-jade"><h2 className="text-[1.6rem] font-extrabold leading-tight">{est.label}</h2><p className="mt-1 text-[1.1rem]">You’ve studied {Math.round(est.pct * 100)}% of the characters printed in this library. {est.next}</p><p className="mt-2 opacity-85">An estimate based only on the texts in this app.</p></section>
      <dl className="mt-6 grid grid-cols-2 gap-x-6 min-[560px]:grid-cols-3">{facts.map(([n, l]) => <div key={l} className="flex flex-col-reverse border-b border-line py-3"><dt className="leading-tight text-soft">{l}</dt><dd className="text-[2rem] font-extrabold leading-tight tabular-nums">{n}</dd></div>)}</dl>
      <div className="mt-7"><RealLife /></div>
      <div className="mt-7"><WeekBars w={w} goal={s.settings.goal} /></div>
      <section className="mt-8"><h2 className="mb-2 text-[1.25rem] font-extrabold">Levels</h2><ul className="flex flex-col gap-3">{levels.map((l) => { const p = levelProgress(s, l.id); return <li key={l.id}><div className="flex justify-between gap-3"><span>{l.id}. {l.en}</span><span className="text-soft tabular-nums">{p.done} of {p.total}</span></div><Bar value={p.done / p.total} label={l.en} /></li> })}</ul></section>
      <section className="mt-8"><h2 className="text-[1.25rem] font-extrabold">Vocabulary</h2><p className="mb-2 text-soft">Mastered means you still knew it after three weeks or more.</p><ul className="divide-y divide-line border-y border-line">{decks.map((d) => { const c = d.items.map((i) => s.cards[i.id]).filter((x) => x?.reps); return <li key={d.id} className="flex items-center gap-3 py-2"><span className="flex-none text-jade-deep"><Pic pic={d.icon} size={26} /></span><span className="min-w-0 flex-1 leading-tight">{d.en}</span><span className="flex-none text-right text-[.98rem] text-soft tabular-nums">{c.length} of {d.items.length}, {c.filter(isMastered).length} mastered</span></li> })}</ul></section>
      <section className="mt-8"><h2 className="mb-3 text-[1.25rem] font-extrabold">Badges</h2><ul className="grid grid-cols-2 gap-3 min-[560px]:grid-cols-4">{badges.map((b) => { const at = s.badges[b.id]; return <li key={b.id} className={`flex flex-col items-center gap-1 rounded-[20px] p-4 text-center ${at ? 'bg-blush' : 'border-2 border-dashed border-line'}`}><span className={at ? 'text-terra' : 'text-sage opacity-60'}><Pic pic={b.icon} size={44} /></span><b className="leading-tight">{b.en}</b><span className="text-[.95rem] leading-tight text-soft">{at ? `Earned ${new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : b.how}</span></li> })}</ul></section>
      <p className="mt-6 text-soft">The course now has {symbols.length} symbols, {characters.length} taught characters and {t.vocabTotal} vocabulary words.</p>
    </div>
  )
}
