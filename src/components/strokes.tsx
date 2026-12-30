import HanziWriter from 'hanzi-writer'
import { Eraser, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Btn } from './ui'

type Data = Record<string, { strokes: string[]; medians: number[][][] }>
let cache: Promise<Data> | null = null
export const loadStrokes = (): Promise<Data> => (cache ??= fetch(`${import.meta.env.BASE_URL}data/strokes.json`).then((r) => { if (!r.ok) throw new Error('strokes'); return r.json() }).catch((e) => { cache = null; throw e }))

const css = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim()

/** Stroke order in Taiwan's standard order. mode "watch" animates; "trace" lets the learner draw it. */
export function Strokes({ c, mode, size = 220, onTraced }: { c: string; mode: 'watch' | 'trace'; size?: number; onTraced?: (mistakes: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const writer = useRef<HanziWriter | null>(null)
  const cb = useRef(onTraced); cb.current = onTraced
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading')
  const [n, setN] = useState(0)
  const [outline, setOutline] = useState(true)
  const start = () => {
    const w = writer.current; if (!w) return
    if (mode === 'watch') void w.animateCharacter()
    else void w.quiz({ showHintAfterMisses: 2, highlightOnComplete: true, onComplete: (s) => cb.current?.(s.totalMistakes) })
  }
  useEffect(() => {
    let live = true; setState('loading')
    const el = box.current!; el.innerHTML = ''
    loadStrokes().then((d) => {
      if (!live) return
      if (!d[c]) { setState('missing'); return }
      setN(d[c].strokes.length)
      writer.current = HanziWriter.create(el, c, {
        width: size, height: size, padding: size * 0.07, charDataLoader: (_: string, done: (x: any) => void) => { done(d[c]) },
        strokeColor: css('--ink'), outlineColor: css('--line'), radicalColor: undefined, drawingColor: css('--jade'), highlightColor: css('--rule'), drawingWidth: size / 9,
        showCharacter: mode === 'watch', showOutline: true, strokeAnimationSpeed: 1.1, delayBetweenStrokes: 220,
      })
      setState('ready'); start()
    }).catch(() => live && setState('missing'))
    return () => { live = false; writer.current?.cancelQuiz(); writer.current = null; el.innerHTML = '' }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c, mode, size])
  if (state === 'missing') return <p className="rounded-2xl bg-mist p-4 text-soft">Stroke order isn’t available for {c} yet.</p>
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="cell-box rounded-[4px] border-2 border-rule bg-paper" style={{ width: size + 4, height: size + 4, touchAction: mode === 'trace' ? 'none' : undefined }}>
        <div ref={box} className="relative z-10" role="img" aria-label={mode === 'watch' ? `Stroke order for ${c}, ${n} strokes` : `Trace ${c}`} />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {mode === 'watch'
          ? <><Btn look="plain" onClick={start}><Play size={20} /> Play again</Btn><span className="text-soft">{n} {n === 1 ? 'stroke' : 'strokes'}</span></>
          : <><Btn look="plain" onClick={() => { void writer.current?.hideCharacter(); start() }}><Eraser size={20} /> Start over</Btn>
            <Btn look="line" onClick={() => { const o = !outline; setOutline(o); void (o ? writer.current?.showOutline() : writer.current?.hideOutline()) }}>{outline ? 'Hide outline' : 'Show outline'}</Btn></>}
      </div>
    </div>
  )
}
