import { useState } from 'react'
import { realThings } from '../lib/content'
import { knownIds } from '../lib/stats'
import { useStore } from '../lib/store'
import { Pic } from './ui'

const HAN = /[\u3400-\u9fff]/
/** Things you'd really see in Taiwan. Characters you've studied are dark, the rest wait in the background. */
export function RealLife() {
  const cards = useStore((s) => s.cards)
  const [at, setAt] = useState(() => Math.floor(Date.now() / 86_400_000) % realThings.length), x = realThings[at]
  const known = new Set<string>(); for (const id of knownIds({ cards })) if ('cwp'.includes(id[0])) for (const c of id.slice(2)) known.add(c)
  const all = [...new Set(x.lines.join('').match(/[\u3400-\u9fff]/g))], n = all.filter((c) => known.has(c)).length
  return (
    <section aria-label="What you can read now">
      <div className="flex items-baseline justify-between gap-3"><h2 className="text-[1.15rem] font-bold">What you can read now</h2><span className="flex-none text-soft tabular-nums">{n} of {all.length} characters</span></div>
      <div className="mt-2 rounded-[20px] bg-paper p-5 shadow-[var(--shadow)]">
        <p className="mb-2 flex items-center gap-2 text-soft"><Pic pic={x.icon} size={24} />{x.en}</p>
        <ul lang="zh-Hant-TW" className="zh flex flex-col gap-1 text-[1.4rem] leading-snug">{x.lines.map((l) => <li key={l} className={x.id === 'chat' ? 'w-fit rounded-2xl bg-bg px-3 py-1' : ''}>{[...l.replace(/([\u3400-\u9fff，？！。、]) (?=[\u3400-\u9fff])/g, '$1')].map((c, i) => <span key={i} className={HAN.test(c) && !known.has(c) ? 'text-soft opacity-40' : HAN.test(c) ? 'text-ink' : 'text-soft'}>{c}</span>)}</li>)}</ul>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2"><p className="text-soft">{n === 0 ? 'Your first characters will light up here.' : n === all.length ? 'You know every character here.' : 'Dark characters are ones you’ve studied.'}</p><button type="button" className="link flex-none" onClick={() => setAt((at + 1) % realThings.length)}>Another one</button></div>
    </section>
  )
}
