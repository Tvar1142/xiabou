/** Two soft wooden tones for right and wrong, made on the fly so there are no sound files to load. */
import { useStore } from './store.ts'
let ctx: AudioContext | null = null
function tone(freq: number, at: number, len: number, vol = 0.12) {
  if (!ctx) return
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = 'sine'; o.frequency.value = freq
  g.gain.setValueAtTime(0, ctx.currentTime + at); g.gain.linearRampToValueAtTime(vol, ctx.currentTime + at + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + len)
  o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + len)
}
export function sfx(kind: 'right' | 'wrong' | 'done' | 'tap') {
  if (!useStore.getState().settings.sounds) return
  try {
    ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume()
    if (kind === 'right') { tone(587, 0, 0.16); tone(880, 0.09, 0.28) }
    if (kind === 'wrong') { tone(233, 0, 0.26, 0.1) }
    if (kind === 'done') { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.4, 0.1)) }
    if (kind === 'tap') tone(440, 0, 0.05, 0.04)
  } catch { /* no audio on this device */ }
}
