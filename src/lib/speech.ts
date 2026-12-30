/**
 * Everything the app says aloud. Lessons use recordings made in advance with a Taiwanese voice. Text without a
 * recording, such as something you paste in, goes to the device's own voice: Taiwanese first, never Cantonese.
 */
import { create } from 'zustand'
import { clipUrl, hasClip, loadClips, manKey } from './clips.ts'
import { useStore } from './store.ts'

export type VoiceStatus = 'checking' | 'taiwan' | 'other' | 'unknown' | 'none'
/** What happened to the most recent word: played by the phone, or never started. */
export type LastTry = 'played' | 'failed'
interface VoiceState {
  last: LastTry | null; speaking: string | null
  /** The voice lessons are heard in */
  status: VoiceStatus; name: string
  /** The device's own voice, for text without a recording */
  device: VoiceStatus; deviceName: string; choices: { id: string; name: string; tw: boolean }[]
  /** Recordings came with this copy of the app and can be played */
  recorded: boolean
}
export const useVoice = create<VoiceState>(() => ({ last: null, speaking: null, status: 'checking', name: '', device: 'checking', deviceName: '', choices: [], recorded: false }))
const usingClips = () => useVoice.getState().recorded && useStore.getState().settings.recorded
function publish(s: Partial<VoiceState> = {}) {
  const v = { ...useVoice.getState(), ...s }, clips = v.recorded && useStore.getState().settings.recorded
  useVoice.setState({ ...s, status: clips ? 'taiwan' : v.device, name: clips ? 'recorded voice' : v.deviceName })
}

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
  if (!synth) { publish({ device: 'none' }); return }
  const all = synth.getVoices()
  if (!all.length) return
  const tw = all.filter(isTaiwan).sort((a, b) => score(b) - score(a))
  const zh = all.filter((v) => isMandarin(v) && !isTaiwan(v)).sort((a, b) => score(b) - score(a))
  // A choice made on another device may not exist here; then the best Taiwanese voice is used.
  const want = useStore.getState().settings.voice
  byPhone = want === 'phone'
  voice = [...tw, ...zh].find((v) => v.voiceURI === want) ?? tw[0] ?? zh[0] ?? null
  publish({
    device: voice ? (byPhone || isTaiwan(voice) ? 'taiwan' : 'other') : 'none', deviceName: byPhone ? 'your device’s choice' : voice?.name ?? '',
    choices: [...tw, ...zh].map((v) => ({ id: v.voiceURI, name: v.name, tw: isTaiwan(v) })),
  })
}

const unsure = () => { if (useVoice.getState().device === 'checking') publish({ device: 'unknown' }) }
export function initSpeech() {
  void loadClips().then((ok) => { if (ok && !player) ok = false; if (ok) publish({ recorded: true }) })
  // Saved settings can arrive from the account after the page has opened.
  let was = useStore.getState().settings
  useStore.subscribe((s) => { const now = s.settings; if (now.voice !== was.voice || now.recorded !== was.recorded) { was = now; choose() } })
  choose()
  if (!synth) return
  synth.addEventListener?.('voiceschanged', choose)
  // Some phones never list voices but still speak when asked for zh-TW.
  setTimeout(() => { choose(); unsure() }, 1800)
}
export const recheckVoices = () => {
  publish({ device: synth ? 'checking' : 'none' }); choose(); setTimeout(unsure, 800)
  void loadClips().then((ok) => { if (ok && player) { broken = false; publish({ recorded: true }) } })
}

/** Switch voice and say something with it straight away, so choices can be compared by ear. */
export function pickVoice(id: string) {
  useStore.getState().set(id === 'recorded' ? { recorded: true } : { recorded: false, voice: id }); choose(); void say(TEST)
}
export const TEST = '你好，我今天想喝珍珠奶茶。'

/** Whether this exact text can be heard here, by recording or by the device's voice. */
export const canSay = (text: string) => useVoice.getState().device !== 'none' || (usingClips() && hasClip(text))
/** Some sounds go wrong when a device's voice says them alone, but a recording gets them right. */
export const hasRecording = (text: string) => usingClips() && hasClip(text)
export const canSpeak = () => useVoice.getState().status !== 'none'

// ---- iPhone and iPad quirks ----
// 1. speak() straight after cancel() is silently dropped, so cancel only when something is
//    playing, and wait a moment before speaking again.
// 2. The first speak() must come from a tap. Any first tap warms the voice up.
// 3. Silent mode mutes web speech unless the page asks to be treated as media.
// 4. An audio element may start by itself only after a tap has started it once, so one element plays everything.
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

// ---- Recordings ----
const player: HTMLAudioElement | undefined = typeof window === 'undefined' || typeof Audio === 'undefined' ? undefined : new Audio()
/** Ends the recording that is playing, if any. */
let cut: (() => void) | null = null
let open = false, broken = false
/** A blink of silence, played inside the first tap so that later recordings may start on their own. */
function openPlayer() {
  if (open || cut || !player || !useStore.getState().settings.recorded) return
  open = true
  const b = new Uint8Array(44 + 400), d = new DataView(b.buffer), s = (at: number, x: string) => [...x].forEach((c, i) => { b[at + i] = c.charCodeAt(0) })
  s(0, 'RIFF'); d.setUint32(4, 436, true); s(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true)
  d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); s(36, 'data'); d.setUint32(40, 400, true); b.fill(128, 44)
  mediaSession(true); player.src = URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))
  player.play().catch((e: unknown) => { if ((e as Error)?.name === 'NotAllowedError') open = false })
}
if (typeof window !== 'undefined') for (const e of ['click', 'keydown'] as const) window.addEventListener(e, openPlayer, true)

/** The speed setting starts at 85%, which is the pace the recordings were made at. */
export const clipRate = (rate: number, slow?: boolean) => { const r = Math.min(1.4, Math.max(0.6, rate / 0.85)); return slow ? Math.max(0.55, Math.min(0.72, r * 0.72)) : r }

/** True when heard to the end, false when stopped or not allowed yet, null when there is nothing to play. */
async function playClip(key: string, me: number, slow?: boolean): Promise<boolean | null> {
  const url = await clipUrl(key)
  if (run !== me) return false
  if (!url || !player) return null
  return new Promise((resolve) => {
    let guard: ReturnType<typeof setTimeout> | undefined
    const end = (r: boolean | null) => { clearTimeout(guard); player.onended = player.onerror = player.onplaying = null; if (cut === halt) cut = null; resolve(r) }
    const halt = () => { player.pause(); end(false) }
    cut = halt
    const speed = clipRate(useStore.getState().settings.rate, slow)
    clearTimeout(rest); mediaSession(true)
    player.onended = () => end(true)
    player.onerror = () => end(null)
    // Some browsers never report the end of a very short sound.
    player.onplaying = () => { guard = setTimeout(() => end(true), ((Number.isFinite(player.duration) ? player.duration : 12) / speed) * 1000 + 1500) }
    player.src = url; player.preservesPitch = true; player.defaultPlaybackRate = player.playbackRate = speed
    player.play().catch((e: unknown) => { const n = (e as Error)?.name; if (n === 'AbortError') return; end(n === 'NotAllowedError' ? false : null) })
  })
}

export function stop() { run++; cut?.(); if (busy()) synth!.cancel(); current = null; useVoice.setState({ speaking: null }) }

interface How {
  slow?: boolean
  /** Said by a man, where a conversation has two people */
  man?: boolean
  /** An exact syllable such as ㄇㄞ3, for a character with more than one reading */
  sound?: string
}
/** Say one piece of text. Resolves true if it was heard through to the end. */
export async function say(text: string, opt: How = {}): Promise<boolean> {
  const key = [opt.sound, opt.man ? manKey(text) : undefined, text].find((k) => k !== undefined && hasClip(k))
  if (!key || !usingClips() || broken) return speak(text, opt)
  const me = ++run
  cut?.(); if (busy()) synth!.cancel()
  useVoice.setState({ speaking: text })
  const heard = await playClip(key, me, opt.slow)
  if (run !== me) return false
  if (heard === null) { if (!navigator.onLine || !player?.error) return speak(text, opt); broken = true; publish({ recorded: false }); return speak(text, opt) }
  useVoice.setState({ speaking: null, ...(heard ? { last: 'played' as const } : open ? { last: 'failed' as const } : {}) })
  clearTimeout(rest); rest = setTimeout(() => mediaSession(false), 1200)
  return heard
}

/** The device's own voice. */
function speak(text: string, opt: How): Promise<boolean> {
  const me = ++run
  cut?.()
  if (!synth || useVoice.getState().device === 'none') { useVoice.setState({ speaking: null }); return Promise.resolve(false) }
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
      u.pitch = opt.man ? 0.88 : 1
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
export async function sayAll(parts: { text: string; man?: boolean }[], onPart: (i: number) => void): Promise<void> {
  for (let i = 0; i < parts.length; i++) {
    onPart(i)
    const { text, man } = parts[i], p = say(text, { man }), ahead = parts[i + 1]
    if (ahead && usingClips()) void clipUrl(ahead.man && hasClip(manKey(ahead.text)) ? manKey(ahead.text) : ahead.text)
    const ok = await p, mine = run
    // A line this device can't say is passed over. Anything else that ends early was stopped on purpose.
    if (!ok && canSay(text)) break
    await new Promise((r) => setTimeout(r, 280))
    if (run !== mine) break
  }
  onPart(-1)
}
void current
