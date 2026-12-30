import { describe, expect, it } from 'vitest'
import { parseReading, parseSyllable, pinyinKey, pinyinMark, pinyinWord, zhuyinKey, zhuyinLine, zhuyinWord } from '../src/lib/phonetics'
import { DAY, introduce, isMastered, newCard, preview, schedule } from '../src/lib/srs'

describe('phonetics', () => {
  const cases: [string, string, string][] = [
    ['ni3 hao3', 'ㄋㄧˇ ㄏㄠˇ', 'nǐhǎo'], ['xie4 xie5', 'ㄒㄧㄝˋ ˙ㄒㄧㄝ', 'xièxie'], ['nü3 er2', 'ㄋㄩˇ ㄦˊ', 'nǚ’ér'], ['yue4 liang4', 'ㄩㄝˋ ㄌㄧㄤˋ', 'yuèliàng'],
    ['jie2 yun4', 'ㄐㄧㄝˊ ㄩㄣˋ', 'jiéyùn'], ['xiong2', 'ㄒㄩㄥˊ', 'xióng'], ['zhong1 wen2', 'ㄓㄨㄥ ㄨㄣˊ', 'zhōngwén'], ['chi1', 'ㄔ', 'chī'], ['si4 shi2', 'ㄙˋ ㄕˊ', 'sìshí'],
    ['xue2 xiao4', 'ㄒㄩㄝˊ ㄒㄧㄠˋ', 'xuéxiào'], ['shui3', 'ㄕㄨㄟˇ', 'shuǐ'], ['liu4', 'ㄌㄧㄡˋ', 'liù'], ['yuan2', 'ㄩㄢˊ', 'yuán'], ['lü3 ke4', 'ㄌㄩˇ ㄎㄜˋ', 'lǚkè'],
    ['ying2 ye4', 'ㄧㄥˊ ㄧㄝˋ', 'yíngyè'], ['qu4', 'ㄑㄩˋ', 'qù'], ['juan3', 'ㄐㄩㄢˇ', 'juǎn'], ['weng1', 'ㄨㄥ', 'wēng'], ['er4', 'ㄦˋ', 'èr'], ['ping2 an1', 'ㄆㄧㄥˊ ㄢ', 'píng’ān'],
  ]
  it.each(cases)('%s', (n, z, p) => { expect(zhuyinWord(n)).toBe(z); expect(pinyinWord(n)).toBe(p) })
  it('rejects nonsense', () => { for (const x of ['bv1', 'hao', 'xng3', 'hao6', '']) expect(() => parseSyllable(x)).toThrow() })
  it('search keys', () => { expect(pinyinKey('Nǐ hǎo')).toBe('nihao'); expect(pinyinKey('ni3 hao3')).toBe('nihao'); expect(pinyinKey('lǚ')).toBe('lü'); expect(pinyinKey('lv4')).toBe('lü'); expect(zhuyinKey('˙ㄇㄚ')).toBe('ㄇㄚ') })
  it('neutral dot comes first', () => { expect(zhuyinLine(parseReading('ma5')[0])).toBe('˙ㄇㄚ'); expect(pinyinMark(parseReading('ma5')[0])).toBe('ma') })
})

describe('spaced repetition', () => {
  const now = new Date(2026, 5, 10, 9, 0).getTime()
  it('learning steps then graduates', () => {
    let c = newCard('x', now)
    c = schedule(c, 3, now); expect(c.state).toBe('learning'); expect(c.due - now).toBe(600_000)
    c = schedule(c, 3, c.due); expect(c.state).toBe('review'); expect(c.ivl).toBe(1)
  })
  it('intervals keep growing and stay ordered', () => {
    let c = introduce('x', false, now), t = c.due
    for (let i = 0; i < 8; i++) {
      const [a, h, g, e] = ([1, 2, 3, 4] as const).map((r) => schedule(c, r, t))
      expect(a.state).toBe('relearning'); expect(h.ivl).toBeLessThan(g.ivl); expect(g.ivl).toBeLessThan(e.ivl); expect(h.ivl).toBeGreaterThan(c.ivl)
      c = g; t = c.due
    }
    expect(isMastered(c)).toBe(true)
  })
  it('a lapse resets the interval and lowers ease, never below 1.3', () => {
    let c = { ...introduce('x', false, now), ivl: 40 }
    for (let i = 0; i < 12; i++) { c = schedule({ ...c, state: 'review' }, 1, now); expect(c.ease).toBeGreaterThanOrEqual(1.3); expect(c.ivl).toBe(1) }
  })
  it('missed items return soon, others tomorrow', () => {
    expect(introduce('x', true, now).due - now).toBe(600_000)
    const d = introduce('x', false, now).due - now; expect(d).toBeGreaterThan(0); expect(d).toBeLessThanOrEqual(DAY)
  })
  it('preview labels', () => { expect(preview(newCard('x', now), now)).toEqual({ 1: '1 min', 2: '6 min', 3: '10 min', 4: '4 days' }) })
})
