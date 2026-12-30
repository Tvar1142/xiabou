import { charBy, lexicon } from './content.ts'
import { pinyinKey, zhuyinKey, zhuyinWord } from './phonetics.ts'

export interface Hit { key: string; score: number }
const rows = Object.entries(lexicon).filter(([k]) => !k.includes('/')).map(([key, e]) => ({
  key, en: (e.en + (charBy.has(key) ? '; ' + charBy.get(key)!.en : '') + (e.find ? '; ' + e.find.join('; ') : '')).toLowerCase(), py: pinyinKey(e.py), zy: zhuyinKey(zhuyinWord(e.py)), pySp: e.py.replace(/[1-5]/g, ''),
}))
export const allWords = rows.map((r) => r.key)

const hasHan = /[\u3400-\u9fff]/, hasZy = /[\u3105-\u3129]/
/** Search by Chinese, Zhuyin, Pinyin (with or without tones) or English. Best matches first. */
export function search(q: string): Hit[] {
  const raw = q.trim(); if (!raw) return []
  const out: Hit[] = []
  if (hasZy.test(raw)) { const k = zhuyinKey(raw); for (const r of rows) if (r.zy.includes(k)) out.push({ key: r.key, score: r.zy === k ? 100 : r.zy.startsWith(k) ? 60 : 30 }) }
  else if (hasHan.test(raw)) { for (const r of rows) { if (r.key === raw) out.push({ key: r.key, score: 100 }); else if (r.key.includes(raw)) out.push({ key: r.key, score: r.key.startsWith(raw) ? 60 : 50 }); else if (raw.includes(r.key)) out.push({ key: r.key, score: 20 + r.key.length }) } }
  else {
    const p = pinyinKey(raw), e = raw.toLowerCase(), word = new RegExp(`\\b${e.replace(/[^a-z0-9 ]/g, '.')}`), whole = new RegExp(`\\b${e.replace(/[^a-z0-9 ]/g, '.')}\\b`)
    const tone = /^[a-zü:]+[1-5]/.test(e.replace(/\s/g, ''))
    for (const r of rows) {
      let s = 0
      if (p && (!tone || lexicon[r.key].py.replace(/\s/g, '').startsWith(e.replace(/\s/g, '')))) { if (r.py === p) s = 95; else if (r.py.startsWith(p)) s = 40; }
      const first = r.en.split(/[;,(]/)[0].trim()
      if (first === e || first === 'to ' + e || first === 'the ' + e) s = Math.max(s, 98); else if (whole.test(r.en)) s = Math.max(s, 70); else if (e.length > 1 && word.test(r.en)) s = Math.max(s, 45)
      if (s) out.push({ key: r.key, score: s })
    }
  }
  return out.sort((a, b) => b.score - a.score || a.key.length - b.key.length)
}
