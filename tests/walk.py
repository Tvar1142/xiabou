#!/usr/bin/env python3
"""Plays every lesson and practice mode in a real browser, answering wrongly on purpose at times.
Usage: npx vite preview --port 4173 & python3 tests/walk.py [width] [lesson-id ...]"""
import json, sys
from playwright.sync_api import sync_playwright
import os
URL = os.environ.get("XB_URL", "http://127.0.0.1:4173/")
BOT = r"""
async ({wrongEvery, maxSteps}) => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)]
  const btn = (t) => $$('button').find(b => !b.disabled && b.textContent.trim().startsWith(t))
  const known = {}, log = {mc:0, match:0, arrange:0, build:0, teach:0, trace:0, wrong:0, overflow:[], retry:0, badMark:0}
  const strip = (el) => { const c = el.cloneNode(true); c.querySelectorAll('.zy,.zt-p').forEach(x => x.remove()); return c.textContent.replace(/[^\u3400-\u9fff\u3105-\u3129]/g, '') }
  let seen = 0
  for (let n = 0; n < maxSteps; n++) {
    await wait(30)
    if (document.documentElement.scrollWidth > innerWidth + 1) log.overflow.push(($('main h2')||$('main')).textContent.slice(0, 60))
    if (!$('#session-top')) { if (btn('Answer questions')) { btn('Answer questions').click(); await wait(60); continue } return {...log, end: $('h1')?.textContent, steps: n} }
    if ($$('main p').some(p => p.textContent.includes('One more try'))) log.retry++
    const head = $('main h2')?.textContent ?? ''
    if (btn('Can’t listen now')) { btn('Can’t listen now').click(); await wait(30); continue }
    if ($$('[data-opt]').length) {
      log.mc++; seen++
      const opts = $$('[data-opt]'), key = $('#session-top').textContent + head
      const wantWrong = wrongEvery && seen % wrongEvery === 0 && !(key in known)
      let i = key in known ? known[key] : Math.floor(Math.random() * opts.length)
      opts[i].click(); await wait(10); btn('Check').click(); await wait(40)
      const right = $$('[data-opt]').findIndex(o => o.querySelector('[aria-label="Correct answer"]'))
      const said = $('[role=status][aria-live]')?.textContent ?? ''
      if ((right === i) !== said.startsWith('Right')) log.badMark++
      if (right !== i) { log.wrong++; if (!said.startsWith('Not quite') || !said.includes('You chose')) log.badMark++ }
      known[key] = right; known[key.replace('One more try','')] = right; known[' One more try' + key] = right
      btn('Continue').click(); continue
    }
    if (head === 'Match the pairs.') {
      log.match++
      for (let g = 0; g < 80 && !$('[role=status][aria-live]'); g++) {
        const all = $$('main .grid button'), L = all.filter((_, i) => i % 2 === 0 && !all[i].disabled), R = all.filter((_, i) => i % 2 === 1 && !all[i].disabled)
        if (!L.length) { await wait(60); continue }
        const l = L[0], tried = (l.tried ??= new Set()), r = R.find(x => !tried.has(x)); if (!r) { l.tried = new Set(); await wait(50); continue }
        tried.add(r); l.click(); await wait(12); r.click(); await wait(12)
        while ($('.a-shake')) await wait(60)
      }
      await wait(300); btn('Continue')?.click(); continue
    }
    if (head === 'Put the words in order.') {
      log.arrange++
      const en = $('main p.font-extrabold')?.textContent ?? $$('main p')[0].textContent, k = 'arr' + en
      const tiles = () => $$('main button.zh').filter(b => !b.disabled && b.closest('[aria-label="Your sentence"]') === null)
      if (known[k]) { let rest = known[k]; while (rest) { const t = tiles().filter(b => rest.startsWith(b.textContent)).sort((a, b) => b.textContent.length - a.textContent.length)[0]; if (!t) { log.badMark++; break } rest = rest.slice(t.textContent.length); t.click(); await wait(8) } }
      while (tiles().length) { tiles()[0].click(); await wait(8) }
      btn('Check').click(); await wait(40)
      const fb = $('[role=status][aria-live]'); if (!fb.textContent.startsWith('Right')) { log.wrong++; if (known[k]) log.badMark++ }
      known[k] = strip(fb.querySelector('.zt')); btn('Continue').click(); continue
    }
    if (head.startsWith('Build the syllable') || head.startsWith('Look, then spell') || head.startsWith('Type how')) {
      log.build++
      const c = $('main .cell-box .zh').textContent, k = 'b' + c, keys = head.startsWith('Type'), tiles = () => $$(keys ? '[aria-label="Zhuyin keyboard"] button.zh' : '[data-tile]')
      const want = known[k]
      const tone = (n) => (keys ? (n === 1 ? btn('Space') : tiles().find(b => b.textContent === ' ˊˇˋ˙'[n - 1])).click() : $$('[role=radio]')[n - 1]?.click())
      if (want) { for (const s of want.z) { tiles().find(b => b.textContent === s && !b.disabled).click(); await wait(8) } tone(want.t) } else { tiles()[0].click(); await wait(8); tone(4) }
      if (!keys && !want && !$$('[role=radio]').length) log.given = (log.given ?? 0) + 1
      await wait(10); btn('Check').click(); await wait(40)
      const fb = $('[role=status][aria-live]'); if (!fb.textContent.startsWith('Right')) { log.wrong++; if (want) log.badMark++ }
      const zy = fb.querySelector('.zy'), mark = zy.querySelector('.tone')?.textContent ?? '', z = [...zy.querySelectorAll('i:not(.dot)')].map(i => i.firstChild.textContent)
      known[k] = { z, t: zy.querySelector('.dot') ? 5 : ({'':1,'ˊ':2,'ˇ':3,'ˋ':4})[mark] }; btn('Continue').click(); continue
    }
    if (head.startsWith('Trace')) { log.trace++; (btn('Skip tracing') ?? btn('Continue')).click(); continue }
    if (btn('Continue')) { log.teach++; btn('Continue').click(); continue }
    return {...log, stuck: $('main').textContent.slice(0, 200)}
  }
  return {...log, stuck: 'too many steps'}
}
"""
w = int(sys.argv[1]) if len(sys.argv) > 1 else 360
course = json.load(open("src/content/course.json"))
ids = sys.argv[2:] or [l["id"] for lv in course["levels"] for l in lv["lessons"]]
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(viewport={"width": w, "height": 780}, reduced_motion="reduce", service_workers="block").new_page()
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto(URL); pg.wait_for_timeout(600); pg.get_by_text("I’m new").click(); pg.wait_for_timeout(200)
    tot = {}
    routes = [i[1:] if i[0] == "@" else "lesson-" + i for i in ids] + ([] if sys.argv[2:] else [f"drill-{m}-{s}" for m in ("quiz", "listen", "match") for s in ("mine", "zhuyin", "chars", "words", "phrases")] + ["drill-build-mine", "drill-type-mine", "drill-look-mine", "drill-signs-mine", "drill-arrange-mine", "drill-cloze-mine", "drill-mistakes"])
    for r in routes:
        pg.evaluate("h => { location.hash = h }", r); pg.wait_for_timeout(120)
        o = pg.evaluate(BOT, {"wrongEvery": 0, "maxSteps": 600})
        if errs: print('ERROR in', r, errs[:3]); bad += 1; errs.clear()
        for k, v in o.items():
            if isinstance(v, int): tot[k] = tot.get(k, 0) + v
        if o.get("stuck") or o["overflow"] or o["badMark"]: bad += 1; print("PROBLEM", r, {k: v for k, v in o.items() if v})
    st = pg.evaluate("JSON.parse(localStorage.getItem('xiaobu.progress.v1'))")
    print(tot); print("lessons recorded", len(st["lessons"]), "passed", sum(1 for l in st["lessons"].values() if l["how"] == "passed"), "cards", len(st["cards"]), "errors", errs[:5])
    b.close()
sys.exit(1 if bad or errs else 0)
