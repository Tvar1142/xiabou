import { useMemo } from 'react'
import { lexicon } from '../lib/content'
import { parseReading, parseSyllable, pinyinMark, pinyinWord, TONE_MARK, zhuyinWord, type Syllable } from '../lib/phonetics'
import { useStore } from '../lib/store'
import { tokenize, type Token } from '../lib/tokens'

/** Zhuyin stacked top to bottom, tone mark at the upper right of the last symbol, neutral dot on top. */
export function Zhuyin({ s }: { s: Syllable }) {
  const z = [...s.z]
  return (
    <span className="zy" role="img" aria-label={s.tone === 5 ? '˙' + s.z : s.z + TONE_MARK[s.tone]}>
      {s.tone === 5 && <i className="dot">˙</i>}
      {z.map((c, i) => <i key={i}>{c}{i === z.length - 1 && s.tone > 1 && s.tone < 5 && <span className="tone">{TONE_MARK[s.tone]}</span>}</i>)}
    </span>
  )
}

/** One character in a writing-book square, with its Zhuyin column. */
export function Cell({ c, py, size = 96, zhuyin, kai, className = '' }: { c: string; py?: string; size?: number; zhuyin?: boolean; kai?: boolean; className?: string }) {
  const pref = useStore((s) => s.settings.zhuyin)
  const show = !!py && (zhuyin ?? pref)
  return (
    <span className={`cell ${className}`} data-solo={!show} style={{ '--c': `calc(${size}px * var(--zcell, 1))` } as React.CSSProperties}>
      <span className="cell-box"><span className={`zh ${kai ? 'kai' : ''}`}>{c}</span></span>
      {show && <span className="cell-side"><Zhuyin s={parseSyllable(py)} /></span>}
    </span>
  )
}

/** A word as a row of cells. */
export function Cells({ word, size = 84, zhuyin, className = '' }: { word: string; size?: number; zhuyin?: boolean; className?: string }) {
  const text = word.split('/')[0]
  const py = lexicon[word]?.py.split(' ') ?? []
  return <span className={`inline-flex flex-wrap justify-center gap-y-1 ${className}`}>{[...text].map((c, i) => <Cell key={i} c={c} py={py[i]} size={size} zhuyin={zhuyin} className={i ? '-ml-[2px]' : ''} />)}</span>
}

export interface TextProps {
  src: string
  /** Words already cut, for text that didn't come from the content files */
  tokens?: Token[]
  /** Size in rem before the learner's own size setting */
  size?: number
  zhuyin?: boolean | ((key: string) => boolean)
  pinyin?: boolean
  onWord?: (key: string) => void
  /** Like onWord, with the exact spot in the text */
  onToken?: (t: Extract<Token, { kind: 'word' }>) => void
  active?: string | null
  gap?: number
  /** One character to leave out, for look-alike questions */
  hide?: string
  className?: string
}

/** Running Chinese text. Every word can carry Zhuyin and Pinyin, and can be tapped when onWord is given. */
export function Zh({ src, tokens, size = 1.5, zhuyin, pinyin, onWord, onToken, active, gap, hide, className = '' }: TextProps) {
  const set = useStore((s) => s.settings)
  const groups = useMemo(() => group(tokens ?? tokenize(src)), [src, tokens])
  const zy = zhuyin ?? set.zhuyin, pin = pinyin ?? set.pinyin
  const one = (t: Token, i: number) => {
    if (i === gap) return <span key={i} className="mx-1 inline-block min-w-[2.2em] border-b-[3px] border-terra align-bottom" aria-label="missing word">&#8203;</span>
    if (t.kind === 'other') return <span key={i} className={`zt-o ${tokens ? 'whitespace-pre-wrap [overflow-wrap:anywhere]' : ''}`}>{t.text}</span>
    const e = lexicon[t.key]
    const showZ = typeof zy === 'function' ? zy(t.key) : zy
    const syl = e ? parseReading(e.py) : []
    const inner = (
      <>
        {pin && e && <span className="zt-p">{pinyinWord(e.py)}</span>}
        <span className="zt-row">{[...t.text].map((c, k) => <span key={k} className="hz">{c === hide ? <span className="inline-block min-w-[1.1em] border-b-[3px] border-terra" aria-label="missing character">&#8203;</span> : <span>{c}</span>}{c !== hide && showZ && syl[k] && <Zhuyin s={syl[k]} />}</span>)}</span>
      </>
    )
    return (onWord || onToken) && e
      ? <button key={i} type="button" className="zt-w" data-on={active === t.key} onClick={(ev) => { ev.stopPropagation(); if (onToken) onToken(t); else onWord!(t.key) }}>{inner}</button>
      : <span key={i} className="zt-w">{inner}</span>
  }
  return (
    <span lang="zh-Hant-TW" className={`zt zh ${className}`} style={{ '--z': `${size}rem`, '--zscale': set.size } as React.CSSProperties}>
      {groups.map((g) => (g.length === 1 ? one(g[0].t, g[0].i) : <span key={'g' + g[0].i} className="zt-g">{g.map((x) => one(x.t, x.i))}</span>))}
    </span>
  )
}

/** Keep punctuation with its word, so no line starts with a comma or ends with an opening quote. */
function group(toks: Token[]): { t: Token; i: number }[][] {
  const out: { t: Token; i: number }[][] = []
  let hold: { t: Token; i: number }[] = []
  toks.forEach((t, i) => {
    if (t.kind === 'word') { out.push([...hold, { t, i }]); hold = []; return }
    // Long foreign text, such as a link, wraps on its own instead of clinging to a word.
    if (t.text.length > 4 && /[a-z0-9]/i.test(t.text)) { if (hold.length) out.push(hold); hold = []; out.push([{ t, i }]); return }
    // One run of punctuation may both close a quote and open the next one.
    const open = /[「『（《]+$/.exec(t.text)?.[0] ?? '', close = t.text.slice(0, t.text.length - open.length)
    if (close) { const x = { t: { kind: 'other' as const, text: close }, i }; if (out.length && !hold.length) out[out.length - 1].push(x); else hold.push(x) }
    if (open) hold.push({ t: { kind: 'other', text: open }, i: i + 0.5 })
  })
  if (hold.length) out.push(hold)
  return out
}

/** A reading on its own, in whichever systems the learner has on. Zhuyin is used if both are off. */
export function Reading({ py, size = 1.4, both }: { py: string; size?: number; both?: boolean }) {
  const { zhuyin, pinyin } = useStore((s) => s.settings)
  const z = both || zhuyin || !pinyin
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-3" style={{ fontSize: `${size}rem` }}>
      {z && <span className="zh" lang="zh-Hant-TW">{zhuyinWord(py)}</span>}
      {pinyin && <span className="font-medium text-soft">{pinyinWord(py)}</span>}
    </span>
  )
}
/** Colors of real signs in Taiwan. They stay the same in the dark theme. */
export const SIGN: Record<string, string> = {
  green: 'bg-[#2b7a55] text-white', blue: 'bg-[#2a5f9e] text-white', red: 'bg-[#b93a2c] text-white', yellow: 'bg-[#f0c33c] text-[#2a2410]', plain: 'bg-[#fffcf3] text-[#20342b] border-[3px] border-[#20342b]',
}
export const pinyinOf = (py: string) => parseReading(py).map(pinyinMark).join(' ')
