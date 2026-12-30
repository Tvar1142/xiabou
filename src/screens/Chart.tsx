import { ArrowLeft, Volume2 } from 'lucide-react'
import { useState } from 'react'
import syllJson from '../content/syllables.json'
import { symbolBy, symbols, tones } from '../lib/content'
import { TONE_MARK, type Tone } from '../lib/phonetics'
import { goBack } from '../lib/route'
import { hasRecording, say, useVoice } from '../lib/speech'
import { useStore } from '../lib/store'
import { ExampleWord } from '../components/word'
import { Segmented, Sheet, Speak } from '../components/ui'
import { Cell, Zhuyin } from '../components/zh'
import { ToneCurve } from '../components/teach'

const syll = syllJson as Record<string, string>
const GROUPS = [['initial', 'Initials', 'They start a syllable.'], ['medial', 'Medials', 'They sit in the middle, or stand alone.'], ['final', 'Finals', 'They end a syllable.']] as const

export function Chart() {
  const [tab, setTab] = useState<'chart' | 'build'>('chart')
  const [sel, setSel] = useState<string | null>(null)
  const studied = useStore((s) => s.cards), pinyin = useStore((s) => s.settings.pinyin)
  const s = sel ? symbolBy.get(sel)! : null
  return (
    <div className="mx-auto max-w-[760px] px-4 pb-10">
      <header className="flex items-center gap-2 pb-3 safe-t"><button type="button" className="icon-btn -ml-2" aria-label="Back" onClick={() => goBack('learn')}><ArrowLeft size={26} /></button><h1 className="text-[1.6rem] font-extrabold leading-tight">Zhuyin chart</h1></header>
      <Segmented label="View" value={tab} onChange={setTab} options={[{ v: 'chart', label: 'All 37 symbols' }, { v: 'build', label: 'Build a syllable' }]} />
      {tab === 'chart' ? <div className="mt-5 flex flex-col gap-7">
        {GROUPS.map(([g, en, about]) => <section key={g}><h2 className="text-[1.25rem] font-extrabold leading-tight">{en}</h2><p className="mb-2 text-soft">{about}</p>
          <div className="grid grid-cols-4 min-[560px]:grid-cols-7 min-[760px]:grid-cols-8">{symbols.filter((x) => x.group === g).map((x) => <button key={x.s} type="button" onClick={() => setSel(x.s)} aria-label={`${x.s}, ${x.like}`} className="-mb-[2px] -mr-[2px] flex aspect-square flex-col items-center justify-center border-2 border-rule bg-paper transition-colors hover:bg-mist"><span className="zh text-[2.1rem] leading-none">{x.s}</span><span className={`mt-1 px-0.5 text-center text-[.92rem] leading-none ${studied['z:' + x.s]?.reps ? 'font-bold text-jade-deep' : 'text-soft'}`}>{pinyin ? x.py : hint(x.like)}</span></button>)}</div></section>)}
        <section><h2 className="mb-2 text-[1.25rem] font-extrabold">Tones</h2><ul className="grid grid-cols-2 gap-3 min-[560px]:grid-cols-5">{tones.map((t) => <li key={t.n} className="flex flex-col items-center gap-1 rounded-[18px] bg-paper p-3 text-center shadow-[var(--shadow)]"><Cell c={t.ex} py={'ma' + t.n} size={64} zhuyin /><ToneCurve t={t} w={70} /><b className="leading-tight">{t.name}</b><span className="text-[.95rem] leading-tight text-soft">{t.shape}</span><Speak text={t.n === 5 ? '好嗎' : t.ex} /></li>)}</ul></section>
      </div> : <Builder />}
      <Sheet open={!!s} onClose={() => setSel(null)} title={`Symbol ${sel ?? ''}`}>{s && <div className="flex flex-col items-center gap-4 pt-6 text-center">
        <Cell c={s.s} size={124} /><div className="flex items-center gap-2"><span className="text-[1.5rem] font-extrabold leading-tight">{s.like}</span>{(s.solo || hasRecording(s.say)) && <Speak text={s.say} slow />}</div><p className="max-w-[36ch] text-[1.1rem] leading-snug">{s.sound}{pinyin && <> In Pinyin: <b>{s.py}</b>.</>}</p><div className="w-full border-y border-line py-3 text-left"><ExampleWord s={s.s} /></div><p className="self-stretch text-left"><b>Memory aid. </b>{s.tip}</p></div>}</Sheet>
    </div>
  )
}

/** The key word of an anchor: "b as in bed" becomes "bed". */
const hint = (like: string) => /as in “?(\w+)/.exec(like)?.[1] ?? like.split(/[,(]/)[0].trim()

function Builder() {
  const [a, setA] = useState('ㄇ'), [m, setM] = useState(''), [f, setF] = useState('ㄚ'), [t, setT] = useState<Tone>(1)
  const voice = useVoice((s) => s.status)
  const z = a + m + f, hit = syll[z + t], any = [1, 2, 3, 4].filter((n) => syll[z + n]) as Tone[]
  const pick = (na: string, nm: string, nf: string, nt: Tone) => { setA(na); setM(nm); setF(nf); setT(nt); const c = syll[na + nm + nf + nt]; if (c && voice !== 'none') void say(c, { sound: na + nm + nf + nt }) }
  const canBe = (na: string, nm: string, nf: string) => [1, 2, 3, 4].some((n) => syll[na + nm + nf + n])
  const Row = ({ g, v, on }: { g: string; v: string; on: (s: string) => void }) => (
    <div className="flex flex-wrap gap-1.5">{['', ...symbols.filter((x) => x.group === g).map((x) => x.s)].map((s) => { const ok = g === 'initial' ? canBe(s, m, f) : g === 'medial' ? canBe(a, s, f) : canBe(a, m, s); return <button key={s || 'none'} type="button" aria-pressed={v === s} onClick={() => on(s)} aria-label={s || 'none'} className={`zh grid h-12 min-w-11 place-items-center rounded-xl border-2 px-1 text-[1.35rem] leading-none ${v === s ? 'border-jade bg-jade text-on-jade' : ok ? 'border-line bg-paper' : 'border-transparent bg-transparent text-soft opacity-60'}`}>{s || '–'}</button> })}</div>
  )
  return (
    <div className="mt-5 flex flex-col gap-5">
      <p className="text-soft">Mix any initial, medial and final. Faded symbols don’t join with what you’ve chosen.</p>
      <div className="flex items-center gap-5 rounded-[24px] bg-paper p-5 shadow-[var(--shadow)]">
        <span className="cell" style={{ '--c': '124px' } as React.CSSProperties}><span className="cell-box"><span className={`zh ${hit ? '' : 'text-line'}`}>{hit ?? '？'}</span></span><span className="cell-side">{z ? <Zhuyin s={{ z, tone: t, base: '' }} /> : null}</span></span>
        <div className="min-w-0 flex-1" aria-live="polite">{hit ? <><p className="text-[1.3rem] font-extrabold leading-tight"><span className="zh">{z}{TONE_MARK[t]}</span> is a real syllable</p><p className="text-soft">For example <span className="zh text-ink">{hit}</span>.</p>{voice !== 'none' && <button type="button" className="btn btn-plain mt-2" onClick={() => void say(hit, { sound: z + t })}><Volume2 size={20} /> Listen</button>}</>
          : <><p className="text-[1.2rem] font-extrabold leading-tight">{any.length ? 'Not in this tone' : 'No common word sounds like this'}</p><p className="text-soft">{any.length ? `Try the ${any.map((n) => ['1st', '2nd', '3rd', '4th'][n - 1]).join(', ')} tone.` : 'Try a symbol that isn’t faded.'}</p></>}</div>
      </div>
      <div><h2 className="mb-1.5 font-bold">Initial</h2><Row g="initial" v={a} on={(s) => pick(s, m, f, t)} /></div>
      <div><h2 className="mb-1.5 font-bold">Medial</h2><Row g="medial" v={m} on={(s) => pick(a, s, f, t)} /></div>
      <div><h2 className="mb-1.5 font-bold">Final</h2><Row g="final" v={f} on={(s) => pick(a, m, s, t)} /></div>
      <div><h2 className="mb-1.5 font-bold">Tone</h2><Segmented label="Tone" value={t} onChange={(n) => pick(a, m, f, n)} options={([1, 2, 3, 4] as Tone[]).map((n) => ({ v: n, label: `${['1st', '2nd', '3rd', '4th'][n - 1]} ${TONE_MARK[n]}` }))} /></div>
    </div>
  )
}
