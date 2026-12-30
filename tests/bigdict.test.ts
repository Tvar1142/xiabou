import fs from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { altReadings, chatNotes, entryOf, prepare, searchBig, segment, type Big } from '../src/lib/bigdict'
import { itemById, lexicon } from '../src/lib/content'
import { findCodes, openNote, packNote } from '../src/lib/note'
import { parseReading, zhuyinWord } from '../src/lib/phonetics'
import { emptyProgress, snapshot, useStore } from '../src/lib/store'
import { merge } from '../src/lib/storage'

const big = JSON.parse(fs.readFileSync(new URL('../public/data/dict.json', import.meta.url), 'utf8')).words as Big
const st = () => useStore.getState()
beforeEach(() => st().replace(emptyProgress()))

describe('notes', () => {
  it('survive the trip, and junk is refused', async () => {
    const n = { from: '小明', text: '記得帶傘喔！\n晚上一起吃飯 😊 <b>hi</b>', fixes: { 3: 'san3' } }, code = await packNote(n)
    expect(code).toMatch(/^[01][A-Za-z0-9_-]+$/); expect(await openNote(code)).toEqual(n); expect(await openNote('小步:' + code)).toEqual(n)
    expect(findCodes('你好')).toEqual([])
    for (const s of [`https://x.y/#note/${code}`, `看 小步:${code}`, `小步：${code}`, `小步: ${code}`, `小步:${code.slice(0, 30)}\n${code.slice(30)}`, `https://x.y/#note/${code}。`, `小步:${code} ok`]) {
      let got = null; for (const c of findCodes(s)) got ??= await openNote(c); expect(got, s).toEqual(n)
    }
    expect(await openNote(code + '%E3%80%82')).toEqual(n); expect((await openNote(await packNote({ from: '   ', text: '好', fixes: {} })))!.from).toBe('')
    for (const bad of ['', '1abc', '9' + code, code.slice(0, 12), '0' + btoa('[1,2,3]'), '0' + btoa('{"a":1}')]) expect(await openNote(bad)).toBeNull()
    expect((await openNote('0' + btoa('[1,"a","hi",{"0":"zzz9","x":"a1","2":"hao3"}]')))!.fixes).toEqual({ 2: 'hao3' })
  })
})
describe('the big dictionary', () => {
  it('every entry has a real reading, one syllable per character, and a meaning', () => {
    for (const [w, [py, en, f]] of Object.entries(big)) { expect(parseReading(py).length, w).toBe([...w].length); expect(en.length, w).toBeGreaterThan(0); expect(f, w).toBeGreaterThan(0) }
    expect(Object.keys(big).length).toBeGreaterThan(30000)
  })
  it('reads words the Taiwanese way', () => {
    for (const [w, z] of [['垃圾', 'ㄌㄜˋ ㄙㄜˋ'], ['企業', 'ㄑㄧˋ ㄧㄝˋ'], ['微波爐', 'ㄨㄟˊ ㄅㄛ ㄌㄨˊ'], ['研究', 'ㄧㄢˊ ㄐㄧㄡˋ'], ['危險', 'ㄨㄟˊ ㄒㄧㄢˇ'], ['頭髮', 'ㄊㄡˊ ㄈㄚˇ']]) expect(zhuyinWord(entryOf(w, big)!.py), w).toBe(z)
  })
  it('cuts text into sensible words', () => {
    for (const s of ['我們|明天|去|台北|看|電影', '他|的|房東|人|很|好', '請|在|捷運站|出口|等|我', '學生|都|喜歡|喝|珍珠奶茶', '這|家|餐廳|的|牛肉麵|很|有名']) expect(segment(s.replaceAll('|', ''), big).join('|')).toBe(s)
  })
  it('keeps every character of the original, and names what it does not know', () => {
    const text = '明天 3:30 在 7-11 見，OK？\n記得帶悠遊卡！\n这个'; const p = prepare(text, big)
    expect(p.paras).toHaveLength(3); expect(p.paras.map((x) => x.map((s) => s.tokens.map((t) => t.text).join('')).join('')).join('\n')).toBe(text)
    expect(p.unknown).toEqual(['这', '个']); expect(p.words).toContain('悠遊卡'); expect(lexicon['悠遊卡'].pos).toBe('x')
  })
  it('chooses readings by the words around them', () => {
    let n = 0, ok = 0; const bad: string[] = []
    for (const line of fs.readFileSync(new URL('reader-cases.txt', import.meta.url), 'utf8').split('\n')) {
      const [s, want] = line.split('\t'); if (!want || want === '*') continue
      const spots: number[] = []; let i = 0; for (const c of s) { if (c === '{') spots.push(i); else if (c !== '}') i++ }
      const out = prepare(s.replace(/[{}]/g, ''), big).paras.flat().flatMap((x) => x.tokens).flatMap((t) => { const py = t.kind === 'word' ? (lexicon[t.key]?.py ?? '').split(' ') : []; return [...t.text].map((_, k) => py[k] ?? '') })
      for (const a of spots) { n++; if (out[a] === want) ok++; else bad.push(`${s} ${out[a]}`) }
    }
    expect(n).toBeGreaterThan(270); expect(ok / n, bad.join('\n')).toBeGreaterThan(0.98)
  })
  it('links stay whole and are never read aloud, and chat shorthand is explained', () => {
    const p = prepare('看這個 https://example.com/a?b=1&c=2 很好笑ㄉ 484', big); expect(p.paras.flat()).toHaveLength(1); expect(p.paras[0][0].text).not.toContain('http')
    expect(p.paras[0][0].tokens.map((t) => t.text).join('')).toContain('https://example.com/a?b=1&c=2'); expect(chatNotes('很好笑ㄉ 484').map((x) => x.k)).toEqual(['ㄉ', '484'])
  })
  it('a corrected reading lands on the right character', () => {
    const p = prepare('你好！\n這條路很長。', big, { 6: 'zhang3' }), t = p.paras[1][0].tokens.find((x) => x.text === '長') as any; expect(t.at).toBe(6); expect(lexicon[t.key].py).toBe('zhang3')
    expect(altReadings('長大', 'zhang3 da4').map((r) => r.py)).toContain('chang2 da4')
  })
  it('臺 finds the same words as 台', () => { expect(entryOf('臺北', big)?.py).toBe('tai2 bei3'); expect(segment('臺灣人', big)).toEqual(['臺灣人']) })
  it('searches by English, Pinyin, Zhuyin and Chinese', () => {
    expect(searchBig('landlord', big)[0]).toBe('房東'); expect(searchBig('fangzu', big)[0]).toBe('房租'); expect(searchBig('ㄈㄤˊㄗㄨ', big)[0]).toBe('房租'); expect(searchBig('掛號', big)[0]).toBe('掛號')
    expect(searchBig('zzzz', big)).toEqual([])
  })
  it('a saved word survives a restart, a merge and removal', () => {
    prepare('房東收房租', big); expect(st().addCards(['w:房東'])).toBe(1); const p = JSON.parse(JSON.stringify(snapshot(st()))); expect(p.mine['房東'].en).toContain('landlord')
    delete lexicon['房東']; expect(itemById('w:房東')).toBeUndefined(); st().replace(p); expect(itemById('w:房東')?.py).toBe('fang2 dong1')
    expect(merge({ ...emptyProgress(), updatedAt: 1 }, p).mine['房東']).toBeDefined(); st().removeCard('w:房東'); expect(st().mine).toEqual({})
  })
})
