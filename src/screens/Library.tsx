import { ArrowRight, Check, ClipboardPaste, Clock } from 'lucide-react'
import { useState } from 'react'
import { conversations, lessonById, readingCoverage, readings, readingSrcs } from '../lib/content'
import { go } from '../lib/route'
import { knownIds, nextTale, taleOpen } from '../lib/stats'
import { useStore } from '../lib/store'
import { hanChars } from '../lib/tokens'
import { Scene } from '../components/scenes'
import { Chip, Pic } from '../components/ui'
import { TALE } from './Tales'

const SCENE: Record<string, string> = { 'Short story': 'tea', 'Everyday experience': 'shop', 'Street signs': 'street', 'Restaurant menu': 'shop', 'Text messages': 'mrt', Diary: 'peak', 'Taiwanese culture': 'temple', 'Beginner news': 'mrt', 'Longer story': 'market', 'Everyday notice': 'street' }
const vocabLevel = (pct: number) => (pct >= 0.8 ? 'Mostly course vocabulary' : pct >= 0.65 ? 'Some new words' : 'Many new words')

export function Library() {
  const s = useStore(), known = knownIds(s), tale = nextTale(s)
  const [f, setF] = useState<'all' | 'easy' | 'mid' | 'hard' | 'talk'>('all')
  // Course coverage tells how much of a text the lessons prepare you for.
  const course = new Set([...useStore.getState() ? COURSE : []])
  const rows = readings.map((r, i) => {
    const src = readingSrcs(r), n = src.flatMap(hanChars).length
    return { r, n, min: Math.max(1, Math.round(n / 45)), band: r.level === 8 ? 'hard' : i < 5 ? 'easy' : 'mid', mine: readingCoverage(src, known).pct, vocab: readingCoverage(src, course).pct }
  }).filter((x) => f === 'all' || x.band === f)
  return (
    <div className="mx-auto max-w-[860px] px-4 pb-8 min-[900px]:pt-6">
      <header className="pb-3 safe-t"><h1 className="text-[1.9rem] font-extrabold leading-tight">Library</h1><p className="text-soft">Everything here is open. Texts get longer and help fades as you go down.</p></header>
      <button type="button" onClick={() => go(tale && taleOpen(s, tale) ? 'tale-' + tale.id : 'tales')} className="card mb-3 flex min-h-[92px] w-full items-center gap-4 px-5 py-3 text-left"><span className="grid size-14 flex-none place-items-center rounded-2xl bg-mist text-jade-deep"><Pic pic="cat" size={36} /></span><span className="min-w-0 flex-1"><b className="block text-[1.15rem] leading-tight">{TALE.en}</b><span className="text-soft">{!tale ? 'You’ve read all 12 episodes. Read them again.' : taleOpen(s, tale) ? `Episode ${tale.id} is ready` : `Episode ${tale.id} opens after “${lessonById.get(tale.after)!.title}”`}</span></span></button>
      <div className="mb-3 text-right"><button type="button" className="link" onClick={() => go('tales')}>All 12 episodes</button></div>
      <button type="button" onClick={() => go('mine')} className="mb-5 flex min-h-[84px] w-full items-center gap-4 rounded-[22px] bg-blush px-5 py-3 text-left"><ClipboardPaste size={30} className="flex-none text-terra" /><span className="min-w-0 flex-1"><b className="block text-[1.15rem] leading-tight">Read your own text</b><span className="text-soft">Paste a message or a menu and get Zhuyin and meanings.</span></span><ArrowRight size={22} className="flex-none text-terra" /></button>
      <div className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Difficulty">{([['all', 'All'], ['easy', 'Easy'], ['mid', 'Medium'], ['hard', 'Without help'], ['talk', 'Conversations']] as const).map(([v, l]) => <Chip key={v} on={f === v} onClick={() => setF(v)}>{l}</Chip>)}</div>
      {f !== 'talk' && <ul className="mt-4 grid gap-4 min-[620px]:grid-cols-2">{rows.map(({ r, n, min, band, mine, vocab }) => { const rec = s.lessons['r-' + r.id]; return (
        <li key={r.id}><button type="button" onClick={() => go('lesson-r-' + r.id)} className="card flex h-full w-full flex-col overflow-hidden text-left">
          <span className="relative block"><Scene name={r.id === 'little-steps' ? 'summit' : r.id === 'mid-autumn' ? 'market' : SCENE[r.kind]} className="h-[104px]" />{rec?.how === 'passed' && <span className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-jade text-on-jade"><Check size={20} strokeWidth={3} aria-label="Finished" /></span>}</span>
          <span className="flex flex-1 flex-col gap-0.5 px-4 pb-4 pt-3"><span className="zh text-[1.5rem] leading-snug">{r.zh}</span><b className="leading-tight">{r.en}</b><span className="text-soft">{r.blurb}</span>
            <span className="mt-auto flex flex-wrap items-center gap-x-3 pt-2 text-[.95rem] text-soft"><span className="inline-flex items-center gap-1"><Clock size={15} />{min} min</span><span>{band === 'easy' ? 'Easy' : band === 'mid' ? 'Medium' : 'Without help'}</span><span>{n} characters</span></span>
            <span className="text-[.95rem] text-soft">{vocabLevel(vocab)}{mine > 0 && <>. You’ve studied <b className="text-ink">{Math.round(mine * 100)}%</b></>}</span></span>
        </button></li>) })}</ul>}
      {(f === 'all' || f === 'talk') && <section className={f === 'all' ? 'mt-8' : 'mt-3'}>{f === 'all' && <h2 className="mb-1 text-[1.3rem] font-extrabold">Conversations</h2>}
        <ul className="grid gap-x-8 min-[620px]:grid-cols-2">{conversations.map((c) => <li key={c.id} className="border-b border-line"><button type="button" onClick={() => go('lesson-d-' + c.id)} className="flex min-h-[78px] w-full items-center gap-4 py-2 text-left"><span className="grid size-14 flex-none place-items-center rounded-2xl bg-mist text-jade-deep"><Pic pic={c.icon} size={34} /></span><span className="min-w-0 flex-1"><b className="block leading-tight">{c.en}</b><span className="zh text-soft">{c.zh}</span></span>{s.lessons['d-' + c.id]?.how === 'passed' && <Check size={20} className="text-jade" aria-label="Finished" />}</button></li>)}</ul></section>}
    </div>
  )
}
import { charItems, phraseItems, vocabItems } from '../lib/content'
const COURSE = [...charItems, ...vocabItems, ...phraseItems].map((i) => i.id)
