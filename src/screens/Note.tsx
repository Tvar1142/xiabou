import { ArrowLeft, Copy, Share2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { altReadings, entryOf, loadBig, prepare, type Big } from '../lib/bigdict'
import { lexicon } from '../lib/content'
import { FROM_MAX, keepNote, NOTE_MARK, NOTE_MAX, openNote, packNote, type Note } from '../lib/note'
import { zhuyinWord } from '../lib/phonetics'
import { go } from '../lib/route'
import { inArtifact } from '../lib/storage'
import { useStore } from '../lib/store'
import { Dock } from '../components/session'
import { Btn, Sheet } from '../components/ui'
import { Zh } from '../components/zh'
import { ReadText } from './MyText'

const DRAFT = 'xiaobu.note.v1'
const draft = (): Note => { try { const d = JSON.parse(localStorage.getItem(DRAFT) ?? ''); return { from: String(d.from ?? ''), text: String(d.text ?? ''), fixes: d.fixes ?? {} } } catch { return { from: '', text: '', fixes: {} } } }

/** The same thing in Chinese, since the writer may be a relative in Taiwan. */
const Tw = ({ children }: { children: string }) => <span lang="zh-Hant-TW" className="zh ml-1 text-[.95em] font-medium text-soft">{children}</span>

/** For someone who writes Chinese: type, check the Zhuyin, send. */
export function WriteNote() {
  const [n, setN] = useState(draft), [step, setStep] = useState<'write' | 'check' | 'send'>('write')
  const [big, setBig] = useState<Big | null>(null), [pick, setPick] = useState<{ at: number; text: string; key: string } | null>(null)
  const [code, setCode] = useState(''), [msg, setMsg] = useState('')
  useEffect(() => { void loadBig().then(setBig, () => {}) }, [])
  useEffect(() => { try { localStorage.setItem(DRAFT, JSON.stringify(n)) } catch { /* only a draft */ } }, [n])
  const { paras, unknown } = useMemo(() => (big && step === 'check' ? prepare(n.text, big, n.fixes) : { paras: [], unknown: [] as string[] }), [big, n, step])
  const han = /[\u3400-\u9fff]/.test(n.text)
  const link = `${window.location.href.split('#')[0]}#note/${code}`, out = inArtifact ? NOTE_MARK + code : link
  const copy = async () => { try { await navigator.clipboard.writeText(out); setMsg('Copied.') } catch { setMsg('Press and hold the text above to copy it.') } }
  const back = () => (step === 'write' ? go('read') : setStep(step === 'send' ? 'check' : 'write'))
  const base = pick && big ? entryOf(pick.text, big) : undefined
  const choices = pick && base ? [{ py: base.py, en: base.en }, ...altReadings(pick.text, base.py)] : []
  return (
    <main className="mx-auto max-w-[680px] px-4 pb-44">
      <header className="flex items-center gap-2 pb-2 safe-t"><button type="button" className="icon-btn -ml-2" aria-label="Back" onClick={back}><ArrowLeft size={26} /></button><h1 className="text-[1.6rem] font-extrabold leading-tight">{step === 'write' ? 'Write a note' : step === 'check' ? 'Check the Zhuyin' : 'Send your note'} <Tw>{step === 'write' ? '寫一張紙條' : step === 'check' ? '檢查注音' : '傳送紙條'}</Tw></h1></header>
      {step === 'write' && <>
        <p>For friends and family who write Chinese. The person learning gets your message with Zhuyin and can tap any word for help. <Tw>給會寫中文的家人和朋友：對方會看到有注音的訊息，點一下就能看意思。</Tw></p>
        <label htmlFor="note-from" className="mb-1.5 mt-5 block font-bold">Your name <Tw>你的名字</Tw></label>
        <input id="note-from" value={n.from} maxLength={FROM_MAX} onChange={(e) => setN({ ...n, from: e.target.value })} className="h-14 w-full rounded-[18px] border-2 border-line bg-paper px-4 text-[1.15rem] outline-none focus:border-jade" />
        <label htmlFor="note-text" className="mb-1.5 mt-5 block font-bold">Message in Traditional Chinese <Tw>用繁體中文寫</Tw></label>
        <textarea id="note-text" lang="zh-Hant-TW" rows={7} maxLength={NOTE_MAX} value={n.text} onChange={(e) => setN({ ...n, text: e.target.value, fixes: {} })} className="zh w-full rounded-[18px] border-2 border-line bg-paper p-4 text-[1.35rem] leading-relaxed outline-none focus:border-jade" />
        <p className="mt-1 text-right text-soft tabular-nums">{n.text.length} of {NOTE_MAX}</p>
        <Dock><Btn data-primary="" className="w-full" disabled={!han || !big} onClick={() => setStep('check')}>{big ? <>Check the Zhuyin <span className="zh">檢查注音</span></> : 'Loading the dictionary…'}</Btn></Dock>
      </>}
      {step === 'check' && <>
        <p className="mb-4">If a reading is wrong, tap the word and choose the right one. <Tw>注音不對的話，點那個詞來改。</Tw></p>
        {unknown.length > 0 && <p className="mb-4 rounded-2xl bg-blush px-4 py-3">Not in the dictionary: <span className="zh">{unknown.slice(0, 12).join(' ')}</span>. They’ll have no Zhuyin. If they’re Simplified characters, go back and change them to Traditional ones.</p>}
        <div className="flex flex-col gap-4">{paras.map((p, i) => <p key={i}>{p.map((s, k) => <Zh key={k} src={s.text} tokens={s.tokens} size={1.9} zhuyin pinyin={false} onToken={(t) => setPick({ at: t.at!, text: t.text, key: t.key })} />)}</p>)}</div>
        <Dock><Btn data-primary="" className="w-full" onClick={() => { void packNote(n).then((c) => { setCode(c); setMsg(''); setStep('send') }) }}>It looks right <span className="zh">沒問題</span></Btn></Dock>
      </>}
      {step === 'send' && <>
        <p>{inArtifact ? 'Copy this code and send it in any chat. The person learning opens 小步, goes to Read, then “Read your own text”, and pastes it.' : 'Send this link in any chat. It opens your note in 小步.'}</p>
        <textarea readOnly aria-label={inArtifact ? 'Note code' : 'Note link'} value={out} rows={5} onFocus={(e) => e.target.select()} className="mt-4 w-full break-all rounded-[18px] border-2 border-line bg-paper p-4 text-[.95rem] outline-none focus:border-jade" />
        <p className="mt-2 text-soft">Anyone with this {inArtifact ? 'code' : 'link'} can read the note. It isn’t stored anywhere else.</p>
        <p role="status" className="mt-2 min-h-6 font-bold text-jade-deep">{msg}</p>
        <Dock><div className="flex flex-col gap-2"><Btn data-primary="" onClick={() => void copy()}><Copy size={20} /> Copy the {inArtifact ? 'code' : 'link'} <span className="zh">{inArtifact ? '複製代碼' : '複製連結'}</span></Btn>{!inArtifact && 'share' in navigator && <Btn look="line" onClick={() => void navigator.share({ text: `${n.from || 'Someone'} wrote you a note in Chinese`, url: link }).catch(() => {})}><Share2 size={20} /> Share</Btn>}</div></Dock>
      </>}
      <Sheet open={!!pick} onClose={() => setPick(null)} title="Choose the reading">{pick && <>
        <h2 className="zh pr-12 text-[2.2rem] leading-tight">{pick.text}</h2>
        {choices.length > 1 ? <ul className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label="Reading">{choices.map((c) => { const on = lexicon[pick.key]?.py === c.py; return <li key={c.py}><button type="button" role="radio" aria-checked={on} onClick={() => { const fixes = { ...n.fixes, [pick.at]: c.py }; setN({ ...n, fixes }); setPick(null) }} className={`flex min-h-[56px] w-full items-center gap-4 rounded-2xl border-2 px-4 py-2 text-left ${on ? 'border-jade bg-mist' : 'border-line bg-paper'}`}><span className="zh text-[1.35rem]">{zhuyinWord(c.py)}</span><span className="text-soft">{c.en}</span></button></li> })}</ul>
          : <p className="mt-2">This word has only one reading in the dictionary: <span className="zh">{base ? zhuyinWord(base.py) : 'none'}</span>.</p>}
      </>}</Sheet>
    </main>
  )
}

/** Opens a note from its link or code. */
export function OpenNote({ code }: { code: string }) {
  const [n, setN] = useState<Note | null | 'wait'>('wait'), [big, setBig] = useState<Big | null>(null), [failed, setFailed] = useState(false)
  const started = useStore((s) => s.started)
  useEffect(() => { setN('wait'); void openNote(code).then((x) => { setN(x); if (x) keepNote(code, x) }); loadBig().then(setBig, () => setFailed(true)) }, [code])
  if (n === null || failed) return <main className="mx-auto max-w-[480px] px-5 py-24 text-center"><h1 className="text-2xl font-extrabold">{failed ? 'The note couldn’t load' : 'This note can’t be opened'}</h1><p className="mt-2 text-soft">{failed ? 'Check your connection and open the link again.' : 'Part of the link or code may be missing. Ask for it to be sent again.'}</p><Btn className="mt-6" onClick={() => go('home')}>Go home</Btn></main>
  if (n === 'wait' || !big) return <main className="px-5 py-24 text-center text-soft" role="status">Opening your note…</main>
  return <ReadText text={n.text} big={big} fixes={n.fixes} title={n.from ? `A note from ${n.from}` : 'A note for you'} onBack={() => go(started ? 'read' : 'home')} />
}
