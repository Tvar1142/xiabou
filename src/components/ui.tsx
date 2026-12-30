import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Snail, Volume2, X } from 'lucide-react'
import iconsJson from '../content/icons.gen.json'
import { canSay, say, useVoice } from '../lib/speech'

const icons = iconsJson as Record<string, string>

/** One-color pictogram, tinted by the current text color. */
export function Pic({ pic, size = 40, className = '' }: { pic: string; size?: number; className?: string }) {
  const body = icons[pic]
  if (!body) return null
  return <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: body }} />
}

export function Swatch({ color, size = 56 }: { color: string; size?: number }) {
  return <span aria-hidden="true" className="inline-block rounded-full border-2 border-line" style={{ width: size, height: size, background: color }} />
}

export function Btn({ look = 'main', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: 'main' | 'plain' | 'line' }) {
  return <button type="button" {...p} className={`btn btn-${look} ${className}`} />
}

export function Speak({ text, label, big, slow, className = '' }: { text: string; label?: string; big?: boolean; slow?: boolean; className?: string }) {
  const { status, speaking } = useVoice()
  if (status === 'none' || !canSay(text)) return null
  const on = speaking === text
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <button type="button" onClick={(e) => { e.stopPropagation(); void say(text) }} aria-label={label ?? 'Listen'}
        className={big ? `grid size-16 place-items-center rounded-full bg-jade text-on-jade shadow-[var(--shadow)] ${on ? 'a-pop' : ''}` : `icon-btn ${on ? 'bg-mist' : ''}`}>
        <Volume2 size={big ? 30 : 22} strokeWidth={2.1} />
      </button>
      {slow && (
        <button type="button" onClick={(e) => { e.stopPropagation(); void say(text, { slow: true }) }} aria-label="Listen slowly" className="icon-btn">
          <Snail size={22} strokeWidth={2} />
        </button>
      )}
    </span>
  )
}

export function Bar({ value, label, className = '', tone = 'jade' }: { value: number; label: string; className?: string; tone?: 'jade' | 'terra' }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100)
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className={`h-2.5 overflow-hidden rounded-full bg-mist ${className}`}>
      <div className={`h-full rounded-full transition-[width] duration-500 ${tone === 'jade' ? 'bg-jade' : 'bg-terra'}`} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Ring({ value, size = 92, children, label }: { value: number; size?: number; children?: ReactNode; label: string }) {
  const v = Math.max(0, Math.min(1, value)), r = 42, c = 2 * Math.PI * r
  return (
    <div className="relative grid flex-none place-items-center" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--mist)" strokeWidth="10" />
        {v > 0 && <circle cx="50" cy="50" r={r} fill="none" stroke={v >= 1 ? 'var(--jade)' : 'var(--terra)'} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${c * v} ${c}`} className="transition-[stroke-dasharray] duration-700" />}
      </svg>
      <div className="relative text-center leading-none">{children}</div>
    </div>
  )
}

/** Bottom sheet on phones, dialog on larger screens. */
export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLElement | null>(null)
  const close = useRef(onClose); close.current = onClose
  useEffect(() => {
    if (!open) return
    back.current = document.activeElement as HTMLElement
    ref.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close.current() }
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input,select,textarea')
        if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', key, true)
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', key, true); document.body.style.overflow = o; back.current?.focus?.({ preventScroll: true }) }
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center min-[700px]:items-center min-[700px]:p-6">
      <div className="a-fade absolute inset-0 bg-[#0c1a14]/45" onClick={onClose} aria-hidden="true" />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className={`a-sheet relative max-h-[88dvh] w-full overflow-y-auto overscroll-contain rounded-t-[26px] bg-paper p-5 outline-none safe-b min-[700px]:rounded-[26px] ${wide ? 'max-w-[640px]' : 'max-w-[480px]'}`}>
        <button type="button" onClick={onClose} aria-label="Close" className="icon-btn absolute right-3 top-3 z-10"><X size={24} /></button>
        {children}
      </div>
    </div>
  )
}

export function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-[60px] w-full items-center gap-4 py-2 text-left">
      <span className="min-w-0 flex-1"><span className="block font-medium">{label}</span>{hint && <span className="block text-[.95rem] leading-snug text-soft">{hint}</span>}</span>
      <span className={`relative h-8 w-14 flex-none rounded-full transition-colors ${on ? 'bg-jade' : 'bg-line'}`}><span className={`absolute top-1 size-6 rounded-full bg-paper shadow transition-[left] ${on ? 'left-7' : 'left-1'}`} /></span>
    </button>
  )
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: { v: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-2xl bg-mist p-1">
      {options.map((o) => (
        <button key={String(o.v)} type="button" role="radio" aria-checked={o.v === value} onClick={() => onChange(o.v)}
          className={`min-h-[44px] min-w-0 flex-1 rounded-xl px-2 font-bold leading-tight transition-colors ${o.v === value ? 'bg-paper text-jade-deep shadow-[var(--shadow)]' : 'text-soft'}`}>{o.label}</button>
      ))}
    </div>
  )
}

export function Chip({ on, onClick, children }: { on?: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-pressed={!!on} onClick={onClick} className={`min-h-[44px] flex-none rounded-full px-4 font-bold transition-colors ${on ? 'bg-jade text-on-jade' : 'bg-mist text-jade-deep'}`}>{children}</button>
}
