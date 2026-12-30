import { ArrowLeft, Check, Download, RefreshCw, Trash2, Upload, Volume2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { go } from '../lib/route'
import { clipRate, pickVoice, say, recheckVoices, TEST, useVoice } from '../lib/speech'
import { exportProgress, importProgress, localStorageWorks, useSavedIn } from '../lib/storage'
import { useStore, type Settings as S } from '../lib/store'
import { Btn, Segmented, Sheet, Toggle } from '../components/ui'
import { SoundHelp, VoiceNotice } from '../components/word'
import { Zh } from '../components/zh'

export function Settings() {
  const s = useStore((x) => x.settings), set = useStore((x) => x.set), reset = useStore((x) => x.reset)
  const voice = useVoice(), place = useSavedIn((x) => x.place)
  const [wipe, setWipe] = useState(false), [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const H = ({ children }: { children: string }) => <h2 className="mb-1 mt-7 text-[1.25rem] font-extrabold">{children}</h2>
  return (
    <div className="mx-auto max-w-[620px] px-4 pb-12 min-[900px]:pt-6">
      <header className="flex items-center gap-2 safe-t"><button type="button" className="icon-btn -ml-2 min-[900px]:hidden" aria-label="Back to home" onClick={() => go('home')}><ArrowLeft size={26} /></button><h1 className="text-[1.9rem] font-extrabold leading-tight">Settings</h1></header>
      <div className="mt-4 rounded-[20px] bg-paper p-5 text-center shadow-[var(--shadow)]" aria-label="Preview"><Zh src="我 今天 想 喝 珍珠奶茶。" size={1.7} />{s.english && <p className="mt-1 text-soft">I want to drink bubble tea today.</p>}</div>
      <H>Reading help</H>
      <div className="divide-y divide-line">
        <Toggle on={s.zhuyin} onChange={(zhuyin) => set({ zhuyin })} label="Show Zhuyin" hint="Beside characters in lessons, stories and the dictionary. New words and answers always show it, and questions hide it when it would give the answer away." />
        <Toggle on={s.pinyin} onChange={(pinyin) => set({ pinyin })} label="Show Pinyin" hint="The spelling with roman letters used outside Taiwan. It appears above words." />
        <Toggle on={s.english} onChange={(english) => set({ english })} label="Show English" hint="Turn it off to try reading first. Each translation then waits for a tap." />
      </div>
      <H>Characters</H>
      <label className="block py-2" htmlFor="set-size"><span className="font-medium">Size</span></label>
      <Segmented label="Character size" value={s.size} onChange={(size) => set({ size })} options={[{ v: 0.88, label: 'Small' }, { v: 1, label: 'Medium' }, { v: 1.18, label: 'Large' }, { v: 1.38, label: 'Extra' }]} />
      <p className="pb-2 pt-4 font-medium">Style</p>
      <Segmented label="Character style" value={s.face} onChange={(face) => set({ face })} options={[{ v: 'sans', label: <><span className="zh !font-['XB_Sans_TC']">印刷</span> Signs</> }, { v: 'kai', label: <><span style={{ fontFamily: "'XB Kai TC'" }}>手寫</span> Textbook</> }]} />
      <H>Sound</H>
      <VoiceNotice />
      {voice.status === 'taiwan' && <p className="rounded-2xl bg-mist px-4 py-3">Taiwanese voice ready: <b>{voice.name}</b></p>}
      {(voice.recorded || voice.choices.length > 0) && <div className="mt-4"><p className="font-medium">Voice</p><p className="text-soft">Tap one to hear it.{voice.recorded && ' The recorded voice is a computer-made Taiwanese one, and says every lesson. Text you paste in is read by your device’s own voice.'}</p>
        <ul className="mt-2 flex flex-col gap-2" role="radiogroup" aria-label="Voice">{[...(voice.recorded ? [{ id: 'recorded', name: 'Recorded Taiwanese voice', tw: true }] : []), ...(voice.device === 'none' ? [] : [{ id: 'auto', name: 'Best Taiwanese voice on this device', tw: true }, { id: 'phone', name: 'Let my device choose', tw: true }]), ...voice.choices].map((v) => { const mine = v.id === s.voice || (v.id === 'auto' && s.voice !== 'phone' && !voice.choices.some((c) => c.id === s.voice)), on = v.id === 'recorded' ? s.recorded : mine && !(voice.recorded && s.recorded); return (
          <li key={v.id}><button type="button" role="radio" aria-checked={on} onClick={() => pickVoice(v.id)} className={`flex min-h-[52px] w-full items-center gap-3 rounded-2xl border-2 px-4 py-2 text-left ${on ? 'border-jade bg-mist' : 'border-line bg-paper'}`}><Volume2 size={20} className="flex-none text-jade-deep" /><span className="min-w-0 flex-1 font-medium leading-tight">{v.name}</span>{!v.tw && <span className="flex-none text-[.95rem] text-soft">Not Taiwanese</span>}{on && <Check size={20} className="flex-none text-jade-deep" />}</button></li>) })}</ul></div>}
      <label htmlFor="set-rate" className="mt-3 flex items-center justify-between font-medium"><span>Speed</span><span className="text-soft tabular-nums">{Math.round((voice.recorded && s.recorded ? clipRate(s.rate) : s.rate) * 100)}%</span></label>
      <input id="set-rate" type="range" min={0.5} max={1.2} step={0.05} value={s.rate} onChange={(e) => set({ rate: Number(e.target.value) })} className="h-11 w-full" />
      <div className="flex flex-wrap gap-2"><Btn look="plain" disabled={voice.status === 'none'} onClick={() => void say(TEST)}>Test the voice</Btn><Btn look="line" onClick={recheckVoices}><RefreshCw size={18} /> Check again</Btn></div>
      <SoundHelp />
      <div className="mt-2 divide-y divide-line"><Toggle on={s.autoplay} onChange={(autoplay) => set({ autoplay })} label="Say things automatically" hint="New words and listening questions" /><Toggle on={s.sounds} onChange={(sounds) => set({ sounds })} label="Sound effects" /></div>
      <H>Daily goal</H>
      <Segmented label="Daily goal" value={s.goal} onChange={(goal) => set({ goal })} options={([5, 10, 15, 30] as S['goal'][]).map((v) => ({ v, label: `${v} min` }))} />
      <H>Appearance</H>
      <Segmented label="Appearance" value={s.theme} onChange={(theme) => set({ theme })} options={[{ v: 'system', label: 'Automatic' }, { v: 'light', label: 'Light' }, { v: 'dark', label: 'Dark' }]} />
      <H>Your progress</H>
      <p className="text-soft">{place === 'account' ? 'Saved privately to your Claude account, so it follows you between devices, and on this device too.' : 'Saved in this browser only. Come back in the same browser each time, and export a copy now and then or before you change phones.'}{!localStorageWorks() && ' This browser is blocking local storage, so export before you close the page.'}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn look="plain" onClick={async () => { const r = await exportProgress(); setMsg(r === 'saved' ? 'Progress file saved.' : r === 'copied' ? 'Progress copied. Paste it somewhere safe.' : r === 'cancelled' ? '' : 'That didn’t work here. Try from a computer browser.') }}><Download size={19} /> Export</Btn>
        <Btn look="plain" onClick={() => file.current?.click()}><Upload size={19} /> Import</Btn>
        <Btn look="line" className="!text-terra" onClick={() => setWipe(true)}><Trash2 size={19} /> Reset</Btn>
        <input ref={file} id="import-file" type="file" accept="application/json,.json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setMsg(importProgress(await f.text()) ? 'Progress imported.' : 'That file isn’t a 小步 progress file. Nothing was changed.') }} />
      </div>
      <p role="status" className="mt-2 min-h-6 font-bold text-jade-deep">{msg}</p>
      <H>About</H>
      <p className="text-soft">Readings are checked against Taiwan’s Ministry of Education dictionary and follow everyday speech in Taiwan. The big dictionary uses meanings from CC-CEDICT (CC BY-SA 4.0) and readings from McBopomofo (MIT). Stroke order comes from AnimCJK’s Taiwan set (Arphic Public License). Type: Noto Sans TC, Iansui (a school-book hand that follows Taiwan’s standard forms) and Alegreya Sans (Open Font License). Pictograms: Microsoft Fluent Emoji (MIT).{voice.recorded && ' Recorded voice: made by a computer with BreezyVoice from MediaTek Research (Apache 2.0), not a recording of a person.'}</p>
      <Sheet open={wipe} onClose={() => setWipe(false)} title="Reset progress">
        <h2 className="pr-12 text-[1.5rem] font-extrabold leading-tight">Erase all progress?</h2><p className="mt-2">Lessons, reviews, streak and badges will be deleted{place === 'account' ? ' on all your devices' : ''}. This can’t be undone. Your settings stay.</p>
        <div className="mt-5 flex flex-col gap-2"><Btn look="line" onClick={() => setWipe(false)}>Keep my progress</Btn><button type="button" className="btn bg-terra text-on-terra" onClick={() => { reset(); setWipe(false); go('home') }}>Erase everything</button></div>
      </Sheet>
    </div>
  )
}
