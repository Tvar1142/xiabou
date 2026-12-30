import { Search, X } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { entryOf, loadBig, register, searchBig, type Big } from '../lib/bigdict'
import { charBy, lexicon } from '../lib/content'
import { go } from '../lib/route'
import { allWords, search } from '../lib/search'
import { isMastered } from '../lib/srs'
import { useStore } from '../lib/store'
import { Btn, Chip, Speak } from '../components/ui'
import { useWord } from '../components/word'
import { Reading, Zh } from '../components/zh'

const STEP = 40
export function Dictionary() {
  const [q, setQ] = useState(''), dq = useDeferredValue(q), [f, setF] = useState<'all' | 'mine' | 'chars'>('all'), [n, setN] = useState(STEP)
  const cards = useStore((s) => s.cards), saved = useStore((s) => s.mine), english = useStore((s) => s.settings.english), open = useWord()
  const cardOf = (k: string) => cards['c:' + k] ?? cards['w:' + k]
  const list = useMemo(() => [...(dq.trim() ? search(dq).map((h) => h.key) : allWords), ...Object.keys(saved).filter((k) => f !== 'chars' && (!dq.trim() || k.includes(dq.trim())))].filter((k) => f === 'all' || (f === 'chars' ? charBy.has(k) : !!cardOf(k))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dq, f, cards, saved])
  // The big dictionary is only fetched once someone searches.
  const [big, setBig] = useState<Big | null>(null), asking = !!dq.trim()
  useEffect(() => { if (asking && !big) loadBig().then(setBig, () => {}) }, [asking, big])
  const more = useMemo(() => (big && asking && f === 'all' ? searchBig(dq, big).filter((k) => !list.includes(k)) : []), [big, asking, dq, f, list])
  const show = (k: string) => { const e = big && entryOf(k, big); if (e) register(k, e); open(k) }
  return (
    <div className="mx-auto max-w-[680px] px-4 pb-8 min-[900px]:pt-6">
      <header className="flex items-end justify-between gap-3 pb-3 safe-t"><h1 className="text-[1.9rem] font-extrabold leading-tight">Dictionary</h1><button type="button" className="link" onClick={() => go('chart')}>Zhuyin chart</button></header>
      <div className="sticky top-0 z-10 -mx-4 bg-bg px-4 pb-3 pt-1">
        <div className="relative"><Search size={21} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-soft" />
          <input id="dict-search" type="search" value={q} onChange={(e) => { setQ(e.target.value); setN(STEP) }} placeholder="water, 水, ㄕㄨㄟ, shui" aria-label="Search in English, Chinese, Zhuyin or Pinyin" autoComplete="off" autoCapitalize="none" spellCheck={false}
            className="h-14 w-full rounded-[18px] border-2 border-line bg-paper pl-12 pr-12 text-[1.15rem] outline-none focus:border-jade [&::-webkit-search-cancel-button]:hidden" />
          {q && <button type="button" className="icon-btn absolute right-1 top-1.5" aria-label="Clear search" onClick={() => setQ('')}><X size={20} /></button>}</div>
        <div className="mt-2 flex gap-2">{([['all', 'All words'], ['mine', 'Learned'], ['chars', 'Characters']] as const).map(([v, l]) => <Chip key={v} on={f === v} onClick={() => { setF(v); setN(STEP) }}>{l}</Chip>)}</div>
      </div>
      {(list.length > 0 || !more.length) && <p className="py-1 text-soft" aria-live="polite">{list.length} {asking ? (list.length === 1 ? 'course word' : 'course words') : list.length === 1 ? 'entry' : 'entries'}</p>}
      {list.length === 0 && more.length > 0 ? null : list.length === 0 && asking && !big && f === 'all' ? <p className="rounded-2xl bg-mist px-5 py-6">Looking in the big dictionary…</p> : list.length === 0 ? <div className="rounded-2xl bg-mist px-5 py-6">{f === 'mine' && !q ? <><p className="font-bold">Nothing learned yet</p><p>Words appear here once you finish a lesson or add them to your reviews.</p><Btn className="mt-3" onClick={() => go('learn')}>Go to your path</Btn></> : <><p className="font-bold">No match for “{q}”</p><p>Try a shorter word, another English word, or leave out the tones.</p></>}</div>
        : <ul className="divide-y divide-line border-y border-line">{list.slice(0, n).map((k) => { const c = cardOf(k); return (
          <li key={k} className="flex items-center gap-2 py-1.5"><button type="button" onClick={() => open(k)} className="flex min-h-[60px] min-w-0 flex-1 items-center gap-4 text-left"><Zh src={k} size={1.7} zhuyin={false} pinyin={false} /><span className="min-w-0 flex-1"><Reading py={lexicon[k].py} size={1.02} />{english && <span className="block leading-snug text-soft">{lexicon[k].en}</span>}</span>{c && <span className={`flex-none rounded-full px-2.5 py-0.5 text-[.88rem] font-bold ${isMastered(c) ? 'bg-jade text-on-jade' : 'bg-mist text-jade-deep'}`}>{isMastered(c) ? 'Mastered' : 'Learning'}</span>}</button><Speak text={charBy.get(k)?.say ?? k} label={`Listen to ${k}`} /></li>) })}</ul>}
      {list.length > n && <Btn look="plain" className="mt-4 w-full" onClick={() => setN(n + STEP)}>Show more</Btn>}
      {more.length > 0 && big && <section className={list.length ? 'mt-8' : 'mt-2'}><h2 className="text-[1.25rem] font-extrabold leading-tight">Beyond the course</h2><p className="mb-2 text-soft">From CC-CEDICT, with Taiwanese readings.</p>
        <ul className="divide-y divide-line border-y border-line">{more.map((k) => <li key={k} className="flex items-center gap-2 py-1.5"><button type="button" onClick={() => show(k)} className="flex min-h-[60px] min-w-0 flex-1 items-center gap-4 text-left"><span className="zh flex-none text-[1.6rem] leading-tight">{k}</span><span className="min-w-0 flex-1"><Reading py={big[k][0]} size={1.02} />{english && <span className="block leading-snug text-soft">{big[k][1]}</span>}</span></button><Speak text={k} label={`Listen to ${k}`} /></li>)}</ul></section>}
    </div>
  )
}
