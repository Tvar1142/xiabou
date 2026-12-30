/** Text to speech through the browser. Taiwanese voices first, never Cantonese, always honest about what it found. */
import { create } from 'zustand'
import { useStore } from './store.ts'

export type VoiceStatus = 'checking' | 'taiwan' | 'other' | 'unknown' | 'none'
/** What happened to the most recent word: played by the phone, or never started. */
export type LastTry = 'played' | 'failed'
interface VoiceState { last: LastTry | null; status: VoiceStatus; name: string; speaking: string | null; choices: { id: string; name: string; tw: boolean }[] }
export const useVoice = create<VoiceState>(() => ({ last: null, status: 'checking', name: '', speaking: null, choices: [] }))

const synth: SpeechSynthesis | undefined = typeof window === 'undefined' ? undefined : window.speechSynthesis
let voice: SpeechSynthesisVoice | null = null
let byPhone = false
/** Keeping a reference stops some browsers from discarding an utterance before it ends. */
let current: SpeechSynthesisUtterance | null = null
let run = 0

const lang = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase()
export const isTaiwan = (v: SpeechSynthesisVoice) =>
  /^(zh|cmn)(-hant)?-tw/.test(lang(v)) || /mei-?jia|hanhan|yating|zhiwei|hsiao|yunjhe|國語（?\(?臺灣|taiwan/i.test(v.name)
const isMandarin = (v: SpeechSynthesisVoice) => /^(zh|cmn)/.test(lang(v)) && !/hk|yue|mo\b/.test(lang(v)) && !/cantonese|粵|sin-?ji/i.test(v.name)

const score = (v: SpeechSynthesisVoice) => {
  let s = 0
  if (/premium|enhanced|natural|neural|online|siri/i.test(v.name + v.voiceURI)) s += 4
  if (/mei-?jia|hsiaochen|hsiaoyu|google/i.test(v.name)) s += 2
  if (/eloquence|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i.test(v.name + v.voiceURI)) s -= 5
  if (v.default) s += 1
  return s
}

function choose() {
  if (!synth) { useVoice.setState({ status: 'none' }); return }
  const all = synth.getVoices()
  if (!all.length) return
  const tw = all.filter(isTaiwan).sort((a, b) => score(b) - score(a))
  const zh = all.filter((v) => isMandarin(v) && !isTaiwan(v)).sort((a, b) => score(b) - score(a))
  // A choice made on another device may not exist here; then the best Taiwanese voice is used.
  const want = useStore.getState().settings.voice
  byPhone = want === 'phone'
  voice = [...tw, ...zh].find((v) => v.voiceURI === want) ?? tw[0] ?? zh[0] ?? null
  useVoice.setState({
    status: voice ? (byPhone || isTaiwan(voice) ? 'taiwan' : 'other') : 'none', name: byPhone ? 'your device’s choice' : voice?.name ?? '',
    choices: [...tw, ...zh].map((v) => ({ id: v.voiceURI, name: v.name, tw: isTaiwan(v) })),
  })
}

export function initSpeech() {
  if (!synth) { useVoice.setState({ status: 'none' }); return }
  choose()
  synth.addEventListener?.('voiceschanged', choose)
  // Saved settings can arrive from the account after the page has opened.
  let was = useStore.getState().settings.voice
  useStore.subscribe((s) => { if (s.settings.voice !== was) { was = s.settings.voice; choose() } })
  // Some phones never list voices but still speak when asked for zh-TW.
  setTimeout(() => { choose(); if (useVoice.getState().status === 'checking') useVoice.setState({ status: 'unknown' }) }, 1800)
}
export const recheckVoices = () => { useVoice.setState({ status: 'checking' }); choose(); setTimeout(() => { if (useVoice.getState().status === 'checking') useVoice.setState({ status: 'unknown' }) }, 800) }

/** Switch voice and say something with it straight away, so choices can be compared by ear. */
export function pickVoice(id: string) { useStore.getState().set({ voice: id }); choose(); void say('你好，我今天想喝珍珠奶茶。') }

export const canSpeak = () => useVoice.getState().status !== 'none'

// ---- iPhone and iPad quirks ----
// 1. speak() straight after cancel() is silently dropped, so cancel only when something is
//    playing, and wait a moment before speaking again.
// 2. The first speak() must come from a tap. Any first tap warms the voice up.
// 3. Silent mode mutes web speech unless the page asks to be treated as media.
let unlocked = false
const busy = () => !!synth && (synth.speaking || synth.pending)
const mediaSession = (on: boolean) => {
  try { const a = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (a) a.type = on ? 'playback' : 'auto' } catch { /* not supported */ }
}
let rest: ReturnType<typeof setTimeout> | undefined
function warmUp() {
  if (unlocked || !synth) return
  unlocked = true
  if (busy()) return // this tap already started some speech
  const u = new SpeechSynthesisUtterance(' ')
  u.volume = 0; u.lang = 'zh-TW'; synth.speak(u)
}
if (typeof window !== 'undefined') { window.addEventListener('click', warmUp); window.addEventListener('keydown', warmUp) }

export function stop() { run++; if (busy()) synth!.cancel(); current = null; useVoice.setState({ speaking: null }) }

/** Speak one piece of text. Resolves true if it was heard through to the end. */
export function say(text: string, opt: { slow?: boolean; pitch?: number } = {}): Promise<boolean> {
  if (!synth || !canSpeak()) return Promise.resolve(false)
  const me = ++run
  useVoice.setState({ speaking: text })
  return new Promise((resolve) => {
    let settled = false, started = false, tries = 0
    let check: ReturnType<typeof setTimeout> | undefined
    const done = (ok: boolean, last: LastTry | null) => {
      if (settled) return
      settled = true; clearTimeout(check)
      if (run === me) {
        current = null; useVoice.setState({ speaking: null, ...(last ? { last } : {}) })
        clearTimeout(rest); rest = setTimeout(() => mediaSession(false), 1200)
      }
      resolve(ok)
    }
    const begin = () => {
      if (run !== me) { done(false, null); return }
      tries++
      const u = new SpeechSynthesisUtterance(text.replace(/\//g, ''))
      // The second try leaves the voice to the phone, in case the chosen one is not downloaded.
      if (voice && tries === 1 && !byPhone) u.voice = voice
      u.lang = (tries === 1 && !byPhone ? voice?.lang.replace('_', '-') : undefined) ?? 'zh-TW'
      const rate = useStore.getState().settings.rate
      u.rate = opt.slow ? Math.min(0.55, rate * 0.65) : rate
      u.pitch = opt.pitch ?? 1
      u.onstart = () => { started = true }
      u.onend = () => done(true, 'played')
      u.onerror = (e) => { if (/interrupt|cancel/.test(e.error ?? '')) done(false, null); else retry() }
      clearTimeout(rest); mediaSession(true)
      if (synth.paused) synth.resume()
      current = u; synth.speak(u)
      check = setTimeout(() => {
        if (started || busy()) check = setTimeout(() => (started ? done(true, 'played') : retry()), 3500 + text.length * 900)
        else retry() // accepted nothing: the phone dropped it
      }, 900)
    }
    const retry = () => {
      clearTimeout(check)
      if (settled || run !== me) { done(false, null); return }
      if (tries >= 2) { done(false, unlocked ? 'failed' : null); return }
      if (busy()) synth.cancel()
      setTimeout(begin, 120)
    }
    if (busy()) { synth.cancel(); setTimeout(begin, 120) } else begin()
  })
}

/** Speak a list in order. Returns when finished or when something else interrupts. */
export async function sayAll(parts: { text: string; pitch?: number }[], onPart: (i: number) => void): Promise<void> {
  for (let i = 0; i < parts.length; i++) {
    onPart(i)
    const p = say(parts[i].text, { pitch: parts[i].pitch }); const mine = run
    const ok = await p
    if (run !== mine || !ok) break
    await new Promise((r) => setTimeout(r, 280))
    if (run !== mine) break
  }
  onPart(-1)
}
void current
