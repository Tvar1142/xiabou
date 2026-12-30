import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { go } from '../lib/route'
import { say } from '../lib/speech'
import { useStore, type Settings } from '../lib/store'
import { Scene } from '../components/scenes'
import { Dock } from '../components/session'
import { Btn, Segmented, Speak } from '../components/ui'
import { SoundHelp, VoiceNotice } from '../components/word'
import { Cell } from '../components/zh'

export function Welcome() {
  const begin = useStore((s) => s.begin)
  const [goal, setGoal] = useState<Settings['goal']>(10)
  return (
    <div className="mx-auto min-h-dvh max-w-[620px] pb-52 min-[660px]:pt-6">
      <div className="relative"><Scene name="home" className="h-[36dvh] max-h-[340px] min-h-[200px] min-[660px]:rounded-[28px]" />
        <button type="button" onClick={() => void say('小步')} aria-label="小步. Tap to listen" className="absolute left-5 top-[max(1.4rem,env(safe-area-inset-top))] flex rounded-[4px] shadow-[var(--shadow)]"><Cell c="小" py="xiao3" size={74} zhuyin /><Cell c="步" py="bu4" size={74} zhuyin className="-ml-[2px]" /></button></div>
      <main className="flex flex-col gap-6 px-5 pt-6">
        <div><h1 className="text-[2.1rem] font-extrabold leading-[1.08]">Learn to read Taiwanese Mandarin, step by step</h1>
          <p className="mt-3 text-[1.1rem]">小步 <span className="text-soft">(Xiǎobù)</span> means “little steps”. You’ll start with the 37 sound symbols every child in Taiwan learns first, then characters, words, and whole stories.</p></div>
        <div><p className="mb-2 font-bold">How long do you want to study each day?</p><Segmented label="Daily goal" value={goal} onChange={setGoal} options={([5, 10, 15, 30] as Settings['goal'][]).map((v) => ({ v, label: `${v} min` }))} /></div>
        <div className="flex items-center gap-2 rounded-2xl bg-mist py-2 pl-4 pr-2"><p className="min-w-0 flex-1">Check your sound. You should hear <span className="zh">你好</span>.</p><Speak text="你好" /></div>
        <div className="-mt-5"><SoundHelp /></div>
        <VoiceNotice />
      </main>
      <Dock><div className="flex flex-col gap-2"><Btn data-primary="" onClick={() => { begin(goal); go('lesson-z1') }}>I’m new. Start at the beginning <ArrowRight size={20} className="flex-none" /></Btn><Btn look="line" onClick={() => { begin(goal); go('placement') }}>I speak some Mandarin already</Btn></div></Dock>
    </div>
  )
}
